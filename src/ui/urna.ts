/** Som de "fim" da urna, recriado: tom puro alternando 2300 e 2200 Hz a cada ~0,1 s (medido em gravações). Nenhuma gravação é usada. */
let ctx: AudioContext | undefined;
export function somDaUrna(volume = 0.16) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + 0.01, N = 14, S = 0.097, fim = t0 + N * S;
    for (let i = 0; i < N; i++) o.frequency.setValueAtTime(i % 2 ? 2200 : 2300, t0 + i * S);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(volume, t0 + 0.004);
    g.gain.setValueAtTime(volume, fim - 0.006);
    g.gain.linearRampToValueAtTime(0, fim);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(fim + 0.01);
  } catch { /* sem áudio */ }
}
