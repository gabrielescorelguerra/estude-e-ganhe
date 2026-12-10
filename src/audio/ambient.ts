/**
 * Som ambiente do modo limpo, gerado na hora com Web Audio (sem arquivos de música):
 * pads e sinos suaves, ambientes (chuva, ondas, vento, ruído marrom) e, opcionalmente, um áudio do próprio usuário.
 */
export type Music = 'nenhuma' | 'pad' | 'padsinos' | 'sinos' | 'arquivo';
export type Bed = 'nenhum' | 'chuva' | 'ondas' | 'vento' | 'marrom';

export interface SoundCfg { music: Music; bed: Bed; musicVol: number; bedVol: number }

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// acordes calmos (lá menor / fá / dó / sol), com a nota grave
const CHORDS = [
  [45, 57, 60, 64, 67, 71],
  [41, 53, 57, 60, 64, 69],
  [48, 52, 55, 59, 64, 67],
  [43, 55, 59, 62, 64, 69],
];
const BELLS = [69, 72, 74, 76, 79, 81, 84];

function noiseBuffer(ctx: AudioContext, kind: 'white' | 'pink' | 'brown', seconds = 4): AudioBuffer {
  const buf = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    }
  }
  return buf;
}

function impulse(ctx: AudioContext, seconds = 3.4, decay = 2.6): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

class AmbientEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  private bedGain?: GainNode;
  private analyser?: AnalyserNode;
  private noise: Partial<Record<'white' | 'pink' | 'brown', AudioBuffer>> = {};
  private timers: ReturnType<typeof setInterval>[] = [];
  private stoppers: (() => void)[] = [];
  private cfg: SoundCfg = { music: 'pad', bed: 'nenhum', musicVol: 50, bedVol: 40 };
  private active = false;
  private file: Blob | null = null;
  private audio?: HTMLAudioElement;
  private audioNode?: MediaElementAudioSourceNode;
  private audioUrl?: string;
  private killTimer?: ReturnType<typeof setTimeout>;

  /** chame num gesto do usuário (toque/clique) */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const master = ctx.createGain(); master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
      master.connect(comp).connect(ctx.destination); comp.connect(analyser);
      const rev = ctx.createConvolver(); rev.buffer = impulse(ctx);
      const wet = ctx.createGain(); wet.gain.value = 0.55; wet.connect(rev).connect(master);
      const musicGain = ctx.createGain(); musicGain.connect(master); musicGain.connect(wet);
      const bedGain = ctx.createGain(); bedGain.connect(master);
      Object.assign(this, { ctx, master, analyser, musicGain, bedGain });
    }
    void this.ctx!.resume();
  }

  /** volume do sinal na saída (0–1): útil para teste e para mostrar atividade */
  level(): number {
    if (!this.analyser) return 0;
    const d = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
  }

  setFile(blob: Blob | null) {
    this.file = blob;
    if (this.audioUrl) { URL.revokeObjectURL(this.audioUrl); this.audioUrl = undefined; }
    if (this.audio) { this.audio.pause(); this.audio = undefined; this.audioNode = undefined; }
    if (this.active && this.cfg.music === 'arquivo') this.rebuild();
  }

  configure(cfg: SoundCfg) {
    const kindChanged = cfg.music !== this.cfg.music || cfg.bed !== this.cfg.bed;
    this.cfg = cfg;
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.musicGain!.gain.setTargetAtTime((cfg.musicVol / 100) * 0.9, t, 0.3);
      this.bedGain!.gain.setTargetAtTime((cfg.bedVol / 100) * 0.9, t, 0.3);
    }
    if (kindChanged && this.active) this.rebuild();
  }

  /** liga/desliga com fade suave */
  setActive(on: boolean) {
    if (!this.ctx) return;
    if (on === this.active) return;
    this.active = on;
    const t = this.ctx.currentTime;
    this.master!.gain.cancelScheduledValues(t);
    clearTimeout(this.killTimer);
    if (on) {
      this.configure(this.cfg);
      this.rebuild();
      this.master!.gain.setTargetAtTime(1, t, 0.9);
    } else {
      this.master!.gain.setTargetAtTime(0, t, 0.7);
      this.killTimer = setTimeout(() => this.teardown(), 4000);
    }
  }

  dispose() { this.setActive(false); }

  private teardown() {
    this.timers.forEach(clearInterval); this.timers = [];
    this.stoppers.forEach((s) => { try { s(); } catch { /* já parou */ } }); this.stoppers = [];
    this.audio?.pause();
  }
  private rebuild() {
    this.teardown();
    if (!this.ctx) return;
    const m = this.cfg.music;
    if (m === 'pad' || m === 'padsinos') this.pad();
    if (m === 'sinos' || m === 'padsinos') this.bells();
    if (m === 'arquivo') this.playFile();
    if (this.cfg.bed !== 'nenhum') this.bed(this.cfg.bed);
  }

  private nb(kind: 'white' | 'pink' | 'brown') { return (this.noise[kind] ??= noiseBuffer(this.ctx!, kind)); }

  private pad() {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.3;
    lp.connect(this.musicGain!);
    let idx = 0;
    let next = ctx.currentTime + 0.1;
    const voices: OscillatorNode[] = [];
    const play = (at: number, chord: number[]) => {
      for (const note of chord) {
        for (const detune of [-5, 5]) {
          const o = ctx.createOscillator(); o.type = note < 50 ? 'sine' : 'triangle';
          o.frequency.value = mtof(note); o.detune.value = detune + (Math.random() * 4 - 2);
          const g = ctx.createGain(); const peak = (note < 50 ? 0.07 : 0.035) * (0.8 + Math.random() * 0.4);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(peak, at + 5.5);
          g.gain.setValueAtTime(peak, at + 10);
          g.gain.linearRampToValueAtTime(0.0001, at + 17);
          o.connect(g).connect(lp); o.start(at); o.stop(at + 17.5);
          voices.push(o);
        }
      }
    };
    const tick = () => {
      while (next < ctx.currentTime + 2) { play(next, CHORDS[idx % CHORDS.length]); idx++; next += 11; }
    };
    tick();
    this.timers.push(setInterval(tick, 800));
    this.stoppers.push(() => voices.forEach((v) => { try { v.stop(); } catch { /* já parou */ } }), () => lp.disconnect());
  }

  private bells() {
    const ctx = this.ctx!;
    let alive = true;
    const ring = () => {
      if (!alive) return;
      const f = mtof(BELLS[Math.floor(Math.random() * BELLS.length)]);
      const t = ctx.currentTime + 0.05;
      for (const [mul, vol, dec] of [[1, 0.09, 4.2], [2.01, 0.025, 2.2], [3.02, 0.01, 1.2]] as const) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        o.connect(g).connect(this.musicGain!); o.start(t); o.stop(t + dec + 0.1);
      }
      setTimeout(ring, 2500 + Math.random() * 5500);
    };
    ring();
    this.stoppers.push(() => { alive = false; });
  }

  private playFile() {
    if (!this.file) return;
    const ctx = this.ctx!;
    if (!this.audio) {
      this.audioUrl = URL.createObjectURL(this.file);
      const a = new Audio(this.audioUrl); a.loop = true; a.crossOrigin = 'anonymous';
      this.audio = a;
      this.audioNode = ctx.createMediaElementSource(a);
      this.audioNode.connect(this.musicGain!);
    }
    void this.audio.play().catch(() => { /* navegador pode exigir novo toque */ });
  }

  private bed(kind: Exclude<Bed, 'nenhum'>) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.loop = true;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(this.bedGain!);
    const nodes: AudioNode[] = [out];
    const oscs: OscillatorNode[] = [];
    if (kind === 'marrom') {
      src.buffer = this.nb('brown');
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      src.connect(lp).connect(out); nodes.push(lp);
    } else if (kind === 'chuva') {
      src.buffer = this.nb('pink');
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      const g = ctx.createGain(); g.gain.value = 0.55;
      src.connect(hp).connect(lp).connect(g).connect(out); nodes.push(hp, lp, g);
      // gotas
      const drops = setInterval(() => {
        const d = ctx.createBufferSource(); d.buffer = this.nb('white');
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 3500; bp.Q.value = 6;
        const dg = ctx.createGain(); const t = ctx.currentTime;
        dg.gain.setValueAtTime(0.0001, t); dg.gain.linearRampToValueAtTime(0.16 * Math.random(), t + 0.004); dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        d.connect(bp).connect(dg).connect(out); d.start(t, Math.random() * 3, 0.08);
      }, 70);
      this.timers.push(drops);
    } else if (kind === 'ondas') {
      src.buffer = this.nb('brown');
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g = ctx.createGain(); g.gain.value = 0.55;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.085;
      const lg = ctx.createGain(); lg.gain.value = 0.4;
      lfo.connect(lg).connect(g.gain); lfo.start(); oscs.push(lfo);
      src.connect(lp).connect(g).connect(out); nodes.push(lp, g, lg);
    } else {
      src.buffer = this.nb('pink');
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 0.7;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
      const lg = ctx.createGain(); lg.gain.value = 220; lfo.connect(lg).connect(bp.frequency); lfo.start(); oscs.push(lfo);
      const g = ctx.createGain(); g.gain.value = 0.9;
      src.connect(bp).connect(g).connect(out); nodes.push(bp, g, lg);
    }
    src.start();
    this.stoppers.push(() => { src.stop(); oscs.forEach((o) => o.stop()); nodes.forEach((n) => n.disconnect()); });
  }
}

export const engine = new AmbientEngine();
if (typeof window !== 'undefined') (window as unknown as { __zenEngine: AmbientEngine }).__zenEngine = engine;

// ---- áudio do usuário guardado no aparelho (IndexedDB) ----
const DB = 'estude-e-ganhe-audio';
const open = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
export async function saveUserAudio(file: File): Promise<boolean> {
  try {
    const db = await open();
    await new Promise<void>((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put({ blob: file, name: file.name }, 'user'); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
    return true;
  } catch { return false; }
}
export async function loadUserAudio(): Promise<{ blob: Blob; name: string } | null> {
  try {
    const db = await open();
    return await new Promise((res) => { const q = db.transaction('files').objectStore('files').get('user'); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); });
  } catch { return null; }
}
export async function clearUserAudio() {
  try { const db = await open(); await new Promise<void>((res) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete('user'); tx.oncomplete = () => res(); }); } catch { /* sem armazenamento */ }
}
