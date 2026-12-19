import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';
import * as Y from '../src/sync.js';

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
test('історія: за днями, новіші спершу; сьогоднішнє ще у списку', () => {
  const at = (n, h) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return +d; }, x = [{ t: 1, at: at(-1, 8) }, { t: 2, at: at(0, 1) }, { t: 3, at: at(-1, 20) }];
  assert.deepEqual(S.byDay(x, i => i.at).map(([d, l]) => [S.daysTo(d), l.map(i => i.t)]), [[0, [2]], [-1, [3, 1]]]);
  assert.ok(S.justDone({ done: true, doneAt: at(0, 1) })); assert.ok(!S.justDone({ done: true, doneAt: at(-1, 8) })); assert.ok(!S.justDone({ done: true, doneAt: at(0, 1), off: true })); assert.ok(!S.justDone({ done: false, doneAt: at(0, 1) }));
  S.addShop(['Сир']); const id = S.list('shop').find(i => i.title === 'Сир').id; S.patch(id, { done: true, doneAt: Date.now() }); assert.equal(S.addShop(['Сир']), 1);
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
test('черга: своє чекає відправлення, чуже ні', () => {
  const id = S.put('task', { title: 'x' });
  assert.ok(S.dirty().includes(id));
  S.clean(id, S.get(id).upd - 1); assert.ok(S.dirty().includes(id), 'змінене під час відправлення лишається в черзі');
  S.clean(id, S.get(id).upd); assert.ok(!S.dirty().includes(id));
  S.merge([{ id: 'r', type: 'task', upd: 1 }]); assert.ok(!S.dirty().includes('r'));
  S.merge([{ id: 'f', type: 'task', upd: 1 }], true); assert.ok(S.dirty().includes('f'));
});
test('сімейний код', () => {
  const c = Y.newCode();
  assert.equal(Y.cleanCode(' ' + Y.prettyCode(c).toUpperCase() + '\n'), c);
  assert.equal(Y.cleanCode('abc'), null);
});
test('старі назви записів оновлюються один раз', () => {
  S.merge([{ id: 'old1', type: 'task', title: 'Стара', upd: 5, at: 5, by: 'a' }]);
  S.upgrade(); S.upgrade();
  assert.equal(S.get('old1'), null);
  assert.equal(S.list('task').filter(t => t.title === 'Стара').length, 1);
  assert.equal(S.get('task-old1').at, 5);
  assert.match(S.put('feed', {}), /^feed-/);
});

test('власник телефону перший, підписи за вибором «Він/Вона»', () => {
  S.put('home', { a: 'А', b: 'Б', cat: 'К' }, 'home');
  S.setMe('b'); assert.deepEqual(S.pair(), ['b', 'a']);
  assert.equal(S.roleOf('b'), 'Твоє імʼя');
  S.setForm('f'); assert.equal(S.roleOf('b'), 'Дівчинка'); assert.equal(S.roleOf('a'), 'Хлопчик');
  S.setMe('a'); assert.equal(S.getMe(), 'b'); assert.ok(S.isSure());      // вибір остаточний, доки не приєднаємося до сімʼї наново
  const keep = Object.values(S.all()); S.replaceAll(keep); assert.ok(!S.isSure());
  S.setMe('a'); assert.deepEqual(S.pair(), ['a', 'b']); assert.equal(S.roleOf('a'), 'Хлопчик');
});
test('покупка з фото: видалення, повернення й купити знову', () => {
  S.put('pic', {}, 'pic-x'); const id = S.put('shop', { title: 'Чай', done: false, note: 'зелений', link: '', pic: 'pic-x' });
  S.removeAll([id]); assert.ok(S.all()['pic-x'].del); S.bringBack([id]); assert.equal(S.get(id).note, 'зелений'); assert.ok(!S.all()['pic-x'].del);
  S.patch(id, { done: true, doneAt: Date.now() }); S.shopAgain(S.get(id)); S.shopAgain(S.get(id));
  const again = S.list('shop').filter(x => x.title === 'Чай' && !x.done); assert.equal(again.length, 1); assert.equal(again[0].pic, 'pic-x');
  S.removeAll([again[0].id]); assert.ok(!S.all()['pic-x'].del, 'фото ще потрібне купленому');
});
