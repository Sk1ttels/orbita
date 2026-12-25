import { stage, W, CREAM, CORAL, SUN, clamp, rand, hearts } from '../kit.js';
export default {
  title: 'Понг', hint: 'Забий боту якнайбільше. Маєш три життя.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), PW = 84;
    let px = W / 2, bx = W / 2, n = 0, lives = 3, wait = 1, done = false, b;
    const show = () => score(`${hearts(lives)}  ${n}`);
    const serve = (d) => { const a = rand(-0.5, 0.5); b = { x: W / 2, y: s.H / 2, vx: Math.sin(a) * 330, vy: Math.cos(a) * 330 * d }; wait = 0.9; };
    serve(1); show();
    function bounce(x, d) {
      const v = Math.min(640, Math.hypot(b.vx, b.vy) * 1.05), a = clamp((b.x - x) / (PW / 2), -1, 1) * 1;
      b.vx = Math.sin(a) * v; b.vy = Math.cos(a) * v * d; beep(d < 0 ? 440 : 330, 0.07, 'triangle'); haptic('light');
    }
    return s.run({
      down(x) { px = clamp(x, PW / 2, W - PW / 2); }, move(x) { px = clamp(x, PW / 2, W - PW / 2); },
      update(dt) {
        if (done) return;
        px = clamp(px + s.axis() * 460 * dt, PW / 2, W - PW / 2);
        const go = (b.vy < 0 ? b.x : W / 2) - bx, max = Math.min(420, 165 + n * 22) * dt;
        bx = clamp(bx + clamp(go, -max, max), PW / 2, W - PW / 2);
        if ((wait -= dt) > 0) return;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 8) b.vx = Math.abs(b.vx);
        if (b.x > W - 8) b.vx = -Math.abs(b.vx);
        const lo = s.H - 48;
        if (b.vy > 0 && b.y > lo - 8 && b.y < lo + 10 && Math.abs(b.x - px) < PW / 2 + 8) bounce(px, -1);
        if (b.vy < 0 && b.y < 48 && b.y > 30 && Math.abs(b.x - bx) < PW / 2 + 8) bounce(bx, 1);
        if (b.y < -15) { n++; show(); beep(660, 0.3, 'sine', 990); haptic('success'); serve(-1); }
        if (b.y > s.H + 15) {
          lives--; show(); haptic('error'); beep(200, 0.3, 'sawtooth', 70, 0.08);
          if (lives) serve(1); else { done = true; finish({ title: 'Бот переміг', score: n, stars: n, revive: { fn() { done = false; lives = 1; show(); serve(-1); } } }); }
        }
      },
      draw() {
        for (let x = 8; x < W; x += 26) s.box(x, s.H / 2 - 2, 14, 4, '#ffffff33', 2);
        s.box(bx - PW / 2, 28, PW, 12, CORAL, 6); s.box(px - PW / 2, s.H - 48, PW, 12, CREAM, 6);
        if (!done) s.disc(b.x, b.y, 8, SUN);
      },
    });
  },
};
