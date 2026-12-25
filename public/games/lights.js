import { press, newLights } from '../logic2.js';
import { el } from '../kit.js';
export default {
  title: 'Світло', hint: 'Погаси все. Тап перемикає клітинку й сусідні.', show: (n) => `Рівень ${n}`,
  start({ root, score, finish, beep, haptic, store }) {
    const level = store.get('level.lights', 1), grid = el('div', 'board grid lights', root);
    grid.style.gridTemplate = 'repeat(5,minmax(0,1fr))/repeat(5,minmax(0,1fr))';
    let b = newLights(level), over = false;
    score(`Рівень ${level}`);
    const els = b.map((_, i) => {
      const e = el('button', '', grid);
      e.onclick = () => {
        if (over) return;
        b = press(b, i); draw(); beep(b[i] ? 520 : 390, 0.07, 'triangle'); haptic('light');
        if (b.some(Boolean)) return;
        over = true; store.set('level.lights', level + 1); haptic('success'); beep(523, 0.5, 'sine', 1047);
        finish({ title: 'Темрява!', score: level, stars: Math.min(8, 2 + Math.floor(level / 2)), again: 'Наступний рівень' });
      };
      return e;
    });
    const draw = () => els.forEach((e, i) => { e.className = b[i] ? 'lit' : ''; e.setAttribute('aria-label', b[i] ? 'Світить' : 'Темно'); });
    draw();
  },
};
