import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Clapperboard, Gamepad2, HeartHandshake, Origami, Palette, Plus, Star, Tv } from 'lucide-react';
import * as S from './store.js';
import * as U from './us.js';
import { Btn, Chips, DoBtn, Field, spring } from './ui.jsx';
import { tr } from './i18n.js';

const ICON = { cinema: Clapperboard, film: Clapperboard, series: Tv, anime: Origami, dorama: HeartHandshake, game: Gamepad2, draw: Palette };
export const CatIcon = ({ cat }) => { const I = ICON[cat] || Star; return <I aria-hidden="true" />; };

// Однакова сітка в «плюсі» та в рекомендаціях
export function CatGrid({ value: cat, onChange }) {
  const value = U.groupOf(cat), base = U.GROUPS.map(c => c[0]), own = U.ownCats(), extra = value && !base.includes(value) && !own.includes(value) ? [value] : [], [typing, setTyping] = useState(false), [name, setName] = useState('');
  const pick = c => { setTyping(false); onChange(c === value ? '' : c); };
  return <>
    <div className="cat-grid" role="group" aria-label={tr('Категорія')}>
      {[...base, ...own, ...extra].map(c => <button type="button" key={c} aria-pressed={!typing && c === value} onClick={() => pick(c)}><CatIcon cat={c} /><span>{U.catName(c)}</span></button>)}
      <button type="button" className="add" aria-pressed={typing} onClick={() => { setTyping(!typing); setName(''); onChange(''); }}><Plus aria-hidden="true" /><span>{tr('Додати')}</span></button>
    </div>
    {typing && <div className="list form own-cat"><Field label={tr('Назва своєї категорії')} autoFocus value={name} maxLength={24} placeholder={tr('Настолки, кулінарія, музика')} onChange={e => { setName(e.target.value); onChange(U.toCat(e.target.value)); }} /></div>}
  </>;
}

// Початок розмови «Котик радить»: категорія й настрій складаються в запитання, а відповідає котик у своєму чаті
export function Advice({ onAsk }) {
  const [cat, setCat] = useState(''), [mood, setMood] = useState('');
  return <>
    <CatGrid value={cat} onChange={setCat} />
    <p className="label">{tr('Який настрій')}</p>
    <Chips label={tr('Який настрій')} value={mood} options={U.MOODS} onChange={setMood} />
    <Btn kind="main wide gap-top" onClick={() => onAsk(U.request(cat, mood))}>{tr('Порадь')}</Btn>
    <p className="foot">{tr('Котик гляне і у ваш список, і порадить нове. Розмова збережеться в його історії.')}</p>
  </>;
}

export function Tip({ x, i }) {
  const still = useReducedMotion(), had = U.saved(x.title), today = had?.date === S.iso();
  return <motion.article className="tip" initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.1 }}>
    <small><CatIcon cat={x.cat} />{[U.catName(x.cat) || tr('Ідея'), x.year || ''].filter(Boolean).join(', ')}</small>
    <h3>{x.title}</h3>{x.orig && <p className="orig">{x.orig}</p>}{x.why && <p>{x.why}</p>}
    <div className="two"><DoBtn on={!!had} text={tr('У список')} did={tr('У списку')} onClick={() => U.keep(x)} /><DoBtn on={today} text={tr('Сьогодні')} did={tr('Сьогодні')} kind="main" onClick={() => U.keep(x, true)} /></div>
  </motion.article>;
}
