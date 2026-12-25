import { Game, W } from './engine.js';

const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
const inTg = Boolean(tg?.initData);
const canvas = $('c'), ctx = canvas.getContext('2d');

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('orbit.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('orbit.' + k, JSON.stringify(v)); } catch {} },
};
const SKINS = [
  { name: 'Сніжок', c: '#fff1d6', cost: 0 },
  { name: 'Лайм', c: '#c4f25a', cost: 15 },
  { name: 'Корал', c: '#ff6f59', cost: 40 },
  { name: 'Лагуна', c: '#4fd8d0', cost: 80 },
  { name: 'Фуксія', c: '#ff5fb0', cost: 150 },
  { name: 'Веселка', c: null, cost: 300 },
];
let stars = store.get('stars', 0), best = store.get('best', 0);
let skin = store.get('skin', 0), owned = store.get('owned', [0]), muted = store.get('muted', false);
let config = {};

if (tg) {
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast('6.1')) { tg.setHeaderColor('#17152e'); tg.setBackgroundColor('#17152e'); }
  if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes();
}
const haptic = (kind) => {
  if (!inTg || !tg.isVersionAtLeast('6.1')) return;
  if (kind === 'error') tg.HapticFeedback.notificationOccurred('error');
  else tg.HapticFeedback.impactOccurred(kind);
};

// --- звук ---
let ac;
function beep(freq, dur = 0.12, type = 'sine', to = freq, vol = 0.12) {
  if (muted) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];

// --- стан ---
let game, playing = false, trail = [], bits = [], pops = [], shake = 0, note = 0;

function onEvent(type, e) {
  if (type === 'launch') { beep(220, 0.1, 'triangle', 440, 0.08); haptic('light'); }
  if (type === 'star') { stars++; store.set('stars', stars); beep(988, 0.18, 'square', 1319, 0.04); burst(e.x, e.y, '#ffc145', 10); hud(); }
  if (type === 'capture') {
    note = e.combo > 1 ? Math.min(note + 1, SCALE.length - 1) : 0;
    beep(SCALE[note], 0.3, 'sine');
    haptic(e.combo > 2 ? 'medium' : 'light');
    burst(game.p.x, game.p.y, color(), 8);
    pops.push({ x: e.pl.x, y: e.pl.y - e.pl.R - 12, t: 0, s: (e.jumped > 1 ? 'Перескок! ' : '') + '+' + e.gain });
    hud();
  }
  if (type === 'die') {
    beep(200, 0.5, 'sawtooth', 40, 0.1);
    haptic('error');
    shake = 1;
    burst(e.x, e.y, color(), 34);
    playing = false;
    finish(e.reason);
  }
}
function newGame() { game = new Game({ onEvent }); trail = []; bits = []; pops = []; note = 0; }
function hud() {
  $('score').textContent = game.score;
  $('combo').textContent = game.combo > 1 ? `комбо ×${game.combo}` : '';
  $('stars').textContent = stars;
  $('mute').textContent = muted ? 'Без звуку' : 'Звук';
}
function show(id) {
  for (const s of ['menu', 'end', 'panel']) $(s).hidden = s !== id;
  $('hud').hidden = id !== null;
  $('mute').hidden = id === null;
}
function finish(reason) {
  const score = game.score, record = score > best;
  if (record) { best = score; store.set('best', best); }
  submit(score);
  setTimeout(() => {
    $('reason').textContent = reason === 'burn' ? 'Планета згоріла разом з тобою' : 'Загубився в космосі';
    $('final').textContent = score;
    $('best').textContent = record ? 'Новий рекорд!' : `Твій рекорд: ${best}`;
    back = 'end';
    show('end');
  }, 750);
}

// --- сервер ---
let pending = Promise.resolve();
async function api(path, body) {
  const r = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
function submit(score) {
  if (inTg && score > 0 && !config.static) pending = api('api/score', { initData: tg.initData, score }).catch(() => {});
}
// На GitHub Pages сервера немає: беремо config.json і ховаємо спільні рекорди.
api('api/config').catch(() => api('config.json').then((c) => {
  document.querySelectorAll('[data-act=top]').forEach((b) => { b.hidden = true; });
  document.querySelectorAll('[data-act=skins]').forEach((b) => { b.style.gridColumn = '1/-1'; });
  return { ...c, static: true };
})).then((c) => { config = c; }).catch(() => {});

// --- екрани ---
let back = 'menu';
function openTop() {
  $('ptitle').textContent = 'Рекорди';
  const body = $('pbody');
  body.textContent = 'Завантажую…';
  show('panel');
  pending.then(() => api('api/top')).then((list) => {
    body.textContent = list.length ? '' : 'Поки порожньо. Стань першим!';
    const me = tg?.initDataUnsafe?.user?.id;
    list.forEach((u, i) => {
      const row = document.createElement('div');
      row.className = 'row' + (u.id === me ? ' me' : '');
      const n = document.createElement('b'), name = document.createElement('span'), s = document.createElement('b');
      n.textContent = i + 1; name.textContent = u.name; s.textContent = u.score;
      row.append(n, name, s);
      body.append(row);
    });
  }).catch(() => { body.textContent = 'Не вдалося завантажити рекорди. Спробуй ще раз.'; });
}
function openSkins() {
  $('ptitle').textContent = 'Кораблі';
  const grid = document.createElement('div');
  grid.className = 'skins';
  SKINS.forEach((s, i) => {
    const b = document.createElement('button'), dot = document.createElement('i');
    dot.className = 'dot';
    dot.style.background = s.c ?? 'conic-gradient(#ff6f59,#ffc145,#c4f25a,#4fd8d0,#ff5fb0,#ff6f59)';
    const has = owned.includes(i);
    b.className = i === skin ? 'on' : '';
    b.style.opacity = has || stars >= s.cost ? 1 : 0.55;
    b.append(dot, s.name, document.createElement('br'), i === skin ? 'обрано' : has ? 'обрати' : `★ ${s.cost}`);
    b.onclick = () => {
      if (!has) {
        if (stars < s.cost) return haptic('error');
        stars -= s.cost;
        owned.push(i);
        store.set('stars', stars);
        store.set('owned', owned);
        beep(523, 0.3, 'sine', 1047);
      }
      skin = i;
      store.set('skin', i);
      hud();
      openSkins();
    };
    grid.append(b);
  });
  $('pbody').replaceChildren(grid);
  show('panel');
}
function share() {
  const url = config.bot ? `https://t.me/${config.bot}` : location.origin + location.pathname;
  const text = `Мій рекорд в «Орбіті»: ${best}. Поб’єш?`;
  const link = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (inTg) tg.openTelegramLink(link); else window.open(link, '_blank', 'noopener');
}
const acts = {
  play() { newGame(); playing = true; hud(); show(null); },
  skins: openSkins, top: openTop, share,
  back() { show(back); },
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]')?.dataset.act;
  if (a) acts[a]();
});
$('mute').onclick = () => { muted = !muted; store.set('muted', muted); hud(); };
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing) game.tap(); });
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && playing && !e.repeat) { e.preventDefault(); game.tap(); }
});

// --- малювання ---
const PAL = [['#ff6f59', '#d94a45'], ['#ffc145', '#e8963a'], ['#4fd8d0', '#2ba3a8'], ['#b79cff', '#8468d6'], ['#fff1d6', '#e0c39a']];
const SKY = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8 }));
const color = () => SKINS[skin].c ?? `hsl(${(performance.now() / 6) % 360} 95% 68%)`;
function burst(x, y, c, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 40 + Math.random() * 220;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c, r: 1.5 + Math.random() * 3 });
  }
}
let vw, vh, scale, dpr;
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  vw = innerWidth; vh = innerHeight;
  canvas.width = vw * dpr; canvas.height = vh * dpr;
  scale = Math.min(vw / W, vh / 600);
}
addEventListener('resize', resize);
const disc = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
function starShape(x, y, r, rot) {
  ctx.fillStyle = '#ffc145';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5, q = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.fill();
}
function drawPlanet(pl) {
  const [a, b] = PAL[Math.floor(pl.look * PAL.length)], cur = pl.i === game.cur;
  const used = cur && !game.p.flying ? game.p.time / pl.life : 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff1d62e';
  ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.R, 0, 7); ctx.stroke();
  if (cur && !game.p.flying && pl.life < Infinity) { // таймер горіння
    ctx.lineWidth = 4;
    ctx.strokeStyle = used > 0.65 ? '#ff6f59' : '#fff1d6';
    ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.R, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - used)); ctx.stroke();
  }
  const wob = used > 0.65 ? Math.sin(game.t * 50) * 2 : 0, x = pl.x + wob;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, pl.y, pl.r, 0, 7); ctx.clip();
  ctx.fillStyle = b; ctx.fillRect(x - pl.r, pl.y - pl.r, pl.r * 2, pl.r * 2);
  disc(x - pl.r * 0.28, pl.y - pl.r * 0.28, pl.r, a);
  const k = pl.look * 40;
  disc(x + Math.cos(k) * pl.r * 0.4, pl.y + Math.sin(k) * pl.r * 0.4, pl.r * 0.22, b);
  disc(x + Math.cos(k + 2.4) * pl.r * 0.55, pl.y + Math.sin(k + 2.4) * pl.r * 0.55, pl.r * 0.13, b);
  ctx.restore();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  game.update(dt);
  const p = game.p;
  if (!playing && !game.over) p.time = 0; // у меню планета не горить

  const hue = 246 + game.cur * 4;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = `hsl(${hue} 37% 13%)`;
  ctx.fillRect(0, 0, vw, vh);
  for (const s of SKY) {
    const y = (((s.y * vh - game.camY * s.z * 0.25) % vh) + vh) % vh;
    ctx.globalAlpha = s.z * 0.6;
    disc(s.x * vw, y, s.z * 1.5, '#fff1d6');
  }
  ctx.globalAlpha = 1;

  shake = Math.max(0, shake - dt * 2.5);
  const sx = (Math.random() - 0.5) * 16 * shake, sy = (Math.random() - 0.5) * 16 * shake;
  ctx.translate(vw / 2 + sx, vh * 0.72 + sy);
  ctx.scale(scale, scale);
  ctx.translate(-W / 2, -game.camY);

  for (let i = Math.max(0, game.cur - 1); i < game.planets.length; i++) {
    const pl = game.planets[i];
    drawPlanet(pl);
    if (pl.star) starShape(pl.star.x, pl.star.y, 11, game.t * 1.5);
  }
  if (playing && !p.flying && game.cur < 4) { // підказка напрямку для перших планет
    for (let i = 1; i <= 9; i++) {
      ctx.globalAlpha = 0.6 * (1 - i / 10);
      disc(p.x - Math.sin(p.ang) * p.dir * i * 17, p.y + Math.cos(p.ang) * p.dir * i * 17, 2.5, '#fff1d6');
    }
    ctx.globalAlpha = 1;
  }
  const c = color();
  if (!game.over) {
    trail.push({ x: p.x, y: p.y, at: now });
    while (now - trail[0].at > 260) trail.shift();
    trail.forEach((q, i) => {
      const k = i / trail.length;
      ctx.globalAlpha = k * 0.45;
      disc(q.x, q.y, 8 * k, c);
    });
    ctx.globalAlpha = 1;
    disc(p.x, p.y, 9, c);
  }
  bits = bits.filter((b) => (b.t += dt) < 0.7);
  for (const b of bits) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    ctx.globalAlpha = 1 - b.t / 0.7;
    disc(b.x, b.y, b.r, b.c);
  }
  pops = pops.filter((q) => (q.t += dt) < 0.9);
  ctx.textAlign = 'center';
  ctx.font = '800 22px ui-rounded, Roboto, system-ui, sans-serif';
  for (const q of pops) {
    ctx.globalAlpha = 1 - q.t / 0.9;
    ctx.fillStyle = '#ffc145';
    ctx.fillText(q.s, q.x, q.y - q.t * 34);
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
resize();
newGame();
hud();
show('menu');
requestAnimationFrame(frame);
