// Вигляд: 'auto' — за годинником телефона, 'day' або 'night' — вибрано вручну. Зберігається на кожному телефоні окремо.
// Той самий розрахунок є в index.html, щоб екран не блимав під час запуску.
const KEY = 'family-theme';
export const DAY_FROM = 7, DAY_TO = 19;
// Одного вечора, 16 грудня 2026, день триває до опівночі. Потім рядок і перевірку в index.html можна прибрати.
export const longDay = (d = new Date()) => d.toDateString() === 'Wed Dec 16 2026';
export const getMode = () => localStorage.getItem(KEY) || 'auto';
export const resolve = (mode, hour, long = false) => (mode === 'auto' ? (hour >= DAY_FROM && (hour < DAY_TO || long) ? 'day' : 'night') : mode);
export function apply() { document.documentElement.dataset.theme = resolve(getMode(), new Date().getHours(), longDay()); }
export function setMode(m) { m === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, m); apply(); }
