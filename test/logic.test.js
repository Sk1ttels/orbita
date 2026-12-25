import test from 'node:test';
import assert from 'node:assert/strict';
import { addTile, slide, stuck, Snake, dropBlock, Mines, shuffle } from '../public/logic.js';

const row = (...v) => v.map((x, c) => ({ id: c + 1, v: x, r: 0, c })).filter((t) => t.v);
const read = (tiles) => { const a = [0, 0, 0, 0]; for (const t of tiles) a[t.c] = t.v; return a; };
test('2048: злиття', () => {
  assert.deepEqual(read(slide(row(2, 2, 2, 2), 'left').tiles), [4, 4, 0, 0]);
  assert.deepEqual(read(slide(row(2, 2, 2, 0), 'right').tiles), [0, 0, 2, 4]);
  assert.deepEqual(read(slide(row(4, 2, 2, 0), 'left').tiles), [4, 4, 0, 0]);
  assert.equal(slide(row(2, 4, 0, 0), 'left').moved, false);
  assert.equal(slide(row(2, 0, 0, 2), 'left').gained, 4);
});
test('2048: випадкові партії закінчуються, плитки не накладаються', () => {
  for (let g = 0; g < 50; g++) {
    let t = addTile(addTile([])), n = 0;
    while (!stuck(t)) {
      const m = slide(t, ['left', 'up', 'right', 'down'][Math.floor(Math.random() * 4)]);
      if (!m.moved) continue;
      assert.equal(m.tiles.reduce((s, x) => s + x.v, 0), t.reduce((s, x) => s + x.v, 0));
      t = addTile(m.tiles);
      assert.equal(new Set(t.map((x) => x.r * 4 + x.c)).size, t.length);
      assert.equal(new Set(t.map((x) => x.id)).size, t.length);
      assert.ok(++n < 5000);
    }
  }
});
test('змійка: ріст, розворот заборонено, стіна', () => {
  const s = new Snake(15);
  s.food = [5, 7];
  assert.equal(s.step(), 'eat');
  assert.equal(s.body.length, 4);
  s.turn('left');
  assert.equal(s.queue.length, 0);
  s.food = [0, 0];
  let e; while (!(e = s.step())); 
  assert.equal(e, 'die');
});
test('вежа: рівно, зріз, повз', () => {
  assert.deepEqual(dropBlock({ x: 100, w: 100 }, 103, 100), { x: 100, w: 100, perfect: true, cut: null });
  assert.deepEqual(dropBlock({ x: 100, w: 100 }, 130, 100), { x: 130, w: 70, perfect: false, cut: { x: 200, w: 30 } });
  assert.deepEqual(dropBlock({ x: 100, w: 100 }, 80, 100), { x: 100, w: 80, perfect: false, cut: { x: 80, w: 20 } });
  assert.equal(dropBlock({ x: 100, w: 100 }, 200, 100), null);
});
test('сапер: перший хід безпечний, перемога й міна', () => {
  for (let k = 0; k < 300; k++) {
    const g = new Mines(), first = k % 80;
    assert.notEqual(g.open(first), 'boom');
    assert.equal(g.cells[first].n, 0);
    assert.equal(g.cells.filter((c) => c.mine).length, 12);
    if (k % 2) { g.cells.forEach((c, i) => { if (!c.mine && !c.open) g.open(i); }); assert.equal(g.over, 'win'); }
    else if (!g.over) assert.equal(g.open(g.cells.findIndex((c) => c.mine)), 'boom');
  }
});
test('перемішування зберігає набір', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
});
