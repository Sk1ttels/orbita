import { $, haptic, beep, backButton, goHome, sync } from './common.js';
import { ITEMS, KINDS, BOX, STARS, byId, bank, has, onSale, current, buy, wear, openBox, collected } from './shop.js';
import { rewardButton } from './rewards.js';
import { syncFlair, canPay, payStars } from './cloud.js';

const RAINBOW = 'linear-gradient(90deg,#ff6f59,#ffc145,#c4f25a,#4fd8d0,#ff5fb0)';
backButton(true); sync(false);
document.querySelector('.home').onclick = goHome;
let asking = null, timer;

function preview(i) {
  const e = document.createElement('i');
  e.className = 'look ' + i.kind;
  if (i.kind === 'theme') { const t = globalThis.THEMES[i.id]; e.style.background = `linear-gradient(90deg,${t.ink} 34%,${t.panel} 34% 67%,${t.sun} 67%)`; }
  else if (i.kind === 'knife') e.style.background = `linear-gradient(90deg,${i.look[1]} 38%,${i.look[0]} 38%)`;
  else if (i.kind === 'gems') e.textContent = i.look.slice(0, 3).join('');
  else if (i.look === 'rainbow') e.style.background = RAINBOW;
  else if (i.look?.[0] === '#') e.style.background = i.look;
  else if (i.kind === 'title') e.textContent = i.look ? '🎖️' : '–';
  else e.textContent = i.look || (i.kind === 'bird' ? '🐤' : '–');
  return e;
}
function tap(i) {
  if (has(i.id)) {
    if (i.kind === 'legend') return;
    wear(i.id); haptic('light'); beep(520, 0.08, 'triangle'); syncFlair();
    if (i.kind === 'theme') location.reload(); else draw();
    return;
  }
  if (i.cost === null) { haptic('error'); return; }
  clearTimeout(timer);
  // перший дотик питає, другий купує
  if (asking !== i.id || bank() < i.cost) {
    asking = i.id; draw(); if (bank() < i.cost) haptic('error');
    timer = setTimeout(() => { asking = null; draw(); }, 2500);
    return;
  }
  asking = null;
  if (!buy(i.id)) return;
  if (i.kind !== 'legend') wear(i.id);
  haptic('success'); beep(523, 0.4, 'sine', 1047); syncFlair();
  if (i.kind === 'theme') location.reload(); else draw();
}
let payable = false, paying = false;
async function pay(id) {
  if (paying) return;
  paying = true; $('paid').textContent = 'Відкриваю оплату…';
  const status = await payStars(id).catch(() => 'failed');
  paying = false;
  $('paid').textContent = { paid: `Новинка: «${byId.get(id).name}»!`, pending: 'Платіж обробляється. Річ з’явиться, щойно Telegram його підтвердить.', cancelled: '' }[status] ?? 'Оплата зараз недоступна. Спробуй пізніше.';
  if (status === 'paid') { if (id !== 'legend') wear(id); haptic('success'); syncFlair(); if (byId.get(id).kind === 'theme') return location.reload(); }
  draw();
}
function drawPaid() {
  const list = Object.keys(STARS).filter((id) => !has(id));
  $('paidbox').hidden = !payable || !list.length;
  $('paidlist').replaceChildren(...list.map((id) => {
    const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('small');
    t.textContent = byId.get(id).name; s.textContent = `${STARS[id]} ⭐`; b.append(preview(byId.get(id)), t, s); b.onclick = () => pay(id);
    return b;
  }));
}
canPay().then((on) => { payable = on; drawPaid(); });
function draw() {
  drawPaid();
  $('stars').textContent = bank();
  const [n, all] = collected();
  $('count').textContent = `Твоя колекція: ${n} з ${all}`;
  $('open').textContent = `Відкрити за ${BOX.cost} ✦`;
  $('open').disabled = bank() < BOX.cost;
  $('list').replaceChildren(...Object.entries(KINDS).flatMap(([kind, name]) => {
    const h = document.createElement('h2'), grid = document.createElement('div');
    h.textContent = name; h.id = kind; grid.className = 'goods';
    for (const i of ITEMS.filter((x) => x.kind === kind && (x.cost === 0 || x.cost === null || onSale(x) || has(x.id)))) {
      const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('small'), mine = has(i.id), on = mine && (kind === 'legend' || current(kind).id === i.id);
      t.textContent = i.event ? `❄️ ${i.name}` : i.name;
      s.textContent = on ? 'обрано' : mine ? 'обрати' : asking === i.id ? (bank() < i.cost ? `ще ${i.cost - bank()} ✦` : 'Купити?') : i.cost === null ? 'за турнір' : `${i.cost} ✦`;
      b.className = (on ? 'on' : '') + (asking === i.id ? ' ask1' : '') + (!mine && (i.cost === null || bank() < i.cost) ? ' poor' : '');
      b.append(preview(i), t, s);
      b.onclick = () => tap(i);
      grid.append(b);
    }
    return [h, grid];
  }));
}
$('odds').textContent = `${BOX.chance * 100}%: випадковий скін або тема. ${100 - BOX.chance * 100}%: ${BOX.min}–${BOX.max} ✦. За повтор повертаємо ${BOX.back} ✦.`;
$('open').onclick = () => {
  const r = openBox();
  if (!r) return;
  $('chest').classList.remove('pop'); void $('chest').offsetWidth; $('chest').classList.add('pop');
  $('won').textContent = r.item ? (r.repeat ? `«${r.item.name}» у тебе вже є: +${r.sparks} ✦` : `Новинка: «${r.item.name}» (${KINDS[r.item.kind]})!`) : `У скриньці ${r.sparks} ✦`;
  haptic(r.item && !r.repeat ? 'success' : 'medium'); beep(392, 0.3, 'triangle', r.item ? 1047 : 523);
  draw();
};
rewardButton($('reward'), { label: () => '+10 ✦ за перегляд реклами', amount: () => 10, onPaid: () => { draw(); haptic('success'); } }).show();
draw();
if (KINDS[location.hash.slice(1)]) $(location.hash.slice(1)).scrollIntoView();
addEventListener('pageshow', draw);
