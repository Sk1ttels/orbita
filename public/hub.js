import { $, tg, store, haptic, beep, backButton, sync, shareText, shareUrl } from './common.js';
import { lang, setLang } from './lang.js';
import { streak, claimStreak, STREAK, quests, claimQuest, QUEST_PRIZE, dailyGame, weeklyGame, weekLeft, awards } from './daily.js';
import { config, hasCloud, fillTop, takeGifts } from './cloud.js';
import { startTarget } from './logic.js';
import { bank, collected, flair, readFlair, winter, byId as goods } from './shop.js';
import { rewardButton } from './rewards.js';
import { SECTIONS, GAMES } from './catalog.js';

backButton(false);
// Посилання-виклик t.me/бот?startapp=… : один раз за сеанс, щоб кнопка «Назад» повертала сюди
const start = tg?.initDataUnsafe?.start_param, target = startTarget(start, GAMES);
try { if (target && sessionStorage.getItem('orbit.start') !== start) { sessionStorage.setItem('orbit.start', start); location.href = target; } } catch {}
const labels = [];
const byId = new Map(GAMES.map((g) => [g.id, g]));
function section(name, ids, box) {
  const h = document.createElement('h2'), grid = document.createElement('div');
  h.textContent = name;
  grid.className = 'tiles';
  for (const id of ids) {
    const g = byId.get(id), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small');
    a.className = 'tile' + (['melodix', 'arena'].includes(id) ? ' wide' : '');
    a.href = g.href;
    a.style.setProperty('--c', g.tint);
    a.innerHTML = `<svg viewBox="0 0 120 80" aria-hidden="true">${g.icon}</svg>`; // іконки лише з catalog.js
    b.textContent = g.title;
    labels.push([g, s]);
    a.append(b, s);
    grid.append(a);
  }
  box.append(h, grid);
}
const favs = document.createElement('div');
$('list').append(favs);
for (const [name, list] of SECTIONS) section(name, list.map((x) => x[0]), $('list'));
$('lucky').onclick = () => { location.href = GAMES[Math.floor(Math.random() * GAMES.length)].href; };
function drawDay() {
  const s = streak(), at = (s.n - 1) % 7;
  $('streak').textContent = `🔥 День ${s.n}`;
  $('dots').textContent = STREAK.map((p, i) => (i < at || (i === at && s.done) ? '●' : i === 6 ? '🎁' : '○')).join(' ');
  $('claim').textContent = s.done ? 'Завтра ще' : s.prize === 'box' ? 'Забрати 🎁' : `Забрати ${s.prize} ✦`;
  $('claim').disabled = s.done;
  $('quests').replaceChildren(...quests().map((q) => {
    const row = document.createElement('div'), t = document.createElement('span'), full = q.n >= q.goal;
    row.className = 'quest' + (q.got ? ' got' : '');
    row.style.setProperty('--p', q.n / q.goal);
    t.textContent = q.text;
    if (full && !q.got) { const b = document.createElement('button'); b.className = 'main'; b.textContent = `+${QUEST_PRIZE} ✦`; b.onclick = () => { if (claimQuest(q.id)) { haptic('success'); beep(523, 0.3, 'sine', 1047); draw(); } }; row.append(t, b); }
    else { const n = document.createElement('small'); n.textContent = q.got ? '✓' : `${q.n}/${q.goal}`; row.append(t, n); }
    return row;
  }));
}
$('claim').onclick = () => {
  const r = claimStreak();
  if (!r) return;
  haptic('success'); beep(523, 0.4, 'sine', 1047);
  if (r.box) $('news').textContent = r.box.item && !r.box.repeat ? `У скриньці новинка: «${r.box.item.name}»!` : `У скриньці ${r.box.sparks} ✦`;
  draw();
};
$('invite').onclick = async () => {
  const c = await config, me = tg?.initDataUnsafe?.user?.id;
  if (c.api && me) shareUrl(`https://t.me/${c.bot}?start=i_${me}`, 'Гайда грати! Нам обом дадуть по 50 іскор ✦');
  else shareText(c, 'Тут 30 міні-ігор просто в Telegram. Гайда грати!');
};
const cup = () => byId.get(weeklyGame());
$('cup').onclick = () => { $('tops').hidden = false; $('cupinfo').textContent = `${cup().title}. Призи: 300, 200 і 100 ✦ та значок 🏆`; fillTop($('tlist'), 'week'); };
$('cupplay').onclick = () => { location.href = cup().href; };
$('tback').onclick = () => { $('tops').hidden = true; };
$('lang').textContent = lang === 'en' ? 'Українською' : 'English';
$('lang').onclick = () => setLang(lang === 'en' ? 'uk' : 'en');
if (winter()) {
  $('snow').hidden = false;
  $('snow').append(...Array.from({ length: 22 }, (_, i) => { const f = document.createElement('i'); f.textContent = '❄'; f.style.cssText = `left:${(i * 37) % 100}%;font-size:${9 + (i % 4) * 4}px;animation-duration:${9 + (i % 7) * 2}s;animation-delay:${-i * 1.7}s`; return f; }));
}
function draw() {
  $('stars').textContent = bank();
  drawDay();
  const day = byId.get(dailyGame()), last = byId.get(store.get('last', '')), ready = awards().filter((a) => a.ready).length, fav = store.get('fav', []).filter((id) => byId.has(id));
  $('daily').href = day.href; document.querySelector('#daily b').textContent = day.title;
  document.querySelector('#cup b').textContent = cup().title; document.querySelector('#cup small').textContent = `Турнір тижня, ще ${weekLeft()} дн.`;
  $('resume').hidden = !last;
  if (last) { $('resume').textContent = `▶ ${last.title}`; $('resume').onclick = () => { location.href = last.href; }; }
  document.querySelector('#awards small').textContent = ready ? `забери призи: ${ready}` : `${awards().filter((a) => a.got).length} з ${awards().length}`;
  $('awards').classList.toggle('ready', ready > 0);
  labels.splice(0, labels.length, ...labels.filter(([, s]) => !favs.contains(s)));
  favs.replaceChildren();
  if (fav.length) section('Улюблені', fav, favs);
  const [n, all] = collected(), f = readFlair(flair());
  document.querySelector('#shop small').textContent = `зібрано ${n} з ${all}`;
  $('flair').textContent = [f.badge, f.title].filter(Boolean).join(' ');
  document.querySelector('h1').classList.toggle('gold', f.gold);
  for (const [g, s] of labels) { const b = store.get(g.best, 0); s.textContent = g.id === 'melodix' ? 'Музичний квіз' : b ? `${b}${g.unit}` : g.id === 'arena' ? 'Гра на виживання' : ''; }
}
draw();
const onPaid = () => { draw(); haptic('success'); };
rewardButton($('reward'), { label: () => '+10 ✦ за перегляд реклами', amount: () => 10, onPaid }).show();
rewardButton($('partner'), { label: () => '+5 ✦ за перехід на сайт партнера', amount: () => 5, onPaid, pop: true }).show();
addEventListener('pageshow', draw); // повернення кнопкою «назад» з кешу

sync(true).then((changed) => { if (changed) { const t = globalThis.THEMES[store.get('items', {}).eq?.theme ?? 'theme0']; if (t && t !== globalThis.THEME) location.reload(); else draw(); } });
hasCloud().then(async (on) => {
  document.querySelector('#invite small').textContent = on ? '+50 ✦ обом' : 'разом веселіше';
  $('cup').hidden = !on;
  if (!on) return;
  const got = await takeGifts().catch(() => []);
  const bought = got.find((g) => g.kind.startsWith('item:')); // оплачене зірками, якщо гру закрили до видачі
  if (bought) { $('news').textContent = `Новинка: «${goods.get(bought.kind.slice(5))?.name}»!`; haptic('success'); draw(); }
  else if (got.length) { const place = got.find((g) => g.kind.startsWith('cup'))?.kind.slice(3); $('news').textContent = `${place ? `🏆 Місце в турнірі: ${place}. ` : '🎁 Подарунок за друга. '}+${got.reduce((a, g) => a + g.amount, 0)} ✦`; haptic('success'); draw(); }
});
