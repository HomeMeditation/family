import { useState } from 'react';
import * as P from './push.js';
import { getCode } from './sync.js';
import { Btn, Sheet } from './ui.jsx';
import { tr } from './i18n.js';

// Стирає з цього телефона лише своє: на тій самій адресі живуть інші застосунки, їхні дані не чіпаємо.
const ours = k => k.startsWith('family-') && k !== 'family-lang';      // мова лишається: вона про телефон, а не про записи
const clear = (name, store) => new Promise(ok => {
  const r = indexedDB.open(name); r.onerror = ok;
  r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(store)) { d.close(); return ok(); } const t = d.transaction(store, 'readwrite'); t.objectStore(store).clear(); t.oncomplete = t.onerror = t.onabort = () => { d.close(); ok(); }; };
});
const soon = p => Promise.race([p, new Promise(ok => setTimeout(ok, 6000))]).catch(() => {});
export async function wipe() {
  if (P.supported() && P.prefs()) await soon(P.disable());      // щоб сервер більше не писав сюди
  const has = (await indexedDB.databases?.())?.map(d => d.name);
  for (const [name, store] of [['family-ai', 'kv'], ['family-pics', 'pics']]) if (!has || has.includes(name)) await soon(clear(name, store));
  if (globalThis.caches) for (const k of (await caches.keys()).filter(ours)) await caches.delete(k);
  Object.keys(localStorage).filter(ours).forEach(k => localStorage.removeItem(k));      // останнім, одразу перед перезапуском
  location.replace(import.meta.env.BASE_URL);
}

export default function Wipe({ kind = 'bad wide' }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  return <><Btn kind={kind} onClick={() => setOpen(true)}>{tr('Почати спочатку')}</Btn>
    <Sheet open={open} title={tr('Почати спочатку?')} onClose={() => !busy && setOpen(false)}>
      <p className="lead">{tr('З цього телефона зникнуть усі записи «Мурмяу», фото й розмови з котиком.')}</p>
      <p className="foot">{getCode() ? tr('Те, що вже у хмарі, лишиться там. Щоб повернутися, потрібні сімейний код і ключ розмов, тож спершу збережи їх.') : tr('Сімейного коду тут немає, тож повернути записи можна буде лише з файлу копії.')}</p>
      <Btn kind="bad wide" disabled={busy} onClick={() => { setBusy(true); wipe(); }}>{busy ? tr('Стираю…') : tr('Так, стерти')}</Btn>
    </Sheet></>;
}
