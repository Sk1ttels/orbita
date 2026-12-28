// Список ігор: порядок і розділи головного екрана. Файл гри: games/<id>.js. Melodix і Арена: окремі сайти на тій самій адресі
const K = '#17152e', C = '#fff1d6', S = '#ffc145', R = '#ff6f59', M = '#4fd8d0', L = '#c4f25a';
const txt = (t, x, y, s, f = K) => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" font-weight="800" text-anchor="middle" font-family="Roboto,system-ui,sans-serif">${t}</text>`;
const sq = (x, y, f, w = 18, h = w, r = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const line = (d, w = 7, c = K) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

export const SECTIONS = [
  ['Музика', [
    ['melodix', 'Melodix', dot(60, 40, 34, K) + dot(60, 40, 23, '#37325f') + dot(60, 40, 12, R) + dot(60, 40, 3, C) + line('M100 8v30M100 8l12 5', 5) + dot(94, 40, 7, K)],
    ['song', 'Вгадай пісню', line('M44 60V16l40-8v44', 7) + dot(35, 61, 11, K) + dot(75, 53, 11, K)],
    ['emoji', 'Емодзі-пісня', dot(46, 42, 32, C) + dot(35, 34, 5, K) + dot(57, 34, 5, K) + line('M32 50q14 13 28 0', 5) + line('M94 52V16l14 5', 5) + dot(87, 53, 8, K)],
  ]],
  ['3D', [
    ['arena', 'Арена', line('M34 12l44 48M86 12L42 60', 8) + line('M30 52l16 16M90 52L74 68', 6, R) + dot(60, 14, 8, C) + dot(28, 70, 5, K) + dot(92, 70, 5, K), ' с'],
  ]],
  ['Карти', [
    ['durak', 'Дурень', `<rect x="24" y="8" width="42" height="60" rx="7" fill="${C}" transform="rotate(-12 45 38)"/><rect x="54" y="10" width="42" height="60" rx="7" fill="${K}" transform="rotate(10 75 40)"/>` + txt('6', 43, 48, 28, '#d3323c') + txt('Т', 76, 51, 28, C)],
    ['poker', 'Покер', dot(38, 48, 25, K) + `<circle cx="38" cy="48" r="17" fill="none" stroke="${C}" stroke-width="5" stroke-dasharray="9 8.8"/>` + `<rect x="66" y="8" width="42" height="60" rx="7" fill="${C}"/><path d="M87 26c-20 14-11 26-3 20l-3 8h12l-3-8c8 6 17-6-3-20z" fill="${K}"/>`],
  ]],
  ['Спритність', [
    ['orbit', 'Орбіта', `<circle cx="60" cy="40" r="33" fill="none" stroke="${K}" stroke-width="3"/>` + dot(60, 40, 18, R) + dot(84, 17, 8, C)],
    ['stack', 'Вежа', sq(30, 62, K, 60, 16, 0) + sq(34, 44, C, 52, 16, 0) + sq(38, 26, S, 46, 16, 0) + sq(56, 4, K, 44, 16, 0)],
    ['snake', 'Змійка', line('M18 64h36V40h32V18', 15) + dot(102, 58, 9, R)],
    ['flappy', 'Пташка', sq(78, 0, K, 22, 26) + sq(78, 58, K, 22, 24) + dot(42, 40, 17, C) + dot(48, 35, 4, K) + `<path d="M56 38l16 5-15 7z" fill="${R}"/>`],
    ['runner', 'Стрибунець', line('M12 70h96', 5) + sq(30, 16, C, 26, 26, 7) + dot(48, 26, 3, K) + `<path d="M74 68l12-28 12 28z" fill="${R}"/>`],
    ['jump', 'Вгору!', sq(14, 66, K, 40, 9) + sq(66, 44, K, 40, 9) + dot(48, 28, 14, C) + dot(44, 25, 3, K) + dot(53, 25, 3, K)],
    ['breakout', 'Цеглинки', sq(16, 6, K, 26, 12) + sq(47, 6, R, 26, 12) + sq(78, 6, K, 26, 12) + sq(16, 22, C, 26, 12) + sq(78, 22, C, 26, 12) + dot(62, 48, 6, K) + sq(38, 66, K, 46, 9)],
    ['catch', 'Кошик', `<path d="M28 48h64l-9 28H37z" fill="${K}"/>` + dot(48, 22, 10, R) + dot(76, 32, 9, S)],
    ['dodge', 'Метеорити', `<path d="M60 40l17 36H43z" fill="${C}"/>` + dot(28, 22, 13, K) + dot(92, 32, 10, K) + dot(62, 12, 7, K)],
    ['knife', 'Ножі', dot(60, 26, 22, K) + dot(60, 26, 9, S) + `<path d="M55 46h10v18l-5 6-5-6z" fill="${C}"/>` + line('M36 48l-9 11M84 48l9 11', 5)],
    ['whack', 'Хом’яки', `<ellipse cx="60" cy="66" rx="42" ry="10" fill="${K}"/><path d="M38 66V36a22 22 0 0144 0v30z" fill="#8a5a44"/>` + dot(52, 36, 3, K) + dot(68, 36, 3, K) + dot(60, 45, 5, R)],
  ]],
  ['Логіка', [
    ['2048', '2048', sq(22, 2, K, 36, 36, 8) + sq(62, 42, K, 36, 36, 8) + sq(62, 2, C, 36, 36, 8) + sq(22, 42, C, 36, 36, 8) + txt(2, 40, 28, 22, C) + txt(0, 80, 28, 22) + txt(4, 40, 68, 22) + txt(8, 80, 68, 22, C)],
    ['blocks', 'Блоки', sq(20, 56, K) + sq(40, 56, K) + sq(60, 56, K) + sq(60, 36, K) + sq(80, 56, R) + sq(40, 6, C) + sq(20, 26, C) + sq(40, 26, C) + sq(20, 6, C)],
    ['mines', 'Сапер', line('M60 8v64M28 40h64M38 18l44 44M82 18 38 62', 6) + dot(60, 40, 22, K) + dot(52, 32, 5, C), ' с'],
    ['match3', 'Три в ряд', dot(28, 40, 14, K) + dot(60, 40, 14, K) + dot(92, 40, 14, K) + dot(28, 10, 7, C) + dot(60, 70, 7, R) + dot(92, 10, 7, S)],
    ['fifteen', 'П’ятнашки', sq(26, 6, K, 32, 32, 7) + sq(62, 6, K, 32, 32, 7) + sq(26, 42, C, 32, 32, 7) + txt(1, 42, 30, 20, C) + txt(5, 78, 30, 20, C) + txt(3, 42, 66, 20), ' ходів'],
    ['lights', 'Світло', dot(60, 32, 23, C) + sq(50, 54, K, 20, 8) + sq(53, 65, K, 14, 7) + line('M52 32l8 8 8-8M60 40v14', 4)],
    ['word', 'Слово', sq(6, 26, K, 32, 32, 7) + sq(44, 26, C, 32, 32, 7) + sq(82, 26, K, 32, 32, 7) + txt('С', 22, 50, 22, C) + txt('Л', 60, 50, 22) + txt('О', 98, 50, 22, C), ' спроб'],
  ]],
  ['Увага й пам’ять', [
    ['pairs', 'Пари', `<rect x="20" y="8" width="44" height="62" rx="9" fill="${K}" transform="rotate(-8 42 39)"/><rect x="58" y="10" width="44" height="62" rx="9" fill="${C}" transform="rotate(7 80 41)"/><path d="M80 54c-24-15-9-29 0-18 9-11 24 3 0 18z" fill="${R}"/>`, ' ходів'],
    ['simon', 'Мелодія', sq(24, 4, K, 34, 34, 9) + sq(62, 4, C, 34, 34, 9) + sq(24, 42, R, 34, 34, 9) + sq(62, 42, K, 34, 34, 9)],
    ['reaction', 'Реакція', `<path d="M68 2L30 46h24l-6 32 42-46H64z" fill="${K}"/>`, ' мс'],
    ['colors', 'Кольори', dot(48, 30, 21, R) + dot(74, 30, 21, M) + dot(61, 53, 21, K)],
    ['math', 'Рахуй', line('M20 24h28M34 10v28M72 24h28M24 54l20 20M44 54L24 74M72 58h28M72 70h28', 7)],
  ]],
  ['Проти бота', [
    ['pong', 'Понг', sq(34, 4, K, 44, 10) + sq(46, 66, C, 44, 10) + dot(66, 38, 8, K)],
    ['ttt', 'Хрестики', line('M26 20l28 40M54 20L26 60', 9) + `<circle cx="86" cy="40" r="17" fill="none" stroke="${C}" stroke-width="9"/>`],
    ['four', 'Чотири в ряд', dot(20, 66, 10, K) + dot(46, 48, 10, K) + dot(72, 30, 10, K) + dot(98, 12, 10, K) + dot(46, 70, 10, R) + dot(72, 53, 10, R) + dot(98, 35, 10, C)],
  ]],
];
export const TINTS = ['#b79cff', '#ff8a75', S, L, M, '#ff8fc7'];
export const GAMES = SECTIONS.flatMap(([, list]) => list).map(([id, title, icon, unit = ''], i) => ({ id, title, icon, unit, tint: TINTS[i % TINTS.length], href: { orbit: 'orbit.html', melodix: '../Melodix/', arena: '../arena-game/' }[id] ?? `game.html?g=${id}`, best: id === 'orbit' ? 'best' : 'best.' + id }));
