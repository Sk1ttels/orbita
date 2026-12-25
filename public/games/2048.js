import { addTile, slide, stuck } from '../logic.js';
const COLORS = { 2: '#fff1d6', 4: '#ffe0a3', 8: '#ffc145', 16: '#ff9f5a', 32: '#ff6f59', 64: '#ff5fb0', 128: '#b79cff', 256: '#8f9bff', 512: '#4fd8d0', 1024: '#7be08a', 2048: '#c4f25a' };
export default {
  title: '2048', hint: 'Свайпай і складай однакові числа.', show: String,
  reset: (store) => store.set('save.2048', null),
  start({ root, swipe, score, finish, beep, haptic, store, power }) {
    const saved = store.get('save.2048', null);
    let tiles = saved?.tiles ?? addTile(addTile([])), points = saved?.points ?? 0, won = saved?.won ?? false, over = false;
    const board = document.createElement('div');
    board.className = 'board b2048';
    const place = (el, t) => { el.style.transform = `translate(${t.c * 100}%,${t.r * 100}%)`; };
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const i = document.createElement('i'); place(i, { r, c }); board.append(i); }
    root.append(board);
    const els = new Map();
    function draw(merged = []) {
      for (const t of tiles) {
        let el = els.get(t.id);
        if (!el) { el = document.createElement('b'); el.append(document.createElement('span')); el.className = 'new'; els.set(t.id, el); board.append(el); } else el.className = merged.includes(t.id) ? 'hit' : '';
        el.classList.add('l' + String(t.v).length);
        el.firstChild.textContent = t.v;
        el.style.setProperty('--bg', COLORS[t.v] ?? '#fff');
        el.style.setProperty('--fg', '#17152e');
        place(el, t);
      }
      score(points);
    }
    draw();
    let before = null;
    const keep = () => store.set('save.2048', { tiles, points, won });
    function undo() {
      if (!before) return false;
      ({ tiles, points } = before); before = null; over = false;
      for (const [id, e] of els) if (!tiles.some((t) => t.id === id)) { e.remove(); els.delete(id); }
      draw(); keep();
      return true;
    }
    power({ label: '↩️ Назад', cost: 8, use: undo });
    return swipe((dir) => {
      if (over) return;
      const m = slide(tiles, dir);
      if (!m.moved) return;
      before = { tiles, points };
      points += m.gained;
      for (const t of m.gone) { const el = els.get(t.id); els.delete(t.id); place(el, t); setTimeout(() => el.remove(), 120); }
      tiles = addTile(m.tiles);
      draw(m.merged);
      if (m.gained) { beep(200 + 60 * Math.log2(m.gained), 0.14, 'triangle'); haptic('light'); }
      if (!won && tiles.some((t) => t.v >= 2048)) { won = true; haptic('success'); beep(523, 0.5, 'sine', 1047); }
      over = stuck(tiles);
      if (over) store.set('save.2048', null); else keep();
      if (over) { haptic('error'); finish({ title: won ? '2048 зібрано!' : 'Ходів більше немає', score: points, stars: Math.floor(points / 400), revive: { label: '↩️ Крок назад', cost: 8, fn: undo } }); }
    });
  },
};
