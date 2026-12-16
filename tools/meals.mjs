// Складає src/meals-index.json: усі страви TheMealDB з українськими назвами, щоб шукати просто на телефоні.
// Запуск: node tools/meals.mjs (ключ GEMINI_KEY береться з server/.dev.vars). Уже перекладене вдруге не перекладає.
import fs from 'node:fs';
const here = p => new URL(p, import.meta.url), OUT = here('../src/meals-index.json'), MEMO = here('./meals-uk.json');
const key = /^GEMINI_KEY=(.+)$/m.exec(fs.readFileSync(here('../server/.dev.vars'), 'utf8'))[1].trim().replace(/^"|"$/g, '');
const memo = fs.existsSync(MEMO) ? JSON.parse(fs.readFileSync(MEMO, 'utf8')) : { title: {}, ing: {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'];

const meals = [];
for (const l of 'abcdefghijklmnopqrstuvwxyz0123456789') meals.push(...((await (await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?f=${l}`)).json()).meals || []));
const seen = new Map(meals.map(m => [m.idMeal, m])), all = [...seen.values()].sort((a, b) => a.idMeal - b.idMeal);
const ings = m => { const o = []; for (let i = 1; i <= 20; i++) { const n = (m['strIngredient' + i] || '').trim().toLowerCase(); if (n && !o.includes(n)) o.push(n); } return o; };
const names = [...new Set(all.flatMap(ings))].sort();
console.log('страв', all.length, 'продуктів', names.length);

const RULES = {
  title: 'Translate dish names into natural Ukrainian, as in a good Ukrainian cookbook. Use the established Ukrainian name when it exists (Borscht → Борщ, Pierogi → Вареники, Pancakes → Млинці). Transliterate foreign names by Ukrainian rules and, if the name alone says nothing, add what it is in a few words (Bigos → Бігос, тушкована капуста з м’ясом). Never use Russian words or letters. Sentence case, no quotes, at most 60 characters.',
  ing: 'Translate cooking ingredient names into Ukrainian, as written on a shopping list in a Ukrainian supermarket: nominative case, sentence case, no brand explanations, at most 40 characters. Never use Russian words or letters. "Self-raising flour" → "Борошно з розпушувачем", "Cottage cheese" → "Кисломолочний сир", "Cheese" → "Твердий сир", "Oil" → "Олія", "Butter" → "Вершкове масло".',
};
async function translate(kind, list, extra = x => x) {
  const left = list.filter(x => !memo[kind][x]);
  for (let i = 0; i < left.length; i += 60) {
    const part = left.slice(i, i + 60); let ok = false;
    for (let t = 0; t < 9 && !ok; t++) {
      const body = { model: MODELS[t % 3], store: false, system_instruction: RULES[kind] + ' Return one item per input line with the same number n.', input: [{ type: 'user_input', content: [{ type: 'text', text: part.map((x, n) => `${n + 1}. ${extra(x)}`).join('\n') }] }], generation_config: { thinking_level: 'low' },
        response_format: { type: 'text', mime_type: 'application/json', schema: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { n: { type: 'integer' }, uk: { type: 'string' } }, required: ['n', 'uk'] } } }, required: ['items'] } } };
      try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', { method: 'POST', signal: AbortSignal.timeout(90000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' }, body: JSON.stringify(body) }), j = await r.json();
        if (!r.ok) throw new Error(r.status);
        const items = JSON.parse(j.steps.filter(s => s.type === 'model_output').flatMap(s => s.content).map(c => c.text || '').join('')).items;
        if (items.length !== part.length) throw new Error('кількість ' + items.length);
        for (const x of items) { const uk = x.uk.trim().replace(/[’']/g, 'ʼ'); if (part[x.n - 1] && uk) memo[kind][part[x.n - 1]] = uk[0].toUpperCase() + uk.slice(1); }
        ok = true; fs.writeFileSync(MEMO, JSON.stringify(memo, null, 1));
      } catch (e) { console.log(kind, i, MODELS[t % 3], String(e).slice(0, 80)); await sleep(4000); }
    }
    console.log(kind, Math.min(i + 60, left.length) + '/' + left.length); await sleep(1500);
  }
}
// Ручні виправлення — tools/meals-fix.json; вони сильніші за машинний переклад
const fix = JSON.parse(fs.readFileSync(here('./meals-fix.json'), 'utf8')), uk = (k, x) => fix[k][x] || memo[k][x];
const byTitle = new Map(all.map(m => [m.strMeal.trim(), m]));
await translate('title', [...byTitle.keys()], t => { const m = byTitle.get(t); return `${t} (${m.strArea}, ${m.strCategory}: ${ings(m).slice(0, 4).join(', ')})`; });
await translate('ing', names);
const at = new Map(names.map((n, i) => [n, i])), cats = [...new Set(all.map(m => m.strCategory))].sort(), areas = [...new Set(all.map(m => m.strArea || ''))].sort();
const IMG = 'https://www.themealdb.com/images/media/meals/';
fs.writeFileSync(OUT, JSON.stringify({ cats, areas, ing: names.map(n => [n, uk('ing', n) || n]), meals: all.map(m => [+m.idMeal, uk('title', m.strMeal.trim()) || m.strMeal.trim(), m.strMeal.trim(), m.strMealThumb.replace(IMG, ''), cats.indexOf(m.strCategory), areas.indexOf(m.strArea || ''), ings(m).map(n => at.get(n))]) }));
console.log('готово', (fs.statSync(OUT).size / 1024).toFixed(0) + ' КБ', 'без перекладу:', all.filter(m => !memo.title[m.strMeal.trim()]).length, names.filter(n => !memo.ing[n]).length);
for (const k of ['title', 'ing']) for (const x of Object.keys(fix[k])) if (!memo[k][x]) console.log('зайве виправлення:', x);
