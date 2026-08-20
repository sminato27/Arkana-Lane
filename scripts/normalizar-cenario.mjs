/**
 * Normaliza um cenário de arena para o padrão do jogo.
 *
 * É primo do `normalizar-arte.mjs`, mas as regras são outras porque o trabalho é
 * outro: aqui nada é recortado nem centralizado — o cenário ocupa a tela inteira
 * — e a paleta ganha um degrau intermediário entre cada par de tons.
 *
 * O degrau existe por um motivo concreto: um céu de quinhentos pixels de altura
 * em quatro tons vira quatro faixas chapadas. Um campeão de 96px não tem espaço
 * para banda nenhuma, e por isso continua nos 32 tons originais.
 *
 * Uso:
 *   node scripts/normalizar-cenario.mjs bruta/baixios.png src/assets/cenarios/baixios-de-aurora.png
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  corMaisProximaEm,
  hexParaRgb,
  paletaDeFundo,
  LARGURA_CENARIO,
  ALTURA_CENARIO,
} from '../src/core/data/paleta.ts';

const PALETA = paletaDeFundo();

async function normalizar(entrada, saida) {
  // Preenche a tela inteira: o cenário é fundo, e uma faixa vazia na lateral
  // apareceria como borda preta no jogo.
  const { data, info } = await sharp(entrada)
    .removeAlpha()
    .resize(LARGURA_CENARIO, ALTURA_CENARIO, { kernel: 'nearest', fit: 'cover', position: 'centre' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tela = Buffer.alloc(LARGURA_CENARIO * ALTURA_CENARIO * 3);
  const usadas = new Set();

  for (let i = 0; i < LARGURA_CENARIO * ALTURA_CENARIO; i++) {
    const j = i * info.channels;
    const hex = corMaisProximaEm(data[j], data[j + 1], data[j + 2], PALETA);
    usadas.add(hex);
    const [r, g, b] = hexParaRgb(hex);
    tela[i * 3] = r;
    tela[i * 3 + 1] = g;
    tela[i * 3 + 2] = b;
  }

  await mkdir(path.dirname(saida), { recursive: true });
  await sharp(tela, { raw: { width: LARGURA_CENARIO, height: ALTURA_CENARIO, channels: 3 } })
    // `dither: 0` pelo mesmo motivo dos sprites: o Floyd-Steinberg do sharp
    // desfaz a quantização feita acima e devolve ruído onde deveria haver bloco.
    .png({ compressionLevel: 9, palette: true, dither: 0, colours: PALETA.length })
    .toFile(saida);

  return { cores: usadas.size };
}

const [entrada, saida] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!entrada || !saida) {
  console.error('Uso: node scripts/normalizar-cenario.mjs <entrada> <saida>');
  process.exit(1);
}

try {
  const r = await normalizar(entrada, saida);
  console.log(
    `ok  ${path.basename(saida)}  ${LARGURA_CENARIO}x${ALTURA_CENARIO}  ${r.cores} de ${PALETA.length} cores`,
  );
} catch (erro) {
  console.error(`falha  ${entrada}  ${erro.message}`);
  process.exit(1);
}
