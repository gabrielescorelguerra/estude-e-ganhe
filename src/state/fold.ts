import type { Campaign, FeedItem } from '../core/types';
import { addPlacements, snapOf } from '../core/timelapse';
import type { Placement } from '../core/strategies';
import { allocKey } from '../core/tally';

export interface Parts {
  opposition: Placement[];
  bonus: Placement[];
  /** o mesmo, por dia: a retrospectiva mostra cada voto no dia em que aconteceu */
  oppByDay: Record<string, Placement[]>;
  bonusByDay: Record<string, Placement[]>;
  feed: FeedItem[];
}

const merge = (base: Record<string, number>, ps: Placement[]) => {
  const out = { ...base };
  for (const p of ps) out[allocKey(p.place, p.nr)] = (out[allocKey(p.place, p.nr)] ?? 0) + p.votes;
  return out;
};

/** soma votos novos (oposição e bônus) na campanha e grava o retrato de cada dia que mudou */
export function fold(c: Campaign, s: Parts): Pick<Campaign, 'opposition' | 'bonus' | 'history' | 'feed'> {
  const history = { ...c.history };
  const hdays = Object.keys(history).sort();
  let o = snapOf({ allocations: {}, bonus: {}, opposition: c.opposition }).o;
  const dayList = [...new Set([...Object.keys(s.oppByDay), ...Object.keys(s.bonusByDay)])].sort();
  for (const day of dayList) {
    const prevKey = [...hdays].reverse().find((h) => h <= day);
    let st = prevKey ? history[prevKey].s : snapOf(c).s;
    o = addPlacements(o, s.oppByDay[day] ?? []);
    st = addPlacements(st, s.bonusByDay[day] ?? []);
    history[day] = { s: st, o: { ...o } };
    hdays.push(day);
    hdays.sort();
  }
  return {
    opposition: merge(c.opposition, s.opposition),
    bonus: merge(c.bonus, s.bonus),
    history,
    feed: [...s.feed, ...c.feed].slice(0, 80),
  };
}
