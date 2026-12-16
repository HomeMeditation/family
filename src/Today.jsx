import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Angry, CalendarDays, Cat, Frown, Laugh, Meh, MessageCircle, Settings as Gear, ShoppingBasket, Smile, Sparkles, UtensilsCrossed } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Chips, Field, Group, Row, Sheet, toast } from './ui.jsx';
import { feed, lastFeed, dueCare } from './CatPage.jsx';
import { toggleTask } from './Tasks.jsx';
import Settings from './Settings.jsx';
import CatLamp from './CatLamp.jsx';
import Assistant from './Assistant.jsx';

export const MOODS = [null, ['Важко', Angry], ['Сумно', Frown], ['Так собі', Meh], ['Добре', Smile], ['Чудово', Laugh]];
export const NEEDS = [['hug', 'Обійми'], ['quiet', 'Тиша'], ['talk', 'Поговорити'], ['food', 'Щось смачне'], ['walk', 'Прогулянка'], ['help', 'Допомога']];
const moodId = (d, w) => `mood-${d}-${w}`;

const HOME = [['Вдома тихо', 5], ['Сьогодні потрібні обійми', 1], ['Вдома трохи хмарно', 2], ['Вдома хочеться чаю', 3], ['Вдома тепло', 4], ['Вдома сонячно', 5]];

export default function Today({ go }) {
  const [sheet, setSheet] = useState(null);
  const me = S.getMe(), you = S.other(me), today = S.iso(), h = new Date().getHours();
  const mine = S.get(moodId(today, me)), yours = S.get(moodId(today, you));
  const tasks = S.list('task').filter(t => !t.done && t.date && S.daysTo(t.date) <= 0).sort((a, b) => a.date.localeCompare(b.date));
  const ideas = S.list('task').filter(t => !t.done && t.kind === 'us');
  const shop = S.list('shop').filter(x => !x.done), photo = S.get('cat-photo');
  const fed = lastFeed(), care = dueCare(7);
  const levels = [mine, yours].filter(Boolean).map(m => m.level), avg = levels.length ? Math.round(levels.reduce((a, b) => a + b) / levels.length) : 0;
  const tired = levels.length === 2 && Math.max(...levels) <= 2;
  const setMood = level => S.put('mood', { level, date: today, who: me }, moodId(today, me));
  return <>
    <header className="top">
      <div><p className="over">{new Date().toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{h < 5 ? 'Доброї\u00a0ночі' : h < 12 ? 'Доброго\u00a0ранку' : h < 18 ? 'Добрий\u00a0день' : 'Добрий\u00a0вечір'}, {S.nameOf(me)}</h1></div>
      <button type="button" className="glass tool" aria-label="Налаштування" onClick={() => setSheet('set')}><Gear /></button>
    </header>
    <button type="button" className={'scene g' + avg} onClick={() => setSheet('ai')}><CatLamp /><p>{HOME[avg][0]}</p><span className="ask"><MessageCircle aria-hidden="true" />Запитати котика</span></button>

    <section className="card moods" aria-label="Наш настрій">
      <div className="card-head"><h2>Наш настрій</h2><button type="button" className="link" onClick={() => setSheet('cal')}><CalendarDays aria-hidden="true" />Місяць</button></div>
      <div className="rings"><Ring name={S.nameOf(me)} m={mine} empty="Як ти?" /><Ring name={S.nameOf(you)} m={yours} empty="Ще мовчить" /></div>
      <div className="faces" role="group" aria-label="Мій настрій">
        {MOODS.map((m, i) => { if (!m) return null; const I = m[1]; return <button type="button" key={i} className={'m' + i} aria-pressed={mine?.level === i} onClick={() => setMood(i)}><I aria-hidden="true" /><span>{m[0]}</span></button>; })}
      </div>
      {mine && <Btn kind="wide soft" onClick={() => setSheet('need')}>{mine.need ? `Мені треба: ${needName(mine)}` : 'Що мені зараз треба?'}</Btn>}
    </section>

    <div className="bento">
      <section className={'card cat-card' + (photo ? ' has-photo' : '')}>
        <button type="button" className="cat-open" onClick={() => go('cat')} aria-label={`${S.home().cat}: відкрити`}>{photo ? <img src={photo.src} alt="" /> : <span className="cat-ph"><Cat aria-hidden="true" /></span>}</button>
        <h2>{S.home().cat}</h2>
        <p>{fed ? `Їжа о ${S.time(fed.at)}, ${S.nameOf(fed.by)}` : 'Миска ще порожня'}</p>
        <Btn kind="main small" onClick={feed}>Погодовано</Btn>
      </section>
      <button type="button" className="card tile sage" onClick={() => go('food', 'shop')}><ShoppingBasket aria-hidden="true" /><b>{shop.length || 'Порожньо'}</b><span>у списку покупок</span></button>
      <button type="button" className="card tile peach" onClick={() => go('tasks', 'us')}><Sparkles aria-hidden="true" /><b className="idea">{ideas[0]?.title || 'Придумати щось'}</b><span>для нас двох</span></button>
    </div>

    <Group title="На сьогодні">
      <AnimatePresence initial={false}>
        {tasks.map(t => <Row key={t.id} title={t.title} sub={<>{t.who !== 'both' && S.nameOf(t.who)}{S.daysTo(t.date) < 0 && <em className="late">{t.who !== 'both' && ' · '}{S.dateLabel(t.date)}</em>}</>}
          lead={<CheckBtn label={t.title} on={false} onClick={() => toggleTask(t)} />} onClick={() => go('tasks', t.kind)} />)}
      </AnimatePresence>
      {care.map(c => <Row key={c.id} icon={<Cat />} title={c.title} sub={S.dateLabel(c.next)} chevron onClick={() => go('cat')} />)}
      {!tasks.length && <Row title="Справ немає" sub="Можна просто побути разом" chevron onClick={() => go('tasks', 'home')} />}
      {tired && <Row icon={<UtensilsCrossed />} title="Обом сьогодні непросто" sub="Хай вечеря буде легкою" chevron onClick={() => go('food', 'recipes')} />}
    </Group>

    <Assistant open={sheet === 'ai'} onClose={() => setSheet(null)} />
    <Settings open={sheet === 'set'} onClose={() => setSheet(null)} />
    <MonthSheet open={sheet === 'cal'} onClose={() => setSheet(null)} />
    <Sheet open={sheet === 'need'} title="Що тобі треба?" onClose={() => setSheet(null)}>{mine && <Need m={mine} />}</Sheet>
  </>;
}

const needName = m => NEEDS.find(n => n[0] === m?.need)?.[1].toLowerCase();
// Кільце заповнюється від «важко» (1/5) до «чудово» (5/5). Слово поруч повторює те саме, тож колір не єдина підказка.
function Ring({ name, m, empty }) {
  const I = m && MOODS[m.level][1], len = 2 * Math.PI * 44;
  return <div className="ring">
    <div className="ring-box"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" />
      {m && <motion.circle cx="50" cy="50" r="44" className={'s' + m.level} strokeDasharray={len} initial={{ strokeDashoffset: len }} animate={{ strokeDashoffset: len * (1 - m.level / 5) }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />}</svg>
      {I ? <I className={'c' + m.level} aria-hidden="true" /> : <i />}</div>
    <b>{name}</b><span>{m ? MOODS[m.level][0] : empty}</span>
    {m && (m.need || m.note) && <small>{[m.need && `Треба: ${needName(m)}`, m.note].filter(Boolean).join('. ')}</small>}
  </div>;
}
const Need = ({ m }) => <>
  <Chips label="Що тобі треба" value={m.need} options={NEEDS} onChange={need => S.patch(m.id, { need })} />
  <div className="list form"><Field label="Кілька слів, якщо хочеться" area rows={3} maxLength={300} defaultValue={m.note} onChange={e => S.patch(m.id, { note: e.target.value })} /></div>
</>;

function MonthSheet({ open, onClose }) {
  const [off, setOff] = useState(0);
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + off, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const dot = (d, w) => { const m = S.get(moodId(d, w)); return <i className={m ? 'b' + m.level : ''} />; };
  const word = (d, w) => { const m = S.get(moodId(d, w)); return `${S.nameOf(w)}: ${m ? MOODS[m.level][0] : 'немає'}`; };
  return <Sheet open={open} title="Наш місяць" onClose={onClose}>
    <div className="month-nav"><Btn onClick={() => setOff(off - 1)}>Раніше</Btn><b>{first.toLocaleDateString('uk', { month: 'long', year: 'numeric' })}</b><Btn disabled={off >= 0} onClick={() => setOff(off + 1)}>Пізніше</Btn></div>
    <div className="month">
      {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => <small key={d}>{d}</small>)}
      {Array.from({ length: pad }, (_, i) => <span key={'p' + i} />)}
      {Array.from({ length: days }, (_, i) => { const d = S.iso(new Date(first.getFullYear(), first.getMonth(), i + 1)); return <div key={d} className={d === S.iso() ? 'now' : ''} role="img" aria-label={`${i + 1}. ${word(d, 'a')}, ${word(d, 'b')}`}><span>{i + 1}</span><p>{dot(d, 'a')}{dot(d, 'b')}</p></div>; })}
    </div>
    <p className="foot">Ліва крапка: {S.nameOf('a')}. Права: {S.nameOf('b')}.</p>
    <div className="legend">{MOODS.map((m, i) => m && <span key={i}><i className={'b' + i} />{m[0]}</span>)}</div>
  </Sheet>;
}
