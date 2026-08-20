/**
 * Normaliza arte gerada para o padrão do jogo.
 *
 * Existe porque gerador de imagem não obedece. Pedir "pixel art 96×96 com 32
 * cores" devolve, na prática, 1024×1024 com bordas suavizadas e onze mil cores
 * — que é precisamente o que faz uma arte parecer feita por IA.
 *
 * Aqui a coerência é imposta, não pedida:
 *   1. recorta o fundo (magenta, ou a cor dos cantos) para transparente;
 *   2. apara o excesso e centraliza o personagem com os pés na base;
 *   3. reduz para 96×96 com vizinho-mais-próximo, sem suavizar;
 *   4. quantiza cada pixel para a cor mais próxima da paleta de 32.
 *
 * Uso:
 *   node scripts/normalizar-arte.mjs arte-bruta/valmyr.png public/sprites/campeoes/valmyr.png
 *   node scripts/normalizar-arte.mjs arte-bruta            public/sprites/campeoes
 */
import sharp from 'sharp';
import { readdir, mkdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { corMaisProxima, coresPara, hexParaRgb, LADO_SPRITE } from '../src/core/data/paleta.ts';

const LIMIAR_FUNDO = 90; // distância de cor até o fundo para considerar recorte
const MARGEM_TOPO = 4; // px livres acima da cabeça, no sprite final
const BASE = 92; // linha do chão dentro dos 96px
const MARGEM_LATERAL = 2;

/** Cor de fundo deduzida dos quatro cantos, com magenta como preferida. */
function corDeFundo(dados, largura, altura, canais) {
  const cantos = [
    [0, 0],
    [largura - 1, 0],
    [0, altura - 1],
    [largura - 1, altura - 1],
  ];

  const amostras = cantos.map(([x, y]) => {
    const i = (y * largura + x) * canais;
    return [dados[i], dados[i + 1], dados[i + 2]];
  });

  // Magenta puro é o fundo recomendado no guia: não existe na paleta.
  const magenta = amostras.find(([r, g, b]) => r > 200 && g < 80 && b > 200);
  if (magenta) return magenta;

  return amostras[0];
}

const distancia = (a, b) =>
  Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** Largura mínima de um vão vazio para contar como separação entre figuras. */
const VAO_MINIMO = 12;

/**
 * Divide a imagem em figuras usando colunas totalmente vazias como separador.
 *
 * Folha de rotação é sempre horizontal, então isso basta e é muito mais simples
 * que detectar componentes conexos.
 */
function separarFiguras(opaco, largura, minX, maxX) {
  const colunaTemPixel = [];
  for (let x = minX; x <= maxX; x++) {
    let achou = false;
    for (let y = 0; y < opaco.length / (largura * 4); y++) {
      if (opaco[(y * largura + x) * 4 + 3] !== 0) {
        achou = true;
        break;
      }
    }
    colunaTemPixel.push(achou);
  }

  const figuras = [];
  let inicio = null;
  let vazias = 0;

  for (let i = 0; i < colunaTemPixel.length; i++) {
    if (colunaTemPixel[i]) {
      if (inicio === null) inicio = i;
      vazias = 0;
    } else if (inicio !== null) {
      vazias += 1;
      if (vazias >= VAO_MINIMO) {
        figuras.push({ de: minX + inicio, ate: minX + i - vazias });
        inicio = null;
        vazias = 0;
      }
    }
  }
  if (inicio !== null) figuras.push({ de: minX + inicio, ate: maxX });

  return figuras.length > 0 ? figuras : [{ de: minX, ate: maxX }];
}

async function normalizar(entrada, saida) {
  // As dimensões vêm do buffer, não de `metadata()`: metadata descreve o
  // arquivo de origem, e `ensureAlpha` muda a contagem de canais depois disso.
  // Confiar no metadata aqui produz leitura desalinhada e a imagem sai listrada.
  const { data: dados, info } = await sharp(entrada)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  const fundo = corDeFundo(dados, width, height, channels);

  // Passo 1 e 2: recorta o fundo e acha a caixa que contém o personagem.
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  const opaco = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const px = [dados[i], dados[i + 1], dados[i + 2]];
      const alfa = channels === 4 ? dados[i + 3] : 255;
      const ehFundo = alfa < 16 || distancia(px, fundo) < LIMIAR_FUNDO;

      const j = (y * width + x) * 4;
      opaco[j] = px[0];
      opaco[j + 1] = px[1];
      opaco[j + 2] = px[2];
      opaco[j + 3] = ehFundo ? 0 : 255;

      if (!ehFundo) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) throw new Error(`Nada sobrou depois de recortar o fundo: ${entrada}`);

  // Geradores insistem em devolver folha de rotação com várias vistas, mesmo
  // quando o prompt pede uma só. Em vez de brigar com o prompt, separamos aqui:
  // colunas inteiramente vazias dividem a imagem em figuras, e `--figura N`
  // escolhe qual usar, contando da esquerda para a direita a partir de 1.
  const figuras = separarFiguras(opaco, width, minX, maxX);
  if (figuras.length > 1) {
    console.log(`   ${figuras.length} figuras detectadas; usando a ${figuraEscolhida}ª`);
  }
  const faixa = figuras[Math.min(figuraEscolhida, figuras.length) - 1] ?? { de: minX, ate: maxX };

  // Recalcula a altura só dentro da figura escolhida.
  let topo = height;
  let base = -1;
  for (let y = 0; y < height; y++) {
    for (let x = faixa.de; x <= faixa.ate; x++) {
      if (opaco[(y * width + x) * 4 + 3] !== 0) {
        if (y < topo) topo = y;
        if (y > base) base = y;
        break;
      }
    }
  }

  minX = faixa.de;
  maxX = faixa.ate;
  minY = topo;
  maxY = base;

  const larguraCorte = maxX - minX + 1;
  const alturaCorte = maxY - minY + 1;

  // Passo 3: reduz mantendo proporção, com vizinho-mais-próximo.
  //
  // A escala respeita as DUAS dimensões. Escalar só pela altura corta os lados
  // de qualquer campeão mais largo que alto — uma lança na diagonal basta para
  // isso. Quem é largo termina mais baixo, e está certo assim: melhor um pouco
  // menor do que com a arma decepada.
  const alturaMaxima = BASE - MARGEM_TOPO;
  const larguraMaxima = LADO_SPRITE - 2 * MARGEM_LATERAL;
  const escala = Math.min(alturaMaxima / alturaCorte, larguraMaxima / larguraCorte);

  const alturaAlvo = Math.max(1, Math.round(alturaCorte * escala));
  const larguraFinal = Math.max(1, Math.round(larguraCorte * escala));

  const reduzida = await sharp(opaco, { raw: { width, height, channels: 4 } })
    .extract({ left: minX, top: minY, width: larguraCorte, height: alturaCorte })
    .resize(larguraFinal, alturaAlvo, { kernel: 'nearest', fit: 'fill' })
    .raw()
    .toBuffer();

  // Passo 4: quantiza para a paleta e assenta na tela de 96×96, pés na base.
  const tela = Buffer.alloc(LADO_SPRITE * LADO_SPRITE * 4, 0);
  const deslocX = Math.round((LADO_SPRITE - larguraFinal) / 2);
  const deslocY = BASE - alturaAlvo;
  const usadas = new Set();

  for (let y = 0; y < alturaAlvo; y++) {
    for (let x = 0; x < larguraFinal; x++) {
      const i = (y * larguraFinal + x) * 4;
      if (reduzida[i + 3] < 128) continue;

      const destX = deslocX + x;
      const destY = deslocY + y;
      if (destX < 0 || destX >= LADO_SPRITE || destY < 0 || destY >= LADO_SPRITE) continue;

      const hex = corMaisProxima(reduzida[i], reduzida[i + 1], reduzida[i + 2], faccao, secundaria);
      usadas.add(hex);
      const [r, g, b] = hexParaRgb(hex);

      const j = (destY * LADO_SPRITE + destX) * 4;
      tela[j] = r;
      tela[j + 1] = g;
      tela[j + 2] = b;
      tela[j + 3] = 255;
    }
  }

  await mkdir(path.dirname(saida), { recursive: true });
  await sharp(tela, { raw: { width: LADO_SPRITE, height: LADO_SPRITE, channels: 4 } })
    // `dither: 0` é obrigatório. O quantizador do sharp aplica Floyd-Steinberg
    // por padrão, e isso desfaz a quantização feita acima: onde deveria haver
    // um bloco de cor sólida aparece um padrão de pontos, que é exatamente o
    // ruído que o guia de estilo proíbe.
    .png({ compressionLevel: 9, palette: true, dither: 0, colours: coresPara(faccao, secundaria).length })
    .toFile(saida);

  return { cores: usadas.size, largura: larguraFinal, altura: alturaAlvo };
}

const argumentos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opcaoFigura = process.argv.find((a) => a.startsWith('--figura='));
const opcaoFaccao = process.argv.find((a) => a.startsWith('--faccao='));
const faccao = opcaoFaccao ? opcaoFaccao.split('=')[1] : undefined;
const opcaoSecundaria = process.argv.find((a) => a.startsWith('--secundaria='));
const secundaria = opcaoSecundaria ? opcaoSecundaria.split('=')[1] : undefined;
const figuraEscolhida = opcaoFigura ? Number(opcaoFigura.split('=')[1]) : 1;
const [entrada, saida] = argumentos;
if (!entrada || !saida) {
  console.error('Uso: node scripts/normalizar-arte.mjs <entrada> <saida> [--figura=N]');
  process.exit(1);
}

const ehPasta = existsSync(entrada) && statSync(entrada).isDirectory();
const arquivos = ehPasta
  ? (await readdir(entrada)).filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
  : [null];

let falhas = 0;
for (const arquivo of arquivos) {
  const de = arquivo ? path.join(entrada, arquivo) : entrada;
  const para = arquivo ? path.join(saida, `${path.parse(arquivo).name}.png`) : saida;

  try {
    const r = await normalizar(de, para);
    console.log(
      `ok  ${path.basename(para)}  ${r.largura}x${r.altura} dentro de ${LADO_SPRITE}  ${r.cores} de ${coresPara(faccao, secundaria).length} cores`,
    );
  } catch (erro) {
    falhas += 1;
    console.error(`falha  ${de}  ${erro.message}`);
  }
}

process.exit(falhas > 0 ? 1 : 0);
