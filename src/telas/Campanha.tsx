import { useMemo, useState } from 'react';
import { Abas, Botao, Icone } from '@geg-labs/react';
import { BADGES, addDays, buildFrames, dayKey, dur, fmtCompact, fmtDate, fmtDuration, fmtHours, fmtInt, fmtTime, secondsByDay, streak, sumSeconds, votesFor, type Frame } from '../core';
import type { Session } from '../core/types';
import { useStore, useUi } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { Folha, Secao, Texto, iconeDe, v } from '../ui/pecas';
import { Metas } from './Metas';

const somaDe = (m: Record<string, number>, nr: number) => Object.entries(m).reduce((t, [k, n]) => (k.endsWith(`|${nr}`) ? t + n : t), 0);
interface Dia { n: number; dia: string; min: number; meus: number; deles: number; folga: boolean; saldo: number }

/** dias vividos do plano atual (replanejar recomeça a contagem) */
function useDias(j: Jogo): Dia[] {
  const sessions = useStore((s) => s.sessions), { c, hoje, rival, eu, game } = j;
  return useMemo(() => {
    const { frames } = buildFrames(c, sessions, hoje), saldo = (f: Frame) => somaDe(f.study, eu.nr) - somaDe(f.opp, rival.nr), agora = saldo(frames.at(-1)!), feito = c.baseNeeded - game.goal.needed;
    const inicio = addDays(c.deadline, -c.days), l = frames.map((f, i) => ({ dia: f.day, min: f.minutes, meus: f.votes, deles: Math.max(0, somaDe(f.opp, rival.nr) - (i ? somaDe(frames[i - 1].opp, rival.nr) : 0)), folga: c.losses.some((x) => x.day === f.day && x.free), saldo: feito - (agora - saldo(f)) }));
    const uteis = l.filter((d) => d.dia >= inicio);
    return (uteis.length ? uteis : l.slice(-1)).map((d, i) => ({ ...d, n: i + 1 }));
  }, [c, sessions, hoje, rival.nr, eu.nr, game]);
}

/** Um dia por coluna: para cima os seus votos, para baixo os do adversário. */
function Dias({ j, dias }: { j: Jogo; dias: Dia[] }) {
  const N = Math.min(30, j.prazo), de = Math.max(0, Math.min(j.prazo - N, j.dia - 22)), max = Math.max(j.meta * j.taxa * 1.3, ...dias.map((d) => d.meus)), maxR = Math.max(1, ...dias.map((d) => d.deles));
  return (
    <div className="eg-dias" data-alto role="img" aria-label={`Hoje é o dia ${j.dia} de ${j.prazo}`} style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}>
      {Array.from({ length: N }, (_, i) => {
        const n = de + i + 1, d = dias[n - 1], r = d?.deles ?? 0;
        return (
          <span key={n} data-hoje={n === j.dia || undefined} data-vem={n > j.dia || undefined} data-folga={d?.folga || undefined} title={d ? `Dia ${n}: ${d.folga ? 'folga' : `${d.min} min, +${fmtCompact(d.meus)}`}${r ? ` · ${j.rival.name} +${fmtCompact(r)}` : ''}` : `Dia ${n}`}>
            <b><i style={v({ height: `${((d?.meus ?? 0) / max) * 100}%`, background: j.eu.color })} /></b><b><i style={v({ height: `${r ? Math.max(12, (r / maxR) * 100) : 0}%`, background: j.rival.color })} /></b>
          </span>
        );
      })}
    </div>
  );
}

function Previsao({ j, dias }: { j: Jogo; dias: Dia[] }) {
  const { prazo, dia, diaVirada: dv } = j, total = Math.max(1, j.c.baseNeeded), W = 560, H = 190;
  const fim = Math.max(prazo, Math.min(Math.round(prazo * 1.45), dv ?? 0)) + 1, min = Math.min(0, ...dias.map((d) => d.saldo)), x = (d: number) => 6 + (d / fim) * (W - 40), y = (n: number) => H - 26 - ((n - min) / (total - min)) * (H - 52);
  // hoje só vira ponto do gráfico depois do primeiro estudo do dia
  const vividos = dias.filter((d) => d.n < dia || d.min > 0), pts: [number, number][] = [[0, 0], ...vividos.map((d): [number, number] => [d.n, Math.min(total, d.saldo)])], [ax, ay] = pts.at(-1)!;
  const L = pts.map(([d, n]) => `${x(d).toFixed(1)} ${y(n).toFixed(1)}`).join('L'), cabe = dv !== null && dv <= fim && dv > ax;
  return (
    <svg className="eg-prev" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={dv ? `Saldo de votos por dia. No ritmo atual, chega no dia ${dv}.` : 'Saldo de votos por dia.'}>
      <path d={`M0 ${y(total)}H${W}`} className="eg-pv-meta" /><text x="0" y={y(total) - 7}>Objetivo: {fmtCompact(total)}</text>
      <path d={`M${x(prazo)} ${y(total)}V${H - 24}`} className="eg-pv-prazo" /><path d={`M${x(0)} ${y(0)}L${x(prazo)} ${y(total)}`} className="eg-pv-ideal" />
      <path d={`M${x(0)} ${y(0)}L${L}L${x(ax)} ${y(0)}Z`} fill="var(--geg-primaria)" opacity=".1" /><path d={`M${L}`} className="eg-pv-l" />
      {cabe && <><path d={`M${x(ax)} ${y(ay)}L${x(dv)} ${y(total)}`} className="eg-pv-l eg-pv-p" /><circle cx={x(dv)} cy={y(total)} r="4.5" className="eg-pv-o" /><text x={Math.min(W, x(dv) + 14)} y={y(total) + 20} textAnchor="end" data-f="">dia {dv}</text></>}
      <circle cx={x(ax)} cy={y(ay)} r="4.5" fill="var(--geg-primaria)" />
      {Math.abs(prazo - dia) > fim * 0.2 && <text x={Math.max(16, x(ax))} y={H - 6} textAnchor="middle" data-f="">hoje</text>}<text x={x(prazo)} y={H - 6} textAnchor="end">prazo, dia {prazo}</text>
    </svg>
  );
}

function AbaDias({ j }: { j: Jogo }) {
  const dias = useDias(j), { setModal, abrirNova } = useUi(), [todas, setTodas] = useState(false), { c, diaVirada: dv, prazo } = j, livre = c.mode === 'livre', pronto = j.falta === 0;
  return (
    <div className="eg-cols eg-cols-ig">
      {!livre && <Secao t="Previsão" fim={<Texto on={() => abrirNova('replanejar')}>Mudar prazo ou meta</Texto>}>
        <p className="eg-grande">{pronto ? <b>Objetivo atingido</b> : dv ? <><b>Dia {fmtInt(dv)}</b> no ritmo de agora</> : <><b>Sem data</b> no ritmo de agora</>}</p>
        <Previsao j={j} dias={dias} />
        {!pronto && <p className="eg-corrido">{c.status === 'derrota' || j.game.expired ? 'O prazo acabou. Escolha outro para continuar.' : dv && dv <= prazo ? <>O prazo é o dia {prazo}: você chega {dv < prazo ? 'antes' : 'em cima da hora'}.</> : <>O prazo é o dia {prazo}. Para chegar, estude <b>{dur(j.minDia)} por dia</b>{j.minDia > j.meta && <> em vez de {dur(j.meta)}</>}{dv ? <>, ou adie {fmtInt(dv - prazo)} dias</> : ''}.</>}</p>}
      </Secao>}
      <Secao t="Dia a dia" fim={<Texto on={() => setModal('retro')}>Retrospectiva</Texto>}><Dias j={j} dias={dias} />
        <ul className="eg-noticias">
          {c.feed.length === 0 && <li style={v({ '--c': 'var(--geg-texto-2)' })}><b>Nada por aqui ainda</b><small>Reações do adversário, eventos e metas aparecem nesta lista.</small></li>}
          {c.feed.slice(0, todas ? 80 : 4).map((f) => <li key={f.id} style={v({ '--c': f.tone === 'ruim' ? j.rival.color : f.tone === 'bom' ? j.eu.color : 'var(--geg-texto-2)' })}><b>{f.title}</b><small>{f.text} {fmtDate(new Date(`${f.day}T12:00`).getTime())}.</small></li>)}
        </ul>
        {c.feed.length > 4 && <Texto on={() => setTodas(!todas)}>{todas ? 'Ver menos' : 'Ver tudo'}</Texto>}
      </Secao>
    </div>
  );
}

const quando = (t: number) => { const d = dayKey(t), h = dayKey(Date.now()); return `${d === h ? 'Hoje' : d === addDays(h, -1) ? 'Ontem' : fmtDate(t)}, ${fmtTime(t)}`; };
function Boletins({ j }: { j: Jogo }) {
  const { sessions, deleteSession, registrar } = useStore(), [n, setN] = useState(20), [ver, setVer] = useState<Session | null>(null);
  const nomes = (s: Session) => (s.dest ?? []).map((d) => j.estAntes(d.uf)?.nome ?? d.uf).join(' e ');
  return (
    <Secao t="Sessões" fim={<Texto on={() => registrar(30)}>Registrar tempo</Texto>}>
      {sessions.length === 0 && <p className="eg-corrido">Cada sessão guardada vira um boletim aqui.</p>}
      <ul className="eg-bols">{sessions.slice(0, n).map((s) => <li key={s.id}><button className="eg-ln" onClick={() => setVer(s)}><Icone nome={iconeDe(s.label)} tamanho={17} /><span><b>{s.label || 'Estudo livre'}</b><small>{quando(s.start)}{s.dest?.length ? ` · ${nomes(s)}` : ''}</small></span><span className="eg-dir"><b>{fmtDuration(s.seconds)}</b><small>+{fmtCompact(s.votes)}</small></span></button></li>)}</ul>
      {sessions.length > n && <Texto on={() => setN(n + 40)}>Ver mais antigas</Texto>}
      {ver && <Folha titulo={ver.label || 'Estudo livre'} fechar={() => setVer(null)}>
        <dl className="eg-dl"><div><dt>Quando</dt><dd>{quando(ver.start)}</dd></div><div><dt>Tempo</dt><dd>{fmtDuration(ver.seconds)}{ver.blocks ? ` · ${ver.blocks} ${ver.blocks > 1 ? 'blocos' : 'bloco'}` : ''}</dd></div><div><dt>Votos</dt><dd>{fmtInt(ver.votes || votesFor(ver.seconds, ver.rate))}</dd></div>{(ver.dest ?? []).map((d) => <div key={d.uf}><dt>{j.estAntes(d.uf)?.nome ?? d.uf}</dt><dd>+{fmtInt(d.votos)}</dd></div>)}</dl>
        <Botao largo tamanho="grande" variante="destrutivo" aoPressionar={() => { deleteSession(ver.id); setVer(null); }}>Excluir sessão e votos</Botao>
      </Folha>}
    </Secao>
  );
}

function Conquistas({ j }: { j: Jogo }) {
  const { sessions, badges, dailyGoalMin } = useStore(), dias = secondsByDay(sessions), meta = dailyGoalMin * 60, seq = streak(dias, dailyGoalMin, j.hoje), dow = new Date().getDay(), ini = addDays(j.hoje, -(16 * 7 + dow));
  const nivel = (s: number) => (s <= 0 ? 0 : s < meta * 0.34 ? 1 : s < meta * 0.67 ? 2 : s < meta ? 3 : 4);
  return (
    <div className="eg-cols eg-cols-ig">
      <Secao t="Constância"><p className="eg-grande"><b>{seq} {seq === 1 ? 'dia' : 'dias'}</b> seguidos batendo a meta</p>
        <div className="eg-calor" role="img" aria-label="Estudo por dia nas últimas 17 semanas">{Array.from({ length: 119 }, (_, i) => { const k = addDays(ini, i), s = dias.get(k) ?? 0; return <i key={k} data-n={k > j.hoje ? 'x' : nivel(s)} title={`${fmtDate(new Date(`${k}T12:00`).getTime())}: ${fmtDuration(s)}`} />; })}</div>
        <p className="eg-corrido">{fmtHours(sumSeconds(sessions))} em {sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'}. Melhor dia: {fmtDuration(Math.max(0, ...dias.values()))}.</p></Secao>
      <Secao t="Conquistas" fim={`${BADGES.filter((b) => badges[b.id]).length} de ${BADGES.length}`}><div className="eg-lista">{[...BADGES].sort((a, b) => +!!badges[b.id] - +!!badges[a.id]).map((b) => <div key={b.id} className="eg-ln eg-conq" data-off={!badges[b.id] || undefined}><span className="eg-ic"><Icone nome={badges[b.id] ? 'star' : 'lock'} tamanho={16} /></span><span className="eg-ln-t"><b>{b.name}</b><small>{b.desc}</small></span></div>)}</div></Secao>
    </div>
  );
}

export function Campanha({ j }: { j: Jogo }) {
  const [aba, setAba] = useState('dias'), abrirNova = useUi((u) => u.abrirNova);
  return (
    <div className="eg-pag">
      <header className="eg-topo"><h2>Campanha</h2><Texto on={() => abrirNova('novo')}>Nova campanha</Texto></header>
      <Abas abas={[{ valor: 'dias', rotulo: 'Dias' }, { valor: 'metas', rotulo: 'Metas' }, { valor: 'boletins', rotulo: 'Boletins' }, { valor: 'conquistas', rotulo: 'Conquistas' }]} valor={aba} aoMudar={setAba} rotulo="Partes da campanha" />
      {aba === 'dias' ? <AbaDias j={j} /> : aba === 'metas' ? <Metas j={j} /> : aba === 'boletins' ? <Boletins j={j} /> : <Conquistas j={j} />}
    </div>
  );
}
