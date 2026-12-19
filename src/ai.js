// Помічник на Gemini. Ключ лежить на сервері (папка server), сюди він не потрапляє.
// Розмови лежать у IndexedDB (фото завеликі для localStorage), а їхні тексти зашифрованими йдуть у хмару: vault.js.
import { formOf, getMe } from './store.js';
import { getCode } from './sync.js';
import { lang, tr } from './i18n.js';
import { get as avoided } from './avoid.js';

// Під час розробки звертаємося до сервера на цьому ж комп'ютері (wrangler dev)
const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev', KEEP = 60, KEEP_IMG = 20;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('family-ai', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
// fn отримує сховище й функцію, що чекає на запит; усе в одній транзакції, тож паралельні записи не губляться
const run = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('kv', mode); let out; t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error); fn(t.objectStore('kv'), (q, f) => { q.onsuccess = () => f(q.result); }, x => { out = x; }); }); } finally { d.close(); } };
export const trim = list => list.slice(-KEEP).map((m, i, a) => (m.img && i < a.length - KEEP_IMG ? { ...m, img: undefined, lost: true } : m));
// Розмови: кожна окремим записом «c:номер», бо фото великі, а список «chats» тримає лише назви й час.
// cloud — час зміни, яка вже є у хмарі; «gone» — видалене, про що хмара ще не знає.
const MAX = 200, put = (ix, c) => [{ id: c.id, title: titleOf(c.list), upd: c.upd }, ...ix.filter(x => x.id !== c.id)].sort((a, b) => b.upd - a.upd);
export const titleOf = list => { const t = (list.find(m => m.who === 'me' && m.text)?.text || '').replace(/\s+/g, ' ').trim(); return t ? t.slice(0, 90) : tr('Фото'); };
export const chats = () => run('readwrite', (s, on, out) => on(s.get('chats'), ix => {
  if (ix) return out(ix);
  // перша версія мала одну розмову
  on(s.get('chat'), old => { const c = { id: 'first', upd: Date.now(), list: old || [] }; ix = old?.length ? put([], c) : []; if (ix.length) s.put(c, 'c:first'); s.put(ix, 'chats'); s.delete('chat'); out(ix); });
})).catch(() => []);
export const open = id => run('readonly', (s, on, out) => on(s.get('c:' + id), out)).catch(() => null);
// Повертає оновлений список або null, якщо телефон не зберіг
export const save = c => run('readwrite', (s, on, out) => on(s.get('chats'), ix => {
  const all = put(ix || [], c), keep = all.slice(0, MAX);
  all.slice(MAX).forEach(x => s.delete('c:' + x.id));
  s.put({ ...c, list: trim(c.list) }, 'c:' + c.id); s.put(keep, 'chats'); out(keep);
  on(s.get('gone'), g => { if (g) s.put(g.filter(x => x.id !== c.id), 'gone'); });
})).catch(() => null);
export const drop = id => run('readwrite', (s, on, out) => on(s.get('chats'), ix => { const n = (ix || []).filter(x => x.id !== id); s.delete('c:' + id); s.put(n, 'chats'); out(n); on(s.get('gone'), g => s.put([...(g || []).filter(x => x.id !== id), { id, upd: Date.now() }], 'gone')); })).catch(() => null);
export const gone = () => run('readonly', (s, on, out) => on(s.get('gone'), g => out(g || [])));
export const sent = (id, upd, del) => run('readwrite', (s, on) => (del ? on(s.get('gone'), g => s.put((g || []).filter(x => x.id !== id || x.upd !== upd), 'gone')) : on(s.get('chats'), ix => s.put(ix.map(x => (x.id === id && x.upd === upd ? { ...x, cloud: upd } : x)), 'chats'))));
export const unsent = () => run('readwrite', (s, on) => on(s.get('chats'), ix => { s.put((ix || []).map(({ cloud, ...x }) => x), 'chats'); s.delete('gone'); }));
// Запис із хмари. Те, що змінили тут і ще не відправили, головніше. Зображення беремо зі своєї копії.
export const remote = c => run('readwrite', (s, on) => on(s.get('chats'), ix => on(s.get('gone'), g => {
  ix ||= []; const mine = ix.find(x => x.id === c.id);
  if ((g || []).some(x => x.id === c.id) || (mine && (mine.cloud !== mine.upd || mine.upd >= c.upd))) return;
  if (c.del) { if (mine) { s.delete('c:' + c.id); s.put(ix.filter(x => x.id !== c.id), 'chats'); } return; }
  if (!Array.isArray(c.list) || !c.list.length) return;
  on(s.get('c:' + c.id), old => {
    const pics = new Map((old?.list || []).filter(m => m.img).map(m => [m.id, m.img])), list = c.list.map(m => (pics.has(m.id) ? { ...m, img: pics.get(m.id) } : m));
    const all = put(ix, { ...c, list }).map(x => (x.id === c.id ? { ...x, cloud: c.upd } : x)), keep = all.slice(0, MAX);
    all.slice(MAX).forEach(x => s.delete('c:' + x.id));
    if (keep.some(x => x.id === c.id)) s.put({ id: c.id, upd: c.upd, list }, 'c:' + c.id);
    s.put(keep, 'chats');
  });
})));

const b64 = u => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(u || ''); return m && { type: 'image', mime_type: m[1], data: m[2] }; };
// Останні репліки, а з фото лише найновіше: його й правлять, коли просять «зроби штори темнішими».
const lastPic = list => list.filter(m => !m.err).slice(-8).findLast(m => m.img);
export function build(list) {
  const ok = list.filter(m => !m.err), last = ok.at(-1), pic = lastPic(list);
  const recent = ok.slice(-16);
  while (recent.length && recent[0].who !== 'me') recent.shift();
  // Малюнок помічника показуємо моделі як вкладення останнього запитання: у своїх репліках вона приймає лише текст.
  return recent.map(m => ({ type: m.who === 'me' ? 'user_input' : 'model_output', content: [{ type: 'text', text: [m.text, m.ctx, m.ideas && '```ideas\n' + JSON.stringify(m.ideas) + '\n```'].filter(Boolean).join('\n') || (m.who === 'me' ? tr('Фото') : tr('Малюнок готовий')) }, (m === pic && m.who === 'me') || (m === last && pic?.who === 'ai') ? b64(pic.img) : null].filter(Boolean) }));
}
// Текст чи малюнок. Звичайні запитання без фото йдуть одразу у відповідь; решту визначає Gemini за самим текстом, фото туди не йде.
const DRAWISH = /нама(л|рю)|(^|[^а-яіїєґ])малю|картин|зобра[жз]|згенер|візуал|ескіз|постер|листівк|логотип|аватар|іконк|шпалер|побачити|покаж|вигляда|draw|paint|sketch|picture|image|photo|logo|poster|postcard|wallpaper|avatar|icon|generate|show me|look like/i;
const NEW = /(^|[^а-яіїєґ])(намалюй|малюй|згенеруй|зобрази)|^\W*(please |can you |could you )?(draw|paint|sketch|generate)\b/i, EDIT = /(^|[^а-яіїєґ])(зміни|поміняй|заміни|перефарбуй|пофарбуй|прибери|забери|додай|постав|зроби)|^\W*(please |can you |could you )?(change|replace|repaint|recolou?r|remove|add|put|make|turn)\b/i;
export const maybeDraw = list => !!list.at(-1).text && (!!lastPic(list) || DRAWISH.test(list.at(-1).text));
export const guess = list => { const t = list.at(-1).text || '', pic = !!lastPic(list); return pic && EDIT.test(t) ? { mode: 'edit', prompt: '', photo: true } : NEW.test(t) ? { mode: 'new', prompt: '', photo: !!list.at(-1).img } : { mode: 'talk' }; };
export const words = list => build(list.map(m => (m.img ? { ...m, img: undefined, text: `${m.text || ''} ${m.who === 'me' ? '[photo]' : '[picture]'}`.trim() } : m)));
// Рецепт чи поради для двох модель дописує окремим блоком; ховаємо його й показуємо кнопки.
// own — категорія, яку вибрала людина: чужих назв категорій від моделі не беремо.
const line = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
export function parse(res, own = '') {
  const parts = (res.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []);
  const raw = parts.filter(p => p.type === 'text').map(p => p.text).join('').trim(), pic = parts.findLast(p => p.type === 'image' && p.data);
  let recipe = null;
  const m = /```recipe\s*([\s\S]*?)```/.exec(raw);
  if (m) try {
    const r = JSON.parse(m[1]), s = x => (typeof x === 'string' ? x.trim() : '');
    const ing = (Array.isArray(r.ing) ? r.ing : []).map(i => ({ name: s(i?.name), amount: s(i?.amount) })).filter(i => i.name);
    const steps = Array.isArray(r.steps) ? r.steps.map(s).filter(Boolean).join('\n') : s(r.steps);
    if (s(r.title) && ing.length) recipe = { title: s(r.title).slice(0, 120), ing, steps, link: '', en: false };
  } catch { /* відповідь лишається звичайним текстом */ }
  let ideas = null;
  const n = /```ideas\s*([\s\S]*?)```/.exec(raw);
  if (n) try {
    ideas = JSON.parse(n[1]).map(x => ({ title: line(x?.title, 120).replace(/^[«"“]+(.*?)[»"”]+$/, '$1'), orig: line(x?.orig, 120), year: x?.year > 1900 && x.year < 2100 ? Math.floor(x.year) : 0, cat: ['cinema', 'game', 'draw'].includes(x?.cat) ? x.cat : own, why: line(x?.why, 300) }))
      .filter(x => x.title).slice(0, 6).map(x => (x.orig.toLowerCase() === x.title.toLowerCase() ? { ...x, orig: '' } : x));
  } catch { ideas = null; }
  return { ...(ideas?.length ? { ideas } : /```ideas/.test(raw) && { broken: true }), text: raw.replace(/```(recipe|ideas)[\s\S]*?(```|$)/g, '').replace(/(^|[\s(«])\*(?=[^\s*])([^*\n]+)\*(?!\*)/g, '$1$2').trim(), recipe, img: pic ? `data:${pic.mime_type || 'image/png'};base64,${pic.data}` : undefined };
}

const WHY = {
  no_key: tr('Котика ще не підключено.'), no_family: tr('Записи ще не відправилися в базу. Спробуй за хвилину.'), not_yours: tr('Котик відповідає лише запрошеним родинам.'),
  busy: tr('У Google зараз велика черга. Спробуй за хвилину.'),
  quota: tr('Ліміт Gemini на зараз вичерпано. Спробуй пізніше.'), no_draw: tr('Малювання ще не підключено. Розмовляти вже можна.'), hungry: tr('Щоб він знову малював, його треба погодувати. А поговорити він може й голодний.'), key: tr('Google не приймає ключ. Його треба оновити.'),
  blocked: tr('На це Gemini не відповідає. Спробуй сказати інакше.'), big: tr('Фото завелике. Спробуй інше.'),
};
const post = (body, signal) => fetch(SERVER + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify({ code: getCode(), lang, ...body }) });
// plan — уже відоме рішення (для повтору); onPlan повідомляє, що почалося: розмова чи малюнок
export async function ask(list, plan, onPlan = () => {}) {
  if (!getCode()) return { err: tr('Спершу введи сімейний код у «Налаштуваннях».') };
  const stop = new AbortController(), h = setTimeout(() => stop.abort(), 140000);
  try {
    const tips = list.findLast(m => m.ctx);
    if (!plan && list.at(-1).ctx) plan = { mode: 'talk' };
    if (!plan && maybeDraw(list)) { const r = await post({ route: true, input: words(list) }, stop.signal); plan = r.ok ? await r.json().catch(() => null) : null; plan ||= guess(list); }
    plan ||= { mode: 'talk' };
    const draw = plan.mode !== 'talk';
    onPlan(plan);
    const r = await post({ draw, ...(draw ? { plan } : { form: formOf(getMe()), tips: !!tips, avoid: avoided() }), input: build(list) }, stop.signal);
    if (!r.ok) { const w = await r.text(); return { err: WHY[w] || tr('Котик не відповів. Спробуй ще раз.'), plan, ...(w === 'hungry' && { hungry: true }) }; }
    const { broken, ...a } = parse(await r.json(), tips?.cat);
    if (broken) return { err: tr('Котик заплутався в порадах. Спробуй ще раз.'), plan };
    return a.text || a.img || a.recipe ? a : { err: WHY.blocked };
  } catch (e) { return { err: e.name === 'AbortError' ? tr('Gemini думає задовго. Спробуй ще раз.') : tr('Немає звʼязку. Перевір інтернет.'), plan }; }
  finally { clearTimeout(h); }
}
