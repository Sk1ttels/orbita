import { stage, W, CREAM, SUN, rand } from '../kit.js';
import { current } from '../shop.js';
const TAU = Math.PI * 2;
export default {
  title: 'Ножі', hint: 'Тапни, щоб кинути. Не влуч в інший ніж.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const s = stage(root), R = 78;
    let a = 0, level = 0, stuck, need, dir, fly = null, n = 0, done = false, fall = 0, hit = 0;
    const CY = () => s.H * 0.33, home = () => s.H - 90;
    function next() {
      level++; need = Math.min(8, 4 + level); dir = level % 2 ? 1 : -1; stuck = [];
      const free = Math.min(3, level - 1), o = rand(0, TAU);
      for (let i = 0; i < free; i++) stuck.push((o + (i * TAU) / free) % TAU);
    }
    const [blade, grip] = current('knife').look;
    next(); score(0);
    function knife(x, y, r) {
      const { ctx } = s;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r);
      ctx.fillStyle = blade; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(6, -16); ctx.lineTo(6, 14); ctx.lineTo(-6, 14); ctx.lineTo(-6, -16); ctx.fill();
      s.box(-6, 14, 12, 26, grip, 5); ctx.restore();
    }
    return s.run({
      down() { if (!fly && !done) fly = home(); },
      update(dt) {
        hit = Math.max(0, hit - dt * 6);
        a = (a + dir * dt * (1.6 + Math.min(1.6, level * 0.15)) * (level > 2 ? 1 + 0.6 * Math.sin(s.t * 1.7) : 1) + TAU) % TAU;
        if (done) { fall += dt; return; }
        if (!fly) return;
        fly -= 1700 * dt;
        if (fly > CY() + R + 14) return;
        const at = (Math.PI / 2 - a + TAU * 2) % TAU;
        if (stuck.some((k) => { const d = Math.abs(k - at); return Math.min(d, TAU - d) < 0.17; })) {
          done = true; beep(1200, 0.25, 'square', 300, 0.05); haptic('error');
          return finish({ title: 'Дзень! Ніж об ніж', score: n, stars: Math.floor(n / 8), revive: { fn() { done = false; fly = null; fall = 0; } } });
        }
        stuck.push(at); fly = null; hit = 1; score(++n); beep(240, 0.09, 'square', 120, 0.05); haptic('medium');
        if (!--need) { beep(523, 0.3, 'sine', 1047); next(); }
      },
      draw() {
        const { ctx } = s, cy = CY() - hit * 5;
        for (const k of stuck) knife(W / 2 + Math.cos(k + a) * (R + 14), cy + Math.sin(k + a) * (R + 14), k + a - Math.PI / 2);
        s.disc(W / 2, cy, R, '#b8753f'); s.disc(W / 2, cy, R - 10, '#d99a5b');
        ctx.strokeStyle = '#b8753f'; ctx.lineWidth = 4;
        for (const r of [48, 28]) { ctx.beginPath(); ctx.arc(W / 2, cy, r, a, a + 5.4); ctx.stroke(); }
        s.disc(W / 2, cy, 9, SUN);
        if (done) knife(W / 2 + fall * 90, cy + R + 30 + fall * fall * 900, fall * 9);
        else knife(W / 2, fly ?? home(), 0);
        for (let i = 0; i < need; i++) s.box(16, s.H - 30 - i * 20, 8, 14, CREAM, 3);
        s.text(`Рівень ${level}`, W / 2, 30, 18, '#fff1d6b0');
      },
    });
  },
};
