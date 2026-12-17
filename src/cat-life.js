// Життя котика на головній: переважно спить, зрідка ворушить вушком, підглядає, дивиться й позіхає.
// Рух — це кілька поз [назва, скільки мс тримати]; переходи між позами малює CSS (.lamp[data-pose]).
// '' — спить. Тож будь-який рух можна перервати дотиком, і нічого не смикнеться.
export const ACTS = {
  ear: [['ear', 130], ['', 150], ['ear', 130]],
  peek: [['peek', 2200]],
  look: [['look', 1900], ['', 650], ['look', 1700]],
  yawn: [['yawn', 1900], ['', 500], ['ear', 130]],
};
const WEIGHT = { ear: 5, peek: 3, look: 2, yawn: 1.5 };
export const GAP = [8000, 16000];
export const nextWait = (rnd = Math.random) => GAP[0] + rnd() * (GAP[1] - GAP[0]);
// Вушко може ворухнутися й двічі поспіль, решта рухів одразу не повторюється.
export function nextAct(last, rnd = Math.random) {
  const can = Object.entries(WEIGHT).filter(([k]) => k === 'ear' || k !== last);
  let x = rnd() * can.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of can) if ((x -= w) < 0) return k;
  return 'ear';
}
// Пускає життя: onPose отримує назву пози. hello — одразу глянути на того, хто відкрив застосунок.
export function live(onPose, { hello, onHello } = {}) {
  let t, last;
  const play = (act, i = 0) => {
    const step = ACTS[act][i];
    onPose(step ? step[0] : '');
    if (step) t = setTimeout(play, step[1], act, i + 1); else rest();
  };
  const rest = () => { t = setTimeout(() => play(last = nextAct(last)), nextWait()); };
  if (hello) t = setTimeout(() => { onHello?.(); play(last = 'look'); }, 900); else rest();
  return () => { clearTimeout(t); onPose(''); };
}
