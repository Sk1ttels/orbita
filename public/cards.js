// Карти: правила «Дурня» й покеру та бот до них. Карта: { r: 2..14, s: 0..3 }, масті ♠ ♥ ♦ ♣.
import { shuffle } from './logic.js';
export const SUITS = ['♠', '♥', '♦', '♣'].map((x) => x + '\uFE0E');
export const rank = (r) => ((globalThis.LANG === 'en' ? { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } : { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' })[r] ?? String(r));
export const deck = (from) => [0, 1, 2, 3].flatMap((s) => Array.from({ length: 15 - from }, (_, i) => ({ r: from + i, s })));

// --- Підкидний дурень на двох, 36 карт. Гравець 0: людина, 1: бот.
export class Durak {
  constructor(cards = shuffle(deck(6))) {
    this.deck = cards.slice();
    this.trump = this.deck[0]; // лежить знизу, її беруть останньою
    this.hands = [[], []];
    this.att = 0;
    this.table = [];
    this.taking = false;
    this.over = null; // 0 чи 1: хто переміг, 'draw': нічия
    this.fill();
    const low = (h) => Math.min(99, ...h.filter((c) => c.s === this.trump.s).map((c) => c.r));
    this.att = low(this.hands[1]) < low(this.hands[0]) ? 1 : 0;
    this.limit = 6;
  }
  get def() { return 1 - this.att; }
  get open() { return this.table.find((p) => !p.d); }
  // чий зараз хід
  get turn() { return this.taking || !this.open ? this.att : this.def; }
  fill() { for (const p of [this.att, 1 - this.att]) while (this.hands[p].length < 6 && this.deck.length) this.hands[p].push(this.deck.pop()); }
  beats(a, d) { return d.s === a.s ? d.r > a.r : d.s === this.trump.s; }
  can(p, c) {
    if (this.over !== null || p !== this.turn || !this.hands[p].includes(c)) return false;
    if (p === this.def) return this.beats(this.open.a, c);
    if (!this.table.length) return true;
    return this.table.length < this.limit && this.table.some((t) => t.a.r === c.r || t.d?.r === c.r);
  }
  play(p, c) {
    if (!this.can(p, c)) return false;
    if (!this.table.length) this.limit = Math.min(6, this.hands[this.def].length);
    this.hands[p].splice(this.hands[p].indexOf(c), 1);
    if (p === this.att) this.table.push({ a: c, d: null }); else this.open.d = c;
    return true;
  }
  // підкидати вже нічого або нікуди
  get stuck() { return !this.hands[this.att].some((c) => this.can(this.att, c)); }
  take(p) { if (p !== this.def || this.turn !== p || !this.open) return false; this.taking = true; return true; }
  // нападник закінчує: «бито» або «досить», якщо інший бере
  pass(p) {
    if (p !== this.att || this.turn !== p || !this.table.length) return false;
    const taken = this.taking, d = this.def;
    if (taken) this.hands[d].push(...this.table.flatMap((t) => [t.a, t.d].filter(Boolean)));
    this.table = [];
    this.taking = false;
    this.fill();
    if (!taken) this.att = d;
    if (!this.deck.length) {
      const [a, b] = this.hands.map((h) => h.length);
      if (!a || !b) this.over = !a && !b ? 'draw' : a ? 1 : 0;
    }
    return true;
  }
  // що зробить бот: карта, 'take' або 'pass'. У чужі карти не зазирає.
  bot(p = 1) {
    const cost = (c) => c.r + (c.s === this.trump.s ? 20 : 0), h = this.hands[p].filter((c) => this.can(p, c)).sort((a, b) => cost(a) - cost(b));
    const late = this.deck.length < 4;
    if (p === this.def) {
      if (!h.length) return 'take';
      // не витрачати старший козир на дрібну карту на початку
      return !late && cost(h[0]) > 31 && this.table.length < 3 && cost(this.open.a) < 12 ? 'take' : h[0];
    }
    if (!this.table.length) {
      const pair = h.find((c) => c.r < 12 && c.s !== this.trump.s && h.some((x) => x !== c && x.r === c.r && x.s !== this.trump.s));
      return pair && pair.r <= h[0].r + 2 ? pair : h[0];
    }
    return h.length && cost(h[0]) < (late ? 33 : this.taking ? 12 : 14) ? h[0] : 'pass';
  }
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
  for (const c of cards) { n[c.r]++; suits[c.s].push(c.r); }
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

// Матч один на один до останньої фішки. bets: ставки поточного кола, pot: зібране раніше.
export class Poker {
  constructor({ stack = 1000, rng = Math.random } = {}) {
    this.rng = rng;
    this.stacks = [stack, stack];
    this.total = stack * 2;
    this.hand = 0;
    this.button = rng() < 0.5 ? 0 : 1;
    this.deal();
  }
  get blind() { return 20 * 2 ** Math.min(6, Math.floor((this.hand - 1) / 5)); } // подвоюється кожні 5 роздач
  get pool() { return this.pot + this.bets[0] + this.bets[1]; }
  deal() {
    this.hand++;
    this.button = 1 - this.button;
    const d = deck(2);
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    this.cards = [d.splice(0, 2), d.splice(0, 2)];
    this.rest = d;
    this.board = [];
    this.pot = 0;
    this.bets = [0, 0];
    this.result = null;
    this.put(this.button, this.blind / 2);
    this.put(1 - this.button, this.blind);
    this.step = this.blind;
    this.turn = this.button;
    this.moved = [false, false];
    // блайнд з'їв увесь стек: відповідати вже нема кому
    if (!this.stacks[this.turn] || (!this.stacks[1 - this.turn] && this.bets[this.turn] >= this.bets[1 - this.turn])) this.next();
  }
  put(p, n) { const x = Math.min(n, this.stacks[p]); this.stacks[p] -= x; this.bets[p] += x; }
  get owe() { return Math.min(this.stacks[this.turn], Math.max(0, this.bets[1 - this.turn] - this.bets[this.turn])); }
  // межі «підняти до»; null, якщо піднімати не можна
  get range() {
    const p = this.turn, max = this.bets[p] + this.stacks[p], top = this.bets[1 - p];
    if (this.result || max <= top || !this.stacks[1 - p]) return null;
    return { min: Math.min(max, top + this.step), max };
  }
  act(kind, to) {
    if (this.result) return false;
    const p = this.turn, o = 1 - p;
    if (kind === 'fold') return this.end(o, 'fold');
    if (kind === 'raise') {
      const r = this.range;
      if (!r || !(to >= r.min && to <= r.max)) return false;
      this.step = Math.max(this.step, to - this.bets[o]);
      this.put(p, Math.round(to) - this.bets[p]);
      this.moved = [false, false];
    } else this.put(p, this.owe);
    this.moved[p] = true;
    if (kind !== 'raise' && (this.moved[o] || !this.stacks[o] || !this.stacks[p])) this.next(); // комусь нема чим ходити: торг скінчився
    else this.turn = o;
    return true;
  }
  next() {
    // зайве, на що суперникові не вистачило, повертається
    const d = this.bets[0] - this.bets[1];
    if (d) { const p = d > 0 ? 0 : 1; this.bets[p] -= Math.abs(d); this.stacks[p] += Math.abs(d); }
    this.pot += this.bets[0] + this.bets[1];
    this.bets = [0, 0];
    if (this.board.length === 5) return this.show();
    this.board.push(...this.rest.splice(0, this.board.length ? 1 : 3));
    this.step = this.blind;
    this.moved = [false, false];
    this.turn = 1 - this.button;
    if (!this.stacks[0] || !this.stacks[1]) this.next(); // олл-ін: просто відкриваємо решту
  }
  show() {
    const [a, b] = this.cards.map((c) => strength([...c, ...this.board]));
    return this.end(a === b ? null : a > b ? 0 : 1, 'show');
  }
  end(who, how) {
    const pot = this.pool;
    this.pot = 0;
    this.bets = [0, 0];
    if (who === null) { this.stacks[0] += Math.floor(pot / 2); this.stacks[1] += Math.ceil(pot / 2); } else this.stacks[who] += pot;
    this.result = { who, how, pot };
    return true;
  }
  get winner() { return this.result && (!this.stacks[0] ? 1 : !this.stacks[1] ? 0 : null); }
  // шанс виграти проти випадкових карт; бот бачить лише свої карти й стіл
  equity(p, times = 220) {
    const known = [...this.cards[p], ...this.board], pool = deck(2).filter((c) => !known.some((k) => k.r === c.r && k.s === c.s));
    const need = 7 - this.board.length;
    let win = 0;
    for (let i = 0; i < times; i++) {
      for (let k = 0; k < need; k++) { const j = k + Math.floor(this.rng() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
      const board = [...this.board, ...pool.slice(2, need)], a = strength([...this.cards[p], ...board]), b = strength([...pool.slice(0, 2), ...board]);
      win += a > b ? 1 : a === b ? 0.5 : 0;
    }
    return win / times;
  }
  bot() {
    const p = this.turn, e = this.equity(p), r = this.range, luck = this.rng(), owe = this.owe, pool = this.pool;
    const raise = (part) => { const to = Math.round((this.bets[1 - p] + (pool + owe) * part) / 10) * 10; return ['raise', Math.max(r.min, Math.min(r.max, to))]; };
    if (!owe) return r && (e > 0.62 ? luck < 0.8 : luck < 0.12) ? raise(0.45 + this.rng() * 0.4) : ['call'];
    const fear = Math.min(0.12, (owe / this.total) * 0.35); // велика ставка рідко буває з порожніми картами
    if (r && ((e - fear > 0.74 && luck < 0.7) || luck < 0.03)) return raise(0.7 + this.rng() * 0.5);
    return e - fear > owe / (pool + owe) + 0.03 ? ['call'] : ['fold'];
  }
}
