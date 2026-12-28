import { shuffle } from './logic.js';
const words = (t) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3).map((w) => w.slice(0, 5));
// чи може інша пісня теж підійти під ці емодзі: спільний малунок або схожа назва
const close = (a, b) => a.emoji.some((e) => b.emoji.includes(e)) || words(a.title).some((w) => words(b.title).includes(w));
export function riddles(rows) {
  const all = rows.map(([emoji, artist, title, group, track], i) => ({ i, emoji, artist, title, group, track }));
  for (const q of all) q.others = () => {
    const out = [];
    for (const s of shuffle(all.filter((x) => x.group === q.group && x.artist !== q.artist && !close(q, x)))) if (out.length < 3 && !out.some((x) => x.artist === s.artist)) out.push(s);
    return out;
  };
  return all;
}
