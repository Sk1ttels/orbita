import { shuffle } from '../logic.js';
const FACES = ['🦊', '🐸', '🐙', '🦉', '🐝', '🦄', '🐳', '🍉', '🍄', '🌵', '🚲', '🎈', '🎸', '🍩', '⚽', '🧩'];
export default {
  title: 'Пари', hint: 'Знайди всі пари за найменшу кількість ходів.', lower: true, show: (n) => `${n}`,
  start({ root, score, finish, beep, haptic }) {
    const faces = shuffle(FACES).slice(0, 8), deck = shuffle([...faces, ...faces]);
    const board = document.createElement('div'), timers = new Set();
    board.className = 'board pairs';
    let open = [], moves = 0, found = 0;
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    const turn = (c, up) => {
      c.el.classList.add('flip');
      later(() => { c.el.classList.toggle('up', up); c.el.textContent = up ? c.face : ''; c.el.classList.remove('flip'); }, 160);
    };
    score('Ходи: 0');
    deck.forEach((face, i) => {
      const c = { face, el: document.createElement('button'), up: false };
      c.el.setAttribute('aria-label', `Картка ${i + 1}`);
      c.el.onclick = () => {
        if (c.up || open.length === 2) return;
        c.up = true; open.push(c); turn(c, true); beep(420, 0.07, 'triangle'); haptic('light');
        if (open.length < 2) return;
        score(`Ходи: ${++moves}`);
        const [a, b] = open;
        if (a.face === b.face) {
          later(() => {
            a.el.classList.add('ok'); b.el.classList.add('ok'); open = [];
            beep(523, 0.25, 'sine', 784); haptic('medium');
            if (++found === 8) { haptic('success'); finish({ title: 'Усі пари знайдено!', score: moves, stars: Math.max(2, 10 - Math.max(0, moves - 10)) }); }
          }, 340);
        } else later(() => { for (const q of [a, b]) { q.up = false; turn(q, false); } open = []; }, 850);
      };
      board.append(c.el);
    });
    root.append(board);
    return () => timers.forEach(clearTimeout);
  },
};
