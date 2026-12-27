import { beforeEach, describe, expect, it } from 'vitest';
import { DADOS, migrar, useStore } from './store';
import type { Campaign, Session } from '../core/types';

const antiga = { id: 'c', electionId: '2022-presidente', round: 2, focusNr: 22, createdAt: 0, deadline: '2030-01-30', days: 30, dailyGoalMin: 60, marginPct: 0, rate: 100, baseNeeded: 1000, mode: 'plano', allocations: { 'MG|22': 700 }, strategy: { kind: 'ufs', ufs: ['MG', 'SP'] }, status: 'expirada' } as unknown as Campaign;
const sessao = (p: Partial<Session>): Session => ({ id: 's', campaignId: 'c', label: '', start: 0, end: 6e5, seconds: 600, rate: 100, votes: 1000, ...p });

describe('dados de versões anteriores', () => {
  it('mantém votos e sessões e troca a estratégia pelo roteiro', () => {
    const n = migrar({ sessions: [sessao({})], campaigns: [antiga], activeCampaignId: 'c' } as never);
    expect(n.sessions).toHaveLength(1);
    expect(n.campaigns[0]).toMatchObject({ allocations: { 'MG|22': 700 }, route: ['MG', 'SP'], routeDone: false, status: 'derrota' });
    expect('strategy' in n.campaigns[0]).toBe(false);
    expect(n.prefs.urna).toBe(true);
    expect(n.pending).toBeNull();
  });
  it('respeita o som da urna desligado', () => {
    expect(migrar({ ...DADOS, prefs: { ...DADOS.prefs, urna: false } }).prefs.urna).toBe(false);
  });
});

describe('excluir sessão', () => {
  const c = migrar({ ...DADOS, campaigns: [{ ...antiga, allocations: { 'MG|22': 700, 'SP|22': 300 } }] }).campaigns;
  beforeEach(() => useStore.setState({ campaigns: c, activeCampaignId: 'c' }));
  it('tira os votos dos estados da sessão, mesmo com votos guardados', () => {
    useStore.setState({ sessions: [sessao({ id: 'a', votes: 300, dest: [{ uf: 'SP', votos: 200 }, { uf: 'MG', votos: 100 }] }), sessao({ id: 'b', votes: 5000 })] });
    useStore.getState().deleteSession('a');
    expect(useStore.getState().campaigns[0].allocations).toEqual({ 'MG|22': 600, 'SP|22': 100 });
  });
  it('sem destino conhecido, usa primeiro o que está guardado', () => {
    useStore.setState({ sessions: [sessao({ id: 'a', votes: 300 }), sessao({ id: 'b', votes: 1000 })] });
    useStore.getState().deleteSession('a');
    expect(useStore.getState().campaigns[0].allocations).toEqual({ 'MG|22': 700, 'SP|22': 300 });
  });
});
