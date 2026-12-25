import { Snake } from '../logic.js';
import { WELL } from '../kit.js';
import { tr } from '../lang.js';
import { current } from '../shop.js';
export default {
  title: 'Змійка', hint: 'Свайпай, щоб повертати. Не врізайся.', show: String,
  start({ root, swipe, score, finish, beep, haptic }) {
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), g = new Snake(15);
    root.append(cv);
    const skin = current('snake').look;
    let size, u, raf, acc = 0, last = performance.now(), begun = false, done = false;
    function fit() {
      const d = Math.min(devicePixelRatio || 1, 2);
      size = Math.floor(Math.min(root.clientWidth, root.clientHeight));
      cv.style.width = cv.style.height = size + 'px';
      cv.width = cv.height = size * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      u = size / g.n;
    }
    fit();
    addEventListener('resize', fit);
    score(0);
    const mid = ([x, y]) => [(x + 0.5) * u, (y + 0.5) * u];
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const wait = Math.max(0.085, 0.17 - g.eaten * 0.002);
      if (begun && !done) acc += Math.min((now - last) / 1000, 0.1);
      last = now;
      while (acc >= wait && !done) {
        acc -= wait;
        const e = g.step();
        if (e === 'eat' || e === 'win') { score(g.eaten); beep(440 + (g.eaten % 8) * 45, 0.12, 'triangle', 700); haptic('light'); }
        if (e === 'die' || e === 'win') {
          done = true;
          if (e === 'die') { beep(200, 0.4, 'sawtooth', 50, 0.09); haptic('error'); }
          finish({ title: e === 'win' ? 'Поле заповнено!' : 'Змійка врізалась', score: g.eaten, stars: Math.floor(g.eaten / 3), revive: e === 'die' ? { fn() { g.revive(); done = begun = false; acc = 0; } } : null });
        }
      }
      const k = done ? 1 : begun ? acc / wait : 1;
      ctx.fillStyle = WELL;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff0a';
      for (let y = 0; y < g.n; y++) for (let x = y % 2; x < g.n; x += 2) ctx.fillRect(x * u, y * u, u, u);
      if (g.food) {
        const [fx, fy] = mid(g.food);
        ctx.fillStyle = '#ff6f59';
        ctx.beginPath(); ctx.arc(fx, fy, u * (0.34 + 0.04 * Math.sin(now / 160)), 0, 7); ctx.fill();
        ctx.fillStyle = '#c4f25a';
        ctx.beginPath(); ctx.ellipse(fx + u * 0.12, fy - u * 0.36, u * 0.17, u * 0.08, -0.6, 0, 7); ctx.fill();
      }
      const b = g.body, head = mid(mix(b[1], b[0], k));
      ctx.strokeStyle = done && g.dead ? '#8f8a6a' : skin === 'rainbow' ? `hsl(${(now / 12) % 360} 90% 68%)` : skin;
      ctx.lineWidth = u * 0.72; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(...head);
      for (const s of b.slice(1)) ctx.lineTo(...mid(s));
      if (g.tail) ctx.lineTo(...mid(mix(g.tail, b.at(-1), k)));
      ctx.stroke();
      const dx = b[0][0] - b[1][0], dy = b[0][1] - b[1][1];
      ctx.fillStyle = '#17152e';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(head[0] + dx * u * 0.12 - dy * s * u * 0.17, head[1] + dy * u * 0.12 + dx * s * u * 0.17, u * 0.08, 0, 7); ctx.fill(); }
      if (!begun) {
        ctx.fillStyle = '#fff1d6'; ctx.textAlign = 'center'; ctx.font = '700 18px Roboto, system-ui, sans-serif';
        ctx.fillText(tr('Свайпни, щоб почати'), size / 2, size * 0.3);
      }
    }
    raf = requestAnimationFrame(frame);
    const off = swipe((d) => { if (!begun && d === 'left') return; begun = true; g.turn(d); }, true);
    return () => { off(); cancelAnimationFrame(raf); removeEventListener('resize', fit); };
  },
};
