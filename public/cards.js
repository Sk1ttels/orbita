// Карти: правила «Дурня» й покеру та бот до них. Карта: число s * 20 + r, де r 2..14, s 0..3: масті ♠ ♥ ♦ ♣.
export const SUITS = ['♠', '♥', '♦', '♣'].map((x) => x + '\uFE0E');
export const rank = (r) => ((globalThis.LANG === 'en' ? { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } : { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' })[r] ?? String(r));
export const deck = (from) => [0, 1, 2, 3].flatMap((s) => Array.from({ length: 15 - from }, (_, i) => s * 20 + from + i));

export const R = (c) => c % 20, M = (c) => Math.floor(c / 20);
const mix = (list, rng) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

// --- Підкидний дурень на 2–4 гравців, 36 карт, з махльожем і погонами.
// Покласти можна будь-яку карту. Нечесну інші можуть показати: тоді вона повертається, а винного покарано.
export class Durak {
  constructor(n = 2, { rng = Math.random, cards } = {}) {
    this.n = n;
    this.deck = cards ?? mix(deck(6), rng);
    this.trump = this.deck[0]; // лежить знизу, її беруть останньою
    this.hands = Array.from({ length: n }, () => this.deck.splice(-6));
    this.out = Array(n).fill(false);
    this.over = null; // { loser: місце або null (нічия), sixes: погони }
    this.note = { n: 0, k: 'start' };
    const low = this.hands.map((h) => Math.min(99, ...h.filter((c) => M(c) === M(this.trump)).map(R)));
    this.bout(low.indexOf(Math.min(...low)));
  }
  static from(data) { return Object.assign(Object.create(Durak.prototype), data); }
  after(p) { do p = (p + 1) % this.n; while (this.out[p]); return p; }
  bout(att) {
    this.att = att;
    this.def = this.after(att);
    this.table = []; // { a, d, by, bad, badD, seen, seenD }
    this.taking = false;
    this.limit = Math.min(6, this.hands[this.def].length);
    for (const k of ['passed', 'blind', 'barred']) this[k] = Array(this.n).fill(false);
    this.sixes = Array(this.n).fill(0); // скільки шісток підряд гравець поклав останніми
  }
  say(k, who) { this.note = { n: this.note.n + 1, k, who }; return true; }
  get open() { return this.taking ? undefined : this.table.find((t) => t.d == null); }
  can(p) { // чи є в гравця хід
    if (this.over || this.out[p]) return false;
    if (this.open) return p === this.def;
    return this.table.length ? p !== this.def && !this.passed[p] : p === this.att;
  }
  beats(a, d) { return M(d) === M(a) ? R(d) > R(a) : M(d) === M(this.trump); }
  fair(p, c) { return this.open ? this.beats(this.open.a, c) : !this.table.length || this.table.some((t) => R(t.a) === R(c) || (t.d != null && R(t.d) === R(c))); }
  room(p) { return this.table.length < this.limit && !this.barred[p]; }
  wake() { this.passed = this.passed.map((_, p) => this.barred[p]); }
  do(p, m, rng = Math.random) {
    if (!Number.isInteger(p) || !m || this.over || this.out[p] !== false) return false;
    if (m.k === 'accuse') return this.accuse(p, m.i, m.d === true);
    if (!this.can(p)) return false;
    if (m.k === 'play') {
      const h = this.hands[p], at = h.indexOf(m.c), t = this.open, bad = at >= 0 && !this.fair(p, m.c);
      if (at < 0 || (!t && !this.room(p))) return false;
      h.splice(at, 1);
      const seen = bad ? this.hands.map(() => rng() < 0.4) : []; // хто з ботів помітить
      if (t) Object.assign(t, { d: m.c, badD: bad, seenD: seen });
      else this.table.push({ a: m.c, d: null, by: p, bad, seen });
      this.sixes[p] = !t && R(m.c) === 6 ? this.sixes[p] + 1 : 0;
      this.wake();
      if (!this.open) this.settle();
      return this.say('play', p);
    }
    if (m.k === 'take' && p === this.def) { this.taking = true; this.wake(); this.settle(); return this.say('take', p); }
    if (m.k === 'pass' && p !== this.def && this.table.length) { this.passed[p] = true; this.settle(); return true; }
    return false;
  }
  accuse(p, i, d) {
    const t = Number.isInteger(i) ? this.table[i] : null, who = d ? this.def : t?.by;
    if (!t || (d && t.d == null) || who === p || this.blind[p]) return false;
    if (!(d ? t.badD : t.bad)) { this.blind[p] = true; return this.say('wrong', p); }
    if (d) { // той, хто відбивався нечесно, забирає карту й бере стіл
      this.hands[this.def].push(t.d);
      t.d = null; t.badD = false;
      this.taking = true;
    } else { // підкинув зайве: карта назад, і до кінця кону він не підкидає
      this.table.splice(i, 1);
      this.hands[t.by].push(t.a);
      if (t.d != null) this.hands[this.def].push(t.d);
      this.barred[t.by] = true;
      this.sixes[t.by] = 0;
    }
    this.wake();
    this.settle();
    return this.say('caught', who);
  }
  // кон закінчено, коли всі, хто нападає, сказали «бито»
  settle() {
    if (this.over || this.open || !this.table.length || this.hands.some((_, p) => p !== this.def && !this.out[p] && !this.passed[p])) return;
    const { taking, def, att, sixes } = this;
    if (taking) this.hands[def].push(...this.table.flatMap((t) => [t.a, t.d]).filter((c) => c != null));
    const order = [att];
    for (let p = this.after(att); p !== att; p = this.after(p)) if (p !== def) order.push(p);
    for (const p of [...order, def]) while (this.hands[p].length < 6 && this.deck.length) this.hands[p].push(this.deck.pop());
    const gone = [];
    if (!this.deck.length) this.hands.forEach((h, p) => { if (!h.length && !this.out[p]) { this.out[p] = true; gone.push(p); } });
    const left = this.hands.map((_, p) => p).filter((p) => !this.out[p]);
    this.table = [];
    this.taking = false;
    this.say(taking ? 'took' : 'beat', def);
    if (left.length < 2) {
      const loser = left[0] ?? null;
      this.over = { loser, sixes: loser === def ? Math.max(0, ...gone.map((p) => sixes[p])) : 0 };
    } else this.bout(taking ? this.after(def) : this.out[def] ? this.after(def) : def);
  }
  // що бачить гравець p: чужих карт і нечесних позначок тут немає
  view(p) {
    return { game: 'durak', me: p, hand: this.hands[p], counts: this.hands.map((h) => h.length), out: this.out, deck: this.deck.length, trump: this.trump, table: this.table.map(({ a, d, by }) => ({ a, d, by })),
      att: this.att, def: this.def, taking: this.taking, can: this.can(p), blind: this.blind[p], over: this.over, note: this.note };
  }
  suspect(p) { // бот помітив махльож
    if (this.over || this.out[p] || this.blind[p]) return null;
    for (const [i, t] of this.table.entries()) {
      if (t.d != null && t.badD && t.seenD[p] && p !== this.def) return { k: 'accuse', i, d: true };
      if (t.bad && t.seen[p] && t.by !== p) return { k: 'accuse', i };
    }
    return null;
  }
  bot(p, { rng = Math.random, cheat = true } = {}) {
    const s = this.suspect(p);
    if (s) return s;
    const cost = (c) => R(c) + (M(c) === M(this.trump) ? 20 : 0), all = this.hands[p].slice().sort((a, b) => cost(a) - cost(b)), h = all.filter((c) => this.fair(p, c));
    const late = this.deck.length < 4;
    if (this.open) {
      if (h.length && (late || cost(h[0]) <= 31 || this.table.length > 2 || cost(this.open.a) >= 12)) return { k: 'play', c: h[0] };
      const low = all.filter((c) => cost(c) < 20);
      if (!h.length && cheat && low.length && rng() < 0.3) return { k: 'play', c: low[low.length - 1] };
      return { k: 'take' };
    }
    if (!this.table.length) {
      const pair = h.find((c) => cost(c) < 12 && h.some((x) => x !== c && R(x) === R(c) && cost(x) < 20));
      return { k: 'play', c: pair !== undefined && R(pair) <= R(h[0]) + 2 ? pair : h[0] };
    }
    if (this.room(p)) {
      if (h.length && cost(h[0]) < (late ? 33 : this.taking ? 12 : 14)) return { k: 'play', c: h[0] };
      if (cheat && all.length && cost(all[0]) < 10 && rng() < 0.08) return { k: 'play', c: all[0] };
    }
    return { k: 'pass' };
  }
  // хто з ботів має щось зробити; -1, якщо ніхто
  next(isBot) { return this.hands.findIndex((_, p) => isBot(p) && (this.can(p) || this.suspect(p) !== null)); }
  get waiting() { return this.hands.map((_, p) => p).filter((p) => this.can(p)); }
}

// --- Покер: техаський холдем
export const HANDS = ['Старша карта', 'Пара', 'Дві пари', 'Трійка', 'Стріт', 'Флеш', 'Фул-хаус', 'Каре', 'Стріт-флеш'];
function straight(ranks) { // найвища карта стріту або 0
  const has = new Set(ranks);
  if (has.has(14)) has.add(1);
  for (let hi = 14; hi >= 5; hi--) if ([0, 1, 2, 3, 4].every((k) => has.has(hi - k))) return hi;
  return 0;
}
// число: що більше, то сильніша рука
export function strength(cards) {
  const pack = (kind, list) => [0, 1, 2, 3, 4].reduce((v, i) => v * 15 + (list[i] ?? 0), kind);
  const n = Array(15).fill(0), suits = [[], [], [], []];
  for (const c of cards) { n[R(c)]++; suits[M(c)].push(R(c)); }
  const flush = suits.find((x) => x.length >= 5)?.sort((a, b) => b - a), sf = flush && straight(flush);
  if (sf) return pack(8, [sf]);
  const by = (k) => { const o = []; for (let r = 14; r > 1; r--) if (n[r] === k) o.push(r); return o; };
  const four = by(4), three = by(3), two = by(2), rest = (...no) => { const o = []; for (let r = 14; r > 1; r--) if (n[r] && !no.includes(r)) o.push(r); return o; };
  if (four.length) return pack(7, [four[0], rest(four[0])[0]]);
  if (three.length && (three.length > 1 || two.length)) return pack(6, [three[0], Math.max(three[1] ?? 0, two[0] ?? 0)]);
  if (flush) return pack(5, flush.slice(0, 5));
  const st = straight(rest());
  if (st) return pack(4, [st]);
  if (three.length) return pack(3, [three[0], ...rest(three[0]).slice(0, 2)]);
  if (two.length > 1) return pack(2, [two[0], two[1], rest(two[0], two[1])[0]]);
  if (two.length) return pack(1, [two[0], ...rest(two[0]).slice(0, 3)]);
  return pack(0, rest().slice(0, 5));
}
export const handName = (cards) => HANDS[Math.floor(strength(cards) / 15 ** 5)];

// Стіл на 2–4 гравців, грають до останньої фішки. bets: ставки поточного кола, paid: усе внесене за роздачу.
export class Holdem {
  constructor(n = 2, { stack = 1000, rng = Math.random } = {}) {
    this.n = n;
    this.stacks = Array(n).fill(stack);
    this.total = n * stack;
    this.hand = 0;
    this.dealer = Math.floor(rng() * n);
    this.note = { n: 0, k: 'start' };
    this.deal(rng);
  }
  static from(data) { return Object.assign(Object.create(Holdem.prototype), data); }
  get blind() { return 20 * 2 ** Math.min(6, Math.floor((this.hand - 1) / 5)); } // подвоюється кожні 5 роздач
  get pool() { return this.paid.reduce((a, b) => a + b, 0); }
  get top() { return Math.max(...this.bets); }
  seats(from) { return Array.from({ length: this.n }, (_, i) => (from + 1 + i) % this.n); }
  deal(rng = Math.random) {
    this.hand++;
    const d = mix(deck(2), rng), alive = this.stacks.map((x) => x > 0);
    this.dealer = this.seats(this.dealer).find((p) => alive[p]);
    this.cards = alive.map((a) => (a ? d.splice(0, 2) : []));
    this.rest = d.slice(0, 5);
    this.board = [];
    this.folded = alive.map((a) => !a);
    this.bets = Array(this.n).fill(0);
    this.paid = Array(this.n).fill(0);
    this.moved = Array(this.n).fill(false);
    this.result = null;
    this.step = this.blind;
    const order = this.seats(this.dealer).filter((p) => alive[p]); // роздавач останній
    const [small, big] = order.length === 2 ? [this.dealer, order[0]] : order;
    this.put(small, this.blind / 2);
    this.put(big, this.blind);
    this.go(big);
  }
  put(p, n) { const x = Math.min(n, this.stacks[p]); this.stacks[p] -= x; this.bets[p] += x; this.paid[p] += x; }
  get inside() { return this.folded.flatMap((f, p) => (f ? [] : [p])); }
  get rich() { return this.inside.filter((p) => this.stacks[p] > 0); } // ще можуть ставити
  owe(p) { return Math.min(this.stacks[p], this.top - this.bets[p]); }
  range(p) { // межі «підняти до»; null, якщо піднімати не можна
    const max = this.bets[p] + this.stacks[p];
    if (this.result || max <= this.top || !this.rich.some((x) => x !== p)) return null;
    return { min: Math.min(max, this.top + this.step), max };
  }
  do(p, m) {
    if (this.result || p !== this.turn || !m) return false;
    const owe = this.owe(p);
    if (m.k === 'fold') this.folded[p] = true;
    else if (m.k === 'call') this.put(p, owe);
    else if (m.k === 'raise') {
      const r = this.range(p);
      if (!r || !Number.isInteger(m.to) || m.to < r.min || m.to > r.max) return false;
      this.step = Math.max(this.step, m.to - this.top);
      this.put(p, m.to - this.bets[p]);
      this.moved.fill(false);
    } else return false;
    this.moved[p] = true;
    this.note = { n: this.note.n + 1, k: m.k === 'call' && !owe ? 'check' : m.k, who: p, to: m.to };
    this.go(p);
    return true;
  }
  go(from) { // передає хід далі або закриває коло
    if (this.inside.length === 1) return this.finish();
    const rich = this.rich, need = (p) => this.bets[p] < this.top || (!this.moved[p] && rich.length > 1);
    const p = this.seats(from).find((x) => rich.includes(x) && need(x));
    if (p !== undefined) { this.turn = p; return; }
    this.bets.fill(0);
    this.moved.fill(false);
    this.step = this.blind;
    if (this.board.length === 5) return this.finish();
    this.board.push(...this.rest.splice(0, this.board.length ? 1 : 3));
    this.go(this.dealer);
  }
  finish() {
    const wins = Array(this.n).fill(0), inside = this.inside, show = inside.length > 1;
    // ставка, на яку ніхто не відповів, просто повертається
    const [a, b] = this.paid.map((x, p) => [x, p]).sort((x, y) => y[0] - x[0]);
    if (a[0] > b[0]) { this.stacks[a[1]] += a[0] - b[0]; this.paid[a[1]] = b[0]; }
    const pot = this.pool, power = inside.map((p) => (show ? strength([...this.cards[p], ...this.board]) : 1));
    const levels = [...new Set(inside.map((p) => this.paid[p]))].sort((x, y) => x - y);
    let low = 0;
    levels.forEach((lv, i) => { // побічні банки
      const cap = i === levels.length - 1 ? Infinity : lv, sum = this.paid.reduce((t, x) => t + Math.max(0, Math.min(x, cap) - low), 0);
      const who = inside.filter((p) => this.paid[p] >= lv), best = Math.max(...who.map((p) => power[inside.indexOf(p)])), lucky = this.seats(this.dealer).filter((p) => who.includes(p) && power[inside.indexOf(p)] === best);
      lucky.forEach((p, k) => { wins[p] += Math.floor(sum / lucky.length) + (k < sum % lucky.length ? 1 : 0); });
      low = lv;
    });
    wins.forEach((x, p) => { this.stacks[p] += x; });
    this.bets.fill(0);
    this.paid.fill(0);
    this.turn = -1;
    this.result = { wins, pot, show };
  }
  get winner() { const alive = this.stacks.flatMap((x, p) => (x > 0 ? [p] : [])); return this.result && alive.length === 1 ? alive[0] : null; }
  get over() { return this.winner === null ? null : { winner: this.winner }; }
  view(p) {
    const mine = this.turn === p && !this.result;
    return { game: 'poker', me: p, stacks: this.stacks, bets: this.bets, folded: this.folded, dealer: this.dealer, turn: this.turn, board: this.board, pool: this.pool, blind: this.blind, result: this.result, over: this.over, note: this.note,
      cards: this.cards.map((c, i) => (i === p || (this.result?.show && !this.folded[i]) ? c : c.map(() => 0))), owe: mine ? this.owe(p) : 0, range: mine ? this.range(p) : null };
  }
  // шанс виграти проти випадкових карт; бот бачить лише свої карти й стіл
  equity(p, times = 160, rng = Math.random) {
    const foes = this.inside.length - 1, known = [...this.cards[p], ...this.board], pool = deck(2).filter((c) => !known.includes(c)), miss = 5 - this.board.length, need = miss + foes * 2;
    let win = 0;
    for (let i = 0; i < times; i++) {
      for (let k = 0; k < need; k++) { const j = k + Math.floor(rng() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
      const board = [...this.board, ...pool.slice(0, miss)], a = strength([...this.cards[p], ...board]);
      let same = 1, ok = true;
      for (let f = 0; f < foes && ok; f++) { const b = strength([pool[miss + f * 2], pool[miss + f * 2 + 1], ...board]); if (b > a) ok = false; else if (b === a) same++; }
      if (ok) win += 1 / same;
    }
    return win / times;
  }
  bot(p, { rng = Math.random } = {}) {
    const e = this.equity(p, 160, rng), rel = (e * this.inside.length) / 2, r = this.range(p), luck = rng(), owe = this.owe(p), pool = this.pool;
    const raise = (part) => ({ k: 'raise', to: Math.max(r.min, Math.min(r.max, Math.round((this.top + (pool + owe) * part) / 10) * 10)) });
    if (!owe) return r && (rel > 0.62 ? luck < 0.8 : luck < 0.1) ? raise(0.45 + rng() * 0.4) : { k: 'call' };
    const fear = Math.min(0.12, (owe / this.total) * 0.35); // велика ставка рідко буває з порожніми картами
    if (r && ((rel - fear > 0.74 && luck < 0.7) || luck < 0.03)) return raise(0.7 + rng() * 0.5);
    return e - fear > owe / (pool + owe) + 0.03 ? { k: 'call' } : { k: 'fold' };
  }
  next(isBot) { return !this.result && isBot(this.turn) ? this.turn : -1; }
  get waiting() { return this.result ? [] : [this.turn]; }
}
