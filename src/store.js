// Усі дані — записи { id, type, upd, by, del, ... }. Кожен запис самостійний і має час зміни:
// дві копії (два айфони) зливаються через merge(), новіший запис перемагає.
import { LOC, plural, tr } from './i18n.js';
export { plural };
const KEY = 'family-data', ME = 'family-me', SURE = 'family-me-sure', DIRTY = 'family-dirty';
const ls = globalThis.localStorage;
const read = (k, d) => { try { return JSON.parse(ls.getItem(k)) ?? d; } catch { return d; } };

let data = ls ? read(KEY, {}) : {};
let me = ls ? read(ME, null) : null;       // 'a' або 'b' — хто користується цим телефоном
let sure = !!ls?.getItem(SURE);            // вибір підтверджено, далі він незмінний
let queue = new Set(ls ? read(DIRTY, []) : []);   // змінене тут, але ще не відправлене в базу
let version = 0;
const subs = new Set();
let failed = false;

function commit() {
  try { ls?.setItem(KEY, JSON.stringify(data)); ls?.setItem(DIRTY, JSON.stringify([...queue])); failed = false; } catch { failed = true; }
  version++; subs.forEach(f => f());
}
export const ping = () => { version++; subs.forEach(f => f()); };
export const dirty = () => [...queue];
export function clean(id, upd) { if (upd === undefined || data[id]?.upd === upd) { queue.delete(id); ls?.setItem(DIRTY, JSON.stringify([...queue])); } }
export function dirtyAll() { queue = new Set(Object.keys(data)); commit(); }
export function replaceAll(records) { data = {}; queue = new Set(); for (const r of records) data[r.id] = r; me = null; sure = false; ls?.removeItem(ME); ls?.removeItem(SURE); commit(); }
export const saveFailed = () => failed;
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export const getVersion = () => version;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const get = id => (data[id] && !data[id].del ? data[id] : null);
export const list = type => Object.values(data).filter(r => r.type === type && !r.del).sort((x, y) => y.at - x.at);
export const all = () => data;

// Назва починається з виду: так сервер сповіщень читає лише справи чи годування, а не всю базу.
export function put(type, fields, id = `${type}-${uid()}`) {
  const now = Date.now();
  data = { ...data, [id]: { at: now, by: me, ...data[id], ...fields, id, type, del: false, upd: Math.max(now, (data[id]?.upd || 0) + 1) } };
  queue.add(id); commit();
  return id;
}
// Записи перших версій мали назви без виду. Нова назва однакова на обох телефонах, тож дублів не буде.
export function upgrade() {
  for (const t of ['task', 'care']) for (const r of list(t)) if (!r.id.startsWith(t + '-')) { const { id, upd, ...rest } = r; put(t, rest, `${t}-${id}`); remove(id); }
}
export const patch = (id, fields) => data[id] && put(data[id].type, fields, id);
export function remove(id) {
  if (!data[id]) return;
  data = { ...data, [id]: { ...data[id], del: true, upd: Math.max(Date.now(), data[id].upd + 1) } };
  queue.add(id); commit();
}
// local = записи прийшли з файлу копії, тож їх треба ще відправити в базу
export function merge(records, local = false) {
  const next = { ...data }; let n = 0;
  for (const r of Object.values(records || {})) {
    if (!r || typeof r.id !== 'string' || typeof r.type !== 'string' || typeof r.upd !== 'number') continue;
    if (!next[r.id] || r.upd > next[r.id].upd) { next[r.id] = r; n++; local ? queue.add(r.id) : queue.delete(r.id); }
  }
  if (n) { data = next; commit(); }
  return n;
}

// ---------- Родина ----------
export const getMe = () => me;
// Обрати можна один раз: інакше з чужого боку видно таємні подарунки й відповіді
export const isSure = () => sure;
export function setMe(w) { if (sure) return; me = w; sure = true; ls?.setItem(ME, JSON.stringify(w)); ls?.setItem(SURE, '1'); version++; subs.forEach(f => f()); }
export const other = w => (w === 'a' ? 'b' : 'a');
export const home = () => get('home') || { a: tr('Я'), b: tr('Ми'), cat: tr('Кіт') };
// Улюбленець необовʼязковий: без імені немає ні вкладки, ні картки, ні сповіщень про нього
export const hasPet = () => !!home().cat;
export const nameOf = w => home()[w] || '';
// Як котикові звертатися: 'm' — він, 'f' — вона. Вибирає сама людина, за іменем не вгадуємо.
export const formOf = w => get('form-' + w)?.form || '';
// Власник телефону завжди перший
export const pair = () => (me === 'b' ? ['b', 'a'] : ['a', 'b']);
// Підпис імені: за вибором «Він/Вона»; якщо відомо лише про одного, другий підпис протилежний
export const roleOf = w => { const g = formOf(w) || { m: 'f', f: 'm' }[formOf(other(w))]; return g ? (g === 'm' ? tr('Хлопчик') : tr('Дівчинка')) : w === pair()[0] ? tr('Твоє імʼя') : tr('Імʼя другої половинки'); };
// Окремий запис для кожного, щоб два телефони не затерли вибір одне одного.
export const setForm = form => put('form', { form }, 'form-' + me);

// ---------- Дати ----------
export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysTo = s => Math.round((fromIso(s) - fromIso(iso())) / 864e5);
export function addMonths(s, n) {
  const d = fromIso(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
}
export const time = t => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
export function dateLabel(s) {
  const n = daysTo(s);
  if (n === 0) return tr('Сьогодні');
  if (n === 1) return tr('Завтра');
  if (n === -1) return tr('Вчора');
  const d = fromIso(s);
  return d.toLocaleDateString(LOC, { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
}

// День і, якщо вказано, час справи. Спершу ті, що раніше; без дати й без часу — в кінці
export const taskWhen = t => (t.date ? dateLabel(t.date) + (t.time ? tr` о ${t.time}` : '') : '');
export const byWhen = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99') || b.at - a.at;

// ---------- Важливі дати ----------
// { title, date, yearly, year }: щорічна дата повторюється того самого дня й місяця; year — з якого року рахувати
const inYear = (r, y) => { const [, m, d] = r.date.split('-').map(Number); return iso(new Date(y, m - 1, Math.min(d, new Date(y, m, 0).getDate()))); };
export const isOn = (r, day) => (r.yearly ? inYear(r, +day.slice(0, 4)) === day : r.date === day);
export function nextOf(r, from = iso()) { if (!r.yearly) return r.date; const y = +from.slice(0, 4), d = inYear(r, y); return d >= from ? d : inYear(r, y + 1); }
export const yearsOn = (r, day) => (r.yearly ? Math.max(0, +day.slice(0, 4) - (r.year || +r.date.slice(0, 4))) : 0);
// Скільки вже минуло на сьогодні: повні роки, а в перший рік — місяці. Для річниці це «Разом», для дня народження — «Зараз»
export function passed(r, day = iso()) {
  const y0 = r.year || +r.date.slice(0, 4), n = +day.slice(0, 4) - y0 - (inYear(r, +day.slice(0, 4)) > day ? 1 : 0);
  if (!r.yearly || n < 0) return '';
  const [, m, d] = r.date.split('-').map(Number), mon = (+day.slice(0, 4) - y0) * 12 + +day.slice(5, 7) - m - (+day.slice(8) < d ? 1 : 0);
  const t = n ? plural(n, 'рік', 'роки', 'років') : mon > 0 ? plural(mon, 'місяць', 'місяці', 'місяців') : '';
  return t && (/річниц|весілл|разом|стосунк|знайом|annivers|wedding|together|met\b/i.test(r.title) ? tr`Разом ${t}` : /народж|котик|кота|кішк|birthday|\bcat\b/i.test(r.title) ? tr`Зараз ${t}` : tr`Минуло ${t}`);
}
// «Святкування через 84 дні, 10 березня». Решта дат (лікар, переїзд, роковини) без слова «святкування»
const fest = r => /народж|річниц|весілл|новосіл|свят|день кот|birthday|annivers|wedding|housewarm|celebrat|cat day/i.test(r.title) && !/смерт|памʼят|пам'ят|пам’ят|роковин|death|memor|passing/i.test(r.title);
export function untilDay(r, day) {
  const n = daysTo(day), d = fromIso(day).toLocaleDateString(LOC, { day: 'numeric', month: 'long', ...(!r.yearly && fromIso(day).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  return n < 0 ? dateLabel(day) : n === 0 ? (fest(r) ? tr('Святкування сьогодні') : tr('Сьогодні')) : n === 1 ? (fest(r) ? tr`Святкування завтра, ${d}` : tr`Завтра, ${d}`) : fest(r) ? tr`Святкування через ${plural(n, 'день', 'дні', 'днів')}, ${d}` : tr`Через ${plural(n, 'день', 'дні', 'днів')}, ${d}`;
}
// Найближчі спершу, минулі разові в кінці
export const dates = () => { const t = iso(), k = list('date').map(r => ({ r, day: nextOf(r, t) })); return [...k.filter(x => x.day >= t).sort((a, b) => a.day.localeCompare(b.day)), ...k.filter(x => x.day < t).sort((a, b) => b.day.localeCompare(a.day))]; };
export const inDays = s => { const n = daysTo(s); return n < 2 ? dateLabel(s) : tr`Через ${plural(n, 'день', 'дні', 'днів')}`; };

// ---------- Спогади ----------
// { date, text, pic }: pic — назва фото з pics.js
export const memories = day => list('memory').filter(m => m.date === day).sort((a, b) => a.at - b.at);
// Те, що було цього дня в попередні роки, новіше спершу
export const yearsAgo = (day = iso()) => list('memory').filter(m => m.date.slice(4) === day.slice(4) && m.date < day).sort((a, b) => b.date.localeCompare(a.date));

// ---------- Історія ----------
// Розкладає записи за днями: [['2026-12-17', [...]], ...], новіші спершу
export function byDay(items, at) {
  const days = new Map();
  for (const x of [...items].sort((a, b) => at(b) - at(a))) { const d = iso(new Date(at(x))); days.has(d) ? days.get(d).push(x) : days.set(d, [x]); }
  return [...days];
}
// Коли зроблено чи куплено; у записів перших версій цього поля немає
export const doneAt = x => x.doneAt || x.upd;
// Виконане сьогодні ще видно у списку, давніше — лише в історії. off — прибране зі списку раніше
// Справи, які чекають сьогодні: прострочені теж, а минулі ідеї «Для нас» ні
export const dueToday = () => list('task').filter(t => !t.done && t.date && (t.kind === 'us' ? t.date === iso() : daysTo(t.date) <= 0));
export const dayDone = () => !dueToday().length && list('task').some(t => t.date && daysTo(t.date) <= 0 && justDone(t));
export const justDone = x => x.done && !x.off && iso(new Date(doneAt(x))) === iso();

// ---------- Записи з фото ----------
// Фото стираємо, лише коли на нього не посилається жоден запис: куплене вдруге має те саме фото
export const dropPic = id => { if (id && !Object.values(data).some(r => !r.del && r.pic === id)) remove(id); };
export const removeAll = ids => ids.forEach(id => { const pic = data[id]?.pic; remove(id); dropPic(pic); });
export const bringBack = ids => ids.forEach(id => { const pic = data[id]?.pic; patch(id, { off: false }); if (pic && data[pic]?.del) patch(pic, {}); });

// ---------- Покупки ----------
// Не додає вдруге те, що вже чекає у списку.
export function addShop(names) {
  const have = new Set(list('shop').filter(x => !x.done).map(x => x.title.toLowerCase()));
  let n = 0;
  for (const t of names.map(x => x.trim()).filter(Boolean)) {
    if (have.has(t.toLowerCase())) continue;
    have.add(t.toLowerCase()); put('shop', { title: t, done: false }); n++;
  }
  return n;
}
// Купити ще раз разом з описом, посиланням і фото
export const shopAgain = x => { if (!inShop([x.title])) put('shop', { title: x.title, done: false, note: x.note || '', link: x.link || '', pic: x.pic || '' }); };
// Чи все з переліку вже чекає у списку
export const inShop = names => { const have = new Set(list('shop').filter(x => !x.done).map(x => x.title.toLowerCase())); return names.length > 0 && names.every(x => have.has(x.trim().toLowerCase())); };

// ---------- Вішліст: що бачить той, хто дивиться ----------
// Власник не повинен дізнатися, що подарунок уже заброньовано.
export const canSeeReserve = (wish, viewer) => wish.owner !== 'both' && wish.owner !== viewer;
