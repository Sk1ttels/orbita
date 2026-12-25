// Спільні рекорди (функція tg у Supabase). Без config.api усе тихо вимкнено.
import { tg, inTg } from './common.js';
import { flair, readFlair } from './shop.js';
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
export async function fillTop(body, game, show = String) {
  body.textContent = 'Завантажую…';
  try {
    await pending;
    const list = await post('top', { game });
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
