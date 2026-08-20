import { TIME_INICIAL } from '../data/campeoes.ts';
import {
  loadoutVazio,
  PAPEIS,
  type CampeaoPossuido,
  type Faccao,
  type Loadout,
  type Papel,
} from '../domain/tipos.ts';
import type { Batalha } from '../systems/combate.ts';
import {
  reliquiasIniciais,
  talentosIniciais,
  type Reliquias,
  type Talentos,
} from '../systems/talentos.ts';
import { diarioInicial, type EstadoDiario } from '../systems/diario.ts';
import { loginInicial, type EstadoLogin } from '../systems/login.ts';

export const VERSAO_SAVE = 4;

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
  invocacoes: number;
}

export interface EstadoGacha {
  /** Pulls desde o último Lendário. Chega em 60, o próximo é garantido. */
  desdeLendario: number;
  /** Pulls acumulados rumo à próxima Carta de Escolha. Nunca reseta sozinho. */
  desdeCartaDeEscolha: number;
  cartasDeEscolha: number;
}

/**
 * Estado completo do jogo. É um objeto de dados puro, sem métodos: salvar é
 * `JSON.stringify(state)`, e carregar não precisa de desserializador próprio.
 */
export interface GameState {
  versao: number;
  semente: number;

  moedas: Moedas;

  /** Todos os campeões que o jogador possui, por id. */
  colecao: Record<string, CampeaoPossuido>;
  /** Os cinco em combate, por id. A coleção é a fonte dos atributos. */
  time: string[];
  /** Fragmentos por campeão, usados para subir estrela. */
  fragmentos: Record<string, number>;

  gacha: EstadoGacha;

  /** Moeda de prestígio. Sobrevive à Reconvocação. */
  insignias: number;
  reconvocacoes: number;
  /** Árvore paga em Ouro. Zera ao reconvocar. */
  talentos: Talentos;
  /** Árvore paga em Insígnia. Sobrevive ao reset. */
  reliquias: Reliquias;
  torre: { andar: number; maiorAndar: number };
  masmorra: { dia: number; usadas: number };
  diario: EstadoDiario;
  login: EstadoLogin;
  /** Ids das conquistas ja resgatadas. */
  conquistas: string[];
  /** Um loadout de seis slots por papel. */
  equipamento: Record<Papel, Loadout>;

  stageAtual: number;
  stageMaximo: number;
  /** Onda dentro do stage, de 1 até o total. Chefe tem uma onda só. */
  ondaAtual: number;
  faccaoDoStage: Faccao;

  /** Melhorias permanentes compradas em Ouro que elevam a taxa offline. */
  upgradesDeTaxaOffline: number;
  temAssinatura: boolean;

  /** Marca de tempo da última vez que o jogo esteve ativo. */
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

export function equipamentoInicial(): Record<Papel, Loadout> {
  return Object.fromEntries(PAPEIS.map((p) => [p, loadoutVazio()])) as Record<Papel, Loadout>;
}

export function novoJogo(agoraMs: number, semente = 1): GameState {
  const colecao: Record<string, CampeaoPossuido> = {};
  for (const id of TIME_INICIAL) colecao[id] = { id, nivel: 1, estrelas: 1 };

  return {
    versao: VERSAO_SAVE,
    semente,
    moedas: { ouro: 0, essencia: 0, gema: 0, pergaminho: 0 },
    colecao,
    time: [...TIME_INICIAL],
    fragmentos: {},
    gacha: { desdeLendario: 0, desdeCartaDeEscolha: 0, cartasDeEscolha: 0 },
    insignias: 0,
    reconvocacoes: 0,
    talentos: talentosIniciais(),
    reliquias: reliquiasIniciais(),
    torre: { andar: 1, maiorAndar: 0 },
    masmorra: { dia: 0, usadas: 0 },
    diario: diarioInicial(),
    login: loginInicial(),
    conquistas: [],
    equipamento: equipamentoInicial(),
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
      invocacoes: 0,
    },
    batalha: null,
  };
}

/** Os campeões do time, na ordem, resolvidos contra a coleção. */
export function timeDoJogador(estado: GameState): CampeaoPossuido[] {
  return estado.time
    .map((id) => estado.colecao[id])
    .filter((c): c is CampeaoPossuido => c !== undefined);
}
