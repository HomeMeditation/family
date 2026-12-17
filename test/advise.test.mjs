import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';
import * as U from '../src/us.js';
import { advise, adviseRequest, cleanAdvise, easter, readAdvise, season } from '../server/advise.js';

const out = items => ({ steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ items }) }] }] });
const q = x => cleanAdvise({ date: '2026-12-16', ...x });
test('свята: рухомий Великдень і звичайні дні', () => {
  assert.equal(easter(2025).toISOString().slice(0, 10), '2025-04-20'); assert.equal(easter(2026).toISOString().slice(0, 10), '2026-04-12'); assert.equal(easter(2027).toISOString().slice(0, 10), '2027-05-02');
  assert.equal(season('2026-12-16').feast, 'новорічні й різдвяні свята'); assert.equal(season('2027-01-03').feast, 'новорічні й різдвяні свята'); assert.equal(season('2026-10-31').feast, 'Геловін'); assert.equal(season('2026-04-10').feast, 'Великдень');
  assert.deepEqual(season('2026-07-15'), { feast: '', time: 'літо' }); assert.equal(season('2026-02-01').time, 'зима'); assert.equal(season('2026-03-01').time, 'весна'); assert.equal(season('2026-11-30').time, 'осінь'); assert.equal(season('2026-12-01').time, 'зима');
});
test('пошук Google вмикається лише в запиті без категорії', () => {
  assert.deepEqual(adviseRequest(q({}), 'm', true).tools, [{ type: 'google_search' }]); assert.equal(adviseRequest(q({ cat: 'film' }), 'm').tools, undefined);
});
test('поради: без переглянутого, повторів і з позначкою свого', () => {
  const r = readAdvise(out([{ title: '«Амелі»', year: 2001, why: 'х', mine: false }, { title: 'Чужий', orig: 'Alien', year: 1979, why: 'х', mine: true }, { title: 'амелі', year: 2001, why: 'х' }, { title: 'Нове', orig: 'Seen', why: 'х' }]), q({ cat: 'film', list: ['Амелі'], skip: ['seen'] }));
  assert.deepEqual(r.map(x => [x.title, x.mine, x.cat]), [['Амелі', true, 'film'], ['Чужий', false, 'film']]);
});
test('платний пошук має денну межу, а з категорією не вмикається ніколи', async () => {
  const seen = [], real = globalThis.fetch, kv = new Map([['ai-family', 'a']]);
  globalThis.fetch = async (u, o) => { seen.push(o.headers['x-goog-api-key']); return new Response(JSON.stringify(out([{ title: 'Т', orig: '', year: 2020, cat: 'film', why: 'х', mine: false }]))); };
  const env = { GEMINI_KEY: 'free', GEMINI_KEY_DRAW: 'paid', AI_TEXT: 'm', AI_SEARCH: 'm', KV: { get: async k => kv.get(k) ?? null, put: async (k, v) => kv.set(k, v) } }, ask = b => advise({ code: 'a', date: '2026-12-16', ...b }, env, async () => true);
  try {
    await ask({ cat: 'film' }); assert.deepEqual(seen, ['free']);
    for (let i = 0; i < 20; i++) assert.equal((await ask({}))[0], 200);
    assert.equal(seen.filter(k => k === 'paid').length, 15);
    assert.equal((await ask({ date: 'x' }))[0], 400); assert.equal((await advise({ code: 'b', date: '2026-12-16' }, env, async () => true))[0], 403);
  } finally { globalThis.fetch = real; }
});
test('категорії: своя не дублює наявну, порада не додається двічі', () => {
  S.put('task', { title: 'Каркасон', kind: 'us', cat: 'Настолки' });
  assert.equal(U.toCat(' фільм '), 'film'); assert.equal(U.toCat('настолки'), 'Настолки'); assert.equal(U.toCat('спорт'), 'Спорт'); assert.deepEqual(U.ownCats(), ['Настолки']);
  U.keep({ title: 'Клаус', orig: 'Klaus', year: 2019, cat: 'film' }); U.keep({ title: 'клаус', cat: 'film' }, true);
  const k = U.ideas().filter(t => /клаус/i.test(t.title)); assert.equal(k.length, 1); assert.equal(k[0].date, S.iso()); assert.equal(k[0].note, 'Klaus, 2019');
  assert.deepEqual(U.request('film', '').list, ['Клаус']); assert.deepEqual(U.request('', '').skip, ['Клаус']);
  S.put('task', { title: 'Дюна', kind: 'us', cat: U.toCat('кіновечір') });
  assert.equal(U.groupOf('anime'), 'cinema'); assert.equal(U.groupOf('game'), 'game'); assert.deepEqual(U.request('film', '').list.sort(), ['Дюна', 'Клаус']); assert.deepEqual(U.request('game', '').list, []); assert.deepEqual(U.ownCats(), ['Настолки']);
});
