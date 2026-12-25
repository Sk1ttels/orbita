import { Durak, SUITS } from '../cards.js';
import { el, clock } from '../kit.js';
import { cardEl } from '../card-ui.js';
export default {
  title: 'Дурень', hint: 'Підкидний, 36 карт. Козир б’є будь-яку іншу масть.', show: (n) => `Серія ${n}`,
  start({ root, score, finish, beep, haptic, store }) {
    const c = clock(), box = el('div', 'cardbox', root);
    const foe = el('div', 'foe', box), mid = el('div', 'mid', box), pile = el('div', 'pile', mid), table = el('div', 'table', mid);
    const note = el('div', 'note', box), hand = el('div', 'hand', box), act = el('button', 'main', box);
    let g = new Durak(), streak = store.get('streak.durak', 0), said = '';
    const T = g.trump.s, order = (a, b) => (a.s === T) - (b.s === T) || a.s - b.s || a.r - b.r;
    score(`Серія ${streak}`);
    function draw() {
      const n = g.hands[1].length;
      foe.replaceChildren(...Array.from({ length: Math.min(n, 12) }, () => el('i', 'card back')), el('b', '', null, String(n)));
      pile.replaceChildren(...(g.deck.length ? [cardEl(g.trump), ...(g.deck.length > 1 ? [el('i', 'card back')] : [])] : [el('span', 'suit' + (T === 1 || T === 2 ? ' red' : ''), null, SUITS[T])]), el('small', '', null, g.deck.length ? `у колоді ${g.deck.length}` : 'козир'));
      table.replaceChildren(...g.table.map((t) => { const p = el('span', 'duo'); p.append(cardEl(t.a)); if (t.d) p.append(cardEl(t.d)); return p; }));
      const mine = g.turn === 0 && g.over === null;
      hand.style.setProperty('--n', Math.min(9, Math.max(6, g.hands[0].length)));
      hand.replaceChildren(...g.hands[0].slice().sort(order).map((k) => {
        const e = cardEl(k, 'button');
        if (k.s === T) e.classList.add('trump');
        if (mine && !g.can(0, k)) e.classList.add('dim');
        e.onclick = () => { if (!mine) return; if (!g.play(0, k)) { haptic('error'); return; } said = ''; beep(420, 0.07, 'triangle'); haptic('light'); after(); };
        return e;
      }));
      note.textContent = said || (!mine ? 'Бот думає…' : g.att === 1 ? 'Відбивайся або бери' : g.taking ? 'Бот бере. Підкинеш ще?' : g.table.length ? 'Підкинь таку саму або скажи «Бито»' : 'Твій хід: клади карту');
      act.textContent = g.att === 1 ? 'Беру' : g.taking ? 'Досить' : 'Бито';
      act.style.visibility = mine && g.table.length ? '' : 'hidden';
    }
    act.onclick = () => {
      if (g.turn !== 0 || !g.table.length) return;
      said = '';
      if (g.att === 1) g.take(0); else g.pass(0);
      haptic('light'); beep(260, 0.1, 'triangle');
      after();
    };
    function after() {
      if (g.table.length && g.turn === g.att && g.stuck && (g.att === 0 || g.taking || !g.hands[0].length)) { draw(); return c.later(() => { g.pass(g.att); said = ''; after(); }, 600); }
      if (g.over !== null) return end();
      draw();
      if (g.turn === 1) c.later(bot, 650);
    }
    function bot() {
      const m = g.bot();
      said = '';
      if (m === 'take') { g.take(1); beep(240, 0.12, 'triangle'); } else if (m === 'pass') { g.pass(1); said = g.att === 0 ? 'Бито. Твій хід' : ''; } else { g.play(1, m); beep(330, 0.07, 'triangle'); }
      after();
    }
    function end() {
      said = ' '; draw();
      const win = g.over === 0, draw0 = g.over === 'draw';
      if (!draw0) store.set('streak.durak', (streak = win ? streak + 1 : 0));
      score(`Серія ${streak}`); haptic(win ? 'success' : 'error');
      if (win) beep(523, 0.5, 'sine', 1047);
      finish({ title: win ? 'Перемога! Бот у дурнях' : draw0 ? 'Нічия' : 'Ти в дурнях', score: win ? streak : null, stars: win ? 6 : 0, win });
    }
    after();
    return () => c.stop();
  },
};
