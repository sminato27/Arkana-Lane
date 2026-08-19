import { describe, it, expect } from 'vitest';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { criarRng } from '../../src/core/sim/rng.ts';
import { invocar, progressoDoPity, usarCartaDeEscolha } from '../../src/core/systems/gacha.ts';
import { GACHA } from '../../src/core/sim/balance.ts';
import { CAMPEOES } from '../../src/core/data/campeoes.ts';
import type { Raridade } from '../../src/core/domain/tipos.ts';

function comPergaminhos(quantos: number): GameState {
  const estado = novoJogo(0);
  estado.moedas.pergaminho = quantos;
  return estado;
}

const raridadeDe = (id: string): Raridade => CAMPEOES.find((c) => c.id === id)!.raridade;

describe('custo da invocacao', () => {
  it('gasta um pergaminho por pull', () => {
    const estado = comPergaminhos(10);
    invocar(estado, criarRng(1), 3);
    expect(estado.moedas.pergaminho).toBe(7);
  });

  it('recusa sem pergaminho suficiente e nao cobra nada', () => {
    const estado = comPergaminhos(2);
    const r = invocar(estado, criarRng(1), 10);
    expect(r).toEqual({ ok: false, motivo: 'sem_pergaminho' });
    expect(estado.moedas.pergaminho).toBe(2);
  });

  it('recusa quantidade invalida', () => {
    const estado = comPergaminhos(10);
    expect(invocar(estado, criarRng(1), 0).ok).toBe(false);
    expect(invocar(estado, criarRng(1), 1.5).ok).toBe(false);
    expect(estado.moedas.pergaminho).toBe(10);
  });
});

describe('taxas', () => {
  it('a distribuicao converge para as taxas publicadas', () => {
    // Sem o pity duro atrapalhando: 10 mil pulls num estado que o zera sempre.
    const contagem: Record<Raridade, number> = { comum: 0, raro: 0, epico: 0, lendario: 0 };
    const estado = comPergaminhos(20_000);
    const rng = criarRng(20260819);

    for (let i = 0; i < 10_000; i++) {
      estado.gacha.desdeLendario = 0;
      const r = invocar(estado, rng, 1);
      if (r.ok) contagem[r.invocacao.pulls[0]!.raridade] += 1;
    }

    // Tolerancia de dois pontos percentuais absolutos.
    expect(contagem.lendario / 10_000).toBeCloseTo(GACHA.taxas.lendario, 2);
    expect(contagem.epico / 10_000).toBeCloseTo(GACHA.taxas.epico, 2);
    expect(contagem.raro / 10_000).toBeCloseTo(GACHA.taxas.raro, 2);
    expect(contagem.comum / 10_000).toBeCloseTo(GACHA.taxas.comum, 2);
  });

  it('as taxas somam um, senao o sorteio teria buraco', () => {
    const soma = Object.values(GACHA.taxas).reduce((a, b) => a + b, 0);
    expect(soma).toBeCloseTo(1, 10);
  });
});

describe('pity duro do Lendario', () => {
  it('garante um Lendario no pull sessenta', () => {
    const estado = comPergaminhos(200);
    estado.gacha.desdeLendario = GACHA.pityLendario - 1;

    const r = invocar(estado, criarRng(7), 1);
    expect(r.ok && r.invocacao.pulls[0]!.raridade).toBe('lendario');
  });

  it('o contador zera quando sai um Lendario', () => {
    const estado = comPergaminhos(200);
    estado.gacha.desdeLendario = GACHA.pityLendario - 1;
    invocar(estado, criarRng(7), 1);
    expect(estado.gacha.desdeLendario).toBe(0);
  });

  it('ninguem passa de sessenta pulls secos, em nenhuma semente', () => {
    for (const semente of [1, 42, 777, 20260819]) {
      const estado = comPergaminhos(500);
      const rng = criarRng(semente);
      let maiorSeca = 0;

      for (let i = 0; i < 300; i++) {
        invocar(estado, rng, 1);
        maiorSeca = Math.max(maiorSeca, estado.gacha.desdeLendario);
      }
      expect(maiorSeca).toBeLessThan(GACHA.pityLendario);
    }
  });
});

describe('pity de escolha', () => {
  it('paga uma Carta a cada cem pulls', () => {
    const estado = comPergaminhos(300);
    const rng = criarRng(3);
    for (let i = 0; i < 10; i++) invocar(estado, rng, 10);
    expect(estado.gacha.cartasDeEscolha).toBe(1);
  });

  it('o contador NAO reseta quando sai um Lendario', () => {
    const estado = comPergaminhos(300);
    estado.gacha.desdeLendario = GACHA.pityLendario - 1;
    invocar(estado, criarRng(7), 1);

    expect(estado.gacha.desdeLendario).toBe(0);
    expect(estado.gacha.desdeCartaDeEscolha).toBe(1);
  });

  it('a Carta entrega exatamente o campeao escolhido', () => {
    const estado = comPergaminhos(0);
    estado.gacha.cartasDeEscolha = 1;

    const r = usarCartaDeEscolha(estado, 'ohmara');
    expect(r.ok).toBe(true);
    expect(estado.colecao['ohmara']).toBeDefined();
    expect(estado.gacha.cartasDeEscolha).toBe(0);
  });

  it('recusa sem carta e recusa campeao inexistente', () => {
    const estado = comPergaminhos(0);
    expect(usarCartaDeEscolha(estado, 'ohmara')).toEqual({ ok: false, motivo: 'sem_carta' });

    estado.gacha.cartasDeEscolha = 1;
    expect(usarCartaDeEscolha(estado, 'ninguem')).toEqual({
      ok: false,
      motivo: 'campeao_invalido',
    });
    expect(estado.gacha.cartasDeEscolha).toBe(1);
  });
});

describe('invocacao de dez', () => {
  it('sempre entrega ao menos um Epico ou melhor', () => {
    for (const semente of [1, 2, 3, 99, 12345]) {
      const estado = comPergaminhos(50);
      const r = invocar(estado, criarRng(semente), 10);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;

      const bons = r.invocacao.pulls.filter(
        (p) => p.raridade === 'epico' || p.raridade === 'lendario',
      );
      expect(bons.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('a promocao nao deixa rastro do resultado que substituiu', () => {
    const estado = comPergaminhos(10);
    const r = invocar(estado, criarRng(4), 10);
    expect(r.ok).toBe(true);
    if (!r.ok) return;

    // Nenhum fragmento negativo, nenhum campeao fantasma na colecao.
    for (const valor of Object.values(estado.fragmentos)) expect(valor).toBeGreaterThanOrEqual(0);
    for (const id of Object.keys(estado.colecao)) expect(raridadeDe(id)).toBeDefined();
  });
});

describe('nenhum pull e lixo', () => {
  it('campeao novo entra na colecao', () => {
    const estado = comPergaminhos(1);
    estado.colecao = {};
    const r = invocar(estado, criarRng(11), 1);
    expect(r.ok && r.invocacao.pulls[0]!.novo).toBe(true);
    expect(Object.keys(estado.colecao)).toHaveLength(1);
  });

  it('repetido vira fragmento do proprio campeao', () => {
    const estado = comPergaminhos(2);
    estado.colecao = {};

    const primeiro = invocar(estado, criarRng(11), 1);
    expect(primeiro.ok).toBe(true);
    if (!primeiro.ok) return;
    const id = primeiro.invocacao.pulls[0]!.id;

    // Forca o mesmo campeao de novo usando a mesma semente.
    const segundo = invocar(estado, criarRng(11), 1);
    expect(segundo.ok).toBe(true);
    if (!segundo.ok) return;

    const pull = segundo.invocacao.pulls[0]!;
    expect(pull.id).toBe(id);
    expect(pull.novo).toBe(false);
    expect(pull.fragmentos).toBe(GACHA.fragmentosPorDuplicata[pull.raridade]);
    expect(estado.fragmentos[id]).toBe(pull.fragmentos);
  });

  it('campeao raro repetido paga mais fragmento que comum repetido', () => {
    expect(GACHA.fragmentosPorDuplicata.lendario).toBeGreaterThan(
      GACHA.fragmentosPorDuplicata.epico,
    );
    expect(GACHA.fragmentosPorDuplicata.epico).toBeGreaterThan(GACHA.fragmentosPorDuplicata.raro);
    expect(GACHA.fragmentosPorDuplicata.raro).toBeGreaterThan(GACHA.fragmentosPorDuplicata.comum);
  });

  it('campeao novo chega jogavel, no nivel de ressonancia', () => {
    const estado = comPergaminhos(1);
    for (const c of Object.values(estado.colecao)) c.nivel = 40;

    const r = invocar(estado, criarRng(11), 1);
    expect(r.ok).toBe(true);
    if (!r.ok || !r.invocacao.pulls[0]!.novo) return;

    expect(estado.colecao[r.invocacao.pulls[0]!.id]!.nivel).toBe(40);
  });
});

describe('o pity fica visivel', () => {
  it('mostra quantos pulls faltam para cada garantia', () => {
    const estado = comPergaminhos(100);
    expect(progressoDoPity(estado)).toEqual({
      paraLendario: GACHA.pityLendario,
      paraCarta: GACHA.pityEscolha,
    });

    invocar(estado, criarRng(5), 5);
    const p = progressoDoPity(estado);
    expect(p.paraCarta).toBe(GACHA.pityEscolha - 5);
    expect(p.paraLendario).toBeLessThanOrEqual(GACHA.pityLendario);
  });
});

describe('determinismo', () => {
  it('a mesma semente produz a mesma invocacao', () => {
    const resumo = () => {
      const estado = comPergaminhos(30);
      const r = invocar(estado, criarRng(2026), 10);
      return r.ok ? r.invocacao.pulls.map((p) => `${p.id}:${p.raridade}:${p.novo}`).join('|') : '';
    };
    expect(resumo()).toBe(resumo());
  });
});
