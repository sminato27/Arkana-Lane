// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { escalar, subirEstrela } from '../../src/core/systems/acoes.ts';
import { subirSlot, subirLoadoutQuePuder } from '../../src/core/systems/equipamento.ts';
import { invocar } from '../../src/core/systems/gacha.ts';
import { criarRng } from '../../src/core/sim/rng.ts';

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
    aoSubirNivel: () => {},
    aoSubirTudo: () => {},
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

  const abrir = (aba: string) => {
    raiz.querySelector<HTMLButtonElement>(`[data-aba="${aba}"]`)!.click();
  };

  return { raiz, estado, ui, abrir };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('navegacao entre abas', () => {
  it('as seis abas existem e nenhuma comeca aberta', () => {
    const { raiz } = montar();
    expect(raiz.querySelectorAll('[data-aba]')).toHaveLength(6);
    // Sem aba ativa: a arena inteira fica a vista ao abrir o jogo.
    expect(raiz.querySelectorAll('[data-aba].ativa')).toHaveLength(0);
    expect(raiz.querySelector<HTMLElement>('.folha')!.hidden).toBe(true);
  });

  it('clicar troca o painel e marca a aba', () => {
    const { raiz, abrir } = montar();

    abrir('invocar');
    expect(raiz.querySelector('[data-aba="invocar"]')!.classList.contains('ativa')).toBe(true);
    expect(raiz.querySelector('.painel')!.textContent).toContain('Probabilidades');

    // Tocar na aba aberta fecha a folha e devolve a arena.
    abrir('invocar');
    expect(raiz.querySelector<HTMLElement>('.folha')!.hidden).toBe(true);
  });
});

describe('aba de invocacao', () => {
  it('mostra a tabela de odds junto do botao, como a Play exige', () => {
    const { raiz, abrir } = montar();
    abrir('invocar');

    const painel = raiz.querySelector('.painel')!;
    expect(painel.querySelector('.odds')).not.toBeNull();
    expect(painel.textContent).toContain('2,00%');
    expect(painel.querySelector('[data-invocar="10"]')).not.toBeNull();
  });

  it('mostra os dois contadores de pity', () => {
    const { raiz, abrir } = montar();
    abrir('invocar');
    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('Lendário garantido em');
    expect(texto).toContain('Carta de Escolha em');
  });

  it('os botoes ficam desabilitados sem pergaminho', () => {
    const { raiz, abrir } = montar();
    abrir('invocar');
    expect(
      raiz.querySelector<HTMLButtonElement>('[data-invocar="1"]')!.hasAttribute('disabled'),
    ).toBe(true);
  });

  it('invocar de verdade consome pergaminho e muda a colecao', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.moedas.pergaminho = 20;
    });
    abrir('invocar');

    const antes = Object.keys(estado.colecao).length;
    raiz.querySelector<HTMLButtonElement>('[data-invocar="10"]')!.click();

    expect(estado.moedas.pergaminho).toBe(10);
    expect(estado.estatisticas.invocacoes).toBe(10);
    expect(Object.keys(estado.colecao).length).toBeGreaterThanOrEqual(antes);
  });

  it('o contador de pity anda na tela depois de invocar', () => {
    const { raiz, abrir } = montar((e) => {
      e.moedas.pergaminho = 20;
    });
    abrir('invocar');
    raiz.querySelector<HTMLButtonElement>('[data-invocar="10"]')!.click();
    expect(raiz.querySelector('.painel')!.textContent).toContain('Carta de Escolha em');
    expect(raiz.querySelector('.painel')!.textContent).toContain('90');
  });

  it('a tela de resultado lista os pulls e fecha', () => {
    const { ui } = montar();
    let fechou = false;

    ui.mostrarPulls(
      [
        { id: 'ohmara', raridade: 'lendario', novo: true, fragmentos: 0 },
        { id: 'valmyr', raridade: 'comum', novo: false, fragmentos: 1 },
      ],
      1,
      () => {
        fechou = true;
      },
    );

    const aviso = document.querySelector('.retorno')!;
    expect(aviso.querySelectorAll('.pull')).toHaveLength(2);
    expect(aviso.textContent).toContain('Ohmara');
    expect(aviso.textContent).toContain('NOVO');
    expect(aviso.textContent).toContain('+1 frag.');
    expect(aviso.textContent).toContain('Carta de Escolha');

    aviso.querySelector<HTMLButtonElement>('[data-fechar]')!.click();
    expect(document.querySelector('.retorno')).toBeNull();
    expect(fechou).toBe(true);
  });
});

describe('aba de campeoes', () => {
  it('lista o elenco inteiro e marca quem esta no time', () => {
    const { raiz, abrir } = montar();
    abrir('campeoes');

    expect(raiz.querySelectorAll('.carta')).toHaveLength(20);
    expect(raiz.querySelectorAll('.carta.no-time')).toHaveLength(5);
    expect(raiz.querySelectorAll('.carta.bloqueada')).toHaveLength(15);
  });

  it('explica a Ressonancia com o numero real', () => {
    const { raiz, estado, abrir } = montar((e) => {
      for (const id of e.time) e.colecao[id]!.nivel = 17;
    });
    abrir('campeoes');
    expect(raiz.querySelector('.painel')!.textContent).toContain('nível 17');
    expect(estado.time).toHaveLength(5);
  });

  it('escalar troca o campeao da vaga em dois cliques', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.colecao['ohmara'] = { id: 'ohmara', nivel: 1, estrelas: 1 };
    });
    abrir('campeoes');

    raiz.querySelector<HTMLButtonElement>('[data-escalar-pos="0"]')!.click();
    raiz.querySelector<HTMLButtonElement>('[data-escolher="ohmara"]')!.click();

    expect(estado.time[0]).toBe('ohmara');
    expect(new Set(estado.time).size).toBe(5);
  });

  it('so oferece escalar depois de escolher a vaga', () => {
    const { raiz, abrir } = montar((e) => {
      e.colecao['ohmara'] = { id: 'ohmara', nivel: 1, estrelas: 1 };
    });
    abrir('campeoes');
    expect(raiz.querySelector('[data-escolher="ohmara"]')).toBeNull();

    raiz.querySelector<HTMLButtonElement>('[data-escalar-pos="0"]')!.click();
    expect(raiz.querySelector('[data-escolher="ohmara"]')).not.toBeNull();
  });

  it('subir estrela funciona quando ha fragmento', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.fragmentos[e.time[0]!] = 100;
    });
    abrir('campeoes');

    const id = estado.time[0]!;
    raiz.querySelector<HTMLButtonElement>(`[data-estrela="${id}"]`)!.click();
    expect(estado.colecao[id]!.estrelas).toBe(2);
  });

  it('o botao de estrela fica desabilitado sem fragmento', () => {
    const { raiz, estado, abrir } = montar();
    abrir('campeoes');
    const botao = raiz.querySelector<HTMLButtonElement>(`[data-estrela="${estado.time[0]}"]`)!;
    expect(botao.hasAttribute('disabled')).toBe(true);
  });
});

describe('aba de equipar', () => {
  it('mostra os seis slots do papel aberto', () => {
    const { raiz, abrir } = montar();
    abrir('equipar');
    expect(raiz.querySelectorAll('[data-slot]')).toHaveLength(6);
  });

  it('trocar de papel troca o kit mostrado', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 50;
      e.equipamento.atirador.arma = 7;
    });
    abrir('equipar');

    raiz.querySelector<HTMLButtonElement>('[data-papel="atirador"]')!.click();
    expect(raiz.querySelector('.painel')!.textContent).toContain('nv 7');
    expect(estado.equipamento.guardiao.arma).toBe(0);
  });

  it('subir um slot gasta ouro e aparece na tela', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 50;
      e.moedas.ouro = 10_000;
    });
    abrir('equipar');

    raiz.querySelector<HTMLButtonElement>('[data-slot="arma"]')!.click();
    expect(estado.equipamento.guardiao.arma).toBe(1);
    expect(estado.moedas.ouro).toBeLessThan(10_000);
  });

  it('o botao trava quando o slot bate no teto do stage', () => {
    const { raiz, abrir } = montar((e) => {
      e.stageMaximo = 1;
      e.moedas.ouro = 1_000_000;
      e.equipamento.guardiao.arma = 1;
    });
    abrir('equipar');

    const botao = raiz.querySelector<HTMLButtonElement>('[data-slot="arma"]')!;
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(raiz.querySelector('.painel')!.textContent).toContain('No limite do stage');
  });

  it('melhorar o que puder sobe varios slots de uma vez', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 50;
      e.moedas.ouro = 5000;
    });
    abrir('equipar');

    raiz.querySelector<HTMLButtonElement>('[data-subir-loadout="guardiao"]')!.click();
    const total = Object.values(estado.equipamento.guardiao).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(3);
  });

  it('mostra o bonus e o tier atuais', () => {
    const { raiz, abrir } = montar((e) => {
      e.stageMaximo = 50;
      e.equipamento.guardiao = {
        arma: 10,
        elmo: 10,
        peito: 10,
        botas: 10,
        anel: 10,
        talisma: 10,
      };
    });
    abrir('equipar');

    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('+125%');
    expect(texto).toContain('tier 1');
  });
});
