import { acumularOuro } from './tick.ts';
import type { GameState } from './GameState.ts';
import { calcularGanhoOffline } from '../systems/income.ts';
import { multiplicadorAfk, multiplicadorDeOuro } from '../systems/talentos.ts';
import { registrar } from '../systems/diario.ts';

export interface RelatorioDeRetorno {
  msCreditados: number;
  msPerdidos: number;
  ouro: number;
  /** Verdadeiro quando o relógio andou para trás desde a última presença. */
  suspeito: boolean;
}

/**
 * Calcula o que esperava o jogador enquanto ele esteve fora.
 *
 * A campanha não avança offline: o acúmulo entrega recurso, e empurrar stage é
 * o que se faz com o app aberto. O que a taxa offline reduzida jamais pode
 * fazer é premiar quem deixa o celular ligado a noite toda, então o ganho por
 * tempo real é o mesmo nos dois casos — só o multiplicador difere, e ele sobe
 * até 100% com upgrades e assinatura.
 */
export function retornarDoOffline(estado: GameState, agoraMs: number): RelatorioDeRetorno {
  const suspeito = agoraMs < estado.catracaRelogioMs || agoraMs < estado.ultimaPresencaMs;
  const decorrido = suspeito ? 0 : agoraMs - estado.ultimaPresencaMs;

  const bruto = calcularGanhoOffline(decorrido, estado.stageMaximo, {
    upgradesDeTaxa: estado.upgradesDeTaxaOffline,
    temAssinatura: estado.temAssinatura,
  });

  // Os mesmos multiplicadores do jogo aberto valem aqui. Se divergissem, o
  // jogador veria dois números diferentes para a mesma hora de jogo.
  const ganho = {
    ...bruto,
    ouro: bruto.ouro * multiplicadorDeOuro(estado) * multiplicadorAfk(estado),
  };

  estado.moedas.ouro += ganho.ouro;
  estado.estatisticas.ouroTotalGanho += ganho.ouro;
  if (ganho.ouro > 0) registrar(estado, 'coletarAfk');
  estado.ultimaPresencaMs = agoraMs;
  estado.catracaRelogioMs = Math.max(estado.catracaRelogioMs, agoraMs);

  return { ...ganho, suspeito };
}

/**
 * Avança a simulação como se o jogo tivesse rodado por `msTotais`, em fatias
 * fixas. É o que os testes de curva usam para comprimir dias de jogo em
 * milissegundos, e usa exatamente o mesmo `tick` do jogo em execução.
 */
export function simularPresenca(
  estado: GameState,
  msTotais: number,
  tickFn: (e: GameState, dt: number) => GameState,
  fatiaMs = 100,
): GameState {
  let restante = msTotais;
  while (restante > 0) {
    const passo = Math.min(fatiaMs, restante);
    tickFn(estado, passo);
    restante -= passo;
  }
  return estado;
}

/** Só acumula recurso, sem tocar na campanha. Usado nos testes de equivalência. */
export function acumularSemCombate(estado: GameState, msTotais: number, taxa: number): number {
  return acumularOuro(estado, msTotais, taxa);
}
