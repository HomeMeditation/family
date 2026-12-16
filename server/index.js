// Cloudflare Worker «family-push»: сповіщення й помічник для «Дому».
// Зберігає лише підписки телефонів (KV). Записи читає з Firebase тоді, коли треба скласти повідомлення.
import { eventMessage, reminders, local, KINDS } from './messages.js';
import { send, goodEndpoint } from './webpush.js';
import { ask } from './ai.js';
import { cook } from './cook.js';
import { advise } from './advise.js';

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
async function record(env, code, id) {
  const r = await fetch(`https://firestore.googleapis.com/v1/${root(env)}/families/${code}/records/${encodeURIComponent(id)}`, { headers: { Authorization: 'Bearer ' + await token(env) } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('firestore ' + r.status);
  return decode(await r.json());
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
  do { const l = await env.KV.list({ prefix, cursor }); for (const k of l.keys) { const v = await env.KV.get(k.name, 'json'); if (v) out.push({ key: k.name, code: k.name.split(':')[1], ...v }); } cursor = l.list_complete ? null : l.cursor; } while (cursor);
  return out;
}
async function push(env, s, { title, body, tab, kind }) {
  const r = await send(s.sub, { title, body, tab, tag: kind }, env);
  if (r.status === 404 || r.status === 410) await env.KV.delete(s.key);   // застосунок видалили або сповіщення вимкнули
  else if (!r.ok) console.log('push', r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

async function handle(path, b, env) {
  if (!CODE.test(b.code || '')) return [400, 'bad_code'];
  if (path === '/ask') return ask(b, env, () => record(env, b.code, 'home'));
  if (path === '/cook') return cook(b, env, () => record(env, b.code, 'home'));
  if (path === '/advise') return advise(b, env, () => record(env, b.code, 'home'));
  if (path === '/event') {
    if (typeof b.id !== 'string' || !/^[\w-]{1,80}$/.test(b.id)) return [400, 'bad_id'];
    const to = await subs(env, `sub:${b.code}:`);
    if (!to.length) return [200, 'nobody'];
    const [r, home] = await Promise.all([record(env, b.code, b.id), record(env, b.code, 'home')]);
    const any = eventMessage(r, home, 'UTC');
    if (!any) return [200, 'skip'];
    const seen = `sent:${b.code}:${any.key}`;
    if (await env.KV.get(seen)) return [200, 'already'];
    await env.KV.put(seen, '1', { expirationTtl: 86400 });
    await Promise.allSettled(to.filter(s => s.who !== any.from && s.prefs[any.kind]).map(s => push(env, s, eventMessage(r, home, s.tz))));
    return [200, 'sent'];
  }
  const endpoint = b.sub?.endpoint || b.endpoint;
  if (!goodEndpoint(endpoint)) return [400, 'bad_endpoint'];
  const key = `sub:${b.code}:${await hash(endpoint)}`;
  if (path === '/unsubscribe') { await env.KV.delete(key); return [200, 'ok']; }
  if (path === '/test') { const s = await env.KV.get(key, 'json'); return s && await push(env, { ...s, key }, { title: 'Дім', body: 'Сповіщення працюють', tab: 'today', kind: 'test' }) ? [200, 'sent'] : [502, 'failed']; }
  if (path === '/subscribe') {
    const k = b.sub.keys || {};
    if (!['a', 'b'].includes(b.who) || !/^[\w-]{80,100}$/.test(k.p256dh || '') || !/^[\w-]{16,40}$/.test(k.auth || '')) return [400, 'bad_sub'];
    try { local(Date.now(), b.tz); } catch { return [400, 'bad_tz']; }
    if (!await record(env, b.code, 'home')) return [404, 'no_family'];
    await env.KV.put(key, JSON.stringify({ who: b.who, tz: b.tz, prefs: Object.fromEntries(KINDS.map(x => [x, b.prefs?.[x] !== false])), sub: { endpoint, keys: { p256dh: k.p256dh, auth: k.auth } } }));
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
    let b; try { const t = await req.text(); if (t.length > (path === '/advise' ? 16000 : 4000) && path !== '/ask') throw 0; if (t.length > 9e6) return new Response('big', { status: 413, headers }); b = JSON.parse(t); if (!b || typeof b !== 'object') throw 0; } catch { return new Response('bad_json', { status: 400, headers }); }
    try { const [status, out, type] = await handle(path, b, env); return new Response(out, { status, headers: type ? { ...headers, 'Content-Type': type } : headers }); }
    catch (e) { console.log(String(e)); return new Response('error', { status: 500, headers }); }
  },
  async scheduled(event, env) {
    const now = event.scheduledTime, byCode = {};
    for (const s of await subs(env, 'sub:')) { const t = local(now, s.tz); if (t.hour === 9 || t.hour === 20) (byCode[s.code] ||= []).push({ ...s, t }); }
    for (const [code, list] of Object.entries(byCode)) try {
      const since = 'feed-' + (now - 36 * 3600e3).toString(36);
      const [home, ...parts] = await Promise.all([record(env, code, 'home'), range(env, code, 'task-', 'task.'), range(env, code, 'care-', 'care.'), range(env, code, since, 'feed.')]);
      if (!home) continue;
      for (const s of list) for (const m of reminders(parts.flat(), home, s.who, s.t, s.tz)) if (s.prefs[m.kind]) await push(env, s, m);
    } catch (e) { console.log(String(e)); }
  },
};
