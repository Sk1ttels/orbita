// Оболонка game.html?g=…: шапка, рахунок, результат. Сама гра в games/<id>.js
import { $, store, haptic, beep, isMuted, toggleMute, backButton, goHome, shareText } from './common.js';
import { GAMES } from './catalog.js';
import { config as loadConfig, hasCloud, submit, fillTop } from './cloud.js';
import { rewardButton } from './rewards.js';

const IDS = GAMES.filter((g) => !['orbit', 'melodix'].includes(g.id)).map((g) => g.id);
const id = new URLSearchParams(location.search).get('g');
let config = {}, stop, timer, last, earned = 0;
const double = rewardButton($('reward'), {
  label: () => `Подвоїти: ще +${earned} ★ за рекламу`,
  amount: () => earned,
  onPaid: (n) => { drawBank(); haptic('success'); double.hide(); $('earned').textContent = `+${n * 2} ★ у скарбничку`; },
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
function drawBank() { $('stars').textContent = store.get('stars', 0); }
function drawMute() { $('mute').textContent = isMuted() ? 'Без звуку' : 'Звук'; }

function run(game) {
  stop?.();
  clearTimeout(timer);
  $('result').hidden = true;
  double.hide();
  $('root').replaceChildren();
  $('score').textContent = '';
  let done = false;
  stop = game.start({
    root: $('root'), haptic, beep, store,
    swipe: (fn, repeat) => onSwipe($('stage'), fn, repeat),
    score: (text) => { $('score').textContent = text; },
    // score: null означає програш без результату (сапер)
    finish({ title, score, stars = 0, again = 'Ще раз', link }) {
      if (done) return;
      done = true;
      const key = 'best.' + id, old = store.get(key, null);
      const record = score !== null && score > 0 && (old === null || (game.lower ? score < old : score > old));
      if (record) store.set(key, score);
      if (score) submit(id, score);
      const best = record ? score : old;
      if (stars) store.set('stars', store.get('stars', 0) + stars);
      drawBank();
      last = best;
      timer = setTimeout(() => {
        $('rtitle').textContent = title;
        $('again').textContent = again;
        $('final').textContent = score === null ? '' : game.show(score);
        $('final').hidden = score === null;
        $('final').className = $('final').textContent.length > 6 ? 'long' : '';
        $('best').textContent = record ? 'Новий рекорд!' : best === null ? '' : `Твій рекорд: ${game.show(best)}`;
        $('earned').textContent = stars ? `+${stars} ★ у скарбничку` : '';
        earned = stars;
        if (stars) double.show();
        $('share').hidden = best === null;
        $('extra').hidden = !link;
        if (link) { $('extra').textContent = link.text; $('extra').onclick = () => { location.href = link.href; }; }
        $('result').hidden = false;
      }, 700);
    },
  });
}
if (!IDS.includes(id)) goHome();
else {
  backButton(true);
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
