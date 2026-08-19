/**
 * PRNG semeado. `Math.random` e proibido dentro de src/core (o lint reforca).
 *
 * A simulacao precisa ser deterministica por tres motivos concretos:
 *  - o teste golden master so funciona se a mesma semente der o mesmo estado;
 *  - um relatorio de bug vira reproducao exata, bastando a semente do save;
 *  - o gacha fica auditavel, o que importa quando a loja publica as odds.
 *
 * mulberry32: rapido, estado de 32 bits, qualidade suficiente para jogo.
 */

export interface Rng {
  /** Proximo float em [0, 1). */
  proximo(): number;
  /** Inteiro em [min, max], inclusive nas duas pontas. */
  inteiro(min: number, max: number): number;
  /** Estado atual, para ser salvo junto com o resto do jogo. */
  estado(): number;
}

export function criarRng(semente: number): Rng {
  let s = semente >>> 0;

  const proximo = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    proximo,
    inteiro: (min, max) => min + Math.floor(proximo() * (max - min + 1)),
    estado: () => s,
  };
}
