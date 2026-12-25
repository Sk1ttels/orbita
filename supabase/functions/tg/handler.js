// Сервер Ігротеки: рекорди, відповіді бота, нагадування. Без залежностей: працює в Supabase (Deno) і в тестах (Node).
export const SITE = 'https://sk1ttels.github.io/orbita/';
export const MELODIX = 'https://sk1ttels.github.io/Melodix/';
const ORIGIN = 'https://sk1ttels.github.io';
// id: [назва, менше = краще, мінімум, максимум, одиниця]
export const RULES = {
  song: ['Вгадай пісню', 0, 1, 60], orbit: ['Орбіта', 0, 1, 20000], stack: ['Вежа', 0, 1, 2000], snake: ['Змійка', 0, 1, 222],
  flappy: ['Пташка', 0, 1, 5000], runner: ['Стрибунець', 0, 1, 5000], jump: ['Вгору!', 0, 1, 100000], breakout: ['Цеглинки', 0, 1, 20000],
  catch: ['Кошик', 0, 1, 5000], dodge: ['Метеорити', 0, 1, 3600, ' с'], knife: ['Ножі', 0, 1, 5000], whack: ['Хом’яки', 0, 1, 120],
  durak: ['Дурень', 0, 1, 1000], poker: ['Покер', 0, 1, 1000],
  2048: ['2048', 0, 4, 3900000], blocks: ['Блоки', 0, 100, 5000000], mines: ['Сапер', 1, 1, 36000, ' с'], match3: ['Три в ряд', 0, 30, 100000],
  fifteen: ['П’ятнашки', 1, 1, 20000, ' ходів'], lights: ['Світло', 0, 1, 1000, ' рівень'], word: ['Слово', 1, 1, 6, ' з 6'],
  pairs: ['Пари', 1, 8, 1000, ' ходів'], simon: ['Мелодія', 0, 1, 300], reaction: ['Реакція', 1, 90, 5000, ' мс'],
  colors: ['Кольори', 0, 1, 200], math: ['Рахуй', 0, 1, 200], pong: ['Понг', 0, 1, 1000], ttt: ['Хрестики', 0, 1, 1000], four: ['Чотири в ряд', 0, 1, 1000],
};
// турнір тижня: той самий список, що й у public/daily.js
export const WEEKLY = ['snake', 'stack', 'flappy', 'song', 'blocks', 'jump', 'match3', 'dodge', 'whack', '2048', 'breakout', 'runner', 'math', 'catch', 'knife', 'colors'];
export const weekNo = (ms = Date.now()) => Math.floor((ms / 864e5 + 3) / 7);
// значок, титул і золоте ім’я з Крамниці; невідоме відкидаємо
export const FLAIR = /^(badge[1-5]|title[1-3]|legend)$/;
const cleanFlair = (v) => [...new Set(String(v).slice(0, 100).split('|'))].filter((i) => FLAIR.test(i)).slice(0, 3).join('|');
const enc = new TextEncoder();
async function hmac(key, text) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
}
export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export async function verify(initData, token, now = Date.now() / 1000) {
  if (!token || typeof initData !== 'string') return null;
  const q = new URLSearchParams(initData), hash = q.get('hash') || '';
  q.delete('hash');
  const sign = await hmac(await hmac('WebAppData', token), [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n'));
  if (!same(hash, [...sign].map((b) => b.toString(16).padStart(2, '0')).join(''))) return null;
  if (!(now - Number(q.get('auth_date')) < 86400)) return null;
  try { const u = JSON.parse(q.get('user')); return Number.isSafeInteger(u?.id) ? u : null; } catch { return null; }
}

const CORS = { 'access-control-allow-origin': ORIGIN, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', vary: 'origin' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const play = [[{ text: '🎮 Грати', web_app: { url: SITE } }], [{ text: '🎵 Вгадай пісню', web_app: { url: MELODIX } }]];
const bell = (on) => [{ text: on ? '🔕 Не нагадувати' : '🔔 Нагадувати щодня', callback_data: on ? 'off' : 'on' }];

async function bot(update, { rpc, tg }) {
  const c = update.callback_query, m = update.message;
  if (c) {
    if (c.data === 'on' || c.data === 'off') {
      const on = c.data === 'on';
      await rpc('tg_notify', { p_user: c.from.id, p_on: on });
      await tg('answerCallbackQuery', { callback_query_id: c.id, text: on ? 'Нагадуватиму щодня ввечері' : 'Більше не нагадуватиму' });
      if (c.message) await tg('editMessageReplyMarkup', { chat_id: c.message.chat.id, message_id: c.message.message_id, reply_markup: { inline_keyboard: [...play, bell(on)] } }).catch(() => {});
    }
    return;
  }
  // у групах мовчимо: кнопки web_app працюють лише в особистому чаті
  if (!m?.text || m.chat.type !== 'private') return;
  const cmd = m.text.split(/[\s@]/)[0], say = (text, extra = {}) => tg('sendMessage', { chat_id: m.chat.id, text, ...extra });
  if (cmd === '/start') { // «/start i_123»: прийшов за запрошенням
    const from = Number(m.text.match(/^\/start i_(\d{1,15})$/)?.[1] ?? 0);
    const fresh = await rpc('tg_invite', { p_user: m.from.id, p_from: from }).catch((e) => { console.error(e.message); return false; });
    if (fresh === true) {
      await tg('sendMessage', { chat_id: from, text: '🎁 За твоїм запрошенням прийшов друг! Відкрий Ігротеку: там +50 ✦.' }).catch(() => {});
      await say('🎁 Подарунок від друга: +50 ✦. Забереш, коли відкриєш Ігротеку.');
    }
  }
  if (cmd === '/start' || cmd === '/play') return say(m.from.language_code && !/^(uk|ru|be)/.test(m.from.language_code) ? '🎮 29 mini games and the Melodix music quiz.\n\nCollect sparks ✦, beat records and challenge your friends.' : '🎮 Ігротека: 29 міні-ігор і музичний квіз Melodix.\n\nЗбирай іскри ✦, бий рекорди й кидай виклик друзям.', { reply_markup: { inline_keyboard: [...play, bell(false)] } });
  if (cmd === '/top') {
    const list = (await rpc('tg_champions', { p_lower: Object.keys(RULES).filter((k) => RULES[k][1]) })).filter((r) => RULES[r.game]);
    return say(list.length ? '🏆 Чемпіони\n\n' + list.map((r) => `${RULES[r.game][0]}: ${r.name}, ${r.score}${RULES[r.game][4] ?? ''}`).join('\n') : 'Рекордів ще немає. Стань першим!');
  }
  if (cmd === '/remind' || cmd === '/stop') {
    const on = cmd === '/remind';
    await rpc('tg_notify', { p_user: m.from.id, p_on: on });
    return say(on ? '🔔 Добре, нагадуватиму щодня ввечері. Вимкнути: /stop' : '🔕 Більше не нагадуватиму.');
  }
}
async function remind({ rpc, tg }, pause) {
  const ids = await rpc('tg_due', { p_limit: 500 });
  let sent = 0;
  for (let i = 0; i < ids.length; i += 20) {
    await Promise.all(ids.slice(i, i + 20).map(async (id) => {
      try {
        await tg('sendMessage', { chat_id: id, text: '🎵 П’ять нових треків дня вже чекають. Скільки вгадаєш?', reply_markup: { inline_keyboard: [play[1], play[0], bell(true)] } });
        sent++;
      } catch (e) { if (e.code === 403) await rpc('tg_notify', { p_user: id, p_on: false }); } // бота заблоковано
    }));
    if (i + 20 < ids.length) await pause(1000);
  }
  return sent;
}

// env: { token, hook, cron }, rpc(name, args), tg(method, body)
export async function handle(req, { env, rpc, tg, pause = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const path = new URL(req.url).pathname.split('/').pop();
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (path === 'remind') return same(req.headers.get('x-cron-secret') ?? '', env.cron) ? json({ sent: await remind({ rpc, tg }, pause) }) : json({ error: 'forbidden' }, 403);
  const text = await req.text();
  if (text.length > 65536) return json({ error: 'too large' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
  if (path === 'hook') {
    if (!same(req.headers.get('x-telegram-bot-api-secret-token') ?? '', env.hook)) return json({ error: 'forbidden' }, 403);
    try { await bot(body, { rpc, tg }); } catch (e) { console.error(e.message); } // 200, щоб Telegram не повторював те саме
    return json({ ok: true });
  }
  const rule = Object.hasOwn(RULES, body?.game) ? RULES[body.game] : null, user = await verify(body?.initData, env.token);
  if (!user) return json({ error: 'auth' }, 401);
  const wear = () => rpc('tg_flair', { p_user: user.id, p_flair: cleanFlair(body.flair) });
  if (path === 'flair') { await wear(); return json({ ok: true }); }
  const week = weekNo(), cup = WEEKLY[week % WEEKLY.length];
  if (path === 'week') return json({ game: cup, list: await rpc('tg_week_top', { p_week: week, p_user: user.id }) });
  if (path === 'gifts') {
    const ack = Array.isArray(body.ack) ? body.ack.filter(Number.isSafeInteger).slice(0, 50) : [];
    return json(await rpc('tg_gifts_sync', { p_user: user.id, p_ack: ack, p_week: week }));
  }
  if (!rule) return json({ error: 'game' }, 400);
  if (path === 'score') {
    if (!Number.isInteger(body.score) || body.score < rule[2] || body.score > rule[3]) return json({ error: 'score' }, 400);
    if (typeof body.flair === 'string') await wear();
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ').slice(0, 40) || 'Гравець';
    if (body.game === cup) await rpc('tg_week_submit', { p_week: week, p_user: user.id, p_name: name, p_score: body.score });
    return json({ best: await rpc('tg_submit', { p_user: user.id, p_name: name, p_game: String(body.game), p_score: body.score, p_lower: Boolean(rule[1]) }) });
  }
  if (path === 'top') return json(await rpc('tg_top', { p_game: String(body.game), p_user: user.id, p_lower: Boolean(rule[1]) }));
  return json({ error: 'path' }, 404);
}
