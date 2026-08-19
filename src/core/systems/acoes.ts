import { CAMPEAO } from '../sim/balance.ts';
import { custoDoProximoNivel } from './campeoes.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Ações do jogador. Todas devolvem um resultado explícito em vez de lançar erro
 * ou falhar em silêncio — a interface precisa saber por que um botão não
 * funcionou para poder dizer isso ao jogador.
 */

export type ResultadoAcao =
  | { ok: true; gasto: number }
  | { ok: false; motivo: 'ouro_insuficiente' | 'nivel_maximo' | 'campeao_invalido' };

export function subirNivel(estado: GameState, indice: number): ResultadoAcao {
  const campeao = estado.time[indice];
  if (!campeao) return { ok: false, motivo: 'campeao_invalido' };
  if (campeao.nivel >= CAMPEAO.nivelMaximoInicial) return { ok: false, motivo: 'nivel_maximo' };

  const custo = custoDoProximoNivel(campeao.nivel);
  if (estado.moedas.ouro < custo) return { ok: false, motivo: 'ouro_insuficiente' };

  estado.moedas.ouro -= custo;
  campeao.nivel += 1;
  return { ok: true, gasto: custo };
}

/**
 * Sobe o nível do campeão mais barato disponível, repetidamente, enquanto
 * houver ouro. É a heurística de "jogador razoável" usada pelos testes de
 * curva, e também o que o botão de subir tudo faz na interface.
 */
export function subirTudoQuePuder(estado: GameState, limite = 500): number {
  let compras = 0;

  while (compras < limite) {
    let melhorIndice = -1;
    let menorCusto = Infinity;

    for (let i = 0; i < estado.time.length; i++) {
      const c = estado.time[i]!;
      if (c.nivel >= CAMPEAO.nivelMaximoInicial) continue;
      const custo = custoDoProximoNivel(c.nivel);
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
