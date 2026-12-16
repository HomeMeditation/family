import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';

test('злиття: новіший запис перемагає, видалення не воскресає', () => {
  const id = S.put('task', { title: 'a' });
  const old = { ...S.get(id) };
  S.patch(id, { title: 'b' });
  assert.equal(S.merge({ [id]: { ...old, upd: old.upd - 10, title: 'стара' } }), 0);
  assert.equal(S.get(id).title, 'b');
  S.merge([{ ...old, title: 'c', upd: Date.now() + 1000 }]);
  assert.equal(S.get(id).title, 'c');
  S.merge([{ ...old, del: true, upd: Date.now() + 2000 }]);
  assert.equal(S.get(id), null);
  assert.equal(S.merge([null, {}, { id: 'x' }]), 0);
});
test('покупки не дублюються', () => {
  assert.equal(S.addShop(['Молоко', 'молоко ', '', 'Хліб']), 2);
  assert.equal(S.addShop(['Хліб']), 0);
});
test('місяці: 31 січня + 1 = кінець лютого', () => {
  assert.equal(S.addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(S.addMonths('2026-12-16', 3), '2027-03-16');
});
test('бронь видно лише тому, хто дарує', () => {
  assert.equal(S.canSeeReserve({ owner: 'a' }, 'a'), false);
  assert.equal(S.canSeeReserve({ owner: 'a' }, 'b'), true);
  assert.equal(S.canSeeReserve({ owner: 'both' }, 'b'), false);
});
