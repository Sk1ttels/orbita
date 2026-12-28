// Спільні рекорди (функція tg у Supabase). Без config.api усе тихо вимкнено.
import { tg, inTg, store } from './common.js';
import { earn, give, has, flair, readFlair } from './shop.js';
export const config = fetch('config.json').then((r) => r.json()).catch(() => ({}));
let pending = Promise.resolve();
async function post(path, body) {
  const { api } = await config;
  if (!api || !inTg) throw new Error('off');
  const r = await fetch(`${api}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ initData: tg.initData, ...body }) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
export const hasCloud = async () => inTg && Boolean((await config).api);
export function submit(game, score) { if (score > 0) pending = post('score', { game, score, flair: flair() }).catch(() => {}); }
export const syncFlair = () => post('flair', { flair: flair() }).catch(() => {});
export const weekTop = () => post('week', {});
// подарунки за запрошення й турнір; підтверджуємо окремо, щоб обрив зв’язку їх не з’їв
export async function takeGifts() {
  const seen = store.get('gifts', []), list = await post('gifts', { ack: seen }), fresh = list.filter((g) => !seen.includes(g.id));
  for (const g of fresh) { if (g.amount) earn(g.amount); if (g.kind.startsWith('cup')) give('badge5'); if (g.kind.startsWith('item:')) give(g.kind.slice(5)); }
  store.set('gifts', list.map((g) => g.id));
  if (fresh.length) post('gifts', { ack: list.map((g) => g.id) }).catch(() => {});
  return fresh;
}
// Оплата зірками Telegram. Річ видає сервер подарунком після справжнього платежу, а не ця сторінка.
export const canPay = async () => inTg && tg.isVersionAtLeast('6.1') && Boolean((await config).api && (await config).stars);
export async function payStars(item) {
  const { link } = await post('invoice', { item }), status = await new Promise((ok) => tg.openInvoice(link, ok));
  if (status !== 'paid' && status !== 'pending') return status;
  for (let i = 0; i < 8 && !has(item); i++) { await new Promise((ok) => setTimeout(ok, 1000)); await takeGifts().catch(() => {}); }
  return has(item) ? 'paid' : 'pending';
}
export async function fillTop(body, game, show = String) {
  body.textContent = 'Завантажую…';
  try {
    await pending;
    const list = game === 'week' ? (await weekTop()).list : await post('top', { game });
    body.textContent = list.length ? '' : 'Поки порожньо. Стань першим!';
    for (const u of list) {
      const row = document.createElement('div'), n = document.createElement('b'), name = document.createElement('span'), s = document.createElement('b');
      row.className = 'row' + (u.me ? ' me' : '');
      n.textContent = u.place; s.textContent = show(u.score);
      const f = readFlair(u.flair);
      name.textContent = [u.name, f.badge].filter(Boolean).join(' ');
      name.classList.toggle('gold', f.gold);
      if (f.title) { const t = document.createElement('small'); t.textContent = f.title; name.append(t); }
      row.append(n, name, s);
      body.append(row);
    }
  } catch { body.textContent = 'Не вдалося завантажити рекорди. Спробуй ще раз.'; }
}
