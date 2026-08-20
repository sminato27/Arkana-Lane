import { TALENTOS, RELIQUIAS } from '../sim/balance.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Duas árvores paralelas, com moedas diferentes e propósitos diferentes.
 *
 * **Talentos** são pagos em Ouro e zeram na Reconvocação. São o sorvedouro que
 * nunca acaba: campeões têm teto de nível e equipamento tem teto de stage, então
 * sem os talentos o Ouro de fim de corrida não teria onde ir.
 *
 * **Relíquias** são pagas em Insígnia e sobrevivem ao reset. São o que faz a
 * segunda corrida ser mais rápida que a primeira — sem elas, reconvocar seria
 * só perder progresso.
 */

export const TALENTOS_DISPONIVEIS = [
  { id: 'ataque', nome: 'Fúria', descricao: '+2% de ATK por nível', efeito: 0.02 },
  { id: 'vida', nome: 'Vigor', descricao: '+2% de HP por nível', efeito: 0.02 },
  { id: 'ouro', nome: 'Avareza', descricao: '+3% de Ouro por nível', efeito: 0.03 },
  { id: 'afk', nome: 'Vigília', descricao: '+2% de taxa AFK por nível', efeito: 0.02 },
] as const;

export const RELIQUIAS_DISPONIVEIS = [
  { id: 'poder', nome: 'Selo do Conquistador', descricao: '+8% de ATK e HP por nível', efeito: 0.08 },
  { id: 'riqueza', nome: 'Cofre Sem Fundo', descricao: '+15% de Ouro por nível', efeito: 0.15 },
  { id: 'partida', nome: 'Marco Avançado', descricao: 'Começa 2 stages à frente por nível', efeito: 2 },
] as const;

export type TalentoId = (typeof TALENTOS_DISPONIVEIS)[number]['id'];
export type ReliquiaId = (typeof RELIQUIAS_DISPONIVEIS)[number]['id'];

export type Talentos = Record<TalentoId, number>;
export type Reliquias = Record<ReliquiaId, number>;

export function talentosIniciais(): Talentos {
  return { ataque: 0, vida: 0, ouro: 0, afk: 0 };
}

export function reliquiasIniciais(): Reliquias {
  return { poder: 0, riqueza: 0, partida: 0 };
}

export function custoDoTalento(nivelAtual: number): number {
  return Math.ceil(TALENTOS.custoBase * TALENTOS.crescimentoCusto ** nivelAtual);
}

export function custoDaReliquia(nivelAtual: number): number {
  return Math.ceil(RELIQUIAS.custoBase * RELIQUIAS.crescimentoCusto ** nivelAtual);
}

export type ResultadoCompra =
  | { ok: true; gasto: number; nivel: number }
  | { ok: false; motivo: 'ouro_insuficiente' | 'insignia_insuficiente' };

export function comprarTalento(estado: GameState, id: TalentoId): ResultadoCompra {
  const custo = custoDoTalento(estado.talentos[id]);
  if (estado.moedas.ouro < custo) return { ok: false, motivo: 'ouro_insuficiente' };

  estado.moedas.ouro -= custo;
  estado.talentos[id] += 1;
  return { ok: true, gasto: custo, nivel: estado.talentos[id] };
}

export function comprarReliquia(estado: GameState, id: ReliquiaId): ResultadoCompra {
  const custo = custoDaReliquia(estado.reliquias[id]);
  if (estado.insignias < custo) return { ok: false, motivo: 'insignia_insuficiente' };

  estado.insignias -= custo;
  estado.reliquias[id] += 1;
  return { ok: true, gasto: custo, nivel: estado.reliquias[id] };
}

// Os efeitos vivem apenas nas listas acima. Repeti-los aqui seria pedir para as
// duas cópias divergirem no primeiro ajuste de balanceamento.
const EFEITO_TALENTO = Object.fromEntries(
  TALENTOS_DISPONIVEIS.map((t) => [t.id, t.efeito]),
) as Record<TalentoId, number>;

const EFEITO_RELIQUIA = Object.fromEntries(
  RELIQUIAS_DISPONIVEIS.map((r) => [r.id, r.efeito]),
) as Record<ReliquiaId, number>;

/** Bônus somado de ATK e HP vindo de talentos e relíquias. */
export function bonusDePoder(estado: GameState): number {
  return (
    estado.talentos.ataque * EFEITO_TALENTO.ataque +
    estado.talentos.vida * EFEITO_TALENTO.vida +
    estado.reliquias.poder * EFEITO_RELIQUIA.poder
  );
}

/** Multiplicador aplicado a todo Ouro que entra. */
export function multiplicadorDeOuro(estado: GameState): number {
  return (
    1 +
    estado.talentos.ouro * EFEITO_TALENTO.ouro +
    estado.reliquias.riqueza * EFEITO_RELIQUIA.riqueza
  );
}

/** Multiplicador extra sobre a taxa AFK, comprado em Ouro. */
export function multiplicadorAfk(estado: GameState): number {
  return 1 + estado.talentos.afk * EFEITO_TALENTO.afk;
}

/** Stage em que uma corrida nova começa, graças ao Marco Avançado. */
export function stageInicial(reliquias: Reliquias): number {
  return 1 + reliquias.partida * EFEITO_RELIQUIA.partida;
}
