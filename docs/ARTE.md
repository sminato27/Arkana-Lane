# Guia de estilo — Arkana Lane

Este documento existe para uma coisa: **fazer sessenta imagens geradas em dias
diferentes parecerem o mesmo jogo.** Coerência não vem de cada imagem ser
bonita; vem de todas obedecerem às mesmas regras.

## A regra que carrega tudo

**Toda imagem passa pela normalização antes de entrar no repositório.** O script
reduz para 96×96 com vizinho-mais-próximo, quantiza para as 32 cores da paleta e
recorta o fundo para transparente.

Isso importa porque geradores de imagem desobedecem. Pedir "pixel art de 96×96
com 32 cores" produz, na prática, uma imagem de 1024×1024 com bordas suavizadas
e onze mil cores — que é exatamente o que faz uma arte parecer gerada por IA. A
normalização torna a obediência irrelevante: o resultado é imposto depois.

Consequência prática: **gere em resolução alta e não se preocupe com a paleta.**
Preocupe-se com pose, silhueta e leitura.

## Paleta

Trinta e duas cores, definidas em `src/core/data/paleta.ts`. A rampa neutra é
compartilhada por todo mundo; o que separa as facções são quatro cores cada.

**Neutros — contorno, metal, pele, couro**

`#0B0D14` `#1B2233` `#2E3950` `#4A5875` `#6E7C9B` `#9AA7C2` `#DCE4F2`
`#6B4530` `#A9714E` `#D9A278` `#3E2C22` `#6B4E36`

**Aurora** — ordem, luz, cidadela
`#4A3410` `#A87322` `#D9A441` `#F5DC96`

**Abismo** — morte, sombra, corrupção
`#2A1740` `#5A3282` `#9B6FD6` `#D3B4F5`

**Verdejo** — natureza selvagem, feras, raízes
`#16351F` `#2F6B3D` `#4FA96E` `#A5DDA8`

**Forja** — magitek, engrenagem, cerco
`#3B1A0E` `#8A3C1C` `#D4703F` `#F2B47A`

**Arcano** — magia, energia, interface. Nunca é cor de facção.
`#0A2E36` `#1E7A8C` `#4FC9D6` `#B7F0F5`

Poucas cores por facção é o que produz identidade. Muitas produzem ruído.

## Regras de forma

| Regra | Valor | Por quê |
|---|---|---|
| Tela | 96×96, fundo transparente | Uma medida para todo campeão, inimigo e chefe |
| Ocupação | ~78 de largura por ~88 de altura | Sobra para o contorno não encostar na borda |
| Base | Pés na linha y=90 | Todos pisam no mesmo chão quando enfileirados |
| Pose | **Três quartos**, corpo angulado para a **direita**, rosto visível | Espelhar dá o lado inimigo. Ver a nota abaixo |
| Contorno | 1px de `#0B0D14`, silhueta fechada | Separa o campeão do fundo da arena |
| Luz | **De cima**, levemente à frente | Luz lateral quebraria ao espelhar para o lado inimigo |
| Sombreado | No máximo 3 tons por material | Sombra, base, brilho. Mais que isso vira borrão |
| Proporção | Cabeça ≈ 1/4,5 do corpo | Heroico com leitura de longe, sem virar chibi |
| Proibido | Suavização, gradiente, desfoque, textura fotográfica | São os quatro sinais de "alta resolução reduzida" |
| Proibido | Texto, assinatura, moldura, cenário, sombra no chão | O código desenha a sombra e o fundo |

### Por que três quartos, e não perfil

A primeira versão deste guia pedia perfil estrito. O teste mostrou que o gerador
não entrega perfil — devolve vista frontal, sempre. E, olhando o resultado, os
três quartos ficaram melhores: mostram o rosto, o que importa num jogo em que
colecionar campeão é o centro, e ainda lêem como os dois lados se encarando
quando o lado inimigo é espelhado.

Regra prática decorrente: **o campeão nunca aponta a arma para fora da tela.**
Arma, olhar e peso vão para a direita, porque é para lá que fica o inimigo.

## Inspiração: arquétipo, não desenho

Cada campeão nasce de um arquétipo de MOBA reconhecível — o hoplita solar, o
assassino encapuzado, o colosso de ossos, o atirador com rifle magitek. É isso
que faz o elenco parecer um MOBA em vez de um RPG genérico, e é a diferença
entre a arte funcionar e não funcionar.

O arquétipo é o alvo; a assinatura visual de um personagem existente não é.
Hoplita grego, necromante e caçadora de arco são iconografia com séculos ou
milênios de uso livre. Copiar o esquema de cores exato, o formato de elmo exato
ou o emblema de um personagem de outra empresa é outra coisa — e, além do risco
para um jogo que vai à loja, não acrescenta nada ao que se quer aqui.

Na prática: descreva **função, cultura e silhueta**. "Hoplita de uma ordem solar,
lança e escudo alto, elmo com crista" produz exatamente a energia desejada sem
copiar ninguém.

### Silhueta é o teste

Pinte o sprite inteiro de preto. Ainda dá para dizer qual é o papel e qual é a
arma? Se não, o desenho falhou, por mais bonito que esteja. Num celular o
jogador vê o campeão com dois centímetros de altura, em movimento.

Cada papel tem uma silhueta própria e reconhecível:

| Papel | Silhueta |
|---|---|
| Guardião | Largo, escudo grande de um lado, ombros pesados, base plantada |
| Caçador | Ágil, inclinado à frente, lâmina curta ou garra, capuz ou pelo |
| Arcanista | Manto longo e vertical, cajado ou orbe, mãos afastadas do corpo |
| Franco-atirador | Silhueta esguia, arma longa horizontal — a única linha horizontal forte |
| Sentinela | Postura ereta e calma, estandarte, lanterna ou relicário elevado |

## Regras de pose, pensando na animação

O sprite é estático; a animação vem do código. Para ela funcionar, a pose
precisa ser **neutra e centrada**:

- **Pose parada e equilibrada**, peso nos dois pés. Uma pose já em movimento
  fica estranha quando o código adiciona o avanço do ataque.
- **Pivô nos pés**, no centro horizontal. É em torno dele que o código gira,
  esmaga e estica.
- **Deixe 8px livres no topo.** O esmaga-e-estica e o pulinho do ataque usam
  esse espaço; sem ele, a cabeça é cortada.
- **Arma afastada do corpo**, visível na silhueta. O código gira a arma em torno
  do ombro no ataque, e uma arma colada no tronco não lê.
- **Nada saindo da tela.** Capa, cabelo e estandarte precisam caber inteiros.

Na Fase 5 o código adiciona: avanço e recuo no ataque, esmaga e estica, tremor e
flash branco ao levar dano, queda com giro na morte, e partículas na ultimate
com a cor da facção. Uma segunda pose por campeão — **a de conjuração**, braços
erguidos — deixa a ultimate muito melhor, mas é opcional e pode vir depois.

## Nomenclatura dos arquivos

```
public/sprites/campeoes/<id>.png          pose parada
public/sprites/campeoes/<id>-ultimate.png pose de conjuração (opcional)
public/sprites/inimigos/sentinela.png
public/sprites/inimigos/chefe.png
public/sprites/icones/faccao-<faccao>.png
public/sprites/icones/slot-<slot>.png
public/sprites/icones/moeda-<moeda>.png
```

Os `id` são os mesmos de `src/core/data/campeoes.ts`: `valmyr`, `nyxara`,
`yggren`, `vexil`, `anvara`, e assim por diante.

## Como usar um prompt

1. Gere na maior resolução que o gerador oferecer. Não peça 96×96.
2. Peça **fundo liso e contrastante** — magenta puro funciona bem, porque não
   existe na paleta e o recorte fica limpo.
3. Gere algumas variações e escolha pela **silhueta**, não pelo detalhe. O
   detalhe se perde em 96px de qualquer jeito.
4. Salve em `arte-bruta/<id>.png` e rode a normalização.
5. Confira o resultado no jogo antes de aprovar.

O que não obedecer — paleta, número de cores, suavização — a normalização
resolve. O que ela **não** resolve, e por isso importa no prompt: pose, direção
do olhar, silhueta, e o personagem caber inteiro na imagem.
