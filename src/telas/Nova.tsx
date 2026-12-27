import { useEffect, useMemo, useState } from 'react';
import { Botao, BotaoIcone, Deslizante, Icone, Interruptor, Passos, Segmentado } from '@geg-labs/react';
import { FREE_RATE, addDays, bases, dayKey, dur, fmtCompact, fmtInt, goalFor, goalShareEffective, marginVotes, officialTally, pct, planRate, proximos, situar, sum } from '../core';
import type { Election, Round } from '../core/types';
import { loadElection, loadElectionIndex, type ElectionMeta } from '../data/loader';
import { useStore, useUi, type ModoNova } from '../state/store';
import type { Game } from '../state/useGame';
import { Avatar } from '../ui/bits';
import { Marca, Texto } from '../ui/pecas';

export function Nova({ election: atual, game, modo }: { election: Election; game: Game | null; modo: ModoNova }) {
  const { addCampaign, patchCampaign, dailyGoalMin, goals } = useStore(), ir = useUi((u) => u.ir), prev = game?.campaign;
  const replan = modo === 'replanejar' && !!prev, avancar = modo === 'avancar' && !!prev, piso = replan ? 2 : avancar ? 1 : 0;
  const [p, setP] = useState(piso), [e, setE] = useState(atual), [indice, setIndice] = useState<ElectionMeta[]>([]), [abrindo, setAbrindo] = useState<string | null>(null);
  const [round, setRound] = useState<Round>(replan ? prev.round : 2), [foco, setFoco] = useState(replan || avancar ? prev!.focusNr : e.rounds[1].candidates[1]);
  const [dias, setDias] = useState(replan ? Math.max(7, Math.min(180, game!.daysLeft > 0 ? game!.daysLeft : 30)) : 30), [min, setMin] = useState(replan ? prev.dailyGoalMin : dailyGoalMin), [folga, setFolga] = useState((replan && prev.marginPct) || 2);
  const [mais, setMais] = useState(false), [op, setOp] = useState({ penalty: prev && replan ? prev.penalty : true, reactive: prev && replan ? prev.reactive : true, eventsOn: prev && replan ? prev.eventsOn : true });
  const [livre, setLivre] = useState(replan && prev.mode === 'livre'), [fixa, setFixa] = useState(String(replan && prev.mode === 'livre' ? prev.rate : FREE_RATE));
  useEffect(() => { loadElectionIndex().then(setIndice).catch(() => setIndice([])); }, []);

  const nrs = e.rounds[round - 1].candidates, eu = nrs.includes(foco) ? foco : nrs[0];
  const base = replan ? game!.simulated : officialTally(e, round), total = sum(officialTally(e, round));
  const g0 = goalFor(round, eu, base, 0), lidera = g0.deficit <= 0 && g0.kind !== 'avancar', margem = lidera ? folga : 0, g = goalFor(round, eu, base, marginVotes(margem, total));
  const plano = planRate(g.needed, dias, min * (1 + goalShareEffective(goals.length))), taxa = livre ? Math.max(1, Math.round(+fixa) || 1) : plano.rate, rival = e.candidates[g.rivalNr];

  const escolher = async (id: string) => {
    if (id !== e.id) {
      setAbrindo(id);
      try { const n = await loadElection(id); setE(n); setFoco(n.rounds[1].candidates[1]); setRound(2); } catch { setAbrindo(null); return; }
      setAbrindo(null);
    }
    setP(1);
  };
  const comecar = () => {
    const hoje = dayKey(Date.now()), des = { penalty: op.penalty && !livre, reactive: op.reactive && !livre, eventsOn: op.eventsOn && !livre };
    const comum = { days: dias, deadline: addDays(hoje, dias), dailyGoalMin: min, marginPct: margem, rate: taxa, baseNeeded: g.needed, mode: livre ? 'livre' as const : 'plano' as const, ...des };
    if (replan) { patchCampaign(prev.id, { ...comum, status: 'ativa', settledThrough: addDays(hoje, -1), snapshot: { ...prev.allocations } }); ir('hoje'); return; }
    const zero = { round, focusNr: eu, allocations: {}, bonus: {}, opposition: {} }, route = proximos(bases(e, zero).map((b) => situar(b, nrs, eu))).slice(0, 3).map((s) => s.id);
    addCampaign({ electionId: e.id, round, focusNr: eu, ...comum, route });
    ir('roteiro');
  };
  const pcts = useMemo(() => { const t = e.rounds[round - 1].totals, s = t.reduce((a, b) => a + b, 0); return t.map((x) => x / s); }, [e, round]);
  const nome = e.candidates[eu].name, verbo = g.kind === 'avancar' ? 'chega ao 2º turno' : lidera ? `abre ${folga.toLocaleString('pt-BR')}% de folga` : g.kind === 'liderar' ? 'lidera o 1º turno' : `vira contra ${rival.name}`;
  const titulo = replan ? 'Mudar o plano' : ['Qual eleição?', avancar ? 'Quem você apoia no 2º turno?' : 'De que lado?', 'Em quanto tempo?'][p], voltavel = p > piso || !!game;
  return (
    <div className="eg-pag eg-nova">
      {!game && p === 0 && <div className="eg-boas"><Marca tamanho={48} /><h1>Estude e Ganhe</h1><p>Seu tempo de estudo vira votos fictícios numa eleição real do passado.</p></div>}
      <header className="eg-topo">{voltavel && <BotaoIcone icone="chev" className="eg-volta" rotulo="Voltar" aoPressionar={() => (p > piso ? setP(p - 1) : ir('hoje'))} />}<h2>{titulo}</h2></header>
      {!replan && <Passos passos={['Eleição', 'Lado', 'Ritmo']} atual={p} />}
      {p === 0 && <div className="eg-lista">{indice.map((x) => <button key={x.id} className="eg-ln eg-op" aria-pressed={e.id === x.id} disabled={!!abrindo} onClick={() => void escolher(x.id)}><b className="eg-ano">{x.year}</b><span className="eg-ln-t"><b>{x.finalists.join(' × ')}</b><small>{abrindo === x.id ? 'Abrindo…' : 'Presidente'}</small></span><Icone nome="chev" tamanho={16} /></button>)}</div>}
      {p === 1 && (
        <>
          {!avancar && <Segmentado rotulo="Turno" opcoes={[{ valor: '2', rotulo: '2º turno' }, { valor: '1', rotulo: '1º turno' }]} valor={String(round)} aoMudar={(x) => setRound(+x as Round)} />}
          <div className="eg-lista">{nrs.map((n, i) => { const c = e.candidates[n]; return <button key={n} className="eg-ln eg-op" onClick={() => { setFoco(n); setP(2); }}><Avatar key={`${e.id}${n}`} c={c} /><span className="eg-ln-t"><b>{c.name}</b><small>{pct(pcts[i])} · {round === 2 ? (i ? 'perdeu: seu estudo vira o jogo' : 'venceu: seu estudo aumenta a vantagem') : c.party}</small></span><Icone nome="chev" tamanho={16} /></button>; })}</div>
        </>
      )}
      {p === 2 && (
        <>
          <p className="eg-frase eg-frase-m">{livre ? <>Cada minuto de estudo vale <b>{fmtInt(taxa)} votos</b> para {nome}.</> : <>Estudando <b>{dur(min)}</b> por dia, {nome} {verbo} em <b>{dias} dias</b>.</>}</p>
          <Deslizante rotulo="Por dia" valor={min} min={15} max={360} passo={15} aoMudar={setMin} formatar={(x) => dur(x)} />
          <Deslizante rotulo="Prazo" valor={dias} min={7} max={180} aoMudar={setDias} formatar={(x) => `${x} dias`} />
          {lidera && !livre && <Deslizante rotulo={`Folga sobre ${rival.name}`} valor={folga} min={0.5} max={10} passo={0.5} aoMudar={setFolga} formatar={(x) => `${x.toLocaleString('pt-BR')}% · ${fmtCompact(marginVotes(x, total))} votos`} />}
          {!livre && <p className="eg-corrido">{g.needed > 0 ? <>Faltam {fmtInt(g.needed)} votos{replan && ', já contando os seus'}. Cada minuto vale <b>{fmtInt(taxa)} votos</b>.{goals.length > 0 && ' A conta já inclui os votos das suas metas da semana.'}</> : 'Seu candidato já cumpre este objetivo. Aumente a folga para ter um desafio.'}</p>}
          <Texto on={() => setMais(!mais)}>{mais ? 'Menos opções' : 'Mais opções'}</Texto>
          {mais && <>
            {!livre && ([['penalty', 'Oposição ativa', 'Meta não cumprida dá votos ao adversário. Uma folga por semana.'], ['reactive', 'Adversário reage', 'Responde onde você investe mais'], ['eventsOn', 'Eventos', 'Debate, apoio, boato, greve']] as const).map(([k, t, d]) => <Interruptor key={k} rotulo={t} descricao={d} ligado={op[k]} aoMudar={(x) => setOp({ ...op, [k]: x })} />)}
            <Interruptor rotulo="Valor fixo por minuto" descricao="Sem prazo para vencer nem adversário" ligado={livre} aoMudar={setLivre} />
            {livre && <input className="eg-in" type="number" min={1} inputMode="numeric" value={fixa} onChange={(x) => setFixa(x.target.value)} aria-label="Votos por minuto" />}
          </>}
          <Botao tamanho="grande" largo desativado={!livre && g.needed <= 0} aoPressionar={comecar}>{replan ? 'Usar este plano' : 'Começar campanha'}</Botao>
        </>
      )}
    </div>
  );
}
