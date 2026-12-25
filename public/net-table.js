// Стіл для друзів. Партію веде телефон господаря; кожен отримує лише те, що має бачити.
// Канал відкритий для всіх, хто знає код, тому все, крім публічних ключів, зашифровано (ECDH + AES-GCM).
import { openBus } from './room.js';
import { Durak, Holdem } from './cards.js';
const enc = new TextEncoder(), dec = new TextDecoder(), algo = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function keys() {
  const pair = await crypto.subtle.generateKey(algo, false, ['deriveKey']), pub = b64(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = async (other) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', raw(other), algo, false, []) }, pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { pub, shared };
}
const seal = async (key, obj) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))) }; };
const open = async (key, m) => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(m.iv) }, key, raw(m.d))));
export const MAX = 4;
const ENGINE = { durak: Durak, poker: Holdem };
const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Гравець';

// on(snap): { seats:[{name, bot, on}], me, v, round, scores, net }
export async function host({ code, game, name, saved, save, on, url, pace = 1 }) {
  const { pub, shared } = await keys(), peers = new Map(); // pub -> { key, seat }
  let seats = saved?.seats ?? [{ name: cleanName(name), token: null, bot: false }], g = saved?.g ? ENGINE[game].from(saved.g) : null, round = saved?.round ?? 0, scores = saved?.scores ?? seats.map(() => [0, 0]), counted = saved?.counted ?? 0;
  let seq = Date.now(), net = false, timer, closed = false;
  const online = (s, i) => i === 0 || s.bot || Date.now() - (s.seen ?? 0) < 13000;
  const snap = (i) => ({ game, seats: seats.map((s, k) => ({ name: s.name, bot: s.bot, on: online(s, k) })), me: i, v: g?.view(i) ?? null, round, scores });
  const tell = async (peer, body) => { bus.send({ t: 'v', to: peer.pub, ...await seal(peer.key, body) }); };
  function publish() {
    seq++;
    save({ code, game, seats: seats.map(({ seen, ...s }) => s), g, round, scores, counted });
    on({ ...snap(0), net });
    for (const p of peers.values()) if (p.seat > 0) tell(p, { n: seq, ack: seats[p.seat].ack ?? 0, ...snap(p.seat) });
  }
  function changed() {
    if (g?.over && counted < round) {
      counted = round;
      if (game === 'durak') { if (g.over.loser !== null) { scores[g.over.loser][0]++; scores[g.over.loser][1] += g.over.sixes; } } else scores[g.over.winner][0]++;
    }
    publish(); plan();
  }
  const auto = (p) => (game === 'durak' ? g.bot(p, { cheat: false }) : { k: g.owe(p) ? 'fold' : 'call' });
  function plan() {
    clearTimeout(timer);
    if (!g || g.over || closed) return;
    const later = (fn, ms) => { timer = setTimeout(() => { fn(); changed(); }, ms * pace); };
    const b = g.next((p) => seats[p].bot);
    if (b >= 0) return later(() => g.do(b, g.bot(b)), ['caught', 'wrong'].includes(g.note.k) ? 1900 : 1200);
    if (g.result) return later(() => g.deal(), 5500);
    // хто довго мовчить, за того ходить бот; хто зник, за того швидше
    const slow = g.waiting, gone = slow.filter((p) => !online(seats[p], p));
    if (gone.length) later(() => gone.forEach((p) => g.can?.(p) !== false && g.do(p, auto(p))), 6000);
    else later(() => slow.forEach((p) => g.can?.(p) !== false && g.do(p, auto(p))), 75000);
  }
  async function hear(m) {
    if (m.t === '?') return bus.send({ t: 'h', pub });
    if (m.t !== 'c' || typeof m.pub !== 'string') return;
    let p = peers.get(m.pub);
    if (!p) { if (peers.size > 40) return; p = { pub: m.pub, key: await shared(m.pub), seat: -1 }; if (peers.has(m.pub)) p = peers.get(m.pub); else peers.set(m.pub, p); }
    const x = await open(p.key, m);
    if (typeof x.token !== 'string' || x.token.length < 16) return;
    let i = seats.findIndex((s) => s.token === x.token), fresh = false;
    if (i < 0) {
      if (g && !g.over) return tell(p, { err: 'started' });
      if (seats.length >= MAX) return tell(p, { err: 'full' });
      i = seats.push({ name: cleanName(x.name), token: x.token, bot: false, ack: 0 }) - 1; scores.push([0, 0]); g = null; fresh = true;
    }
    const s = seats[i], was = online(s, i);
    for (const q of peers.values()) if (q !== p && q.seat === i) q.seat = -1; // той самий гравець з новим ключем
    p.seat = i; s.seen = Date.now();
    if (x.act && x.act.n > (s.ack ?? 0)) { s.ack = x.act.n; if (g && x.act.round === round && g.do(i, x.act.m)) return changed(); return publish(); }
    if (fresh || !was) return was ? publish() : changed();
    if (x.have !== seq) tell(p, { n: seq, ack: s.ack ?? 0, ...snap(i) });
  }
  const bus = openBus({ code, url, on: { msg: (m) => { hear(m).catch(() => {}); }, net(v) { net = v; if (v) bus.send({ t: 'h', pub }); on({ ...snap(0), net }); } } });
  let known = '';
  const beat = setInterval(() => { const now = seats.map(online).join(); if (now !== known) { known = now; changed(); } }, 4000);
  changed();
  return {
    act(m) { if (!g || !g.do(0, m)) return false; changed(); },
    addBot() { if (seats.length < MAX && (!g || g.over)) { const n = seats.filter((s) => s.bot).length; seats.push({ name: ['Бот Гриць', 'Бот Одарка', 'Бот Панас'][n], token: null, bot: true }); scores.push([0, 0]); g = null; changed(); } },
    drop(i) { if (i > 0 && (!g || g.over)) { seats.splice(i, 1); scores.splice(i, 1); g = null; for (const p of peers.values()) { if (p.seat === i) p.seat = -1; else if (p.seat > i) p.seat--; } changed(); } },
    start() { if (seats.length > 1 && (!g || g.over)) { g = new ENGINE[game](seats.length); round++; changed(); } },
    close() { closed = true; clearTimeout(timer); clearInterval(beat); bus.close(); },
  };
}
// on(snap) як у господаря; snap.err: 'started' | 'full'; snap.host: чи відповідає господар
export async function guest({ code, name, token, on, url }) {
  const { pub, shared } = await keys();
  let key = null, hostPub = null, have = 0, last = null, act = null, net = false, seen = 0, alive = false;
  const say = async () => { if (key) bus.send({ t: 'c', pub, ...await seal(key, { token, name, have, act }) }); else bus.send({ t: '?' }); };
  const emit = () => on({ ...last, net, host: alive });
  async function hear(m) {
    if (m.t === 'h' && typeof m.pub === 'string') { if (m.pub !== hostPub) { key = await shared(m.pub); hostPub = m.pub; have = 0; } return say(); }
    if (m.t !== 'v' || m.to !== pub || !key) return;
    const x = await open(key, m);
    seen = Date.now(); alive = true;
    if (x.err) { last = { err: x.err }; return emit(); }
    if (x.n < have) return;
    have = x.n; if (act && x.ack >= act.n) act = null;
    last = x; emit();
  }
  const bus = openBus({ code, url, on: { msg: (m) => { hear(m).catch(() => {}); }, net(v) { net = v; if (v) { bus.send({ t: '?' }); say(); } emit(); } } });
  let tick = 0;
  const beat = setInterval(() => {
    tick++;
    if (act || tick % 3 === 0) say();
    if (tick % 6 === 0) { have = 0; } // раз на 9 с просимо повну відповідь: так видно, що господар живий
    if (alive && Date.now() - seen > 22000) { alive = false; key = null; hostPub = null; emit(); }
  }, 1500);
  return { act(m) { act = { n: Date.now(), round: last?.round, m }; say(); }, close() { clearInterval(beat); bus.close(); } };
}
