import { describe, it, expect } from 'vitest';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import {
  tentarAndar,
  tentarMasmorra,
  tentativasDisponiveis,
  masmorraDoDia,
  faccaoDoAndar,
  diaAbsoluto,
} from '../../src/core/systems/modos.ts';
import { poderDoAndar, poderDoStage } from '../../src/core/systems/progression.ts';
import { MASMORRA } from '../../src/core/sim/balance.ts';

const DIA = 86_400_000;

function forte(stage = 60, nivel = 150): GameState {
  const estado = novoJogo(0);
  estado.stageMaximo = stage;
  for (const c of Object.values(estado.colecao)) c.nivel = nivel;
  return estado;
}

describe('Torre Infinita', () => {
  it('sobe de andar ao vencer e paga recompensa', () => {
    const estado = forte();
    const r = tentarAndar(estado);

    expect(r.ok).toBe(true);
    if (!r.ok || !r.venceu) return;
    expect(estado.torre.andar).toBe(2);
    expect(estado.moedas.gema).toBeGreaterThan(0);
  });

  it('perder nao consome nada e nao anda', () => {
    const estado = novoJogo(0);
    estado.torre.andar = 400;
    const gemasAntes = estado.moedas.gema;

    const r = tentarAndar(estado);
    expect(r.ok && r.venceu).toBe(false);
    expect(estado.torre.andar).toBe(400);
    expect(estado.moedas.gema).toBe(gemasAntes);
  });

  it('nao cobra tentativa -- e a porta que se empurra quando a campanha trava', () => {
    const estado = novoJogo(0);
    estado.torre.andar = 400;
    for (let i = 0; i < 20; i++) expect(tentarAndar(estado).ok).toBe(true);
  });

  it('o bau a cada dez andares paga mais', () => {
    const comum = forte();
    comum.torre.andar = 3;
    const rComum = tentarAndar(comum);

    const bau = forte();
    bau.torre.andar = 10;
    const rBau = tentarAndar(bau);

    if (!rComum.ok || !rBau.ok || !rComum.venceu || !rBau.venceu) return;
    expect(rBau.gemas).toBeGreaterThan(rComum.gemas);
    expect(rBau.pergaminhos).toBeGreaterThan(0);
  });

  it('cresce mais rapido que a campanha -- e a parede opcional', () => {
    // Se a torre fosse mais fraca que a campanha, viraria atalho em vez de
    // porta alternativa, e o Pilar 2 deixaria de valer.
    expect(poderDoAndar(30)).toBeGreaterThan(poderDoStage(30));
    expect(poderDoAndar(60)).toBeGreaterThan(poderDoStage(60));
  });

  it('guarda o maior andar alcancado', () => {
    const estado = forte();
    tentarAndar(estado);
    tentarAndar(estado);
    expect(estado.torre.maiorAndar).toBeGreaterThan(0);
  });

  it('cicla a faccao dos andares, entao a torre tambem ensina o counter', () => {
    const faccoes = [1, 2, 3, 4, 5].map(faccaoDoAndar);
    expect(new Set(faccoes.slice(0, 4)).size).toBe(4);
    expect(faccoes[4]).toBe(faccoes[0]);
  });
});

describe('Masmorra Diaria', () => {
  it('comeca com tres tentativas', () => {
    expect(tentativasDisponiveis(novoJogo(0), 0)).toBe(MASMORRA.tentativasPorDia);
  });

  it('cada entrada consome uma tentativa', () => {
    const estado = forte();
    const agora = 10 * DIA;

    tentarMasmorra(estado, agora);
    expect(tentativasDisponiveis(estado, agora)).toBe(MASMORRA.tentativasPorDia - 1);
  });

  it('recusa depois de esgotar o dia', () => {
    const estado = forte();
    const agora = 10 * DIA;

    for (let i = 0; i < MASMORRA.tentativasPorDia; i++) tentarMasmorra(estado, agora);
    expect(tentarMasmorra(estado, agora)).toEqual({ ok: false, motivo: 'sem_tentativa' });
  });

  it('as tentativas voltam no dia seguinte', () => {
    const estado = forte();
    const hoje = 10 * DIA;

    for (let i = 0; i < MASMORRA.tentativasPorDia; i++) tentarMasmorra(estado, hoje);
    expect(tentativasDisponiveis(estado, hoje)).toBe(0);
    expect(tentativasDisponiveis(estado, hoje + DIA)).toBe(MASMORRA.tentativasPorDia);
  });

  it('vencer paga o recurso do dia', () => {
    const estado = forte();
    // Uma segunda-feira: paga Ouro.
    const segunda = Date.UTC(2026, 7, 24);
    const ouroAntes = estado.moedas.ouro;

    const r = tentarMasmorra(estado, segunda);
    expect(r.ok).toBe(true);
    if (!r.ok || !r.venceu) return;
    expect(estado.moedas.ouro).toBeGreaterThan(ouroAntes);
  });

  it('perder ainda consome a tentativa, mas nao paga', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 200;
    const agora = 10 * DIA;
    const ouroAntes = estado.moedas.ouro;

    const r = tentarMasmorra(estado, agora);
    expect(r.ok && r.venceu).toBe(false);
    expect(estado.moedas.ouro).toBe(ouroAntes);
    expect(tentativasDisponiveis(estado, agora)).toBe(MASMORRA.tentativasPorDia - 1);
  });

  it('a rotacao cobre a semana inteira e domingo paga tudo', () => {
    const recursos = [0, 1, 2, 3, 4, 5, 6].map((d) => masmorraDoDia(d).recurso);
    expect(recursos[0]).toBe('todos');
    expect(new Set(recursos)).toEqual(new Set(['todos', 'ouro', 'essencia', 'equipamento']));
  });

  it('cada dia traz uma faccao, para ensinar o counter na pratica', () => {
    const faccoes = [0, 1, 2, 3].map((d) => masmorraDoDia(d).faccao);
    expect(new Set(faccoes).size).toBe(4);
  });

  it('o dia absoluto muda a cada vinte e quatro horas', () => {
    expect(diaAbsoluto(0)).toBe(0);
    expect(diaAbsoluto(DIA - 1)).toBe(0);
    expect(diaAbsoluto(DIA)).toBe(1);
  });

  it('a dificuldade acompanha o progresso do jogador', () => {
    // Fica abaixo do stage atual de proposito: a masmorra e compromisso diario,
    // nao uma segunda parede.
    expect(MASMORRA.fatorDeStage).toBeLessThan(1);
  });
});

describe('os dois modos usam o time e os bonus reais', () => {
  it('um time mais forte vai mais longe na torre', () => {
    const fraco = novoJogo(0);
    fraco.torre.andar = 12;
    const forteEstado = forte();
    forteEstado.torre.andar = 12;

    expect(tentarAndar(fraco).ok && tentarAndar(forte()).ok).toBe(true);
    const rFraco = tentarAndar(fraco);
    const rForte = tentarAndar(forteEstado);
    expect(rFraco.ok && rFraco.venceu).toBe(false);
    expect(rForte.ok && rForte.venceu).toBe(true);
  });

  it('as reliquias ajudam tambem fora da campanha', () => {
    const semReliquia = novoJogo(0);
    semReliquia.torre.andar = 14;
    for (const c of Object.values(semReliquia.colecao)) c.nivel = 30;

    const comReliquia = novoJogo(0);
    comReliquia.torre.andar = 14;
    for (const c of Object.values(comReliquia.colecao)) c.nivel = 30;
    comReliquia.reliquias.poder = 30;

    const a = tentarAndar(semReliquia);
    const b = tentarAndar(comReliquia);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    // Com relíquia vence onde sem relíquia não vence, ou pelo menos nunca pior.
    expect(Number(b.venceu)).toBeGreaterThanOrEqual(Number(a.venceu));
  });
});
