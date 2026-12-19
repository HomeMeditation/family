import { useRef, useState } from 'react';
import * as S from './store.js';
import * as Y from './sync.js';
import * as T from './theme.js';
import * as Sound from './sound.js';
import * as V from './vault.js';
import * as Pics from './pics.js';
import { JoinSheet } from './App.jsx';
import Notify from './Notify.jsx';
import * as A from './avoid.js';
import { OTHER_MAX } from '../server/avoid.js';
import Wipe from './Wipe.jsx';
import { TestTools, isTest } from './Test.jsx';
import { Btn, Field, Row, Seg, Sheet, Switch, toast, useStore } from './ui.jsx';
import * as I from './i18n.js';
import { tr } from './i18n.js';

export default function Settings({ open, onClose }) { return <Sheet open={open} title={tr('Налаштування')} onClose={onClose}><Body /></Sheet>; }
const testing = import.meta.env.DEV && isTest();
function Body() {
  useStore();
  const [f, set] = useState(() => { const { a, b, cat } = S.home(); return { a, b, cat }; });
  const file = useRef(null);
  const [mode, setMode] = useState(T.getMode), [sound, setSound] = useState(Sound.isOn);
  const on = k => e => { const v = e.target.value; set({ ...f, [k]: v }); if (v.trim() || k === 'cat') S.patch('home', { [k]: v.trim() }); };
  const save = async () => {
    const fl = new File([JSON.stringify({ app: 'family', records: await Pics.wholeAll(S.all()) })], `murmyau-${S.iso()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl] }); } catch { /* скасовано */ } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fl), download: fl.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; try { const j = JSON.parse(await x.text()); if (j.app !== 'family') throw 0; toast(tr`Оновлено записів: ${S.merge(await Pics.absorb(j.records), true)}`); } catch { toast(tr('Це не файл копії «Мурмяу»')); } };
  return <>
    {testing && <TestTools />}
    <p className="label">{tr('Цей телефон')}</p>
    <div className="list form">
      {S.pair().map(w => <Field key={w} label={S.roleOf(w)} value={f[w]} onChange={on(w)} maxLength={20} />)}
      <Field label={tr('Кіт (якщо він є)')} value={f.cat} onChange={on('cat')} maxLength={20} />
    </div>
    <p className="foot">{tr`Телефон закріплено: ${S.nameOf(S.getMe())}.`}</p>
    <p className="label">{tr('Як котикові до тебе звертатися')}</p>
    <Seg label={tr('Як котикові до тебе звертатися')} value={S.formOf(S.getMe())} onChange={S.setForm} options={[['m', tr('Він')], ['f', tr('Вона')]]} />
    <Avoid />
    <p className="label">{tr('Мова')}</p>
    <Language onPick={() => sessionStorage.setItem('family-sheet', 'set')} />
    <p className="foot">{tr('Мова міняється лише на цьому телефоні. Котик теж відповідатиме нею, а ваші записи лишаться такими, як їх написано.')}</p>
    <p className="label">{tr('Вигляд')}</p>
    <Seg label={tr('Вигляд')} value={mode} onChange={m => { T.setMode(m); setMode(m); V.soon(); }} options={[['auto', tr('За часом')], ['day', tr('День')], ['night', tr('Вечір')]]} />
    {mode === 'auto' && <p className="foot">{tr`Вечірній вигляд вмикається о ${T.DAY_TO}:00 і триває до ${T.DAY_FROM}:00.`}</p>}
    <p className="label">{tr('Звуки')}</p>
    <div className="list"><Switch label={tr('Звуки')} sub={tr('Муркотіння, коли кота погодовано або бажання здійснилося, і бульбашка на галочках')} on={sound} onChange={v => { Sound.setOn(v); setSound(v); }} /></div>
    {Y.available && !testing && <Family />}
    {Y.getCode() && <Chats onLook={() => setMode(T.getMode())} />}
    {!testing && <Notify />}
    <p className="label">{tr('Дані')}</p>
    <div className="two"><Btn onClick={save}>{tr('Зберегти копію')}</Btn><Btn onClick={() => file.current.click()}>{tr('Відкрити копію')}</Btn></div>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
    <p className="foot">{tr`${Y.getCode() ? '' : tr('Зараз записи зберігаються лише на цьому телефоні. ')}Рецепти з пошуку надає TheMealDB.`}</p>
    <Wipe />
  </>;
}

// Спільне для родини: лежить у записі home, тож доходить і на другий телефон
function Avoid() {
  const [open, setOpen] = useState(false), [other, setOther] = useState(''), a = A.get(), meat = a.codes.includes('meat');
  const flip = c => on => A.set({ ...A.get(), codes: on ? [...A.get().codes, c] : A.get().codes.filter(x => x !== c) });
  return <><p className="label">{tr('Їжа')}</p>
    <div className="list"><Row title={tr('Чого не їмо')} sub={A.summary() || tr('Обмежень немає')} chevron onClick={() => { setOther(a.other); setOpen(true); }} /></div>
    <Sheet open={open} title={tr('Чого не їмо')} onClose={() => setOpen(false)}>
      <div className="list">{A.KINDS.filter(([c]) => !meat || !['beef', 'pork', 'poultry'].includes(c)).map(([c, name]) => <Switch key={c} label={name} on={a.codes.includes(c)} onChange={flip(c)} />)}</div>
      <div className="list form"><Field label={tr('Щось інше, через кому')} value={other} onChange={e => { setOther(e.target.value); A.set({ ...A.get(), other: e.target.value }); }} placeholder={tr('Гриби, кінза')} maxLength={OTHER_MAX} /></div>
      <p className="foot">{tr('Спільне для всієї родини. Такі страви не зʼявляться в пошуку й підказках, а котик шукатиме заміну. Збережені рецепти лишаються. Якщо є алергія, завжди перевіряй склад.')}</p>
    </Sheet></>;
}

// Назви мов не перекладаємо: свою кожен має впізнати. Після вибору застосунок запускається наново
export const Language = ({ onPick }) => <Seg label="Мова / Language" value={I.lang} onChange={l => { I.keep(l); onPick?.(); location.reload(); }} options={[['uk', 'Українська'], ['en', 'English']]} />;

const STATUS = { off: tr('Очікує'), connecting: tr('Підключаю…'), ok: tr('Синхронізовано'), offline: tr('Немає звʼязку. Зміни відправляться пізніше') };
function Family() {
  useStore();
  const [join, setJoin] = useState(false);
  const code = Y.getCode(), waiting = S.dirty().length;
  const share = async () => {
    const text = Y.prettyCode(code);
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* скасовано */ } return; }
    try { await navigator.clipboard.writeText(text); toast(tr('Код скопійовано')); } catch { toast(tr('Виділи код і скопіюй')); }
  };
  return <><p className="label">{tr('Два телефони')}</p>
    {code ? <>
      <div className="list form"><div className="field code"><label>{tr('Сімейний код')}</label><p>{Y.prettyCode(code)}</p></div></div>
      <p className="foot" role="status">{tr`${Y.getStatus() === 'ok' && waiting ? tr('Відправляю зміни…') : STATUS[Y.getStatus()]}. Хто знає код, бачить усі записи, тож не показуй його стороннім.`}</p>
      <Btn kind="wide" onClick={share}>{tr('Надіслати код')}</Btn>
    </> : <>{Y.invited() ? <div className="two"><Btn kind="main" onClick={Y.createFamily}>{tr('Створити код')}</Btn><Btn onClick={() => setJoin(true)}>{tr('Ввести код')}</Btn></div> : <Btn kind="main wide" onClick={() => setJoin(true)}>{tr('Ввести код')}</Btn>}<p className="foot">{tr('Синхронізація працює лише для запрошених. Без коду все лишається на цьому телефоні.')}</p></>}
    <JoinSheet open={join} onClose={() => setJoin(false)} warn />
  </>;
}

// Особистий ключ розмов. Показуємо його лише на дотик: екран може бачити хтось поруч.
function Chats({ onLook }) {
  const [show, setShow] = useState(false), [enter, setEnter] = useState(false), [t, setT] = useState(''), [msg, setMsg] = useState('');
  const k = V.prettyKey(V.key());
  const keep = async () => {
    try { if (navigator.share) await navigator.share({ text: tr`Мурмяу, ключ розмов: ${k}` }); else { await navigator.clipboard.writeText(k); toast(tr('Ключ скопійовано')); } V.setKept(); } catch (e) { if (e.name !== 'AbortError') toast(tr('Виділи ключ і скопіюй')); }
  };
  const go = async () => {
    const c = V.cleanKey(t);
    if (!c) return setMsg(tr('У ключі має бути 20 символів. Перевір, чи скопійовано повністю.'));
    setMsg('load');
    try { if (await V.restore(c)) { setEnter(false); setMsg(''); setT(''); onLook(); toast(tr('Розмови повернулися')); } else setMsg(tr('За цим ключем розмов немає. Перевір його.')); }
    catch { setMsg(tr('Немає звʼязку з базою. Перевір інтернет і спробуй ще раз.')); }
  };
  return <><p className="label">{tr('Розмови з котиком')}</p>
    {show && <div className="list form"><div className="field code"><label>{tr('Особистий ключ')}</label><p>{k}</p></div></div>}
    <div className={'two' + (show ? ' gap' : '')}>{show ? <Btn kind="main" onClick={keep}>{tr('Зберегти ключ')}</Btn> : <Btn onClick={() => setShow(true)}>{tr('Показати ключ')}</Btn>}<Btn onClick={() => setEnter(true)}>{tr('Ввести ключ')}</Btn></div>
    <p className="foot">{tr('Розмови у хмарі зашифровані, і прочитати їх можна лише з цим ключем. Збережи його в «Паролях» або «Нотатках»: загублений ключ не відновить ніхто.')}</p>
    <Sheet open={enter} title={tr('Особистий ключ')} onClose={() => setEnter(false)} onSave={go} canSave={!!t.trim() && msg !== 'load'}>
      <div className="list form"><Field label={tr('Встав збережений ключ')} value={t} onChange={e => { setT(e.target.value); setMsg(''); }} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={80} /></div>
      <p className="foot" role="status">{msg === 'load' ? tr('Розшифровую…') : msg || tr('Розмови з хмари додадуться до тих, що вже є на цьому телефоні.')}</p>
    </Sheet></>;
}
