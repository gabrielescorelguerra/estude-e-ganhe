/* Vitrine: escolhe a direção (ou combina as telas), cor, tema e aparelho. */
import '@geg-labs/react/styles.css';
import '@geg-labs/fonts/jakarta.css';
import '@geg-labs/fonts/nunito.css';
import './estilo.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Botao, GegProvider, Segmentado } from '@geg-labs/react';
import { Marca } from './pecas';
import { Aparelho, type Escolha, type Fecho, type Inicio, type Larg } from './telas';

const CORES = { verde: ['Verde', '#4F9D6B', '#357550'], roxo: ['Roxo', '#8C6FD6', '#6B4FB0'], petroleo: ['Petróleo', '#2F8F8C', '#226E6B'], laranja: ['Laranja', '#D98242', '#A36031'] } as const;
type Cor = keyof typeof CORES;
const perfil = (c: Cor) => ({
  versao: 2 as const, nome: 'Estude e Ganhe',
  marca: { primaria: CORES[c][1], sobrescrever: { claro: { primaria: CORES[c][2], 'primaria-texto': CORES[c][2], 'icone-inicio': CORES[c][1], 'icone-fim': CORES[c][2] } } },
  tipografia: { texto: 'jakarta' as const, numeros: 'igual' as const }, cabecalho: { estilo: 'neutro' as const }, cobrinha: { posicao: 'nenhuma' as const },
  forma: { raio: 'suave' as const, densidade: 'padrao' as const, superficie: 'plana' as const, agrupamento: 'lista' as const },
});

type Id = 'caravana' | 'mista' | 'urna';
const D: Record<Id, { nome: string; ideia: string; bom: string; preco: string; e: Escolha }> = {
  caravana: { nome: 'Caravana', ideia: 'Você monta um roteiro de estados no mapa e estuda um por um. No fim sai um boletim.', bom: 'O mapa e o placar do Brasil estão sempre na frente.', preco: 'A urna não aparece.', e: { inicio: 'caravana', sessao: 'caravana', fecho: 'boletim' } },
  mista: { nome: 'Caravana com urna', ideia: 'O mesmo roteiro no mapa. No fim da sessão, você confirma os votos na urna, com o som dela.', bom: 'A urna vira o prêmio da sessão, sem atrasar o começo.', preco: 'Um passo a mais para fechar se quiser corrigir algo.', e: { inicio: 'caravana', sessao: 'caravana', fecho: 'urna' } },
  urna: { nome: 'Urna', ideia: 'Tudo na urna: você digita a matéria, estuda no visor e confirma os votos no final.', bom: 'O ritual mais marcante, com som do começo ao fim.', preco: 'O mapa e o roteiro ficam a um toque.', e: { inicio: 'urna', sessao: 'urna', fecho: 'urna' } },
};
const IDS: Id[] = ['caravana', 'mista', 'urna'];

function Vitrine() {
  const [ver, setVer] = useState<'todas' | 'uma'>('todas'), [e, setE] = useState<Escolha>(D.mista.e);
  const [larg, setLarg] = useState<Larg>('celular'), [cor, setCor] = useState<Cor>('verde');
  const raizTema = () => document.documentElement.dataset.theme;
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => (raizTema() ? raizTema() === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) ? 'escuro' : 'claro');
  const [estreita, setEstreita] = useState(innerWidth < 1100);
  useEffect(() => { const f = () => setEstreita(innerWidth < 1100); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => { document.body.style.background = tema === 'escuro' ? '#171614' : '#EFEDEA'; }, [tema]);
  const abrir = (v: Id) => { setE(D[v].e); setVer('uma'); };
  const pura = IDS.find((v) => Object.entries(D[v].e).every(([k, x]) => e[k as keyof Escolha] === x));
  const Op = ({ t, k, o }: { t: string; k: keyof Escolha; o: [Inicio | Fecho, string][] }) => <fieldset><legend>{t}</legend>{o.map(([x, r]) => <button key={x} aria-pressed={e[k] === x} onClick={() => setE({ ...e, [k]: x })}>{r}</button>)}</fieldset>;
  return (
    <GegProvider perfil={perfil(cor)} tema={tema} className="vt">
      <header className="vt-topo">
        <span className="vt-nome"><Marca tamanho={32} /><h1>Estude e Ganhe, rodada 2</h1></span>
        <nav aria-label="Direção">
          <button aria-pressed={ver === 'todas'} onClick={() => setVer('todas')}>Comparar</button>
          {IDS.map((v) => <button key={v} aria-pressed={ver === 'uma' && pura === v} onClick={() => abrir(v)}>{D[v].nome}</button>)}
        </nav>
        <div className="vt-op">
          <div role="radiogroup" aria-label="Cor do app" className="vt-cores">{(Object.keys(CORES) as Cor[]).map((c) => <button key={c} role="radio" aria-checked={cor === c} aria-label={CORES[c][0]} title={CORES[c][0]} onClick={() => setCor(c)}><i style={{ background: CORES[c][1] }} /></button>)}</div>
          <Segmentado rotulo="Tema" opcoes={[{ valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} valor={tema} aoMudar={(x) => setTema(x as 'claro')} />
          {ver === 'uma' && !estreita && <Segmentado rotulo="Aparelho" opcoes={[{ valor: 'celular', rotulo: 'Celular' }, { valor: 'computador', rotulo: 'Computador' }]} valor={larg} aoMudar={(x) => setLarg(x as Larg)} />}
        </div>
      </header>
      {ver === 'todas' ? (
        <div className="vt-todas">{IDS.map((v) => (
          <section key={v}><header><h2>{D[v].nome}</h2><Botao variante="tonal" tamanho="pequeno" aoPressionar={() => abrir(v)}>Abrir</Botao></header><p>{D[v].ideia}</p><div className="vt-moldura" data-larg="celular"><Aparelho {...D[v].e} larg="celular" /></div></section>
        ))}</div>
      ) : (
        <div className="vt-uma" data-larg={estreita ? 'celular' : larg}>
          <aside>
            <h2>{pura ? D[pura].nome : 'Sua combinação'}</h2>
            {pura && <><p>{D[pura].ideia}</p><p><b>A favor.</b> {D[pura].bom}</p><p><b>Contra.</b> {D[pura].preco}</p></>}
            {Op({ t: 'Tela inicial', k: 'inicio', o: [['caravana', 'Caravana'], ['urna', 'Urna']] })}
            {Op({ t: 'Sessão', k: 'sessao', o: [['caravana', 'Estado enche'], ['urna', 'Urna']] })}
            {Op({ t: 'Fim da sessão', k: 'fecho', o: [['boletim', 'Boletim'], ['urna', 'Urna']] })}
          </aside>
          <div className="vt-moldura" data-larg={estreita ? 'celular' : larg}><Aparelho {...e} larg={estreita ? 'celular' : larg} /></div>
        </div>
      )}
      <section className="vt-fluxos">
        <h2>O que mudou nesta rodada</h2>
        <ul>
          <li><b>Montar a caravana ficou direto.</b> Escolha qualquer estado, na ordem que quiser, no mapa ou na lista. Onde você já vence, a parada aumenta a vantagem. O mapa mostra só o roteiro atual.</li>
          <li><b>Placar do Brasil no mapa.</b> Aparece na tela inicial, na sessão e na aba Mapa, com, sem ou só com votos de estudo.</li>
          <li><b>Pomodoro.</b> 25/5, 50/10 ou livre. A pausa não vira voto.</li>
          <li><b>Modo zen.</b> Só o relógio sobre sete cenas com som calmo, paradas ou em movimento. Também aceita foto, vídeo e música seus.</li>
          <li><b>Som da urna.</b> Recriado nas mesmas frequências e durações das gravações: tecla, confirma e fim.</li>
          <li><b>Urna no fim da sessão.</b> Você confere os votos, corrige se precisar e confirma.</li>
        </ul>
        <p>Fotos do modo zen: Píer e Neve, Unsplash (CC0). Mar, Nattu Adnan. Lago, Peter Thomas. Chuva, Unsplash. Noite, Pexels.</p>
        <p>Votos oficiais do TSE, 2º turno de 2014. Os votos de estudo, dias e metas são um exemplo.</p>
      </section>
    </GegProvider>
  );
}
createRoot(document.getElementById('raiz')!).render(<Vitrine />);
