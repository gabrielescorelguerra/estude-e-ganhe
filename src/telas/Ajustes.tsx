import { useRef, useState } from 'react';
import { Botao, Deslizante, Interruptor, Segmentado } from '@geg-labs/react';
import { addDays, dayKey, dur, fmtInt } from '../core';
import type { Campaign } from '../core/types';
import { isNative, requestNotificationPermission } from '../platform/native';
import { VERSAO, useStore, useUi, type Theme } from '../state/store';
import type { Jogo } from '../state/useJogo';
import { Folha, Secao, Texto } from '../ui/pecas';
import { chime, unlockAudio } from '../ui/sound';
import { somDaUrna } from '../ui/urna';
import { CENAS } from '../zen/cenas';
import { OpcoesSessao } from './partes';

const NOME = (id: string) => id.split('-')[0];

export function Ajustes({ j }: { j: Jogo }) {
  const st = useStore(), { prefs, setPrefs, pomodoro: p, setPomodoro, reminders: r, setReminders, campaigns, theme, setTheme, patchCampaign } = st, { abrirNova, toast } = useUi(), { c, election: { source: src } } = j;
  const [meu, setMeu] = useState(false), [apagar, setApagar] = useState<'tudo' | Campaign | null>(null), arq = useRef<HTMLInputElement>(null);
  /** ligar um desafio só vale daqui para frente: não apura os dias que já passaram */
  const desafio = (k: 'penalty' | 'reactive' | 'eventsOn') => (x: boolean) => {
    const parado = !c.penalty && !c.reactive && !c.eventsOn;
    patchCampaign(c.id, { [k]: x, ...(x && (parado || k === 'reactive') ? { snapshot: { ...c.allocations } } : {}), ...(x && parado ? { settledThrough: addDays(dayKey(Date.now()), -1) } : {}) });
  };
  const lembrar = (k: 'daily' | 'risk') => async (x: boolean) => { if (x && !(await requestNotificationPermission())) return toast({ title: 'Notificações bloqueadas', text: 'Permita as notificações do app nos ajustes do Android.', tone: 'ruim' }); setReminders({ [k]: x }); };
  const exportar = () => {
    const { sessions, campaigns: cs, activeCampaignId, dailyGoalMin, labels, goals, goalChecks, badges, pomodoro, reminders, zen } = st;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'estude-e-ganhe', version: VERSAO, exportedAt: new Date().toISOString(), sessions, campaigns: cs, activeCampaignId, dailyGoalMin, labels, goals, goalChecks, badges, pomodoro, reminders, prefs, zen, theme }, null, 2)], { type: 'application/json' }));
    a.download = `estude-e-ganhe-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const importar = async (f?: File) => { if (!f) return; const ok = st.importAll(await f.text()); if (arq.current) arq.current.value = ''; toast(ok ? { title: 'Backup restaurado', tone: 'bom' } : { title: 'Arquivo inválido', text: 'Use um backup gerado por este app.', tone: 'ruim' }); };
  const nome = (x: Campaign) => (x.electionId === c.electionId ? j.cand(x.focusNr).name : `Nº ${x.focusNr}`);
  return (
    <div className="eg-pag"><header className="eg-topo"><h2>Ajustes</h2></header>
      <div className="eg-cols eg-cols-ig">
        <div>
          <Secao t="Sessão" fim={<Texto on={() => setMeu(!meu)}>{meu ? 'Fechar' : 'Personalizar Pomodoro'}</Texto>}>
            <OpcoesSessao />
            {meu && <><Deslizante rotulo="Foco" valor={p.focusMin} min={10} max={90} passo={5} aoMudar={(x) => setPomodoro({ on: true, focusMin: x })} formatar={dur} /><Deslizante rotulo="Pausa" valor={p.breakMin} min={3} max={20} aoMudar={(x) => setPomodoro({ on: true, breakMin: x })} formatar={dur} /><Deslizante rotulo="Pausa longa" valor={p.longBreakMin} min={10} max={40} passo={5} aoMudar={(x) => setPomodoro({ on: true, longBreakMin: x })} formatar={dur} /><Deslizante rotulo="Blocos até a pausa longa" valor={p.cycles} min={2} max={6} aoMudar={(x) => setPomodoro({ on: true, cycles: x })} formatar={String} /></>}
            <Interruptor rotulo="Som da urna" descricao="Toca ao guardar os votos" ligado={prefs.urna} aoMudar={(urna) => { setPrefs({ urna }); if (urna) somDaUrna(); }} />
            <Interruptor rotulo="Avisos do Pomodoro" descricao="Som e vibração na troca de foco e pausa" ligado={prefs.sound} aoMudar={(sound) => { setPrefs({ sound }); if (sound) { unlockAudio(); chime('foco'); } }} />
            <Interruptor rotulo="Tela sempre acesa" descricao="Durante a sessão" ligado={prefs.keepAwake} aoMudar={(keepAwake) => setPrefs({ keepAwake })} />
            {isNative && <Interruptor rotulo="Notificação durante a sessão" descricao="Mantém o relógio com a tela apagada. Desligue se o app fechar sozinho." ligado={prefs.foreground} aoMudar={(foreground) => setPrefs({ foreground })} />}
          </Secao>
          <Secao t="Lembretes">
            {!isNative && <p className="eg-corrido">Os lembretes funcionam no app para Android.</p>}
            {([['daily', 'time', 'Hora de estudar', 'Até a meta do dia ser cumprida'], ['risk', 'riskTime', 'Meta em risco', 'Quanto falta e o que o adversário ganha']] as const).map(([k, h, t, d]) => <div key={k} className="eg-lembrete"><Interruptor rotulo={t} descricao={d} ligado={r[k]} desativado={!isNative} aoMudar={lembrar(k)} />{r[k] && <input className="eg-in" type="time" value={r[h]} disabled={!isNative} aria-label={`Horário: ${t}`} onChange={(e) => e.target.value && setReminders({ [h]: e.target.value })} />}</div>)}
          </Secao>
          <Secao t="Aparência"><Segmentado rotulo="Tema" opcoes={[{ valor: 'auto', rotulo: 'Automático' }, { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} valor={theme} aoMudar={(x) => setTheme(x as Theme)} /></Secao>
        </div>
        <div>
          <Secao t="Campanha" fim={<Texto on={() => abrirNova('replanejar')}>Mudar prazo ou meta</Texto>}>
            <p className="eg-corrido">{dur(j.meta)} por dia até {new Date(`${c.deadline}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}. Cada minuto vale {fmtInt(c.rate)} votos.</p>
            <Interruptor rotulo="Oposição ativa" descricao="Meta não cumprida dá votos ao adversário" ligado={c.penalty} desativado={c.mode === 'livre'} aoMudar={desafio('penalty')} />
            <Interruptor rotulo="Adversário reage" descricao="Responde onde você investe mais" ligado={c.reactive} desativado={c.mode === 'livre'} aoMudar={desafio('reactive')} />
            <Interruptor rotulo="Eventos" descricao="Debate, apoio, boato, greve" ligado={c.eventsOn} desativado={c.mode === 'livre'} aoMudar={desafio('eventsOn')} />
          </Secao>
          <Secao t="Suas campanhas" fim={<Texto on={() => abrirNova('novo')}>Nova campanha</Texto>}>
            <div className="eg-lista">{campaigns.map((x) => <div key={x.id} className="eg-ln eg-camp"><span className="eg-ln-t"><b>{NOME(x.electionId)} · {nome(x)}</b><small>{x.round}º turno · {{ ativa: 'em andamento', vencida: 'vencida', derrota: 'prazo encerrado' }[x.status]}</small></span>{x.id === c.id ? <small>Atual</small> : <Texto on={() => st.selectCampaign(x.id)}>Abrir</Texto>}<Texto on={() => setApagar(x)}>Excluir</Texto></div>)}</div>
          </Secao>
          <Secao t="Seus dados">
            <p className="eg-corrido">Tudo fica neste aparelho. Faça um backup antes de trocar de celular ou limpar o navegador.</p>
            <div className="eg-acoes"><Botao variante="tonal" tamanho="pequeno" icone="download" aoPressionar={exportar}>Exportar</Botao><Botao variante="tonal" tamanho="pequeno" icone="upload" aoPressionar={() => arq.current?.click()}>Importar</Botao><Texto on={() => setApagar('tudo')}>Apagar tudo</Texto></div>
            <input ref={arq} type="file" accept="application/json,.json" hidden onChange={(e) => void importar(e.target.files?.[0])} />
          </Secao>
          <Secao t="Sobre">
            <p className="eg-corrido"><b>Votos oficiais:</b> {src.publisher}, “{src.dataset}”, licença {src.license}. <a href={src.url} target="_blank" rel="noreferrer">Ver a fonte</a>. {src.note}</p>
            <p className="eg-corrido"><b>Votos de estudo:</b> são fictícios, existem só neste app e não representam a apuração. O app não tem ligação com candidatos, partidos ou com a Justiça Eleitoral.</p>
            <p className="eg-corrido"><b>Mapas:</b> {src.geometry}. <b>Fotos do modo zen:</b> {CENAS.filter((x) => x.credito).map((x) => `${x.nome}, ${x.credito}`).join('; ')}.</p>
          </Secao>
        </div>
      </div>
      {apagar && <Folha titulo={apagar === 'tudo' ? 'Apagar tudo?' : 'Excluir esta campanha?'} fechar={() => setApagar(null)}>
        <p className="eg-corrido">{apagar === 'tudo' ? 'Sessões, campanhas, metas e conquistas saem deste aparelho. Não dá para desfazer.' : 'Os votos no mapa somem. As sessões de estudo continuam nos boletins.'}</p>
        <Botao largo tamanho="grande" variante="destrutivo" aoPressionar={() => { setApagar(null); if (apagar === 'tudo') { st.resetAll(); useUi.setState({ toasts: [] }); abrirNova('novo'); } else st.deleteCampaign(apagar.id); }}>{apagar === 'tudo' ? 'Apagar tudo' : 'Excluir campanha'}</Botao>
      </Folha>}
    </div>
  );
}
