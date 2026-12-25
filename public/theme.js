// Звичайний скрипт у <head>: ставить кольори до першого малювання, щоб екран не блимав.
globalThis.THEMES = {
  theme0: { ink: '#17152e', panel: '#37325f', lift: '#5a5292', well: '#262145', cream: '#fff1d6', sun: '#ffc145', hue: 246 },
  theme1: { ink: '#0d0b1f', panel: '#3d2170', lift: '#6a3fb0', well: '#1d1242', cream: '#f4f0ff', sun: '#39f5c8', hue: 262 },
  theme2: { ink: '#10211b', panel: '#28503f', lift: '#417a62', well: '#183229', cream: '#f3f0d8', sun: '#f2b84b', hue: 155 },
  theme3: { ink: '#0b1e33', panel: '#1f4a73', lift: '#3470a6', well: '#12304f', cream: '#e6f6ff', sun: '#5fe0d0', hue: 210 },
  theme4: { ink: '#2a1322', panel: '#6b2c4a', lift: '#96456a', well: '#421c34', cream: '#ffe9d6', sun: '#ff9a4d', hue: 322 },
  theme5: { ink: '#1a2433', panel: '#40597f', lift: '#6483b0', well: '#2a3a54', cream: '#ffffff', sun: '#a9dcff', hue: 215 },
};
(() => {
  let id;
  try { id = JSON.parse(localStorage.getItem('orbit.items'))?.eq?.theme; } catch {}
  const t = globalThis.THEME = globalThis.THEMES[id] ?? globalThis.THEMES.theme0;
  if (!globalThis.document) return;
  for (const k of ['ink', 'panel', 'lift', 'well', 'cream', 'sun']) document.documentElement.style.setProperty('--' + k, t[k]);
  document.documentElement.style.setProperty('--veil', t.ink + 'e0');
})();
