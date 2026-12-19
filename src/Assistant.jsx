import { useEffect, useRef, useState } from 'react';
import { ArrowUp, History, ImagePlus, MessageCircle, Trash2, X } from 'lucide-react';
import * as S from './store.js';
import * as AI from './ai.js';
import * as V from './vault.js';
import { saveImage, shrink } from './image.js';
import { view } from './Viewer.jsx';
import CatLamp from './CatLamp.jsx';
import { Btn, DoBtn, Sheet, toast } from './ui.jsx';
import { Tip } from './Us.jsx';
import { more, remember } from './us.js';
import { tr } from './i18n.js';

// Простий набір розмітки: заголовки, списки, жирний текст
const bold = t => t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x));
const Text = ({ t }) => t.split('\n').filter(l => l.trim()).map((l, i) => {
  const h = /^#+\s+(.*)/.exec(l), li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(l);
  return h ? <h3 key={i}>{bold(h[1])}</h3> : li ? <p key={i} className="li"><i>{li[1] ? li[1] + '.' : '•'}</i><span>{bold(li[2])}</span></p> : <p key={i}>{bold(l)}</p>;
});

// Відповідь зʼявляється поступово, ніби її друкують: коротка неквапно, довга не довше кількох секунд.
// Незакритий **жирний** закриваємо, щоб зірочки не миготіли.
const part = (t, n) => {
  const x = t.slice(0, n).replace(/(^|[^*])\*$/, '$1');
  return (x.split('**').length - 1) % 2 ? (x.endsWith('**') ? x.slice(0, -2) : x + '**') : x;
};
function Typed({ t, onStep, onDone }) {
  const [n, setN] = useState(0), cb = useRef({}); cb.current = { onStep, onDone };
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return cb.current.onDone();
    const ms = Math.min(6000, Math.max(500, t.length * 14)), from = performance.now(); let id;
    const step = now => { const k = Math.min(1, (now - from) / ms); setN(Math.ceil(k * t.length)); if (k < 1) id = requestAnimationFrame(step); else cb.current.onDone(); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [t]);
  useEffect(() => cb.current.onStep(), [n]);
  return <div className="typed"><Text t={part(t, n)} /></div>;
}
const Dots = () => <span className="dots" aria-hidden="true"><i /><i /><i /></span>;

const Pic = ({ src, alt, save }) => <button type="button" className="pic" aria-label={tr`${alt}: відкрити на весь екран`} onClick={e => view(e.currentTarget.firstChild, { save })}><img src={src} alt={alt} /></button>;

const when = t => { const d = S.iso(new Date(t)); return d === S.iso() ? S.time(t) : `${S.dateLabel(d)}, ${S.time(t)}`; };
const ChatRow = ({ c, onOpen, onDelete }) => <div className="row">
  <button type="button" className="row-main" onClick={() => onOpen(c)}><span className="row-icon" aria-hidden="true"><MessageCircle /></span><span className="row-text"><span className="row-title one">{c.title}</span><span className="row-sub">{when(c.upd)}</span></span></button>
  {onDelete && <button type="button" className="trash" aria-label={tr`Видалити розмову: ${c.title}`} onClick={() => onDelete(c)}><Trash2 /></button>}
</div>;
const blank = () => ({ id: S.uid(), list: [] });

// start(ask) — свій початок розмови замість привітання, наприклад «Котик радить» у «Справах»
export default function Assistant({ open, onClose, start }) {
  const [chat, setChat] = useState(blank), [index, setIndex] = useState([]), [all, setAll] = useState(false);
  const [t, setT] = useState(''), [img, setImg] = useState(null), [waits, setWaits] = useState({}), [typing, setTyping] = useState(null);
  const file = useRef(null), end = useRef(null), held = useRef(false), gone = useRef(new Set()), shown = useRef(null), unseen = useRef(null);
  const list = chat.list, busy = waits[chat.id];      // відповіді чекає кожна розмова окремо
  shown.current = open ? chat.id : null;
  const cur = useRef(chat); cur.current = chat;
  useEffect(() => { AI.chats().then(setIndex); V.watch(setIndex); return () => V.watch(() => {}); }, []);
  // Щоразу нова розмова. Виняток — коли відповідь на попередню ще готується або прийшла, поки вікно було закрите.
  const was = useRef(open);
  if (open !== was.current) { was.current = open; if (open) { if (all) setAll(false); if (list.length && !busy && unseen.current !== chat.id) setChat(blank()); unseen.current = null; } }
  useEffect(() => { if (open && !all && list.length) requestAnimationFrame(() => {
    // довгу відповідь читають з початку, тож показуємо її верх, а не кінець
    const last = !busy && list.at(-1).who === 'ai' && end.current?.previousElementSibling;
    (last || end.current)?.scrollIntoView({ block: last ? 'start' : 'end' });
  }); }, [open, all, list, busy]);
  // Поки друкується, тримаємо відповідь у полі зору, але не заважаємо, якщо людина гортає сама.
  const follow = () => { if (!held.current) end.current?.previousElementSibling?.scrollIntoView({ block: 'start' }); };
  const hold = () => { held.current = true; };
  const set = c => { c = { ...c, upd: Date.now() }; if (cur.current.id === c.id) setChat(c); AI.save(c).then(ix => (ix ? (setIndex(ix), V.soon()) : toast(tr('Розмова не збереглася: на телефоні бракує місця')))); };
  const wait = (id, w) => setWaits(x => ({ ...x, [id]: w }));

  const run = async (c, plan) => {
    set(c); setTyping(null); wait(c.id, 'think');
    const a = await AI.ask(c.list, plan, p => wait(c.id, p.mode === 'talk' ? 'think' : 'draw'));
    wait(c.id, undefined);
    if (gone.current.has(c.id)) return;      // розмову тим часом видалили
    const m = { id: S.uid(), who: 'ai', ...a };
    if (shown.current === c.id) { held.current = false; if (a.text) setTyping(m.id); } else unseen.current = c.id;
    if (a.ideas) remember(a.ideas);
    set({ ...c, list: [...c.list, m] });
  };
  const ask = q => run({ ...chat, list: [{ id: S.uid(), who: 'me', ...q }] });
  const another = () => { const q = list.findLast(m => m.ctx); run({ ...chat, list: [...list, { id: S.uid(), who: 'me', ...more(q?.cat, q?.mood) }] }); };
  const first = start && !list.length;
  const send = (text = t.trim()) => {
    if (busy || (!text && !img)) return;
    run({ ...chat, list: [...list, { id: S.uid(), who: 'me', text, img: img || undefined }] });
    setAll(false); setT(''); setImg(null);
  };
  const again = m => run({ ...chat, list: list.filter(x => x !== m) }, m?.plan);
  const fresh = () => { setTyping(null); setAll(false); if (list.length) setChat(blank()); };
  const pick = async c => { const x = c.id === chat.id ? chat : await AI.open(c.id); if (!x) return toast(tr('Цю розмову не вдалося відкрити')); setTyping(null); setChat(x); setAll(false); };
  const remove = async c => {
    const x = await AI.open(c.id); gone.current.add(c.id);
    const ix = await AI.drop(c.id); if (ix) { setIndex(ix); V.soon(); }
    if (cur.current.id === c.id) setChat(blank());
    toast(tr('Розмову видалено'), x && (() => { gone.current.delete(c.id); AI.save(x).then(n => { if (n) { setIndex(n); V.soon(); } }); }));
  };
  const onFile = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { setImg(await shrink(f, 1280)); } catch { toast(tr('Це фото не вдалося відкрити')); } };

  return <Sheet open={open} title={all ? tr('Розмови') : first ? tr('Котик радить') : tr('Котик')} onClose={onClose} className="tall" right={<button type="button" className={'round' + (all ? ' main' : '')} aria-label={tr('Усі розмови')} aria-pressed={all} onClick={() => setAll(!all)}><History /></button>} foot={all || first ? null :
    <div className="composer">
      {img && <div className="attached"><Pic src={img} alt={tr('Додане фото')} /><button type="button" className="round" aria-label={tr('Прибрати фото')} onClick={() => setImg(null)}><X /></button></div>}
      <textarea rows={1} value={t} onChange={e => setT(e.target.value)} aria-label={tr('Повідомлення')} placeholder={tr('Запитай або попроси намалювати')} maxLength={6000} />
      <div className="tools">
        <button type="button" className="round" aria-label={tr('Додати фото')} onClick={() => file.current.click()}><ImagePlus /></button>
        <button type="button" className="round main" aria-label={tr('Надіслати')} disabled={!!busy || (!t.trim() && !img)} onClick={() => send()}><ArrowUp /></button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    </div>}>
    {all ? <><Btn kind="main wide" onClick={fresh}>{tr('Нова розмова')}</Btn>
      {index.length ? <div className="list chats">{index.map(c => <ChatRow key={c.id} c={c} onOpen={pick} onDelete={remove} />)}</div> : <p className="state">{tr('Тут зʼявляться твої розмови')}</p>}
      {index.length > 0 && !V.kept() && <p className="foot">{tr('Збережи особистий ключ: «Налаштування» → «Розмови з котиком». Без нього розмови не повернути на новий телефон.')}</p>}</>
      : first ? start(ask) : !list.length ? <div className="hello"><CatLamp className="small" /><b>{tr('Чим допомогти?')}</b><p>{tr('Рецепти, дім, ідеї, поради. Можна додати фото або попросити малюнок.')}</p>
      {!S.formOf(S.getMe()) && <div className="recent"><h3>{tr('Як до тебе звертатися?')}</h3><div className="two"><Btn onClick={() => S.setForm('m')}>{tr('Він')}</Btn><Btn onClick={() => S.setForm('f')}>{tr('Вона')}</Btn></div></div>}
      <small>{tr('Запитання й фото йдуть до Gemini від Google, тож не пиши тут паролів і даних карток. Тексти розмов зберігаються у хмарі зашифрованими, зображення — лише на цьому телефоні.')}</small></div>
      : <div className="chat" onPointerDown={hold} onWheel={hold}>
        <button type="button" className="link" onClick={fresh}>{tr('Нова розмова')}</button>
        {list.map(m => <div key={m.id} className={'msg ' + m.who + (m.ideas ? ' wide' : '')}>
          {m.img && <Pic src={m.img} alt={m.who === 'me' ? tr('Твоє фото') : tr('Малюнок котика')} save={m.who === 'ai'} />}
          {m.lost && !m.img && <p className="lost">{tr`${m.who === 'me' ? tr('Фото') : tr('Малюнок')} у хмарі не зберігається`}</p>}
          {m.hungry ? <div className="hungry"><CatLamp hungry className="small" /><b>{tr('Котик зголоднів')}</b><p>{m.err}</p></div> : m.err ? <p className="late">{m.err}</p> : m.text && (m.id === typing ? <Typed t={m.text} onStep={follow} onDone={() => setTyping(null)} /> : <Text t={m.text} />)}
          {m.ideas && m.id !== typing && m.ideas.map((x, i) => <Tip key={x.title} x={x} i={i} />)}
          {m.ideas && m.id !== typing && m === list.at(-1) && !busy && <Btn kind="wide" onClick={another}>{tr('Порадь ще')}</Btn>}
          {m.recipe && m.id !== typing && <div className="two"><DoBtn kind="main" text={tr('У покупки')} did={tr('У списку')} on={S.inShop(m.recipe.ing.map(i => i.name))} onClick={() => S.addShop(m.recipe.ing.map(i => i.name))} />
            <DoBtn text={tr('Зберегти рецепт')} did={tr('Збережено')} on={S.list('recipe').some(r => r.chat === m.id)} onClick={() => S.put('recipe', { ...m.recipe, chat: m.id })} /></div>}
          {m.who === 'ai' && m.img && <Btn kind="wide" onClick={() => saveImage(m.img)}>{tr('Зберегти малюнок')}</Btn>}
          {m.err && m === list.at(-1) && <Btn onClick={() => again(m)}>{m.hungry ? tr('Вже погодовано') : tr('Спробувати ще раз')}</Btn>}
        </div>)}
        {!busy && list.at(-1).who === 'me' && <Btn onClick={() => again()}>{tr('Отримати відповідь')}</Btn>}
        {busy && <p className="state" role="status">{busy === 'draw' ? tr('Малюю, це до хвилини') : tr('Думаю')}<Dots /></p>}
        <div ref={end} />
      </div>}
  </Sheet>;
}
