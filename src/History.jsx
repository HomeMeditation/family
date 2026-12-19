import { useState } from 'react';
import { History as Clock } from 'lucide-react';
import * as S from './store.js';
import { Btn, Empty, Group, Sheet } from './ui.jsx';
import { tr } from './i18n.js';

// Історія однакова в «Справах», «Їжі» та в кота. Хто саме щось зробив, свідомо не показуємо ніде.
const PART = 14;      // скільки днів видно одразу
export const HistoryButton = ({ onClick }) => <button type="button" className="glass tool" aria-label={tr('Історія')} onClick={onClick}><Clock /></button>;

// items — найновіші спершу; at(x) — коли це сталося; row(x) малює рядок, day(список, день) — увесь день одним рядком
export function HistorySheet({ open, onClose, head, part, ...p }) {
  return <Sheet open={open} title={tr('Історія')} onClose={onClose} className="tall">{head}<Days key={part} {...p} /></Sheet>;
}
function Days({ items, at, row, day, empty }) {
  const [n, setN] = useState(PART), days = S.byDay(items, at);
  if (!days.length) return <Empty title={tr('Поки порожньо')} text={empty} />;
  const shown = days.slice(0, n);
  return <>
    {day ? <Group>{shown.map(([d, list]) => day(list, d))}</Group> : shown.map(([d, list]) => <Group key={d} title={S.dateLabel(d)}>{list.map(row)}</Group>)}
    {days.length > n && <Btn kind="wide gap-top" onClick={() => setN(n + PART)}>{tr('Показати раніше')}</Btn>}
  </>;
}
