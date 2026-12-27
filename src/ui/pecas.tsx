/* Peças do produto: o que é do Estude e Ganhe, montado com os papéis do GEG. */
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BotaoIcone, Icone } from '@geg-labs/react';
import type { NomeIcone } from '@geg-labs/core';
import { dur, fmtCompact, fmtInt, goalFor, norm, pct, type Situacao } from '../core';
import type { Jogo } from '../state/useJogo';
import { FORMAS, forma } from './geo';

export const v = (o: Record<string, string | number>) => o as CSSProperties;

const ICONES: [RegExp, NomeIcone][] = [
  [/calc|matem|algebra|geometria|estat|numer/, 'calc'], [/fisic|quimic|laborat/, 'flask'], [/redac|portug|literat|escrit|texto/, 'edit'],
  [/biolog|botan|ecolog|ambient/, 'leaf'], [/geograf|histor|ingles|espanhol|idioma|atualid/, 'globe'], [/program|comput|algorit|dados/, 'box'], [/music|arte/, 'music'], [/saude|anatom|medic|enferm/, 'heart'],
];
export const iconeDe = (materia: string): NomeIcone => { const n = norm(materia); return !n ? 'timer' : ICONES.find(([r]) => r.test(n))?.[1] ?? 'book'; };

/** Marca: faixas da casa + silhueta do Brasil. */
export function Marca({ tamanho = 30 }: { tamanho?: number }) {
  return (
    <svg className="eg-marca" width={tamanho} height={tamanho} viewBox="0 0 40 40" aria-hidden="true" style={{ borderRadius: tamanho * 0.28 }}>
      <rect width="40" height="40" fill="var(--geg-primaria)" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="6">
        <path d="M-4 12C4 6 10 18 20 12S34 4 44 12" opacity=".16" /><path d="M-4 34C6 28 14 40 24 33S38 28 44 32" opacity=".14" />
      </g>
      <g transform="translate(8 8) scale(.06)" fill="#fff" stroke="#fff" strokeWidth="3">{FORMAS.map((f) => <path key={f.id} d={f.d} />)}</g>
    </svg>
  );
}

/** Barra de um lugar: cheio = oficial, listrado = estudo. Na disputa a dois, um risco marca a metade. */
export function BarraLugar({ s, eu, rival, alta }: { s: Pick<Situacao, 'euOf' | 'rivalOf' | 'meus' | 'deles' | 'outros' | 'pct' | 'rivalPct'>; eu: { name: string; color: string }; rival: { name: string; color: string }; alta?: boolean }) {
  const t = s.euOf + s.rivalOf + s.meus + s.deles + s.outros || 1, w = (n: number) => `${(n / t) * 100}%`;
  return (
    <span className="eg-barra" data-alta={alta || undefined} role="img" aria-label={`${eu.name} ${pct(s.pct)}, ${rival.name} ${pct(s.rivalPct)}`}>
      <i style={v({ width: w(s.euOf), '--c': eu.color })} /><i data-estudo style={v({ width: w(s.meus), '--c': eu.color })} />
      <i data-estudo style={v({ width: w(s.deles), '--c': rival.color, marginLeft: 'auto' })} /><i style={v({ width: w(s.rivalOf), '--c': rival.color })} />
      {!s.outros && <em style={{ left: '50%' }} />}
    </span>
  );
}
export const Barra = ({ j, s, alta }: { j: Jogo; s: Situacao; alta?: boolean }) => <BarraLugar s={s} eu={j.eu} rival={j.cand(s.rivalNr)} alta={alta} />;
/** cor de quem está na frente no lugar */
export const corDe = (j: Jogo, s: Situacao) => (s.falta ? j.cand(s.rivalNr).color : j.eu.color);
/** Tempo de uma parada: até virar ou, onde já vence, uma sessão de reforço. */
export const custo = (j: Jogo, s: Situacao) => (s.falta ? dur(s.falta / j.taxa) : '1 sessão');

export function Forma({ uf, tamanho = 28, cor }: { uf: string; tamanho?: number; cor?: string }) {
  const f = forma(uf);
  if (!f) return <span className="eg-forma-x" style={{ width: tamanho, height: tamanho, color: cor }}><Icone nome="globe" tamanho={tamanho * 0.8} /></span>;
  const [[a, b], [c, d]] = f.b, m = Math.max(c - a, d - b) * 1.06;
  return <svg className="eg-forma" width={tamanho} height={tamanho} viewBox={`${(a + c - m) / 2} ${(b + d - m) / 2} ${m} ${m}`} aria-hidden="true"><path d={f.d} fill={cor ?? 'currentColor'} /></svg>;
}

/** Contorno do estado que enche de votos; a superfície ondula. */
export function Enche({ uf, p, tamanho, rodando, cor, fundo }: { uf: string; p: number; tamanho: number | string; rodando: boolean; cor: string; fundo: string }) {
  const id = useId().replace(/[^\w]/g, ''), f = forma(uf);
  if (!f) return null;
  const [[a, b], [c, d]] = f.b, L = c - a, A = d - b, m = Math.max(L, A) * 1.04;
  const y = d - A * Math.min(1, p), o = L / 3, amp = p >= 1 ? 0 : A * 0.022;
  let onda = `M${a - o * 2} ${d + 5}V${y}`;
  for (let i = 0; i < 7; i++) onda += `q${o / 4} ${-amp * 2} ${o / 2} 0t${o / 2} 0`;
  onda += `V${d + 5}Z`;
  return (
    <svg className="eg-enche" style={{ width: tamanho, height: tamanho }} viewBox={`${(a + c - m) / 2} ${(b + d - m) / 2} ${m} ${m}`} aria-hidden="true">
      <clipPath id={id}><path d={f.d} /></clipPath>
      <path d={f.d} fill={fundo} opacity=".2" />
      <g clipPath={`url(#${id})`}><path d={onda} fill={cor} className={rodando && p < 1 ? 'eg-onda' : undefined} style={v({ '--o': `${o}px` })} /></g>
      <path d={f.d} fill="none" stroke={p >= 1 ? cor : 'var(--geg-contorno-forte)'} strokeWidth={m / 170} />
    </svg>
  );
}

/** Rota que serpenteia entre as paradas. */
function rota(ufs: string[]) {
  const P = ufs.map((u) => forma(u)!.c);
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) {
    const [x0, y0] = P[i - 1], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(dist / 26)), nx = -dy / dist, ny = dx / dist;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, e = (k + 1) / n, s = (k % 2 ? 1 : -1) * Math.min(13, (dist / n) * 0.55);
      d += `Q${(x0 + dx * t + nx * s).toFixed(1)} ${(y0 + dy * t + ny * s).toFixed(1)} ${(x0 + dx * e).toFixed(1)} ${(y0 + dy * e).toFixed(1)}`;
    }
  }
  return d;
}

export type ModoMapa = 'somado' | 'oficial' | 'estudo';
/** Placar do Brasil inteiro: é ele que decide a eleição. */
export function PlacarBrasil({ j, modo = 'somado', mini }: { j: Jogo; modo?: ModoMapa; mini?: boolean }) {
  const { game: g, c, eu } = j, of = modo === 'oficial', gOf = goalFor(c.round, c.focusNr, g.official, 0), goal = of ? gOf : g.goal, rival = j.cand(goal.rivalNr);
  const meus = of ? 0 : (g.study[eu.nr] ?? 0) + j.votos, deles = of ? 0 : (g.opp[rival.nr] ?? 0) + (g.study[rival.nr] ?? 0);
  if (modo === 'estudo') {
    const t = meus + deles || 1;
    return (
      <div className="eg-br"><p className="eg-br-t"><b>Brasil</b><span>só votos de estudo</span></p>
        <span className="eg-barra" data-alta role="img" aria-label={`${eu.name} +${fmtInt(meus)}, ${rival.name} +${fmtInt(deles)}`}><i data-estudo style={v({ width: `${(meus / t) * 100}%`, '--c': eu.color })} /><i data-estudo style={v({ width: `${(deles / t) * 100}%`, '--c': rival.color })} /></span>
        <p className="eg-lados"><span>{eu.name} <b>+{fmtCompact(meus)}</b></span><span>{rival.name} <b>+{fmtCompact(deles)}</b></span></p></div>
    );
  }
  const soma = Object.values(of ? g.official : g.simulated).reduce((a, b) => a + b, 0) + (of ? 0 : j.votos), euOf = g.official[eu.nr], rivalOf = g.official[rival.nr];
  const s = { euOf, rivalOf, meus, deles, outros: Math.max(0, soma - euOf - rivalOf - meus - deles), pct: (euOf + meus) / soma, rivalPct: (rivalOf + deles) / soma };
  const falta = of ? gOf.needed : j.falta, alvo = goal.kind === 'avancar' ? ' para o 2º turno' : c.marginPct > 0 && !of ? ' para a sua folga' : '';
  return (
    <div className="eg-br" data-mini={mini || undefined}>
      <p className="eg-br-t"><b>Brasil{c.round === 1 && ', 1º turno'}</b><span>{falta ? <>{of ? 'faltaram' : 'faltam'} <b>{fmtCompact(falta)}</b>{alvo || ' votos'}</> : <b>{goal.kind === 'avancar' ? 'no 2º turno' : `${eu.name} na frente`}</b>}</span></p>
      <BarraLugar s={s} eu={eu} rival={rival} alta={!mini} />
      {!mini && <p className="eg-lados"><span>{eu.name} <b>{pct(s.pct)}</b></span><span>{rival.name} <b>{pct(s.rivalPct)}</b></span></p>}
    </div>
  );
}

/** quem pinta o lugar e com que força, em cada modo do mapa */
export function pintar(j: Jogo, s: Situacao, modo: ModoMapa, max: number): { cor: string; op: number } {
  const rival = j.cand(s.rivalNr).color;
  if (modo === 'estudo') { const t = s.meus + s.deles; return { cor: s.meus >= s.deles ? j.eu.color : rival, op: t ? 0.3 + 0.7 * Math.sqrt(t / Math.max(1, max)) : 0 }; }
  if (modo === 'oficial') { const p = j.election.places.find((x) => x.id === s.id)!.votes[j.c.round - 1], nrs = j.election.rounds[j.c.round - 1].candidates, t = p.reduce((a, b) => a + b, 0) || 1, o = [...p].sort((a, b) => b - a); return { cor: j.cand(nrs[p.indexOf(o[0])]).color, op: 0.34 + Math.min(0.62, ((o[0] - o[1]) / t) * 1.3) }; }
  return { cor: s.falta ? rival : j.eu.color, op: 0.34 + Math.min(0.62, Math.abs(s.pct - s.rivalPct) * 1.3) };
}

/** Mapa do Brasil. Com `caravana`, mostra só o roteiro atual, com as paradas numeradas na ordem. */
export function Mapa({ j, modo = 'somado', sel, aoTocar, caravana }: { j: Jogo; modo?: ModoMapa; sel?: string | null; aoTocar?: (uf: string) => void; caravana?: string[] }) {
  const max = Math.max(1, ...j.estados.map((s) => s.meus + s.deles)), c = caravana, fs = sel ? forma(sel) : undefined;
  return (
    <svg className="eg-mapa" viewBox="0 0 400 400" role="group" aria-label="Mapa do Brasil por estado">
      {FORMAS.map((f) => {
        const s = j.est(f.id), { cor, op } = pintar(j, s, modo, max), n = c ? c.indexOf(f.id) + 1 : 0;
        return (
          <g key={f.id} className="eg-uf" role={aoTocar ? 'button' : undefined} tabIndex={aoTocar ? 0 : undefined} aria-label={`${s.nome}: ${s.falta ? j.cand(s.rivalNr).name : j.eu.name} na frente${n ? `, parada ${n}` : ''}`} onClick={() => aoTocar?.(f.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoTocar?.(f.id); } }}>
            <path d={f.d} fill="var(--geg-superficie-2)" />
            <path d={f.d} fill={cor} fillOpacity={op} stroke="var(--geg-superficie)" strokeWidth=".8" className="eg-uf-cor" />
          </g>
        );
      })}
      {fs && <path d={fs.d} fill="none" stroke="var(--geg-texto)" strokeWidth="1.8" pointerEvents="none" />}
      {!!c?.length && (
        <g pointerEvents="none">
          {c.length > 1 && <><path d={rota(c)} className="eg-rota-fundo" /><path d={rota(c)} className="eg-rota" /></>}
          {/* de trás para a frente: a parada 1 fica por cima */ c.map((u, i) => <g key={u} transform={`translate(${forma(u)!.c})`}>{i === 0 && <circle r="15" className="eg-pulso" />}<circle r={i ? 9 : 11} className={i ? 'eg-parada' : 'eg-aqui'} /><text className="eg-pn" data-aqui={i === 0 || undefined} y="4.4">{i + 1}</text></g>).reverse()}
        </g>
      )}
    </svg>
  );
}

export function LinhaEstado({ j, s, sel, alvo, aoTocar }: { j: Jogo; s: Situacao; sel?: boolean; alvo?: boolean; aoTocar?: () => void }) {
  return (
    <button className="eg-ln eg-est" aria-pressed={sel} onClick={aoTocar}>
      <Forma uf={s.id} tamanho={26} cor={corDe(j, s)} />
      <span className="eg-ln-t"><b>{s.nome}{alvo && <Alvo />}</b><small>{s.virou ? 'Virou com os seus votos' : s.falta ? `Faltam ${fmtCompact(s.falta)} · ${dur(s.falta / j.taxa)}` : `${j.eu.name} já vencia`}</small></span>
      <span className="eg-est-b"><Barra j={j} s={s} /><b>{pct(s.pct)}</b></span>
    </button>
  );
}
export const Alvo = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" role="img" aria-label="Parada atual" className="eg-alvo"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r=".8" /></svg>;

export function Secao({ t, fim, children }: { t: string; fim?: ReactNode; children: ReactNode }) {
  return <section className="eg-sec"><header><h3>{t}</h3>{fim && <span>{fim}</span>}</header>{children}</section>;
}
export function Texto({ children, on, seta }: { children: ReactNode; on: () => void; seta?: boolean }) {
  return <button className="eg-txt" onClick={on}>{children}{seta && <Icone nome="chev" tamanho={14} />}</button>;
}

/** Folha que sobe por cima da tela. Esc, toque fora ou o x fecham. */
export function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), f = useRef(fechar);
  f.current = fechar;
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') f.current();
      if (e.key !== 'Tab' || !ref.current) return;
      const foco = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href]')], a = document.activeElement;
      if (!foco.length) return;
      if (e.shiftKey && (a === foco[0] || a === ref.current)) { e.preventDefault(); foco.at(-1)!.focus(); } else if (!e.shiftKey && a === foco.at(-1)) { e.preventDefault(); foco[0].focus(); }
    };
    addEventListener('keydown', k);
    return () => { removeEventListener('keydown', k); antes?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="eg-veu" onClick={fechar}><div ref={ref} tabIndex={-1} className="eg-sobe" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}><header><h3>{titulo}</h3><BotaoIcone icone="x" rotulo="Fechar" aoPressionar={fechar} /></header>{children}</div></div>,
    document.getElementById('ap') ?? document.body,
  );
}
