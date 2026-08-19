import { COMBATE, CURVA, PRESTIGIO, TORRE } from '../sim/balance.ts';

/**
 * As curvas do jogo, isoladas em funcoes puras.
 *
 * O principio que gera o ritmo inteiro: o inimigo cresce mais rapido que a
 * producao, e a diferenca entre os dois expoentes E a parede. Mudar esses dois
 * numeros muda o jogo todo -- por isso eles moram em balance.ts, e nao aqui.
 */

/** Poder do inimigo num stage da campanha. */
export function poderDoStage(stage: number): number {
  if (stage < 1) throw new RangeError(`Stage precisa ser >= 1, recebido ${stage}`);

  const { poderBase, crescimentoInimigo, crescimentoInimigoTardio, stageDesaceleracao } = CURVA;

  if (stage <= stageDesaceleracao) {
    return poderBase * crescimentoInimigo ** (stage - 1);
  }

  const poderNoCorte = poderBase * crescimentoInimigo ** (stageDesaceleracao - 1);
  return poderNoCorte * crescimentoInimigoTardio ** (stage - stageDesaceleracao);
}

/**
 * Peso do chefe no stage, em rampa. Ver a justificativa em `balance.ts`: o
 * primeiro chefe precisa ensinar, não barrar.
 */
export function multiplicadorHpChefe(stage: number): number {
  const { multiplicadorHpChefeInicial, multiplicadorHpChefeFinal, stagePesoChefeCheio } = COMBATE;
  const progresso = Math.min(1, Math.max(0, stage / stagePesoChefeCheio));
  return (
    multiplicadorHpChefeInicial +
    (multiplicadorHpChefeFinal - multiplicadorHpChefeInicial) * progresso
  );
}

/** Vida de um chefe, relativa ao esquadrão comum do mesmo stage. */
export function poderDoChefe(stage: number): number {
  return poderDoStage(stage) * multiplicadorHpChefe(stage);
}

/** Se o stage e um stage de chefe. Capitulo tem 20 stages. */
export function ehStageDeChefe(stage: number): boolean {
  const posicaoNoCapitulo = ((stage - 1) % 20) + 1;
  return posicaoNoCapitulo % 5 === 0;
}

/** Capitulo a que o stage pertence, comecando em 1. */
export function capituloDoStage(stage: number): number {
  return Math.floor((stage - 1) / 20) + 1;
}

/**
 * Ouro por minuto de acumulo AFK, definido pelo MAIOR stage ja alcancado.
 *
 * E isso que torna avancar sempre a jogada certa e elimina a duvida de
 * "onde devo farmar" -- que e uma das maiores fontes de confusao do genero.
 */
export function ouroPorMinuto(stageMaximo: number): number {
  if (stageMaximo < 1) return 0;
  return CURVA.ouroBase * CURVA.crescimentoOuro ** (stageMaximo - 1);
}

/** Custo do proximo nivel de um campeao. */
export function custoDoNivel(nivelAtual: number, custoBase: number): number {
  return custoBase * CURVA.crescimentoCustoNivel ** nivelAtual;
}

/** Poder de um andar da Torre Infinita -- a parede opcional. */
export function poderDoAndar(andar: number): number {
  return CURVA.poderBase * TORRE.crescimentoPorAndar ** (andar - 1);
}

/**
 * Insignias ganhas ao reconvocar. Zero antes do stage de destrave.
 *
 * O reset e livre a qualquer momento e a recompensa escala com a profundidade
 * alcancada. Isso evita a armadilha que mais mata idle: travar o jogador a 60%
 * de um portao de reset, sem nada pra fazer, por um dia inteiro.
 */
export function insigniasAoReconvocar(stageMaximo: number): number {
  if (stageMaximo < PRESTIGIO.stageDestrava) return 0;
  const razao = stageMaximo / PRESTIGIO.stageDestrava;
  return Math.floor(PRESTIGIO.fator * razao ** PRESTIGIO.expoente);
}

export function podeReconvocar(stageMaximo: number): boolean {
  return stageMaximo >= PRESTIGIO.stageDestrava;
}
