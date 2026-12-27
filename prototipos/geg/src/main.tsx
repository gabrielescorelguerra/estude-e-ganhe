/* Vitrine: escolhe a direção (ou combina as telas), cor, tema e aparelho. */
import '@geg-labs/react/styles.css';
import '@geg-labs/fonts/jakarta.css';
import '@geg-labs/fonts/nunito.css';
import './estilo.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Botao, GegProvider, Segmentado } from '@geg-labs/react';
import { Marca } from './pecas';
import { Aparelho, type Larg, type V } from './telas';

const CORES = { verde: ['Verde', '#4F9D6B', '#357550'], roxo: ['Roxo', '#8C6FD6', '#6B4FB0'], petroleo: ['Petróleo', '#2F8F8C', '#226E6B'], laranja: ['Laranja', '#D98242', '#A36031'] } as const;
type Cor = keyof typeof CORES;
const perfil = (c: Cor) => ({
  versao: 2 as const, nome: 'Estude e Ganhe',
  marca: { primaria: CORES[c][1], sobrescrever: { claro: { primaria: CORES[c][2], 'primaria-texto': CORES[c][2], 'icone-inicio': CORES[c][1], 'icone-fim': CORES[c][2] } } },
  tipografia: { texto: 'jakarta' as const, numeros: 'igual' as const }, cabecalho: { estilo: 'neutro' as const }, cobrinha: { posicao: 'nenhuma' as const },
  forma: { raio: 'suave' as const, densidade: 'padrao' as const, superficie: 'plana' as const, agrupamento: 'lista' as const },
});

const D: Record<V, { nome: string; ideia: string; bom: string; preco: string }> = {
  A: { nome: 'Apuração', ideia: 'O placar em uma barra e as matérias em lista. Tocar no anel já começa a sessão.', bom: 'A mais próxima do GEG Tracker. Mostra tudo sem trocar de tela.', preco: 'É a que menos surpreende.' },
  B: { nome: 'Caravana', ideia: 'O mapa é a tela inicial. A cobrinha é a rota da campanha, e na sessão o estado enche de votos.', bom: 'A que mais tem cara de eleição e de Brasil.', preco: 'Números da campanha ficam a um toque.' },
  C: { nome: 'Urna', ideia: 'Cada matéria tem um número. Você digita, confere e aperta Confirma.', bom: 'Ritual rápido e único. Quase um brinquedo.', preco: 'Pede dois toques a mais, e a cola precisa estar por perto.' },
  D: { nome: 'Diário', ideia: 'O dia é uma frase que você edita. Embaixo, um gráfico com os seus dias e os da adversária.', bom: 'A mais calma, e a que melhor explica o que fazer.', preco: 'O mapa fica em segundo plano.' },
};
const LETRAS: V[] = ['A', 'B', 'C', 'D'];
const SES: Record<V, string> = { A: 'Régua', B: 'Estado enche', C: 'Urna', D: 'Onda' };

function Vitrine() {
  const [ver, setVer] = useState<'todas' | 'uma'>('todas'), [h, setH] = useState<V>('A'), [s, setS] = useState<V>('A');
  const [larg, setLarg] = useState<Larg>('celular'), [cor, setCor] = useState<Cor>('verde');
  const raizTema = () => document.documentElement.dataset.theme;
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => (raizTema() ? raizTema() === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) ? 'escuro' : 'claro');
  const [estreita, setEstreita] = useState(innerWidth < 1100);
  useEffect(() => { const f = () => setEstreita(innerWidth < 1100); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => { document.body.style.background = tema === 'escuro' ? '#171614' : '#EFEDEA'; }, [tema]);
  const abrir = (v: V) => { setH(v); setS(v); setVer('uma'); };
  const pura = h === s;
  return (
    <GegProvider perfil={perfil(cor)} tema={tema} className="vt">
      <header className="vt-topo">
        <span className="vt-nome"><Marca tamanho={32} /><h1>Quatro direções para o Estude e Ganhe</h1></span>
        <nav aria-label="Direção">
          <button aria-pressed={ver === 'todas'} onClick={() => setVer('todas')}>Comparar</button>
          {LETRAS.map((v) => <button key={v} aria-pressed={ver === 'uma' && pura && h === v} onClick={() => abrir(v)}>{D[v].nome}</button>)}
        </nav>
        <div className="vt-op">
          <div role="radiogroup" aria-label="Cor do app" className="vt-cores">{(Object.keys(CORES) as Cor[]).map((c) => <button key={c} role="radio" aria-checked={cor === c} aria-label={CORES[c][0]} title={CORES[c][0]} onClick={() => setCor(c)}><i style={{ background: CORES[c][1] }} /></button>)}</div>
          <Segmentado rotulo="Tema" opcoes={[{ valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} valor={tema} aoMudar={(x) => setTema(x as 'claro')} />
          {ver === 'uma' && !estreita && <Segmentado rotulo="Aparelho" opcoes={[{ valor: 'celular', rotulo: 'Celular' }, { valor: 'computador', rotulo: 'Computador' }]} valor={larg} aoMudar={(x) => setLarg(x as Larg)} />}
        </div>
      </header>
      {ver === 'todas' ? (
        <div className="vt-todas">{LETRAS.map((v) => (
          <section key={v}><header><h2>{D[v].nome}</h2><Botao variante="tonal" tamanho="pequeno" aoPressionar={() => abrir(v)}>Abrir</Botao></header><p>{D[v].ideia}</p><div className="vt-moldura" data-larg="celular"><Aparelho hoje={v} sessao={v} larg="celular" /></div></section>
        ))}</div>
      ) : (
        <div className="vt-uma" data-larg={estreita ? 'celular' : larg}>
          <aside>
            <h2>{pura ? D[h].nome : 'Sua combinação'}</h2>
            {pura ? <><p>{D[h].ideia}</p><p><b>A favor.</b> {D[h].bom}</p><p><b>Contra.</b> {D[h].preco}</p></> : <p>Tela inicial de {D[h].nome} com a sessão {SES[s]}.</p>}
            <fieldset><legend>Tela inicial</legend>{LETRAS.map((v) => <button key={v} aria-pressed={h === v} onClick={() => setH(v)}>{D[v].nome}</button>)}</fieldset>
            <fieldset><legend>Sessão</legend>{LETRAS.map((v) => <button key={v} aria-pressed={s === v} onClick={() => setS(v)}>{SES[v]}</button>)}</fieldset>
          </aside>
          <div className="vt-moldura" data-larg={estreita ? 'celular' : larg}><Aparelho hoje={h} sessao={s} larg={estreita ? 'celular' : larg} /></div>
        </div>
      )}
      <section className="vt-fluxos">
        <h2>O que muda nos fluxos, em qualquer direção</h2>
        <ul>
          <li><b>O destino vem antes.</b> Hoje os votos caem num saldo e você distribui depois. Agora você estuda para virar um estado, e o app diz quantos minutos faltam.</li>
          <li><b>Início e Estudar viram uma tela.</b> As duas repetiam prazo, meta e sequência. De cinco abas, ficam quatro.</li>
          <li><b>Nova campanha em três passos.</b> Era um formulário só. Desafios e taxa ficam em “Mais opções”.</li>
          <li><b>Boletim no fim da sessão.</b> Dá para corrigir o tempo se o relógio ficou ligado, trocar o estado e desfazer.</li>
          <li><b>Previsão do dia da virada.</b> Mostra quando você chega no ritmo atual e quanto falta por dia para caber no prazo.</li>
          <li><b>Dia perdido tem volta.</b> Compensando os minutos no dia seguinte, a adversária devolve os votos.</li>
        </ul>
        <p>Votos oficiais do TSE, 2º turno de 2014. Os votos de estudo, dias e metas são um exemplo.</p>
      </section>
    </GegProvider>
  );
}
createRoot(document.getElementById('raiz')!).render(<Vitrine />);
