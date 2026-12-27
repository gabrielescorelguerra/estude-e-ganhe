import { useState } from 'react';
import { Botao, Icone, Segmentado } from '@geg-labs/react';
import { GOAL_PENALTY, addDays, fmtCompact, goalProgress, goalValue, thisWeek, weekEnd, type WeeklyGoal } from '../core';
import { useStore } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { Folha, Secao, Texto, iconeDe } from '../ui/pecas';
import { useMaterias } from './partes';

export function Metas({ j }: { j: Jogo }) {
  const { goals, goalChecks, sessions, toggleCheck } = useStore(), [ed, setEd] = useState<WeeklyGoal | 'nova' | null>(null);
  const sem = thisWeek(), valor = goalValue(j.c.rate, j.c.dailyGoalMin, goals.length), fim = weekEnd(sem);
  const fecha = fim === j.hoje ? 'Fecha hoje' : fim === addDays(j.hoje, 1) ? 'Fecha amanhã' : `Fecha ${new Date(`${fim}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long' })}`;
  return (
    <Secao t="Esta semana" fim={goals.length ? fecha : undefined}>
      {goals.length === 0 && <p className="eg-corrido">Uma meta pode ser uma matéria em dia, que o app marca sozinho pelas suas sessões, ou um item livre, como “fazer 20 questões”. Cada meta cumprida rende votos.</p>}
      <div className="eg-lista">
        {goals.map((g) => {
          const p = goalProgress(g, sem, sessions, goalChecks);
          return (
            <div className="eg-ln eg-meta" key={g.id}>
              {g.kind === 'manual' ? <button className="eg-ic eg-bol" role="checkbox" aria-checked={p.done} aria-label={g.label} data-ok={p.done || undefined} onClick={() => toggleCheck(sem, g.id)}>{p.done && <Icone nome="check" tamanho={14} />}</button> : <span className="eg-ic"><Icone nome={p.done ? 'check' : iconeDe(g.label)} tamanho={18} /></span>}
              <button className="eg-ln-t eg-meta-t" onClick={() => setEd(g)} aria-label={`Editar ${g.label}`}><b>{g.label}</b>{g.kind === 'manual' ? <small>{p.done ? 'Feito' : 'Marque quando fizer'}</small> : <span className="eg-meta-b"><s><i style={{ width: `${Math.min(1, p.value / p.target) * 100}%` }} /></s></span>}</button>
              {g.kind === 'materia' && <span className="eg-dir"><b>{p.value}</b> <small>de {p.target} {g.unit === 'min' ? 'min' : p.target === 1 ? 'sessão' : 'sessões'}</small></span>}
            </div>
          );
        })}
      </div>
      <Botao variante="tonal" icone="plus" aoPressionar={() => setEd('nova')}>Nova meta</Botao>
      {goals.length > 0 && <p className="eg-corrido">Cada meta cumprida rende <b>+{fmtCompact(valor)} votos</b> na hora. A que ficar para trás dá {fmtCompact(Math.round(valor * GOAL_PENALTY))} a {j.rival.name} quando a semana fecha.</p>}
      {ed && <Editor g={ed === 'nova' ? null : ed} fechar={() => setEd(null)} />}
    </Secao>
  );
}

function Editor({ g, fechar }: { g: WeeklyGoal | null; fechar: () => void }) {
  const { addGoal, updateGoal, deleteGoal } = useStore(), ms = useMaterias();
  const [kind, setKind] = useState(g?.kind ?? 'materia'), [label, setLabel] = useState(g?.label ?? ''), [unit, setUnit] = useState(g?.unit ?? 'sessoes'), [alvo, setAlvo] = useState(String(g?.target ?? 3));
  const n = Math.round(+alvo), ok = label.trim() !== '' && (kind === 'manual' || n >= 1);
  const salvar = () => { const d = { kind, label: label.trim(), unit, target: kind === 'manual' ? 1 : n }; if (g) updateGoal(g.id, d); else addGoal(d); fechar(); };
  return (
    <Folha titulo={g ? 'Editar meta' : 'Nova meta da semana'} fechar={fechar}>
      <Segmentado rotulo="Tipo de meta" opcoes={[{ valor: 'materia', rotulo: 'Matéria' }, { valor: 'manual', rotulo: 'Item livre' }]} valor={kind} aoMudar={(x) => setKind(x as WeeklyGoal['kind'])} />
      <input className="eg-in" value={label} onChange={(e) => setLabel(e.target.value)} aria-label={kind === 'materia' ? 'Matéria' : 'O que fazer'} placeholder={kind === 'materia' ? 'Ex.: Cálculo' : 'Ex.: Fazer 20 questões'} list={kind === 'materia' ? 'mats-meta' : undefined} maxLength={60} />
      <datalist id="mats-meta">{ms.map((m) => <option key={m} value={m} />)}</datalist>
      {kind === 'materia' && <div className="eg-linha"><input className="eg-in" type="number" min={1} inputMode="numeric" value={alvo} onChange={(e) => setAlvo(e.target.value)} aria-label="Quantidade por semana" /><Segmentado rotulo="Unidade" opcoes={[{ valor: 'sessoes', rotulo: 'Sessões' }, { valor: 'min', rotulo: 'Minutos' }]} valor={unit} aoMudar={(x) => setUnit(x as WeeklyGoal['unit'])} /></div>}
      <Botao largo tamanho="grande" desativado={!ok} aoPressionar={salvar}>Salvar</Botao>
      {g && <Texto on={() => { deleteGoal(g.id); fechar(); }}>Excluir meta</Texto>}
    </Folha>
  );
}
