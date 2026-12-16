// Помічник на Gemini. Ключ лежить на сервері (папка server), сюди він не потрапляє.
// Розмова зберігається тільки на цьому телефоні (IndexedDB: фото завеликі для localStorage) і не синхронізується.
import { getCode } from './sync.js';

// Під час розробки звертаємося до сервера на цьому ж комп'ютері (wrangler dev)
const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev', KEEP = 60, KEEP_IMG = 20;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('family-ai', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const load = () => run('readonly', s => s.get('chat')).then(x => x || []).catch(() => []);
export const trim = list => list.slice(-KEEP).map((m, i, a) => (m.img && i < a.length - KEEP_IMG ? { ...m, img: undefined } : m));
export const store = list => run('readwrite', s => s.put(trim(list), 'chat')).catch(() => {});

const b64 = u => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(u || ''); return m && { type: 'image', mime_type: m[1], data: m[2] }; };
// Для малювання йде один запит: опис і останнє зображення, щоб можна було просити «зроби штори темнішими».
// Для розмови — останні репліки, а з фото лише найновіше.
export function build(list, draw) {
  const ok = list.filter(m => !m.err), last = ok.at(-1);
  const pic = ok.slice(-8).findLast(m => m.img);
  if (draw) return [{ type: 'user_input', content: [{ type: 'text', text: last.text }, b64(pic?.img)].filter(Boolean) }];
  const recent = ok.slice(-16);
  while (recent.length && recent[0].who !== 'me') recent.shift();
  // Малюнок помічника показуємо моделі як вкладення останнього запитання: у своїх репліках вона приймає лише текст.
  return recent.map(m => ({ type: m.who === 'me' ? 'user_input' : 'model_output', content: [{ type: 'text', text: m.text || (m.who === 'me' ? 'Фото' : 'Малюнок готовий') }, (m === pic && m.who === 'me') || (m === last && pic?.who === 'ai') ? b64(pic.img) : null].filter(Boolean) }));
}
// Рецепт модель дописує окремим блоком; ховаємо його й показуємо кнопки.
export function parse(res) {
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
  return { text: raw.replace(/```recipe[\s\S]*?(```|$)/, '').trim(), recipe, img: pic ? `data:${pic.mime_type || 'image/png'};base64,${pic.data}` : undefined };
}

const WHY = {
  no_key: 'Помічника ще не підключено.', no_family: 'Записи ще не відправилися в базу. Спробуй за хвилину.', not_yours: 'Помічник підключений до іншої сімʼї.',
  busy: 'У Google зараз велика черга. Спробуй за хвилину.',
  quota: 'Ліміт Gemini на зараз вичерпано. Спробуй пізніше.', no_draw: 'Малювання ще не підключено. Розмовляти вже можна.', hungry: 'Щоб він знову малював, його треба погодувати. А поговорити він може й голодний.', key: 'Google не приймає ключ. Його треба оновити.',
  blocked: 'На це Gemini не відповідає. Спробуй сказати інакше.', big: 'Фото завелике. Спробуй інше.',
};
export async function ask(list, draw) {
  if (!getCode()) return { err: 'Спершу створи сімейний код у «Налаштуваннях».' };
  const stop = new AbortController(), h = setTimeout(() => stop.abort(), 120000);
  try {
    const r = await fetch(SERVER + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ code: getCode(), draw, input: build(list, draw) }) });
    if (!r.ok) { const w = await r.text(); return { err: WHY[w] || 'Помічник не відповів. Спробуй ще раз.', ...(w === 'hungry' && { hungry: true }) }; }
    const a = parse(await r.json());
    return a.text || a.img || a.recipe ? a : { err: WHY.blocked };
  } catch (e) { return { err: e.name === 'AbortError' ? 'Gemini думає задовго. Спробуй ще раз.' : 'Немає звʼязку. Перевір інтернет.' }; }
  finally { clearTimeout(h); }
}
