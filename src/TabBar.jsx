import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react';

// Нижня панель: дотик або свайп по ній. Лінза їде за пальцем, розділ відкривається, коли палець відпущено.
const lensSpring = { type: 'spring', stiffness: 420, damping: 34 };
export default function TabBar({ tabs, tab, go }) {
  const nav = useRef(null), refs = useRef({}), st = useRef({ down: false, moved: false, x0: 0, id: null });
  const still = useReducedMotion();
  const x = useMotionValue(0), w = useMotionValue(0);
  const [hover, setHover] = useState(null);      // розділ під пальцем під час свайпу
  const stretch = useSpring(useTransform(useVelocity(x), v => (still ? 1 : 1 + Math.min(Math.abs(v) / 2600, 0.3))), { stiffness: 500, damping: 30 });
  const squash = useTransform(stretch, v => 1 - (v - 1) * 0.45);

  const rect = id => { const b = refs.current[id]; return b && { l: b.offsetLeft, w: b.offsetWidth }; };
  const snap = (id, instant) => { const r = rect(id); if (!r) return; if (instant || still) { x.set(r.l); w.set(r.w); } else { animate(x, r.l, lensSpring); animate(w, r.w, lensSpring); } };
  const first = useRef(true);
  useLayoutEffect(() => { snap(tab, first.current); first.current = false; }, [tab]);
  useEffect(() => { const ro = new ResizeObserver(() => !st.current.down && snap(tab, true)); ro.observe(nav.current); return () => ro.disconnect(); }, [tab]);

  const local = e => e.clientX - nav.current.getBoundingClientRect().left;
  const idAt = px => tabs.map(([id]) => { const r = rect(id); return [id, Math.abs(px - (r.l + r.w / 2))]; }).sort((a, b) => a[1] - b[1])[0][0];
  const down = e => {
    if (!e.isPrimary || e.button) return;
    st.current = { down: true, moved: false, x0: e.clientX, id: idAt(local(e)) };
    try { nav.current.setPointerCapture(e.pointerId); } catch { /* палець уже прибрано */ }
  };
  const move = e => {
    const s = st.current;
    if (!s.down || !e.isPrimary || (!s.moved && Math.abs(e.clientX - s.x0) < 6)) return;
    s.moved = true; s.id = idAt(local(e)); setHover(s.id);
    x.stop(); x.set(Math.min(Math.max(local(e) - w.get() / 2, 4), nav.current.offsetWidth - w.get() - 4));
  };
  const up = e => {
    const s = st.current; if (!s.down || !e.isPrimary) return;
    s.down = false; setHover(null);
    if (e.type === 'pointercancel') return snap(tab);
    snap(s.id);
    if (!(s.moved && s.id === tab)) go(s.id);      // повернулися на той самий розділ — нічого не робимо
  };
  return (
    <nav ref={nav} className="glass tabs" aria-label="Розділи" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <motion.div className="lens-box" style={{ x, width: w, scaleX: stretch, scaleY: squash }} aria-hidden="true"><motion.div className={'lens' + (hover ? ' drag' : '')} animate={{ scale: hover ? 1.1 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }} /></motion.div>
      {tabs.map(([k, t, I]) => (
        // клік із клавіатури чи VoiceOver приходить без вказівника (detail 0)
        <button type="button" key={k} ref={n => { refs.current[k] = n; }} className={(hover || tab) === k ? 'lit' : ''} aria-current={k === tab ? 'page' : undefined} onClick={e => { if (!e.detail) go(k); }}>
          <I aria-hidden="true" /><span>{t}</span>
        </button>
      ))}
    </nav>
  );
}
