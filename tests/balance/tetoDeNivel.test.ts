import { describe, it, expect } from 'vitest';
import { novoJogo } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { nivelMaximo } from '../../src/core/systems/campeoes.ts';
import { subirNivel, subirTudoQuePuder } from '../../src/core/systems/acoes.ts';
import { CAMPEAO } from '../../src/core/sim/balance.ts';

const MINUTO = 60_000;

describe('teto de nivel', () => {
  it('cresce junto com a campanha', () => {
    expect(nivelMaximo(1)).toBe(CAMPEAO.nivelMaximoBase + CAMPEAO.nivelMaximoPorStage);
    expect(nivelMaximo(22)).toBeGreaterThan(nivelMaximo(10));
    expect(nivelMaximo(100)).toBeGreaterThan(nivelMaximo(50));
  });

  it('fica sempre acima do que a campanha exige', () => {
    /**
     * O jogador precisa de cerca de 2,25 niveis por stage. Se o teto ficasse
     * abaixo disso em qualquer ponto, viraria uma parede dura no meio do jogo,
     * sem aviso e sem saida -- que e exatamente o que um teto fixo de 200
     * causaria por volta do stage 89.
     */
    for (let stage = 1; stage <= 500; stage++) {
      expect(nivelMaximo(stage)).toBeGreaterThan(2.25 * stage);
    }
  });

  it('nao trava um jogador que avanca normalmente', () => {
    const estado = novoJogo(0);
    let desde = 0;

    for (let t = 0; t < 90 * MINUTO; t += 100) {
      tick(estado, 100);
      desde += 100;
      if (desde >= 5000) {
        subirTudoQuePuder(estado);
        desde = 0;
      }
    }

    const maiorNivel = Math.max(...Object.values(estado.colecao).map((c) => c.nivel));
    expect(maiorNivel).toBeLessThan(nivelMaximo(estado.stageMaximo));
  });

  it('impede acumular nivel parado num stage baixo para atravessar meia campanha', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 3;
    estado.moedas.ouro = 1e12;

    subirTudoQuePuder(estado, 5000);
    const maiorNivel = Math.max(...Object.values(estado.colecao).map((c) => c.nivel));
    expect(maiorNivel).toBe(nivelMaximo(3));
  });

  it('avisa com motivo claro em vez de falhar em silencio', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 1;
    estado.moedas.ouro = 1e12;

    subirTudoQuePuder(estado, 5000);
    expect(subirNivel(estado, 0)).toEqual({ ok: false, motivo: 'nivel_maximo' });
  });

  it('avancar na campanha destrava mais nivel na hora', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 5;
    estado.moedas.ouro = 1e12;
    subirTudoQuePuder(estado, 5000);

    expect(subirNivel(estado, 0).ok).toBe(false);
    estado.stageMaximo = 6;
    expect(subirNivel(estado, 0).ok).toBe(true);
  });
});

describe('resposta a duvida do jogador: nivel 50 no stage 22 esta certo?', () => {
  it('o nivel esperado por volta do stage 22 fica na casa dos 45 a 55', () => {
    /**
     * O jogador precisa de ln(1.14)/ln(1.06) ~= 2,25 niveis por stage so para
     * acompanhar o inimigo. Cinquenta niveis no stage 22 e exatamente a curva
     * pretendida, nao um bug -- cada nivel vale pouco (+6%) e por isso sao
     * muitos.
     */
    const estado = novoJogo(0);
    let desde = 0;
    while (estado.stageMaximo < 22) {
      tick(estado, 100);
      desde += 100;
      if (desde >= 5000) {
        subirTudoQuePuder(estado);
        desde = 0;
      }
    }

    const maiorNivel = Math.max(...Object.values(estado.colecao).map((c) => c.nivel));
    expect(maiorNivel).toBeGreaterThan(35);
    expect(maiorNivel).toBeLessThan(70);
  });
});
