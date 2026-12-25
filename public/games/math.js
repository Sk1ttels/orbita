import { el, quiz } from '../kit.js';
import { shuffle } from '../logic.js';
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export default {
  title: 'Рахуй', hint: 'Обери правильну відповідь. Помилка: мінус 3 с.', show: String,
  start: (g) => quiz(g, (n) => {
    const top = 10 + n * 2, kind = int(0, n > 4 ? 2 : 1);
    let a = int(2, top), b = int(2, top), text, r;
    if (kind === 0) { r = a + b; text = `${a} + ${b}`; }
    if (kind === 1) { if (a < b) [a, b] = [b, a]; r = a - b; text = `${a} − ${b}`; }
    if (kind === 2) { a = int(2, 9); b = int(2, 9); r = a * b; text = `${a} × ${b}`; }
    const set = new Set([r]);
    while (set.size < 4) { const w = r + int(-6, 6); if (w >= 0) set.add(w); }
    const options = shuffle([...set]);
    return { view: el('span', '', null, text), options, right: options.indexOf(r) };
  }, 40, 4),
};
