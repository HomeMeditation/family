import { useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Camera } from 'lucide-react';
import * as S from './store.js';
import { Btn, Field, Group, Row, Seg, Sheet, del, toast, useEditor } from './ui.jsx';
import { DateField } from './Calendar.jsx';
import { useAdd } from './App.jsx';
import { shrink } from './image.js';
import { play } from './sound.js';
import { HistoryButton, HistorySheet } from './History.jsx';

const todayFeeds = () => S.list('feed').filter(f => S.iso(new Date(f.at)) === S.iso());
export const lastFeed = () => todayFeeds()[0];
export const dueCare = days => S.list('care').filter(c => c.next && S.daysTo(c.next) <= days).sort((a, b) => a.next.localeCompare(b.next));
export function feed() {
  const last = lastFeed(), ago = last && Math.round((Date.now() - last.at) / 60000);
  const id = S.put('feed', { by: S.getMe() }); play('purr');
  toast(last && ago < 90 ? `Увага: ${S.nameOf(last.by)} вже відмічає їжу о ${S.time(last.at)}` : 'Смачного!', () => S.remove(id));
}
const SUPPLIES = [['Корм для кота', 'Корм'], ['Наповнювач для лотка', 'Наповнювач'], ['Смаколики для кота', 'Смаколики']];
const kg = n => n.toLocaleString('uk', { maximumFractionDigits: 2 }) + ' кг';

export default function CatPage({ add }) {
  const ed = useEditor(), setEdit = ed.show;
  const [kind, setKind] = useState('weight');
  const file = useRef(null), [past, setPast] = useState(false);
  useAdd(add, () => setEdit({}));
  const photo = S.get('cat-photo'), feeds = todayFeeds(), weights = S.list('weight').sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), care = S.list('care').sort((a, b) => (a.next || '9999').localeCompare(b.next || '9999'));
  const name = S.home().cat;
  const onFile = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { S.put('photo', { src: await shrink(f) }, 'cat-photo'); } catch { toast('Це фото не вдалося відкрити'); } };
  const doneCare = c => { const prev = { last: c.last, next: c.next }; S.patch(c.id, { last: S.iso(), next: c.every ? S.addMonths(S.iso(), c.every) : '' }); toast('Відмічено', () => S.patch(c.id, prev)); };
  return <>
    <header className="top"><h1>{name}</h1><div className="tools-top"><HistoryButton onClick={() => setPast(true)} /><button type="button" className="glass tool" aria-label={photo ? 'Змінити фото кота' : 'Додати фото кота'} onClick={() => file.current.click()}><Camera /></button></div></header>
    <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    {photo && <img className="hero" src={photo.src} alt={name} />}

    <Group title="Миска сьогодні">
      {/* Прибрати запис може лише той, хто його зробив */}
      <AnimatePresence initial={false}>{feeds.map(f => <Row key={f.id} title={S.time(f.at)} sub={S.nameOf(f.by)} right={f.by === S.getMe() && <button type="button" className="link quiet" aria-label={`Прибрати годування о ${S.time(f.at)}`} onClick={() => del(f.id)}>Прибрати</button>} />)}</AnimatePresence>
      <div className="pad"><Btn kind="main wide" onClick={feed}>Погодовано</Btn></div>
    </Group>

    <Group title="Закінчується?" foot="Натисни, і це зʼявиться у спільних покупках.">
      <div className="pad chips wrap">{SUPPLIES.map(([full, t]) => { const on = S.list('shop').some(x => !x.done && x.title === full); return <button type="button" key={t} aria-pressed={on} onClick={() => toast(S.addShop([full]) ? 'Додано в покупки' : 'Вже є у покупках')}>{t}</button>; })}</div>
    </Group>

    <Group title="Здоровʼя">
      {care.map(c => { const late = c.next && S.daysTo(c.next) <= 0; return <Row key={c.id} title={c.title} sub={c.next ? <span className={late ? 'late' : ''}>{S.dateLabel(c.next)}</span> : c.last ? `Зроблено: ${S.dateLabel(c.last).toLowerCase()}` : 'Без дати'} onClick={() => { setKind('care'); setEdit(c); }} right={c.next ? null : undefined} lead={null} chevron />; })}
      {care.filter(c => c.next && S.daysTo(c.next) <= 7).map(c => <div className="pad" key={'d' + c.id}><Btn kind="wide" onClick={() => doneCare(c)}>Зроблено: {c.title}</Btn></div>)}
      {!care.length && <Row title="Щеплення, ліки, ветеринар" sub="Додай дату плюсом, і вона зʼявиться на головній за тиждень" />}
    </Group>

    {weights.length > 0 && <Group title="Вага">
      {weights.length > 1 && <Spark items={[...weights].reverse().slice(-12)} />}
      {weights.slice(0, 5).map(w => <Row key={w.id} title={kg(w.kg)} right={S.dateLabel(w.date)} onClick={() => { setKind('weight'); setEdit(w); }} />)}
    </Group>}
    <HistorySheet open={past} onClose={() => setPast(false)} items={S.list('feed')} at={f => f.at} empty="Тут буде видно, коли стояла повна миска."
      day={(list, d) => <Row key={d} title={S.dateLabel(d)} sub={[...list].reverse().map(f => S.time(f.at)).join(', ')} right={S.plural(list.length, 'раз', 'рази', 'разів')} />} />
    <Edit key={ed.key} open={ed.open} item={ed.item} kind={kind} setKind={setKind} onClose={ed.close} />
  </>;
}

function Spark({ items }) {
  const v = items.map(i => i.kg), lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
  const p = v.map((x, i) => [8 + i * 284 / (v.length - 1), 62 - (x - lo) / r * 48]);
  return <svg className="spark" viewBox="0 0 300 72" role="img" aria-label={`Вага від ${kg(v[0])} до ${kg(v.at(-1))}`}><polyline points={p.map(q => q.join()).join(' ')} /><circle cx={p.at(-1)[0]} cy={p.at(-1)[1]} r="4.5" /></svg>;
}

function Edit({ open, item, kind, setKind, onClose }) {
  const [f, set] = useState(item && { kg: item.kg ? String(item.kg).replace('.', ',') : '', date: item.date || S.iso(), title: item.title || '', next: item.next || '', every: String(item.every || 0) });
  const on = k => e => set({ ...f, [k]: e.target.value });
  const n = f && parseFloat(f.kg.replace(',', '.'));
  const ok = f && (kind === 'weight' ? n > 0 && n < 30 && f.date : f.title.trim());
  const save = () => { kind === 'weight' ? S.put('weight', { kg: n, date: f.date }, item.id) : S.put('care', { title: f.title.trim(), next: f.next, every: +f.every }, item.id); onClose(); };
  return <Sheet open={open} title={kind === 'weight' ? 'Вага' : 'Здоровʼя'} onClose={onClose} onSave={save} canSave={!!ok}>{f && <>
    {!item.id && <Seg label="Що записати" value={kind} onChange={setKind} options={[['weight', 'Вага'], ['care', 'Здоровʼя']]} />}
    <div className="list form">{kind === 'weight' ? <>
      <Field label="Вага, кг" inputMode="decimal" value={f.kg} onChange={on('kg')} placeholder="4,5" />
      <DateField label="Дата" past value={f.date} onChange={date => set({ ...f, date })} />
    </> : <>
      <Field label="Що саме" value={f.title} onChange={on('title')} placeholder="Щеплення" maxLength={80} />
      <DateField label="Наступна дата" optional value={f.next} onChange={next => set({ ...f, next })} />
    </>}</div>
    {kind === 'care' && <><p className="label">Повторювати</p><Seg label="Повторювати" value={f.every} onChange={every => set({ ...f, every })} options={[['0', 'Ні'], ['1', 'Місяць'], ['3', '3 міс'], ['12', 'Рік']]} /></>}
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>Видалити</Btn>}
  </>}</Sheet>;
}
