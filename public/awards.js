import { $, haptic, beep, backButton, goHome, sync } from './common.js';
import { awards, claimAward } from './daily.js';
import { bank } from './shop.js';
import { el } from './kit.js';
backButton(true); sync(false);
document.querySelector('.home').onclick = goHome;
function draw() {
  const list = awards();
  $('stars').textContent = bank();
  $('count').textContent = `Отримано ${list.filter((a) => a.got).length} з ${list.length}`;
  $('list').replaceChildren(...list.map((a) => {
    const row = el('div', 'task' + (a.got ? ' got' : '')), t = el('div', 'grow');
    el('i', 'big', row, a.icon); row.append(t);
    el('b', '', t, a.name); el('small', '', t, a.text);
    if (a.ready) { const b = el('button', 'main', row, `+${a.prize} ✦`); b.onclick = () => { if (claimAward(a.id)) { haptic('success'); beep(523, 0.4, 'sine', 1047); draw(); } }; }
    else el('span', 'side', row, a.got ? '✓' : a.goal > 1 ? `${a.n}/${a.goal}` : `${a.prize} ✦`);
    return row;
  }));
}
draw();
