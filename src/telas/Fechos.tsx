import { useEffect } from 'react';
import { Botao } from '@geg-labs/react';
import { dur, fmtInt } from '../core';
import { useUi } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { celebrate } from '../ui/motion';
import { Folha, PlacarBrasil, Texto } from '../ui/pecas';

export function Vitoria({ j }: { j: Jogo }) {
  const { setModal, abrirNova } = useUi(), { eu, rival, election: e, c } = j, primeiro = c.round === 1, [a, b] = e.rounds[1].candidates;
  useEffect(() => { void celebrate([eu.color, '#4F9D6B', '#ffffff']); }, [eu.color]);
  return (
    <Folha titulo={primeiro ? `${eu.name} está no 2º turno` : `${eu.name} venceu com o seu estudo`} fechar={() => setModal(null)}>
      <PlacarBrasil j={j} />
      <p className="eg-corrido">{primeiro ? <>Com os seus votos, {eu.name} passou {rival.name}. Na eleição real, o 2º turno foi entre {j.cand(a).name} e {j.cand(b).name}.</> : <>Na eleição real de {e.year}, {j.cand(a).name} venceu. Aqui, {fmtInt(j.game.earned)} votos de estudo mudaram a conta.</>}</p>
      <Botao largo tamanho="grande" aoPressionar={() => abrirNova(primeiro ? 'avancar' : 'novo')}>{primeiro ? 'Ir para o 2º turno' : 'Nova campanha'}</Botao>
      <Texto on={() => setModal('retro')}>Ver a retrospectiva</Texto>
    </Folha>
  );
}

export function Derrota({ j }: { j: Jogo }) {
  const { setModal, abrirNova } = useUi(), dias = j.c.losses.filter((l) => !l.free && !l.recovered), min = dias.reduce((t, l) => t + l.shortMin, 0), votos = dias.reduce((t, l) => t + l.votes, 0);
  return (
    <Folha titulo="O prazo acabou" fechar={() => setModal(null)}>
      <PlacarBrasil j={j} />
      <p className="eg-corrido">Faltaram {fmtInt(j.falta)} votos, ou {dur(j.falta / j.taxa)} de estudo.{votos > 0 && ` Em ${dias.length} ${dias.length > 1 ? 'dias' : 'dia'} abaixo da meta, ficaram ${dur(min)} para trás e ${j.rival.name} ganhou ${fmtInt(votos)} votos.`} O que você conquistou continua valendo.</p>
      <Botao largo tamanho="grande" aoPressionar={() => abrirNova('replanejar')}>Continuar com novo prazo</Botao>
      <Botao largo tamanho="grande" variante="secundario" aoPressionar={() => abrirNova('novo')}>Nova campanha</Botao>
      <Texto on={() => setModal('retro')}>Ver a retrospectiva</Texto>
    </Folha>
  );
}
