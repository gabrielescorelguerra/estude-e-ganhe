/* Telas da rodada 2: Caravana e Urna. */
import { useEffect, useState, type ReactNode } from 'react';
import { Abas, Botao, BotaoIcone, Deslizante, Icone, Interruptor, Lateral, NavegacaoInferior, NotificacoesProvider, Passos, Segmentado, useNotificacao, type DestinoNav } from '@geg-labs/react';
import { DIAS, DISTANCIA0, EU, HOJE, LIVRE, MATERIAS, META, NORDESTE, PRAZO, RITMOS, RIVAL, TAXA, LUGARES, andamento, comArtigo, custo, curto, dur, int, pct, proximos, relogio, useJogo, type Jogo, type Materia, type Ritmo } from './modelo';
import { Alvo, BarraLugar, Dias, Enche, Forma, LinhaEstado, Mapa, Marca, PlacarBrasil, Secao, Semana, Texto, type ModoMapa } from './pecas';
import { som } from './som';
import { Zen } from './zen';

export type Inicio = 'caravana' | 'urna';
export type Fecho = 'boletim' | 'urna';
export type Larg = 'celular' | 'computador';
type Ir = (d: string) => void;
interface P { j: Jogo; larg: Larg; ir: Ir }
const RITMO_OP = [{ valor: 'livre', rotulo: 'Livre' }, { valor: '25', rotulo: '25/5' }, { valor: '50', rotulo: '50/10' }];

const ritmo = (j: Jogo) => (j.diaVirada <= PRAZO ? `No seu ritmo, você vira no dia ${j.diaVirada}.` : `No seu ritmo, só vira no dia ${j.diaVirada}. Com ${j.minDia} min por dia, chega no prazo.`);

function HojeProg({ j }: { j: Jogo }) {
  return <span className="eg-prog"><s><i style={{ width: `${Math.min(100, (j.hojeMin / META) * 100)}%` }} /></s>{j.hojeMin} de {META} min</span>;
}
function Recuperar({ j }: { j: Jogo }) {
  const d = DIAS.at(-1)!, falta = META - d.min, feito = Math.max(0, j.hojeMin - META);
  if (feito >= falta) return <p className="eg-obs"><Icone nome="check" tamanho={15} /> Ontem recuperado: {RIVAL.nome} devolveu {int(d.deles)} votos.</p>;
  return <p className="eg-obs"><Icone nome="refresh" tamanho={15} /><span><b>Ontem faltaram {falta} min.</b> Estude {falta} min além da meta hoje e {RIVAL.nome} devolve {curto(d.deles)} votos.</span></p>;
}
const ORDEM = LUGARES.filter((l) => l.uf).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
function EscolherEstado({ rotulo, fora, aoEscolher }: { rotulo: string; fora: string[]; aoEscolher: (uf: string) => void }) {
  return <span className="eg-outro"><Icone nome="plus" tamanho={15} />{rotulo}<select aria-label={rotulo} value="" onChange={(e) => aoEscolher(e.target.value)}><option value="" disabled>{rotulo}</option>{ORDEM.filter((l) => !fora.includes(l.id)).map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></span>;
}
function Alvos({ j, aoEscolher }: { j: Jogo; aoEscolher?: () => void }) {
  return (
    <div className="eg-alvos" role="radiogroup" aria-label="Para onde vão os votos">
      {[...j.roteiro, ...proximos(j.estados).map((s) => s.id).filter((u) => !j.roteiro.includes(u))].slice(0, 4).map((u) => j.estados.find((s) => s.id === u)!).map((s) => (
        <button key={s.id} role="radio" aria-checked={j.alvo === s.id} onClick={() => { j.setAlvo(s.id); aoEscolher?.(); }}><Forma uf={s.id} tamanho={22} /><b>{s.nome}</b><small>{custo(s)}</small></button>
      ))}
      <EscolherEstado rotulo="Outro estado" fora={[]} aoEscolher={(u) => { j.setAlvo(u); aoEscolher?.(); }} />
    </div>
  );
}

/* ───────── Folha: opções da sessão ───────── */
function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && fechar(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  return <div className="eg-veu" onClick={fechar}><div className="eg-sobe" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}><header><h3>{titulo}</h3><BotaoIcone icone="x" rotulo="Fechar" aoPressionar={fechar} /></header>{children}</div></div>;
}
function Mats({ j, mat, aoMudar }: { j: Jogo; mat: Materia; aoMudar: (m: Materia) => void }) {
  return <div className="eg-mats" role="radiogroup" aria-label="Matéria">{j.materias.map((m) => <button key={m.n} role="radio" aria-checked={m.n === mat.n} onClick={() => aoMudar(m)}><Icone nome={m.icone} tamanho={18} />{m.nome}</button>)}</div>;
}
function OpcoesSessao({ j }: { j: Jogo }) {
  return (
    <>
      <div className="eg-campo"><span><b>Pomodoro</b><small>{j.ritmo === 'livre' ? 'Relógio corrido, sem pausa' : `${RITMOS[j.ritmo].foco} min de foco, ${RITMOS[j.ritmo].pausa} de pausa. A pausa não vira voto.`}</small></span><Segmentado rotulo="Pomodoro" opcoes={RITMO_OP} valor={j.ritmo} aoMudar={(x) => j.setRitmo(x as Ritmo)} /></div>
      <Interruptor rotulo="Começar no modo zen" descricao="Tela cheia com foto ou cena e som calmo" ligado={j.zenAuto} aoMudar={j.setZenAuto} />
    </>
  );
}
function ComoFunciona({ fechar }: { fechar: () => void }) {
  return (
    <Folha titulo="Como funciona a caravana" fechar={fechar}>
      <ol className="eg-como">
        <li><b>Monte o roteiro</b><span>Toque em qualquer estado, na ordem que quiser. Ou use um roteiro pronto.</span></li>
        <li><b>Estude</b><span>Cada minuto vale {int(TAXA)} votos no estado da parada 1.</span></li>
        <li><b>O estado vira, a caravana anda</b><span>O que sobrar já cai na próxima parada. Onde {EU.nome} já vence, a parada dura uma sessão e aumenta a vantagem.</span></li>
      </ol>
      <p className="eg-corrido">Os estados somam para o total do Brasil. É o total que decide a eleição.</p>
      <Botao largo tamanho="grande" aoPressionar={fechar}>Entendi</Botao>
    </Folha>
  );
}

/* ───────── Hoje: Caravana ───────── */
function HojeCaravana({ j, larg, ir }: P) {
  const [mat, setMat] = useState(j.materias[0]), [folha, setFolha] = useState<'opcoes' | 'como' | null>(null), a = j.est(j.alvo), n = j.roteiro.length;
  return (
    <div className="eg-caravana">
      <div className="eg-car-mapa">
        <PlacarBrasil j={j} />
        <Mapa j={j} caravana={j.roteiro} aoTocar={() => ir('roteiro')} />
        <button className="eg-como-b" onClick={() => setFolha('como')}>Como funciona</button>
      </div>
      <div className="eg-car-pe">
        <div className="eg-agora"><Forma uf={a.id} tamanho={46} cor={a.pct > 0.5 ? EU.cor : RIVAL.cor} /><span><small>{j.acabou ? 'Roteiro concluído' : `Parada 1 de ${n}`}</small><b>{a.nome}</b><small>{EU.nome} {pct(a.pct)} · {a.falta ? <>vira com <b>{custo(a)}</b></> : 'já está na frente'}</small></span></div>
        <BarraLugar s={a} />
        {j.acabou && <Botao tamanho="grande" largo aoPressionar={() => ir('roteiro')}>Escolher próximos estados</Botao>}
        <Botao tamanho="grande" largo variante={j.acabou ? 'secundario' : 'primario'} icone="play" aoPressionar={() => j.comecar(mat)}>Estudar {mat.nome}</Botao>
        <button className="eg-resumo" onClick={() => setFolha('opcoes')}>{RITMOS[j.ritmo].nome}{j.zenAuto && ' · modo zen'}<span>Trocar matéria ou ritmo</span></button>
        {!j.acabou && <div className="eg-seq" aria-label="Próximas paradas">
          {j.roteiro.slice(1, larg === 'celular' ? 3 : 6).map((u, i) => <span key={u}><i>{i + 2}</i><b>{j.est(u).nome}</b><small>{custo(j.est(u))}</small></span>)}
          <Botao variante="tonal" tamanho="pequeno" aoPressionar={() => ir('roteiro')}>Editar roteiro</Botao>
        </div>}
        {larg === 'computador' && <Secao t={`Dia ${HOJE} de ${PRAZO}`} fim={<HojeProg j={j} />}><Recuperar j={j} /></Secao>}
      </div>
      {folha === 'opcoes' && <Folha titulo="Sua sessão" fechar={() => setFolha(null)}><Mats j={j} mat={mat} aoMudar={setMat} /><OpcoesSessao j={j} /><Botao tamanho="grande" largo icone="play" aoPressionar={() => j.comecar(mat)}>Estudar {mat.nome}</Botao></Folha>}
      {folha === 'como' && <ComoFunciona fechar={() => setFolha(null)} />}
    </div>
  );
}

/* ───────── Montar o roteiro ───────── */
function Roteiro({ j, larg, ir }: P) {
  const [r, setR] = useState(j.acabou ? [] : j.roteiro);
  const perto = proximos(j.estados), min = r.reduce((t, u) => t + j.est(u).falta, 0) / TAXA, reforcos = r.filter((u) => !j.est(u).falta).length, resta = Math.max(0, j.falta - min * TAXA);
  const tocar = (u: string) => setR(r.includes(u) ? r.filter((x) => x !== u) : [...r, u]);
  const prontos: [string, string[]][] = [
    ['Mais rápidos', perto.slice(0, 3).map((s) => s.id)],
    ['Mais votos', [...perto].sort((a, b) => b.euOf + b.rivalOf - a.euOf - a.rivalOf).slice(0, 3).map((s) => s.id)],
    ['Nordeste', NORDESTE.filter((u) => j.est(u).falta).sort((a, b) => j.est(a).falta - j.est(b).falta).slice(0, 5)],
  ];
  return (
    <div className="eg-pag eg-rot">
      <header className="eg-topo"><BotaoIcone icone="chev" className="eg-volta" rotulo="Voltar" aoPressionar={() => ir('hoje')} /><h2>Monte a caravana</h2></header>
      <div className="eg-cols">
        <div>
          <p className="eg-dica">Toque em qualquer estado, na ordem que quiser. Toque de novo para tirar.</p>
          <Mapa j={j} caravana={r} aoTocar={tocar} />
        </div>
        <div>
          <div className="eg-prontos"><small>Roteiros prontos</small>{prontos.map(([t, l]) => <button key={t} aria-pressed={l.join() === r.join()} onClick={() => setR(l)}>{t}</button>)}<EscolherEstado rotulo="Escolher na lista" fora={r} aoEscolher={tocar} /></div>
          <ol className="eg-paradas">{r.map((u, i) => { const s = j.est(u); return (
            <li key={u}><i>{i + 1}</i><Forma uf={u} tamanho={26} cor={s.pct > 0.5 ? EU.cor : RIVAL.cor} /><span><b>{s.nome}</b><small>{EU.nome} {pct(s.pct)}</small></span><b className="eg-dir">{custo(s)}</b>
              <BotaoIcone icone="chevd" className="eg-cima" rotulo={`Subir ${s.nome}`} desativado={!i} aoPressionar={() => setR([...r.slice(0, i - 1), u, r[i - 1], ...r.slice(i + 1)])} /><BotaoIcone icone="x" rotulo={`Tirar ${s.nome}`} aoPressionar={() => tocar(u)} /></li>); })}</ol>
        </div>
      </div>
      <footer className="eg-rot-pe" data-larg={larg}><p>{r.length ? <><b>{r.length} {r.length > 1 ? 'paradas' : 'parada'}{min > 0 && <>, {dur(min)}</>}{reforcos > 0 && ` + ${reforcos} ${reforcos > 1 ? 'sessões' : 'sessão'}`}.</b> {resta ? <>Depois delas, faltam {curto(resta)} votos no Brasil.</> : <>Com elas, {EU.nome} vira o Brasil.</>}</> : 'Escolha pelo menos um estado.'}</p><Botao tamanho="grande" desativado={!r.length} aoPressionar={() => { j.setRoteiro(r); ir('hoje'); }}>Usar roteiro</Botao></footer>
    </div>
  );
}

/* ───────── Urna ───────── */
function Urna({ tela, teclado }: { tela: ReactNode; teclado: ReactNode }) {
  return <div className="eg-urna"><div className="eg-visor">{tela}</div><div className="eg-teclado">{teclado}</div></div>;
}
const Numeros = ({ on }: { on: (n: string) => void }) => <div className="eg-num">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n) => <button key={n} onClick={() => { som.tecla(); on(n); }}>{n}</button>)}</div>;
function Teclas({ branco, corrige, confirma }: { branco: [string, () => void]; corrige: [string, () => void]; confirma: () => void }) {
  return <div className="eg-tec"><button data-t="branco" onClick={() => { som.tecla(); branco[1](); }}>{branco[0]}</button><button data-t="corrige" onClick={() => { som.tecla(); corrige[1](); }}>{corrige[0]}</button><button data-t="confirma" onClick={confirma}>Confirma</button></div>;
}
function HojeUrna({ j, larg, ir }: P) {
  const [d, setD] = useState(''), [folha, setFolha] = useState(false), m: Materia | undefined = d.length === 2 ? (d === '00' ? LIVRE : j.materias.find((x) => x.n === d)) : undefined, a = j.est(j.alvo);
  const confirma = () => { if (!m) { som.erro(); return; } som.confirma(); j.comecar(m); };
  return (
    <div className="eg-pag eg-pag-urna">
      <PlacarBrasil j={j} />
      <Secao t="Sua cola" fim={<Texto on={() => setFolha(true)}>{RITMOS[j.ritmo].nome}</Texto>}>
        <div className="eg-cola">{j.materias.map((x) => <button key={x.n} onClick={() => { som.tecla(); setD(x.n); }} aria-label={`${x.n}, ${x.nome}`}><b>{x.n}</b>{x.nome}</button>)}</div>
      </Secao>
      <Urna
        tela={
          <>
            <div className="eg-vis-c">
              <small>Matéria</small>
              <div className="eg-digitos" aria-live="polite" aria-label={`Número ${d || 'vazio'}`}><b data-vez={d.length === 0 || undefined}>{d[0] ?? ''}</b><b data-vez={d.length === 1 || undefined}>{d[1] ?? ''}</b></div>
              <p className="eg-vis-nome">{m ? m.nome : d.length === 2 ? 'Número errado' : 'Digite o número'}</p>
              {m && m.de > 0 && <p className="eg-vis-s"><Semana m={m} /> {m.feito} de {m.de} {m.unidade}</p>}
            </div>
            <button className="eg-vis-alvo" onClick={() => ir('roteiro')} aria-label={`Parada 1: ${a.nome}. Editar roteiro`}><Forma uf={a.id} tamanho={larg === 'celular' ? 66 : 110} cor={a.pct > 0.5 ? EU.cor : RIVAL.cor} /><small>{a.nome}</small><b>{custo(a)}</b></button>
            <p className="eg-vis-pe">{m ? <><b>CONFIRMA</b> começa, <b>CORRIGE</b> apaga.</> : <>Seus votos vão para {comArtigo(a.id)}.</>}</p>
          </>
        }
        teclado={<><Numeros on={(n) => setD((x) => (x.length < 2 ? x + n : x))} /><Teclas branco={['Livre', () => setD('00')]} corrige={['Corrige', () => setD('')]} confirma={confirma} /></>}
      />
      {folha && <Folha titulo="Sua sessão" fechar={() => setFolha(false)}><OpcoesSessao j={j} /><Botao tamanho="grande" largo aoPressionar={() => setFolha(false)}>Pronto</Botao></Folha>}
    </div>
  );
}
function Boletins({ j, n }: { j: Jogo; n?: number }) {
  return <ul className="eg-bols">{j.boletins.slice(0, n).map((b, i) => <li key={i}><Icone nome={b.icone} tamanho={17} /><span><b>{b.mat}</b><small>{b.quando} · {b.destinos.map((u) => j.est(u).nome).join(' e ')}</small></span><span className="eg-dir"><b>{dur(b.min)}</b><small>+{curto(b.min * TAXA)}</small></span></li>)}</ul>;
}


/* ───────── Sessão ───────── */
function Sessao({ j, v, abrirZen }: { j: Jogo; v: Inicio; abrirZen: () => void }) {
  const s = j.sessao!, a = j.est(j.alvo), { p, virou, vence, ...tx } = andamento(j), R = RITMOS[s.ritmo];
  const linha = <>{tx.a}<b>{tx.b}</b>{tx.c}</>;
  const fase = R.foco > 0 && <p className="eg-fase"><span aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} data-ok={i < (j.bloco % 4 || (j.naPausa ? 4 : 0)) || undefined} data-vez={(!j.naPausa && i === j.bloco % 4) || undefined} />)}</span>{j.naPausa ? (j.bloco % 4 ? 'Pausa' : 'Pausa longa') : j.rodando ? `Foco ${(j.bloco % 4) + 1} de 4` : 'Pausado'}</p>;
  const pausar = j.naPausa ? j.pularPausa : j.pausar, rot = j.naPausa ? 'Pular pausa' : j.rodando ? 'Pausar' : 'Retomar';
  const topo = <header className="eg-ses-topo"><span><Icone nome={s.mat.icone} tamanho={18} />{s.mat.nome}</span><div><button className="eg-proto" onClick={() => j.adiantar(25)}>{j.naPausa ? 'Fim da pausa' : '+25 min'} (protótipo)</button><Botao variante="tonal" tamanho="pequeno" icone="moon" aoPressionar={abrirZen}>Zen</Botao></div></header>;
  if (v === 'urna') return (
    <div className="eg-ses" data-v="C">{topo}
      <Urna tela={<><div className="eg-vis-c">{fase || <small>{j.rodando ? 'Estudando' : 'Pausado'}</small>}<time className="eg-t">{relogio(j.relogioSeg)}</time><p className="eg-vis-nome">+{int(j.votos)} votos</p></div>
        <div className="eg-vis-alvo"><Enche uf={j.alvo} p={p} tamanho={96} rodando={j.rodando} fundo={vence ? EU.cor : undefined} /><small>{a.nome}</small><b>{pct(a.pct)}</b></div>
        <p className="eg-vis-pe">{linha}{!virou && <>. <b>CONFIRMA</b> encerra.</>}</p></>}
        teclado={<Teclas branco={[rot, pausar]} corrige={['Descarta', j.descartar]} confirma={() => { som.confirma(); j.concluir(); }} />} />
      <PlacarBrasil j={j} mini />
    </div>
  );
  return (
    <div className="eg-ses" data-v="B">{topo}
      <div className="eg-ses-c">{fase}<Enche uf={j.alvo} p={p} tamanho="min(270px, 66cqw)" rodando={j.rodando} fundo={vence ? EU.cor : undefined} /><time className="eg-t">{relogio(j.relogioSeg)}</time><p>{linha}</p></div>
      <PlacarBrasil j={j} mini />
      <div className="eg-ses-b"><Botao variante="secundario" tamanho="grande" aoPressionar={pausar}>{rot}</Botao><Botao tamanho="grande" icone="check" aoPressionar={j.concluir}>Concluir</Botao></div>
    </div>
  );
}

/* ───────── Fechar na urna: confirma os votos e ouve o "fim" ───────── */
function FechoUrna({ j, aoGuardar }: { j: Jogo; aoGuardar: () => void }) {
  const f = j.fim!, [fim, setFim] = useState(false), [trocar, setTrocar] = useState(false), p = j.partes[0], d = p && j.est(p.uf), a = p && j.estAntes(p.uf);
  useEffect(() => { if (!fim) return; const t = setTimeout(aoGuardar, 2100); return () => clearTimeout(t); }, [fim]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !a) return null;
  return (
    <div className="eg-ses eg-fecho" data-v="C">
      <header className="eg-ses-topo"><span>Confirme seus votos</span>{!fim && <Texto on={j.descartar}>Descartar</Texto>}</header>
      <Urna
        tela={fim ? <div className="eg-votou" role="status"><b>FIM</b><small>{int(j.votos)} votos em {j.partes.map((x) => j.est(x.uf).nome).join(' e ')}</small></div> : (
          <>
            <div className="eg-vis-c"><small>{f.mat.nome}, {dur(f.min)}</small><p className="eg-total"><b>{int(j.votos)}</b></p><p className="eg-vis-nome">{d.nome}</p><small>{pct(a.pct)} → {pct(d.pct)}{!d.falta && a.falta > 0 && ' · virou'}</small>{j.partes[1] && <small>e {int(j.partes[1].votos)} para {comArtigo(j.partes[1].uf)}</small>}</div>
            <div className="eg-vis-alvo"><Enche uf={d.id} p={d.falta ? Math.min(1, p.votos / a.falta) : 1} tamanho={96} rodando={false} /></div>
            <p className="eg-vis-pe">Confira e aperte <b>CONFIRMA</b>. Para mudar o tempo ou o estado, <b>CORRIGE</b>.</p>
          </>
        )}
        teclado={<><div data-off={fim || undefined} className="eg-fecho-t">{trocar && <div className="eg-corrige"><div className="eg-campo"><b>Tempo</b><span className="eg-ajuste"><BotaoIcone icone="chevd" rotulo="Menos 5 minutos" aoPressionar={() => j.ajustar(-5)} /><b>{dur(f.min)}</b><BotaoIcone icone="chevd" rotulo="Mais 5 minutos" aoPressionar={() => j.ajustar(5)} className="eg-cima" /></span></div><AlvosAntes j={j} aoEscolher={() => {}} /></div>}
          <Teclas branco={['−5 min', () => j.ajustar(-5)]} corrige={[trocar ? 'Pronto' : 'Corrige', () => setTrocar(!trocar)]} confirma={() => { if (fim) return; som.fim(); setTrocar(false); setFim(true); }} /></div></>}
      />
    </div>
  );
}
const AlvosAntes = ({ j, aoEscolher }: { j: Jogo; aoEscolher: () => void }) => <Alvos j={{ ...j, estados: j.estados.map((s) => j.estAntes(s.id)) } as Jogo} aoEscolher={aoEscolher} />;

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
        {trocar && <AlvosAntes j={j} aoEscolher={() => setTrocar(false)} />}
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
  const naRota = s ? j.roteiro.indexOf(s.id) : -1;
  const detalhe = s && (
    <div className="eg-det">
      <header><Forma uf={s.id} tamanho={44} cor={s.pct > 0.5 ? EU.cor : RIVAL.cor} /><h3>{s.nome}</h3><BotaoIcone icone="x" rotulo="Fechar" aoPressionar={() => setSel(null)} /></header>
      <BarraLugar s={s} alta />
      <p className="eg-lados"><span>{EU.nome} <b>{pct(s.pct)}</b></span><span>{RIVAL.nome} <b>{pct(1 - s.pct)}</b></span></p>
      <dl><div><dt>Oficial (TSE)</dt><dd>{int(s.euOf)} × {int(s.rivalOf)}</dd></div><div><dt>Votos de estudo</dt><dd>+{int(s.meus)} × +{int(s.deles)}</dd></div></dl>
      {(naRota >= 0 ? <p className="eg-obs"><Alvo /><span>É a parada {naRota + 1} da caravana. {s.falta > 0 && <>Vira com <b>{custo(s)}</b> de estudo.</>}</span></p> : <Botao largo aoPressionar={() => j.setRoteiro([...j.roteiro, s.id])}>Pôr na caravana · {custo(s)}</Botao>)}
    </div>
  );
  return (
    <div className="eg-pag eg-pag-mapa">
      <header className="eg-topo"><h2>Mapa</h2></header>
      <Abas abas={[{ valor: 'somado', rotulo: 'Com seus votos' }, { valor: 'oficial', rotulo: 'Oficial' }, { valor: 'estudo', rotulo: 'Só estudo' }]} valor={modo} aoMudar={(x) => setModo(x as ModoMapa)} rotulo="Votos mostrados" />
      <div className="eg-cols">
        <div className="eg-mapa-c"><PlacarBrasil j={j} modo={modo} /><Mapa j={j} modo={modo} sel={sel} aoTocar={(u) => setSel(u === sel ? null : u)} />{larg === 'celular' && detalhe && <div className="eg-folha">{detalhe}</div>}</div>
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

function Ajustes({ j, ir }: { j: Jogo; ir: Ir }) {
  const [o, setO] = useState<Record<string, boolean>>({ 'Oposição ativa': true, 'Lembrete às 19h': true, 'Tela sempre acesa': true });
  const S = (t: string, d?: string) => <Interruptor key={t} rotulo={t} descricao={d} ligado={!!o[t]} aoMudar={(x) => setO({ ...o, [t]: x })} />;
  return (
    <div className="eg-pag"><header className="eg-topo"><h2>Ajustes</h2></header>
      <Secao t="Sessão"><OpcoesSessao j={j} /><Interruptor rotulo="Sons da urna" descricao="Teclas, confirma e fim" ligado={j.sons} aoMudar={(x) => { j.setSons(x); if (x) som.confirma(); }} />{S('Tela sempre acesa')}</Secao>
      <Secao t="Campanha" fim={<Texto on={() => ir('nova')}>Nova campanha</Texto>}>{S('Oposição ativa', 'Meta não cumprida dá votos ao adversário')}{S('Lembrete às 19h')}</Secao>
    </div>
  );
}

/* ───────── Aparelho ───────── */
const NAV: DestinoNav[] = [{ valor: 'hoje', rotulo: 'Hoje', icone: 'home' }, { valor: 'mapa', rotulo: 'Mapa', icone: 'globe' }, { valor: 'campanha', rotulo: 'Campanha', icone: 'chart' }, { valor: 'ajustes', rotulo: 'Ajustes', icone: 'gear' }];
function Dentro({ inicio, sessao, fecho, larg }: Escolha & { larg: Larg }) {
  const j = useJogo(), [d, setD] = useState('hoje'), [zen, setZen] = useState(false), { mostrar } = useNotificacao();
  useEffect(() => { setD('hoje'); }, [inicio]);
  useEffect(() => { setZen(!!j.sessao && j.zenAuto); }, [!!j.sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  const guardar = () => { const n = j.votos, desfaz = j.guardar(); setD('hoje'); mostrar({ texto: `+${int(n)} votos guardados`, acao: { rotulo: 'Desfazer', aoPressionar: desfaz } }); };
  const p = { j, larg, ir: setD }, foco = j.sessao || j.fim || d === 'nova' || d === 'roteiro';
  return (
    <div className="eg-ap" data-larg={larg} data-foco={foco ? '' : undefined} style={{ ['--eu' as string]: EU.cor, ['--rival' as string]: RIVAL.cor }}>
      {!foco && larg === 'computador' && <Lateral itens={NAV} valor={d} aoMudar={setD} marca={<Marca />} nome="Estude e Ganhe" />}
      <main className="eg-rola" key={j.sessao ? 's' : j.fim ? 'f' : d}>
        {j.sessao ? <Sessao j={j} v={sessao} abrirZen={() => setZen(true)} /> : j.fim ? (fecho === 'urna' ? <FechoUrna j={j} aoGuardar={guardar} /> : <Boletim j={j} aoGuardar={guardar} />)
          : d === 'hoje' ? (inicio === 'urna' ? <HojeUrna {...p} /> : <HojeCaravana {...p} />) : d === 'roteiro' ? <Roteiro {...p} /> : d === 'mapa' ? <TelaMapa {...p} /> : d === 'campanha' ? <Campanha {...p} /> : d === 'nova' ? <Nova voltar={() => setD('campanha')} /> : <Ajustes j={j} ir={setD} />}
      </main>
      {!foco && larg === 'celular' && <NavegacaoInferior itens={NAV} valor={d} aoMudar={setD} />}
      {zen && j.sessao && <Zen j={j} fechar={() => setZen(false)} />}
    </div>
  );
}
export interface Escolha { inicio: Inicio; sessao: Inicio; fecho: Fecho }
export const Aparelho = (p: Escolha & { larg: Larg }) => <NotificacoesProvider><Dentro {...p} /></NotificacoesProvider>;
