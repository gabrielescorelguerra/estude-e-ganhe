/* Modo zen: só o relógio sobre uma cena calma. Os controles somem sozinhos. */
import { useEffect, useRef, useState } from 'react';
import { BotaoIcone, Icone } from '@geg-labs/react';
import { engine, lerArquivo, salvarArquivo, type Bed, type Music } from '../audio/ambient';
import { fmtClock, fmtInt } from '../core';
import { useStore, useUi, type ZenConfig } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { frase, usePausar } from '../telas/Sessao';
import { Enche } from '../ui/pecas';
import { CENAS, CenaViva } from './cenas';

const FONTES: Record<ZenConfig['fonte'], [string, string, number]> = { padrao: ['Moderna', 'var(--geg-fonte)', 600], leve: ['Leve', 'var(--geg-fonte)', 300], serifa: ['Serifada', 'Georgia, "Times New Roman", serif', 400] };
const MUSICAS: [Music, string][] = [['nenhuma', 'Sem música'], ['pad', 'Acordes'], ['padsinos', 'Acordes e sinos'], ['sinos', 'Sinos']];
const FUNDOS: [Bed, string][] = [['nenhum', 'Nada'], ['chuva', 'Chuva'], ['ondas', 'Ondas'], ['vento', 'Vento'], ['marrom', 'Ruído grave']];
const MOSTRA = [['materia', 'Matéria'], ['votos', 'Votos'], ['falta', 'Quanto falta'], ['estado', 'Estado enchendo'], ['hora', 'Hora']] as const;
/** foto escolhida em versões antigas do app */
const FOTO_ANTIGA = 'estude-e-ganhe/zen-bg';

export function Zen({ j, fechar }: { j: Jogo; fechar: () => void }) {
  const { zen, setZen, active } = useStore(), toast = useUi((u) => u.toast), [rot, pausar] = usePausar(j);
  const { cena: id, viva, som, musica, fundo, vol, fonte, mostra } = zen, cena = CENAS.find((c) => c.id === id) ?? CENAS[1], meu = id === 'meu';
  const [painel, setPainel] = useState<'cenas' | 'ajustes' | null>(null), [acordado, setAcordado] = useState(true);
  const [arq, setArq] = useState<{ url: string; video: boolean } | null>(null), [faixa, setFaixa] = useState('');
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), raiz = useRef<HTMLDivElement>(null);
  const acordar = () => { setAcordado(true); clearTimeout(t.current); t.current = setTimeout(() => { setAcordado(false); setPainel(null); }, painel === 'ajustes' ? 20000 : painel ? 10000 : 4000); };
  useEffect(() => { acordar(); return () => clearTimeout(t.current); }, [painel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { raiz.current?.focus(); engine.unlock();
    let vivo = true;
    void lerArquivo('user').then((a) => { if (a && vivo) { engine.setFile(a.blob); setFaixa(a.name); } });
    void lerArquivo('cena').then((a) => { if (!vivo) return; const velha = localStorage.getItem(FOTO_ANTIGA); if (a) setArq({ url: URL.createObjectURL(a.blob), video: a.blob.type.startsWith('video') }); else if (velha) setArq({ url: velha, video: false }); });
    return () => { vivo = false; engine.dispose(); };
  }, []);
  useEffect(() => () => { if (arq) URL.revokeObjectURL(arq.url); }, [arq]);
  // Som só durante o foco: na pausa ele some aos poucos.
  useEffect(() => { engine.configure({ music: musica, bed: fundo, musicVol: vol, bedVol: vol }); engine.setActive(som && j.rodando); }, [musica, fundo, vol, som, j.rodando]);
  // quem escolheu a própria música não a perde ao trocar de cena
  const escolher = (c: (typeof CENAS)[number]) => setZen({ cena: c.id, ...(musica === 'arquivo' ? {} : { musica: c.musica }), fundo: c.fundo });
  const guardar = async (chave: 'user' | 'cena', f: File) => { if (!(await salvarArquivo(chave, f))) toast({ title: 'Arquivo grande demais', text: 'Ele vale só até você fechar o modo zen.', tone: 'neutro' }); };
  const [a, b, c] = frase(j), estado = id === 'estado' || mostra.estado;
  return (
    <div ref={raiz} tabIndex={-1} className="eg-zen" data-dorme={(!acordado && !painel) || undefined} role="dialog" aria-label="Modo zen" onPointerMove={acordar} onPointerDown={() => { engine.unlock(); acordar(); }} onKeyDown={(e) => { acordar(); if (e.key === 'Escape') (painel === 'ajustes' ? setPainel(null) : fechar()); }}>
      {meu && arq ? (arq.video ? <video className="eg-z-cena" src={arq.url} autoPlay loop muted playsInline /> : <img className="eg-z-cena" src={arq.url} alt="" />) : cena.foto && <CenaViva cena={cena} viva={viva && !matchMedia('(prefers-reduced-motion: reduce)').matches} />}
      <div className="eg-z-veu" />
      <header className="eg-z-some"><BotaoIcone icone="x" rotulo="Sair do modo zen" aoPressionar={fechar} /><button className="eg-z-som" onClick={() => setZen({ som: !som })} aria-pressed={som}><Icone nome="music" tamanho={16} />{som ? 'Som ligado' : 'Sem som'}</button></header>
      <div className="eg-z-c" style={{ fontFamily: FONTES[fonte][1] }}>
        {estado && <Enche uf={j.alvo} p={j.p} tamanho={id === 'estado' ? 'min(260px, 60vw, 38vh)' : 110} rodando={j.rodando} cor={j.eu.color} fundo={j.vence ? j.eu.color : j.cand(j.estAntes(j.alvo).rivalNr).color} />}
        {mostra.materia && active?.label && <p>{active.label}</p>}
        <time role="timer" style={{ fontWeight: FONTES[fonte][2], zoom: zen.tamanho / 100 }}>{fmtClock(j.relogioSeg)}</time>
        <p>{j.naPausa ? 'Pausa. Levante um pouco.' : !j.rodando ? 'Pausado' : mostra.falta && (j.virou ? b : a + b + c)}</p>
        {mostra.votos && <p>+{fmtInt(j.votos)} votos</p>}
        {mostra.hora && <p>{new Date(j.now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>}
      </div>
      <footer className="eg-z-some">
        {painel === 'ajustes' && (
          <div className="eg-z-aj">
            <div><span>Música</span><p>{MUSICAS.map(([v, r]) => <button key={v} aria-pressed={musica === v} onClick={() => setZen({ musica: v })}>{r}</button>)}<label aria-label="Usar minha música" data-on={musica === 'arquivo' || undefined}>{faixa || 'Minha música'}<input onClick={() => { if (faixa) setZen({ musica: 'arquivo' }); }} type="file" accept="audio/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { engine.setFile(f); setFaixa(f.name); setZen({ musica: 'arquivo' }); void guardar('user', f); } }} /></label></p></div>
            <div><span>Som de fundo</span><p>{FUNDOS.map(([v, r]) => <button key={v} aria-pressed={fundo === v} onClick={() => setZen({ fundo: v })}>{r}</button>)}</p></div>
            <div><span>Volume</span><input type="range" min="0" max="100" value={vol} aria-label="Volume" onChange={(e) => setZen({ vol: +e.target.value })} /></div>
            <div><span>Fundo</span><p><button aria-pressed={viva} onClick={() => setZen({ viva: true })}>Em movimento</button><button aria-pressed={!viva} onClick={() => setZen({ viva: false })}>Foto parada</button></p></div>
            <div><span>Fonte</span><p>{(Object.entries(FONTES) as [ZenConfig['fonte'], (typeof FONTES)['padrao']][]).map(([k, f]) => <button key={k} aria-pressed={fonte === k} onClick={() => setZen({ fonte: k })}>{f[0]}</button>)}</p></div>
            <div><span>Tamanho do relógio</span><input type="range" min="60" max="140" step="5" value={zen.tamanho} aria-label="Tamanho do relógio" onChange={(e) => setZen({ tamanho: +e.target.value })} /></div>
            <div><span>Mostrar</span><p>{MOSTRA.map(([k, r]) => <button key={k} aria-pressed={mostra[k]} onClick={() => setZen({ mostra: { ...mostra, [k]: !mostra[k] } })}>{r}</button>)}</p></div>
          </div>
        )}
        {painel === 'cenas' && (
          <div className="eg-z-cenas" role="radiogroup" aria-label="Cena">
            {CENAS.map((c) => <button key={c.id} role="radio" aria-checked={id === c.id} onClick={() => escolher(c)}><i style={c.mini ? { backgroundImage: `url(${c.mini})` } : undefined}>{!c.mini && <Enche uf={j.alvo} p={0.6} tamanho={34} rodando={false} cor={j.eu.color} fundo={j.rival.color} />}</i>{c.nome}</button>)}
            <label data-on={meu || undefined}><i style={arq && !arq.video ? { backgroundImage: `url(${arq.url})` } : undefined}>{(!arq || arq.video) && <Icone nome="plus" tamanho={18} />}</i>Meu<input type="file" onClick={(e) => { if (arq && !meu) { e.preventDefault(); setZen({ cena: 'meu' }); } }} accept="image/*,video/*" aria-label="Usar minha foto ou vídeo" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setArq({ url: URL.createObjectURL(f), video: f.type.startsWith('video') }); setZen({ cena: 'meu' }); void guardar('cena', f); } }} /></label>
          </div>
        )}
        <div className="eg-z-b">
          <button aria-pressed={painel === 'cenas'} onClick={() => setPainel(painel === 'cenas' ? null : 'cenas')}>Cenas</button>
          <button data-p onClick={pausar}>{rot}</button>
          <button aria-pressed={painel === 'ajustes'} onClick={() => setPainel(painel === 'ajustes' ? null : 'ajustes')}>Som e tela</button>
        </div>
      </footer>
    </div>
  );
}
