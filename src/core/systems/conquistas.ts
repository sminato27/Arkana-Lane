import { CAMPEOES } from '../data/campeoes.ts';
import type { GameState } from '../sim/GameState.ts';

/**
 * Conquistas permanentes.
 *
 * Existem para quem travou: quando a campanha empaca, ainda há uma lista de
 * objetivos concretos com prazo indefinido e recompensa garantida. É quase só
 * tabela de dados, e é das coisas mais baratas de manter que o gênero tem.
 */

export interface Conquista {
  id: string;
  nome: string;
  descricao: string;
  gema: number;
  /** Progresso atual e meta, lidos do estado. */
  medir: (estado: GameState) => { feito: number; meta: number };
}

const stage = (meta: number, gema: number): Conquista => ({
  id: `stage-${meta}`,
  nome: `Stage ${meta}`,
  descricao: `Alcance o stage ${meta}`,
  gema,
  medir: (e) => ({ feito: e.stageMaximo, meta }),
});

const colecao = (meta: number, gema: number): Conquista => ({
  id: `colecao-${meta}`,
  nome: `${meta} campeões`,
  descricao: `Tenha ${meta} campeões diferentes`,
  gema,
  medir: (e) => ({ feito: Object.keys(e.colecao).length, meta }),
});

const invocacoes = (meta: number, gema: number): Conquista => ({
  id: `invocar-${meta}`,
  nome: `${meta} invocações`,
  descricao: `Invoque ${meta} vezes`,
  gema,
  medir: (e) => ({ feito: e.estatisticas.invocacoes, meta }),
});

const torre = (meta: number, gema: number): Conquista => ({
  id: `torre-${meta}`,
  nome: `Andar ${meta}`,
  descricao: `Chegue ao andar ${meta} da torre`,
  gema,
  medir: (e) => ({ feito: e.torre.maiorAndar, meta }),
});

const vitorias = (meta: number, gema: number): Conquista => ({
  id: `vitorias-${meta}`,
  nome: `${meta} vitórias`,
  descricao: `Vença ${meta} batalhas`,
  gema,
  medir: (e) => ({ feito: e.estatisticas.batalhasVencidas, meta }),
});

const reconvocacoes = (meta: number, gema: number): Conquista => ({
  id: `reconvocar-${meta}`,
  nome: meta === 1 ? 'Primeira Reconvocação' : `${meta} Reconvocações`,
  descricao: `Reconvoque ${meta} ${meta === 1 ? 'vez' : 'vezes'}`,
  gema,
  medir: (e) => ({ feito: e.reconvocacoes, meta }),
});

export const CONQUISTAS: readonly Conquista[] = [
  stage(5, 30),
  stage(10, 50),
  stage(25, 80),
  stage(50, 150),
  stage(100, 300),
  stage(200, 600),

  colecao(8, 40),
  colecao(12, 80),
  colecao(16, 150),
  colecao(CAMPEOES.length, 400),

  invocacoes(10, 30),
  invocacoes(50, 80),
  invocacoes(200, 200),
  invocacoes(500, 400),

  torre(10, 50),
  torre(25, 100),
  torre(50, 250),

  vitorias(100, 30),
  vitorias(500, 80),
  vitorias(2000, 200),

  reconvocacoes(1, 100),
  reconvocacoes(5, 250),
  reconvocacoes(20, 600),

  {
    id: 'lendario',
    nome: 'Um Lendário',
    descricao: 'Tenha um campeão Lendário',
    gema: 200,
    medir: (e) => {
      const lendarios = CAMPEOES.filter((c) => c.raridade === 'lendario').map((c) => c.id);
      return { feito: lendarios.some((id) => e.colecao[id]) ? 1 : 0, meta: 1 };
    },
  },
  {
    id: 'cinco-estrelas',
    nome: 'Cinco estrelas',
    descricao: 'Leve um campeão a 5★',
    gema: 300,
    medir: (e) => ({
      feito: Object.values(e.colecao).some((c) => c.estrelas >= 5) ? 1 : 0,
      meta: 1,
    }),
  },
  {
    id: 'time-puro',
    nome: 'Time puro',
    descricao: 'Escale cinco campeões da mesma facção',
    gema: 250,
    medir: (e) => {
      const faccoes = e.time
        .map((id) => CAMPEOES.find((c) => c.id === id)?.faccao)
        .filter((f) => f !== undefined);
      const maior = Math.max(0, ...faccoes.map((f) => faccoes.filter((x) => x === f).length));
      return { feito: maior, meta: 5 };
    },
  },
];

export interface LinhaDeConquista {
  id: string;
  nome: string;
  descricao: string;
  gema: number;
  feito: number;
  meta: number;
  completa: boolean;
  resgatada: boolean;
}

export function lerConquistas(estado: GameState): LinhaDeConquista[] {
  return CONQUISTAS.map((c) => {
    const { feito, meta } = c.medir(estado);
    return {
      id: c.id,
      nome: c.nome,
      descricao: c.descricao,
      gema: c.gema,
      feito: Math.min(feito, meta),
      meta,
      completa: feito >= meta,
      resgatada: estado.conquistas.includes(c.id),
    };
  });
}

export type ResultadoConquista =
  | { ok: true; gema: number }
  | { ok: false; motivo: 'nao_completa' | 'ja_resgatada' | 'inexistente' };

export function resgatarConquista(estado: GameState, id: string): ResultadoConquista {
  const linha = lerConquistas(estado).find((c) => c.id === id);
  if (!linha) return { ok: false, motivo: 'inexistente' };
  if (linha.resgatada) return { ok: false, motivo: 'ja_resgatada' };
  if (!linha.completa) return { ok: false, motivo: 'nao_completa' };

  estado.conquistas.push(id);
  estado.moedas.gema += linha.gema;
  return { ok: true, gema: linha.gema };
}

/** Quantas conquistas estão prontas para resgate. Alimenta o selo da aba. */
export function conquistasProntas(estado: GameState): number {
  return lerConquistas(estado).filter((c) => c.completa && !c.resgatada).length;
}
