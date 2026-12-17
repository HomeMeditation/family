import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, GAP, live, nextAct, nextWait } from '../src/cat-life.js';

test('котик: вушко найчастіше, позіхання найрідше, великі рухи не повторюються поспіль', () => {
  const n = {}; let last;
  for (let i = 0; i < 4000; i++) { const a = nextAct(last); if (a !== 'ear') assert.notEqual(a, last); n[a] = (n[a] || 0) + 1; last = a; }
  assert.deepEqual(Object.keys(n).sort(), Object.keys(ACTS).sort());
  assert.ok(n.ear > n.peek && n.peek > n.look && n.look > n.yawn);
  assert.equal(nextWait(() => 0), GAP[0]); assert.equal(nextWait(() => 1), GAP[1]);
});

test('котик: вітається, засинає, а після зупинки більше не рухається', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const poses = []; let hi = 0;
  const stop = live(p => poses.push(p), { hello: true, onHello: () => hi++ });
  t.mock.timers.tick(899); assert.deepEqual(poses, []);
  t.mock.timers.tick(1); t.mock.timers.tick(1900); t.mock.timers.tick(650); t.mock.timers.tick(1700);
  assert.deepEqual(poses, ['look', '', 'look', '']); assert.equal(hi, 1);
  stop(); const n = poses.length; t.mock.timers.tick(60000); assert.equal(poses.length, n);
});
