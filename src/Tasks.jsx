import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Cat } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Chips, Empty, Field, Group, Row, Seg, Sheet, del, toast, useEditor } from './ui.jsx';
import { DateField } from './Calendar.jsx';
import { useAdd } from './App.jsx';
import { Advice, CatGrid } from './Us.jsx';
import * as U from './us.js';

export function toggleTask(t) {
  S.patch(t.id, { done: !t.done, doneAt: Date.now() });
  if (!t.done) toast('Зроблено', () => S.patch(t.id, { done: false }));
}

export default function Tasks({ sub, add }) {
  const [kind, setKind] = useState(sub || 'us');
  const ed = useEditor(), setEdit = ed.show;
  const [advice, setAdvice] = useState(false), [only, setOnly] = useState('');
  useAdd(add, () => setEdit({ title: '', date: '', who: 'both', kind, cat: only, note: '' }));
  const items = S.list('task').filter(t => t.kind === kind);
  const all = items.filter(t => !t.done), cats = kind === 'us' ? [...U.CATS.map(c => c[0]), ...U.ownCats()].filter(c => all.some(t => t.cat === c)) : [], f = cats.includes(only) ? only : '';
  const open = all.filter(t => !f || t.cat === f).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || b.at - a.at);
  const done = items.filter(t => t.done).sort((a, b) => b.doneAt - a.doneAt).slice(0, 30);
  const row = t => <Row key={t.id} title={t.title} done={t.done} onClick={() => setEdit(t)}
    lead={<CheckBtn on={t.done} label={t.title} onClick={() => toggleTask(t)} />}
    sub={[kind === 'us' && U.catName(t.cat), t.date && !t.done && S.dateLabel(t.date), t.who !== 'both' && S.nameOf(t.who), t.note].filter(Boolean).join(' · ')} />;
  return <>
    <header className="top"><h1>Справи</h1></header>
    <Seg label="Вид справ" value={kind} onChange={setKind} options={[['us', 'Для нас'], ['home', 'По дому']]} />
    {kind === 'us' && <Btn kind="wide" onClick={() => setAdvice(true)}><Cat aria-hidden="true" />Рекомендації від котика</Btn>}
    {cats.length > 0 && all.length > 1 && <div className="cat-filter"><Chips label="Показати" value={f} options={[['', 'Усе'], ...cats.map(c => [c, U.catName(c)])]} onChange={setOnly} /></div>}
    {open.length ? <Group><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></Group>
      : <Empty title={kind === 'us' ? 'Що зробимо разом?' : 'Усе зроблено'} text={kind === 'us' ? 'Кіно, гра, прогулянка. Додавай ідеї плюсом, а котик порадить, із чого почати.' : 'Натисни плюс, щоб додати справу.'} />}
    {done.length > 0 && <Group title={kind === 'us' ? 'Вже було' : 'Зроблено'}><AnimatePresence initial={false}>{done.map(row)}</AnimatePresence></Group>}
    <Edit key={ed.key} item={ed.item} open={ed.open} onClose={ed.close} />
    <Advice open={advice} onClose={() => setAdvice(false)} />
  </>;
}

function Edit({ item, open, onClose }) {
  const [f, set] = useState(item), us = f?.kind === 'us';
  const ok = !!f?.title.trim();
  const save = () => { S.put('task', { title: f.title.trim(), date: f.date, who: us ? 'both' : f.who, kind: f.kind, cat: us ? f.cat || '' : '', note: f.note.trim(), done: !!f.done }, item.id); onClose(); };
  return <Sheet open={open} title={us ? (item?.id ? 'Ідея' : 'Нова ідея') : item?.id ? 'Справа' : 'Нова справа'} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    {us && <CatGrid add value={f.cat || ''} onChange={cat => set(p => ({ ...p, cat }))} />}
    <div className="list form">
      <Field label={us ? 'Назва' : 'Що зробити'} value={f.title} maxLength={120} autoFocus={!item.id && !us} onChange={e => set({ ...f, title: e.target.value })} />
      <DateField label="Коли (необовʼязково)" optional value={f.date} onChange={date => set({ ...f, date })} />
      <Field label="Нотатка" value={f.note} maxLength={300} onChange={e => set({ ...f, note: e.target.value })} />
    </div>
    {!us && <><p className="label">Хто</p>
      <Seg label="Хто" value={f.who} onChange={who => set({ ...f, who })} options={[['both', 'Разом'], ...S.pair().map(w => [w, S.nameOf(w)])]} /></>}
    {item.id && <><p className="label">Розділ</p>
      <Seg label="Розділ" value={f.kind} onChange={kind => set({ ...f, kind })} options={[['us', 'Для нас'], ['home', 'По дому']]} />
      <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>Видалити</Btn></>}
  </>}</Sheet>;
}
