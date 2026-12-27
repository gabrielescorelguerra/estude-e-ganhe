import { useMemo } from 'react';
import {
  andar, bases, dayKey, diaDaCampanha, elapsedSeconds, isRunning, perdaDeOntem, pomoView, prever, proximos, repartir, secondsByDay, situar, votesFor,
  type Situacao,
} from '../core';
import type { Election } from '../core/types';
import { useNow } from '../ui/useNow';
import { useStore } from './store';
import { useGame, type Game } from './useGame';

/** O que as telas da caravana precisam: a campanha, já somando os votos da sessão (ou do boletim) em andamento. */
export function useJogo(election: Election, game: Game) {
  const { sessions, active, pending, pomodoro } = useStore();
  const now = useNow(!!active, 500), c = game.campaign;
  const nrs = election.rounds[c.round - 1].candidates;
  const base = useMemo(() => bases(election, c), [election, c]);
  const antes = useMemo(() => base.map((b) => situar(b, nrs, c.focusNr)), [base, nrs, c.focusNr]);

  const seg = active ? elapsedSeconds(active, now) : 0;
  const votos = pending ? pending.votes : active ? votesFor(seg, active.rate) : 0;
  // sem roteiro escolhido (campanha nova ou de versões antigas), vale a sugestão: os mais rápidos
  const roteiro = useMemo(() => { const r = c.route.filter((u) => antes.some((s) => s.id === u)); return r.length ? r : proximos(antes).slice(0, 3).map((s) => s.id).concat(proximos(antes).length ? [] : ['SP']); }, [c.route, antes]);
  const partes = useMemo(() => repartir(votos, roteiro, (u) => antes.find((s) => s.id === u)!.falta), [votos, roteiro, antes]);
  const estados = useMemo(() => (partes.length ? base.map((b, i) => { const p = partes.find((x) => x.uf === b.id); return p ? situar(b, nrs, c.focusNr, p.votos) : antes[i]; }) : antes), [partes, base, nrs, c.focusNr, antes]);

  const hoje = dayKey(now), taxa = (active ?? pending)?.rate || c.rate, meta = c.dailyGoalMin;
  const segHoje = useMemo(() => secondsByDay(sessions.filter((s) => s.campaignId === c.id)).get(hoje) ?? 0, [sessions, c.id, hoje]);
  const hojeMin = Math.floor(segHoje / 60), dia = diaDaCampanha(c, hoje);
  const falta = Math.max(0, game.goal.needed - votos), minHoje = segHoje / 60 + votos / taxa;
  const prev = prever({ hoje: dia, prazo: c.days, feito: c.baseNeeded - falta, falta, minHoje, meta, taxa: c.rate });
  const fase = active ? pomoView(active, pomodoro, now) : null, naPausa = !!fase && fase.phase !== 'foco';
  const pick = (l: Situacao[]) => (uf: string) => l.find((s) => s.id === uf)!;
  const est = pick(estados), estAntes = pick(antes), alvo = roteiro[0];
  const eu = election.candidates[c.focusNr], rival = election.candidates[game.goal.rivalNr];

  const de = estAntes(alvo).falta, vence = !de;
  return {
    election, game, c, eu, rival, cand: (nr: number) => election.candidates[nr], taxa, meta, dia, prazo: c.days, hoje, now,
    acabou: c.routeDone, roteiro, alvo, votos, partes, estados, antes, est, estAntes, falta, hojeMin, diaVirada: prev.dia, minDia: prev.minPorDia,
    seg, fase, naPausa, rodando: !!active && isRunning(active) && !naPausa, relogioSeg: fase ? fase.remainingSec : seg,
    perda: c.penalty ? perdaDeOntem(c.losses, hoje) : null,
    /** andamento da parada 1 durante a sessão */
    p: vence ? Math.min(1, minHoje / meta) : Math.min(1, votos / de), vence, virou: !vence && votos >= de,
    /** para onde a caravana vai depois destes votos */
    rota: () => andar(roteiro, partes, (u) => est(u).falta),
  };
}
export type Jogo = ReturnType<typeof useJogo>;
export { useGame };
