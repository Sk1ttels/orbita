import { stage, W, CREAM, INK, LIME, CORAL, MINT, rand, clamp } from '../kit.js';
export default {
  title: 'Вгору!', hint: 'Води пальцем ліворуч і праворуч. Червоні платформи ламаються.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root);
    let x = W / 2, y = 0, v = -780, aim = x, top = 0, cam = 0, done = false;
    let ps = [{ x: 0, y: 40, w: W, k: 0 }], hi = 40;
    function grow() {
      while (hi > cam - s.H) {
        const d = clamp(-hi / 12000, 0, 1);
        hi -= rand(55 + 40 * d, 85 + 50 * d);
        const w = 78 - 24 * d, r = Math.random();
        ps.push({ x: rand(6, W - w - 6), y: hi, w, k: r < 0.12 + 0.25 * d ? 1 : 0, dir: 1 });
        if (r > 0.88) ps.push({ x: rand(6, W - w - 6), y: hi - 26, w, k: 2 });
      }
    }
    grow(); score(0);
    return s.run({
      down(px) { aim = px; }, move(px) { aim = px; },
      update(dt) {
        if (done) return;
        const a = s.axis();
        if (a) aim = clamp(x + a * 60, 14, W - 14);
        x += (clamp(aim, 14, W - 14) - x) * Math.min(1, dt * 11);
        const old = y;
        v += 1550 * dt; y += v * dt;
        for (const p of ps) {
          if (p.k === 1) { p.x += p.dir * 70 * dt; if (p.x < 4 || p.x + p.w > W - 4) { p.dir = p.x < 4 ? 1 : -1; } }
          if (v > 0 && !p.gone && old <= p.y && y >= p.y && x > p.x - 9 && x < p.x + p.w + 9) {
            if (p.k === 2) { p.gone = true; beep(150, 0.1, 'square', 90, 0.04); continue; }
            y = p.y; v = -780; beep(320, 0.1, 'triangle', 540, 0.06); haptic('light'); break;
          }
        }
        cam = Math.min(cam, y + 60);
        if (-y > top) { top = -y; score(Math.floor(top / 10)); }
        ps = ps.filter((p) => !p.gone && p.y < cam + s.H * 0.5 + 60);
        grow();
        if (y > cam + s.H * 0.5 + 40) { done = true; beep(300, 0.5, 'sine', 60); haptic('error'); finish({ title: 'Зірвався!', score: Math.floor(top / 10), stars: Math.floor(top / 2500), revive: { fn() { done = false; x = aim = W / 2; y = cam + s.H * 0.3; v = -780; ps.push({ x: 0, y, w: W, k: 0 }); } } }); }
      },
      draw() {
        const { ctx } = s;
        ctx.save(); ctx.translate(0, s.H * 0.5 - cam);
        for (const p of ps) s.box(p.x, p.y, p.w, 13, [LIME, MINT, CORAL][p.k], 6);
        const q = clamp(v / 2600, -0.2, 0.2);
        ctx.translate(x, y - 17); ctx.scale(1 - Math.abs(q) * 0.5, 1 + Math.abs(q));
        s.disc(0, 0, 17, CREAM); s.disc(-6, -4, 3, INK); s.disc(6, -4, 3, INK); s.box(-5, 4, 10, 4, CORAL, 2);
        ctx.restore();
      },
    });
  },
};
