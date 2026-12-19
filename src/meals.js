// Рецепти: страви TheMealDB з українськими назвами (tools/meals.mjs), переклад і власні рецепти котика (server/cook.js).
import { getCode } from './sync.js';
import { SURE, rank, relayout, words } from './search.js';
import * as A from './avoid.js';
import { avoidKey } from '../server/avoid.js';
import { isEn, lang, tr } from './i18n.js';

const API = 'https://www.themealdb.com/api/json/v1/1/', IMG = 'https://www.themealdb.com/images/media/meals/';
const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev';

// Швидкі кнопки. Мʼясних немає, і під іншими кнопками страв із мʼясом теж не показуємо: вони лишаються в пошуку
export const CATS = [['ua', tr('Українські')], ['Breakfast', tr('Сніданки')], ['soup', tr('Супи')], ['salad', tr('Салати')], ['Pasta', tr('Паста')], ['Vegetarian', tr('Без мʼяса')], ['in', tr('Індійські')], ['it', tr('Італійські')], ['Seafood', tr('Риба')], ['Dessert', tr('Десерти')]];
const CAT = { ...Object.fromEntries(CATS), Chicken: tr('Курка'), Beef: tr('Яловичина'), Pork: tr('Свинина'), Vegan: tr('Без мʼяса'), Lamb: tr('Баранина'), Goat: tr('Козлятина'), Starter: tr('Закуска'), Side: tr('Гарнір'), Miscellaneous: '' };
// Класика, якої в базі немає: рецепт складає котик
export const CLASSIC = {
  ua: [tr('Сирники'), tr('Деруни'), tr('Вареники з картоплею'), tr('Вареники з вишнями'), tr('Вареники з капустою'), tr('Борщ з грибами'), tr('Капусняк з квасолею'), tr('Голубці з грибами'), tr('Куліш з грибами'), tr('Банош з бринзою'), tr('Картопляники з грибами'), tr('Млинці з сиром'), tr('Оладки на кефірі'), tr('Вінегрет'), tr('Налисники'), tr('Пампушки з часником'), tr('Узвар'), tr('Медівник'), tr('Пляцок з яблуками'), tr('Сирна запіканка')],
  in: [tr('Палак панір'), tr('Чана масала'), tr('Алу гобі'), tr('Овочевий бірʼяні'), tr('Кхічді'), tr('Масала доса'), tr('Самоса з картоплею'), tr('Наан'), tr('Раїта'), tr('Масала чай'), tr('Гулаб джамун')],
};

const big = s => s && s[0].toUpperCase() + s.slice(1);
let index;
export const load = () => (index ||= import('./meals-index.json').then(({ default: x }) => {
  const ing = new Map(x.ing), w = x.ing.map(([en, uk]) => [...words(uk), ...words(en)]);
  return { ing, docs: x.meals.map(([id, uk, en, img, c, a, list]) => ({ id: String(id), title: isEn ? en : uk, img: IMG + img, cat: x.cats[c], area: x.areas[a], t: words(isEn ? en : uk), e: words(isEn ? uk : en), c: words(CAT[x.cats[c]] || ''), i: list.flatMap(n => w[n]), en, has: list.map(n => x.ing[n][0]), ings: list.map(n => w[n]) })) };
}).catch(e => { index = null; throw e; }));

const IN = {
  ua: d => d.area === 'Ukrainian', in: d => d.area === 'India', it: d => d.area === 'Italian',
  soup: d => /soup|broth|chowder|ribollita/i.test(d.en), salad: d => /salad|slaw/i.test(d.en),
  Pasta: d => d.cat === 'Pasta' || /pasta|spaghetti|lasagn|linguine|fettuc|penne|rigatoni|macaroni|cannelloni|ravioli/i.test(d.en),
  Vegetarian: d => ['Vegetarian', 'Vegan'].includes(d.cat) && !A.has(d, 'fish'),
};
const allowed = () => { const a = A.get(); return d => !A.bans(a, d); };
export const cats = () => (A.get().codes.includes('fish') ? CATS.filter(c => c[0] !== 'Seafood') : CATS);
export const byCat = async c => (await load()).docs.filter(d => (IN[c] ? IN[c](d) : d.cat === c) && d.area !== 'Russian' && !A.has(d, 'meat')).filter(allowed());
const strong = r => r.length > 0 && r[0].m >= SURE;
// Шукаємо тут-таки на телефоні; ok — знайдене справді схоже на запит, hid — щось приховано, бо родина такого не їсть
const sift = r => { const list = r.map(x => x.d).filter(allowed()); return { list, hid: list.length < r.length }; };
export async function find(q) {
  const { docs } = await load(); const r = rank(docs, q);
  if (!strong(r)) { const x = rank(docs, relayout(q)); if (strong(x)) return { ...sift(x), ok: true, exact: true, said: big(relayout(q)) }; }
  return { ...sift(r), ok: strong(r) };
}

const WHY = { not_yours: tr('Котик відповідає лише запрошеним родинам.'), quota: tr('Ліміт Gemini на зараз вичерпано. Спробуй пізніше.'), busy: tr('У Google зараз велика черга. Спробуй за хвилину.'), no_family: tr('Записи ще не відправилися в базу. Спробуй за хвилину.') };
const fail = text => Object.assign(new Error(text), { say: true });      // say — текст можна показати людині
async function cook(body) {
  const code = getCode(); if (!code) throw fail(tr('Спершу введи сімейний код у «Налаштуваннях».'));
  let r; try { r = await fetch(SERVER + '/cook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90000), body: JSON.stringify({ code, lang, ...body }) }); } catch { throw fail(tr('Немає звʼязку. Перевір інтернет.')); }
  if (!r.ok) throw fail(WHY[await r.text()] || tr('Котик не впорався. Спробуй ще раз.'));
  return r.json();
}
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f().catch(e => { memo.delete(k); throw e; })); return memo.get(k); };
const plain = q => q.trim().slice(0, 80);

// Котик пояснює, що мали на увазі: { dish, words } або { none }
export const guess = q => once('f:' + plain(q).toLowerCase(), () => cook({ find: plain(q) }));
export async function findMore(g) {
  const { docs } = await load(), seen = new Map(), exact = rank(docs, g.dish).some(x => x.m >= SURE && x.s > 0.65); // саме ця страва, а не продукт у складі
  for (const [n, w] of [g.dish, ...(g.words || []).filter(w => w.length > 3)].entries()) for (const x of rank(docs, w)) if (x.m >= SURE && !seen.has(x.d.id)) seen.set(x.d.id, [x.s - n * 0.08, x.d]);
  const s = sift([...seen.values()].sort((a, b) => b[0] - a[0]).map(x => ({ d: x[1] }))); return { ...s, exact, list: s.list.slice(0, exact ? 40 : 12) };
}
export const invent = q => once('d:' + plain(q).toLowerCase() + avoidKey(A.get()), async () => { const r = await cook({ dish: plain(q), avoid: A.get() }); if (r.none) throw fail(tr('Схоже, це не страва. Спробуй назвати інакше.')); return { title: r.title, ing: r.ing, steps: r.steps, note: [r.time, r.serves && tr`порцій: ${r.serves}`].filter(Boolean).join(', '), link: '', en: false, cat: true }; });

const translate = id => once('m:' + id, () => cook({ id }));
async function original(id) {
  const r = await fetch(API + 'lookup.php?i=' + encodeURIComponent(id)), m = r.ok && (await r.json()).meals?.[0];
  if (!m) throw new Error('empty');
  const names = await load().then(x => x.ing, () => new Map()), ing = [];
  for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim(); if (n) ing.push({ name: (!isEn && names.get(n.toLowerCase())) || big(n), amount: (m['strMeasure' + i] || '').trim() }); }
  return { src: 'mealdb:' + m.idMeal, title: m.strMeal, img: m.strMealThumb, link: m.strSource || m.strYoutube || '', ing, steps: (m.strInstructions || '').replace(/\r/g, '').replace(/^\s*(step\s*)?\d+[.):]?\s*$/gim, '').trim(), en: true };
}
// Рецепт мовою застосунку. Українською його перекладає котик, а якщо не відповів, лишається оригінал із поясненням чому (en: true, why)
export async function full(d) {
  if (isEn) return original(d.id);      // база англійська, перекладати нічого
  const [o, t] = await Promise.allSettled([original(d.id), translate(d.id)]);
  if (o.status === 'rejected' && t.status === 'rejected') throw o.reason;
  const base = o.value || { src: 'mealdb:' + d.id, img: d.img, link: '' };
  return t.value ? { ...base, ...t.value, en: false } : { ...base, title: d.title || base.title, why: tr('Поки що англійською. ') + t.reason.message };
}
// Збережений рецепт мовою застосунку
export const other = async r => { const id = r.src.replace('mealdb:', ''); if (!isEn) return { ...await translate(id), en: false }; const { title, ing, steps } = await original(id); return { title, ing, steps, en: true }; };
