// Оболонка game.html?g=…: шапка, рахунок, результат. Сама гра в games/<id>.js
import { $, store, haptic, beep, isMuted, toggleMute, backButton, goHome, shareText, sync } from './common.js';
import { GAMES } from './catalog.js';
import { config as loadConfig, hasCloud, submit, fillTop } from './cloud.js';
import { bank, earn, spend } from './shop.js';
import { dailyGame, report } from './daily.js';
import { rewardButton } from './rewards.js';

const IDS = GAMES.filter((g) => !['orbit', 'melodix'].includes(g.id)).map((g) => g.id);
const id = new URLSearchParams(location.search).get('g');
let config = {}, stop, timer, last, earned = 0;
const double = rewardButton($('reward'), {
  label: () => `Подвоїти: ще +${earned} ✦ за рекламу`,
  amount: () => earned,
  onPaid: (n) => { drawBank(); haptic('success'); double.hide(); $('earned').textContent = `+${n * 2} ✦ у скарбничку`; },
});
loadConfig.then((c) => { config = c; });
hasCloud().then((on) => { $('top').hidden = !on; });

// Свайпи й стрілки; спрацьовує одразу під час руху пальця.
function onSwipe(el, fn, repeat = false) {
  let at = null;
  const down = (e) => { at = [e.clientX, e.clientY]; };
  const move = (e) => {
    if (!at) return;
    const dx = e.clientX - at[0], dy = e.clientY - at[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    at = repeat ? [e.clientX, e.clientY] : null;
    fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const up = () => { at = null; };
  const key = (e) => {
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' }[e.code];
    if (d) { e.preventDefault(); fn(d); }
  };
  el.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('keydown', key);
  return () => {
    el.removeEventListener('pointerdown', down);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('keydown', key);
  };
}
let goOn = () => {}, lifeLabel = '';
const adLife = rewardButton($('adlife'), { label: () => lifeLabel, amount: () => 0, onPaid: () => { adLife.hide(); goOn(); } });
function drawBank() { $('stars').textContent = bank(); }
function drawMute() { $('mute').textContent = isMuted() ? 'Без звуку' : 'Звук'; }

function run(game) {
  stop?.();
  clearTimeout(timer);
  $('power').hidden = true;
  $('result').hidden = true;
  double.hide();
  adLife.hide();
  $('root').replaceChildren();
  $('score').textContent = '';
  let done = false, revived = false, given = 0, scored = null;
  stop = game.start({
    root: $('root'), haptic, beep, store, isMuted,
    send: (text, key) => shareText(config, text, key),
    swipe: (fn, repeat) => onSwipe($('stage'), fn, repeat),
    score: (text) => { $('score').textContent = text; },
    invite(href) { const b = $('power'); b.textContent = '👥 З друзями'; b.hidden = false; b.onclick = () => { location.href = href; }; },
    // допомога під час гри: use() повертає true, якщо спрацювала, і лише тоді списуємо іскри
    power({ label, cost, use }) {
      const b = $('power'), text = () => { b.textContent = `${label} ${cost} ✦`; };
      text(); b.hidden = false;
      b.onclick = () => {
        if (done) return;
        if (bank() < cost) { haptic('error'); b.textContent = `Ще ${cost - bank()} ✦`; setTimeout(text, 1500); return; }
        if (use()) { spend(cost); drawBank(); haptic('medium'); beep(660, 0.15, 'triangle', 880); } else haptic('error');
      };
    },
    // revive: { fn, label, cost } продовжує ту саму партію, один раз
    // score: null означає програш без результату (сапер)
    finish({ title, score, stars = 0, again = 'Ще раз', link, revive, win = false }) {
      if (done) return;
      done = true;
      const key = 'best.' + id, old = store.get(key, null);
      const record = score !== null && score > 0 && (old === null || (game.lower ? score < old : score > old));
      if (record) store.set(key, score);
      if (score) submit(id, score);
      const best = record ? score : old;
      if (id === dailyGame()) stars *= 2; // гра дня
      // після другого життя доплачуємо лише різницю
      const fresh = Math.max(0, stars - given);
      given += fresh;
      if (fresh) earn(fresh);
      report({ id, first: scored === null, gain: Math.max(0, (score ?? 0) - (scored ?? 0)), stars: fresh, record: record && old !== null, win });
      scored = score ?? 0;
      drawBank();
      last = best;
      timer = setTimeout(() => {
        $('rtitle').textContent = title;
        $('again').textContent = again;
        $('final').textContent = score === null ? '' : game.show(score);
        $('final').hidden = score === null;
        $('final').className = $('final').textContent.length > 6 ? 'long' : '';
        $('best').textContent = record ? 'Новий рекорд!' : best === null ? '' : `Твій рекорд: ${game.show(best)}`;
        $('earned').textContent = fresh ? `+${fresh} ✦ у скарбничку${id === dailyGame() ? ' (×2)' : ''}` : '';
        earned = fresh;
        if (fresh) double.show();
        offerLife();
        $('share').hidden = best === null;
        $('extra').hidden = !link;
        if (link) { $('extra').textContent = link.text; $('extra').onclick = () => { location.href = link.href; }; }
        $('result').hidden = false;
      }, 700);
      function offerLife() {
        $('life').hidden = true;
        if (!revive || revived) return;
        const { label = '❤️ Друге життя', cost = 15 } = revive;
        goOn = () => { revived = true; done = false; double.hide(); adLife.hide(); $('result').hidden = true; revive.fn(); };
        if (bank() >= cost) {
          $('life').hidden = false;
          $('life').textContent = `${label}: ${cost} ✦`;
          $('life').onclick = () => { if (spend(cost)) { drawBank(); goOn(); } };
        } else { lifeLabel = `${label} за рекламу`; adLife.show(); }
      }
    },
  });
}
if (!IDS.includes(id)) goHome();
else {
  backButton(true);
  sync(false);
  const heart = () => { const on = store.get('fav', []).includes(id); $('fav').textContent = on ? '♥' : '♡'; $('fav').setAttribute('aria-pressed', on); };
  heart();
  $('fav').onclick = () => { const f = store.get('fav', []); store.set('fav', f.includes(id) ? f.filter((x) => x !== id) : [...f, id]); heart(); haptic('light'); };
  drawBank();
  drawMute();
  $('mute').onclick = () => { toggleMute(); drawMute(); };
  document.querySelectorAll('.home').forEach((b) => { b.onclick = goHome; });
  import(`./games/${id}.js`).then(({ default: game }) => {
    document.title = $('title').textContent = game.title;
    $('hint').textContent = game.hint;
    $('again').onclick = () => run(game);
    $('restart').onclick = () => { game.reset?.(store); run(game); };
    $('share').onclick = () => shareText(config, `${game.title}, мій рекорд: ${game.show(last)}. Поб’єш?`, id);
    $('top').onclick = () => { $('tops').hidden = false; fillTop($('tlist'), id, game.show); };
    $('tback').onclick = () => { $('tops').hidden = true; };
    run(game);
  }).catch(() => { $('hint').textContent = 'Не вдалося завантажити гру. Перевір інтернет і відкрий її ще раз.'; });
}
