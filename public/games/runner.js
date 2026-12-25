import { stage, W, CREAM, CORAL, INK, SUN, rand } from '../kit.js';
export default {
  title: 'Стрибунець', hint: 'Тап: стрибок. Другий тап у повітрі: ще один.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), X = 70;
    let y = 0, v = 0, jumps = 0, n = 0, dist = 0, next = 500, done = false;
    const obs = [];
    score(0);
    return s.run({
      down() { if (done || jumps > 1) return; v = jumps ? 640 : 740; jumps++; beep(300 + jumps * 90, 0.12, 'triangle', 600, 0.08); haptic('light'); },
      update(dt) {
        if (done) return;
        const speed = Math.min(620, 290 + n * 7);
        dist += speed * dt;
        v -= 2200 * dt; y += v * dt;
        if (y <= 0) { y = 0; v = 0; jumps = 0; }
        if (dist > next) { obs.push({ x: W + 20, w: rand(24, 24 + Math.min(40, n * 2)), h: rand(32, 62) }); next = dist + speed * rand(0.85, 1.5); }
        for (const o of obs) {
          o.x -= speed * dt;
          if (!o.ok && o.x + o.w < X) { o.ok = true; score(++n); beep(620, 0.07, 'sine'); }
          if (X + 26 > o.x + 5 && X + 4 < o.x + o.w - 5 && y < o.h - 7) {
            done = true; beep(180, 0.4, 'sawtooth', 50, 0.09); haptic('error');
            return finish({ title: 'Перечепився!', score: n, stars: Math.floor(n / 6), revive: { fn() { done = false; obs.length = 0; y = v = jumps = 0; next = dist + 600; } } });
          }
        }
        if (obs[0]?.x < -80) obs.shift();
      },
      draw() {
        const g = s.H * 0.7, { ctx } = s;
        s.disc(310, g - 230, 38, '#ffc14540');
        for (let i = 0; i < 5; i++) { const x = ((i * 130 - dist * 0.25) % 650 + 650) % 650 - 125; ctx.fillStyle = '#ffffff12'; ctx.beginPath(); ctx.moveTo(x - 90, g); ctx.lineTo(x, g - 130 - (i % 3) * 25); ctx.lineTo(x + 90, g); ctx.fill(); }
        s.box(0, g, W, s.H - g, INK);
        for (let i = 0; i < 6; i++) s.box(((i * 80 - dist) % 480 + 480) % 480 - 60, g + 22 + (i % 2) * 18, 34, 5, '#ffffff2b', 3);
        for (const o of obs) { ctx.fillStyle = CORAL; ctx.beginPath(); ctx.moveTo(o.x, g); ctx.lineTo(o.x + o.w / 2, g - o.h); ctx.lineTo(o.x + o.w, g); ctx.fill(); }
        const step = y ? 0 : Math.sin(dist / 14) * 5;
        s.box(X + 4, g - y - 8, 7, 8 + Math.min(0, step), SUN, 2); s.box(X + 19, g - y - 8, 7, 8 + Math.min(0, -step), SUN, 2);
        s.box(X, g - y - 37, 30, 31, done ? '#9a93b8' : CREAM, 8); s.disc(X + 21, g - y - 25, 3.5, INK);
        if (!n && !done) s.text('Тапни, щоб стрибнути', W / 2, s.H * 0.2);
      },
    });
  },
};
