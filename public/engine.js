// Чиста логіка гри без DOM: працює і в браузері, і в тестах на Node.
export const W = 400;
const SPEED = 560;
const STEP = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const planetX = (pl, t) => pl.bx + pl.amp * Math.sin(t * pl.freq + pl.ph);

export class Game {
  constructor({ rng = Math.random, onEvent = () => {} } = {}) {
    this.rng = rng;
    this.emit = onEvent;
    this.t = 0;
    this.acc = 0;
    this.score = 0;
    this.combo = 1;
    this.stars = 0;
    this.over = false;
    this.planets = [];
    this.cur = 0;
    for (let i = 0; i < 6; i++) this.addPlanet();
    const a = this.planets[0];
    this.p = { x: a.x, y: a.y + a.R, vx: 0, vy: 0, flying: false, ang: Math.PI / 2, rad: a.R, dir: 1, lap: 0, time: 0 };
    this.camY = a.y;
  }

  addPlanet() {
    const i = this.planets.length;
    const d = clamp(i / 45, 0, 1); // складність 0..1
    const prev = this.planets[i - 1];
    const R = i === 0 ? 72 : 70 - 22 * d + this.rng() * 8;
    const amp = i > 10 && this.rng() < 0.25 + 0.3 * d ? 25 + 30 * d : 0;
    const lo = 85 + amp, hi = W - 85 - amp;
    let bx = W / 2;
    if (prev) {
      bx = lo + this.rng() * (hi - lo);
      if (Math.abs(bx - prev.bx) < 50) bx = clamp(prev.bx + (prev.bx < W / 2 ? 80 : -80), lo, hi);
    }
    const y = prev ? prev.y - (165 + this.rng() * 45) : 0;
    const pl = {
      i, bx, y, R, r: R * (0.46 + this.rng() * 0.12), amp,
      freq: 1 + this.rng() * 0.6, ph: this.rng() * 6.28,
      spin: 2.2 + 1.1 * d, life: i === 0 ? Infinity : 7 - 3.2 * d,
      look: this.rng(), star: null,
    };
    pl.x = planetX(pl, this.t);
    if (prev && this.rng() < 0.55) {
      // Ближче до цілі: так зірку можна взяти з орбіти будь-якого напрямку.
      pl.star = { x: prev.bx + (bx - prev.bx) * 0.56, y: prev.y + (y - prev.y) * 0.56 };
    }
    this.planets.push(pl);
  }

  tap() {
    const p = this.p;
    if (this.over || p.flying) return false;
    // Комбо росте, якщо полетів раніше, ніж за повне коло.
    if (this.cur > 0) this.combo = p.lap < Math.PI * 2 ? Math.min(this.combo + 1, 5) : 1;
    p.vx = -Math.sin(p.ang) * p.dir * SPEED;
    p.vy = Math.cos(p.ang) * p.dir * SPEED;
    p.flying = true;
    this.emit('launch');
    return true;
  }

  update(dt) {
    this.acc += Math.min(dt, 0.05);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.step(STEP);
    }
  }

  step(dt) {
    this.t += dt;
    for (let i = this.cur; i < this.planets.length; i++) {
      this.planets[i].x = planetX(this.planets[i], this.t);
    }
    const target = this.planets[this.cur].y;
    this.camY += (target - this.camY) * Math.min(1, dt * 5);
    if (this.over) return;
    const p = this.p;

    if (!p.flying) {
      const pl = this.planets[this.cur];
      p.ang += p.dir * pl.spin * dt;
      p.lap += pl.spin * dt;
      p.time += dt;
      p.rad += (pl.R - p.rad) * Math.min(1, dt * 12);
      p.x = pl.x + Math.cos(p.ang) * p.rad;
      p.y = pl.y + Math.sin(p.ang) * p.rad;
      if (p.time >= pl.life) this.die('burn');
      return;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    for (let i = this.cur + 1; i < this.planets.length; i++) {
      const pl = this.planets[i];
      if (pl.star && Math.hypot(p.x - pl.star.x, p.y - pl.star.y) < 28) {
        this.stars++;
        this.emit('star', pl.star);
        pl.star = null;
      }
      if (Math.hypot(p.x - pl.x, p.y - pl.y) <= pl.R) return this.capture(pl);
    }
    const from = this.planets[this.cur];
    if (p.x < -15 || p.x > W + 15 || p.y > from.y + 260 || p.y < from.y - 520) this.die('lost');
  }

  capture(pl) {
    const p = this.p;
    const dx = p.x - pl.x, dy = p.y - pl.y;
    const jumped = pl.i - this.cur;
    const gain = jumped * this.combo;
    p.dir = dx * p.vy - dy * p.vx >= 0 ? 1 : -1;
    p.ang = Math.atan2(dy, dx);
    p.rad = Math.hypot(dx, dy);
    p.flying = false;
    p.lap = p.time = 0;
    this.cur = pl.i;
    this.score += gain;
    while (this.planets.length < this.cur + 6) this.addPlanet();
    this.emit('capture', { pl, gain, jumped, combo: this.combo });
  }

  // друге життя: назад на орбіту останньої планети
  revive() {
    const pl = this.planets[this.cur];
    this.over = false;
    this.combo = 1;
    Object.assign(this.p, { flying: false, ang: Math.PI / 2, rad: pl.R, lap: 0, time: 0, x: pl.x, y: pl.y + pl.R });
  }

  die(reason) {
    this.over = true;
    this.emit('die', { reason, x: this.p.x, y: this.p.y });
  }
}
