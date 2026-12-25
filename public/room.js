// Кімната на двох через канал Supabase (той самий проєкт, що й у Melodix; ключ публічний).
// Кожен шле весь стан партії { round, moves }: довший виграє, тож загублене повідомлення саме надолужиться.
const URL_ = 'wss://mnpjthvruhksxradjrok.supabase.co/realtime/v1/websocket?vsn=1.0.0&apikey=sb_publishable_7ofXsSEomHZyoEhzGdyHkw_0ErcqYb-';
export const PAIR = { 1: 'ttt', 2: 'four', 3: 'durak', 4: 'poker' };
export const roomPage = (code) => (/^[12]\d{5}$/.test(code) ? 'duo' : 'table') + `.html?room=${code}`;
// посилання для друга: у Telegram, якщо ввімкнено Main Mini App, інакше сторінка гри
export const roomLink = (code, { bot, main } = {}) => (main ? `https://t.me/${bot}?startapp=r_${code}` : new URL(roomPage(code), location.href).href);
export const newCode = (game) => Object.keys(PAIR).find((k) => PAIR[k] === game) + String(Math.floor(Math.random() * 1e5)).padStart(5, '0');
export const codeGame = (code) => (/^\d{6}$/.test(code) ? PAIR[code[0]] ?? null : null);
// чи кращий стан b за a; valid перевіряє ходи за правилами гри
export function better(a, b, valid) {
  if (!b || !Number.isInteger(b.round) || b.round < 0 || b.round > 9999 || !Array.isArray(b.moves) || b.moves.length > 42) return false;
  if (b.round < a.round || (b.round === a.round && b.moves.length <= a.moves.length)) return false;
  if (b.round === a.round && a.moves.some((m, i) => m !== b.moves[i])) return false;
  return valid(b.moves);
}
// канал: send(обʼєкт) усім іншим, on.msg(обʼєкт), on.net(true/false), сам перепідключається
export function openBus({ code, on, url = URL_ }) {
  let ws, ref = 0, joined = false, closed = false, wait = 1000, retry;
  const topic = 'realtime:igro-' + code;
  const push = (event, payload, to = topic) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ topic: to, event, payload, ref: String(++ref), join_ref: '1' })); };
  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => push('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [] } });
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && !joined) { if (m.payload.status === 'ok') { joined = true; wait = 1000; on.net(true); } else ws.close(); }
      else if (m.event === 'broadcast' && m.payload?.event === 's' && m.payload.payload && typeof m.payload.payload === 'object') on.msg(m.payload.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') ws.close();
    };
    ws.onclose = () => { joined = false; if (closed) return; on.net(false); retry = setTimeout(connect, wait); wait = Math.min(15000, wait * 2); };
  }
  const beat = setInterval(() => push('heartbeat', {}, 'phoenix'), 25000);
  connect();
  return { send(payload) { if (joined) push('broadcast', { type: 'broadcast', event: 's', payload }); }, close() { closed = true; clearInterval(beat); clearTimeout(retry); ws?.close(); } };
}
// side: 0 створив, 1 приєднався. on: { state(s), peer(true/false), full(), net(true/false) }
export function openRoom({ code, side, me, state, valid, on, url }) {
  let seen = 0, foe = null, peer = false;
  const say = (hello = false) => bus.send({ me, side, hello, ...state });
  const setPeer = (v) => { if (v !== peer) { peer = v; on.peer(v); } };
  function hear(m) {
    if (typeof m.me !== 'string' || m.me === me) return;
    if (m.full) { if (m.to === me && !foe) { on.full(); close(); } return; }
    if (m.side === side || (foe && foe !== m.me && Date.now() - seen < 12000)) { // місце вже зайняте кимось іншим
      if (m.hello) bus.send({ me, full: true, to: m.me });
      return;
    }
    foe = m.me; seen = Date.now(); setPeer(true);
    if (better(state, m, valid)) { state = { round: m.round, moves: m.moves }; on.state(state); }
    else if (m.hello || m.round < state.round || m.moves?.length < state.moves.length) say();
  }
  const bus = openBus({ code, url, on: { msg: hear, net(v) { on.net(v); if (v) say(true); } } });
  const beat = setInterval(() => { say(); if (Date.now() - seen > 12000) setPeer(false); }, 5000);
  function close() { clearInterval(beat); bus.close(); }
  return { close, set(s) { state = s; say(); } };
}
