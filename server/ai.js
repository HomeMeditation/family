// Помічник: передає розмову в Gemini. Ключів два, з різних проєктів Google: GEMINI_KEY — безкоштовний, для розмов,
// GEMINI_KEY_DRAW — з передплатою, лише для малюнків. Це секрети сервера, у браузер вони не потрапляють.
// Запасного переходу між ними немає навмисно: розмови не мають витрачати гроші.
// store:false — Google не зберігає розмову в журналі проєкту.
const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const SYSTEM = `Ти домашній помічник у сімейному застосунку. Відповідай українською, якщо тебе не попросили іншою мовою. Допомагай з будь-якою темою: кухня, дім, оформлення, покупки, подорожі, навчання, тексти.
Пиши тепло й по суті, без довгих вступів. З розмітки вживай лише короткі заголовки, списки через дефіс і **жирний** текст; без таблиць.
Для страв бери продукти, звичні для українських магазинів, і метричні міри.
Лише коли даєш повний рецепт, додай у самому кінці відповіді блок, не згадуючи про нього. У продуктах не пиши води, солі й перцю, бо список іде в покупки:
\`\`\`recipe
{"title":"Назва","ing":[{"name":"Продукт","amount":"200 г"}],"steps":["Крок"]}
\`\`\``;
const DRAW = 'Create one image for this request. If a photo is attached, keep its room, layout and perspective and change only what is asked. Request: ';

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
export function request(input, draw, model) {
  if (!draw) return { model, store: false, system_instruction: SYSTEM, input, generation_config: { thinking_level: 'low' } };
  const [t, ...pics] = input.at(-1).content;
  return { model, store: false, input: [{ type: 'text', text: DRAW + (t.text || '') }, ...pics], response_format: { type: 'image', image_size: '1K' }, generation_config: { thinking_level: 'minimal' } };      // роздуми теж платні
}
export const why = (status, text, draw) => {
  if (status >= 500) return 'busy';
  if (status === 402) return draw ? 'hungry' : 'quota';      // передплату вичерпано
  if (status === 429) return draw && /limit: ?0|free.?tier/i.test(text) ? 'no_draw' : 'quota';
  if (status === 401 || status === 403 || /api key/i.test(text)) return 'key';
  if (draw && /billing|paid|free tier/i.test(text)) return 'no_draw';
  return /safety|blocked|prohibited/i.test(text) ? 'blocked' : 'failed';
};

// Найновіші моделі на безкоштовному рівні часто перевантажені: відповідають 503 або мовчать хвилинами.
// Тому йдемо по списку, а зайняту модель кілька хвилин не чіпаємо, щоб не чекати на неї щоразу.
const rest = new Map();
const models = (env, draw) => (draw ? env.AI_IMAGE : env.AI_TEXT).split(',');
export async function call(input, draw, key, env, wait = draw ? 100000 : 20000) {
  const all = models(env, draw), free = all.filter(m => !(rest.get(m) > Date.now()));
  let last = null;
  for (const model of free.length ? free : all) {
    try {
      last = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(wait), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' }, body: JSON.stringify(request(input, draw, model)) });
      if (last.status < 500 && last.status !== 429) { if (last.ok) rest.delete(model); return last; }
    } catch {
      last = null;
      if (draw) return null;      // малюнок міг уже створитися й бути оплаченим, тож удруге не просимо
    }
    console.log('gemini', model, last ? last.status : 'timeout');
    if (model !== all.at(-1)) rest.set(model, Date.now() + 5 * 60000);
  }
  return last;
}

export async function ask(b, env, familyExists) {
  const draw = b.draw === true, key = draw ? env.GEMINI_KEY_DRAW : env.GEMINI_KEY;
  if (!key) return [503, draw ? 'no_draw' : 'no_key'];
  const input = clean(b.input);
  if (!input) return [400, 'bad_input'];
  // Адреса сервера публічна, тож помічник належить одній сім'ї: першій, що ним скористалася після підключення ключа.
  const owner = await env.KV.get('ai-family');
  if (owner && owner !== b.code) return [403, 'not_yours'];
  if (!owner) { if (!await familyExists()) return [404, 'no_family']; await env.KV.put('ai-family', b.code); }
  const r = await call(input, draw, key, env);
  if (!r) return [502, 'busy'];
  if (r.ok) return [200, r.body, 'application/json'];      // без розбору: малюнок великий, а час процесора обмежений
  const t = await r.text();
  console.log('gemini', r.status, t.slice(0, 400));
  return [502, why(r.status, t, draw)];
}
