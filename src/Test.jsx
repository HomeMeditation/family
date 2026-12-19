// Тестова родина: лише для перевірки на Mac (режим розробки), у публікацію не потрапляє. Живе в памʼяті браузера, у хмару нічого не йде.
import * as S from './store.js';
import { Btn } from './ui.jsx';

const FLAG = 'family-test', day = n => { const d = new Date(); d.setDate(d.getDate() + n); return S.iso(d); }, at = (n, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return Math.min(d.getTime(), Date.now() - 60000); };
export const isTest = () => !!localStorage.getItem(FLAG);

function records() {
  const out = {}, add = (type, f, id = `${type}-t${Object.keys(out).length}`) => { out[id] = { id, type, at: Date.now() - 36e5, upd: Date.now() - 36e5, by: 'a', del: false, ...f }; };
  add('home', { a: 'Тест А', b: 'Тест Б', cat: 'Мурчик' }, 'home');
  add('feed', { by: 'b', at: at(0, 8, 5) }); add('feed', { by: 'a', at: at(-1, 19, 30) }); add('feed', { by: 'b', at: at(-1, 8, 10) }); add('feed', { by: 'a', at: at(-2, 19, 0) });
  for (const [title, date, time] of [['Попрати', '', ''], ['Винести сміття', day(0), '20:00'], ['Полити квіти', day(1), '']]) add('task', { title, date, time, who: 'both', kind: 'home', cat: '', note: '', done: false });
  add('task', { title: 'Пропилососити', date: '', time: '', who: 'both', kind: 'home', cat: '', note: '', done: true, doneAt: at(-1, 18) });
  add('task', { title: 'Подивитися комедію', date: day(2), time: '20:30', who: 'both', kind: 'us', cat: '', note: '', done: false });
  for (const title of ['Молоко', 'Хліб', 'Сир', 'Яблука', 'Корм для кота']) add('shop', { title, done: false });
  add('shop', { title: 'Кава', done: true, doneAt: at(-1, 17) });
  add('recipe', { title: 'Тестові сирники', ing: [['Сир', '500 г'], ['Яйце', '1 шт.'], ['Борошно', '3 ст. л.']].map(([name, amount]) => ({ name, amount })), steps: 'Змішати все разом.\nСформувати сирники.\nПідсмажити з обох боків.', link: '', en: false });
  add('wish', { title: 'Навушники', price: '3000', link: '', note: '', dream: false, owner: 'b', reserved: false, got: false });
  add('date', { title: 'День народження', date: day(5), yearly: true, year: 0, who: 'b', whose: '' });
  add('weight', { kg: 4.6, date: day(-30) }); add('weight', { kg: 4.7, date: day(-2) });
  add('care', { title: 'Краплі від бліх', next: day(3), every: 1 });
  return out;
}
const enter = (me, fresh) => {
  if (fresh) { for (const k of Object.keys(localStorage)) if (k.startsWith('family-') && k !== 'family-lang') localStorage.removeItem(k); localStorage.setItem('family-data', JSON.stringify(records())); localStorage.setItem(FLAG, '1'); }
  localStorage.setItem('family-me', JSON.stringify(me)); localStorage.setItem('family-me-sure', '1'); location.reload();
};

// У публікації цих двох частин нема: їх викликають лише за import.meta.env.DEV
export const TestStart = () => <Btn kind="wide" onClick={() => enter('a', true)}>Тестова родина</Btn>;
export function TestTools() {
  const to = S.other(S.getMe());
  return <><p className="label">Тестова родина</p>
    <Btn kind="main wide" onClick={() => enter(to)}>Увійти як {S.nameOf(to)}</Btn><Btn kind="wide" onClick={() => enter('a', true)}>Почати тест заново</Btn>
    <p className="foot">Усе лишається в цьому браузері. Сімейний код, розмови з котиком і сповіщення тут не працюють.</p></>;
}
