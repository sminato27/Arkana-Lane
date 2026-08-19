import { COMBATE, RECOMPENSAS } from './balance.ts';
import { faccaoInimigaDoStage, timeDoJogador, type GameState } from './GameState.ts';
import { ehStageDeChefe, ouroPorMinuto } from '../systems/progression.ts';
import { montarEsquadraoInimigo, montarTimeDoJogador } from '../systems/campeoes.ts';
import { nivelDeRessonancia } from '../systems/ressonancia.ts';
import { bonusDePoder, multiplicadorAfk, multiplicadorDeOuro } from '../systems/talentos.ts';
import { iniciarBatalha, passoDeBatalha, PASSO_MS } from '../systems/combate.ts';
import { registrar } from '../systems/diario.ts';

/**
 * O tick da simulação. É puro no sentido que importa: dado o mesmo estado e o
 * mesmo `dtMs`, produz sempre o mesmo estado seguinte. Nada aqui lê relógio,
 * sorteia número ou toca o DOM.
 *
 * Muda o estado no lugar por desempenho — o loop roda a 10 Hz e o estado é
 * grande o bastante para que copiar a cada passo importe.
 */
export function tick(estado: GameState, dtMs: number): GameState {
  if (dtMs <= 0) return estado;

  acumularOuro(estado, dtMs, multiplicadorAfk(estado));
  estado.estatisticas.msJogados += dtMs;

  avancarBatalha(estado, dtMs);
  return estado;
}

export function acumularOuro(estado: GameState, dtMs: number, taxa: number): number {
  const ganho =
    ouroPorMinuto(estado.stageMaximo) * (dtMs / 60_000) * taxa * multiplicadorDeOuro(estado);
  estado.moedas.ouro += ganho;
  estado.estatisticas.ouroTotalGanho += ganho;
  return ganho;
}

/** Quantas ondas o stage atual tem. Chefe é uma onda única. */
export function ondasDoStage(stage: number): number {
  return ehStageDeChefe(stage) ? 1 : COMBATE.ondasPorStage;
}

function garantirBatalha(estado: GameState): void {
  if (estado.batalha !== null) return;

  const ehChefe = ehStageDeChefe(estado.stageAtual);
  estado.faccaoDoStage = faccaoInimigaDoStage(estado.stageAtual);
  estado.batalha = iniciarBatalha(
    montarTimeDoJogador(timeDoJogador(estado), {
      nivelRessonancia: nivelDeRessonancia(estado.colecao),
      equipamento: estado.equipamento,
      bonusExtra: bonusDePoder(estado),
    }),
    montarEsquadraoInimigo(estado.stageAtual, estado.faccaoDoStage, ehChefe),
  );
}

function avancarBatalha(estado: GameState, dtMs: number): void {
  let restante = dtMs;

  // O passo do combate é fixo. Um `dtMs` grande vira vários passos, o que
  // mantém o resultado idêntico independente da taxa de quadros do aparelho.
  while (restante >= PASSO_MS) {
    garantirBatalha(estado);
    const batalha = estado.batalha!;

    passoDeBatalha(batalha);
    restante -= PASSO_MS;

    if (batalha.resultado === null) continue;

    if (batalha.resultado === 'vitoria') {
      estado.estatisticas.batalhasVencidas += 1;
      if (ehStageDeChefe(estado.stageAtual)) estado.moedas.gema += RECOMPENSAS.gemasPorChefe;
      avancarProgresso(estado);
    } else {
      estado.estatisticas.batalhasPerdidas += 1;
      estado.ondaAtual = 1;
    }

    estado.batalha = null;
  }
}

function avancarProgresso(estado: GameState): void {
  const total = ondasDoStage(estado.stageAtual);

  if (estado.ondaAtual < total) {
    estado.ondaAtual += 1;
    return;
  }

  estado.stageAtual += 1;
  estado.ondaAtual = 1;

  if (estado.stageAtual > estado.stageMaximo) {
    estado.stageMaximo = estado.stageAtual;
    estado.moedas.pergaminho += RECOMPENSAS.pergaminhoPorStageNovo;
    registrar(estado, 'vencerStage');
  }
}
