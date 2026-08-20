/**
 * Paleta mestra do jogo — 32 cores, e nenhuma a mais.
 *
 * É ela que faz tudo parecer o mesmo jogo. Cada imagem é quantizada para estas
 * cores antes de entrar no repositório, então a coerência não depende de o
 * gerador de imagem ter obedecido ao prompt: ela é imposta depois.
 *
 * A rampa neutra é compartilhada por todos os campeões (contorno, metal, pele,
 * couro). O que separa uma facção da outra são apenas quatro cores de acento.
 * Poucas cores por facção é o que produz identidade — muitas produzem ruído.
 */

export const NEUTROS = [
  '#0B0D14', // contorno, sempre esta
  '#1B2233',
  '#2E3950',
  '#4A5875',
  '#6E7C9B',
  '#9AA7C2',
  '#DCE4F2', // branco frio, o ponto mais claro da imagem
  '#6B4530', // pele escura
  '#A9714E', // pele média
  '#D9A278', // pele clara
  '#3E2C22', // couro escuro
  '#6B4E36', // couro claro
] as const;

/** Quatro tons por facção: sombra, base, meio, brilho. */
export const FACCAO_AURORA = ['#4A3410', '#A87322', '#D9A441', '#F5DC96'] as const;
export const FACCAO_ABISMO = ['#2A1740', '#5A3282', '#9B6FD6', '#D3B4F5'] as const;
export const FACCAO_VERDEJO = ['#16351F', '#2F6B3D', '#4FA96E', '#A5DDA8'] as const;
export const FACCAO_FORJA = ['#3B1A0E', '#8A3C1C', '#D4703F', '#F2B47A'] as const;

/** Ciano arcano: efeitos mágicos, energia, interface. Nunca é cor de facção. */
export const ARCANO = ['#0A2E36', '#1E7A8C', '#4FC9D6', '#B7F0F5'] as const;

export const PALETA = [
  ...NEUTROS,
  ...FACCAO_AURORA,
  ...FACCAO_ABISMO,
  ...FACCAO_VERDEJO,
  ...FACCAO_FORJA,
  ...ARCANO,
] as const;

export const RAMPA_POR_FACCAO = {
  aurora: FACCAO_AURORA,
  abismo: FACCAO_ABISMO,
  verdejo: FACCAO_VERDEJO,
  forja: FACCAO_FORJA,
} as const;

/** Lado do sprite em pixels. Todo campeão, inimigo e chefe usa esta medida. */
export const LADO_SPRITE = 96;

export function hexParaRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Cores disponíveis para quantizar um sprite.
 *
 * Sem facção, tudo vale. **Com facção, só os neutros, a rampa dela e o arcano.**
 *
 * A restrição não é preciosismo: as rampas de Aurora e Forja são vizinhas no
 * espectro, e sem ela o dourado de um campeão de Aurora cai no cobre da Forja e
 * a facção deixa de se ler pela cor — que é justamente o trabalho que a cor tem
 * neste jogo.
 */
export function coresPara(
  faccao?: keyof typeof RAMPA_POR_FACCAO,
  secundaria?: keyof typeof RAMPA_POR_FACCAO,
): readonly string[] {
  if (!faccao) return PALETA;
  return [
    ...NEUTROS,
    ...RAMPA_POR_FACCAO[faccao],
    ...(secundaria ? RAMPA_POR_FACCAO[secundaria] : []),
    ...ARCANO,
  ];
}

function paraHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/**
 * A paleta com um degrau intermediário entre cada par de tons de uma rampa.
 *
 * Serve para **cenário**, não para campeão. Um céu de trezentos pixels de altura
 * em quatro tons vira quatro faixas chapadas; o campeão, em 96px, não tem espaço
 * para banda nenhuma e fica melhor com poucos tons bem separados.
 *
 * Os degraus são a média de duas cores que já existem, então nada de fora entra:
 * o fundo continua sendo feito das mesmas cores dos personagens, só que com o
 * dobro de resolução tonal.
 */
export function paletaDeFundo(): readonly string[] {
  const rampas = [NEUTROS, FACCAO_AURORA, FACCAO_ABISMO, FACCAO_VERDEJO, FACCAO_FORJA, ARCANO];
  const saida = new Set<string>();

  for (const rampa of rampas) {
    for (let i = 0; i < rampa.length; i++) {
      saida.add(rampa[i]!);
      if (i + 1 >= rampa.length) continue;
      const a = hexParaRgb(rampa[i]!);
      const b = hexParaRgb(rampa[i + 1]!);
      saida.add(paraHex([0, 1, 2].map((c) => Math.round((a[c]! + b[c]!) / 2)) as [number, number, number]));
    }
  }

  return [...saida];
}

/**
 * Cor mais próxima dentro de um conjunto, por distância euclidiana ponderada.
 *
 * Os pesos aproximam a sensibilidade do olho: verde pesa mais que azul. Sem
 * eles, tons de pele caem em cinza com frequência incômoda.
 */
export function corMaisProximaEm(
  r: number,
  g: number,
  b: number,
  candidatas: readonly string[],
): string {
  let melhor = 0;
  let menorDistancia = Infinity;

  for (let i = 0; i < candidatas.length; i++) {
    const [pr, pg, pb] = hexParaRgb(candidatas[i]!);
    const distancia = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2;
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      melhor = i;
    }
  }

  return candidatas[melhor]!;
}

export function corMaisProxima(
  r: number,
  g: number,
  b: number,
  faccao?: keyof typeof RAMPA_POR_FACCAO,
  secundaria?: keyof typeof RAMPA_POR_FACCAO,
): string {
  return corMaisProximaEm(r, g, b, coresPara(faccao, secundaria));
}

/** Largura e altura do cenário pintado, na mesma grade de pixel dos sprites. */
export const LARGURA_CENARIO = 320;
export const ALTURA_CENARIO = 560;
