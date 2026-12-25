// Стіл для друзів: ім'я, лобі з посиланням, партія. Мережа в net-table.js, малювання в card-ui.js.
import { $, tg, haptic, beep, isMuted, toggleMute, backButton, goHome, shareUrl, sync } from './common.js';
import { bank, earn } from './shop.js';
import { config } from './cloud.js';
import { el } from './kit.js';
import { report } from './daily.js';
import { newCode, codeGame, roomPage, roomLink } from './room.js';
import { host, guest, MAX } from './net-table.js';
import { durakUi, pokerUi } from './card-ui.js';
import { tr } from './lang.js';

// ключі без «orbit.»: стіл живе лише на цьому телефоні й не йде в хмару
const mem = { get(k) { try { return JSON.parse(localStorage.getItem('igro.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('igro.' + k, JSON.stringify(v)); } catch {} } };
const TITLE = { durak: 'Дурень', poker: 'Покер' };
const q = new URLSearchParams(location.search), fresh = TITLE[q.get('new')] ? q.get('new') : null;
const code = fresh ? newCode(fresh) : q.get('room'), game = codeGame(code);
let link = {}, api, ui, last, saw = '', paid = mem.get('paid');
config.then((c) => { link = c; });
backButton(true); sync(false);
document.querySelector('.home').onclick = goHome;
const mute = () => { $('mute').textContent = isMuted() ? 'Без звуку' : 'Звук'; };
mute(); $('mute').onclick = () => { toggleMute(); mute(); };
$('stars').textContent = bank();

if (!TITLE[game]) location.replace(codeGame(code) ? roomPage(code) : 'duo.html');
else {
  $('title').textContent = TITLE[game];
  history.replaceState(null, '', roomPage(code));
  if (fresh) mem.set('host', { code });
  mem.set('last', { code, at: Date.now() });
  const known = mem.get('name') ?? tg?.initDataUnsafe?.user?.first_name;
  if (known) sit(known); else { $('who').hidden = false; $('who').onsubmit = (e) => { e.preventDefault(); const n = $('name').value.trim(); if (!n) return $('name').focus(); mem.set('name', n); $('who').hidden = true; sit(n); }; }
}
async function sit(name) {
  $('hint').textContent = 'З’єднуюся…';
  const saved = mem.get('host'), mine = saved?.code === code;
  let token = mem.get('me');
  if (!token) { token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); mem.set('me', token); }
  if (mine) api = await host({ code, game, name, saved, save: (x) => mem.set('host', x), on: draw });
  else api = await guest({ code, name, token, on: draw });
  const url = () => roomLink(code, link);
  $('invite').onclick = () => shareUrl(url(), game === 'durak' ? 'Сідай грати в дурня! Махлювати можна' : 'Сідай за стіл, граємо в покер на ігрові фішки');
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(url()); $('copy').textContent = 'Скопійовано ✓'; } catch { $('copy').textContent = url(); } haptic('light'); };
  $('bot').onclick = () => api.addBot(); $('start').onclick = () => api.start();
  $('more').onclick = () => { if (last?.v?.over) api.start(); };
  if (last) draw(last);
}
function draw(s) {
  last = s;
  if (!api) return;
  const isHost = Boolean(api.start), v = s.v;
  $('hint').textContent = s.err === 'full' ? `За столом уже ${MAX} гравці. Попроси створити новий` : s.err === 'started' ? 'Партія вже йде. Сядеш, щойно вона закінчиться' : !s.net ? 'З’єднуюся…' : !isHost && !s.host ? 'Чекаю на господаря столу. Його гра має бути відкрита' : v?.over ? (isHost ? '' : 'Нову партію почне господар') : v ? (game === 'durak' ? 'Можна махлювати! Помітив чужий махльож: тисни 👀 і карту.' : `Блайнд ${v.blind}. Фішки ігрові.`) : isHost ? `Код столу: ${code}. Не закривай гру: стіл тримається на твоєму телефоні` : 'Господар ось-ось почне';
  $('lobby').hidden = Boolean(v) || !s.seats; $('play').hidden = !v;
  $('more').hidden = !(isHost && v?.over); $('more').textContent = 'Ще партію';
  if (!s.seats) return;
  const names = s.seats.map((x, i) => (i === s.me ? 'Ти' : x.name) + (x.on ? '' : ' 💤'));
  if (!v) {
    $('seats').replaceChildren(...s.seats.map((x, i) => {
      const e = el('div', 'task'), sc = s.scores[i]; el('b', 'grow', e, names[i]);
      if (sc[0]) el('span', '', e, tally(sc));
      if (isHost && x.bot) { const b = el('button', '', e, '✕'); b.setAttribute('aria-label', 'Прибрати бота'); b.onclick = () => api.drop(i); } else el('span', '', e, x.bot ? '🤖' : i === 0 ? '👑' : '');
      return e;
    }), ...Array.from({ length: MAX - s.seats.length }, () => el('div', 'task empty', null, 'вільне місце')));
    $('bot').hidden = !isHost || s.seats.length >= MAX;
    $('start').hidden = !isHost || s.seats.length < 2;
    $('invite').hidden = $('copy').hidden = s.seats.length >= MAX;
    saw = s.seats.length;
    return;
  }
  ui ??= (game === 'durak' ? durakUi : pokerUi)($('play'), (m) => { haptic('light'); return api.act(m); });
  ui({ v, names });
  const my = s.scores[s.me]; $('score').textContent = my[0] ? tally(my) : '';
  const mark = `${s.round}.${v.note.n}`;
  if (mark !== saw) { saw = mark; if (v.note.k === 'caught') beep(200, 0.35, 'sawtooth', 90); else beep(v.note.who === s.me ? 420 : 320, 0.07, 'triangle'); if (v.can || v.turn === v.me) haptic('medium'); }
  const id = `${code}.${s.round}`;
  if (v.over && paid !== id) { // нагорода один раз за партію
    paid = id; mem.set('paid', id);
    const win = game === 'durak' ? v.over.loser !== null && v.over.loser !== s.me : v.over.winner === s.me, stars = win ? (game === 'durak' ? 6 + v.over.sixes * 2 : 12) : 0;
    if (stars) earn(stars);
    report({ id: game, stars, win });
    $('stars').textContent = bank(); haptic(win ? 'success' : 'error');
    if (win) beep(523, 0.5, 'sine', 1047);
  }
}
const tally = ([a, b]) => (game === 'durak' ? `🤡 ${a}${b ? ` · 6️⃣ ${b}` : ''}` : `🏆 ${a}`);
document.title = tr('Стіл з друзями');
