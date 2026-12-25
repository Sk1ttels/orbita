// Гра вдвох: лобі з кодом і дошка. Хід = номер клітинки (хрестики) або стовпчика (чотири в ряд).
import { $, store, haptic, beep, isMuted, toggleMute, backButton, goHome, shareUrl, sync } from './common.js';
import { line3, line4, landing } from './logic2.js';
import { el } from './kit.js';
import { bank } from './shop.js';
import { config } from './cloud.js';
import { openRoom, newCode, codeGame, roomPage, roomLink } from './room.js';

const RULE = {
  ttt: { title: 'Хрестики', cells: 9, line: line3, marks: ['✕', '◯'], put: (b, m) => (Number.isInteger(m) && m >= 0 && m < 9 && !b[m] ? m : -1) },
  four: { title: 'Чотири в ряд', cells: 42, line: line4, marks: [1, 2], put: (b, m) => (Number.isInteger(m) && m >= 0 && m < 7 ? landing(b, m) : -1) },
};
// програє ходи; null, якщо хтось пішов не за правилами
export function replay(rule, moves) {
  const b = Array(rule.cells).fill(rule.cells === 9 ? '' : 0);
  let win = null;
  for (const [i, m] of moves.entries()) { const at = win ? -1 : rule.put(b, m); if (at < 0) return null; b[at] = rule.marks[i % 2]; win = rule.line(b); }
  return { b, win, full: b.every(Boolean) };
}
let room, state, side, code, game, els = [], score = [0, 0], counted = -1, link = {}, peer = false, net = false;
config.then((c) => { link = c; });
backButton(true); sync(false);
$('stars').textContent = bank();
const mute = () => { $('mute').textContent = isMuted() ? 'Без звуку' : 'Звук'; };
mute(); $('mute').onclick = () => { toggleMute(); mute(); };
document.querySelector('.home').onclick = goHome;
document.querySelectorAll('[data-new]').forEach((b) => { b.onclick = () => { if (RULE[b.dataset.new]) enter(newCode(b.dataset.new), 0); else location.href = `table.html?new=${b.dataset.new}`; }; });
$('join').onsubmit = (e) => { e.preventDefault(); const v = $('code').value.replace(/\D/g, ''); if (RULE[codeGame(v)]) enter(v, 1); else if (codeGame(v)) location.href = roomPage(v); else { $('err').textContent = 'Код має 6 цифр. Перевір його ще раз.'; haptic('error'); } };
$('send').onclick = () => shareUrl(roomLink(code, link), `Зіграймо в «${RULE[game].title}»! Код кімнати: ${code}`);
$('next').onclick = () => { state = { round: state.round + 1, moves: [] }; room.set(state); draw(); };

function enter(c, s) {
  history.replaceState(null, '', `duo.html?room=${c}`);
  code = c; side = s; game = codeGame(c); state = { round: 0, moves: [] };
  const rule = RULE[game];
  // той самий код після перезавантаження сторінки повертає на своє місце
  let me = Math.random().toString(36).slice(2);
  try { const old = JSON.parse(sessionStorage.getItem('orbit.room')); if (old?.code === c && old.side === s) me = old.me; sessionStorage.setItem('orbit.room', JSON.stringify({ code: c, side: s, me })); } catch {}
  $('lobby').hidden = true; $('play').hidden = false; $('send').hidden = s === 1; $('title').textContent = rule.title;
  const grid = el('div', game === 'ttt' ? 'board grid ttt' : 'four', $('board'));
  if (game === 'ttt') grid.style.cssText = 'grid-template:repeat(3,minmax(0,1fr))/repeat(3,minmax(0,1fr));--s:min(100cqw,calc(100cqh - 120px),400px)';
  els = Array.from({ length: rule.cells }, (_, i) => { const e = el('button', '', grid); e.setAttribute('aria-label', String(i + 1)); e.onclick = () => move(game === 'ttt' ? i : i % 7); return e; });
  room = openRoom({ code: c, side: s, me, state, valid: (m) => replay(rule, m) !== null, on: {
    state(x) { state = x; beep(330, 0.1, 'triangle'); haptic('light'); draw(); },
    peer(v) { peer = v; draw(); if (v) { beep(523, 0.2, 'sine', 784); haptic('success'); } },
    net(v) { net = v; draw(); },
    full() { try { sessionStorage.removeItem('orbit.room'); } catch {} location.replace('duo.html?busy'); },
  } });
  draw();
}
const first = () => state.round % 2; // хто починає: по черзі
const myTurn = () => (state.moves.length + first()) % 2 === side;
function move(m) {
  const r = replay(RULE[game], state.moves);
  if (!peer || r.win || r.full || !myTurn() || RULE[game].put(r.b, m) < 0) return;
  state = { round: state.round, moves: [...state.moves, m] };
  room.set(state); beep(440, 0.08, 'triangle'); haptic('light'); draw();
}
function draw() {
  const { b, win, full } = replay(RULE[game], state.moves), over = Boolean(win) || full;
  els.forEach((e, i) => { if (game === 'ttt') { e.textContent = b[i]; e.className = b[i] === '◯' ? 'o' : ''; } else e.className = b[i] ? 'p' + b[i] : ''; if (win?.includes(i)) e.classList.add('win'); });
  const last = (state.moves.length - 1 + first()) % 2; // хто зробив останній хід
  if (over && counted !== state.round) { counted = state.round; if (win) { score[last === side ? 0 : 1]++; haptic(last === side ? 'success' : 'error'); if (last === side) beep(523, 0.5, 'sine', 1047); } }
  $('score').textContent = `${score[0]} : ${score[1]}`;
  const mark = game === 'ttt' ? ['✕', '◯'] : ['жовті', 'червоні'], mine = mark[first() === side ? 0 : 1];
  $('hint').textContent = `Код кімнати: ${code}. Ти граєш: ${mine}`;
  $('note').textContent = !net ? 'З’єднуюся…' : over ? (win ? (last === side ? 'Перемога!' : 'Друг переміг') : 'Нічия') : !peer ? (side ? 'Чекаю на друга. Перевір код' : `Код: ${code}. Чекаю на друга`) : myTurn() ? 'Твій хід' : 'Хід друга';
  $('next').hidden = !over;
}
const q = new URLSearchParams(location.search);
if (q.has('busy')) $('err').textContent = 'У цій кімнаті вже грають двоє. Створи свою.';
try { const l = JSON.parse(localStorage.getItem('igro.last')); if (l && Date.now() - l.at < 72e5 && codeGame(l.code)) { $('return').hidden = false; $('return').onclick = () => { location.href = roomPage(l.code); }; } } catch {}
const asked = q.get('room');
if (RULE[codeGame(asked)]) { let old = null; try { old = JSON.parse(sessionStorage.getItem('orbit.room')); } catch {} enter(asked, old?.code === asked ? old.side : 1); }
