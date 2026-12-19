import { useState } from 'react';
import { Bell, Plus } from 'lucide-react';
import * as S from './store.js';
import * as P from './push.js';
import { OWN_MAX, TEXT_MAX, onDay, remind, slot } from '../server/prefs.js';
import { Btn, Field, Group, Many, Row, Seg, Sheet, SwitchRow, del, toast } from './ui.jsx';
import { DateField } from './Calendar.jsx';
import { Enable, Time } from './Notify.jsx';
import { tr } from './i18n.js';

// Спільні нагадування — записи в базі, їх бачать обидва телефони. Особисті є лише на цьому телефоні.
const all = () => [...S.list('remind').map(r => [remind(r), true]), ...(P.prefs()?.own || []).map(r => [r, false])].filter(x => x[0]).map(([r, shared]) => ({ ...r, shared }));
export const dayReminders = day => (day < S.iso() ? [] : all().filter(r => r.on && onDay(r, day)).sort((a, b) => a.time.localeCompare(b.time)));
const DAYS = [tr('Пн'), tr('Вт'), tr('Ср'), tr('Чт'), tr('Пт'), tr('Сб'), tr('Нд')], FULL = [tr('понеділок'), tr('вівторок'), tr('середа'), tr('четвер'), tr('пʼятниця'), tr('субота'), tr('неділя')], EVERY = [0, 1, 2, 3, 4, 5, 6];
const when = r => (r.date ? S.dateLabel(r.date) : r.days.length === 7 ? tr('Щодня') : r.days.join() === '0,1,2,3,4' ? tr('У будні') : r.days.join() === '5,6' ? tr('У вихідні') : r.days.map(i => DAYS[i]).join(', '));
const clock = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function newRemind(day) {
  const today = S.iso(), h = new Date().getHours(), date = day > today ? day : today;
  return { id: '', on: true, text: '', shared: true, date, days: [], time: date > today || h < 9 ? '10:00' : h < 23 ? `${h + 1}:00` : '23:55' };
}
const failed = () => toast(tr('Не вдалося зберегти. Перевір інтернет'));
const keepOwn = r => { const own = P.prefs().own; return P.setPrefs({ own: own.some(o => o.id === r.id) ? own.map(o => (o.id === r.id ? r : o)) : [...own, r] }); };
const dropOwn = id => P.setPrefs({ own: P.prefs().own.filter(o => o.id !== id) });
const share = ({ text, time, date, days, on }, id) => S.put('remind', { text: text.trim(), time: slot(time), date, days, on }, id);

export function Reminders({ ed, onAdd }) {
  const list = all().filter(r => !r.date || r.date >= S.iso()).sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.time.localeCompare(b.time));
  const turn = r => async on => { const { shared, ...o } = r; if (shared) S.patch(r.id, { on }); else if (!await keepOwn({ ...o, on })) failed(); };
  return <>
    <Group title={tr('Нагадування#багато')} action={list.length > 0 && <button type="button" className="link" onClick={onAdd}><Plus aria-hidden="true" />{tr('Додати')}</button>}>
      {list.map(r => <SwitchRow key={r.id} label={r.text} sub={tr`${when(r)} о ${r.time} · ${r.shared ? tr('Нам обом') : tr('Лише мені')}`} on={r.on} onChange={turn(r)} onOpen={() => ed.show(r)} />)}
      {!list.length && <Row icon={<Bell />} title={tr('Додати нагадування')} sub={tr('Для вас обох або лише для себе')} chevron onClick={onAdd} />}
    </Group>
    <Edit key={'r' + ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
  </>;
}

function Edit({ item, open, onClose }) {
  const [f, set] = useState(item), [busy, setBusy] = useState(false);
  const mine = f && !f.shared, ready = !!P.prefs(), today = S.iso();
  const late = !!f?.date && (f.date < today || (f.date === today && slot(f.time) <= clock())), full = mine && ready && (!item.id || item.shared) && P.prefs().own.length >= OWN_MAX;
  const save = async () => {
    const id = item.id || `remind-${S.uid()}`;
    if (!mine) { share({ ...f, on: true }, id); if (item.id && !item.shared) dropOwn(id).then(ok => ok || failed()); return onClose(); }
    setBusy(true); const ok = await keepOwn(remind({ ...f, id, on: true })); setBusy(false);
    if (!ok) return failed();
    if (item.shared && item.id) S.remove(id);
    onClose();
  };
  const drop = async () => { if (item.shared) { del(item.id); return onClose(); } setBusy(true); const ok = await dropOwn(item.id); setBusy(false); ok ? onClose() : failed(); };
  return <Sheet open={open} title={item?.id ? tr('Нагадування') : tr('Нове нагадування')} onClose={onClose} onSave={save} canSave={!busy && !!f?.text.trim() && !!slot(f.time) && !late && !full && (!mine || ready)}>{f && <>
    <Seg label={tr('Кому нагадати')} value={f.shared ? 'both' : 'me'} onChange={v => set({ ...f, shared: v === 'both' })} options={[['both', tr('Нам обом')], ['me', tr('Лише мені')]]} />
    <div className="list form"><Field label={tr('Про що нагадати')} value={f.text} maxLength={TEXT_MAX} onChange={e => set({ ...f, text: e.target.value })} /></div>
    <p className="label">{tr('Коли')}</p>
    <Seg label={tr('Коли')} value={f.date ? 'once' : 'week'} onChange={v => set({ ...f, date: v === 'once' ? (item.date || today) : '', days: v === 'once' ? [] : EVERY })} options={[['once', tr('Один раз')], ['week', tr('Повторювати')]]} />
    <div className="list form">
      {f.date && <DateField label={tr('Який день')} value={f.date} onChange={date => set({ ...f, date })} />}
      <Time value={f.time} onChange={time => set(p => ({ ...p, time }))} />
    </div>
    {!f.date && <><p className="label">{tr('У які дні')}</p><Many className="week" label={tr('У які дні')} value={f.days} options={DAYS.map((d, i) => [i, d, FULL[i]])} onChange={days => set({ ...f, days })} /></>}
    <p className="foot" role="status">{late ? tr('Цей час уже минув. Вибери пізніший.') : full ? tr`Особистих нагадувань може бути до ${OWN_MAX}.` : mine ? tr`${S.nameOf(S.other(S.getMe()))} цього не побачить.` : tr('Побачите й отримаєте обоє.')}</p>
    {!ready && <><p className="foot">{mine ? tr('Для особистого нагадування треба ввімкнути сповіщення на цьому телефоні.') : tr('На цьому телефоні сповіщення вимкнені, тож сюди воно не прийде.')}</p><Enable /></>}
    {item.id && <Btn kind="bad wide" disabled={busy} onClick={drop}>{tr('Видалити')}</Btn>}
  </>}</Sheet>;
}
