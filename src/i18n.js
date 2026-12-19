// Дві мови. Ключ — сам український текст, переклади лежать у en.js; чого там немає, лишається українською (за цим стежить тест).
// tr('Готово') або tr`Через ${n} хв` (у словнику: 'Через {0} хв'). Мова вибирається на кожному телефоні окремо.
// Її зміна перезапускає застосунок, тож tr() можна викликати й поза функціями.
import { EN, EN_COUNT } from './en.js';

const KEY = 'family-lang', ls = globalThis.localStorage;
// Перший запуск: мова телефона. Українська й російська (поки її немає в застосунку) дають українську, решта — англійську.
export const pick = phone => (/^(uk|ru)\b/i.test(phone || 'uk') ? 'uk' : 'en');
// Хто вже користувався застосунком до появи вибору, лишається з українською. Вирішене одразу записуємо, щоб мова не змінилася сама.
function start() {
  if (!ls || !globalThis.document) return 'uk';
  const had = ls.getItem(KEY); if (had) return had === 'en' ? 'en' : 'uk';
  const l = ls.getItem('family-data') ? 'uk' : pick(navigator.language); try { ls.setItem(KEY, l); } catch { /* немає місця */ } return l;
}
export const lang = start();
export const isEn = lang === 'en';
export const LOC = isEn ? 'en-GB' : 'uk';      // британська: 24 години, тиждень з понеділка, «17 December»
export const keep = l => ls.setItem(KEY, l);
// Після # — уточнення для словника, якого не видно: 'Нагадування#багато'
export function tr(s, ...v) {
  const key = Array.isArray(s) ? s.reduce((a, x, i) => `${a}{${i - 1}}${x}`) : s, say = isEn && EN[key] || key.split('#')[0];
  return v.length ? say.replace(/\{(\d)\}/g, (_, i) => v[i]) : say;
}
// Число зі словом: plural(5, 'день', 'дні', 'днів')
const PL = new Intl.PluralRules('uk');
export const plural = (n, one, few, many) => `${n} ${isEn ? EN_COUNT[one][+(n !== 1)] : { one, few }[PL.select(n)] || many}`;
// «Сьогодні» посеред речення з малої; назви місяців англійською не чіпаємо
export const low = s => s && s[0].toLowerCase() + s.slice(1);
if (globalThis.document) document.documentElement.lang = lang;
// Назва під іконкою на екрані телефона. Safari бере перший маніфест, який побачив, тому в index.html його немає: додаємо тут одразу потрібний.
if (globalThis.document) {
  const name = isEn ? 'Purrmeow' : 'Мурмяу';
  document.title = name; document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', name);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: isEn ? 'manifest-en.webmanifest' : 'manifest.webmanifest' }));
}
