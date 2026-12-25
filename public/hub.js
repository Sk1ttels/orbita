import { $, tg, store, haptic, backButton } from './common.js';
import { startTarget } from './logic.js';
import { bank, collected, flair, readFlair } from './shop.js';
import { rewardButton } from './rewards.js';
import { SECTIONS, GAMES } from './catalog.js';

backButton(false);
// Посилання-виклик t.me/бот?startapp=… : один раз за сеанс, щоб кнопка «Назад» повертала сюди
const start = tg?.initDataUnsafe?.start_param, target = startTarget(start, GAMES);
try { if (target && sessionStorage.getItem('orbit.start') !== start) { sessionStorage.setItem('orbit.start', start); location.href = target; } } catch {}
const labels = new Map();
for (const [name, list] of SECTIONS) {
  const h = document.createElement('h2'), grid = document.createElement('div');
  h.textContent = name;
  grid.className = 'tiles';
  for (const [id] of list) {
    const g = GAMES.find((x) => x.id === id), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small');
    a.className = 'tile' + (id === 'melodix' ? ' wide' : '');
    a.href = g.href;
    a.style.setProperty('--c', g.tint);
    a.innerHTML = `<svg viewBox="0 0 120 80" aria-hidden="true">${g.icon}</svg>`; // іконки лише з catalog.js
    b.textContent = g.title;
    labels.set(g, s);
    a.append(b, s);
    grid.append(a);
  }
  $('list').append(h, grid);
}
$('lucky').onclick = () => { location.href = GAMES[Math.floor(Math.random() * GAMES.length)].href; };
function draw() {
  $('stars').textContent = bank();
  const [n, all] = collected(), f = readFlair(flair());
  document.querySelector('#shop small').textContent = `зібрано ${n} з ${all}`;
  $('flair').textContent = [f.badge, f.title].filter(Boolean).join(' ');
  document.querySelector('h1').classList.toggle('gold', f.gold);
  for (const [g, s] of labels) { const b = store.get(g.best, 0); s.textContent = g.id === 'melodix' ? 'Музичний квіз' : b ? `${b}${g.unit}` : ''; }
}
draw();
const onPaid = () => { draw(); haptic('success'); };
rewardButton($('reward'), { label: () => '+10 ✦ за перегляд реклами', amount: () => 10, onPaid }).show();
rewardButton($('partner'), { label: () => '+5 ✦ за перехід на сайт партнера', amount: () => 5, onPaid, pop: true }).show();
addEventListener('pageshow', draw); // повернення кнопкою «назад» з кешу
