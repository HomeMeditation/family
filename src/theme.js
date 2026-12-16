// Вигляд: 'auto' — за годинником телефона, 'day' або 'night' — вибрано вручну. Зберігається на кожному телефоні окремо.
// Той самий розрахунок є в index.html, щоб екран не блимав під час запуску.
const KEY = 'family-theme';
export const DAY_FROM = 7, DAY_TO = 19;
export const getMode = () => localStorage.getItem(KEY) || 'auto';
export const resolve = (mode, hour) => (mode === 'auto' ? (hour >= DAY_FROM && hour < DAY_TO ? 'day' : 'night') : mode);
export function apply() { document.documentElement.dataset.theme = resolve(getMode(), new Date().getHours()); }
export function setMode(m) { m === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, m); apply(); }
