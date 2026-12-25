import { handle } from './handler.js';

const get = (k: string) => Deno.env.get(k) ?? '';
const env = { token: get('BOT_TOKEN'), hook: get('HOOK_SECRET'), cron: get('CRON_SECRET') };
const key = get('SUPABASE_SERVICE_ROLE_KEY');

async function rpc(name: string, args: unknown) {
  const r = await fetch(`${get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${env.token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!d.ok) throw Object.assign(new Error(`${method}: ${d.description}`), { code: d.error_code });
  return d.result;
}
Deno.serve(async (req) => {
  try { return await handle(req, { env, rpc, tg }); } catch (e) {
    console.error((e as Error).message);
    return new Response('{"error":"server"}', { status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': 'https://sk1ttels.github.io' } });
  }
});
