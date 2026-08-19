import { describe, it, expect } from 'vitest';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { reconvocar, preverReconvocacao } from '../../src/core/systems/prestigio.ts';
import {
  comprarReliquia,
  comprarTalento,
  custoDaReliquia,
  custoDoTalento,
  multiplicadorDeOuro,
  bonusDePoder,
  stageInicial,
} from '../../src/core/systems/talentos.ts';
import { subirTudoQuePuder } from '../../src/core/systems/acoes.ts';
import { PRESTIGIO } from '../../src/core/sim/balance.ts';

const MINUTO = 60_000;

function jogarAte(estado: GameState, stageAlvo: number, tetoMinutos = 240): GameState {
  let desde = 0;
  let decorrido = 0;
  while (estado.stageMaximo < stageAlvo && decorrido < tetoMinutos * MINUTO) {
    tick(estado, 100);
    decorrido += 100;
    desde += 100;
    if (desde >= 5000) {
      subirTudoQuePuder(estado);
      desde = 0;
    }
  }
  return estado;
}

describe('destrave da Reconvocacao', () => {
  it('nao esta disponivel antes do stage de destrave', () => {
    const estado = novoJogo(0);
    expect(preverReconvocacao(estado).disponivel).toBe(false);
    expect(reconvocar(estado)).toEqual({ ok: false, motivo: 'ainda_nao_destravou' });
  });

  it('destrava exatamente no stage do GDD', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = PRESTIGIO.stageDestrava;
    expect(preverReconvocacao(estado).disponivel).toBe(true);
  });

  it('a previa mostra o que vai ganhar antes de apertar', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 60;
    const previa = preverReconvocacao(estado);
    expect(previa.insignias).toBeGreaterThan(0);
    expect(previa.stageDeRetorno).toBe(1);
  });
});

describe('o que a Reconvocacao zera e o que preserva', () => {
  function estadoPronto(): GameState {
    const estado = novoJogo(0);
    estado.stageMaximo = 60;
    estado.stageAtual = 60;
    estado.moedas.ouro = 50_000;
    estado.moedas.gema = 300;
    estado.moedas.pergaminho = 12;
    estado.colecao['ohmara'] = { id: 'ohmara', nivel: 80, estrelas: 3 };
    estado.fragmentos['ohmara'] = 45;
    estado.talentos.ataque = 7;
    estado.equipamento.guardiao.arma = 15;
    estado.torre.maiorAndar = 22;
    for (const c of Object.values(estado.colecao)) c.nivel = Math.max(c.nivel, 40);
    return estado;
  }

  it('zera stage, ouro, niveis, talentos e equipamento', () => {
    const estado = estadoPronto();
    reconvocar(estado);

    expect(estado.stageMaximo).toBe(1);
    expect(estado.moedas.ouro).toBe(0);
    expect(estado.talentos.ataque).toBe(0);
    expect(estado.equipamento.guardiao.arma).toBe(0);
    for (const c of Object.values(estado.colecao)) expect(c.nivel).toBe(1);
  });

  it('preserva a colecao inteira, com estrelas e fragmentos', () => {
    const estado = estadoPronto();
    reconvocar(estado);

    expect(estado.colecao['ohmara']).toBeDefined();
    expect(estado.colecao['ohmara']!.estrelas).toBe(3);
    expect(estado.fragmentos['ohmara']).toBe(45);
  });

  it('preserva gemas, pergaminhos e a torre', () => {
    const estado = estadoPronto();
    reconvocar(estado);

    expect(estado.moedas.gema).toBe(300);
    expect(estado.moedas.pergaminho).toBe(12);
    expect(estado.torre.maiorAndar).toBe(22);
  });

  it('paga Insignias e conta a reconvocacao', () => {
    const estado = estadoPronto();
    const previa = preverReconvocacao(estado);
    const r = reconvocar(estado);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.insigniasGanhas).toBe(previa.insignias);
    expect(estado.insignias).toBe(previa.insignias);
    expect(estado.reconvocacoes).toBe(1);
  });

  it('reconvocar mais fundo paga mais', () => {
    const raso = novoJogo(0);
    raso.stageMaximo = 30;
    reconvocar(raso);

    const fundo = novoJogo(0);
    fundo.stageMaximo = 90;
    reconvocar(fundo);

    expect(fundo.insignias).toBeGreaterThan(raso.insignias);
  });
});

describe('reliquias', () => {
  it('custam Insignia e recusam sem ela', () => {
    const estado = novoJogo(0);
    expect(comprarReliquia(estado, 'poder')).toEqual({
      ok: false,
      motivo: 'insignia_insuficiente',
    });

    estado.insignias = 100;
    expect(comprarReliquia(estado, 'poder').ok).toBe(true);
    expect(estado.insignias).toBeLessThan(100);
  });

  it('o custo cresce a cada nivel', () => {
    let anterior = 0;
    for (let n = 0; n < 20; n++) {
      const custo = custoDaReliquia(n);
      expect(custo).toBeGreaterThanOrEqual(anterior);
      anterior = custo;
    }
    expect(custoDaReliquia(10)).toBeGreaterThan(custoDaReliquia(0));
  });

  it('sobrevivem a Reconvocacao -- e o ponto delas', () => {
    const estado = novoJogo(0);
    estado.insignias = 500;
    comprarReliquia(estado, 'poder');
    comprarReliquia(estado, 'riqueza');
    const antes = { ...estado.reliquias };

    estado.stageMaximo = 60;
    reconvocar(estado);
    expect(estado.reliquias).toEqual(antes);
  });

  it('o Marco Avancado faz a corrida nova comecar adiantada', () => {
    const estado = novoJogo(0);
    expect(stageInicial(estado.reliquias)).toBe(1);

    estado.reliquias.partida = 3;
    expect(stageInicial(estado.reliquias)).toBe(7);

    estado.stageMaximo = 60;
    const r = reconvocar(estado);
    expect(r.ok && r.stageDeRetorno).toBe(7);
    expect(estado.stageMaximo).toBe(7);
  });

  it('aumentam poder e ouro de verdade', () => {
    const estado = novoJogo(0);
    estado.insignias = 1000;
    const poderAntes = bonusDePoder(estado);
    const ouroAntes = multiplicadorDeOuro(estado);

    comprarReliquia(estado, 'poder');
    comprarReliquia(estado, 'riqueza');

    expect(bonusDePoder(estado)).toBeGreaterThan(poderAntes);
    expect(multiplicadorDeOuro(estado)).toBeGreaterThan(ouroAntes);
  });
});

describe('talentos', () => {
  it('custam Ouro e recusam sem ele', () => {
    const estado = novoJogo(0);
    expect(comprarTalento(estado, 'ataque')).toEqual({ ok: false, motivo: 'ouro_insuficiente' });

    estado.moedas.ouro = 100_000;
    expect(comprarTalento(estado, 'ataque').ok).toBe(true);
    expect(estado.talentos.ataque).toBe(1);
  });

  it('o custo cresce e o talento nunca sai de graca', () => {
    let anterior = 0;
    for (let n = 0; n < 40; n++) {
      const custo = custoDoTalento(n);
      expect(custo).toBeGreaterThan(anterior);
      anterior = custo;
    }
  });

  it('sao o sorvedouro de Ouro que nao tem teto', () => {
    // Campeoes tem teto de nivel e equipamento tem teto de stage. Sem os
    // talentos, o Ouro de fim de corrida nao teria onde ir.
    const estado = novoJogo(0);
    estado.moedas.ouro = 1e15;
    for (let i = 0; i < 200; i++) comprarTalento(estado, 'ouro');
    expect(estado.talentos.ouro).toBe(200);
  });
});

describe('a segunda corrida e mais rapida que a primeira', () => {
  /**
   * A regra de aceite do GDD, e ela e inegociavel: se a segunda corrida nao for
   * visivelmente mais rapida, a matematica do prestigio esta fraca e ninguem
   * aperta o botao duas vezes.
   */
  it('chegar ao stage do destrave leva menos tempo depois de reconvocar', () => {
    function minutosAteDestravar(estado: GameState): number {
      const inicio = estado.estatisticas.msJogados;
      jogarAte(estado, PRESTIGIO.stageDestrava);
      return (estado.estatisticas.msJogados - inicio) / MINUTO;
    }

    const estado = novoJogo(0);
    const primeira = minutosAteDestravar(estado);

    // Vai mais fundo para acumular Insignias, reconvoca e investe.
    jogarAte(estado, 55);
    reconvocar(estado);
    while (comprarReliquia(estado, 'poder').ok) {
      /* investe tudo em poder */
    }

    const segunda = minutosAteDestravar(estado);

    expect(primeira).toBeGreaterThan(0);
    expect(segunda).toBeLessThan(primeira);
  });
});
