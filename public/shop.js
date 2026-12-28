// Товари Крамниці й гаманець з іскрами. Ключ «stars» лишився від першої версії, щоб накопичене не зникло.
import { store as raw } from './store.js';
// зимова подія: продається до 7 січня включно, куплене лишається назавжди
export const WINTER_END = Date.parse('2027-01-08T00:00:00+02:00');
export const winter = (now = Date.now()) => now < WINTER_END;
const list = (kind, rows) => rows.map(([name, cost, look, event], i) => ({ id: kind + i, kind, name, cost, look, event }));
export const KINDS = { theme: 'Теми', ship: 'Кораблі для «Орбіти»', bird: 'Герої «Пташки»', snake: 'Змійки', knife: 'Ножі', gems: 'Набори «Три в ряд»', badge: 'Значок біля імені', title: 'Титул', legend: 'Легенда' };
export const ITEMS = [
  ...list('theme', [['Космос', 0], ['Неон', 60], ['Ліс', 80], ['Океан', 100], ['Захід сонця', 120], ['Зимова', 150]]),
  // перші шість у тому ж порядку, що й у старих збереженнях «Орбіти»
  ...list('ship', [['Сніжок', 0, '#fff1d6'], ['Лайм', 15, '#c4f25a'], ['Корал', 40, '#ff6f59'], ['Лагуна', 80, '#4fd8d0'], ['Фуксія', 150, '#ff5fb0'], ['Веселка', 300, 'rainbow'], ['Комета', 100, '☄️'], ['НЛО', 250, '🛸'], ['Котик', 400, '🐱'], ['Санчата', 80, '🛷', 'winter']]),
  ...list('bird', [['Пташка', 0, ''], ['Пінгвін', 50, '🐧'], ['Сова', 70, '🦉'], ['Дракон', 100, '🐲'], ['Сніговик', 60, '⛄', 'winter']]),
  ...list('snake', [['Лайм', 0, '#c4f25a'], ['Золота', 40, '#ffc145'], ['Крижана', 60, '#9be7ff'], ['Веселка', 100, 'rainbow'], ['Карамельна', 50, '#ff5a6e', 'winter']]),
  ...list('knife', [['Звичайні', 0, ['#fff1d6', '#ff6f59']], ['Золоті', 30, ['#ffd76a', '#8a4b2a']], ['Крижані', 60, ['#c9f3ff', '#3d7fd0']], ['Неонові', 90, ['#c4f25a', '#ff5fb0']]]),
  ...list('gems', [['Фрукти', 0, ['🍓', '🍋', '🥝', '🍇', '🥥', '🌸']], ['Солодощі', 40, ['🍩', '🍪', '🍭', '🍫', '🧁', '🍬']], ['Звірята', 60, ['🐸', '🦊', '🐼', '🐷', '🐵', '🐥']], ['Космос', 90, ['🌍', '🌙', '⭐', '🪐', '🚀', '👾']], ['Новорічні', 70, ['🎄', '🎁', '⛄', '🔔', '🍬', '🌟'], 'winter']]),
  ...list('badge', [['Без значка', 0, ''], ['Вогонь', 100, '🔥'], ['Навушники', 200, '🎧'], ['Діамант', 350, '💎'], ['Корона', 500, '👑'], ['Чемпіон тижня', null, '🏆']]),
  ...list('title', [['Без титулу', 0, ''], ['Космонавт', 300, 'Космонавт'], ['Меломан', 300, 'Меломан'], ['Король Сапера', 300, 'Король Сапера']]),
  { id: 'legend', kind: 'legend', name: 'Золоте ім’я', cost: 2000, look: '★' },
];
export const byId = new Map(ITEMS.map((i) => [i.id, i]));
// Ціна в зірках Telegram (⭐). Такий самий список у handler.js, бо справжню ціну визначає сервер
export const STARS = { theme1: 25, theme2: 25, theme3: 25, theme4: 25, ship5: 50, ship7: 50, ship8: 75, badge3: 50, badge4: 75, legend: 250 };
export const BOX = { cost: 25, chance: 0.3, back: 10, min: 5, max: 25 };
// чи можна зараз купити; призові речі (cost: null) не продаються
export const onSale = (i) => Boolean(i.cost) && (!i.event || winter());
export const inBox = ITEMS.filter((i) => onSale(i) && i.cost <= 150 && !['badge', 'title', 'legend'].includes(i.kind));

function load() {
  const s = raw.get('items', null);
  if (s?.owned && s?.eq) return s;
  const fresh = { owned: raw.get('owned', []).map((i) => 'ship' + i), eq: { ship: 'ship' + raw.get('skin', 0) } };
  raw.set('items', fresh);
  return fresh;
}
export const bank = () => raw.get('stars', 0);
export const earn = (n) => raw.set('stars', bank() + n);
export function spend(n) { if (bank() < n) return false; raw.set('stars', bank() - n); return true; }
export const has = (id) => byId.get(id)?.cost === 0 || load().owned.includes(id);
export function current(kind) { const i = byId.get(load().eq[kind]); return i?.kind === kind && has(i.id) ? i : byId.get(kind + 0); }
export function give(id) { const s = load(); if (!s.owned.includes(id)) s.owned.push(id); raw.set('items', s); }
export function wear(id) { const i = byId.get(id); if (!i || !has(id)) return false; const s = load(); s.eq[i.kind] = id; raw.set('items', s); return true; }
export function buy(id) { const i = byId.get(id); if (!i || !onSale(i) || has(id) || !spend(i.cost)) return false; give(id); return true; }
export function openBox(rng = Math.random) {
  if (!spend(BOX.cost)) return null;
  if (rng() < BOX.chance) {
    const item = inBox[Math.floor(rng() * inBox.length)];
    if (has(item.id)) { earn(BOX.back); return { item, repeat: true, sparks: BOX.back }; }
    give(item.id);
    return { item };
  }
  const sparks = BOX.min + Math.floor(rng() * (BOX.max - BOX.min + 1));
  earn(sparks);
  return { sparks };
}
export const collected = () => [ITEMS.filter((i) => i.cost !== 0 && has(i.id)).length, ITEMS.filter((i) => i.cost !== 0 && (onSale(i) || has(i.id))).length];
// що показувати біля імені: «badge4|title2|legend»
export const flair = () => [current('badge'), current('title')].filter((i) => i.cost !== 0).map((i) => i.id).concat(has('legend') ? ['legend'] : []).join('|');
export function readFlair(text) {
  const ids = String(text ?? '').split('|'), find = (kind) => byId.get(ids.find((i) => byId.get(i)?.kind === kind))?.look ?? '';
  return { badge: find('badge'), title: find('title'), gold: ids.includes('legend') };
}
