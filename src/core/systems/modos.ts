import { MASMORRA, RECOMPENSAS, TORRE } from '../sim/balance.ts';
import { montarEsquadraoInimigo, montarTimeDoJogador } from './campeoes.ts';
import { iniciarBatalha, resolverBatalha } from './combate.ts';
import { nivelDeRessonancia } from './ressonancia.ts';
import { ouroPorMinuto, poderDoAndar } from './progression.ts';
import { multiplicadorDeOuro, bonusDePoder } from './talentos.ts';
import { FACCOES, type Faccao } from '../domain/tipos.ts';
import { registrar } from './diario.ts';
import { timeDoJogador, type GameState } from '../sim/GameState.ts';

/**
 * Torre Infinita e Masmorra Diária.
 *
 * Os dois reusam o motor de combate — custo de produção baixíssimo — e existem
 * para cumprir o Pilar 2: travar sempre abre outra porta. A torre cresce mais
 * rápido que a campanha, então é a parede *opcional*; a masmorra é o
 * compromisso diário que ensina o counter na prática.
 */

function montarTimeCompleto(estado: GameState) {
  return montarTimeDoJogador(timeDoJogador(estado), {
    nivelRessonancia: nivelDeRessonancia(estado.colecao),
    equipamento: estado.equipamento,
    bonusExtra: bonusDePoder(estado),
  });
}

// ------------------------------------------------------------------- torre

/** Facção do andar, em ciclo, para que a torre também ensine o counter. */
export function faccaoDoAndar(andar: number): Faccao {
  return FACCOES[(andar - 1) % FACCOES.length]!;
}

export type ResultadoTorre =
  | { ok: true; venceu: boolean; andar: number; gemas: number; pergaminhos: number }
  | { ok: false; motivo: 'sem_tentativa' };

/**
 * Tenta o próximo andar. Não há limite de tentativas: a torre é a porta que o
 * jogador empurra quando a campanha travou, e cobrar tentativa aqui esvaziaria
 * exatamente o propósito dela.
 */
export function tentarAndar(estado: GameState): ResultadoTorre {
  const andar = estado.torre.andar;
  // A torre tem a própria curva, mais íngreme que a da campanha: é ela que
  // torna a torre a parede opcional em vez de um atalho.
  const inimigos = montarEsquadraoInimigo(
    andar,
    faccaoDoAndar(andar),
    false,
    poderDoAndar(andar),
  );

  const batalha = iniciarBatalha(montarTimeCompleto(estado), inimigos);
  const venceu = resolverBatalha(batalha).resultado === 'vitoria';

  if (!venceu) return { ok: true, venceu: false, andar, gemas: 0, pergaminhos: 0 };

  estado.torre.andar += 1;
  estado.torre.maiorAndar = Math.max(estado.torre.maiorAndar, andar);
  registrar(estado, 'torre');

  const baú = andar % TORRE.bauACadaAndares === 0;
  const gemas = baú ? 40 : 5;
  const pergaminhos = baú ? 1 : 0;
  estado.moedas.gema += gemas;
  estado.moedas.pergaminho += pergaminhos;

  return { ok: true, venceu: true, andar, gemas, pergaminhos };
}

// ---------------------------------------------------------------- masmorra

export type RecursoDaMasmorra = 'ouro' | 'essencia' | 'equipamento';

/**
 * Rotação semanal. Segunda e quinta pagam Ouro, terça e sexta Essência, quarta
 * e sábado material de equipamento, e domingo paga tudo.
 */
export function masmorraDoDia(diaDaSemana: number): {
  recurso: RecursoDaMasmorra | 'todos';
  faccao: Faccao;
} {
  const tabela: (RecursoDaMasmorra | 'todos')[] = [
    'todos', // domingo
    'ouro',
    'essencia',
    'equipamento',
    'ouro',
    'essencia',
    'equipamento',
  ];
  return {
    recurso: tabela[diaDaSemana % 7]!,
    faccao: FACCOES[diaDaSemana % FACCOES.length]!,
  };
}

/** Dia absoluto desde a época, usado para saber quando as tentativas resetam. */
export function diaAbsoluto(agoraMs: number): number {
  return Math.floor(agoraMs / 86_400_000);
}

export function tentativasDisponiveis(estado: GameState, agoraMs: number): number {
  const hoje = diaAbsoluto(agoraMs);
  if (estado.masmorra.dia !== hoje) return MASMORRA.tentativasPorDia;
  return Math.max(0, MASMORRA.tentativasPorDia - estado.masmorra.usadas);
}

export type ResultadoMasmorra =
  | { ok: true; venceu: boolean; ouro: number; essencia: number; restantes: number }
  | { ok: false; motivo: 'sem_tentativa' };

export function tentarMasmorra(estado: GameState, agoraMs: number): ResultadoMasmorra {
  const hoje = diaAbsoluto(agoraMs);
  if (estado.masmorra.dia !== hoje) {
    estado.masmorra.dia = hoje;
    estado.masmorra.usadas = 0;
  }
  if (estado.masmorra.usadas >= MASMORRA.tentativasPorDia) {
    return { ok: false, motivo: 'sem_tentativa' };
  }

  estado.masmorra.usadas += 1;

  const { recurso, faccao } = masmorraDoDia(new Date(agoraMs).getUTCDay());
  const stage = Math.max(1, Math.round(estado.stageMaximo * MASMORRA.fatorDeStage));

  const batalha = iniciarBatalha(
    montarTimeCompleto(estado),
    montarEsquadraoInimigo(stage, faccao, false),
  );
  const venceu = resolverBatalha(batalha).resultado === 'vitoria';
  const restantes = MASMORRA.tentativasPorDia - estado.masmorra.usadas;

  if (!venceu) return { ok: true, venceu: false, ouro: 0, essencia: 0, restantes };

  const base = ouroPorMinuto(estado.stageMaximo) * 60 * MASMORRA.multiplicadorRecompensa;
  const ouro = recurso === 'ouro' || recurso === 'todos' ? base * multiplicadorDeOuro(estado) : 0;
  const essencia = recurso === 'essencia' || recurso === 'todos' ? base * 0.5 : 0;

  estado.moedas.ouro += ouro;
  estado.moedas.essencia += essencia;
  if (recurso === 'equipamento' || recurso === 'todos') {
    estado.moedas.pergaminho += RECOMPENSAS.pergaminhoPorStageNovo;
  }
  registrar(estado, 'masmorra');

  return { ok: true, venceu: true, ouro, essencia, restantes };
}
