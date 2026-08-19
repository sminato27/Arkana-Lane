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
    aoResgatarMarco: () => {},
    aoResgatarConquista: () => {},
    aoResgatarLogin: () => {},
    aoComprarTalento: () => {},
    aoComprarReliquia: () => {},
    aoReconvocar: () => {},
    aoTentarAndar: () => {},
    aoTentarMasmorra: () => {},
    aoSubirNivel: (i) => {
      subirNivel(estado, i);
      ui.atualizar(estado);
    },
    aoSubirTudo: () => {
      subirTudoQuePuder(estado);
      ui.atualizar(estado);
    },
    aoInvocar: () => {},
    aoSubirEstrela: () => {},
    aoEscalar: () => {},
    aoSubirSlot: () => {},
    aoSubirLoadout: () => {},
  });
  ui.aoTrocarAba = () => ui.atualizar(estado);

  ui.atualizar(estado);
  return { raiz, estado, ui };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('a interface sobe', () => {
  it('desenha as seis regioes principais', () => {
    const { raiz } = montar();
    expect(raiz.querySelector('.moedas')).not.toBeNull();
    expect(raiz.querySelector('.stage')).not.toBeNull();
    expect(raiz.querySelector('.arena')).not.toBeNull();
    expect(raiz.querySelector('.campeoes')).not.toBeNull();
    expect(raiz.querySelectorAll('.campeao')).toHaveLength(5);
  });

  it('mostra o time inteiro pelo nome', () => {
    const { raiz } = montar();
    const texto = raiz.querySelector('.campeoes')!.textContent!;
    for (const nome of ['Valmyr', 'Nyxara', 'Yggren', 'Vexil', 'Anvara']) {
      expect(texto).toContain(nome);
    }
  });

  it('desenha as duas formacoes assim que a batalha comeca', () => {
    const { raiz, estado, ui } = montar();
    tick(estado, 100);
    ui.atualizar(estado);

    expect(raiz.querySelectorAll('.lado.jogador .unidade')).toHaveLength(5);
    expect(raiz.querySelectorAll('.lado.inimigo .unidade').length).toBeGreaterThan(0);
  });
});

describe('o botao de subir nivel funciona de verdade', () => {
  it('comeca desabilitado, porque o jogador ainda nao tem ouro', () => {
    const { raiz } = montar();
    const botao = raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!;
    expect(botao.hasAttribute('disabled')).toBe(true);
  });

  it('habilita quando o ouro chega e o clique sobe o nivel', () => {
    const { raiz, estado, ui } = montar();
    estado.moedas.ouro = 10_000;
    ui.atualizar(estado);

    const botao = raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!;
    expect(botao.hasAttribute('disabled')).toBe(false);

    const antes = estado.colecao[estado.time[0]!]!.nivel;
    botao.click();
    expect(estado.colecao[estado.time[0]!]!.nivel).toBe(antes + 1);
    expect(estado.moedas.ouro).toBeLessThan(10_000);
  });

  it('o clique continua funcionando depois do painel ser redesenhado', () => {
    const { raiz, estado, ui } = montar();
    estado.moedas.ouro = 100_000;
    ui.atualizar(estado);

    // A delegacao de evento existe justamente para isto: o painel e reconstruido
    // a cada mudanca, e um listener por botao se perderia no caminho.
    for (let i = 0; i < 5; i++) {
      raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!.click();
    }
    expect(estado.colecao[estado.time[0]!]!.nivel).toBe(6);
  });

  it('subir tudo gasta o ouro em varios campeoes', () => {
    const { raiz, estado, ui } = montar();
    estado.moedas.ouro = 50_000;
    ui.atualizar(estado);

    raiz.querySelector<HTMLButtonElement>('[data-subir-tudo]')!.click();

    expect(timeDoJogador(estado).every((c) => c.nivel > 1)).toBe(true);
    expect(estado.moedas.ouro).toBeLessThan(50_000);
  });

  it('clicar num botao desabilitado nao faz nada', () => {
    const { raiz, estado } = montar();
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
    expect(aviso).not.toBeNull();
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

describe('a interface acompanha uma sessao de jogo', () => {
  it('reflete o avanco de stage depois de alguns minutos', () => {
    const { raiz, estado, ui } = montar();
    for (let t = 0; t < 3 * 60 * 1000; t += 100) tick(estado, 100);
    ui.atualizar(estado);

    expect(estado.stageMaximo).toBeGreaterThan(1);
    expect(raiz.querySelector('.stage')!.textContent).toContain(`Stage ${estado.stageAtual}`);
  });

  it('marca o stage de chefe na tela', () => {
    const { raiz, estado, ui } = montar();
    estado.stageAtual = 5;
    tick(estado, 100);
    ui.atualizar(estado);

    expect(raiz.querySelector('.selo.chefe')).not.toBeNull();
    expect(raiz.querySelectorAll('.lado.inimigo .unidade')).toHaveLength(1);
  });
});
