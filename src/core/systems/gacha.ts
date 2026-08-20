import { GACHA } from '../sim/balance.ts';
import { CAMPEOES } from '../data/campeoes.ts';
import { RARIDADES, type Raridade } from '../domain/tipos.ts';
import { nivelDeRessonancia } from './ressonancia.ts';
import { registrar } from './diario.ts';
import type { Rng } from '../sim/rng.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Invocação.
 *
 * Duas garantias sustentam o sistema, e as duas ficam visíveis na tela — pity
 * escondido não retém ninguém, o jogador precisa ver o progresso rumo à
 * garantia:
 *
 *  - **pity duro**: Lendário garantido no pull 60, contador reseta ao sair um;
 *  - **pity de escolha**: uma Carta de Escolha a cada 100 pulls, e esse contador
 *    não reseta quando sai Lendário. É o alvo concreto de quem tem azar.
 *
 * E a regra que atravessa tudo: nenhum pull é lixo. Repetido vira Fragmento do
 * próprio campeão, que é o que sobe estrela.
 */

export interface PullResultado {
  id: string;
  raridade: Raridade;
  novo: boolean;
  /** Fragmentos ganhos quando o campeão era repetido. */
  fragmentos: number;
}

export interface Invocacao {
  pulls: PullResultado[];
  cartasGanhas: number;
}

export type Falha = 'sem_pergaminho' | 'sem_gema' | 'quantidade_invalida';
export type ResultadoInvocacao = { ok: true; invocacao: Invocacao } | { ok: false; motivo: Falha };

export const CUSTO_EM_GEMAS_POR_PULL = 300;

const POR_RARIDADE = new Map<Raridade, string[]>(
  RARIDADES.map((r) => [r, CAMPEOES.filter((c) => c.raridade === r).map((c) => c.id)]),
);

/** Sorteia a raridade. O pity duro atropela o sorteio quando estoura. */
function sortearRaridade(rng: Rng, desdeLendario: number): Raridade {
  if (desdeLendario + 1 >= GACHA.pityLendario) return 'lendario';

  const roleta = rng.proximo();
  let acumulado = 0;
  for (const raridade of RARIDADES) {
    acumulado += GACHA.taxas[raridade];
    if (roleta < acumulado) return raridade;
  }
  return 'comum';
}

function sortearCampeao(rng: Rng, raridade: Raridade): string {
  const candidatos = POR_RARIDADE.get(raridade) ?? [];
  if (candidatos.length === 0) throw new Error(`Nenhum campeão de raridade ${raridade}`);
  return candidatos[rng.inteiro(0, candidatos.length - 1)]!;
}

function conceder(estado: GameState, id: string, raridade: Raridade): PullResultado {
  const jaTinha = estado.colecao[id] !== undefined;

  if (!jaTinha) {
    // Entra já no nível de ressonância: um campeão novo precisa ser jogável na
    // hora, senão puxar no gacha não muda nada no curto prazo.
    estado.colecao[id] = { id, nivel: nivelDeRessonancia(estado.colecao), estrelas: 1 };
    return { id, raridade, novo: true, fragmentos: 0 };
  }

  const fragmentos = GACHA.fragmentosPorDuplicata[raridade];
  estado.fragmentos[id] = (estado.fragmentos[id] ?? 0) + fragmentos;
  return { id, raridade, novo: false, fragmentos };
}

function umPull(estado: GameState, rng: Rng): PullResultado {
  const raridade = sortearRaridade(rng, estado.gacha.desdeLendario);
  const id = sortearCampeao(rng, raridade);

  estado.gacha.desdeLendario = raridade === 'lendario' ? 0 : estado.gacha.desdeLendario + 1;
  estado.gacha.desdeCartaDeEscolha += 1;
  estado.estatisticas.invocacoes += 1;
  registrar(estado, 'invocar');

  return conceder(estado, id, raridade);
}

/**
 * Invoca `quantidade` vezes. Uma invocação de dez garante ao menos um Épico:
 * se nenhum saiu, o último é promovido.
 */
export function invocar(estado: GameState, rng: Rng, quantidade: number): ResultadoInvocacao {
  if (quantidade < 1 || !Number.isInteger(quantidade)) {
    return { ok: false, motivo: 'quantidade_invalida' };
  }
  if (estado.moedas.pergaminho < quantidade) return { ok: false, motivo: 'sem_pergaminho' };

  estado.moedas.pergaminho -= quantidade;

  const pulls: PullResultado[] = [];
  for (let i = 0; i < quantidade; i++) pulls.push(umPull(estado, rng));

  if (quantidade >= GACHA.pullsPorMulti && !pulls.some((p) => p.raridade !== 'comum' && p.raridade !== 'raro')) {
    pulls[pulls.length - 1] = promoverParaEpico(estado, rng, pulls[pulls.length - 1]!);
  }

  let cartasGanhas = 0;
  while (estado.gacha.desdeCartaDeEscolha >= GACHA.pityEscolha) {
    estado.gacha.desdeCartaDeEscolha -= GACHA.pityEscolha;
    estado.gacha.cartasDeEscolha += 1;
    cartasGanhas += 1;
  }

  return { ok: true, invocacao: { pulls, cartasGanhas } };
}

/** Desfaz o resultado comum e concede um Épico no lugar. */
function promoverParaEpico(estado: GameState, rng: Rng, anterior: PullResultado): PullResultado {
  if (anterior.fragmentos > 0) {
    estado.fragmentos[anterior.id] = (estado.fragmentos[anterior.id] ?? 0) - anterior.fragmentos;
  } else {
    delete estado.colecao[anterior.id];
  }
  return conceder(estado, sortearCampeao(rng, 'epico'), 'epico');
}

/** Gasta uma Carta de Escolha num campeão específico. */
export function usarCartaDeEscolha(
  estado: GameState,
  id: string,
): { ok: true; resultado: PullResultado } | { ok: false; motivo: 'sem_carta' | 'campeao_invalido' } {
  if (estado.gacha.cartasDeEscolha < 1) return { ok: false, motivo: 'sem_carta' };

  const def = CAMPEOES.find((c) => c.id === id);
  if (!def) return { ok: false, motivo: 'campeao_invalido' };

  estado.gacha.cartasDeEscolha -= 1;
  return { ok: true, resultado: conceder(estado, id, def.raridade) };
}

/** Quantos pulls faltam para cada garantia. É isto que a tela mostra. */
export function progressoDoPity(estado: GameState): {
  paraLendario: number;
  paraCarta: number;
} {
  return {
    paraLendario: GACHA.pityLendario - estado.gacha.desdeLendario,
    paraCarta: GACHA.pityEscolha - estado.gacha.desdeCartaDeEscolha,
  };
}
