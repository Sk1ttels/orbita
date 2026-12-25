import { SUITS, rank } from './cards.js';
import { el } from './kit.js';
const NAMES = ['піка', 'чирва', 'бубна', 'трефа'];
export function cardEl(c, tag = 'span') {
  const e = el(tag, 'card' + (c.s === 1 || c.s === 2 ? ' red' : ''));
  el('b', '', e, rank(c.r)); el('i', '', e, SUITS[c.s]);
  if (tag === 'button') e.setAttribute('aria-label', `${rank(c.r)} ${NAMES[c.s]}`);
  return e;
}
