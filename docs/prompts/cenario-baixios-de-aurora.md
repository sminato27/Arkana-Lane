# Cenário 1 — Baixios de Aurora

Fundo do capítulo 1 (stages 1–20). É a primeira coisa que o jogador vê, e é ela
que precisa dizer "MOBA" antes de qualquer texto.

## A composição não é escolha do gerador

O código já posiciona os lutadores em porcentagens fixas da tela. O cenário
**tem que obedecer a essas porcentagens**, senão os campeões flutuam acima do
chão ou afundam nele. Medidas a partir do topo da imagem:

| Faixa | O quê | Regra |
|---|---|---|
| 0–32% | Céu e distância | Onde vive a silhueta da cidadela |
| **32%** | **Linha do horizonte** | Fixa. É onde o chão começa |
| 32–58% | Meio-campo | Torres e estruturas **só nas bordas esquerda e direita** |
| 58–100% | Chão de combate | **Liso.** É aqui que os cinco de cada lado pisam |

A regra que mais importa: **a faixa central vertical (dos 20% aos 80% da largura)
não pode ter nada alto abaixo do horizonte.** Torre, árvore, pedra grande no meio
fica atrás do campeão e some — ou pior, briga com ele pela leitura.

Vocabulário de MOBA que faz o cenário ser reconhecível sem copiar nada: uma
**rota** de pedra atravessando a água, uma **torre de guarda** em cada borda, o
**brilho do nexo** no horizonte, e mato alto nas quinas fazendo as vezes do
arbusto.

## Prompt

```
A pixel-art background painting for a fantasy battle arena. Vertical portrait
composition, 9:16. Empty battlefield — NO characters, NO creatures, NO people
anywhere in the image.

PLACE — "the Aurora Shallows":
A flooded stone causeway at the foot of a great sunlit citadel. Ankle-deep still
water spreads across cracked pale-stone flagstones. Golden late-afternoon light.
The mood is calm, warm and slightly melancholic — a fortified road that has been
fought over many times.

STRICT VERTICAL COMPOSITION, measured from the top of the image:
- Top 0% to 32%: sky. Warm dusty blue fading to pale gold near the horizon, with
  a few flat-edged clouds. Silhouetted on the far horizon, small and distant: the
  outline of a walled citadel with tall towers, and a single narrow beam of pale
  CYAN light rising from its center into the sky.
- At exactly 32%: the horizon line, where water and land meet the sky.
- 32% to 58%: middle distance. A broad causeway of pale stone slabs runs toward
  the viewer through shallow water. On the FAR LEFT EDGE and FAR RIGHT EDGE only,
  one ruined stone guard tower each, weathered, with a small golden brazier
  burning at its top. Tall reeds and marsh grass clustered in the left and right
  corners.
- 58% to 100%: the foreground floor. Wide, FLAT, OPEN and nearly EMPTY — worn
  pale flagstones with thin cracks and shallow puddles reflecting the gold sky.
  Only low, flat detail here: cracks, wet patches, a few scattered small pebbles
  and one broken flagstone.

CRITICAL EMPTY ZONE:
The central vertical strip of the image — from 20% to 80% of the width, below the
horizon — must contain NOTHING tall. No towers, no trees, no rocks, no pillars,
no statues, no banners, no debris piles, no fences in that strip. Everything that
stands up goes to the extreme left and right edges, or on the far horizon.
This strip is where the characters will stand and it must read as open ground.

COLOR DIRECTION:
Warm gold and pale stone dominate (#4A3410, #A87322, #D9A441, #F5DC96).
Cool blue-grey neutrals for stone, water and distance (#1B2233, #2E3950, #4A5875,
#6E7C9B, #9AA7C2, #DCE4F2). Cyan only for the distant citadel beam and the glint
on the water (#1E7A8C, #4FC9D6). A few muted greens in the marsh grass at the
edges (#2F6B3D, #4FA96E). Keep the overall palette limited and harmonious.

RENDERING:
Crisp pixel art in the style of a 16-bit console background. Hard-edged shapes,
flat blocks of color, at most three or four tones per material. No anti-aliasing,
no soft gradients, no blur, no airbrushing, no photographic texture, no painterly
brushwork. Lighting from above and from the distant horizon.

The image must be clean background art only: no characters, no monsters, no
silhouettes of people, no text, no signature, no watermark, no UI elements, no
frame, no border, no vignette, no letterboxing.
```

## Depois de gerar

```
npm run cenario arte-bruta/baixios.png src/assets/cenarios/baixios-de-aurora.png
```

O arquivo precisa se chamar exatamente `baixios-de-aurora.png` — é o `id` em
`src/ui/cenario.ts`, e o glob monta o resto sozinho. Assim que ele existir, a
arena troca o gradiente pela pintura e o `.arena` ganha a classe `pintada`.

Os outros quatro ids, para quando chegar a vez deles: `mata-sussurrante`,
`fossa-cinerea`, `fundicoes-de-ferro-sol`, `passo-vitral`.

## Como conferir se a composição bateu

```
npm run check:navegador
```

A travessia mede o retângulo de cada lutador. O que ela **não** vê é se os pés
caíram no chão pintado — isso é olho, no print `tmp-prints/arena-limpa.png`. Se o
horizonte da arte não estiver nos 32%, o ajuste é de uma linha: `--horizonte` em
`src/ui/tela.css`.
