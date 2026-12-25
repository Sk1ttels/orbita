import { matches, swapped, adjacent, findMove, newGems, collapse } from '../logic2.js';
import { el, clock } from '../kit.js';
import { current } from '../shop.js';
const N = 7;
export default {
  title: 'Три в ряд', hint: 'Міняй сусідні фішки місцями: тапом або свайпом. Маєш 25 ходів.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const c = clock(), grid = el('div', 'board grid gems', root);
    grid.style.gridTemplate = `repeat(${N},minmax(0,1fr))/repeat(${N},minmax(0,1fr))`;
    const GEMS = current('gems').look;
    let b = newGems(N, 6), sel = -1, busy = false, points = 0, moves = 25, from = null;
    const show = () => score(`Ходи: ${moves}   ${points}`);
    const els = b.map((_, i) => {
      const e = el('button', '', grid);
      e.setAttribute('aria-label', `Клітинка ${i + 1}`);
      e.onpointerdown = (ev) => { from = [i, ev.clientX, ev.clientY]; };
      e.onclick = () => tap(i);
      return e;
    });
    const draw = (fell) => els.forEach((e, i) => { e.textContent = GEMS[b[i]]; e.className = (i === sel ? 'sel' : '') + (fell?.has(i) ? ' fell' : ''); });
    function tap(i) {
      if (busy || !moves) return;
      if (sel >= 0 && adjacent(sel, i, N)) { const a = sel; sel = -1; return go(a, i); }
      sel = sel === i ? -1 : i; draw();
    }
    async function go(i, j) {
      busy = true;
      const old = b;
      b = swapped(b, i, j); draw();
      await c.wait(150);
      let hit = matches(b, N);
      if (!hit.size) { b = old; draw(); beep(180, 0.12, 'triangle'); busy = false; return; }
      moves--;
      for (let chain = 1; hit.size; chain++) {
        points += hit.size * 10 * chain; show();
        beep(400 + chain * 90, 0.15, 'triangle', 700); haptic(chain > 1 ? 'medium' : 'light');
        hit.forEach((k) => els[k].classList.add('gone'));
        await c.wait(160);
        const r = collapse(b, hit, N, 6);
        b = r.board; draw(r.fell);
        await c.wait(230);
        hit = matches(b, N);
      }
      if (!moves) return finish({ title: 'Ходи закінчились', score: points, stars: Math.floor(points / 250), revive: { label: '🔁 Ще 5 ходів', fn() { moves = 5; busy = false; if (!findMove(b, N)) b = newGems(N, 6); draw(); show(); } } });
      if (!findMove(b, N)) { b = newGems(N, 6); draw(new Set(b.keys())); }
      busy = false;
    }
    const move = (e) => {
      if (!from || busy || !moves) return;
      const [i, x, y] = from, dx = e.clientX - x, dy = e.clientY - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      from = null;
      const j = i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * N);
      if (j >= 0 && j < N * N && adjacent(i, j, N)) { sel = -1; go(i, j); }
    };
    const up = () => { from = null; };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    draw(); show();
    return () => { c.stop(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  },
};
