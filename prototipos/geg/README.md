# Protótipos na estética GEG

Vitrine clicável com quatro direções (Apuração, Caravana, Urna, Diário), feita com `@geg-labs/react` 1.0.0.
Fora do app e do CI. Serve para escolher; o app em `src/` não mudou.

```bash
cd prototipos/geg && npm i --legacy-peer-deps
npm run dev      # ou npm run build → dist/
```

React, d3-geo e topojson vêm do `node_modules` da raiz (rode `npm ci` lá antes).

- `src/modelo.ts`: campanha de exemplo (2º turno de 2014, votos oficiais reais, votos de estudo fictícios).
- `src/pecas.tsx`: peças do produto (barra com risco na metade, estado que enche, rota da caravana, dias).
- `src/telas.tsx`: telas. Tela inicial (A–D) e sessão (A–D) são independentes e podem ser combinadas.

Regra de cor: **cor diz de quem é o voto** (candidato). A cor do app fica em ações e metas; matérias são neutras.
