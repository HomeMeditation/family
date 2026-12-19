import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MessageCircleHeart } from 'lucide-react';
import * as S from './store.js';
import * as Q from './questions.js';
import { Btn, Field, Group, Row, Sheet, spring } from './ui.jsx';
import { tr } from './i18n.js';

// Картка на «Сьогодні». Після своєї відповіді згортається в рядок.
export function QuestionCard({ onOpen }) {
  const day = S.iso(), me = S.getMe(), you = S.other(me), mine = Q.answer(day, me), yours = Q.answer(day, you), q = Q.say(Q.question(day));
  if (mine) return <div className="list soon"><Row icon={<MessageCircleHeart />} title={q} sub={yours ? tr('Обидві відповіді вже тут') : tr`Твоя відповідь є, ${S.nameOf(you)} ще думає`} chevron onClick={onOpen} /></div>;
  return <section className="card ask-card" aria-label={tr('Питання дня')}>
    <small>{tr('Питання дня')}</small><h2>{q}</h2>
    {yours && <p>{tr`${S.nameOf(you)}: відповідь уже є. Побачиш її після своєї.`}</p>}
    <Btn kind="main wide" onClick={onOpen}>{tr('Відповісти')}</Btn>
  </section>;
}

export function QuestionSheet({ open, onClose }) { return <Sheet open={open} title={tr('Питання дня')} onClose={onClose} {...useAnswer(open)} />; }
function useAnswer(open) {
  const day = S.iso(), me = S.getMe(), you = S.other(me), mine = Q.answer(day, me), yours = Q.answer(day, you), still = useReducedMotion();
  const [text, setText] = useState(null), [was, setWas] = useState(open);
  if (was !== open) { setWas(open); if (open) setText(mine ? null : ''); }        // нове відкриття
  const write = text !== null;
  const item = (w, t, i) => <motion.div key={w} className="answer" initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.12 }}><b>{S.nameOf(w)}</b><p className={t ? '' : 'none'}>{t || tr('Ще думає')}</p></motion.div>;
  return {
    onSave: write ? () => { Q.reply(day, me, text); setText(null); } : undefined, canSave: write && !!text.trim(),
    children: <>
      <p className="ask-big">{Q.say(Q.question(day))}</p>
      {write ? <>
        <div className="list form"><Field label={tr('Твоя відповідь')} area rows={4} maxLength={600} value={text} onChange={e => setText(e.target.value)} /></div>
        {!mine && <p className="foot">{yours ? tr`${S.nameOf(you)}: відповідь відкриється, щойно збережеш свою.` : tr`Твою відповідь ${S.nameOf(you)} побачить після своєї.`}</p>}
      </> : <>
        {item(me, mine?.text, 0)}{item(you, yours?.text, 1)}
        <Btn kind="wide gap-top" onClick={() => setText(mine?.text || '')}>{tr('Змінити мою відповідь')}</Btn>
      </>}
    </>,
  };
}

// У календарі: відповіді вибраного дня
export function DayAnswers({ day }) {
  const list = S.pair().map(w => [w, Q.answer(day, w)]); if (!list.some(x => x[1])) return null;
  const open = Q.open(day);
  return <Group title={tr('Питання дня')}><Row className="ask-row" title={Q.say(Q.question(day))} />{list.map(([w, a]) => <Row key={w} className="ask-row" title={S.nameOf(w)} sub={!a ? tr('Без відповіді') : open || w === S.getMe() ? a.text : tr('Побачиш після своєї відповіді')} />)}</Group>;
}
