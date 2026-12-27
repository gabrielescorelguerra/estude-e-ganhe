import { useState } from 'react';
import { Botao, BotaoIcone, Icone } from '@geg-labs/react';
import { dur, fmtClock, fmtCompact, fmtDuration, fmtInt, pct } from '../core';
import { useStore, useUi } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { comArtigo } from '../ui/geo';
import { Barra, Enche, Folha, Forma, Marca, PlacarBrasil, Texto, corDe, iconeDe } from '../ui/pecas';
import { somDaUrna } from '../ui/urna';
import { Alvos, useMaterias } from './partes';

/** "Faltam 12 min para virar Minas", em três pedaços: o do meio vai em destaque */
export function frase(j: Jogo): [string, string, string] {
  const prox = j.partes[1]?.uf;
  if (j.vence) return [`Reforçando ${comArtigo(j.alvo)}: `, `+${fmtCompact(j.votos)}`, ' votos'];
  if (j.virou) return ['', `${j.est(j.alvo).nome} virou.`, prox ? ` Os votos agora vão para ${comArtigo(prox)}.` : ' Os votos agora aumentam a vantagem.'];
  return ['Faltam ', dur((j.estAntes(j.alvo).falta - j.votos) / j.taxa), ` para virar ${comArtigo(j.alvo)}`];
}

export function Fase({ j }: { j: Jogo }) {
  const cycles = useStore((s) => s.pomodoro.cycles), f = j.fase;
  if (!f) return null;
  return <p className="eg-fase"><span aria-hidden="true">{Array.from({ length: cycles }, (_, i) => <i key={i} data-ok={i < (j.naPausa ? f.blockInCycle : f.blockInCycle - 1) || undefined} data-vez={(!j.naPausa && i === f.blockInCycle - 1) || undefined} />)}</span>{f.phase === 'pausa' ? 'Pausa' : f.phase === 'pausa-longa' ? 'Pausa longa' : j.rodando ? `Foco ${f.blockInCycle} de ${cycles}` : 'Pausado'}</p>;
}

/** pausar, retomar ou pular a pausa, conforme o momento */
export function usePausar(j: Jogo): [string, () => void] {
  const { pause, resume, skipBreak } = useStore();
  return j.naPausa ? ['Pular pausa', skipBreak] : j.rodando ? ['Pausar', pause] : ['Retomar', resume];
}

export function Sessao({ j }: { j: Jogo }) {
  const { active, finish, discard } = useStore(), { setZenOpen, toast } = useUi(), [rot, pausar] = usePausar(j), [sair, setSair] = useState(false), [a, b, c] = frase(j), label = active?.label;
  return (
    <div className="eg-ses">
      <header className="eg-ses-topo"><span><Icone nome={iconeDe(label ?? '')} tamanho={18} /><b>{label || 'Estudo livre'}</b></span><div><Botao variante="tonal" tamanho="pequeno" icone="moon" aoPressionar={() => setZenOpen(true)}>Zen</Botao><BotaoIcone icone="trash" rotulo="Descartar sessão" aoPressionar={() => setSair(true)} /></div></header>
      <div className="eg-ses-c">
        {j.fase ? <Fase j={j} /> : !j.rodando && <p className="eg-fase">Pausado</p>}
        <Enche uf={j.alvo} p={j.p} tamanho="min(270px, 66cqw, 38vh)" rodando={j.rodando} cor={j.eu.color} fundo={j.vence ? j.eu.color : j.cand(j.estAntes(j.alvo).rivalNr).color} />
        <time className="eg-t" role="timer">{fmtClock(j.relogioSeg)}</time>
        <p>{a}<b>{b}</b>{c}</p>
      </div>
      <PlacarBrasil j={j} mini />
      <div className="eg-ses-b"><Botao variante="secundario" tamanho="grande" aoPressionar={pausar}>{rot}</Botao><Botao tamanho="grande" icone="check" aoPressionar={() => { if (!finish()) toast({ title: 'Sessão muito curta', text: 'Menos de 5 segundos não vira voto.', tone: 'neutro' }); }}>Concluir</Botao></div>
      {sair && <Folha titulo="Descartar esta sessão?" fechar={() => setSair(false)}><p className="eg-corrido">Os {fmtDuration(j.seg)} e os {fmtInt(j.votos)} votos não serão guardados.</p><Botao largo tamanho="grande" variante="destrutivo" aoPressionar={discard}>Descartar</Botao><Botao largo tamanho="grande" variante="fantasma" aoPressionar={() => setSair(false)}>Continuar estudando</Botao></Folha>}
    </div>
  );
}

export function Boletim({ j }: { j: Jogo }) {
  const { pending, editPending, dropPending, savePending, prefs } = useStore(), { toast, ir } = useUi(), [trocar, setTrocar] = useState(false), ms = useMaterias();
  if (!pending) return null;
  const min = pending.seconds / 60, ajustar = (d: number) => editPending({ seconds: Math.max(60, (d > 0 ? Math.floor(min / 5 + 1e-6) + 1 : Math.ceil(min / 5 - 1e-6) - 1) * 300) });
  const guardar = () => {
    const n = j.votos, desfazer = savePending(j.partes, j.rota());
    if (prefs.urna) somDaUrna();
    ir('hoje');
    toast({ title: `+${fmtInt(n)} votos guardados`, tone: 'bom', acao: { rotulo: 'Desfazer', fazer: () => { desfazer(); if (useUi.getState().modal === 'vitoria') useUi.getState().setModal(null); } } });
  };
  return (
    <div className="eg-fim">
      <div className="eg-papel">
        <header><Marca tamanho={26} /><span><b>Boletim da sessão</b><small>{new Date(pending.start).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de |\./g, ' ').replace(/ +/g, ' ')} · dia {j.dia}</small></span></header>
        <dl>
          <div><dt>Matéria</dt><dd><input className="eg-sel" aria-label="Matéria" list="materias" value={pending.label} placeholder="Estudo livre" maxLength={60} onChange={(e) => editPending({ label: e.target.value })} /><datalist id="materias">{ms.map((m) => <option key={m} value={m} />)}</datalist></dd></div>
          <div><dt>Tempo</dt><dd className="eg-ajuste"><BotaoIcone icone="chevd" rotulo="Menos 5 minutos" desativado={min <= 1} aoPressionar={() => ajustar(-1)} /><b>{fmtDuration(pending.seconds)}</b><BotaoIcone icone="chevd" rotulo="Mais 5 minutos" desativado={min >= 720} aoPressionar={() => ajustar(1)} className="eg-cima" /></dd></div>
        </dl>
        <p className="eg-total"><b>{fmtInt(j.votos)}</b><span>votos para {j.eu.name}</span></p>
        <ul>{j.partes.map((p) => { const a = j.estAntes(p.uf), d = j.est(p.uf); return (
          <li key={p.uf}><Forma uf={p.uf} tamanho={30} cor={corDe(j, d)} /><span><b>{d.nome}{d.falta === 0 && a.falta > 0 && <em>virou</em>}</b><Barra j={j} s={d} /><small>{pct(a.pct)} → {pct(d.pct)}{d.falta > 0 && ` · faltam ${dur(d.falta / j.taxa)}`}</small></span></li>); })}</ul>
        <Texto on={() => setTrocar(!trocar)}>{trocar ? 'Fechar' : 'Mandar para outro estado'}</Texto>
        {trocar && <Alvos j={j} aoEscolher={() => setTrocar(false)} />}
        <footer>Votos de estudo são fictícios. Apuração oficial: TSE, {j.c.round}º turno de {j.election.year}.</footer>
      </div>
      <div className="eg-ses-b"><Botao variante="fantasma" neutro tamanho="grande" aoPressionar={() => { const s = pending; dropPending(); toast({ title: 'Boletim descartado', tone: 'neutro', acao: { rotulo: 'Desfazer', fazer: () => useStore.getState().active || useStore.setState({ pending: s }) } }); }}>Descartar</Botao><Botao tamanho="grande" aoPressionar={guardar}>Guardar</Botao></div>
    </div>
  );
}
