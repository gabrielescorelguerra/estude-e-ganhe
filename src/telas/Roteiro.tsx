import { useState } from 'react';
import { Botao, BotaoIcone } from '@geg-labs/react';
import { dur, fmtCompact, pct, proximos } from '../core';
import { useStore, useUi } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { Forma, Mapa, corDe, custo } from '../ui/pecas';
import { EscolherEstado } from './partes';

const NORDESTE = ['AL', 'SE', 'PB', 'RN', 'PI', 'PE', 'CE', 'BA', 'MA'];

export function Roteiro({ j }: { j: Jogo }) {
  const ir = useUi((u) => u.ir), setRoute = useStore((s) => s.setRoute), [r, setR] = useState(j.acabou ? [] : j.roteiro);
  const perto = proximos(j.estados), votos = r.reduce((t, u) => t + j.est(u).falta, 0), reforcos = r.filter((u) => !j.est(u).falta).length, resta = Math.max(0, j.falta - votos);
  const tocar = (u: string) => setR(r.includes(u) ? r.filter((x) => x !== u) : [...r, u]);
  const prontos = ([
    ['Mais rápidos', perto.slice(0, 3)],
    ['Mais votos', [...perto].sort((a, b) => b.euOf + b.rivalOf - a.euOf - a.rivalOf).slice(0, 3)],
    ['Nordeste', perto.filter((s) => NORDESTE.includes(s.id)).slice(0, 5)],
  ] as const).filter(([, l]) => l.length).map(([t, l]) => [t, l.map((s) => s.id)] as const);
  return (
    <div className="eg-pag eg-rot">
      <header className="eg-topo"><BotaoIcone icone="chev" className="eg-volta" rotulo="Voltar" aoPressionar={() => ir('hoje')} /><h2>Monte a caravana</h2></header>
      <div className="eg-cols">
        <div>
          <p className="eg-dica">Toque em qualquer estado, na ordem que quiser. Toque de novo para tirar.</p>
          <Mapa j={j} caravana={r} aoTocar={tocar} />
        </div>
        <div>
          <div className="eg-prontos">{prontos.length > 0 && <small>Roteiros prontos</small>}{prontos.map(([t, l]) => <button key={t} aria-pressed={l.join() === r.join()} onClick={() => setR(l)}>{t}</button>)}<EscolherEstado j={j} rotulo="Escolher na lista" fora={r} aoEscolher={tocar} /></div>
          <ol className="eg-paradas">{r.map((u, i) => { const s = j.est(u); return (
            <li key={u}><i>{i + 1}</i><Forma uf={u} tamanho={26} cor={corDe(j, s)} /><span><b>{s.nome}</b><small>{j.eu.name} {pct(s.pct)}</small></span><b className="eg-dir">{custo(j, s)}</b>
              <BotaoIcone icone="chevd" className="eg-cima" rotulo={`Subir ${s.nome}`} desativado={!i} aoPressionar={() => setR([...r.slice(0, i - 1), u, r[i - 1], ...r.slice(i + 1)])} /><BotaoIcone icone="x" rotulo={`Tirar ${s.nome}`} aoPressionar={() => tocar(u)} /></li>); })}</ol>
        </div>
      </div>
      <footer className="eg-rot-pe"><p>{r.length ? <><b>{r.length} {r.length > 1 ? 'paradas' : 'parada'}{votos > 0 && <>, {dur(votos / j.taxa)}</>}{reforcos > 0 && ` + ${reforcos} ${reforcos > 1 ? 'sessões' : 'sessão'}`}.</b> {resta ? <>Depois delas, faltam {fmtCompact(resta)} votos no Brasil.</> : <>Com elas, {j.eu.name} chega ao objetivo.</>}</> : 'Escolha pelo menos um estado.'}</p><Botao tamanho="grande" desativado={!r.length} aoPressionar={() => { setRoute(j.c.id, r); ir('hoje'); }}>Usar roteiro</Botao></footer>
    </div>
  );
}
