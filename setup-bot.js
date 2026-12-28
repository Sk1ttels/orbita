// Одноразово прив'язує кнопку «Грати» до постійної адреси гри:
// node setup-bot.js https://user.github.io/orbita/
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] || '';
if (!url.startsWith('https://')) { console.error('Вкажи https-адресу гри'); process.exit(1); }
process.loadEnvFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '.env'));
async function call(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
  });
  const d = await r.json();
  if (!d.ok) throw new Error(`${method}: ${d.description}`);
  return d.result;
}
const page = await fetch(url, { signal: AbortSignal.timeout(20000) });
if (!page.ok || !(await page.text()).includes('Орбіта')) throw new Error(`Гра ще не відкривається за адресою ${url}`);
await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Грати', web_app: { url } } });
await call('setMyDescription', { description: '🎮 30 міні-ігор і музичний квіз Melodix: Дурень, Покер, Вгадай пісню, Орбіта, Блоки, 2048, Сапер та інші.\n\nНатисни «Грати» внизу зліва.' });
await call('setMyDescription', { language_code: 'en', description: '🎮 30 mini games: Durak, Poker, Orbit, Blocks, 2048, Minesweeper, Guess the song and more.\n\nTap “Грати” at the bottom left to play.' });
console.log('Готово:', JSON.stringify(await call('getChatMenuButton')));
