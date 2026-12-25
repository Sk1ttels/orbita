import { push15, done15, new15 } from '../logic2.js';
import { el } from '../kit.js';
export default {
  title: 'П’ятнашки', hint: 'Розстав числа від 1 до 15. Можна рухати цілий ряд.', lower: true, show: String,
  reset: (store) => store.set('save.fifteen', null),
  start({ root, score, finish, beep, haptic, store }) {
    const saved = store.get('save.fifteen', null), grid = el('div', 'board grid fifteen', root);
    grid.style.gridTemplate = 'repeat(4,minmax(0,1fr))/repeat(4,minmax(0,1fr))';
    let b = saved?.b ?? new15(), n = saved?.n ?? 0, over = false;
    const els = b.map((_, i) => { const e = el('button', '', grid); e.onclick = () => tap(i); return e; });
    function draw() {
      els.forEach((e, i) => { e.textContent = b[i] || ''; e.className = !b[i] ? 'gap' : b[i] === i + 1 ? 'ok' : ''; });
      score(`Ходи: ${n}`);
    }
    function tap(i) {
      const q = over ? null : push15(b, i);
      if (!q) return;
      b = q; n++; draw(); beep(300, 0.05, 'triangle'); haptic('light');
      over = done15(b);
      store.set('save.fifteen', over ? null : { b, n });
      if (over) { haptic('success'); beep(523, 0.5, 'sine', 1047); finish({ title: 'Усе на місцях!', score: n, stars: 12 }); }
    }
    draw();
  },
};
