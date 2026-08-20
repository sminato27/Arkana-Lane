import { describe, it, expect } from 'vitest';
import { criarRng } from '../../src/core/sim/rng.ts';

describe('PRNG semeado', () => {
  it('a mesma semente produz a mesma sequencia', () => {
    const a = criarRng(1337);
    const b = criarRng(1337);
    const seqA = Array.from({ length: 50 }, () => a.proximo());
    const seqB = Array.from({ length: 50 }, () => b.proximo());
    expect(seqA).toEqual(seqB);
  });

  it('sementes diferentes divergem', () => {
    const a = criarRng(1);
    const b = criarRng(2);
    expect(a.proximo()).not.toBe(b.proximo());
  });

  it('fica dentro de [0, 1)', () => {
    const rng = criarRng(42);
    for (let i = 0; i < 5000; i++) {
      const v = rng.proximo();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('inteiro respeita as duas pontas, inclusive', () => {
    const rng = criarRng(7);
    const vistos = new Set<number>();
    for (let i = 0; i < 3000; i++) vistos.add(rng.inteiro(1, 4));
    expect([...vistos].sort()).toEqual([1, 2, 3, 4]);
  });

  it('o estado e serializavel e restaura a sequencia', () => {
    const rng = criarRng(99);
    for (let i = 0; i < 10; i++) rng.proximo();

    const salvo = rng.estado();
    const esperado = [rng.proximo(), rng.proximo()];

    const restaurado = criarRng(salvo);
    expect([restaurado.proximo(), restaurado.proximo()]).toEqual(esperado);
  });
});
