import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { handle, STARS, RULES, WEEKLY, weekNo } from '../supabase/functions/tg/handler.js';
import * as D from '../public/daily.js';
import { GAMES } from '../public/catalog.js';
import { startTarget } from '../public/logic.js';

const env = { token: '1:t', hook: 'hhh', cron: 'ccc' };
function sign(user, date = Math.floor(Date.now() / 1000)) {
  const q = new URLSearchParams({ auth_date: String(date), user: JSON.stringify(user) });
  const key = crypto.createHmac('sha256', 'WebAppData').update(env.token).digest();
  q.set('hash', crypto.createHmac('sha256', key).update([...q].map(([k, v]) => `${k}=${v}`).sort().join('\n')).digest('hex'));
  return q.toString();
}
function rig({ rpc = () => null, fail } = {}) {
  const calls = [], sent = [];
  const deps = { env, pause: async () => {}, rpc: async (n, a) => { calls.push([n, a]); return rpc(n, a); }, tg: async (m, b) => { sent.push([m, b]); if (fail?.(b)) throw Object.assign(new Error('x'), { code: 403 }); return {}; } };
  const post = (path, body, headers = {}) => handle(new Request(`https://x/functions/v1/tg/${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }), deps);
  return { calls, sent, post };
}
test('правила сервера збігаються з каталогом', () => {
  assert.deepEqual(Object.keys(RULES).sort(), GAMES.map((g) => g.id).filter((i) => !['melodix', 'arena'].includes(i)).sort());
  for (const id of Object.keys(RULES)) if (id !== 'orbit') assert.equal(/lower: true/.test(fs.readFileSync(new URL(`../public/games/${id}.js`, import.meta.url), 'utf8')), Boolean(RULES[id][1]), id);
});
test('рекорд: приймає підписаний, відкидає решту', async () => {
  const r = rig({ rpc: () => 45 }), initData = sign({ id: 7, first_name: 'Оля' });
  const ok = await r.post('score', { initData, game: 'snake', score: 45 });
  assert.deepEqual([ok.status, await ok.json()], [200, { best: 45 }]);
  assert.deepEqual(r.calls[0], ['tg_submit', { p_user: 7, p_name: 'Оля', p_game: 'snake', p_score: 45, p_lower: false }]);
  for (const [b, s] of [[{ initData: initData.replace('7', '8'), game: 'snake', score: 5 }, 401], [{ initData: sign({ id: 7 }, 1000), game: 'snake', score: 5 }, 401], [{ initData, game: 'snake', score: 9999 }, 400], [{ initData, game: 'snake', score: '5' }, 400], [{ initData, game: 'constructor', score: 5 }, 400], [{ initData, game: 'word', score: 0 }, 400], ['{', 400]]) assert.equal((await r.post('score', b)).status, s);
  assert.equal(r.calls.length, 1);
});
test('статус: зайве відкидається', async () => {
  const r = rig({ rpc: () => 1 }), initData = sign({ id: 7 });
  await r.post('flair', { initData, flair: 'badge4|<b>|legend|badge9' });
  assert.deepEqual(r.calls, [['tg_flair', { p_user: 7, p_flair: 'badge4|legend' }]]);
  assert.equal((await r.post('flair', { initData: 'x', flair: 'legend' })).status, 401);
});
test('турнір і подарунки', async () => {
  assert.deepEqual(WEEKLY, D.WEEKLY); assert.equal(weekNo(), D.weekNo());
  assert.equal(weekNo(Date.parse('2026-12-27T23:59:59Z')) + 1, weekNo(Date.parse('2026-12-28T00:00:00Z'))); // межа: понеділок
  for (const g of WEEKLY) assert.equal(RULES[g][1], 0, g);
  const r = rig({ rpc: () => [] }), initData = sign({ id: 7, first_name: 'Оля' }), cup = D.weeklyGame(), other = WEEKLY.find((g) => g !== cup && RULES[g][2] <= 100);
  await r.post('score', { initData, game: cup, score: 200 > RULES[cup][3] ? 50 : 200 });
  await r.post('score', { initData, game: other, score: 100 });
  assert.deepEqual(r.calls.map((c) => c[0]), ['tg_week_submit', 'tg_submit', 'tg_submit']);
  assert.equal((await (await r.post('week', { initData })).json()).game, cup);
  await r.post('gifts', { initData, ack: [1, 'x', 2.5, 3] });
  assert.deepEqual(r.calls.at(-1)[1].p_ack, [1, 3]);
  assert.equal((await r.post('gifts', { initData: 'x' })).status, 401);
});
test('запрошення: повідомляє обох лише про нового гравця', async () => {
  const h = { 'x-telegram-bot-api-secret-token': 'hhh' }, msg = (text) => ({ message: { text, chat: { id: 7, type: 'private' }, from: { id: 7 } } });
  const a = rig({ rpc: () => true }); await a.post('hook', msg('/start i_5'), h);
  assert.deepEqual(a.calls[0], ['tg_invite', { p_user: 7, p_from: 5 }]);
  assert.deepEqual(a.sent.map((s) => s[1].chat_id), [5, 7, 7]);
  const b = rig({ rpc: () => false }); await b.post('hook', msg('/start i_abc'), h);
  assert.equal(b.calls[0][1].p_from, 0); assert.equal(b.sent.length, 1);
});
test('зірки: ціни збігаються, річ дає лише справжній платіж', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const S = await import('../public/shop.js');
  assert.deepEqual(Object.fromEntries(Object.entries(STARS).map(([k, v]) => [k, v[1]])), S.STARS);
  for (const k of Object.keys(STARS)) assert.ok(S.byId.get(k).cost && !S.byId.get(k).event && STARS[k][0].includes(S.byId.get(k).name), k);
  const h = { 'x-telegram-bot-api-secret-token': 'hhh' }, initData = sign({ id: 7 }), r = rig();
  assert.equal((await r.post('invoice', { initData, item: 'theme1' })).status, 200);
  assert.deepEqual([r.sent[0][0], r.sent[0][1].payload, r.sent[0][1].currency, r.sent[0][1].prices[0].amount], ['createInvoiceLink', '7:theme1', 'XTR', 25]);
  assert.equal((await r.post('invoice', { initData, item: 'constructor' })).status, 400);
  assert.equal((await r.post('invoice', { initData: 'x', item: 'theme1' })).status, 401);
  const p = { invoice_payload: '7:theme1', currency: 'XTR', total_amount: 25 }, ask = async (o, id = 7) => { await r.post('hook', { pre_checkout_query: { id: 'q', from: { id }, ...p, ...o } }, h); return r.sent.at(-1)[1].ok; };
  assert.equal(await ask({}), true); assert.equal(await ask({ total_amount: 1 }), false); assert.equal(await ask({ currency: 'USD' }), false); assert.equal(await ask({ invoice_payload: '7:nope' }), false); assert.equal(await ask({}, 8), false);
  const msg = { message: { chat: { id: 7, type: 'private' }, from: { id: 7 }, successful_payment: { ...p, telegram_payment_charge_id: 'c1' } } };
  assert.equal((await r.post('hook', msg, h)).status, 200);
  assert.deepEqual(r.calls, [['tg_paid', { p_charge: 'c1', p_user: 7, p_item: 'theme1', p_stars: 25 }]]);
  const down = rig({ rpc: () => { throw new Error('db'); } }); assert.equal((await down.post('hook', msg, h)).status, 500); // Telegram повторить
});
test('бот: старт, нагадування, чужий вебхук', async () => {
  const r = rig({ rpc: (n) => (n === 'tg_champions' ? [{ game: 'reaction', name: 'Оля', score: 200 }] : null) }), h = { 'x-telegram-bot-api-secret-token': 'hhh' };
  const msg = (text, type = 'private') => ({ message: { text, chat: { id: 7, type }, from: { id: 7 } } });
  assert.equal((await r.post('hook', msg('/start'))).status, 403);
  assert.equal(r.sent.length, 0);
  await r.post('hook', msg('/start'), h);
  assert.equal(r.sent[0][1].reply_markup.inline_keyboard.length, 3);
  await r.post('hook', msg('/start', 'group'), h);
  assert.equal(r.sent.length, 1);
  await r.post('hook', msg('/top'), h);
  assert.match(r.sent[1][1].text, /Реакція: Оля, 200 мс/);
  await r.post('hook', { callback_query: { id: 'q', data: 'on', from: { id: 7 }, message: { message_id: 1, chat: { id: 7 } } } }, h);
  assert.deepEqual(r.calls.at(-1), ['tg_notify', { p_user: 7, p_on: true }]);
});
test('нагадування: лише з секретом, заблоковані вимикаються', async () => {
  const r = rig({ rpc: (n) => (n === 'tg_due' ? [1, 2, 3] : null), fail: (b) => b.chat_id === 2 });
  assert.equal((await r.post('remind', '{}')).status, 403);
  assert.deepEqual(await (await r.post('remind', '{}', { 'x-cron-secret': 'ccc' })).json(), { sent: 2 });
  assert.deepEqual(r.calls.at(-1), ['tg_notify', { p_user: 2, p_on: false }]);
});
test('посилання: код Melodix перетворюється на дуель, сміття відкидається', () => {
  // та сама функція, що на сайті Melodix (telegram.js)
  const make = (tracks, score) => 'd_' + Buffer.from([score ?? '', ...tracks.map((t) => t.join('\t'))].join('\n')).toString('base64url');
  const t = [['Океан Ельзи', 'Без бою'], ['Queen', 'Don’t Stop Me Now']];
  const read = (u) => JSON.parse(Buffer.from(u.split('#duel=')[1], 'base64').toString());
  assert.deepEqual(read(startTarget(make(t, 300), GAMES)), { t, s: 300 });
  assert.deepEqual(read(startTarget(make(t), GAMES)), { t, s: null });
  assert.equal(startTarget('g_snake', GAMES), 'game.html?g=snake');
  assert.equal(startTarget('g_emoji_12', GAMES), 'game.html?g=emoji&n=12');
  assert.equal(startTarget('g_2048', GAMES), 'game.html?g=2048');
  for (const bad of [undefined, '', 'g_nope', 'g_emoji_x', 'g_emoji_1&x', 'd_', 'd_%%%', 'd_AAAA', 'x']) assert.equal(startTarget(bad, GAMES), null);
});
