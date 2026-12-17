import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, GAP, helloAct, live, nextAct, nextWait, timeOf } from '../src/cat-life.js';
import * as S from '../src/store.js';

const count = time => { const n = {}; let last; for (let i = 0; i < 6000; i++) { const a = nextAct(time, last); assert.ok(ACTS[a]); if (!['ear', 'tail'].includes(a)) assert.notEqual(a, last); n[a] = (n[a] || 0) + 1; last = a; } return n; };
const dreams = n => n.fish + n.heart + n.yarn;
test('котик: поведінка за часом доби', () => {
  assert.deepEqual([5, 6, 10, 11, 21, 22, 0].map(timeOf), ['night', 'morning', 'morning', 'day', 'day', 'night', 'night']);
  const m = count('morning'), d = count('day'), n = count('night');
  assert.ok(m.yawn > d.yawn && d.yawn > n.yawn); assert.ok(d.look > dreams(d)); assert.equal(n.look, undefined); assert.ok(dreams(n) > dreams(d));
  assert.equal(m.joy || d.joy || n.joy, undefined);      // радіє лише з приводу
  assert.equal(nextWait('day', () => 0), GAP.day[0]); assert.ok(nextWait('night', () => 0) > GAP.day[0]);
  assert.equal(helloAct('night'), 'peek'); assert.equal(helloAct('day'), 'look');
});

test('котик: вітається, засинає, а після зупинки більше не рухається', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const poses = []; let hi = 0;
  const stop = live(p => poses.push(p), { first: 'look', onFirst: () => hi++, time: () => 'day' });
  t.mock.timers.tick(899); assert.deepEqual(poses, []);
  t.mock.timers.tick(1); for (const [, ms] of ACTS.look) t.mock.timers.tick(ms);
  assert.deepEqual(poses, ['look', '', 'look', '']); assert.equal(hi, 1);
  stop(); const n = poses.length; t.mock.timers.tick(60000); assert.equal(poses.length, n);
});

test('усі справи на сьогодні: радіємо, лише коли сьогодні щось зроблено й нічого не лишилося', () => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return S.iso(d); }, done = { done: true, doneAt: Date.now() };
  assert.equal(S.dayDone(), false);
  const a = S.put('task', { title: 'сьогодні', date: day(0), done: false }), late = S.put('task', { title: 'вчорашня', date: day(-1), done: false });
  S.put('task', { title: 'завтра', date: day(1), done: false }); S.put('task', { title: 'колись', date: '', done: false });
  S.patch(a, done); assert.equal(S.dayDone(), false);
  S.patch(late, done); assert.equal(S.dayDone(), true);
  S.put('task', { title: 'ідея на сьогодні', kind: 'us', date: day(0), done: false }); assert.equal(S.dayDone(), false);
});
