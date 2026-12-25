import { Blocks, SHAPES } from '../logic2.js';
import { el, COLORS, INK, WELL } from '../kit.js';
import { tr } from '../lang.js';
const ICON = { left: 'M19 6l-9 10 9 10', turn: 'M25 16a9 9 0 11-4-7.5M22 3v6h-6', right: 'M13 6l9 10-9 10', drop: 'M16 4v17M8 14l8 8 8-8M7 28h18' };
export default {
  title: 'Блоки', hint: 'Збирай повні рядки. Кілька за раз дають більше очок.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const g = new Blocks(), box = el('div', 'blocks', root), cv = el('canvas', '', box), ctl = el('div', 'ctl', box), ctx = cv.getContext('2d');
    let u, raf, last, acc = 0, done = false, rep;
    function fit() {
      const d = Math.min(devicePixelRatio || 1, 2);
      u = Math.floor(Math.min((root.clientHeight - 62) / 20, root.clientWidth / 14));
      cv.style.width = u * 14 + 'px'; cv.style.height = u * 20 + 'px';
      cv.width = u * 14 * d; cv.height = u * 20 * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    fit(); score(0);
    function landed(n) {
      if (n === null) return;
      score(g.points); acc = 0;
      if (n) { beep(400 + n * 120, 0.25, 'sine', 900); haptic('medium'); } else beep(150, 0.06, 'square', undefined, 0.03);
      if (g.over && !done) { done = true; haptic('error'); beep(200, 0.5, 'sawtooth', 50, 0.09); finish({ title: 'Місця більше немає', score: g.points, stars: Math.floor(g.lines / 4), revive: { fn() { g.revive(); done = false; acc = 0; } } }); }
    }
    const act = {
      left: () => g.move(-1), right: () => g.move(1), turn: () => { if (g.rotate()) beep(420, 0.05, 'triangle', undefined, 0.06); },
      drop: () => { landed(g.drop()); haptic('light'); }, down: () => landed(g.down()),
    };
    const release = () => clearInterval(rep);
    for (const [k, name] of [['left', 'Ліворуч'], ['turn', 'Повернути'], ['right', 'Праворуч'], ['drop', 'Скинути']]) {
      const b = el('button', '', ctl);
      b.setAttribute('aria-label', name);
      b.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;
      b.onpointerdown = () => { release(); act[k](); if (k === 'left' || k === 'right') { let w = 0; rep = setInterval(() => { if (++w > 3) act[k](); }, 60); } };
    }
    const key = (e) => { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'turn', ArrowDown: 'down', Space: 'drop' }[e.code]; if (k && !done) { e.preventDefault(); act[k](); } };
    const evs = [['pointerup', release], ['pointercancel', release], ['keydown', key], ['resize', fit]];
    evs.forEach(([n, f]) => addEventListener(n, f));
    const cell = (x, y, c) => { if (y < 0) return; ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x * u + 1, y * u + 1, u - 2, u - 2, u * 0.22); ctx.fill(); };
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const wait = Math.max(0.09, 0.8 * 0.86 ** (g.level - 1));
      if (!done) acc += Math.min((now - (last ?? now)) / 1000, 0.1);
      last = now;
      if (acc >= wait) { acc = 0; landed(g.down()); }
      ctx.fillStyle = INK; ctx.fillRect(0, 0, u * 14, u * 20);
      ctx.fillStyle = WELL; ctx.fillRect(0, 0, u * 10, u * 20);
      g.grid.forEach((r, y) => r.forEach((v, x) => v && cell(x, y, COLORS[v - 1])));
      if (!done) { for (const [x, y] of g.cells(g.ghost())) cell(x, y, '#ffffff33'); for (const [x, y] of g.cells()) cell(x, y, COLORS[g.p.k]); }
      ctx.fillStyle = '#fff1d6'; ctx.font = '700 13px Roboto, system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(tr('Далі'), u * 12, u); ctx.fillText(tr('Рівень'), u * 12, u * 7); ctx.font = '800 22px Roboto, system-ui, sans-serif'; ctx.fillText(g.level, u * 12, u * 8.3);
      const m = g.cells({ m: SHAPES[g.next], x: 0, y: 0 });
      for (const [x, y] of m) { ctx.fillStyle = COLORS[g.next]; ctx.beginPath(); ctx.roundRect(u * 10.5 + x * u * 0.75, u * 1.8 + y * u * 0.75, u * 0.68, u * 0.68, 3); ctx.fill(); }
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); release(); evs.forEach(([n, f]) => removeEventListener(n, f)); };
  },
};
