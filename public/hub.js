import { $, store, backButton } from './common.js';
import { SECTIONS, GAMES } from './catalog.js';

backButton(false);
const labels = new Map();
for (const [name, list] of SECTIONS) {
  const h = document.createElement('h2'), grid = document.createElement('div');
  h.textContent = name;
  grid.className = 'tiles';
  for (const [id] of list) {
    const g = GAMES.find((x) => x.id === id), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small');
    a.className = 'tile';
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
  $('stars').textContent = store.get('stars', 0);
  for (const [g, s] of labels) { const b = store.get(g.best, 0); s.textContent = b ? `${b}${g.unit}` : ''; }
}
draw();
addEventListener('pageshow', draw); // повернення кнопкою «назад» з кешу
