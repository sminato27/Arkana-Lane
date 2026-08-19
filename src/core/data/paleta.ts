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

const PALETA_RGB = PALETA.map(hexParaRgb);

/**
 * Cor da paleta mais próxima, por distância euclidiana ponderada.
 *
 * Os pesos aproximam a sensibilidade do olho: verde pesa mais que azul. Sem
 * eles, tons de pele caem em cinza com frequência incômoda.
 */
export function corMaisProxima(r: number, g: number, b: number): string {
  let melhor = 0;
  let menorDistancia = Infinity;

  for (let i = 0; i < PALETA_RGB.length; i++) {
    const [pr, pg, pb] = PALETA_RGB[i]!;
    const distancia = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2;
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      melhor = i;
    }
  }

  return PALETA[melhor]!;
}
