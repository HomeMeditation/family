// Життя котика на головній: переважно спить, зрідка ворушиться, підглядає, позіхає чи бачить сон.
// Рух — це кілька поз [назва, скільки мс тримати]; переходи між позами малює CSS (.lamp[data-pose]).
// '' — спить. Тож будь-який рух можна перервати дотиком, і нічого не смикнеться.
export const ACTS = {
  ear: [['ear', 130], ['', 150], ['ear', 130]],
  tail: [['tail', 750], ['', 750], ['tail', 750]],
  peek: [['peek', 2200]],
  look: [['look', 2600], ['', 1500], ['look', 2400]],      // повільне кліпання: очі закриті довше, ніж заплющуються
  yawn: [['yawn', 1900], ['', 500], ['ear', 130]],
  fish: [['fish', 4800]], heart: [['heart', 4800]], yarn: [['yarn', 4800]],      // сни
  joy: [['joy', 2400], ['happy', 1600], ['joy', 1800]],      // усі справи на сьогодні зроблено
};
const DREAMS = ['fish', 'heart', 'yarn'], SMALL = ['ear', 'tail'];
// Що ймовірніше о цій порі: зранку позіхає, вдень частіше дивиться, уночі майже весь час спить і бачить сни.
const TIMES = {
  morning: { ear: 4, tail: 3, peek: 2, look: 3, yawn: 4, dream: 0.5 },
  day: { ear: 5, tail: 4, peek: 3, look: 3, yawn: 1.5, dream: 1 },
  night: { ear: 5, tail: 3, peek: 0.7, look: 0, yawn: 0.5, dream: 4 },
};
export const timeOf = h => (h >= 22 || h < 6 ? 'night' : h < 11 ? 'morning' : 'day');
export const GAP = { morning: [8000, 16000], day: [8000, 16000], night: [14000, 26000] };
export const nextWait = (time, rnd = Math.random) => GAP[time][0] + rnd() * (GAP[time][1] - GAP[time][0]);
// Дрібні рухи можуть повторитися поспіль, більші ні; два сни поспіль теж не сняться.
export function nextAct(time, last, rnd = Math.random) {
  const was = DREAMS.includes(last) ? 'dream' : last, can = Object.entries(TIMES[time]).filter(([k]) => SMALL.includes(k) || k !== was);
  let x = rnd() * can.reduce((s, [, w]) => s + w, 0), act = 'ear';
  for (const [k, w] of can) if ((x -= w) < 0) { act = k; break; }
  return act === 'dream' ? DREAMS[Math.floor(rnd() * DREAMS.length)] : act;
}
// Вітання: вночі лише одним сонним оком
export const helloAct = time => (time === 'night' ? 'peek' : 'look');
// Пускає життя: onPose отримує назву пози. first — з чого почати одразу (вітання чи радість), onFirst — коли воно справді почалося.
export function live(onPose, { first, onFirst, time = () => timeOf(new Date().getHours()) } = {}) {
  let t, last;
  const play = (act, i = 0) => {
    const step = ACTS[act][i];
    onPose(step ? step[0] : '');
    if (step) t = setTimeout(play, step[1], act, i + 1); else rest();
  };
  const rest = () => { t = setTimeout(() => play(last = nextAct(time(), last)), nextWait(time())); };
  if (first) t = setTimeout(() => { onFirst?.(); play(last = first); }, 900); else rest();
  return () => { clearTimeout(t); onPose(''); };
}
