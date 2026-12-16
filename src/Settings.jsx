import { useRef, useState } from 'react';
import * as S from './store.js';
import * as Y from './sync.js';
import * as P from './push.js';
import * as T from './theme.js';
import * as V from './vault.js';
import * as Pics from './pics.js';
import { JoinSheet } from './App.jsx';
import { Btn, Field, Seg, Sheet, Switch, toast, useStore } from './ui.jsx';

export default function Settings({ open, onClose }) { return <Sheet open={open} title="Налаштування" onClose={onClose}><Body /></Sheet>; }
function Body() {
  useStore();
  const [f, set] = useState(() => { const { a, b, cat } = S.home(); return { a, b, cat }; });
  const [order] = useState(S.pair); // перемикач не переставляємо просто під пальцем
  const file = useRef(null);
  const [mode, setMode] = useState(T.getMode);
  const on = k => e => { const v = e.target.value; set({ ...f, [k]: v }); if (v.trim()) S.patch('home', { [k]: v.trim() }); };
  const save = async () => {
    const fl = new File([JSON.stringify({ app: 'family', records: await Pics.wholeAll(S.all()) })], `dim-${S.iso()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl] }); } catch { /* скасовано */ } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fl), download: fl.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; try { const j = JSON.parse(await x.text()); if (j.app !== 'family') throw 0; toast(`Оновлено записів: ${S.merge(await Pics.absorb(j.records), true)}`); } catch { toast('Це не файл копії «Дому»'); } };
  return <>
    <p className="label">Цей телефон</p>
    <Seg label="Чий це телефон" value={S.getMe()} onChange={S.setMe} options={order.map(w => [w, S.nameOf(w)])} />
    <div className="list form">
      {S.pair().map(w => <Field key={w} label={S.roleOf(w)} value={f[w]} onChange={on(w)} maxLength={20} />)}
      <Field label="Кіт" value={f.cat} onChange={on('cat')} maxLength={20} />
    </div>
    <p className="label">Як котикові до тебе звертатися</p>
    <Seg label="Як котикові до тебе звертатися" value={S.formOf(S.getMe())} onChange={S.setForm} options={[['m', 'Він'], ['f', 'Вона']]} />
    <p className="label">Вигляд</p>
    <Seg label="Вигляд" value={mode} onChange={m => { T.setMode(m); setMode(m); V.soon(); }} options={[['auto', 'За часом'], ['day', 'День'], ['night', 'Вечір']]} />
    {mode === 'auto' && <p className="foot">Вечірній вигляд вмикається о {T.DAY_TO}:00 і триває до {T.DAY_FROM}:00.</p>}
    {Y.available && <Family />}
    {Y.getCode() && <Chats onLook={() => setMode(T.getMode())} />}
    <Push />
    <p className="label">Дані</p>
    <div className="two"><Btn onClick={save}>Зберегти копію</Btn><Btn onClick={() => file.current.click()}>Відкрити копію</Btn></div>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
    <p className="foot">{Y.getCode() ? '' : 'Зараз записи зберігаються лише на цьому телефоні. '}Рецепти з пошуку надає TheMealDB.</p>
  </>;
}

const STATUS = { off: 'Очікує', connecting: 'Підключаю…', ok: 'Синхронізовано', offline: 'Немає звʼязку. Зміни відправляться пізніше' };
function Family() {
  useStore();
  const [join, setJoin] = useState(false);
  const code = Y.getCode(), waiting = S.dirty().length;
  const share = async () => {
    const text = Y.prettyCode(code);
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* скасовано */ } return; }
    try { await navigator.clipboard.writeText(text); toast('Код скопійовано'); } catch { toast('Виділи код і скопіюй'); }
  };
  return <><p className="label">Два телефони</p>
    {code ? <>
      <div className="list form"><div className="field code"><label>Сімейний код</label><p>{Y.prettyCode(code)}</p></div></div>
      <p className="foot" role="status">{Y.getStatus() === 'ok' && waiting ? 'Відправляю зміни…' : STATUS[Y.getStatus()]}. Хто знає код, бачить усі записи, тож не показуй його стороннім.</p>
      <Btn kind="wide" onClick={share}>Надіслати код</Btn>
    </> : <div className="two"><Btn kind="main" onClick={Y.createFamily}>Створити код</Btn><Btn onClick={() => setJoin(true)}>Ввести код</Btn></div>}
    <JoinSheet open={join} onClose={() => setJoin(false)} warn />
  </>;
}

// Особистий ключ розмов. Показуємо його лише на дотик: екран може бачити хтось поруч.
function Chats({ onLook }) {
  const [show, setShow] = useState(false), [enter, setEnter] = useState(false), [t, setT] = useState(''), [msg, setMsg] = useState('');
  const k = V.prettyKey(V.key());
  const keep = async () => {
    try { if (navigator.share) await navigator.share({ text: `Дім, ключ розмов: ${k}` }); else { await navigator.clipboard.writeText(k); toast('Ключ скопійовано'); } V.setKept(); } catch (e) { if (e.name !== 'AbortError') toast('Виділи ключ і скопіюй'); }
  };
  const go = async () => {
    const c = V.cleanKey(t);
    if (!c) return setMsg('У ключі має бути 20 символів. Перевір, чи скопійовано повністю.');
    setMsg('load');
    try { if (await V.restore(c)) { setEnter(false); setMsg(''); setT(''); onLook(); toast('Розмови повернулися'); } else setMsg('За цим ключем розмов немає. Перевір його.'); }
    catch { setMsg('Немає звʼязку з базою. Перевір інтернет і спробуй ще раз.'); }
  };
  return <><p className="label">Розмови з котиком</p>
    {show && <div className="list form"><div className="field code"><label>Особистий ключ</label><p>{k}</p></div></div>}
    <div className={'two' + (show ? ' gap' : '')}>{show ? <Btn kind="main" onClick={keep}>Зберегти ключ</Btn> : <Btn onClick={() => setShow(true)}>Показати ключ</Btn>}<Btn onClick={() => setEnter(true)}>Ввести ключ</Btn></div>
    <p className="foot">Розмови у хмарі зашифровані, і прочитати їх можна лише з цим ключем. Збережи його в «Паролях» або «Нотатках»: загублений ключ не відновить ніхто.</p>
    <Sheet open={enter} title="Особистий ключ" onClose={() => setEnter(false)} onSave={go} canSave={!!t.trim() && msg !== 'load'}>
      <div className="list form"><Field label="Встав збережений ключ" value={t} onChange={e => { setT(e.target.value); setMsg(''); }} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={80} /></div>
      <p className="foot" role="status">{msg === 'load' ? 'Розшифровую…' : msg || 'Розмови з хмари додадуться до тих, що вже є на цьому телефоні.'}</p>
    </Sheet></>;
}

function Push() {
  useStore();
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const p = P.prefs();
  const run = fn => async () => { setBusy(true); setMsg(''); try { setMsg(await fn() || ''); } finally { setBusy(false); } };
  return <><p className="label">Сповіщення</p>
    {!P.supported() ? <p className="foot first">Щоб отримувати сповіщення, додай «Дім» на початковий екран і відкрий його з іконки.</p>
      : !Y.getCode() ? <p className="foot first">Спершу створи або введи сімейний код.</p>
      : !p ? <Btn kind="wide" disabled={busy} onClick={run(P.enable)}>{busy ? 'Вмикаю…' : 'Увімкнути сповіщення'}</Btn>
      : <><div className="list">{P.KINDS.map(([k, t]) => <Switch key={k} label={t} on={p[k] !== false} onChange={async v => { if (!await P.setPref(k, v)) toast('Не вдалося зберегти. Перевір інтернет'); }} />)}</div>
        <div className="two gap"><Btn disabled={busy} onClick={run(async () => await P.test() ? 'Пробне сповіщення надіслано.' : 'Не вдалося надіслати. Спробуй вимкнути й увімкнути сповіщення.')}>Перевірити</Btn><Btn disabled={busy} onClick={run(P.disable)}>Вимкнути</Btn></div></>}
    {msg && <p className="foot" role="status">{msg}</p>}
  </>;
}
