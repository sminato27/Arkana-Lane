import { GACHA } from '../sim/balance.ts';
import { custoDoProximoNivel, nivelMaximo } from './campeoes.ts';
import { CAMPEOES } from '../data/campeoes.ts';
import { nivelDeRessonancia } from './ressonancia.ts';
import { registrar } from './diario.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Ações do jogador.
 *
 * Todas devolvem um resultado explícito em vez de lançar erro ou falhar em
 * silêncio: a interface precisa saber por que um botão não funcionou para
 * poder dizer isso ao jogador.
 */

export type MotivoFalha =
  | 'ouro_insuficiente'
  | 'nivel_maximo'
  | 'campeao_invalido'
  | 'fragmentos_insuficientes'
  | 'estrelas_maximas'
  | 'ja_esta_no_time'
  | 'posicao_invalida';

export type ResultadoAcao = { ok: true; gasto: number } | { ok: false; motivo: MotivoFalha };

export const ESTRELAS_MAXIMAS = GACHA.custoEstrela.length + 1;

export function subirNivel(estado: GameState, indice: number): ResultadoAcao {
  const id = estado.time[indice];
  const campeao = id === undefined ? undefined : estado.colecao[id];
  if (!campeao) return { ok: false, motivo: 'campeao_invalido' };
  if (campeao.nivel >= nivelMaximo(estado.stageMaximo)) {
    return { ok: false, motivo: 'nivel_maximo' };
  }

  const custo = custoDoProximoNivel(campeao.nivel);
  if (estado.moedas.ouro < custo) return { ok: false, motivo: 'ouro_insuficiente' };

  estado.moedas.ouro -= custo;
  campeao.nivel += 1;
  registrar(estado, 'subirNivel');
  return { ok: true, gasto: custo };
}

export function custoDaProximaEstrela(estrelasAtuais: number): number | null {
  return GACHA.custoEstrela[estrelasAtuais - 1] ?? null;
}

/** Sobe uma estrela gastando Fragmentos do próprio campeão. */
export function subirEstrela(estado: GameState, id: string): ResultadoAcao {
  const campeao = estado.colecao[id];
  if (!campeao) return { ok: false, motivo: 'campeao_invalido' };

  const custo = custoDaProximaEstrela(campeao.estrelas);
  if (custo === null) return { ok: false, motivo: 'estrelas_maximas' };
  if ((estado.fragmentos[id] ?? 0) < custo) return { ok: false, motivo: 'fragmentos_insuficientes' };

  estado.fragmentos[id] = (estado.fragmentos[id] ?? 0) - custo;
  campeao.estrelas += 1;
  return { ok: true, gasto: custo };
}

/**
 * Coloca um campeão numa posição do time.
 *
 * Trocar de time é de graça — a Ressonância já garante que o campeão que entra
 * chega no nível do quinto mais alto. Se o campeão escolhido já estiver no time
 * noutra posição, os dois trocam de lugar em vez de duplicar.
 */
export function escalar(estado: GameState, posicao: number, id: string): ResultadoAcao {
  if (posicao < 0 || posicao >= estado.time.length) return { ok: false, motivo: 'posicao_invalida' };
  if (!estado.colecao[id]) return { ok: false, motivo: 'campeao_invalido' };

  const atual = estado.time[posicao]!;
  if (atual === id) return { ok: false, motivo: 'ja_esta_no_time' };

  const ondeJaEsta = estado.time.indexOf(id);
  if (ondeJaEsta >= 0) estado.time[ondeJaEsta] = atual;

  estado.time[posicao] = id;
  return { ok: true, gasto: 0 };
}

/**
 * Sobe o nível do campeão mais barato do time, repetidamente. É a heurística de
 * jogador razoável usada pelos testes de curva, e o que o botão de subir tudo
 * faz na interface.
 */
export function subirTudoQuePuder(estado: GameState, limite = 500): number {
  let compras = 0;

  while (compras < limite) {
    let melhorIndice = -1;
    let menorCusto = Infinity;

    for (let i = 0; i < estado.time.length; i++) {
      const campeao = estado.colecao[estado.time[i]!];
      if (!campeao || campeao.nivel >= nivelMaximo(estado.stageMaximo)) continue;
      const custo = custoDoProximoNivel(campeao.nivel);
      if (custo < menorCusto) {
        menorCusto = custo;
        melhorIndice = i;
      }
    }

    if (melhorIndice < 0 || estado.moedas.ouro < menorCusto) break;
    subirNivel(estado, melhorIndice);
    compras += 1;
  }

  return compras;
}

export interface EntradaDaColecao {
  id: string;
  nome: string;
  possui: boolean;
  nivel: number;
  estrelas: number;
  fragmentos: number;
  noTime: boolean;
}

/** O elenco inteiro anotado com o que o jogador tem. Alimenta a tela de coleção. */
export function lerColecao(estado: GameState): EntradaDaColecao[] {
  const ressonancia = nivelDeRessonancia(estado.colecao);

  return CAMPEOES.map((def) => {
    const possuido = estado.colecao[def.id];
    return {
      id: def.id,
      nome: def.nome,
      possui: possuido !== undefined,
      nivel: possuido ? Math.max(possuido.nivel, ressonancia) : 0,
      estrelas: possuido?.estrelas ?? 0,
      fragmentos: estado.fragmentos[def.id] ?? 0,
      noTime: estado.time.includes(def.id),
    };
  });
}
