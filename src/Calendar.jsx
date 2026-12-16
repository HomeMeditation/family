import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import * as S from './store.js';
import { Btn, spring } from './ui.jsx';

// Один місяць: гортається кнопками або свайпом убік. cell(дата, число) малює день.
export function Month({ off, setOff, last = Infinity, rows, cell }) {
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + off, 1);
  const y = first.getFullYear(), m = first.getMonth();
  const days = new Date(y, m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const dir = useRef(0), swiped = useRef(false);
  const turn = n => { if (off + n > last) return; dir.current = n; setOff(off + n); };
  return <div className="cal">
    <div className="month-nav"><button type="button" className="round" aria-label="Попередній місяць" onClick={() => turn(-1)}><ChevronLeft /></button><b aria-live="polite">{first.toLocaleDateString('uk', { month: 'long', year: 'numeric' })}</b><button type="button" className="round" aria-label="Наступний місяць" disabled={off >= last} onClick={() => turn(1)}><ChevronRight /></button></div>
    <motion.div key={off} className="month" style={rows && { gridTemplateRows: `auto repeat(${rows}, 44px)` }}
      initial={dir.current ? { x: dir.current * 36, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={spring}
      drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} dragMomentum={false}
      onPointerDownCapture={() => { swiped.current = false; }} onDragStart={() => { swiped.current = true; }}
      onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 45 || Math.abs(i.velocity.x) > 400) turn(i.offset.x < 0 ? 1 : -1); }}
      onClickCapture={e => { if (swiped.current && e.detail) { e.stopPropagation(); e.preventDefault(); } }}>
      {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => <small key={d}>{d}</small>)}
      {Array.from({ length: pad }, (_, i) => <span key={'p' + i} />)}
      {Array.from({ length: days }, (_, i) => cell(S.iso(new Date(y, m, i + 1)), i + 1))}
    </motion.div>
  </div>;
}

export const monthOff = s => { const d = S.fromIso(s), n = new Date(); return (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth(); };
const shift = n => { const d = new Date(); d.setDate(d.getDate() + n); return S.iso(d); };
const full = s => { const t = S.fromIso(s).toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const shown = s => (Math.abs(S.daysTo(s)) <= 1 || S.fromIso(s).getFullYear() !== new Date().getFullYear() ? S.dateLabel(s) : full(s));

// Поле з датою: календар розкривається просто у формі. past — лише минулі дні, optional — дату можна прибрати.
export function DateField({ label, value, onChange, past, optional }) {
  const [open, setOpen] = useState(false), [off, setOff] = useState(0);
  const id = useId(), box = useRef(null), still = useReducedMotion(), today = S.iso();
  const toggle = () => { document.activeElement?.blur?.(); if (!open) setOff(value ? monthOff(value) : 0); setOpen(!open); };
  const choose = d => { onChange(d); setOpen(false); };
  const show = () => open && box.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  const quick = past ? [['Сьогодні', 0], ['Вчора', -1]] : [['Сьогодні', 0], ['Завтра', 1]];
  useEffect(() => { if (open && still) show(); }, [open]);
  return <div className={'field date' + (open ? ' open' : '')} ref={box}>
    <button type="button" className="date-btn" aria-expanded={open} aria-controls={id} onClick={toggle}>
      <span><small>{label}</small><b className={value ? '' : 'none'}>{value ? shown(value) : 'Не вибрано'}</b></span><ChevronDown aria-hidden="true" />
    </button>
    <AnimatePresence initial={false}>{open && <motion.div id={id} className="date-cal" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={still ? { duration: 0 } : spring} onAnimationComplete={show}>
      <div className="date-quick">{quick.map(([t, n]) => <Btn key={t} onClick={() => choose(shift(n))}>{t}</Btn>)}{optional && value && <Btn onClick={() => choose('')}>Без дати</Btn>}</div>
      <Month off={off} setOff={setOff} last={past ? 0 : Infinity} rows={6} cell={(d, n) =>
        <button type="button" key={d} className={'day' + (d === today ? ' now' : '')} disabled={past && d > today} aria-pressed={d === value} aria-current={d === today ? 'date' : undefined} aria-label={full(d)} onClick={() => choose(d)}>{n}</button>} />
    </motion.div>}</AnimatePresence>
  </div>;
}
