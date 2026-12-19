// Cloudflare Worker «family-push»: сповіщення й помічник для «Мурмяу».
// Зберігає лише підписки телефонів (KV). Записи читає з Firebase тоді, коли треба скласти повідомлення.
import { say, eventMessages, reminders, due, local, soon, timed, MEAL_GAP } from './messages.js';
import { MEALS, clean } from './prefs.js';
import { send, goodEndpoint } from './webpush.js';
import { ask, stranger } from './ai.js';
import { cook } from './cook.js';

const CODE = /^[a-z2-9]{24}$/;
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');

// Один анонімний вхід у Firebase на весь сервер, далі лише поновлюємо його.
async function token(env) {
  const saved = await env.KV.get('auth', 'json');
  if (saved && saved.exp > Date.now()) return saved.id;
  const call = async (url, opt) => { const r = await fetch(url + '?key=' + env.FB_KEY, { method: 'POST', ...opt }); if (!r.ok) throw new Error('auth ' + r.status); return r.json(); };
  let t;
  if (saved) try { const r = await call('https://securetoken.googleapis.com/v1/token', { body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: saved.refresh }) }); t = { id: r.id_token, refresh: r.refresh_token }; } catch { /* увійдемо заново */ }
  if (!t) { const r = await call('https://identitytoolkit.googleapis.com/v1/accounts:signUp', { headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' }); t = { id: r.idToken, refresh: r.refreshToken }; }
  await env.KV.put('auth', JSON.stringify({ ...t, exp: Date.now() + 50 * 60000 }));
  return t.id;
}
const decode = d => { try { return JSON.parse(d.fields.json.stringValue); } catch { return null; } };
const root = env => `projects/${env.FB_PROJECT}/databases/(default)/documents`;
async function doc(env, path) {
  const r = await fetch(`https://firestore.googleapis.com/v1/${root(env)}/${path}`, { headers: { Authorization: 'Bearer ' + await token(env) } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('firestore ' + r.status);
  return r.json();
}
async function record(env, code, id) { const d = await doc(env, `families/${code}/records/${encodeURIComponent(id)}`); return d && decode(d); }
// Чи є така родина і чи справжнє запрошення, за яким її створено
async function family(env, code) {
  const d = await doc(env, `families/${code}/records/home`); if (!d) return null;
  const pass = d.fields?.pass?.stringValue || '';
  return { invite: /^[a-z2-9]{16}$/.test(pass) && await doc(env, 'invites/' + pass) ? pass : '' };
}
// Назва запису починається з виду (task-, care-, feed-), тож читаємо лише потрібне.
async function range(env, code, from, to) {
  const ref = id => ({ referenceValue: `${root(env)}/families/${code}/records/${id}` }), f = (op, id) => ({ fieldFilter: { field: { fieldPath: '__name__' }, op, value: ref(id) } });
  const r = await fetch(`https://firestore.googleapis.com/v1/${root(env)}/families/${code}:runQuery`, { method: 'POST', headers: { Authorization: 'Bearer ' + await token(env) },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'records' }], where: { compositeFilter: { op: 'AND', filters: [f('GREATER_THAN_OR_EQUAL', from), f('LESS_THAN', to)] } } } }) });
  if (!r.ok) throw new Error('query ' + r.status);
  return (await r.json()).map(x => x.document && decode(x.document)).filter(Boolean);
}

async function subs(env, prefix) {
  const out = []; let cursor;
  do { const l = await env.KV.list({ prefix, cursor }); for (const k of l.keys) { const v = await env.KV.get(k.name, 'json'); if (v) out.push({ key: k.name, code: k.name.split(':')[1], ...v, prefs: clean(v.prefs) }); } cursor = l.list_complete ? null : l.cursor; } while (cursor);
  return out;
}
// Розклад перевіряємо щохвилини, а безкоштовні ліміти на перелік ключів KV (1000 на день) і читання бази (50 000) цього не дозволяють.
// Тому список телефонів і спільні нагадування лежать готовими в KV: змінюються одразу, а раз на 5 хвилин звіряються наново.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function phones(env, check) {
  const was = await env.KV.get('index', 'json');
  if (was && !check) return (await Promise.all(was.map(async key => { const v = await env.KV.get(key, 'json'); return v && { key, code: key.split(':')[1], ...v, prefs: clean(v.prefs) }; }))).filter(Boolean);
  const all = await subs(env, 'sub:'), keys = all.map(s => s.key).sort();
  if (!same(was, keys)) await env.KV.put('index', JSON.stringify(keys));
  return all;
}
async function reminds(env, code, check) {
  const key = 'remind:' + code, was = await env.KV.get(key, 'json');
  if (was && !check) return was;
  const now = (await range(env, code, 'remind-', 'remind.')).filter(r => !r.del);
  if (!same(was, now)) await env.KV.put(key, JSON.stringify(now));
  return now;
}
// Справи з часом, які ще попереду. Справ буває багато, тож усі читаємо лише після змін і раз на 6 годин.
async function plans(env, code, check) {
  const key = 'plans:' + code, was = await env.KV.get(key, 'json');
  if (was && !check) return was;
  const from = new Date(Date.now() - 864e5).toISOString().slice(0, 10), now = (await range(env, code, 'task-', 'task.')).filter(t => timed(t, from)).map(({ id, type, title, who, date, time }) => ({ id, type, title, who, date, time }));
  if (!same(was, now)) await env.KV.put(key, JSON.stringify(now));
  return now;
}
async function push(env, s, { title, body, tab, kind, tag = kind }) {
  const r = await send(s.sub, { title, body, tab, tag }, env);
  if (r.status === 404 || r.status === 410) await env.KV.delete(s.key);   // застосунок видалили або сповіщення вимкнули
  else if (!r.ok) console.log('push', r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

async function handle(path, b, env) {
  if (!CODE.test(b.code || '')) return [400, 'bad_code'];
  const who = () => family(env, b.code);
  if (path === '/ask') return ask(b, env, who);
  if (path === '/cook') return cook(b, env, who);
  if (path === '/hello') return await env.KV.get('ai-family') ? await stranger(b, env, who) || [200, 'ok'] : [200, 'skip'];
  if (path === '/event') {
    if (typeof b.id !== 'string' || !/^[\w-]{1,80}$/.test(b.id)) return [400, 'bad_id'];
    const to = await subs(env, `sub:${b.code}:`);
    if (!to.length) return [200, 'nobody'];
    if (b.id.startsWith('remind-')) { await reminds(env, b.code, true); return [200, 'ok']; }
    if (b.id.startsWith('task-')) { await plans(env, b.code, true); return [200, 'ok']; }
    const [r, home] = await Promise.all([record(env, b.code, b.id), record(env, b.code, 'home')]);
    // Для кожного телефона свій час і свої слова, але кожна подія йде людині лише раз
    const plan = to.flatMap(s => eventMessages(r, home, s.who, s.tz, undefined, s.prefs.lang).map(m => ({ s, m, seen: `sent:${b.code}:${m.key}` })));
    const keys = [...new Set(plan.map(x => x.seen))], fresh = new Set();
    for (const k of keys) if (!await env.KV.get(k)) { fresh.add(k); await env.KV.put(k, '1', { expirationTtl: 86400 }); }
    const go = plan.filter(x => fresh.has(x.seen) && x.s.prefs[x.m.kind].on);
    if (!go.length) return [200, 'skip'];
    await Promise.allSettled(go.map(x => push(env, x.s, x.m)));
    return [200, 'sent'];
  }
  const endpoint = b.sub?.endpoint || b.endpoint;
  if (!goodEndpoint(endpoint)) return [400, 'bad_endpoint'];
  const key = `sub:${b.code}:${await hash(endpoint)}`;
  if (path === '/unsubscribe') { await env.KV.delete(key); return [200, 'ok']; }
  if (path === '/test') { const s = await env.KV.get(key, 'json'); const L = say(s?.prefs?.lang); return s && await push(env, { ...s, key }, { title: L.app, body: L.test, tab: 'today', kind: 'test' }) ? [200, 'sent'] : [502, 'failed']; }
  if (path === '/subscribe') {
    const k = b.sub.keys || {};
    if (!['a', 'b'].includes(b.who) || !/^[\w-]{80,100}$/.test(k.p256dh || '') || !/^[\w-]{16,40}$/.test(k.auth || '')) return [400, 'bad_sub'];
    try { local(Date.now(), b.tz); } catch { return [400, 'bad_tz']; }
    if (!await record(env, b.code, 'home')) return [404, 'no_family'];
    await env.KV.put(key, JSON.stringify({ who: b.who, tz: b.tz, prefs: clean(b.prefs), sub: { endpoint, keys: { p256dh: k.p256dh, auth: k.auth } } }));
    const index = await env.KV.get('index', 'json'); if (index && !index.includes(key)) await env.KV.put('index', JSON.stringify([...index, key].sort()));
    return [200, 'ok'];
  }
  return [404, 'not_found'];
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '', ok = env.ORIGINS.split(',').includes(origin);
    const headers = { 'Access-Control-Allow-Origin': ok ? origin : 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
    if (!ok) return new Response('forbidden', { status: 403, headers });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return new Response('method', { status: 405, headers });
    const path = new URL(req.url).pathname;
    let b; try { const t = await req.text(); if (t.length > 4000 && path !== '/ask') throw 0; if (t.length > 9e6) return new Response('big', { status: 413, headers }); b = JSON.parse(t); if (!b || typeof b !== 'object') throw 0; } catch { return new Response('bad_json', { status: 400, headers }); }
    try { const [status, out, type] = await handle(path, b, env); return new Response(out, { status, headers: type ? { ...headers, 'Content-Type': type } : headers }); }
    catch (e) { console.log(String(e)); return new Response('error', { status: 500, headers }); }
  },
  async scheduled(event, env) {
    const now = event.scheduledTime, byCode = {}, minute = new Date(now).getUTCMinutes(), check = minute % 5 === 0;
    for (const s of await phones(env, check)) { const t = local(now, s.tz); (byCode[s.code] ||= []).push({ ...s, t, kinds: due(s.prefs, t) }); }
    for (const [code, list] of Object.entries(byCode)) try {
      // Решту бази читаємо лише тоді, коли вона комусь зараз потрібна
      const need = new Set(list.flatMap(s => s.kinds)), get = (ks, from, to) => (ks.some(k => need.has(k)) ? range(env, code, from, to) : []);
      const [home, ...parts] = await Promise.all([need.size ? record(env, code, 'home') : {}, reminds(env, code, check), get(['tasks'], 'task-', 'task.'), get(['care'], 'care-', 'care.'), get(['dates'], 'date-', 'date.'), get(MEALS, 'feed-' + (now - MEAL_GAP).toString(36), 'feed.')]);
      if (!home) continue;
      for (const s of list) for (const m of reminders(parts.flat(), home, s.who, s.t, s.tz, s.prefs, now)) await push(env, s, m).catch(e => console.log(String(e)));
      const ahead = await plans(env, code, minute === 0 && new Date(now).getUTCHours() % 6 === 0);
      for (const s of list) for (const m of soon(ahead, s.who, s.t, s.prefs)) {
        if (soon([await record(env, code, m.tag)], s.who, s.t, s.prefs).length) await push(env, s, m).catch(e => console.log(String(e)));      // чи не зробили й не перенесли щойно
      }
    } catch (e) { console.log(String(e)); }
  },
};
