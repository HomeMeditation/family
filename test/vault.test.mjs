import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanKey, derive, prettyKey, seal, strip, unseal } from '../src/vault.js';
import { cleanCode } from '../src/sync.js';

const A = 'abcd2345efgh6789jkmn', B = 'abcd2345efgh6789jkmp';
test('розмови: читає лише власник ключа', async () => {
  const a = await derive(A), b = await derive(B), chat = { id: 'x', list: [{ text: 'подарунок для Н. '.repeat(2000) }] };
  const s = await seal(a.aes, 'x', chat);
  assert.deepEqual(await unseal((await derive(A)).aes, 'x', s), chat);
  assert.equal(await unseal(b.aes, 'x', s), null); assert.equal(await unseal(a.aes, 'y', s), null);
  assert.ok(!Buffer.from(s, 'base64').toString().includes('подарунок')); assert.notEqual(s, await seal(a.aes, 'x', chat));
  // адреса підходить правилам бази, не збігається з іншою й не видає ключа
  assert.match(a.id, /^[a-z2-9]{24}$/); assert.notEqual(a.id, b.id); assert.ok(!a.id.includes(A.slice(0, 6)));
});
test('ключ розмов не плутається із сімейним кодом, зображення не йдуть у хмару', () => {
  assert.equal(cleanKey(prettyKey(A).toUpperCase()), A); assert.equal(cleanKey('a'.repeat(24)), null); assert.equal(cleanCode(A), null);
  assert.deepEqual(strip([{ id: 1, img: 'data:', text: 'a' }, { id: 2, text: 'b' }]), [{ id: 1, text: 'a', lost: true }, { id: 2, text: 'b' }]);
});
