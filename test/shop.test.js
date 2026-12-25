import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
await import('../public/theme.js');
const S = await import('../public/shop.js');
const { FLAIR } = await import('../supabase/functions/tg/handler.js');
const { Snake } = await import('../public/logic.js');
const { Blocks } = await import('../public/logic2.js');
const { Game } = await import('../public/engine.js');
const reset = (o = {}) => { mem.clear(); for (const [k, v] of Object.entries(o)) mem.set('orbit.' + k, JSON.stringify(v)); };

test('старі кораблі й іскри зберігаються', () => {
  reset({ stars: 33, owned: [0, 2], skin: 2 });
  assert.equal(S.bank(), 33);
  assert.equal(S.current('ship').name, 'Корал');
  assert.ok(S.has('ship2') && !S.has('ship1'));
});
test('покупка: без грошей ні, двічі ні, чуже не вдягнути', () => {
  reset({ stars: 59 });
  assert.equal(S.buy('theme1'), false);
  assert.equal(S.wear('theme1'), false);
  S.earn(41);
  assert.equal(S.buy('theme1'), true);
  assert.equal(S.buy('theme1'), false);
  assert.equal(S.bank(), 40);
  assert.ok(S.wear('theme1'));
  assert.equal(S.current('theme').name, 'Неон');
  assert.equal(S.buy('nope'), false);
});
test('скринька: шанси й повтори', () => {
  reset({ stars: 24 });
  assert.equal(S.openBox(), null);
  let items = 0;
  for (let i = 0; i < 4000; i++) { reset({ stars: 25 }); const r = S.openBox(); if (r.item) { items++; assert.ok(S.has(r.item.id) && S.bank() === 0); } else assert.ok(r.sparks >= 5 && r.sparks <= 25 && S.bank() === r.sparks); }
  assert.ok(Math.abs(items / 4000 - 0.3) < 0.04, String(items));
  reset({ stars: 25 }); S.give(S.inBox[0].id);
  assert.deepEqual(S.openBox(() => 0), { item: S.inBox[0], repeat: true, sparks: 10 });
});
test('статус: сервер приймає все, що продає Крамниця', () => {
  const st = S.ITEMS.filter((i) => i.cost && ['badge', 'title', 'legend'].includes(i.kind));
  assert.equal(st.length, 8);
  for (const i of st) assert.match(i.id, FLAIR);
  reset({ stars: 9999 }); for (const id of ['badge4', 'title2', 'legend']) { S.buy(id); S.wear(id); }
  assert.equal(S.flair(), 'badge4|title2|legend');
  assert.deepEqual(S.readFlair(S.flair()), { badge: '👑', title: 'Меломан', gold: true });
  assert.deepEqual(S.readFlair('<b>|x'), { badge: '', title: '', gold: false });
  for (const i of S.ITEMS.filter((x) => x.kind === 'theme')) assert.ok(globalThis.THEMES[i.id]);
});
test('друге життя: партія справді триває', () => {
  const s = new Snake(); while (s.step() !== 'die'); s.eaten = 9; s.revive();
  assert.equal(s.dead, false); assert.equal(s.eaten, 9); assert.notEqual(s.step(), 'die');
  const b = new Blocks(); while (!b.over) b.drop(); b.revive();
  assert.equal(b.over, false); b.drop(); assert.equal(b.over, false);
  const g = new Game(); g.tap(); while (!g.over) g.step(1 / 120); g.revive();
  for (let i = 0; i < 60; i++) g.step(1 / 120);
  assert.equal(g.over, false);
});
