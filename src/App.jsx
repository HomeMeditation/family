import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Cat, CookingPot, Gift, House, ListChecks } from 'lucide-react';
import * as S from './store.js';
import * as Y from './sync.js';
import * as T from './theme.js';
import Wipe from './Wipe.jsx';
import CatLamp from './CatLamp.jsx';
import TabBar, { AddButton } from './TabBar.jsx';
import { Btn, Field, Sheet, Toasts, toast, useStore } from './ui.jsx';
import { Viewer } from './Viewer.jsx';
import Today from './Today.jsx';
import Tasks from './Tasks.jsx';
import Food from './Food.jsx';
import CatPage from './CatPage.jsx';
import Wishes from './Wishes.jsx';
import { TestStart } from './Test.jsx';
import { Language } from './Settings.jsx';
import { tr } from './i18n.js';

const TABS = [['today', tr('Сьогодні'), House, Today], ['tasks', tr('Справи'), ListChecks, Tasks], ['food', tr('Їжа'), CookingPot, Food], ['cat', tr('Кіт'), Cat, CatPage], ['wish', tr('Бажання'), Gift, Wishes]];
const ADD = { tasks: tr('Нова справа'), food: tr('Новий запис про їжу'), cat: tr('Новий запис про кота'), wish: tr('Нове бажання') };

export default function App() {
  useStore();
  const [tab, setTab] = useState(() => { const t = location.hash.slice(1); if (t) history.replaceState(null, '', location.pathname); return TABS.some(x => x[0] === t) ? t : 'today'; });
  const [sub, setSub] = useState(null);      // який розділ відкрити всередині вкладки
  const [add, setAdd] = useState(0);         // «+» на нижній панелі: екран сам знає, що створювати
  const failed = S.saveFailed();
  useEffect(() => { if (failed) toast(tr('Не вдалося зберегти: на телефоні бракує місця')); }, [failed]);
  // Після опівночі або повернення в застосунок оновлюємо «сьогодні»
  const [, tick] = useState(0);
  useEffect(() => { const f = () => { T.apply(); tick(n => n + 1); }; document.addEventListener('visibilitychange', f); const h = setInterval(f, 60000); return () => { document.removeEventListener('visibilitychange', f); clearInterval(h); }; }, []);

  // Дотик до сповіщення, коли застосунок уже відкритий
  const goRef = useRef();
  // Клавіатура iOS не зменшує екран, а накриває низ і зсуває видиму частину: --kb піднімає шторки над нею, --vh обмежує їхню висоту видимим
  useEffect(() => { const v = window.visualViewport; if (!v) return; const f = () => { const st = document.documentElement.style, up = innerHeight - v.height > 80 && v.scale < 1.05; st.setProperty('--kb', Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) + 'px'); up ? st.setProperty('--vh', Math.round(v.height) + 'px') : st.removeProperty('--vh'); document.documentElement.classList.toggle('kb', up); if (up) reveal(); }; v.addEventListener('resize', f); v.addEventListener('scroll', f); addEventListener('focusin', reveal); return () => { removeEventListener('focusin', reveal); v.removeEventListener('resize', f); v.removeEventListener('scroll', f); }; }, []);
  useEffect(() => { const f = e => { if (TABS.some(x => x[0] === e.data?.tab)) goRef.current(e.data.tab); }; navigator.serviceWorker?.addEventListener('message', f); return () => navigator.serviceWorker?.removeEventListener('message', f); }, []);

  useEffect(() => { const f = () => document.documentElement.classList.toggle('pulled', scrollY < 0); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);

  const go = (t, s = null) => {
    if (t === tab && !s) return scrollTo({ top: 0, behavior: 'smooth' });
    setTab(t); setSub(s); setAdd(0); scrollTo(0, 0);
  };
  goRef.current = go;
  const ready = S.getMe() && S.get('home'), joined = S.get('home') && (S.getMe() ? !S.isSure() : Y.getCode());
  const tabs = TABS.filter(t => t[0] !== 'cat' || S.hasPet()), now = tabs.find(t => t[0] === tab) || tabs[0], Page = now[3];
  return (
    <MotionConfig reducedMotion="user">
      <div className="status" aria-hidden="true" />
      {joined ? <WhoAreYou /> : !ready ? <Entry /> : <>
        <main key={now[0]} className={'page p-' + now[0]}><Page go={go} sub={sub} add={add} /></main>
        <div className="bar-fade" aria-hidden="true" />
        <div className="bar">
          <TabBar tabs={tabs} tab={now[0]} go={go} />
          <AddButton label={ADD[now[0]]} onClick={() => setAdd(n => n + 1)} />
        </div>
      </>}
      <Viewer />
      <Toasts />
    </MotionConfig>
  );
}

// Поле, в яке пишуть, не має ховатися за нижнім краєм шторки, коли клавіатура її підтискає.
function reveal() {
  requestAnimationFrame(() => {
    const el = document.activeElement, box = el?.matches?.('input,textarea') && el.closest('.sheet-body'); if (!box || !document.documentElement.classList.contains('kb')) return;
    const r = (el.closest('.field') || el).getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.bottom > b.bottom - 14) box.scrollTop += Math.min(r.bottom - b.bottom + 14, r.top - b.top);
    else if (r.top < b.top) box.scrollTop -= b.top - r.top;
  });
}

// Реагує лише на нові натискання «+», а не на відкриття екрана.
export function useAdd(add, fn) {
  const last = useRef(add), f = useRef(fn);
  f.current = fn;
  useEffect(() => { if (add !== last.current) { last.current = add; if (add) f.current(); } }, [add]);
}

// Перший екран для новачка: код запрошення від нас або сімейний код від своєї половинки
function Entry() {
  const [ok, setOk] = useState(() => !Y.available || Y.invited());
  return ok ? <Welcome /> : <Invite onDone={() => setOk(true)} />;
}
function Invite({ onDone }) {
  const [t, setT] = useState(''), [state, setState] = useState(''), [join, setJoin] = useState(false);
  const go = async e => {
    e.preventDefault(); const code = Y.cleanInvite(t);
    if (!code) return setState(tr('У запрошенні має бути 16 символів. Перевір, чи скопійовано повністю.'));
    setState('load');
    try { if (await Y.acceptInvite(code)) onDone(); else setState(tr('Такого запрошення немає. Перевір код.')); }
    catch { setState(tr('Немає звʼязку з базою. Перевір інтернет і спробуй ще раз.')); }
  };
  return <><form className="page welcome" onSubmit={go}>
    <CatLamp />
    <h1>{tr('Ласкаво просимо')}</h1>
    <p className="lead">{tr('Вхід за запрошенням')}</p>
    <div className="list form"><Field label={tr('Код запрошення')} value={t} onChange={e => { setT(e.target.value); setState(''); }} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={40} />
      {state && state !== 'load' && <p className="why" role="alert">{state}</p>}</div>
    <button className="btn main wide" disabled={!t.trim() || state === 'load'}>{state === 'load' ? tr('Перевіряю…') : tr('Далі')}</button>
    <Btn kind="wide" onClick={() => setJoin(true)}>{tr('У мене є сімейний код')}</Btn>
    <Language />
    {import.meta.env.DEV && <TestStart />}
  </form><JoinSheet open={join} onClose={() => setJoin(false)} /></>;
}

function Welcome() {
  const h = S.get('home');
  const [f, set] = useState({ a: h?.a || '', b: h?.b || '', cat: h?.cat || '' });
  const on = k => e => set({ ...f, [k]: e.target.value });
  const ok = f.a.trim() && f.b.trim();
  return (
    <form className="page welcome" onSubmit={e => { e.preventDefault(); if (!ok) return; S.put('home', { a: f.a.trim(), b: f.b.trim(), cat: f.cat.trim() }, 'home'); S.setMe('a'); if (Y.invited()) Y.createFamily(); }}>
      <CatLamp />
      <h1>{tr('Ласкаво просимо')}</h1>
      <p className="lead">{tr('Хто тут живе?')}</p>
      <div className="list form">
        <Field label={tr('Твоє імʼя')} value={f.a} onChange={on('a')} maxLength={20} />
        <Field label={tr('Імʼя другої половинки')} value={f.b} onChange={on('b')} maxLength={20} />
        <Field label={tr('Як звати кота (якщо він є)')} value={f.cat} onChange={on('cat')} maxLength={20} />
      </div>
      <button className="btn main wide" disabled={!ok}>{tr('Почати')}</button>
    </form>
  );
}

function WhoAreYou() {
  const [w, setW] = useState('');
  return <div className="page welcome"><CatLamp /><h1>{tr('Чий це телефон?')}</h1>
    <p className="lead">{w ? tr('Вибір закріпиться, щоб подарунки й відповіді лишалися сюрпризом. Змінити його потім не можна.') : tr('Вибери своє імʼя.')}</p>
    {w ? <><Btn kind="main wide" onClick={() => S.setMe(w)}>{tr`Так, ${S.nameOf(w)}`}</Btn><Btn kind="wide" onClick={() => setW('')}>{tr('Назад')}</Btn></>
      : ['a', 'b'].map(x => <Btn key={x} kind="main wide" onClick={() => setW(x)}>{S.nameOf(x)}</Btn>)}
    {!w && <><Wipe kind="wide" /><Language /></>}</div>;
}

export function JoinSheet({ open, onClose, warn }) {
  const [t, setT] = useState(''), [state, setState] = useState('');
  const code = Y.cleanCode(t);
  const go = async () => {
    if (!code) return setState(tr('У коді має бути 24 символи. Перевір, чи скопійовано повністю.'));
    setState('load');
    try { if (await Y.joinFamily(code)) { setState(''); onClose(); } else setState(tr('Такої сімʼї немає. Перевір код.')); }
    catch { setState(tr('Немає звʼязку з базою. Перевір інтернет і спробуй ще раз.')); }
  };
  return <Sheet open={open} title={tr('Сімейний код')} onClose={onClose} onSave={go} canSave={!!t.trim() && state !== 'load'}>
    <div className="list form"><Field label={tr('Встав код з іншого телефона')} value={t} onChange={e => { setT(e.target.value); setState(''); }} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={60} /></div>
    <p className="foot" role="status">{state === 'load' ? tr('Підключаю…') : state || (warn ? tr('Записи на цьому телефоні заміняться сімейними.') : tr('Код є в «Налаштуваннях» на телефоні, який уже підключено.'))}</p>
  </Sheet>;
}
