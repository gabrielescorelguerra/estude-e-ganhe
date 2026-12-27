import { useEffect, useState, type ReactNode } from 'react';
import { Abas, Botao, BotaoIcone, Deslizante, Icone, Interruptor, Lateral, NavegacaoInferior, NotificacoesProvider, Passos, ProgressoOnda, Segmentado, useNotificacao, type DestinoNav } from '@geg-labs/react';
import { DIAS, DISTANCIA0, EU, HOJE, LIVRE, MATERIAS, META, PRAZO, RIVAL, TAXA, VISITADOS, comArtigo, curto, dur, int, pct, proximos, relogio, useJogo, type Jogo, type Materia } from './modelo';
import { Alvo, BarraLugar, Caminho, Dias, Enche, Forma, LinhaEstado, LinhaMateria, Mapa, Marca, Secao, Semana, Texto, type ModoMapa } from './pecas';

export type V = 'A' | 'B' | 'C' | 'D';
export type Larg = 'celular' | 'computador';
type Ir = (d: string) => void;
interface P { j: Jogo; larg: Larg; ir: Ir }

const situacao = (j: Jogo) => (j.falta === 0 ? 'Virou' : j.diaVirada <= PRAZO ? 'Em dia' : 'Abaixo do ideal');
const ritmo = (j: Jogo) => (j.diaVirada <= PRAZO ? `No seu ritmo, você vira no dia ${j.diaVirada}.` : `No seu ritmo, só vira no dia ${j.diaVirada}. Com ${j.minDia} min por dia, chega no prazo.`);
const minAlvo = (j: Jogo) => Math.ceil(j.est(j.alvo).falta / TAXA);

function HojeProg({ j }: { j: Jogo }) {
  return <span className="eg-prog"><s><i style={{ width: `${Math.min(100, (j.hojeMin / META) * 100)}%` }} /></s>{j.hojeMin} de {META} min</span>;
}
function Recuperar({ j }: { j: Jogo }) {
  const d = DIAS.at(-1)!, falta = META - d.min, feito = Math.max(0, j.hojeMin - META);
  if (feito >= falta) return <p className="eg-obs"><Icone nome="check" tamanho={15} /> Ontem recuperado: {RIVAL.nome} devolveu {int(d.deles)} votos.</p>;
  return <p className="eg-obs"><Icone nome="refresh" tamanho={15} /><span><b>Ontem faltaram {falta} min.</b> Estude {falta} min além da meta hoje e {RIVAL.nome} devolve {curto(d.deles)} votos.</span></p>;
}
function Alvos({ j, aoEscolher }: { j: Jogo; aoEscolher?: () => void }) {
  return (
    <div className="eg-alvos" role="radiogroup" aria-label="Para onde vão os votos">
      {proximos(j.estAntes ? j.estados : []).slice(0, 4).map((s) => (
        <button key={s.id} role="radio" aria-checked={j.alvo === s.id} onClick={() => { j.setAlvo(s.id); aoEscolher?.(); }}><Forma uf={s.id} tamanho={22} /><b>{s.nome}</b><small>{dur(s.falta / TAXA)}</small></button>
      ))}
    </div>
  );
}

/* ───────── Hoje ───────── */
function HojeA({ j, larg, ir }: P) {
  const [trocar, setTrocar] = useState(false), a = j.est(j.alvo);
  const lado = (
    <>
      <Secao t="Alvo" fim={<Texto on={() => setTrocar(!trocar)}>{trocar ? 'Fechar' : 'Trocar'}</Texto>}>
        {trocar ? <Alvos j={j} aoEscolher={() => setTrocar(false)} /> : <LinhaEstado s={a} aoTocar={() => ir('mapa')} />}
      </Secao>
      {larg === 'computador' && <Secao t="Mais perto de virar" fim={<Texto on={() => ir('mapa')} seta>Mapa</Texto>}><div className="eg-lista">{proximos(j.estados).filter((s) => s.id !== j.alvo).slice(0, 4).map((s) => <LinhaEstado key={s.id} s={s} aoTocar={() => j.setAlvo(s.id)} />)}</div></Secao>}
    </>
  );
  return (
    <div className="eg-pag">
      <header className="eg-topo"><h2>Dia {HOJE} de {PRAZO}</h2><Texto on={() => ir('campanha')} seta>Campanha</Texto></header>
      <div className="eg-placar">
        <p className="eg-grande"><b>{curto(j.falta)}</b> votos para virar</p>
        <Caminho j={j} />
        <p className="eg-lados"><span style={{ ['--c' as string]: EU.cor }}><i />{EU.nome} <b>+{curto(j.totalMeus)}</b></span><span style={{ ['--c' as string]: RIVAL.cor }}><i />{RIVAL.nome} <b>+{curto(j.totalDeles)}</b></span></p>
        <p className="eg-sit"><i data-s={situacao(j)} /><b>{situacao(j)}.</b> {ritmo(j)}</p>
      </div>
      <div className="eg-cols">
        <div>
          <Secao t="Estudar" fim={<HojeProg j={j} />}><div className="eg-lista">{j.materias.map((m) => <LinhaMateria key={m.n} m={m} aoComecar={() => j.comecar(m)} />)}</div></Secao>
          <Recuperar j={j} />
        </div>
        <div>{lado}</div>
      </div>
    </div>
  );
}

function HojeB({ j, larg, ir }: P) {
  const [mat, setMat] = useState(j.materias[0]), a = j.est(j.alvo);
  const caravana = [...VISITADOS.filter((u) => u !== j.alvo), j.alvo], prox = proximos(j.estados).filter((s) => s.id !== j.alvo).slice(0, 3);
  return (
    <div className="eg-caravana">
      <div className="eg-car-mapa">
        <header><h2>Hoje, {a.nome}</h2><p>{a.falta ? <><b>{dur(a.falta / TAXA)}</b> de estudo viram o estado</> : 'Estado virado'}</p></header>
        <Mapa j={j} caravana={caravana} aoTocar={(u) => (j.est(u).falta ? j.setAlvo(u) : ir('mapa'))} />
      </div>
      <div className="eg-car-pe">
        <BarraLugar s={a} alta />
        <p className="eg-lados"><span>{EU.nome} <b>{pct(a.pct)}</b></span><span>{RIVAL.nome} <b>{pct(1 - a.pct)}</b></span></p>
        <div className="eg-mats" role="radiogroup" aria-label="Matéria">{j.materias.map((m) => <button key={m.n} role="radio" aria-checked={m.n === mat.n} onClick={() => setMat(m)}><Icone nome={m.icone} tamanho={18} />{m.nome}</button>)}</div>
        <Botao tamanho="grande" largo icone="play" aoPressionar={() => j.comecar(mat)}>Estudar {mat.nome}</Botao>
        {larg === 'computador' && (
          <>
            <Secao t="Próximas paradas"><ol className="eg-roteiro">{prox.map((s) => <li key={s.id}><button onClick={() => j.setAlvo(s.id)}><b>{s.nome}</b><small>{dur(s.falta / TAXA)}</small></button></li>)}</ol></Secao>
            <Secao t="Hoje" fim={<HojeProg j={j} />}><Recuperar j={j} /></Secao>
          </>
        )}
      </div>
    </div>
  );
}

function bipe(f: number[], dura = 0.07) {
  try {
    const A = ((window as any).__a ??= new AudioContext()) as AudioContext;
    f.forEach((x, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = x; o.type = 'square'; g.gain.value = 0.025; o.connect(g).connect(A.destination); o.start(A.currentTime + i * dura); o.stop(A.currentTime + (i + 0.85) * dura); });
  } catch { /* sem áudio */ }
}
function Urna({ tela, teclado }: { tela: ReactNode; teclado: ReactNode }) {
  return <div className="eg-urna"><div className="eg-visor">{tela}</div><div className="eg-teclado">{teclado}</div></div>;
}
function HojeC({ j, larg, ir }: P) {
  const [d, setD] = useState(''), m: Materia | undefined = d.length === 2 ? (d === '00' ? LIVRE : j.materias.find((x) => x.n === d)) : undefined, a = j.est(j.alvo);
  const [erro, setErro] = useState(false);
  const digito = (n: string) => { bipe([880]); setErro(false); setD((x) => (x.length < 2 ? x + n : x)); };
  const confirma = () => { if (!m) { setErro(true); bipe([220]); return; } bipe([990, 1180, 990, 1180, 1320], 0.09); j.comecar(m); };
  return (
    <div className="eg-pag eg-pag-urna">
      <header className="eg-topo"><h2>Dia {HOJE} de {PRAZO}</h2><HojeProg j={j} /></header>
      <Secao t="Sua cola" fim={<Texto on={() => ir('campanha')} seta>Metas</Texto>}>
        <div className="eg-cola">{j.materias.map((x) => <button key={x.n} onClick={() => { bipe([880, 880]); setErro(false); setD(x.n); }} aria-label={`${x.n}, ${x.nome}`}><b>{x.n}</b>{x.nome}</button>)}</div>
      </Secao>
      <Urna
        tela={
          <>
            <div className="eg-vis-c">
              <small>Matéria</small>
              <div className="eg-digitos" aria-live="polite" aria-label={`Número ${d || 'vazio'}`}><b data-vez={d.length === 0 || undefined}>{d[0] ?? ''}</b><b data-vez={d.length === 1 || undefined}>{d[1] ?? ''}</b></div>
              <p className="eg-vis-nome">{m ? m.nome : erro ? 'Número sem matéria' : d.length === 2 ? 'Número sem matéria' : 'Digite o número'}</p>
              {m && m.de > 0 && <p className="eg-vis-s"><Semana m={m} /> {m.feito} de {m.de} {m.unidade}</p>}
            </div>
            <button className="eg-vis-alvo" onClick={() => ir('mapa')} aria-label={`Alvo: ${a.nome}. Trocar no mapa`}><Forma uf={a.id} tamanho={larg === 'celular' ? 70 : 110} cor={a.falta ? RIVAL.cor : EU.cor} /><small>{a.nome}</small><b>{dur(a.falta / TAXA)}</b></button>
            <p className="eg-vis-pe">{m ? <>Aperte <b>CONFIRMA</b> para começar ou <b>CORRIGE</b> para mudar.</> : <>Seus votos vão para {comArtigo(a.id)}.</>}</p>
          </>
        }
        teclado={
          <>
            <div className="eg-num">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n) => <button key={n} onClick={() => digito(n)}>{n}</button>)}</div>
            <div className="eg-tec"><button data-t="branco" onClick={() => { bipe([880]); setErro(false); setD('00'); }}>Livre</button><button data-t="corrige" onClick={() => { bipe([660]); setErro(false); setD(''); }}>Corrige</button><button data-t="confirma" onClick={confirma}>Confirma</button></div>
          </>
        }
      />
    </div>
  );
}

function HojeD({ j, ir }: P) {
  const [aberto, setAberto] = useState<'mat' | 'uf' | null>(null), [mat, setMat] = useState(j.materias[0]), a = j.est(j.alvo);
  return (
    <div className="eg-pag eg-pag-diario">
      <header className="eg-topo"><h2>Domingo, 27 de dezembro</h2></header>
      <p className="eg-frase">
        Estudar <button aria-expanded={aberto === 'mat'} onClick={() => setAberto(aberto === 'mat' ? null : 'mat')}>{mat.nome}</button> por <b>{dur(minAlvo(j))}</b> e virar <button aria-expanded={aberto === 'uf'} onClick={() => setAberto(aberto === 'uf' ? null : 'uf')}>{a.nome}</button>.
      </p>
      {aberto === 'mat' && <div className="eg-mats eg-mats-solto" role="radiogroup" aria-label="Matéria">{j.materias.map((m) => <button key={m.n} role="radio" aria-checked={m.n === mat.n} onClick={() => { setMat(m); setAberto(null); }}><Icone nome={m.icone} tamanho={18} />{m.nome}</button>)}</div>}
      {aberto === 'uf' && <Alvos j={j} aoEscolher={() => setAberto(null)} />}
      <div className="eg-frase-b"><Botao tamanho="grande" icone="play" aoPressionar={() => j.comecar(mat)}>Começar</Botao></div>
      <Secao t={`Dia ${HOJE} de ${PRAZO}`} fim={<Texto on={() => ir('campanha')} seta>Campanha</Texto>}>
        <Dias j={j} />
        <p className="eg-corrido">Você já trouxe <b style={{ color: 'var(--eu-t)' }}>{curto(j.totalMeus)}</b> de votos e {RIVAL.nome} ganhou <b style={{ color: 'var(--rival-t)' }}>{curto(j.totalDeles)}</b> nos dias em que a meta não fechou. Faltam <b>{curto(j.falta)}</b>. {ritmo(j)}</p>
      </Secao>
      <Recuperar j={j} />
      <Secao t="Boletins"><Boletins j={j} n={3} /></Secao>
    </div>
  );
}
function Boletins({ j, n }: { j: Jogo; n?: number }) {
  return <ul className="eg-bols">{j.boletins.slice(0, n).map((b, i) => <li key={i}><Icone nome={b.icone} tamanho={17} /><span><b>{b.mat}</b><small>{b.quando} · {b.destinos.map((u) => j.est(u).nome).join(' e ')}</small></span><span className="eg-dir"><b>{dur(b.min)}</b><small>+{curto(b.min * TAXA)}</small></span></li>)}</ul>;
}

/* ───────── Sessão ───────── */
function Sessao({ j, v }: { j: Jogo; v: V }) {
  const s = j.sessao!, a = j.est(j.alvo), de = j.estAntes(j.alvo).falta, p = Math.min(1, j.votos / de), virou = p >= 1, minutos = j.seg / 60;
  const linha = virou ? <><b>{a.nome} virou.</b> Os votos agora vão para {comArtigo(j.partes[1]?.uf ?? j.alvo)}.</> : <>Faltam <b>{dur((de - j.votos) / TAXA)}</b> para virar {comArtigo(j.alvo)}</>;
  const topo = <header className="eg-ses-topo"><span><Icone nome={s.mat.icone} tamanho={18} />{s.mat.nome}</span><button className="eg-proto" onClick={() => j.adiantar(25)}>+25 min (protótipo)</button></header>;
  const bot = <div className="eg-ses-b"><Botao variante="secundario" tamanho="grande" aoPressionar={j.pausar}>{j.rodando ? 'Pausar' : 'Retomar'}</Botao><Botao tamanho="grande" icone="check" aoPressionar={j.concluir}>Concluir</Botao></div>;
  if (v === 'C') return (
    <div className="eg-ses" data-v="C">{topo}
      <Urna tela={<><div className="eg-vis-c"><small>{j.rodando ? 'Estudando' : 'Em pausa'}</small><time className="eg-t">{relogio(j.seg)}</time><p className="eg-vis-nome">+{int(j.votos)} votos</p></div>
        <div className="eg-vis-alvo"><Enche uf={j.alvo} p={p} tamanho={96} rodando={j.rodando} /><small>{a.nome}</small><b>{pct(a.pct)}</b></div>
        <p className="eg-vis-pe">{linha}</p></>}
        teclado={<div className="eg-tec"><button data-t="branco" onClick={() => { bipe([660]); j.pausar(); }}>{j.rodando ? 'Pausa' : 'Retoma'}</button><button data-t="corrige" onClick={() => { bipe([440]); j.descartar(); }}>Descarta</button><button data-t="confirma" onClick={() => { bipe([990, 1180, 990, 1180, 1320], 0.09); j.concluir(); }}>Confirma</button></div>} />
    </div>
  );
  if (v === 'B') return (
    <div className="eg-ses" data-v="B">{topo}
      <div className="eg-ses-c"><Enche uf={j.alvo} p={p} tamanho="min(300px, 72cqw)" rodando={j.rodando} /><time className="eg-t">{relogio(j.seg)}</time><p>{linha}</p></div>{bot}
    </div>
  );
  if (v === 'D') return (
    <div className="eg-ses" data-v="D">{topo}
      <div className="eg-ses-c"><time className="eg-t">{relogio(j.seg)}</time><ProgressoOnda valor={p} rotulo={`Caminho para virar ${a.nome}`} /><p>{linha}</p></div>{bot}
    </div>
  );
  const fim = Math.max(META, minutos * 1.1, de / TAXA + 10), x = (m: number) => `${(m / fim) * 100}%`;
  return (
    <div className="eg-ses" data-v="A">{topo}
      <div className="eg-ses-c"><time className="eg-t">{relogio(j.seg)}</time><p className="eg-votos">+{int(j.votos)} votos</p>
        <div className="eg-regua"><span><i style={{ width: x(minutos) }} /></span>
          {[[de / TAXA, `${j.alvo} vira`], ...(META - j.hojeMin > 0 ? [[META - j.hojeMin, 'Meta do dia'] as const] : [])].map(([m, r]) => <em key={r} data-ok={minutos >= +m || undefined} style={{ left: x(+m) }}><small>{r}</small><b>{Math.ceil(+m)} min</b></em>)}
        </div>
        <p>{linha}</p></div>{bot}
    </div>
  );
}

/* ───────── Boletim da sessão ───────── */
function Boletim({ j, aoGuardar }: { j: Jogo; aoGuardar: () => void }) {
  const f = j.fim!, [trocar, setTrocar] = useState(false);
  return (
    <div className="eg-fim">
      <div className="eg-papel">
        <header><Marca tamanho={26} /><span><b>Boletim da sessão</b><small>27 dez 2026 · dia {HOJE}</small></span></header>
        <dl>
          <div><dt>Matéria</dt><dd><select className="eg-sel" aria-label="Matéria" value={f.mat.n} onChange={(e) => j.trocarMateria(e.target.value)}>{[...MATERIAS, LIVRE].map((m) => <option key={m.n} value={m.n}>{m.nome}</option>)}</select></dd></div>
          <div><dt>Tempo</dt><dd className="eg-ajuste"><BotaoIcone icone="chevd" rotulo="Menos 5 minutos" aoPressionar={() => j.ajustar(-5)} /><b>{dur(f.min)}</b><BotaoIcone icone="chevd" rotulo="Mais 5 minutos" aoPressionar={() => j.ajustar(5)} className="eg-cima" /></dd></div>
        </dl>
        <p className="eg-total"><b>{int(j.votos)}</b><span>votos para {EU.nome}</span></p>
        <ul>{j.partes.map((p) => { const a = j.estAntes(p.uf), d = j.est(p.uf); return (
          <li key={p.uf}><Forma uf={p.uf} tamanho={30} cor={d.pct > 0.5 ? EU.cor : RIVAL.cor} /><span><b>{d.nome}{d.falta === 0 && a.falta > 0 && <em>virou</em>}</b><BarraLugar s={d} /><small>{pct(a.pct)} → {pct(d.pct)}{d.falta > 0 && ` · faltam ${dur(d.falta / TAXA)}`}</small></span></li>); })}</ul>
        <Texto on={() => setTrocar(!trocar)}>{trocar ? 'Fechar' : 'Mandar para outro estado'}</Texto>
        {trocar && <Alvos j={{ ...j, estados: j.estAntes ? j.estados.map((s) => j.estAntes(s.id)) : [] } as Jogo} aoEscolher={() => setTrocar(false)} />}
        <footer>Votos de estudo são fictícios. Apuração oficial: TSE, 2º turno de 2014.</footer>
      </div>
      <div className="eg-ses-b"><Botao variante="fantasma" neutro tamanho="grande" aoPressionar={j.descartar}>Descartar</Botao><Botao tamanho="grande" aoPressionar={aoGuardar}>Guardar</Botao></div>
    </div>
  );
}

/* ───────── Mapa ───────── */
function TelaMapa({ j, larg }: P) {
  const [modo, setModo] = useState<ModoMapa>('somado'), [sel, setSel] = useState<string | null>(null);
  const s = sel ? j.est(sel) : null, lista = proximos(j.estados), virados = j.estados.filter((x) => x.virou);
  const detalhe = s && (
    <div className="eg-det">
      <header><Forma uf={s.id} tamanho={44} cor={s.pct > 0.5 ? EU.cor : RIVAL.cor} /><h3>{s.nome}</h3><BotaoIcone icone="x" rotulo="Fechar" aoPressionar={() => setSel(null)} /></header>
      <BarraLugar s={s} alta />
      <p className="eg-lados"><span>{EU.nome} <b>{pct(s.pct)}</b></span><span>{RIVAL.nome} <b>{pct(1 - s.pct)}</b></span></p>
      <dl><div><dt>Oficial (TSE)</dt><dd>{int(s.euOf)} × {int(s.rivalOf)}</dd></div><div><dt>Votos de estudo</dt><dd>+{int(s.meus)} × +{int(s.deles)}</dd></div></dl>
      {s.falta > 0 ? (j.alvo === s.id ? <p className="eg-obs"><Alvo /><span>É o alvo de hoje. Vira com <b>{dur(s.falta / TAXA)}</b> de estudo.</span></p> : <Botao largo aoPressionar={() => j.setAlvo(s.id)}>Definir como alvo · {dur(s.falta / TAXA)}</Botao>) : <p className="eg-obs"><Icone nome="check" tamanho={15} /> {EU.nome} está na frente aqui.</p>}
    </div>
  );
  return (
    <div className="eg-pag eg-pag-mapa">
      <header className="eg-topo"><h2>Mapa</h2></header>
      <Abas abas={[{ valor: 'somado', rotulo: 'Com seus votos' }, { valor: 'oficial', rotulo: 'Oficial' }, { valor: 'estudo', rotulo: 'Só estudo' }]} valor={modo} aoMudar={(x) => setModo(x as ModoMapa)} rotulo="Votos mostrados" />
      <div className="eg-cols">
        <div className="eg-mapa-c"><Mapa j={j} modo={modo} sel={sel} aoTocar={(u) => setSel(u === sel ? null : u)} />{larg === 'celular' && detalhe && <div className="eg-folha">{detalhe}</div>}</div>
        <div>
          {larg === 'computador' && detalhe}
          <Secao t="Mais perto de virar"><div className="eg-lista">{lista.slice(0, larg === 'celular' ? 5 : s ? 4 : 7).map((x) => <LinhaEstado key={x.id} s={x} sel={x.id === sel} alvo={x.id === j.alvo} aoTocar={() => setSel(x.id)} />)}</div></Secao>
          {virados.length > 0 && !(larg === 'computador' && s) && <Secao t={`Virados por você: ${virados.length}`}><div className="eg-lista">{virados.map((x) => <LinhaEstado key={x.id} s={x} aoTocar={() => setSel(x.id)} />)}</div></Secao>}
        </div>
      </div>
    </div>
  );
}

/* ───────── Campanha ───────── */
function Previsao({ j }: { j: Jogo }) {
  const W = 560, H = 190, fimDia = Math.max(PRAZO, Math.min(44, j.diaVirada)) + 1, x = (d: number) => 6 + (d / fimDia) * (W - 40), y = (n: number) => H - 26 - (n / DISTANCIA0) * (H - 52);
  let ac = 0; const pts = [[0, 0], ...DIAS.map((d) => [d.dia, (ac += d.meus - d.deles)])];
  const net = j.totalMeus - j.totalDeles, aqui = j.hojeMin || j.votos ? HOJE : HOJE - 1;
  if (aqui === HOJE) pts.push([HOJE, net]);
  const L = pts.map(([d, n]) => `${x(d).toFixed(1)} ${y(n).toFixed(1)}`).join('L');
  return (
    <svg className="eg-prev" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Saldo de votos por dia. ${ritmo(j)}`}>
      <path d={`M0 ${y(DISTANCIA0)}H${W}`} className="eg-pv-meta" /><text x="0" y={y(DISTANCIA0) - 7}>Virada: {curto(DISTANCIA0)}</text>
      <path d={`M${x(PRAZO)} ${y(DISTANCIA0)}V${H - 24}`} className="eg-pv-prazo" /><path d={`M${x(0)} ${y(0)}L${x(PRAZO)} ${y(DISTANCIA0)}`} className="eg-pv-ideal" />
      <path d={`M${x(0)} ${y(0)}L${L}L${x(aqui)} ${y(0)}Z`} fill="var(--geg-primaria)" opacity=".1" /><path d={`M${L}`} className="eg-pv-l" />
      <path d={`M${x(aqui)} ${y(net)}L${x(j.diaVirada)} ${y(DISTANCIA0)}`} className="eg-pv-l eg-pv-p" />
      <circle cx={x(aqui)} cy={y(net)} r="4.5" fill="var(--geg-primaria)" /><circle cx={x(j.diaVirada)} cy={y(DISTANCIA0)} r="4.5" className="eg-pv-o" />
      <text x={x(aqui)} y={H - 6} textAnchor="middle" data-f="">hoje</text><text x={x(PRAZO)} y={H - 6} textAnchor="middle">prazo, dia {PRAZO}</text>
      <text x={Math.min(W, x(j.diaVirada) + 14)} y={y(DISTANCIA0) + 20} textAnchor="end" data-f="">dia {j.diaVirada}</text>
    </svg>
  );
}
function Campanha({ j, larg, ir }: P) {
  const [aba, setAba] = useState('dias'), [feito, setFeito] = useState(false);
  return (
    <div className="eg-pag">
      <header className="eg-topo"><h2>Campanha</h2><Texto on={() => ir('nova')}>Nova campanha</Texto></header>
      <Abas abas={[{ valor: 'dias', rotulo: 'Dias' }, { valor: 'metas', rotulo: 'Metas' }, { valor: 'boletins', rotulo: 'Boletins' }]} valor={aba} aoMudar={setAba} rotulo="Partes da campanha" />
      {aba === 'dias' && (
        <div className="eg-cols eg-cols-ig">
          <Secao t="Previsão"><p className="eg-grande"><b>Dia {j.diaVirada}</b> no ritmo de hoje</p><Previsao j={j} />
            <p className="eg-corrido">{j.diaVirada > PRAZO ? <>O prazo é o dia {PRAZO}. Para chegar, estude <b>{j.minDia} min por dia</b> em vez de {META}, ou adie {j.diaVirada - PRAZO} dias.</> : <>O prazo é o dia {PRAZO}: você chega antes.</>}</p></Secao>
          <Secao t="Dia a dia"><Dias j={j} alto />
            <ul className="eg-noticias">
              <li style={{ ['--c' as string]: RIVAL.cor }}><b>Ontem faltaram 45 min</b><small>{RIVAL.nome} ganhou 29.250 votos. Ainda dá para recuperar hoje.</small></li>
              <li style={{ ['--c' as string]: RIVAL.cor }}><b>Reação em Minas Gerais</b><small>Você investiu muito lá e a adversária respondeu com 15.800 votos. Dia 6.</small></li>
              <li style={{ ['--c' as string]: 'var(--geg-texto-2)' }}><b>Folga da semana</b><small>Dia 5 sem estudo e sem perda.</small></li>
            </ul></Secao>
        </div>
      )}
      {aba === 'metas' && (
        <Secao t="Esta semana" fim="Fecha hoje">
          <div className="eg-lista">
            {j.materias.map((m) => { const p = Math.min(1, m.feito / m.de); return (
              <div className="eg-ln eg-meta" key={m.n}><span className="eg-ic"><Icone nome={p >= 1 ? 'check' : m.icone} tamanho={18} /></span><span className="eg-ln-t"><b>{m.nome}</b><span className="eg-meta-b"><s><i style={{ width: `${p * 100}%` }} /></s></span></span><span className="eg-dir"><b>{m.feito}</b> <small>de {m.de} {m.unidade}</small></span></div>); })}
            <button className="eg-ln eg-meta" aria-pressed={feito} onClick={() => setFeito(!feito)}><span className="eg-ic eg-bol" data-ok={feito || undefined}>{feito && <Icone nome="check" tamanho={14} />}</span><span className="eg-ln-t"><b>Entregar o relatório de Física</b><small>Livre</small></span></button>
          </div>
          <p className="eg-corrido">Cada meta cumprida rende <b>+49 mil votos</b> na hora. A que ficar para trás dá metade disso a {RIVAL.nome} quando a semana fecha.</p>
        </Secao>
      )}
      {aba === 'boletins' && <Secao t="Sessões" fim={<Texto on={j.registrar}>Registrar tempo</Texto>}><Boletins j={j} /></Secao>}
      {larg === 'celular' && <span />}
    </div>
  );
}

/* ───────── Nova campanha: três passos ───────── */
const ELEICOES = [['2022', 'Lula × Bolsonaro', 2139645], ['2018', 'Bolsonaro × Haddad', 10756941], ['2014', 'Dilma × Aécio', 3459963], ['2010', 'Dilma × Serra', 12041141]] as const;
function Nova({ voltar }: { voltar: () => void }) {
  const [p, setP] = useState(0), [e, setE] = useState(2), [lado, setLado] = useState(1), [dias, setDias] = useState(30), [min, setMin] = useState(90), [mais, setMais] = useState(false), [op, setOp] = useState([true, true, true]);
  const nomes = ELEICOES[e][1].split(' × '), falta = ELEICOES[e][2] , taxa = Math.ceil(falta / (dias * min) / 50) * 50;
  return (
    <div className="eg-pag eg-nova">
      <header className="eg-topo"><BotaoIcone icone="chev" className="eg-volta" rotulo="Voltar" aoPressionar={() => (p ? setP(p - 1) : voltar())} /><h2>{['Qual eleição?', 'De que lado?', 'Em quanto tempo?'][p]}</h2></header>
      <Passos passos={['Eleição', 'Lado', 'Ritmo']} atual={p} />
      {p === 0 && <div className="eg-lista">{ELEICOES.map(([a, t, d], i) => <button key={a} className="eg-ln eg-op" aria-pressed={e === i} onClick={() => { setE(i); setP(1); }}><b className="eg-ano">{a}</b><span className="eg-ln-t"><b>{t}</b><small>Diferença de {curto(d)}</small></span><Icone nome="chev" tamanho={16} /></button>)}</div>}
      {p === 1 && <div className="eg-lista">{nomes.map((n, i) => <button key={n} className="eg-ln eg-op" aria-pressed={lado === i} onClick={() => { setLado(i); setP(2); }}><span className="eg-ln-t"><b>{n}</b><small>{i ? 'Perdeu no 2º turno: seu estudo vira o jogo' : 'Venceu: seu estudo aumenta a vantagem'}</small></span><Icone nome="chev" tamanho={16} /></button>)}</div>}
      {p === 2 && (
        <>
          <p className="eg-frase eg-frase-m">Estudando <b>{dur(min)}</b> por dia, {nomes[lado]} {lado ? 'vira' : 'dobra a folga'} em <b>{dias} dias</b>.</p>
          <Deslizante rotulo="Por dia" valor={min} min={15} max={240} passo={15} aoMudar={setMin} formatar={(x) => dur(x)} />
          <Deslizante rotulo="Prazo" valor={dias} min={7} max={120} aoMudar={setDias} formatar={(x) => `${x} dias`} />
          <p className="eg-corrido">Cada minuto vale <b>{int(taxa)} votos</b>. Dá para mudar depois.</p>
          <Texto on={() => setMais(!mais)}>{mais ? 'Menos opções' : 'Mais opções'}</Texto>
          {mais && [['Oposição ativa', 'Meta não cumprida dá votos ao adversário'], ['Adversário reage', 'Responde onde você investe mais'], ['Eventos', 'Debate, apoio, boato']].map(([t, d], i) => <Interruptor key={t} rotulo={t} descricao={d} ligado={op[i]} aoMudar={(x) => setOp(op.map((o, k) => (k === i ? x : o)))} />)}
          <Botao tamanho="grande" largo aoPressionar={voltar}>Começar campanha</Botao>
        </>
      )}
    </div>
  );
}

function Ajustes({ ir }: { ir: Ir }) {
  const [o, setO] = useState<Record<string, boolean>>({ 'Oposição ativa': true, 'Lembrete às 19h': true, 'Som do teclado': true, 'Tela sempre acesa': true });
  const S = (t: string, d?: string) => <Interruptor key={t} rotulo={t} descricao={d} ligado={!!o[t]} aoMudar={(x) => setO({ ...o, [t]: x })} />;
  return (
    <div className="eg-pag"><header className="eg-topo"><h2>Ajustes</h2></header>
      <Secao t="Sessão">{S('Pomodoro', '25 min de foco, 5 de pausa')}{S('Tela sempre acesa')}{S('Música calma')}{S('Som do teclado')}</Secao>
      <Secao t="Campanha" fim={<Texto on={() => ir('nova')}>Nova campanha</Texto>}>{S('Oposição ativa', 'Meta não cumprida dá votos ao adversário')}{S('Lembrete às 19h')}</Secao>
    </div>
  );
}

/* ───────── Aparelho ───────── */
const NAV: DestinoNav[] = [{ valor: 'hoje', rotulo: 'Hoje', icone: 'home' }, { valor: 'mapa', rotulo: 'Mapa', icone: 'globe' }, { valor: 'campanha', rotulo: 'Campanha', icone: 'chart' }, { valor: 'ajustes', rotulo: 'Ajustes', icone: 'gear' }];
function Dentro({ hoje, sessao, larg }: { hoje: V; sessao: V; larg: Larg }) {
  const j = useJogo(), [d, setD] = useState('hoje'), { mostrar } = useNotificacao();
  const H = { A: HojeA, B: HojeB, C: HojeC, D: HojeD }[hoje];
  useEffect(() => { setD('hoje'); }, [hoje]);
  const guardar = () => { const n = j.votos, desfaz = j.guardar(); setD('hoje'); mostrar({ texto: `+${int(n)} votos guardados`, acao: { rotulo: 'Desfazer', aoPressionar: desfaz } }); };
  const p = { j, larg, ir: setD }, foco = j.sessao || j.fim || d === 'nova';
  return (
    <div className="eg-ap" data-larg={larg} data-foco={foco ? '' : undefined} style={{ ['--eu' as string]: EU.cor, ['--rival' as string]: RIVAL.cor }}>
      {!foco && larg === 'computador' && <Lateral itens={NAV} valor={d} aoMudar={setD} marca={<Marca />} nome="Estude e Ganhe" />}
      <main className="eg-rola" key={j.sessao ? 's' : j.fim ? 'f' : d}>
        {j.sessao ? <Sessao j={j} v={sessao} /> : j.fim ? <Boletim j={j} aoGuardar={guardar} /> : d === 'hoje' ? <H {...p} /> : d === 'mapa' ? <TelaMapa {...p} /> : d === 'campanha' ? <Campanha {...p} /> : d === 'nova' ? <Nova voltar={() => setD('campanha')} /> : <Ajustes ir={setD} />}
      </main>
      {!foco && larg === 'celular' && <NavegacaoInferior itens={NAV} valor={d} aoMudar={setD} />}
    </div>
  );
}
export const Aparelho = (p: { hoje: V; sessao: V; larg: Larg }) => <NotificacoesProvider><Dentro {...p} /></NotificacoesProvider>;
export { Segmentado };
