import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Cat, Paperclip, Pencil, Search, Trash2 } from 'lucide-react';
import * as S from './store.js';
import * as M from './meals.js';
import { SURE, rank, words } from './search.js';
import { Btn, CheckBtn, Chips, DoBtn, Empty, Field, Group, Row, Seg, Sheet, del, toast, url, useEditor } from './ui.jsx';
import { PhotoPick, usePhoto } from './Photo.jsx';
import { useAdd } from './App.jsx';
import { play } from './sound.js';
import { HistoryButton, HistorySheet } from './History.jsx';
import { isEn, tr } from './i18n.js';

export default function Food({ sub, add }) {
  const [seg, setSeg] = useState(sub || 'shop'), [past, setPast] = useState(false), [view, setView] = useState(null);
  const ed = useEditor(), setEdit = ed.show;
  const input = useRef(null);
  useAdd(add, () => seg === 'shop' ? input.current?.focus() : setEdit({ title: '', ing: [], steps: '', link: '' }));
  const parts = <Seg label={tr('Розділ їжі')} value={seg} onChange={setSeg} options={[['shop', tr('Покупки')], ['recipes', tr('Рецепти')]]} />;
  return <>
    <header className="top"><h1>{tr('Їжа')}</h1><HistoryButton onClick={() => setPast(true)} /></header>
    {parts}
    {seg === 'shop' ? <Shop input={input} /> : <Recipes ed={ed} setEdit={setEdit} view={view} setView={setView} />}
    <HistorySheet open={past} onClose={() => setPast(false)} head={parts} part={seg} {...(seg === 'shop'
      ? { items: S.list('shop').filter(x => x.done), at: S.doneAt, empty: tr('Відмічай куплене, і воно збережеться тут.'), row: x => <Row key={x.id} title={x.title} right={<Again item={x} />} /> }
      : { items: S.list('cooked'), at: c => c.at, empty: tr('Відкрий рецепт і натисни «Приготовано», страва збережеться тут.'), row: c => { const r = S.get(c.recipe); return <Row key={c.id} title={r?.title || c.title} icon={r?.img ? <img src={r.img + '/small'} alt="" /> : null} chevron={!!r} onClick={r ? () => { setPast(false); setView(r); } : undefined} />; } })} />
  </>;
}

// Купити те саме ще раз
const Again = ({ item, title = item.title }) => { const on = S.inShop([title]); return <button type="button" className="link quiet" aria-label={on ? tr`${title}: вже у списку` : tr`Знову у список: ${title}`} disabled={on} onClick={() => S.shopAgain(item)}>{on ? tr('У списку') : tr('Знову')}</button>; };

function Shop({ input }) {
  const [t, setT] = useState(''), ed = useEditor();
  const all = S.list('shop'), open = all.filter(x => !x.done), done = all.filter(S.justDone);
  const submit = e => { e.preventDefault(); if (!t.trim()) return; if (!S.addShop(t.split(','))) toast(tr('Це вже є у списку')); setT(''); };
  // Куплене лише сходить зі списку й лишається в історії, некуплене видаляється
  const clear = (what, text) => { what.forEach(x => (x.done ? S.patch(x.id, { off: true }) : S.removeAll([x.id]))); toast(text, () => S.bringBack(what.map(x => x.id))); };
  const drop = x => { if (x.done) return clear([x], tr('Прибрано')); S.removeAll([x.id]); toast(tr('Видалено'), () => S.bringBack([x.id])); };
  const row = x => <Row key={x.id} done={x.done} onClick={() => ed.show(x)} title={<>{x.title}{(x.note || x.link || x.pic) && <Paperclip className="has" role="img" aria-label={tr('є деталі')} />}</>}
    lead={<CheckBtn on={x.done} label={x.title} onClick={() => { S.patch(x.id, { done: !x.done, doneAt: Date.now(), off: false }); if (!x.done) play('pop'); }} />}
    tail={<span className="row-tools"><button type="button" aria-label={tr`Змінити: ${x.title}`} onClick={() => ed.show(x)}><Pencil /></button><button type="button" aria-label={tr`Видалити: ${x.title}`} onClick={() => drop(x)}><Trash2 /></button></span>} />;
  return <>
    <form className="quick" onSubmit={submit}><input ref={input} value={t} onChange={e => setT(e.target.value)} placeholder={tr('Молоко, хліб, яблука')} aria-label={tr('Що купити, через кому')} enterKeyHint="done" maxLength={300} /><button className="btn main" disabled={!t.trim()}>{tr('Додати')}</button></form>
    {open.length ? <Group title={tr('Треба купити')} action={<button type="button" className="link" onClick={() => clear([...open, ...done], tr('Список очищено'))}>{tr('Очистити все')}</button>}><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></Group> : <Empty title={tr('Нічого не треба')} text={tr('Продукти можна додати й прямо з рецепта.')} />}
    {done.length > 0 && <Group title={tr('Куплено сьогодні')} action={<button type="button" className="link" onClick={() => clear(done, tr('Куплене прибрано'))}>{tr('Прибрати куплене')}</button>}><AnimatePresence initial={false}>{done.map(row)}</AnimatePresence></Group>}
    <Item key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} onDrop={drop} />
  </>;
}

// Покупка зсередини: назва, опис, посилання й фото
function Item({ open, item, onClose, onDrop }) {
  const [f, set] = useState(item && { title: item.title, note: item.note || '', link: item.link || '' }), ph = usePhoto(item, 300000);
  const on = k => e => set({ ...f, [k]: e.target.value }), link = f?.link.trim() && url(f.link.trim());
  const save = async () => { if (await ph.save(pic => S.patch(item.id, { title: f.title.trim(), note: f.note.trim(), link: f.link.trim(), pic }))) onClose(); };
  return <Sheet open={open} title={tr('Покупка')} onClose={onClose} onSave={save} canSave={!ph.busy && !!f?.title.trim()}>{f && <>
    <div className="list form">
      <Field label={tr('Назва')} value={f.title} onChange={on('title')} maxLength={120} />
      <Field label={tr('Опис')} area rows={3} value={f.note} onChange={on('note')} placeholder={tr('Скільки, яка марка, де купити')} maxLength={600} />
      <Field label={tr('Посилання')} type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" value={f.link} onChange={on('link')} maxLength={600} />
    </div>
    {link && <a className="btn wide below" href={link} target="_blank" rel="noreferrer">{tr('Відкрити посилання')}</a>}
    <PhotoPick ph={ph} alt={f.title} />
    <Btn kind="bad wide" onClick={() => { onDrop(item); onClose(); }}>{tr('Видалити')}</Btn>
  </>}</Sheet>;
}

const Waiting = ({ children }) => <p className="state" role="status">{children}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>;

function Recipes({ ed, setEdit, view, setView }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState('');
  const [res, setRes] = useState(null);      // null — наші рецепти; { list, said, wait, none, err, cat }
  const run = useRef(0);
  const mine = S.list('recipe'), text = q.trim();
  // Одразу шукаємо на телефоні. Якщо нічого схожого, а людина перестала писати, питаємо котика, що вона мала на увазі.
  const look = async (now) => {
    const n = ++run.current, live = () => n === run.current;
    let r; try { r = await M.find(text); } catch { return live() && setRes({ err: true }); }
    if (!live()) return;
    if (r.ok || text.length < 3) return setRes(r);
    setRes({ list: [], wait: true });
    await new Promise(ok => setTimeout(ok, now ? 0 : 900)); if (!live()) return;
    try {
      const g = await M.guess(text); if (!live()) return;
      if (g.none) return setRes({ list: [], none: true });
      const more = await M.findMore(g); if (live()) setRes({ ...more, said: g.dish });
    } catch { if (live()) setRes(r); }
  };
  useEffect(() => { if (cat) return; if (!text) { run.current++; return setRes(null); } look(); }, [text, cat]);
  useEffect(() => () => { run.current++; }, []);
  const find = e => { e.preventDefault(); document.activeElement?.blur?.(); if (text) look(true); };
  const pick = async c => { const n = ++run.current; setCat(c); setQ(''); if (!c) return setRes(null); try { const list = await M.byCat(c); if (n === run.current) setRes({ list, cat: c }); } catch { if (n === run.current) setRes({ err: true }); } };
  const show = async (start, get) => {
    const id = start.load = Date.now(); setView(start);
    try { const f = await get(); setView(v => (v?.load === id ? f : v)); } catch (e) { setView(v => (v?.load === id ? null : v)); toast(e.say ? e.message : tr('Не вдалося відкрити рецепт. Перевір інтернет')); }
  };
  const openOnline = r => { const saved = mine.find(m => m.src === 'mealdb:' + r.id); saved ? setView(saved) : show({ title: r.title, img: r.img, say: tr('Котик перекладає') }, () => M.full(r)); };
  const invent = t => show({ title: t, say: tr('Котик складає рецепт') }, () => M.invent(t));
  const dish = res?.said || (text && text[0].toUpperCase() + text.slice(1)), offer = res && !cat && !res.wait && !res.none && !res.err && text.length > 2;
  const first = offer && (!res.list.length || (res.said && !res.exact)), ours = text && !cat ? mine.filter(r => rank([{ t: words(r.title), e: [], c: [], i: r.ing.flatMap(i => words(i.name)) }], text)[0]?.m >= SURE) : mine;
  const row = r => <Row key={r.id} title={r.title} sub={r.ing.length ? tr`Інгредієнтів: ${r.ing.length}` : ''} icon={r.img ? <img src={r.img + '/small'} alt="" /> : null} chevron onClick={() => setView(r)} />;
  const ask = (t, sub = tr('Рецепт від котика')) => <Row key={'ask-' + t} title={t} sub={sub} icon={<Cat />} chevron onClick={() => invent(t)} />;
  return <>
    <form className="quick" onSubmit={find} role="search"><input value={q} onChange={e => { setQ(e.target.value); if (cat) setCat(''); }} placeholder={tr('Страва або продукт')} aria-label={tr('Пошук рецептів')} enterKeyHint="search" maxLength={60} autoComplete="off" autoCorrect="off" /><button className="btn" aria-label={tr('Шукати')}><Search aria-hidden="true" /></button></form>
    <Chips label={tr('Категорії')} value={cat} onChange={pick} options={M.cats()} />
    {res === null ? (mine.length ? <Group title={tr('Наші рецепти')}>{mine.map(row)}</Group>
      : <Empty title={tr('Тут будуть ваші рецепти')} text={tr('Знайди страву вище або додай власний рецепт плюсом.')} />)
    : res.err ? <Empty title={tr('Рецепти не завантажилися')} text={tr('Перевір інтернет і спробуй ще раз.')} /> : <>
      {!cat && ours.length > 0 && <Group title={tr('Наші рецепти')}>{ours.map(row)}</Group>}
      {res.wait && <Waiting>{tr('Котик розбирається')}</Waiting>}
      {res.said && res.exact && <p className="said" role="status">{tr`Показую: ${res.said}`}</p>}
      {res.none && !ours.length && <Empty title={tr('Схоже, це не страва')} text={tr('Спробуй назвати страву або продукт інакше.')} />}
      {!cat && res.hid && <p className="said" role="status">{tr('Деякі страви приховано: у них є те, чого ви не їсте.')}</p>}
      {offer && first && <Group title={res.hid ? tr('Котик підбере заміну') : tr('Цієї страви в базі немає')}>{ask(dish)}</Group>}
      {offer && first && res.list.length > 0 && <div className="group"><div className="group-head"><h2>{tr('Схоже на це')}</h2></div></div>}
      {res.list.length > 0 && <div className="grid">{res.list.slice(0, cat ? 60 : 40).map(r => <button type="button" key={r.id} onClick={() => openOnline(r)}><img src={r.img + '/medium'} alt="" loading="lazy" width="350" height="350" /><span>{r.title}</span></button>)}</div>}
      {cat && !res.list.length && !M.CLASSIC[cat] && <Empty title={tr('Тут нічого немає')} text={tr('Усі страви цієї категорії мають те, чого ви не їсте.')} />}
      {M.CLASSIC[cat] && <Group title={tr('Класика від котика')}>{M.CLASSIC[cat].map(t => ask(t, ''))}</Group>}
      {offer && !first && <Group title={tr('Не те, що треба?')}>{ask(dish)}</Group>}
    </>}
    <View r={view} onClose={() => setView(null)} onEdit={r => { setView(null); setEdit(r); }} onSaved={setView} />
    <Edit key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
  </>;
}

const safeLink = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
function View({ r, onClose, onEdit, onSaved }) {
  const keep = useRef(r); if (r) keep.current = r;
  const x = r || keep.current;
  const link = x && safeLink(x.link), [busy, setBusy] = useState(false);
  // Рецепт не тією мовою: котик не відповів, рецепт давній або в застосунку змінили мову
  const translate = async () => {
    setBusy(true);
    try {
      const t = await M.other(x);
      if (!x.id) onSaved({ ...x, ...t, why: '' });
      else { const { title, ing, steps, en } = x; S.patch(x.id, t); onSaved(S.get(x.id)); toast(tr('Перекладено'), () => { S.patch(x.id, { title, ing, steps, en }); }); }
    } catch (e) { toast(e.say ? e.message : tr('Не вдалося відкрити рецепт. Перевір інтернет')); } finally { setBusy(false); }
  };
  const names = x?.ing?.map(i => i.name) || [], today = !!x?.id && S.list('cooked').some(c => c.recipe === x.id && S.iso(new Date(c.at)) === S.iso());
  const keepIt = () => { const { load, say, why, ...r } = x, id = S.put('recipe', r); onSaved(S.get(id)); return id; };
  // Страва зʼявляється в історії. Незбережений рецепт зберігаємо, щоб звідти його можна було відкрити знову
  const cooked = () => { const fresh = !x.id, id = x.id || keepIt(), c = S.put('cooked', { recipe: id, title: x.title }); play('pop'); toast(fresh ? tr('Смачного! Рецепт збережено') : tr('Смачного!'), () => S.remove(c)); };
  return <Sheet open={!!r} title={tr('Рецепт')} onClose={onClose}>{x && <>
    {x.img && <img className="hero" src={x.img} alt="" />}
    <h3 className="r-title">{x.title}</h3>
    {!x.load && (x.note || x.why) && <p className="r-note">{x.note || x.why}</p>}
    {x.load ? <Waiting>{x.say}</Waiting> : <>
      <div className="two">
        {x.ing.length > 0 && <DoBtn kind="main" text={tr('У покупки')} did={tr('У списку')} on={S.inShop(names)} onClick={() => S.addShop(names)} />}
        {x.id ? <Btn onClick={() => onEdit(x)}>{tr('Змінити')}</Btn> : <Btn onClick={() => { keepIt(); toast(tr('Збережено в наші рецепти')); }}>{tr('Зберегти собі')}</Btn>}
        {x.id && <Btn kind="icon" aria-label={tr('Видалити рецепт')} onClick={() => { onClose(); del(x.id, tr('Рецепт видалено')); }}><Trash2 aria-hidden="true" /></Btn>}
      </div>
      {x.ing.length > 0 && <Group title={tr('Продукти')}>{x.ing.map((i, n) => <div className="row" key={n}><div className="row-main"><span className="row-text"><span className="row-title">{i.name}</span></span><span className="row-right">{i.amount}</span></div></div>)}</Group>}
      {x.steps && <section className="group"><div className="group-head"><h2>{tr('Як готувати')}</h2>
        {!!x.en !== isEn && x.src && <button type="button" className="link" disabled={busy} onClick={translate}>{busy ? tr('Перекладаю…') : tr('Перекласти')}</button>}</div>
        <div className="steps" lang={x.src ? (x.en ? 'en' : 'uk') : undefined}>{x.steps.split(/\n+/).filter(s => s.trim()).map((s, i) => <p key={i}>{s}</p>)}</div></section>}
      <div className="cooked"><DoBtn text={tr('Приготовано')} did={tr('Приготовано сьогодні')} kind="main" on={today} onClick={cooked} /></div>
      {x.cat && <p className="foot">{tr('Рецепт склав котик (Gemini), тож звіряй дрібниці на смак і готовність.')}</p>}
      {link && <a className="btn wide" href={link} target="_blank" rel="noreferrer">{tr('Відкрити джерело')}</a>}
    </>}
  </>}</Sheet>;
}

function Edit({ open, item, onClose }) {
  const [f, set] = useState(item && { ...item, text: item.ing.map(i => i.amount ? `${i.name}: ${i.amount}` : i.name).join('\n') });
  const on = k => e => set({ ...f, [k]: e.target.value });
  const save = () => {
    const ing = f.text.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [name, ...a] = l.split(':'); return { name: name.trim(), amount: a.join(':').trim() }; });
    S.put('recipe', { title: f.title.trim(), ing, steps: f.steps.trim(), link: f.link.trim(), en: !!f.en && f.steps === item.steps }, item.id); onClose();
  };
  return <Sheet open={open} title={item?.id ? tr('Змінити рецепт') : tr('Новий рецепт')} onClose={onClose} onSave={save} canSave={!!f?.title.trim()}>{f && <>
    <div className="list form">
      <Field label={tr('Назва')} value={f.title} onChange={on('title')} maxLength={120} />
      <Field label={tr('Продукти, кожен з нового рядка')} area rows={6} value={f.text} onChange={on('text')} placeholder={tr('Картопля: 1 кг\nСметана')} />
      <Field label={tr('Як готувати')} area rows={7} value={f.steps} onChange={on('steps')} />
      <Field label={tr('Посилання')} type="url" inputMode="url" value={f.link} onChange={on('link')} placeholder="https://" />
    </div>
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id, tr('Рецепт видалено')); onClose(); }}>{tr('Видалити рецепт')}</Btn>}
  </>}</Sheet>;
}
