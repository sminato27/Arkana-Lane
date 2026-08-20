# Balanceamento

Toda constante de tuning vive em **`src/core/sim/balance.ts`**. Um diff nesse
arquivo é o registro completo de uma mudança de balanceamento. Se um número de
tuning aparecer em qualquer outro lugar do código, é bug.

## O princípio que gera o ritmo

**O inimigo cresce mais rápido que a produção, e a diferença entre os dois
expoentes é a parede.**

```
Poder do inimigo   P(n) = 100 × 1.14^(n−1)          para n ≤ 100
                   P(n) = P(100) × 1.09^(n−100)     para n > 100

Ouro por minuto    G(n) = 130 × 1.13^(n−1)          n = maior stage alcançado

Custo de nível     C(k) = 25 × 1.07^(k−1)
Poder por nível          1.06^(k−1)
```

Se alguém igualar 1.14 e 1.13, o jogo vira um platô sem progressão perceptível.
O teste `tests/balance/curvas.test.ts` quebra antes disso chegar ao jogador.

A desaceleração no stage 100 é deliberada: sem ela a parede fica intransponível
cedo demais.

### Por que 1.07 no custo, e não 1.11

O jogador precisa de `ln(1.14)/ln(1.06) ≈ 2,25` níveis por stage. Logo:

- custo por stage cresce `1.07^2.25 ≈ 1.164`
- renda por stage cresce `1.13`

A razão é `1.164 / 1.13 ≈ 1.03`: cada stage leva ~3% mais tempo que o anterior.
É uma curva longa que nunca estagna.

Com o 1.11 original, essa razão era **1.118** — e ela compõe. No stage 60 um
único nível custava 29 milhões contra 16 mil de renda por minuto. O jogo
simplesmente parava.

## Curva atual, medida

Um jogador razoável — app aberto, gastando o ouro no nível mais barato a cada
poucos segundos:

| Marco | Tempo |
|---|---|
| stage 5 | 2,4 min |
| stage 10 | 8,7 min |
| stage 20 | 31 min |
| stage 30 (destrave do prestígio) | 60 min |
| stage 40 | 99 min |

Nunca estagna. Cada bloco de dez stages leva progressivamente mais tempo, que é
exatamente a forma pretendida.

## Chefes

Um chefe é unidade única, e isso o torna **muito** mais duro do que o
multiplicador sugere. Contra um esquadrão de cinco, cada morte derruba um quinto
do dano recebido — é esse desgaste que carrega o jogador pelos stages comuns. Um
chefe não oferece esse alívio.

Por isso o chefe leva **HP a mais e dano igual**: é um teste de dano contra o
relógio de 60 s, não um teste de sobrevivência.

O peso ainda entra em rampa, de 1,25× no começo a 2,0× no stage 40. O primeiro
chefe aparece lá pelo terceiro minuto de jogo, e uma parede longa ali é onde o
gênero mais perde jogador novo.

## O que a simulação encontrou

O teste de ritmo roda o jogo inteiro sem render. Ele expôs três problemas que a
leitura do GDD sozinha não pegaria:

1. **Escala da economia quebrada.** 12 de ouro/min contra 28 de custo do primeiro
   nível dava um upgrade a cada dois minutos. O gênero pede um a cada 20–60 s no
   começo. Renda base foi para 130.
2. **Custo disparando na frente da renda.** Descrito acima. Foi o mais grave: o
   jogo travava por completo por volta do stage 20.
3. **Chefes como muros.** Stages normais exigiam nível 1 até o stage 9, e aí o
   chefe exigia nível 15. Gratuito e depois impossível — exatamente o padrão que
   o Pilar 2 do GDD proíbe.

Também revelou um bug silencioso: `multiplicadorChefe` existia em `balance.ts`
mas o código usava `3` literal em dois lugares. A constante não controlava nada.

## Desvios do GDD, e por quê

| Item | GDD | Atual | Motivo |
|---|---|---|---|
| Crescimento do custo de nível | 1.11 | **1.07** | Com 1.11 o jogo travava no stage 20 |
| Ouro base por minuto | 12 | **130** | Um upgrade a cada 2 min é lento demais para o início |
| Destrave do prestígio | stage 40 | **stage 30** | O GDD decidiu a *janela* de 45–60 min. A simulação mediu o 40 em 99 min e o 30 em 60 |
| Peso do chefe | 3× fixo | **1,25× a 2,0×, só HP** | Chefe único não sofre desgaste; 3× virava muro |

A regra que guiou todos: o GDD decide **intenção de design**; os números eram
pontos de partida, e a seção 15 dele manda medir. Onde intenção e número
divergiram, a intenção ganhou.

## Como retunar

1. Mude o número em `balance.ts`.
2. `npm test`. Os testes de curva afirmam propriedades, não valores exatos, então
   eles só quebram se a *forma* da curva quebrar.
3. Se precisar ver os marcos, escreva um teste temporário que roda `tick` num
   laço e imprime — foi assim que os números desta página foram levantados.

Os testes de ritmo usam bandas largas de propósito. O simulador joga de forma
razoável, não ótima, e apertar demais a banda transforma qualquer ajuste
saudável em teste vermelho.

## Gacha

Taxas por invocação individual: Comum 55%, Raro 33%, Épico 10%, **Lendário 2%**.

Duas garantias, e as duas ficam visíveis na tela — pity escondido não retém
ninguém, o jogador precisa ver o progresso rumo à garantia:

- **Pity duro:** Lendário garantido no pull 60. O contador zera ao sair um.
- **Pity de escolha:** uma Carta de Escolha a cada 100 pulls. Esse contador
  **não** zera quando sai Lendário — é o alvo de longo prazo de quem tem azar.

Invocação de dez garante ao menos um Épico. Repetido vira Fragmento do próprio
campeão (Comum 1, Raro 3, Épico 10, Lendário 30), e 300 fragmentos levam de 1★ a
5★ na escada 20 / 40 / 80 / 160.

Um teste roda 10.000 invocações e confere que a distribuição converge para as
taxas publicadas; outro confere que nenhuma semente produz mais de 60 pulls
secos.

## Equipamento

Cinco loadouts de seis slots, um por papel. Sem inventário e sem peça solta.

- Custo do slot: `60 × 1.09^nível`, pago em Ouro.
- Cada nível dá **+2%** de ATK e HP para todo campeão do papel.
- Bônus de conjunto: **+5%** a cada dez níveis **do slot mais fraco** — é o que
  recompensa subir tudo por igual em vez de despejar num slot só.
- O nível de cada slot é limitado pelo **maior stage alcançado**. Sem esse teto,
  o jogador despejaria todo o ouro em equipamento e pularia a campanha.

Como equipamento e níveis disputam o mesmo Ouro, um teste de ritmo compara as
duas estratégias e afirma que nenhuma passa do dobro da outra em meia hora. Se
uma dominasse, o outro sistema morreria; se rendesse pouco demais, seria
armadilha.

## Faucet provisório

`RECOMPENSAS` dá 1 Pergaminho por stage novo e 25 Gemas por chefe derrotado.
É generoso de propósito, para que o gacha possa ser exercitado agora. As missões
diárias e o calendário de login chegam na Fase 4 e assumem esse papel — e é
nesse momento que esses números precisam cair para o alvo do GDD, que é de 3 a 5
Pergaminhos por dia.

## Ainda não implementado

Estes números já estão em `balance.ts` mas nenhum código os consome:

- `TORRE` — crescimento por andar (Fase 3)
- `PRESTIGIO.fator` e `.expoente` — a Reconvocação em si (Fase 3)
- `OFFLINE.taxaMaximaPorUpgrade` — a escada de 60% a 85% em Ouro (Fase 3)
