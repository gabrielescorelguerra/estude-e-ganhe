/* Peças do produto: o que é do Estude e Ganhe, montado com os papéis do DS. */
import { useId, type CSSProperties, type ReactNode } from 'react';
import { Icone } from '@geg-labs/react';
import { DIAS, EU, FORMAS, HOJE, PRAZO, RIVAL, TAXA, comArtigo, curto, dur, forma, int, pct, type Jogo, type Materia, type Situacao } from './modelo';

const v = (o: Record<string, string | number>) => o as CSSProperties;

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

/** Barra de um lugar: cheio = oficial, listrado = estudo, risco reto na metade. */
export function BarraLugar({ s, alta }: { s: Situacao; alta?: boolean }) {
  const t = s.euOf + s.rivalOf + s.meus + s.deles, w = (n: number) => `${(n / t) * 100}%`;
  return (
    <span className="eg-barra" data-alta={alta || undefined} role="img" aria-label={`${EU.nome} ${pct(s.pct)}, ${RIVAL.nome} ${pct(1 - s.pct)}`}>
      <i style={v({ width: w(s.euOf), '--c': EU.cor })} /><i data-estudo style={v({ width: w(s.meus), '--c': EU.cor })} />
      <i data-estudo style={v({ width: w(s.deles), '--c': RIVAL.cor, marginLeft: 'auto' })} /><i style={v({ width: w(s.rivalOf), '--c': RIVAL.cor })} />
      <em style={{ left: '50%' }} />
    </span>
  );
}

/** Caminho até a virada: seus votos avançam da esquerda, os do adversário recuam a chegada pela direita. */
export function Caminho({ j }: { j: Jogo }) {
  const t = j.totalMeus + j.falta, ideal = ((HOJE - 1) / PRAZO) * 100;
  return (
    <span className="eg-barra" data-alta role="img" aria-label={`Caminho até a virada: ${int(j.totalMeus)} de ${int(t)} votos; o ideal de hoje é ${Math.round(ideal)}%`}>
      <i data-estudo style={v({ width: `${(j.totalMeus / t) * 100}%`, '--c': EU.cor })} />
      <i data-estudo style={v({ width: `${(j.totalDeles / t) * 100}%`, '--c': RIVAL.cor, marginLeft: 'auto' })} />
      <em style={{ left: `${ideal}%` }} />
    </span>
  );
}

export function Forma({ uf, tamanho = 28, cor, children }: { uf: string; tamanho?: number; cor?: string; children?: ReactNode }) {
  const f = forma(uf), [[a, b], [c, d]] = f.b, m = Math.max(c - a, d - b) * 1.06, x = (a + c - m) / 2, y = (b + d - m) / 2;
  return <svg className="eg-forma" width={tamanho} height={tamanho} viewBox={`${x} ${y} ${m} ${m}`} aria-hidden="true">{children ?? <path d={f.d} fill={cor ?? 'currentColor'} />}</svg>;
}

/** Contorno do estado que enche de votos; a superfície é a cobrinha. */
export function Enche({ uf, p, tamanho, rodando }: { uf: string; p: number; tamanho: number | string; rodando: boolean }) {
  const id = useId().replace(/:/g, ''), f = forma(uf), [[a, b], [c, d]] = f.b, L = c - a, A = d - b, m = Math.max(L, A) * 1.04;
  const y = d - A * Math.min(1, p), o = L / 3, amp = p >= 1 ? 0 : A * 0.022;
  let onda = `M${a - o * 2} ${d + 5}V${y}`;
  for (let i = 0; i < 7; i++) onda += `q${o / 4} ${-amp * 2} ${o / 2} 0t${o / 2} 0`;
  onda += `V${d + 5}Z`;
  return (
    <svg className="eg-enche" style={{ width: tamanho, height: tamanho }} viewBox={`${(a + c - m) / 2} ${(b + d - m) / 2} ${m} ${m}`} aria-hidden="true">
      <clipPath id={id}><path d={f.d} /></clipPath>
      <path d={f.d} fill={RIVAL.cor} opacity=".2" />
      <g clipPath={`url(#${id})`}><path d={onda} fill={EU.cor} className={rodando && p < 1 ? 'eg-onda' : undefined} style={v({ '--o': `${o}px` })} /></g>
      <path d={f.d} fill="none" stroke={p >= 1 ? EU.cor : 'var(--geg-contorno-forte)'} strokeWidth={m / 170} />
    </svg>
  );
}

/** Cobrinha: rota que serpenteia entre os estados já visitados. */
export function rota(ufs: string[]) {
  const P = ufs.map((u) => forma(u).c);
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) {
    const [x0, y0] = P[i - 1], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy), n = Math.max(1, Math.round(dist / 26)), nx = -dy / dist, ny = dx / dist;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, e = (k + 1) / n, s = (k % 2 ? 1 : -1) * Math.min(13, (dist / n) * 0.55);
      d += `Q${(x0 + dx * t + nx * s).toFixed(1)} ${(y0 + dy * t + ny * s).toFixed(1)} ${(x0 + dx * e).toFixed(1)} ${(y0 + dy * e).toFixed(1)}`;
    }
  }
  return d;
}

export type ModoMapa = 'somado' | 'oficial' | 'estudo';
export function Mapa({ j, modo = 'somado', sel, aoTocar, caravana, foco }: { j: Jogo; modo?: ModoMapa; sel?: string | null; aoTocar?: (uf: string) => void; caravana?: string[]; foco?: string }) {
  const max = Math.max(...j.estados.map((s) => s.meus + s.deles));
  let vb = '0 0 400 400';
  if (foco) { const [[a, b], [c, d]] = forma(foco).b, m = Math.max(c - a, d - b) * 2.1; vb = `${(a + c - m) / 2} ${(b + d - m) / 2} ${m} ${m}`; }
  const alvo = caravana?.at(-1);
  return (
    <svg className="eg-mapa" viewBox={vb} role="group" aria-label="Mapa do Brasil por estado">
      {FORMAS.map((f) => {
        const s = j.est(f.id), of = s.euOf / (s.euOf + s.rivalOf), p = modo === 'oficial' ? of : s.pct;
        const est = s.meus + s.deles, lado = modo === 'estudo' ? s.meus >= s.deles : p > 0.5;
        const op = modo === 'estudo' ? (est ? 0.3 + 0.7 * Math.sqrt(est / max) : 0) : 0.34 + Math.min(0.62, Math.abs(p - 0.5) * 2.6);
        return (
          <g key={f.id} className="eg-uf" role={aoTocar ? 'button' : undefined} tabIndex={aoTocar ? 0 : undefined} aria-label={`${s.nome}: ${lado ? EU.nome : RIVAL.nome} na frente`} onClick={() => aoTocar?.(f.id)} onKeyDown={(e) => e.key === 'Enter' && aoTocar?.(f.id)}>
            <path d={f.d} fill="var(--geg-superficie-2)" />
            <path d={f.d} fill={lado ? EU.cor : RIVAL.cor} fillOpacity={op} stroke="var(--geg-superficie)" strokeWidth=".8" className="eg-uf-cor" />
          </g>
        );
      })}
      {sel && <path d={forma(sel).d} fill="none" stroke="var(--geg-texto)" strokeWidth="1.8" pointerEvents="none" />}
      {caravana && caravana.length > 1 && (
        <g pointerEvents="none">
          <path d={rota(caravana)} className="eg-rota-fundo" /><path d={rota(caravana)} className="eg-rota" />
          {caravana.slice(0, -1).map((u, i) => <circle key={i} cx={forma(u).c[0]} cy={forma(u).c[1]} r="4" className="eg-parada" />)}
          {alvo && <g transform={`translate(${forma(alvo).c})`}><circle r="14" className="eg-pulso" /><circle r="7" className="eg-aqui" /></g>}
        </g>
      )}
    </svg>
  );
}

/** Um dia por coluna: para cima os seus votos, para baixo os do adversário. */
export function Dias({ j, alto }: { j: Jogo; alto?: boolean }) {
  const hoje = j.hojeMin * TAXA + j.votos, max = Math.max(120 * TAXA, hoje);
  return (
    <div className="eg-dias" data-alto={alto || undefined} role="img" aria-label={`${PRAZO} dias de campanha: hoje é o dia ${HOJE}`}>
      {Array.from({ length: PRAZO }, (_, i) => {
        const d = DIAS[i], eu = i + 1 === HOJE ? hoje : d?.meus ?? 0, r = d?.deles ?? 0;
        return (
          <span key={i} data-hoje={i + 1 === HOJE || undefined} data-vem={i + 1 > HOJE || undefined} data-folga={d?.folga || undefined} title={d ? `Dia ${i + 1}: ${d.folga ? 'folga' : `${d.min} min, +${curto(d.meus)}`}${r ? ` · ${RIVAL.nome} +${curto(r)}` : ''}` : `Dia ${i + 1}`}>
            <b><i style={v({ height: `${(eu / max) * 100}%`, background: EU.cor })} /></b><b><i style={v({ height: `${r ? Math.max(12, (r / max) * 250) : 0}%`, background: RIVAL.cor })} /></b>
          </span>
        );
      })}
    </div>
  );
}

export function Semana({ m }: { m: Materia }) {
  return <span className="eg-semana" aria-hidden="true">{m.semana.map((x, i) => <i key={i} data-ok={x || undefined} data-hoje={i === 6 || undefined} />)}</span>;
}

/** Anel de começar: ícone da matéria, vira ▶ ao apontar. */
export function LinhaMateria({ m, aoComecar }: { m: Materia; aoComecar: () => void }) {
  const p = m.de ? Math.min(1, m.feito / m.de) : 0;
  return (
    <button className="eg-ln" onClick={aoComecar} aria-label={`Estudar ${m.nome}`}>
      <span className="eg-anel" data-ok={p >= 1 || undefined}>
        <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" /><circle cx="18" cy="18" r="16" pathLength="1" strokeDasharray={`${p} 1`} transform="rotate(-90 18 18)" /></svg>
        <Icone nome={m.icone} tamanho={17} /><Icone nome="play" tamanho={15} />
      </span>
      <span className="eg-ln-t"><b>{m.nome}</b><small>{p >= 1 ? 'Meta da semana cumprida' : `${m.feito} de ${m.de} ${m.unidade}`}</small></span>
      <Semana m={m} />
    </button>
  );
}

export function LinhaEstado({ s, sel, alvo, aoTocar }: { s: Situacao; sel?: boolean; alvo?: boolean; aoTocar?: () => void }) {
  return (
    <button className="eg-ln eg-est" aria-pressed={sel} onClick={aoTocar}>
      <Forma uf={s.id} tamanho={26} cor={s.pct > 0.5 ? EU.cor : RIVAL.cor} />
      <span className="eg-ln-t"><b>{s.nome}{alvo && <Alvo />}</b><small>{s.virou ? 'Virou com os seus votos' : s.falta ? `Faltam ${curto(s.falta)} · ${dur(s.falta / TAXA)}` : `${EU.nome} já vencia`}</small></span>
      <span className="eg-est-b"><BarraLugar s={s} /><b>{pct(s.pct)}</b></span>
    </button>
  );
}
export const Alvo = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" role="img" aria-label="Alvo de hoje" className="eg-alvo"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r=".8" /></svg>;

export function Secao({ t, fim, children }: { t: string; fim?: ReactNode; children: ReactNode }) {
  return <section className="eg-sec"><header><h3>{t}</h3>{fim && <span>{fim}</span>}</header>{children}</section>;
}
export function Texto({ children, on, seta }: { children: ReactNode; on: () => void; seta?: boolean }) {
  return <button className="eg-txt" onClick={on}>{children}{seta && <Icone nome="chev" tamanho={14} />}</button>;
}
export { comArtigo };
