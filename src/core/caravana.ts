import { addDays, diffDays } from './plan';
import { allocKey, parseAllocKey, ufOfPlace } from './tally';
import { splitInt } from './strategies';
import type { Campaign, Election, Loss, Place } from './types';

/** Situação de um lugar para o candidato do jogador, contra quem está mais perto (ou à frente) dele ali. */
export interface Situacao {
  id: string;
  nome: string;
  uf: boolean;
  /** oficiais do TSE */
  euOf: number;
  rivalOf: number;
  outros: number;
  /** votos de estudo (fictícios) do jogador e do adversário */
  meus: number;
  deles: number;
  rivalNr: number;
  /** votos que faltam para passar à frente (0 = já está) */
  falta: number;
  pct: number;
  rivalPct: number;
  /** estava perdido na apuração oficial e virou */
  virou: boolean;
}

/** votos de um lugar, na ordem dos candidatos do turno */
export interface Base { id: string; nome: string; uf: boolean; of: number[]; meu: number; extra: number[] }

/** junta oficiais + estudo + oposição por lugar; municípios contam no estado deles */
export function bases(election: Election, c: Pick<Campaign, 'round' | 'focusNr' | 'allocations' | 'bonus' | 'opposition'>): Base[] {
  const nrs = election.rounds[c.round - 1].candidates;
  const out = election.places.map((p: Place): Base => ({ id: p.id, nome: p.name, uf: p.kind === 'uf', of: p.votes[c.round - 1], meu: 0, extra: nrs.map(() => 0) }));
  const por = new Map(out.map((b) => [b.id, b]));
  for (const m of [c.allocations, c.bonus, c.opposition]) for (const [k, v] of Object.entries(m)) {
    const { place, nr } = parseAllocKey(k), b = por.get(ufOfPlace(place)), i = nrs.indexOf(nr);
    if (b && i >= 0) b.extra[i] += v;
  }
  return out;
}

export function situar(b: Base, nrs: number[], focusNr: number, mais = 0): Situacao {
  const eu = nrs.indexOf(focusNr);
  const tot = b.of.map((v, i) => v + b.extra[i] + (i === eu ? mais : 0));
  let r = eu === 0 ? 1 : 0;
  tot.forEach((v, i) => { if (i !== eu && v > tot[r]) r = i; });
  const soma = tot.reduce((x, y) => x + y, 0), melhorOf = Math.max(...b.of.filter((_, i) => i !== eu));
  const falta = Math.max(0, tot[r] - tot[eu] + 1);
  return {
    id: b.id, nome: b.nome, uf: b.uf, euOf: b.of[eu], rivalOf: b.of[r], meus: b.extra[eu] + mais, deles: b.extra[r],
    outros: soma - tot[eu] - tot[r], rivalNr: nrs[r], falta, pct: soma ? tot[eu] / soma : 0, rivalPct: soma ? tot[r] / soma : 0,
    virou: b.of[eu] <= melhorOf && falta === 0,
  };
}

export interface Parte { uf: string; votos: number }

/**
 * Os votos seguem só o roteiro escolhido: enchem a parada até virar e o que sobra vai para a próxima.
 * Onde o candidato já vence, a parada recebe a sessão inteira. A última parada fica com a sobra.
 */
export function repartir(votos: number, roteiro: string[], falta: (uf: string) => number): Parte[] {
  const out: Parte[] = [];
  let r = Math.round(votos);
  for (const uf of roteiro) {
    if (r <= 0) break;
    const f = falta(uf), v = f ? Math.min(r, f) : r;
    out.push({ uf, votos: v });
    r -= v;
  }
  if (r > 0 && out.length) out[out.length - 1].votos += r;
  return out;
}

/** tira do roteiro as paradas que receberam votos e já estão vencidas; a última fica, mas marcada como concluída */
export function andar(roteiro: string[], partes: Parte[], faltaDepois: (uf: string) => number): { route: string[]; routeDone: boolean } {
  const feitas = partes.filter((p) => faltaDepois(p.uf) === 0).map((p) => p.uf);
  const resto = roteiro.filter((u) => !feitas.includes(u));
  return resto.length ? { route: resto, routeDone: false } : { route: roteiro.slice(-1), routeDone: true };
}

/** estados ainda perdidos, do mais perto ao mais longe de virar */
export const proximos = (s: Situacao[]) => s.filter((x) => x.uf && x.falta > 0).sort((a, b) => a.falta - b.falta);

/** soma as partes de uma sessão às alocações */
export function colocar(aloc: Record<string, number>, partes: Parte[], nr: number): Record<string, number> {
  const out = { ...aloc };
  for (const p of partes) if (p.votos > 0) out[allocKey(p.uf, nr)] = (out[allocKey(p.uf, nr)] ?? 0) + p.votos;
  return out;
}

/** tira votos já colocados: primeiro dos estados indicados (e municípios deles), depois de onde houver mais */
export function retirar(aloc: Record<string, number>, votos: number, antes: string[]): Record<string, number> {
  const out = { ...aloc };
  let r = votos;
  const peso = (k: string) => { const i = antes.indexOf(ufOfPlace(parseAllocKey(k).place)); return i < 0 ? antes.length : i; };
  for (const k of Object.keys(out).sort((a, b) => peso(a) - peso(b) || out[b] - out[a])) {
    if (r <= 0) break;
    const v = Math.min(r, out[k]);
    out[k] -= v;
    r -= v;
    if (out[k] <= 0) delete out[k];
  }
  return out;
}

/** passa votos do estado para um município dele: o total do estado não muda */
export function levarAoMunicipio(aloc: Record<string, number>, uf: string, mun: string, nr: number, votos: number): Record<string, number> {
  const de = allocKey(uf, nr), para = allocKey(mun, nr), v = Math.min(votos, aloc[de] ?? 0);
  if (v <= 0) return aloc;
  const out = { ...aloc, [para]: (aloc[para] ?? 0) + v, [de]: aloc[de] - v };
  if (!out[de]) delete out[de];
  return out;
}

export interface Previsao { dia: number | null; minPorDia: number }
/**
 * Em que dia a campanha chega ao objetivo no ritmo atual. O dia de hoje só entra na média depois da meta cumprida:
 * uma sessão pela metade não piora a previsão.
 */
export function prever(i: { hoje: number; prazo: number; feito: number; falta: number; minHoje: number; meta: number; taxa: number }): Previsao {
  const fechou = i.minHoje >= i.meta, vividos = fechou ? i.hoje : i.hoje - 1;
  const base = i.feito - (fechou ? 0 : i.minHoje * i.taxa), porDia = vividos > 0 ? base / vividos : i.meta * i.taxa;
  const dia = i.falta <= 0 ? i.hoje : porDia > 0 ? Math.max(i.hoje, Math.ceil(vividos + (i.falta + i.feito - base) / porDia)) : null;
  return { dia, minPorDia: Math.ceil((i.falta / i.taxa + i.minHoje) / Math.max(1, i.prazo - i.hoje + 1)) };
}

/** ontem perdido que ainda dá para recuperar hoje: basta estudar, além da meta, o que faltou */
export const perdaDeOntem = (losses: Loss[], hoje: string): Loss | null =>
  losses.find((l) => l.day === addDays(hoje, -1) && !l.free && l.votes > 0) ?? null;

/** devolve os votos daquele dia, tirando-os dos mesmos lugares onde entraram */
export function devolver(oposicao: Record<string, number>, l: Loss, lugares: string[], pesos: number[]): Record<string, number> {
  const out = { ...oposicao }, partes = splitInt(l.votes, pesos);
  let resta = l.votes;
  const tirar = (k: string, n: number) => {
    const v = Math.min(n, out[k] ?? 0);
    if (v <= 0) return;
    resta -= v;
    if (v === out[k]) delete out[k]; else out[k] -= v;
  };
  lugares.forEach((id, i) => tirar(allocKey(id, l.rivalNr), partes[i]));
  // o que não coube sai de onde o adversário tem mais, para o total devolvido ser exato
  for (const k of Object.keys(out).filter((x) => parseAllocKey(x).nr === l.rivalNr).sort((x, y) => out[y] - out[x])) tirar(k, resta);
  return out;
}

/** número do dia da campanha (1 = primeiro) */
export const diaDaCampanha = (c: Pick<Campaign, 'deadline' | 'days'>, hoje: string) =>
  Math.max(1, Math.min(c.days, c.days - diffDays(hoje, c.deadline) + 1));
