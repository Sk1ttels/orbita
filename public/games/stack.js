import { dropBlock } from '../logic.js';
import { HUE } from '../kit.js';
const W = 400, H = 34;
export default {
  title: 'Вежа', hint: 'Тапни, коли блок стане рівно над вежею.', show: String,
  start({ root, score, finish, beep, haptic }) {
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    root.append(cv);
    let w, h, s, raf, cam = 0, last = performance.now(), done = false, streak = 0, flash = 0;
    const tower = [{ x: 110, w: 180 }], bits = [];
    let mv = { x: -90, w: 180, v: 190 };
    function fit() {
      const d = Math.min(devicePixelRatio || 1, 2);
      w = root.clientWidth; h = root.clientHeight; s = w / W;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = w * d; cv.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    fit();
    addEventListener('resize', fit);
    score(0);
    const color = (i) => `hsl(${(12 + i * 9) % 360} 88% 67%)`;
    function drop() {
      if (done) return;
      const i = tower.length, r = dropBlock(tower.at(-1), mv.x, mv.w);
      if (!r) {
        done = true;
        bits.push({ x: mv.x, w: mv.w, y: i * H, v: 0, i });
        beep(180, 0.45, 'sawtooth', 45, 0.09); haptic('error');
        return finish({ title: 'Повз!', score: i - 1, stars: Math.floor((i - 1) / 4), revive: { fn() { done = false; bits.length = 0; mv = { x: -mv.w / 2, w: mv.w, v: Math.abs(mv.v) }; } } });
      }
      if (r.perfect) {
        streak++; flash = 1;
        if (streak >= 3) { const grow = Math.min(12, 180 - r.w); r.x = Math.max(0, r.x - grow / 2); r.w += grow; }
        beep(330 * 2 ** (Math.min(streak, 12) / 12), 0.25); haptic('medium');
      } else {
        streak = 0;
        bits.push({ ...r.cut, y: i * H, v: 0, i });
        beep(196, 0.1, 'triangle', 160); haptic('light');
      }
      tower.push({ x: r.x, w: r.w });
      score(i);
      const left = i % 2 === 0;
      mv = { x: left ? -r.w / 2 : W - r.w / 2, w: r.w, v: (left ? 1 : -1) * Math.min(430, 190 + i * 7) };
    }
    const block = (x, y, bw, c) => {
      const Y = h - (y - cam + H + 40) * s;
      ctx.fillStyle = c; ctx.fillRect(x * s, Y, bw * s, H * s + 0.5);
      ctx.fillStyle = '#ffffff38'; ctx.fillRect(x * s, Y, bw * s, 6 * s);
    };
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!done) {
        mv.x += mv.v * dt;
        if (mv.x < -mv.w / 2) mv.v = Math.abs(mv.v);
        if (mv.x > W - mv.w / 2) mv.v = -Math.abs(mv.v);
      }
      const goal = Math.max(0, tower.length * H - (h / s) * 0.55);
      cam += (goal - cam) * Math.min(1, dt * 6);
      flash = Math.max(0, flash - dt * 3);
      ctx.fillStyle = `hsl(${HUE + tower.length * 2} 37% 17%)`;
      ctx.fillRect(0, 0, w, h);
      block(tower[0].x, -200, tower[0].w, color(0));
      ctx.fillStyle = color(0); ctx.fillRect(tower[0].x * s, h - (40 - cam) * s, tower[0].w * s, 40 * s);
      tower.forEach((b, i) => block(b.x, i * H, b.w, color(i)));
      if (flash) {
        const b = tower.at(-1), g = (1 - flash) * 14;
        ctx.strokeStyle = `rgba(255,241,214,${flash})`; ctx.lineWidth = 3;
        ctx.strokeRect((b.x - g) * s, h - ((tower.length - 1) * H - cam + H + 40 + g) * s, (b.w + g * 2) * s, (H + g * 2) * s);
      }
      if (!done) block(mv.x, tower.length * H, mv.w, color(tower.length));
      for (const b of bits) { b.v += 900 * dt; b.y -= b.v * dt; block(b.x, b.y, b.w, color(b.i)); }
      while (bits.length && bits[0].y < cam - 300) bits.shift();
    }
    raf = requestAnimationFrame(frame);
    const key = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); drop(); } };
    cv.addEventListener('pointerdown', drop);
    addEventListener('keydown', key);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', key); };
  },
};
