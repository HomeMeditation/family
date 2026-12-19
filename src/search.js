// Пошук страв на самому телефоні: прощає помилки, різні закінчення, російські літери й не ту розкладку.
const SAME = { ё: 'е', є: 'е', э: 'е', ы: 'и', і: 'и', ї: 'и', й: 'и', ґ: 'г', щ: 'ш', ь: '', ъ: '', ʼ: '' };
export const norm = s => s.toLowerCase().replace(/[’'ʼ`]/g, '').replace(/[ёєэыіїйґщьъ]/g, c => SAME[c]).normalize('NFD').replace(/\p{M}/gu, '').replace(/(\p{L})\1/gu, '$1');
const STOP = new Set(['з', 'зи', 'из', 'та', 'и', 'в', 'у', 'на', 'по', 'до', 'для', 'с', 'со', 'а', 'with', 'and', 'the', 'of', 'in', 'рецепт', 'рецепти', 'страва', 'страви', 'recipe'].map(norm));
export const words = s => norm(s).split(/[^\p{L}\p{N}]+/u).filter(w => w && !STOP.has(w));

const EN = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.', UA = 'йцукенгшщзхїфівапролджєячсмитьбю';
const swap = (s, from, to) => [...s.toLowerCase()].map(c => { const i = from.indexOf(c); return i < 0 ? c : to[i]; }).join('');
export const relayout = s => (/[а-яіїєґ]/i.test(s) ? swap(s, UA, EN) : swap(s, EN, UA));

// Відстань із перестановкою сусідніх літер; далі за max не рахуємо
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    if (Math.min(...c) > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}
// Закінчення відмінків (уже після norm) і прикметників: «гриби» — «грибний»
const END = new Set(['', 'а', 'я', 'и', 'у', 'ю', 'о', 'е', 'ою', 'ею', 'ом', 'ем', 'ам', 'ям', 'ами', 'ями', 'ах', 'ях', 'ив', 'ов', 'ови', 'ого', 'ому', 'их', 'им', 'ими', 's', 'es'].map(norm)), ADJ = /^(н|ов|ев)(и|а|е|у|ою|ого|их|им)$/;
// Те саме слово в іншому відмінку чи числі, без здогадів про помилки
export const same = (a, b) => { if (a === b) return true; let n = 0; while (n < a.length && a[n] === b[n]) n++; return n >= 3 && END.has(a.slice(n)) && END.has(b.slice(n)); };
// Наскільки слово запиту схоже на слово страви: 1 — те саме, 0 — ні
export function like(q, w) {
  if (q === w) return 1;
  if (q.length >= 2 && w.startsWith(q)) return 0.92;
  if (q.length < 4 || w.length < 3) return 0;
  // закінчення: «куркою» — «курка», «грибами» — «гриби»
  let n = 0; while (n < q.length && q[n] === w[n]) n++;
  if (n >= 3 && END.has(q.slice(n)) && END.has(w.slice(n))) return 0.86;
  if (n >= 4 && END.has(q.slice(n)) && ADJ.test(w.slice(n))) return 0.7;
  const max = q.length < 5 ? 1 : q.length < 9 ? 2 : 3, cut = w.length > q.length + 1 ? w.slice(0, q.length) : w;
  if (q[0] !== w[0] && q.length < 6) return 0;
  const d = Math.min(dist(q, w, max), cut === w ? 9 : dist(q, cut, max - 1) + 0.5);
  return d <= max ? Math.max(0, 0.82 - d * 0.14) : 0;
}

// doc: { t: слова назви, e: англійської назви, i: слова продуктів, c: категорії }
const best = (q, list) => { let m = 0; for (const w of list) { const s = like(q, w); if (s > m) { m = s; if (s === 1) break; } } return m; };
export const SURE = 0.66; // у середньому не більше однієї помилки на слово
// s — для порядку, m — наскільки слова справді збіглися
export function rank(docs, query) {
  const q = words(query); if (!q.length) return [];
  const out = [];
  for (const d of docs) {
    let sum = 0, raw = 0;
    for (const w of q) {
      const t = Math.max(best(w, d.t), best(w, d.e) * 0.98), i = t > 0.9 ? 0 : best(w, d.i), c = t > 0.9 ? 0 : best(w, d.c);
      const s = Math.max(t, i > 0.75 ? i * 0.6 : 0, c > 0.75 ? c * 0.65 : 0);
      if (!s) { sum = 0; break; }
      sum += s + (t > 0.8 && best(w, d.c) > 0.8 ? 0.1 : 0); raw += Math.max(t, i, c);
    }
    if (sum) out.push({ s: sum / q.length - Math.min(d.t.length, 12) * 0.004, m: raw / q.length, d });
  }
  // Якщо є певні збіги, здогадки не показуємо
  const sure = out.filter(x => x.m >= SURE);
  return (sure.length ? sure : out).sort((a, b) => b.s - a.s);
}
