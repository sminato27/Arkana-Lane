import { describe, it, expect } from 'vitest';
import { novoJogo, timeDoJogador, type GameState } from '../../src/core/sim/GameState.ts';
import {
  nivelDeRessonancia,
  nivelEfetivo,
  comRessonancia,
} from '../../src/core/systems/ressonancia.ts';
import {
  escalar,
  subirEstrela,
  subirNivel,
  lerColecao,
  custoDaProximaEstrela,
  ESTRELAS_MAXIMAS,
} from '../../src/core/systems/acoes.ts';
import { montarTimeDoJogador } from '../../src/core/systems/campeoes.ts';
import { GACHA } from '../../src/core/sim/balance.ts';
import { CAMPEOES } from '../../src/core/data/campeoes.ts';
import type { CampeaoPossuido } from '../../src/core/domain/tipos.ts';

function comNiveis(...niveis: number[]): Record<string, CampeaoPossuido> {
  const colecao: Record<string, CampeaoPossuido> = {};
  niveis.forEach((nivel, i) => {
    const id = CAMPEOES[i]!.id;
    colecao[id] = { id, nivel, estrelas: 1 };
  });
  return colecao;
}

describe('Ressonancia', () => {
  it('e o quinto nivel mais alto da colecao', () => {
    expect(nivelDeRessonancia(comNiveis(50, 40, 30, 20, 10))).toBe(10);
    expect(nivelDeRessonancia(comNiveis(50, 40, 30, 20, 10, 5, 1))).toBe(10);
  });

  it('com menos de cinco campeoes, usa o mais fraco que existe', () => {
    expect(nivelDeRessonancia(comNiveis(50, 40, 30))).toBe(30);
    expect(nivelDeRessonancia(comNiveis(7))).toBe(7);
  });

  it('sem campeao nenhum, devolve um em vez de quebrar', () => {
    expect(nivelDeRessonancia({})).toBe(1);
  });

  it('levanta quem esta abaixo e nao rebaixa quem esta acima', () => {
    expect(nivelEfetivo({ id: 'x', nivel: 3, estrelas: 1 }, 20)).toBe(20);
    expect(nivelEfetivo({ id: 'x', nivel: 40, estrelas: 1 }, 20)).toBe(40);
  });

  it('nao cria objeto novo quando nao ha o que mudar', () => {
    const campeao = { id: 'x', nivel: 40, estrelas: 1 };
    expect(comRessonancia(campeao, 20)).toBe(campeao);
  });

  it('sobe apenas o nivel, preservando estrelas', () => {
    const r = comRessonancia({ id: 'x', nivel: 3, estrelas: 4 }, 20);
    expect(r).toEqual({ id: 'x', nivel: 20, estrelas: 4 });
  });

  it('um campeao recem-invocado entra no time sem perder poder', () => {
    // E isto que torna trocar de time barato -- e, por consequencia, o que faz
    // puxar no gacha valer alguma coisa no curto prazo.
    const colecao = comNiveis(50, 45, 40, 35, 30);
    const novato: CampeaoPossuido = { id: 'novato', nivel: 1, estrelas: 1 };
    expect(nivelEfetivo(novato, nivelDeRessonancia(colecao))).toBe(30);
  });
});

describe('escalacao', () => {
  function estadoCom(ids: string[]): GameState {
    const estado = novoJogo(0);
    for (const id of ids) estado.colecao[id] = { id, nivel: 1, estrelas: 1 };
    return estado;
  }

  it('coloca um campeao da colecao numa posicao', () => {
    const estado = estadoCom(['ohmara']);
    expect(escalar(estado, 2, 'ohmara').ok).toBe(true);
    expect(estado.time[2]).toBe('ohmara');
    expect(estado.time).toHaveLength(5);
  });

  it('recusa campeao que o jogador nao possui', () => {
    const estado = novoJogo(0);
    expect(escalar(estado, 0, 'ohmara')).toEqual({ ok: false, motivo: 'campeao_invalido' });
  });

  it('recusa posicao fora do time', () => {
    const estado = estadoCom(['ohmara']);
    expect(escalar(estado, 9, 'ohmara')).toEqual({ ok: false, motivo: 'posicao_invalida' });
    expect(escalar(estado, -1, 'ohmara')).toEqual({ ok: false, motivo: 'posicao_invalida' });
  });

  it('trocar dois que ja estao no time apenas inverte as posicoes', () => {
    const estado = novoJogo(0);
    const [a, b] = [estado.time[0]!, estado.time[1]!];

    expect(escalar(estado, 0, b).ok).toBe(true);
    expect(estado.time[0]).toBe(b);
    expect(estado.time[1]).toBe(a);
    expect(new Set(estado.time).size).toBe(5);
  });

  it('o time nunca fica com campeao repetido', () => {
    const estado = estadoCom(['ohmara', 'silvara']);
    escalar(estado, 0, 'ohmara');
    escalar(estado, 3, 'ohmara');
    expect(new Set(estado.time).size).toBe(estado.time.length);
  });
});

describe('estrelas', () => {
  it('custa fragmentos e sobe uma estrela', () => {
    const estado = novoJogo(0);
    const id = estado.time[0]!;
    estado.fragmentos[id] = 100;

    const custo = custoDaProximaEstrela(1)!;
    expect(subirEstrela(estado, id)).toEqual({ ok: true, gasto: custo });
    expect(estado.colecao[id]!.estrelas).toBe(2);
    expect(estado.fragmentos[id]).toBe(100 - custo);
  });

  it('recusa sem fragmento e nao consome nada', () => {
    const estado = novoJogo(0);
    const id = estado.time[0]!;
    estado.fragmentos[id] = 1;

    expect(subirEstrela(estado, id)).toEqual({ ok: false, motivo: 'fragmentos_insuficientes' });
    expect(estado.colecao[id]!.estrelas).toBe(1);
    expect(estado.fragmentos[id]).toBe(1);
  });

  it('para no teto de estrelas', () => {
    const estado = novoJogo(0);
    const id = estado.time[0]!;
    estado.colecao[id]!.estrelas = ESTRELAS_MAXIMAS;
    estado.fragmentos[id] = 99_999;

    expect(subirEstrela(estado, id)).toEqual({ ok: false, motivo: 'estrelas_maximas' });
  });

  it('o custo total ate cinco estrelas bate com o GDD', () => {
    const total = GACHA.custoEstrela.reduce((a, b) => a + b, 0);
    expect(total).toBe(300);
    expect(ESTRELAS_MAXIMAS).toBe(5);
  });

  it('cada estrela aumenta o poder de verdade', () => {
    const estado = novoJogo(0);
    const antes = montarTimeDoJogador(timeDoJogador(estado))[0]!.atributos.atk;

    estado.colecao[estado.time[0]!]!.estrelas = 3;
    const depois = montarTimeDoJogador(timeDoJogador(estado))[0]!.atributos.atk;

    expect(depois).toBeGreaterThan(antes);
  });
});

describe('leitura da colecao', () => {
  it('lista o elenco inteiro, marcando o que o jogador tem', () => {
    const estado = novoJogo(0);
    const colecao = lerColecao(estado);

    expect(colecao).toHaveLength(CAMPEOES.length);
    expect(colecao.filter((c) => c.possui)).toHaveLength(5);
    expect(colecao.filter((c) => c.noTime)).toHaveLength(5);
  });

  it('mostra o nivel efetivo, ja com a Ressonancia aplicada', () => {
    const estado = novoJogo(0);
    for (const id of estado.time) estado.colecao[id]!.nivel = 25;
    estado.colecao['ohmara'] = { id: 'ohmara', nivel: 1, estrelas: 1 };

    const ohmara = lerColecao(estado).find((c) => c.id === 'ohmara')!;
    expect(ohmara.nivel).toBe(25);
  });

  it('quem nao foi invocado aparece zerado, nao ausente', () => {
    const naoTem = lerColecao(novoJogo(0)).find((c) => !c.possui)!;
    expect(naoTem.nivel).toBe(0);
    expect(naoTem.estrelas).toBe(0);
  });
});

describe('subir nivel opera sobre a colecao', () => {
  it('sobe o campeao que esta na posicao indicada', () => {
    const estado = novoJogo(0);
    estado.moedas.ouro = 10_000;
    const id = estado.time[1]!;

    expect(subirNivel(estado, 1).ok).toBe(true);
    expect(estado.colecao[id]!.nivel).toBe(2);
  });

  it('recusa posicao vazia', () => {
    const estado = novoJogo(0);
    estado.moedas.ouro = 10_000;
    expect(subirNivel(estado, 99)).toEqual({ ok: false, motivo: 'campeao_invalido' });
  });
});
