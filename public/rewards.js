// Реклама за бажанням гравця (Monetag: Rewarded Interstitial і Rewarded Popup). Лише в Telegram і лише після натискання.
import { inTg, store } from './common.js';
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

// Показує кнопку, коли реклама доступна. amount() каже, скільки зірок дати, onPaid(n) викликається після нарахування.
export function rewardButton(button, { label, amount, onPaid, pop = false }) {
  let busy = false;
  const idle = () => { button.textContent = label(); button.disabled = false; };
  button.onclick = async () => {
    if (busy) return;
    const n = amount();
    busy = true; button.disabled = true; button.textContent = pop ? 'Відкриваю…' : 'Завантажую рекламу…';
    let paid = false;
    try {
      // pop відкриває сторінку партнера, тому викликається одразу в обробнику дотику, без await перед ним
      const r = pop ? await window['show_' + ZONE]({ type: 'pop', ymid: newId() }) : await (await sdk())({ ymid, timeout: 10 });
      paid = !r || r.reward_event_type === 'valued'; // без результату: підтвердження показів вимкнено в кабінеті
    } catch {}
    busy = false;
    if (!pop) { ymid = newId(); preload(); }
    if (!paid) { button.textContent = 'Цього разу не зараховано'; setTimeout(idle, 2500); return; }
    store.set('ads', { day: today(), n: used() + 1 });
    store.set('stars', store.get('stars', 0) + n);
    if (used() >= DAILY) button.hidden = true; else idle();
    onPaid(n);
  };
  return {
    show() { if (!inTg || used() >= DAILY) return; if (!pop) preload(); sdk().then(() => { if (!busy) { idle(); button.hidden = false; } }).catch(() => {}); },
    hide() { button.hidden = true; },
  };
}
