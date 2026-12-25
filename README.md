# Ігротека: міні-ігри для Telegram

`public/index.html` — список ігор, `orbit.html` — Орбіта, `game.html?g=<id>` — решта.
Щоб додати гру: `public/games/<id>.js`, і рядок у `public/catalog.js`.

Подивитися в браузері: `npm start`, далі http://localhost:3000

## Постійна версія (GitHub Pages)

Кожен push у `main` публікує `public/` через GitHub Actions
(Settings → Pages → Source: GitHub Actions). Після першої публікації один раз:
`node setup-bot.js https://sk1ttels.github.io/orbita/`

Сервера тут немає, тому спільна таблиця рекордів прихована, а бот не відповідає на повідомлення.
`npm run tg` перемикає кнопку на тимчасову адресу, після нього знову виконай `setup-bot.js`.

## Локальний запуск у Telegram

1. У @BotFather виконай `/newbot` і скопіюй токен.
2. `npm run tg`, встав токен (потрібно лише першого разу).
3. Відкрий посилання на бота, натисни `/start`, потім «Грати».

Потрібен `cloudflared` у `bin/` або в системі. Адреса тунелю нова після кожного запуску,
бот оновлює кнопку сам, але старі повідомлення з кнопкою перестають працювати: надішли `/start` ще раз.
Для постійної роботи візьми хостинг із Node 22+, задай `BOT_TOKEN` і `WEBAPP_URL` та запускай `npm start`.

Рекорди зберігаються у `scores.json`, зірки й кораблі на пристрої гравця.
Тести: `npm test`

## Сервер (рекорди, відповіді бота, нагадування)

`npm run server` один раз розгортає `supabase/` у проєкті Melodix і записує адресу в `public/config.json`.
Після цього не запускай `npm run tg`: локальний бот і вебхук не працюють одночасно.
`public/config.json` → `"main": true` вмикає прямі посилання на гру й дуель (потрібен Main Mini App у @BotFather).

## Крамниця

Товари й ціни в `public/shop.js`, кольори тем у `public/theme.js`. Іскри ✦ зберігаються під старим ключем `orbit.stars`
(його ж використовує Melodix). Нові значки чи титули додай і в `FLAIR` у `supabase/functions/tg/handler.js`.

## Щоденне, карти й гра вдвох

- `public/daily.js`: серія днів, завдання, гра дня, досягнення, турнір. Список `WEEKLY` має збігатися з тим, що в `handler.js`.
- `public/sync.js`: прогрес у хмарі Telegram (CloudStorage), сервер не потрібен.
- `public/cards.js`: правила й боти «Дурня» та покеру. `public/room.js`: кімнати на двох через Supabase Realtime.
- `public/lang.js`: англійський словник. Новий український напис додай і туди.
- Зимові товари продаються до 7 січня: `WINTER_END` у `public/shop.js`.
- Запрошення (+50 ✦ обом) і турнір працюють лише після `npm run server`.
