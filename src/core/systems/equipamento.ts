import { EQUIPAMENTO } from '../sim/balance.ts';
import { SLOTS, type Loadout, type Papel, type Slot } from '../domain/tipos.ts';
import { registrar } from './diario.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Equipamento por classe.
 *
 * Não há inventário, não há peça solta e não há reinvestimento ao trocar de
 * campeão: você melhora o kit de um papel, e todo campeão daquele papel usa.
 *
 * O nível de cada slot é limitado pelo maior stage alcançado. É o que impede o
 * jogador de despejar todo o ouro em equipamento e pular a campanha inteira.
 */

export function custoDoSlot(nivelAtual: number): number {
  return Math.ceil(EQUIPAMENTO.custoBase * EQUIPAMENTO.crescimentoCusto ** nivelAtual);
}

export function nivelMaximoDeSlot(stageMaximo: number): number {
  return stageMaximo;
}

/** Quantos tiers completos o papel tem, medido pelo slot mais fraco. */
export function tierDoLoadout(loadout: Loadout): number {
  const menor = Math.min(...SLOTS.map((s) => loadout[s]));
  return Math.floor(menor / EQUIPAMENTO.niveisPorTier);
}

/**
 * Bônus total de ATK e HP que o loadout concede ao papel.
 *
 * A soma dos slots dá o grosso; o bônus de conjunto vem do slot **mais fraco**,
 * o que recompensa subir tudo por igual em vez de despejar num slot só.
 */
export function bonusDoLoadout(loadout: Loadout): number {
  const soma = SLOTS.reduce((total, slot) => total + loadout[slot], 0);
  return soma * EQUIPAMENTO.bonusPorNivel + tierDoLoadout(loadout) * EQUIPAMENTO.bonusPorTier;
}

export type ResultadoUpgrade =
  | { ok: true; gasto: number; nivel: number }
  | { ok: false; motivo: 'ouro_insuficiente' | 'limite_do_stage' };

export function subirSlot(estado: GameState, papel: Papel, slot: Slot): ResultadoUpgrade {
  const loadout = estado.equipamento[papel];
  const nivelAtual = loadout[slot];

  if (nivelAtual >= nivelMaximoDeSlot(estado.stageMaximo)) {
    return { ok: false, motivo: 'limite_do_stage' };
  }

  const custo = custoDoSlot(nivelAtual);
  if (estado.moedas.ouro < custo) return { ok: false, motivo: 'ouro_insuficiente' };

  estado.moedas.ouro -= custo;
  loadout[slot] = nivelAtual + 1;
  registrar(estado, 'equipar');
  return { ok: true, gasto: custo, nivel: loadout[slot] };
}

/**
 * Sobe o slot mais barato disponível do papel, repetidamente. Como o custo
 * cresce com o nível, o mais barato é sempre o mais fraco — o que naturalmente
 * empurra o loadout para cima por igual e persegue o bônus de conjunto.
 */
export function subirLoadoutQuePuder(estado: GameState, papel: Papel, limite = 200): number {
  let compras = 0;

  while (compras < limite) {
    const loadout = estado.equipamento[papel];
    const teto = nivelMaximoDeSlot(estado.stageMaximo);

    let melhor: Slot | null = null;
    let menorCusto = Infinity;
    for (const slot of SLOTS) {
      if (loadout[slot] >= teto) continue;
      const custo = custoDoSlot(loadout[slot]);
      if (custo < menorCusto) {
        menorCusto = custo;
        melhor = slot;
      }
    }

    if (!melhor || estado.moedas.ouro < menorCusto) break;
    subirSlot(estado, papel, melhor);
    compras += 1;
  }

  return compras;
}
