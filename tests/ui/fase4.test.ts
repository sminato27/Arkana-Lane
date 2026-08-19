// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { registrar, resgatarMarco, sincronizarDia, TAREFAS } from '../../src/core/systems/diario.ts';
import { resgatarConquista } from '../../src/core/systems/conquistas.ts';
import { resgatarLogin } from '../../src/core/systems/login.ts';

const DIA = 86_400_000;
const HOJE = 20 * DIA;

function montar(preparar?: (e: GameState) => void) {
  document.body.innerHTML = '<div id="app"></div>';
  const raiz = document.querySelector<HTMLElement>('#app')!;
  const estado = novoJogo(0);
  sincronizarDia(estado, HOJE);
  preparar?.(estado);

  const nada = () => {};
  const ui = new Interface(raiz, {
    aoSubirNivel: nada,
    aoSubirTudo: nada,
    aoInvocar: nada,
    aoSubirEstrela: nada,
    aoEscalar: nada,
    aoSubirSlot: nada,
    aoSubirLoadout: nada,
    aoComprarTalento: nada,
    aoComprarReliquia: nada,
    aoReconvocar: nada,
    aoTentarAndar: nada,
    aoTentarMasmorra: nada,
    aoResgatarMarco: (i) => {
      resgatarMarco(estado, i);
      ui.invalidar();
      ui.atualizar(estado);
    },
    aoResgatarConquista: (id) => {
      resgatarConquista(estado, id);
      ui.invalidar();
      ui.atualizar(estado);
    },
    aoResgatarLogin: () => {
      resgatarLogin(estado, HOJE);
      ui.invalidar();
      ui.atualizar(estado);
    },
  });

  ui.agoraMs = HOJE;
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

const completarTudo = (estado: GameState) => {
  for (const t of TAREFAS) registrar(estado, t.id, t.meta);
};

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('aba Diário', () => {
  it('mostra as tres secoes', () => {
    const { raiz, abrir } = montar();
    abrir('diario');

    const texto = raiz.querySelector('.painel')!.textContent!;
    expect(texto).toContain('Entrada diária');
    expect(texto).toContain('Missões de hoje');
    expect(texto).toContain('Conquistas');
  });

  it('lista todas as tarefas com o progresso', () => {
    const { raiz, abrir } = montar();
    abrir('diario');
    expect(raiz.querySelectorAll('.tarefa')).toHaveLength(TAREFAS.length);
  });

  it('marca a tarefa como feita quando fecha', () => {
    const { raiz, estado, abrir, ui } = montar();
    registrar(estado, 'invocar', 1);
    ui.invalidar();
    abrir('diario');
    expect(raiz.querySelectorAll('.tarefa.feita').length).toBeGreaterThan(0);
  });

  it('os quatro marcos aparecem e comecam travados', () => {
    const { raiz, abrir } = montar();
    abrir('diario');

    const marcos = raiz.querySelectorAll<HTMLButtonElement>('[data-marco]');
    expect(marcos).toHaveLength(4);
    expect([...marcos].every((m) => m.hasAttribute('disabled'))).toBe(true);
  });

  it('resgatar um marco paga e trava o botao', () => {
    const { raiz, estado, abrir, ui } = montar((e) => completarTudo(e));
    ui.invalidar();
    abrir('diario');

    const antes = estado.moedas.gema;
    raiz.querySelector<HTMLButtonElement>('[data-marco="0"]')!.click();

    expect(estado.moedas.gema).toBeGreaterThan(antes);
    expect(raiz.querySelector<HTMLButtonElement>('[data-marco="0"]')!.hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('o botao de login paga e depois trava no mesmo dia', () => {
    const { raiz, estado, abrir } = montar();
    abrir('diario');

    raiz.querySelector<HTMLButtonElement>('[data-login]')!.click();
    expect(estado.login.diasResgatados).toBe(1);

    const botao = raiz.querySelector<HTMLButtonElement>('[data-login]')!;
    expect(botao.hasAttribute('disabled')).toBe(true);
    expect(botao.textContent).toContain('Já recebeu hoje');
  });

  it('conquista pronta oferece o botao e paga ao clicar', () => {
    const { raiz, estado, abrir } = montar((e) => {
      e.stageMaximo = 30;
    });
    abrir('diario');

    const botao = raiz.querySelector<HTMLButtonElement>('[data-conquista]')!;
    expect(botao).not.toBeNull();

    const antes = estado.moedas.gema;
    botao.click();
    expect(estado.moedas.gema).toBeGreaterThan(antes);
  });

  it('sobrevive ao loop rodando', () => {
    const { abrir, rodarLoop } = montar();
    abrir('diario');
    expect(() => rodarLoop(50)).not.toThrow();
  });

  it('cliques em marcos seguidos nao se perdem sob o loop', () => {
    const { raiz, estado, abrir, ui, rodarLoop } = montar((e) => completarTudo(e));
    ui.invalidar();
    abrir('diario');

    for (let i = 0; i < 4; i++) {
      rodarLoop(3);
      const botao = raiz.querySelector<HTMLButtonElement>(`[data-marco="${i}"]`)!;
      if (!botao.hasAttribute('disabled')) botao.click();
    }
    expect(estado.diario.resgatados).toHaveLength(4);
  });
});

describe('arena horizontal', () => {
  it('o time do jogador vem antes dos inimigos no DOM, lado a lado', () => {
    const { raiz, estado, ui } = montar();
    tick(estado, 100);
    ui.atualizar(estado);

    const lados = [...raiz.querySelectorAll('.arena .lado')];
    expect(lados[0]!.classList.contains('jogador')).toBe(true);
    expect(lados[1]!.classList.contains('inimigo')).toBe(true);
  });

  it('cada unidade tem corpo separado da marca, para o card poder espelhar', () => {
    const { raiz, estado, ui } = montar();
    tick(estado, 100);
    ui.atualizar(estado);

    const unidade = raiz.querySelector('.arena .lado.jogador .unidade')!;
    expect(unidade.querySelector('.marca')).not.toBeNull();
    expect(unidade.querySelector('.corpo .nome')).not.toBeNull();
    expect(unidade.querySelectorAll('.corpo .barra')).toHaveLength(2);
  });
});

describe('todas as sete abas', () => {
  it('alternar entre as sete por muito tempo nao quebra nada', () => {
    const { abrir, rodarLoop } = montar((e) => {
      e.stageMaximo = 40;
      e.insignias = 100;
      e.moedas.pergaminho = 20;
    });
    const abas = ['batalha', 'campeoes', 'invocar', 'equipar', 'poder', 'modos', 'diario'];

    expect(() => {
      for (let volta = 0; volta < 21; volta++) {
        abrir(abas[volta % abas.length]!);
        rodarLoop(20);
      }
    }).not.toThrow();
  });
});
