// Розділ «Для нас»: категорії, настрій і поради котика (server/advise.js).
// Категорія лежить у записі справи, поле cat: ключ зі списку або назва своєї категорії. Порожня — просто ідея.
import * as S from './store.js';
import { getCode } from './sync.js';

export const CATS = [['film', 'Фільм'], ['series', 'Серіал'], ['anime', 'Аніме'], ['dorama', 'Дорама'], ['game', 'Гра'], ['draw', 'Малювання']];
// У «плюсі» все для перегляду — один «Кіновечір»; що саме, знає лише порада котика
export const GROUPS = [['cinema', 'Кіновечір'], ['game', 'Гра'], ['draw', 'Малювання']];
const KNOWN = [...GROUPS, ...CATS];
export const MOODS = [['fun', 'Посміятися'], ['cozy', 'Відпочити'], ['touch', 'Розчулитися'], ['think', 'Подумати'], ['thrill', 'Полоскотати нерви']];
const WATCH = ['film', 'series', 'anime', 'dorama'];
const now = c => (c === 'walk' ? '' : c || '');      // «Прогулянку» прибрано, старі записи лишаються просто ідеями
export const groupOf = c => (WATCH.includes(c) ? 'cinema' : now(c));
export const catName = c => KNOWN.find(x => x[0] === c)?.[1] || now(c);
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const ideas = () => S.list('task').filter(t => t.kind === 'us');
// Свої категорії зникають самі, щойно в них не лишається записів
export const ownCats = () => [...new Set(ideas().map(t => now(t.cat)).filter(c => c && !KNOWN.some(x => x[0] === c)))];
// «фільм» чи наявна своя назва не створює дубля
export const toCat = name => { const n = name.replace(/\s+/g, ' ').trim().slice(0, 24); return KNOWN.find(x => same(x[1], n))?.[0] || ownCats().find(c => same(c, n)) || (n && n[0].toUpperCase() + n.slice(1)); };
export const saved = title => ideas().find(t => !t.done && same(t.title, title));

// Порада котика стає записом у списку; today — ще й на сьогодні
export function keep(x, today) {
  const had = saved(x.title), date = today ? S.iso() : had?.date || '';
  return had ? S.patch(had.id, { date }) : S.put('task', { title: x.title, date, who: 'both', kind: 'us', cat: x.cat, note: [x.orig, x.year || ''].filter(Boolean).join(', '), done: false });
}

const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev';
const WHY = { no_key: 'Котика ще не підключено.', not_yours: 'Котик підключений до іншої сімʼї.', quota: 'Ліміт Gemini на зараз вичерпано. Спробуй пізніше.', busy: 'У Google зараз велика черга. Спробуй за хвилину.', no_family: 'Записи ще не відправилися в базу. Спробуй за хвилину.' };
// Що котик знає про список: ваше з цієї категорії та те, чого не повторювати
export function request(cat, mood, shown = []) {
  const all = ideas().filter(t => (cat ? t.cat === cat || (WATCH.includes(cat) && t.cat === 'cinema') : groupOf(t.cat) === 'cinema')), names = done => all.filter(t => !!t.done === done).map(t => t.title);
  return { date: S.iso(), cat, mood, list: cat ? names(false).filter(t => !shown.some(s => same(s, t))).slice(0, 40) : [], skip: [...new Set([...shown, ...names(true), ...(cat ? [] : names(false))])].slice(0, 60) };
}
export async function advise(cat, mood, shown) {
  const code = getCode(); if (!code) throw new Error('Спершу створи сімейний код у «Налаштуваннях».');
  let r; try { r = await fetch(SERVER + '/advise', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(100000), body: JSON.stringify({ code, ...request(cat, mood, shown) }) }); } catch { throw new Error('Немає звʼязку. Перевір інтернет.'); }
  if (!r.ok) throw new Error(WHY[await r.text()] || 'Котик не відповів. Спробуй ще раз.');
  return r.json();
}
