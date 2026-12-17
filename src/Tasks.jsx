import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Cat } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Chips, Empty, Field, Group, Row, Seg, Sheet, del, toast, useEditor } from './ui.jsx';
import { DateField } from './Calendar.jsx';
import { Time } from './Notify.jsx';
import { useAdd } from './App.jsx';
import { HistoryButton, HistorySheet } from './History.jsx';
import { Advice, CatGrid } from './Us.jsx';
import Assistant from './Assistant.jsx';
import * as U from './us.js';
import { play } from './sound.js';

export function toggleTask(t) {
  S.patch(t.id, { done: !t.done, doneAt: Date.now() });
  if (t.done) return;
  play('pop'); toast('Зроблено', () => S.patch(t.id, { done: false }));
}

export default function Tasks({ sub, add }) {
  const [kind, setKind] = useState(sub || 'us');
  const ed = useEditor(), setEdit = ed.show;
  const [advice, setAdvice] = useState(false), [past, setPast] = useState(false), [only, setOnly] = useState('');
  useAdd(add, () => setEdit({ title: '', date: '', time: '', who: 'both', kind, cat: only, note: '' }));
  const items = S.list('task').filter(t => t.kind === kind);
  const all = items.filter(t => !t.done), cats = kind === 'us' ? [...new Set([...U.GROUPS, ...U.CATS].map(c => U.groupOf(c[0]))), ...U.ownCats()].filter(c => all.some(t => U.groupOf(t.cat) === c)) : [], f = cats.includes(only) ? only : '';
  const open = all.filter(t => !f || U.groupOf(t.cat) === f).sort(S.byWhen);
  const was = items.filter(t => t.done), done = was.filter(S.justDone).sort((a, b) => b.doneAt - a.doneAt);
  const kinds = <Seg label="Вид справ" value={kind} onChange={setKind} options={[['us', 'Для нас'], ['home', 'По дому']]} />;
  const row = t => <Row key={t.id} title={t.title} done={t.done} onClick={() => setEdit(t)}
    lead={<CheckBtn on={t.done} label={t.title} onClick={() => toggleTask(t)} />}
    sub={[kind === 'us' && U.catName(t.cat), !t.done && S.taskWhen(t), !t.done && t.who !== 'both' && S.nameOf(t.who), t.note].filter(Boolean).join(' · ')} />;
  return <>
    <header className="top"><h1>Справи</h1><HistoryButton onClick={() => setPast(true)} /></header>
    {kinds}
    {kind === 'us' && <Btn kind="wide" onClick={() => setAdvice(true)}><Cat aria-hidden="true" />Рекомендації від котика</Btn>}
    {cats.length > 0 && all.length > 1 && <div className="cat-filter"><Chips label="Показати" value={f} options={[['', 'Усе'], ...cats.map(c => [c, U.catName(c)])]} onChange={setOnly} /></div>}
    {open.length ? <Group><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></Group>
      : <Empty title={kind === 'us' ? 'Що зробимо разом?' : 'Усе зроблено'} text={kind === 'us' ? 'Кіновечір, гра, малювання. Додавай ідеї плюсом, а котик порадить, із чого почати.' : 'Натисни плюс, щоб додати справу.'} />}
    {done.length > 0 && <Group title="Зроблено сьогодні"><AnimatePresence initial={false}>{done.map(row)}</AnimatePresence></Group>}
    <HistorySheet open={past} onClose={() => setPast(false)} head={kinds} part={kind} items={was} at={S.doneAt} row={row} empty={kind === 'us' ? 'Тут зберуться ваші кіновечори, ігри й усе, що було разом.' : 'Тут зберуться зроблені справи.'} />
    <Edit key={ed.key} item={ed.item} open={ed.open} onClose={ed.close} />
    <Assistant open={advice} onClose={() => setAdvice(false)} start={ask => <Advice onAsk={ask} />} />
  </>;
}

function Edit({ item, open, onClose }) {
  const [f, set] = useState(item), us = f?.kind === 'us';
  const ok = !!f?.title.trim();
  const save = () => { S.put('task', { title: f.title.trim(), date: f.date, time: f.date && f.time || '', who: us ? 'both' : f.who, kind: f.kind, cat: us ? f.cat || '' : '', note: f.note.trim(), done: !!f.done }, item.id); onClose(); };
  return <Sheet open={open} title={us ? (item?.id ? 'Ідея' : 'Нова ідея') : item?.id ? 'Справа' : 'Нова справа'} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    {us && <CatGrid value={f.cat || ''} onChange={cat => set(p => ({ ...p, cat }))} />}
    <div className="list form">
      <Field label={us ? 'Назва' : 'Що зробити'} value={f.title} maxLength={120} autoFocus={!item.id && !us} onChange={e => set({ ...f, title: e.target.value })} />
      <DateField label="Коли (необовʼязково)" optional value={f.date} onChange={date => set(p => ({ ...p, date }))} />
      {f.date && <Time label="О котрій (необовʼязково)" value={f.time || ''} onChange={time => set(p => ({ ...p, time }))} />}
      <Field label="Нотатка" value={f.note} maxLength={300} onChange={e => set({ ...f, note: e.target.value })} />
    </div>
    {f.date && f.time && new Date(`${f.date}T${f.time}`) - Date.now() > 2 * 36e5 && <p className="foot">{f.date > S.iso() ? 'Сповіщення прийде зранку та за 2 години до початку.' : 'Сповіщення прийде за 2 години до початку.'}</p>}
    {!us && <><p className="label">Хто</p>
      <Seg label="Хто" value={f.who} onChange={who => set({ ...f, who })} options={[['both', 'Разом'], ...S.pair().map(w => [w, S.nameOf(w)])]} /></>}
    {item.id && <><p className="label">Розділ</p>
      <Seg label="Розділ" value={f.kind} onChange={kind => set({ ...f, kind })} options={[['us', 'Для нас'], ['home', 'По дому']]} />
      <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>Видалити</Btn></>}
  </>}</Sheet>;
}
