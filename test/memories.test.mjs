import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/store.js';
import * as P from '../src/pics.js';

test('спогади: цей день і минулі роки', () => {
  S.put('memory', { date: '2025-12-16', text: 'рік' }); S.put('memory', { date: '2023-12-16', text: 'три' }); S.put('memory', { date: '2026-12-16', text: 'нині' }); S.put('memory', { date: '2025-12-15', text: 'інший' });
  assert.deepEqual(S.yearsAgo('2026-12-16').map(m => m.text), ['рік', 'три']);
  assert.deepEqual(S.memories('2026-12-16').map(m => m.text), ['нині']);
});
test('фото не потрапляє у список записів, а без самого фото не відправляється', async () => {
  const [p, t] = await P.absorb([{ id: 'pic-1', type: 'pic', upd: 1, src: 'data:x' }, { id: 'task-1', type: 'task', upd: 1, src: 'лишається' }]);
  assert.deepEqual(p, { id: 'pic-1', type: 'pic', upd: 1 }); assert.equal(t.src, 'лишається');
  assert.equal(await P.whole(p), null); assert.deepEqual(await P.whole({ ...p, del: true }), { ...p, del: true }); assert.equal(await P.whole(t), t);
});
