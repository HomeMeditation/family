import { Fragment, useState } from 'react';
import * as S from './store.js';
import * as P from './push.js';
import { getCode } from './sync.js';
import { AHEAD, TEXT_MAX, defaultText, slot } from '../server/prefs.js';
import { Btn, Field, Many, Sheet, Switch, SwitchRow, toast, useEditor, useStore } from './ui.jsx';
import { lang, low, tr } from './i18n.js';

const MEAL = tr('Приходить щодня в цей час. Якщо за останні дві години хтось уже відмітив «Погодовано», не турбує.');
// [ключ, назва, коли приходить, підпис до поля тексту]; друга людина — you
const GROUPS = you => [
  [tr('Кіт'), [['breakfast', tr('Сніданок кота'), MEAL, tr('Як написати')], ['lunch', tr('Обід кота'), MEAL, tr('Як написати')], ['dinner', tr('Вечеря кота'), MEAL, tr('Як написати')], ['feed', tr('Кота погодовано'), tr`Коли годує ${you}`], ['care', tr('Здоровʼя кота'), tr('Щеплення, ліки й інше з вкладки «Кіт».')]]],
  [tr('Ми двоє'), [['level', tr('Настрій'), tr`Коли ${you} обирає настрій`], ['mood', tr('Щось потрібно'), tr`Коли ${you} просить обіймів, тиші чи допомоги`], ['wish', tr('Нове бажання'), tr`Коли ${you} додає бажання`]]],
  [tr('Плани'), [['tasks', tr('Справи на сьогодні'), tr('Приходить, лише якщо на цей день є справи. Їхні назви додадуться самі.'), tr('Заголовок')], ['soon', tr('За 2 години до події'), tr('Для справ та ідей, де вказано час')], ['dates', tr('Важливі дати'), tr('Річниці, дні народження та інше з календаря.')]]],
];
const WHEN = { 0: tr('У цей день'), 1: tr('За день'), 3: tr('За 3 дні'), 7: tr('За тиждень') };
const sum = v => (v.ahead ? tr`О ${v.time}. ${v.ahead.map((n, i) => (i ? low(WHEN[n]) : WHEN[n])).join(', ')}` : tr`Щодня о ${v.time}`);
const failed = () => toast(tr('Не вдалося зберегти. Перевір інтернет'));

// Вмикання сповіщень на цьому телефоні; потрібне і в налаштуваннях, і для особистих нагадувань
export function Enable() {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  if (!P.supported()) return <p className="foot first">{tr('Щоб отримувати сповіщення, додай «Мурмяу» на початковий екран і відкрий його з іконки.')}</p>;
  if (!getCode()) return <p className="foot first">{tr('Спершу введи сімейний код у «Налаштуваннях».')}</p>;
  return <><Btn kind="wide" disabled={busy} onClick={async () => { setBusy(true); setMsg(await P.enable()); setBusy(false); }}>{busy ? tr('Вмикаю…') : tr('Увімкнути сповіщення')}</Btn>{msg && <p className="foot" role="status">{msg}</p>}</>;
}

export default function Notify() {
  useStore();
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), ed = useEditor(), p = P.prefs();
  const run = fn => async () => { setBusy(true); setMsg(''); try { setMsg(await fn() || ''); } finally { setBusy(false); } };
  const turn = k => async on => { if (!await P.setPrefs({ [k]: { ...p[k], on } })) failed(); };
  if (!p || !P.supported() || !getCode()) return <><p className="label">{tr('Сповіщення')}</p><Enable /></>;
  return <>
    {GROUPS(S.nameOf(S.other(S.getMe()))).filter(g => g[0] !== tr('Кіт') || S.hasPet()).map(([title, kinds]) => <Fragment key={title}><p className="label">{tr`Сповіщення: ${low(title)}`}</p><div className="list">
      {kinds.map(([k, label, about, word]) => (p[k].time
        ? <SwitchRow key={k} label={label} sub={sum(p[k])} on={p[k].on} onChange={turn(k)} onOpen={() => ed.show({ k, label, about, word, ...p[k] })} />
        : <Switch key={k} label={label} sub={about} on={p[k].on} onChange={turn(k)} />))}
    </div></Fragment>)}
    <p className="foot">{tr('Торкнись назви, щоб змінити час. Це лише для твого телефона. Власні нагадування додаються в календарі.')}</p>
    <div className="two gap"><Btn disabled={busy} onClick={run(async () => await P.test() ? tr('Пробне сповіщення надіслано.') : tr('Не вдалося надіслати. Спробуй вимкнути й увімкнути сповіщення.'))}>{tr('Перевірити')}</Btn><Btn disabled={busy} onClick={run(P.disable)}>{tr('Вимкнути все')}</Btn></div>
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
      {f.word && <Field label={f.word} value={f.text} maxLength={TEXT_MAX} placeholder={defaultText(f.k, lang)} onChange={e => set({ ...f, text: e.target.value })} />}
    </div>
    {f.ahead && <><p className="label">{tr('За скільки днів')}</p><Many label={tr('За скільки днів')} value={f.ahead} options={AHEAD.map(n => [n, WHEN[n]])} onChange={ahead => set({ ...f, ahead })} /></>}
    <p className="foot">{f.about}</p>
  </>}</Sheet>;
}
export const Time = ({ label = tr('О котрій'), value, onChange }) => <Field label={label} type="time" data-empty={value ? undefined : true} value={value} onChange={e => onChange(e.target.value)} />;
