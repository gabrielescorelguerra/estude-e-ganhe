import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import type { Election } from '../../core/types';
import { dayKey, elapsedSeconds, fmtClock, fmtCompact, fmtInt, isRunning, pomoView, secondsByDay, votesFor } from '../../core';
import { DEFAULT_ZEN, useStore, useUi, type ZenConfig } from '../../state/store';
import type { Game } from '../../state/useGame';
import { useNow } from '../timer/useNow';
import { unlockAudio } from '../../ui/sound';
import { Avatar } from '../../ui/bits';
import { clearBg, fileToBg, loadBg } from './bgImage';
import { clearUserAudio, engine, loadUserAudio, saveUserAudio, type Bed, type Music } from '../../audio/ambient';

const FONTS: Record<ZenConfig['font'], { family: string; label: string; scale: number }> = {
  sans: { family: "'Geist Variable', system-ui, sans-serif", label: 'Sem serifa', scale: 1 },
  mono: { family: "'Geist Mono Variable', ui-monospace, monospace", label: 'Monoespaçada', scale: 0.82 },
  serif: { family: "'Newsreader Variable', Georgia, serif", label: 'Serifada', scale: 1.08 },
};

const PRESETS: { name: string; cfg: Partial<ZenConfig> & { show?: Partial<ZenConfig['show']> } }[] = [
  { name: 'Só o relógio', cfg: { show: { label: false, votes: false, goal: false, candidate: false, phase: false, time: false, controls: false }, font: 'sans', weight: 200, size: 130, bg: 'preto', textColor: null } },
  { name: 'Foco', cfg: { show: { label: true, votes: false, goal: true, candidate: false, phase: true, time: false, controls: false }, font: 'serif', weight: 400, size: 100, bg: 'tema', textColor: null } },
  { name: 'Completo', cfg: { show: { label: true, votes: true, goal: true, candidate: true, phase: true, time: true, controls: true }, font: 'sans', weight: 300, size: 90, bg: 'tema', textColor: null } },
];

const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

const shortClock = (sec: number) => {
  const m = Math.floor(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : `${m}`;
};

export function ZenMode({ election, game }: { election: Election; game: Game }) {
  const zen = useStore((s) => s.zen);
  const setZen = useStore((s) => s.setZen);
  const { active, start, pause, resume, finish, skipBreak, pomodoro, sessions, dailyGoalMin } = useStore();
  const { setZenOpen, setSummary } = useUi();
  const now = useNow(true, 250);
  const [panel, setPanel] = useState(false);
  const [awake, setAwake] = useState(true);
  const [bg, setBg] = useState<string | null>(() => loadBg());
  const [bgError, setBgError] = useState(false);
  const [audioName, setAudioName] = useState<string | null>(null);
  const audioFile = useRef<HTMLInputElement>(null);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const file = useRef<HTMLInputElement>(null);

  // barra de controles aparece ao mexer/tocar e some depois de alguns segundos
  const wake = () => {
    setAwake(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setAwake(false), 3500);
  };
  useEffect(() => {
    wake();
    const onKey = (e: KeyboardEvent) => {
      wake();
      if (e.key === 'Escape') { if (panel) setPanel(false); else setZenOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(idle.current); };
  }, [panel]); // eslint-disable-line react-hooks/exhaustive-deps

  const c = game.campaign;
  const focus = election.candidates[c.focusNr];
  const running = !!active && isRunning(active);
  const snd = zen.sound;

  // som: toca durante o foco (ou sempre, se preferir); some com fade na pausa
  useEffect(() => {
    engine.unlock();
    void loadUserAudio().then((a) => { if (a) { engine.setFile(a.blob); setAudioName(a.name); } });
    return () => engine.dispose();
  }, []);
  const inBreakNow = !!active?.pomo && active.pomo.phase === 'pausa';
  const wantSound = snd.on && snd.music + snd.bed !== 'nenhumanenhum' && (snd.onlyFocus ? running && !inBreakNow : true);
  useEffect(() => {
    engine.configure({ music: snd.music, bed: snd.bed, musicVol: snd.musicVol, bedVol: snd.bedVol });
    engine.setActive(wantSound);
  }, [snd.music, snd.bed, snd.musicVol, snd.bedVol, wantSound]);
  const pickAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files?.[0];
    if (!fl) return;
    if (await saveUserAudio(fl)) { engine.setFile(fl); setAudioName(fl.name); setSound({ music: 'arquivo' }); }
    if (audioFile.current) audioFile.current.value = '';
  };
  const setSound = (p: Partial<ZenConfig['sound']>) => setZen((z) => ({ ...z, sound: { ...z.sound, ...p } }));
  const secs = active ? elapsedSeconds(active, now) : 0;
  const view = active ? pomoView(active, pomodoro, now) : null;
  const inBreak = !!view && view.phase !== 'foco';
  const shown = view ? view.remainingSec : secs;
  const today = dayKey(now);
  const todaySecs = (secondsByDay(sessions).get(today) ?? 0) + secs;
  const goalPct = Math.min(100, (todaySecs / (dailyGoalMin * 60)) * 100);

  // cores conforme o fundo escolhido
  const look = useMemo(() => {
    const dark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    const root = document.documentElement.getAttribute('data-theme');
    const themeDark = root === 'dark' || (root !== 'light' && dark);
    let bgc = 'var(--bg)', isDark = themeDark;
    if (zen.bg === 'claro') { bgc = '#f5f4ef'; isDark = false; }
    if (zen.bg === 'escuro') { bgc = '#17171a'; isDark = true; }
    if (zen.bg === 'preto') { bgc = '#000'; isDark = true; }
    if (zen.bg === 'cor') { bgc = zen.bgColor; isDark = lum(zen.bgColor) < 0.55; }
    if (zen.bg === 'imagem') isDark = true;
    const text = zen.textColor ?? (isDark ? '#f3f2ee' : '#17171a');
    const accent = isDark ? '#f0b52e' : '#96600a';
    return { bgc, text, accent, isDark };
  }, [zen.bg, zen.bgColor, zen.textColor]);

  const f = FONTS[zen.font];
  const style = {
    '--zt': look.text,
    '--za': look.accent,
    background: look.bgc,
    color: look.text,
    fontFamily: f.family,
  } as CSSProperties;
  const clockSize = `calc(clamp(60px, 21vw, 250px) * ${(zen.size / 100) * f.scale})`;
  const showControls = zen.show.controls || awake || panel;

  const onFinish = () => { const s = finish(); setZenOpen(false); if (s) setSummary(s); };
  const begin = () => { unlockAudio(); start(''); };

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files?.[0];
    if (!fl) return;
    const data = await fileToBg(fl);
    setBgError(!data);
    if (data) { setBg(data); setZen({ bg: 'imagem' }); }
    if (file.current) file.current.value = '';
  };
  const applyPreset = (p: (typeof PRESETS)[number]) => setZen((z) => ({ ...z, ...p.cfg, show: { ...z.show, ...(p.cfg.show ?? {}) } }));
  const tog = (k: keyof ZenConfig['show'], label: string) => (
    <label className="toggle-row" key={k}>
      <span><b>{label}</b></span>
      <span className="switch"><input type="checkbox" checked={zen.show[k]} onChange={(e) => setZen((z) => ({ ...z, show: { ...z.show, [k]: e.target.checked } }))} /><i /></span>
    </label>
  );

  return (
    <motion.div className={`zen${panel ? ' with-panel' : ''}`} style={style} onPointerMove={wake} onPointerDown={() => { wake(); engine.unlock(); }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
      role="dialog" aria-modal="true" aria-label="Modo limpo">
      {zen.bg === 'imagem' && bg && (
        <>
          <div className="zen-img" style={{ backgroundImage: `url(${bg})`, filter: `blur(${zen.blur}px)` }} />
          <div className="zen-dim" style={{ background: `rgb(0 0 0 / ${zen.dim / 100})` }} />
        </>
      )}

      <header className={`zen-top${showControls ? '' : ' hide'}`}>
        <span className="zen-small">{zen.show.time ? new Date(now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
        <div className="zen-icons">
          <button className="zen-ic" onClick={() => { engine.unlock(); setSound({ on: !snd.on }); }} aria-label={snd.on ? 'Desligar o som' : 'Ligar o som'} aria-pressed={snd.on} title={snd.on ? 'Som ligado' : 'Som desligado'}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />{snd.on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 4 5M20 9.5l-4 5" />}</svg>
          </button>
          <button className="zen-ic" onClick={() => document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Tela cheia" title="Tela cheia">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          </button>
          <button className="zen-ic" onClick={() => setPanel(!panel)} aria-label="Personalizar" title="Personalizar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
          </button>
          <button className="zen-ic" onClick={() => setZenOpen(false)} aria-label="Sair do modo limpo" title="Sair (Esc)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </header>

      <main className="zen-center">
        {zen.show.phase && view && (
          <p className="zen-caps">{view.phase === 'foco' ? `Foco · bloco ${view.blockInCycle} de ${pomodoro.cycles}${running ? '' : ' · pausado'}` : view.phase === 'pausa' ? 'Pausa' : 'Pausa longa'}</p>
        )}
        <div className="zen-clock" style={{ fontSize: clockSize, fontWeight: zen.weight, opacity: !active ? 0.55 : inBreak ? 0.6 : 1 }} role="timer">
          {zen.seconds ? fmtClock(shown) : <>{shortClock(shown)}{shown < 3600 && <span className="zen-unit"> min</span>}</>}
        </div>
        {zen.show.label && active && active.label && <p className="zen-label">{active.label}</p>}
        {zen.show.candidate && (
          <p className="zen-who"><Avatar c={focus} /> {focus.name}</p>
        )}
        {zen.show.votes && active && (
          <p className="zen-votes" style={{ color: look.accent }}>+{fmtInt(votesFor(secs, active.rate))} votos <span className="zen-small">· {fmtCompact(active.rate)}/min</span></p>
        )}
        {zen.show.goal && (
          <div className="zen-goal" aria-label={`Meta de hoje: ${Math.round(goalPct)}%`}>
            <i style={{ width: `${goalPct}%`, background: look.text }} />
          </div>
        )}
      </main>

      <footer className={`zen-bottom${showControls ? '' : ' hide'}`}>
        {!active && <button className="zen-btn solid" onClick={begin}>Iniciar</button>}
        {active && inBreak && <button className="zen-btn" onClick={skipBreak}>Pular pausa</button>}
        {active && !inBreak && running && <button className="zen-btn" onClick={pause}>Pausar</button>}
        {active && !inBreak && !running && <button className="zen-btn solid" onClick={resume}>Retomar</button>}
        {active && <button className="zen-btn" onClick={onFinish}>Finalizar</button>}
      </footer>

      {panel && (
        <motion.aside className="zen-panel" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} onPointerDown={(e) => e.stopPropagation()}>
          <div className="zp-head"><h3>Personalizar</h3><button className="link small" onClick={() => setPanel(false)}>fechar</button></div>

          <section className="zp-sec">
            <span className="lbl">Modelos</span>
            <div className="cand-pick">{PRESETS.map((p) => <button key={p.name} onClick={() => applyPreset(p)} style={{ padding: '4px 12px' }}>{p.name}</button>)}</div>
          </section>

          <section className="zp-sec">
            <span className="lbl">O que aparece</span>
            {tog('label', 'Matéria')}
            {tog('votes', 'Votos ao vivo')}
            {tog('goal', 'Meta de hoje')}
            {tog('phase', 'Fase do Pomodoro')}
            {tog('candidate', 'Seu candidato')}
            {tog('time', 'Hora do dia')}
            {tog('controls', 'Botões sempre visíveis')}
          </section>

          <section className="zp-sec">
            <span className="lbl">Som</span>
            <label className="toggle-row"><span><b>Música e sons</b><span className="small muted">Gerados no aparelho, sem internet.</span></span>
              <span className="switch"><input type="checkbox" checked={snd.on} onChange={(e) => { engine.unlock(); setSound({ on: e.target.checked }); }} /><i /></span></label>
            <label className="toggle-row"><span><b>Só durante o foco</b><span className="small muted">Some com suavidade ao pausar ou no intervalo.</span></span>
              <span className="switch"><input type="checkbox" checked={snd.onlyFocus} onChange={(e) => setSound({ onlyFocus: e.target.checked })} /><i /></span></label>
            <span className="small muted">Música</span>
            <div className="seg" role="group" aria-label="Música" style={{ flexWrap: 'wrap' }}>
              {([['pad', 'Pad suave'], ['padsinos', 'Pad e sinos'], ['sinos', 'Sinos'], ['arquivo', 'Meu áudio'], ['nenhuma', 'Nenhuma']] as [Music, string][]).map(([k, l]) => (
                <button key={k} aria-pressed={snd.music === k} onClick={() => { engine.unlock(); setSound({ music: k }); }}>{l}</button>
              ))}
            </div>
            {snd.music === 'arquivo' && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="btn ghost small" onClick={() => audioFile.current?.click()}>{audioName ? 'Trocar áudio' : 'Escolher áudio'}</button>
                {audioName && <><span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{audioName}</span><button className="link small" onClick={async () => { await clearUserAudio(); engine.setFile(null); setAudioName(null); }}>remover</button></>}
                <input ref={audioFile} type="file" accept="audio/*" hidden onChange={pickAudio} />
              </div>
            )}
            <div className="slider-row"><div className="top"><span className="small">Volume da música</span><b className="num small">{snd.musicVol}%</b></div>
              <input type="range" min={0} max={100} value={snd.musicVol} onChange={(e) => setSound({ musicVol: +e.target.value })} aria-label="Volume da música" /></div>
            <span className="small muted">Ambiente</span>
            <div className="seg" role="group" aria-label="Ambiente" style={{ flexWrap: 'wrap' }}>
              {([['nenhum', 'Nenhum'], ['chuva', 'Chuva'], ['ondas', 'Ondas'], ['vento', 'Vento'], ['marrom', 'Ruído marrom']] as [Bed, string][]).map(([k, l]) => (
                <button key={k} aria-pressed={snd.bed === k} onClick={() => { engine.unlock(); setSound({ bed: k }); }}>{l}</button>
              ))}
            </div>
            <div className="slider-row"><div className="top"><span className="small">Volume do ambiente</span><b className="num small">{snd.bedVol}%</b></div>
              <input type="range" min={0} max={100} value={snd.bedVol} onChange={(e) => setSound({ bedVol: +e.target.value })} aria-label="Volume do ambiente" /></div>
          </section>

          <section className="zp-sec">
            <span className="lbl">Texto</span>
            <div className="seg" role="group" aria-label="Fonte">
              {(Object.keys(FONTS) as ZenConfig['font'][]).map((k) => <button key={k} aria-pressed={zen.font === k} onClick={() => setZen({ font: k })} style={{ fontFamily: FONTS[k].family }}>{FONTS[k].label}</button>)}
            </div>
            <div className="slider-row"><div className="top"><span className="small">Espessura</span><b className="num small">{zen.weight}</b></div>
              <input type="range" min={100} max={700} step={50} value={zen.weight} onChange={(e) => setZen({ weight: +e.target.value })} aria-label="Espessura da fonte" /></div>
            <div className="slider-row"><div className="top"><span className="small">Tamanho do relógio</span><b className="num small">{zen.size}%</b></div>
              <input type="range" min={50} max={170} step={5} value={zen.size} onChange={(e) => setZen({ size: +e.target.value })} aria-label="Tamanho do relógio" /></div>
            <label className="toggle-row"><span><b>Mostrar segundos</b><span className="small muted">Desligado mostra só os minutos.</span></span>
              <span className="switch"><input type="checkbox" checked={zen.seconds} onChange={(e) => setZen({ seconds: e.target.checked })} /><i /></span></label>
            <div className="row-inline">
              <span className="small">Cor do texto</span>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="color" value={zen.textColor ?? (look.text.startsWith('#') ? look.text : '#ffffff')} onChange={(e) => setZen({ textColor: e.target.value })} aria-label="Cor do texto" />
                <button className="link small" onClick={() => setZen({ textColor: null })}>automática</button>
              </span>
            </div>
          </section>

          <section className="zp-sec">
            <span className="lbl">Fundo</span>
            <div className="seg" role="group" aria-label="Fundo" style={{ flexWrap: 'wrap' }}>
              {([['tema', 'Tema'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['preto', 'Preto'], ['cor', 'Cor'], ['imagem', 'Imagem']] as const).map(([k, l]) => (
                <button key={k} aria-pressed={zen.bg === k} onClick={() => setZen({ bg: k })}>{l}</button>
              ))}
            </div>
            {zen.bg === 'cor' && (
              <div className="row-inline"><span className="small">Cor do fundo</span><input type="color" value={zen.bgColor} onChange={(e) => setZen({ bgColor: e.target.value })} aria-label="Cor do fundo" /></div>
            )}
            {zen.bg === 'imagem' && (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn ghost small" onClick={() => file.current?.click()}>{bg ? 'Trocar imagem' : 'Escolher imagem'}</button>
                  {bg && <button className="btn ghost small" onClick={() => { clearBg(); setBg(null); }}>Remover</button>}
                  <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
                </div>
                {bgError && <p className="small opp-text">Não consegui guardar essa imagem. Tente uma menor.</p>}
                {!bg && <p className="small muted">A imagem fica só neste aparelho.</p>}
                <div className="slider-row"><div className="top"><span className="small">Escurecer</span><b className="num small">{zen.dim}%</b></div>
                  <input type="range" min={0} max={85} value={zen.dim} onChange={(e) => setZen({ dim: +e.target.value })} aria-label="Escurecer a imagem" /></div>
                <div className="slider-row"><div className="top"><span className="small">Desfocar</span><b className="num small">{zen.blur}px</b></div>
                  <input type="range" min={0} max={24} value={zen.blur} onChange={(e) => setZen({ blur: +e.target.value })} aria-label="Desfocar a imagem" /></div>
              </>
            )}
          </section>

          <button className="link small" onClick={() => setZen(() => DEFAULT_ZEN)}>Restaurar padrão</button>
        </motion.aside>
      )}
    </motion.div>
  );
}
