import { $, store, backButton } from './common.js';
backButton(false);
function draw() {
  $('stars').textContent = store.get('stars', 0);
  for (const el of document.querySelectorAll('[data-best]')) {
    const b = store.get(el.dataset.best, 0);
    el.textContent = b ? `Рекорд: ${b}${el.dataset.unit ?? ''}` : 'Ще не грали';
  }
}
draw();
addEventListener('pageshow', draw); // повернення кнопкою «назад» з кешу
