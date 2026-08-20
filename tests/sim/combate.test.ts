import { describe, it, expect } from 'vitest';
import {
  iniciarBatalha,
  resolverBatalha,
  passoDeBatalha,
  PASSO_MS,
} from '../../src/core/systems/combate.ts';
import {
  montarTimeDoJogador,
  montarEsquadraoInimigo,
  atributosDe,
  custoDoProximoNivel,
  poderDoTime,
} from '../../src/core/systems/campeoes.ts';
import { multiplicadorHpChefe } from '../../src/core/systems/progression.ts';
import { TIME_INICIAL, CAMPEOES } from '../../src/core/data/campeoes.ts';
import { COMBATE } from '../../src/core/sim/balance.ts';
import { estaVivo, type CampeaoPossuido } from '../../src/core/domain/tipos.ts';

const timeEm = (nivel: number): CampeaoPossuido[] =>
  TIME_INICIAL.map((id) => ({ id, nivel, estrelas: 1 }));

describe('elenco', () => {
  it('tem vinte campeoes, quatro faccoes por cinco papeis', () => {
    expect(CAMPEOES).toHaveLength(20);
    for (const faccao of ['aurora', 'abismo', 'verdejo', 'forja'] as const) {
      const daFaccao = CAMPEOES.filter((c) => c.faccao === faccao);
      expect(daFaccao).toHaveLength(5);
      expect(new Set(daFaccao.map((c) => c.papel)).size).toBe(5);
    }
  });

  it('nao tem id repetido', () => {
    expect(new Set(CAMPEOES.map((c) => c.id)).size).toBe(CAMPEOES.length);
  });

  it('o time inicial cobre os cinco papeis', () => {
    const papeis = TIME_INICIAL.map((id) => CAMPEOES.find((c) => c.id === id)?.papel);
    expect(new Set(papeis).size).toBe(5);
  });
});

describe('atributos de campeao', () => {
  it('subir de nivel sempre aumenta o poder', () => {
    const um = atributosDe({ id: 'valmyr', nivel: 1, estrelas: 1 });
    const dez = atributosDe({ id: 'valmyr', nivel: 10, estrelas: 1 });
    expect(dez.hp).toBeGreaterThan(um.hp);
    expect(dez.atk).toBeGreaterThan(um.atk);
  });

  it('estrelas somam sobre o nivel', () => {
    const uma = atributosDe({ id: 'valmyr', nivel: 5, estrelas: 1 });
    const tres = atributosDe({ id: 'valmyr', nivel: 5, estrelas: 3 });
    expect(tres.atk).toBeGreaterThan(uma.atk);
  });

  it('raridade maior vale mais no mesmo papel e nivel', () => {
    // Valmyr e Grimault sao ambos guardioes; so a raridade os separa.
    const comum = atributosDe({ id: 'valmyr', nivel: 10, estrelas: 1 });
    const raro = atributosDe({ id: 'grimault', nivel: 10, estrelas: 1 });
    expect(raro.hp).toBeGreaterThan(comum.hp);
    expect(raro.atk).toBeGreaterThan(comum.atk);
  });

  it('velocidade nao escala com nivel, so os atributos', () => {
    const um = atributosDe({ id: 'vexil', nivel: 1, estrelas: 1 });
    const cem = atributosDe({ id: 'vexil', nivel: 100, estrelas: 1 });
    expect(cem.velocidade).toBe(um.velocidade);
  });

  it('custo de nivel cresce e nunca e zero', () => {
    let anterior = 0;
    for (let n = 1; n < 80; n++) {
      const custo = custoDoProximoNivel(n);
      expect(custo).toBeGreaterThan(anterior);
      anterior = custo;
    }
  });

  it('time de faccao pura tem mais poder que o mesmo time misto', () => {
    const misto = poderDoTime(timeEm(20));
    const puro = poderDoTime([
      { id: 'valmyr', nivel: 20, estrelas: 1 },
      { id: 'sivien', nivel: 20, estrelas: 1 },
      { id: 'lumeia', nivel: 20, estrelas: 1 },
      { id: 'corvane', nivel: 20, estrelas: 1 },
      { id: 'aurelis', nivel: 20, estrelas: 1 },
    ]);
    expect(puro).toBeGreaterThan(misto);
  });
});

describe('batalha', () => {
  it('o jogador vence o stage 1 sem nenhum investimento', () => {
    const b = iniciarBatalha(
      montarTimeDoJogador(timeEm(1)),
      montarEsquadraoInimigo(1, 'abismo', false),
    );
    expect(resolverBatalha(b).resultado).toBe('vitoria');
  });

  it('o jogador perde para um stage muito acima do seu nivel', () => {
    const b = iniciarBatalha(
      montarTimeDoJogador(timeEm(1)),
      montarEsquadraoInimigo(60, 'abismo', false),
    );
    expect(resolverBatalha(b).resultado).toBe('derrota');
  });

  it('e deterministica: a mesma entrada da o mesmo resultado', () => {
    const rodar = () => {
      const b = iniciarBatalha(
        montarTimeDoJogador(timeEm(12)),
        montarEsquadraoInimigo(14, 'verdejo', false),
      );
      const r = resolverBatalha(b);
      return `${r.resultado}:${r.ms}:${b.jogador.map((c) => c.hp.toFixed(4)).join(',')}`;
    };
    expect(rodar()).toBe(rodar());
  });

  it('nunca passa do teto de sessenta segundos', () => {
    const b = iniciarBatalha(
      montarTimeDoJogador(timeEm(1)),
      montarEsquadraoInimigo(200, 'abismo', false),
    );
    const r = resolverBatalha(b);
    expect(r.ms).toBeLessThanOrEqual(COMBATE.duracaoMaximaMs);
    expect(r.resultado).toBe('derrota');
  });

  it('estourar o tempo conta como derrota, mesmo com o time inteiro de pe', () => {
    // Inimigo com muito HP e dano zero: ninguem morre, o relogio e que decide.
    const inimigos = montarEsquadraoInimigo(300, 'aurora', false).map((c) => ({
      ...c,
      atributos: { ...c.atributos, atk: 0 },
    }));
    const b = iniciarBatalha(montarTimeDoJogador(timeEm(1)), inimigos);
    const r = resolverBatalha(b);
    expect(r.resultado).toBe('derrota');
    expect(b.jogador.every(estaVivo)).toBe(true);
  });

  it('a linha de trás só apanha depois que a frente cai', () => {
    const jogador = montarTimeDoJogador(timeEm(1));
    const b = iniciarBatalha(jogador, montarEsquadraoInimigo(30, 'aurora', false));

    // Enquanto houver alguem de pe na frente, ninguem atras pode ter apanhado.
    for (let i = 0; i < 200 && b.resultado === null; i++) {
      passoDeBatalha(b);
      const frenteDePe = jogador.some((c) => c.linha === 'frente' && estaVivo(c));
      if (!frenteDePe) break;
      const trasIntacta = jogador
        .filter((c) => c.linha === 'tras')
        .every((c) => c.hp === c.atributos.hp);
      expect(trasIntacta).toBe(true);
    }

    // E a frente precisa realmente ter apanhado, senao o teste nao provou nada.
    expect(jogador.some((c) => c.linha === 'frente' && c.hp < c.atributos.hp)).toBe(true);
  });

  it('o chefe e uma unidade unica, com mais vida mas nao mais dano', () => {
    const comum = montarEsquadraoInimigo(20, 'forja', false);
    const chefe = montarEsquadraoInimigo(20, 'forja', true);
    expect(chefe).toHaveLength(1);

    const hpComum = comum.reduce((s, c) => s + c.atributos.hp, 0);
    const dpsComum = comum.reduce((s, c) => s + c.atributos.atk * c.atributos.velocidade, 0);
    const alvo = chefe[0]!;
    const dpsChefe = alvo.atributos.atk * alvo.atributos.velocidade;

    expect(alvo.atributos.hp).toBeCloseTo(hpComum * multiplicadorHpChefe(20), 4);
    expect(dpsChefe).toBeCloseTo(dpsComum, 4);
  });

  it('o peso do chefe entra em rampa, entao o primeiro nao e um muro', () => {
    expect(multiplicadorHpChefe(5)).toBeLessThan(multiplicadorHpChefe(20));
    expect(multiplicadorHpChefe(20)).toBeLessThan(multiplicadorHpChefe(40));
    // E para de crescer no topo, senao os chefes tardios ficariam absurdos.
    expect(multiplicadorHpChefe(200)).toBe(multiplicadorHpChefe(40));
  });

  it('avancar o passo depois do fim nao muda mais nada', () => {
    const b = iniciarBatalha(
      montarTimeDoJogador(timeEm(30)),
      montarEsquadraoInimigo(1, 'abismo', false),
    );
    resolverBatalha(b);
    const antes = b.decorridoMs;
    passoDeBatalha(b);
    expect(b.decorridoMs).toBe(antes);
  });

  it('o passo avanca o relogio de forma constante', () => {
    const b = iniciarBatalha(
      montarTimeDoJogador(timeEm(1)),
      montarEsquadraoInimigo(50, 'abismo', false),
    );
    passoDeBatalha(b);
    expect(b.decorridoMs).toBe(PASSO_MS);
    passoDeBatalha(b);
    expect(b.decorridoMs).toBe(2 * PASSO_MS);
  });
});

describe('vantagem de faccao decide combates parelhos', () => {
  it('o mesmo time vence mais rapido contra a faccao que ele bate', () => {
    const contra = (faccaoInimiga: 'abismo' | 'verdejo') => {
      const time = [
        { id: 'valmyr', nivel: 18, estrelas: 1 },
        { id: 'sivien', nivel: 18, estrelas: 1 },
        { id: 'lumeia', nivel: 18, estrelas: 1 },
        { id: 'corvane', nivel: 18, estrelas: 1 },
        { id: 'aurelis', nivel: 18, estrelas: 1 },
      ];
      const b = iniciarBatalha(
        montarTimeDoJogador(time),
        montarEsquadraoInimigo(18, faccaoInimiga, false),
      );
      return resolverBatalha(b);
    };

    // Aurora bate em Abismo; contra Verdejo a relacao e neutra.
    const comVantagem = contra('abismo');
    const neutro = contra('verdejo');
    expect(comVantagem.resultado).toBe('vitoria');
    expect(comVantagem.ms).toBeLessThan(neutro.ms);
  });
});
