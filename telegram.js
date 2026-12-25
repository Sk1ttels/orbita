// Одна команда для запуску в Telegram: токен → https-тунель → сервер і бот.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENV = path.join(ROOT, '.env');
const local = path.join(ROOT, 'bin', 'cloudflared');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function startTunnel(port) {
  const child = spawn(fs.existsSync(local) ? local : 'cloudflared',
    ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('тунель не піднявся за 60 с\n' + log.slice(-800))), 60000);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('exit', () => { clearTimeout(timer); reject(new Error('cloudflared завершився\n' + log.slice(-800))); });
    child.stderr.on('data', (d) => {
      log = (log + d).slice(-20000);
      const m = log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/);
      if (m && log.includes('Registered tunnel connection')) { clearTimeout(timer); resolve(m[0]); }
    });
  });
  return { child, url };
}

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().on('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function botName(token) {
  const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`, { signal: AbortSignal.timeout(15000) });
  const d = await r.json();
  return d.ok ? d.result.username : null;
}

async function getToken() {
  try { process.loadEnvFile(ENV); } catch {}
  let token = (process.env.BOT_TOKEN || '').trim();
  if (token) {
    if (await botName(token)) return token;
    console.log('Telegram не прийняв токен із .env.');
  }
  if (!process.stdin.isTTY) throw new Error('Потрібен токен: запусти npm run tg у звичайному терміналі.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  for (;;) {
    token = (await rl.question('Встав токен від @BotFather і натисни Enter: ')).trim();
    if (token && await botName(token)) break;
    console.log('Telegram не прийняв цей токен, спробуй ще раз.');
  }
  rl.close();
  const old = fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8').split('\n').filter((l) => l && !l.startsWith('BOT_TOKEN=')) : [];
  fs.writeFileSync(ENV, [`BOT_TOKEN=${token}`, ...old, ''].join('\n'), { mode: 0o600 });
  fs.chmodSync(ENV, 0o600);
  return token;
}

async function main() {
  const token = await getToken();
  const port = await freePort();
  console.log('Піднімаю https-адресу…');
  const tunnel = startTunnel(port);
  let server;
  const stop = (code = 0) => { tunnel.child.kill(); server?.kill(); process.exit(code); };
  process.on('SIGINT', () => stop());
  process.on('SIGTERM', () => stop());
  let url;
  try { url = await tunnel.url; } catch (e) { console.error('Помилка:', e.message); stop(1); }
  await sleep(3000); // DNS нової адреси
  server = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
    stdio: 'inherit', env: { ...process.env, BOT_TOKEN: token, WEBAPP_URL: url, PORT: String(port) },
  });
  server.on('exit', () => stop(1));
  tunnel.child.on('exit', () => { console.error('Тунель закрився. Запусти npm run tg ще раз.'); stop(1); });
  console.log('Не закривай це вікно, поки граєш. Зупинити: Ctrl+C');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
