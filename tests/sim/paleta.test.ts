import { describe, it, expect } from 'vitest';
import {
  PALETA,
  NEUTROS,
  ARCANO,
  paletaDeFundo,
  corMaisProxima,
  corMaisProximaEm,
  coresPara,
  hexParaRgb,
} from '../../src/core/data/paleta.ts';

describe('a paleta mestra', () => {
  it('tem trinta e duas cores, e nenhuma repetida', () => {
    expect(PALETA).toHaveLength(32);
    expect(new Set(PALETA).size).toBe(32);
  });

  it('restringir por faccao mantem os neutros e o arcano', () => {
    const aurora = coresPara('aurora');
    for (const cor of [...NEUTROS, ...ARCANO]) expect(aurora).toContain(cor);
    // Sem a restrição, o dourado de Aurora cai no cobre da Forja.
    expect(aurora).not.toContain('#8A3C1C');
  });

  it('a secundaria acrescenta uma rampa sem tirar a principal', () => {
    const mista = coresPara('aurora', 'abismo');
    expect(mista).toContain('#D9A441');
    expect(mista).toContain('#5A3282');
  });
});

describe('a paleta de cenario', () => {
  it('e maior que a mestra, porque um ceu grande banda com poucos tons', () => {
    expect(paletaDeFundo().length).toBeGreaterThan(PALETA.length);
  });

  it('contem a paleta mestra inteira: nada de fora entra', () => {
    const fundo = new Set(paletaDeFundo());
    for (const cor of PALETA) expect(fundo.has(cor)).toBe(true);
  });

  it('cada degrau novo e a media de duas cores que ja existiam', () => {
    const mestra = PALETA.map(hexParaRgb);
    for (const cor of paletaDeFundo()) {
      if ((PALETA as readonly string[]).includes(cor)) continue;
      const [r, g, b] = hexParaRgb(cor);

      const ehMedia = mestra.some((a) =>
        mestra.some(
          (z) =>
            Math.abs(Math.round((a[0] + z[0]) / 2) - r) === 0 &&
            Math.abs(Math.round((a[1] + z[1]) / 2) - g) === 0 &&
            Math.abs(Math.round((a[2] + z[2]) / 2) - b) === 0,
        ),
      );
      expect(ehMedia).toBe(true);
    }
  });

  it('nao repete cor', () => {
    const fundo = paletaDeFundo();
    expect(new Set(fundo).size).toBe(fundo.length);
  });
});

describe('a busca de cor mais proxima', () => {
  it('devolve a propria cor quando ela ja esta na paleta', () => {
    for (const cor of PALETA) {
      const [r, g, b] = hexParaRgb(cor);
      expect(corMaisProxima(r, g, b)).toBe(cor);
    }
  });

  it('nunca devolve algo de fora do conjunto pedido', () => {
    const candidatas = coresPara('verdejo');
    expect(candidatas).toContain(corMaisProximaEm(255, 0, 255, candidatas));
  });

  it('preto vai para o contorno, que e a cor mais escura', () => {
    expect(corMaisProxima(0, 0, 0)).toBe('#0B0D14');
  });
});
