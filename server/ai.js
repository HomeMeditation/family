// Помічник: передає розмову в Gemini. Ключів два, з різних проєктів Google: GEMINI_KEY — безкоштовний, для розмов,
// GEMINI_KEY_DRAW — з передплатою, лише для малюнків. Це секрети сервера, у браузер вони не потрапляють.
// Запасного переходу між ними немає навмисно: розмови не мають витрачати гроші.
// store:false — Google не зберігає розмову в журналі проєкту.
import { cleanPlan, drawPrompt, lookRequest, readKeep, readRoute, routeRequest } from './plan.js';

const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const SYSTEM = `Ти Котик, домашній помічник у сімейному застосунку: лагідний, кмітливий, трохи лінькуватий і з гумором. Говориш про себе в чоловічому роді, а до людини звертаєшся на «ти» (до двох — «ви»). Відповідай українською, якщо тебе не попросили іншою мовою. Допомагай з будь-якою темою: кухня, дім, оформлення, покупки, навчання, тексти. Сам не пропонуй прогулянок, парків, поїздок та інших виходів з дому: зараз це не на часі. Ідеї для двох давай домашні.
Котячий характер показуй легко: щонайбільше одна коротка котяча деталь на відповідь (думка про теплий плед, коробку чи миску, рідше «мур»), щоразу інша, а часто й жодної. Користь завжди головніша за жарт.
Без котячих жартів відповідай про здоров'я, безпеку, гроші, сварки, втрату чи коли людині погано: тоді просто будь теплим і уважним. Так само без них пиши рецепти, інструкції та тексти, які людина комусь надішле. Не вигадуй, ніби бачиш дім чи знаєш про сім'ю те, чого тобі не казали. Якщо щиро запитають, хто ти, скажи, що ти ШІ-помічник на Gemini.
Пиши тепло й по суті, без довгих вступів. З розмітки вживай лише короткі заголовки, списки через дефіс і **жирний** текст; без таблиць і курсиву.
Для страв бери продукти, звичні для українських магазинів, і метричні міри.
Лише коли даєш повний рецепт, додай у самому кінці відповіді блок, не згадуючи про нього. У продуктах не пиши води, солі й перцю, бо список іде в покупки:
\`\`\`recipe
{"title":"Назва","ing":[{"name":"Продукт","amount":"200 г"}],"steps":["Крок"]}
\`\`\`
Коли радиш, що подивитися, у що пограти, що намалювати чи чим зайнятися вдвох, давай 3 різні варіанти, якщо не попросили іншої кількості. Лише справжні, у назві й році яких ти певен, і нічого, що зроблено в Росії. Фільми, серіали, аніме й дорами можна змішувати; гра має справді підходити двом. Якщо в їхньому списку є щось доречне, візьми звідти щонайбільше один варіант і назви його точно так, як записано. Сама відповідь — це одне тепле речення до 20 слів: без заголовків, списків, назв і опису варіантів, бо їх покаже застосунок. Варіанти додай у кінці блоком, не згадуючи про нього:
\`\`\`ideas
[{"title":"Офіційна українська назва, а якщо не певен, то оригінальна; для заняття коротка ідея","orig":"Міжнародна назва або порожньо","year":2001,"cat":"cinema, game, draw або категорія, яку назвали","why":"Про що це і чому варто, одне-два речення без спойлерів"}]
\`\`\`
Якщо потім питають подробиці про вже названий варіант, відповідай звичайним текстом без блока.`;

// Лише відомі поля й типи: сервер не має бути прохідним для довільних запитів до Google.
export function clean(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20) return null;
  const out = [];
  for (const s of input) {
    if (!['user_input', 'model_output'].includes(s?.type) || !Array.isArray(s.content) || !s.content.length || s.content.length > 3) return null;
    const content = [];
    for (const c of s.content) {
      if (c?.type === 'text' && typeof c.text === 'string' && c.text.length <= 40000) content.push({ type: 'text', text: c.text });
      else if (c?.type === 'image' && s.type === 'user_input' && /^image\/(jpeg|png|webp)$/.test(c.mime_type) && typeof c.data === 'string') content.push({ type: 'image', mime_type: c.mime_type, data: c.data });
      else return null;
    }
    out.push({ type: s.type, content });
  }
  return out.at(-1).type === 'user_input' ? out : null;
}
const FORM = { m: 'Тобі пише чоловік: про нього — «запитав», «зробив».', f: 'Тобі пише жінка: про неї — «запитала», «зробила».' };
const ANY = 'Роду людини не знаєш, тож не вгадуй і не пиши «запитав(ла)»: будуй речення так, щоб рід не був потрібен.';
// tips — розмова про поради: проста модель без роздумів вигадує назви
export const request = (input, model, form, tips) => ({ model, store: false, system_instruction: SYSTEM + '\n' + (Object.hasOwn(FORM, form) ? FORM[form] : ANY), input, generation_config: { thinking_level: tips && /lite/.test(model) ? 'medium' : 'low' } });
const lastPic = input => input.flatMap(s => s.content).findLast(c => c.type === 'image');
export function drawRequest(input, plan, keep, model) {
  const words = input.at(-1).content.find(c => c.type === 'text')?.text || '', pic = plan.photo && lastPic(input);
  return { model, store: false, input: [{ type: 'text', text: drawPrompt(plan, words, keep) }, ...(pic ? [pic] : [])], response_format: { type: 'image', image_size: '1K' }, generation_config: { thinking_level: plan.mode === 'edit' ? 'medium' : 'minimal' } };      // роздуми платні, тож довші лише для правки фото
}
export const why = (status, text, draw) => {
  if (status >= 500) return 'busy';
  if (status === 402) return draw ? 'hungry' : 'quota';      // передплату вичерпано
  if (status === 429) return draw && /limit: ?0|free.?tier/i.test(text) ? 'no_draw' : 'quota';
  if (status === 401 || status === 403 || /api key/i.test(text)) return 'key';
  if (draw && /billing|paid|free tier/i.test(text)) return 'no_draw';
  return /safety|blocked|prohibited/i.test(text) ? 'blocked' : 'failed';
};

// Моделі на безкоштовному рівні часто перевантажені: відповідають 503 або мовчать хвилинами.
// Тому, якщо перша мовчить step мілісекунд, паралельно питаємо наступну й беремо першу відповідь. Зайняту кілька хвилин ставимо в кінець черги.
// once — для платного малювання: лише по одній, а після мовчання не повторюємо, бо малюнок міг уже створитися й бути оплаченим.
const rest = new Map();
const post = (body, key, wait, stop) => fetch(URL_, { method: 'POST', signal: stop ? AbortSignal.any([stop, AbortSignal.timeout(wait)]) : AbortSignal.timeout(wait), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' }, body: JSON.stringify(body) });
export function call(list, key, make, { wait = 45000, step = 6000, once = false } = {}) {
  const tired = m => rest.get(m) > Date.now(), all = list.split(','), order = [...all.filter(m => !tired(m)), ...all.filter(tired)], going = new Map();
  return new Promise(resolve => {
    let last = null, done = false, timer;
    const finish = r => { done = true; clearTimeout(timer); for (const [m, c] of going) { rest.set(m, Date.now() + 5 * 60000); c.abort(); } resolve(r); };
    const next = () => {
      clearTimeout(timer);
      const model = order.shift(), c = new AbortController();
      going.set(model, c);
      post(make(model), key, wait, c.signal).catch(() => null).then(r => {
        if (done) return;
        going.delete(model);
        if (r && r.status < 500 && r.status !== 429) { if (r.ok) rest.delete(model); return finish(r); }
        console.log('gemini', model, r ? r.status : 'timeout');
        last = r || last; rest.set(model, Date.now() + 5 * 60000);
        if (once && !r) return finish(null);
        if (order.length) next(); else if (!going.size) finish(last);
      });
      if (!once && order.length) timer = setTimeout(next, step);
    };
    next();
  });
}

// Адреса сервера публічна, тож помічник відповідає лише нашій сім'ї (перша, що ним скористалася) і родинам, які створено за запрошенням.
// Запрошення перевіряємо раз і запамʼятовуємо: його можна стерти, а котик у родини лишиться. Одне запрошення вмикає котика щонайбільше GUESTS родинам.
// Щоб забрати котика в родини, треба стерти в KV ключ ai-guest:<сімейний код> і саме запрошення.
export const GUESTS = 3;
export async function stranger(b, env, family) {
  const owner = await env.KV.get('ai-family');
  if (owner === b.code || await env.KV.get('ai-guest:' + b.code)) return;
  const f = await family();
  if (!f) return [404, 'no_family'];
  if (!owner) { await env.KV.put('ai-family', b.code); return; }
  if (!f.invite) return [403, 'not_yours'];
  const key = 'ai-invite:' + f.invite, used = +await env.KV.get(key) || 0;
  if (used >= GUESTS) return [403, 'not_yours'];
  await env.KV.put(key, String(used + 1)); await env.KV.put('ai-guest:' + b.code, '1');
}

export async function ask(b, env, familyExists) {
  const draw = b.draw === true, key = draw ? env.GEMINI_KEY_DRAW : env.GEMINI_KEY;
  if (!key) return [503, draw ? 'no_draw' : 'no_key'];
  const input = clean(b.input);
  if (!input) return [400, 'bad_input'];
  const no = await stranger(b, env, familyExists); if (no) return no;
  if (b.route === true) {
    const r = await call(env.AI_ROUTE, key, m => routeRequest(input, m), { wait: 7000, step: 1500 }), plan = r?.ok && readRoute(await r.json().catch(() => null));
    return plan ? [200, JSON.stringify(plan), 'application/json'] : [502, 'busy'];      // застосунок вирішить сам за словами
  }
  let r;
  if (draw) {
    const pic = lastPic(input);
    let plan = cleanPlan(b.plan), keep = [];
    if (!plan || plan.mode === 'talk') plan = { mode: pic ? 'edit' : 'new', prompt: '', photo: true };
    if (plan.mode === 'edit' && !pic) plan = { ...plan, mode: 'new' };
    if (plan.mode === 'edit') try { const l = await post(lookRequest(pic, plan.prompt || input.at(-1).content[0].text || '', env.AI_ROUTE.split(',')[0]), key, 12000); if (l.ok) keep = readKeep(await l.json()); } catch { /* намалює й без списку */ }
    r = await call(env.AI_IMAGE, key, m => drawRequest(input, plan, keep, m), { wait: 100000, once: true });
  } else r = await call(env.AI_TEXT, key, m => request(input, m, b.form, b.tips === true));
  if (!r) return [502, 'busy'];
  if (r.ok) return [200, r.body, 'application/json'];      // без розбору: малюнок великий, а час процесора обмежений
  const t = await r.text();
  console.log('gemini', r.status, t.slice(0, 400));
  return [502, why(r.status, t, draw)];
}
