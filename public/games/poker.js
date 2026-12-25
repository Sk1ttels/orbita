import { Poker, handName } from '../cards.js';
import { el, clock } from '../kit.js';
import { cardEl } from '../card-ui.js';
export default {
  title: 'Покер', hint: 'Техаський холдем. Забери в бота всі фішки. Фішки ігрові.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store }) {
    const c = clock(), box = el('div', 'cardbox poker', root);
    const foe = el('div', 'seat', box), board = el('div', 'board5', box), pot = el('div', 'pot', box), me = el('div', 'seat', box), note = el('div', 'note', box), acts = el('div', 'acts', box);
    const g = new Poker();
    let streak = store.get('streak.poker', 0), said = '', busy = false;
    score(`Серія ${streak}`);
    const seat = (box0, p, name, open) => {
      const info = el('div', 'info'), hole = el('div', 'hole');
      el('b', '', info, name); el('span', '', info, `${g.stacks[p]} фішок`); el('small', '', info, g.bets[p] ? `ставка ${g.bets[p]}` : g.button === p ? 'роздає' : '');
      hole.append(...g.cards[p].map((k) => (open ? cardEl(k) : el('i', 'card back'))));
      box0.replaceChildren(info, hole);
    };
    const btn = (text, fn, cls = '') => { const b = el('button', cls, acts, text); b.onclick = () => { if (!busy) fn(); }; };
    function draw() {
      const r = g.result, open = r?.how === 'show';
      seat(foe, 1, 'Бот', open); seat(me, 0, 'Ти', true);
      board.replaceChildren(...g.board.map((k) => cardEl(k)), ...Array.from({ length: 5 - g.board.length }, () => el('i', 'card none')));
      pot.textContent = r ? '' : `Банк ${g.pool}`;
      const mineName = g.board.length ? handName([...g.cards[0], ...g.board]) : '';
      note.textContent = r ? outcome(r) : said || (g.turn === 0 ? mineName ? `У тебе: ${mineName}` : 'Твій хід' : 'Бот думає…');
      acts.replaceChildren();
      acts.style.visibility = '';
      if (r) { if (g.winner === null) btn('Наступна роздача', () => { said = ''; g.deal(); beep(300, 0.08, 'triangle'); step(); }, 'main all'); return; }
      const off = g.turn !== 0 || busy;
      const { owe, range, pool } = g;
      btn('Пас', () => move('fold'));
      btn(owe ? `Зрівняти ${owe}` : 'Чек', () => move('call'), 'main');
      if (range) {
        const half = Math.round((g.bets[1] + (pool + owe) * 0.75) / 10) * 10;
        const steps = [...new Set([range.min, Math.max(range.min, half)])].filter((n) => n < range.max);
        for (const n of steps) btn(`До ${n}`, () => move('raise', n), 'third');
        btn('Олл-ін', () => move('raise', range.max), 'third');
      }
      acts.style.visibility = off ? 'hidden' : ''; // у хід бота суми на кнопках були б чужі
    }
    function outcome({ who, how, pot: won }) {
      if (how === 'fold') return who === 0 ? `Бот скинув карти. Твої ${won}` : `Ти скинув карти. Боту ${won}`.replace('Ти скинув карти', 'Пас');
      const names = [0, 1].map((p) => handName([...g.cards[p], ...g.board]));
      return who === null ? `Порівну: ${names[0]}` : who === 0 ? `Твої ${won}: ${names[0]}` : `Бот забирає ${won}: ${names[1]}`;
    }
    function move(kind, to) {
      if (g.turn !== 0 || g.result || !g.act(kind, to)) return;
      said = ''; haptic('light'); beep(kind === 'raise' ? 520 : kind === 'fold' ? 220 : 400, 0.08, 'triangle');
      step();
    }
    function step() {
      busy = !g.result && g.turn === 1;
      draw();
      if (g.result) {
        haptic(g.result.who === 0 ? 'success' : 'light');
        if (g.result.who === 0) beep(523, 0.3, 'sine', 784);
        if (g.winner !== null) c.later(end, 1800);
        return;
      }
      if (busy) c.later(() => {
        const [kind, to] = g.bot(), owe = g.owe;
        g.act(kind, to);
        said = kind === 'raise' ? `Бот піднімає до ${to}` : kind === 'call' ? (owe ? 'Бот зрівняв' : 'Бот: чек') : '';
        beep(330, 0.08, 'triangle');
        step();
      }, 800);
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
