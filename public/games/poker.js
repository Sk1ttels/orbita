import { Holdem } from '../cards.js';
import { clock } from '../kit.js';
import { pokerUi } from '../card-ui.js';
export default {
  title: 'Покер', hint: 'Техаський холдем. Забери в бота всі фішки. Фішки ігрові.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store, invite }) {
    const c = clock(), g = new Holdem(2), names = ['Ти', 'Бот'];
    let streak = store.get('streak.poker', 0);
    invite('table.html?new=poker');
    const draw = pokerUi(root, (m) => { if (!g.do(0, m)) return; haptic('light'); beep(m.k === 'raise' ? 520 : m.k === 'fold' ? 220 : 400, 0.08, 'triangle'); step(); }, () => { g.deal(); beep(300, 0.08, 'triangle'); step(); });
    score(`Серія ${streak}`);
    function step() {
      draw({ v: g.view(0), names });
      if (g.result) {
        const won = g.result.wins[0] > 0;
        haptic(won ? 'success' : 'light');
        if (won) beep(523, 0.3, 'sine', 784);
        if (g.winner !== null) c.later(end, 1800);
      } else if (g.turn === 1) c.later(() => { g.do(1, g.bot(1)); beep(330, 0.08, 'triangle'); step(); }, 900);
    }
    function end() {
      const win = g.winner === 0;
      store.set('streak.poker', (streak = win ? streak + 1 : 0));
      score(`Серія ${streak}`);
      finish({ title: win ? 'Усі фішки твої!' : 'Фішки скінчились', score: win ? streak : null, stars: win ? 12 : 0, win });
    }
    step();
    return () => c.stop();
  },
};
