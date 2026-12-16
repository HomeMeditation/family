import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ImagePlus, Paintbrush, X } from 'lucide-react';
import * as S from './store.js';
import * as AI from './ai.js';
import { shrink } from './image.js';
import CatLamp from './CatLamp.jsx';
import { Btn, Sheet, toast } from './ui.jsx';

const IDEAS = [['Придумай просту вечерю з курки й гречки', false], ['Як вивести пляму з дивана?', false], ['Намалюй затишну вітальню в пастельних тонах', true], ['Куди піти вдвох у вихідні?', false]];

// Простий набір розмітки: заголовки, списки, жирний текст
const bold = t => t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x));
const Text = ({ t }) => t.split('\n').filter(l => l.trim()).map((l, i) => {
  const h = /^#+\s+(.*)/.exec(l), li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(l);
  return h ? <h3 key={i}>{bold(h[1])}</h3> : li ? <p key={i} className="li"><i>{li[1] ? li[1] + '.' : '•'}</i><span>{bold(li[2])}</span></p> : <p key={i}>{bold(l)}</p>;
});

async function saveImage(src) {
  const blob = await (await fetch(src)).blob(), file = new File([blob], `dim-${Date.now()}.${blob.type.split('/')[1]}`, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function Assistant({ open, onClose }) {
  const [list, setList] = useState(null), [t, setT] = useState(''), [img, setImg] = useState(null), [draw, setDraw] = useState(false), [busy, setBusy] = useState(false);
  const file = useRef(null), end = useRef(null), turn = useRef(0);
  useEffect(() => { AI.load().then(l => setList(x => x || l)); }, []);
  useEffect(() => { if (open && list?.length) requestAnimationFrame(() => {
    // довгу відповідь читають з початку, тож показуємо її верх, а не кінець
    const last = !busy && list.at(-1).who === 'ai' && end.current?.previousElementSibling;
    (last || end.current)?.scrollIntoView({ block: last ? 'start' : 'end' });
  }); }, [open, list, busy]);
  const set = l => { setList(l); AI.store(l); };

  const run = async (l, d) => {
    const n = ++turn.current;
    set(l); setBusy(d ? 'draw' : 'think');
    const a = await AI.ask(l, d);
    if (n !== turn.current) return;      // розмову тим часом очистили
    setBusy(false); set([...l, { id: S.uid(), who: 'ai', ...a, draw: d }]);
  };
  const send = (text = t.trim(), d = draw) => {
    if (busy || !list || (!text && !img)) return;
    run([...list, { id: S.uid(), who: 'me', text, img: img || undefined }], d && !!text);
    setT(''); setImg(null);
  };
  const again = m => run(list.filter(x => x !== m), m.draw);
  const clear = () => { const old = list; turn.current++; setBusy(false); set([]); toast('Розмову очищено', () => set(old)); };
  const onFile = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { setImg(await shrink(f, 1280)); } catch { toast('Це фото не вдалося відкрити'); } };

  return <Sheet open={open} title="Помічник" onClose={onClose} className="tall" foot={
    <div className="composer">
      {img && <div className="attached"><img src={img} alt="Додане фото" /><button type="button" className="round" aria-label="Прибрати фото" onClick={() => setImg(null)}><X /></button></div>}
      <textarea rows={1} value={t} onChange={e => setT(e.target.value)} aria-label="Повідомлення" placeholder={draw ? 'Що намалювати?' : 'Запитай про що завгодно'} maxLength={6000} />
      <div className="tools">
        <button type="button" className="round" aria-label="Додати фото" onClick={() => file.current.click()}><ImagePlus /></button>
        <button type="button" className="draw" aria-pressed={draw} onClick={() => setDraw(!draw)}><Paintbrush aria-hidden="true" />Малювати</button>
        <button type="button" className="round main" aria-label="Надіслати" disabled={busy || !list || (!t.trim() && !img)} onClick={() => send()}><ArrowUp /></button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
    </div>}>
    {list && !list.length && !busy ? <div className="hello"><CatLamp className="small" /><b>Чим допомогти?</b><p>Рецепти, дім, ідеї, поради. Можна додати фото або попросити малюнок.</p>
      {IDEAS.map(([x, d]) => <Btn key={x} kind="wide soft" onClick={() => send(x, d)}>{x}</Btn>)}
      <small>Запитання й фото йдуть до Gemini від Google, тож не пиши тут паролів і даних карток. Історія розмови лишається тільки на цьому телефоні.</small></div>
      : <div className="chat">
        <button type="button" className="link" onClick={clear}>Почати нову розмову</button>
        {list?.map(m => <div key={m.id} className={'msg ' + m.who}>
          {m.img && <img src={m.img} alt={m.who === 'me' ? 'Твоє фото' : 'Малюнок помічника'} />}
          {m.hungry ? <div className="hungry"><CatLamp hungry className="small" /><b>Котик зголоднів</b><p>{m.err}</p></div> : m.err ? <p className="late">{m.err}</p> : m.text && <Text t={m.text} />}
          {m.recipe && <div className="two"><Btn kind="main" onClick={() => { const n = S.addShop(m.recipe.ing.map(i => i.name)); toast(n ? `Додано в покупки: ${n}` : 'Усе це вже є у списку'); }}>У покупки</Btn>
            <Btn onClick={() => { if (S.list('recipe').some(r => r.chat === m.id)) return toast('Цей рецепт уже збережено'); S.put('recipe', { ...m.recipe, chat: m.id }); toast('Збережено в наші рецепти'); }}>Зберегти рецепт</Btn></div>}
          {m.who === 'ai' && m.img && <Btn kind="wide" onClick={() => saveImage(m.img)}>Зберегти малюнок</Btn>}
          {m.err && m === list.at(-1) && <Btn onClick={() => again(m)}>{m.hungry ? 'Вже погодовано' : 'Спробувати ще раз'}</Btn>}
        </div>)}
        {busy && <p className="state" role="status">{busy === 'draw' ? 'Малюю, це до хвилини…' : 'Думаю…'}</p>}
        <div ref={end} />
      </div>}
  </Sheet>;
}
