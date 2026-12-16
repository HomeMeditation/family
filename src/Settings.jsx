import { useRef, useState } from 'react';
import * as S from './store.js';
import * as Y from './sync.js';
import * as P from './push.js';
import * as T from './theme.js';
import { JoinSheet } from './App.jsx';
import { Btn, Field, Seg, Sheet, Switch, toast, useStore } from './ui.jsx';

export default function Settings({ open, onClose }) { return <Sheet open={open} title="Налаштування" onClose={onClose}><Body /></Sheet>; }
function Body() {
  const [f, set] = useState(() => { const { a, b, cat } = S.home(); return { a, b, cat }; });
  const file = useRef(null);
  const [mode, setMode] = useState(T.getMode);
  const on = k => e => { const v = e.target.value; set({ ...f, [k]: v }); if (v.trim()) S.patch('home', { [k]: v.trim() }); };
  const save = async () => {
    const fl = new File([JSON.stringify({ app: 'family', records: S.all() })], `dim-${S.iso()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl] }); } catch { /* скасовано */ } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fl), download: fl.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; try { const j = JSON.parse(await x.text()); if (j.app !== 'family') throw 0; toast(`Оновлено записів: ${S.merge(j.records, true)}`); } catch { toast('Це не файл копії «Дому»'); } };
  return <>
    <p className="label">Цей телефон</p>
    <Seg label="Чий це телефон" value={S.getMe()} onChange={S.setMe} options={[['a', S.nameOf('a')], ['b', S.nameOf('b')]]} />
    <div className="list form">
      <Field label="Перше імʼя" value={f.a} onChange={on('a')} maxLength={20} />
      <Field label="Друге імʼя" value={f.b} onChange={on('b')} maxLength={20} />
      <Field label="Кіт" value={f.cat} onChange={on('cat')} maxLength={20} />
    </div>
    <p className="label">Вигляд</p>
    <Seg label="Вигляд" value={mode} onChange={m => { T.setMode(m); setMode(m); }} options={[['auto', 'За часом'], ['day', 'День'], ['night', 'Вечір']]} />
    {mode === 'auto' && <p className="foot">Вечірній вигляд вмикається о {T.DAY_TO}:00 і триває до {T.DAY_FROM}:00.</p>}
    {Y.available && <Family />}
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
