import { WORDS, judge } from '../logic2.js';
import { el, pick } from '../kit.js';
const ROWS = ['йцукенгшщзхї', 'фівапролджє', 'ячсмитьбюґ'];
export default {
  title: 'Слово', hint: 'Зелений: літера на місці. Жовтий: є в слові.', lower: true, show: (n) => `${n} з 6`,
  start({ root, score, finish, beep, haptic, store, power }) {
    const old = store.get('last.word', ''), answer = pick(WORDS.filter((w) => w !== old));
    store.set('last.word', answer);
    const box = el('div', 'col', root), tip = el('div', 'tip', box), grid = el('div', 'words', box), keys = el('div', 'keys', box), map = {};
    const cells = Array.from({ length: 30 }, () => el('span', '', grid));
    const known = new Set();
    let row = 0, cur = '', over = false;
    score('1 з 6');
    const draw = () => { for (let i = 0; i < 5; i++) cells[row * 5 + i].textContent = cur[i] ?? ''; };
    function type(k) {
      if (over) return;
      if (k === 'del') { cur = cur.slice(0, -1); return draw(); }
      if (k !== 'ok') { if (cur.length < 5) { cur += k; beep(400, 0.03, 'triangle', undefined, 0.05); draw(); } return; }
      if (cur.length < 5) return haptic('error');
      const r = judge(cur, answer), rank = { miss: 0, near: 1, hit: 2 };
      r.forEach((v, i) => {
        if (v === 'hit') known.add(i);
        cells[row * 5 + i].className = v; const b = map[cur[i]]; if (b && (rank[b.className] ?? -1) < rank[v]) b.className = v; });
      const win = cur === answer;
      row++; cur = '';
      if (win) { over = true; haptic('success'); beep(523, 0.5, 'sine', 1047); return finish({ title: 'Вгадано!', score: row, stars: 14 - row * 2 }); }
      if (row === 6) { over = true; haptic('error'); return finish({ title: `Це було слово «${answer}»`, score: null }); }
      haptic('light'); beep(300, 0.1, 'triangle'); score(`${row + 1} з 6`);
    }
    power({ label: '💡 Літера', cost: 10, use() {
      const left = [0, 1, 2, 3, 4].filter((i) => !known.has(i));
      if (over || !left.length) return false;
      const i = pick(left);
      known.add(i);
      tip.append(el('span', '', null, `${i + 1}-а: ${answer[i].toUpperCase()}`));
      return true;
    } });
    ROWS.forEach((line, i) => {
      const d = el('div', '', keys);
      const add = (label, k, cls = '') => { const b = el('button', cls, d, label); b.onclick = () => type(k); return b; };
      if (i === 2) add('Ввід', 'ok', 'wide');
      for (const ch of line) map[ch] = add(ch, ch);
      if (i === 2) add('⌫', 'del', 'wide').setAttribute('aria-label', 'Стерти');
    });
    const key = (e) => { const k = e.key === 'Enter' ? 'ok' : e.key === 'Backspace' ? 'del' : map[e.key.toLowerCase()] ? e.key.toLowerCase() : null; if (k) { e.preventDefault(); type(k); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  },
};
