import { COMBATE } from '../sim/balance.ts';
import { FACCOES, type Faccao } from '../domain/tipos.ts';

/**
 * Ciclo fechado de counter. A lógica se lê sozinha de propósito — luz dissipa
 * sombra, corrupção apodrece a vida, raiz quebra máquina, máquina fura armadura
 * — porque o jogador precisa acertar o counter de cabeça, sem consultar tabela.
 */
const BATE_EM: Record<Faccao, Faccao> = {
  aurora: 'abismo',
  abismo: 'verdejo',
  verdejo: 'forja',
  forja: 'aurora',
};

export function faccaoQueSofre(faccao: Faccao): Faccao {
  return BATE_EM[faccao];
}

export function temVantagem(atacante: Faccao, defensor: Faccao): boolean {
  return BATE_EM[atacante] === defensor;
}

export type Relacao = 'vantagem' | 'desvantagem' | 'neutra';

export function relacaoEntre(atacante: Faccao, defensor: Faccao): Relacao {
  if (temVantagem(atacante, defensor)) return 'vantagem';
  if (temVantagem(defensor, atacante)) return 'desvantagem';
  return 'neutra';
}

/** Multiplicador aplicado ao dano que o atacante causa no defensor. */
export function modificadorDeDano(atacante: Faccao, defensor: Faccao): number {
  switch (relacaoEntre(atacante, defensor)) {
    case 'vantagem':
      return 1 + COMBATE.bonusCounterDano;
    case 'desvantagem':
      return 1 - COMBATE.reducaoCounterDano;
    case 'neutra':
      return 1;
  }
}

/**
 * Bônus de time por quantidade de campeões da mesma facção.
 *
 * O valor de cinco iguais precisa competir com o counter. É essa tensão que faz
 * o jogador querer um time por facção, ou seja, colecionar cinco vezes mais.
 */
export function bonusDeFaccao(faccoesDoTime: readonly Faccao[]): number {
  const contagem = new Map<Faccao, number>();
  for (const f of faccoesDoTime) contagem.set(f, (contagem.get(f) ?? 0) + 1);

  const maior = Math.max(0, ...contagem.values());
  const tabela: Record<number, number> = COMBATE.bonusFaccao;
  return tabela[Math.min(maior, 5)] ?? 0;
}

export function contarPorFaccao(faccoesDoTime: readonly Faccao[]): Record<Faccao, number> {
  const contagem = Object.fromEntries(FACCOES.map((f) => [f, 0])) as Record<Faccao, number>;
  for (const f of faccoesDoTime) contagem[f] += 1;
  return contagem;
}
