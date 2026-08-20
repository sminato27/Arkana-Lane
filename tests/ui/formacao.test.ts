import { describe, it, expect } from 'vitest';
import { posicionar, posicaoDeChefe } from '../../src/ui/formacao.ts';
import type { Linha } from '../../src/core/domain/tipos.ts';

/** Time padrão: dois na frente, três atrás. */
const TIME: Linha[] = ['frente', 'frente', 'tras', 'tras', 'tras'];

/** Sprite em campo, em px, como o CSS o desenha. */
const LADO = 120;
/** Metade da arena num celular estreito, descontada a margem da tela. */
const METADE = 190;

/** Meia largura ocupada pela unidade, em % da metade do lado. */
function raio(escala: number): number {
  return ((LADO * escala) / 2 / METADE) * 100;
}

describe('a formacao cabe na metade que lhe pertence', () => {
  it('ninguem escapa pela borda externa da tela', () => {
    for (const p of posicionar(TIME)) {
      expect(p.x - raio(p.escala)).toBeGreaterThan(0);
    }
  });

  it('a linha de frente encosta no meio sem atravessar o campo', () => {
    for (const p of posicionar(TIME)) {
      // A linha de frente encosta na do adversário de propósito: é o choque.
      expect(p.x + raio(p.escala)).toBeLessThanOrEqual(112);
    }
  });

  it('o chefe cabe sozinho, mesmo sendo maior', () => {
    const chefe = posicaoDeChefe();
    expect(chefe.x - raio(chefe.escala)).toBeGreaterThan(0);
    expect(chefe.escala).toBeGreaterThan(1.2);
  });

  it('as unidades excedentes continuam dentro da tela', () => {
    const lotado: Linha[] = Array.from({ length: 10 }, (_, i) =>
      i % 2 === 0 ? 'frente' : 'tras',
    );
    for (const p of posicionar(lotado)) {
      expect(p.x - raio(p.escala)).toBeGreaterThan(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(100);
    }
  });
});

describe('a profundidade se le pela altura na tela', () => {
  it('quem esta mais embaixo e maior, seja da frente ou de tras', () => {
    const ordenadas = [...posicionar(TIME)].sort((a, b) => a.y - b.y);
    for (let i = 1; i < ordenadas.length; i++) {
      expect(ordenadas[i]!.escala).toBeGreaterThan(ordenadas[i - 1]!.escala);
    }
  });

  it('a linha de frente fica mais perto do centro que a de tras', () => {
    const p = posicionar(TIME);
    const frente = Math.min(p[0]!.x, p[1]!.x);
    const tras = Math.max(p[2]!.x, p[3]!.x, p[4]!.x);
    expect(frente).toBeGreaterThan(tras);
  });

  it('ninguem pisa exatamente onde outro pisa', () => {
    const chaves = posicionar(TIME).map((p) => `${p.x}:${p.y}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  });
});
