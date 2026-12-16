import { useRef, useState } from 'react';
import * as S from './store.js';
import { Btn, Field, Seg, Sheet, toast } from './ui.jsx';

export default function Settings({ open, onClose }) { return <Sheet open={open} title="Налаштування" onClose={onClose}><Body /></Sheet>; }
function Body() {
  const [f, set] = useState(() => { const { a, b, cat } = S.home(); return { a, b, cat }; });
  const file = useRef(null);
  const on = k => e => { const v = e.target.value; set({ ...f, [k]: v }); if (v.trim()) S.patch('home', { [k]: v.trim() }); };
  const save = async () => {
    const fl = new File([JSON.stringify({ app: 'family', records: S.all() })], `dim-${S.iso()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl] }); } catch { /* скасовано */ } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(fl), download: fl.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async e => { const x = e.target.files[0]; e.target.value = ''; if (!x) return; try { const j = JSON.parse(await x.text()); if (j.app !== 'family') throw 0; toast(`Оновлено записів: ${S.merge(j.records)}`); } catch { toast('Це не файл копії «Дому»'); } };
  return <>
    <p className="label">Цей телефон</p>
    <Seg label="Чий це телефон" value={S.getMe()} onChange={S.setMe} options={[['a', S.nameOf('a')], ['b', S.nameOf('b')]]} />
    <div className="list form">
      <Field label="Перше імʼя" value={f.a} onChange={on('a')} maxLength={20} />
      <Field label="Друге імʼя" value={f.b} onChange={on('b')} maxLength={20} />
      <Field label="Кіт" value={f.cat} onChange={on('cat')} maxLength={20} />
    </div>
    <p className="label">Дані</p>
    <div className="two"><Btn onClick={save}>Зберегти копію</Btn><Btn onClick={() => file.current.click()}>Відкрити копію</Btn></div>
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
    <p className="foot">Зараз записи зберігаються лише на цьому телефоні. Рецепти з пошуку надає TheMealDB.</p>
  </>;
}
