// Один раз вмикає рекорди, відповіді бота й нагадування у твоєму Supabase: npm run server
// Токен доступу питає в терміналі й ніде не зберігає.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createInterface } from 'node:readline';

const REF = 'mnpjthvruhksxradjrok', SITE = 'https://sk1ttels.github.io/orbita/';
const FN = `https://${REF}.supabase.co/functions/v1/tg`, here = (p) => new URL(p, import.meta.url);
process.loadEnvFile(here('.env'));
const BOT = process.env.BOT_TOKEN;

function askHidden(text) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(text, (v) => { rl.close(); console.log(); resolve(v.trim()); });
    rl._writeToOutput = () => {}; // не показувати токен на екрані
  });
}
async function bot(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const d = await r.json();
  if (!d.ok) throw new Error(`Telegram ${method}: ${d.description}`);
  return d.result;
}
async function main() {
  if (!BOT) throw new Error('У .env немає BOT_TOKEN');
  if (!process.stdin.isTTY) throw new Error('Запусти npm run server у звичайному терміналі.');
  const token = await askHidden('Встав токен Supabase (sbp_…) і натисни Enter, на екрані його не буде видно: ');
  const api = async (path, init = {}) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${REF}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, ...(typeof init.body === 'string' ? { 'content-type': 'application/json' } : {}) }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`Supabase ${path.split('?')[0] || 'проєкт'}: ${r.status} ${(await r.text()).slice(0, 300)}`);
    return r;
  };
  const step = async (name, fn) => { process.stdout.write(`${name}… `); await fn(); console.log('готово'); };
  const secret = () => crypto.randomBytes(24).toString('hex'), hook = secret(), cron = secret();

  await step('Перевіряю доступ', () => api(''));
  await step('Створюю таблиці рекордів', () => api('/database/query', { method: 'POST', body: JSON.stringify({ query: fs.readFileSync(here('supabase/tg.sql'), 'utf8').replace('__URL__', FN).replace('__CRON__', cron) }) }));
  await step('Передаю секрети', () => api('/secrets', { method: 'POST', body: JSON.stringify([{ name: 'BOT_TOKEN', value: BOT }, { name: 'HOOK_SECRET', value: hook }, { name: 'CRON_SECRET', value: cron }]) }));
  await step('Публікую функцію', () => {
    const f = new FormData();
    f.append('metadata', JSON.stringify({ name: 'tg', entrypoint_path: 'index.ts', verify_jwt: false }));
    for (const n of ['index.ts', 'handler.js']) f.append('file', new Blob([fs.readFileSync(here(`supabase/functions/tg/${n}`))]), n);
    return api('/functions/deploy?slug=tg', { method: 'POST', body: f });
  });
  await step('Перевіряю функцію', async () => {
    let r;
    for (let i = 0; i < 10; i++) {
      r = await fetch(`${FN}/top`, { method: 'POST', body: '{"game":"snake"}' }).catch(() => null);
      if (r?.status === 401 && (await r.json()).error === 'auth') return;
      await new Promise((k) => setTimeout(k, 2000));
    }
    throw new Error(`функція відповідає ${r?.status ?? 'помилкою мережі'}`);
  });
  await step('Підключаю бота', async () => {
    await bot('setWebhook', { url: `${FN}/hook`, secret_token: hook, allowed_updates: ['message', 'callback_query', 'pre_checkout_query'] });
    await bot('setMyCommands', { commands: [{ command: 'start', description: 'Грати' }, { command: 'top', description: 'Чемпіони' }, { command: 'remind', description: 'Щоденне нагадування' }, { command: 'stop', description: 'Вимкнути нагадування' }, { command: 'paysupport', description: 'Питання щодо оплати' }] });
    await bot('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Грати', web_app: { url: SITE } } });
  });
  const file = here('public/config.json');
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file)), api: FN, stars: true }) + '\n');
  console.log('\nСервер працює. Напиши Claude «готово», і він увімкне рекорди в іграх.');
}
main().catch((e) => { console.error('\nПомилка:', e.message); process.exit(1); });
