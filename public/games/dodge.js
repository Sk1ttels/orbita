import { stage, W, CREAM, CORAL, SUN, INK, clamp, rand } from '../kit.js';
export default {
  title: 'Метеорити', hint: 'Веди ракету пальцем і тримайся якнайдовше.', show: (n) => `${n} с`,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), sky = Array.from({ length: 40 }, () => [rand(0, W), rand(0, 900), rand(0.6, 1.8)]);
    let x = W / 2, y = s.H * 0.78, grab = null, t = 0, wait = 0.6, sec = 0, done = false, rocks = [];
    score('0 с');
    return s.run({
      bg: INK,
      down(px, py) { grab = [x - px, y - py]; },
      move(px, py, held) { if (held && grab && !done) { x = clamp(px + grab[0], 16, W - 16); y = clamp(py + grab[1], 30, s.H - 26); } },
      update(dt) {
        if (done) return;
        t += dt; x = clamp(x + s.axis() * 330 * dt, 16, W - 16);
        if (Math.floor(t) > sec) { sec = Math.floor(t); score(`${sec} с`); if (sec % 10 === 0) { beep(660, 0.2, 'sine', 990); haptic('light'); } }
        if ((wait -= dt) < 0) { const r = rand(12, 30); rocks.push({ x: rand(0, W), y: -40, r, vx: rand(-45, 45), v: rand(150, 230) + t * 5, a: rand(0, 6) }); wait = Math.max(0.15, 0.62 - t * 0.011); }
        for (const q of rocks) {
          q.x += q.vx * dt; q.y += q.v * dt;
          if (Math.hypot(q.x - x, q.y - y) < q.r + 10) { done = true; beep(150, 0.6, 'sawtooth', 35, 0.11); haptic('error'); return finish({ title: 'Влучання!', score: sec, stars: Math.floor(sec / 10), revive: { fn() { done = false; rocks = []; wait = 1; } } }); }
        }
        rocks = rocks.filter((q) => q.y < s.H + 50);
      },
      draw() {
        const { ctx } = s;
        for (const [a, b, r] of sky) s.disc(a, (b + t * 60 * r) % s.H, r, '#fff1d670');
        for (const q of rocks) { s.disc(q.x, q.y, q.r, '#8a7fc0'); s.disc(q.x + Math.cos(q.a) * q.r * 0.4, q.y + Math.sin(q.a) * q.r * 0.4, q.r * 0.25, '#6a5fa3'); }
        if (done) { s.disc(x, y, 30, CORAL); s.disc(x, y, 17, SUN); return; }
        ctx.fillStyle = SUN; ctx.beginPath(); ctx.moveTo(x - 6, y + 14); ctx.lineTo(x, y + 26 + Math.sin(t * 40) * 5); ctx.lineTo(x + 6, y + 14); ctx.fill();
        ctx.fillStyle = CREAM; ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 14, y + 15); ctx.lineTo(x - 14, y + 15); ctx.fill();
        s.disc(x, y + 2, 4, CORAL);
      },
    });
  },
};
