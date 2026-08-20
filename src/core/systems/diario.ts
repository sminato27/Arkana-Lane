import { DIARIO } from '../sim/balance.ts';
import { diaAbsoluto } from './modos.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Missões diárias em escada de pontos.
 *
 * Cada tarefa vale pontos até um limite; os baús abrem em 20, 40, 60 e 80. O
 * jogador escolhe por onde chegar lá, e quem tem pouco tempo pega os primeiros
 * marcos sem se sentir devendo o resto — que é a diferença entre compromisso e
 * dívida.
 */

export const TAREFAS = [
  { id: 'coletarAfk', nome: 'Coletar o acúmulo', meta: 2, pontos: 10 },
  { id: 'invocar', nome: 'Invocar um campeão', meta: 1, pontos: 10 },
  { id: 'subirNivel', nome: 'Subir 3 níveis', meta: 3, pontos: 10 },
  { id: 'vencerStage', nome: 'Vencer 3 stages', meta: 3, pontos: 10 },
  { id: 'masmorra', nome: 'Concluir uma masmorra', meta: 1, pontos: 15 },
  { id: 'torre', nome: 'Subir 5 andares da torre', meta: 5, pontos: 15 },
  { id: 'equipar', nome: 'Melhorar 3 slots', meta: 3, pontos: 10 },
] as const;

export type TarefaId = (typeof TAREFAS)[number]['id'];
export type ProgressoDiario = Partial<Record<TarefaId, number>>;

export interface EstadoDiario {
  dia: number;
  progresso: ProgressoDiario;
  /** Índices dos marcos já resgatados hoje. */
  resgatados: number[];
}

export function diarioInicial(): EstadoDiario {
  return { dia: -1, progresso: {}, resgatados: [] };
}

/** Zera as tarefas quando vira o dia. Chamado antes de qualquer leitura. */
export function sincronizarDia(estado: GameState, agoraMs: number): boolean {
  const hoje = diaAbsoluto(agoraMs);
  if (estado.diario.dia === hoje) return false;

  estado.diario = { dia: hoje, progresso: {}, resgatados: [] };
  return true;
}

/**
 * Registra avanço numa tarefa. Chamado de dentro dos sistemas que a cumprem —
 * é por isso que o progresso não pode ser burlado pela interface.
 */
export function registrar(estado: GameState, id: TarefaId, quantidade = 1): void {
  const tarefa = TAREFAS.find((t) => t.id === id);
  if (!tarefa) return;

  const atual = estado.diario.progresso[id] ?? 0;
  estado.diario.progresso[id] = Math.min(tarefa.meta, atual + quantidade);
}

export function pontosDe(estado: GameState): number {
  return TAREFAS.reduce((total, t) => {
    const feito = estado.diario.progresso[t.id] ?? 0;
    return total + (feito >= t.meta ? t.pontos : 0);
  }, 0);
}

export const PONTOS_MAXIMOS = TAREFAS.reduce((s, t) => s + t.pontos, 0);

export interface LinhaDoDiario {
  id: TarefaId;
  nome: string;
  feito: number;
  meta: number;
  pontos: number;
  completa: boolean;
}

export function lerTarefas(estado: GameState): LinhaDoDiario[] {
  return TAREFAS.map((t) => {
    const feito = estado.diario.progresso[t.id] ?? 0;
    return { id: t.id, nome: t.nome, feito, meta: t.meta, pontos: t.pontos, completa: feito >= t.meta };
  });
}

export interface MarcoDoDiario {
  indice: number;
  pontos: number;
  gema: number;
  pergaminho: number;
  alcancado: boolean;
  resgatado: boolean;
}

export function lerMarcos(estado: GameState): MarcoDoDiario[] {
  const pontos = pontosDe(estado);
  return DIARIO.marcos.map((exigido, i) => ({
    indice: i,
    pontos: exigido,
    gema: DIARIO.pontosPorMarco[i]!.gema,
    pergaminho: DIARIO.pontosPorMarco[i]!.pergaminho,
    alcancado: pontos >= exigido,
    resgatado: estado.diario.resgatados.includes(i),
  }));
}

export type ResultadoResgate =
  | { ok: true; gema: number; pergaminho: number }
  | { ok: false; motivo: 'nao_alcancado' | 'ja_resgatado' | 'marco_invalido' };

export function resgatarMarco(estado: GameState, indice: number): ResultadoResgate {
  const marco = lerMarcos(estado)[indice];
  if (!marco) return { ok: false, motivo: 'marco_invalido' };
  if (marco.resgatado) return { ok: false, motivo: 'ja_resgatado' };
  if (!marco.alcancado) return { ok: false, motivo: 'nao_alcancado' };

  estado.diario.resgatados.push(indice);
  estado.moedas.gema += marco.gema;
  estado.moedas.pergaminho += marco.pergaminho;
  return { ok: true, gema: marco.gema, pergaminho: marco.pergaminho };
}
