import { useState } from 'react';
import { Botao, Icone } from '@geg-labs/react';
import { dur, fmtCompact, fmtDate, fmtInt, pct, penaltyVotes, repartir, andar } from '../core';
import { useStore, useUi } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { unlockAudio } from '../ui/sound';
import { comArtigo } from '../ui/geo';
import { Barra, Folha, Forma, Mapa, PlacarBrasil, Secao, Texto, corDe, custo } from '../ui/pecas';
import { Mats, OpcoesSessao, nomeRitmo, useMaterias } from './partes';

const HojeProg = ({ j }: { j: Jogo }) => <span className="eg-prog"><s><i style={{ width: `${Math.min(100, (j.hojeMin / j.meta) * 100)}%` }} /></s>{j.hojeMin} de {dur(j.meta)}</span>;

/** O que vale saber hoje: dia recuperável, risco de perder votos, folga, evento em curso. */
function Avisos({ j }: { j: Jogo }) {
  const { c, perda, rival } = j, abrirNova = useUi((u) => u.abrirNova), resta = j.meta - j.hojeMin;
  if (c.status === 'derrota' || j.game.expired) return <p className="eg-obs"><Icone nome="alert" tamanho={15} /><span><b>O prazo acabou.</b> Você pode continuar com outro prazo. <Texto on={() => abrirNova('replanejar')}>Escolher novo prazo</Texto></span></p>;
  return (
    <>
      {c.boost && c.boost.until >= j.hoje && <p className="eg-obs"><Icone nome="star" tamanho={15} /><span><b>{c.boost.label}:</b> seus votos valem {c.boost.mult.toLocaleString('pt-BR')} vezes até {fmtDate(new Date(`${c.boost.until}T12:00`).getTime())}.</span></p>}
      {perda && (perda.recovered
        ? <p className="eg-obs"><Icone nome="check" tamanho={15} /><span>Ontem recuperado: {j.cand(perda.rivalNr).name} devolveu {fmtInt(perda.votes)} votos.</span></p>
        : <p className="eg-obs"><Icone nome="refresh" tamanho={15} /><span><b>Ontem faltaram {dur(perda.shortMin)}.</b> Estude {dur(perda.shortMin)} além da meta hoje e {j.cand(perda.rivalNr).name} devolve {fmtCompact(perda.votes)} votos.</span></p>)}
      {c.penalty && c.status === 'ativa' && !perda && resta > 0 && <p className="eg-obs"><Icone nome="info" tamanho={15} /><span>Faltam {dur(resta)} para a meta. Se o dia acabar assim, {rival.name} ganha {fmtCompact(penaltyVotes(resta, c.rate))} votos.</span></p>}
      {resta <= 0 && !perda && <p className="eg-obs"><Icone nome="check" tamanho={15} /><span>Meta de hoje cumprida.</span></p>}
    </>
  );
}

function ComoFunciona({ j, fechar }: { j: Jogo; fechar: () => void }) {
  return (
    <Folha titulo="Como funciona a caravana" fechar={fechar}>
      <ol className="eg-como">
        <li><b>Monte o roteiro</b><span>Toque em qualquer estado, na ordem que quiser. Ou use um roteiro pronto.</span></li>
        <li><b>Estude</b><span>Cada minuto vale {fmtInt(j.taxa)} votos no estado da parada 1.</span></li>
        <li><b>O estado vira, a caravana anda</b><span>O que sobrar já cai na próxima parada. Onde {j.eu.name} já vence, a parada dura uma sessão e aumenta a vantagem.</span></li>
      </ol>
      <p className="eg-corrido">Os estados somam para o total do Brasil. É o total que decide a eleição.</p>
      <Botao largo tamanho="grande" aoPressionar={fechar}>Entendi</Botao>
    </Folha>
  );
}

export function Hoje({ j, largo }: { j: Jogo; largo: boolean }) {
  const { start, pomodoro, zen, placeWallet } = useStore(), { ir, setZenOpen } = useUi();
  const ms = useMaterias(), [mat, setMat] = useState(ms[0] ?? ''), [folha, setFolha] = useState<'opcoes' | 'como' | null>(null);
  const a = j.est(j.alvo), n = j.roteiro.length, guardados = Math.max(0, j.game.wallet);
  const rotulo = mat.trim() ? `Estudar ${mat.trim()}` : 'Começar a estudar';
  const comecar = () => { unlockAudio(); start(mat); if (zen.auto) setZenOpen(true); };
  const mandar = () => { const falta = (u: string) => j.estAntes(u).falta, ps = repartir(guardados, j.roteiro, falta); placeWallet(j.c.id, ps, andar(j.roteiro, ps, (u) => Math.max(0, falta(u) - (ps.find((p) => p.uf === u)?.votos ?? 0)))); };
  return (
    <div className="eg-caravana">
      <div className="eg-car-mapa">
        <PlacarBrasil j={j} />
        <Mapa j={j} caravana={j.roteiro} aoTocar={() => ir('roteiro')} />
        <button className="eg-como-b" onClick={() => setFolha('como')}>Como funciona</button>
      </div>
      <div className="eg-car-pe">
        <div className="eg-agora"><Forma uf={a.id} tamanho={46} cor={corDe(j, a)} /><span><small>{j.acabou ? 'Roteiro concluído' : n > 1 ? `Parada 1 de ${n}` : 'Parada única'}</small><b>{a.nome}</b><small>{j.eu.name} {pct(a.pct)} · {a.falta ? <>vira com <b>{custo(j, a)}</b></> : 'já está na frente'}</small></span></div>
        <Barra j={j} s={a} />
        {j.acabou && <Botao tamanho="grande" largo aoPressionar={() => ir('roteiro')}>Escolher próximos estados</Botao>}
        <Botao tamanho="grande" largo variante={j.acabou ? 'secundario' : 'primario'} icone="play" aoPressionar={comecar} className="eg-comecar">{rotulo}</Botao>
        <button className="eg-resumo" onClick={() => setFolha('opcoes')}>{nomeRitmo(pomodoro)}{zen.auto && ' · modo zen'}<span>{mat ? 'Trocar matéria ou ritmo' : 'Escolher matéria ou ritmo'}</span></button>
        {!j.acabou && <div className="eg-seq" aria-label="Próximas paradas">
          {j.roteiro.slice(1, largo ? 6 : 3).map((u, i) => <span key={u}><i>{i + 2}</i><b>{j.est(u).nome}</b><small>{custo(j, j.est(u))}</small></span>)}
          <Botao variante="tonal" tamanho="pequeno" aoPressionar={() => ir('roteiro')}>Editar roteiro</Botao>
        </div>}
        {guardados > 0 && <p className="eg-obs"><Icone nome="box" tamanho={15} /><span><b>{fmtCompact(guardados)} votos guardados.</b> <Texto on={mandar}>Mandar para {comArtigo(j.alvo)}</Texto></span></p>}
        <Secao t={`Dia ${j.dia} de ${j.prazo}`} fim={<HojeProg j={j} />}><Avisos j={j} /></Secao>
      </div>
      {folha === 'opcoes' && <Folha titulo="Sua sessão" fechar={() => setFolha(null)}><Mats valor={mat} aoMudar={setMat} /><OpcoesSessao /><Botao tamanho="grande" largo icone="play" aoPressionar={() => { setFolha(null); comecar(); }} className="eg-comecar">{rotulo}</Botao></Folha>}
      {folha === 'como' && <ComoFunciona j={j} fechar={() => setFolha(null)} />}
    </div>
  );
}
