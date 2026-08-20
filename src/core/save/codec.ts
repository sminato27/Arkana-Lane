import { VERSAO_SAVE, novoJogo, type GameState } from '../sim/GameState.ts';
import { migrar } from './migrate.ts';

/**
 * Serialização do save.
 *
 * Três garantias que importam mais do que parecem num idle, onde o save É o
 * progresso de meses do jogador:
 *
 *  - a batalha em andamento não é persistida, porque é estado efêmero e
 *    reconstruível; salvar menos é salvar melhor;
 *  - um checksum acompanha o conteúdo, então uma gravação truncada é detectada
 *    em vez de carregar um estado pela metade;
 *  - carregar nunca lança: devolve um resultado explícito, e quem chama decide
 *    entre recuperar de um slot anterior ou começar de novo.
 */

export interface Envelope {
  v: number;
  checksum: string;
  dados: unknown;
}

export type ResultadoCarga =
  | { ok: true; estado: GameState; migrado: boolean }
  | { ok: false; motivo: 'json_invalido' | 'checksum' | 'formato' | 'versao_futura' };

/** FNV-1a de 32 bits. Detecta corrupção, não protege contra edição deliberada. */
export function checksumDe(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function semBatalha(estado: GameState): Omit<GameState, 'batalha'> {
  const { batalha: _batalha, ...resto } = estado;
  return resto;
}

export function serializar(estado: GameState): string {
  const dados = semBatalha(estado);
  const corpo = JSON.stringify(dados);
  const envelope: Envelope = { v: estado.versao, checksum: checksumDe(corpo), dados };
  return JSON.stringify(envelope);
}

export function desserializar(texto: string): ResultadoCarga {
  let envelope: unknown;
  try {
    envelope = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'json_invalido' };
  }

  if (
    typeof envelope !== 'object' ||
    envelope === null ||
    !('v' in envelope) ||
    !('checksum' in envelope) ||
    !('dados' in envelope)
  ) {
    return { ok: false, motivo: 'formato' };
  }

  const { v, checksum, dados } = envelope as Envelope;
  if (typeof v !== 'number' || typeof checksum !== 'string') {
    return { ok: false, motivo: 'formato' };
  }
  if (v > VERSAO_SAVE) return { ok: false, motivo: 'versao_futura' };
  if (checksumDe(JSON.stringify(dados)) !== checksum) return { ok: false, motivo: 'checksum' };

  const migrado = migrar(dados, v);
  if (!migrado) return { ok: false, motivo: 'formato' };

  return { ok: true, estado: { ...migrado, batalha: null }, migrado: v < VERSAO_SAVE };
}

/**
 * Carrega um save, caindo para jogo novo quando não há nada gravado. Um save
 * corrompido não é substituído em silêncio — quem chama recebe o motivo e pode
 * avisar o jogador antes de perder meses de progresso.
 */
export function carregarOuComecar(
  texto: string | null,
  agoraMs: number,
): { estado: GameState; novo: boolean; falha?: ResultadoCarga } {
  if (texto === null || texto.length === 0) {
    return { estado: novoJogo(agoraMs), novo: true };
  }

  const resultado = desserializar(texto);
  if (resultado.ok) return { estado: resultado.estado, novo: false };

  return { estado: novoJogo(agoraMs), novo: true, falha: resultado };
}
