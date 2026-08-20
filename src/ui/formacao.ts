import type { Linha } from '../core/domain/tipos.ts';

/**
 * Posições da formação na arena.
 *
 * Dois na frente e três atrás, escalonados em profundidade: quem está mais ao
 * fundo aparece mais acima na tela e menor. É o truque de perspectiva que os
 * auto-battlers usam para caber cinco personagens numa tela de celular sem
 * virar uma fila.
 *
 * **`x` é porcentagem da metade do lado, medida da borda externa para o centro.**
 * Zero é a lateral da tela, 100 é a linha do meio. Medir sobre a arena inteira
 * era o que jogava a linha de trás para fora da tela e deixava os dois lados
 * assimétricos: o mesmo número valia meia tela para um e a tela toda para o
 * outro.
 */
export interface Posicao {
  /** 0 = borda externa do próprio lado, 100 = linha central. */
  x: number;
  /** Distância do topo da faixa de combate, em %. */
  y: number;
  /** Escala do sprite, derivada de `y`. */
  escala: number;
}

/**
 * Escala pela altura na tela, e não pela linha da formação.
 *
 * O chão é um plano em perspectiva: o que está mais embaixo está mais perto da
 * câmera, seja da frente ou de trás. Amarrar a escala à linha produzia um
 * campeão da retaguarda grande na frente de um da vanguarda pequeno.
 */
function escalaPara(y: number): number {
  return Number((0.78 + (y / 100) * 0.3).toFixed(3));
}

const FRENTE: readonly (readonly [number, number])[] = [
  [78, 44],
  [72, 78],
];

const TRAS: readonly (readonly [number, number])[] = [
  [48, 24],
  [34, 54],
  [42, 92],
];

/**
 * Limites de `x` que mantêm o sprite dentro do que se pode ver.
 *
 * O mínimo é rígido: a borda externa é a borda da tela, e passar dela corta o
 * campeão pela metade. O máximo é folgado de propósito — a linha de frente
 * *deve* encostar na do adversário, porque é o encontro no meio do campo que lê
 * como choque de exércitos em vez de dois grupos parados se olhando.
 */
const X_MINIMO = 34;
const X_MAXIMO = 78;

/**
 * Distribui as unidades pelas posições, respeitando a linha de cada uma.
 *
 * Se um lado tiver mais unidades numa linha do que há posições, as excedentes
 * reaproveitam as posições em ciclo, deslocadas, em vez de sumirem da tela.
 */
export function posicionar(linhas: readonly Linha[]): Posicao[] {
  let usadasFrente = 0;
  let usadasTras = 0;

  return linhas.map((linha) => {
    const fonte = linha === 'frente' ? FRENTE : TRAS;
    const usadas = linha === 'frente' ? usadasFrente++ : usadasTras++;
    const [bx, by] = fonte[usadas % fonte.length]!;
    const volta = Math.floor(usadas / fonte.length);
    const y = Math.max(8, by - volta * 14);
    const x = Math.min(X_MAXIMO, Math.max(X_MINIMO, bx - volta * 10));
    return { x, y, escala: escalaPara(y) };
  });
}

/** Uma unidade sozinha — um chefe — encara o time do centro do seu lado, e maior. */
export function posicaoDeChefe(): Posicao {
  return { x: 62, y: 66, escala: escalaPara(66) * 1.35 };
}
