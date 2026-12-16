import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Angry, CalendarDays, Frown, Laugh, Meh, Settings as Gear, ShoppingBasket, Smile, UtensilsCrossed } from 'lucide-react';
import * as S from './store.js';
import { Btn, CheckBtn, Chips, Field, Group, Row, Sheet, toast } from './ui.jsx';
import { feed, lastFeed, dueCare } from './CatPage.jsx';
import { toggleTask } from './Tasks.jsx';
import Settings from './Settings.jsx';

export const MOODS = [null, ['Важко', Angry], ['Сумно', Frown], ['Так собі', Meh], ['Добре', Smile], ['Чудово', Laugh]];
export const NEEDS = [['hug', 'Обійми'], ['quiet', 'Тиша'], ['talk', 'Поговорити'], ['food', 'Щось смачне'], ['walk', 'Прогулянка'], ['help', 'Допомога']];
const moodId = (d, w) => `mood-${d}-${w}`;

export default function Today({ go }) {
  const [sheet, setSheet] = useState(null);
  const me = S.getMe(), you = S.other(me), today = S.iso(), h = new Date().getHours();
  const mine = S.get(moodId(today, me)), yours = S.get(moodId(today, you));
  const tasks = S.list('task').filter(t => !t.done && t.date && S.daysTo(t.date) <= 0).sort((a, b) => a.date.localeCompare(b.date));
  const shop = S.list('shop').filter(x => !x.done).length;
  const fed = lastFeed(), care = dueCare(7);
  const need = yours && NEEDS.find(n => n[0] === yours.need);
  const tired = mine && yours && mine.level <= 2 && yours.level <= 2;
  const setMood = level => S.put('mood', { level, date: today, who: me }, moodId(today, me));
  return <>
    <header className="top">
      <div><p className="over">{new Date().toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{h < 5 ? 'Доброї\u00a0ночі' : h < 12 ? 'Доброго\u00a0ранку' : h < 18 ? 'Добрий\u00a0день' : 'Добрий\u00a0вечір'}, {S.nameOf(me)}</h1></div>
      <button type="button" className="glass tool" aria-label="Налаштування" onClick={() => setSheet('set')}><Gear /></button>
    </header>

    <Group title="Наш настрій" action={<button type="button" className="link" onClick={() => setSheet('cal')}><CalendarDays aria-hidden="true" />Місяць</button>}>
      <div className="mood">
        <p>{mine ? 'Твій настрій сьогодні' : 'Як ти сьогодні?'}</p>
        <div className="faces" role="group" aria-label="Мій настрій">
          {MOODS.map((m, i) => { if (!m) return null; const I = m[1]; return <button type="button" key={i} className={'m' + i} aria-pressed={mine?.level === i} onClick={() => setMood(i)}><I aria-hidden="true" /><span>{m[0]}</span></button>; })}
        </div>
      </div>
      {mine && <Row title={NEEDS.find(n => n[0] === mine.need)?.[1] || 'Що тобі зараз треба?'} sub={mine.note} chevron onClick={() => setSheet('need')} />}
      <PartnerMood name={S.nameOf(you)} m={yours} need={need} />
    </Group>

    <Group title={S.home().cat}>
      <Row title={fed ? `Їжа о ${S.time(fed.at)}` : 'Сьогодні миска ще порожня'} sub={fed ? `${S.nameOf(fed.by)}, разів за сьогодні: ${S.list('feed').filter(f => S.iso(new Date(f.at)) === today).length}` : 'Відміть, щоб не погодувати двічі'}
        right={<Btn kind="main small" onClick={feed}>Погодовано</Btn>} />
      {care.map(c => <Row key={c.id} title={c.title} sub={S.dateLabel(c.next)} chevron onClick={() => go('cat')} />)}
    </Group>

    <Group title="На сьогодні">
      <AnimatePresence initial={false}>
        {tasks.map(t => <Row key={t.id} title={t.title} sub={<>{t.who !== 'both' && S.nameOf(t.who)}{S.daysTo(t.date) < 0 && <em className="late">{t.who !== 'both' && ' · '}{S.dateLabel(t.date)}</em>}</>}
          lead={<CheckBtn label={t.title} on={false} onClick={() => toggleTask(t)} />} onClick={() => go('tasks', t.kind)} />)}
      </AnimatePresence>
      {!tasks.length && <Row title="Вільний день" sub="Може, щось для вас двох?" chevron onClick={() => go('tasks', 'us')} />}
      {shop > 0 && <Row icon={<ShoppingBasket />} title="Список покупок" right={shop} chevron onClick={() => go('food', 'shop')} />}
      {tired && <Row icon={<UtensilsCrossed />} title="Обом сьогодні непросто" sub="Хай вечеря буде легкою" chevron onClick={() => go('food', 'recipes')} />}
    </Group>

    <Settings open={sheet === 'set'} onClose={() => setSheet(null)} />
    <MonthSheet open={sheet === 'cal'} onClose={() => setSheet(null)} />
    <Sheet open={sheet === 'need'} title="Що тобі треба?" onClose={() => setSheet(null)}>{mine && <Need m={mine} />}</Sheet>
  </>;
}

const PartnerMood = ({ name, m, need }) => {
  const I = m && MOODS[m.level][1];
  return <Row icon={I ? <I className={'c' + m.level} /> : null} title={m ? `${name}: ${MOODS[m.level][0].toLowerCase()}` : `${name} ще не ділиться настроєм`}
    sub={m && [need && `Треба: ${need[1].toLowerCase()}`, m.note].filter(Boolean).join('. ')} />;
};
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
