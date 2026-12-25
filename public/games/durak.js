import { Durak } from '../cards.js';
import { clock } from '../kit.js';
import { durakUi } from '../card-ui.js';
export default {
  title: 'Дурень', hint: 'Можна махлювати! Помітив чужий махльож: тисни 👀 і карту.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store, invite }) {
    const c = clock(), g = new Durak(2), names = ['Ти', 'Бот'];
    let streak = store.get('streak.durak', 0), note = 0, wait = 0;
    invite('table.html?new=durak');
    const draw = durakUi(root, (m) => {
      if (!g.do(0, m)) { haptic('error'); return false; }
      haptic('light'); beep(420, 0.07, 'triangle'); step();
    });
    score(`Серія ${streak}`);
    function step() {
      draw({ v: g.view(0), names });
      if (g.note.n !== note) { note = g.note.n; if (g.note.k === 'caught') { beep(200, 0.35, 'sawtooth', 90); haptic(g.note.who ? 'success' : 'error'); } }
      const turn = ++wait;
      if (g.over) return end();
      // після «спіймали» пауза довша, щоб устигнути прочитати
      if (g.next((p) => p === 1) === 1) c.later(() => { if (turn !== wait) return; g.do(1, g.bot(1)); beep(320, 0.07, 'triangle'); step(); }, g.note.k === 'caught' || g.note.k === 'wrong' ? 1700 : 900);
    }
    function end() {
      const { loser, sixes } = g.over, win = loser === 1;
      if (loser !== null) store.set('streak.durak', (streak = win ? streak + 1 : 0));
      score(`Серія ${streak}`); haptic(win ? 'success' : 'error');
      if (win) beep(523, 0.5, 'sine', 1047);
      c.later(() => finish({ title: loser === null ? 'Нічия' : win ? (sixes ? 'Бот у дурнях із погонами!' : 'Перемога! Бот у дурнях') : sixes ? 'Ти в дурнях із погонами' : 'Ти в дурнях', score: win ? streak : null, stars: win ? 6 + sixes * 2 : 0, win }), 1500);
    }
    step();
    return () => c.stop();
  },
};
