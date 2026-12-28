import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../public/logic2.js';
import { GAMES } from '../public/catalog.js';

test('каталог: 29 ігор і Melodix, у кожної є файл', () => {
  assert.equal(GAMES.length, 31);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 31);
  for (const g of GAMES) if (!['orbit', 'melodix', 'arena'].includes(g.id)) assert.ok(fs.existsSync(new URL(`../public/games/${g.id}.js`, import.meta.url)), g.id);
});
test('блоки: повний рядок зникає, випадкова гра закінчується', () => {
  const g = new L.Blocks();
  g.grid[19] = [1, 1, 1, 0, 0, 0, 0, 1, 1, 1];
  g.p = { k: 0, m: L.SHAPES[0], x: 3, y: -1 };
  assert.equal(g.drop(), 1);
  assert.equal(g.points, 100);
  assert.ok(g.grid[19].every((v) => !v));
  for (let k = 0; k < 30; k++) {
    const q = new L.Blocks(); let n = 0;
    while (!q.over) { q.move(Math.random() < 0.5 ? -1 : 1); q.rotate(); q.drop(); assert.ok(++n < 5000); assert.equal(q.grid.length, 20); }
  }
});
test('три в ряд: поле без готових збігів, є хід, каскади завершуються', () => {
  for (let k = 0; k < 100; k++) {
    let b = L.newGems(7, 6);
    assert.equal(L.matches(b, 7).size, 0);
    b = L.swapped(b, ...L.findMove(b, 7));
    let n = 0, hit = L.matches(b, 7);
    assert.ok(hit.size >= 3);
    while (hit.size) { b = L.collapse(b, hit, 7, 6).board; assert.ok(b.every((v) => v >= 0 && v < 6) && b.length === 49); hit = L.matches(b, 7); assert.ok(++n < 200); }
  }
  assert.equal(L.adjacent(6, 7, 7), false);
});
test('п’ятнашки: завжди розв’язні', () => {
  for (let k = 0; k < 200; k++) {
    const b = L.new15(), t = b.filter(Boolean);
    let inv = 0;
    t.forEach((v, i) => { for (let j = i + 1; j < 15; j++) if (t[j] < v) inv++; });
    assert.equal((inv + Math.floor(b.indexOf(0) / 4)) % 2, 1);
  }
  const s = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14, 15];
  assert.ok(L.done15(L.push15(s, 15)));
  assert.equal(L.push15(s, 0) !== null, true);
  assert.equal(L.push15(s, 1), null);
});
test('світло: натиск двічі нічого не змінює, рівень непорожній', () => {
  for (let k = 1; k < 30; k++) { const b = L.newLights(k); assert.ok(b.some(Boolean)); assert.deepEqual(L.press(L.press(b, k % 25), k % 25), b); }
});
test('хрестики: точний бот не програє', () => {
  for (let k = 0; k < 40; k++) {
    let b = Array(9).fill(''), me = k % 2 === 0;
    while (!L.line3(b) && !b.every(Boolean)) {
      const f = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      b[me ? L.best3(b, 'O', 'X') : f[Math.floor(Math.random() * f.length)]] = me ? 'O' : 'X';
      me = !me;
    }
    const l = L.line3(b); if (l) assert.equal(b[l[0]], 'O');
  }
});
test('чотири в ряд: бот завершує й блокує', () => {
  const b = Array(42).fill(0); for (const i of [35, 36, 37]) b[i] = 2;
  assert.equal(L.best4(b, 2), 3);
  const q = Array(42).fill(0); for (const i of [35, 36, 37]) q[i] = 1;
  assert.equal(L.best4(q, 3), 3);
  const t = performance.now(); L.best4(Array(42).fill(0), 5); assert.ok(performance.now() - t < 1000);
});
test('слово: підказки й словник', () => {
  assert.deepEqual(L.judge('казка', 'школа'), ['near', 'miss', 'miss', 'miss', 'hit']);
  assert.deepEqual(L.judge('лллла', 'школа'), ['miss', 'miss', 'miss', 'hit', 'hit']);
  assert.ok(L.WORDS.length > 80);
  assert.equal(new Set(L.WORDS).size, L.WORDS.length);
  assert.ok(L.WORDS.every((w) => /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя]{5}$/.test(w)));
});
