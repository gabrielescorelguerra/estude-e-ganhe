# Protótipos na estética GEG

Rodada 2: três direções (Caravana, Caravana com urna, Urna) com Pomodoro e modo zen, feita com `@geg-labs/react` 1.0.0.
Fora do app e do CI. Serve para escolher; o app em `src/` não mudou.

```bash
cd prototipos/geg && npm i --legacy-peer-deps
npm run dev      # ou npm run build → dist/
```

React, d3-geo e topojson vêm do `node_modules` da raiz (rode `npm ci` lá antes).

- `src/modelo.ts`: campanha de exemplo (2º turno de 2014, votos oficiais reais, votos de estudo fictícios).
- `src/pecas.tsx`: peças do produto (placar do Brasil, barra com risco na metade, estado que enche, rota da caravana, dias).
- `src/telas.tsx`: telas. Tela inicial, sessão e fim da sessão são independentes e podem ser combinados.
- `src/zen.tsx` e `src/cenas.tsx`: modo zen. As cenas são fotos animadas por shader; a música é o `src/audio/ambient.ts` do app.
- `src/som.ts`: sons da urna, sintetizados (senoide alternando 2300 e 2200 Hz a cada 0,1 s, medido em gravações). Nenhuma gravação é distribuída.

Fotos (via elementary/wallpapers): Píer `ces8_Bo7bhQ` e Neve `yrwpJwDNSHE`, Unsplash CC0; Mar `Ai2TRdvI6gM` (Nattu Adnan), Chuva `_1UF_3TlKcQ` e Lago `Dxod5pdRtsk` (Peter Thomas), licença Unsplash; Noite `2440024`, licença Pexels.

Regra de cor: **cor diz de quem é o voto** (candidato). A cor do app fica em ações e metas; matérias são neutras.
