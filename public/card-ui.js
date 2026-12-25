// Малювання карткових столів: однакове для гри з ботом і з друзями. view приходить із cards.js.
import { SUITS, R, M, rank, handName } from './cards.js';
import { el } from './kit.js';
const NAMES = ['піка', 'чирва', 'бубна', 'трефа'];
const red = (c) => (M(c) === 1 || M(c) === 2 ? ' red' : '');
export function cardEl(c, tag = 'span') {
  const e = el(tag, 'card' + red(c));
  el('b', '', e, rank(R(c))); el('i', '', e, SUITS[M(c)]);
  if (tag === 'button') e.setAttribute('aria-label', `${rank(R(c))} ${NAMES[M(c)]}`);
  return e;
}
const back = () => el('i', 'card back');

// send(хід) повертає false, якщо хід неможливий
export function durakUi(root, send) {
  const box = el('div', 'cardbox', root), foes = el('div', 'foes', box), mid = el('div', 'mid', box), pile = el('div', 'pile', mid), table = el('div', 'table', mid);
  const note = el('div', 'note', box), hand = el('div', 'hand', box), acts = el('div', 'acts two', box), act = el('button', 'main', acts), eye = el('button', '', acts, '👀 Махлює!');
  let aim = false, last;
  eye.onclick = () => { aim = !aim; draw(last); };
  act.onclick = () => { aim = false; send({ k: last.v.me === last.v.def ? 'take' : 'pass' }); };
  function text({ v, names }) {
    const { k, who } = v.note, n = names[who], me = who === v.me;
    if (aim) return 'Яка карта нечесна? Торкнись її';
    if (k === 'caught') return me ? 'Тебе спіймали на махльожі!' : `${n}: спіймано на махльожі!`;
    if (k === 'wrong') return me ? 'Карта чесна. До кінця кону мовчиш' : `${n}: даремна підозра`;
    if (v.can) return v.me === v.def ? 'Відбивайся' : !v.table.length ? 'Твій хід' : v.taking ? `${names[v.def]}: беру. Підкидаєш?` : 'Підкидаєш?';
    if (k === 'took') return `Карти забрано: ${n}`;
    if (v.taking) return v.me === v.def ? 'Береш. Чекай, поки підкинуть' : 'Чекаємо на інших';
    return `Ходить: ${names[v.table.some((t) => t.d == null) ? v.def : v.att]}`;
  }
  function draw(x) {
    last = x;
    const { v, names } = x, order = v.counts.map((_, i) => (v.me + 1 + i) % v.counts.length).slice(0, -1), solo = order.length === 1;
    foes.replaceChildren(...order.map((p) => {
      const e = el('div', 'foe' + (solo ? '' : ' small') + (v.out[p] ? ' out' : '')), row = el('div', 'backs', e);
      row.append(...Array.from({ length: Math.min(v.counts[p], solo ? 12 : 5) }, back));
      el('b', '', row, v.out[p] ? '✓' : String(v.counts[p]));
      el('span', '', e, `${v.over ? '' : p === v.att ? '⚔️ ' : p === v.def ? '🛡 ' : ''}`).append(names[p]);
      return e;
    }));
    pile.replaceChildren(...(v.deck ? [cardEl(v.trump), ...(v.deck > 1 ? [back()] : [])] : [el('span', 'suit' + red(v.trump), null, SUITS[M(v.trump)])]), el('small', '', null, v.deck ? `у колоді ${v.deck}` : 'козир'));
    table.className = 'table' + (aim ? ' aim' : '');
    table.replaceChildren(...v.table.map((t, i) => {
      const p = el('span', 'duo');
      for (const d of [false, true]) {
        if (d && t.d == null) continue;
        const e = p.appendChild(cardEl(d ? t.d : t.a, 'button'));
        e.onclick = () => { if (!aim) return; aim = false; if (send({ k: 'accuse', i, d }) === false) draw(last); };
      }
      return p;
    }));
    hand.style.setProperty('--n', Math.min(9, Math.max(6, v.hand.length)));
    hand.replaceChildren(...v.hand.slice().sort((a, b) => a - b).map((c) => { const e = cardEl(c, 'button'); e.onclick = () => { aim = false; send({ k: 'play', c }); }; return e; }));
    note.textContent = v.over ? '' : text(x);
    act.textContent = v.me === v.def ? 'Беру' : v.taking ? 'Досить' : 'Бито';
    act.style.visibility = v.can && v.table.length ? '' : 'hidden';
    eye.style.visibility = v.table.length && !v.over && !v.out[v.me] ? '' : 'hidden';
    eye.disabled = v.blind;
    eye.setAttribute('aria-pressed', aim);
    if (v.over) { const w = el('div', 'fool'); fool(w, v.over, names, v.me); table.replaceChildren(w); }
  }
  return draw;
}
function fool(w, { loser, sixes }, names, me) {
  const row = el('div', 'shoulders', w);
  if (loser === null) { row.textContent = '🤝'; el('b', '', w, 'Нічия'); return; }
  const six = [26, 46, 6, 66].slice(0, sixes).map((c) => cardEl(c));
  row.append(...six.filter((_, i) => i % 2 === 0), el('i', 'face', null, '🤡'), ...six.filter((_, i) => i % 2));
  el('b', '', w, loser === me ? 'Ти в дурнях' : `${names[loser]}: у дурнях`);
  if (sixes) el('span', '', w, sixes > 1 ? `Ще й з погонами: ${sixes}` : 'Ще й з погоном');
}

export function pokerUi(root, send, onNext) {
  const box = el('div', 'cardbox poker', root), foes = el('div', 'seats', box), board = el('div', 'board5', box), pot = el('div', 'pot', box), me = el('div', 'seat', box), note = el('div', 'note', box), acts = el('div', 'acts', box);
  const btn = (text, m, cls = '') => { const b = el('button', cls, acts, text); b.onclick = () => (m ? send(m) : onNext()); };
  return function draw({ v, names }) {
    const n = v.stacks.length, r = v.result, order = v.stacks.map((_, i) => (v.me + 1 + i) % n).slice(0, -1);
    const seat = (e, p) => {
      const info = el('div', 'info'), hole = el('div', 'hole'), said = v.note.who === p && !v.bets[p] && !r ? { check: 'чек' }[v.note.k] : '';
      el('b', '', info, names[p]); el('span', '', info, `${v.stacks[p]} фішок`);
      el('small', '', info, !v.cards[p].length ? 'вибув' : v.folded[p] ? 'пас' : r?.wins[p] ? `+${r.wins[p]}` : v.bets[p] ? `ставка ${v.bets[p]}` : said || (v.dealer === p ? 'роздає' : ''));
      hole.append(...v.cards[p].map((c) => (c ? cardEl(c) : back())));
      e.className = 'seat' + (v.turn === p ? ' turn' : '') + (v.folded[p] ? ' out' : '');
      e.replaceChildren(info, hole);
      return e;
    };
    foes.className = 'seats n' + (n - 1);
    foes.replaceChildren(...order.map((p) => seat(el('div'), p))); seat(me, v.me);
    board.replaceChildren(...v.board.map((c) => cardEl(c)), ...Array.from({ length: 5 - v.board.length }, () => el('i', 'card none')));
    pot.textContent = r ? '' : `Банк ${v.pool}`;
    const mine = v.turn === v.me;
    note.textContent = r ? outcome(v, names) : mine ? 'Твій хід' : `Ходить: ${names[v.turn]}`;
    acts.replaceChildren();
    if (r && !v.over && onNext) btn('Наступна роздача', null, 'main all');
    if (!mine) return;
    btn('Пас', { k: 'fold' });
    btn(v.owe ? `Зрівняти ${v.owe}` : 'Чек', { k: 'call' }, 'main');
    if (!v.range) return;
    const { min, max } = v.range, part = Math.round((Math.max(...v.bets) + (v.pool + v.owe) * 0.75) / 10) * 10;
    for (const to of [...new Set([min, Math.max(min, part)])].filter((x) => x < max)) btn(`До ${to}`, { k: 'raise', to }, 'third');
    btn('Олл-ін', { k: 'raise', to: max }, 'third');
  };
}
function outcome(v, names) {
  const { wins, show } = v.result, who = wins.flatMap((x, p) => (x ? [p] : [])), best = Math.max(...wins), p = wins.indexOf(best);
  const hand = show ? handName([...v.cards[p], ...v.board]) : '';
  if (who.length > 1 && who.every((x) => Math.abs(wins[x] - best) < 2)) return `Порівну: ${hand}`;
  return `${p === v.me ? 'Твій банк' : `Банк забирає ${names[p]}`}${hand ? `: ${hand}` : ''}`;
}
