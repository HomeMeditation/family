import { useId } from 'react';
// Кіт-нічник: спить клубочком і світиться кольором спільного настрою (--glow).
// pose — поза котика на головній (див. cat-life.js), переходи між позами у styles.css. party — святковий ковпачок.
// hungry — прокинувся, дивиться сумними очима й лежить біля порожньої миски.
export default function CatLamp({ className = '', hungry, pose, party }) {
  const i = useId().replace(/[^\w]/g, '');
  return (
    <svg className={'lamp ' + className} viewBox={hungry ? '-62 0 382 230' : '0 0 320 230'} data-pose={pose} aria-hidden="true">
      <defs>
        <radialGradient id={i + 'g'}><stop offset="0" stopColor="var(--glow)" stopOpacity=".85" /><stop offset=".55" stopColor="var(--glow)" stopOpacity=".26" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></radialGradient>
        <radialGradient id={i + 'b'} cx=".4" cy=".2" r=".95"><stop offset="0" stopColor="#fff6ea" /><stop offset=".5" stopColor="#fbdcc4" /><stop offset="1" stopColor="#e2a48c" /></radialGradient>
        <radialGradient id={i + 'h'} cx=".45" cy=".25" r=".9"><stop offset="0" stopColor="#fffaf2" /><stop offset=".6" stopColor="#fde4cf" /><stop offset="1" stopColor="#ecb59c" /></radialGradient>
        <linearGradient id={i + 't'} x1="0" x2="1"><stop offset="0" stopColor="#fbe0ca" /><stop offset="1" stopColor="#e5a98f" /></linearGradient>
        <radialGradient id={i + 'w'}><stop offset="0" stopColor="var(--glow)" stopOpacity=".75" /><stop offset="1" stopColor="var(--glow)" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse className="lamp-glow" cx="165" cy="122" rx="158" ry="108" fill={`url(#${i}g)`} />
      <ellipse cx="166" cy="205" rx="112" ry="10" fill="#3a2620" opacity=".2" />
      <g className="lamp-pet"><g className="lamp-body">
        <path d="M70 178C66 108 118 64 180 64c62 0 98 46 96 102-1 28-18 40-46 40H108c-24 0-37-8-38-28Z" fill={`url(#${i}b)`} />
        <ellipse cx="196" cy="176" rx="76" ry="34" fill={`url(#${i}w)`} />
        <path className="lamp-tail" d="M262 172c4 28-22 34-52 34h-62c-16 0-18-20-2-21 34-2 70 4 92-14 10-9 23-9 24 1Z" fill={`url(#${i}t)`} />
        <g className="lamp-head">
        {[['l', 'M60 128c-3-20-1-36 4-43 3-4 8-3 12 1l24 23', 'M67 112c-1-8 0-14 2-17l13 13Z'], ['r', 'M152 124c6-18 7-33 4-41-2-5-7-5-12-1l-27 24', 'M146 109c2-7 3-12 2-16l-15 12Z']].map(([k, ear, inner]) => <g key={k} className={'lamp-ear ' + k}><path d={ear} fill="#f6c9b0" stroke="#f6c9b0" strokeWidth="6" strokeLinejoin="round" /><path d={inner} fill="#e79a86" opacity=".75" /></g>)}
        <path d="M106 100c33 0 56 20 56 50 0 32-24 52-56 52s-57-20-57-52c0-30 24-50 57-50Z" fill={`url(#${i}h)`} />
        <g fill="none" stroke="#7b5145" strokeWidth="3.4" strokeLinecap="round">{hungry ? <><path d="M72 137c5-1 10-4 13-8M138 137c-5-1-10-4-13-8" strokeWidth="2.8" /><path d="M98 178c3-5 11-5 14 0" strokeWidth="2.6" /></> : <><path className="lid l" d="M74 152c4 6 13 6 17 0" /><path className="lid r" d="M119 152c4 6 13 6 17 0" /><path className="lips" d="M105 170c-2 5-8 6-11 3M105 170c2 5 8 6 11 3" strokeWidth="2.6" /></>}</g>
        {(hungry || pose !== undefined) && <>{[82, 128].map(x => <g key={x} className={hungry ? undefined : 'eye ' + (x < 100 ? 'l' : 'r')}><circle cx={x} cy="151" r="8.500" fill="#5a382f" /><circle cx={x - 2.5} cy="147.500" r="3" fill="#fff" /><circle cx={x + 3} cy="154" r="1.500" fill="#fff" opacity=".8" /></g>)}</>}
        {pose !== undefined && <g className="yawn"><ellipse cx="105" cy="181" rx="10" ry="11.500" fill="#7b4038" /><path d="M97.500 186c3-5 12-5 15 0-1 4-4 6.500-7.500 6.500s-6.500-2.500-7.500-6.500Z" fill="#ee9585" /></g>}
        <path d="M100 163h10c2 0 2 2 1 3l-4 4c-1 1-3 1-4 0l-4-4c-1-1-1-3 1-3Z" fill="#d97e70" />
        <g className="blush"><ellipse cx="68" cy="168" rx="9" ry="5.500" fill="#f0a08d" opacity=".45" /><ellipse cx="143" cy="168" rx="9" ry="5.500" fill="#f0a08d" opacity=".45" /></g>
        {party && <g transform="rotate(-6 106 104)"><path d="M88 105 104 57q2-4 4 0l16 48c-9 6-27 6-36 0Z" fill="#a9cbbd" />{[[106, 72, 2.6], [99, 86, 3], [111, 89, 3], [95, 101, 2.8], [106, 102, 3], [118, 101, 2.8]].map(([x, y, r]) => <circle key={x + y} cx={x} cy={y} r={r} fill="#fffaf2" />)}<circle cx="106" cy="55" r="7" fill="#ffc98f" /></g>}
        </g>
      </g></g>
      {pose !== undefined && <g className="dream">
        <circle className="puff a" cx="84" cy="74" r="4" /><circle className="puff b" cx="72" cy="61" r="6" />
        <g className="cloud"><path d="M18 52a15 15 0 0 1-1-30 21 21 0 0 1 38-7 17 17 0 0 1 13 37Z" />
          <g className="fish"><path d="M25 34c5-10 17-10 23-2l9-7q-3 9 0 18l-9-7c-6 8-18 8-23-2Z" fill="#7fabb8" /><circle cx="32" cy="32" r="1.800" fill="#fffaf2" /></g>
          <path className="heart" d="M42 47c-9-6-14-10-14-16 0-8 10-10 14-2 4-8 14-6 14 2 0 6-5 10-14 16Z" fill="#ee9585" />
          <g className="yarn" fill="none" stroke="#fffaf2" strokeWidth="1.800" strokeLinecap="round"><path d="M50 43q6 5 12 1" stroke="#b3a0d6" strokeWidth="2.400" /><circle cx="42" cy="34" r="11.500" fill="#b3a0d6" stroke="none" /><path d="M33 31q9-7 18-1M33 37q9-7 19-1M38 43q6-5 12-3" /></g>
        </g>
      </g>}
      {hungry && <g><ellipse cx="-4" cy="207" rx="50" ry="6" fill="#3a2620" opacity=".18" /><path d="M-44 180h80l9 22c1 3-1 5-4 5h-90c-3 0-5-2-4-5Z" fill="#7fa39a" /><ellipse cx="-4" cy="180" rx="40" ry="9" fill="#9dbcb3" /><ellipse cx="-4" cy="181.500" rx="32" ry="6" fill="#5d7f77" /><path d="M-4 203c-6-4-9-7-9-10 0-5 7-6 9-1 2-5 9-4 9 1 0 3-3 6-9 10Z" fill="#fdf3e6" opacity=".85" /></g>}
    </svg>
  );
}
