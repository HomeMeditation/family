import { useState } from 'react';
import { Heart } from 'lucide-react';
import * as S from './store.js';
import { Btn, Empty, Field, Group, Row, Seg, Sheet, Switch, del, toast, useEditor } from './ui.jsx';
import { useAdd } from './App.jsx';
import { play } from './sound.js';
import { tr } from './i18n.js';

export default function Wishes({ add }) {
  const me = S.getMe(), you = S.other(me);
  const [who, setWho] = useState(me);
  const ed = useEditor(), setEdit = ed.show;
  useAdd(add, () => setEdit({ title: '', price: '', link: '', note: '', dream: false, owner: who }));
  const items = S.list('wish').filter(w => w.owner === who).sort((a, b) => b.dream - a.dream || b.at - a.at);
  const open = items.filter(w => !w.got), got = items.filter(w => w.got);
  const row = w => <Row key={w.id} title={w.title} done={w.got} chevron onClick={() => setEdit(w)} icon={w.dream ? <Heart className="dream" /> : null}
    sub={[w.price, S.canSeeReserve(w, me) && w.reserved && tr('Ти готуєш це в подарунок'), w.note].filter(Boolean).join(' · ')} />;
  const empty = { [me]: [tr('Чого тобі хочеться?'), tr('Речі, враження, дрібниці. Друга половинка побачить і матиме підказку.')], [you]: [tr`${S.nameOf(you)} ще мріє`, tr('Почуєш бажання в розмові, додай його сюди плюсом.')], both: [tr('Мрії на двох'), tr('Диван, проєктор, нова лампа. Усе, що хочеться разом.')] }[who];
  return <>
    <header className="top"><h1>{tr('Бажання')}</h1></header>
    <Seg label={tr('Чиї бажання')} value={who} onChange={setWho} options={[[me, tr('Мої')], [you, S.nameOf(you)], ['both', tr('Спільні')]]} />
    {open.length ? <Group foot={who === you ? tr('Позначку «Я подарую» видно лише тобі.') : ''}>{open.map(row)}</Group> : <Empty title={empty[0]} text={empty[1]} />}
    {got.length > 0 && <Group title={tr('Здійснилося')}>{got.map(row)}</Group>}
    <Edit key={ed.key} open={ed.open} item={ed.item} me={me} onClose={ed.close} />
  </>;
}

const url = s => { try { const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); return u.hostname.includes('.') ? u.href : null; } catch { return null; } };
function Edit({ open, item, me, onClose }) {
  const [f, set] = useState(item);
  const on = k => e => set({ ...f, [k]: e.target.value });
  const save = () => { const { title, price, link, note, dream, owner, reserved, got } = f; S.put('wish', { title: title.trim(), price: price.trim(), link: link.trim(), note: note.trim(), dream, owner, reserved: !!reserved, got: !!got }, item.id); onClose(); };
  const link = item?.link && url(item.link);
  return <Sheet open={open} title={item?.id ? tr('Бажання') : tr('Нове бажання')} onClose={onClose} onSave={save} canSave={!!f?.title.trim()}>{f && <>
    <div className="list form">
      <Field label={tr('Що саме')} value={f.title} onChange={on('title')} maxLength={120} />
      <Field label={tr('Орієнтовна ціна')} value={f.price} onChange={on('price')} placeholder={tr('1 200 грн')} maxLength={30} />
      <Field label={tr('Посилання')} type="text" inputMode="url" autoCapitalize="off" value={f.link} onChange={on('link')} />
      <Field label={tr('Розмір, колір, деталі')} value={f.note} onChange={on('note')} maxLength={300} />
    </div>
    <div className="list">
      <Switch label={tr('Дуже хочеться')} on={!!f.dream} onChange={dream => set({ ...f, dream })} />
      {item.id && S.canSeeReserve(item, me) && <Switch label={tr('Я подарую (таємно)')} on={!!f.reserved} onChange={reserved => set({ ...f, reserved })} />}
      {item.id && <Switch label={tr('Здійснилося')} on={!!f.got} onChange={got => { set({ ...f, got }); if (got) play('purr'); }} />}
    </div>
    {link && <a className="btn wide" href={link} target="_blank" rel="noreferrer">{tr('Відкрити посилання')}</a>}
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id, tr('Бажання видалено')); onClose(); }}>{tr('Видалити')}</Btn>}
  </>}</Sheet>;
}
