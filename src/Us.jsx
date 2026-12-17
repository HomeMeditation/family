import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Clapperboard, Gamepad2, HeartHandshake, Origami, Palette, Plus, Star, Tv } from 'lucide-react';
import * as S from './store.js';
import * as U from './us.js';
import { Btn, Chips, DoBtn, Field, Sheet, spring } from './ui.jsx';
import CatLamp from './CatLamp.jsx';

const ICON = { cinema: Clapperboard, film: Clapperboard, series: Tv, anime: Origami, dorama: HeartHandshake, game: Gamepad2, draw: Palette };
export const CatIcon = ({ cat }) => { const I = ICON[cat] || Star; return <I aria-hidden="true" />; };

// Однакова сітка в «плюсі» та в рекомендаціях. add — коротший набір із кнопкою «Додати»
export function CatGrid({ value: cat, onChange, add }) {
  const value = add ? U.groupOf(cat) : cat, base = (add ? U.GROUPS : U.CATS).map(c => c[0]), own = U.ownCats(), extra = value && !base.includes(value) && !own.includes(value) ? [value] : [], [typing, setTyping] = useState(false), [name, setName] = useState('');
  const pick = c => { setTyping(false); onChange(c === value ? '' : c); };
  return <>
    <div className="cat-grid" role="group" aria-label="Категорія">
      {[...base, ...own, ...extra].map(c => <button type="button" key={c} aria-pressed={!typing && c === value} onClick={() => pick(c)}><CatIcon cat={c} /><span>{U.catName(c)}</span></button>)}
      {add && <button type="button" className="add" aria-pressed={typing} onClick={() => { setTyping(!typing); setName(''); onChange(''); }}><Plus aria-hidden="true" /><span>Додати</span></button>}
    </div>
    {typing && <div className="list form own-cat"><Field label="Назва своєї категорії" autoFocus value={name} maxLength={24} placeholder="Настолки, кулінарія, музика" onChange={e => { setName(e.target.value); onChange(U.toCat(e.target.value)); }} /></div>}
  </>;
}

// Рекомендації від котика. Відповідь живе, доки відкрита сторінка: закрити шторку випадково не страшно.
export function Advice({ open, onClose }) {
  const [cat, setCat] = useState(''), [mood, setMood] = useState(''), [res, setRes] = useState(null), [state, setState] = useState(''), shown = useRef([]), turn = useRef(0);
  const reset = () => { turn.current++; setRes(null); setState(''); };
  const go = async () => {
    const n = ++turn.current; setState('wait');
    try { const r = await U.advise(cat, mood, shown.current); shown.current = [...shown.current, ...r.items.map(i => i.title)].slice(-30); if (n === turn.current) { setRes(r); setState(''); } }
    catch (e) { if (n === turn.current) setState(e.message); }
  };
  const wait = state === 'wait';
  return <Sheet open={open} title="Котик радить" onClose={onClose}>
    {wait ? <div className="cat-wait" role="status"><CatLamp className="small" /><p>{cat ? 'Котик думає' : 'Котик дивиться, що зараз популярне'}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p></div>
      : res ? <>
        <p className="said first">{[cat ? U.catName(cat) : 'Що зараз дивляться', mood && U.MOODS.find(m => m[0] === mood)[1].toLowerCase(), res.feast].filter(Boolean).join(' · ')}</p>
        {res.items.map((x, i) => <Tip key={x.title} x={x} i={i} />)}
        {!cat && (res.fresh ? <><Hints list={res.hints} /><p className="foot">Знайдено через Google. Чи є це на твоєму сервісі, краще перевірити.</p></> : <p className="foot">Свіжого зараз знайти не вдалося, тож котик радить із памʼяті.</p>)}
        {state && <p className="state" role="alert">{state}</p>}
        <Btn kind="main wide gap-top" onClick={go}>Ще варіанти</Btn>
        <Btn kind="wide gap-top" onClick={reset}>Обрати інше</Btn>
      </> : <>
        <CatGrid value={cat} onChange={setCat} />
        <p className="label">Який настрій</p>
        <Chips label="Який настрій" value={mood} options={U.MOODS} onChange={setMood} />
        {state && <p className="state" role="alert">{state}</p>}
        <Btn kind="main wide gap-top" onClick={go}>{cat ? 'Порадь' : 'Що зараз дивляться?'}</Btn>
        <p className="foot">{cat ? 'Котик гляне і у ваш список, і порадить нове.' : 'Без категорії котик пошукає популярне, новинки та щось до свят. Лише те, що вже можна дивитися вдома.'}</p>
      </>}
  </Sheet>;
}

function Tip({ x, i }) {
  const still = useReducedMotion(), had = U.saved(x.title), today = had?.date === S.iso();
  return <motion.article className="tip" initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.1 }}>
    <small><CatIcon cat={x.cat} />{[x.mine ? 'З вашого списку' : U.catName(x.cat), x.year || ''].filter(Boolean).join(', ')}</small>
    <h3>{x.title}</h3>{x.orig && <p className="orig">{x.orig}</p>}<p>{x.why}</p>
    <div className="two"><DoBtn on={!!had} text="У список" did="У списку" onClick={() => U.keep(x)} /><DoBtn on={today} text="Сьогодні" did="Сьогодні" kind="main" onClick={() => U.keep(x, true)} /></div>
  </motion.article>;
}
// Google вимагає показувати ці підказки без змін поруч зі знайденим. Вони в ізольованій рамці, без скриптів.
const Hints = ({ list }) => <iframe className="hints" title="Пошук Google" sandbox="allow-popups allow-popups-to-escape-sandbox" style={{ height: list.length * 58 }} srcDoc={'<base target="_blank"><style>html{color-scheme:light dark}body{margin:1px;background:transparent}</style>' + list.join('')} />;
