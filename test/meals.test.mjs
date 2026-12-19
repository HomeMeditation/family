import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => (url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(new URL(url), 'utf8') } : next(url, ctx)) });
const M = await import('../src/meals.js');

test('під швидкими кнопками немає мʼяса, і жодна не порожня', async () => {
  assert.ok(!M.CATS.some(([c]) => ['Chicken', 'Beef', 'Pork', 'Lamb', 'Goat'].includes(c)));
  for (const [c] of M.CATS) {
    const list = await M.byCat(c);
    if (process.env.SHOW) console.log(c, list.length, list.map(d => d.en).join('; '));
    assert.ok(list.length + (M.CLASSIC[c]?.length || 0) >= 8, c);
    assert.ok(!list.some(d => ['Chicken', 'Beef', 'Pork', 'Lamb', 'Goat'].includes(d.cat)), c + ': ' + list.filter(d => ['Chicken', 'Beef', 'Pork', 'Lamb', 'Goat'].includes(d.cat)).map(d => d.en));
    assert.ok(!list.some(d => d.has.some(i => /^(chicken|beef stock|bacon|lard|.*pork|.*sausages?)$/i.test(i))), c);
    assert.ok(!list.some(d => d.area === 'Russian'), c);
  }
});
test('мʼясні страви лишаються в пошуку', async () => { assert.ok((await M.find('beef stroganoff')).list.length); assert.ok((await M.find('курка')).list.some(d => d.cat === 'Chicken')); });
const S = await import('../src/store.js'), A = await import('../src/avoid.js'), srv = await import('../server/avoid.js');
const { request } = await import('../server/ai.js'), { dishRequest } = await import('../server/cook.js');
test('«Чого не їмо»: без обмежень пошук показує все, з обмеженнями ховає', async () => {
  S.put('home', { a: 'Тест А', b: 'Тест Б', cat: '' }, 'home');
  const all = await M.find('beef'); assert.ok(all.list.length && !all.hid); assert.equal(A.summary(), '');
  A.set({ codes: ['beef'], other: '' });
  const no = await M.find('beef'); assert.ok(no.hid && no.ok); assert.ok(!no.list.some(d => d.cat === 'Beef')); assert.ok((await M.find('курка')).list.some(d => d.cat === 'Chicken'));
  A.set({ codes: ['fish', 'eggs', 'dairy', 'nuts', 'meat', 'beef'], other: 'гриби' });
  assert.deepEqual(A.get().codes, ['meat', 'fish', 'eggs', 'dairy', 'nuts']); assert.ok(!M.cats().some(c => c[0] === 'Seafood'));
  const { docs } = await M.load(), left = docs.filter(d => !A.bans(A.get(), d));
  assert.ok(left.length > 60, String(left.length));
  assert.ok(!left.some(d => d.has.some(i => /^(eggs?|milk|butter|.*salmon.*|almonds|.*mushrooms|honeycomb beef)$/i.test(i))));
  assert.ok(left.some(d => d.has.includes('coconut milk')) && left.some(d => d.has.includes('chickpeas')));
  A.set({ codes: [], other: 'coriander' }); assert.ok((await M.find('curry')).hid);
  A.set({ codes: [], other: '' }); assert.ok(!(await M.find('beef')).hid); assert.equal(S.get('home').a, 'Тест А');
});
test('обмеження доходять до котика лише коли вони є', () => {
  const ask = [{ type: 'user_input', content: [{ type: 'text', text: 'Hi' }] }], a = { codes: ['beef', 'bad'], other: 'гриби "x"' };
  assert.equal(request(ask, 'm', 'f', false, 'uk', { codes: [], other: ' ' }).system_instruction, request(ask, 'm', 'f', false, 'uk').system_instruction);
  assert.match(request(ask, 'm', 'f', false, 'uk', a).system_instruction, /Родина не їсть: яловичина й телятина, ще .*"гриби x"\./); assert.match(request(ask, 'm', 'f', false, 'en', a).system_instruction, /does not eat: beef and veal/);
  assert.match(dishRequest('борщ', 'm', 'uk', a).system_instruction, /must not contain/); assert.equal(dishRequest('борщ', 'm', 'uk', null).system_instruction, dishRequest('борщ', 'm', 'uk').system_instruction);
  assert.equal(srv.avoidKey({}), ''); assert.equal(srv.avoidKey({ codes: 'x', other: 5 }), '');
});
