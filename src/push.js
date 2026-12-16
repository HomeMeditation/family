// Сповіщення: дозвіл, підписка цього телефона і звернення до сервера (папка server).
import * as S from './store.js';
import { getCode } from './sync.js';

const SERVER = 'https://family-push.lavrykpl.workers.dev', KEY = 'BH8P7bF_2N3OcQUR28Gzozh7wvioH-iPhusocP4zp38pLotoh_-6ohOhoHvakdH5jTRUtZm-rllD1Cad3QwUgEA';
const ls = globalThis.localStorage, PREFS = 'family-push';
export const KINDS = [['feed', 'Кота погодовано'], ['bowl', 'Миска порожня до 20:00'], ['care', 'Здоровʼя кота'], ['tasks', 'Справи на сьогодні, о 9:00'], ['mood', 'Комусь щось потрібно']];
const post = (path, body) => fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: getCode(), ...body }) });

export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const prefs = () => { try { return JSON.parse(ls.getItem(PREFS)); } catch { return null; } };   // null — вимкнено
const save = p => { p ? ls.setItem(PREFS, JSON.stringify(p)) : ls.removeItem(PREFS); S.ping(); };
const within = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]);

async function subscription() {
  const reg = await within(navigator.serviceWorker.ready, 10000, 'sw');
  return await reg.pushManager.getSubscription() || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY });
}
async function register(p) {
  const sub = (await subscription()).toJSON();
  const r = await post('/subscribe', { who: S.getMe(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, prefs: p, sub });
  if (!r.ok) throw new Error(await r.text());
}
// Повертає '' або пояснення, що не так.
export async function enable() {
  if (await Notification.requestPermission() !== 'granted') return 'Дозвіл не надано. Його можна ввімкнути в Параметрах iPhone: Сповіщення → Дім.';
  const p = prefs() || Object.fromEntries(KINDS.map(([k]) => [k, true]));
  try { await register(p); save(p); return ''; }
  catch (e) { return e.message === 'no_family' ? 'Записи ще не відправилися в базу. Спробуй за хвилину.' : 'Не вдалося увімкнути. Перевір інтернет і спробуй ще раз.'; }
}
export async function setPref(k, on) {
  const old = prefs(), p = { ...old, [k]: on };
  save(p);
  try { await register(p); return true; } catch { save(old); return false; }
}
export async function disable() {
  const sub = await subscription().catch(() => null);
  if (sub) { await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  save(null);
}
export async function test() { try { return (await post('/test', { endpoint: (await subscription()).endpoint })).ok; } catch { return false; } }

// Викликає sync.js, коли запис уже в базі. Що саме писати й кому, вирішує сервер.
export function announce(r) {
  if (r.del || !(r.type === 'feed' || (r.type === 'mood' && r.need))) return;
  post('/event', { id: r.id }).catch(() => {});
}
// Адреса підписки з часом змінюється, тож оновлюємо її при запуску і коли змінився власник телефона.
let who;
export function init() {
  const renew = () => { if (prefs() && getCode() && S.getMe() && supported() && Notification.permission === 'granted') register(prefs()).catch(() => {}); };
  who = S.getMe(); renew();
  S.subscribe(() => { if (S.getMe() !== who) { who = S.getMe(); renew(); } });
}
