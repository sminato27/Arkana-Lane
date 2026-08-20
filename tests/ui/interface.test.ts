// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, timeDoJogador } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { subirNivel, subirTudoQuePuder } from '../../src/core/systems/acoes.ts';

function montar() {
  document.body.innerHTML = '<div id="app"></div>';
  const raiz = document.querySelector<HTMLElement>('#app')!;
  const estado = novoJogo(0);

  const ui = new Interface(raiz, {
    aoDispararUltimate: () => {},
    aoComprarTalento: () => {},
    aoComprarReliquia: () => {},
    aoReconvocar: () => {},
    aoTentarAndar: () => {},
    aoTentarMasmorra: () => {},
    aoResgatarMarco: () => {},
    aoResgatarConquista: () => {},
    aoResgatarLogin: () => {},
    aoInvocar: () => {},
    aoSubirEstrela: () => {},
    aoEscalar: () => {},
    aoSubirSlot: () => {},
    aoSubirLoadout: () => {},
    aoSubirNivel: (i) => {
      subirNivel(estado, i);
      ui.atualizar(estado);
    },
    aoSubirTudo: () => {
      subirTudoQuePuder(estado);
      ui.atualizar(estado);
    },
  });

  ui.aoTrocarAba = () => ui.atualizar(estado);
  ui.atualizar(estado);

  /** O painel de níveis mora na folha de campeões desde o redesenho da tela. */
  const abrirNiveis = () =>
    raiz.querySelector<HTMLButtonElement>('[data-aba="campeoes"]')!.click();

  return { raiz, estado, ui, abrirNiveis };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('a tela de batalha', () => {
  it('a arena ocupa a tela e nao e uma aba', () => {
    const { raiz } = montar();
    expect(raiz.querySelector('.arena')).not.toBeNull();
    expect(raiz.querySelector('[data-aba="batalha"]')).toBeNull();
    expect(raiz.querySelector('.time-barra')).not.toBeNull();
  });

  it('a folha comeca fechada, com a arena inteira a vista', () => {
    const { raiz } = montar();
    expect(raiz.querySelector<HTMLElement>('.folha')!.hidden).toBe(true);
  });

  it('a barra do time mostra os cinco campeoes pelo nome', () => {
    const { raiz } = montar();
    const texto = raiz.querySelector('.time-barra')!.textContent!;
    for (const nome of ['Valmyr', 'Nyxara', 'Yggren', 'Vexil', 'Anvara']) {
      expect(texto).toContain(nome);
    }
    expect(raiz.querySelectorAll('.card-time')).toHaveLength(5);
  });

  it('posiciona os dois lados no campo assim que a batalha comeca', () => {
    const { raiz, estado, ui } = montar();
    tick(estado, 100);
    ui.atualizar(estado);

    const lutadores = [...raiz.querySelectorAll<HTMLElement>('.campo .lutador')];
    expect(lutadores.length).toBeGreaterThanOrEqual(6);

    // Jogador ancorado pela esquerda, inimigo pela direita: é o que faz os dois
    // lados se encararem em vez de virarem uma fila.
    expect(lutadores.filter((l) => l.style.left !== '')).toHaveLength(5);
    expect(lutadores.filter((l) => l.style.right !== '').length).toBeGreaterThan(0);
  });

  it('a formacao escalona a profundidade em vez de empilhar todo mundo', () => {
    const { raiz, estado, ui } = montar();
    tick(estado, 100);
    ui.atualizar(estado);

    const alturas = [...raiz.querySelectorAll<HTMLElement>('.campo .lutador')].map(
      (l) => l.style.top,
    );
    expect(new Set(alturas).size).toBeGreaterThan(2);
  });
});

describe('o painel de niveis, dentro da folha de campeoes', () => {
  it('comeca desabilitado, porque o jogador ainda nao tem ouro', () => {
    const { raiz, abrirNiveis } = montar();
    abrirNiveis();
    expect(
      raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!.hasAttribute('disabled'),
    ).toBe(true);
  });

  it('habilita quando o ouro chega e o clique sobe o nivel', () => {
    const { raiz, estado, ui, abrirNiveis } = montar();
    estado.moedas.ouro = 10_000;
    ui.atualizar(estado);
    abrirNiveis();

    const botao = raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!;
    expect(botao.hasAttribute('disabled')).toBe(false);

    const antes = estado.colecao[estado.time[0]!]!.nivel;
    botao.click();
    expect(estado.colecao[estado.time[0]!]!.nivel).toBe(antes + 1);
    expect(estado.moedas.ouro).toBeLessThan(10_000);
  });

  it('o clique continua funcionando depois do painel ser redesenhado', () => {
    const { raiz, estado, ui, abrirNiveis } = montar();
    estado.moedas.ouro = 100_000;
    ui.atualizar(estado);
    abrirNiveis();

    for (let i = 0; i < 5; i++) {
      raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!.click();
    }
    expect(estado.colecao[estado.time[0]!]!.nivel).toBe(6);
  });

  it('subir tudo gasta o ouro em varios campeoes', () => {
    const { raiz, estado, ui, abrirNiveis } = montar();
    estado.moedas.ouro = 50_000;
    ui.atualizar(estado);
    abrirNiveis();

    raiz.querySelector<HTMLButtonElement>('[data-subir-tudo]')!.click();

    expect(timeDoJogador(estado).every((c) => c.nivel > 1)).toBe(true);
    expect(estado.moedas.ouro).toBeLessThan(50_000);
  });

  it('clicar num botao desabilitado nao faz nada', () => {
    const { raiz, estado, abrirNiveis } = montar();
    abrirNiveis();
    const antes = estado.colecao[estado.time[0]!]!.nivel;
    raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!.click();
    expect(estado.colecao[estado.time[0]!]!.nivel).toBe(antes);
  });
});

describe('tela de retorno do offline', () => {
  it('aparece com o ganho e some ao continuar', () => {
    const { ui } = montar();
    let fechou = false;

    ui.mostrarRetorno(
      { ouro: 12_345, msCreditados: 4 * 60 * 60 * 1000, msPerdidos: 0, suspeito: false },
      () => {
        fechou = true;
      },
    );

    const aviso = document.querySelector('.retorno')!;
    expect(aviso.textContent).toContain('12.3K');
    expect(aviso.textContent).toContain('4 h');

    aviso.querySelector<HTMLButtonElement>('[data-fechar]')!.click();
    expect(document.querySelector('.retorno')).toBeNull();
    expect(fechou).toBe(true);
  });

  it('avisa quando o acumulo encheu e parte do tempo se perdeu', () => {
    const { ui } = montar();
    ui.mostrarRetorno(
      {
        ouro: 500,
        msCreditados: 12 * 60 * 60 * 1000,
        msPerdidos: 3 * 60 * 60 * 1000,
        suspeito: false,
      },
      () => {},
    );
    expect(document.querySelector('.retorno')!.textContent).toContain('não renderam');
  });

  it('nao incomoda quem acabou de fechar o jogo', () => {
    const { ui } = montar();
    ui.mostrarRetorno({ ouro: 0, msCreditados: 0, msPerdidos: 0, suspeito: false }, () => {});
    expect(document.querySelector('.retorno')).toBeNull();
  });
});

describe('a arena acompanha a sessao', () => {
  it('reflete o avanco de stage depois de alguns minutos', () => {
    const { raiz, estado, ui } = montar();
    for (let t = 0; t < 3 * 60 * 1000; t += 100) tick(estado, 100);
    ui.atualizar(estado);

    expect(estado.stageMaximo).toBeGreaterThan(1);
    expect(raiz.querySelector('.cabecalho-arena')!.textContent).toContain(
      `Stage ${estado.stageAtual}`,
    );
  });

  it('o chefe entra sozinho no campo', () => {
    const { raiz, estado, ui } = montar();
    estado.stageAtual = 5;
    tick(estado, 100);
    ui.atualizar(estado);

    const inimigos = [...raiz.querySelectorAll<HTMLElement>('.campo .lutador')].filter(
      (l) => l.style.right !== '',
    );
    expect(inimigos).toHaveLength(1);
  });

  it('o cenario muda de capitulo em capitulo, e nao e sempre o mesmo lugar', () => {
    const { raiz, estado, ui } = montar();
    const primeiro = raiz.querySelector('.lugar')!.textContent;

    estado.stageAtual = 25;
    ui.invalidar();
    ui.atualizar(estado);

    expect(raiz.querySelector('.lugar')!.textContent).not.toBe(primeiro);
  });
});
