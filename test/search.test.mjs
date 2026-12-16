import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SURE, like, norm, rank, relayout, words } from '../src/search.js';

const x = JSON.parse(fs.readFileSync(new URL('../src/meals-index.json', import.meta.url), 'utf8')), w = x.ing.map(([en, uk]) => [...words(uk), ...words(en)]);
const docs = x.meals.map(m => ({ title: m[1], t: words(m[1]), e: words(m[2]), c: [], i: m[6].flatMap(n => w[n]) }));
const top = q => rank(docs, q).slice(0, 5).map(r => r.d.title.toLowerCase());

test('пошук прощає помилки, закінчення та інші мови', () => {
  for (const [q, want] of [['борщ', 'борщ'], ['борш', 'борщ'], ['барщ', 'борщ'], ['borscht', 'борщ'], ['лазаня', 'лазан'], ['лазанья', 'лазан'], ['чізкейк', 'зкейк'], ['чизкейк', 'зкейк'], ['cheesecake', 'зкейк'], ['карбонара', 'карбонара'], ['карбанара', 'карбонара'], ['голубцы', 'голубці'], ['суп з грибами', 'гриб'], ['млінці', 'млинці'], ['pancakes', 'млинці']])
    assert.ok(top(q).some(t => t.includes(want)), `${q}: ${top(q).join(' | ')}`);
});
test('сирники — це не сирний бурек: певності немає, вирішить котик', () => { for (const q of ['сирники', 'сырники', 'курица', 'пельмені']) assert.ok((rank(docs, q)[0]?.m || 0) < SURE, q); });
test('не та розкладка', () => { assert.equal(relayout(',jho'), 'борщ'); assert.equal(relayout('зшяяф'), 'pizza'); });
test('нісенітниця нічого не знаходить', () => assert.equal(rank(docs, 'синхрофазотрон').length, 0));
test('схожість: закінчення так, інші короткі слова ні', () => { assert.ok(like(norm('куркою'), norm('курка')) > 0.7); assert.equal(like(norm('сир'), norm('сік')), 0); });
test('індекс повний і без російських літер', () => { assert.ok(x.meals.length > 700); for (const m of x.meals) assert.ok(m[1] && !/[ыэъё]/i.test(m[1]), m[1]); });
