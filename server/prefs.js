// Налаштування сповіщень одного телефона й правила нагадувань. Спільний файл для застосунку і сервера.
export const MEALS = ['breakfast', 'lunch', 'dinner'];
export const DEFAULTS = {
  breakfast: { on: true, time: '07:30', text: 'Час снідати' }, lunch: { on: true, time: '17:00', text: 'Час обідати' }, dinner: { on: true, time: '23:00', text: 'Час вечеряти' },
  feed: { on: true }, care: { on: true, time: '09:00', ahead: [0, 1, 3] },
  level: { on: true }, mood: { on: true }, wish: { on: true },      // обрано настрій, щось потрібно, нове бажання
  tasks: { on: true, time: '09:00', text: 'На сьогодні' }, dates: { on: true, time: '09:00', ahead: [0, 1, 7] }, soon: { on: true },      // soon — за 2 години до справи з часом
};
// Типові слова англійською. Якщо людина їх не змінювала, вони міняються разом із мовою застосунку
const EN_TEXT = { breakfast: 'Time for breakfast', lunch: 'Time for lunch', dinner: 'Time for dinner', tasks: 'For today' };
export const defaultText = (k, lang) => (lang === 'en' ? EN_TEXT[k] : DEFAULTS[k].text);
export const AHEAD = [0, 1, 3, 7], OWN_MAX = 10, TEXT_MAX = 100;

const text = x => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX) : '');
// Чий день народження: who — хтось із сімʼї (a, b, cat), whose — імʼя іншої людини
export const isBirthday = r => /народж|birthday/i.test(r?.title || '');
export function dateTitle(r, home) { const n = isBirthday(r) && (home?.[r.who] || r.whose); return n ? `${r.title}: ${n}` : r.title; }
// Справжній час «20:33» або порожньо
export const slot = t => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') ? t : '');
const pick = (x, all) => all.filter(n => Array.isArray(x) && x.includes(n));

// Нагадування: або один раз (date), або щотижня (days, 0 — понеділок). Спільні лежать записами remind у базі, особисті — у підписці телефона.
export function remind(o) {
  const date = /^\d{4}-\d\d-\d\d$/.test(o?.date || '') ? o.date : '';
  const r = { id: String(o?.id || '').replace(/[^\w-]/g, '').slice(0, 40), on: o?.on !== false, text: text(o?.text), time: slot(o?.time), date, days: date ? [] : pick(o?.days, [0, 1, 2, 3, 4, 5, 6]) };
  return r.id && r.text && r.time && (date || r.days.length) ? r : null;
}
export const onDay = (r, date) => (r.date ? r.date === date : r.days.includes((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7));

// Приймає і старий вигляд ({ feed: true }), і новий; зайве відкидає, бракуюче доповнює
export function clean(p) {
  const lang = p?.lang === 'en' ? 'en' : 'uk', out = { lang };
  for (const [k, d] of Object.entries(DEFAULTS)) {
    const v = p?.[k], o = v && typeof v === 'object' ? v : {}, r = out[k] = { on: v !== false && o.on !== false };
    if (d.time) r.time = slot(o.time) || d.time;
    if (d.text) { const own = text(o.text); r.text = own && own !== d.text && own !== EN_TEXT[k] ? own : defaultText(k, lang); }
    if (d.ahead) { const a = pick(o.ahead, AHEAD); r.ahead = a.length ? a : d.ahead; }
  }
  out.own = (Array.isArray(p?.own) ? p.own : []).map(remind).filter(Boolean).slice(0, OWN_MAX);
  return out;
}
