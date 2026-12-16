import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';
import * as Q from '../src/questions.js';

test('питання не повторюються, поки не скінчаться всі', () => {
  const n = Q.QUESTIONS.length, d = new Date(2027, 0, 1), seen = new Set();
  assert.equal(new Set(Q.QUESTIONS).size, n);
  for (let i = 0; i < n; i++) { seen.add(Q.question(S.iso(d))); d.setDate(d.getDate() + 1); }
  assert.equal(seen.size, n);
});
test('питання звучать однаково для обох', () => { for (const q of Q.QUESTIONS) { assert.match(q, /\?$/); assert.doesNotMatch(q, /\bти (\S+ )?\S+(в|ла)\b|(^| )(сам|сама|радий|рада|готовий|готова) /); } });
test('чужа відповідь відкривається після своєї, питання дня не міняється', () => {
  const t = S.iso(); S.setMe('a');
  S.put('answer', { date: t, who: 'b', q: 'Старе питання?', text: 'так' }, Q.answerId(t, 'b'));
  assert.equal(Q.question(t), 'Старе питання?'); assert.equal(Q.open(t), false); assert.equal(Q.open('2020-01-01'), true);
  Q.reply(t, 'a', ' моя '); assert.equal(Q.open(t), true); assert.equal(Q.answer(t, 'a').text, 'моя'); assert.equal(Q.answer(t, 'a').q, 'Старе питання?');
});
