// Обмін між айфонами. Головна копія — на телефоні (store.js), тож застосунок працює й без інтернету,
// а незбережені в базі зміни чекають у черзі й відправляються, щойно з'явиться зв'язок.
import * as S from './store.js';
import { config } from './firebase.js';
import { announce, hello } from './push.js';
import * as Pics from './pics.js';

const ls = globalThis.localStorage, CODE = 'family-code', CURSOR = 'family-cursor', INVITE = 'family-invite';
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map(n => ABC[n % 32]).join('');
export const cleanCode = t => { const c = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return /^[a-z2-9]{24}$/.test(c) ? c : null; };
// Запрошення коротше за сімейний код, щоб їх не плутати
export const cleanInvite = t => { const c = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return /^[a-z2-9]{16}$/.test(c) ? c : null; };
export const prettyCode = c => c.match(/.{4}/g).join('-');

export const available = !!config;
export const getCode = () => ls?.getItem(CODE) || null;
let status = 'off', api = null, stop = null, busy = false;   // off | connecting | ok | offline
const setStatus = s => { if (s !== status) { status = s; S.ping(); } };
export const getStatus = () => status;

export async function connect() {
  if (api) return api;
  const [{ initializeApp }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const app = initializeApp(config), auth = A.getAuth(app);
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  return (api = { F, db: F.getFirestore(app) });
}
const decode = d => { try { const r = JSON.parse(d.data().json); return r.id === d.id ? r : null; } catch { return null; } };

export async function start() {
  const code = getCode();
  if (!config || !code || stop) return;
  stop = () => {};
  setStatus('connecting');
  try {
    const { F, db } = await connect();
    const since = Math.max(0, (+ls.getItem(CURSOR) || 0) - 60000);   // запас на записи, що прийшли не по черзі
    stop = F.onSnapshot(F.query(F.collection(db, 'families', code, 'records'), F.where('srv', '>', F.Timestamp.fromMillis(since))), { includeMetadataChanges: true }, async snap => {
      const docs = snap.docChanges().map(c => c.doc);
      S.merge(await Pics.absorb(docs.map(decode).filter(Boolean)));
      if (code !== getCode()) return;
      const max = Math.max(+ls.getItem(CURSOR) || 0, ...docs.map(d => d.data().srv?.toMillis() || 0));
      if (max) ls.setItem(CURSOR, max);
      setStatus(snap.metadata.fromCache ? 'offline' : 'ok');
    }, () => { stop = null; setStatus('offline'); });
    flush();
  } catch { stop = null; setStatus('offline'); }
}

// iOS може приспати застосунок посеред запиту, і відповідь не прийде ніколи. Не чекаємо довше 15 с:
// повторне відправлення безпечне, бо порівнюється час зміни.
const limit = p => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 15000); p.then(ok, no).finally(() => clearTimeout(t)); });

// Відправляє чергу. Якщо в базі вже новіша версія запису, лишаємо її.
export async function flush() {
  const code = getCode();
  if (busy || !api || !code || !S.dirty().length) return;
  busy = true;
  const { F, db } = api;
  try {
    const pass = ls.getItem(INVITE);
    for (const id of S.dirty().sort((a, b) => (b === 'home') - (a === 'home'))) {      // home першим: з нього починається родина в базі
      const mine = S.all()[id];
      if (!mine) { S.clean(id); continue; }
      const full = await Pics.whole(mine); if (!full) continue;
      const ref = F.doc(db, 'families', code, 'records', id);
      const newer = await limit(F.runTransaction(db, async t => {
        const cur = await t.get(ref);
        if (cur.exists() && cur.data().upd >= mine.upd) return decode(cur);
        t.set(ref, { json: JSON.stringify(full), upd: mine.upd, srv: F.serverTimestamp(), ...(id === 'home' && pass && { pass }) });
        return null;
      }));
      if (newer) S.merge(await Pics.absorb([newer])); else { announce(mine); if (id === 'home' && pass) hello(); }
      S.clean(id, mine.upd);
    }
  } catch { if (navigator.onLine === false) setStatus('offline'); } finally { busy = false; }
}

// Вхід: новачок спершу вводить код запрошення, і лише тоді може створити свою родину (firestore.rules)
export const invited = () => !!ls?.getItem(INVITE);
export async function acceptInvite(code) {
  const { F, db } = await connect();
  if (!(await limit(F.getDocFromServer(F.doc(db, 'invites', code)))).exists()) return false;
  ls.setItem(INVITE, code); return true;
}
export function createFamily() {
  ls.setItem(CODE, newCode()); ls.removeItem(CURSOR);
  S.dirtyAll(); start();
}
// Приєднання: спершу переконуємось, що така сім'я є, і лише тоді замінюємо записи цього телефона.
export async function joinFamily(code) {
  const { F, db } = await connect();
  const snap = await F.getDocFromServer(F.doc(db, 'families', code, 'records', 'home'));
  if (!snap.exists()) return false;
  const all = await F.getDocsFromServer(F.collection(db, 'families', code, 'records'));
  stop?.(); stop = null;
  ls.removeItem(CURSOR); ls.setItem(CODE, code);
  S.replaceAll(await Pics.absorb(all.docs.map(decode).filter(Boolean)));
  start();
  return true;
}

export function init() {
  if (!config) return;
  S.upgrade(); Pics.tidy();
  Pics.setCloud(async id => { const code = getCode(); if (!code) return null; const { F, db } = await connect(); const d = await limit(F.getDoc(F.doc(db, 'families', code, 'records', id))); return d.exists() ? decode(d) : null; });
  const wake = () => { if (document.visibilityState === 'visible') { start(); flush(); } };
  let t; S.subscribe(() => { if (S.dirty().length) { clearTimeout(t); t = setTimeout(flush, 400); } });
  addEventListener('online', wake); document.addEventListener('visibilitychange', wake); setInterval(wake, 30000);
  start();
}
