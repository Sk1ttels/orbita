import { el, clock, pick } from '../kit.js';
export default {
  title: 'Хом’яки', hint: 'Лови хом’яків 30 секунд. Бомба забирає 3 очки.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const c = clock(), grid = el('div', 'board grid whack', root);
    grid.style.gridTemplate = 'repeat(3,minmax(0,1fr))/repeat(3,minmax(0,1fr))';
    let n = 0, left = 30, over = false;
    const show = () => score(`${left} с   ${n}`);
    const holes = Array.from({ length: 9 }, (_, i) => {
      const h = { e: el('button', '', grid), kind: '', id: 0 };
      h.e.setAttribute('aria-label', `Нірка ${i + 1}`);
      h.e.onpointerdown = () => {
        if (over || !h.kind) return;
        if (h.kind === '🐹') { n++; h.e.className = 'hit'; h.e.textContent = '💫'; beep(560, 0.09, 'square', 280, 0.05); haptic('medium'); } else { n = Math.max(0, n - 3); h.e.className = ''; h.e.textContent = '💥'; beep(140, 0.3, 'sawtooth', 50, 0.09); haptic('error'); }
        h.kind = ''; const id = ++h.id; show();
        c.later(() => { if (h.id === id) hide(h); }, 220);
      };
      return h;
    });
    const hide = (h) => { h.kind = ''; h.e.textContent = ''; h.e.className = ''; };
    function pop() {
      if (over) return;
      const free = holes.filter((h) => !h.kind && !h.e.textContent);
      if (free.length) {
        const h = pick(free), id = ++h.id;
        h.kind = Math.random() < 0.18 ? '💣' : '🐹'; h.e.textContent = h.kind; h.e.className = 'up';
        c.later(() => { if (h.id === id) hide(h); }, 620 + left * 16);
      }
      c.later(pop, 260 + left * 13);
    }
    function tick() {
      left--; show();
      if (left > 0) return c.later(tick, 1000);
      over = true; holes.forEach(hide); finish({ title: 'Час вийшов', score: n, stars: Math.floor(n / 7), revive: { label: '⏱ Ще 15 секунд', cost: 10, fn() { over = false; left = 15; show(); c.stop(); c.later(pop, 300); c.later(tick, 1000); } } });
    }
    show(); c.later(pop, 400); c.later(tick, 1000);
    return () => c.stop();
  },
};
