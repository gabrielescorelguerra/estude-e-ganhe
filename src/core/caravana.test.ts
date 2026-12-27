import { describe, expect, it } from 'vitest';
import { andar, bases, colocar, devolver, diaDaCampanha, levarAoMunicipio, perdaDeOntem, prever, proximos, repartir, retirar, situar } from './caravana';
import { splitInt } from './strategies';
import type { Election, Loss } from './types';

const election = {
  candidates: {},
  rounds: [{ round: 1, candidates: [1, 2, 3], totals: [] }, { round: 2, candidates: [1, 2], totals: [] }],
  places: [
    { id: 'SP', name: 'São Paulo', kind: 'uf', votes: [[50, 30, 40], [100, 90]] },
    { id: 'RJ', name: 'Rio', kind: 'uf', votes: [[10, 20, 60], [100, 40]] },
    { id: 'AC', name: 'Acre', kind: 'uf', votes: [[5, 50, 1], [10, 80]] },
    { id: 'ZZ', name: 'Exterior', kind: 'exterior', votes: [[9, 1, 1], [9, 1]] },
  ],
} as unknown as Election;
const camp = (round: 1 | 2, focusNr: number, extra = {}) => ({ round, focusNr, allocations: {}, bonus: {}, opposition: {}, ...extra });
const todos = (c: ReturnType<typeof camp>) => bases(election, c).map((b) => situar(b, election.rounds[c.round - 1].candidates, c.focusNr));

describe('situação por lugar', () => {
  it('falta = diferença para quem lidera + 1, com municípios no estado e oposição somada', () => {
    const [sp] = todos(camp(2, 2, { allocations: { '3550308|2': 4 }, opposition: { 'SP|1': 3 } }));
    expect(sp).toMatchObject({ meus: 4, deles: 3, falta: 103 - 94 + 1, virou: false });
  });
  it('no 1º turno o rival é o melhor de cada estado, e os demais contam no total', () => {
    const s = todos(camp(1, 2));
    expect(s.map((x) => x.rivalNr)).toEqual([1, 3, 1, 1]);
    expect(s[0]).toMatchObject({ outros: 40, falta: 21 });
    expect(s[0].pct).toBeCloseTo(30 / 120);
    expect(s[2]).toMatchObject({ falta: 0, virou: false });
  });
  it('virou só vale para quem perdia na apuração oficial', () => expect(todos(camp(2, 2, { allocations: { 'SP|2': 11 } }))[0].virou).toBe(true));
  it('próximos: só estados, do mais perto ao mais longe', () => expect(proximos(todos(camp(2, 2))).map((x) => x.id)).toEqual(['SP', 'RJ']));
});

describe('caravana', () => {
  const falta = (m: Record<string, number>) => (u: string) => m[u] ?? 0;
  it('enche a parada e passa o que sobra; a última fica com o resto', () => {
    expect(repartir(30, ['A', 'B'], falta({ A: 20, B: 50 }))).toEqual([{ uf: 'A', votos: 20 }, { uf: 'B', votos: 10 }]);
    expect(repartir(100, ['A', 'B'], falta({ A: 20, B: 50 }))).toEqual([{ uf: 'A', votos: 20 }, { uf: 'B', votos: 80 }]);
  });
  it('estado já vencido recebe a sessão inteira', () => expect(repartir(30, ['V', 'B'], falta({ B: 50 }))).toEqual([{ uf: 'V', votos: 30 }]));
  it('anda quando vira e avisa quando o roteiro acaba', () => {
    expect(andar(['A', 'B'], [{ uf: 'A', votos: 20 }, { uf: 'B', votos: 1 }], falta({ B: 9 }))).toEqual({ route: ['B'], routeDone: false });
    expect(andar(['A'], [{ uf: 'A', votos: 20 }], falta({}))).toEqual({ route: ['A'], routeDone: true });
  });
  it('colocar e retirar se desfazem; retirar passa pelos municípios do mesmo estado', () => {
    const a = colocar({ 'RJ|2': 5 }, [{ uf: 'SP', votos: 10 }], 2);
    expect(a).toEqual({ 'RJ|2': 5, 'SP|2': 10 });
    expect(retirar(a, 10, ['SP'])).toEqual({ 'RJ|2': 5 });
    const m = levarAoMunicipio(a, 'SP', '3550308', 2, 7);
    expect(m).toEqual({ 'RJ|2': 5, 'SP|2': 3, '3550308|2': 7 });
    expect(retirar(m, 10, ['SP'])).toEqual({ 'RJ|2': 5 });
    expect(retirar(m, 12, ['SP'])).toEqual({ 'RJ|2': 3 });
  });
});

describe('previsão e recuperação', () => {
  const b = { hoje: 11, prazo: 30, meta: 60, taxa: 10 };
  it('projeta pelo ritmo dos dias vividos; hoje incompleto não piora', () => {
    expect(prever({ ...b, feito: 5000, falta: 5000, minHoje: 0 }).dia).toBe(20);
    expect(prever({ ...b, feito: 5100, falta: 4900, minHoje: 10 }).dia).toBe(20);
  });
  it('sem avanço não há dia; no 1º dia usa o plano', () => {
    expect(prever({ ...b, feito: -10, falta: 5000, minHoje: 0 }).dia).toBeNull();
    expect(prever({ ...b, hoje: 1, feito: 0, falta: 6000, minHoje: 0 }).dia).toBe(10);
  });
  it('devolve exatamente os votos que a perda deu', () => {
    const l: Loss = { day: '2026-03-01', shortMin: 10, votes: 101, free: false, rivalNr: 1 }, ids = ['SP', 'RJ', 'AC'], w = [5, 3, 1];
    const op = Object.fromEntries(splitInt(101, w).map((v, i) => [`${ids[i]}|1`, v + (i ? 0 : 7)]));
    expect(devolver(op, l, ids, w)).toEqual({ 'SP|1': 7 });
    expect(perdaDeOntem([l], '2026-03-02')).toBe(l);
    expect(perdaDeOntem([l], '2026-03-03')).toBeNull();
  });
  it('devolve o total prometido mesmo se faltar voto em algum lugar', () => {
    const l = { day: '2026-03-01', shortMin: 10, votes: 100, free: false, rivalNr: 1 };
    const r = devolver({ 'SP|1': 80, 'MG|1': 60, 'SP|2': 5 }, l, ['SP', 'MG', 'BA'], [1, 1, 8]);
    expect((r['SP|1'] ?? 0) + (r['MG|1'] ?? 0)).toBe(40);
    expect(r['SP|2']).toBe(5);
  });
  it('dia da campanha', () => {
    expect(diaDaCampanha({ deadline: '2026-03-31', days: 30 }, '2026-03-01')).toBe(1);
    expect(diaDaCampanha({ deadline: '2026-03-31', days: 30 }, '2026-04-20')).toBe(30);
  });
});
