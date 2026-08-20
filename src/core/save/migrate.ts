import { VERSAO_SAVE, novoJogo, equipamentoInicial, type GameState } from '../sim/GameState.ts';
import type { CampeaoPossuido } from '../domain/tipos.ts';
import { reliquiasIniciais, talentosIniciais } from '../systems/talentos.ts';
import { diarioInicial } from '../systems/diario.ts';
import { loginInicial } from '../systems/login.ts';

/**
 * Migrações de save, aplicadas em cadeia da versão gravada até a atual.
 *
 * A regra do arquivo: **nunca edite uma migração já publicada.** Assim que uma
 * versão sai para o jogador, o caminho dela vira histórico. Corrigir algo
 * significa adicionar a migração seguinte, não reescrever a anterior — senão
 * saves gravados pela versão antiga passam a carregar errado.
 */

type Dados = Record<string, unknown>;
type Migracao = (dados: Dados) => Dados;

const MIGRACOES: Record<number, Migracao> = {
  /**
   * v1 → v2: a Fase 2 separou coleção de time.
   *
   * Na v1, `time` era a lista dos campeões possuídos, com nível e estrelas
   * embutidos. Agora a coleção guarda todo mundo e `time` é só a escalação, por
   * id. Quem jogou a v1 mantém os cinco campeões com o progresso intacto.
   */
  1: (dados) => {
    const timeAntigo = Array.isArray(dados['time']) ? (dados['time'] as CampeaoPossuido[]) : [];

    const colecao: Record<string, CampeaoPossuido> = {};
    for (const c of timeAntigo) {
      if (c && typeof c.id === 'string') {
        colecao[c.id] = { id: c.id, nivel: c.nivel ?? 1, estrelas: c.estrelas ?? 1 };
      }
    }

    return {
      ...dados,
      colecao,
      time: timeAntigo.map((c) => c.id),
      fragmentos: {},
      gacha: { desdeLendario: 0, desdeCartaDeEscolha: 0, cartasDeEscolha: 0 },
      equipamento: equipamentoInicial(),
    };
  },

  /** v2 → v3: a Fase 3 trouxe prestígio, talentos, relíquias, torre e masmorra. */
  3: (dados) => ({
    ...dados,
    diario: diarioInicial(),
    login: loginInicial(),
    conquistas: [],
  }),

  2: (dados) => ({
    ...dados,
    insignias: 0,
    reconvocacoes: 0,
    talentos: talentosIniciais(),
    reliquias: reliquiasIniciais(),
    torre: { andar: 1, maiorAndar: 0 },
    masmorra: { dia: 0, usadas: 0 },
  }),
};

/** Campos obrigatórios. Um save sem eles não é save, é lixo. */
const CAMPOS_ESSENCIAIS = ['versao', 'moedas', 'time', 'stageAtual', 'stageMaximo'] as const;

function pareceUmSave(dados: unknown): dados is Dados {
  if (typeof dados !== 'object' || dados === null) return false;
  return CAMPOS_ESSENCIAIS.every((campo) => campo in dados);
}

export function migrar(dados: unknown, versaoGravada: number): Omit<GameState, 'batalha'> | null {
  if (!pareceUmSave(dados)) return null;

  let atual = dados;
  for (let v = versaoGravada; v < VERSAO_SAVE; v++) {
    const migracao = MIGRACOES[v];
    if (!migracao) return null;
    atual = migracao(atual);
  }

  // Um save antigo pode não ter campos que passaram a existir depois. Começar do
  // estado padrão e sobrescrever garante que nenhum campo chegue indefinido.
  const padrao = novoJogo(0);
  const { batalha: _batalha, ...base } = padrao;
  return {
    ...base,
    ...atual,
    estatisticas: { ...base.estatisticas, ...(atual['estatisticas'] as object) },
    versao: VERSAO_SAVE,
  } as Omit<GameState, 'batalha'>;
}
