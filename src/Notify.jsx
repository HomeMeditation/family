import { Fragment, useState } from 'react';
import * as S from './store.js';
import * as P from './push.js';
import { getCode } from './sync.js';
import { AHEAD, DEFAULTS, TEXT_MAX, slot } from '../server/prefs.js';
import { Btn, Field, Many, Sheet, Switch, SwitchRow, toast, useEditor, useStore } from './ui.jsx';

const MEAL = 'Приходить щодня в цей час. Якщо за останні дві години хтось уже відмітив «Погодовано», не турбує.';
// [ключ, назва, коли приходить, підпис до поля тексту]; друга людина — you
const GROUPS = you => [
  ['Кіт', [['breakfast', 'Сніданок кота', MEAL, 'Як написати'], ['lunch', 'Обід кота', MEAL, 'Як написати'], ['dinner', 'Вечеря кота', MEAL, 'Як написати'], ['feed', 'Кота погодовано', `Коли годує ${you}`], ['care', 'Здоровʼя кота', 'Щеплення, ліки й інше з вкладки «Кіт».']]],
  ['Ми двоє', [['level', 'Настрій', `Коли ${you} обирає настрій`], ['mood', 'Щось потрібно', `Коли ${you} просить обіймів, тиші чи допомоги`], ['wish', 'Нове бажання', `Коли ${you} додає бажання`]]],
  ['Плани', [['tasks', 'Справи на сьогодні', 'Приходить, лише якщо на цей день є справи. Їхні назви додадуться самі.', 'Заголовок'], ['soon', 'За 2 години до події', 'Для справ та ідей, де вказано час'], ['dates', 'Важливі дати', 'Річниці, дні народження та інше з календаря.']]],
];
const WHEN = { 0: 'У цей день', 1: 'За день', 3: 'За 3 дні', 7: 'За тиждень' };
const sum = v => (v.ahead ? `О ${v.time}. ${v.ahead.map((n, i) => (i ? WHEN[n].toLowerCase() : WHEN[n])).join(', ')}` : `Щодня о ${v.time}`);
const failed = () => toast('Не вдалося зберегти. Перевір інтернет');

// Вмикання сповіщень на цьому телефоні; потрібне і в налаштуваннях, і для особистих нагадувань
export function Enable() {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  if (!P.supported()) return <p className="foot first">Щоб отримувати сповіщення, додай «Мурмяу» на початковий екран і відкрий його з іконки.</p>;
  if (!getCode()) return <p className="foot first">Спершу введи сімейний код у «Налаштуваннях».</p>;
  return <><Btn kind="wide" disabled={busy} onClick={async () => { setBusy(true); setMsg(await P.enable()); setBusy(false); }}>{busy ? 'Вмикаю…' : 'Увімкнути сповіщення'}</Btn>{msg && <p className="foot" role="status">{msg}</p>}</>;
}

export default function Notify() {
  useStore();
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), ed = useEditor(), p = P.prefs();
  const run = fn => async () => { setBusy(true); setMsg(''); try { setMsg(await fn() || ''); } finally { setBusy(false); } };
  const turn = k => async on => { if (!await P.setPrefs({ [k]: { ...p[k], on } })) failed(); };
  if (!p || !P.supported() || !getCode()) return <><p className="label">Сповіщення</p><Enable /></>;
  return <>
    {GROUPS(S.nameOf(S.other(S.getMe()))).filter(g => g[0] !== 'Кіт' || S.hasPet()).map(([title, kinds]) => <Fragment key={title}><p className="label">Сповіщення: {title.toLowerCase()}</p><div className="list">
      {kinds.map(([k, label, about, word]) => (p[k].time
        ? <SwitchRow key={k} label={label} sub={sum(p[k])} on={p[k].on} onChange={turn(k)} onOpen={() => ed.show({ k, label, about, word, ...p[k] })} />
        : <Switch key={k} label={label} sub={about} on={p[k].on} onChange={turn(k)} />))}
    </div></Fragment>)}
    <p className="foot">Торкнись назви, щоб змінити час. Це лише для твого телефона. Власні нагадування додаються в календарі.</p>
    <div className="two gap"><Btn disabled={busy} onClick={run(async () => await P.test() ? 'Пробне сповіщення надіслано.' : 'Не вдалося надіслати. Спробуй вимкнути й увімкнути сповіщення.')}>Перевірити</Btn><Btn disabled={busy} onClick={run(P.disable)}>Вимкнути все</Btn></div>
    {msg && <p className="foot" role="status">{msg}</p>}
    <Edit key={ed.key} open={ed.open} item={ed.item} onClose={ed.close} />
  </>;
}

function Edit({ item, open, onClose }) {
  const [f, set] = useState(item), [busy, setBusy] = useState(false);
  const save = async () => { const { k, label, about, word, ...v } = f; setBusy(true); const ok = await P.setPrefs({ [k]: { ...v, on: true } }); setBusy(false); ok ? onClose() : failed(); };
  return <Sheet open={open} title={f?.label} onClose={onClose} onSave={save} canSave={!busy && !!slot(f?.time)}>{f && <>
    <div className="list form">
      <Time value={f.time} onChange={time => set(p => ({ ...p, time }))} />
      {f.word && <Field label={f.word} value={f.text} maxLength={TEXT_MAX} placeholder={DEFAULTS[f.k].text} onChange={e => set({ ...f, text: e.target.value })} />}
    </div>
    {f.ahead && <><p className="label">За скільки днів</p><Many label="За скільки днів" value={f.ahead} options={AHEAD.map(n => [n, WHEN[n]])} onChange={ahead => set({ ...f, ahead })} /></>}
    <p className="foot">{f.about}</p>
  </>}</Sheet>;
}
export const Time = ({ label = 'О котрій', value, onChange }) => <Field label={label} type="time" data-empty={value ? undefined : true} value={value} onChange={e => onChange(e.target.value)} />;
