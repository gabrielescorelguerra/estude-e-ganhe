/* Modo zen: só o relógio sobre uma cena calma. Os controles somem sozinhos. */
import { useEffect, useRef, useState } from 'react';
import { BotaoIcone, Icone } from '@geg-labs/react';
import { engine, type Bed, type Music } from '../../../src/audio/ambient';
import { CENAS, CenaViva } from './cenas';
import { Enche } from './pecas';
import { TAXA, comArtigo, dur, relogio, type Jogo } from './modelo';

const FONTES: Record<string, [string, string, number]> = { padrao: ['Moderna', 'var(--geg-fonte)', 600], leve: ['Leve', 'var(--geg-fonte)', 300], serifa: ['Serifada', 'Georgia, "Times New Roman", serif', 400] };
const MUSICAS: [Music, string][] = [['nenhuma', 'Sem música'], ['pad', 'Acordes'], ['padsinos', 'Acordes e sinos'], ['sinos', 'Sinos']];
const FUNDOS: [Bed, string][] = [['nenhum', 'Nada'], ['chuva', 'Chuva'], ['ondas', 'Ondas'], ['vento', 'Vento'], ['marrom', 'Ruído grave']];
const MOSTRA = [['materia', 'Matéria'], ['falta', 'Quanto falta'], ['estado', 'Estado enchendo']] as const;

export function Zen({ j, fechar }: { j: Jogo; fechar: () => void }) {
  const [id, setId] = useState('pier'), cena = CENAS.find((c) => c.id === id) ?? CENAS[0], meu = id === 'meu';
  const [viva, setViva] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [som, setSom] = useState(true);
  const [musica, setMusica] = useState<Music>(cena.musica), [fundo, setFundo] = useState<Bed>(cena.fundo), [vol, setVol] = useState(55);
  const [fonte, setFonte] = useState('padrao'), [mostra, setMostra] = useState<Record<string, boolean>>({ materia: false, falta: true, estado: false });
  const [painel, setPainel] = useState<'cenas' | 'ajustes' | null>('cenas'), [acordado, setAcordado] = useState(true);
  const [arq, setArq] = useState<{ url: string; video: boolean } | null>(null), [faixa, setFaixa] = useState('');
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), raiz = useRef<HTMLDivElement>(null);
  const acordar = () => { setAcordado(true); clearTimeout(t.current); t.current = setTimeout(() => { setAcordado(false); setPainel(null); }, painel === 'ajustes' ? 20000 : painel ? 10000 : 4000); };
  useEffect(() => { acordar(); return () => clearTimeout(t.current); }, [painel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { raiz.current?.focus(); engine.unlock(); return () => engine.dispose(); }, []);
  useEffect(() => () => { if (arq) URL.revokeObjectURL(arq.url); }, [arq]);
  // Som só durante o foco: na pausa ele some aos poucos.
  useEffect(() => { engine.configure({ music: musica, bed: fundo, musicVol: vol, bedVol: vol }); engine.setActive(som && j.rodando); }, [musica, fundo, vol, som, j.rodando]);
  const escolher = (c: (typeof CENAS)[number]) => { setId(c.id); setMusica(c.musica); setFundo(c.fundo); };
  const de = j.estAntes(j.alvo).falta, p = Math.min(1, j.votos / de), virou = p >= 1;
  const nome = j.est(j.alvo).nome, estado = id === 'estado' || mostra.estado;
  return (
    <div ref={raiz} tabIndex={-1} className="eg-zen" data-dorme={(!acordado && !painel) || undefined} role="dialog" aria-label="Modo zen" onPointerMove={acordar} onPointerDown={() => { engine.unlock(); acordar(); }} onKeyDown={(e) => { acordar(); if (e.key === 'Escape') (painel === 'ajustes' ? setPainel(null) : fechar()); }}>
      {meu && arq ? (arq.video ? <video className="eg-z-cena" src={arq.url} autoPlay loop muted playsInline /> : <img className="eg-z-cena" src={arq.url} alt="" />) : cena.foto && <CenaViva cena={cena} viva={viva} />}
      <div className="eg-z-veu" />
      <header className="eg-z-some"><BotaoIcone icone="x" rotulo="Sair do modo zen" aoPressionar={fechar} /><button className="eg-proto" onClick={() => j.adiantar(25)}>{j.naPausa ? 'Fim da pausa' : '+25 min'} (protótipo)</button><button className="eg-z-som" onClick={() => setSom(!som)} aria-pressed={som}><Icone nome="music" tamanho={16} />{som ? 'Som ligado' : 'Sem som'}</button></header>
      <div className="eg-z-c" style={{ fontFamily: FONTES[fonte][1] }}>
        {estado && <Enche uf={j.alvo} p={p} tamanho={id === 'estado' ? 'min(260px, 60cqw)' : 110} rodando={j.rodando} />}
        {mostra.materia && <p>{j.sessao?.mat.nome}</p>}
        <time style={{ fontWeight: FONTES[fonte][2] }}>{relogio(j.relogioSeg)}</time>
        <p>{j.naPausa ? 'Pausa. Levante um pouco.' : !j.rodando ? 'Pausado' : mostra.falta && (virou ? `${nome} virou` : `${dur((de - j.votos) / TAXA)} para virar ${comArtigo(j.alvo)}`)}</p>
      </div>
      <footer className="eg-z-some">
        {painel === 'ajustes' && (
          <div className="eg-z-aj">
            <div><span>Música</span><p>{MUSICAS.map(([v, r]) => <button key={v} aria-pressed={musica === v} onClick={() => setMusica(v)}>{r}</button>)}<label aria-label="Usar minha música" data-on={musica === 'arquivo' || undefined}>{faixa || 'Minha música'}<input type="file" accept="audio/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { engine.setFile(f); setFaixa(f.name); setMusica('arquivo'); } }} /></label></p></div>
            <div><span>Som de fundo</span><p>{FUNDOS.map(([v, r]) => <button key={v} aria-pressed={fundo === v} onClick={() => setFundo(v)}>{r}</button>)}</p></div>
            <div><span>Volume</span><input type="range" min="0" max="100" value={vol} aria-label="Volume" onChange={(e) => setVol(+e.target.value)} /></div>
            <div><span>Fundo</span><p><button aria-pressed={viva} onClick={() => setViva(true)}>Em movimento</button><button aria-pressed={!viva} onClick={() => setViva(false)}>Foto parada</button></p></div>
            <div><span>Fonte</span><p>{Object.entries(FONTES).map(([k, f]) => <button key={k} aria-pressed={fonte === k} onClick={() => setFonte(k)}>{f[0]}</button>)}</p></div>
            <div><span>Mostrar</span><p>{MOSTRA.map(([k, r]) => <button key={k} aria-pressed={mostra[k]} onClick={() => setMostra({ ...mostra, [k]: !mostra[k] })}>{r}</button>)}</p></div>
          </div>
        )}
        {painel === 'cenas' && (
          <div className="eg-z-cenas" role="radiogroup" aria-label="Cena">
            {CENAS.map((c) => <button key={c.id} role="radio" aria-checked={id === c.id} onClick={() => escolher(c)}><i style={c.mini ? { backgroundImage: `url(${c.mini})` } : undefined}>{!c.mini && <Enche uf={j.alvo} p={0.6} tamanho={34} rodando={false} />}</i>{c.nome}</button>)}
            <label data-on={meu || undefined}><i style={arq && !arq.video ? { backgroundImage: `url(${arq.url})` } : undefined}>{(!arq || arq.video) && <Icone nome="plus" tamanho={18} />}</i>Meu<input type="file" accept="image/*,video/*" aria-label="Usar minha foto ou vídeo" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setArq({ url: URL.createObjectURL(f), video: f.type.startsWith('video') }); setId('meu'); } }} /></label>
          </div>
        )}
        <div className="eg-z-b">
          <button aria-pressed={painel === 'cenas'} onClick={() => setPainel(painel === 'cenas' ? null : 'cenas')}>Cenas</button>
          <button data-p onClick={j.naPausa ? j.pularPausa : j.pausar}>{j.naPausa ? 'Pular pausa' : j.rodando ? 'Pausar' : 'Retomar'}</button>
          <button aria-pressed={painel === 'ajustes'} onClick={() => setPainel(painel === 'ajustes' ? null : 'ajustes')}>Som e tela</button>
        </div>
      </footer>
    </div>
  );
}
