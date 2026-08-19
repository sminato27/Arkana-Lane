import { TIME_INICIAL } from '../data/campeoes.ts';
import type { CampeaoPossuido, Faccao } from '../domain/tipos.ts';
import type { Batalha } from '../systems/combate.ts';

export const VERSAO_SAVE = 1;

export interface Moedas {
  ouro: number;
  essencia: number;
  gema: number;
  pergaminho: number;
}

export interface Estatisticas {
  batalhasVencidas: number;
  batalhasPerdidas: number;
  ouroTotalGanho: number;
  msJogados: number;
}

/**
 * Estado completo do jogo. É um objeto de dados puro, sem métodos: salvar é
 * `JSON.stringify(state)`, e carregar não precisa de desserializador próprio.
 */
export interface GameState {
  versao: number;
  semente: number;

  moedas: Moedas;
  time: CampeaoPossuido[];

  stageAtual: number;
  stageMaximo: number;
  /** Onda dentro do stage, de 1 até o total. Chefe tem uma onda só. */
  ondaAtual: number;
  faccaoDoStage: Faccao;

  /** Melhorias permanentes compradas em Ouro que elevam a taxa offline. */
  upgradesDeTaxaOffline: number;
  temAssinatura: boolean;

  /** Marca de tempo da última vez que o jogo esteve ativo, para o cálculo offline. */
  ultimaPresencaMs: number;
  /** Maior relógio já visto, catraca contra relógio adulterado. */
  catracaRelogioMs: number;

  estatisticas: Estatisticas;

  /** Batalha em andamento. Não é persistida: ao carregar, começa de novo. */
  batalha: Batalha | null;
}

/** Facções dos inimigos por stage, em ciclo — ensina o counter na prática. */
const CICLO_INIMIGO: readonly Faccao[] = ['abismo', 'forja', 'aurora', 'verdejo'];

export function faccaoInimigaDoStage(stage: number): Faccao {
  return CICLO_INIMIGO[(stage - 1) % CICLO_INIMIGO.length]!;
}

export function novoJogo(agoraMs: number, semente = 1): GameState {
  return {
    versao: VERSAO_SAVE,
    semente,
    moedas: { ouro: 0, essencia: 0, gema: 0, pergaminho: 0 },
    time: TIME_INICIAL.map((id): CampeaoPossuido => ({ id, nivel: 1, estrelas: 1 })),
    stageAtual: 1,
    stageMaximo: 1,
    ondaAtual: 1,
    faccaoDoStage: faccaoInimigaDoStage(1),
    upgradesDeTaxaOffline: 0,
    temAssinatura: false,
    ultimaPresencaMs: agoraMs,
    catracaRelogioMs: agoraMs,
    estatisticas: {
      batalhasVencidas: 0,
      batalhasPerdidas: 0,
      ouroTotalGanho: 0,
      msJogados: 0,
    },
    batalha: null,
  };
}
