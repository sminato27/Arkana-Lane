# Valmyr — Guardião de Aurora

**Arquétipo:** hoplita de uma ordem solar. Lança curta e pesada, escudo alto,
elmo com crista. É o mesmo território de um Pantheon — falange, sol, arma
arremessável — pela função e pela silhueta, não pelo desenho.

**O que dá identidade própria a ele** (e resolve o "clichê, tudo da mesma cor"):

| Elemento | Decisão | Por quê |
|---|---|---|
| Escudo | Um **caco de sol caído**: placa dourada grossa e irregular, rachada, com luz ciano vazando pelas fendas | Substitui o aspis redondo. A silhueta quebrada é reconhecível a dois centímetros de altura |
| Manto | **Violeta profundo**, não dourado | O contraste que faltava. Ouro contra violeta separa o corpo do fundo e mata a monocromia |
| Braços | Um **blindado**, o outro **nu e cicatrizado** | Assimetria. É o que impede a leitura de "armadura genérica" |
| Crista | Não é crina: é **luz solidificada**, ciano, em lâmina | Único no elenco, e liga o elmo ao escudo pela mesma luz |
| Lança | Curta e pesada, de arremesso — não pique longo | Silhueta de guardião, não de lanceiro de linha |

**Facção:** Aurora (ouro) com secundária Abismo (violeta) e acentos Arcano (ciano).

## Prompt

```
A single full-body pixel-art character sprite of one fantasy warrior, front-three-quarter
view, body and gaze angled toward the RIGHT side of the frame.

ONE FIGURE ONLY. Not a turnaround sheet, not multiple views, not a reference sheet,
not a grid, not front/side/back panels. Exactly one character, standing alone, centered.

CHARACTER — "the sun-shard hoplite":
A grim veteran soldier of a solar order. Heroic proportions, head about one-fourth
and a half of total body height. Standing at rest, balanced, weight evenly on both
feet, facing right.

His shield is the defining element: a THICK, IRREGULAR, BROKEN SLAB of golden metal
shaped like a shard torn from a fallen sun — not a round shield, not a kite shield.
Jagged upper edge. Deep fissures run across it, and pale CYAN arcane light bleeds out
from inside the cracks, as if something still burning is trapped in the metal. He
holds it forward on his left arm, which is fully armored in dark plate and gold trim.

His right arm is BARE — no armor, no sleeve — muscular and covered in old pale scars,
gripping a SHORT, HEAVY THROWING SPEAR held low and angled toward the right of frame,
away from his body so the weapon reads clearly in silhouette.

He wears a DEEP VIOLET cloak, weathered and torn at the hem, clasped at one shoulder.
The violet is the dominant fabric color and must clearly contrast against the gold
armor pieces — do not make the whole figure gold, do not make the cloak gold or red.

His helmet is dark metal, open-faced, showing a hard bearded face and one scar across
the brow. Its crest is NOT horsehair and NOT feathers: it is a thin upright BLADE OF
SOLIDIFIED CYAN LIGHT, glowing faintly, matching the light in the shield's cracks.

Armor: dark iron plate with gold edging over the chest and greaves, worn leather
straps, dented and battle-used. Restrained gold — accents and edges, not full plating.

COLOR DIRECTION — three families only, in this order of dominance:
1. Deep violet cloak (#2A1740, #5A3282, #9B6FD6, #D3B4F5)
2. Gold and dark iron armor and shield (#4A3410, #A87322, #D9A441, #F5DC96 over
   #1B2233, #2E3950, #4A5875)
3. Cyan arcane light in the shield cracks and helmet crest, used sparingly as the
   brightest points in the image (#1E7A8C, #4FC9D6, #B7F0F5)
Skin in warm mid brown (#A9714E, #D9A278). Leather in dark brown (#3E2C22, #6B4E36).

RENDERING:
Crisp pixel art, hard-edged, no anti-aliasing, no soft gradients, no blur, no
airbrushing, no photographic texture. Flat blocks of color with at most three tones
per material: shadow, base, highlight. Clean 1-pixel dark outline around the whole
silhouette. Lighting comes from DIRECTLY ABOVE and slightly in front — top surfaces
lit, undersides in shadow. No side lighting, no rim light from the left or right.

COMPOSITION:
Solid pure magenta background (#FF00FF), completely flat, nothing else on it.
The full character fits inside the frame with clear empty margin on all four sides.
Nothing is cropped: the entire cloak, the entire spear, the entire shield, both feet
are fully visible. Leave generous empty space above the helmet crest.
No ground, no shadow on the ground, no scenery, no floor line, no platform.
No text, no signature, no watermark, no frame, no border, no UI, no color swatches,
no labels, no arrows, no annotations.

Read this again: exactly ONE character in ONE pose. One single sprite.
```

## Depois de gerar

```
npm run arte arte-bruta/valmyr.png src/assets/sprites/campeoes/valmyr.png -- --faccao=aurora --secundaria=abismo
```

Se o gerador insistir na folha de rotação, acrescente `--figura=1` (ou 2, 3) para
escolher qual vista usar — o normalizador separa por colunas vazias.

O relatório imprime quantas das cores disponíveis foram usadas. **Abaixo de 14 é
sinal de monocromia** — foi o que aconteceu na primeira versão dele.
