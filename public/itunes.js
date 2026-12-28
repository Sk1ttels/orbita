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
// список записів за номерами; треки різняться за країнами
export async function lookup(ids, country = 'us') {
  const url = `https://itunes.apple.com/lookup?country=${country}&id=${ids.join()}`;
  return (await fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => jsonp(url))).results;
}
