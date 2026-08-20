import { describe, it, expect } from 'vitest';
import { desserializar, checksumDe } from '../../src/core/save/codec.ts';
import { VERSAO_SAVE } from '../../src/core/sim/GameState.ts';
import { SLOTS } from '../../src/core/domain/tipos.ts';

/**
 * Um save da v1 gravado pela Fase 1, com o formato antigo: `time` era a lista
 * dos campeões possuídos, com nível e estrelas embutidos. Não existia coleção,
 * nem fragmentos, nem gacha, nem equipamento.
 */
const SAVE_V1 = {
  versao: 1,
  semente: 1,
  moedas: { ouro: 48_320.5, essencia: 0, gema: 0, pergaminho: 0 },
  time: [
    { id: 'valmyr', nivel: 34, estrelas: 1 },
    { id: 'nyxara', nivel: 33, estrelas: 1 },
    { id: 'yggren', nivel: 33, estrelas: 1 },
    { id: 'vexil', nivel: 32, estrelas: 1 },
    { id: 'anvara', nivel: 32, estrelas: 1 },
  ],
  stageAtual: 21,
  stageMaximo: 21,
  ondaAtual: 2,
  faccaoDoStage: 'aurora',
  upgradesDeTaxaOffline: 0,
  temAssinatura: false,
  ultimaPresencaMs: 1_700_000_000_000,
  catracaRelogioMs: 1_700_000_000_000,
  estatisticas: {
    batalhasVencidas: 54,
    batalhasPerdidas: 12,
    ouroTotalGanho: 120_000,
    msJogados: 1_800_000,
  },
};

function envelopar(dados: unknown, versao: number): string {
  const corpo = JSON.stringify(dados);
  return JSON.stringify({ v: versao, checksum: checksumDe(corpo), dados });
}

describe('migracao v1 para v2', () => {
  const resultado = desserializar(envelopar(SAVE_V1, 1));

  it('carrega sem erro', () => {
    expect(resultado.ok).toBe(true);
  });

  it('marca que houve migracao', () => {
    expect(resultado.ok && resultado.migrado).toBe(true);
  });

  it('nao perde nenhum campeao', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(Object.keys(resultado.estado.colecao).sort()).toEqual(
      ['anvara', 'nyxara', 'valmyr', 'vexil', 'yggren'].sort(),
    );
  });

  it('preserva nivel e estrelas de cada um', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(resultado.estado.colecao['valmyr']).toEqual({
      id: 'valmyr',
      nivel: 34,
      estrelas: 1,
    });
    expect(resultado.estado.colecao['vexil']!.nivel).toBe(32);
  });

  it('converte o time para a nova forma, so com os ids e na mesma ordem', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(resultado.estado.time).toEqual(['valmyr', 'nyxara', 'yggren', 'vexil', 'anvara']);
  });

  it('preserva o progresso de campanha e o ouro', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(resultado.estado.stageMaximo).toBe(21);
    expect(resultado.estado.stageAtual).toBe(21);
    expect(resultado.estado.moedas.ouro).toBeCloseTo(48_320.5, 6);
  });

  it('preserva as estatisticas antigas e completa as que passaram a existir', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(resultado.estado.estatisticas.batalhasVencidas).toBe(54);
    expect(resultado.estado.estatisticas.invocacoes).toBe(0);
  });

  it('cria os campos novos da Fase 2 zerados', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    const e = resultado.estado;

    expect(e.fragmentos).toEqual({});
    expect(e.gacha).toEqual({ desdeLendario: 0, desdeCartaDeEscolha: 0, cartasDeEscolha: 0 });
    for (const slot of SLOTS) expect(e.equipamento.guardiao[slot]).toBe(0);
  });

  it('grava a versao nova', () => {
    if (!resultado.ok) return expect.fail('save nao carregou');
    expect(resultado.estado.versao).toBe(VERSAO_SAVE);
  });
});

describe('save ja na versao atual', () => {
  it('nao e marcado como migrado', () => {
    const v2 = { ...SAVE_V1, versao: VERSAO_SAVE, time: ['valmyr'], colecao: {} };
    const r = desserializar(envelopar(v2, VERSAO_SAVE));
    expect(r.ok && r.migrado).toBe(false);
  });
});

describe('save de versao desconhecida', () => {
  it('e recusado em vez de carregar pela metade', () => {
    // Versao 0 nao tem migracao registrada; carregar seria adivinhar.
    const r = desserializar(envelopar({ ...SAVE_V1, versao: 0 }, 0));
    expect(r).toEqual({ ok: false, motivo: 'formato' });
  });

  it('versao futura e recusada', () => {
    const r = desserializar(envelopar(SAVE_V1, VERSAO_SAVE + 5));
    expect(r).toEqual({ ok: false, motivo: 'versao_futura' });
  });
});
