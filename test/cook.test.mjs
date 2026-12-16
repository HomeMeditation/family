import test from 'node:test';
import assert from 'node:assert/strict';
import { cook, readDish, readFind, readTranslate } from '../server/cook.js';

const out = o => ({ steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(o) }] }] });
const m = { title: 'Soup', ing: [{ name: 'Egg', amount: '1' }, { name: 'Salt', amount: '' }], steps: 'Boil.' };
test('переклад: без пропущених продуктів', () => {
  assert.equal(readTranslate(out({ title: 'Суп', ing: [{ n: 1, name: 'яйце', amount: '1 шт.' }], steps: ['Зваріть.'] }), m), null);
  assert.deepEqual(readTranslate(out({ title: 'Суп', ing: [{ n: 2, name: 'сіль', amount: '' }, { n: 1, name: 'яйце', amount: '1 шт.' }], steps: ['1. Зваріть.'] }), m), { title: 'Суп', ing: [{ name: 'Яйце', amount: '1 шт.' }, { name: 'Сіль', amount: '' }], steps: 'Зваріть.' });
});
test('котик відмовляється від неїстівного', () => { assert.deepEqual(readDish(out({ ok: false })), { none: true }); assert.deepEqual(readFind(out({ ok: false })), { none: true }); assert.equal(readDish(out({ ok: true, title: 'Борщ', ing: [], steps: [] })), null); });
test('чужа сімʼя та погані запити не доходять до Gemini; готове береться зі сховища', async () => {
  const kv = new Map([['ai-family', 'a'], ['cook:1:f2:сирнеки', '{"dish":"Сирники","words":[]}']]), env = { GEMINI_KEY: 'k', KV: { get: async k => kv.get(k) ?? null, put: async () => {} } }, yes = async () => true;
  assert.equal((await cook({ code: 'b', find: 'борщ' }, env, yes))[0], 403);
  assert.equal((await cook({ code: 'a', id: '1/../2' }, env, yes))[0], 400);
  assert.equal((await cook({ code: 'a', find: 'я'.repeat(81) }, env, yes))[0], 400);
  assert.deepEqual(JSON.parse((await cook({ code: 'a', find: ' Сирнеки ' }, env, yes))[1]), { dish: 'Сирники', words: [] });
});
