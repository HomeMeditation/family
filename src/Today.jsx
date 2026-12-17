import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Cat, MessageCircle, Settings as Gear, ShoppingBasket, Sparkles, UtensilsCrossed } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Chips, Field, Group, Row, Sheet, toast } from './ui.jsx';
import { feed, lastFeed, dueCare } from './CatPage.jsx';
import { toggleTask } from './Tasks.jsx';
import { catName } from './us.js';
import { play } from './sound.js';
import { helloAct, live, timeOf } from './cat-life.js';
import { isBirthday } from '../server/prefs.js';
import Settings from './Settings.jsx';
import CatLamp from './CatLamp.jsx';
import CatFace from './CatFace.jsx';
import Assistant from './Assistant.jsx';
import { CalendarSheet, Soon, YearAgo } from './Dates.jsx';
import { QuestionCard, QuestionSheet } from './Question.jsx';

export const MOODS = [null, ['Важко'], ['Сумно'], ['Так собі'], ['Добре'], ['Чудово']];
export const NEEDS = [['hug', 'Обійми'], ['quiet', 'Тиша'], ['talk', 'Поговорити'], ['food', 'Щось смачне'], ['help', 'Допомога']];
export const moodId = (d, w) => `mood-${d}-${w}`;

const HOME = [['Вдома тихо', 5], ['Сьогодні потрібні обійми', 1], ['Вдома трохи хмарно', 2], ['Вдома хочеться чаю', 3], ['Вдома тепло', 4], ['Вдома сонячно', 5]];

// Котик переважно спить, а зрідка ворушиться (cat-life.js). Коли відкрити застосунок або повернутися за хвилину й пізніше, він гляне на вас,
// а коли справи на сьогодні зроблено — зрадіє. Живе, лише поки його видно, тож радість дочекається, доки до нього прогорнуть.
// Його можна погладити: муркоче й мружиться. Поки муркоче, новий дотик звуків не накладає.
let greet = true, leftAt = 0, cheered = false;
function PetCat({ done, party }) {
  const [purr, setPurr] = useState(false), [pose, setPose] = useState(''), [shown, setShown] = useState(!document.hidden), [seen, setSeen] = useState(false), t = useRef(), el = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  useEffect(() => {
    const on = () => { if (document.hidden) leftAt = Date.now(); else if (leftAt && Date.now() - leftAt > 60000) greet = true; setShown(!document.hidden); };
    const io = new IntersectionObserver(x => setSeen(x.at(-1).isIntersecting), { threshold: 0.6 });
    io.observe(el.current); document.addEventListener('visibilitychange', on);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', on); };
  }, []);
  useEffect(() => {
    if (!done) cheered = false;
    if (purr || !shown || !seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const joy = done && !cheered;
    return live(setPose, { first: joy ? 'joy' : greet ? helloAct(timeOf(new Date().getHours())) : '', onFirst: () => { greet = false; if (joy) cheered = true; } });
  }, [purr, shown, seen, done]);
  const pet = () => { if (purr) return; greet = false; play('purr'); setPurr(true); t.current = setTimeout(() => setPurr(false), 1920); };
  return <button type="button" ref={el} className={'pet' + (purr ? ' purr' : '')} aria-label="Погладити котика" onClick={pet}><CatLamp pose={purr ? 'happy' : pose} party={party} /></button>;
}

export default function Today({ go }) {
  const [sheet, setSheet] = useState(null);
  const me = S.getMe(), you = S.other(me), today = S.iso(), h = new Date().getHours();
  const mine = S.get(moodId(today, me)), yours = S.get(moodId(today, you));
  const tasks = S.dueToday().sort(S.byWhen);
  const ideas = S.list('task').filter(t => !t.done && t.kind === 'us');
  const shop = S.list('shop').filter(x => !x.done), photo = S.get('cat-photo');
  const fed = lastFeed(), care = S.hasPet() ? dueCare(7) : [];
  const levels = [mine, yours].filter(Boolean).map(m => m.level), avg = levels.length ? Math.round(levels.reduce((a, b) => a + b) / levels.length) : 0;
  const tired = levels.length === 2 && Math.max(...levels) <= 2;
  const setMood = level => S.put('mood', { level, date: today, who: me }, moodId(today, me));
  return <>
    <header className="top">
      <div><p className="over">{new Date().toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{hello(h)}</h1></div>
      <button type="button" className="glass tool" aria-label="Налаштування" onClick={() => setSheet('set')}><Gear /></button>
    </header>
    <div className={'scene g' + avg}><PetCat done={S.dayDone()} party={S.list('date').some(r => isBirthday(r) && S.isOn(r, today))} /><p>{HOME[avg][0]}</p><button type="button" className="ask" onClick={() => setSheet('ai')}><MessageCircle aria-hidden="true" />Запитати котика</button></div>

    <section className="card moods" aria-label="Наш настрій">
      <div className="card-head"><h2>Наш настрій</h2><button type="button" className="link" onClick={() => setSheet('cal')}><CalendarDays aria-hidden="true" />Календар</button></div>
      <div className="rings"><Ring name={S.nameOf(me)} m={mine} empty="Як ти?" /><Ring name={S.nameOf(you)} m={yours} empty="Ще мовчить" /></div>
      <div className="faces" role="group" aria-label="Мій настрій">
        {MOODS.map((m, i) => m && <button type="button" key={i} aria-pressed={mine?.level === i} onClick={() => setMood(i)}><CatFace mood={i} /><span>{m[0]}</span></button>)}
      </div>
      {mine && <Btn kind="wide soft" onClick={() => setSheet('need')}>{needName(mine) ? `Мені треба: ${needName(mine)}` : 'Що мені зараз треба?'}</Btn>}
    </section>

    <QuestionCard onOpen={() => setSheet('ask')} />
    <Soon onOpen={() => setSheet('cal')} />
    <YearAgo onOpen={day => setSheet('cal ' + day)} />

    <div className="bento">
      {S.hasPet() && <section className={'card cat-card' + (photo ? ' has-photo' : '')}>
        <button type="button" className="cat-open" onClick={() => go('cat')} aria-label={`${S.home().cat}: відкрити`}>{photo ? <img src={photo.src} alt="" /> : <span className="cat-ph"><Cat aria-hidden="true" /></span>}</button>
        <h2>{S.home().cat}</h2>
        <p>{fed ? `Їжа о ${S.time(fed.at)}, ${S.nameOf(fed.by)}` : 'Миска ще порожня'}</p>
        <Btn kind="main small" onClick={feed}>Погодовано</Btn>
      </section>}
      <button type="button" className="card tile sage" onClick={() => go('food', 'shop')}><ShoppingBasket aria-hidden="true" /><b>{shop.length || 'Порожньо'}</b><span>у списку покупок</span></button>
      <button type="button" className="card tile peach" onClick={() => go('tasks', 'us')}><Sparkles aria-hidden="true" /><b className="idea">{ideas[0]?.title || 'Придумати щось'}</b><span>для нас двох</span></button>
    </div>

    <Group title="На сьогодні">
      <AnimatePresence initial={false}>
        {tasks.map(t => <Row key={t.id} title={t.title} sub={<>{[t.kind === 'us' && catName(t.cat), t.who !== 'both' && S.nameOf(t.who), S.daysTo(t.date) === 0 && t.time && `О ${t.time}`].filter(Boolean).join(' · ')}{S.daysTo(t.date) < 0 && <em className="late">{t.who !== 'both' && ' · '}{S.dateLabel(t.date)}</em>}</>}
          lead={<CheckBtn label={t.title} on={false} onClick={() => toggleTask(t)} />} onClick={() => go('tasks', t.kind)} />)}
      </AnimatePresence>
      {care.map(c => <Row key={c.id} icon={<Cat />} title={c.title} sub={S.dateLabel(c.next)} chevron onClick={() => go('cat')} />)}
      {!tasks.length && <Row title="Справ немає" sub="Можна просто побути разом" chevron onClick={() => go('tasks', 'home')} />}
      {tired && <Row icon={<UtensilsCrossed />} title="Обом сьогодні непросто" sub="Хай вечеря буде легкою" chevron onClick={() => go('food', 'recipes')} />}
    </Group>

    <Assistant open={sheet === 'ai'} onClose={() => setSheet(null)} />
    <Settings open={sheet === 'set'} onClose={() => setSheet(null)} />
    <QuestionSheet open={sheet === 'ask'} onClose={() => setSheet(null)} />
    <CalendarSheet open={!!sheet?.startsWith('cal')} day={sheet?.slice(4)} onClose={() => setSheet(null)} />
    <Sheet open={sheet === 'need'} title="Що тобі треба?" onClose={() => setSheet(null)}>{mine && <Need m={mine} />}</Sheet>
  </>;
}

const needName = m => NEEDS.find(n => n[0] === m?.need)?.[1].toLowerCase();
// Кільце заповнюється від «важко» (1/5) до «чудово» (5/5). Слово поруч повторює те саме, тож колір не єдина підказка.
function Ring({ name, m, empty }) {
  const len = 2 * Math.PI * 44;
  return <div className="ring">
    <div className="ring-box"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" />
      {m && <motion.circle cx="50" cy="50" r="44" className={'s' + m.level} strokeDasharray={len} initial={{ strokeDashoffset: len }} animate={{ strokeDashoffset: len * (1 - m.level / 5) }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />}</svg>
      {m ? <motion.div key={m.level} className="ring-cat" initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}><CatFace mood={m.level} plain /></motion.div> : <i />}</div>
    <b>{name}</b><span>{m ? MOODS[m.level][0] : empty}</span>
    {m && (m.need || m.note) && <small>{[needName(m) && `Треба: ${needName(m)}`, m.note].filter(Boolean).join('. ')}</small>}
  </div>;
}
const Need = ({ m }) => <>
  <Chips label="Що тобі треба" value={m.need} options={NEEDS} onChange={need => S.patch(m.id, { need })} />
  <div className="list form"><Field label="Кілька слів, якщо хочеться" area rows={3} maxLength={300} defaultValue={m.note} onChange={e => S.patch(m.id, { note: e.target.value })} /></div>
</>;

// Просте привітання, як між своїми
const hello = h => (h < 5 ? 'Ще не спиш?' : h < 11 ? 'Як спалося?' : h < 18 ? 'Привіт' : 'Як минув день?');
