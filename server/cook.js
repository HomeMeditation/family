// Рецепти: переклад страви з TheMealDB, власний рецепт котика й підказка для пошуку. Усе безкоштовним ключем.
// Готове лежить у KV, тож кожну страву Gemini перекладає чи складає один раз. Іде лише назва страви, без даних сім'ї.
import { avoidDish, avoidKey } from './avoid.js';
import { call, stranger, why } from './ai.js';
import { json, parse } from './plan.js';

const str = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').replace(/[’']/g, 'ʼ').trim().slice(0, n) : '');
const big = s => s && s[0].toUpperCase() + s.slice(1);
const say = t => [{ type: 'user_input', content: [{ type: 'text', text: t }] }];
const arr = items => ({ type: 'array', items }), obj = (p, required = Object.keys(p)) => ({ type: 'object', properties: p, required });
const STR = { type: 'string' }, INT = { type: 'integer' }, BOOL = { type: 'boolean' };
const UNITS = 'Units are metric and Ukrainian: ст. л., ч. л., мл, г, кг, °C, см, шт., зубчики, банка.';

const TRANSLATE = `You translate a recipe into natural Ukrainian for a family cookbook. Never use Russian words or letters. Keep every ingredient and every instruction; never invent, merge or drop anything.
${UNITS} Convert exactly: 1 cup = 240 ml of liquid, 1 oz = 28 g, 1 lb = 450 g, 1 inch = 2.5 cm, °F to °C; numbers that are already metric stay the same.
title: the established Ukrainian name of the dish, sentence case.
ing: same numbers n as in the input. name: nominative case, as on a shopping list. amount: quantity and preparation ("2 шт., нарізати"); if only a purpose is given, say it ("для подачі"); empty if nothing is given.
steps: one clear action or a few closely related ones per item, polite plural ("Наріжте"), without numbers, headings or "Step 1".`;
const DISH = `You write home recipes in natural Ukrainian for a Ukrainian family. Never use Russian words or letters.
The request is the name of a dish, possibly misspelled, typed in another language or with the wrong keyboard layout. Understand which dish it is and give its classic, well-tested version for a home kitchen, with products from an ordinary Ukrainian supermarket. Do not add jokes, stories or comments.
ok: false if the request is not food or drink at all; then leave the rest empty.
title: the correct Ukrainian name, sentence case. serves: number of portions. time: total time in Ukrainian, e.g. "1 год 20 хв".
ing: name in nominative case as on a shopping list, amount with a unit. ${UNITS} Include salt and spices, but not water.
steps: 4–12 items in order, polite plural ("Наріжте"), with temperatures, times and how to tell it is ready; without numbers at the start. Meat, fish and eggs must be cooked to a safe temperature.`;
const DISH_EN = `You write home recipes in natural English for a family that lives in Ukraine.
The request is the name of a dish, possibly misspelled, typed in another language or with the wrong keyboard layout. Understand which dish it is and give its classic, well-tested version for a home kitchen, with products from an ordinary Ukrainian supermarket. Do not add jokes, stories or comments.
ok: false if the request is not food or drink at all; then leave the rest empty.
title: the established English name, sentence case; for a Ukrainian dish, its name with a short explanation in brackets. Ukrainian dishes, foods and places take their Ukrainian romanized names (syrnyky, borshch, varenyky, Kyiv), never Russian ones (syrniki, borscht, tvorog, Kiev); say cottage cheese for сир. serves: number of portions. time: total time, e.g. "1 h 20 min".
ing: name as on a shopping list, capitalized, amount with a unit. Units are metric: g, kg, ml, l, tbsp, tsp, °C, cm; count whole items with a bare number ("2"). Include salt and spices, but not water.
steps: 4–12 items in order, imperative ("Slice"), with temperatures, times and how to tell it is ready; without numbers at the start. Meat, fish and eggs must be cooked to a safe temperature.`;
const FIND = `A person searches a recipe collection. The query may be misspelled, in any language, typed with the wrong keyboard layout, or a description ("щось швидке з куркою"). Work out what they want to cook.
ok: false if it has nothing to do with food.
dish: what they mean, in correct Ukrainian, short, sentence case (Russian "сырники" → "Сирники", "курица" → "Курка", "картошка" → "Картопля").
words: up to 6 search phrases from the most exact to broader ones, 1–3 words each, mixing English and Ukrainian: names of this dish, very similar dishes, then the main ingredient. No generic words such as "recipe" or "food".`;

// У пошуку відрізняється лише рядок про назву, яку побачить людина
const FIND_UK = /dish: what they mean, in correct Ukrainian.*/, FIND_EN = 'dish: what they mean, in correct English, short, sentence case ("chiken" → "Chicken", "сирники" → "Syrnyky").';

export const translateRequest = (m, model) => json(model, TRANSLATE, say(`${m.title}\n\nIngredients (n. name | measure):\n${m.ing.map((i, n) => `${n + 1}. ${i.name} | ${i.amount}`).join('\n')}\n\nMethod:\n${m.steps}`),
  obj({ title: STR, ing: arr(obj({ n: INT, name: STR, amount: STR })), steps: arr(STR) }), 'low');
export const dishRequest = (q, model, lang, avoid) => json(model, (lang === 'en' ? DISH_EN : DISH) + avoidDish(avoid), say(q), obj({ ok: BOOL, title: STR, serves: INT, time: STR, ing: arr(obj({ name: STR, amount: STR })), steps: arr(STR) }), 'low');
export const findRequest = (q, model, lang) => json(model, lang === 'en' ? FIND.replace(FIND_UK, FIND_EN) : FIND, say(q), obj({ ok: BOOL, dish: STR, words: arr(STR) }));

const steps = x => (Array.isArray(x) ? x : []).map(s => str(s, 1500).replace(/^((крок|step)\s*)?\d+[.):]\s*/i, '')).filter(Boolean).slice(0, 60).join('\n');
export function readTranslate(res, m) {
  const r = parse(res), by = new Map((Array.isArray(r?.ing) ? r.ing : []).map(i => [i?.n, i])), title = str(r?.title, 120), st = steps(r?.steps);
  // Пропущений продукт гірший за відмову: застосунок тоді покаже оригінал
  if (!title || (m.steps && !st) || !m.ing.every((_, n) => str(by.get(n + 1)?.name, 80))) return null;
  return { title, ing: m.ing.map((_, n) => ({ name: big(str(by.get(n + 1).name, 80)), amount: str(by.get(n + 1).amount, 120) })), steps: st };
}
export function readDish(res) {
  const r = parse(res); if (r?.ok === false) return { none: true };
  const title = str(r?.title, 120), st = steps(r?.steps), ing = (Array.isArray(r?.ing) ? r.ing : []).map(i => ({ name: big(str(i?.name, 80)), amount: str(i?.amount, 120) })).filter(i => i.name).slice(0, 40);
  return title && st && ing.length ? { title, ing, steps: st, serves: r.serves > 0 && r.serves < 50 ? r.serves : 0, time: str(r.time, 30) } : null;
}
export function readFind(res) {
  const r = parse(res); if (r?.ok === false) return { none: true };
  const dish = str(r?.dish, 60), words = (Array.isArray(r?.words) ? r.words : []).map(w => str(w, 40)).filter(Boolean).slice(0, 6);
  return dish ? { dish, words } : null;
}

async function meal(id) {
  const r = await fetch('https://www.themealdb.com/api/json/v1/1/lookup.php?i=' + id, { signal: AbortSignal.timeout(10000) });
  const m = r.ok && (await r.json()).meals?.[0]; if (!m) return null;
  const ing = []; for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim(); if (n) ing.push({ name: n, amount: (m['strMeasure' + i] || '').trim() }); }
  return { title: m.strMeal, ing, steps: (m.strInstructions || '').replace(/\r/g, '').trim().slice(0, 12000) };
}
const plain = q => q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export async function cook(b, env, familyExists) {
  if (!env.GEMINI_KEY) return [503, 'no_key'];
  const id = /^\d{4,7}$/.test(b.id || '') && b.id, dish = typeof b.dish === 'string' && b.dish.length <= 80 && plain(b.dish), find = typeof b.find === 'string' && b.find.length <= 80 && plain(b.find);
  if (!id && !dish && !find) return [400, 'bad_input'];
  const no = await stranger(b, env, familyExists); if (no) return no;
  const en = !id && b.lang === 'en', at = id ? 'meal:1:' + id : (en ? 'cook:en1:' : 'cook:1:') + (dish ? 'd:' + dish + (avoidKey(b.avoid) && '|' + avoidKey(b.avoid)) : 'f2:' + find), ok = x => [200, typeof x === 'string' ? x : JSON.stringify(x), 'application/json'];
  const had = await env.KV.get(at); if (had) return ok(had);
  const m = id && await meal(id); if (id && !m) return [502, 'failed'];
  const make = id ? x => translateRequest(m, x) : dish ? x => dishRequest(b.dish.trim(), x, b.lang, b.avoid) : x => findRequest(b.find.trim(), x, b.lang);
  // Переклад і пошук веде швидка модель, складає рецепт — розумніша
  let bad = 'busy';
  for (let n = 0; n < 2; n++) {
    const r = await call(dish ? env.AI_TEXT : env.AI_ROUTE, env.GEMINI_KEY, make, find ? { wait: 9000, step: 2000 } : { wait: 40000, step: id ? 9000 : 6000 });
    if (!r) break;
    if (!r.ok) { const t = await r.text(); console.log('cook', r.status, t.slice(0, 300)); bad = why(r.status, t, false); break; }
    const j = await r.json().catch(() => null), x = id ? readTranslate(j, m) : dish ? readDish(j) : readFind(j);
    if (x) { const out = en ? JSON.stringify(x).replaceAll('ʼ', '’') : JSON.stringify(x); await env.KV.put(at, out, x.none || find ? { expirationTtl: 30 * 86400 } : {}); return ok(out); }
    bad = 'failed';
  }
  return [502, bad];
}
