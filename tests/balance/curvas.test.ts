import { describe, it, expect } from 'vitest';
import { CURVA, PRESTIGIO } from '../../src/core/sim/balance.ts';
import {
  poderDoStage,
  ehStageDeChefe,
  capituloDoStage,
  ouroPorMinuto,
  insigniasAoReconvocar,
  podeReconvocar,
} from '../../src/core/systems/progression.ts';

describe('curva da campanha', () => {
  it('comeca no poder base', () => {
    expect(poderDoStage(1)).toBe(CURVA.poderBase);
  });

  it('cresce ao ritmo do inimigo antes da desaceleracao', () => {
    const razao = poderDoStage(51) / poderDoStage(50);
    expect(razao).toBeCloseTo(CURVA.crescimentoInimigo, 6);
  });

  it('desacelera depois do stage 100', () => {
    const razao = poderDoStage(150) / poderDoStage(149);
    expect(razao).toBeCloseTo(CURVA.crescimentoInimigoTardio, 6);
  });

  it('a curva e continua no ponto de corte', () => {
    const antes = poderDoStage(CURVA.stageDesaceleracao);
    const depois = poderDoStage(CURVA.stageDesaceleracao + 1);
    expect(depois / antes).toBeCloseTo(CURVA.crescimentoInimigoTardio, 6);
  });

  it('e sempre crescente', () => {
    for (let s = 1; s < 300; s++) {
      expect(poderDoStage(s + 1)).toBeGreaterThan(poderDoStage(s));
    }
  });

  it('rejeita stage invalido em vez de devolver lixo', () => {
    expect(() => poderDoStage(0)).toThrow(RangeError);
  });
});

describe('a parede', () => {
  /**
   * Este e o teste mais importante do arquivo. O ritmo inteiro do jogo depende
   * de o inimigo crescer mais rapido que a producao: a diferenca entre os dois
   * expoentes E a parede. Se alguem igualar os dois numeros, o jogo vira um
   * plato sem progressao perceptivel -- e este teste quebra antes disso chegar
   * ao jogador.
   */
  it('o inimigo cresce mais rapido que a producao', () => {
    expect(CURVA.crescimentoInimigo).toBeGreaterThan(CURVA.crescimentoOuro);
  });

  it('a diferenca se acumula ao longo da campanha', () => {
    const razaoInicial = poderDoStage(1) / ouroPorMinuto(1);
    const razaoTardia = poderDoStage(80) / ouroPorMinuto(80);
    expect(razaoTardia).toBeGreaterThan(razaoInicial);
  });
});

describe('estrutura de capitulo', () => {
  it('chefe a cada cinco stages', () => {
    expect([5, 10, 15, 20, 25, 40, 45].every(ehStageDeChefe)).toBe(true);
  });

  it('stage comum nao e chefe', () => {
    expect([1, 4, 6, 19, 21, 39].some(ehStageDeChefe)).toBe(false);
  });

  it('capitulo tem vinte stages', () => {
    expect(capituloDoStage(1)).toBe(1);
    expect(capituloDoStage(20)).toBe(1);
    expect(capituloDoStage(21)).toBe(2);
    expect(capituloDoStage(41)).toBe(3);
  });
});

describe('ganho AFK', () => {
  it('comeca no valor base', () => {
    expect(ouroPorMinuto(1)).toBe(CURVA.ouroBase);
  });

  it('sem progresso nao rende nada', () => {
    expect(ouroPorMinuto(0)).toBe(0);
  });

  it('avancar sempre aumenta a taxa, por isso nunca existe duvida de onde farmar', () => {
    for (let s = 1; s < 200; s++) {
      expect(ouroPorMinuto(s + 1)).toBeGreaterThan(ouroPorMinuto(s));
    }
  });
});

describe('Reconvocacao', () => {
  it('so destrava no stage definido', () => {
    expect(podeReconvocar(PRESTIGIO.stageDestrava - 1)).toBe(false);
    expect(podeReconvocar(PRESTIGIO.stageDestrava)).toBe(true);
  });

  it('nao paga nada antes do destrave', () => {
    expect(insigniasAoReconvocar(1)).toBe(0);
    expect(insigniasAoReconvocar(PRESTIGIO.stageDestrava - 1)).toBe(0);
  });

  it('paga o valor cheio exatamente no destrave', () => {
    expect(insigniasAoReconvocar(PRESTIGIO.stageDestrava)).toBe(PRESTIGIO.fator);
  });

  it('recompensa escala com a profundidade alcancada', () => {
    const raso = insigniasAoReconvocar(40);
    const medio = insigniasAoReconvocar(120);
    const fundo = insigniasAoReconvocar(400);
    expect(medio).toBeGreaterThan(raso);
    expect(fundo).toBeGreaterThan(medio);
  });

  it('tem retorno decrescente, entao empurrar mais fundo nunca vira obrigacao', () => {
    const ganhoDobrando = insigniasAoReconvocar(80) / insigniasAoReconvocar(40);
    expect(ganhoDobrando).toBeLessThan(2);
  });
});
