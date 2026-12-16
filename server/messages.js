// Що саме писати у сповіщеннях. Чиста логіка без мережі, щоб її можна було перевірити тестами.
export const KINDS = ['feed', 'bowl', 'care', 'tasks', 'mood'];
const NEEDS = { hug: 'Хоче обіймів', quiet: 'Хоче трохи тиші', talk: 'Хоче поговорити', food: 'Хоче чогось смачного', walk: 'Хоче прогулятися', help: 'Просить допомоги' };

export function local(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, time: `${p.hour}:${p.minute}` };
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const join = a => a.slice(0, 3).join(', ') + (a.length > 3 ? ` і ще ${a.length - 3}` : '');

// Подія щойно: погодували кота або комусь щось потрібно. Нотатку до настрою не показуємо: екран блокування бачать сторонні.
export function eventMessage(r, home, tz, now = Date.now()) {
  if (!r || r.del || !home) return null;
  if (r.type === 'feed' && now - r.at < 30 * 60000) return { kind: 'feed', from: r.by, key: r.id, title: home.cat, body: `Погодовано о ${local(r.at, tz).time} (${home[r.by] || '?'})`, tab: 'today' };
  if (r.type === 'mood' && NEEDS[r.need] && now - r.upd < 30 * 60000) return { kind: 'mood', from: r.who, key: `${r.id}:${r.need}`, title: home[r.who] || 'Дім', body: NEEDS[r.need], tab: 'today' };
  return null;
}

// Нагадування за розкладом: вранці о 9 — справи й здоров'я кота, о 20 — якщо миску не відмічали.
export function reminders(records, home, who, { date, hour }, tz) {
  const live = records.filter(r => r && !r.del), out = [];
  if (hour === 9) {
    const tasks = live.filter(r => r.type === 'task' && !r.done && r.date && (r.kind === 'us' ? r.date === date : r.date <= date) && (r.who === 'both' || r.who === who)).sort((a, b) => b.date.localeCompare(a.date));
    if (tasks.length) out.push({ kind: 'tasks', title: 'На сьогодні', body: join(tasks.map(t => t.title)), tab: 'today' });
    for (const c of live.filter(r => r.type === 'care' && r.next)) {
      const n = days(date, c.next);
      if (n === 3 || n === 1 || n === 0) out.push({ kind: 'care', title: home.cat, body: `${c.title}: ${['сьогодні', 'завтра', '', 'через 3 дні'][n]}`, tab: 'cat' });
    }
  }
  if (hour === 20 && !live.some(r => r.type === 'feed' && local(r.at, tz).date === date)) out.push({ kind: 'bowl', title: home.cat, body: 'Сьогодні їжу ще не відмічали', tab: 'today' });
  return out;
}
