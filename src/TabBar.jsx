import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useSlide } from './slide.js';
import { tr } from './i18n.js';

// Нижня панель: дотик або свайп по ній.
export default function TabBar({ tabs, tab, go }) {
  const s = useSlide({ ids: tabs.map(t => t[0]), value: tab, pick: go, pad: 4 });
  return (
    <nav className="glass tabs" aria-label={tr('Розділи')} {...s.bind}>
      <div className="lens-track" aria-hidden="true"><motion.div className="lens-box" style={s.style}><motion.div className={'lens' + (s.hover ? ' drag' : '')} animate={{ scale: s.hover ? 1.1 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }} /></motion.div></div>
      {tabs.map(([k, t, I]) => (
        <button type="button" key={k} className={s.lit === k ? 'lit' : ''} aria-current={k === tab ? 'page' : undefined} onClick={s.click(k)}>
          <I aria-hidden="true" /><span>{t}</span>
        </button>
      ))}
    </nav>
  );
}

// «+» виростає з правого краю, а панель розділів рівно настільки ж звужується. Проміжок між ними сталий.
const GAP = 8, SIZE = 62;
export function AddButton({ label, onClick }) {
  const still = useReducedMotion(), on = !!label, last = useRef(label);
  if (label) last.current = label;
  const p = useMotionValue(on ? 1 : 0);
  useEffect(() => { if (still) { p.jump(on ? 1 : 0); return; } const a = animate(p, on ? 1 : 0, { type: 'spring', stiffness: 380, damping: on ? 30 : 38 }); return () => a.stop(); }, [on, still]);
  const width = useTransform(p, v => Math.max(0, v * (SIZE + GAP)));
  const scale = useTransform(width, v => Math.max(0, (v - GAP) / SIZE));
  const rotate = useTransform(p, v => (v - 1) * 90);
  return <motion.div className="plus-slot" style={{ width }} inert={!on}>
    <motion.div className="plus-grow" style={{ scale }}>
      <motion.button type="button" className="glass plus" aria-label={last.current} onClick={onClick} whileTap={{ scale: 0.9 }}><motion.span style={{ rotate }}><Plus aria-hidden="true" /></motion.span></motion.button>
    </motion.div>
  </motion.div>;
}
