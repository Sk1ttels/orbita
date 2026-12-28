import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i], getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const D = await import('../public/daily.js');
const S = await import('../public/shop.js');
const { store, merge, snapshot } = await import('../public/store.js');
const { startSync } = await import('../public/sync.js');
const { better, newCode, codeGame } = await import('../public/room.js');
const { startTarget } = await import('../public/logic.js');
const { GAMES } = await import('../public/catalog.js');
const RealDate = Date;
const at = (iso) => { const t = RealDate.parse(iso); globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } }; };
const reset = () => mem.clear();

test('серія днів: раз на день, пропуск обнуляє, годинник назад не допомагає', () => {
  reset(); at('2026-12-25T12:00:00');
  assert.deepEqual(D.claimStreak(), { sparks: 5 }); assert.equal(D.claimStreak(), null);
  at('2026-12-26T01:00:00'); assert.deepEqual(D.claimStreak(), { sparks: 10 });
  at('2026-12-25T12:00:00'); assert.equal(D.claimStreak(), null);
  for (const d of ['27', '28', '29', '30']) { at(`2026-12-${d}T12:00:00`); D.claimStreak(); }
  at('2026-12-31T12:00:00'); const r = D.claimStreak(); assert.ok(r.box);
  assert.ok(D.awards().find((a) => a.id === 's7').ready);
  at('2027-01-01T12:00:00'); assert.deepEqual(D.claimStreak(), { sparks: 5 }); // восьмий день: нове коло
  at('2027-01-04T12:00:00'); assert.equal(D.streak().n, 1);
});
test('завдання: виконуються, нагорода один раз, щодня інші', () => {
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    reset(); at(`2027-02-${String(d).padStart(2, '0')}T12:00:00`);
    const qs = D.quests(); assert.equal(new Set(qs.map((q) => q.id)).size, 3); seen.add(qs.map((q) => q.id).join());
    assert.equal(D.claimQuest(qs[0].id), 0);
    for (let k = 0; k < 6; k++) for (const g of ['snake', 'song', 'whack', 'stack', 'math', 'flappy', 'catch', 'knife', 'breakout', 'orbit', 'ttt', 'emoji', D.dailyGame()]) D.report({ id: g, gain: 20, stars: 5, record: true, win: g === 'ttt' });
    const before = S.bank();
    for (const q of D.quests()) { assert.equal(q.n, q.goal, q.id); assert.equal(D.claimQuest(q.id), 15); assert.equal(D.claimQuest(q.id), 0); }
    assert.equal(S.bank(), before + 45);
  }
  assert.ok(seen.size > 20);
});
test('гра дня й досягнення спираються на справжні ігри', () => {
  const ids = GAMES.map((g) => g.id);
  for (const g of [...D.DAILY, ...D.WEEKLY]) assert.ok(ids.includes(g), g);
  assert.equal(D.PLAYABLE, GAMES.length - 2);
  reset(); assert.equal(D.awards().filter((a) => a.ready).length, 0);
  store.set('best.reaction', 200); assert.equal(D.claimAward('fast'), 30); assert.equal(D.claimAward('fast'), 0);
});
test('зимові речі зникають з продажу, але лишаються у власника', () => {
  reset(); S.earn(500); at('2026-12-25T12:00:00Z'); assert.ok(S.buy('bird4'));
  at('2027-01-09T12:00:00Z'); assert.equal(S.buy('gems4'), false); assert.ok(S.has('bird4')); assert.equal(S.buy('badge5'), false);
  assert.ok(!S.collected().some(Number.isNaN));
});
const cloud = () => { const m = new Map(); return { m, setItem: (k, v, cb) => { assert.ok(v.length <= 4096 && /^[A-Za-z0-9_-]+$/.test(k)); m.set(k, v); cb(null, true); }, getItem: (k, cb) => cb(null, m.get(k) ?? ''), getItems: (ks, cb) => cb(null, Object.fromEntries(ks.map((k) => [k, m.get(k) ?? '']))) }; };
test('хмара: новий телефон отримує все, старі дані не затирають нових', async () => {
  globalThis.Date = RealDate;
  const cs = cloud(); reset();
  store.set('stars', 70); store.set('best.snake', 30); store.set('best.reaction', 300); store.set('big', 'ї'.repeat(9000)); S.give('theme1');
  assert.equal(await startSync(cs, true, 5), false);
  const phone1 = new Map(mem);
  reset(); // другий телефон, порожній
  assert.equal(await startSync(cs, true, 5), true);
  assert.equal(S.bank(), 70); assert.ok(S.has('theme1')); assert.equal(store.get('big').length, 9000);
  await new Promise((r) => setTimeout(r, 5)); S.earn(-50); store.set('best.reaction', 250); await new Promise((r) => setTimeout(r, 40));
  mem.clear(); for (const [k, v] of phone1) mem.set(k, v); // знову перший: витрачене не повертається
  await startSync(cs, true, 5);
  assert.equal(S.bank(), 20); assert.equal(store.get('best.reaction'), 250); assert.equal(store.get('best.snake'), 30);
  assert.equal(await startSync({ getItem: (k, cb) => cb('fail'), setItem() {} }, true, 5).catch(() => 'err'), 'err');
  assert.equal(S.bank(), 20);
});
test('кімната: приймає лише чесне продовження партії', () => {
  const ok = () => true, a = { round: 1, moves: [4, 0] };
  assert.ok(better(a, { round: 1, moves: [4, 0, 2] }, ok)); assert.ok(better(a, { round: 2, moves: [] }, ok));
  for (const b of [null, {}, { round: 1, moves: [4] }, { round: 1, moves: [4, 1, 2] }, { round: 0, moves: [1, 2, 3] }, { round: 2, moves: 'x' }]) assert.equal(better(a, b, ok), false);
  assert.equal(better(a, { round: 1, moves: [4, 0, 0] }, () => false), false);
  assert.equal(codeGame(newCode('four')), 'four'); assert.equal(codeGame('912345'), null);
  assert.equal(startTarget('r_312345', GAMES), 'table.html?room=312345'); assert.equal(startTarget('r_112345', GAMES), 'duo.html?room=112345'); assert.equal(startTarget('r_912345', GAMES), null);
});
test('англійська: кожен напис на сторінках має переклад', async () => {
  reset(); store.set('lang', 'en');
  const { tr } = await import('../public/lang.js?en'), miss = [], P = new URL('../public/', import.meta.url);
  for (const f of fs.readdirSync(P).filter((x) => x.endsWith('.html'))) for (const m of fs.readFileSync(new URL(f, P), 'utf8').matchAll(/>([^<>]*[а-яіїєґ][^<>]*)</gi)) if (/[а-яіїєґ]/i.test(tr(m[1]))) miss.push(m[1]);
  for (const x of [...S.ITEMS.map((i) => i.name), ...Object.values(S.KINDS), ...GAMES.map((g) => g.title), ...D.AWARDS.flatMap((a) => [a.name, a.text])]) if (/[а-яіїєґ]/i.test(tr(x))) miss.push(x);
  for (const f of fs.readdirSync(new URL('games/', P))) { const { title, hint } = (await import(new URL('games/' + f, P))).default; for (const x of [title, hint]) if (/[а-яіїєґ]/i.test(tr(x))) miss.push(x); }
  assert.deepEqual(miss, []);
});
