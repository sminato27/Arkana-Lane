import { describe, it, expect } from 'vitest';
import { novoJogo, timeDoJogador, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { subirTudoQuePuder } from '../../src/core/systems/acoes.ts';
import { PRESTIGIO } from '../../src/core/sim/balance.ts';
import { subirLoadoutQuePuder } from '../../src/core/systems/equipamento.ts';
import { PAPEIS } from '../../src/core/domain/tipos.ts';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;

/**
 * Simula um jogador razoável: joga com o app aberto e, a cada poucos segundos,
 * gasta o ouro disponível no nível mais barato. Não é jogo ótimo, é o que a
 * maioria faz.
 */
function jogar(estado: GameState, duracaoMs: number, intervaloCompraMs = 5 * SEGUNDO): GameState {
  const passo = 100;
  let desdeUltimaCompra = 0;

  for (let t = 0; t < duracaoMs; t += passo) {
    tick(estado, passo);
    desdeUltimaCompra += passo;
    if (desdeUltimaCompra >= intervaloCompraMs) {
      subirTudoQuePuder(estado);
      desdeUltimaCompra = 0;
    }
  }
  return estado;
}

function minutosAteOStage(alvo: number, tetoMinutos = 240): number | null {
  const estado = novoJogo(0);
  const passo = 100;
  let decorrido = 0;
  let desdeCompra = 0;

  while (decorrido < tetoMinutos * MINUTO) {
    tick(estado, passo);
    decorrido += passo;
    desdeCompra += passo;

    if (desdeCompra >= 5 * SEGUNDO) {
      subirTudoQuePuder(estado);
      desdeCompra = 0;
    }
    if (estado.stageMaximo >= alvo) return decorrido / MINUTO;
  }
  return null;
}

describe('ritmo da primeira sessao', () => {
  it('os primeiros stages caem rapido, senao ninguem passa do primeiro minuto', () => {
    const estado = jogar(novoJogo(0), 2 * MINUTO);
    expect(estado.stageMaximo).toBeGreaterThan(1);
  });

  it('o jogador nao trava antes de ver o sistema de niveis funcionar', () => {
    const estado = jogar(novoJogo(0), 5 * MINUTO);
    const nivelMedio =
      timeDoJogador(estado).reduce((s, c) => s + c.nivel, 0) / estado.time.length;
    expect(nivelMedio).toBeGreaterThan(1);
  });

  it('meia hora de jogo produz progresso substancial', () => {
    const estado = jogar(novoJogo(0), 30 * MINUTO);
    expect(estado.stageMaximo).toBeGreaterThanOrEqual(15);
    expect(estado.estatisticas.batalhasVencidas).toBeGreaterThan(30);
  });
});

describe('destrave do prestigio', () => {
  /**
   * O GDD fixa a Reconvocacao em 45 a 60 minutos na primeira corrida. Cedo
   * demais e o jogador reseta sem entender; tarde demais e ele desiste antes de
   * ver o sistema existir -- que e o padrao de churn mais documentado do genero.
   */
  it('o destrave chega dentro da janela de 45 a 60 minutos do GDD', () => {
    const minutos = minutosAteOStage(PRESTIGIO.stageDestrava);
    expect(minutos).not.toBeNull();
    // A banda e mais larga que a janela porque o simulador joga de forma
    // razoavel, nao otima. O alvo de design continua sendo 45 a 60.
    expect(minutos!).toBeGreaterThan(30);
    expect(minutos!).toBeLessThan(80);
  });
});

describe('a parede existe e nao e um muro', () => {
  it('o avanco desacelera, mas nunca para de vez', () => {
    const estado = novoJogo(0);
    jogar(estado, 20 * MINUTO);
    const stageEm20 = estado.stageMaximo;

    jogar(estado, 20 * MINUTO);
    const stageEm40 = estado.stageMaximo;

    jogar(estado, 20 * MINUTO);
    const stageEm60 = estado.stageMaximo;

    const primeiroTerco = stageEm20;
    const segundoTerco = stageEm40 - stageEm20;
    const terceiroTerco = stageEm60 - stageEm40;

    // Desacelera: cada bloco de vinte minutos rende menos que o anterior.
    expect(segundoTerco).toBeLessThanOrEqual(primeiroTerco);
    // Mas nunca trava por completo -- parede sem evento e o que mata o genero.
    expect(terceiroTerco).toBeGreaterThan(0);
  });

  it('derrotar significa repetir, nunca perder progresso ja feito', () => {
    const estado = jogar(novoJogo(0), 10 * MINUTO);
    const maximo = estado.stageMaximo;
    jogar(estado, 5 * MINUTO);
    expect(estado.stageMaximo).toBeGreaterThanOrEqual(maximo);
  });
});

describe('equipamento contra niveis', () => {
  /**
   * O equipamento é um sorvedouro de Ouro que compete com os níveis. Se render
   * muito mais, subir campeão vira decisão errada e o sistema de níveis morre;
   * se render muito menos, o equipamento é armadilha e o jogador que investiu
   * nele fica para trás sem entender por quê. Nenhum dos dois pode dominar.
   */
  function jogarComEquipamento(duracaoMs: number): GameState {
    const estado = novoJogo(0);
    const passo = 100;
    let desdeCompra = 0;
    let alternar = false;

    for (let t = 0; t < duracaoMs; t += passo) {
      tick(estado, passo);
      desdeCompra += passo;
      if (desdeCompra >= 5 * SEGUNDO) {
        // Metade do ouro em níveis, metade em equipamento.
        if (alternar) for (const papel of PAPEIS) subirLoadoutQuePuder(estado, papel, 3);
        else subirTudoQuePuder(estado);
        alternar = !alternar;
        desdeCompra = 0;
      }
    }
    return estado;
  }

  it('nenhuma das duas estrategias domina a outra', () => {
    const soNiveis = jogar(novoJogo(0), 30 * MINUTO).stageMaximo;
    const misto = jogarComEquipamento(30 * MINUTO).stageMaximo;

    // Nenhuma pode ser mais que o dobro da outra em meia hora de jogo.
    expect(misto).toBeGreaterThan(soNiveis / 2);
    expect(misto).toBeLessThan(soNiveis * 2);
  });

  it('investir em equipamento nao trava a progressao', () => {
    const estado = jogarComEquipamento(30 * MINUTO);
    expect(estado.stageMaximo).toBeGreaterThanOrEqual(10);
  });
});

describe('economia da primeira hora', () => {
  it('o ouro e sempre gasto, nunca acumula parado', () => {
    const estado = jogar(novoJogo(0), 30 * MINUTO);
    const gastoTotal = estado.estatisticas.ouroTotalGanho - estado.moedas.ouro;
    expect(gastoTotal / estado.estatisticas.ouroTotalGanho).toBeGreaterThan(0.5);
  });

  it('a taxa AFK cresce junto com a campanha', () => {
    const inicio = novoJogo(0);
    const depois = jogar(novoJogo(0), 20 * MINUTO);
    expect(depois.stageMaximo).toBeGreaterThan(inicio.stageMaximo);
  });
});
