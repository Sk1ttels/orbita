import { el, clock, rand } from '../kit.js';
export default {
  title: 'Реакція', hint: 'Тисни, щойно поле стане зеленим. П’ять спроб.', lower: true, show: (n) => `${n} мс`,
  start({ root, score, finish, beep, haptic }) {
    let c = clock(), t0 = 0, state = 'idle';
    const pad = el('button', 'pad', root, 'Тапни, щоб почати'), res = [];
    score('0 з 5');
    function arm() {
      state = 'wait'; pad.className = 'pad'; pad.textContent = 'Чекай…';
      c.later(() => { state = 'go'; pad.className = 'pad go'; pad.textContent = 'Тисни!'; t0 = performance.now(); }, rand(1100, 3200));
    }
    pad.onpointerdown = () => {
      if (state === 'idle') return arm();
      if (state === 'wait') { c.stop(); state = 'idle'; pad.className = 'pad early'; pad.textContent = 'Зарано!\nТапни, щоб повторити'; haptic('error'); return beep(150, 0.2, 'sawtooth', 90, 0.07); }
      if (state !== 'go') return;
      const ms = Math.round(performance.now() - t0);
      res.push(ms); score(`${res.length} з 5`); beep(700, 0.1); haptic('medium'); pad.className = 'pad'; pad.textContent = `${ms} мс`;
      if (res.length < 5) { state = 'pause'; return c.later(arm, 900); }
      state = 'end';
      const avg = Math.round(res.reduce((a, b) => a + b) / 5);
      finish({ title: 'Середній час', score: avg, stars: avg < 250 ? 5 : avg < 320 ? 3 : 1 });
    };
    pad.onkeydown = (e) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); pad.onpointerdown(); } };
    return () => c.stop();
  },
};
