// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Interface } from '../../src/ui/Interface.ts';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { escalar, subirEstrela, subirNivel, subirTudoQuePuder } from '../../src/core/systems/acoes.ts';
import { subirLoadoutQuePuder, subirSlot } from '../../src/core/systems/equipamento.ts';
import { invocar } from '../../src/core/systems/gacha.ts';
import { criarRng } from '../../src/core/sim/rng.ts';
import { serializar, desserializar } from '../../src/core/save/codec.ts';

/**
 * Uma sessão inteira, do jeito que alguém joga: abre, deixa rodar, troca de
 * aba, clica no que aparecer habilitado, e repete. Nada aqui checa um sistema
 * isolado — o que este arquivo procura é o defeito que só aparece quando as
 * peças rodam juntas por muito tempo.
 */

function montarJogo() {
  document.body.innerHTML = '<div id="app"></div>';
  const raiz = document.querySelector<HTMLElement>('#app')!;
  const estado: GameState = novoJogo(0);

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
      const r = invocar(estado, criarRng(estado.estatisticas.invocacoes + 1), q);
      if (r.ok) ui.mostrarPulls(r.invocacao.pulls, r.invocacao.cartasGanhas, () => {});
      ui.atualizar(estado);
    },
  });

  ui.aoTrocarAba = () => ui.atualizar(estado);
  ui.atualizar(estado);

  const jogarSegundos = (segundos: number) => {
    for (let i = 0; i < segundos * 10; i++) {
      tick(estado, 100);
      ui.atualizar(estado);
    }
  };

  const abrir = (aba: string) =>
    raiz.querySelector<HTMLButtonElement>(`[data-aba="${aba}"]`)!.click();

  /** Clica em tudo que estiver habilitado no painel, como um jogador faria. */
  const clicarNoQuePuder = (seletor: string) => {
    let cliques = 0;
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(seletor)) {
      if (!b.hasAttribute('disabled')) {
        b.click();
        cliques += 1;
      }
    }
    return cliques;
  };

  return { raiz, estado, ui, jogarSegundos, abrir, clicarNoQuePuder };
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('sessao completa de vinte minutos', () => {
  it('atravessa as quatro abas sem quebrar e sem perder clique', () => {
    const { estado, jogarSegundos, abrir, clicarNoQuePuder, raiz } = montarJogo();

    // Primeiros minutos na arena, subindo nivel pela folha de campeoes.
    abrir('campeoes');
    for (let i = 0; i < 12; i++) {
      jogarSegundos(10);
      clicarNoQuePuder('[data-subir-tudo]');
    }
    expect(estado.stageMaximo).toBeGreaterThan(3);

    // Passa na invocacao e gasta os pergaminhos ganhos na campanha.
    abrir('invocar');
    jogarSegundos(2);
    const invocacoesAntes = estado.estatisticas.invocacoes;
    clicarNoQuePuder('[data-invocar="1"]');
    document.querySelector<HTMLButtonElement>('.retorno [data-fechar]')?.click();
    expect(estado.estatisticas.invocacoes).toBeGreaterThan(invocacoesAntes);

    // Coleção: escala alguem novo, se houver.
    abrir('campeoes');
    jogarSegundos(3);
    expect(raiz.querySelectorAll('.carta')).toHaveLength(20);
    raiz.querySelector<HTMLButtonElement>('[data-escalar-pos="4"]')!.click();
    const disponivel = raiz.querySelector<HTMLButtonElement>('[data-escolher]');
    if (disponivel) {
      const id = disponivel.dataset['escolher']!;
      disponivel.click();
      expect(estado.time).toContain(id);
    }

    // Equipamento: dez cliques seguidos precisam virar dez niveis.
    abrir('equipar');
    jogarSegundos(30);
    const armaAntes = estado.equipamento.guardiao.arma;
    let subidas = 0;
    for (let i = 0; i < 10; i++) {
      jogarSegundos(1);
      const botao = raiz.querySelector<HTMLButtonElement>('[data-slot="arma"]')!;
      if (!botao.hasAttribute('disabled')) {
        botao.click();
        subidas += 1;
      }
    }
    expect(estado.equipamento.guardiao.arma).toBe(armaAntes + subidas);

    // Fecha a folha: a arena precisa estar viva o tempo todo.
    abrir('equipar');
    jogarSegundos(5);
    expect(raiz.querySelectorAll('.campo .lutador').length).toBeGreaterThanOrEqual(5);
    expect(estado.batalha).not.toBeNull();
  });

  it('o time nunca fica invalido depois de trocas repetidas', () => {
    const { estado, jogarSegundos, abrir, raiz } = montarJogo();
    estado.moedas.pergaminho = 60;

    abrir('invocar');
    raiz.querySelector<HTMLButtonElement>('[data-invocar="10"]')!.click();
    document.querySelector<HTMLButtonElement>('.retorno [data-fechar]')?.click();

    abrir('campeoes');
    for (let pos = 0; pos < 5; pos++) {
      raiz.querySelector<HTMLButtonElement>(`[data-escalar-pos="${pos}"]`)!.click();
      const opcao = raiz.querySelector<HTMLButtonElement>('[data-escolher]');
      opcao?.click();
      jogarSegundos(1);
    }

    expect(estado.time).toHaveLength(5);
    expect(new Set(estado.time).size).toBe(5);
    for (const id of estado.time) expect(estado.colecao[id]).toBeDefined();
  });

  it('salvar e recarregar no meio da sessao preserva tudo', () => {
    const { estado, jogarSegundos, abrir, raiz } = montarJogo();
    estado.moedas.pergaminho = 30;

    jogarSegundos(60);
    abrir('invocar');
    raiz.querySelector<HTMLButtonElement>('[data-invocar="10"]')!.click();
    document.querySelector<HTMLButtonElement>('.retorno [data-fechar]')?.click();

    abrir('equipar');
    raiz.querySelector<HTMLButtonElement>('[data-subir-loadout="guardiao"]')?.click();

    const carga = desserializar(serializar(estado));
    expect(carga.ok).toBe(true);
    if (!carga.ok) return;

    expect(carga.estado.stageMaximo).toBe(estado.stageMaximo);
    expect(Object.keys(carga.estado.colecao).sort()).toEqual(
      Object.keys(estado.colecao).sort(),
    );
    expect(carga.estado.gacha.desdeCartaDeEscolha).toBe(estado.gacha.desdeCartaDeEscolha);
    expect(carga.estado.equipamento.guardiao).toEqual(estado.equipamento.guardiao);
  });

  it('nenhuma aba lanca excecao ao longo de dez minutos alternando', () => {
    const { jogarSegundos, abrir } = montarJogo();
    const abas = ['campeoes', 'invocar', 'equipar', 'poder'];

    expect(() => {
      for (let volta = 0; volta < 15; volta++) {
        abrir(abas[volta % abas.length]!);
        jogarSegundos(40);
      }
    }).not.toThrow();
  });
});
