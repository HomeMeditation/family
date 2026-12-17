// Звуки за дотиком: муркотіння нашого кота (purr.m4a) і бульбашка на галочках (pop.wav). Вбудовані в код, тож є й без інтернету.
// Вимикаються в налаштуваннях окремо на кожному телефоні.
import purr from './purr.m4a?inline';
import pop from './pop.wav?inline';

const KEY = 'family-sound', ready = {};
export const isOn = () => localStorage.getItem(KEY) !== 'off';
export function setOn(on) { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off'); if (on) play('pop'); }

let ctx, idle;
const FILE = { purr, pop }, decode = k => ctx.decodeAudioData(Uint8Array.from(atob(FILE[k].split(',')[1]), c => c.charCodeAt(0)).buffer);
// Викликати просто з дотику: інакше iPhone не дозволить звук. Збій звуку ніколи не має завадити самій дії.
export async function play(k) {
  const C = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!C || !isOn()) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';      // не перериває музику й мовчить у беззвучному режимі
    ctx ||= new C(); clearTimeout(idle);
    const awake = ctx.state === 'running' ? null : ctx.resume();      // одразу, поки триває дотик
    const buffer = ready[k] ||= await decode(k); await awake;
    const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(ctx.destination); s.start();
    clearTimeout(idle); idle = setTimeout(() => ctx.suspend().catch(() => {}), 4000);
  } catch { /* без звуку */ }
}
