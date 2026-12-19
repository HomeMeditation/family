import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarHeart, ImagePlus, Plus } from 'lucide-react';
import * as S from './store.js';
import { Btn, Chips, Field, Group, Row, Sheet, Switch, del, toast, useEditor } from './ui.jsx';
import { DateField, Month, monthOff } from './Calendar.jsx';
import * as P from './push.js';
import * as Pics from './pics.js';
import { shrinkFor } from './image.js';
import { view } from './Viewer.jsx';
import { MOODS, moodId } from './Today.jsx';
import CatFace from './CatFace.jsx';
import { DayAnswers } from './Question.jsx';
import { dateTitle, isBirthday } from '../server/prefs.js';
import { Reminders, dayReminders, newRemind } from './Remind.jsx';
import { LOC, low, tr } from './i18n.js';

const name = r => dateTitle(r, S.home());
const years = (r, day) => { const n = S.yearsOn(r, day); return n ? S.plural(n, 'рік', 'роки', 'років') : ''; };
// Стовпчиком: спершу скільки вже минуло, нижче скільки лишилося
const Lines = ({ r, day }) => [S.passed(r), S.untilDay(r, day)].filter(Boolean).map(t => <span className="sub-line" key={t}>{t}</span>);

// На «Сьогодні» дата зʼявляється лише за тиждень
export function Soon({ onOpen }) {
  const near = S.dates().filter(x => S.daysTo(x.day) >= 0 && S.daysTo(x.day) <= 7).slice(0, 2);
  if (!near.length) return null;
  return <div className="list soon">{near.map(({ r, day }) => <Row key={r.id} icon={<CalendarHeart />} title={name(r)} sub={<Lines r={r} day={day} />} chevron onClick={onOpen} />)}</div>;
}

// Цього дня в минулі роки
export function YearAgo({ onOpen }) {
  const m = S.yearsAgo()[0]; if (!m) return null;
  const n = new Date().getFullYear() - +m.date.slice(0, 4);
  return <button type="button" className="card ago" onClick={() => onOpen(m.date)}>{m.pic && <Photo key={m.pic} id={m.pic} alt="" />}<span><b>{n === 1 ? tr('Рік тому') : tr`${S.plural(n, 'рік', 'роки', 'років')} тому`}</b><span>{m.text || tr('Був гарний день')}</span></span></button>;
}

// Фото зі сховища; tap — відкрити на весь екран
function Photo({ id, alt, tap }) {
  const [src, set] = useState(() => Pics.peek(id)), [bad, setBad] = useState(false);
  const get = () => { setBad(false); Pics.load(id).then(set, () => setBad(true)); };
  useEffect(() => { if (!src) get(); }, []);
  if (!src) return bad && tap ? <button type="button" className="photo none" onClick={get}>{tr('Фото ще не завантажилося. Спробувати знову')}</button> : <span className="photo none" />;
  return tap ? <button type="button" className="photo" aria-label={tr`${alt}: відкрити на весь екран`} onClick={e => view(e.currentTarget.firstChild, { save: true })}><img src={src} alt={alt} /></button> : <img className="photo" src={src} alt={alt} />;
}

export function CalendarSheet({ open, day, onClose }) { return <Sheet open={open} title={tr('Календар')} onClose={onClose}><Body start={day} /></Sheet>; }
function Body({ start }) {
  const today = S.iso(), [off, setOff] = useState(() => (start ? monthOff(start) : 0)), [day, setDay] = useState(start || today), ed = useEditor(), me = useEditor(), re = useEditor();
  const kept = new Set(S.list('memory').map(m => m.date)), mems = S.memories(day), asked = new Set(S.list('answer').map(a => a.date)), bell = new Set(S.list('remind').concat(P.prefs()?.own || []).filter(r => r.on && r.date >= today).map(r => r.date));
  const pair = S.pair(), all = S.dates(), on = d => all.filter(x => S.isOn(x.r, d)).map(x => x.r);
  const mood = (d, w) => S.get(moodId(d, w)), word = (d, w) => `${S.nameOf(w)}: ${mood(d, w) ? low(MOODS[mood(d, w).level][0]) : tr('не відмічено')}`;
  const full = d => S.fromIso(d).toLocaleDateString(LOC, { day: 'numeric', month: 'long', weekday: 'long' });
  const here = on(day), add = date => ed.show({ title: '', date, yearly: true, year: '' });
  const turn = n => { setOff(n); const t = new Date(); setDay(n ? S.iso(new Date(t.getFullYear(), t.getMonth() + n, 1)) : today); };
  return <>
    <Month off={off} setOff={turn} cell={(d, n) => { const e = on(d); return <button type="button" key={d} className={'md' + (d === today ? ' now' : '') + (e.length ? ' ev' : '') + (kept.has(d) ? ' mem' : '') + (asked.has(d) ? ' qa' : '') + (bell.has(d) ? ' rm' : '')} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined}
      aria-label={[full(d), ...e.map(name), ...(kept.has(d) ? [tr('є спогад')] : []), ...(asked.has(d) ? [tr('є відповіді')] : []), ...(bell.has(d) ? [tr('є нагадування')] : []), ...(d <= today ? pair.map(w => word(d, w)) : [])].join(', ')} onClick={() => setDay(d)}>
      <span>{n}</span><p>{d <= today && pair.map(w => <i key={w} className={mood(d, w) ? 'b' + mood(d, w).level : ''} />)}</p></button>; }} />
    <Group title={S.daysTo(day) === 0 ? tr('Сьогодні') : S.fromIso(day).toLocaleDateString(LOC, { day: 'numeric', month: 'long' })} action={<button type="button" className="link" onClick={() => add(day)}><Plus aria-hidden="true" />{tr('Дата')}</button>}>
      {here.map(r => <Row key={r.id} icon={<CalendarHeart />} title={name(r)} sub={day === today ? S.passed(r) : years(r, day) && (day > today ? tr('Буде ') : tr('Було ')) + years(r, day)} chevron onClick={() => ed.show(r)} />)}
      {dayReminders(day).map(r => <Row key={r.id} icon={<Bell />} title={r.text} sub={tr`О ${r.time}. ${r.shared ? tr('Нам обом') : tr('Лише мені')}`} chevron onClick={() => re.show(r)} />)}
      {day <= today ? pair.map(w => <Row key={w} lead={<span className="mood-dot">{mood(day, w) ? <CatFace mood={mood(day, w).level} /> : <i />}</span>} title={S.nameOf(w)} sub={[mood(day, w) ? MOODS[mood(day, w).level][0] : tr('Не відмічено'), mood(day, w)?.note].filter(Boolean).join('. ')} />)
        : !here.length && !dayReminders(day).length && <Row title={tr('Поки нічого')} sub={tr('Торкнись «Дата», щоб додати')} />}
    </Group>
    <Reminders ed={re} onAdd={() => re.show(newRemind(day))} />
    <DayAnswers day={day} />
    {mems.map(m => <article className="memory" key={m.id}>
      {m.pic && <Photo key={m.pic} id={m.pic} alt={m.text || tr('Спогад')} tap />}
      {m.text && <p>{m.text}</p>}
      <footer><span>{S.nameOf(m.by)}</span><button type="button" className="link" onClick={() => me.show(m)}>{tr('Змінити')}</button></footer>
    </article>)}
    {day <= today && <Btn kind="wide" onClick={() => me.show({ date: day, text: '', pic: '' })}><ImagePlus aria-hidden="true" />{mems.length ? tr('Ще один спогад') : tr('Додати спогад')}</Btn>}
    <Group title={tr('Важливі дати')}>
      {all.map(({ r, day: d }) => <Row key={r.id} title={name(r)} sub={<Lines r={r} day={d} />} chevron onClick={() => ed.show(r)} />)}
      {!all.length && <Row icon={<CalendarHeart />} title={tr('Додати першу дату')} sub={tr('Річниця, день народження, новосілля')} chevron onClick={() => add(day)} />}
    </Group>
    <div className="legend marks"><span><b className="ev" />{tr('Важлива дата')}</span><span><b className="mem" />{tr('Спогад')}</span><span><b className="qa" />{tr('Відповіді')}</span><span><b className="rm" />{tr('Нагадування#багато')}</span></div>
    <div className="legend">{MOODS.map((m, i) => m && <span key={i}><i className={'b' + i} />{m[0]}</span>)}</div>
    <p className="foot">{tr`Ліва крапка: ${S.nameOf(pair[0])}. Права: ${S.nameOf(pair[1])}.`}</p>
    <Edit key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
    <EditMemory key={'m' + me.key} open={me.open} item={me.item} onClose={me.close} />
  </>;
}

const IDEAS = [tr('Наша річниця'), tr('День народження'), tr('День котика')];
function Edit({ item, open, onClose }) {
  const [f, set] = useState(() => item && { ...item, who: item.whose ? 'other' : item.who || '', whose: item.whose || '', year: item.year ? String(item.year) : '' });
  const born = isBirthday(f), now = new Date().getFullYear(), y = +f?.year, bad = !!f?.year && (f.year.length === 4 ? y < 1900 || y > now : true), ok = !!f?.title.trim() && !!f.date && !(f.yearly && bad);
  const save = () => { S.put('date', { title: f.title.trim(), date: f.date, yearly: f.yearly, year: f.yearly && y ? y : 0, who: born && f.who !== 'other' ? f.who || '' : '', whose: born && f.who === 'other' ? f.whose.trim() : '' }, item.id); onClose(); };
  return <Sheet open={open} title={item?.id ? tr('Важлива дата') : tr('Нова дата')} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    {!item.id && <Chips label={tr('Підказки')} value={f.title} options={IDEAS.filter(t => S.hasPet() || !/котик|\bcat\b/i.test(t)).map(t => [t, t])} onChange={title => set({ ...f, title })} />}
    {born && <><p className="label">{tr('Чий')}</p><Chips label={tr('Чий день народження')} value={f.who} options={[...[...S.pair(), ...(S.hasPet() ? ['cat'] : [])].map(w => [w, S.nameOf(w)]), ['other', tr('Інше імʼя')]]} onChange={who => set({ ...f, who })} /></>}
    <div className="list form">
      {born && f.who === 'other' && <Field label={tr('Імʼя')} value={f.whose} maxLength={40} onChange={e => set({ ...f, whose: e.target.value })} />}
      <Field label={tr('Що за день')} value={f.title} maxLength={80} onChange={e => set({ ...f, title: e.target.value })} />
      <DateField label={tr('Коли')} value={f.date} onChange={date => set({ ...f, date })} />
      <Switch label={tr('Щороку')} on={f.yearly} onChange={yearly => set({ ...f, yearly })} />
      {f.yearly && <Field label={born ? tr('Рік народження (необовʼязково)') : tr('З якого року (необовʼязково)')} value={f.year} inputMode="numeric" maxLength={4} onChange={e => set({ ...f, year: e.target.value.replace(/\D/g, '') })} />}
    </div>
    {f.yearly && <p className="foot" role="status">{f.year.length === 4 && bad ? tr`Рік має бути від 1900 до ${now}.` : born ? tr('Якщо вказати рік, застосунок рахуватиме, скільки виповнюється.') : tr('Якщо вказати рік, застосунок рахуватиме, скільки минуло.')}</p>}
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>{tr('Видалити')}</Btn>}
  </>}</Sheet>;
}

function EditMemory({ item, open, onClose }) {
  const [f, set] = useState(item), [fresh, setFresh] = useState(''), [busy, setBusy] = useState(false), file = useRef(null);
  const onFile = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; setBusy(true); try { setFresh(await shrinkFor(x)); } catch { toast(tr('Це фото не вдалося відкрити')); } finally { setBusy(false); } };
  const ok = !busy && !!f && !!(f.text.trim() || f.pic || fresh);
  const save = async () => {
    setBusy(true);
    try {
      const pic = fresh ? await Pics.add(fresh) : f.pic;
      if (item.pic && item.pic !== pic) S.remove(item.pic);
      S.put('memory', { date: f.date, text: f.text.trim(), pic }, item.id); onClose();
    } catch { setBusy(false); toast(tr('Фото не збереглося. Перевір, чи є місце на телефоні')); }
  };
  const drop = () => { S.remove(item.id); if (item.pic) S.remove(item.pic); toast(tr('Видалено'), () => { S.patch(item.id, {}); if (item.pic) S.patch(item.pic, {}); }); onClose(); };
  return <Sheet open={open} title={item?.id ? tr('Спогад') : tr('Новий спогад')} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    {fresh ? <img className="photo" src={fresh} alt={tr('Вибране фото')} /> : f.pic && <Photo key={f.pic} id={f.pic} alt={tr('Фото спогаду')} />}
    <div className={'mem-pick' + (fresh || f.pic ? ' two' : '')}><Btn kind={fresh || f.pic ? '' : 'wide'} disabled={busy} onClick={() => file.current.click()}>{!(fresh || f.pic) && <ImagePlus aria-hidden="true" />}{busy ? tr('Зачекай…') : fresh || f.pic ? tr('Інше фото') : tr('Додати фото')}</Btn>
      {(fresh || f.pic) && <Btn onClick={() => { setFresh(''); set({ ...f, pic: '' }); }}>{tr('Без фото')}</Btn>}</div>
    <div className="list form">
      <Field label={tr('Кілька слів')} area rows={3} maxLength={600} value={f.text} onChange={e => set({ ...f, text: e.target.value })} />
      <DateField label={tr('Коли')} past value={f.date} onChange={date => set({ ...f, date })} />
    </div>
    {item.id && <Btn kind="bad wide" onClick={drop}>{tr('Видалити')}</Btn>}
  </>}</Sheet>;
}
