import { addDays, dayKey, parseDay } from './plan';
import type { Session } from './types';

export interface WeeklyGoal {
  id: string;
  kind: 'materia' | 'manual';
  label: string;
  /** só para matérias */
  unit: 'sessoes' | 'min';
  target: number;
  /** segunda-feira da semana em que foi criada (punição só vale das semanas seguintes) */
  createdWeek: string;
}

/** as metas somam, no máximo, esta fração dos votos de uma semana de estudo */
export const GOAL_SHARE = 0.3;
/** se a meta não for cumprida, o adversário recebe esta fração do valor dela */
export const GOAL_PENALTY = 0.5;

/** segunda-feira da semana de um dia (YYYY-MM-DD) */
export function weekKey(day: string): string {
  const dow = parseDay(day).getDay(); // 0 = domingo
  return addDays(day, -((dow + 6) % 7));
}
export const weekEnd = (week: string) => addDays(week, 6);
export const thisWeek = (now = Date.now()) => weekKey(dayKey(now));

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export interface GoalProgress { value: number; target: number; done: boolean }

export function goalProgress(g: WeeklyGoal, week: string, sessions: Session[], checks: Record<string, boolean>): GoalProgress {
  if (g.kind === 'manual') {
    const done = !!checks[`${week}|${g.id}`];
    return { value: done ? 1 : 0, target: 1, done };
  }
  const end = weekEnd(week);
  const key = norm(g.label);
  let value = 0;
  for (const s of sessions) {
    const d = dayKey(s.start);
    if (d < week || d > end || !key || !norm(s.label).includes(key)) continue;
    value += g.unit === 'min' ? s.seconds / 60 : 1;
  }
  value = g.unit === 'min' ? Math.floor(value) : value;
  return { value, target: g.target, done: value >= g.target };
}

/** votos que cada meta vale: dividem até GOAL_SHARE de uma semana de estudo, com teto de um dia por meta */
export function goalValue(rate: number, goalMin: number, nGoals: number): number {
  if (nGoals <= 0) return 0;
  const day = rate * goalMin;
  return Math.round(Math.min(day, (day * 7 * GOAL_SHARE) / nGoals));
}

/** fração extra de votos que as metas acrescentam ao plano (para calcular a taxa) */
export const goalShareEffective = (nGoals: number) => Math.min(GOAL_SHARE, nGoals / 7);
