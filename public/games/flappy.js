import { stage, W, CREAM, CORAL, INK, LIME, rand, clamp } from '../kit.js';
import { current } from '../shop.js';
export default {
  title: 'Пташка', hint: 'Тапай, щоб махати крилами.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), X = 110;
    let y = s.H * 0.42, v = 0, n = 0, begun = false, done = false;
    const pipes = [];
    const look = current('bird').look, start0 = () => { if (!begun) s.text('Тапни, щоб злетіти', W / 2, s.H * 0.25); };
    score(0);
    function die() { done = true; v = -250; beep(200, 0.4, 'sawtooth', 50, 0.09); haptic('error'); finish({ title: 'Ой, врізалась!', score: n, stars: Math.floor(n / 4), revive: { fn() { done = begun = false; pipes.length = 0; y = s.H * 0.42; v = 0; } } }); }
    return s.run({
      bg: '#2b3a67',
      down() { if (done) return; begun = true; v = -430; beep(380, 0.08, 'triangle', 520, 0.07); },
      update(dt) {
        const floor = s.H - 36;
        if (!begun) { y = s.H * 0.42 + Math.sin(s.t * 4) * 8; return; }
        v += 1450 * dt; y = Math.min(y + v * dt, floor - 13);
        if (done) return;
        const speed = Math.min(245, 160 + n * 3), prev = pipes.at(-1);
        if (!prev || prev.x < W - 225) {
          const gap = Math.max(150, 200 - n * 2), lo = gap / 2 + 45, hi = floor - gap / 2 - 45, c = prev ? prev.c : s.H * 0.42;
          pipes.push({ x: W + 40, gap, c: clamp(rand(c - 190, c + 190), lo, hi) });
        }
        for (const p of pipes) {
          p.x -= speed * dt;
          if (!p.ok && p.x + 58 < X) { p.ok = true; score(++n); beep(660, 0.1, 'sine', 880); haptic('light'); }
          if (X + 12 > p.x && X - 12 < p.x + 58 && (y - 12 < p.c - p.gap / 2 || y + 12 > p.c + p.gap / 2)) return die();
        }
        if (pipes[0].x < -70) pipes.shift();
        if (y >= floor - 13 || y < -40) die();
      },
      draw() {
        const { ctx } = s;
        for (const p of pipes) {
          const a = p.c - p.gap / 2, b = p.c + p.gap / 2;
          s.box(p.x, -10, 58, a + 10, LIME, 8); s.box(p.x - 5, a - 22, 68, 22, '#9fce3c', 6);
          s.box(p.x, b, 58, s.H - b, LIME, 8); s.box(p.x - 5, b, 68, 22, '#9fce3c', 6);
        }
        s.box(0, s.H - 36, W, 36, INK);
        ctx.save(); ctx.translate(X, y); ctx.rotate(clamp(v / 700, -0.5, 1.2));
        if (look) { s.text(look, 0, 0, 36); ctx.restore(); return start0(); }
        s.disc(0, 0, 16, CREAM); s.disc(6, -5, 3.5, INK);
        ctx.fillStyle = CORAL; ctx.beginPath(); ctx.moveTo(13, -3); ctx.lineTo(27, 3); ctx.lineTo(12, 8); ctx.fill();
        ctx.fillStyle = '#ffc145'; ctx.beginPath(); ctx.ellipse(-6, 3, 9, v < 0 ? 4 : 7, -0.3, 0, 7); ctx.fill();
        ctx.restore();
        start0();
      },
    });
  },
};
