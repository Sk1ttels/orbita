// Правила додаткових ігор без DOM.
import { shuffle } from './logic.js';

// --- Блоки ---
export const SHAPES = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  [[0, 1, 1], [1, 1, 0], [0, 0, 0]], [[1, 1, 0], [0, 1, 1], [0, 0, 0]], [[1, 0, 0], [1, 1, 1], [0, 0, 0]], [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
];
export class Blocks {
  constructor(rng = Math.random) {
    Object.assign(this, { w: 10, h: 20, rng, bag: [], lines: 0, points: 0, over: false });
    this.grid = Array.from({ length: 20 }, () => Array(10).fill(0));
    this.next = this.draw();
    this.spawn();
  }
  get level() { return 1 + Math.floor(this.lines / 8); }
  draw() { if (!this.bag.length) this.bag = shuffle([0, 1, 2, 3, 4, 5, 6], this.rng); return this.bag.pop(); }
  spawn() {
    const k = this.next, m = SHAPES[k];
    this.next = this.draw();
    this.p = { k, m, x: Math.floor((10 - m.length) / 2), y: k === 0 ? -1 : 0 };
    if (!this.fits(this.p)) this.over = true;
  }
  cells(p = this.p) { const o = []; p.m.forEach((r, y) => r.forEach((v, x) => v && o.push([p.x + x, p.y + y]))); return o; }
  fits(p) { return this.cells(p).every(([x, y]) => x >= 0 && x < 10 && y < 20 && (y < 0 || !this.grid[y][x])); }
  try(d) { const q = { ...this.p, ...d }; if (this.over || !this.fits(q)) return false; this.p = q; return true; }
  move(dx) { return this.try({ x: this.p.x + dx }); }
  rotate() {
    const m = this.p.m.map((_, i) => this.p.m.map((r) => r[i]).reverse());
    return [0, 1, -1, 2, -2].some((d) => this.try({ m, x: this.p.x + d })) || this.try({ m, y: this.p.y - 1 });
  }
  // число: фігура лягла і зникло стільки рядків; null: просто опустилась
  down() {
    if (this.over || this.try({ y: this.p.y + 1 })) return null;
    for (const [x, y] of this.cells()) if (y >= 0) this.grid[y][x] = this.p.k + 1;
    const left = this.grid.filter((r) => r.some((v) => !v)), n = 20 - left.length;
    this.grid = [...Array.from({ length: n }, () => Array(10).fill(0)), ...left];
    this.points += [0, 100, 300, 500, 800][n] * this.level;
    this.lines += n;
    this.spawn();
    return n;
  }
  // друге життя: прибираємо верхню половину поля
  revive() { for (let y = 0; y < 12; y++) this.grid[y] = Array(10).fill(0); this.over = false; this.spawn(); }
  ghost() { let q = this.p; while (this.fits({ ...q, y: q.y + 1 })) q = { ...q, y: q.y + 1 }; return q; }
  drop() { if (this.over) return null; this.p = this.ghost(); return this.down(); }
}

// --- Три в ряд --- поле n×n одним масивом
export function matches(b, n) {
  const hit = new Set();
  for (let i = 0; i < n * n; i++) {
    if (b[i] == null) continue;
    if (i % n < n - 2 && b[i] === b[i + 1] && b[i] === b[i + 2]) [i, i + 1, i + 2].forEach((k) => hit.add(k));
    if (i < n * (n - 2) && b[i] === b[i + n] && b[i] === b[i + 2 * n]) [i, i + n, i + 2 * n].forEach((k) => hit.add(k));
  }
  return hit;
}
export const swapped = (b, i, j) => { const c = [...b]; [c[i], c[j]] = [c[j], c[i]]; return c; };
export const adjacent = (i, j, n) => Math.abs((i % n) - (j % n)) + Math.abs(Math.floor(i / n) - Math.floor(j / n)) === 1;
export function findMove(b, n) {
  for (let i = 0; i < n * n; i++) for (const j of [i + 1, i + n]) if (j < n * n && adjacent(i, j, n) && matches(swapped(b, i, j), n).size) return [i, j];
  return null;
}
export function newGems(n, kinds, rng = Math.random) {
  for (;;) {
    const b = [];
    for (let i = 0; i < n * n; i++) {
      do b[i] = Math.floor(rng() * kinds);
      while ((i % n > 1 && b[i] === b[i - 1] && b[i] === b[i - 2]) || (i >= 2 * n && b[i] === b[i - n] && b[i] === b[i - 2 * n]));
    }
    if (findMove(b, n)) return b;
  }
}
export function collapse(b, hit, n, kinds, rng = Math.random) {
  const out = Array(n * n), fell = new Set();
  for (let c = 0; c < n; c++) {
    let to = n - 1;
    for (let r = n - 1; r >= 0; r--) if (!hit.has(r * n + c)) { out[to * n + c] = b[r * n + c]; if (to !== r) fell.add(to * n + c); to--; }
    for (; to >= 0; to--) { out[to * n + c] = Math.floor(rng() * kinds); fell.add(to * n + c); }
  }
  return { board: out, fell };
}

// --- П'ятнашки --- 0 = порожньо
export function push15(b, i) {
  const z = b.indexOf(0), row = Math.floor(i / 4) === Math.floor(z / 4), col = i % 4 === z % 4;
  if (i === z || (!row && !col)) return null;
  const s = (row ? 1 : 4) * Math.sign(i - z), c = [...b];
  for (let k = z; k !== i; k += s) c[k] = c[k + s];
  c[i] = 0;
  return c;
}
export const done15 = (b) => b.every((v, i) => v === (i + 1) % 16);
export function new15(rng = Math.random) {
  let b = Array.from({ length: 16 }, (_, i) => (i + 1) % 16);
  do for (let k = 0; k < 200; k++) b = push15(b, Math.floor(rng() * 16)) ?? b; while (done15(b));
  return b;
}

// --- Світло --- 5×5
export function press(b, i) {
  const x = i % 5, y = Math.floor(i / 5), c = [...b];
  for (const [a, d] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + a >= 0 && x + a < 5 && y + d >= 0 && y + d < 5) c[i + a + d * 5] = !c[i + a + d * 5];
  return c;
}
export function newLights(level, rng = Math.random) {
  let b;
  do {
    b = Array(25).fill(false);
    for (const i of shuffle([...b.keys()], rng).slice(0, Math.min(2 + level, 14))) b = press(b, i);
  } while (!b.some(Boolean));
  return b;
}

// --- Хрестики-нулики ---
const L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const line3 = (b) => L3.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) ?? null;
const free3 = (b) => b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
export function best3(b, me, foe) {
  const rate = (q, turn, d) => {
    if (line3(q)) return turn === me ? d - 10 : 10 - d;
    const f = free3(q);
    if (!f.length) return 0;
    const v = f.map((i) => { const c = [...q]; c[i] = turn; return rate(c, turn === me ? foe : me, d + 1); });
    return turn === me ? Math.max(...v) : Math.min(...v);
  };
  let top = -99, at = -1;
  for (const i of free3(b)) { const c = [...b]; c[i] = me; const v = rate(c, foe, 1); if (v > top) { top = v; at = i; } }
  return at;
}

// --- Чотири в ряд --- 7×6, 0 порожньо, 1 гравець, 2 бот
const L4 = [];
for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) for (const [a, d] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
  if (x + 3 * a >= 0 && x + 3 * a < 7 && y + 3 * d < 6) L4.push([0, 1, 2, 3].map((k) => (y + d * k) * 7 + x + a * k));
}
export const line4 = (b) => L4.find((l) => b[l[0]] && l.every((i) => b[i] === b[l[0]])) ?? null;
export const landing = (b, c) => { for (let y = 5; y >= 0; y--) if (!b[y * 7 + c]) return y * 7 + c; return -1; };
const worth = (b) => {
  let s = 0;
  for (const l of L4) {
    let a = 0, f = 0;
    for (const i of l) { if (b[i] === 2) a++; else if (b[i] === 1) f++; }
    if (!f) s += [0, 1, 6, 30, 0][a]; else if (!a) s -= [0, 1, 6, 34, 0][f];
  }
  return s;
};
export function best4(b, depth = 5, rng = Math.random) {
  const q = [...b];
  const go = (who, d, lo, hi) => {
    if (line4(q)) return who === 2 ? -10000 - d : 10000 + d;
    if (!d) return worth(q);
    let any = false;
    for (const c of [3, 2, 4, 1, 5, 0, 6]) {
      const i = landing(q, c);
      if (i < 0) continue;
      any = true;
      q[i] = who; const v = go(3 - who, d - 1, lo, hi); q[i] = 0;
      if (who === 2) lo = Math.max(lo, v); else hi = Math.min(hi, v);
      if (lo >= hi) break;
    }
    return any ? (who === 2 ? lo : hi) : 0;
  };
  let top = -Infinity, at = -1;
  for (const c of [3, 2, 4, 1, 5, 0, 6]) {
    const i = landing(q, c);
    if (i < 0) continue;
    q[i] = 2; const v = go(1, depth - 1, -Infinity, Infinity) + rng() * 4; q[i] = 0;
    if (v > top) { top = v; at = c; }
  }
  return at;
}

// --- Слово ---
export const WORDS = 'книга вікно місто ранок вечір сонце земля трава весна осінь зірка казка школа берег хмара лампа стіна двері кухня ложка чашка цукор масло гриби груша вишня слива диван шапка сукня туфлі кішка песик білка заєць ворон сокіл качка козак річка озеро поїзд літак човен метро площа театр музей танок пісня фарба олень жабка павук комар спорт слово буква цифра число розум серце плече любов тепло холод мороз вітер туман метал пісок глина попіл кавун лимон банан салат пиріг халва горіх онука сусід лікар учень кухар пілот актор замок місяць'.split(' ').filter((w) => w.length === 5);
export function judge(guess, answer) {
  const out = Array(5).fill('miss'), rest = [];
  for (let i = 0; i < 5; i++) if (guess[i] === answer[i]) out[i] = 'hit'; else rest.push(answer[i]);
  for (let i = 0; i < 5; i++) {
    const k = out[i] === 'hit' ? -1 : rest.indexOf(guess[i]);
    if (k >= 0) { out[i] = 'near'; rest.splice(k, 1); }
  }
  return out;
}
