import { useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { Cat, CookingPot, Gift, House, ListChecks, Plus } from 'lucide-react';
import * as S from './store.js';
import { Field, Toasts, spring, toast, useStore } from './ui.jsx';
import Today from './Today.jsx';
import Tasks from './Tasks.jsx';
import Food from './Food.jsx';
import CatPage from './CatPage.jsx';
import Wishes from './Wishes.jsx';

const TABS = [['today', 'Сьогодні', House, Today], ['tasks', 'Справи', ListChecks, Tasks], ['food', 'Їжа', CookingPot, Food], ['cat', 'Кіт', Cat, CatPage], ['wish', 'Бажання', Gift, Wishes]];
const ADD = { tasks: 'Нова справа', food: 'Додати', cat: 'Новий запис про кота', wish: 'Нове бажання' };

export default function App() {
  useStore();
  const [tab, setTab] = useState('today');
  const [sub, setSub] = useState(null);      // який розділ відкрити всередині вкладки
  const [add, setAdd] = useState(0);         // «+» на нижній панелі: екран сам знає, що створювати
  const failed = S.saveFailed();
  useEffect(() => { if (failed) toast('Не вдалося зберегти: на телефоні бракує місця'); }, [failed]);
  // Після опівночі або повернення в застосунок оновлюємо «сьогодні»
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); document.addEventListener('visibilitychange', f); const h = setInterval(f, 60000); return () => { document.removeEventListener('visibilitychange', f); clearInterval(h); }; }, []);

  const go = (t, s = null) => {
    if (t === tab && !s) return scrollTo({ top: 0, behavior: 'smooth' });
    setTab(t); setSub(s); setAdd(0); scrollTo(0, 0);
  };
  const ready = S.getMe() && S.get('home');
  const Page = TABS.find(t => t[0] === tab)[3];
  return (
    <MotionConfig reducedMotion="user">
      <div className="bg" aria-hidden="true" />
      {!ready ? <Welcome /> : <>
        <main key={tab} className="page"><Page go={go} sub={sub} add={add} /></main>
        <div className="bar-fade" aria-hidden="true" />
        <div className="bar">
          <nav className="glass tabs" aria-label="Розділи">
            {TABS.map(([k, t, I]) => (
              <motion.button type="button" key={k} aria-current={k === tab ? 'page' : undefined} onClick={() => go(k)} whileTap={{ scale: 0.94 }}>
                {k === tab && <motion.span layoutId="lens" className="lens" transition={spring} />}
                <I aria-hidden="true" /><span>{t}</span>
              </motion.button>
            ))}
          </nav>
          {ADD[tab] && <motion.button type="button" className="glass plus" aria-label={ADD[tab]} onClick={() => setAdd(n => n + 1)} whileTap={{ scale: 0.9 }}><Plus /></motion.button>}
        </div>
      </>}
      <Toasts />
    </MotionConfig>
  );
}

// Реагує лише на нові натискання «+», а не на відкриття екрана.
export function useAdd(add, fn) {
  const last = useRef(add), f = useRef(fn);
  f.current = fn;
  useEffect(() => { if (add !== last.current) { last.current = add; if (add) f.current(); } }, [add]);
}

function Welcome() {
  const h = S.get('home');
  const [f, set] = useState({ a: h?.a || '', b: h?.b || '', cat: h?.cat || '' });
  const on = k => e => set({ ...f, [k]: e.target.value });
  const ok = f.a.trim() && f.b.trim() && f.cat.trim();
  return (
    <form className="page welcome" onSubmit={e => { e.preventDefault(); if (!ok) return; S.put('home', { a: f.a.trim(), b: f.b.trim(), cat: f.cat.trim() }, 'home'); S.setMe('a'); }}>
      <h1>Ласкаво просимо додому</h1>
      <p className="lead">Хто тут живе?</p>
      <div className="list form">
        <Field label="Твоє імʼя" value={f.a} onChange={on('a')} maxLength={20} />
        <Field label="Імʼя другої половинки" value={f.b} onChange={on('b')} maxLength={20} />
        <Field label="Як звати кота" value={f.cat} onChange={on('cat')} maxLength={20} />
      </div>
      <button className="btn main wide" disabled={!ok}>Почати</button>
    </form>
  );
}
