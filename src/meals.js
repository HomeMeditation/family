// Рецепти: страви TheMealDB з українськими назвами (tools/meals.mjs), переклад і власні рецепти котика (server/cook.js).
import { getCode } from './sync.js';
import { SURE, rank, relayout, words } from './search.js';

const API = 'https://www.themealdb.com/api/json/v1/1/', IMG = 'https://www.themealdb.com/images/media/meals/';
const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev';

export const CATS = [['ua', 'Українські'], ['Chicken', 'Курка'], ['Beef', 'Яловичина'], ['Pork', 'Свинина'], ['Seafood', 'Риба'], ['Pasta', 'Паста'], ['Vegetarian', 'Без мʼяса'], ['Breakfast', 'Сніданки'], ['Dessert', 'Десерти']];
const CAT = { ...Object.fromEntries(CATS), Vegan: 'Без мʼяса', Lamb: 'Баранина', Goat: 'Козлятина', Starter: 'Закуска', Side: 'Гарнір', Miscellaneous: '' };
// Класика, якої в базі немає: рецепт складає котик
export const CLASSIC = ['Сирники', 'Деруни', 'Вареники з картоплею', 'Вареники з вишнями', 'Голубці', 'Котлети по-київськи', 'Капусняк', 'Зелений борщ', 'Куліш', 'Банош', 'Гречаники', 'Крученики', 'Печеня по-домашньому', 'Курячий бульйон з локшиною', 'Млинці з сиром', 'Оладки на кефірі', 'Холодець', 'Вінегрет', 'Налисники', 'Пампушки з часником', 'Узвар', 'Медівник', 'Пляцок з яблуками', 'Сирна запіканка'];

const big = s => s && s[0].toUpperCase() + s.slice(1);
let index;
export const load = () => (index ||= import('./meals-index.json').then(({ default: x }) => {
  const ing = new Map(x.ing), w = x.ing.map(([en, uk]) => [...words(uk), ...words(en)]);
  return { ing, docs: x.meals.map(([id, title, en, img, c, a, list]) => ({ id: String(id), title, img: IMG + img, cat: x.cats[c], area: x.areas[a], t: words(title), e: words(en), c: words(CAT[x.cats[c]] || ''), i: list.flatMap(n => w[n]) })) };
}).catch(e => { index = null; throw e; }));

export const byCat = async c => (await load()).docs.filter(d => (c === 'ua' ? d.area === 'Ukrainian' : c === 'Vegetarian' ? ['Vegetarian', 'Vegan'].includes(d.cat) : d.cat === c));
const strong = r => r.length > 0 && r[0].m >= SURE;
// Шукаємо тут-таки на телефоні; ok — знайдене справді схоже на запит
export async function find(q) {
  const { docs } = await load(); const r = rank(docs, q);
  if (!strong(r)) { const x = rank(docs, relayout(q)); if (strong(x)) return { list: x.map(x => x.d), ok: true, exact: true, said: big(relayout(q)) }; }
  return { list: r.map(x => x.d), ok: strong(r) };
}

const WHY = { not_yours: 'Котик відповідає лише запрошеним родинам.', quota: 'Ліміт Gemini на зараз вичерпано. Спробуй пізніше.', busy: 'У Google зараз велика черга. Спробуй за хвилину.', no_family: 'Записи ще не відправилися в базу. Спробуй за хвилину.' };
async function cook(body) {
  const code = getCode(); if (!code) throw new Error('Спершу введи сімейний код у «Налаштуваннях».');
  let r; try { r = await fetch(SERVER + '/cook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90000), body: JSON.stringify({ code, ...body }) }); } catch { throw new Error('Немає звʼязку. Перевір інтернет.'); }
  if (!r.ok) throw new Error(WHY[await r.text()] || 'Котик не впорався. Спробуй ще раз.');
  return r.json();
}
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f().catch(e => { memo.delete(k); throw e; })); return memo.get(k); };
const plain = q => q.trim().slice(0, 80);

// Котик пояснює, що мали на увазі: { dish, words } або { none }
export const guess = q => once('f:' + plain(q).toLowerCase(), () => cook({ find: plain(q) }));
export async function findMore(g) {
  const { docs } = await load(), seen = new Map(), exact = rank(docs, g.dish).some(x => x.m >= SURE && x.s > 0.65); // саме ця страва, а не продукт у складі
  for (const [n, w] of [g.dish, ...(g.words || []).filter(w => w.length > 3)].entries()) for (const x of rank(docs, w)) if (x.m >= SURE && !seen.has(x.d.id)) seen.set(x.d.id, [x.s - n * 0.08, x.d]);
  return { exact, list: [...seen.values()].sort((a, b) => b[0] - a[0]).slice(0, exact ? 40 : 12).map(x => x[1]) };
}
export const invent = q => once('d:' + plain(q).toLowerCase(), async () => { const r = await cook({ dish: plain(q) }); if (r.none) throw new Error('Схоже, це не страва. Спробуй назвати інакше.'); return { title: r.title, ing: r.ing, steps: r.steps, note: [r.time, r.serves && `порцій: ${r.serves}`].filter(Boolean).join(', '), link: '', en: false, cat: true }; });

const translate = id => once('m:' + id, () => cook({ id }));
async function original(id) {
  const r = await fetch(API + 'lookup.php?i=' + encodeURIComponent(id)), m = r.ok && (await r.json()).meals?.[0];
  if (!m) throw new Error('empty');
  const names = await load().then(x => x.ing, () => new Map()), ing = [];
  for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim(); if (n) ing.push({ name: names.get(n.toLowerCase()) || n, amount: (m['strMeasure' + i] || '').trim() }); }
  return { src: 'mealdb:' + m.idMeal, title: m.strMeal, img: m.strMealThumb, link: m.strSource || m.strYoutube || '', ing, steps: (m.strInstructions || '').replace(/\r/g, '').trim(), en: true };
}
// Рецепт українською; якщо котик не відповів — оригінал із поясненням чому (en: true, why)
export async function full(d) {
  const [o, t] = await Promise.allSettled([original(d.id), translate(d.id)]);
  if (o.status === 'rejected' && t.status === 'rejected') throw o.reason;
  const base = o.value || { src: 'mealdb:' + d.id, img: d.img, link: '' };
  return t.value ? { ...base, ...t.value, en: false } : { ...base, title: d.title || base.title, why: 'Поки що англійською. ' + t.reason.message };
}
export const uk = r => translate(r.src.replace('mealdb:', '')).then(t => ({ ...t, en: false }));
