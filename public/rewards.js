// Реклама за бажанням гравця (Monetag: Rewarded Interstitial і Rewarded Popup). Лише в Telegram і лише після натискання.
import { inTg, store } from './common.js';
import { earn } from './shop.js';
const ZONE = '12569647', DAILY = 10;
const today = () => new Date().toLocaleDateString('sv');
const used = () => { const a = store.get('ads', null); return a?.day === today() ? a.n : 0; };
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
let ymid = newId(), loading;

function sdk() {
  return (loading ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://libtl.com/sdk.js';
    s.dataset.zone = ZONE;
    s.dataset.sdk = 'show_' + ZONE;
    s.onload = () => (window['show_' + ZONE] ? ok(window['show_' + ZONE]) : no(new Error('sdk')));
    s.onerror = () => no(new Error('network'));
    document.head.append(s);
  }));
}
// Той самий ymid у preload і показі: тоді Monetag використає вже завантажену рекламу
const preload = () => sdk().then((show) => show({ type: 'preload', ymid, timeout: 10 })).catch(() => {});

// Обіцянка Monetag може не завершитися ніколи: timeout обмежує лише завантаження, а не показ і підтвердження.
// Тому через 15 с дивимося, чи кнопку щось закриває. Якщо ні, реклами на екрані немає і чекати нічого; найдовше чекаємо 90 с.
const covered = (el) => { const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(top) && !el.contains(top) && !top.contains(el); };
const stuck = (el) => new Promise((ok) => { const from = Date.now(), t = setInterval(() => { const s = Date.now() - from; if (s > 90000 || (s > 15000 && !covered(el))) { clearInterval(t); ok('stuck'); } }, 1000); });

// Показує кнопку, коли реклама доступна. amount() каже, скільки іскор дати, onPaid(n) викликається після нарахування.
export function rewardButton(button, { label, amount, onPaid, pop = false }) {
  let busy = false;
  const idle = () => { button.textContent = label(); button.disabled = false; };
  button.onclick = async () => {
    if (busy) return;
    const n = amount();
    busy = true; button.disabled = true; button.textContent = pop ? 'Відкриваю…' : 'Завантажую рекламу…';
    const count = () => { store.set('ads', { day: today(), n: used() + 1 }); earn(n); };
    const valued = (r) => !r || r.reward_event_type === 'valued'; // без результату: підтвердження показів вимкнено в кабінеті
    let paid = false, note = 'Цього разу не зараховано';
    try {
      // pop відкриває сторінку партнера, тому викликається одразу в обробнику дотику, без await перед ним
      const ad = pop ? window['show_' + ZONE]({ type: 'pop', ymid: newId() }) : sdk().then((show) => show({ ymid, timeout: 10 }));
      const r = await Promise.race([ad, stuck(button)]);
      if (r === 'stuck') { note = 'Реклами зараз немає. Спробуй пізніше'; ad.then((late) => { if (valued(late)) count(); }, () => {}); } // підтвердження спізнилося: іскри однаково віддаємо
      else paid = valued(r);
    } catch { if (!pop) note = 'Реклами зараз немає. Спробуй пізніше'; }
    busy = false;
    if (!pop) { ymid = newId(); preload(); }
    if (!paid) { button.textContent = note; setTimeout(() => { if (!busy) idle(); }, 3500); return; }
    count();
    if (used() >= DAILY) button.hidden = true; else idle();
    onPaid(n);
  };
  return {
    show() { if (!inTg || used() >= DAILY) return; if (!pop) preload(); sdk().then(() => { if (!busy) { idle(); button.hidden = false; } }).catch(() => {}); },
    hide() { button.hidden = true; },
  };
}
