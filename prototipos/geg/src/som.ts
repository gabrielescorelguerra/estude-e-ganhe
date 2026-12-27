/* Sons da urna, recriados: senoide pura alternando 2300 e 2200 Hz a cada ~0,1 s (medido em gravações). Nenhuma gravação é usada. */
let ctx: AudioContext | undefined;
export const somLigado = { v: true };
function tocar(trechos: [hz: number, seg: number][], volume = 0.16) {
  if (!somLigado.v) return;
  try {
    ctx ??= new AudioContext(); void ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + 0.01;
    let t = t0;
    for (const [hz, s] of trechos) { o.frequency.setValueAtTime(hz, t); t += s; }
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(volume, t0 + 0.004);
    g.gain.setValueAtTime(volume, t - 0.006); g.gain.linearRampToValueAtTime(0, t);
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t + 0.01);
  } catch { /* sem áudio */ }
}
const trinado = (n: number, s: number) => Array.from({ length: n }, (_, i): [number, number] => [i % 2 ? 2200 : 2300, s]);
export const som = {
  tecla: () => tocar([[2300, 0.035]], 0.1),
  confirma: () => tocar(trinado(7, 0.1)),
  fim: () => tocar(trinado(14, 0.097)),
  erro: () => tocar([[2200, 0.05], [0, 0.05], [2200, 0.05]], 0.1),
  /* troca de fase do Pomodoro: dois sinos baixos, para não assustar */
  fase: () => { if (!somLigado.v) return; try {
    ctx ??= new AudioContext(); const A = ctx, t = A.currentTime;
    [523.25, 783.99].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(), s = t + i * 0.22; o.frequency.value = f; g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.12, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 1.8); o.connect(g).connect(A.destination); o.start(s); o.stop(s + 1.9); });
  } catch { /* sem áudio */ } },
};
