/* Pedaços usados por mais de uma tela. */
import { Icone, Interruptor, Segmentado } from '@geg-labs/react';
import { proximos, type PomodoroConfig } from '../core';
import { useStore } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { Forma, custo, iconeDe } from '../ui/pecas';

/** matérias conhecidas: as das metas primeiro, depois as mais recentes */
export function useMaterias(): string[] {
  const goals = useStore((s) => s.goals), labels = useStore((s) => s.labels), out: string[] = [];
  for (const l of [...labels, ...goals.filter((g) => g.kind === 'materia').map((g) => g.label)]) if (l && !out.some((x) => x.toLowerCase() === l.toLowerCase())) out.push(l);
  return out;
}

export function Mats({ valor, aoMudar }: { valor: string; aoMudar: (m: string) => void }) {
  const ms = useMaterias();
  return (
    <>
      {ms.length > 0 && <div className="eg-mats" role="radiogroup" aria-label="Matérias recentes">{ms.slice(0, 6).map((m) => <button key={m} role="radio" aria-checked={m === valor} onClick={() => aoMudar(m === valor ? '' : m)}><Icone nome={iconeDe(m)} tamanho={18} /><span>{m}</span></button>)}</div>}
      <input className="eg-in" value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder="O que você vai estudar? (opcional)" aria-label="Matéria" maxLength={60} />
    </>
  );
}

const PRESETS: Record<string, Partial<PomodoroConfig>> = { livre: { on: false }, 25: { on: true, focusMin: 25, breakMin: 5, longBreakMin: 15, cycles: 4 }, 50: { on: true, focusMin: 50, breakMin: 10, longBreakMin: 20, cycles: 4 } };
const qual = (p: PomodoroConfig) => (!p.on ? 'livre' : p.focusMin === 25 && p.breakMin === 5 ? '25' : p.focusMin === 50 && p.breakMin === 10 ? '50' : 'meu');
export const nomeRitmo = (p: PomodoroConfig) => (p.on ? `Pomodoro ${p.focusMin}/${p.breakMin}` : 'Sem pausas');

export function OpcoesSessao() {
  const { pomodoro: p, setPomodoro, zen, setZen } = useStore(), q = qual(p);
  const op = [{ valor: 'livre', rotulo: 'Livre' }, { valor: '25', rotulo: '25/5' }, { valor: '50', rotulo: '50/10' }, ...(q === 'meu' ? [{ valor: 'meu', rotulo: `${p.focusMin}/${p.breakMin}` }] : [])];
  return (
    <>
      <div className="eg-campo"><span><b>Pomodoro</b><small>{p.on ? `${p.focusMin} min de foco, ${p.breakMin} de pausa. A pausa não vira voto.` : 'Relógio corrido, sem pausa'}</small></span><Segmentado rotulo="Pomodoro" opcoes={op} valor={q} aoMudar={(x) => PRESETS[x] && setPomodoro(PRESETS[x])} /></div>
      <Interruptor rotulo="Começar no modo zen" descricao="Tela cheia com foto ou cena e som calmo" ligado={zen.auto} aoMudar={(auto) => setZen({ auto })} />
    </>
  );
}

export function EscolherEstado({ j, rotulo, fora, aoEscolher }: { j: Jogo; rotulo: string; fora: string[]; aoEscolher: (uf: string) => void }) {
  const l = j.estados.filter((s) => s.uf && !fora.includes(s.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return <span className="eg-outro"><Icone nome="plus" tamanho={15} />{rotulo}<select aria-label={rotulo} value="" onChange={(e) => aoEscolher(e.target.value)}><option value="" disabled>{rotulo}</option>{l.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></span>;
}

/** Trocar o destino é pôr o estado na frente do roteiro. */
export function Alvos({ j, aoEscolher }: { j: Jogo; aoEscolher: () => void }) {
  const setRoute = useStore((s) => s.setRoute), ir = (u: string) => { setRoute(j.c.id, [u, ...j.roteiro.filter((x) => x !== u)]); aoEscolher(); };
  const l = [...j.roteiro, ...proximos(j.antes).map((s) => s.id).filter((u) => !j.roteiro.includes(u))].slice(0, 4).map(j.estAntes);
  return (
    <div className="eg-alvos" role="radiogroup" aria-label="Para onde vão os votos">
      {l.map((s) => <button key={s.id} role="radio" aria-checked={j.alvo === s.id} onClick={() => ir(s.id)}><Forma uf={s.id} tamanho={22} /><b>{s.nome}</b><small>{custo(j, s)}</small></button>)}
      <EscolherEstado j={j} rotulo="Outro estado" fora={[]} aoEscolher={ir} />
    </div>
  );
}
