import { describe, it, expect } from 'vitest';
import { novoJogo, timeDoJogador } from '../../src/core/sim/GameState.ts';
import {
  bonusDoLoadout,
  custoDoSlot,
  nivelMaximoDeSlot,
  subirSlot,
  subirLoadoutQuePuder,
  tierDoLoadout,
} from '../../src/core/systems/equipamento.ts';
import { montarTimeDoJogador } from '../../src/core/systems/campeoes.ts';
import { EQUIPAMENTO } from '../../src/core/sim/balance.ts';
import { SLOTS, loadoutVazio, type Loadout } from '../../src/core/domain/tipos.ts';

const cheio = (nivel: number): Loadout =>
  Object.fromEntries(SLOTS.map((s) => [s, nivel])) as Loadout;

describe('custo do slot', () => {
  it('cresce com o nivel e nunca e zero', () => {
    let anterior = 0;
    for (let n = 0; n < 60; n++) {
      const custo = custoDoSlot(n);
      expect(custo).toBeGreaterThan(anterior);
      anterior = custo;
    }
  });

  it('o primeiro nivel custa o valor base', () => {
    expect(custoDoSlot(0)).toBe(EQUIPAMENTO.custoBase);
  });
});

describe('bonus do loadout', () => {
  it('loadout vazio nao da bonus nenhum', () => {
    expect(bonusDoLoadout(loadoutVazio())).toBe(0);
  });

  it('soma os seis slots', () => {
    const loadout = loadoutVazio();
    loadout.arma = 5;
    expect(bonusDoLoadout(loadout)).toBeCloseTo(5 * EQUIPAMENTO.bonusPorNivel, 10);
  });

  it('o bonus de conjunto vem do slot MAIS FRACO', () => {
    // Despejar tudo num slot so nao destrava tier nenhum.
    const desbalanceado = loadoutVazio();
    desbalanceado.arma = 60;
    expect(tierDoLoadout(desbalanceado)).toBe(0);

    // Subir tudo por igual destrava, mesmo com menos niveis no total.
    const equilibrado = cheio(10);
    expect(tierDoLoadout(equilibrado)).toBe(1);
  });

  it('subir tudo por igual pode valer mais que concentrar', () => {
    const concentrado = loadoutVazio();
    concentrado.arma = 30;
    const espalhado = cheio(10);

    // 60 niveis espalhados contra 30 concentrados: o espalhado ganha tanto na
    // soma quanto no conjunto. E este e o incentivo pretendido.
    expect(bonusDoLoadout(espalhado)).toBeGreaterThan(bonusDoLoadout(concentrado));
  });

  it('o tier avanca a cada dez niveis do slot mais fraco', () => {
    expect(tierDoLoadout(cheio(9))).toBe(0);
    expect(tierDoLoadout(cheio(10))).toBe(1);
    expect(tierDoLoadout(cheio(25))).toBe(2);
  });
});

describe('teto pelo stage', () => {
  it('o nivel de slot nao passa do maior stage alcancado', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 3;
    estado.moedas.ouro = 1_000_000;

    for (let i = 0; i < 10; i++) subirSlot(estado, 'guardiao', 'arma');
    expect(estado.equipamento.guardiao.arma).toBe(3);
  });

  it('recusa com motivo claro quando esta no teto', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 1;
    estado.moedas.ouro = 1_000_000;

    subirSlot(estado, 'guardiao', 'arma');
    expect(subirSlot(estado, 'guardiao', 'arma')).toEqual({
      ok: false,
      motivo: 'limite_do_stage',
    });
  });

  it('o teto acompanha o stage', () => {
    expect(nivelMaximoDeSlot(1)).toBe(1);
    expect(nivelMaximoDeSlot(80)).toBe(80);
  });
});

describe('comprar upgrade', () => {
  it('gasta ouro e sobe o slot', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.moedas.ouro = 1000;

    const r = subirSlot(estado, 'atirador', 'elmo');
    expect(r.ok).toBe(true);
    expect(estado.equipamento.atirador.elmo).toBe(1);
    expect(estado.moedas.ouro).toBe(1000 - EQUIPAMENTO.custoBase);
  });

  it('recusa sem ouro e nao mexe em nada', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.moedas.ouro = 1;

    expect(subirSlot(estado, 'atirador', 'elmo')).toEqual({
      ok: false,
      motivo: 'ouro_insuficiente',
    });
    expect(estado.equipamento.atirador.elmo).toBe(0);
    expect(estado.moedas.ouro).toBe(1);
  });

  it('cada papel tem o proprio kit, sem vazar para os outros', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.moedas.ouro = 10_000;

    subirSlot(estado, 'guardiao', 'arma');
    expect(estado.equipamento.guardiao.arma).toBe(1);
    expect(estado.equipamento.atirador.arma).toBe(0);
  });

  it('melhorar o que puder sobe os slots por igual', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.moedas.ouro = 5000;

    subirLoadoutQuePuder(estado, 'sentinela');
    const niveis = SLOTS.map((s) => estado.equipamento.sentinela[s]);
    expect(Math.max(...niveis) - Math.min(...niveis)).toBeLessThanOrEqual(1);
  });

  it('melhorar o que puder para quando o ouro acaba', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.moedas.ouro = EQUIPAMENTO.custoBase * 2;

    expect(subirLoadoutQuePuder(estado, 'sentinela')).toBe(2);
    expect(estado.moedas.ouro).toBe(0);
  });
});

describe('o equipamento chega ao combate', () => {
  it('todo campeao do papel herda o kit, sem equipar nada', () => {
    const estado = novoJogo(0);
    const semKit = montarTimeDoJogador(timeDoJogador(estado), {
      equipamento: estado.equipamento,
    });

    estado.equipamento.guardiao = cheio(20);
    const comKit = montarTimeDoJogador(timeDoJogador(estado), {
      equipamento: estado.equipamento,
    });

    const antes = semKit.find((c) => c.papel === 'guardiao')!;
    const depois = comKit.find((c) => c.papel === 'guardiao')!;
    expect(depois.atributos.hp).toBeGreaterThan(antes.atributos.hp);
    expect(depois.atributos.atk).toBeGreaterThan(antes.atributos.atk);
  });

  it('melhorar um papel nao fortalece os outros', () => {
    const estado = novoJogo(0);
    estado.equipamento.guardiao = cheio(20);

    const time = montarTimeDoJogador(timeDoJogador(estado), {
      equipamento: estado.equipamento,
    });
    const semKit = montarTimeDoJogador(timeDoJogador(estado), {});

    const atiradorCom = time.find((c) => c.papel === 'atirador')!;
    const atiradorSem = semKit.find((c) => c.papel === 'atirador')!;
    expect(atiradorCom.atributos.atk).toBeCloseTo(atiradorSem.atributos.atk, 6);
  });

  it('trocar de campeao mantem o kit -- e o ponto do sistema', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 50;
    estado.equipamento.guardiao = cheio(15);

    const original = montarTimeDoJogador(timeDoJogador(estado), {
      equipamento: estado.equipamento,
    }).find((c) => c.papel === 'guardiao')!;

    // Troca o guardiao Valmyr por outro guardiao, Torvak, no mesmo nivel.
    estado.colecao['torvak'] = { id: 'torvak', nivel: 1, estrelas: 1 };
    estado.time[0] = 'torvak';

    const trocado = montarTimeDoJogador(timeDoJogador(estado), {
      equipamento: estado.equipamento,
    }).find((c) => c.papel === 'guardiao')!;

    expect(trocado.id).toBe('torvak');
    expect(trocado.atributos.hp).toBeCloseTo(original.atributos.hp, 6);
  });
});
