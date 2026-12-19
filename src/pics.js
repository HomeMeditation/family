// Фото спогадів. У localStorage вміщається лише кілька мегабайтів, тому самі зображення лежать в IndexedDB,
// а в записі { type: 'pic' } лишається тільки назва. Разом вони збираються перед відправленням у базу та в копію.
import * as S from './store.js';
import { tr } from './i18n.js';

const mem = new Map();   // щойно показані, щоб не блимали
let open;
const db = () => (open ||= new Promise((ok, no) => { const r = indexedDB.open('family-pics', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => ok(r.result); r.onerror = () => { open = null; no(r.error); }; }));
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('pics', mode), r = f(t.objectStore('pics')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
const write = (id, src) => run('readwrite', s => s.put(src, id));
export const read = id => run('readonly', s => s.get(id)).catch(() => undefined);

const isPic = r => r?.type === 'pic';
const strip = r => { if (!isPic(r) || !r.src) return r; const { src, ...rest } = r; return rest; };
// Записи ззовні: фото відкладає у своє сховище, решту повертає для store.js
export async function absorb(records) {
  const list = Object.values(records || {});
  await Promise.all(list.filter(r => isPic(r) && typeof r.id === 'string' && typeof r.src === 'string' && !r.del).map(r => write(r.id, r.src).catch(() => {})));
  return list.map(strip);
}
// Запис разом із фото. null — фото тут немає, тож відправляти нічого
export async function whole(r) { if (!isPic(r) || r.del) return r; const src = await read(r.id); return src ? { ...r, src } : null; }
export const wholeAll = async records => (await Promise.all(Object.values(records).map(whole))).filter(Boolean);

export async function add(src) { const id = `pic-${S.uid()}`; await write(id, src); mem.set(id, src); return S.put('pic', {}, id); }
// Якщо iOS звільнила місце або фото ще не дійшло, беремо його з бази
let cloud = async () => null;
export const setCloud = f => { cloud = f; };
export const peek = id => mem.get(id);
export async function load(id) {
  let src = mem.get(id) || await read(id);
  if (!src) { src = (await cloud(id))?.src; if (src) write(id, src).catch(() => {}); }
  if (!src) throw new Error(tr('немає фото'));
  if (mem.size > 24) mem.delete(mem.keys().next().value);
  mem.set(id, src); return src;
}
// Прибирає зображення видалених записів (під час запуску, щоб «Повернути» встигло спрацювати)
export const tidy = () => run('readwrite', s => { const r = s.getAllKeys(); r.onsuccess = () => r.result.forEach(id => { if (S.all()[id]?.del) s.delete(id); }); return r; }).catch(() => {});
