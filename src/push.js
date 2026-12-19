// Сповіщення: дозвіл, підписка цього телефона і звернення до сервера (папка server).
import * as S from './store.js';
import { getCode } from './sync.js';
import { clean } from '../server/prefs.js';
import { lang, tr } from './i18n.js';

const SERVER = import.meta.env?.DEV ? 'http://localhost:8787' : 'https://family-push.lavrykpl.workers.dev', KEY = 'BH8P7bF_2N3OcQUR28Gzozh7wvioH-iPhusocP4zp38pLotoh_-6ohOhoHvakdH5jTRUtZm-rllD1Cad3QwUgEA';
const ls = globalThis.localStorage, PREFS = 'family-push', OLD = 'family-push-old';
const post = (path, body) => fetch(SERVER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: getCode(), ...body }) });

export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const prefs = () => { try { const p = JSON.parse(ls.getItem(PREFS)); return p && clean({ ...p, lang }); } catch { return null; } };   // null — вимкнено
const save = p => { p ? ls.setItem(PREFS, JSON.stringify(p)) : ls.removeItem(PREFS); S.ping(); };
const last = () => { try { return JSON.parse(ls.getItem(OLD)); } catch { return null; } };   // обране до вимкнення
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
  if (await Notification.requestPermission() !== 'granted') return tr('Дозвіл не надано. Його можна ввімкнути в Параметрах iPhone: Сповіщення → Мурмяу.');
  const p = prefs() || clean({ ...last(), lang });
  try { await register(p); save(p); return ''; }
  catch (e) { return e.message === 'no_family' ? tr('Записи ще не відправилися в базу. Спробуй за хвилину.') : tr('Не вдалося увімкнути. Перевір інтернет і спробуй ще раз.'); }
}
// Повзунок рухається одразу. На сервер ідемо по черзі, щоб швидкі зміни не затерли одна одну; не вийшло — повертаємо, як було.
let line = Promise.resolve();
export function setPrefs(next) {
  const old = prefs(), today = S.iso(), own = (next.own || old.own).filter(r => !r.date || r.date >= today);
  save(clean({ ...old, ...next, own }));
  return line = line.then(async () => {
    try { if (prefs()) await register(prefs()); return true; }
    catch { const now = prefs(); if (now) save(clean({ ...now, ...Object.fromEntries(Object.keys(next).map(k => [k, old[k]])) })); return false; }
  });
}
export async function disable() {
  const sub = await subscription().catch(() => null);
  if (sub) { await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  ls.setItem(OLD, JSON.stringify(prefs())); save(null);
}
export async function test() { try { return (await post('/test', { endpoint: (await subscription()).endpoint })).ok; } catch { return false; } }

// Викликає sync.js, коли запис уже в базі. Що саме писати й кому, вирішує сервер.
export function announce(r) {
  if (r.type !== 'remind' && !(r.type === 'task' && 'time' in r) && (r.del || !['feed', 'mood', 'wish'].includes(r.type))) return;      // про нагадування і справи з часом сервер має знати і зміни, і видалення
  post('/event', { id: r.id }).catch(() => {});
}
// Нова родина щойно зʼявилася в базі: сервер перевіряє її запрошення і вмикає їй котика
export const hello = () => post('/hello').catch(() => {});
// Адреса підписки з часом змінюється, тож оновлюємо її при запуску і коли змінився власник телефона.
let who;
export function init() {
  const renew = () => { if (prefs() && getCode() && S.getMe() && supported() && Notification.permission === 'granted') register(prefs()).catch(() => {}); };
  who = S.getMe(); renew();
  S.subscribe(() => { if (S.getMe() !== who) { who = S.getMe(); renew(); } });
}
