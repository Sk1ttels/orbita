import { el, clock, pick } from '../kit.js';
import { shuffle } from '../logic.js';
const ROUND = 25;
// iTunes інколи не пускає fetch з браузера, тоді беремо той самий запит через <script>
const jsonp = (url) => new Promise((ok, no) => {
  const name = 'song_' + Math.random().toString(36).slice(2), s = document.createElement('script');
  const end = (fn, v) => { clearTimeout(t); delete window[name]; s.remove(); fn(v); };
  const t = setTimeout(() => end(no, new Error('timeout')), 8000);
  window[name] = (d) => end(ok, d);
  s.onerror = () => end(no, new Error('network'));
  s.src = `${url}&callback=${name}`;
  document.head.append(s);
});
export default {
  title: 'Вгадай пісню', hint: 'Уривок і 4 варіанти. На все 60 секунд, помилка забирає 3 с.', show: String,
  start({ root, score, finish, beep, haptic, power }) {
    const c = clock(), audio = new Audio(), box = el('div', 'song', root), bar = el('div', 'timebar', box), fill = el('i', '', bar), art = el('div', 'disc', box), note = el('div', 'note', box), opts = el('div', 'songs', box);
    let left = 60, n = 0, live = false, over = false, gone = false, tick, all = [], queue = [];
    score(0);
    const say = (t) => { note.textContent = t; };
    const begin = el('button', 'main', opts, 'Слухати');
    say('Увімкни звук і тисни');
    const ready = (async () => {
      all = await (await fetch('songs.json')).json();
      const set = shuffle(all).slice(0, ROUND), url = `https://itunes.apple.com/lookup?country=us&id=${set.map((s) => s[0]).join()}`;
      const d = await fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => jsonp(url));
      const by = new Map(d.results.map((r) => [r.trackId, r]));
      queue = set.filter((s) => by.get(s[0])?.previewUrl).map((s) => ({ s, url: by.get(s[0]).previewUrl, art: by.get(s[0]).artworkUrl100?.replace('100x100', '300x300') }));
      if (queue.length < 4) throw new Error('songs');
    })();
    ready.catch(() => {});
    begin.onclick = async () => {
      // перший play() має статися одразу після дотику, інакше телефон заблокує звук
      audio.play().catch(() => {});
      begin.disabled = true; say('Завантажую пісні…');
      try { await ready; } catch { if (!gone) { say('Не вдалося завантажити пісні. Натисни «Спочатку».'); begin.remove(); } return; }
      if (gone) return;
      run(); next();
    };
    function run() {
      tick = setInterval(() => {
        if (!live) return;
        left -= 0.1; fill.style.transform = `scaleX(${Math.max(0, left / 60)})`;
        if (left <= 0) end();
      }, 100);
    }
    function end() {
      if (over) return;
      over = true; live = false; clearInterval(tick); audio.pause();
      finish({ title: queue.length ? 'Час вийшов' : 'Усі пісні зіграно', score: n, stars: n, link: { text: 'Більше пісень у Melodix', href: '../Melodix/' },
        revive: queue.length ? { label: '⏱ Ще 15 секунд', cost: 10, fn() { over = false; left = 15; run(); next(); } } : null });
    }
    function next() {
      if (gone || over) return;
      const q = queue.shift();
      if (!q) return end();
      const name = (s) => `${s[1]} — ${s[2]}`, others = shuffle(all.filter((s) => s[3] === q.s[3] && s[1] !== q.s[1])).slice(0, 3);
      art.style.backgroundImage = ''; art.className = 'disc spin'; say('Що це за пісня?');
      audio.src = q.url; audio.currentTime = 0;
      audio.play().catch(() => { if (!gone && live) { say('Тапни по платівці, щоб увімкнути звук'); } });
      art.onclick = () => audio.play().catch(() => {});
      audio.onerror = () => { if (live) next(); };
      const buttons = shuffle([q.s, ...others]).map((s) => {
        const b = el('button', '', null, name(s));
        b.onclick = () => {
          if (!live) return;
          live = false;
          const ok = s === q.s;
          if (ok) { score(++n); haptic('success'); beep(660, 0.12, 'sine', 990); } else { left -= 3; haptic('error'); beep(170, 0.2, 'sawtooth', 90, 0.07); b.classList.add('bad'); }
          buttons.find((x) => x.textContent === name(q.s)).classList.add('good');
          if (q.art) art.style.backgroundImage = `url("${q.art}")`;
          say(ok ? pick(['Так!', 'Влучно!', 'Знавець!']) : 'Ні, це інша');
          c.later(next, ok ? 700 : 1300);
        };
        return b;
      });
      opts.replaceChildren(...buttons);
      live = true;
      power({ label: '💡 Прибрати 2', cost: 10, use() {
        const wrong = buttons.filter((b) => !b.disabled && b.textContent !== name(q.s));
        if (!live || wrong.length < 3) return false;
        shuffle(wrong).slice(0, 2).forEach((b) => { b.disabled = true; b.style.opacity = 0.3; });
        return true;
      } });
    }
    return () => { gone = true; live = false; clearInterval(tick); c.stop(); audio.onerror = null; audio.pause(); audio.removeAttribute('src'); };
  },
};
