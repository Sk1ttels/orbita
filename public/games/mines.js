import { Mines } from '../logic.js';
import { pick } from '../kit.js';
const NUM = ['', '#8fc7ff', '#c4f25a', '#ff8a75', '#c9b3ff', '#ffc145', '#4fd8d0', '#ff5fb0', '#fff1d6'];
export default {
  title: 'Сапер', hint: 'Відкрий усі клітинки без мін. Довгий тап ставить прапорець.', lower: true, show: (n) => `${n} с`,
  start({ root, score, finish, beep, haptic, power }) {
    const g = new Mines(), box = document.createElement('div'), grid = document.createElement('div'), mode = document.createElement('button');
    box.className = 'minebox'; grid.className = 'mines'; mode.className = 'mode';
    let flagging = false, t0 = 0, hold;
    const secs = () => (t0 ? Math.max(1, Math.floor((Date.now() - t0) / 1000)) : 0);
    const status = () => score(`🚩 ${g.left}   ${secs()} с`);
    const label = () => { mode.textContent = flagging ? 'Ставлю прапорці 🚩' : 'Відкриваю клітинки'; mode.setAttribute('aria-pressed', flagging); };
    mode.onclick = () => { flagging = !flagging; label(); };
    const els = g.cells.map((_, i) => {
      const b = document.createElement('button');
      let held = false;
      b.setAttribute('aria-label', `Рядок ${Math.floor(i / g.w) + 1}, клітинка ${(i % g.w) + 1}`);
      b.onpointerdown = () => { held = false; clearTimeout(hold); hold = setTimeout(() => { held = true; act(i, true); }, 380); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(hold);
      b.oncontextmenu = (e) => { e.preventDefault(); if (!held) { clearTimeout(hold); act(i, true); } };
      b.onclick = () => { if (held) { held = false; return; } act(i, flagging && !g.cells[i].open); };
      grid.append(b);
      return b;
    });
    function draw() {
      g.cells.forEach((c, i) => {
        const show = c.open || (g.over === 'boom' && c.mine);
        els[i].className = show ? (c.mine ? 'boom' : 'open') : '';
        els[i].textContent = show ? (c.mine ? '💣' : c.n || '') : c.flag ? '🚩' : '';
        els[i].style.color = NUM[c.n];
      });
      status();
    }
    function act(i, flag) {
      if (g.over) return;
      if (flag) { g.flag(i); haptic('medium'); beep(330, 0.08, 'triangle'); return draw(); }
      t0 ||= Date.now();
      const time = secs(), r = g.open(i);
      draw();
      if (!r) { haptic('light'); return beep(480, 0.05, 'triangle'); }
      clearInterval(tick);
      if (r === 'win') { haptic('success'); beep(523, 0.5, 'sine', 1047); finish({ title: 'Поле чисте!', score: time, stars: 8 }); }
      else { haptic('error'); beep(140, 0.5, 'sawtooth', 40, 0.1); finish({ title: 'Бабах! Це була міна', score: null }); }
    }
    const tick = setInterval(status, 500);
    label(); draw();
    power({ label: '💡 Безпечна', cost: 10, use() {
      const free = g.cells.map((q, i) => i).filter((i) => !g.cells[i].open && !g.cells[i].flag && !g.cells[i].mine);
      if (g.over || !free.length) return false;
      const edge = free.filter((i) => g.near(i).some((j) => g.cells[j].open));
      act(pick(edge.length ? edge : free), false);
      return true;
    } });
    box.append(grid, mode);
    root.append(box);
    return () => { clearInterval(tick); clearTimeout(hold); };
  },
};
