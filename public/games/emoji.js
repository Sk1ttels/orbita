// Вгадай пісню за емодзі. Загадки в emoji.json: [емодзі, виконавець, назва, група, id в iTunes].
// Номер загадки стоїть у посиланнях друзям, тому нові додаємо лише в кінець файлу.
import { el, clock, pick, hearts, clamp } from '../kit.js';
import { shuffle } from '../logic.js';
import { lookup } from '../itunes.js';
import { lang } from '../lang.js';
import { riddles } from '../riddles.js';
const TIME = 20;
export default {
  title: 'Емодзі-пісня', hint: 'Що за пісня схована в емодзі? На кожну 20 секунд і три життя на всю гру.', show: String,
  start({ root, score, finish, beep, haptic, power, send: sendTo, isMuted }) {
    const c = clock(), audio = new Audio(), box = el('div', 'song', root), bar = el('div', 'timebar', box), fill = el('i', '', bar);
    const view = el('div', 'emo', box), note = el('div', 'note', box), opts = el('div', 'songs', box), send = el('button', 'send', box, '📤 Загадати другу');
    let n = 0, lives = 3, left = TIME, live = false, gone = false, paused = false, last = Date.now(), all = [], queue = [], q;
    const clips = new Map();
    const show = () => score(`${n} ${hearts(lives)}`);
    show();
    const tick = setInterval(() => {
      const now = Date.now(), d = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (!live || paused || document.hidden) return;
      left -= d; fill.style.transform = `scaleX(${clamp(left / TIME, 0, 1)})`;
      if (left <= 0) answer(null);
    }, 100);
    send.hidden = true;
    send.onclick = () => {
      if (live) paused = true; // поки людина обирає друга, час стоїть
      sendTo(`Що це за пісня? ${q.emoji.join('')}`, `emoji_${q.i}`);
    };
    // перший дотик дозволяє звук на телефоні
    const wake = () => { audio.play().catch(() => {}); };
    root.addEventListener('pointerdown', wake, { once: true });
    (async () => {
      try { all = riddles(await (await fetch('emoji.json')).json()); } catch { if (!gone) note.textContent = 'Не вдалося завантажити загадки. Натисни «Спочатку».'; return; }
      if (gone) return;
      const asked = all[new URLSearchParams(location.search).get('n') || -1];
      // в англійській версії українських пісень не загадуємо, хіба що надіслав друг
      queue = shuffle(all.filter((x) => x !== asked && (lang !== 'en' || x.group !== 'ua')));
      if (asked) { queue.unshift(asked); history.replaceState(null, '', '?g=emoji'); }
      next(asked ? 'Загадка від друга!' : '');
      const ids = all.map((x) => x.track).filter(Boolean), add = (list) => { for (const r of list) if (r.previewUrl) clips.set(r.trackId, r.previewUrl); };
      for (const country of ['ua', 'us']) lookup(ids, country).then(add).catch(() => {}); // без інтернету гра йде без музики
    })();
    let buttons = [];
    function next(text) {
      if (gone) return;
      audio.pause();
      if (!queue.length) return end();
      q = queue.shift(); left = TIME; paused = false; fill.style.transform = '';
      view.replaceChildren(...q.emoji.map((e, i) => { const s = el('span', '', null, e); s.style.animationDelay = `${i * 0.18}s`; return s; }));
      q.emoji.forEach((_, i) => c.later(() => beep(420 + i * 90, 0.07, 'triangle'), i * 180));
      note.textContent = text || 'Що це за пісня?';
      buttons = shuffle([q, ...q.others()]).map((s) => { const b = el('button', '', null, `${s.artist} — ${s.title}`); b.right = s === q; b.onclick = () => answer(b); return b; });
      opts.replaceChildren(...buttons);
      send.hidden = false;
      live = true;
      power({ label: '💡 Прибрати 2', cost: 10, use() {
        const wrong = buttons.filter((b) => !b.disabled && !b.right);
        if (!live || wrong.length < 3) return false;
        shuffle(wrong).slice(0, 2).forEach((b) => { b.disabled = true; b.style.opacity = 0.3; });
        return true;
      } });
    }
    function answer(b) {
      if (!live) return;
      live = false;
      const ok = Boolean(b?.right);
      buttons.find((x) => x.right).classList.add('good');
      if (ok) { n++; haptic('success'); beep(660, 0.12, 'sine', 990); view.classList.remove('yes'); void view.offsetWidth; view.classList.add('yes'); } else { lives--; haptic('error'); beep(170, 0.2, 'sawtooth', 90, 0.07); b?.classList.add('bad'); }
      show();
      note.textContent = ok ? pick(['Так!', 'Влучно!', 'Знавець!']) : b ? 'Ні, це інша' : 'Час вийшов';
      const clip = clips.get(q.track);
      if (clip && !isMuted()) { audio.src = clip; audio.play().catch(() => {}); }
      c.later(lives > 0 ? next : end, clip && !isMuted() ? 3200 : 1500);
    }
    function end() {
      if (gone) return;
      audio.pause(); send.hidden = true;
      const won = !queue.length && lives > 0;
      finish({ title: won ? 'Усі загадки розгадано!' : 'Життя закінчились', score: n, stars: Math.ceil(n / 2), link: { text: 'Більше пісень у Melodix', href: '../Melodix/' },
        revive: won || !queue.length ? null : { fn() { lives = 1; show(); next(); } } });
    }
    return () => { gone = true; live = false; clearInterval(tick); c.stop(); root.removeEventListener('pointerdown', wake); audio.pause(); audio.removeAttribute('src'); };
  },
};
