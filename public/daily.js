// Щоденне: гра дня, завдання, серія днів, досягнення, турнір тижня.
import { store } from './store.js';
import { earn, openBox, collected } from './shop.js';

export const today = (d = new Date()) => d.toLocaleDateString('sv');
const dayNo = (day) => Math.round(Date.parse(day + 'T00:00:00Z') / 864e5);
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (list, r) => list.map((v) => [r(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export const DAILY = ['snake', 'song', 'blocks', 'flappy', 'match3', 'whack', 'stack', 'math', 'jump', '2048', 'catch', 'colors', 'breakout', 'pairs', 'dodge', 'word', 'runner', 'simon', 'knife', 'pong', 'mines', 'emoji'];
export const dailyGame = (day = today()) => DAILY[dayNo(day) % DAILY.length];

// Турнір: один на тиждень (з понеділка, UTC). Такий самий список у серверній функції.
export const WEEKLY = ['snake', 'stack', 'flappy', 'song', 'blocks', 'jump', 'match3', 'dodge', 'whack', '2048', 'breakout', 'runner', 'math', 'catch', 'knife', 'colors'];
export const weekNo = (ms = Date.now()) => Math.floor((ms / 864e5 + 3) / 7);
export const weeklyGame = (ms) => WEEKLY[weekNo(ms) % WEEKLY.length];
export const weekLeft = (ms = Date.now()) => Math.ceil((weekNo(ms) + 1) * 7 - 3 - ms / 864e5);

// ev: { id, first, gain, stars, record, win, plays: різних ігор сьогодні }
const COMMON = [
  { id: 'plays5', text: 'Зіграй 5 партій', goal: 5, add: (e) => +e.first },
  { id: 'diff3', text: 'Спробуй 3 різні ігри', goal: 3, add: (e) => +e.fresh },
  { id: 'earn20', text: 'Зароби 20 ✦ в іграх', goal: 20, add: (e) => e.stars },
  { id: 'daily2', text: 'Зіграй двічі в гру дня', goal: 2, add: (e) => +(e.first && e.id === dailyGame()) },
];
const sum = (game, text, goal) => ({ id: game + goal, game, text, goal, add: (e) => (e.id === game ? e.gain : 0) });
const SPECIAL = [
  sum('snake', 'З’їж 10 яблук у «Змійці»', 10), sum('song', 'Вгадай 5 пісень', 5), sum('emoji', 'Розгадай 8 емодзі-пісень', 8), sum('whack', 'Спіймай 20 хом’яків', 20), sum('stack', 'Постав 15 блоків у «Вежі»', 15),
  sum('math', 'Розв’яжи 15 прикладів у «Рахуй»', 15), sum('flappy', 'Пролети 8 перешкод у «Пташці»', 8), sum('catch', 'Злови 25 фруктів у «Кошику»', 25), sum('knife', 'Кинь 15 ножів', 15),
  sum('breakout', 'Розбий 40 цеглинок', 40), sum('orbit', 'Набери 20 очок в «Орбіті»', 20),
  { id: 'bot1', game: 'ttt', text: 'Переможи бота', goal: 1, add: (e) => +e.win },
  { id: 'record1', text: 'Побий свій рекорд', goal: 1, add: (e) => +e.record },
];
export const QUEST_PRIZE = 15;
export function quests(day = today()) {
  const r = rng(dayNo(day) * 7919), s = store.get('quests', null), mine = s?.day === day ? s : { p: {}, got: [] };
  return [...mix(COMMON, r).slice(0, 1), ...mix(SPECIAL, r).slice(0, 2)].map((q) => ({ ...q, n: Math.min(q.goal, mine.p[q.id] ?? 0), got: mine.got.includes(q.id) }));
}
export function claimQuest(id) {
  const day = today(), q = quests(day).find((x) => x.id === id);
  if (!q || q.got || q.n < q.goal) return 0;
  const s = store.get('quests', null);
  store.set('quests', { ...s, got: [...s.got, id] });
  earn(QUEST_PRIZE);
  return QUEST_PRIZE;
}
// викликається після кожної партії
export function report(ev) {
  const day = today(), old = store.get('quests', null), s = old?.day === day ? old : { day, p: {}, got: [], ids: [] };
  const e = { gain: 0, stars: 0, first: true, record: false, win: false, ...ev, fresh: !s.ids.includes(ev.id) };
  if (e.fresh) s.ids.push(e.id);
  for (const q of quests(day)) s.p[q.id] = (s.p[q.id] ?? 0) + Math.max(0, q.add(e));
  store.set('quests', s);
  const t = store.get('stats', { plays: 0, ids: [], earned: 0, wins: 0 });
  t.plays += +e.first; t.earned += e.stars; t.wins += +e.win;
  if (!t.ids.includes(e.id)) t.ids.push(e.id);
  store.set('stats', t);
  store.set('last', e.id);
}

export const STREAK = [5, 10, 15, 20, 25, 30, 'box'];
export function streak(day = today()) {
  const s = store.get('streak', null), gap = s ? dayNo(day) - dayNo(s.day) : 99;
  const done = gap <= 0, n = done ? s.n : gap === 1 ? s.n + 1 : 1; // годинник назад нічого не дає
  return { n, done, prize: STREAK[(n - 1) % 7] };
}
export function claimStreak() {
  const s = streak();
  if (s.done) return null;
  store.set('streak', { day: today(), n: s.n, max: Math.max(s.n, store.get('streak', null)?.max ?? 0) });
  if (s.prize === 'box') { earn(25); return { box: openBox() }; }
  earn(s.prize);
  return { sparks: s.prize };
}

export const PLAYABLE = 30; // без Melodix та Арени: вони не звітують про партії
const stat = (k) => store.get('stats', {})[k] ?? 0;
const best = (k) => store.get('best.' + k, 0);
export const AWARDS = [
  { id: 'p10', icon: '🎮', name: 'Розігрів', text: 'Зіграй 10 партій', goal: 10, now: () => stat('plays'), prize: 10 },
  { id: 'p100', icon: '🕹', name: 'Завсідник', text: 'Зіграй 100 партій', goal: 100, now: () => stat('plays'), prize: 50 },
  { id: 'all', icon: '🧭', name: 'Дослідник', text: 'Спробуй усі ігри', goal: PLAYABLE, now: () => (store.get('stats', {}).ids ?? []).length, prize: 100 },
  { id: 's7', icon: '🔥', name: 'Тиждень разом', text: 'Заходь 7 днів поспіль', goal: 7, now: () => store.get('streak', {}).max ?? 0, prize: 50 },
  { id: 'e500', icon: '💰', name: 'Скарбничка', text: 'Зароби 500 ✦ в іграх', goal: 500, now: () => stat('earned'), prize: 50 },
  { id: 'c10', icon: '🛍', name: 'Колекціонер', text: 'Збери 10 речей із Крамниці', goal: 10, now: () => collected()[0], prize: 40 },
  { id: 'bot5', icon: '🤖', name: 'Розумніший за бота', text: 'Переможи бота 5 разів', goal: 5, now: () => stat('wins'), prize: 30 },
  { id: 'fast', icon: '⚡', name: 'Блискавка', text: 'Реакція швидша за 250 мс', goal: 1, now: () => +(best('reaction') > 0 && best('reaction') < 250), prize: 30 },
  { id: 'm2048', icon: '🔢', name: 'Математик', text: 'Набери 10000 у 2048', goal: 10000, now: () => best('2048'), prize: 40 },
  { id: 'dj', icon: '🎧', name: 'Діджей', text: 'Вгадай 15 пісень за партію', goal: 15, now: () => best('song'), prize: 40 },
  { id: 'astro', icon: '🪐', name: 'Капітан', text: 'Набери 60 в «Орбіті»', goal: 60, now: () => store.get('best', 0), prize: 40 },
];
export const awards = () => AWARDS.map((a) => { const got = store.get('awards', []).includes(a.id), n = Math.min(a.goal, a.now()); return { ...a, n, got, ready: !got && n >= a.goal }; });
export function claimAward(id) {
  const a = awards().find((x) => x.id === id);
  if (!a?.ready) return 0;
  store.set('awards', [...store.get('awards', []), id]);
  earn(a.prize);
  return a.prize;
}
