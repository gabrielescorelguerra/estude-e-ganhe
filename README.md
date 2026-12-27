# Estude e Ganhe

Cronômetro de estudos que transforma tempo em **votos fictícios** numa eleição real do passado. Os dados eleitorais são oficiais (TSE); os votos de estudo existem só no app e nunca se misturam com a apuração.

Veja a proposta e as decisões de projeto em [`docs/PROPOSTA.md`](docs/PROPOSTA.md).

## Como funciona
1. Você escolhe a eleição (presidente 2022, 2018, 2014 ou 2010), o turno e o candidato.
2. Define um **prazo** e uma **meta diária**. O app calcula quantos votos vale cada minuto para a vitória ser alcançável: `taxa = votos que faltam ÷ (dias × minutos por dia)`.
3. Monta a **caravana**: os estados por onde quer passar, na ordem que quiser.
4. Estuda. O estado da vez vai enchendo com a sua cor; quando vira, os votos seguem para a próxima parada.
5. No fim, o **boletim** mostra o tempo e para onde os votos vão. Dá para corrigir antes de guardar, e desfazer depois.
6. No 1º turno, ao atingir o objetivo (chegar ao 2º turno), a campanha avança para o 2º.

O som que toca ao guardar é uma recriação do aviso da urna, não uma gravação. Ele liga e desliga em **Ajustes → Som da urna**, separado dos outros sons.

## Desafios e eventos
- **Oposição ativa:** cada minuto da meta diária não cumprido dá votos ao adversário (metade da taxa); uma folga por semana. Quem repõe no dia seguinte o tempo perdido recebe esses votos de volta.
- **Adversário reage:** no fim do dia ele responde com 25% do que você colocou nos 3 estados onde mais investiu.
- **Eventos:** debate, apoio, escândalo, boato, greve, pesquisa. O sorteio é reproduzível (campanha + dia) e quem cumpre a meta tem mais chance de boas notícias.
- **Conquistas** globais, com avisos na tela.
- **Eleições:** presidente 2022, 2018, 2014 e 2010, todas conferidas com os totais oficiais do TSE (`npm run ingest -- --year 2018`).

## Desenvolvimento
```bash
npm install
npm run dev      # servidor local
npm test         # núcleo: taxa, caravana, cronômetro, estatísticas, migração
npm run build    # produção em dist/
```

## Dados
`npm run ingest -- --year 2022` (ou 2018, 2014, 2010) baixa o arquivo `votacao_candidato_munzona_2022` do TSE (~580 MB) e as malhas municipais, valida os totais contra o resultado oficial e gera `public/data` e `public/geo`. O app usa só esse snapshot, sem acessar o TSE em tempo de execução.

## Android
O mesmo código vira APK com Capacitor: `npm run cap:sync` e depois abra `android/` no Android Studio, ou deixe o GitHub Actions gerar. Cada push publica uma release `build-N` com o APK, no formato que a [GEG Store](https://github.com/geg-labs/geg-store) espera.

Isso depende de três Secrets no repositório: `KEYSTORE_B64`, `KEYSTORE_PASSWORD` e `KEY_ALIAS`. A chave não pode mudar depois da primeira instalação. Sem eles, sai só um APK de teste na release `apk-latest`, que não atualiza por cima.

## Site (GitHub Pages)
O workflow `pages.yml` publica o app como site estático a cada push na branch padrão. Para ligar: **Settings → Pages → Source: GitHub Actions**. O endereço fica `https://<usuario>.github.io/estude-e-ganhe/`. O app instala como PWA e funciona offline depois da primeira visita.

## Modo zen
Durante a sessão, toque em **Zen**: só o relógio sobre uma cena calma. Dá para trocar a cena (ou usar uma foto ou vídeo do aparelho), a música, o som de fundo, a fonte, o tamanho e o que aparece junto.

## Código
- `src/core`: regras do jogo, sem interface. `src/state`: dados salvos e ações. `src/telas`: uma tela por arquivo. `src/ui`: peças comuns. `src/zen`: modo zen.
- A aparência usa o GEG design (`@geg-labs/*`); `src/ui/estilo.css` tem só o que é deste app.
- `prototipos/geg` guarda os protótipos que deram origem a esta versão.
