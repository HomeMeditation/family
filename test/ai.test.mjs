import test from 'node:test';
import assert from 'node:assert/strict';
import { build, parse, trim } from '../src/ai.js';
import { ask, call, clean, request, why } from '../server/ai.js';

const P = 'data:image/png;base64,AAAA', env = { GEMINI_KEY: 'k', AI_TEXT: 't', AI_IMAGE: 'i' };
const chat = [{ who: 'ai', text: 'привіт' }, { who: 'me', text: 'кімната', img: P }, { who: 'ai', text: '', img: P }, { who: 'ai', err: 'збій' }, { who: 'me', text: 'темніші штори' }];
test('розмова: починається з людини, помилки не йдуть, фото одне, сервер її приймає', () => {
  const x = build(chat, false);
  assert.deepEqual(x.map(s => s.type), ['user_input', 'model_output', 'user_input']);
  assert.equal(x.flatMap(s => s.content).filter(c => c.type === 'image').length, 1);
  assert.equal(x[2].content[1].type, 'image');
  assert.ok(clean(x));
});
test('малювання: опис і останнє зображення', () => {
  const r = request(clean(build(chat, true)), true, 'i');
  assert.equal(r.model, 'i'); assert.match(r.input[0].text, /темніші штори$/); assert.equal(r.input[1].type, 'image'); assert.equal(r.store, false);
});
test('відповідь: рецепт окремо від тексту, зламаний блок не заважає', () => {
  const res = t => ({ steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: t }] }] });
  const a = parse(res('Борщ\n```recipe\n{"title":"Борщ","ing":[{"name":"Буряк","amount":"2 шт"},{}],"steps":["Вари"]}\n```'));
  assert.equal(a.text, 'Борщ'); assert.deepEqual(a.recipe.ing, [{ name: 'Буряк', amount: '2 шт' }]); assert.equal(a.recipe.steps, 'Вари');
  assert.deepEqual([parse(res('Ок\n```recipe\n{bad')).text, parse(res('Ок\n```recipe\n{bad```')).recipe], ['Ок', null]);
  assert.equal(parse({ steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: 'AAAA' }] }] }).img, P);
});
test('сервер відкидає чуже: поля, типи, порядок', () => {
  for (const bad of [null, [], [{ type: 'tool', content: [] }], [{ type: 'model_output', content: [{ type: 'text', text: 'x' }] }], [{ type: 'user_input', content: [{ type: 'image', mime_type: 'text/html', data: 'x' }] }]]) assert.equal(clean(bad), null);
});
test('помічник належить першій сімʼї', async () => {
  const kv = new Map(), e = { ...env, KV: { get: async k => kv.get(k) ?? null, put: async (k, v) => kv.set(k, v) } }, input = build([{ who: 'me', text: 'x' }], false);
  const real = globalThis.fetch; globalThis.fetch = async () => new Response('{}');
  try {
    assert.deepEqual(await ask({ code: 'a', input }, { ...e, GEMINI_KEY: '' }, async () => true), [503, 'no_key']);
    assert.deepEqual(await ask({ code: 'a', input }, e, async () => null), [404, 'no_family']);
    assert.equal((await ask({ code: 'a', input }, e, async () => ({})))[0], 200);
    assert.deepEqual(await ask({ code: 'b', input }, e, async () => ({})), [403, 'not_yours']);
  } finally { globalThis.fetch = real; }
  assert.equal(why(429, 'quota, limit: 0', true), 'no_draw'); assert.equal(why(402, '', true), 'hungry'); assert.equal(why(429, '', false), 'quota'); assert.equal(why(400, 'API key not valid', false), 'key');
});
test('стара історія: зайві репліки й давні фото прибираються', () => {
  const l = trim(Array.from({ length: 80 }, (_, i) => ({ id: i, img: P })));
  assert.equal(l.length, 60); assert.equal(l.filter(m => m.img).length, 20); assert.equal(l.at(-1).id, 79);
});
test('розмови й малюнки йдуть кожен зі своїм ключем, без переходу на платний', async () => {
  const used = [], e = { ...env, GEMINI_KEY: 'free', GEMINI_KEY_DRAW: 'paid', KV: { get: async () => 'a' } }, real = globalThis.fetch;
  globalThis.fetch = async (_, o) => { used.push([o.headers['x-goog-api-key'], JSON.parse(o.body).model]); return new Response('', { status: 402 }); };
  const input = build([{ who: 'me', text: 'x' }], false);
  try {
    assert.deepEqual(await ask({ code: 'a', input, draw: true }, e), [502, 'hungry']);
    assert.deepEqual(await ask({ code: 'a', input }, e), [502, 'quota']);
    assert.deepEqual(await ask({ code: 'a', input, draw: true }, { ...e, GEMINI_KEY_DRAW: '' }), [503, 'no_draw']);
    assert.deepEqual(await ask({ code: 'a', input }, { ...e, GEMINI_KEY: '' }), [503, 'no_key']);
  } finally { globalThis.fetch = real; }
  assert.deepEqual(used, [['paid', 'i'], ['free', 't']]);
});
test('перевантажена модель: беремо запасну й одразу, а малюнок після мовчання вдруге не просимо', async () => {
  const real = globalThis.fetch, used = [], e = { AI_TEXT: 'm1,m2', AI_IMAGE: 'p1,p2' }, input = build([{ who: 'me', text: 'x' }], false);
  globalThis.fetch = async (_, o) => { const { model } = JSON.parse(o.body); used.push(model); if (model === 'm1') return new Response('', { status: 503 }); if (model === 'p1') throw new Error('timeout'); return new Response('{}'); };
  try {
    assert.equal((await call(input, false, 'k', e)).status, 200); assert.equal((await call(input, false, 'k', e)).status, 200);
    assert.equal(await call(input, true, 'k', e), null);
  } finally { globalThis.fetch = real; }
  assert.deepEqual(used, ['m1', 'm2', 'm2', 'p1']); assert.equal(why(503, '', false), 'busy');
});
