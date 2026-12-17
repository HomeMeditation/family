// Розмови з помічником у хмарі, зашифровані на телефоні (AES-GCM).
// Особистий ключ є лише в його власника. З нього виводяться дві незалежні речі: адреса сховища й ключ шифрування.
// Сховище — окрема «сім'я» в базі, тож ні друга половинка, ні власник бази не прочитають розмов і не побачать, чиї вони.
// Зображення лишаються на телефоні: вони завеликі для бази.
import * as AI from './ai.js';
import * as T from './theme.js';
import { connect, getCode, newCode } from './sync.js';

const ls = globalThis.localStorage, KEY = 'family-key', CURSOR = 'family-key-cursor', LOOK = 'family-key-look', KEPT = 'family-key-kept';
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789', enc = new TextEncoder(), dec = new TextDecoder();
// 20 знаків, а не 24, щоб особистий ключ не можна було сплутати із сімейним кодом
export const cleanKey = t => { const c = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return /^[a-z2-9]{20}$/.test(c) ? c : null; };
export const prettyKey = k => k.match(/.{4}/g).join('-');
export const key = () => { let k = ls.getItem(KEY); if (!k) { k = newCode().slice(0, 20); ls.setItem(KEY, k); } return k; };
export const kept = () => !!ls.getItem(KEPT);
export const setKept = () => ls.setItem(KEPT, '1');

export async function derive(k) {
  const base = await crypto.subtle.importKey('raw', enc.encode(k), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const p = info => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('dim-vault-1'), info: enc.encode(info) });
  const id = [...new Uint8Array(await crypto.subtle.deriveBits(p('address'), base, 192))].map(n => ABC[n % 32]).join('');
  return { id, aes: await crypto.subtle.deriveKey(p('content'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
// name входить у перевірку, тож запис не можна непомітно підмінити іншим
export async function seal(aes, name, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, aes, enc.encode(JSON.stringify(data))));
  const all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return b64(all);
}
export async function unseal(aes, name, text) {
  try { const u = Uint8Array.from(atob(text), c => c.charCodeAt(0)); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(name) }, aes, u.subarray(12)))); } catch { return null; }
}
export const strip = list => list.map(({ img, ...m }) => (img ? { ...m, lost: true } : m));

let onIndex = () => {}, busy = null, again = false, timer, vault;
export const watch = f => { onIndex = f; };
const limit = p => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 20000); p.then(ok, no).finally(() => clearTimeout(t)); });
const space = async () => { const k = key(); return vault?.k === k ? vault : (vault = { k, ...await derive(k) }); };
const take = async (v, docs) => { for (const d of docs) { const x = await unseal(v.aes, d.id, d.data().json); if (x && d.id === 'look') continue; if (x) await AI.remote(x); } };

async function pass() {
  const v = await space(), { F, db } = await limit(connect()), col = F.collection(db, 'families', v.id, 'records');
  const write = async (id, upd, data, more) => limit(F.setDoc(F.doc(col, id), { json: await seal(v.aes, id, data), upd, srv: F.serverTimestamp(), ...more }));
  const since = +ls.getItem(CURSOR) || 0;
  const got = await limit(F.getDocsFromServer(F.query(col, F.where('srv', '>', F.Timestamp.fromMillis(since)))));
  await take(v, got.docs);
  const max = Math.max(since, ...got.docs.map(d => d.data().srv?.toMillis() || 0));
  // Запис look іде першим: нове сховище база приймає лише з кодом родини (firestore.rules). Одразу ж переписуємо його без коду, щоб не лишалося сліду, чиє воно.
  const look = ls.getItem(LOOK), m = T.getMode();
  if (look !== m) { if (!look) await write('look', Date.now(), { mode: m }, { pass: getCode() }); await write('look', Date.now(), { mode: m }); ls.setItem(LOOK, m); }
  for (const g of await AI.gone()) { await write(g.id, g.upd, { id: g.id, upd: g.upd, del: true }); await AI.sent(g.id, g.upd, true); }
  for (const x of await AI.chats()) {
    if (x.cloud === x.upd) continue;
    const c = await AI.open(x.id);
    let list = c ? strip(c.list) : [];
    while (list.length > 2 && JSON.stringify(list).length > 150000) list = list.slice(2);      // запас до межі розміру запису в базі
    if (list.length) await write(x.id, x.upd, { id: x.id, upd: x.upd, list });
    await AI.sent(x.id, x.upd);
  }
  if (v.k === key()) ls.setItem(CURSOR, max);
}
// Одночасно йде лише один обмін; зміни, що з'явилися під час нього, підуть наступним
export function sync() {
  if (!getCode()) return Promise.resolve();
  if (busy) { again = true; return busy; }
  return (busy = pass().catch(() => {}).then(async () => { onIndex(await AI.chats()); busy = null; if (again) { again = false; return sync(); } }));
}
export const soon = () => { clearTimeout(timer); timer = setTimeout(sync, 1500); };

// Повернення розмов на новий телефон. Розмови, які вже є тут, не зникають, а додаються до того самого сховища.
export async function restore(k) {
  const v = { k, ...await derive(k) }, { F, db } = await limit(connect());
  const all = await limit(F.getDocsFromServer(F.collection(db, 'families', v.id, 'records')));
  if (all.empty) return false;
  await busy;
  ls.setItem(KEY, k); ls.removeItem(CURSOR); setKept(); vault = v;
  await AI.unsent();
  await take(v, all.docs);
  const l = all.docs.find(d => d.id === 'look'), look = l && await unseal(v.aes, 'look', l.data().json);
  if (['auto', 'day', 'night'].includes(look?.mode)) { T.setMode(look.mode); ls.setItem(LOOK, look.mode); }
  await sync();
  return true;
}
export const init = () => { const wake = () => { if (document.visibilityState === 'visible') soon(); }; addEventListener('online', wake); document.addEventListener('visibilitychange', wake); soon(); };
