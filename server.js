// Сервер гри + Telegram-бот. Без залежностей, Node 22+.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}
const { BOT_TOKEN = '', WEBAPP_URL = '' } = process.env;
const PORT = Number(process.env.PORT) || 3000;
const DB = process.env.SCORES_FILE || path.join(ROOT, 'scores.json');
const PUBLIC = path.join(ROOT, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const MAX_AGE = 24 * 3600;
let botName = '';

let scores = {};
if (fs.existsSync(DB)) scores = JSON.parse(fs.readFileSync(DB, 'utf8'));
function save() {
  fs.writeFileSync(DB + '.tmp', JSON.stringify(scores));
  fs.renameSync(DB + '.tmp', DB);
}
const top = (n) => Object.entries(scores)
  .map(([id, s]) => ({ id: Number(id), ...s }))
  .sort((a, b) => b.score - a.score).slice(0, n);

// Перевірка підпису initData: core.telegram.org/bots/webapps
export function verify(initData, token, now = Date.now() / 1000) {
  if (!token || typeof initData !== 'string') return null;
  const q = new URLSearchParams(initData);
  const hash = q.get('hash') || '';
  q.delete('hash');
  const data = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  const want = crypto.createHmac('sha256', key).update(data).digest();
  const got = Buffer.from(hash, 'hex');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  if (!(now - Number(q.get('auth_date')) < MAX_AGE)) return null;
  try { return JSON.parse(q.get('user')); } catch { return null; }
}

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  let s = '';
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 16384) throw new Error('too large');
  }
  return JSON.parse(s);
}

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/config') return json(res, 200, { bot: botName });
    if (url.pathname === '/api/top') return json(res, 200, top(20));
    if (url.pathname === '/api/score' && req.method === 'POST') {
      const body = await readBody(req);
      const user = verify(body?.initData, BOT_TOKEN);
      if (!user?.id) return json(res, 401, { error: 'bad initData' });
      const { score } = body;
      if (!Number.isInteger(score) || score < 1 || score > 100000) return json(res, 400, { error: 'bad score' });
      if (score > (scores[user.id]?.score ?? 0)) {
        const name = [user.first_name, user.last_name].filter(Boolean).join(' ').slice(0, 40) || 'Гравець';
        scores[user.id] = { name, score };
        save();
      }
      return json(res, 200, { best: scores[user.id].score });
    }
    const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
    const file = path.join(PUBLIC, name);
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return json(res, 404, { error: 'not found' });
    }
    res.writeHead(200, {
      'content-type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`,
      'cache-control': 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  } catch {
    if (!res.headersSent) json(res, 400, { error: 'bad request' });
  }
});

// --- бот ---
async function call(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(40000),
  });
  const d = await r.json();
  if (!d.ok) throw new Error(`${method}: ${d.description}`);
  return d.result;
}
async function onMessage(m) {
  const cmd = (m.text || '').split(/[\s@]/)[0];
  if (cmd === '/top') {
    const text = top(10).map((u, i) => `${i + 1}. ${u.name}: ${u.score}`).join('\n') || 'Поки порожньо. Стань першим!';
    return call('sendMessage', { chat_id: m.chat.id, text });
  }
  if (cmd !== '/start' && cmd !== '/play') return;
  // Кнопки web_app Telegram дозволяє лише в приватних чатах.
  const button = m.chat.type === 'private'
    ? { text: '🚀 Грати', web_app: { url: WEBAPP_URL } }
    : { text: '🚀 Грати', url: `https://t.me/${botName}` };
  return call('sendMessage', {
    chat_id: m.chat.id,
    text: '🪐 Орбіта\n\nСтрибай між планетами одним дотиком, збирай зірки й тримай комбо.\n\n/top — таблиця рекордів',
    reply_markup: { inline_keyboard: [[button]] },
  });
}
async function runBot() {
  let offset = 0, ready = false;
  for (;;) {
    try {
      if (!ready) {
        botName = (await call('getMe')).username;
        await call('setMyCommands', { commands: [{ command: 'play', description: 'Грати' }, { command: 'top', description: 'Рекорди' }] });
        await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Грати', web_app: { url: WEBAPP_URL } } });
        ready = true;
        console.log(`Бот працює: https://t.me/${botName}`);
      }
      for (const u of await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] })) {
        offset = u.update_id + 1;
        if (u.message) await onMessage(u.message).catch((e) => console.error(e.message));
      }
    } catch (e) {
      console.error('Помилка бота:', e.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log(`Гра: http://localhost:${PORT}`));
  if (BOT_TOKEN && WEBAPP_URL.startsWith('https://')) runBot();
  else console.log('Бот вимкнений: задай BOT_TOKEN і WEBAPP_URL (https://…) у .env');
}
