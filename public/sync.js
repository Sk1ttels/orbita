// Прогрес у хмарі Telegram (CloudStorage): переживає зміну телефона й очищення даних.
import { store, snapshot, merge, adopt, onChange } from './store.js';
const PART = 3500; // межа Telegram: 4096 символів на значення
const call = (cs, name, ...args) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('timeout')), 8000);
  cs[name](...args, (e, v) => { clearTimeout(t); if (e) no(new Error(String(e))); else ok(v); });
});
async function read(cs) {
  const meta = JSON.parse((await call(cs, 'getItem', 'meta')) || 'null');
  if (!meta) return null;
  const keys = Array.from({ length: meta.n }, (_, i) => `${meta.slot}${i}`), parts = await call(cs, 'getItems', keys);
  return { ...meta, data: JSON.parse(keys.map((k) => parts[k]).join('')) };
}
async function write(cs, slot, at) {
  const text = JSON.stringify(snapshot()), parts = text.match(new RegExp(`[^]{1,${PART}}`, "g")) ?? [];
  for (const [i, p] of parts.entries()) await call(cs, 'setItem', `${slot}${i}`, p);
  await call(cs, 'setItem', 'meta', JSON.stringify({ at, n: parts.length, slot })); // meta останнім: недописане ніхто не прочитає
}
// home: лише головна підміняє дані на новіші, щоб не міняти їх посеред партії. Повертає true, якщо дані змінились.
export async function startSync(cs, home, wait = 1200) {
  let slot = 'a', ready = false, timer, busy = Promise.resolve();
  const push = () => { busy = busy.then(async () => { const at = store.get('at', 0); await write(cs, slot, at); slot = slot === 'a' ? 'b' : 'a'; }).catch(() => {}); return busy; };
  onChange(() => { clearTimeout(timer); if (ready) timer = setTimeout(push, wait); });
  const cloud = await read(cs), at = store.get('at', 0), mine = JSON.stringify(snapshot());
  if (cloud) slot = cloud.slot === 'a' ? 'b' : 'a';
  const first = !store.get('synced', false);
  if (cloud && (first || cloud.at > at)) {
    if (!home) return false; // зведемо, щойно гравець повернеться на головну
    const local = snapshot(), data = first && at > cloud.at ? merge(local, cloud.data) : merge(cloud.data, local);
    if (first) data.stars = Math.max(local.stars ?? 0, cloud.data.stars ?? 0);
    adopt(data, Math.max(at, cloud.at));
  }
  store.set('synced', true);
  ready = true;
  if (!cloud || cloud.at !== store.get('at', 0) || JSON.stringify(cloud.data) !== JSON.stringify(snapshot())) await push();
  return JSON.stringify(snapshot()) !== mine;
}
