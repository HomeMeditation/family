import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { Check, ChevronRight, X } from 'lucide-react';
import * as S from './store.js';
import CatLamp from './CatLamp.jsx';
import { useSlide } from './slide.js';
import { tr } from './i18n.js';

export const useStore = () => useSyncExternalStore(S.subscribe, S.getVersion);
export const spring = { type: 'spring', stiffness: 420, damping: 36 };

// ---------- Списки iOS (вміст — без скла) ----------
export const Group = ({ title, action, foot, children }) => (
  <section className="group">
    {(title || action) && <div className="group-head"><h2>{title}</h2>{action}</div>}
    <div className="list">{children}</div>
    {foot && <p className="foot">{foot}</p>}
  </section>
);
export const Row = ({ icon, title, sub, right, onClick, chevron, done, lead, tail, className = '' }) => {
  const body = <>
    {icon && <span className="row-icon" aria-hidden="true">{icon}</span>}
    <span className="row-text"><span className="row-title">{title}</span>{sub && <span className="row-sub">{sub}</span>}</span>
    {right && <span className="row-right">{right}</span>}
    {chevron && <ChevronRight className="chev" aria-hidden="true" />}
  </>;
  return (
    <motion.div className={`row ${done ? 'done' : ''} ${className}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      {lead}
      {onClick ? <button type="button" className="row-main" onClick={onClick}>{body}</button> : <div className="row-main">{body}</div>}
      {tail}
    </motion.div>
  );
};
export const CheckBtn = ({ on, label, onClick }) => (
  <button type="button" className={'check ' + (on ? 'on' : '')} role="checkbox" aria-checked={!!on} aria-label={label} onClick={onClick}>
    <span>{on && <motion.span className="check-in" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring}><Check /></motion.span>}</span>
  </button>
);
export const Empty = ({ title, text }) => <div className="empty"><CatLamp className="small" /><b>{title}</b><p>{text}</p></div>;

// ---------- Елементи керування ----------
export const Btn = ({ children, kind = '', ...p }) => <button type="button" className={'btn ' + kind} {...p}>{children}</button>;

// Кнопка, що показує результат на собі: після дії малюється галочка й міняється напис.
// on рахуємо з записів, а не з натискання, тож вона правдива й після повторного відкриття.
export const DoBtn = ({ on, text, did, kind = '', onClick }) => (
  <button type="button" className={'btn ' + (on ? 'did' : kind)} aria-disabled={on || undefined} onClick={() => !on && onClick()}>
    {on && <motion.svg className="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.32, ease: 'easeOut' }} /></motion.svg>}
    <span aria-live="polite">{on ? did : text}</span>
  </button>
);

// Перемикач: дотик або свайп по ньому, як на нижній панелі.
export function Seg({ value, onChange, options, label }) {
  const s = useSlide({ ids: options.map(o => o[0]), value, pick: v => v !== value && onChange(v), pad: 3, max: 0.06 });
  const none = !options.some(o => o[0] === s.lit);
  return (
    <div className="seg" role="group" aria-label={label} {...s.bind}>
      <div className="seg-track" aria-hidden="true" hidden={none}><motion.div className="seg-box" style={s.style}><motion.div className="seg-on" animate={{ scale: s.hover ? 0.96 : 1 }} transition={spring} /></motion.div></div>
      {options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={s.click(v)}><span>{t}</span></button>)}
    </div>
  );
}
export const Chips = ({ value, onChange, options, label }) => (
  <div className="chips" role="group" aria-label={label}>
    {options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v === value ? '' : v)}>{t}</button>)}
  </div>
);
export function Field({ label, area, ...p }) {
  const id = useId(), T = area ? 'textarea' : 'input';
  return <div className="field"><label htmlFor={id}>{label}</label><T id={id} autoComplete="off" {...p} /></div>;
}
const Knob = ({ on }) => <span className={'switch ' + (on ? 'on' : '')} aria-hidden="true"><motion.i layout="position" transition={spring} /></span>;
export const Switch = ({ label, sub, on, onChange }) => (
  <div className="row"><button type="button" className="row-main" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
    <span className="row-text"><span className="row-title">{label}</span>{sub && <span className="row-sub">{sub}</span>}</span><Knob on={on} />
  </button></div>
);
// Рядок, який відкривається дотиком, а повзунок праворуч вмикає й вимикає
export const SwitchRow = ({ label, sub, on, onChange, onOpen }) => (
  <div className="row">
    <button type="button" className="row-main" onClick={onOpen}><span className="row-text"><span className="row-title">{label}</span>{sub && <span className="row-sub link-sub">{sub}</span>}</span></button>
    <button type="button" className="row-switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><Knob on={on} /></button>
  </div>
);
// Можна вибрати кілька, але щонайменше одне
export const Many = ({ label, value, options, onChange, className = '' }) => <div className={'chips ' + className} role="group" aria-label={label}>
  {options.map(([v, t, full]) => { const on = value.includes(v); return <button type="button" key={v} aria-pressed={on} aria-label={full} onClick={() => { const n = on ? value.filter(x => x !== v) : [...value, v].sort((a, b) => a - b); if (n.length) onChange(n); }}>{t}</button>; })}
</div>;

// ---------- Шторка: ✕ ліворуч, ✓ праворуч, як у системних формах ----------
export function Sheet({ open, onClose, title, onSave, canSave = true, className = '', foot, right, children }) {
  return createPortal(
    <AnimatePresence>{open && <SheetIn key="s" {...{ onClose, title, onSave, canSave, className, foot, right, children }} />}</AnimatePresence>, document.body);
}
const stack = [];   // відкриті шторки: клавіші слухає лише верхня
function SheetIn({ onClose, title, onSave, canSave, className, foot, right, children }) {
  const drag = useDragControls(), ref = useRef(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement, id = {};
    stack.push(id);
    ref.current?.focus({ preventScroll: true });
    const key = e => {
      if (stack.at(-1) !== id) return;
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const f = [...ref.current.querySelectorAll('button:not(:disabled),input,textarea,a[href]')];
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === ref.current)) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('locked');
    return () => { document.removeEventListener('keydown', key); stack.splice(stack.indexOf(id), 1); if (!stack.length) document.documentElement.classList.remove('locked'); prev?.focus?.({ preventScroll: true }); };
  }, []);
  return <div className="layer">
    <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
    <motion.form ref={ref} tabIndex={-1} className={'sheet ' + className} role="dialog" aria-modal="true" aria-label={title}
      onSubmit={e => { e.preventDefault(); if (onSave && canSave) onSave(); }}
      initial={{ y: '105%' }} animate={{ y: 0 }} exit={{ y: '105%' }} transition={spring}
      drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.8 }}
      onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose(); }}>
      <div className="sheet-head" onPointerDown={e => { if (!e.target.closest('button')) drag.start(e); }}>
        <i className="grab" />
        <button type="button" className="round" onClick={onClose} aria-label={tr('Закрити')}><X /></button>
        <h2>{title}</h2>
        {onSave ? <button type="submit" className="round main" disabled={!canSave} aria-label={tr('Зберегти')}><Check /></button> : right || <span className="round ghost" />}
      </div>
      <div className="sheet-body">{children}</div>
      {foot}
    </motion.form>
  </div>;
}

// ---------- Повідомлення з «Повернути» ----------
let show = () => {};
export const toast = (text, undo) => show({ text, undo, id: Date.now() });
export const del = (id, text = tr('Видалено')) => { S.remove(id); toast(text, () => S.patch(id, {})); };
export function Toasts() {
  const [t, set] = useState(null);
  show = set;
  useEffect(() => { if (!t) return; const h = setTimeout(() => set(null), t.undo ? 5000 : 2600); return () => clearTimeout(h); }, [t]);
  // окремо від екрана, інакше відкрита шторка накриває повідомлення
  return createPortal(<div className="toast-wrap" role="status"><AnimatePresence>
    {t && <motion.div key={t.id} className="toast glass" initial={{ y: 24, scale: 0.94 }} animate={{ y: 0, scale: 1 }} exit={{ y: 24, opacity: 0 }} transition={spring}>
      <span>{t.text}</span>{t.undo && <button type="button" onClick={() => { t.undo(); set(null); }}>{tr('Повернути')}</button>}
    </motion.div>}
  </AnimatePresence></div>, document.body);
}

// Форма редагування: після закриття запис лишається, доки шторка не з'їде вниз.
// Адреса, яку написала людина: з https:// чи без
export const url = s => { try { const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); return u.hostname.includes('.') ? u.href : null; } catch { return null; } };
export function useEditor() {
  const [s, set] = useState({ n: 0, open: false, item: null });
  return { key: s.n, open: s.open, item: s.item, show: item => set(p => ({ n: p.n + 1, open: true, item })), close: () => set(p => ({ ...p, open: false })) };
}
