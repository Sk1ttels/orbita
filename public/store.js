// Збереження гри. Час останньої зміни (at) потрібен, щоб звести прогрес із різних пристроїв.
const P = 'orbit.';
let hook = () => {};
export const onChange = (fn) => { hook = fn; };
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(P + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); if (k !== 'at' && k !== 'synced') { localStorage.setItem(P + 'at', JSON.stringify(Date.now())); hook(); } } catch {} },
};
export function snapshot() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(P) && !['at', 'synced'].includes(k.slice(P.length))) o[k.slice(P.length)] = store.get(k.slice(P.length), null); }
  return o;
}
const LOWER = ['mines', 'fifteen', 'word', 'pairs', 'reaction'].map((g) => 'best.' + g);
// newer виграє, але рекорди й покупки не губляться з жодного боку
export function merge(newer, older) {
  const out = { ...older, ...newer };
  for (const k of Object.keys(out)) {
    const a = newer[k], b = older[k];
    if ((k === 'best' || k.startsWith('best.')) && a && b) out[k] = LOWER.includes(k) ? Math.min(a, b) : Math.max(a, b);
  }
  const all = (f) => [...new Set([...(newer[f] ?? []), ...(older[f] ?? [])])];
  for (const f of ['awards', 'fav']) if (out[f]) out[f] = all(f);
  if (out.items) out.items = { eq: (newer.items ?? older.items).eq, owned: [...new Set([...(newer.items?.owned ?? []), ...(older.items?.owned ?? [])])] };
  return out;
}
export function adopt(data, at) {
  for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, JSON.stringify(v));
  localStorage.setItem(P + 'at', JSON.stringify(at));
}
