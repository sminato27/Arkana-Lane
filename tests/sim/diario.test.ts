import { describe, it, expect } from 'vitest';
import { novoJogo, type GameState } from '../../src/core/sim/GameState.ts';
import {
  lerMarcos,
  lerTarefas,
  pontosDe,
  registrar,
  resgatarMarco,
  sincronizarDia,
  PONTOS_MAXIMOS,
  TAREFAS,
} from '../../src/core/systems/diario.ts';
import {
  CALENDARIO,
  podeResgatar,
  premioDeHoje,
  resgatarLogin,
} from '../../src/core/systems/login.ts';
import {
  conquistasProntas,
  lerConquistas,
  resgatarConquista,
} from '../../src/core/systems/conquistas.ts';
import { tick } from '../../src/core/sim/tick.ts';
import { subirTudoQuePuder } from '../../src/core/systems/acoes.ts';
import { invocar } from '../../src/core/systems/gacha.ts';
import { criarRng } from '../../src/core/sim/rng.ts';
import { DIARIO, LOGIN } from '../../src/core/sim/balance.ts';

const DIA = 86_400_000;

function comDia(agoraMs = 10 * DIA): GameState {
  const estado = novoJogo(0);
  sincronizarDia(estado, agoraMs);
  return estado;
}

function completarTudo(estado: GameState): void {
  for (const t of TAREFAS) registrar(estado, t.id, t.meta);
}

describe('escada de pontos', () => {
  it('comeca zerada', () => {
    const estado = comDia();
    expect(pontosDe(estado)).toBe(0);
    expect(lerTarefas(estado).every((t) => !t.completa)).toBe(true);
  });

  it('so paga ponto quando a tarefa fecha, nao no meio', () => {
    const estado = comDia();
    registrar(estado, 'subirNivel', 2);
    expect(pontosDe(estado)).toBe(0);

    registrar(estado, 'subirNivel', 1);
    expect(pontosDe(estado)).toBe(10);
  });

  it('nao passa da meta da tarefa', () => {
    const estado = comDia();
    registrar(estado, 'invocar', 99);
    expect(lerTarefas(estado).find((t) => t.id === 'invocar')!.feito).toBe(1);
  });

  it('fazer tudo alcanca o ponto maximo', () => {
    const estado = comDia();
    completarTudo(estado);
    expect(pontosDe(estado)).toBe(PONTOS_MAXIMOS);
  });

  it('o maximo cobre o ultimo marco -- senao o baú final seria inalcancavel', () => {
    expect(PONTOS_MAXIMOS).toBeGreaterThanOrEqual(DIARIO.marcos[DIARIO.marcos.length - 1]!);
  });

  it('nao e preciso fazer tudo para pegar os primeiros baus', () => {
    // O ponto da escada: quem tem pouco tempo pega o inicio sem sentir divida.
    const estado = comDia();
    registrar(estado, 'coletarAfk', 2);
    registrar(estado, 'invocar', 1);

    const marcos = lerMarcos(estado);
    expect(marcos[0]!.alcancado).toBe(true);
    expect(marcos[3]!.alcancado).toBe(false);
  });
});

describe('resgate dos marcos', () => {
  it('paga gema e pergaminho', () => {
    const estado = comDia();
    completarTudo(estado);
    const antes = { ...estado.moedas };

    const r = resgatarMarco(estado, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(estado.moedas.gema).toBe(antes.gema + r.gema);
    expect(estado.moedas.pergaminho).toBe(antes.pergaminho + r.pergaminho);
  });

  it('recusa marco nao alcancado', () => {
    const estado = comDia();
    expect(resgatarMarco(estado, 3)).toEqual({ ok: false, motivo: 'nao_alcancado' });
  });

  it('recusa resgate repetido', () => {
    const estado = comDia();
    completarTudo(estado);
    resgatarMarco(estado, 0);
    expect(resgatarMarco(estado, 0)).toEqual({ ok: false, motivo: 'ja_resgatado' });
  });

  it('recusa indice invalido', () => {
    expect(resgatarMarco(comDia(), 99)).toEqual({ ok: false, motivo: 'marco_invalido' });
  });

  it('os quatro marcos juntos pagam o dia inteiro', () => {
    const estado = comDia();
    completarTudo(estado);
    let gema = 0;
    for (let i = 0; i < DIARIO.marcos.length; i++) {
      const r = resgatarMarco(estado, i);
      if (r.ok) gema += r.gema;
    }
    expect(gema).toBe(100);
  });
});

describe('virada do dia', () => {
  it('zera progresso e resgates', () => {
    const estado = comDia(10 * DIA);
    completarTudo(estado);
    resgatarMarco(estado, 0);

    expect(sincronizarDia(estado, 11 * DIA)).toBe(true);
    expect(pontosDe(estado)).toBe(0);
    expect(estado.diario.resgatados).toEqual([]);
  });

  it('no mesmo dia nao mexe em nada', () => {
    const estado = comDia(10 * DIA);
    registrar(estado, 'invocar', 1);
    expect(sincronizarDia(estado, 10 * DIA + 3600_000)).toBe(false);
    expect(pontosDe(estado)).toBe(10);
  });
});

describe('as tarefas sao alimentadas pelos sistemas de verdade', () => {
  it('jogar a campanha marca vitorias de stage', () => {
    const estado = comDia();
    for (let t = 0; t < 3 * 60 * 1000; t += 100) tick(estado, 100);
    expect(lerTarefas(estado).find((t) => t.id === 'vencerStage')!.feito).toBeGreaterThan(0);
  });

  it('subir nivel marca a tarefa de nivel', () => {
    const estado = comDia();
    estado.moedas.ouro = 100_000;
    subirTudoQuePuder(estado);
    expect(lerTarefas(estado).find((t) => t.id === 'subirNivel')!.completa).toBe(true);
  });

  it('invocar marca a tarefa de invocacao', () => {
    const estado = comDia();
    estado.moedas.pergaminho = 5;
    invocar(estado, criarRng(1), 1);
    expect(lerTarefas(estado).find((t) => t.id === 'invocar')!.completa).toBe(true);
  });
});

describe('calendario de login', () => {
  it('tem sete dias e termina com um Epico', () => {
    expect(CALENDARIO).toHaveLength(LOGIN.dias);
    expect(CALENDARIO[LOGIN.dias - 1]!.campeaoEpico).toBe(true);
  });

  it('paga o premio do dia e avanca', () => {
    const estado = novoJogo(0);
    const r = resgatarLogin(estado, 5 * DIA);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(estado.login.diasResgatados).toBe(1);
    expect(estado.moedas.gema).toBe(CALENDARIO[0]!.gema);
  });

  it('recusa dois resgates no mesmo dia', () => {
    const estado = novoJogo(0);
    resgatarLogin(estado, 5 * DIA);
    expect(resgatarLogin(estado, 5 * DIA)).toEqual({ ok: false, motivo: 'ja_resgatou_hoje' });
  });

  it('libera de novo no dia seguinte', () => {
    const estado = novoJogo(0);
    resgatarLogin(estado, 5 * DIA);
    expect(podeResgatar(estado, 6 * DIA)).toBe(true);
  });

  it('faltar um dia nao zera o progresso -- punir ausencia vira ansiedade', () => {
    const estado = novoJogo(0);
    resgatarLogin(estado, 5 * DIA);
    resgatarLogin(estado, 6 * DIA);
    // Some por duas semanas e volta: continua do dia 3, não do 1.
    expect(premioDeHoje(estado)!.dia).toBe(3);
    expect(podeResgatar(estado, 20 * DIA)).toBe(true);
  });

  it('o setimo dia entrega um campeao Epico de verdade', () => {
    const estado = novoJogo(0);
    for (let d = 0; d < LOGIN.dias; d++) resgatarLogin(estado, (5 + d) * DIA);

    const ultimo = resgatarLogin(estado, 100 * DIA);
    expect(ultimo).toEqual({ ok: false, motivo: 'calendario_completo' });
    expect(estado.login.diasResgatados).toBe(LOGIN.dias);

    // O Épico entrou na coleção em algum momento dos sete dias.
    expect(Object.keys(estado.colecao).length).toBeGreaterThan(5);
  });
});

describe('conquistas', () => {
  it('comecam todas incompletas num jogo novo, menos as triviais', () => {
    const linhas = lerConquistas(novoJogo(0));
    expect(linhas.every((c) => !c.resgatada)).toBe(true);
    expect(linhas.length).toBeGreaterThan(20);
  });

  it('completam sozinhas conforme o jogador avanca', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 30;
    const stage25 = lerConquistas(estado).find((c) => c.id === 'stage-25')!;
    expect(stage25.completa).toBe(true);
  });

  it('resgatar paga gema uma vez so', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 30;
    const antes = estado.moedas.gema;

    const r = resgatarConquista(estado, 'stage-25');
    expect(r.ok).toBe(true);
    expect(estado.moedas.gema).toBeGreaterThan(antes);
    expect(resgatarConquista(estado, 'stage-25')).toEqual({ ok: false, motivo: 'ja_resgatada' });
  });

  it('recusa conquista incompleta e inexistente', () => {
    const estado = novoJogo(0);
    expect(resgatarConquista(estado, 'stage-200')).toEqual({ ok: false, motivo: 'nao_completa' });
    expect(resgatarConquista(estado, 'nada')).toEqual({ ok: false, motivo: 'inexistente' });
  });

  it('conta quantas estao prontas, para o selo da aba', () => {
    const estado = novoJogo(0);
    expect(conquistasProntas(estado)).toBe(0);

    estado.stageMaximo = 30;
    expect(conquistasProntas(estado)).toBeGreaterThan(0);
  });

  it('o progresso nunca ultrapassa a meta mostrada', () => {
    const estado = novoJogo(0);
    estado.stageMaximo = 9999;
    for (const c of lerConquistas(estado)) expect(c.feito).toBeLessThanOrEqual(c.meta);
  });

  it('time puro so completa com cinco da mesma faccao', () => {
    const estado = novoJogo(0);
    expect(lerConquistas(estado).find((c) => c.id === 'time-puro')!.completa).toBe(false);

    estado.time = ['valmyr', 'sivien', 'lumeia', 'corvane', 'aurelis'];
    expect(lerConquistas(estado).find((c) => c.id === 'time-puro')!.completa).toBe(true);
  });
});
