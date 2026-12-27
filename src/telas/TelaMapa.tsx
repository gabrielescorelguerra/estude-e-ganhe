import { useEffect, useMemo, useState } from 'react';
import { Abas, Botao, BotaoIcone, Icone } from '@geg-labs/react';
import { allocKey, fmtCompact, fmtInt, isMunicipio, parseAllocKey, pct, proximos, situar, ufOfPlace, type Base, type Situacao } from '../core';
import { loadMunGeo, loadMunVotes } from '../data/loader';
import { useStore } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { contornos, forma } from '../ui/geo';
import { Alvo, Barra, Forma, LinhaEstado, Mapa, PlacarBrasil, Secao, Texto, corDe, custo, type ModoMapa } from '../ui/pecas';

const LISTA_MIN = 5;

/** situação dos municípios de um estado, com os votos que foram levados para cada um */
function useMunicipios(j: Jogo, uf: string | null) {
  const [d, setD] = useState<{ uf: string; geo: { id: string; d: string }[]; base: Base[] } | null>(null), [erro, setErro] = useState(false);
  const { c, election } = j, nrs = election.rounds[c.round - 1].candidates;
  useEffect(() => {
    setD(null); setErro(false);
    if (!uf) return;
    let vivo = true;
    Promise.all([loadMunGeo(uf), loadMunVotes(election.path, uf)])
      .then(([g, l]) => vivo && setD({ uf, geo: contornos(g), base: l.map((m) => ({ id: m[0], nome: m[1], uf: false, of: m[c.round + 1] as number[], meu: 0, extra: nrs.map(() => 0) })) }))
      .catch(() => vivo && setErro(true));
    return () => { vivo = false; };
  }, [uf, election.path, c.round]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => {
    if (!d) return null;
    const mais = new Map<string, number[]>();
    for (const [k, n] of [...Object.entries(c.allocations), ...Object.entries(c.bonus), ...Object.entries(c.opposition)]) {
      const { place, nr } = parseAllocKey(k), i = nrs.indexOf(nr);
      if (!isMunicipio(place) || i < 0) continue;
      const e = mais.get(place) ?? nrs.map(() => 0);
      e[i] += n;
      mais.set(place, e);
    }
    return d.base.map((b) => situar({ ...b, extra: mais.get(b.id) ?? b.extra }, nrs, c.focusNr));
  }, [d, c, nrs]);
  return { geo: d?.geo, lista, erro };
}

/** cor e força de um município; só a disputa entre o jogador e o rival mais próximo importa aqui */
function MapaMunicipios({ j, uf, geo, lista, modo, sel, aoTocar }: { j: Jogo; uf: string; geo: { id: string; d: string }[]; lista: Situacao[]; modo: ModoMapa; sel: string | null; aoTocar: (id: string) => void }) {
  const [[a, b], [c, d]] = forma(uf)!.b, m = Math.max(c - a, d - b) * 1.08, por = useMemo(() => new Map(lista.map((s) => [s.id, s])), [lista]), max = Math.max(1, ...lista.map((s) => s.meus + s.deles));
  const t = m / 400;
  const areas = useMemo(() => geo.map((g) => {
    const s = por.get(g.id);
    if (!s) return <path key={g.id} d={g.d} fill="var(--geg-superficie-2)" />;
    const of = modo === 'oficial', est = modo === 'estudo', eu = of ? s.euOf : est ? s.meus : s.euOf + s.meus, rv = of ? s.rivalOf : est ? s.deles : s.rivalOf + s.deles, soma = eu + rv + (est ? 0 : s.outros) || 1;
    return <path key={g.id} data-mun={g.id} d={g.d} fill={eu + rv ? (eu > rv ? j.eu.color : j.cand(s.rivalNr).color) : 'transparent'} fillOpacity={est ? 0.3 + 0.7 * Math.sqrt((eu + rv) / max) : 0.34 + Math.min(0.62, (Math.abs(eu - rv) / soma) * 1.3)} stroke="var(--geg-superficie)" strokeWidth={t * 0.4}><title>{s.nome}</title></path>;
  }), [geo, por, modo, max, t, j.eu, j.election]); // eslint-disable-line react-hooks/exhaustive-deps
  const alvo = sel && geo.find((g) => g.id === sel);
  return (
    <svg className="eg-mapa" viewBox={`${(a + c - m) / 2} ${(b + d - m) / 2} ${m} ${m}`} role="group" aria-label={`Municípios de ${j.est(uf).nome}`} onClick={(e) => { const id = (e.target as Element).getAttribute('data-mun'); if (id) aoTocar(id); }}>
      <path d={forma(uf)!.d} fill="var(--geg-superficie-2)" />
      <g className="eg-muns">{areas}</g>
      {alvo && <path d={alvo.d} fill="none" stroke="var(--geg-texto)" strokeWidth={t * 2} pointerEvents="none" />}
    </svg>
  );
}

export function TelaMapa({ j, largo }: { j: Jogo; largo: boolean }) {
  const { setRoute, unplaceUf, toMunicipio } = useStore();
  const [modo, setModo] = useState<ModoMapa>('somado'), [sel, setSel] = useState<string | null>(null), [dentro, setDentro] = useState<string | null>(null), [mun, setMun] = useState<string | null>(null), [todos, setTodos] = useState(false);
  const { geo, lista: muns, erro } = useMunicipios(j, dentro);
  const { c } = j, s = sel ? j.est(sel) : null, perto = proximos(j.estados), virados = j.estados.filter((x) => x.virou), fora = j.estados.filter((x) => !x.uf);
  const m = mun && muns ? muns.find((x) => x.id === mun) : null, livres = dentro ? c.allocations[allocKey(dentro, c.focusNr)] ?? 0 : 0;
  const naRota = s ? j.roteiro.indexOf(s.id) : -1, x = m ?? s;
  const meusAqui = s ? Object.entries(c.allocations).reduce((t, [k, n]) => t + (ufOfPlace(parseAllocKey(k).place) === s.id ? n : 0), 0) : 0;
  const abrir = (u: string) => { setDentro(u); setMun(null); setSel(u); };
  const sair = () => { setDentro(null); setMun(null); };

  const detalhe = x && s && (
    <div className="eg-det">
      <header>{m ? <span className="eg-ic"><i style={{ background: corDe(j, m) }} /></span> : <Forma uf={s.id} tamanho={44} cor={corDe(j, s)} />}<h3>{x.nome}{m && <small> {s.nome}</small>}</h3><BotaoIcone icone="x" rotulo="Fechar" aoPressionar={() => (m ? setMun(null) : (setSel(null), sair()))} /></header>
      <Barra j={j} s={x} alta />
      <p className="eg-lados"><span>{j.eu.name} <b>{pct(x.pct)}</b></span><span>{j.cand(x.rivalNr).name} <b>{pct(x.rivalPct)}</b></span></p>
      <dl><div><dt>Oficial (TSE)</dt><dd>{fmtInt(x.euOf)} × {fmtInt(x.rivalOf)}</dd></div>{x.outros > 0 && <div><dt>Outros candidatos</dt><dd>{fmtInt(x.outros)}</dd></div>}<div><dt>Votos de estudo</dt><dd>{x.meus || x.deles ? `+${fmtInt(x.meus)} × +${fmtInt(x.deles)}` : 'Nenhum'}</dd></div></dl>
      {m ? (
        <>
          {livres > 0 && m.falta > 0
            ? <Botao largo aoPressionar={() => toMunicipio(c.id, s.id, m.id, m.falta)}>{livres >= m.falta ? `Virar com ${fmtCompact(m.falta)} votos do estado` : `Trazer ${fmtCompact(livres)} votos do estado`}</Botao>
            : <p className="eg-corrido">{m.falta > 0 ? `Faltam ${fmtCompact(m.falta)} votos. Ponha ${s.nome} na caravana e depois traga os votos para cá.` : `${j.eu.name} está na frente aqui.`}</p>}
          {livres > 0 && m.falta > 0 && <p className="eg-corrido">O total de {s.nome} não muda, só a cidade onde os votos ficam.</p>}
        </>
      ) : s.uf ? (
        <>
          {naRota >= 0 ? <p className="eg-obs"><Alvo /><span>É a parada {naRota + 1} da caravana. {s.falta > 0 && <>Vira com <b>{custo(j, s)}</b> de estudo.</>}</span></p> : <Botao largo aoPressionar={() => setRoute(c.id, j.acabou ? [s.id] : [...j.roteiro, s.id])}>Pôr na caravana · {custo(j, s)}</Botao>}
          <div className="eg-acoes">{!dentro && <Texto on={() => abrir(s.id)} seta>Ver municípios</Texto>}{meusAqui > 0 && <Texto on={() => unplaceUf(c.id, s.id)}>Tirar meus votos daqui</Texto>}</div>
        </>
      ) : null}
    </div>
  );
  const cidades = muns && [...muns].sort((p, q) => q.euOf + q.rivalOf + q.outros - p.euOf - p.rivalOf - p.outros);
  return (
    <div className="eg-pag eg-pag-mapa">
      <header className="eg-topo">{dentro && <BotaoIcone icone="chev" className="eg-volta" rotulo="Voltar ao Brasil" aoPressionar={sair} />}<h2>{dentro ? j.est(dentro).nome : 'Mapa'}</h2></header>
      <Abas abas={[{ valor: 'somado', rotulo: 'Com seus votos' }, { valor: 'oficial', rotulo: 'Oficial' }, { valor: 'estudo', rotulo: 'Só estudo' }]} valor={modo} aoMudar={(y) => setModo(y as ModoMapa)} rotulo="Votos mostrados" />
      <div className="eg-cols">
        <div className="eg-mapa-c"><PlacarBrasil j={j} modo={modo} />
          {dentro ? geo && muns ? <MapaMunicipios j={j} uf={dentro} geo={geo} lista={muns} modo={modo} sel={mun} aoTocar={(id) => setMun(id === mun ? null : id)} /> : <p className="eg-espera">{erro ? 'Não consegui abrir os municípios. Volte e tente de novo.' : 'Abrindo municípios…'}</p>
            : <Mapa j={j} modo={modo} sel={sel} aoTocar={(u) => setSel(u === sel ? null : u)} />}
          {!largo && detalhe && <div className="eg-folha">{detalhe}</div>}</div>
        <div>
          {largo && detalhe}
          {dentro ? cidades && <Secao t="Maiores municípios"><div className="eg-lista">{cidades.slice(0, 12).map((y) => (
            <button key={y.id} className="eg-ln eg-est" aria-pressed={y.id === mun} onClick={() => setMun(y.id)}><span className="eg-ic"><i style={{ background: corDe(j, y) }} /></span><span className="eg-ln-t"><b>{y.nome}</b><small>{y.falta ? `Faltam ${fmtCompact(y.falta)}` : `${j.eu.name} na frente`}</small></span><span className="eg-est-b"><Barra j={j} s={y} /><b>{pct(y.pct)}</b></span></button>))}</div></Secao>
          : (
            <>
              {perto.length > 0 && <Secao t="Mais perto de virar" fim={perto.length > LISTA_MIN && <Texto on={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver os ${perto.length}`}</Texto>}><div className="eg-lista">{perto.slice(0, todos ? 99 : LISTA_MIN).map((y) => <LinhaEstado key={y.id} j={j} s={y} sel={y.id === sel} alvo={y.id === j.alvo} aoTocar={() => setSel(y.id)} />)}</div></Secao>}
              {virados.length > 0 && <Secao t={`Virados por você: ${virados.length}`}><div className="eg-lista">{virados.map((y) => <LinhaEstado key={y.id} j={j} s={y} aoTocar={() => setSel(y.id)} />)}</div></Secao>}
              {fora.length > 0 && <Secao t="Fora dos estados"><div className="eg-lista">{fora.map((y) => <LinhaEstado key={y.id} j={j} s={y} aoTocar={() => setSel(y.id)} />)}</div></Secao>}
            </>
          )}
        </div>
      </div>
      <p className="eg-fonte"><Icone nome="info" tamanho={14} />{j.election.source.publisher}, {j.c.round}º turno de {j.election.year}. Listrado: votos de estudo, fictícios.</p>
    </div>
  );
}
