import test from 'node:test';
import assert from 'node:assert/strict';
import { longDay, resolve } from '../src/theme.js';
test('вигляд змінюється за годинником, ручний вибір сильніший', () => {
  assert.deepEqual([6, 7, 18, 19, 23, 0].map(h => resolve('auto', h)), ['night', 'day', 'day', 'night', 'night', 'night']);
  assert.equal(resolve('day', 23), 'day'); assert.deepEqual([0, 6, 7, 23].map(h => resolve('auto', h, true)), ['night', 'night', 'day', 'day']);
  assert.ok(longDay(new Date(2026, 11, 16, 23, 59))); assert.ok(!longDay(new Date(2026, 11, 17, 0, 0))); assert.equal(resolve('night', 12), 'night');
});
