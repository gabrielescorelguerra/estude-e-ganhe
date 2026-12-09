import type { Campaign, Election, FeedItem, Session } from '../core/types';
import { addDays, dayKey } from '../core/plan';
import { GOAL_PENALTY, goalProgress, goalValue, weekEnd, weekKey, type WeeklyGoal } from '../core/goals';
import { officialTally, sum } from '../core/tally';
import { splitInt } from '../core/strategies';
import type { Placement } from '../core/strategies';
import type { Parts } from './fold';

export interface GoalResult extends Parts {
  log: Record<string, true>;
  goalsSettledWeek: string;
}

const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

/**
 * Metas semanais: dá o prêmio assim que a meta é cumprida e, quando a semana fecha sem cumprir,
 * o adversário recebe uma parte do que a meta valia. Idempotente: cada prêmio/punição é registrado em `goalLog`.
 */
export function runGoals(a: {
  campaign: Campaign; goals: WeeklyGoal[]; checks: Record<string, boolean>; sessions: Session[]; election: Election; today: string; rivalNr: number;
}): GoalResult | null {
  const { campaign: c, goals, checks, election, today, rivalNr } = a;
  const cur = weekKey(today);
  const createdWeek = weekKey(dayKey(c.createdAt));
  const lastClosed = addDays(cur, -7);
  const log: Record<string, true> = {};
  const parts: Parts = { opposition: [], bonus: [], oppByDay: {}, bonusByDay: {}, feed: [] };
  if (!goals.length) return c.goalsSettledWeek === lastClosed ? null : { ...parts, log, goalsSettledWeek: lastClosed };

  const focus = election.candidates[c.focusNr].name;
  const rival = election.candidates[rivalNr].name;
  const value = goalValue(c.rate, c.dailyGoalMin, goals.length);
  const weights = election.places.map((p) => sum(officialTally(election, c.round, p.id)));
  const spread = (votes: number, nr: number): Placement[] => {
    const parts2 = splitInt(votes, weights);
    return election.places.map((p, i) => ({ place: p.id, nr, votes: parts2[i] })).filter((p) => p.votes > 0);
  };
  const feed: FeedItem[] = [];
  let n = 0;
  let changed = false;

  for (let w = addDays(c.goalsSettledWeek, 7); w <= cur; w = addDays(w, 7)) {
    for (const g of goals) {
      if (g.createdWeek > w) continue;
      const prog = goalProgress(g, w, a.sessions, checks);
      const aw = `aw|${w}|${g.id}`;
      const pen = `pen|${w}|${g.id}`;
      if (prog.done && !c.goalLog[aw]) {
        const day = w === cur ? today : weekEnd(w);
        const ps = spread(value, c.focusNr);
        parts.bonus.push(...ps);
        (parts.bonusByDay[day] ??= []).push(...ps);
        feed.push({ id: `${c.id}-${aw}-${n++}`, day, kind: 'meta', tone: 'bom', title: 'Meta concluída', text: `${g.label}: ${focus} ganhou ${fmt(value)} votos.` });
        log[aw] = true;
        changed = true;
      } else if (w < cur && !prog.done && g.createdWeek < w && w > createdWeek && !c.goalLog[pen]) {
        const lost = Math.round(value * GOAL_PENALTY);
        if (lost > 0) {
          const day = weekEnd(w);
          const ps = spread(lost, rivalNr);
          parts.opposition.push(...ps);
          (parts.oppByDay[day] ??= []).push(...ps);
          feed.push({ id: `${c.id}-${pen}-${n++}`, day, kind: 'meta', tone: 'ruim', title: 'Meta não cumprida', text: `${g.label} (${Math.floor(prog.value)}/${prog.target}): ${rival} ganhou ${fmt(lost)} votos.` });
        }
        log[pen] = true;
        changed = true;
      }
    }
  }
  if (!changed && c.goalsSettledWeek === lastClosed) return null;
  parts.feed = feed.sort((x, y) => y.day.localeCompare(x.day));
  return { ...parts, log, goalsSettledWeek: lastClosed };
}
