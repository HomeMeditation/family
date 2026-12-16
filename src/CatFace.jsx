import { useId } from 'react';
// Той самий котик-нічник, лише мордочка: 1 важко, 2 сумно, 3 так собі, 4 добре, 5 чудово.
// Настрій видно з вух, очей і рота, а не лише з кольору кружка.
const INK = '#6b4438', line = { fill: 'none', stroke: INK, strokeWidth: 4.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
const EAR = { up: ['M23 54 25 19q1-7 8-3l22 20Z', 'M30 44l1-16 11 10Z'], soft: ['M20 58 13 27q0-7 8-5l28 14Z', 'M25 48l-4-14 14 7Z'], flat: ['M22 66 5 47q-3-7 5-8l34-1Z', 'M24 56 14 46l14-1Z'] };
const both = x => <>{x}<g transform="matrix(-1 0 0 1 120 0)">{x}</g></>;
const eye = (r, y = 68) => both(<><ellipse cx="41" cy={y} rx={r} ry={r * 1.12} fill={INK} /><circle cx={41 - r * 0.3} cy={y - r * 0.4} r={r * 0.36} fill="#fff" /></>);
const FACE = {
  1: { ear: 'flat', body: <><g {...line}>{both(<path d="M33 60l12 7-12 7" />)}<path d="M47 94q3.500-5 7 0t6-1 6 1 7 0" strokeWidth="3.800" /></g></> },
  2: { ear: 'soft', body: <>{eye(8.5, 70)}<g {...line}>{both(<path d="M30 57q7-1 12-6" strokeWidth="3.600" />)}<path d="M52 96q8-8 16 0" strokeWidth="3.800" /></g><path d="M87 80c5 7 7 10 7 13a6.500 6.500 0 0 1-13 0c0-3 2-6 6-13Z" fill="#8fbcc8" /></> },
  3: { ear: 'soft', body: <>{[41, 79].map(x => <g key={x}><ellipse cx={x} cy="69" rx="7" ry="7.800" fill={INK} /><circle cx={x + 2.4} cy="66" r="2.600" fill="#fff" /></g>)}<path d="M52 93h16" {...line} strokeWidth="3.800" /></> },
  4: { ear: 'up', body: <>{eye(7)}<path d="M44 87q4 10 16 10t16-10" {...line} strokeWidth="4" /></> },
  5: { ear: 'up', body: <><g {...line}>{both(<path d="M32 70q9-13 18 0" />)}</g><path d="M48 86h24q0 16-12 16T48 86Z" fill={INK} /><path d="M53 97q7-6 14 0-3 5-7 5t-7-5Z" fill="#ee9585" /></> },
};
export default function CatFace({ mood, plain }) {
  const i = useId().replace(/[^\w]/g, ''), f = FACE[mood], ear = EAR[f.ear];
  return <svg className="cat-face" viewBox="0 0 120 120" aria-hidden="true">
    <defs><radialGradient id={i} cx=".42" cy=".22" r=".9"><stop offset="0" stopColor="#fffaf2" /><stop offset=".55" stopColor="#fde2cc" /><stop offset="1" stopColor="#eaae94" /></radialGradient></defs>
    {!plain && <circle cx="60" cy="62" r="58" fill={`var(--m${mood})`} opacity=".5" />}
    {both(<><path d={ear[0]} fill="#f4c0a5" stroke="#f4c0a5" strokeWidth="5" strokeLinejoin="round" /><path d={ear[1]} fill="#e48f7b" stroke="#e48f7b" strokeWidth="2" strokeLinejoin="round" /></>)}
    <ellipse cx="60" cy="73" rx="46" ry="37" fill={`url(#${i})`} />
    {both(<ellipse cx="27" cy="84" rx="7.500" ry="4.600" fill="#f0917d" opacity={mood > 3 ? 0.6 : 0.32} />)}
    <path d="M55 78h10q3 0 1 3l-4 4q-2 1.500-4 0l-4-4q-2-3 1-3Z" fill="#d57567" />
    {f.body}
  </svg>;
}
