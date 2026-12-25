import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { Game, planetX } from '../public/engine.js';

const TOKEN = '123:test';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-'));
process.env.BOT_TOKEN = TOKEN;
process.env.SCORES_FILE = path.join(dir, 's.json');
const { server, verify } = await import('../server.js');

function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hits(g) {
  const p = g.p, pl = g.planets[g.cur + 1];
  const vx = -Math.sin(p.ang) * p.dir * 560, vy = Math.cos(p.ang) * p.dir * 560;
  for (let t = 0; t < 0.9; t += 0.01) {
    const x = p.x + vx * t;
    if (x < 0 || x > 400) return false;
    if (Math.hypot(x - planetX(pl, g.t + t), p.y + vy * t - pl.y) < pl.R * 0.6) return true;
  }
  return false;
}
test('кожну планету можна пройти: автопілот доходить до 150-ї', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const g = new Game({ rng: seeded(seed) });
    for (let i = 0; i < 200000 && !g.over && g.cur < 150; i++) {
      if (!g.p.flying && hits(g)) g.tap();
      g.step(1 / 120);
    }
    assert.ok(g.cur >= 150, `seed ${seed}: застряг на ${g.cur}`);
  }
});
test('зірки реально зібрати, не втрачаючи наступну планету', () => {
  let got = 0, all = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ rng: seeded(seed) });
    for (let i = 0; i < 60000 && !g.over && g.cur < 40; i++) {
      if (!g.p.flying && hits(g)) {
        const s = g.planets[g.cur + 1].star, p = g.p;
        const vx = -Math.sin(p.ang) * p.dir, vy = Math.cos(p.ang) * p.dir;
        const miss = s ? Math.abs((s.x - p.x) * vy - (s.y - p.y) * vx) : 0;
        if (miss < 24 || p.lap > 6.3) { if (s) all++; g.tap(); }
      }
      g.step(1 / 120);
    }
    got += g.stars;
  }
  assert.ok(got / all > 0.8, `зібрано ${got} з ${all}`);
});
test('бездіяльність: стартова планета вічна, наступна згорає', () => {
  const g = new Game({ rng: seeded(5) });
  for (let i = 0; i < 5000; i++) g.step(1 / 120);
  assert.equal(g.over, false);
  while (g.cur === 0) { if (!g.p.flying && hits(g)) g.tap(); g.step(1 / 120); }
  for (let i = 0; i < 1000; i++) g.step(1 / 120);
  assert.equal(g.over, true);
});

function sign(user, date = Math.floor(Date.now() / 1000)) {
  const q = new URLSearchParams({ auth_date: String(date), user: JSON.stringify(user) });
  const data = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  q.set('hash', crypto.createHmac('sha256', key).update(data).digest('hex'));
  return q.toString();
}
test('підпис initData', () => {
  assert.equal(verify(sign({ id: 7 }), TOKEN).id, 7);
  assert.equal(verify(sign({ id: 7 }).replace('7', '8'), TOKEN), null);
  assert.equal(verify(sign({ id: 7 }, 1000), TOKEN), null);
  assert.equal(verify('', TOKEN), null);
});
test('HTTP: рекорди, статика, захист', async (t) => {
  await new Promise((r) => server.listen(0, r));
  t.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(dir, { recursive: true }); });
  const base = `http://localhost:${server.address().port}`;
  const post = (b) => fetch(base + '/api/score', { method: 'POST', body: JSON.stringify(b) });
  const initData = sign({ id: 7, first_name: 'Оля' });
  assert.equal((await post({ initData, score: 12 })).status, 200);
  assert.deepEqual(await (await post({ initData, score: 5 })).json(), { best: 12 });
  assert.equal((await post({ initData: 'x', score: 99 })).status, 401);
  assert.equal((await post({ initData, score: 'x' })).status, 400);
  assert.deepEqual(await (await fetch(base + '/api/top')).json(), [{ id: 7, name: 'Оля', score: 12 }]);
  assert.equal((await fetch(base + '/')).status, 200);
  assert.equal((await fetch(base + '/..%2fserver.js')).status, 404);
});
