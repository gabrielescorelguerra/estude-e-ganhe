import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ActiveSession, Campaign, DaySnap, FeedItem, Loss, Session } from '../core/types';
import { effectiveRate } from '../core/events';
import type { Bed, Music } from '../audio/ambient';
import { DEFAULT_POMODORO, advance, newPomo, skipBreak as skipBreakCore, type PhaseEvent, type PomodoroConfig } from '../core/pomodoro';
import { addDays, dayKey } from '../core/plan';
import { elapsedSeconds, isRunning, pauseSegments, resumeSegments, votesFor } from '../core/timer';
import { allocatedTotal, parseAllocKey, ufOfPlace } from '../core/tally';
import { colocar, levarAoMunicipio, retirar, type Parte } from '../core/caravana';
import { fold } from './fold';
import type { GoalResult } from './goalsRun';
import { goalProgress, thisWeek, type WeeklyGoal } from '../core/goals';
import type { Placement } from '../core/strategies';

export const VERSAO = 9;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export interface PersistedState {
  sessions: Session[];
  active: ActiveSession | null;
  /** sessão concluída, com o boletim aberto: só conta depois de guardada */
  pending: Session | null;
  campaigns: Campaign[];
  activeCampaignId: string | null;
  /** igual à meta da campanha ativa */
  dailyGoalMin: number;
  labels: string[];
  theme: Theme;
  badges: Record<string, number>;
  goals: WeeklyGoal[];
  /** marcações das metas livres: "semana|meta" */
  goalChecks: Record<string, boolean>;
  pomodoro: PomodoroConfig;
  reminders: RemindersConfig;
  prefs: Prefs;
  zen: ZenConfig;
}

export interface ZenConfig {
  /** abrir o modo zen ao começar a sessão */
  auto: boolean;
  cena: string;
  /** cena em movimento (ou foto parada) */
  viva: boolean;
  som: boolean;
  musica: Music;
  fundo: Bed;
  vol: number;
  fonte: 'padrao' | 'leve' | 'serifa';
  /** tamanho do relógio, em % */
  tamanho: number;
  /** por padrão, só o relógio */
  mostra: { materia: boolean; votos: boolean; falta: boolean; estado: boolean; hora: boolean };
}
export const DEFAULT_ZEN: ZenConfig = {
  auto: false, cena: 'pier', viva: true, som: true, musica: 'padsinos', fundo: 'ondas', vol: 55, fonte: 'padrao', tamanho: 100,
  mostra: { materia: false, votos: false, falta: false, estado: false, hora: false },
};

export interface RemindersConfig { daily: boolean; time: string; risk: boolean; riskTime: string }
export interface Prefs { keepAwake: boolean; /** aviso de troca de fase do Pomodoro */ sound: boolean; /** som da urna ao guardar os votos */ urna: boolean; /** notificação fixa durante a sessão (Android) */ foreground: boolean }
export const DEFAULT_REMINDERS: RemindersConfig = { daily: false, time: '19:00', risk: false, riskTime: '21:00' };
export const DEFAULT_PREFS: Prefs = { keepAwake: true, sound: true, urna: true, foreground: true };

export type Theme = 'auto' | 'claro' | 'escuro';

interface Actions {
  start: (label: string) => void;
  pause: () => void;
  resume: () => void;
  /** encerra o cronômetro e abre o boletim */
  finish: () => Session | null;
  /** boletim em branco para um estudo feito fora do app */
  registrar: (min: number) => void;
  editPending: (p: { label?: string; seconds?: number }) => void;
  dropPending: () => void;
  /** guarda o boletim e coloca os votos nas paradas; devolve a função que desfaz */
  savePending: (partes: Parte[], rota: { route: string[]; routeDone: boolean }) => () => void;
  discard: () => void;
  setLabel: (label: string) => void;
  deleteSession: (id: string) => void;
  setTheme: (t: Theme) => void;
  importAll: (json: string) => boolean;
  resetAll: () => void;

  addCampaign: (c: Omit<Campaign, 'id' | 'createdAt' | 'allocations' | 'status' | 'route' | 'routeDone' | 'opposition' | 'settledThrough' | 'lastFreeDay' | 'losses' | 'bonus' | 'snapshot' | 'boost' | 'lastEventDay' | 'feed' | 'history' | 'goalLog' | 'goalsSettledWeek'> & Partial<Pick<Campaign, 'route'>>) => string;
  applySettlement: (campaignId: string, p: Settlement) => void;
  recordHistory: (campaignId: string, day: string, snap: DaySnap) => void;
  addGoal: (g: Omit<WeeklyGoal, 'id' | 'createdWeek'>) => void;
  updateGoal: (id: string, patch: Partial<Omit<WeeklyGoal, 'id'>>) => void;
  deleteGoal: (id: string) => void;
  toggleCheck: (week: string, goalId: string) => void;
  applyGoalResult: (campaignId: string, r: GoalResult) => void;
  unlockBadges: (ids: string[]) => void;
  setPomodoro: (p: Partial<PomodoroConfig>) => void;
  setReminders: (p: Partial<RemindersConfig>) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  setZen: (p: Partial<ZenConfig> | ((z: ZenConfig) => ZenConfig)) => void;
  /** aplica trocas de fase do Pomodoro; devolve o que aconteceu */
  tick: (now: number) => PhaseEvent[];
  skipBreak: () => void;
  selectCampaign: (id: string) => void;
  patchCampaign: (id: string, patch: Partial<Campaign>) => void;
  deleteCampaign: (id: string) => void;
  setRoute: (campaignId: string, route: string[]) => void;
  /** votos guardados (sem destino) entram na caravana */
  placeWallet: (campaignId: string, partes: Parte[], rota: { route: string[]; routeDone: boolean }) => void;
  /** tira do estado os votos do jogador: voltam a ficar guardados */
  unplaceUf: (campaignId: string, uf: string) => void;
  toMunicipio: (campaignId: string, uf: string, mun: string, votos: number) => void;
  /** dia perdido recuperado: o adversário devolve os votos */
  recover: (campaignId: string, day: string, opposition: Record<string, number>, feed: FeedItem) => void;
}

export interface Settlement {
  losses: Loss[];
  settledThrough: string;
  lastFreeDay: string | null;
  /** votos do adversário (perdas, contra-ataque, eventos) */
  opposition: Placement[];
  /** votos extras para você (eventos) */
  bonus: Placement[];
  oppByDay: Record<string, Placement[]>;
  bonusByDay: Record<string, Placement[]>;
  feed: FeedItem[];
  boost: Campaign['boost'];
  snapshot: Record<string, number>;
  lastEventDay: string | null;
}

export type Store = PersistedState & Actions;

/** valores de fábrica do que é salvo */
export const DADOS: PersistedState = {
  sessions: [], active: null, pending: null, campaigns: [], activeCampaignId: null, dailyGoalMin: 90, labels: [], theme: 'auto', badges: {},
  goals: [], goalChecks: {}, pomodoro: DEFAULT_POMODORO, reminders: DEFAULT_REMINDERS, prefs: DEFAULT_PREFS, zen: DEFAULT_ZEN,
};

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Lê dados de qualquer versão anterior do app (ou de um backup) e completa o que faltar. */
export function migrar(st: PersistedState): PersistedState {
  const today = dayKey(Date.now());
  const campaigns = (st.campaigns ?? []).map((c0) => {
    const { strategy, ...c } = c0 as Campaign & { strategy?: { kind: string; ufs?: string[] } };
    return {
      ...c,
      // v9: a distribuição automática virou o roteiro da caravana. Os estados já escolhidos continuam.
      route: c.route ?? (strategy?.ufs ?? []).filter((u) => u.length === 2), routeDone: c.routeDone ?? false,
      penalty: c.penalty ?? false, opposition: c.opposition ?? {}, losses: c.losses ?? [], lastFreeDay: c.lastFreeDay ?? null,
      settledThrough: c.settledThrough ?? addDays(today, -1),
      bonus: c.bonus ?? {}, reactive: c.reactive ?? false, eventsOn: c.eventsOn ?? false, snapshot: c.snapshot ?? { ...c.allocations },
      boost: c.boost ?? null, lastEventDay: c.lastEventDay ?? null, feed: c.feed ?? [], history: c.history ?? {},
      goalLog: c.goalLog ?? {}, goalsSettledWeek: c.goalsSettledWeek ?? addDays(thisWeek(), -7),
      status: (c.status as string) === 'expirada' ? 'derrota' as const : c.status,
    };
  });
  const z = (st.zen ?? {}) as any, velho = z.sound;
  const zen: ZenConfig = z.cena ? { ...DEFAULT_ZEN, ...z, mostra: { ...DEFAULT_ZEN.mostra, ...z.mostra } } : {
    ...DEFAULT_ZEN,
    ...(z.bg === 'imagem' ? { cena: 'meu' } : {}),
    ...(velho?.music ? { som: velho.on !== false, musica: velho.music, fundo: velho.bed ?? 'nenhum', vol: velho.musicVol ?? DEFAULT_ZEN.vol } : {}),
    fonte: z.font === 'serif' ? 'serifa' : 'padrao',
  };
  return {
    ...DADOS, ...st, campaigns, zen, pending: st.pending ?? null, badges: st.badges ?? {}, goals: st.goals ?? [], goalChecks: st.goalChecks ?? {},
    dailyGoalMin: campaigns.find((c) => c.id === st.activeCampaignId)?.dailyGoalMin ?? st.dailyGoalMin ?? 90,
    pomodoro: { ...DEFAULT_POMODORO, ...st.pomodoro }, reminders: { ...DEFAULT_REMINDERS, ...st.reminders }, prefs: { ...DEFAULT_PREFS, ...st.prefs },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      sessions: [],
      active: null,
      pending: null,
      campaigns: [],
      activeCampaignId: null,
      dailyGoalMin: 90,
      labels: [],
      theme: 'auto',
      badges: {},
      goals: [],
      goalChecks: {},
      pomodoro: DEFAULT_POMODORO,
      reminders: DEFAULT_REMINDERS,
      prefs: DEFAULT_PREFS,
      zen: DEFAULT_ZEN,

      start: (label) => {
        if (get().active || get().pending) return;
        const c = get().campaigns.find((x) => x.id === get().activeCampaignId) ?? null;
        const now = Date.now();
        set({
          active: { id: uid(), label: label.trim(), campaignId: c?.id ?? null, rate: c ? effectiveRate(c, dayKey(now)) : 0, segments: [{ start: now }], ...(get().pomodoro.on ? { pomo: newPomo() } : {}) },
        });
      },
      pause: () => {
        const now = Date.now();
        const a0 = get().active;
        const a = a0 && advance(a0, get().pomodoro, now).session;
        if (a && isRunning(a)) set({ active: { ...a, segments: pauseSegments(a.segments, now) } });
      },
      resume: () => {
        const now = Date.now();
        const a0 = get().active;
        const a = a0 && advance(a0, get().pomodoro, now).session;
        // durante a pausa do Pomodoro "retomar" significa voltar ao foco
        if (a?.pomo?.phase === 'pausa') return set({ active: skipBreakCore(a, now) });
        if (a && !isRunning(a)) set({ active: { ...a, segments: resumeSegments(a.segments, now) } });
      },
      tick: (now) => {
        const a = get().active;
        if (!a?.pomo) return [];
        const r = advance(a, get().pomodoro, now);
        if (r.events.length) set({ active: r.session });
        return r.events;
      },
      skipBreak: () => {
        const a = get().active;
        if (a) set({ active: skipBreakCore(a, Date.now()) });
      },
      setPomodoro: (p) => set({ pomodoro: { ...get().pomodoro, ...p } }),
      setReminders: (p) => set({ reminders: { ...get().reminders, ...p } }),
      setPrefs: (p) => set({ prefs: { ...get().prefs, ...p } }),
      setZen: (p) => set({ zen: typeof p === 'function' ? p(get().zen) : { ...get().zen, ...p } }),
      setLabel: (label) => {
        const a = get().active;
        if (a) set({ active: { ...a, label } });
      },
      finish: () => {
        const a0 = get().active;
        const a = a0 && advance(a0, get().pomodoro, Date.now()).session;
        if (!a) return null;
        const now = Date.now();
        const seconds = elapsedSeconds(a, now);
        const first = a.segments[0].start;
        const session: Session = {
          id: a.id, campaignId: a.campaignId, label: a.label, start: first, end: now,
          seconds, rate: a.rate, votes: votesFor(seconds, a.rate),
          ...(a.pomo ? { blocks: a.pomo.blocks } : {}),
        };
        // sessões muito curtas (< 5 s) são descartadas: provavelmente toque acidental
        set({ active: null, pending: seconds >= 5 ? session : null });
        return seconds >= 5 ? session : null;
      },
      registrar: (min) => {
        const c = selectCampaign(get());
        if (!c || get().active || get().pending) return;
        const now = Date.now(), rate = effectiveRate(c, dayKey(now)), seconds = min * 60;
        set({ pending: { id: uid(), campaignId: c.id, label: '', start: now, end: now, seconds, rate, votes: votesFor(seconds, rate) } });
      },
      editPending: (p) => {
        const s = get().pending;
        if (!s) return;
        const n = { ...s, ...p };
        set({ pending: { ...n, votes: votesFor(n.seconds, n.rate) } });
      },
      dropPending: () => set({ pending: null }),
      savePending: (partes, rota) => {
        const { pending: s, campaigns, labels } = get();
        const antes = campaigns.find((c) => c.id === s?.campaignId);
        if (!s) return () => {};
        const label = s.label.trim();
        set({
          pending: null,
          labels: label ? [label, ...labels.filter((l) => l !== label)].slice(0, 12) : labels,
          sessions: [{ ...s, label, dest: partes }, ...get().sessions],
          campaigns: campaigns.map((c) => (c.id === s.campaignId ? { ...c, ...rota, allocations: colocar(c.allocations, partes, c.focusNr) } : c)),
        });
        return () => set({
          labels, sessions: get().sessions.filter((x) => x.id !== s.id),
          campaigns: get().campaigns.map((c) => (antes && c.id === antes.id ? antes : c)),
        });
      },
      discard: () => set({ active: null }),
      deleteSession: (id) => {
        const x = get().sessions.find((s) => s.id === id), sessions = get().sessions.filter((s) => s.id !== id);
        set({
          sessions,
          // os votos saem dos estados para onde a sessão foi; sem destino conhecido, primeiro do que está guardado
          campaigns: get().campaigns.map((c) => {
            if (!x || c.id !== x.campaignId) return c;
            const emUf = (a: Record<string, number>, uf: string) => Object.entries(a).reduce((t, [k, n]) => (ufOfPlace(parseAllocKey(k).place) === uf ? t + n : t), 0);
            let allocations = c.allocations;
            for (const d of x.dest ?? []) allocations = retirar(allocations, Math.min(d.votos, emUf(allocations, d.uf)), [d.uf]);
            // nunca pode sobrar no mapa mais do que o estudo rendeu
            const sobra = allocatedTotal({ ...c, allocations }) - earnedVotes(sessions, c.id);
            return { ...c, allocations: sobra > 0 ? retirar(allocations, sobra, []) : allocations };
          }),
        });
      },

      setTheme: (theme) => set({ theme }),
      importAll: (json) => {
        try {
          const d = JSON.parse(json) as Partial<PersistedState> & { app?: string };
          if (d.app !== 'estude-e-ganhe' || !Array.isArray(d.sessions) || !Array.isArray(d.campaigns)) return false;
          const { app: _app, ...resto } = d;
          set({ ...migrar({ ...DADOS, ...resto } as PersistedState), activeCampaignId: d.activeCampaignId ?? d.campaigns[0]?.id ?? null, active: null });
          return true;
        } catch { return false; }
      },
      resetAll: () => set({ sessions: [], active: null, pending: null, campaigns: [], activeCampaignId: null, labels: [], badges: {}, goals: [], goalChecks: {} }),

      addCampaign: (c) => {
        const id = uid();
        const camp: Campaign = {
          ...c, route: c.route ?? [], routeDone: false, id, createdAt: Date.now(), allocations: {}, status: 'ativa',
          opposition: {}, losses: [], lastFreeDay: null, settledThrough: addDays(dayKey(Date.now()), -1),
          bonus: {}, snapshot: {}, boost: null, lastEventDay: null, feed: [], history: {},
          goalLog: Object.fromEntries(get().goals.filter((g) => goalProgress(g, thisWeek(), get().sessions, get().goalChecks).done).map((g) => [`aw|${thisWeek()}|${g.id}`, true as const])),
          goalsSettledWeek: addDays(thisWeek(), -7),
        };
        set({ campaigns: [camp, ...get().campaigns], activeCampaignId: id, dailyGoalMin: c.dailyGoalMin });
        return id;
      },
      applySettlement: (campaignId, s) =>
        set({
          campaigns: get().campaigns.map((c) =>
            c.id !== campaignId ? c : {
              ...c,
              ...fold(c, { opposition: s.opposition, bonus: s.bonus, oppByDay: s.oppByDay ?? {}, bonusByDay: s.bonusByDay ?? {}, feed: s.feed }),
              losses: [...s.losses, ...c.losses].slice(0, 200),
              settledThrough: s.settledThrough, lastFreeDay: s.lastFreeDay, snapshot: s.snapshot,
              boost: s.boost ?? c.boost, lastEventDay: s.lastEventDay ?? c.lastEventDay,
            }),
        }),
      addGoal: (g) => set({ goals: [...get().goals, { ...g, id: uid(), createdWeek: thisWeek() }] }),
      updateGoal: (id, patch) => set({ goals: get().goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }),
      deleteGoal: (id) => set({ goals: get().goals.filter((g) => g.id !== id) }),
      toggleCheck: (week, goalId) => set({ goalChecks: { ...get().goalChecks, [`${week}|${goalId}`]: !get().goalChecks[`${week}|${goalId}`] } }),
      applyGoalResult: (campaignId, r) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === campaignId ? { ...c, ...fold(c, r), goalLog: { ...c.goalLog, ...r.log }, goalsSettledWeek: r.goalsSettledWeek } : c)) }),
      recordHistory: (campaignId, day, snap) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === campaignId ? { ...c, history: { ...c.history, [day]: snap } } : c)) }),
      unlockBadges: (ids) => set({ badges: { ...get().badges, ...Object.fromEntries(ids.map((id) => [id, Date.now()])) } }),
      selectCampaign: (id) => set({ activeCampaignId: id, dailyGoalMin: get().campaigns.find((c) => c.id === id)?.dailyGoalMin ?? get().dailyGoalMin }),
      patchCampaign: (id, patch) =>
        set({
          campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          ...(patch.dailyGoalMin && id === get().activeCampaignId ? { dailyGoalMin: patch.dailyGoalMin } : {}),
        }),
      deleteCampaign: (id) => {
        const campaigns = get().campaigns.filter((c) => c.id !== id);
        set({
          campaigns,
          sessions: get().sessions.map((s) => (s.campaignId === id ? { ...s, campaignId: null } : s)),
          activeCampaignId: get().activeCampaignId === id ? campaigns[0]?.id ?? null : get().activeCampaignId,
        });
      },
      setRoute: (id, route) => get().patchCampaign(id, { route, routeDone: false }),
      placeWallet: (id, partes, rota) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, ...rota, allocations: colocar(c.allocations, partes, c.focusNr) } : c)) }),
      unplaceUf: (id, uf) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, allocations: Object.fromEntries(Object.entries(c.allocations).filter(([k]) => ufOfPlace(parseAllocKey(k).place) !== uf)) } : c)) }),
      toMunicipio: (id, uf, mun, votos) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, allocations: levarAoMunicipio(c.allocations, uf, mun, c.focusNr, votos) } : c)) }),
      recover: (id, day, opposition, feed) =>
        set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, opposition, losses: c.losses.map((l) => (l.day === day ? { ...l, recovered: true } : l)), feed: [feed, ...c.feed].slice(0, 80) } : c)) }),
    }),
    {
      name: 'estude-e-ganhe/v1',
      version: VERSAO,
      migrate: (persisted) => migrar(persisted as PersistedState),
      storage: createJSONStorage(() => localStorage),
      partialize: (s): PersistedState => ({
        goals: s.goals, goalChecks: s.goalChecks,
        sessions: s.sessions, active: s.active, pending: s.pending, campaigns: s.campaigns,
        activeCampaignId: s.activeCampaignId, dailyGoalMin: s.dailyGoalMin, labels: s.labels, theme: s.theme, badges: s.badges,
        pomodoro: s.pomodoro, reminders: s.reminders, prefs: s.prefs, zen: s.zen,
      }),
    },
  ),
);

export const selectCampaign = (s: PersistedState): Campaign | null =>
  s.campaigns.find((c) => c.id === s.activeCampaignId) ?? null;

export const earnedVotes = (sessions: Session[], campaignId: string) =>
  sessions.reduce((a, s) => a + (s.campaignId === campaignId ? s.votes : 0), 0);

export const walletOf = (s: PersistedState, c: Campaign) => earnedVotes(s.sessions, c.id) - allocatedTotal(c);

// ---- UI efêmera ----
export type Tela = 'hoje' | 'mapa' | 'campanha' | 'ajustes' | 'roteiro' | 'nova';
export type ModoNova = 'novo' | 'replanejar' | 'avancar';

interface UiState {
  tela: Tela;
  ir: (t: Tela) => void;
  nova: ModoNova;
  abrirNova: (m: ModoNova) => void;
  zenOpen: boolean;
  setZenOpen: (o: boolean) => void;
  modal: null | 'vitoria' | 'derrota' | 'retro';
  setModal: (m: UiState['modal']) => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

export interface Toast { id: string; title: string; text?: string; tone: 'bom' | 'ruim' | 'neutro' | 'conquista'; acao?: { rotulo: string; fazer: () => void } }

export const useUi = create<UiState>((set) => ({
  tela: 'hoje',
  ir: (tela) => set({ tela }),
  nova: 'novo',
  abrirNova: (nova) => set({ nova, tela: 'nova', modal: null }),
  zenOpen: false,
  setZenOpen: (zenOpen) => set({ zenOpen }),
  modal: null,
  setModal: (modal) => set({ modal }),
  toasts: [],
  toast: (t) => set((s) => ({ toasts: [...s.toasts, { ...t, id: uid() }].slice(-3) })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
