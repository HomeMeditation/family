import { useEffect, useRef, useState } from 'react';
import { animate, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'motion/react';

// Спільний рух нижньої панелі й перемикачів: дотик або свайп уздовж них.
// Позначка їде за пальцем, а вибір спрацьовує, коли палець відпущено.
const settle = { type: 'spring', stiffness: 420, damping: 34 }, follow = { type: 'spring', stiffness: 1400, damping: 75 };
export function useSlide({ ids, value, pick, pad, max = 0.3 }) {
  const box = useRef(null), st = useRef({ down: false, moved: false, x0: 0, id: null });
  const still = useReducedMotion(), n = ids.length, index = ids.indexOf(value);
  // Місце позначки — номер пункту, а не пікселі: коли ширина змінюється, позначка їде разом із нею
  const at = useMotionValue(Math.max(index, 0)), x = useTransform(at, v => v * 100 + '%');
  // Біля краю позначка тягнеться всередину, а не за край
  const originX = useTransform(at, v => Math.min(Math.max(v / (n - 1), 0), 1));
  const scaleX = useSpring(useTransform(useVelocity(at), v => (still ? 1 : 1 + Math.min(Math.abs(v) / 40, max))), { stiffness: 500, damping: 30 });
  const scaleY = useTransform(scaleX, v => 1 - (v - 1) * 0.45);
  const [hover, setHover] = useState(null);      // пункт під пальцем під час свайпу

  const was = useRef(index);
  const snap = i => { if (i < 0) return; still || was.current < 0 ? at.jump(i) : animate(at, i, settle); was.current = i; };
  useEffect(() => { snap(index); if (index < 0) was.current = -1; }, [index]);

  // Пункт під пальцем, рахуючи від нуля: середина першого — 0, другого — 1
  const under = e => { const r = box.current.getBoundingClientRect(); return Math.min(Math.max((e.clientX - r.left - pad) / ((r.width - 2 * pad) / n) - 0.5, 0), n - 1); };
  const down = e => {
    if (!e.isPrimary || e.button) return;
    st.current = { down: true, moved: false, x0: e.clientX, id: ids[Math.round(under(e))] };
    try { box.current.setPointerCapture(e.pointerId); } catch { /* палець уже прибрано */ }
  };
  const move = e => {
    const s = st.current;
    if (!s.down || !e.isPrimary || (!s.moved && Math.abs(e.clientX - s.x0) < 6)) return;
    const u = under(e); s.moved = true; s.id = ids[Math.round(u)]; setHover(s.id);
    still || was.current < 0 ? at.jump(u) : animate(at, u, follow); was.current = u;
  };
  const up = e => {
    const s = st.current; if (!s.down || !e.isPrimary) return;
    s.down = false; setHover(null);
    if (e.type === 'pointercancel') return snap(index);
    snap(ids.indexOf(s.id));
    if (!(s.moved && s.id === value)) pick(s.id);      // повернулися на той самий пункт — нічого не робимо
  };
  return { hover, lit: hover ?? value, style: { x, originX, width: 100 / n + '%', scaleX, scaleY },
    bind: { ref: box, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up },
    // клік із клавіатури чи VoiceOver приходить без вказівника (detail 0)
    click: id => e => { if (!e.detail) pick(id); } };
}
