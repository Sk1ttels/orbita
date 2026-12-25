import { el, clock, CORAL, SUN, LIME, MINT } from '../kit.js';
const TONE = [262, 330, 392, 523];
export default {
  title: 'Мелодія', hint: 'Запам’ятай і повтори послідовність.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const c = clock(), box = el('div', 'col', root), note = el('div', 'note', box), grid = el('div', 'board grid simon', box), seq = [];
    grid.style.cssText = 'grid-template:1fr 1fr/1fr 1fr;--s:min(100cqw,calc(100cqh - 50px),400px)';
    let at = -1, over = false;
    const lit = (i, ms) => { pads[i].classList.add('lit'); beep(TONE[i], ms / 1000, 'triangle'); c.later(() => pads[i].classList.remove('lit'), ms); };
    const pads = [CORAL, SUN, LIME, MINT].map((color, i) => {
      const b = el('button', '', grid);
      b.style.setProperty('--c', color);
      b.setAttribute('aria-label', `Клавіша ${i + 1}`);
      b.onclick = () => {
        if (over || at < 0) return;
        if (i !== seq[at]) {
          over = true; haptic('error'); beep(130, 0.5, 'sawtooth', 60, 0.09);
          return finish({ title: 'Не та нота', score: seq.length - 1, stars: Math.floor((seq.length - 1) / 2), revive: { fn() { over = false; at = -1; note.textContent = 'Слухай…'; c.later(() => play(false), 600); } } });
        }
        lit(i, 200); haptic('light');
        if (++at === seq.length) { at = -1; score(seq.length); note.textContent = 'Так!'; c.later(() => play(), 700); }
      };
      return b;
    });
    async function play(grow = true) {
      note.textContent = 'Слухай…';
      if (grow) seq.push(Math.floor(Math.random() * 4));
      const ms = Math.max(190, 430 - seq.length * 18);
      for (const i of seq) { lit(i, ms); await c.wait(ms + 110); }
      at = 0; note.textContent = 'Повтори';
    }
    score(0); note.textContent = 'Слухай…'; c.later(() => play(), 600);
    return () => c.stop();
  },
};
