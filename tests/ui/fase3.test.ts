// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { comprarReliquia, comprarTalento } from '../../src/core/systems/talentos.ts';
import { reconvocar } from '../../src/core/systems/prestigio.ts';
import { tentarAndar, tentarMasmorra } from '../../src/core/systems/modos.ts';
import { PRESTIGIO } from '../../src/core/sim/balance.ts';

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
    aoSubirNivel: () => {},
    aoSubirTudo: () => {},
    aoInvocar: () => {},
    aoSubirEstrela: () => {},
    aoEscalar: () => {},
    aoSubirSlot: () => {},
    aoSubirLoadout: () => {},
    aoComprarTalento: (id) => {
      comprarTalento(estado, id);
      ui.atualizar(estado);
    },
    aoComprarReliquia: (id) => {
      comprarReliquia(estado, id);
      ui.atualizar(estado);
    },
    aoReconvocar: () => {
      reconvocar(estado);
      ui.atualizar(estado);
    },
    aoTentarAndar: () => {
      tentarAndar(estado);
      ui.atualizar(estado);
    },
    aoTentarMasmorra: () => {
      tentarMasmorra(estado, ui.agoraMs);
      ui.atualizar(estado);
    },
  });

  ui.agoraMs = Date.UTC(2026, 7, 24);
  ui.aoTrocarAba = () => ui.atualizar(estado);
  ui.atualizar(estado);

  const abrir = (aba: string) =>
    raiz.querySelector<HTMLButtonElement>(`[data-aba="${aba}"]`)!.click();
  const rodarLoop = (quadros: number) => {
    for (let i = 0; i < quadros; i++) {
      tick(estado, 100);
      ui.atualizar(estado);
    }
  };

  return { raiz, estado, ui, abrir, rodarLoop };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('aba Poder', () => {
  it('explica que o prestigio ainda nao destravou', () => {
    const { raiz, abrir } = montar();
    abrir('poder');
    expect(raiz.querySelector('.painel')!.textContent).toContain(
      `Destrava no stage ${PRESTIGIO.stageDestrava}`,
    );
    expect(raiz.querySelector('[data-reconvocar]')).toBeNull();
  });

  it('mostra o botao de reconvocar e o que se ganha, uma vez destravado', () => {
    const { raiz, abrir } = montar((e) => {
      e.stageMaximo = 60;
    });
    abrir('poder');

    expect(raiz.querySelector('[data-reconvocar]')).not.toBeNull();
    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('Ganha');
    expect(texto).toContain('Preserva');
  });

  it('reconvocar de verdade zera o stage e paga Insignias', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 60;
      e.moedas.ouro = 90_000;
    });
    abrir('poder');

    raiz.querySelector<HTMLButtonElement>('[data-reconvocar]')!.click();
    expect(estado.stageMaximo).toBe(1);
    expect(estado.insignias).toBeGreaterThan(0);
    expect(estado.moedas.ouro).toBe(0);
  });

  it('lista os quatro talentos e compra com Ouro', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.moedas.ouro = 500_000;
    });
    abrir('poder');

    expect(raiz.querySelectorAll('[data-talento]')).toHaveLength(4);
    raiz.querySelector<HTMLButtonElement>('[data-talento="ataque"]')!.click();
    expect(estado.talentos.ataque).toBe(1);
  });

  it('talento fica desabilitado sem ouro', () => {
    const { raiz, abrir } = montar();
    abrir('poder');
    expect(
      raiz.querySelector<HTMLButtonElement>('[data-talento="ataque"]')!.hasAttribute('disabled'),
    ).toBe(true);
  });

  it('lista as tres reliquias e compra com Insignia', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.insignias = 500;
    });
    abrir('poder');

    expect(raiz.querySelectorAll('[data-reliquia]')).toHaveLength(3);
    raiz.querySelector<HTMLButtonElement>('[data-reliquia="poder"]')!.click();
    expect(estado.reliquias.poder).toBe(1);
  });

  it('deixa claro o que zera e o que sobrevive ao reset', () => {
    const { raiz, abrir } = montar((e) => {
      e.stageMaximo = 60;
    });
    abrir('poder');
    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('zeram ao reconvocar');
    expect(texto).toContain('sobrevivem ao reset');
  });

  it('sobrevive ao loop rodando', () => {
    const { abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 60;
    });
    abrir('poder');
    expect(() => rodarLoop(40)).not.toThrow();
  });

  it('cliques seguidos em talento nao se perdem sob o loop', () => {
    const { raiz, estado, abrir, rodarLoop } = montar((e) => {
      e.moedas.ouro = 5_000_000;
    });
    abrir('poder');

    for (let i = 0; i < 6; i++) {
      rodarLoop(3);
      raiz.querySelector<HTMLButtonElement>('[data-talento="ouro"]')!.click();
    }
    expect(estado.talentos.ouro).toBe(6);
  });
});

describe('aba Modos', () => {
  it('mostra a torre no andar atual e a masmorra do dia', () => {
    const { raiz, abrir } = montar();
    abrir('modos');

    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('Torre Infinita');
    expect(texto).toContain('Masmorra Diária');
    expect(texto).toContain('3 de 3 hoje');
  });

  it('tentar um andar avanca a torre quando o time aguenta', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 60;
      for (const c of Object.values(e.colecao)) c.nivel = 150;
    });
    abrir('modos');

    raiz.querySelector<HTMLButtonElement>('[data-andar]')!.click();
    expect(estado.torre.andar).toBe(2);
  });

  it('a torre nunca fica desabilitada -- ela e a porta alternativa', () => {
    const { raiz, abrir } = montar((e) => {
      e.torre.andar = 500;
    });
    abrir('modos');
    expect(raiz.querySelector<HTMLButtonElement>('[data-andar]')!.hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('a masmorra consome tentativa e trava quando esgota', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 40;
      for (const c of Object.values(e.colecao)) c.nivel = 120;
    });
    abrir('modos');

    for (let i = 0; i < 3; i++) {
      raiz.querySelector<HTMLButtonElement>('[data-masmorra]')!.click();
    }
    expect(estado.masmorra.usadas).toBe(3);

    const botao = raiz.querySelector<HTMLButtonElement>('[data-masmorra]')!;
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(botao.textContent).toContain('Volte amanhã');
  });

  it('sobrevive ao loop rodando', () => {
    const { abrir, rodarLoop } = montar();
    abrir('modos');
    expect(() => rodarLoop(40)).not.toThrow();
  });
});

describe('a tela de desfecho', () => {
  it('mostra o resultado e fecha', () => {
    const { ui } = montar();
    let fechou = false;

    ui.mostrarDesfecho('Andar 7 vencido', ['+5 Gemas.'], () => {
      fechou = true;
    });

    const aviso = document.querySelector('.retorno')!;
    expect(aviso.textContent).toContain('Andar 7 vencido');
    expect(aviso.textContent).toContain('+5 Gemas.');

    aviso.querySelector<HTMLButtonElement>('[data-fechar]')!.click();
    expect(document.querySelector('.retorno')).toBeNull();
    expect(fechou).toBe(true);
  });
});

describe('todas as seis abas juntas', () => {
  it('alternar entre as seis por muito tempo nao quebra nada', () => {
    const { abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 40;
      e.insignias = 100;
      e.moedas.pergaminho = 20;
    });
    const abas = ['campeoes', 'invocar', 'equipar', 'poder', 'modos', 'diario'];

    expect(() => {
      for (let volta = 0; volta < 18; volta++) {
        abrir(abas[volta % abas.length]!);
        rodarLoop(25);
      }
    }).not.toThrow();
  });
});
