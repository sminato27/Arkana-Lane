import { describe, it, expect } from 'vitest';
import { novoJogo, VERSAO_SAVE } from '../../src/core/sim/GameState.ts';
import {
  serializar,
  desserializar,
  carregarOuComecar,
  checksumDe,
} from '../../src/core/save/codec.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { subirTudoQuePuder } from '../../src/core/systems/acoes.ts';

function estadoJogado(): ReturnType<typeof novoJogo> {
  const e = novoJogo(1_700_000_000_000);
  for (let t = 0; t < 3 * 60 * 1000; t += 100) tick(e, 100);
  subirTudoQuePuder(e);
  return e;
}

describe('checksum', () => {
  it('e estavel para a mesma entrada', () => {
    expect(checksumDe('arkana')).toBe(checksumDe('arkana'));
  });

  it('muda quando o conteudo muda', () => {
    expect(checksumDe('arkana')).not.toBe(checksumDe('arkanb'));
  });

  it('tem sempre oito digitos hexadecimais', () => {
    for (const s of ['', 'a', 'save longo '.repeat(50)]) {
      expect(checksumDe(s)).toMatch(/^[0-9a-f]{8}$/);
    }
  });
});

describe('ida e volta', () => {
  it('preserva o progresso do jogador', () => {
    const original = estadoJogado();
    const resultado = desserializar(serializar(original));

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;

    expect(resultado.estado.stageMaximo).toBe(original.stageMaximo);
    expect(resultado.estado.moedas.ouro).toBeCloseTo(original.moedas.ouro, 6);
    expect(resultado.estado.time).toEqual(original.time);
    expect(resultado.estado.estatisticas).toEqual(original.estatisticas);
  });

  it('nao persiste a batalha em andamento', () => {
    const original = estadoJogado();
    expect(serializar(original)).not.toContain('"batalha"');

    const resultado = desserializar(serializar(original));
    expect(resultado.ok && resultado.estado.batalha).toBeNull();
  });

  it('sobrevive a duas voltas seguidas', () => {
    const original = estadoJogado();
    const uma = desserializar(serializar(original));
    expect(uma.ok).toBe(true);
    if (!uma.ok) return;

    const duas = desserializar(serializar(uma.estado));
    expect(duas.ok).toBe(true);
    if (!duas.ok) return;
    expect(duas.estado.stageMaximo).toBe(original.stageMaximo);
  });
});

describe('save quebrado', () => {
  it('recusa JSON invalido', () => {
    expect(desserializar('{ nao e json')).toEqual({ ok: false, motivo: 'json_invalido' });
  });

  it('recusa envelope sem os campos esperados', () => {
    expect(desserializar('{"qualquer":1}')).toEqual({ ok: false, motivo: 'formato' });
  });

  it('detecta gravacao truncada pelo checksum', () => {
    const texto = serializar(novoJogo(0));
    const adulterado = texto.replace(/"stageMaximo":\d+/, '"stageMaximo":9999');
    expect(desserializar(adulterado)).toEqual({ ok: false, motivo: 'checksum' });
  });

  it('recusa save de uma versao futura em vez de adivinhar', () => {
    const texto = serializar(novoJogo(0));
    const futuro = JSON.parse(texto);
    futuro.v = VERSAO_SAVE + 10;
    expect(desserializar(JSON.stringify(futuro))).toEqual({ ok: false, motivo: 'versao_futura' });
  });

  it('recusa dados que nao parecem um save', () => {
    const dados = { coisa: 1 };
    const envelope = { v: 1, checksum: checksumDe(JSON.stringify(dados)), dados };
    expect(desserializar(JSON.stringify(envelope))).toEqual({ ok: false, motivo: 'formato' });
  });
});

describe('carregar ou comecar', () => {
  it('comeca jogo novo quando nao ha nada gravado', () => {
    const r = carregarOuComecar(null, 1000);
    expect(r.novo).toBe(true);
    expect(r.estado.stageAtual).toBe(1);
    expect(r.falha).toBeUndefined();
  });

  it('carrega o save existente sem tocar no progresso', () => {
    const original = estadoJogado();
    const r = carregarOuComecar(serializar(original), 1000);
    expect(r.novo).toBe(false);
    expect(r.estado.stageMaximo).toBe(original.stageMaximo);
  });

  it('avisa o motivo quando o save esta corrompido, em vez de apagar em silencio', () => {
    const r = carregarOuComecar('lixo', 1000);
    expect(r.novo).toBe(true);
    expect(r.falha?.ok).toBe(false);
    expect(r.falha && !r.falha.ok && r.falha.motivo).toBe('json_invalido');
  });
});
