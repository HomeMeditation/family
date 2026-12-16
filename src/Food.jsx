import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Search, Trash2 } from 'lucide-react';
import * as S from './store.js';
import * as M from './meals.js';
import { Btn, CheckBtn, Chips, DoBtn, Empty, Field, Group, Row, Seg, Sheet, del, toast, useEditor } from './ui.jsx';
import { useAdd } from './App.jsx';

export default function Food({ sub, add }) {
  const [seg, setSeg] = useState(sub || 'shop');
  const ed = useEditor(), setEdit = ed.show;
  const input = useRef(null);
  useAdd(add, () => seg === 'shop' ? input.current?.focus() : setEdit({ title: '', ing: [], steps: '', link: '' }));
  return <>
    <header className="top"><h1>Їжа</h1></header>
    <Seg label="Розділ їжі" value={seg} onChange={setSeg} options={[['shop', 'Покупки'], ['recipes', 'Рецепти']]} />
    {seg === 'shop' ? <Shop input={input} /> : <Recipes ed={ed} setEdit={setEdit} />}
  </>;
}

function Shop({ input }) {
  const [t, setT] = useState('');
  const all = S.list('shop'), open = all.filter(x => !x.done), done = all.filter(x => x.done);
  const submit = e => { e.preventDefault(); if (!t.trim()) return; if (!S.addShop(t.split(','))) toast('Це вже є у списку'); setT(''); };
  const clear = (what, text) => { const ids = what.map(x => x.id); ids.forEach(S.remove); toast(text, () => ids.forEach(i => S.patch(i, {}))); };
  const row = x => <Row key={x.id} title={x.title} done={x.done} lead={<CheckBtn on={x.done} label={x.title} onClick={() => S.patch(x.id, { done: !x.done })} />}
    right={<button type="button" className="link quiet" aria-label={`Видалити: ${x.title}`} onClick={() => del(x.id)}>Прибрати</button>} />;
  return <>
    <form className="quick" onSubmit={submit}><input ref={input} value={t} onChange={e => setT(e.target.value)} placeholder="Молоко, хліб, яблука" aria-label="Що купити, через кому" enterKeyHint="done" maxLength={300} /><button className="btn main" disabled={!t.trim()}>Додати</button></form>
    {open.length ? <Group title="Треба купити" action={<button type="button" className="link" onClick={() => clear(all, 'Список очищено')}>Очистити все</button>}><AnimatePresence initial={false}>{open.map(row)}</AnimatePresence></Group> : <Empty title="Нічого не треба" text="Продукти можна додати й прямо з рецепта." />}
    {done.length > 0 && <Group title="Куплено" action={<button type="button" className="link" onClick={() => clear(done, 'Куплене прибрано')}>Прибрати куплене</button>}><AnimatePresence initial={false}>{done.map(row)}</AnimatePresence></Group>}
  </>;
}

function Recipes({ ed, setEdit }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState('');
  const [res, setRes] = useState(null);     // null | 'load' | 'error' | 'word' | []
  const [view, setView] = useState(null);
  const run = useRef(0);
  const ask = async fn => { const n = ++run.current; setRes('load'); try { const r = await fn(); if (n === run.current) setRes(r); } catch { if (n === run.current) setRes('error'); } };
  const find = e => { e.preventDefault(); const en = M.toEnglish(q); setCat(''); if (en === '') return setRes(null); if (!en) { run.current++; return setRes('word'); } ask(() => M.search(en)); };
  const pick = c => { setCat(c); setQ(''); c ? ask(() => M.byCat(c)) : (run.current++, setRes(null)); };
  const mine = S.list('recipe');
  const openOnline = async r => {
    const saved = mine.find(m => m.src === 'mealdb:' + r.id);
    if (saved) return setView(saved);
    setView({ title: r.title, img: r.img, load: true });
    try { const f = await M.full(r.id); setView(v => (v?.load ? f : v)); } catch { setView(null); toast('Не вдалося відкрити рецепт. Перевір інтернет'); }
  };
  return <>
    <form className="quick" onSubmit={find} role="search"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Курка, суп, risotto" aria-label="Пошук рецептів" enterKeyHint="search" maxLength={60} /><button className="btn" aria-label="Шукати"><Search aria-hidden="true" /></button></form>
    <Chips label="Категорії" value={cat} onChange={pick} options={M.CATS} />
    {res === 'load' && <p className="state" role="status">Шукаю рецепти…</p>}
    {res === 'error' && <Empty title="База рецептів не відповідає" text="Перевір інтернет і спробуй ще раз." />}
    {res === 'word' && <Empty title="Цього слова ще немає в словнику" text="База англомовна. Спробуй назву продукту, як-от «курка», або пиши англійською." />}
    {Array.isArray(res) && (res.length ? <div className="grid">{res.slice(0, 40).map(r => <button type="button" key={r.id} onClick={() => openOnline(r)}><img src={r.img + '/medium'} alt="" loading="lazy" width="350" height="350" /><span lang="en">{r.title}</span></button>)}</div> : <Empty title="Нічого не знайшлося" text="Спробуй інший продукт або категорію." />)}
    {res === null && (mine.length ? <Group title="Наші рецепти">{mine.map(r => <Row key={r.id} title={r.title} sub={r.ing.length ? `Інгредієнтів: ${r.ing.length}` : ''} icon={r.img ? <img src={r.img + '/small'} alt="" /> : null} chevron onClick={() => setView(r)} />)}</Group>
      : <Empty title="Тут будуть ваші рецепти" text="Обери категорію вище або додай власний рецепт плюсом." />)}
    <View r={view} onClose={() => setView(null)} onEdit={r => { setView(null); setEdit(r); }} onSaved={setView} />
    <Edit key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
  </>;
}

const safeLink = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
function View({ r, onClose, onEdit, onSaved }) {
  const keep = useRef(r); if (r) keep.current = r;
  const x = r || keep.current;
  const link = x && safeLink(x.link);
  const names = x?.ing?.map(i => i.name) || [];
  return <Sheet open={!!r} title="Рецепт" onClose={onClose}>{x && <>
    {x.img && <img className="hero" src={x.img} alt="" />}
    <h3 className="r-title" lang={x.en ? 'en' : undefined}>{x.title}</h3>
    {x.load ? <p className="state" role="status">Відкриваю…</p> : <>
      <div className="two">
        {x.ing.length > 0 && <DoBtn kind="main" text="У покупки" did="У списку" on={S.inShop(names)} onClick={() => S.addShop(names)} />}
        {x.id ? <Btn onClick={() => onEdit(x)}>Змінити</Btn> : <Btn onClick={() => { const id = S.put('recipe', x); onSaved(S.get(id)); toast('Збережено в наші рецепти'); }}>Зберегти собі</Btn>}
        {x.id && <Btn kind="icon" aria-label="Видалити рецепт" onClick={() => { onClose(); del(x.id, 'Рецепт видалено'); }}><Trash2 aria-hidden="true" /></Btn>}
      </div>
      {x.ing.length > 0 && <Group title="Продукти">{x.ing.map((i, n) => <div className="row" key={n}><div className="row-main"><span className="row-text"><span className="row-title">{i.name}</span></span><span className="row-right">{i.amount}</span></div></div>)}</Group>}
      {x.steps && <section className="group"><div className="group-head"><h2>Як готувати</h2>
        {x.en && <a className="link" target="_blank" rel="noreferrer" href={'https://translate.google.com/?sl=en&tl=uk&op=translate&text=' + encodeURIComponent(x.steps.slice(0, 3500))}>Перекласти</a>}</div>
        <div className="steps" lang={x.en ? 'en' : undefined}>{x.steps.split(/\n+/).filter(s => s.trim()).map((s, i) => <p key={i}>{s}</p>)}</div></section>}
      {link && <a className="btn wide" href={link} target="_blank" rel="noreferrer">Відкрити джерело</a>}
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
  return <Sheet open={open} title={item?.id ? 'Змінити рецепт' : 'Новий рецепт'} onClose={onClose} onSave={save} canSave={!!f?.title.trim()}>{f && <>
    <div className="list form">
      <Field label="Назва" value={f.title} onChange={on('title')} maxLength={120} />
      <Field label="Продукти, кожен з нового рядка" area rows={6} value={f.text} onChange={on('text')} placeholder={'Картопля: 1 кг\nСметана'} />
      <Field label="Як готувати" area rows={7} value={f.steps} onChange={on('steps')} />
      <Field label="Посилання" type="url" inputMode="url" value={f.link} onChange={on('link')} placeholder="https://" />
    </div>
    {item.id && <Btn kind="bad wide" onClick={() => { del(item.id, 'Рецепт видалено'); onClose(); }}>Видалити рецепт</Btn>}
  </>}</Sheet>;
}
