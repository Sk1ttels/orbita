import { line4, best4, landing } from '../logic2.js';
import { el, clock } from '../kit.js';
export default {
  title: 'Чотири в ряд', hint: 'Тапни стовпчик. Збери чотири свої фішки поспіль.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store }) {
    const c = clock(), box = el('div', 'col', root), note = el('div', 'note', box), grid = el('div', 'four', box), b = Array(42).fill(0);
    let streak = store.get('streak.four', 0), mine = true, over = false;
    const els = b.map((_, i) => { const e = el('button', '', grid); e.setAttribute('aria-label', `Стовпчик ${(i % 7) + 1}`); e.onclick = () => { if (mine && !over) put(i % 7, 1); }; return e; });
    function put(col, who) {
      const i = landing(b, col);
      if (i < 0) return;
      b[i] = who; els[i].className = 'p' + who; beep(who === 1 ? 420 : 300, 0.1, 'triangle', 200); haptic('light');
      const l = line4(b);
      if (l || b.every(Boolean)) {
        over = true; l?.forEach((k) => els[k].classList.add('win'));
        const win = l && who === 1;
        if (l) store.set('streak.four', (streak = win ? streak + 1 : 0));
        score(`Серія ${streak}`); haptic(win ? 'success' : 'error');
        if (win) beep(523, 0.5, 'sine', 1047);
        note.textContent = '';
        return finish({ title: win ? 'Перемога!' : l ? 'Бот переміг' : 'Нічия', score: win ? streak : null, stars: win ? 4 : 0, win: Boolean(win) });
      }
      mine = who === 2; note.textContent = mine ? 'Твій хід: жовті' : 'Бот думає…';
      if (!mine) c.later(() => put(best4(b, Math.min(5, 2 + streak)), 2), 450);
    }
    score(`Серія ${streak}`); note.textContent = 'Твій хід: жовті';
    return () => c.stop();
  },
};
