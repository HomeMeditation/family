import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';
import * as U from '../src/us.js';
import { build, parse, words } from '../src/ai.js';
import { clean, request } from '../server/ai.js';

const res = t => ({ steps: [{ type: 'model_output', content: [{ type: 'text', text: t }] }] }), block = x => res('Тримайте.\n```ideas\n' + JSON.stringify(x) + '\n```');
test('свята: рухомий Великдень і звичайні дні', () => {
  const { easter, season } = U;
  assert.equal(easter(2025).toISOString().slice(0, 10), '2025-04-20'); assert.equal(easter(2026).toISOString().slice(0, 10), '2026-04-12'); assert.equal(easter(2027).toISOString().slice(0, 10), '2027-05-02');
  assert.equal(season('2026-12-16').feast, 'новорічні й різдвяні свята'); assert.equal(season('2027-01-03').feast, 'новорічні й різдвяні свята'); assert.equal(season('2026-10-31').feast, 'Геловін'); assert.equal(season('2026-04-10').feast, 'Великдень');
  assert.deepEqual(season('2026-07-15'), { feast: '', time: 'літо' }); assert.equal(season('2026-02-01').time, 'зима'); assert.equal(season('2026-03-01').time, 'весна'); assert.equal(season('2026-11-30').time, 'осінь'); assert.equal(season('2026-12-01').time, 'зима');
});
test('категорії: своя не дублює наявну, порада не додається двічі', () => {
  S.put('task', { title: 'Каркасон', kind: 'us', cat: 'Настолки' });
  assert.equal(U.toCat(' фільм '), 'film'); assert.equal(U.toCat('настолки'), 'Настолки'); assert.equal(U.toCat('спорт'), 'Спорт'); assert.deepEqual(U.ownCats(), ['Настолки']);
  U.keep({ title: 'Клаус', orig: 'Klaus', year: 2019, cat: 'cinema' }); U.keep({ title: 'клаус', cat: 'cinema' }, true);
  const k = U.ideas().filter(t => /клаус/i.test(t.title)); assert.equal(k.length, 1); assert.equal(k[0].date, S.iso()); assert.equal(k[0].note, 'Klaus, 2019');
});
test('запит: людина бачить коротке запитання, а список іде окремо', () => {
  S.put('task', { title: 'Дюна', kind: 'us', cat: 'film', done: true });
  const q = U.request('cinema', 'fun', '2026-12-16');
  assert.equal(q.text, 'Порадь, що подивитися вдвох. Хочеться посміятися.'); assert.match(q.ctx, /Наш список ідей: \["Клаус"\]/); assert.match(q.ctx, /не повторюй: \["Дюна"\]/); assert.match(q.ctx, /різдвяні/); assert.doesNotMatch(q.ctx, /Каркасон/);
  assert.match(U.request('Настолки', '').ctx, /Категорія для блока: "Настолки"/); assert.match(U.request('', '').ctx, /Каркасон/);
  const m = U.more('cinema', 'fun'); assert.equal(m.text, 'Порадь ще'); assert.equal(m.mood, 'fun'); assert.equal(m.ctx, U.request('cinema', 'fun').ctx); assert.equal(U.more().cat, '');
  U.remember([{ title: 'клаус' }]); assert.doesNotMatch(U.request('cinema', '').ctx, /Наш список/); assert.match(U.request('cinema', '').ctx, /не повторюй: \["клаус"/);
});
test('відповідь: поради окремо від тексту, котик памʼятає, що радив', () => {
  const a = parse(block([{ title: '«Амелі»', orig: 'Amélie', year: 2001, cat: 'cinema', why: 'х' }, { title: 'Up', orig: 'up', year: 9, cat: 'вигадка' }, { orig: 'без назви' }, null]), 'Настолки');
  assert.equal(a.text, 'Тримайте.'); assert.deepEqual(a.ideas, [{ title: 'Амелі', orig: 'Amélie', year: 2001, cat: 'cinema', why: 'х' }, { title: 'Up', orig: '', year: 0, cat: 'Настолки', why: '' }]);
  assert.ok(parse(res('Ось\n```ideas\n[{"title":')).broken); assert.ok(parse(block({})).broken); assert.equal(parse(res('Привіт')).broken, undefined);
  const list = [{ who: 'me', ...U.request('cinema', '') }, { who: 'ai', ...a }, { who: 'me', text: 'ще' }], x = build(list);
  assert.ok(clean(x)); assert.match(x[0].content[0].text, /дані застосунку/); assert.match(x[1].content[0].text, /```ideas[\s\S]*Амелі/); assert.ok(clean(words(list)));
});
test('поради: проста модель думає довше, решта розмов — як раніше', () => {
  const t = (m, tips) => request([], m, 'm', tips).generation_config.thinking_level;
  assert.deepEqual([t('x-lite', true), t('x-lite'), t('big', true)], ['medium', 'low', 'low']);
});
