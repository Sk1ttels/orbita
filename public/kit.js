import { tr } from './lang.js';
// Спільні інструменти ігор: полотно 400×H з фіксованим кроком, таймери, елементи.
export const W = 400;
const T = globalThis.THEME ?? { ink: '#17152e', well: '#262145', cream: '#fff1d6', sun: '#ffc145', hue: 246 };
export const INK = T.ink, CREAM = T.cream, WELL = T.well, HUE = T.hue, SUN = '#ffc145', CORAL = '#ff6f59', MINT = '#4fd8d0', LIME = '#c4f25a', LILAC = '#b79cff', PINK = '#ff5fb0';
export const COLORS = [CORAL, SUN, LIME, MINT, LILAC, PINK, CREAM];
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}
export function clock() {
  const all = new Set();
  return {
    later(fn, ms) { const t = setTimeout(() => { all.delete(t); fn(); }, ms); all.add(t); },
    wait(ms) { return new Promise((r) => this.later(r, ms)); },
    stop() { all.forEach(clearTimeout); all.clear(); },
  };
}
export function stage(root) {
  const cv = el('canvas', '', root), ctx = cv.getContext('2d'), keys = new Set();
  const s = { ctx, H: 600, t: 0 };
  let k, raf, last, acc = 0, g = {};
  function fit() {
    const w = root.clientWidth, h = root.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    k = (w * d) / W; s.H = (h / w) * W;
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.width = w * d; cv.height = h * d;
  }
  fit();
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.width) * W]; };
  let held = false;
  const down = (e) => { held = true; g.down?.(...at(e)); };
  const move = (e) => { if (held || e.pointerType === 'mouse') g.move?.(...at(e), held); };
  const up = () => { held = false; };
  const kd = (e) => {
    if (!['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(e.code)) return;
    e.preventDefault();
    if (e.code === 'Space' || e.code === 'ArrowUp') { if (!e.repeat) g.down?.(W / 2, s.H / 2); } else keys.add(e.code);
  };
  const ku = (e) => keys.delete(e.code);
  const evs = [['resize', fit], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', kd], ['keyup', ku]];
  cv.addEventListener('pointerdown', down);
  evs.forEach(([n, f]) => addEventListener(n, f));
  s.axis = () => (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  s.disc = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  s.box = (x, y, w, h, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  s.text = (t, x, y, size = 20, c = CREAM) => { ctx.fillStyle = c; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${size}px ui-rounded, Roboto, system-ui, sans-serif`; ctx.fillText(tr(String(t)), x, y); };
  s.run = (game) => {
    g = game;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      acc += Math.min((now - (last ?? now)) / 1000, 0.05);
      last = now;
      for (; acc >= 1 / 120; acc -= 1 / 120) { s.t += 1 / 120; g.update(1 / 120); }
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = g.bg ?? WELL;
      ctx.fillRect(0, 0, W, s.H);
      g.draw();
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); evs.forEach(([n, f]) => removeEventListener(n, f)); };
  };
  return s;
}
export const hearts = (n) => '♥'.repeat(Math.max(0, n));

// Вікторина на час: make(n) → { view, options, right }
export function quiz({ root, score, finish, beep, haptic }, make, seconds, div) {
  const box = el('div', 'quiz', root), bar = el('div', 'timebar', box), fill = el('i', '', bar), view = el('div', 'ask', box), opts = el('div', 'opts', box);
  let left = seconds, n = 0, over = false, last = Date.now(), q;
  score(0);
  function ask() {
    q = make(n);
    view.replaceChildren(q.view);
    opts.replaceChildren(...q.options.map((o, i) => { const b = el('button', '', null, o); b.onclick = () => answer(i); return b; }));
  }
  function answer(i) {
    if (over) return;
    if (i === q.right) { score(++n); beep(520 + (n % 8) * 40, 0.09, 'triangle'); haptic('light'); box.classList.remove('bad'); } else {
      left -= 3; beep(170, 0.2, 'sawtooth', 90, 0.07); haptic('error');
      box.classList.remove('bad'); void box.offsetWidth; box.classList.add('bad');
    }
    ask();
  }
  let tick;
  const run = () => { last = Date.now(); tick = setInterval(step, 100); };
  const step = () => {
    const now = Date.now();
    left -= Math.min(1, (now - last) / 1000); last = now;
    fill.style.transform = `scaleX(${clamp(left / seconds, 0, 1)})`;
    if (left > 0) return;
    over = true; clearInterval(tick);
    finish({ title: 'Час вийшов', score: n, stars: Math.floor(n / div), revive: { label: '⏱ Ще 15 секунд', cost: 10, fn() { over = false; left = 15; ask(); run(); } } });
  };
  ask(); run();
  return () => clearInterval(tick);
}
