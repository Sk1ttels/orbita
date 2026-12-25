import { el, quiz, pick, CORAL, SUN, LIME, LILAC } from '../kit.js';
const SET = [['Червоний', CORAL], ['Жовтий', SUN], ['Зелений', LIME], ['Бузковий', LILAC]];
export default {
  title: 'Кольори', hint: 'Чи збігається слово з кольором, яким воно написане? Помилка: мінус 3 с.', show: String,
  start: (g) => quiz(g, () => {
    const word = pick(SET), same = Math.random() < 0.5, ink = same ? word : pick(SET.filter((s) => s !== word));
    const view = el('span', '', null, word[0]);
    view.style.color = ink[1];
    return { view, options: ['Так', 'Ні'], right: same ? 0 : 1 };
  }, 30, 7),
};
