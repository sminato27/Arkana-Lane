import { describe, it, expect } from 'vitest';
import { FACCOES, type Faccao } from '../../src/core/domain/tipos.ts';
import {
  temVantagem,
  relacaoEntre,
  modificadorDeDano,
  bonusDeFaccao,
  faccaoQueSofre,
  contarPorFaccao,
} from '../../src/core/systems/faccoes.ts';
import { COMBATE } from '../../src/core/sim/balance.ts';

describe('ciclo de counter', () => {
  it('toda faccao bate em exatamente uma outra', () => {
    const alvos = FACCOES.map(faccaoQueSofre);
    expect(new Set(alvos).size).toBe(FACCOES.length);
  });

  it('nenhuma faccao bate em si mesma', () => {
    for (const f of FACCOES) expect(faccaoQueSofre(f)).not.toBe(f);
  });

  it('o ciclo fecha em quatro passos', () => {
    let atual: Faccao = 'aurora';
    for (let i = 0; i < FACCOES.length; i++) atual = faccaoQueSofre(atual);
    expect(atual).toBe('aurora');
  });

  it('vantagem nunca e mutua', () => {
    for (const a of FACCOES) {
      for (const b of FACCOES) {
        if (temVantagem(a, b)) expect(temVantagem(b, a)).toBe(false);
      }
    }
  });

  it('segue a logica tematica declarada no GDD', () => {
    expect(temVantagem('aurora', 'abismo')).toBe(true);
    expect(temVantagem('abismo', 'verdejo')).toBe(true);
    expect(temVantagem('verdejo', 'forja')).toBe(true);
    expect(temVantagem('forja', 'aurora')).toBe(true);
  });
});

describe('modificador de dano', () => {
  it('vantagem aumenta, desvantagem reduz, neutro nao mexe', () => {
    expect(modificadorDeDano('aurora', 'abismo')).toBeCloseTo(1 + COMBATE.bonusCounterDano);
    expect(modificadorDeDano('abismo', 'aurora')).toBeCloseTo(1 - COMBATE.reducaoCounterDano);
    expect(modificadorDeDano('aurora', 'verdejo')).toBe(1);
  });

  it('mesma faccao e sempre neutra', () => {
    for (const f of FACCOES) expect(modificadorDeDano(f, f)).toBe(1);
  });

  it('a relacao inversa e coerente', () => {
    expect(relacaoEntre('aurora', 'abismo')).toBe('vantagem');
    expect(relacaoEntre('abismo', 'aurora')).toBe('desvantagem');
    expect(relacaoEntre('aurora', 'verdejo')).toBe('neutra');
  });
});

describe('bonus de time por faccao', () => {
  it('time misto sem tres iguais nao ganha nada', () => {
    expect(bonusDeFaccao(['aurora', 'abismo', 'verdejo', 'forja', 'aurora'])).toBe(0);
  });

  it('escala com a quantidade de iguais', () => {
    const tres = bonusDeFaccao(['aurora', 'aurora', 'aurora', 'abismo', 'forja']);
    const quatro = bonusDeFaccao(['aurora', 'aurora', 'aurora', 'aurora', 'forja']);
    const cinco = bonusDeFaccao(['aurora', 'aurora', 'aurora', 'aurora', 'aurora']);
    expect(tres).toBe(COMBATE.bonusFaccao[3]);
    expect(quatro).toBe(COMBATE.bonusFaccao[4]);
    expect(cinco).toBe(COMBATE.bonusFaccao[5]);
    expect(cinco).toBeGreaterThan(quatro);
    expect(quatro).toBeGreaterThan(tres);
  });

  it('time puro compete com o counter, senao ninguem monta time de faccao', () => {
    const puro = bonusDeFaccao(['forja', 'forja', 'forja', 'forja', 'forja']);
    expect(puro).toBeGreaterThan(COMBATE.bonusCounterDano);
  });

  it('conta corretamente por faccao', () => {
    const c = contarPorFaccao(['aurora', 'aurora', 'forja', 'verdejo', 'verdejo']);
    expect(c).toEqual({ aurora: 2, abismo: 0, verdejo: 2, forja: 1 });
  });
});
