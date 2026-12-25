// Кімната на двох через канал Supabase (той самий проєкт, що й у Melodix; ключ публічний).
// Кожен шле весь стан партії { round, moves }: довший виграє, тож загублене повідомлення саме надолужиться.
const URL_ = 'wss://mnpjthvruhksxradjrok.supabase.co/realtime/v1/websocket?vsn=1.0.0&apikey=sb_publishable_7ofXsSEomHZyoEhzGdyHkw_0ErcqYb-';
export const PAIR = { 1: 'ttt', 2: 'four' };
export const newCode = (game) => Object.keys(PAIR).find((k) => PAIR[k] === game) + String(Math.floor(Math.random() * 1e5)).padStart(5, '0');
export const codeGame = (code) => (/^\d{6}$/.test(code) ? PAIR[code[0]] ?? null : null);
// чи кращий стан b за a; valid перевіряє ходи за правилами гри
export function better(a, b, valid) {
  if (!b || !Number.isInteger(b.round) || b.round < 0 || b.round > 9999 || !Array.isArray(b.moves) || b.moves.length > 42) return false;
  if (b.round < a.round || (b.round === a.round && b.moves.length <= a.moves.length)) return false;
  if (b.round === a.round && a.moves.some((m, i) => m !== b.moves[i])) return false;
  return valid(b.moves);
}
// side: 0 створив, 1 приєднався. on: { state(s), peer(true/false), full(), net(true/false) }
export function openRoom({ code, side, me, state, valid, on, url = URL_ }) {
  let ws, ref = 0, joined = false, closed = false, seen = 0, foe = null, wait = 1000, retry, peer = false;
  const topic = 'realtime:igro-' + code;
  const send = (event, payload, to = topic) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: '1' })); };
  const say = (hello = false) => { if (joined) send('broadcast', { type: 'broadcast', event: 's', payload: { me, side, hello, ...state } }); };
  const setPeer = (v) => { if (v !== peer) { peer = v; on.peer(v); } };
  function hear(m) {
    if (!m || typeof m.me !== 'string' || m.me === me) return;
    if (m.full) { if (m.to === me && !foe) { on.full(); close(); } return; }
    if (m.side === side || (foe && foe !== m.me && Date.now() - seen < 12000)) { // місце вже зайняте кимось іншим
      if (m.hello) send('broadcast', { type: 'broadcast', event: 's', payload: { me, full: true, to: m.me } });
      return;
    }
    foe = m.me; seen = Date.now(); setPeer(true);
    if (better(state, m, valid)) { state = { round: m.round, moves: m.moves }; on.state(state); }
    else if (m.hello || m.round < state.round || m.moves?.length < state.moves.length) say();
  }
  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => send('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [] } });
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && !joined) { if (m.payload.status === 'ok') { joined = true; wait = 1000; on.net(true); say(true); } else ws.close(); }
      else if (m.event === 'broadcast' && m.payload?.event === 's') hear(m.payload.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') ws.close();
    };
    ws.onclose = () => { joined = false; if (closed) return; on.net(false); retry = setTimeout(connect, wait); wait = Math.min(15000, wait * 2); };
  }
  let tick = 0;
  const beat = setInterval(() => { if (++tick % 5 === 0) send('heartbeat', {}, 'phoenix'); say(); if (Date.now() - seen > 12000) setPeer(false); }, 5000);
  function close() { closed = true; clearInterval(beat); clearTimeout(retry); ws?.close(); }
  connect();
  return { close, set(s) { state = s; say(); } };
}
