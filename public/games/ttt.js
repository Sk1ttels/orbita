import { line3, best3 } from '../logic2.js';
import { el, clock, pick } from '../kit.js';
export default {
  title: 'Хрестики', hint: 'Переможи бота кілька разів поспіль.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store }) {
    const c = clock(), box = el('div', 'col', root), note = el('div', 'note', box), grid = el('div', 'board grid ttt', box), b = Array(9).fill('');
    grid.style.cssText = 'grid-template:repeat(3,minmax(0,1fr))/repeat(3,minmax(0,1fr));--s:min(100cqw,calc(100cqh - 50px),400px)';
    let streak = store.get('streak.ttt', 0), mine = Math.random() < 0.5, over = false;
    const els = b.map((_, i) => { const e = el('button', '', grid); e.setAttribute('aria-label', `Клітинка ${i + 1}`); e.onclick = () => { if (mine && !over && !b[i]) put(i, '✕'); }; return e; });
    function put(i, who) {
      b[i] = who; els[i].textContent = who; if (who === '◯') els[i].classList.add('o');
      beep(who === '✕' ? 440 : 330, 0.08, 'triangle'); haptic('light');
      const l = line3(b);
      if (l || b.every(Boolean)) {
        over = true; l?.forEach((k) => els[k].classList.add('win'));
        const win = l && who === '✕';
        if (l) store.set('streak.ttt', (streak = win ? streak + 1 : 0));
        score(`Серія ${streak}`); haptic(win ? 'success' : 'error');
        if (win) beep(523, 0.5, 'sine', 1047);
        note.textContent = '';
        return finish({ title: win ? 'Перемога!' : l ? 'Бот переміг' : 'Нічия', score: win ? streak : null, stars: win ? 2 : 0, win: Boolean(win) });
      }
      mine = who !== '✕'; turn();
    }
    function turn() {
      note.textContent = mine ? 'Твій хід' : 'Бот думає…';
      if (!mine) c.later(() => {
        const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
        put(Math.random() < Math.max(0.08, 0.35 - streak * 0.05) ? pick(free) : best3(b, '◯', '✕'), '◯');
      }, 450);
    }
    score(`Серія ${streak}`); turn();
    return () => c.stop();
  },
};
