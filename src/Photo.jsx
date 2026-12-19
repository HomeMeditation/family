import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import * as S from './store.js';
import * as Pics from './pics.js';
import { shrinkFor } from './image.js';
import { Btn, toast } from './ui.jsx';
import { view } from './Viewer.jsx';
import { tr } from './i18n.js';

// Фото зі сховища; tap — відкрити на весь екран
export function Photo({ id, alt, tap }) {
  const [src, set] = useState(() => Pics.peek(id)), [bad, setBad] = useState(false);
  const get = () => { setBad(false); Pics.load(id).then(set, () => setBad(true)); };
  useEffect(() => { if (!src) get(); }, []);
  if (!src) return bad && tap ? <button type="button" className="photo none" onClick={get}>{tr('Фото ще не завантажилося. Спробувати знову')}</button> : <span className="photo none" />;
  return tap ? <button type="button" className="photo" aria-label={tr`${alt}: відкрити на весь екран`} onClick={e => view(e.currentTarget.firstChild, { save: true })}><img src={src} alt={alt} /></button> : <img className="photo" src={src} alt={alt} />;
}

// Фото у формі: вибрати, замінити, прибрати. save(write) зберігає зображення, передає його назву в запис і стирає старе
export function usePhoto(item, max) {
  const [pic, setPic] = useState(item?.pic || ''), [fresh, setFresh] = useState(''), [busy, setBusy] = useState(false);
  const pick = async x => { setBusy(true); try { setFresh(await shrinkFor(x, max)); } catch { toast(tr('Це фото не вдалося відкрити')); } finally { setBusy(false); } };
  const save = async write => {
    setBusy(true);
    try { const id = fresh ? await Pics.add(fresh) : pic; write(id); if (item.pic && item.pic !== id) S.dropPic(item.pic); return true; }
    catch { setBusy(false); toast(tr('Фото не збереглося. Перевір, чи є місце на телефоні')); return false; }
  };
  return { pic, fresh, busy, any: !!(pic || fresh), pick, none: () => { setFresh(''); setPic(''); }, save };
}
export function PhotoPick({ ph, alt }) {
  const file = useRef(null), onFile = e => { const x = e.target.files[0]; e.target.value = ''; if (x) ph.pick(x); };
  return <>
    <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    {ph.fresh ? <img className="photo" src={ph.fresh} alt={tr('Вибране фото')} /> : ph.pic && <Photo key={ph.pic} id={ph.pic} alt={alt} tap />}
    <div className={'mem-pick' + (ph.any ? ' two' : '')}><Btn kind={ph.any ? '' : 'wide'} disabled={ph.busy} onClick={() => file.current.click()}>{!ph.any && <ImagePlus aria-hidden="true" />}{ph.busy ? tr('Зачекай…') : ph.any ? tr('Інше фото') : tr('Додати фото')}</Btn>
      {ph.any && <Btn onClick={ph.none}>{tr('Без фото')}</Btn>}</div>
  </>;
}
