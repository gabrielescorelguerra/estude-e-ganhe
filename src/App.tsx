import { Component, useEffect, useState, type ReactNode } from 'react';
import { App as Nativo } from '@capacitor/app';
import { GegProvider, Lateral, NavegacaoInferior, type DestinoNav } from '@geg-labs/react';
import { MotionConfig } from 'motion/react';
import type { Election } from './core/types';
import {
  BADGES, addTallies, dayKey, devolver, fmtInt, officialTally, oppTally, perdaDeOntem, sameSnap, secondsByDay, snapOf, streak, studyTally, sum, winnerOf, type BadgeStats,
} from './core';
import { DEFAULT_ELECTION, loadElection, loadUfGeo } from './data/loader';
import { isNative, onServiceButton, setKeepAwake, syncPhaseAlarm, syncReminders, syncSessionService } from './platform/native';
import { runGoals } from './state/goalsRun';
import { runSettlement } from './state/settle';
import { selectCampaign, useStore, useUi, type Tela } from './state/store';
import { useGame, type Game } from './state/useGame';
import { useJogo } from './state/useJogo';
import { Ajustes } from './telas/Ajustes';
import { Campanha } from './telas/Campanha';
import { Hoje } from './telas/Hoje';
import { Derrota, Vitoria } from './telas/Fechos';
import { Nova } from './telas/Nova';
import { Retrospectiva } from './telas/Retrospectiva';
import { Roteiro } from './telas/Roteiro';
import { Boletim, Sessao } from './telas/Sessao';
import { TelaMapa } from './telas/TelaMapa';
import { Toasts } from './ui/Toasts';
import { prepararFormas } from './ui/geo';
import { Marca } from './ui/pecas';
import { chime } from './ui/sound';
import { useMedia } from './ui/useMedia';
import { Zen } from './zen/Zen';

const PERFIL = {
  versao: 2 as const, nome: 'Estude e Ganhe',
  marca: { primaria: '#4F9D6B', sobrescrever: { claro: { primaria: '#357550', 'primaria-texto': '#357550', 'icone-inicio': '#4F9D6B', 'icone-fim': '#357550' } } },
  tipografia: { texto: 'jakarta' as const, numeros: 'igual' as const }, cabecalho: { estilo: 'neutro' as const }, cobrinha: { posicao: 'nenhuma' as const },
  forma: { raio: 'suave' as const, densidade: 'padrao' as const, superficie: 'plana' as const, agrupamento: 'lista' as const },
};
const NAV: DestinoNav[] = [{ valor: 'hoje', rotulo: 'Hoje', icone: 'home' }, { valor: 'mapa', rotulo: 'Mapa', icone: 'globe' }, { valor: 'campanha', rotulo: 'Campanha', icone: 'chart' }, { valor: 'ajustes', rotulo: 'Ajustes', icone: 'gear' }];

/** um erro numa tela não pode deixar o app em branco: os dados continuam salvos */
class Rede extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() { return { erro: true }; }
  render() { return this.state.erro ? <Aviso titulo="Algo deu errado nesta tela" texto="Seus votos e sessões continuam salvos." rotulo="Recarregar" fazer={() => location.reload()} /> : this.props.children; }
}
const Aviso = ({ titulo, texto, rotulo, fazer }: { titulo: string; texto: string; rotulo: string; fazer: () => void }) => <div className="eg-aviso" role="alert"><h2>{titulo}</h2><p>{texto}</p><button onClick={fazer}>{rotulo}</button></div>;

export default function App() {
  const [election, setElection] = useState<Election | null>(null), [err, setErr] = useState(false);
  const theme = useStore((s) => s.theme), sistema = useMedia('(prefers-color-scheme: dark)'), tema = theme === 'escuro' || (theme === 'auto' && sistema) ? 'escuro' : 'claro';
  // a eleição carregada acompanha a campanha ativa (cada campanha tem a sua)
  const wanted = useStore((s) => selectCampaign(s)?.electionId ?? DEFAULT_ELECTION);
  const load = () => { setErr(false); Promise.all([loadElection(wanted), loadUfGeo()]).then(([e, g]) => { prepararFormas(g); setElection(e); }).catch(() => setErr(true)); };
  useEffect(load, [wanted]);
  useEffect(() => { document.documentElement.dataset.tema = tema; document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.removeAttribute('media'); m.setAttribute('content', tema === 'escuro' ? '#131915' : '#FFFFFF'); }); }, [tema]);
  return (
    <GegProvider perfil={PERFIL} tema={tema} className="eg-raiz">
      <MotionConfig reducedMotion="user"><Rede>
        {err ? <Aviso titulo="Não consegui abrir os dados da eleição" texto="Eles vêm junto com o app. Confira a conexão, se for a primeira vez que você abre." rotulo="Tentar de novo" fazer={load} />
          : !election || election.id !== wanted ? <div className="eg-aviso" role="status"><p>Abrindo a eleição…</p></div> : <Shell election={election} />}
      </Rede></MotionConfig>
    </GegProvider>
  );
}

function Shell({ election }: { election: Election }) {
  const game = useGame(election), largo = useMedia('(min-width: 900px)');
  useRotinas(election, game);
  return (
    <div className="eg-ap" id="ap" data-larg={largo ? 'computador' : 'celular'}>
      {game ? <Dentro election={election} game={game} largo={largo} /> : <main className="eg-rola"><Nova election={election} game={null} modo="novo" /></main>}
      <Toasts />
    </div>
  );
}

function Dentro({ election, game, largo }: { election: Election; game: Game; largo: boolean }) {
  const { active, pending } = useStore(), { tela, ir, nova, zenOpen, setZenOpen, modal, setModal } = useUi(), j = useJogo(election, game);
  const foco = !!active || !!pending || tela === 'nova' || tela === 'roteiro', chave = active ? 's' : pending ? 'f' : tela === 'nova' ? `nova-${nova}` : tela;
  useEffect(() => { if (!active) setZenOpen(false); }, [active, setZenOpen]);
  return (
    <div className="eg-corpo" style={{ ['--eu' as string]: j.eu.color, ['--rival' as string]: j.rival.color }}>
      {!foco && largo && <Lateral itens={NAV} valor={tela} aoMudar={(x) => ir(x as Tela)} marca={<Marca />} nome="Estude e Ganhe" />}
      <main className="eg-rola" key={chave}>
        {active ? <Sessao j={j} /> : pending ? <Boletim j={j} />
          : tela === 'hoje' ? <Hoje j={j} largo={largo} /> : tela === 'roteiro' ? <Roteiro j={j} /> : tela === 'mapa' ? <TelaMapa j={j} largo={largo} /> : tela === 'campanha' ? <Campanha j={j} /> : tela === 'nova' ? <Nova election={election} game={game} modo={nova} /> : <Ajustes j={j} />}
      </main>
      {!foco && !largo && <NavegacaoInferior itens={NAV} valor={tela} aoMudar={(x) => ir(x as Tela)} />}
      {zenOpen && active && <Zen j={j} fechar={() => setZenOpen(false)} />}
      {!active && !pending && modal === 'vitoria' && <Vitoria j={j} />}
      {!active && !pending && modal === 'derrota' && <Derrota j={j} />}
      {modal === 'retro' && <Retrospectiva election={election} game={game} fechar={() => setModal(null)} />}
    </div>
  );
}

/** O que roda por trás das telas: relógio, avisos, fechamento dos dias, metas, conquistas, vitória e derrota. */
function useRotinas(election: Election, game: Game | null) {
  const { patchCampaign, campaigns, applySettlement, sessions, badges, unlockBadges, dailyGoalMin, goals, goalChecks, applyGoalResult } = useStore();
  const toast = useUi((u) => u.toast), setModal = useUi((u) => u.setModal);
  // com sessão ou boletim em aberto, o dia ainda pode receber estudo: nada é apurado
  const ocupado = useStore((s) => !!s.active || !!s.pending);
  const [today, setToday] = useState(() => dayKey(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey(Date.now())), 30000);
    return () => clearInterval(id);
  }, []);

  // um “Desfazer” antigo não pode mexer na sessão nova
  useEffect(() => { if (ocupado) useUi.setState((s) => ({ toasts: s.toasts.filter((t) => !t.acao) })); }, [ocupado]);

  // botão Voltar do Android: fecha o que estiver aberto, volta para Hoje e só então sai
  useEffect(() => {
    if (!isNative) return;
    const h = Nativo.addListener('backButton', () => {
      const u = useUi.getState();
      const folha = document.querySelector<HTMLElement>('.eg-veu');
      if (folha) folha.click();
      else if (u.zenOpen) u.setZenOpen(false);
      else if (u.modal) u.setModal(null);
      else if (u.tela !== 'hoje') u.ir('hoje');
      else void Nativo.minimizeApp();
    });
    return () => { void h.then((x) => x.remove()); };
  }, []);

  // ---- Pomodoro, segundo plano, lembretes ----
  const active = useStore((s) => s.active);
  const pomodoro = useStore((s) => s.pomodoro);
  const reminders = useStore((s) => s.reminders);
  const prefs = useStore((s) => s.prefs);
  const focusName = election.candidates[game?.campaign.focusNr ?? -1]?.name ?? '';
  const rivalName = election.candidates[game?.goal.rivalNr ?? -1]?.name ?? '';

  // troca de fase: confere a cada segundo e ao voltar para o app
  const hasPomo = !!active?.pomo;
  useEffect(() => {
    if (!hasPomo) return;
    const run = () => {
      for (const ev of useStore.getState().tick(Date.now())) {
        const toBreak = ev.to !== 'foco';
        if (Date.now() - ev.at < 20000) {
          if (prefs.sound) chime(toBreak ? 'pausa' : 'foco');
          if (prefs.sound) navigator.vibrate?.(toBreak ? [120, 80, 120] : 200);
          toast({ title: toBreak ? (ev.to === 'pausa-longa' ? 'Pausa longa' : 'Hora da pausa') : 'De volta ao foco', text: toBreak ? 'Bloco concluído. Respire um pouco.' : 'Pausa terminou. Próximo bloco.', tone: toBreak ? 'bom' : 'neutro' });
        }
      }
    };
    run();
    const id = setInterval(run, 1000);
    document.addEventListener('visibilitychange', run);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', run); };
  }, [hasPomo, prefs.sound, toast]);

  // notificação fixa + alarme do fim da fase
  const phaseKey = active ? `${active.id}|${active.label}|${active.pomo?.phase}|${active.pomo?.blocks}|${active.segments.length}|${active.segments[active.segments.length - 1]?.end ?? 'run'}` : 'none';
  useEffect(() => {
    void syncSessionService(active, pomodoro, { focusName, rate: active?.rate ?? 0, enabled: prefs.foreground });
    void syncPhaseAlarm(active, pomodoro);
  }, [phaseKey, prefs.foreground]); // eslint-disable-line react-hooks/exhaustive-deps

  // botões da notificação (pausar/retomar/pular, finalizar)
  useEffect(() => {
    let off = () => {};
    void onServiceButton((id) => {
      const st = useStore.getState();
      if (id === 2) { st.finish(); return; }
      const a = st.active;
      if (!a) return;
      if (a.pomo?.phase === 'pausa') st.skipBreak();
      else if (a.segments[a.segments.length - 1].end === undefined) st.pause();
      else st.resume();
    }).then((o) => { off = o; });
    return () => off();
  }, []);

  // tela ligada enquanto estuda
  useEffect(() => {
    const want = !!active && prefs.keepAwake;
    const apply = () => void setKeepAwake(want && document.visibilityState === 'visible');
    apply();
    document.addEventListener('visibilitychange', apply);
    return () => { document.removeEventListener('visibilitychange', apply); void setKeepAwake(false); };
  }, [active, prefs.keepAwake]);

  // lembretes
  const studiedToday = secondsByDay(sessions.filter((s) => s.campaignId === game?.campaign.id)).get(today) ?? 0;
  useEffect(() => {
    if (!game || game.campaign.status !== 'ativa') { void syncReminders({ cfg: { ...reminders, daily: false, risk: false }, now: Date.now(), today, goalMin: 0, studiedTodaySec: 0, focusName, rivalName, penalty: false, rate: 0 }); return; }
    void syncReminders({
      cfg: reminders, now: Date.now(), today, goalMin: game.campaign.dailyGoalMin, studiedTodaySec: studiedToday,
      focusName, rivalName, penalty: game.campaign.penalty, rate: game.campaign.rate,
    });
  }, [reminders, today, Math.floor(studiedToday / 60), game?.campaign.id, game?.campaign.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // fechamento dos dias: metas não cumpridas, contra-ataque e eventos
  const camp = game?.campaign;
  useEffect(() => {
    if (!game || !camp || ocupado || camp.status !== 'ativa' || camp.mode === 'livre' || game.goal.reached) return;
    if (!camp.penalty && !camp.reactive && !camp.eventsOn) return;
    const s = runSettlement({ campaign: camp, sessions, election, today, rivalNr: game.goal.rivalNr });
    if (!s) return;
    applySettlement(camp.id, s);
    // avisa dos fatos mais recentes (no máximo 2)
    s.feed.filter((f) => f.kind !== 'perda' || f.tone === 'ruim').slice(0, 2)
      .forEach((f) => toast({ title: f.title, text: f.text, tone: f.tone }));
  }, [camp, game, sessions, today, election, ocupado, applySettlement, toast]);

  // ontem perdido, recuperado hoje: o adversário devolve os votos
  const recover = useStore((s) => s.recover);
  const perda = camp?.penalty ? perdaDeOntem(camp.losses, today) : null;
  useEffect(() => {
    if (!camp || !perda || perda.recovered || studiedToday < (camp.dailyGoalMin + perda.shortMin) * 60) return;
    const quem = election.candidates[perda.rivalNr].name, text = `${quem} devolveu ${fmtInt(perda.votes)} votos.`;
    const op = devolver(camp.opposition, perda, election.places.map((p) => p.id), election.places.map((p) => sum(officialTally(election, camp.round, p.id))));
    recover(camp.id, perda.day, op, { id: `${camp.id}-rec-${perda.day}`, day: today, kind: 'recuperado', tone: 'bom', title: 'Ontem recuperado', text });
    toast({ title: 'Ontem recuperado', text, tone: 'bom' });
  }, [camp, perda, studiedToday, today, election, recover, toast]);

  // prazo encerrado sem o objetivo: derrota
  const lost = game?.expired && !ocupado && game.campaign.status === 'ativa' && game.campaign.mode !== 'livre';
  useEffect(() => {
    if (!game || !lost) return;
    patchCampaign(game.campaign.id, { status: 'derrota' });
    setModal('derrota');
  }, [lost, game, patchCampaign, setModal]);

  // metas semanais: prêmio ao cumprir, punição quando a semana fecha sem cumprir
  useEffect(() => {
    if (!game || !camp || ocupado || camp.status !== 'ativa' || camp.mode === 'livre' || game.goal.reached) return;
    const r = runGoals({ campaign: camp, goals, checks: goalChecks, sessions, election, today, rivalNr: game.goal.rivalNr });
    if (!r) return;
    applyGoalResult(camp.id, r);
    r.feed.slice(0, 2).forEach((f) => toast({ title: f.title, text: f.text, tone: f.tone }));
  }, [camp, game, goals, goalChecks, sessions, today, election, ocupado, applyGoalResult, toast]);

  // histórico diário (alimenta a retrospectiva)
  const recordHistory = useStore((s) => s.recordHistory);
  useEffect(() => {
    if (!camp) return;
    const snap = snapOf(camp);
    if (!sameSnap(camp.history?.[today], snap)) recordHistory(camp.id, today, snap);
  }, [camp?.allocations, camp?.bonus, camp?.opposition, camp?.id, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // conquistas
  useEffect(() => {
    if (!game) return;
    const byDay = secondsByDay(sessions);
    let flips = 0;
    for (const p of election.places) {
      const off = officialTally(election, game.campaign.round, p.id);
      const sim = addTallies(addTallies(off, studyTally(game.campaign, p.id)), oppTally(game.campaign, p.id));
      if (p.kind === 'uf' && winnerOf(sim)?.nr !== winnerOf(off)?.nr) flips++;
    }
    const hour = (ts: number) => new Date(ts).getHours();
    const stats: BadgeStats = {
      sessions: sessions.length,
      totalSeconds: sessions.reduce((a, x) => a + x.seconds, 0),
      streak: streak(byDay, dailyGoalMin, today),
      longestSessionMin: Math.max(0, ...sessions.map((x) => x.seconds / 60)),
      flips,
      advanced: campaigns.some((c) => c.round === 1 && c.status === 'vencida'),
      won: campaigns.some((c) => c.round === 2 && c.status === 'vencida'),
      earlyBird: sessions.some((x) => hour(x.start) >= 4 && hour(x.start) < 6),
      nightOwl: sessions.some((x) => hour(x.start) >= 23),
      counters: campaigns.reduce((a, c) => a + c.feed.filter((f) => f.kind === 'contra').length, 0),
      events: campaigns.reduce((a, c) => a + c.feed.filter((f) => f.kind === 'evento').length, 0),
      goalsDone: campaigns.reduce((a, c) => a + Object.keys(c.goalLog ?? {}).filter((k) => k.startsWith('aw|')).length, 0),
    };
    const fresh = BADGES.filter((b) => !badges[b.id] && b.check(stats));
    if (!fresh.length) return;
    unlockBadges(fresh.map((b) => b.id));
    fresh.slice(0, 2).forEach((b) => toast({ title: `Conquista: ${b.name}`, text: b.desc, tone: 'conquista' }));
  }, [sessions, campaigns, game, election, badges, dailyGoalMin, today, unlockBadges, toast]);

  // objetivo atingido: marca a campanha e celebra uma única vez
  const reached = game?.goal.reached && game.campaign.status === 'ativa';
  useEffect(() => {
    if (!game || !reached || game.campaign.mode === 'livre') return;
    patchCampaign(game.campaign.id, { status: 'vencida' });
    setModal('vitoria');
  }, [reached, game, patchCampaign, setModal]);
}
