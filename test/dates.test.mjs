import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';

const r = { title: 'x', date: '2026-03-10', yearly: true, year: 2019 };
test('щорічна дата: наступний раз і роки', () => {
  assert.equal(S.nextOf(r, '2026-03-10'), '2026-03-10'); assert.equal(S.nextOf(r, '2026-03-11'), '2027-03-10'); assert.equal(S.nextOf(r, '2026-12-31'), '2027-03-10');
  assert.equal(S.yearsOn(r, '2027-03-10'), 8); assert.equal(S.yearsOn({ ...r, year: 0 }, '2026-03-10'), 0); assert.equal(S.yearsOn({ ...r, year: 0, date: '2019-03-10' }, '2026-03-10'), 7);
  assert.ok(S.isOn(r, '2031-03-10')); assert.ok(!S.isOn(r, '2031-03-11'));
});
test('29 лютого у звичайний рік святкуємо 28-го', () => { const f = { date: '2028-02-29', yearly: true }; assert.equal(S.nextOf(f, '2027-01-01'), '2027-02-28'); assert.equal(S.nextOf(f, '2028-01-01'), '2028-02-29'); assert.ok(S.isOn(f, '2027-02-28')); });
test('скільки разом: повні роки на сьогодні, а не ті, що будуть', () => {
  const a = { title: 'Наша річниця', date: '2027-03-10', yearly: true, year: 2019 };
  assert.equal(S.passed(a, '2026-12-16'), 'Разом 7 років'); assert.equal(S.passed(a, '2027-03-10'), 'Разом 8 років'); assert.equal(S.passed(a, '2019-12-16'), 'Разом 9 місяців');
  assert.equal(S.passed({ ...a, title: 'День народження', year: 2004 }, '2026-12-16'), 'Зараз 22 роки'); assert.equal(S.passed({ ...a, title: 'Переїзд', year: 2025 }, '2026-12-16'), 'Минуло 1 рік');
  assert.equal(S.passed({ ...a, year: 0 }, '2026-12-16'), ''); assert.equal(S.passed({ ...a, yearly: false }, '2027-12-16'), '');
});
test('разова дата: лише свій день, минулі в кінці списку', () => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return S.iso(d); };
  S.put('date', { title: 'була', date: day(-3), yearly: false }); S.put('date', { title: 'пізніше', date: day(9), yearly: false }); S.put('date', { title: 'скоро', date: day(2), yearly: false });
  assert.deepEqual(S.dates().map(x => x.r.title), ['скоро', 'пізніше', 'була']);
  assert.equal(S.inDays(day(2)), 'Через 2 дні'); assert.equal(S.inDays(day(9)), 'Через 9 днів'); assert.equal(S.inDays(day(21)), 'Через 21 день'); assert.equal(S.inDays(day(1)), 'Завтра');
  assert.equal(S.plural(5, 'рік', 'роки', 'років'), '5 років'); assert.equal(S.plural(22, 'рік', 'роки', 'років'), '22 роки');
});
test('під датою видно, через скільки святкування', () => {
  const t = new Date(), on = n => S.iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n)), say = (title, n) => S.untilDay({ title, date: on(n), yearly: true }, on(n));
  assert.match(say('День народження', 5), /^Святкування через 5 днів, \d/); assert.match(say('Наша річниця', 1), /^Святкування завтра, \d/); assert.equal(say('День котика', 0), 'Святкування сьогодні');
  assert.match(say('Візит до лікаря', 3), /^Через 3 дні, \d/); assert.match(say('Річниця смерті', 3), /^Через 3 дні/);
});
