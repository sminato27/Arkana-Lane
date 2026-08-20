// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { escalar, subirEstrela, subirTudoQuePuder, subirNivel } from '../../src/core/systems/acoes.ts';
import { subirSlot, subirLoadoutQuePuder } from '../../src/core/systems/equipamento.ts';
import { invocar } from '../../src/core/systems/gacha.ts';
import { criarRng } from '../../src/core/sim/rng.ts';
import { desserializar, checksumDe } from '../../src/core/save/codec.ts';

/**
 * Reproduções dos defeitos relatados jogando de verdade.
 *
 * Os testes de aba que já existiam chamavam `atualizar` uma vez depois de cada
 * clique. O jogo real chama dez vezes por segundo, vindo do loop, e é isso que
 * expõe os problemas: painel reconstruído a cada quadro come cliques, e uma
 * exceção no meio do desenho congela tudo em silêncio.
 */

function montar(preparar?: (e: GameState) => void) {
  document.body.innerHTML = '<div id="app"></div>';
  const raiz = document.querySelector<HTMLElement>('#app')!;
  const estado = novoJogo(0);
  preparar?.(estado);

  const ui = new Interface(raiz, {
    aoDispararUltimate: () => {},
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
    aoSubirEstrela: (id) => {
      subirEstrela(estado, id);
      ui.atualizar(estado);
    },
    aoEscalar: (pos, id) => {
      escalar(estado, pos, id);
      ui.atualizar(estado);
    },
    aoSubirSlot: (papel, slot) => {
      subirSlot(estado, papel, slot);
      ui.atualizar(estado);
    },
    aoSubirLoadout: (papel) => {
      subirLoadoutQuePuder(estado, papel);
      ui.atualizar(estado);
    },
    aoInvocar: (q) => {
      invocar(estado, criarRng(1), q);
      ui.atualizar(estado);
    },
  });

  ui.aoTrocarAba = () => ui.atualizar(estado);
  ui.atualizar(estado);

  /** Simula o loop do jogo: avança a simulação e redesenha, como em produção. */
  const rodarLoop = (quadros: number) => {
    for (let i = 0; i < quadros; i++) {
      tick(estado, 100);
      ui.atualizar(estado);
    }
  };

  const abrir = (aba: string) =>
    raiz.querySelector<HTMLButtonElement>(`[data-aba="${aba}"]`)!.click();

  return { raiz, estado, ui, abrir, rodarLoop };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('a aba de campeoes sobrevive ao loop', () => {
  it('nao lanca excecao com o loop rodando', () => {
    const { abrir, rodarLoop } = montar();
    abrir('campeoes');
    expect(() => rodarLoop(50)).not.toThrow();
  });

  it('continua clicavel depois de dezenas de quadros', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.colecao['ohmara'] = { id: 'ohmara', nivel: 1, estrelas: 1 };
    });

    abrir('campeoes');
    rodarLoop(40);

    raiz.querySelector<HTMLButtonElement>('[data-escalar-pos="0"]')!.click();
    rodarLoop(10);
    raiz.querySelector<HTMLButtonElement>('[data-escolher="ohmara"]')!.click();

    expect(estado.time[0]).toBe('ohmara');
  });

  it('a barra de moedas continua viva enquanto a aba esta aberta', () => {
    const { raiz, abrir, rodarLoop } = montar();
    abrir('campeoes');

    const antes = raiz.querySelector('.moedas')!.textContent;
    rodarLoop(120);
    expect(raiz.querySelector('.moedas')!.textContent).not.toBe(antes);
  });

  it('fechar a folha devolve a arena inteira, ainda viva', () => {
    const { raiz, abrir, rodarLoop } = montar();
    abrir('campeoes');
    rodarLoop(20);
    abrir('campeoes'); // tocar de novo na aba aberta fecha a folha
    rodarLoop(20);

    expect(raiz.querySelector<HTMLElement>('.folha')!.hidden).toBe(true);
    expect(raiz.querySelectorAll('.campo .lutador').length).toBeGreaterThanOrEqual(5);
  });

  it('aguenta um save antigo migrado da v1', () => {
    const v1 = {
      versao: 1,
      semente: 1,
      moedas: { ouro: 90_000, essencia: 0, gema: 0, pergaminho: 0 },
      time: [
        { id: 'valmyr', nivel: 50, estrelas: 1 },
        { id: 'nyxara', nivel: 50, estrelas: 1 },
        { id: 'yggren', nivel: 49, estrelas: 1 },
        { id: 'vexil', nivel: 49, estrelas: 1 },
        { id: 'anvara', nivel: 48, estrelas: 1 },
      ],
      stageAtual: 22,
      stageMaximo: 22,
      ondaAtual: 1,
      faccaoDoStage: 'abismo',
      upgradesDeTaxaOffline: 0,
      temAssinatura: false,
      ultimaPresencaMs: 0,
      catracaRelogioMs: 0,
      estatisticas: {
        batalhasVencidas: 60,
        batalhasPerdidas: 20,
        ouroTotalGanho: 500_000,
        msJogados: 2_000_000,
      },
    };
    const corpo = JSON.stringify(v1);
    const carga = desserializar(
      JSON.stringify({ v: 1, checksum: checksumDe(corpo), dados: v1 }),
    );
    expect(carga.ok).toBe(true);
    if (!carga.ok) return;

    const { raiz, abrir, rodarLoop } = montar((e) => Object.assign(e, carga.estado));
    expect(() => {
      abrir('campeoes');
      rodarLoop(30);
    }).not.toThrow();
    expect(raiz.querySelectorAll('.carta')).toHaveLength(20);
  });
});

describe('a aba de equipar aceita cliques seguidos', () => {
  /**
   * O defeito: a assinatura de redesenho incluía o ouro corrente, que muda a
   * cada quadro. O painel era reconstruído dez vezes por segundo, e um botão
   * trocado entre o apertar e o soltar simplesmente não gera clique.
   */
  it('dez cliques sobem dez niveis, com o loop rodando entre eles', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 60;
      e.moedas.ouro = 500_000;
    });

    abrir('equipar');
    for (let i = 0; i < 10; i++) {
      rodarLoop(3);
      raiz.querySelector<HTMLButtonElement>('[data-slot="arma"]')!.click();
    }

    expect(estado.equipamento.guardiao.arma).toBe(10);
  });

  it('o painel nao e reconstruido a cada quadro so porque o ouro mudou', () => {
    const { raiz, abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 60;
      e.moedas.ouro = 500_000;
    });

    abrir('equipar');
    const botao = raiz.querySelector('[data-slot="arma"]');
    rodarLoop(30);

    // Mesmo nó no DOM: nada mudou de fato, então nada precisava ser redesenhado.
    expect(raiz.querySelector('[data-slot="arma"]')).toBe(botao);
  });

  it('o botao reflete a mudanca de nivel sem perder a identidade do painel', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 60;
      e.moedas.ouro = 500_000;
    });

    abrir('equipar');
    raiz.querySelector<HTMLButtonElement>('[data-slot="arma"]')!.click();
    rodarLoop(5);

    expect(estado.equipamento.guardiao.arma).toBe(1);
    expect(raiz.querySelector('.painel')!.textContent).toContain('nv 1');
  });

  it('melhorar o que puder continua funcionando sob o loop', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 60;
      e.moedas.ouro = 20_000;
    });

    abrir('equipar');
    rodarLoop(10);
    raiz.querySelector<HTMLButtonElement>('[data-subir-loadout="guardiao"]')!.click();

    const total = Object.values(estado.equipamento.guardiao).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(5);
  });
});

describe('a aba de batalha continua estavel', () => {
  it('cliques de subir nivel nao se perdem sob o loop', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.moedas.ouro = 1_000_000;
    });

    abrir('campeoes');
    for (let i = 0; i < 8; i++) {
      rodarLoop(3);
      raiz.querySelector<HTMLButtonElement>('[data-subir="0"]')!.click();
    }

    expect(estado.colecao[estado.time[0]!]!.nivel).toBeGreaterThanOrEqual(9);
  });
});
