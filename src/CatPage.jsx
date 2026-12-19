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
import { LOC, isEn, low, tr } from './i18n.js';

const todayFeeds = () => S.list('feed').filter(f => S.iso(new Date(f.at)) === S.iso());
export const lastFeed = () => todayFeeds()[0];
export const dueCare = days => S.list('care').filter(c => c.next && S.daysTo(c.next) <= days).sort((a, b) => a.next.localeCompare(b.next));
export function feed() {
  const last = lastFeed(), ago = last && Math.round((Date.now() - last.at) / 60000);
  const id = S.put('feed', { by: S.getMe() }); play('purr');
  toast(last && ago < 90 ? tr`Увага: ${S.nameOf(last.by)} вже відмічає їжу о ${S.time(last.at)}` : tr('Смачного!'), () => S.remove(id));
}
const SUPPLIES = [[tr('Корм для кота'), tr('Корм')], [tr('Наповнювач для лотка'), tr('Наповнювач')], [tr('Смаколики для кота'), tr('Смаколики')]];
const kg = n => n.toLocaleString(LOC, { maximumFractionDigits: 2 }) + tr(' кг');

export default function CatPage({ add }) {
  const ed = useEditor(), setEdit = ed.show;
  const [kind, setKind] = useState('weight');
  const file = useRef(null), [past, setPast] = useState(false);
  useAdd(add, () => setEdit({}));
  const photo = S.get('cat-photo'), feeds = todayFeeds(), weights = S.list('weight').sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), care = S.list('care').sort((a, b) => (a.next || '9999').localeCompare(b.next || '9999'));
  const name = S.home().cat;
  const onFile = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { S.put('photo', { src: await shrink(f) }, 'cat-photo'); } catch { toast(tr('Це фото не вдалося відкрити')); } };
  const doneCare = c => { const prev = { last: c.last, next: c.next }; S.patch(c.id, { last: S.iso(), next: c.every ? S.addMonths(S.iso(), c.every) : '' }); toast(tr('Відмічено'), () => S.patch(c.id, prev)); };
  return <>
    <header className="top"><h1>{name}</h1><div className="tools-top"><HistoryButton onClick={() => setPast(true)} /><button type="button" className="glass tool" aria-label={photo ? tr('Змінити фото кота') : tr('Додати фото кота')} onClick={() => file.current.click()}><Camera /></button></div></header>
    <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    {photo && <img className="hero" src={photo.src} alt={name} />}

    <Group title={tr('Миска сьогодні')}>
      {/* Прибрати запис може лише той, хто його зробив */}
      <AnimatePresence initial={false}>{feeds.map(f => <Row key={f.id} title={S.time(f.at)} sub={S.nameOf(f.by)} right={f.by === S.getMe() && <button type="button" className="link quiet" aria-label={tr`Прибрати годування о ${S.time(f.at)}`} onClick={() => del(f.id)}>{tr('Прибрати')}</button>} />)}</AnimatePresence>
      <div className="pad"><Btn kind="main wide" onClick={feed}>{tr('Погодовано')}</Btn></div>
    </Group>

    <Group title={tr('Закінчується?')} foot={tr('Натисни, і це зʼявиться у спільних покупках.')}>
      <div className="pad chips wrap">{SUPPLIES.map(([full, t]) => { const on = S.list('shop').some(x => !x.done && x.title === full); return <button type="button" key={t} aria-pressed={on} onClick={() => toast(S.addShop([full]) ? tr('Додано в покупки') : tr('Вже є у покупках'))}>{t}</button>; })}</div>
    </Group>

    <Group title={tr('Здоровʼя')}>
      {care.map(c => { const late = c.next && S.daysTo(c.next) <= 0; return <Row key={c.id} title={c.title} sub={c.next ? <span className={late ? 'late' : ''}>{S.dateLabel(c.next)}</span> : c.last ? tr`Зроблено: ${low(S.dateLabel(c.last))}` : tr('Без дати')} onClick={() => { setKind('care'); setEdit(c); }} right={c.next ? null : undefined} lead={null} chevron />; })}
      {care.filter(c => c.next && S.daysTo(c.next) <= 7).map(c => <div className="pad" key={'d' + c.id}><Btn kind="wide" onClick={() => doneCare(c)}>{tr`Зроблено: ${c.title}`}</Btn></div>)}
      {!care.length && <Row title={tr('Щеплення, ліки, ветеринар')} sub={tr('Додай дату плюсом, і вона зʼявиться на головній за тиждень')} />}
    </Group>

    {weights.length > 0 && <Group title={tr('Вага')}>
      {weights.length > 1 && <Spark items={[...weights].reverse().slice(-12)} />}
      {weights.slice(0, 5).map(w => <Row key={w.id} title={kg(w.kg)} right={S.dateLabel(w.date)} onClick={() => { setKind('weight'); setEdit(w); }} />)}
    </Group>}
    <HistorySheet open={past} onClose={() => setPast(false)} items={S.list('feed')} at={f => f.at} empty={tr('Тут буде видно, коли стояла повна миска.')}
      day={(list, d) => <Row key={d} title={S.dateLabel(d)} sub={[...list].reverse().map(f => S.time(f.at)).join(', ')} right={S.plural(list.length, 'раз', 'рази', 'разів')} />} />
    <Edit key={ed.key} open={ed.open} item={ed.item} kind={kind} setKind={setKind} onClose={ed.close} />
  </>;
}

function Spark({ items }) {
  const v = items.map(i => i.kg), lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
  const p = v.map((x, i) => [8 + i * 284 / (v.length - 1), 62 - (x - lo) / r * 48]);
  return <svg className="spark" viewBox="0 0 300 72" role="img" aria-label={tr`Вага від ${kg(v[0])} до ${kg(v.at(-1))}`}><polyline points={p.map(q => q.join()).join(' ')} /><circle cx={p.at(-1)[0]} cy={p.at(-1)[1]} r="4.5" /></svg>;
}

function Edit({ open, item, kind, setKind, onClose }) {
  const [f, set] = useState(item && { kg: item.kg ? String(item.kg).replace('.', isEn ? '.' : ',') : '', date: item.date || S.iso(), title: item.title || '', next: item.next || '', every: String(item.every || 0) });
  const on = k => e => set({ ...f, [k]: e.target.value });
  const n = f && parseFloat(f.kg.replace(',', '.'));
  const ok = f && (kind === 'weight' ? n > 0 && n < 30 && f.date : f.title.trim());
  const save = () => { kind === 'weight' ? S.put('weight', { kg: n, date: f.date }, item.id) : S.put('care', { title: f.title.trim(), next: f.next, every: +f.every }, item.id); onClose(); };
  return <Sheet open={open} title={kind === 'weight' ? tr('Вага') : tr('Здоровʼя')} onClose={onClose} onSave={save} canSave={!!ok}>{f && <>
    {!item.id && <Seg label={tr('Що записати')} value={kind} onChange={setKind} options={[['weight', tr('Вага')], ['care', tr('Здоровʼя')]]} />}
    <div className="list form">{kind === 'weight' ? <>
      <Field label={tr('Вага, кг')} inputMode="decimal" value={f.kg} onChange={on('kg')} placeholder={isEn ? '4.5' : '4,5'} />
      <DateField label={tr('Дата')} past value={f.date} onChange={date => set({ ...f, date })} />
    </> : <>
      <Field label={tr('Що саме')} value={f.title} onChange={on('title')} placeholder={tr('Щеплення')} maxLength={80} />
      <DateField label={tr('Наступна дата')} optional value={f.next} onChange={next => set({ ...f, next })} />
    </>}</div>
    {kind === 'care' && <><p className="label">{tr('Повторювати')}</p><Seg label={tr('Повторювати')} value={f.every} onChange={every => set({ ...f, every })} options={[['0', tr('Ні')], ['1', tr('Місяць')], ['3', tr('3 міс')], ['12', tr('Рік')]]} /></>}
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id); onClose(); }}>{tr('Видалити')}</Btn>}
  </>}</Sheet>;
}
