# Cenário 1 — Baixios de Aurora

Fundo do capítulo 1 (stages 1–20). É a primeira coisa que o jogador vê, e é ela
que precisa dizer "MOBA" antes de qualquer texto.

## Por que a primeira tentativa saiu genérica

O erro foi do prompt, não do gerador — ele obedeceu tudo que eu pedi. Cinco
defeitos, e quatro deles eu mesmo pedi:

1. **Simetria de espelho.** Torre esquerda igual à direita, calçada centralizada,
   cidadela centralizada, feixe de luz centralizado. Simetria perfeita lê como
   imagem gerada, não como lugar. Lugar de verdade é assimétrico.
2. **Ponto de fuga no centro.** Pedi uma calçada indo embora em direção ao
   horizonte. Isso é uma *estrada*, e estrada é o oposto de arena: os dois times
   se encaram na horizontal, então eles ficam atravessados no corredor. A câmera
   de auto-battler olha o campo **de lado**, como um palco.
3. **Valor tonal invertido — o pior dos cinco.** Pedi lajota pálida, e o chão
   saiu mais claro que qualquer campeão. O Valmyr é violeta e ferro escuro: sobre
   esse chão ele vira uma mancha preta. Num jogo cujo coração é a coleção de
   personagens, o fundo tem que ser o tom **médio-escuro** e os personagens os
   pontos claros. Nunca o contrário.
4. **"Faixa central vazia" entendida como vazia de tudo.** Eu queria sem
   obstrução vertical; saiu sem informação nenhuma — 45% da imagem é lajota lisa.
5. **Nada lê MOBA.** Torre de pedra e castelo distante é fantasia genérica. O que
   entrega MOBA é vocabulário específico: torre de rota com anel de energia,
   runas marcando a rota, arbusto denso nas bordas.

Além disso, o chão pisável começou em 56% da altura, o que deixou meia tela de
cenário sem ninguém. O certo é **38%**.

## A composição não é escolha do gerador

O código posiciona os lutadores em porcentagens fixas. O cenário **tem que
obedecer**, senão os campeões flutuam ou afundam. Medidas do topo da imagem:

| Faixa | O quê | Regra |
|---|---|---|
| 0–30% | Céu e distância | Silhuetas ao longe, nada mais |
| **30%** | **Linha do horizonte** | Fixa |
| 30–38% | Fundo próximo | Estruturas altas, **só nas bordas** |
| **38%** | **Onde o chão pisável começa** | É o `chaoDe` em `src/ui/cenario.ts` |
| 38–100% | Palco de combate | Textura e cor à vontade, **nada alto** |

A regra que mais importa: da faixa dos 38% para baixo, **nada de vertical entre
15% e 85% da largura**. Textura, runa, poça, rachadura, mancha de cor — tudo
isso pode e deve. O que não pode é qualquer coisa que se levante do chão, porque
fica atrás do campeão e some, ou briga com ele pela leitura.

## Prompt v2

```
A pixel-art background painting for a fantasy MOBA battle arena, seen from a
SIDE-ON stage camera. Vertical portrait composition, 9:16. Empty arena — NO
characters, NO creatures, NO people, NO silhouettes of people anywhere.

PLACE — "the Aurora Shallows":
A wide flooded stone battle-platform on a contested lane, at dusk. Dark wet
basalt flagstones inlaid with worn golden rune-lines. Shallow black water pools
between the stones. Warm gold light from low sun, cold cyan light from arcane
runes. The mood is heavy, humid and battle-worn — ground that has been fought
over for a very long time.

CAMERA — this is the most important instruction:
The view is a SIDE-ON STAGE, like a fighting game stage or a theatre set. The
ground plane runs LEFT-TO-RIGHT across the image, flat and horizontal. Do NOT
draw a road, path, causeway or corridor receding toward a central vanishing
point. Do NOT use one-point perspective aimed at the middle of the frame. There
is no path leading away from the viewer.

STRICT VERTICAL COMPOSITION, measured from the top of the image:
- 0% to 30%: dusk sky, deep blue-grey at the top warming to dull amber near the
  horizon. A few hard-edged clouds. Low on the horizon, small and distant, the
  broken skyline of a drowned fortress city.
- At 30%: the horizon line.
- 30% to 38%: near background, at the LEFT and RIGHT EDGES ONLY. These two edges
  must NOT mirror each other:
  * LEFT EDGE: a tall intact lane turret of dark stone, with a slowly rotating
    RING of golden energy floating around its top and a lit brazier at its base.
  * RIGHT EDGE: something completely different — the COLLAPSED, broken stump of
    a second turret, half sunk in the water, its energy ring shattered into
    floating fragments, dark and unlit.
  Dense dark thickets of tall marsh reeds fill the far left and far right
  corners, taller and denser on the right.
- 38% to 100%: the combat stage. A broad, flat, open expanse of DARK WET
  flagstones running left to right. Rich surface detail, all of it FLAT: long
  cracks, shallow black puddles reflecting gold and cyan, patches of pale silt,
  scattered pebbles, one long GOLDEN RUNE-LINE inlaid into the stone running
  horizontally across the width, glowing faintly.

CRITICAL EMPTY ZONE:
Below 38%, the strip from 15% to 85% of the image width must contain NOTHING
that stands up. No towers, no trees, no rocks, no pillars, no statues, no
banners, no debris piles, no fences, no walls, no crates. Only flat ground
detail lying on the surface. Everything vertical goes to the extreme left and
right edges, or above the horizon.

VALUE AND CONTRAST — critical:
The ground must be MID-DARK to DARK in value, clearly DARKER than any character
would be. Dark wet basalt, deep grey-blue and deep brown, not pale sand and not
white stone. The bright accents are only the small gold rune glow, the brazier
flame, and the reflections in the puddles. The image should read as a dark stage
lit by a few warm points — a character standing on it must pop out, not sink in.

COLOR DIRECTION:
Dark blue-grey stone dominates (#0B0D14, #1B2233, #2E3950, #4A5875).
Gold used only as glowing accents on runes, the turret ring and the brazier
(#A87322, #D9A441, #F5DC96). Cyan only in arcane reflections and the shattered
ring fragments (#1E7A8C, #4FC9D6). Deep muted green in the reeds (#16351F,
#2F6B3D). Warm dark brown in silt and mud (#3E2C22, #6B4E36).

RENDERING:
Crisp pixel art in the style of a 16-bit console stage background. Hard-edged
shapes, flat blocks of color, at most three or four tones per material. No
anti-aliasing, no soft gradients, no blur, no airbrushing, no photographic
texture, no painterly brushwork.

ASYMMETRY IS REQUIRED. The left half and the right half of this image must not
be mirror images of each other. Different structures, different heights,
different amounts of vegetation, different lighting on each side.

Clean background art only: no characters, no monsters, no people, no text, no
signature, no watermark, no UI elements, no frame, no border, no vignette.
```

## Depois de gerar

```
npm run cenario arte-bruta/baixios.png src/assets/cenarios/baixios-de-aurora.png
```

O arquivo precisa se chamar exatamente `baixios-de-aurora.png` — é o `id` em
`src/ui/cenario.ts`, e o glob monta o resto sozinho.

**Se o chão pisável não cair nos 38%**, ajuste `chaoDe` do cenário em
`src/ui/cenario.ts`. É uma linha, e é ela que faz os campeões pisarem no chão
desenhado em vez de na água.

Os outros quatro ids, para quando chegar a vez deles: `mata-sussurrante`,
`fossa-cinerea`, `fundicoes-de-ferro-sol`, `passo-vitral`.

## Como conferir

```
npm run check:navegador
```

A travessia mede o retângulo de cada lutador e falha se algum vazar pela borda
ou atravessar o campo. O que ela **não** vê é se os pés caíram no chão pintado e
se os campeões estão lendo por cima do fundo — isso é olho, no print
`tmp-prints/arena-limpa.png`.
