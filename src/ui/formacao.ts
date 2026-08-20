import type { Linha } from '../core/domain/tipos.ts';

/**
 * Posições da formação na arena.
 *
 * Dois na frente e três atrás, escalonados em profundidade: quem está atrás
 * aparece mais acima na tela e um pouco menor. É o truque de perspectiva que os
 * auto-battlers usam para que cinco personagens caibam numa tela de celular sem
 * virar uma fila — e uma fila foi exatamente o que o layout anterior produziu.
 *
 * As coordenadas são porcentagens da arena, medidas a partir da borda do lado a
 * que a unidade pertence. O lado inimigo usa as mesmas e é espelhado.
 */
export interface Posicao {
  /** Distância da borda do próprio lado, em % da largura da arena. */
  x: number;
  /** Distância do topo, em % da altura da arena. */
  y: number;
  /** Escala do sprite. Menor atrás vende a profundidade. */
  escala: number;
}

const FRENTE: Posicao[] = [
  { x: 32, y: 72, escala: 1 },
  { x: 20, y: 86, escala: 1.06 },
];

const TRAS: Posicao[] = [
  { x: 17, y: 52, escala: 0.8 },
  { x: 5, y: 64, escala: 0.86 },
  { x: 7, y: 80, escala: 0.92 },
];

/**
 * Distribui as unidades pelas posições, respeitando a linha de cada uma.
 *
 * Se um lado tiver mais unidades numa linha do que há posições — um chefe único,
 * ou um esquadrão fora do padrão — as excedentes reaproveitam as posições em
 * ciclo, deslocadas, em vez de sumirem da tela.
 */
export function posicionar(linhas: readonly Linha[]): Posicao[] {
  let usadasFrente = 0;
  let usadasTras = 0;

  return linhas.map((linha) => {
    if (linha === 'frente') {
      const base = FRENTE[usadasFrente % FRENTE.length]!;
      const volta = Math.floor(usadasFrente / FRENTE.length);
      usadasFrente += 1;
      return { ...base, x: base.x + volta * 9, y: base.y - volta * 8 };
    }

    const base = TRAS[usadasTras % TRAS.length]!;
    const volta = Math.floor(usadasTras / TRAS.length);
    usadasTras += 1;
    return { ...base, x: base.x + volta * 9, y: base.y - volta * 6 };
  });
}

/** Uma unidade sozinha — um chefe — fica no centro do seu lado. */
export function posicaoDeChefe(): Posicao {
  return { x: 20, y: 72, escala: 1.4 };
}
