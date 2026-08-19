import { insigniasAoReconvocar, podeReconvocar } from './progression.ts';
import { stageInicial, talentosIniciais } from './talentos.ts';
import { faccaoInimigaDoStage, equipamentoInicial, type GameState } from '../sim/GameState.ts';

/**
 * Reconvocação — a única camada de prestígio.
 *
 * Resetável a qualquer momento, com recompensa proporcional à profundidade
 * alcançada. É de propósito: a armadilha que mais mata idle é travar o jogador a
 * 60% de um portão de reset, sem nada pra fazer, por um dia inteiro. Aqui não há
 * portão — só um botão que sempre paga alguma coisa depois do stage de destrave.
 *
 * O que sobrevive ao reset é o que faz a segunda corrida valer a pena: a
 * coleção inteira, as estrelas, as relíquias e as Insígnias.
 */

export interface PreviaDaReconvocacao {
  disponivel: boolean;
  insignias: number;
  /** Quanto o jogador já tem guardado, para comparar com o que vai ganhar. */
  insigniasAtuais: number;
  stageDeRetorno: number;
}

export function preverReconvocacao(estado: GameState): PreviaDaReconvocacao {
  return {
    disponivel: podeReconvocar(estado.stageMaximo),
    insignias: insigniasAoReconvocar(estado.stageMaximo),
    insigniasAtuais: estado.insignias,
    stageDeRetorno: stageInicial(estado.reliquias),
  };
}

export type ResultadoReconvocacao =
  | { ok: true; insigniasGanhas: number; stageDeRetorno: number }
  | { ok: false; motivo: 'ainda_nao_destravou' };

export function reconvocar(estado: GameState): ResultadoReconvocacao {
  if (!podeReconvocar(estado.stageMaximo)) {
    return { ok: false, motivo: 'ainda_nao_destravou' };
  }

  const ganho = insigniasAoReconvocar(estado.stageMaximo);
  const stage = stageInicial(estado.reliquias);

  estado.insignias += ganho;
  estado.reconvocacoes += 1;

  // Zera: a corrida recomeça.
  estado.stageAtual = stage;
  estado.stageMaximo = stage;
  estado.ondaAtual = 1;
  estado.faccaoDoStage = faccaoInimigaDoStage(stage);
  estado.moedas.ouro = 0;
  estado.talentos = talentosIniciais();
  estado.equipamento = equipamentoInicial();
  estado.batalha = null;
  for (const campeao of Object.values(estado.colecao)) campeao.nivel = 1;

  // Preserva: coleção, estrelas, fragmentos, relíquias, Insígnias, Gemas,
  // Pergaminhos, a torre e o histórico. Reconvocar não pode apagar o que o
  // jogador colecionou, senão ninguém aperta o botão duas vezes.
  return { ok: true, insigniasGanhas: ganho, stageDeRetorno: stage };
}
