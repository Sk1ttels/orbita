// Правила ігор без DOM, щоб їх можна було тестувати на Node.

// --- 2048 ---
let nextId = 1;
export function addTile(tiles, rng = Math.random) {
  const free = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!tiles.some((t) => t.r === r && t.c === c)) free.push([r, c]);
  if (!free.length) return tiles;
  const [r, c] = free[Math.floor(rng() * free.length)];
  nextId = Math.max(nextId, ...tiles.map((t) => t.id + 1));
  return [...tiles, { id: nextId++, v: rng() < 0.9 ? 2 : 4, r, c }];
}
export function slide(tiles, dir) {
  const row = dir === 'left' || dir === 'right', rev = dir === 'right' || dir === 'down';
  const out = [], gone = [], merged = [];
  let gained = 0, moved = false;
  for (let line = 0; line < 4; line++) {
    const list = tiles.filter((t) => (row ? t.r : t.c) === line)
      .sort((a, b) => (row ? a.c - b.c : a.r - b.r) * (rev ? -1 : 1));
    let pos = 0, last = null;
    for (const t of list) {
      const same = last && last.v === t.v && !merged.includes(last.id);
      const k = same ? pos - 1 : pos++, at = rev ? 3 - k : k;
      const n = { ...t, r: row ? line : at, c: row ? at : line };
      if (n.r !== t.r || n.c !== t.c) moved = true;
      if (same) { last.v *= 2; gained += last.v; merged.push(last.id); gone.push(n); } else { out.push(n); last = n; }
    }
  }
  return { tiles: out, gone, merged, gained, moved };
}
export const stuck = (tiles) => tiles.length === 16 && !['left', 'up'].some((d) => slide(tiles, d).moved);

// --- Змійка ---
export const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
export class Snake {
  constructor(n = 15, rng = Math.random) {
    this.n = n; this.rng = rng; this.dir = 'right'; this.queue = []; this.eaten = 0; this.dead = false; this.tail = null;
    const m = n >> 1;
    this.body = [[4, m], [3, m], [2, m]];
    this.feed();
  }
  has(x, y, list = this.body) { return list.some(([a, b]) => a === x && b === y); }
  feed() {
    const free = [];
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) if (!this.has(x, y)) free.push([x, y]);
    this.food = free.length ? free[Math.floor(this.rng() * free.length)] : null;
  }
  turn(d) {
    const last = this.queue.at(-1) ?? this.dir;
    const [a, b] = DIRS[last], [x, y] = DIRS[d];
    if (a * x + b * y === 0 && this.queue.length < 3) this.queue.push(d);
  }
  revive() {
    const m = this.n >> 1;
    Object.assign(this, { body: [[4, m], [3, m], [2, m]], dir: 'right', queue: [], tail: null, dead: false });
    if (!this.food || this.has(...this.food)) this.feed();
  }
  step() {
    this.dir = this.queue.shift() ?? this.dir;
    const [dx, dy] = DIRS[this.dir], x = this.body[0][0] + dx, y = this.body[0][1] + dy;
    const eat = this.food && x === this.food[0] && y === this.food[1];
    if (x < 0 || y < 0 || x >= this.n || y >= this.n || this.has(x, y, eat ? this.body : this.body.slice(0, -1))) {
      this.dead = true;
      return 'die';
    }
    this.body.unshift([x, y]);
    this.tail = eat ? null : this.body.pop();
    if (!eat) return null;
    this.eaten++;
    this.feed();
    return this.food ? 'eat' : 'win';
  }
}

// --- Вежа --- x = лівий край
export function dropBlock(base, x, w, tolerance = 5) {
  if (Math.abs(x - base.x) <= tolerance) return { x: base.x, w, perfect: true, cut: null };
  const l = Math.max(x, base.x), r = Math.min(x + w, base.x + base.w);
  if (r - l <= 0) return null;
  return { x: l, w: r - l, perfect: false, cut: x < base.x ? { x, w: l - x } : { x: r, w: x + w - r } };
}

// --- Сапер ---
export class Mines {
  constructor(w = 8, h = 10, count = 12, rng = Math.random) {
    Object.assign(this, { w, h, count, rng, ready: false, over: null });
    this.cells = Array.from({ length: w * h }, () => ({ mine: false, n: 0, open: false, flag: false }));
  }
  near(i) {
    const x = i % this.w, y = Math.floor(i / this.w), out = [];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if ((a || b) && x + a >= 0 && x + a < this.w && y + b >= 0 && y + b < this.h) out.push(i + a + b * this.w);
    }
    return out;
  }
  lay(first) {
    const safe = new Set([first, ...this.near(first)]);
    const pool = this.cells.map((_, i) => i).filter((i) => !safe.has(i));
    for (let k = 0; k < this.count; k++) this.cells[pool.splice(Math.floor(this.rng() * pool.length), 1)[0]].mine = true;
    this.cells.forEach((c, i) => { c.n = this.near(i).filter((j) => this.cells[j].mine).length; });
    this.ready = true;
  }
  open(i) {
    const c = this.cells[i];
    if (this.over || c.flag) return this.over;
    if (!this.ready) this.lay(i);
    if (c.open) { // тап по цифрі, коли всі прапорці поруч стоять
      const near = this.near(i);
      if (!c.n || near.filter((j) => this.cells[j].flag).length !== c.n) return null;
      for (const j of near) if (!this.cells[j].open && !this.cells[j].flag) this.open(j);
      return this.over;
    }
    if (c.mine) { c.open = true; return (this.over = 'boom'); }
    const stack = [i];
    while (stack.length) {
      const k = stack.pop(), q = this.cells[k];
      if (q.open || q.flag) continue;
      q.open = true;
      if (!q.n) stack.push(...this.near(k));
    }
    if (this.cells.every((q) => q.open || q.mine)) this.over = 'win';
    return this.over;
  }
  flag(i) { const c = this.cells[i]; if (!this.over && !c.open) c.flag = !c.flag; }
  get left() { return this.count - this.cells.filter((c) => c.flag).length; }
}

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// startapp: g_<гра> або d_<base64url>: дуель Melodix (рядок 1: очки суперника, далі «виконавець\tназва»)
export function startTarget(param, games) {
  if (typeof param !== 'string') return null;
  if (param.startsWith('g_')) {
    // g_emoji_12: загадка №12, яку надіслав друг
    const [, id, n] = param.match(/^g_([a-z0-9]+)(?:_(\d{1,3}))?$/) ?? [], href = games.find((g) => g.id === id)?.href;
    return href ? href + (n && id === 'emoji' ? `&n=${n}` : '') : null;
  }
  if (/^r_[1-4]\d{5}$/.test(param)) return `${param[2] < 3 ? 'duo' : 'table'}.html?room=${param.slice(2)}`;
  if (!param.startsWith('d_')) return null;
  try {
    const raw = atob(param.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
    const [points, ...rows] = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))).split('\n');
    const t = rows.map((r) => r.split('\t')).filter((r) => r.length === 2 && r[0] && r[1]);
    if (!t.length || t.length > 10) return null;
    const bytes = new TextEncoder().encode(JSON.stringify({ t, s: /^\d+$/.test(points) ? Number(points) : null }));
    return '../Melodix/#duel=' + btoa(String.fromCharCode(...bytes));
  } catch { return null; }
}
