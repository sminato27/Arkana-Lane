import { OFFLINE } from '../sim/balance.ts';
import { ouroPorMinuto } from './progression.ts';

/**
 * Ganho offline: o acumulo que espera o jogador quando ele volta.
 *
 * Duas garantias sao inegociaveis aqui, e as duas vem do Pilar 1 (fechar o app
 * nunca e erro):
 *  - o acumulo tem teto, entao manipular o relogio rende no maximo uma coleta;
 *  - delta negativo vira zero, entao voltar o relogio nunca paga nada.
 */

export interface FonteDeTaxaOffline {
  /** Upgrades permanentes comprados em Ouro levam a taxa ate 0.85. */
  upgradesDeTaxa: number;
  /** A assinatura fecha o resto ate 1.0. */
  temAssinatura: boolean;
}

/** Taxa efetiva do ganho offline, entre a base e o teto. */
export function taxaOffline(fonte: FonteDeTaxaOffline): number {
  if (fonte.temAssinatura) return OFFLINE.taxaComAssinatura;

  const alcance = OFFLINE.taxaMaximaPorUpgrade - OFFLINE.taxaBase;
  const progresso = Math.min(1, Math.max(0, fonte.upgradesDeTaxa));
  return OFFLINE.taxaBase + alcance * progresso;
}

/** Teto de acumulo em milissegundos. */
export function capOffline(temAssinatura: boolean): number {
  return temAssinatura ? OFFLINE.capMaximoMs : OFFLINE.capBaseMs;
}

export interface RelatorioOffline {
  /** Tempo efetivamente creditado, ja com o teto aplicado. */
  msCreditados: number;
  /** Tempo perdido por ter estourado o teto. Mostrar isto ao jogador. */
  msPerdidos: number;
  ouro: number;
}

/**
 * Calcula o que o jogador ganhou enquanto esteve fora.
 *
 * `msDecorridos` ja deve vir saneado pela camada de Clock: nunca negativo,
 * nunca vindo de um relogio que andou para tras.
 */
export function calcularGanhoOffline(
  msDecorridos: number,
  stageMaximo: number,
  fonte: FonteDeTaxaOffline,
): RelatorioOffline {
  const decorridos = Math.max(0, msDecorridos);
  const cap = capOffline(fonte.temAssinatura);

  const msCreditados = Math.min(decorridos, cap);
  const msPerdidos = decorridos - msCreditados;

  const minutos = msCreditados / 60_000;
  const ouro = ouroPorMinuto(stageMaximo) * minutos * taxaOffline(fonte);

  return { msCreditados, msPerdidos, ouro };
}
