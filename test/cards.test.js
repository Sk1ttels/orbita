import test from 'node:test';
import assert from 'node:assert/strict';
import { Durak, Holdem, deck, strength, handName } from '../public/cards.js';
const one = (x) => 'shdc'.indexOf(x[1]) * 20 + '23456789TJQKA'.indexOf(x[0]) + 2, C = (t) => t.split(' ').map(one);
const rnd = (n) => Math.floor(Math.random() * n);

test('дурень: 2–4 гравці, карти не зникають, партія закінчується навіть із махльожем', () => {
  const lost = [0, 0], notes = {}; let pogony = 0;
  for (let k = 0; k < 600; k++) {
    const n = 2 + (k % 3), g = k % 7 ? new Durak(n) : Durak.from(JSON.parse(JSON.stringify(new Durak(n))));
    let gone = 0, steps = 0;
    while (!g.over) {
      assert.ok(steps++ < 6000, 'зациклення');
      const p = g.next(() => true), was = g.table.length ? g.table.flatMap((t) => [t.a, t.d]).filter((c) => c != null).length : 0, taking = g.taking, seq = g.note.k;
      assert.ok(p >= 0);
      let m = g.bot(p);
      if (n === 3 && Math.random() < 0.15) m = [{ k: 'play', c: g.hands[p][rnd(g.hands[p].length)] }, { k: 'accuse', i: rnd(6), d: Math.random() < 0.5 }, { k: 'take' }, { k: 'pass' }, {}, null][rnd(6)];
      const ok = g.do(p, m);
      if (ok) notes[g.note.k] = (notes[g.note.k] ?? 0) + 1;
      const all = [...g.deck, ...g.hands.flat(), ...g.table.flatMap((t) => [t.a, t.d]).filter((c) => c != null)];
      assert.equal(new Set(all).size, all.length); 
      const lost0 = 36 - all.length - gone; // у биту йде лише стіл завершеного кону
      assert.ok(lost0 === 0 || (ok && !taking && !g.table.length && lost0 > 0 && lost0 <= was), `${seq} ${lost0}`); gone += lost0;
      assert.ok(g.table.length <= 6);
    }
    if (n === 2 && g.over.loser !== null) lost[g.over.loser]++;
    if (g.over.sixes) pogony++;
    assert.ok(g.over.sixes <= 4);
  }
  assert.ok(lost[0] > 50 && lost[1] > 50, String(lost));
  assert.ok(notes.caught > 20 && pogony > 0, JSON.stringify({ notes, pogony }));
});
// стіл із заданими картами: 0 нападає на 1, козир піка
const set = (hands, left = []) => { const g = new Durak(hands.length); Object.assign(g, { deck: left, trump: one('7s'), hands: hands.map(C), out: hands.map(() => false) }); g.bout(0); return g; };
test('махльож: спійманий захисник бере, спійманий нападник забирає карту', () => {
  let g = set(['9h 9d Kc', '6d 8c Ac'], C('7s 8s Js Qs Ks As Th Jh Qh Kh Ah Td'));
  assert.ok(g.do(0, { k: 'play', c: one('9h') })); assert.ok(g.do(1, { k: 'play', c: one('6d') })); // 6♦ не б’є 9♥
  assert.ok(!('bad' in g.view(0).table[0]) && !('badD' in g.view(0).table[0])); // підказки гравцеві немає
  assert.ok(g.do(0, { k: 'accuse', i: 0, d: true }));
  assert.equal(g.note.k, 'caught'); assert.ok(g.taking && g.hands[1].includes(one('6d')));
  assert.ok(g.do(0, { k: 'pass' })); assert.ok(g.hands[1].includes(one('9h'))); assert.equal(g.att, 0);
  g = set(['9h 6c Kc', 'Th 8c Ac'], C('7s 8s Js Qs Ks As Td Jh Qh Kh Ah 6d'));
  g.do(0, { k: 'play', c: one('9h') }); g.do(1, { k: 'play', c: one('Th') }); g.do(0, { k: 'play', c: one('Kc') });
  assert.equal(g.do(0, { k: 'accuse', i: 1 }), false); // на себе не скаржаться
  assert.ok(g.do(1, { k: 'accuse', i: 0 })); assert.equal(g.note.k, 'wrong'); assert.equal(g.do(1, { k: 'accuse', i: 1 }), false); // помилився: до кінця кону мовчить
});
test('махльож: непомічена карта лишається в биті', () => {
  const g = set(['9h Kc', '6d Ac'], C('7s 8s'));
  g.do(0, { k: 'play', c: one('9h') }); g.do(1, { k: 'play', c: one('6d') }, () => 0.99); assert.ok(g.do(0, { k: 'pass' }));
  assert.equal(g.note.k, 'beat'); assert.equal(g.att, 1);
});
test('погони: останні шістки дістаються дурневі', () => {
  let g = set(['6h 6d', '9c Tc Jc']);
  g.do(0, { k: 'play', c: one('6h') }); g.do(1, { k: 'take' }); g.do(0, { k: 'play', c: one('6d') }); g.do(0, { k: 'pass' });
  assert.deepEqual(g.over, { loser: 1, sixes: 2 });
  g = set(['8h 6d', '9h Tc Jc']);
  g.do(0, { k: 'play', c: one('8h') }); g.do(1, { k: 'take' }); g.do(0, { k: 'pass' }); g.do(0, { k: 'play', c: one('6d') }); g.do(1, { k: 'take' }); g.do(0, { k: 'pass' });
  assert.deepEqual(g.over, { loser: 1, sixes: 1 });
  g = set(['8h', '9h Tc']); g.do(0, { k: 'play', c: one('8h') }); g.do(1, { k: 'take' }); g.do(0, { k: 'pass' });
  assert.deepEqual(g.over, { loser: 1, sixes: 0 });
});
test('покер: порядок комбінацій', () => {
  const up = ['Ah Kd 9s 7c 5h 3d 2s', '2h 2d Ks 9c 8h 5d 3s', 'Ah Ad Ks 9c 8h 5d 3s', '2h 2d 3s 3c 8h Jd Ks', '2h 2d 2s 9c 8h Jd Ks', 'Ah 2d 3s 4c 5h 9d Ks', '2h 3d 4s 5c 6h 9d Ks', '2h 5h 9h Jh Kh 3d 4s', '2h 2d 2s 3c 3h 9d Ks', '2h 2d 2s 2c 3h 9d Ks', 'Ah 2h 3h 4h 5h 9d Ks', 'Th Jh Qh Kh Ah 9d Ks'].map((x) => strength(C(x)));
  for (let i = 1; i < up.length; i++) assert.ok(up[i] > up[i - 1], String(i));
  assert.equal(strength(C('Ah Ad Ks Kc Qh Qd 2s')), strength(C('Ah Ad Ks Kc Qh 3d 2s')));
  assert.equal(handName(C('2h 2d 2s 3c 3h 3d Ks')), 'Фул-хаус');
  assert.equal(new Set(deck(2)).size, 52);
});
test('покер: 2–4 гравці, фішки зберігаються, матч закінчується', () => {
  const wins = [0, 0];
  for (let k = 0; k < 240; k++) {
    const n = 2 + (k % 3), g = new Holdem(n);
    let steps = 0;
    while (g.winner === null) {
      assert.ok(steps++ < 9000);
      assert.equal(g.stacks.reduce((a, b) => a + b) + g.pool, n * 1000);
      assert.ok(g.stacks.every((x) => x >= 0 && Number.isInteger(x)));
      if (g.result) { g.deal(); continue; }
      const p = g.turn, r = g.range(p), x = Math.random();
      assert.ok(g.stacks[p] > 0 && !g.folded[p], 'хід без фішок');
      assert.ok(g.view((p + 1) % n).cards[p].every((c) => c === 0), 'чужі карти приховані');
      assert.ok(g.do(p, k % 6 === 0 && steps < 60 ? g.bot(p) : r && x < 0.3 ? { k: 'raise', to: x < 0.05 ? r.max : r.min } : { k: x > 0.9 && g.owe(p) ? 'fold' : 'call' }));
    }
    if (n === 2) wins[g.winner]++;
  }
  assert.ok(wins[0] > 15 && wins[1] > 15, String(wins));
});
test('покер: побічний банк і повернення зайвого', () => {
  const g = new Holdem(3); g.dealer = 2; g.stacks = [100, 500, 900]; g.total = 1500; g.deal(); // роздає 0, блайнди 1 і 2
  g.cards = [C('Ah Ad'), C('Kh Kd'), C('2c 7d')]; g.rest = C('As 9c 8h 4d 3s');
  assert.ok(g.do(0, { k: 'raise', to: 100 })); assert.ok(g.do(1, { k: 'raise', to: 500 })); assert.equal(g.do(2, { k: 'raise', to: 5000 }), false); assert.ok(g.do(2, { k: 'call' }));
  assert.deepEqual(g.result.wins, [300, 800, 0]); assert.deepEqual(g.stacks, [300, 800, 400]);
});
test('покер: бот сильніший за того, хто завжди зрівнює', () => {
  let bot = 0;
  for (let k = 0; k < 60; k++) { const g = new Holdem(2); while (g.winner === null) { if (g.result) g.deal(); else g.do(g.turn, g.turn ? g.bot(1) : { k: 'call' }); } bot += g.winner; }
  assert.ok(bot >= 27, `бот виграв ${bot} з 60`);
});
