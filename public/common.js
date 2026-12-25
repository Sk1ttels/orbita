// Спільне для всіх ігор: збереження, звук, вібрація, кнопка «назад» у Telegram.
import { store } from './store.js';
import { startSync } from './sync.js';
import { tr } from './lang.js';
export { store };
export const $ = (id) => document.getElementById(id);
export const tg = window.Telegram?.WebApp;
export const inTg = Boolean(tg?.initData);
if (tg) {
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast('6.1')) { const { ink } = globalThis.THEME ?? { ink: '#17152e' }; tg.setHeaderColor(ink); tg.setBackgroundColor(ink); }
  if (tg.isVersionAtLeast('7.7')) tg.disableVerticalSwipes();
}
export const goHome = () => { location.href = './'; };
export function backButton(on) {
  if (!inTg || !tg.isVersionAtLeast('6.1')) return;
  if (on) { tg.BackButton.onClick(goHome); tg.BackButton.show(); } else tg.BackButton.hide();
}
export function haptic(kind) {
  if (!inTg || !tg.isVersionAtLeast('6.1')) return;
  if (kind === 'error' || kind === 'success') tg.HapticFeedback.notificationOccurred(kind);
  else tg.HapticFeedback.impactOccurred(kind);
}
let muted = store.get('muted', false);
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; store.set('muted', muted); }
let ac;
export function beep(freq, dur = 0.12, type = 'sine', to = freq, vol = 0.12) {
  if (muted) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}
// startapp відкриває одразу потрібну гру, але працює лише з увімкненим Main Mini App (config.main)
export function shareText({ bot, main } = {}, text, game) {
  const url = bot ? `https://t.me/${bot}${main && game ? `?startapp=g_${game}` : ''}` : new URL('./', location.href).href;
  shareUrl(url, text);
}
export function shareUrl(url, text) {
  text = tr(text);
  const link = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (inTg) tg.openTelegramLink(link); else window.open(link, '_blank', 'noopener');
}

// home: true на головній
export const sync = (home) => (inTg && tg.isVersionAtLeast('6.9') ? startSync(tg.CloudStorage, home).catch(() => false) : Promise.resolve(false));
