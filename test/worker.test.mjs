import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/index.js';
import { b64 } from '../server/webpush.js';

// Увесь шлях сервера: підписка в KV, розклад, читання бази, надсилання. Мережа підставна.
async function stand(prefs) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), phone = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const code = 'a'.repeat(24), kv = new Map([['auth', JSON.stringify({ id: 't', exp: Date.now() + 1e9 })]]), log = { push: 0, query: 0 }, one = {}, db = [];
  const env = { FB_PROJECT: 'p', ORIGINS: 'https://x.test', SITE: 'https://x.test/', VAPID_PUBLIC: 'K', VAPID_PRIVATE: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
    KV: { get: async (k, t) => { const v = kv.get(k) ?? null; return v && t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => kv.set(k, v), delete: async k => kv.delete(k), list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }) } };
  const doc = r => ({ fields: { json: { stringValue: JSON.stringify(r) } } });
  globalThis.fetch = async (u, o) => {
    u = String(u);
    if (u.includes('push.apple.com')) { log.push++; return new Response('', { status: 201 }); }
    if (u.endsWith('/records/home')) return Response.json(doc({ id: 'home', a: 'А', b: 'Б', cat: 'К' }));
    if (u.includes('/records/')) return Response.json(doc(db.find(r => u.endsWith('/' + r.id)) || one.r));
    log.query++; const hit = db.filter(r => o.body.includes(`/records/${r.type}-"`)); return Response.json(hit.length ? hit.map(r => ({ document: doc(r) })) : [{}]);
  };
  const ask = (path, b) => worker.fetch(new Request('https://w.test' + path, { method: 'POST', headers: { Origin: 'https://x.test' }, body: JSON.stringify({ code, ...b }) }), env);
  const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: b64(new Uint8Array(await crypto.subtle.exportKey('raw', phone.publicKey))), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } };
  assert.equal((await ask('/subscribe', { who: 'a', tz: 'Europe/Kyiv', prefs, sub })).status, 200);
  return { log, kv, db, event: async r => { one.r = r; return (await ask('/event', { id: r.id })).text(); }, tick: t => worker.scheduled({ scheduledTime: Date.parse(t) }, env) };
}
const run = async fn => { const real = globalThis.fetch; try { await fn(); } finally { globalThis.fetch = real; } };
test('розклад: надсилає хвилина в хвилину, зайвого з бази не читає', () => run(async () => {
  const s = await stand({ tasks: false, lunch: { time: '18:33' }, own: [{ id: 'q', text: 'Полити квіти', time: '10:07', days: [2] }] });
  await s.tick('2026-12-16T08:05:00Z'); assert.deepEqual(s.log, { push: 0, query: 2 });        // звірка раз на 5 хвилин, справи — раз на 6 годин
  await s.tick('2026-12-16T08:06:00Z'); assert.deepEqual(s.log, { push: 0, query: 2 });
  await s.tick('2026-12-16T08:07:00Z'); assert.deepEqual(s.log, { push: 1, query: 2 });        // 10:07 у Києві, середа
  await s.tick('2026-12-16T08:08:00Z'); await s.tick('2026-12-17T08:07:00Z'); assert.equal(s.log.push, 1);
  await s.tick('2026-12-16T16:33:07Z'); assert.deepEqual(s.log, { push: 2, query: 3 });        // обід о 18:33
}));
test('спільне нагадування: нове, змінене й видалене сервер знає одразу', () => run(async () => {
  const s = await stand({}), r = { id: 'remind-1', type: 'remind', text: 'Кіно', time: '20:33', date: '2026-12-16', days: [], on: true, upd: 1 };
  await s.tick('2026-12-16T18:30:00Z'); s.db.push(r); await s.event(r); await s.tick('2026-12-16T18:33:00Z'); assert.equal(s.log.push, 1);
  s.db[0] = { ...r, time: '20:37' }; await s.event(r); await s.tick('2026-12-16T18:36:00Z'); assert.equal(s.log.push, 1); await s.tick('2026-12-16T18:37:00Z'); assert.equal(s.log.push, 2);
  s.db[0] = { ...r, time: '20:39', del: true }; await s.event(r); await s.tick('2026-12-16T18:39:00Z'); assert.equal(s.log.push, 2);
}));
test('справа з часом: за 2 години, якщо її не зробили й не перенесли', () => run(async () => {
  const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), s = await stand({}), at = t => s.tick(new Date(Date.parse(`${day}T${t}:00Z`)).toISOString()), off = new Date(`${day}T12:00:00Z`).toLocaleString('en', { timeZone: 'Europe/Kyiv', hour: '2-digit', hourCycle: 'h23' }) - 12;
  const t = { id: 'task-1', type: 'task', title: 'Кіно', who: 'both', date: day, time: `${18 + off}:33`, upd: 1 }, before = s.log.push;
  s.db.push(t); await s.event(t); await at('16:32'); assert.equal(s.log.push, before); await at('16:33'); assert.equal(s.log.push, before + 1); await at('16:34'); assert.equal(s.log.push, before + 1);
  s.db[0] = { ...t, time: `${18 + off}:44` }; await s.event(s.db[0]); s.db[0] = { ...s.db[0], done: true }; await at('16:44'); assert.equal(s.log.push, before + 1);
}));
test('список телефонів: новий додається одразу, видалений не заважає', () => run(async () => {
  const s = await stand({ dinner: { time: '20:33' } }), key = [...s.kv.keys()].find(x => x.startsWith('sub:'));
  s.kv.set('index', '[]'); await s.tick('2026-12-16T18:33:00Z'); assert.equal(s.log.push, 0);
  await s.tick('2026-12-16T18:35:00Z'); assert.deepEqual(JSON.parse(s.kv.get('index')), [key]); await s.tick('2026-12-16T18:33:00Z'); assert.equal(s.log.push, 1);
  s.kv.delete(key); await s.tick('2026-12-16T18:33:00Z'); assert.equal(s.log.push, 1);
}));
test('розклад: стара підписка з «так/ні» працює далі', () => run(async () => {
  const s = await stand({}), k = [...s.kv.keys()].find(x => x.startsWith('sub:')), v = JSON.parse(s.kv.get(k));
  s.kv.set(k, JSON.stringify({ ...v, prefs: { feed: true, bowl: true, care: false, tasks: false, mood: true } }));
  await s.tick('2026-12-16T21:00:00Z'); assert.equal(s.log.push, 1);
}));
test('події: другій людині, раз на кожну зміну, з повагою до вимкненого', () => run(async () => {
  const s = await stand({ wish: false }), t = Date.now(), m = { id: 'mood-1-b', type: 'mood', who: 'b', level: 4, upd: t, at: t };
  await s.event(m); await s.event(m); assert.equal(s.log.push, 1);
  await s.event({ ...m, level: 2 }); await s.event({ ...m, level: 2, need: 'hug' }); assert.equal(s.log.push, 3);
  await s.event({ ...m, id: 'mood-1-a', who: 'a' }); await s.event({ id: 'wish-1', type: 'wish', by: 'b', owner: 'b', title: 'Т', upd: t, at: t }); assert.equal(s.log.push, 3);
}));

test('котик: своїм і запрошеним так, чужим ні; стерте запрошення родини не відмикає', () => run(async () => {
  const kv = new Map([['auth', JSON.stringify({ id: 't', exp: Date.now() + 1e9 })], ['ai-family', 'a'.repeat(24)]]), good = 'q'.repeat(16), homes = {}, invites = new Set([good]), c = x => x.repeat(24);
  const env = { FB_PROJECT: 'p', ORIGINS: 'https://x.test', KV: { get: async (k, t) => { const v = kv.get(k) ?? null; return v && t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => kv.set(k, v) } };
  globalThis.fetch = async u => {
    const [, fam] = String(u).match(/families\/(\w+)\/records\/home$/) || [], [, inv] = String(u).match(/invites\/(\w+)$/) || [];
    if (inv) return invites.has(inv) ? Response.json({ fields: {} }) : new Response('', { status: 404 });
    return fam in homes ? Response.json({ fields: { json: { stringValue: '{}' }, ...(homes[fam] && { pass: { stringValue: homes[fam] } }) } }) : new Response('', { status: 404 });
  };
  const hi = async code => (await worker.fetch(new Request('https://w.test/hello', { method: 'POST', headers: { Origin: 'https://x.test' }, body: JSON.stringify({ code }) }), env)).status;
  assert.equal(await hi(c('a')), 200); assert.equal(await hi(c('b')), 404);
  homes[c('c')] = ''; homes[c('d')] = 'z'.repeat(16); homes[c('e')] = '../x'; for (const x of 'cde') assert.equal(await hi(c(x)), 403);
  for (const x of 'fgh') { homes[c(x)] = good; assert.equal(await hi(c(x)), 200); }
  homes[c('i')] = good; assert.equal(await hi(c('i')), 403);                       // четверта за тим самим запрошенням
  invites.clear(); homes[c('f')] = ''; assert.equal(await hi(c('f')), 200);        // запрошення стерто, котик лишився
  assert.equal(await hi(c('i')), 403); assert.equal(kv.get('ai-family'), c('a'));
}));
