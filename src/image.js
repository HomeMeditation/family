// Зменшує фото перед збереженням чи відправленням.
import { tr } from './i18n.js';
export async function shrink(file, side = 900, q = 0.8) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}

// Для спогадів: запис у базі не може бути більшим за 700 000 символів
export async function shrinkFor(file, max = 560000) {
  for (const [side, q] of [[1400, 0.8], [1200, 0.74], [1000, 0.68], [800, 0.6]]) { const s = await shrink(file, side, q); if (s.length <= max) return s; }
  throw new Error(tr('завелике'));
}

// На айфоні відкриває «Поділитися», звідки зображення можна зберегти у «Фото».
export async function saveImage(src) {
  const blob = await (await fetch(src)).blob(), file = new File([blob], `dim-${Date.now()}.${blob.type.split('/')[1]}`, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
