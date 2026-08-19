import { VERSAO_SAVE, novoJogo, type GameState } from '../sim/GameState.ts';

/**
 * Migrações de save, aplicadas em cadeia da versão gravada até a atual.
 *
 * A regra do arquivo: **nunca edite uma migração já publicada.** Assim que uma
 * versão sai para o jogador, o caminho dela vira histórico. Corrigir algo
 * significa adicionar a migração seguinte, não reescrever a anterior — senão
 * saves gravados pela versão antiga passam a carregar errado.
 */

type Migracao = (dados: Record<string, unknown>) => Record<string, unknown>;

const MIGRACOES: Record<number, Migracao> = {
  // Exemplo do formato, para quando a versão 2 existir:
  // 1: (dados) => ({ ...dados, novoCampo: valorPadrao }),
};

/** Campos obrigatórios. Um save sem eles não é save, é lixo. */
const CAMPOS_ESSENCIAIS = ['versao', 'moedas', 'time', 'stageAtual', 'stageMaximo'] as const;

function pareceUmSave(dados: unknown): dados is Record<string, unknown> {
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
  return { ...base, ...atual, versao: VERSAO_SAVE } as Omit<GameState, 'batalha'>;
}
