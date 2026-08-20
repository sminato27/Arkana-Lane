import { LOGIN } from '../sim/balance.ts';
import { diaAbsoluto } from './modos.ts';
import { CAMPEOES } from '../data/campeoes.ts';
import { nivelDeRessonancia } from './ressonancia.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Calendário de login de sete dias.
 *
 * Mira a métrica mais fraca do gênero: D7 fica em torno de 14%. Por isso o
 * prêmio do sétimo dia é um campeão Épico garantido — algo que muda o time de
 * verdade, não mais uma pilha de moeda.
 *
 * O dia avança por login, não por data. Faltar um dia não zera nada: a
 * progressão é acumulativa e o jogador nunca perde o que já andou. Punir
 * ausência é o que transforma retenção em ansiedade.
 */

export interface EstadoLogin {
  /** Quantos dias do calendário já foram resgatados. */
  diasResgatados: number;
  /** Último dia absoluto em que o jogador resgatou. */
  ultimoDia: number;
}

export function loginInicial(): EstadoLogin {
  return { diasResgatados: 0, ultimoDia: -1 };
}

export interface PremioDeLogin {
  dia: number;
  descricao: string;
  gema: number;
  pergaminho: number;
  /** Preenchido só no sétimo dia. */
  campeaoEpico: boolean;
}

export const CALENDARIO: readonly PremioDeLogin[] = [
  { dia: 1, descricao: '100 Gemas', gema: 100, pergaminho: 0, campeaoEpico: false },
  { dia: 2, descricao: '2 Pergaminhos', gema: 0, pergaminho: 2, campeaoEpico: false },
  { dia: 3, descricao: '150 Gemas', gema: 150, pergaminho: 0, campeaoEpico: false },
  { dia: 4, descricao: '3 Pergaminhos', gema: 0, pergaminho: 3, campeaoEpico: false },
  { dia: 5, descricao: '200 Gemas', gema: 200, pergaminho: 0, campeaoEpico: false },
  { dia: 6, descricao: '5 Pergaminhos', gema: 0, pergaminho: 5, campeaoEpico: false },
  { dia: 7, descricao: 'Um campeão Épico', gema: 300, pergaminho: 0, campeaoEpico: true },
];

export function premioDeHoje(estado: GameState): PremioDeLogin | null {
  if (estado.login.diasResgatados >= LOGIN.dias) return null;
  return CALENDARIO[estado.login.diasResgatados] ?? null;
}

export function podeResgatar(estado: GameState, agoraMs: number): boolean {
  return premioDeHoje(estado) !== null && estado.login.ultimoDia !== diaAbsoluto(agoraMs);
}

export type ResultadoLogin =
  | { ok: true; premio: PremioDeLogin; campeaoGanho: string | null }
  | { ok: false; motivo: 'ja_resgatou_hoje' | 'calendario_completo' };

export function resgatarLogin(estado: GameState, agoraMs: number): ResultadoLogin {
  const premio = premioDeHoje(estado);
  if (!premio) return { ok: false, motivo: 'calendario_completo' };
  if (estado.login.ultimoDia === diaAbsoluto(agoraMs)) {
    return { ok: false, motivo: 'ja_resgatou_hoje' };
  }

  estado.login.diasResgatados += 1;
  estado.login.ultimoDia = diaAbsoluto(agoraMs);
  estado.moedas.gema += premio.gema;
  estado.moedas.pergaminho += premio.pergaminho;

  let campeaoGanho: string | null = null;
  if (premio.campeaoEpico) campeaoGanho = concederEpico(estado);

  return { ok: true, premio, campeaoGanho };
}

/**
 * Entrega um Épico que o jogador ainda não tem. Se já tiver todos, entrega o
 * primeiro mesmo assim — que vira Fragmento, porque nenhum prêmio pode ser
 * nada.
 */
function concederEpico(estado: GameState): string {
  const epicos = CAMPEOES.filter((c) => c.raridade === 'epico');
  const inedito = epicos.find((c) => estado.colecao[c.id] === undefined);
  const escolhido = inedito ?? epicos[0]!;

  if (estado.colecao[escolhido.id] === undefined) {
    estado.colecao[escolhido.id] = {
      id: escolhido.id,
      nivel: nivelDeRessonancia(estado.colecao),
      estrelas: 1,
    };
  } else {
    estado.fragmentos[escolhido.id] = (estado.fragmentos[escolhido.id] ?? 0) + 10;
  }

  return escolhido.id;
}
