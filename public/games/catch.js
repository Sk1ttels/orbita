import { stage, W, INK, SUN, clamp, rand, pick, hearts } from '../kit.js';
export default {
  title: 'Кошик', hint: 'Лови фрукти. Бомби пропускай.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root);
    let x = W / 2, n = 0, lives = 3, wait = 0.4, done = false, items = [];
    const show = () => score(`${hearts(lives)}  ${n}`), Y = () => s.H - 62;
    show();
    function hurt() {
      lives--; show(); haptic('error'); beep(180, 0.25, 'sawtooth', 70, 0.08);
      if (!lives) { done = true; finish({ title: 'Кошик упав', score: n, stars: Math.floor(n / 10), revive: { fn() { done = false; lives = 1; items = []; show(); } } }); }
    }
    return s.run({
      down(p) { x = clamp(p, 42, W - 42); }, move(p) { x = clamp(p, 42, W - 42); },
      update(dt) {
        if (done) return;
        x = clamp(x + s.axis() * 460 * dt, 42, W - 42);
        if ((wait -= dt) < 0) {
          const bad = n > 4 && Math.random() < 0.22;
          items.push({ x: rand(28, W - 28), y: -20, v: rand(170, 220) + Math.min(210, n * 4), bad, e: bad ? '💣' : pick(['🍎', '🍋', '🍇', '🍓', '🍑', '🍐']) });
          wait = Math.max(0.42, 1.05 - n * 0.012);
        }
        for (const i of items) {
          i.y += i.v * dt;
          if (i.y > Y() - 8 && i.y < Y() + 18 && Math.abs(i.x - x) < 48) {
            i.gone = true;
            if (i.bad) hurt(); else { n++; show(); beep(500 + (n % 8) * 45, 0.08, 'triangle'); haptic('light'); }
          } else if (i.y > s.H + 20) { i.gone = true; if (!i.bad) hurt(); }
          if (done) return;
        }
        items = items.filter((i) => !i.gone);
      },
      draw() {
        for (const i of items) s.text(i.e, i.x, i.y, 34);
        const { ctx } = s, y = Y();
        ctx.fillStyle = SUN; ctx.beginPath(); ctx.moveTo(x - 46, y); ctx.lineTo(x + 46, y); ctx.lineTo(x + 34, y + 42); ctx.lineTo(x - 34, y + 42); ctx.fill();
        s.box(x - 50, y - 5, 100, 11, '#e8963a', 5);
        for (const k of [-20, 0, 20]) s.box(x + k - 2, y + 12, 4, 24, INK, 2);
      },
    });
  },
};
