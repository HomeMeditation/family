import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Dices } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Empty, Field, Group, Row, Seg, Sheet, del, toast, useEditor } from './ui.jsx';
import { DateField } from './Calendar.jsx';
import { useAdd } from './App.jsx';

export function toggleTask(t) {
  S.patch(t.id, { done: !t.done, doneAt: Date.now() });
  if (!t.done) toast('Зроблено', () => S.patch(t.id, { done: false }));
}

export default function Tasks({ sub, add }) {
  const [kind, setKind] = useState(sub || 'home');
  const ed = useEditor(), setEdit = ed.show;
  const [pick, setPick] = useState(null);
  useAdd(add, () => setEdit({ title: '', date: '', who: 'both', kind, note: '' }));
  const items = S.list('task').filter(t => t.kind === kind);
  const open = items.filter(t => !t.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || b.at - a.at);
  const done = items.filter(t => t.done).sort((a, b) => b.doneAt - a.doneAt).slice(0, 30);
  const choose = () => { const pool = open.filter(t => t.id !== pick?.id); setPick((pool.length ? pool : open)[Math.floor(Math.random() * (pool.length || open.length))]); };
  const row = t => <Row key={t.id} title={t.title} done={t.done} onClick={() => setEdit(t)}
    lead={<CheckBtn on={t.done} label={t.title} onClick={() => toggleTask(t)} />}
    sub={[t.date && !t.done && S.dateLabel(t.date), t.who !== 'both' && S.nameOf(t.who), t.note].filter(Boolean).join(' · ')} />;
  return <>
    <header className="top"><h1>Справи</h1></header>
    <Seg label="Вид справ" value={kind} onChange={setKind} options={[['home', 'По дому'], ['us', 'Для нас']]} />
    {kind === 'us' && open.length > 1 && <Btn kind="wide" onClick={choose}><Dices aria-hidden="true" />Обери за нас</Btn>}
    {open.length ? <Group><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></Group>
      : <Empty title={kind === 'us' ? 'Що зробимо разом?' : 'Усе зроблено'} text={kind === 'us' ? 'Кіно, поїздка, настолки. Збирайте ідеї тут, а вибрати допоможе кубик.' : 'Натисни плюс, щоб додати справу.'} />}
    {done.length > 0 && <Group title={kind === 'us' ? 'Вже було' : 'Зроблено'}><AnimatePresence initial={false}>{done.map(row)}</AnimatePresence></Group>}
    <Edit key={ed.key} item={ed.item} open={ed.open} onClose={ed.close} />
    <Sheet open={!!pick} title="Сьогодні це" onClose={() => setPick(null)}>
      <p className="picked" aria-live="polite">{pick?.title}</p>{pick?.note && <p className="center muted">{pick.note}</p>}
      <Btn kind="main wide" onClick={() => { S.patch(pick.id, { date: S.iso() }); setPick(null); toast('Заплановано на сьогодні'); }}>Робимо сьогодні</Btn>
      {open.length > 1 && <Btn kind="wide" onClick={choose}>Інший варіант</Btn>}
    </Sheet>
  </>;
}

function Edit({ item, open, onClose }) {
  const [f, set] = useState(item);
  const ok = !!f?.title.trim();
  const save = () => { S.put('task', { title: f.title.trim(), date: f.date, who: f.who, kind: f.kind, note: f.note.trim(), done: !!f.done }, item.id); onClose(); };
  return <Sheet open={open} title={item?.id ? 'Справа' : 'Нова справа'} onClose={onClose} onSave={save} canSave={ok}>{f && <>
    <div className="list form">
      <Field label="Що зробити" value={f.title} maxLength={120} autoFocus={!item.id} onChange={e => set({ ...f, title: e.target.value })} />
      <DateField label="Коли (необовʼязково)" optional value={f.date} onChange={date => set({ ...f, date })} />
      <Field label="Нотатка" value={f.note} maxLength={300} onChange={e => set({ ...f, note: e.target.value })} />
    </div>
    <p className="label">Хто</p>
    <Seg label="Хто" value={f.who} onChange={who => set({ ...f, who })} options={[['both', 'Разом'], ['a', S.nameOf('a')], ['b', S.nameOf('b')]]} />
    <p className="label">Розділ</p>
    <Seg label="Розділ" value={f.kind} onChange={kind => set({ ...f, kind })} options={[['home', 'По дому'], ['us', 'Для нас']]} />
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>Видалити</Btn>}
  </>}</Sheet>;
}
