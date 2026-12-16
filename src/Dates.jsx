import { useState } from 'react';
import { CalendarHeart, Plus } from 'lucide-react';
import * as S from './store.js';
import { Btn, Chips, Field, Group, Row, Sheet, Switch, del, useEditor } from './ui.jsx';
import { DateField, Month } from './Calendar.jsx';
import { MOODS, moodId } from './Today.jsx';

const years = (r, day) => { const n = S.yearsOn(r, day); return n ? S.plural(n, 'рік', 'роки', 'років') : ''; };
const line = (...x) => x.filter(Boolean).join(' · ');

// На «Сьогодні» дата зʼявляється лише за тиждень
export function Soon({ onOpen }) {
  const near = S.dates().filter(x => S.daysTo(x.day) >= 0 && S.daysTo(x.day) <= 7).slice(0, 2);
  if (!near.length) return null;
  return <div className="list soon">{near.map(({ r, day }) => <Row key={r.id} icon={<CalendarHeart />} title={r.title} sub={line(S.inDays(day), years(r, day))} chevron onClick={onOpen} />)}</div>;
}

export function MonthSheet({ open, onClose }) { return <Sheet open={open} title="Наш місяць" onClose={onClose}><Body /></Sheet>; }
function Body() {
  const today = S.iso(), [off, setOff] = useState(0), [day, setDay] = useState(today), ed = useEditor();
  const pair = S.pair(), all = S.dates(), on = d => all.filter(x => S.isOn(x.r, d)).map(x => x.r);
  const mood = (d, w) => S.get(moodId(d, w)), word = (d, w) => `${S.nameOf(w)}: ${mood(d, w) ? MOODS[mood(d, w).level][0].toLowerCase() : 'не відмічено'}`;
  const full = d => S.fromIso(d).toLocaleDateString('uk', { day: 'numeric', month: 'long', weekday: 'long' });
  const here = on(day), add = date => ed.show({ title: '', date, yearly: true, year: '' });
  const turn = n => { setOff(n); const t = new Date(); setDay(n ? S.iso(new Date(t.getFullYear(), t.getMonth() + n, 1)) : today); };
  return <>
    <Month off={off} setOff={turn} cell={(d, n) => { const e = on(d); return <button type="button" key={d} className={'md' + (d === today ? ' now' : '') + (e.length ? ' ev' : '')} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined}
      aria-label={[full(d), ...e.map(r => r.title), ...(d <= today ? pair.map(w => word(d, w)) : [])].join(', ')} onClick={() => setDay(d)}>
      <span>{n}</span><p>{d <= today && pair.map(w => <i key={w} className={mood(d, w) ? 'b' + mood(d, w).level : ''} />)}</p></button>; }} />
    <Group title={S.daysTo(day) === 0 ? 'Сьогодні' : S.fromIso(day).toLocaleDateString('uk', { day: 'numeric', month: 'long' })} action={<button type="button" className="link" onClick={() => add(day)}><Plus aria-hidden="true" />Дата</button>}>
      {here.map(r => <Row key={r.id} icon={<CalendarHeart />} title={r.title} sub={years(r, day)} chevron onClick={() => ed.show(r)} />)}
      {day <= today ? pair.map(w => <Row key={w} lead={<span className="mood-dot"><i className={mood(day, w) ? 'b' + mood(day, w).level : ''} /></span>} title={S.nameOf(w)} sub={[mood(day, w) ? MOODS[mood(day, w).level][0] : 'Не відмічено', mood(day, w)?.note].filter(Boolean).join('. ')} />)
        : !here.length && <Row title="Поки нічого" sub="Торкнись «Дата», щоб додати" />}
    </Group>
    <Group title="Важливі дати">
      {all.map(({ r, day: d }) => <Row key={r.id} title={r.title} sub={line(S.inDays(d), S.daysTo(d) > 1 && S.dateLabel(d), years(r, d))} chevron onClick={() => ed.show(r)} />)}
      {!all.length && <Row icon={<CalendarHeart />} title="Додати першу дату" sub="Річниця, день народження, подорож" chevron onClick={() => add(day)} />}
    </Group>
    <div className="legend">{MOODS.map((m, i) => m && <span key={i}><i className={'b' + i} />{m[0]}</span>)}</div>
    <p className="foot">Ліва крапка: {S.nameOf(pair[0])}. Права: {S.nameOf(pair[1])}.</p>
    <Edit key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
  </>;
}

const IDEAS = ['Наша річниця', 'День народження', 'День котика'];
function Edit({ item, open, onClose }) {
  const [f, set] = useState(() => item && { ...item, year: item.year ? String(item.year) : '' });
  const now = new Date().getFullYear(), y = +f?.year, bad = !!f?.year && (f.year.length === 4 ? y < 1900 || y > now : true), ok = !!f?.title.trim() && !!f.date && !(f.yearly && bad);
  const save = () => { S.put('date', { title: f.title.trim(), date: f.date, yearly: f.yearly, year: f.yearly && y ? y : 0 }, item.id); onClose(); };
  return <Sheet open={open} title={item?.id ? 'Важлива дата' : 'Нова дата'} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    {!item.id && <Chips label="Підказки" value={f.title} options={IDEAS.map(t => [t, t])} onChange={title => set({ ...f, title })} />}
    <div className="list form">
      <Field label="Що за день" value={f.title} maxLength={80} onChange={e => set({ ...f, title: e.target.value })} />
      <DateField label="Коли" value={f.date} onChange={date => set({ ...f, date })} />
      <Switch label="Щороку" on={f.yearly} onChange={yearly => set({ ...f, yearly })} />
      {f.yearly && <Field label="З якого року (необовʼязково)" value={f.year} inputMode="numeric" maxLength={4} onChange={e => set({ ...f, year: e.target.value.replace(/\D/g, '') })} />}
    </div>
    {f.yearly && <p className="foot" role="status">{f.year.length === 4 && bad ? `Рік має бути від 1900 до ${now}.` : 'Якщо вказати рік, застосунок рахуватиме, скільки минуло.'}</p>}
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>Видалити</Btn>}
  </>}</Sheet>;
}
