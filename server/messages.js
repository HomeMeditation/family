// Що саме писати у сповіщеннях. Чиста логіка без мережі, щоб її можна було перевірити тестами.
import { MEALS, dateTitle, onDay, remind, slot } from './prefs.js';

// Слова кожною мовою: lang лежить у налаштуваннях сповіщень телефона, тож двоє можуть читати різними
const UK = {
  needs: { hug: 'Хоче обіймів', quiet: 'Хоче трохи тиші', talk: 'Хоче поговорити', food: 'Хоче чогось смачного', help: 'Просить допомоги' },
  moods: ['', 'важко', 'сумно', 'так собі', 'добре', 'чудово'], mood: m => `Настрій: ${m}`, fed: (t, n) => `Погодовано о ${t} (${n})`,
  wish: { both: 'Нове спільне бажання', yours: 'Записано твоє бажання', new: 'Нове бажання' }, more: n => ` і ще ${n}`, at: t => ` о ${t}`, remind: 'Нагадування', soon: t => `Через 2 години, о ${t}`,
  when: n => (n === 0 ? 'сьогодні' : n === 1 ? 'завтра' : `через ${plural(n, 'день', 'дні', 'днів')}`), years: n => plural(n, 'рік', 'роки', 'років'), test: 'Сповіщення працюють', app: 'Мурмяу',
};
const EN = {
  needs: { hug: 'Would love a hug', quiet: 'Needs some quiet', talk: 'Wants to talk', food: 'Wants something tasty', help: 'Is asking for help' },
  moods: ['', 'rough', 'sad', 'so-so', 'good', 'great'], mood: m => `Mood: ${m}`, fed: (t, n) => `Fed at ${t} (${n})`,
  wish: { both: 'New shared wish', yours: 'Your wish was added', new: 'New wish' }, more: n => ` and ${n} more`, at: t => ` at ${t}`, remind: 'Reminder', soon: t => `In 2 hours, at ${t}`,
  when: n => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`), years: n => `${n} ${n === 1 ? 'year' : 'years'}`, test: 'Notifications are working', app: 'Purrmeow',
};
export const say = lang => (lang === 'en' ? EN : UK);

export function local(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, time: `${p.hour}:${p.minute}` };
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const join = (a, L) => a.slice(0, 3).join(', ') + (a.length > 3 ? L.more(a.length - 3) : '');

// Подія щойно: погодували кота, обрано настрій, комусь щось потрібно, нове бажання. to — кому писати.
// Нотатку до настрою не показуємо: екран блокування бачать сторонні. key не дає надіслати те саме двічі.
const FRESH = 30 * 60000;
export function eventMessages(r, home, to, tz, now = Date.now(), lang) {
  if (!r || r.del || !home || now - r.upd > FRESH) return [];
  const L = say(lang), name = w => home[w] || L.app;
  if (r.type === 'feed' && home.cat && r.by !== to && now - r.at < FRESH) return [{ kind: 'feed', key: r.id, title: home.cat, body: L.fed(local(r.at, tz).time, name(r.by)), tab: 'today' }];
  if (r.type === 'mood' && r.who !== to) return [
    L.moods[r.level] && { kind: 'level', key: `${r.id}:l${r.level}`, title: name(r.who), body: L.mood(L.moods[r.level]), tab: 'today' },
    L.needs[r.need] && { kind: 'mood', key: `${r.id}:${r.need}`, title: name(r.who), body: L.needs[r.need], tab: 'today' },
  ].filter(Boolean);
  // Лише нове бажання, а не кожна правка. Хто готує подарунок, не згадуємо ніколи.
  if (r.type === 'wish' && r.by !== to && !r.got && now - r.at < 20 * 36e5) return [{ kind: 'wish', tag: r.id, key: r.id, title: name(r.by), body: `${r.owner === 'both' ? L.wish.both : r.owner === to ? L.wish.yours : L.wish.new}: ${r.title}`, tab: 'wish' }];
  return [];
}

// Нагадування за розкладом телефона
const plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
const plus = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
// Чи припадає важлива дата на цей день; 29 лютого у звичайний рік святкуємо 28-го (як у src/store.js)
function isOn(r, day) {
  if (!r.yearly) return r.date === day;
  const y = +day.slice(0, 4), [, m, d] = r.date.split('-').map(Number);
  return day === `${y}-${String(m).padStart(2, '0')}-${String(Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate())).padStart(2, '0')}`;
}

// Що з розкладу цього телефона припадає на цю хвилину.
export const due = (prefs, { time }) => [...MEALS, 'tasks', 'care', 'dates'].filter(k => prefs[k].on && prefs[k].time === time);
export function reminders(records, home, who, { date, time }, tz, prefs, now = Date.now()) {
  const L = say(prefs.lang), live = records.filter(r => r && !r.del), out = [], kinds = due(prefs, { time }), has = k => kinds.includes(k);
  if (has('tasks')) {
    const tasks = live.filter(r => r.type === 'task' && !r.done && r.date && (r.kind === 'us' ? r.date === date : r.date <= date) && (r.who === 'both' || r.who === who)).sort((a, b) => b.date.localeCompare(a.date) || (a.time || '99').localeCompare(b.time || '99'));
    if (tasks.length) out.push({ kind: 'tasks', title: prefs.tasks.text, body: join(tasks.map(t => t.title + (t.time && t.date === date ? L.at(t.time) : '')), L), tab: 'today' });
  }
  // Улюбленець необовʼязковий: без імені про нього не нагадуємо
  if (has('care') && home.cat) for (const c of live.filter(r => r.type === 'care' && r.next)) {
    const n = days(date, c.next);
    if (prefs.care.ahead.includes(n)) out.push({ kind: 'care', tag: c.id, title: home.cat, body: `${c.title}: ${L.when(n)}`, tab: 'cat' });
  }
  if (has('dates')) for (const r of live.filter(r => r.type === 'date' && r.date)) for (const n of prefs.dates.ahead) {
    const day = plus(date, n); if (!isOn(r, day)) continue;
    const y = r.yearly ? +day.slice(0, 4) - (r.year || +r.date.slice(0, 4)) : 0, w = L.when(n);
    out.push({ kind: 'dates', tag: r.id, title: dateTitle(r, home), body: w[0].toUpperCase() + w.slice(1) + (y > 0 ? `, ${L.years(y)}` : ''), tab: 'today' });
  }
  // Якщо кота щойно погодували, про їжу не нагадуємо
  const fed = live.some(r => r.type === 'feed' && now - r.at < MEAL_GAP);
  for (const k of MEALS) if (has(k) && !fed && home.cat) out.push({ kind: k, title: home.cat, body: prefs[k].text, tab: 'today' });
  const shared = live.filter(r => r.type === 'remind').map(remind).filter(Boolean);
  for (const r of [...shared, ...prefs.own]) if (r.on && r.time === time && onDay(r, date)) out.push({ kind: 'remind', tag: r.id, title: L.remind, body: r.text, tab: 'today' });
  return out;
}
// Справа з часом: нагадуємо за 2 години. Якщо о цій самій хвилині йде ранковий список, справа вже є в ньому.
export const SOON = 2;
export const timed = (t, from = '') => !!t && !t.del && !t.done && t.type === 'task' && !!slot(t.time) && t.date >= from;
export function soon(tasks, who, t, prefs) {
  if (!prefs.soon.on) return [];
  const at = new Date(Date.parse(`${t.date}T${t.time}Z`) + SOON * 36e5).toISOString().slice(0, 16);
  return tasks.filter(x => timed(x) && `${x.date}T${x.time}` === at && (x.who === 'both' || x.who === who) && !(x.date === t.date && due(prefs, t).includes('tasks')))
    .map(x => ({ kind: 'soon', tag: x.id, title: x.title, body: say(prefs.lang).soon(x.time), tab: 'today' }));
}
export const MEAL_GAP = 2 * 36e5;
