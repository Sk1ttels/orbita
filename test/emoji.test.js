import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { riddles } from '../public/riddles.js';
const all = riddles(JSON.parse(fs.readFileSync(new URL('../public/emoji.json', import.meta.url))));
test('емодзі-пісні: загадки різні, варіантів завжди чотири й вони не схожі', () => {
  assert.ok(all.length >= 80);
  assert.equal(new Set(all.map((q) => q.emoji.join(' '))).size, all.length);
  assert.equal(new Set(all.map((q) => q.artist + q.title)).size, all.length);
  for (const q of all) for (let k = 0; k < 20; k++) {
    const four = [q, ...q.others()];
    assert.equal(new Set(four.map((s) => s.artist)).size, 4, q.title);
    assert.ok(four.every((s) => s === q || !s.emoji.some((e) => q.emoji.includes(e))), q.title);
  }
});
