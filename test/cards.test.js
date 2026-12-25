import test from 'node:test';
import assert from 'node:assert/strict';
import { Durak, Poker, deck, strength, handName } from '../public/cards.js';
const C = (t) => t.split(' ').map((x) => ({ r: '23456789TJQKA'.indexOf(x[0]) + 2, s: 'shdc'.indexOf(x[1]) }));

test('дурень: карти не зникають, партія закінчується, обидва можуть виграти', () => {
  const won = { 0: 0, 1: 0, draw: 0 };
  for (let k = 0; k < 400; k++) {
    const g = new Durak();
    let out = 0, steps = 0;
    while (g.over === null) {
      assert.ok(steps++ < 2000, 'зациклення');
      const p = g.turn, legal = g.hands[p].filter((c) => g.can(p, c));
      const m = p === 1 ? g.bot(1) : k % 2 ? g.bot(0) : legal.length && (Math.random() < 0.8 || !g.table.length) ? legal[0] : p === g.def ? 'take' : 'pass';
      if (m === 'take') assert.ok(g.take(p));
      else if (m === 'pass') { const n = g.taking ? 0 : g.table.flatMap((t) => [t.a, t.d]).length; assert.ok(g.pass(p)); out += n; } else assert.ok(g.play(p, m));
      const all = [...g.deck, ...g.hands.flat(), ...g.table.flatMap((t) => [t.a, t.d].filter(Boolean))];
      assert.equal(all.length + out, 36); assert.equal(new Set(all).size, all.length);
      assert.ok(g.table.length <= 6);
    }
    won[g.over]++;
  }
  assert.ok(won[0] > 60 && won[1] > 60, JSON.stringify(won));
});
test('дурень: чужу масть б’є лише козир', () => {
  const g = new Durak(); g.trump = { r: 6, s: 2 };
  const [a, b, c, d] = C('9s Ts Ah 6d');
  assert.deepEqual([g.beats(a, b), g.beats(b, a), g.beats(a, c), g.beats(a, d), g.beats(d, a)], [true, false, false, true, false]);
});
test('покер: порядок комбінацій', () => {
  const up = ['Ah Kd 9s 7c 5h 3d 2s', '2h 2d Ks 9c 8h 5d 3s', 'Ah Ad Ks 9c 8h 5d 3s', '2h 2d 3s 3c 8h Jd Ks', '2h 2d 2s 9c 8h Jd Ks', 'Ah 2d 3s 4c 5h 9d Ks', '2h 3d 4s 5c 6h 9d Ks', '2h 5h 9h Jh Kh 3d 4s', '2h 2d 2s 3c 3h 9d Ks', '2h 2d 2s 2c 3h 9d Ks', 'Ah 2h 3h 4h 5h 9d Ks', 'Th Jh Qh Kh Ah 9d Ks'].map((x) => strength(C(x)));
  for (let i = 1; i < up.length; i++) assert.ok(up[i] > up[i - 1], String(i));
  assert.equal(strength(C('Ah Ad Ks Kc Qh Qd 2s')), strength(C('Ah Ad Ks Kc Qh 3d 2s'))); // третя пара не рахується
  assert.equal(handName(C('2h 2d 2s 3c 3h 3d Ks')), 'Фул-хаус');
  assert.equal(deck(2).length, 52);
});
test('покер: фішки зберігаються, матч закінчується', () => {
  let wins = 0;
  for (let k = 0; k < 150; k++) {
    const g = new Poker();
    let steps = 0;
    for (;;) {
      assert.ok(steps++ < 5000);
      assert.equal(g.stacks[0] + g.stacks[1] + g.pool, 2000);
      assert.ok(g.stacks.every((x) => x >= 0 && Number.isInteger(x)));
      if (g.result) { if (g.winner !== null) break; g.deal(); continue; }
      assert.ok(g.stacks[g.turn] > 0, 'хід без фішок');
      const r = g.range, x = Math.random();
      if (g.turn === 1 && k % 5 === 0) assert.ok(g.act(...g.bot()));
      else if (r && x < 0.3) assert.ok(g.act('raise', x < 0.05 ? r.max : r.min));
      else g.act(x > 0.9 && g.owe ? 'fold' : 'call');
    }
    wins += g.winner === 0;
  }
  assert.ok(wins > 30 && wins < 120, String(wins));
});
test('покер: зайва ставка повертається, меншу фішку не обдурити', () => {
  const g = new Poker(); g.button = 1; g.deal(); // роздає 0
  g.stacks = [900, 100]; g.bets = [10, 20]; g.total = 1030; g.turn = 0;
  assert.equal(g.act('raise', 5), false);
  g.act('raise', 910); g.act('call');
  assert.equal(g.board.length, 5); assert.equal(g.result.pot, 240); assert.equal(g.stacks[0] + g.stacks[1], 1030);
});
test('покер: бот сильніший за того, хто завжди зрівнює', () => {
  let bot = 0;
  for (let k = 0; k < 60; k++) { const g = new Poker(); while (g.winner === null) { if (g.result) g.deal(); else if (g.turn === 1) g.act(...g.bot()); else g.act('call'); } bot += g.winner === 1; }
  assert.ok(bot >= 27, `бот виграв ${bot} з 60`);
});
