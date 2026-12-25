import { stage, W, CREAM, COLORS, clamp, hearts, rand } from '../kit.js';
export default {
  title: 'Цеглинки', hint: 'Води платформу пальцем, тапни, щоб запустити м’яч.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), PW = 84, R = 7;
    let px = W / 2, ball, bricks, level = 0, lives = 3, n = 0, done = false;
    const show = () => score(`${hearts(lives)}  ${n}`);
    const PY = () => s.H - 46;
    const reset = () => { ball = { x: px, y: PY() - R, vx: 0, vy: 0, on: true }; };
    function build() {
      level++; bricks = [];
      for (let r = 0; r < Math.min(7, 4 + level); r++) for (let c = 0; c < 7; c++) bricks.push({ x: 10 + c * 54.6, y: 44 + r * 25, c: COLORS[(r + level) % 6] });
      reset();
    }
    build(); show();
    return s.run({
      down(x) { px = clamp(x, PW / 2, W - PW / 2); if (ball.on && !done) { const v = Math.min(560, 350 + level * 25), a = rand(-0.5, 0.5); ball = { x: px, y: PY() - R, vx: Math.sin(a) * v, vy: -Math.cos(a) * v }; beep(420, 0.08); } },
      move(x) { px = clamp(x, PW / 2, W - PW / 2); },
      update(dt) {
        if (done) return;
        px = clamp(px + s.axis() * 480 * dt, PW / 2, W - PW / 2);
        const b = ball;
        if (b.on) { b.x = px; b.y = PY() - R; return; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < R) b.vx = Math.abs(b.vx);
        if (b.x > W - R) b.vx = -Math.abs(b.vx);
        if (b.y < R) b.vy = Math.abs(b.vy);
        if (b.vy > 0 && b.y > PY() - R && b.y < PY() + 14 && Math.abs(b.x - px) < PW / 2 + R) {
          const v = Math.hypot(b.vx, b.vy), a = clamp((b.x - px) / (PW / 2), -1, 1) * 1.05;
          b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v; beep(300, 0.06, 'triangle'); haptic('light');
        }
        for (let i = 0; i < bricks.length; i++) {
          const q = bricks[i], dx = b.x - clamp(b.x, q.x, q.x + 51), dy = b.y - clamp(b.y, q.y, q.y + 21);
          if (dx * dx + dy * dy > R * R) continue;
          if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx) * Math.abs(b.vx); else b.vy = (Math.sign(dy) || -Math.sign(b.vy)) * Math.abs(b.vy);
          bricks.splice(i, 1); n++; show(); beep(480 + (n % 10) * 35, 0.07, 'square', undefined, 0.03);
          if (!bricks.length) { haptic('success'); beep(523, 0.4, 'sine', 1047); build(); }
          break;
        }
        if (b.y > s.H + 20) {
          lives--; show(); haptic('error'); beep(200, 0.3, 'sawtooth', 70, 0.08);
          if (lives) reset(); else { done = true; finish({ title: 'М’ячі закінчились', score: n, stars: Math.floor(n / 12), revive: { fn() { done = false; lives = 1; show(); reset(); } } }); }
        }
      },
      draw() {
        for (const q of bricks) s.box(q.x, q.y, 51, 21, q.c, 6);
        s.box(px - PW / 2, PY(), PW, 13, CREAM, 6);
        if (!done) s.disc(ball.x, ball.y, R, CREAM);
        if (ball.on && level === 1 && lives === 3) s.text('Тапни, щоб почати', W / 2, s.H * 0.6);
      },
    });
  },
};
