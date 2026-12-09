import { useEffect, useState } from 'react';
import { loadElection, loadElectionIndex, type ElectionMeta } from '../../data/loader';
import type { Election, Round } from '../../core/types';
import {
  DIFFICULTY_LABEL, FREE_RATE, addDays, dayKey, difficulty, fmtCompact, fmtDuration, fmtInt, fmtPct,
  goalFor, goalShareEffective, marginVotes, officialTally, planRate, sum,
} from '../../core';
import { useStore, useUi } from '../../state/store';
import type { Game } from '../../state/useGame';
import { Avatar, Modal } from '../../ui/bits';

type Mode = 'novo' | 'avancar' | 'replanejar';

function Toggle({ checked, onChange, title, text }: { checked: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <label className="toggle-row">
      <span><b>{title}</b><span className="small muted">{text}</span></span>
      <span className="switch"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><i /></span>
    </label>
  );
}

export function CampaignSetup({ election: current, mode, game }: { election: Election; mode: Mode; game: Game | null }) {
  const { openCampaign } = useUi();
  const { addCampaign, patchCampaign, setDailyGoal, dailyGoalMin, campaigns } = useStore();
  const cancellable = campaigns.length > 0;
  // eleição escolhida (só muda em campanha nova)
  const [selId, setSelId] = useState(current.id);
  const [election, setElection] = useState(current);
  const [index, setIndex] = useState<ElectionMeta[]>([]);
  useEffect(() => { loadElectionIndex().then(setIndex).catch(() => setIndex([])); }, []);
  const loading = selId !== election.id;
  const replan = mode === 'replanejar' && game;
  const prev = game?.campaign;

  const [round, setRound] = useState<Round>(replan ? prev!.round : mode === 'avancar' ? 2 : 2);
  const r2 = election.rounds[1].candidates;
  useEffect(() => {
    if (selId === election.id) return;
    let alive = true;
    loadElection(selId).then((e) => { if (alive) { setElection(e); setFocus(e.rounds[1].candidates[1]); setRound(2); } }).catch(() => alive && setSelId(election.id));
    return () => { alive = false; };
  }, [selId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [focus, setFocus] = useState<number>(() => {
    if (replan) return prev!.focusNr;
    if (mode === 'avancar') return r2.includes(prev?.focusNr ?? -1) ? prev!.focusNr : r2[0];
    return election.rounds[1].candidates[1];
  });
  const [days, setDays] = useState(replan ? Math.max(7, Math.min(180, game!.daysLeft > 0 ? game!.daysLeft : 30)) : 30);
  const [minutes, setMinutes] = useState(replan ? prev!.dailyGoalMin : dailyGoalMin);
  const [marginPct, setMarginPct] = useState(replan ? prev!.marginPct || 2 : 2);
  const [penalty, setPenalty] = useState(replan ? prev!.penalty : true);
  const [reactive, setReactive] = useState(replan ? prev!.reactive : true);
  const [eventsOn, setEventsOn] = useState(replan ? prev!.eventsOn : true);
  const [free, setFree] = useState(replan ? prev!.mode === 'livre' : false);
  const [freeRate, setFreeRate] = useState(replan && prev!.mode === 'livre' ? prev!.rate : FREE_RATE);

  const roundCands = election.rounds[round - 1].candidates;
  const focusNr = roundCands.includes(focus) ? focus : roundCands[0];

  // base de cálculo: oficial (nova campanha) ou situação simulada atual (replanejar)
  const base = replan ? game!.simulated : officialTally(election, round);
  const total = sum(replan ? game!.official : base);
  const g0 = goalFor(round, focusNr, base, 0);
  const leading = g0.deficit <= 0 && g0.kind !== 'avancar';
  const effMargin = leading ? marginPct : 0;
  const goal = goalFor(round, focusNr, base, marginVotes(effMargin, total));
  const nGoals = useStore((s) => s.goals.length);
  const share = goalShareEffective(nGoals);
  // as metas semanais rendem votos extras: a taxa por minuto pode ser menor
  const plan = planRate(goal.needed, days, minutes * (1 + share));
  const rate = free ? Math.max(1, Math.round(freeRate)) : plan.rate;
  const diff = difficulty(minutes);
  const rival = election.candidates[goal.rivalNr];
  const me = election.candidates[focusNr];
  const stuck = !free && goal.needed <= 0;

  const submit = () => {
    const common = { days, deadline: addDays(dayKey(Date.now()), days), dailyGoalMin: minutes, marginPct: effMargin, rate, baseNeeded: goal.needed };
    setDailyGoal(minutes);
    if (replan) {
      patchCampaign(prev!.id, { ...common, mode: free ? 'livre' : 'plano', penalty: penalty && !free, reactive: reactive && !free, eventsOn: eventsOn && !free, status: 'ativa', settledThrough: addDays(dayKey(Date.now()), -1) });
    } else {
      addCampaign({ electionId: election.id, round, focusNr, mode: free ? 'livre' : 'plano', penalty: penalty && !free, reactive: reactive && !free, eventsOn: eventsOn && !free, ...common });
    }
    openCampaign(null);
  };

  const title = replan ? 'Replanejar a campanha' : mode === 'avancar' ? 'Rumo ao 2º turno' : 'Nova campanha';
  const goalText =
    goal.kind === 'avancar' ? `Passar ${rival.name} e chegar ao 2º turno`
    : goal.kind === 'liderar' ? `Superar ${rival.name} e liderar o 1º turno` : `Vencer ${rival.name} no 2º turno`;

  return (
    <Modal title={title} wide onClose={cancellable ? () => openCampaign(null) : undefined}>
      {!cancellable && !replan && (
        <p className="muted">
          Escolha uma disputa real do passado. Cada minuto de estudo vira votos fictícios, separados da apuração oficial do TSE.
          Você define o prazo e a meta diária, e o app calcula quantos votos cada minuto vale para a vitória ser alcançável.
        </p>
      )}
      <div className="steps">
        {!replan && mode === 'novo' && (
          <>
            <div className="sect">
              <div className="step-h"><span className="n">1</span><span className="lbl">Eleição</span></div>
              <div className="choice">
                {(index.length ? index : [{ id: current.id, year: current.year, finalists: [], title: current.title } as unknown as ElectionMeta]).map((e) => (
                  <button key={e.id} aria-pressed={selId === e.id} onClick={() => setSelId(e.id)}>
                    <b>Presidente · {e.year}</b>
                    <span className="small muted">{e.finalists.length ? `${e.finalists.join(' × ')}, 2º turno` : 'Dados oficiais do TSE'}</span>
                  </button>
                ))}
                <button disabled><b>Governador e outros cargos</b><span className="small muted">Em breve</span></button>
              </div>
            </div>
            <div className="sect">
              <div className="step-h"><span className="n">2</span><span className="lbl">Turno</span></div>
              <div className="choice">
                <button aria-pressed={round === 1} onClick={() => setRound(1)}><b>1º turno</b><span className="small muted">{election.rounds[0].candidates.length} candidatos. Se chegar ao 2º turno, você avança.</span></button>
                <button aria-pressed={round === 2} onClick={() => setRound(2)}><b>2º turno</b><span className="small muted">{election.rounds[1].candidates.slice(0, 2).map((n) => election.candidates[n].name).join(' × ')}, disputa direta.</span></button>
              </div>
            </div>
          </>
        )}

        {!replan && (
          <div className="sect">
            <div className="step-h"><span className="n">{mode === 'novo' ? 3 : 1}</span><span className="lbl">{mode === 'avancar' ? 'Quem você apoia no 2º turno?' : 'Seu candidato'}</span></div>
            <div className="cands" role="group">
              {roundCands.map((nr) => {
                const c = election.candidates[nr];
                const t = election.rounds[round - 1].totals[roundCands.indexOf(nr)];
                return (
                  <button key={nr} aria-pressed={focusNr === nr} onClick={() => setFocus(nr)}>
                    <Avatar c={c} lg />
                    <span><b>{c.name}</b><br /><span className="small muted">{c.party} · {fmtPct(t / election.rounds[round - 1].totals.reduce((a, b) => a + b, 0))} oficial</span></span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="sect">
          {!replan && <div className="step-h"><span className="n">{mode === 'novo' ? 4 : 2}</span><span className="lbl">Prazo e meta</span></div>}
          <div className="sliders">
            <div className="slider-row">
              <div className="top"><span className="lbl">Prazo para o objetivo</span><b className="num">{days} dias</b></div>
              <input type="range" min={7} max={180} value={days} onChange={(e) => setDays(+e.target.value)} aria-label="Prazo em dias" />
            </div>
            <div className="slider-row">
              <div className="top"><span className="lbl">Meta de estudo por dia</span><b className="num">{fmtDuration(minutes * 60)}</b></div>
              <input type="range" min={15} max={360} step={5} value={minutes} onChange={(e) => setMinutes(+e.target.value)} aria-label="Meta diária em minutos" />
            </div>
            {leading && !free && (
              <div className="slider-row">
                <div className="top"><span className="lbl">{me.name} já lidera; folga que você quer construir</span><b className="num">{marginPct.toLocaleString('pt-BR')}% ≈ {fmtCompact(marginVotes(marginPct, total))} votos</b></div>
                <input type="range" min={0.5} max={10} step={0.5} value={marginPct} onChange={(e) => setMarginPct(+e.target.value)} aria-label="Folga em porcentagem" />
              </div>
            )}
          </div>
        </div>

        {!free && (
          <div className="sect">
            <span className="lbl">Desafios da campanha</span>
            <Toggle checked={penalty} onChange={setPenalty} title="Oposição ativa"
              text={`Cada minuto da meta diária que você não estuda dá votos ao adversário (≈ ${fmtInt(rate / 2)} por minuto). Uma folga por semana.`} />
            <Toggle checked={reactive} onChange={setReactive} title="Adversário reage"
              text="Onde você investe muitos votos, o adversário responde com uma parte deles no fim do dia." />
            <Toggle checked={eventsOn} onChange={setEventsOn} title="Eventos de campanha"
              text="De vez em quando acontece algo: debate, apoio, boato, greve. Quem cumpre a meta tem mais sorte." />
            <p className="small muted">Se o prazo acabar sem o objetivo, você perde.</p>
          </div>
        )}

        <div className="plan" aria-live="polite">
          <span className="caps">Objetivo</span>
          <span className="serif" style={{ fontSize: 19 }}>{free ? `Estudar livremente por ${me.name}` : goalText}</span>
          {!free && <span className="small muted">
            {goal.needed > 0 ? <>Faltam <b className="num">{fmtInt(goal.needed)}</b> votos{replan ? ' (já descontados os votos que você alocou)' : ''}.</> : 'Seu candidato já cumpre este objetivo.'}
          </span>}
          <span className="big num">1 min = {fmtInt(rate)} votos</span>
          <span className="small muted">
            {fmtInt(rate * 60)} votos por hora de estudo
            {!free && <> · {fmtDuration(days * minutes * 60)} planejados em {days} dias · dificuldade <b>{DIFFICULTY_LABEL[diff]}</b></>}
            {!free && share > 0 && <><br />Contando com as suas {nGoals} {nGoals === 1 ? 'meta semanal' : 'metas semanais'}, que podem render até {Math.round(share * 100)}% a mais de votos. Sem cumpri-las, você precisa estudar mais.</>}
          </span>
          {stuck && <span className="small study-text">Aumente a folga, ou escolha outro candidato, para criar um desafio.</span>}
        </div>

        <details>
          <summary className="small muted" style={{ cursor: 'pointer' }}>Modo livre: definir a taxa manualmente</summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /> Usar taxa fixa, sem objetivo calculado
            </label>
            {free && (
              <div className="field"><label htmlFor="fr">Votos por minuto</label>
                <input id="fr" className="in" type="number" min={1} value={freeRate} onChange={(e) => setFreeRate(+e.target.value)} /></div>
            )}
          </div>
        </details>
      </div>
      <div className="actions">
        {(cancellable || replan) && <button className="btn ghost" onClick={() => openCampaign(null)}>Cancelar</button>}
        <button className="btn" disabled={stuck || loading} onClick={submit}>{replan ? 'Aplicar novo plano' : 'Começar campanha'}</button>
      </div>
    </Modal>
  );
}
