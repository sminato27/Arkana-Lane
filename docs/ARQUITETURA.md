# Arquitetura

## A decisão que carrega tudo

`src/core` não importa nada de render, de DOM ou de plataforma. É a simulação
pura: roda no Node sob o Vitest, e o cálculo offline usa exatamente o mesmo
código do jogo em execução.

Isso não é preferência de estilo. O bug mais comum do gênero é a progressão
online e a offline divergirem — o jogador fecha o app, volta, e os números não
batem com o que ele esperava. Manter uma única implementação torna a divergência
impossível por construção, em vez de depender de disciplina.

O corolário prático: **é possível comprimir 30 dias de jogo em milissegundos**.
É isso que permite medir balanceamento em vez de adivinhar (ver
[BALANCEAMENTO.md](BALANCEAMENTO.md)).

## Camadas

```
src/
  core/       simulação pura — TypeScript e nada mais
  app/        orquestração e serviços de plataforma atrás de interface
  render/     cenas de batalha (vazio por enquanto; ver "Interface" abaixo)
  ui/         interface em DOM
```

A dependência aponta só para dentro. `core` não conhece `app`, `render` nem
`ui`; `ui` lê o estado e emite intenções, nunca altera a simulação direto.

### `core/`

| Pasta | Responsabilidade |
|---|---|
| `domain/` | Tipos. `Campeao`, `Combatente`, `Atributos`, facções, papéis |
| `data/` | Conteúdo como dado puro. O elenco de 20 campeões vive aqui |
| `systems/` | Funções puras: combate, facções, progressão, renda, ações |
| `sim/` | `GameState`, `tick`, `offline`, PRNG semeado, `balance.ts` |
| `economy/` | Formatação de números grandes |
| `save/` | Envelope versionado, checksum, migrações |

### `app/`

`Jogo.ts` orquestra: carrega o save, roda o loop, grava. Os serviços de
plataforma ficam atrás de interface, com uma implementação real e uma de teste:

| Serviço | Real | Teste |
|---|---|---|
| `Clock` | `DeviceClock` | `FakeClock` |
| `Storage` | `LocalStorage` | `MemoryStorage` |

Na Fase 5, `LocalStorage` vira `@capacitor/preferences` e entram `Ads` e
`Billing`. Nenhuma outra linha muda.

## A fronteira é aplicada pelo lint

Dentro de `src/core/**`, o ESLint recusa:

- imports de `pixi.js`, `@capacitor/*` e das camadas `app`, `render` e `ui`;
- os globais `window`, `document`, `navigator`, `localStorage`;
- `Math.random`, porque a simulação precisa ser determinística;
- `Date.now`, porque o tempo entra pelo serviço `Clock`.

Cada regra carrega a explicação na própria mensagem de erro. É a regra mais
valiosa do repositório: sem ela, a arquitetura apodrece em três meses e ninguém
percebe até o primeiro bug de progressão divergente.

## Determinismo

Três decisões o sustentam:

1. **PRNG semeado** (`core/sim/rng.ts`, mulberry32). O estado do gerador entra no
   save, então um relato de bug vira reprodução exata.
2. **Passo de combate fixo** em 100 ms. Um `dtMs` grande vira vários passos, e o
   resultado independe da taxa de quadros do aparelho.
3. **Alvo escolhido por regra**, nunca por sorteio. A linha de frente protege a
   de trás enquanto estiver de pé.

O `tick` muda o estado no lugar por desempenho — roda a 10 Hz e o estado é
grande o bastante para que copiar a cada passo importe.

## Tempo e trapaça

`Date.now()` é relógio de parede: o jogador pode movê-lo para frente e para trás.
A defesa tem três camadas e nenhuma delas depende de servidor:

1. **Catraca.** O maior relógio já visto fica no save. Se o relógio atual for
   menor, o acúmulo congela até o tempo real ultrapassar a marca.
2. **Delta negativo vira zero.** Voltar o relógio nunca paga nada.
3. **Teto de acúmulo.** Adiantar o relógio rende, no máximo, uma coleta cheia.

Um trapaceiro determinado ainda edita o save local, e tudo bem — o MVP não tem
placar nem PvP, então ele só afeta a si mesmo. O que essas camadas protegem é a
economia contra manipulação acidental e casual.

## Persistência

O save é um envelope com versão, checksum FNV-1a e os dados:

```json
{ "v": 1, "checksum": "a3f9c210", "dados": { ... } }
```

Três slots rotativos. Se o aparelho desligar no meio de uma gravação, o slot em
uso fica truncado, mas os dois anteriores continuam íntegros; ao carregar,
tenta-se do mais recente para o mais antigo e o primeiro que passa no checksum
vence.

Carregar **nunca lança** — devolve o motivo da falha. Apagar meses de progresso
em silêncio é pior do que avisar.

A batalha em andamento não é persistida: é estado efêmero e reconstruível.

### Migrações

Uma regra, e ela é dura: **nunca edite uma migração já publicada.** Assim que
uma versão sai para o jogador, o caminho dela vira histórico. Corrigir algo
significa adicionar a migração seguinte, não reescrever a anterior — senão saves
gravados pela versão antiga passam a carregar errado.

## A arena é horizontal, e isso não é detalhe

Em retrato, a arena precisa ser **horizontal**: time à esquerda olhando para a
direita, inimigos à direita olhando para a esquerda.

O motivo é simples e decide a arte inteira. Numa arena vertical — inimigos em
cima, jogador embaixo — para os dois lados se encararem, os campeões do jogador
teriam que olhar para cima, ou seja, ficar **de costas** para quem está jogando.
Nenhum auto-battler do gênero faz isso.

Do jeito atual, um sprite de perfil por campeão basta: o mesmo card é espelhado
com `flex-direction: row-reverse` do lado inimigo. Na Fase 5 os retângulos viram
sprites, e a estrutura já está pronta — `marca` é onde entra o sprite, `corpo`
guarda nome e barras.

## Interface

A interface é DOM, em retrato. A arena de batalha também, por enquanto.

**Desvio registrado do GDD:** a batalha estava prevista em PixiJS. Com arte
placeholder, isso significaria 450 KB e uma camada de render inteira para
desenhar dez retângulos coloridos. O Pixi entra na Fase 5 junto com a arte real,
e `render/` já existe isolada para receber a troca sem tocar em mais nada.

Dois detalhes de desempenho que não são opcionais no celular:

- **Delegação de evento.** Um listener no contêiner, não um por botão. O painel
  é reconstruído a cada mudança, e reanexar listeners a 10 Hz derrubaria cliques
  entre um quadro e outro.
- **Redesenho por assinatura.** O painel de campeões só é reconstruído quando um
  nível sobe ou um botão passa a caber no bolso.

## Testes

```
tests/
  sim/        RNG, facções, combate, offline, formatação
  balance/    curvas e o teste de ritmo
  save/       codec, migrações, persistência e recuperação
  ui/         interface num DOM real, com cliques de verdade
```

Os que mais importam, em ordem:

1. **`balance/ritmo.test.ts`** — roda o jogo inteiro sem render e mede quanto
   tempo leva para chegar a cada marco. Foi ele que expôs os três problemas de
   balanceamento descritos em [BALANCEAMENTO.md](BALANCEAMENTO.md).
2. **`balance/curvas.test.ts`** — afirma as propriedades que não podem quebrar. A
   principal: o inimigo cresce mais rápido que a produção.
3. **`save/persistencia.test.ts`** — o cenário de gravação truncada.
4. **`ui/*.test.ts`** — sobem a interface num DOM real e clicam nos botões, com
   o loop do jogo rodando entre os cliques. Rodar o loop importa: um painel
   reconstruído a cada quadro engole cliques, e um teste que chama `atualizar`
   uma vez depois de cada clique nunca veria isso.

### E o que os testes de unidade não pegam

**`npm run check:navegador`** sobe o servidor, percorre as sete abas num Firefox
real via Playwright, confere que a barra de abas continua visível e que cada
botão recebe o próprio clique, e tira print de cada tela.

Ele existe porque um defeito de layout travou a aba de campeões por duas
rodadas: o conteúdo vazava por cima da barra e engolia os cliques. **jsdom não
calcula layout**, então nenhum teste de unidade poderia pegá-lo. Confirmei que
essa checagem falha com exit 1 no estado quebrado — um teste de regressão que
não falha com o bug presente não prova nada.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Suíte completa |
| `npm run typecheck` | TypeScript estrito |
| `npm run lint` | ESLint, incluindo a fronteira do núcleo |
| `npm run check` | Os três acima, em sequência |
| `npm run build` | Build de produção |
