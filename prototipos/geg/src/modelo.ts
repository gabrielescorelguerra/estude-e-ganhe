/* Campanha de exemplo jogável: votos oficiais do TSE (2º turno de 2014) + votos de estudo fictícios. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { geoMercator, geoPath, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
import type { NomeIcone } from '@geg-labs/core';
import eleicao from '../../../public/data/2014/presidente/election.json';
import topo from '../../../public/geo/ufs.json';

export const EU = { nome: 'Aécio', cor: '#2E86AB' };
export const RIVAL = { nome: 'Dilma', cor: '#C2474E' };
export const TAXA = 1300;
export const META = 90;
export const PRAZO = 30;
export const HOJE = 12;

export interface Materia { n: string; nome: string; icone: NomeIcone; meta: string; feito: number; de: number; unidade: string; semana: number[] }
export const MATERIAS: Materia[] = [
  { n: '01', nome: 'Cálculo', icone: 'calc', meta: 'sessões', feito: 3, de: 4, unidade: 'sessões', semana: [1, 0, 1, 0, 1, 0, 0] },
  { n: '02', nome: 'Física', icone: 'flask', meta: 'sessões', feito: 1, de: 3, unidade: 'sessões', semana: [0, 1, 0, 0, 0, 0, 0] },
  { n: '03', nome: 'Redação', icone: 'edit', meta: 'min', feito: 120, de: 150, unidade: 'min', semana: [0, 1, 0, 1, 0, 1, 0] },
  { n: '04', nome: 'Biologia', icone: 'leaf', meta: 'sessões', feito: 2, de: 2, unidade: 'sessões', semana: [1, 0, 0, 1, 0, 0, 0] },
];
export const LIVRE: Materia = { n: '00', nome: 'Estudo livre', icone: 'timer', meta: '', feito: 0, de: 0, unidade: '', semana: [] };

/* minutos estudados e votos que o adversário ganhou em cada dia já vivido */
export const DIAS = [95, 100, 60, 90, 0, 120, 90, 92, 100, 90, 45].map((min, i) => ({
  dia: i + 1, min, folga: i === 4, meus: min * TAXA, deles: ({ 2: 19500, 5: 15800, 8: 24000, 10: 29250 } as Record<number, number>)[i] ?? 0,
}));

const MEUS0: Record<string, number> = { AP: 92000, TO: 148000, MG: 500000, RJ: 406600 };
const DELES0: Record<string, number> = { MG: 22803, BA: 31000, CE: 20000, RJ: 14747 };
export const VISITADOS = ['AP', 'TO', 'RJ', 'MG'];

const ARTIGO: Record<string, string> = { MG: 'Minas Gerais', RJ: 'o Rio de Janeiro', AM: 'o Amazonas', PA: 'o Pará', SE: 'Sergipe', AL: 'Alagoas', AP: 'o Amapá', TO: 'o Tocantins', PB: 'a Paraíba', RN: 'o Rio Grande do Norte', BA: 'a Bahia', CE: 'o Ceará', PE: 'Pernambuco', PI: 'o Piauí', MA: 'o Maranhão' };
export const comArtigo = (uf: string) => ARTIGO[uf] ?? LUGARES.find((l) => l.id === uf)?.nome ?? uf;

export const LUGARES = (eleicao.places as { id: string; name: string; kind: string; votes: number[][] }[]).map((p) => ({ id: p.id, nome: p.name, uf: p.kind === 'uf', rival: p.votes[1][0], eu: p.votes[1][1] }));
const OFICIAL = { eu: LUGARES.reduce((a, l) => a + l.eu, 0), rival: LUGARES.reduce((a, l) => a + l.rival, 0) };
export const DISTANCIA0 = OFICIAL.rival - OFICIAL.eu + 1;

/* mapa */
const T = topo as any;
const fc = feature(T, T.objects[Object.keys(T.objects)[0]]) as any;
const proj = geoMercator().fitExtent([[6, 6], [394, 394]], fc);
const cam = geoPath(proj);
export const FORMAS: { id: string; d: string; c: [number, number]; b: [[number, number], [number, number]] }[] = fc.features.map((f: any) => ({
  id: f.properties.id, d: cam(f) ?? '', c: f.properties.id === 'AP' ? cam.centroid(f) : (proj(geoCentroid(f)) as [number, number]), b: cam.bounds(f),
}));
export const forma = (uf: string) => FORMAS.find((f) => f.id === uf)!;

export interface Situacao { id: string; nome: string; uf: boolean; euOf: number; rivalOf: number; meus: number; deles: number; falta: number; pct: number; virou: boolean }
export type Votos = Record<string, number>;

const situar = (meus: Votos, deles: Votos): Situacao[] => LUGARES.map((l) => {
  const m = meus[l.id] ?? 0, d = deles[l.id] ?? 0, a = l.eu + m, b = l.rival + d;
  return { id: l.id, nome: l.nome, uf: l.uf, euOf: l.eu, rivalOf: l.rival, meus: m, deles: d, falta: Math.max(0, b - a + 1), pct: a / (a + b), virou: l.eu <= l.rival && a > b };
});

/** Os votos vão para o alvo até virar; o que sobra segue para o próximo estado mais perto de virar. */
export function repartir(votos: number, alvo: string, meus: Votos, deles: Votos): { uf: string; votos: number }[] {
  const s = situar(meus, deles), fila = [alvo, ...proximos(s).map((x) => x.id).filter((x) => x !== alvo)];
  const out: { uf: string; votos: number }[] = [];
  let r = votos;
  for (const uf of fila) {
    if (r <= 0) break;
    const falta = s.find((x) => x.id === uf)!.falta;
    const v = falta > 0 ? Math.min(r, falta) : r;
    out.push({ uf, votos: v }); r -= v;
  }
  return out;
}
export const proximos = (s: Situacao[]) => s.filter((x) => x.uf && x.falta > 0).sort((a, b) => a.falta - b.falta);

export interface Sessao { mat: Materia; seg: number; desde: number | null }
export interface Fim { mat: Materia; min: number }

export function useJogo() {
  const [meus, setMeus] = useState<Votos>(MEUS0);
  const [hojeMin, setHojeMin] = useState(0);
  const [alvo, setAlvo] = useState('MG');
  const [feitos, setFeitos] = useState<Record<string, number>>({});
  // Recuperar: 45 min além da meta de hoje devolvem os 29.250 votos perdidos ontem (na Bahia).
  const deles = useMemo(() => (hojeMin >= META + 45 ? { ...DELES0, BA: DELES0.BA - 29250 } : DELES0), [hojeMin]);
  const materias = useMemo(() => MATERIAS.map((m) => (feitos[m.n] ? { ...m, feito: m.feito + (m.unidade === 'min' ? feitos[m.n] : 1), semana: [...m.semana.slice(0, 6), 1] } : m)), [feitos]);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [fim, setFim] = useState<Fim | null>(null);
  const [boletins, setBoletins] = useState<{ mat: string; icone: NomeIcone; min: number; destinos: string[]; quando: string }[]>([
    { mat: 'Redação', icone: 'edit', min: 45, destinos: ['MG'], quando: 'Ontem, 19h10' },
    { mat: 'Cálculo', icone: 'calc', min: 90, destinos: ['MG'], quando: 'Sexta, 14h05' },
    { mat: 'Biologia', icone: 'leaf', min: 50, destinos: ['RJ'], quando: 'Quinta, 20h30' },
    { mat: 'Redação', icone: 'edit', min: 50, destinos: ['RJ'], quando: 'Quinta, 9h15' },
  ]);
  const [, bater] = useState(0);
  const rodando = !!sessao?.desde;
  useEffect(() => { if (!rodando) return; const i = setInterval(() => bater((x) => x + 1), 250); return () => clearInterval(i); }, [rodando]);
  const seg = sessao ? sessao.seg + (sessao.desde ? (Date.now() - sessao.desde) / 1000 : 0) : 0;
  const votos = Math.floor((fim ? fim.min : seg / 60) * TAXA);
  const partes = useMemo(() => (votos > 0 ? repartir(votos, alvo, meus, deles) : []), [votos, alvo, meus, deles]);
  const agora = useMemo(() => { const m = { ...meus }; for (const p of partes) m[p.uf] = (m[p.uf] ?? 0) + p.votos; return m; }, [meus, partes]);
  const estados = useMemo(() => situar(agora, deles), [agora, deles]);
  const antes = useMemo(() => situar(meus, deles), [meus, deles]);
  const totalMeus = Object.values(agora).reduce((a, b) => a + b, 0), totalDeles = Object.values(deles).reduce((a, b) => a + b, 0);
  const falta = Math.max(0, DISTANCIA0 + totalDeles - totalMeus);
  const euTotal = OFICIAL.eu + totalMeus, rivalTotal = OFICIAL.rival + totalDeles;
  // O dia de hoje só entra na média depois da meta cumprida: sessão pela metade não piora a previsão.
  const minHoje = hojeMin + votos / TAXA, fechou = minHoje >= META, vividos = fechou ? HOJE : HOJE - 1;
  const base = totalMeus - totalDeles - (fechou ? 0 : minHoje * TAXA);
  const diaVirada = falta === 0 ? HOJE : Math.max(HOJE, Math.ceil(vividos + (DISTANCIA0 - base) / (base / vividos)));
  const minDia = Math.ceil((falta / TAXA + minHoje) / (PRAZO - HOJE + 1));
  return {
    materias, meus, alvo, setAlvo, sessao, seg, votos, partes, estados, antes, falta, totalMeus, totalDeles, euTotal, rivalTotal, hojeMin, fim, boletins, rodando, diaVirada, minDia,
    est: (uf: string) => estados.find((s) => s.id === uf)!,
    estAntes: (uf: string) => antes.find((s) => s.id === uf)!,
    comecar: useCallback((mat: Materia, uf?: string) => { if (uf) setAlvo(uf); setFim(null); setSessao({ mat, seg: 0, desde: Date.now() }); }, []),
    pausar: () => setSessao((s) => s && (s.desde ? { ...s, seg: s.seg + (Date.now() - s.desde) / 1000, desde: null } : { ...s, desde: Date.now() })),
    adiantar: (min: number) => setSessao((s) => s && { ...s, seg: s.seg + min * 60 }),
    concluir: () => { if (!sessao) return; setFim({ mat: sessao.mat, min: Math.max(1, Math.round(seg / 60)) }); setSessao(null); },
    ajustar: (d: number) => setFim((f) => f && { ...f, min: Math.max(1, f.min + d) }),
    registrar: () => setFim({ mat: MATERIAS[0], min: 30 }),
    trocarMateria: (n: string) => setFim((f) => f && { ...f, mat: MATERIAS.find((m) => m.n === n) ?? LIVRE }),
    descartar: () => { setFim(null); setSessao(null); },
    guardar: () => {
      if (!fim) return () => {};
      const volta = { meus, hojeMin, boletins, alvo, feitos };
      setFeitos({ ...feitos, [fim.mat.n]: (feitos[fim.mat.n] ?? 0) + fim.min });
      setMeus(agora); setHojeMin(hojeMin + fim.min);
      setBoletins([{ mat: fim.mat.nome, icone: fim.mat.icone, min: fim.min, destinos: partes.map((p) => p.uf), quando: 'Agora' }, ...boletins]);
      const s = situar(agora, deles); if (s.find((x) => x.id === alvo)!.falta === 0) setAlvo(proximos(s)[0].id);
      setFim(null);
      return () => { setMeus(volta.meus); setHojeMin(volta.hojeMin); setBoletins(volta.boletins); setAlvo(volta.alvo); setFeitos(volta.feitos); };
    },
  };
}
export type Jogo = ReturnType<typeof useJogo>;

/* textos */
export const int = (n: number) => Math.round(n).toLocaleString('pt-BR');
export const curto = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}\u00a0mi` : n >= 1e4 ? `${Math.round(n / 1e3)}\u00a0mil` : int(n));
export const dur = (min: number) => { const m = Math.ceil(min); return m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${m % 60}\u00a0min` : ''}`; };
export const relogio = (s: number) => { const t = Math.floor(s), h = Math.floor(t / 3600), p = (x: number) => String(x).padStart(2, '0'); return h ? `${h}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : `${p(Math.floor(t / 60))}:${p(t % 60)}`; };
/** Perto do empate, duas casas: senão a virada aparece como 50,0%. */
export const pct = (x: number) => { const c = Math.abs(x - 0.5) < 0.005 ? 2 : 1; return `${(x * 100).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c })}%`; };
