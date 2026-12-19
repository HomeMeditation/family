import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import { saveImage } from './image.js';
import { tr } from './i18n.js';

// Перегляд зображення на весь екран, як у «Фото»: щипок і подвійний дотик збільшують,
// палець рухає збільшене, змах угору чи вниз закриває.
const MAX = 5, TAP = 2.5, soft = { type: 'spring', stiffness: 360, damping: 36 };
const lim = (v, m) => Math.min(Math.max(v, -m), m);
const pull = (v, m) => { const c = lim(v, m); return c + (v - c) * 0.35; };      // за краєм тягнеться туго

let show = () => {};
export const view = (el, opts = {}) => show({ el, src: el.currentSrc || el.src, alt: el.alt, ...opts, id: Date.now() });
export function Viewer() { const [v, set] = useState(null); show = set; return v && createPortal(<View key={v.id} {...v} onGone={() => set(null)} />, document.body); }

function View({ el, src, alt, save, onGone }) {
  const still = useReducedMotion(), box = useRef(null), closing = useRef(false), big = useRef(false), [zoomed, setZoomed] = useState(false);
  const [win, setWin] = useState({ w: innerWidth, h: innerHeight });
  const ratio = (el.naturalWidth || 1) / (el.naturalHeight || 1), w = Math.min(win.w, win.h * ratio), h = w / ratio;
  const x = useMotionValue(0), y = useMotionValue(0), s = useMotionValue(1), back = useMotionValue(0);
  const to = (nx, ny, ns, o = soft) => { if (still) { x.jump(nx); y.jump(ny); s.jump(ns); return Promise.resolve(); } return Promise.all([animate(x, nx, o), animate(y, ny, o), animate(s, ns, o)]); };
  const stop = () => { x.stop(); y.stop(); s.stop(); };
  const edge = (k, W = w, H = h) => [Math.max(0, (W * k - win.w) / 2), Math.max(0, (H * k - win.h) / 2)];
  const mark = k => { big.current = k > 1.01; setZoomed(big.current); };
  const settle = (nx, ny, k) => { k = Math.min(Math.max(k, 1), MAX); const [mx, my] = edge(k); mark(k); to(lim(nx, mx), lim(ny, my), k); if (!still) animate(back, 1, { duration: 0.2 }); else back.jump(1); };
  // Збільшити так, щоб точка під пальцем лишилася на місці
  const at = (px, py, k) => { const cx = px - win.w / 2, cy = py - win.h / 2, r = k / s.get(); settle(cx - (cx - x.get()) * r, cy - (cy - y.get()) * r, k); };
  const flip = (px = win.w / 2, py = win.h / 2) => (big.current ? settle(0, 0, 1) : at(px, py, TAP));

  // Виростає з мініатюри й повертається в неї
  const thumb = () => { const r = el.isConnected && el.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < win.h ? [r.left + r.width / 2 - win.w / 2, r.top + r.height / 2 - win.h / 2, r.width / w] : null; };
  const close = async () => {
    if (closing.current) return; closing.current = true;
    const t = thumb(), gone = animate(back, 0, { duration: still ? 0 : 0.24 });
    await Promise.race([Promise.all([gone, t ? to(...t, { type: 'spring', stiffness: 420, damping: 42 }) : to(x.get(), y.get() + (y.get() < 0 ? -1 : 1) * win.h, s.get(), { duration: 0.24 })]), new Promise(r => setTimeout(r, 420))]);
    onGone();
  };
  const now = useRef({}); now.current = { close, flip, at, settle };
  useEffect(() => {
    const t = !still && thumb(); if (t) { x.jump(t[0]); y.jump(t[1]); s.jump(t[2]); }
    settle(0, 0, 1);
    const prev = document.activeElement, root = document.documentElement, had = root.classList.contains('locked');
    prev?.blur?.(); box.current.focus({ preventScroll: true }); root.classList.add('locked');
    // Шторка під нами теж слухає клавіші, тож перехоплюємо їх раніше
    const key = e => {
      e.stopPropagation();
      if (e.key === 'Escape') now.current.close();
      else if (e.key === '+' || e.key === '=' || e.key === '-') now.current.at(innerWidth / 2, innerHeight / 2, s.get() * (e.key === '-' ? 1 / 1.5 : 1.5));
      else if (e.key === 'Tab') { const f = [...box.current.querySelectorAll('button')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 + (i < 0) : 1)) % f.length].focus(); }
    };
    const size = () => setWin({ w: innerWidth, h: innerHeight });
    const wheel = e => { e.preventDefault(); stop(); if (e.ctrlKey || !big.current) now.current.at(e.clientX, e.clientY, s.get() * Math.exp(-e.deltaY / 180)); else now.current.settle(x.get() - e.deltaX, y.get() - e.deltaY, s.get()); };
    const node = box.current;
    window.addEventListener('keydown', key, true); addEventListener('resize', size); node.addEventListener('wheel', wheel, { passive: false });
    return () => { window.removeEventListener('keydown', key, true); removeEventListener('resize', size); node.removeEventListener('wheel', wheel); if (!had) root.classList.remove('locked'); prev?.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(() => { if (!closing.current) settle(0, 0, 1); }, [win]);

  const pts = useRef(new Map()), g = useRef(null), tap = useRef(null);
  const grip = keep => { const p = [...pts.current.values()], a = p[0], b = p[1]; g.current = { ...keep, n: p.length, x: x.get(), y: y.get(), s: s.get(), mx: b ? (a.x + b.x) / 2 : a.x, my: b ? (a.y + b.y) / 2 : a.y, d: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }; };
  const down = e => {
    if (closing.current || e.button || e.target.closest('button') || pts.current.size > 1) return;
    try { box.current.setPointerCapture(e.pointerId); } catch { /* палець уже прибрано */ }
    stop(); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    grip(pts.current.size === 1 ? { t: e.timeStamp, x0: e.clientX, y0: e.clientY, far: false, pinched: false } : { ...g.current, pinched: true });
  };
  const move = e => {
    if (!pts.current.has(e.pointerId) || closing.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const q = g.current, [a, b] = [...pts.current.values()];
    if (b) {
      const raw = q.s * Math.hypot(a.x - b.x, a.y - b.y) / (q.d || 1), k = raw < 1 ? 1 - (1 - raw) * 0.5 : raw > MAX ? MAX + (raw - MAX) * 0.3 : raw;
      const cx = q.mx - win.w / 2, cy = q.my - win.h / 2, r = k / q.s;
      s.set(k); x.set((a.x + b.x) / 2 - win.w / 2 - (cx - q.x) * r); y.set((a.y + b.y) / 2 - win.h / 2 - (cy - q.y) * r); return;
    }
    if (Math.hypot(a.x - q.x0, a.y - q.y0) > 8) q.far = true;
    if (!q.far) return;
    const dx = a.x - q.mx, dy = a.y - q.my;
    if (q.s > 1.01) { const [mx, my] = edge(q.s); x.set(pull(q.x + dx, mx)); y.set(pull(q.y + dy, my)); }
    else if (!q.pinched) { x.set(q.x + dx * 0.5); y.set(q.y + dy); back.set(Math.max(0.25, 1 - Math.abs(dy) / 420)); }
  };
  const up = e => {
    if (!pts.current.delete(e.pointerId) || closing.current) return;
    if (pts.current.size) return grip(g.current);
    const q = g.current, vx = x.getVelocity(), vy = y.getVelocity(), k = s.get();
    if (e.type === 'pointerup' && !q.far && !q.pinched && e.timeStamp - q.t < 280) {
      const l = tap.current; tap.current = null;
      if (l && e.timeStamp - l.t < 320 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 36) return flip(e.clientX, e.clientY);
      tap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY }; return settle(x.get(), y.get(), k);
    }
    if (k > 1.01) return k > MAX ? at(win.w / 2, win.h / 2, MAX) : settle(x.get() + vx * 0.18, y.get() + vy * 0.18, k);
    if (!q.pinched && e.type === 'pointerup' && (Math.abs(y.get()) > 110 || (Math.abs(vy) > 700 && Math.abs(y.get()) > 24))) return close();
    settle(0, 0, 1);
  };
  return <div ref={box} className="viewer" role="dialog" aria-modal="true" aria-label={alt} tabIndex={-1} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <motion.div className="viewer-back" style={{ opacity: back }} />
    <motion.img src={src} alt={alt} draggable={false} style={{ width: w, height: h, left: (win.w - w) / 2, top: (win.h - h) / 2, x, y, scale: s }} />
    <motion.div className="viewer-bar" style={{ opacity: back }}>
      <button type="button" aria-label={tr('Закрити')} onClick={close}><X /></button><span />
      <button type="button" aria-label={zoomed ? tr('Зменшити') : tr('Збільшити')} onClick={() => flip()}>{zoomed ? <ZoomOut /> : <ZoomIn />}</button>
      {save && <button type="button" aria-label={tr('Зберегти зображення')} onClick={() => saveImage(src)}><Download /></button>}
    </motion.div>
  </div>;
}
