import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from '../src/theme.js';
test('вигляд змінюється за годинником, ручний вибір сильніший', () => {
  assert.deepEqual([6, 7, 18, 19, 23, 0].map(h => resolve('auto', h)), ['night', 'day', 'day', 'night', 'night', 'night']);
  assert.equal(resolve('day', 23), 'day'); assert.equal(resolve('night', 12), 'night');
});
