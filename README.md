# Arkana Lane

Idle RPG de coleção de campeões, com clima de MOBA e propriedade intelectual
original. Web primeiro, empacotado como APK para a Google Play Store depois.

O design completo está no GDD — combate, curvas de progressão, economia, gacha,
monetização e o plano de publicação.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Suíte de testes (Vitest) |
| `npm run test:watch` | Testes em modo observador |
| `npm run typecheck` | TypeScript estrito, sem emitir |
| `npm run lint` | ESLint, incluindo a fronteira do núcleo |
| `npm run check` | Typecheck, lint e testes em sequência |
| `npm run build` | Build de produção |

## Arquitetura

A decisão que carrega o projeto inteiro: **`src/core` não importa nada de
render, de DOM ou de plataforma.** Ela é a simulação pura, roda no Node sob o
Vitest, e o cálculo offline usa exatamente o mesmo código do online.

Isso não é preferência de estilo. O bug mais comum do gênero é a progressão
online e a offline divergirem, e essa fronteira é o que torna a divergência
impossível por construção.

```
src/
  core/        simulação pura — TypeScript e nada mais
    domain/    tipos
    data/      conteúdo como dado (campeões, stages, equipamento)
    systems/   funções puras de combate, renda, progressão, prestígio, gacha
    sim/       estado, tick determinístico, PRNG semeado, balance.ts
    economy/   números grandes e formatação
    save/      schema versionado e migrações
  app/         orquestração e serviços de plataforma atrás de interface
  render/      cenas Pixi — leem o estado, emitem intenções
  ui/          interface em DOM
tests/         golden master, testes de curva, migrações
```

### A fronteira é aplicada pelo lint

Dentro de `src/core/**`, o ESLint recusa:

- imports de `pixi.js`, `@capacitor/*` e das camadas `app`, `render` e `ui`;
- os globais `window`, `document`, `navigator` e `localStorage`;
- `Math.random` — a simulação precisa ser determinística, então use o PRNG
  semeado de `core/sim/rng.ts`;
- `Date.now` — o tempo entra pelo serviço `Clock`, que é também onde mora a
  defesa contra relógio adulterado.

Cada uma dessas regras carrega a explicação na própria mensagem de erro.

### Balanceamento

Toda constante de tuning vive em `src/core/sim/balance.ts`. Um diff nesse
arquivo é o registro completo de uma mudança de balanceamento, e os testes em
`tests/balance/` afirmam as propriedades que não podem quebrar — a mais
importante delas sendo que o inimigo cresce mais rápido que a produção, já que
a diferença entre os dois expoentes é o que gera o ritmo do jogo.

## Licença

Proprietário. Todos os direitos reservados — ver [LICENSE](LICENSE).
