import { useState } from 'react';
import type { Election } from '../../core/types';
import { GOAL_PENALTY, addDays, fmtCompact, goalProgress, goalValue, norm, thisWeek, type WeeklyGoal } from '../../core';
import { useStore } from '../../state/store';
import type { Game } from '../../state/useGame';
import { Modal } from '../../ui/bits';

const range = (week: string) => {
  const f = (d: string) => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${f(week)} a ${f(addDays(week, 6))}`;
};

export function GoalsCard({ game }: { election: Election; game: Game }) {
  const { goals, goalChecks, sessions, toggleCheck } = useStore();
  const [editing, setEditing] = useState<WeeklyGoal | 'novo' | null>(null);
  const week = thisWeek();
  const c = game.campaign;
  const value = goalValue(c.rate, c.dailyGoalMin, goals.length);
  const done = goals.filter((g) => goalProgress(g, week, sessions, goalChecks).done).length;

  return (
    <section className="card goals">
      <div className="sect-title">
        <div>
          <h3>Metas da semana</h3>
          <span className="small muted">{range(week)}{goals.length > 0 && <> · {done} de {goals.length} cumpridas</>}</span>
        </div>
        <button className="btn ghost small" onClick={() => setEditing('novo')}>Adicionar meta</button>
      </div>

      {goals.length === 0 ? (
        <p className="small muted">
          Além das horas, crie metas para a semana: manter uma matéria em dia (o app marca sozinho pelas suas sessões) ou itens livres, como “fazer 20 questões”. Cada meta cumprida dá votos extras ao seu candidato.
        </p>
      ) : (
        <ul className="goal-list">
          {goals.map((g) => {
            const p = goalProgress(g, week, sessions, goalChecks);
            return (
              <li key={g.id} className={p.done ? 'done' : ''}>
                {g.kind === 'manual' ? (
                  <button className={`check${p.done ? ' on' : ''}`} role="checkbox" aria-checked={p.done} aria-label={`Marcar ${g.label}`} onClick={() => toggleCheck(week, g.id)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7" /></svg>
                  </button>
                ) : (
                  <span className={`check auto${p.done ? ' on' : ''}`} aria-hidden>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7" /></svg>
                  </span>
                )}
                <div className="goal-main">
                  <b>{g.label}</b>
                  {g.kind === 'materia' ? (
                    <>
                      <div className="bar"><i style={{ width: `${Math.min(100, (p.value / p.target) * 100)}%` }} /></div>
                      <span className="small muted num">{Math.floor(p.value)} de {p.target} {g.unit === 'min' ? 'min' : p.target === 1 ? 'sessão' : 'sessões'}</span>
                    </>
                  ) : <span className="small muted">{p.done ? 'Feito' : 'Marque quando fizer'}</span>}
                </div>
                <button className="link small" onClick={() => setEditing(g)}>editar</button>
              </li>
            );
          })}
        </ul>
      )}
      {goals.length > 0 && (
        <p className="small faint">
          Cada meta vale <b className="num study-text">+{fmtCompact(value)}</b> votos para você. Se a semana fechar sem cumprir, o adversário ganha {fmtCompact(Math.round(value * GOAL_PENALTY))}.
        </p>
      )}
      {editing && <GoalEditor goal={editing === 'novo' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function GoalEditor({ goal, onClose }: { goal: WeeklyGoal | null; onClose: () => void }) {
  const { addGoal, updateGoal, deleteGoal, labels } = useStore();
  const [kind, setKind] = useState<WeeklyGoal['kind']>(goal?.kind ?? 'materia');
  const [label, setLabel] = useState(goal?.label ?? '');
  const [unit, setUnit] = useState<WeeklyGoal['unit']>(goal?.unit ?? 'sessoes');
  const [target, setTarget] = useState(goal?.target ?? 3);
  const ok = label.trim().length > 0 && (kind === 'manual' || target >= 1);
  const suggestions = labels.filter((l) => norm(l) !== norm(label)).slice(0, 6);

  const save = () => {
    const data = { kind, label: label.trim(), unit, target: kind === 'manual' ? 1 : Math.max(1, Math.round(target)) };
    if (goal) updateGoal(goal.id, data); else addGoal(data);
    onClose();
  };

  return (
    <Modal title={goal ? 'Editar meta' : 'Nova meta da semana'} onClose={onClose}>
      <div className="seg" role="group" aria-label="Tipo de meta" style={{ justifySelf: 'start' }}>
        <button aria-pressed={kind === 'materia'} onClick={() => setKind('materia')}>Matéria em dia</button>
        <button aria-pressed={kind === 'manual'} onClick={() => setKind('manual')}>Item livre</button>
      </div>
      <p className="small muted">
        {kind === 'materia'
          ? 'O app conta sozinho as sessões cujo rótulo tem o nome da matéria (por exemplo, “Cálculo” vale para “Cálculo diferencial”).'
          : 'Um item que você marca à mão quando fizer, como “fazer 20 questões” ou “revisar o capítulo 3”. Zera toda semana.'}
      </p>
      <div className="field">
        <label htmlFor="g-label">{kind === 'materia' ? 'Matéria' : 'O que fazer'}</label>
        <input id="g-label" className="in" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === 'materia' ? 'Ex.: Cálculo' : 'Ex.: Fazer 20 questões'} autoFocus />
        {kind === 'materia' && suggestions.length > 0 && (
          <div className="label-chips" style={{ justifyContent: 'flex-start' }}>{suggestions.map((l) => <button key={l} onClick={() => setLabel(l)}>{l}</button>)}</div>
        )}
      </div>
      {kind === 'materia' && (
        <div className="field">
          <label htmlFor="g-target">Meta da semana</label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input id="g-target" className="in" type="number" min={1} value={target} onChange={(e) => setTarget(+e.target.value)} style={{ width: 100 }} />
            <div className="seg" role="group" aria-label="Unidade">
              <button aria-pressed={unit === 'sessoes'} onClick={() => setUnit('sessoes')}>sessões</button>
              <button aria-pressed={unit === 'min'} onClick={() => setUnit('min')}>minutos</button>
            </div>
          </div>
        </div>
      )}
      <div className="actions">
        {goal && <button className="btn ghost danger" onClick={() => { deleteGoal(goal.id); onClose(); }}>Excluir</button>}
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn" disabled={!ok} onClick={save}>Salvar</button>
      </div>
    </Modal>
  );
}
