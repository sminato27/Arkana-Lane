import type { CampeaoPossuido } from '../domain/tipos.ts';

/**
 * Ressonância.
 *
 * Todo campeão fora do time principal é automaticamente nivelado ao nível do
 * quinto campeão mais alto do jogador. Ninguém fica para trás por não ter sido
 * escolhido.
 *
 * O que isso compra é grande: acaba o medo de investir no campeão errado, e
 * trocar de time passa a custar zero. E é justamente por trocar de time ser
 * barato que puxar no gacha vale a pena — um campeão novo entra jogável na
 * hora, em vez de exigir horas de investimento antes de servir para alguma
 * coisa.
 */
export const CAMPEOES_QUE_DEFINEM = 5;

export function nivelDeRessonancia(colecao: Record<string, CampeaoPossuido>): number {
  const niveis = Object.values(colecao)
    .map((c) => c.nivel)
    .sort((a, b) => b - a);

  if (niveis.length === 0) return 1;
  return niveis[Math.min(CAMPEOES_QUE_DEFINEM, niveis.length) - 1] ?? 1;
}

/** Nível com que o campeão realmente entra em combate. */
export function nivelEfetivo(campeao: CampeaoPossuido, nivelRessonancia: number): number {
  return Math.max(campeao.nivel, nivelRessonancia);
}

/** Aplica a ressonância a um campeão, para uso direto pelo combate. */
export function comRessonancia(
  campeao: CampeaoPossuido,
  nivelRessonancia: number,
): CampeaoPossuido {
  const nivel = nivelEfetivo(campeao, nivelRessonancia);
  return nivel === campeao.nivel ? campeao : { ...campeao, nivel };
}
