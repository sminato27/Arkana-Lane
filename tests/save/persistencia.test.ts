import { describe, it, expect } from 'vitest';
import { Jogo } from '../../src/app/Jogo.ts';
import { MemoryStorage, SaveRotativo } from '../../src/app/services/Storage.ts';
import { FakeClock } from '../../src/app/services/Clock.ts';
import { serializar } from '../../src/core/save/codec.ts';
import { novoJogo } from '../../src/core/sim/GameState.ts';
import { tick } from '../../src/core/sim/tick.ts';

const HORA = 60 * 60 * 1000;

describe('save rotativo', () => {
  it('grava e le de volta', async () => {
    const rotativo = new SaveRotativo(new MemoryStorage());
    await rotativo.gravar('primeiro');
    expect(await rotativo.candidatos()).toContain('primeiro');
  });

  it('devolve os candidatos do mais recente para o mais antigo', async () => {
    const rotativo = new SaveRotativo(new MemoryStorage());
    await rotativo.gravar('um');
    await rotativo.gravar('dois');
    await rotativo.gravar('tres');
    expect(await rotativo.candidatos()).toEqual(['tres', 'dois', 'um']);
  });

  it('sem nada gravado, nao ha candidato', async () => {
    expect(await new SaveRotativo(new MemoryStorage()).candidatos()).toEqual([]);
  });

  it('limpar apaga tudo', async () => {
    const rotativo = new SaveRotativo(new MemoryStorage());
    await rotativo.gravar('algo');
    await rotativo.limpar();
    expect(await rotativo.candidatos()).toEqual([]);
  });
});

describe('recuperacao de save corrompido', () => {
  /**
   * O cenario real: o aparelho desliga no meio de uma gravacao. O slot em uso
   * fica truncado, e sem os slots anteriores o jogador perderia a conta inteira.
   */
  it('cai para o slot anterior quando o mais recente esta truncado', async () => {
    const storage = new MemoryStorage();
    const rotativo = new SaveRotativo(storage);

    const bom = novoJogo(1000);
    bom.stageMaximo = 42;
    await rotativo.gravar(serializar(bom));
    await rotativo.gravar('{"v":1,"checksum":"deadbeef","dad');

    const jogo = await Jogo.carregar({ storage, clock: new FakeClock(2000), aoAtualizar: () => {} });
    expect(jogo.estadoAtual().stageMaximo).toBe(42);
  });

  it('comeca jogo novo quando nenhum slot presta', async () => {
    const storage = new MemoryStorage();
    const rotativo = new SaveRotativo(storage);
    await rotativo.gravar('lixo um');
    await rotativo.gravar('lixo dois');

    const jogo = await Jogo.carregar({ storage, clock: new FakeClock(2000), aoAtualizar: () => {} });
    expect(jogo.estadoAtual().stageMaximo).toBe(1);
  });
});

describe('ciclo de vida do jogo', () => {
  it('salva e recarrega preservando o progresso', async () => {
    const storage = new MemoryStorage();
    const relogio = new FakeClock(1_000_000);

    const jogo = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });
    const estado = jogo.estadoAtual();
    for (let t = 0; t < 5 * 60 * 1000; t += 100) tick(estado, 100);
    const stage = estado.stageMaximo;
    await jogo.salvar();

    const recarregado = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });
    expect(recarregado.estadoAtual().stageMaximo).toBe(stage);
    expect(stage).toBeGreaterThan(1);
  });

  it('recomecar apaga o save e volta ao inicio', async () => {
    const storage = new MemoryStorage();
    const jogo = await Jogo.carregar({ storage, clock: new FakeClock(1000), aoAtualizar: () => {} });
    jogo.estadoAtual().stageMaximo = 50;
    await jogo.salvar();
    await jogo.recomecar();

    expect(jogo.estadoAtual().stageMaximo).toBe(1);
    const outro = await Jogo.carregar({ storage, clock: new FakeClock(1000), aoAtualizar: () => {} });
    expect(outro.estadoAtual().stageMaximo).toBe(1);
  });
});

describe('retorno do offline', () => {
  it('credita o acumulo de quem ficou fora', async () => {
    const storage = new MemoryStorage();
    const relogio = new FakeClock(1_000_000);

    const jogo = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });
    jogo.estadoAtual().stageMaximo = 20;
    const antes = jogo.estadoAtual().moedas.ouro;

    relogio.avancar(4 * HORA);
    const relatorio = jogo.processarRetorno();

    expect(relatorio.ouro).toBeGreaterThan(0);
    expect(relatorio.msCreditados).toBe(4 * HORA);
    expect(jogo.estadoAtual().moedas.ouro).toBeCloseTo(antes + relatorio.ouro, 6);
  });

  it('respeita o teto de doze horas', async () => {
    const storage = new MemoryStorage();
    const relogio = new FakeClock(1_000_000);
    const jogo = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });

    relogio.avancar(40 * HORA);
    expect(jogo.processarRetorno().msCreditados).toBe(12 * HORA);
  });

  it('voltar o relogio nao paga nada e fica marcado como suspeito', async () => {
    const storage = new MemoryStorage();
    const relogio = new FakeClock(10 * HORA);
    const jogo = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });
    jogo.estadoAtual().stageMaximo = 30;

    relogio.definir(2 * HORA);
    const relatorio = jogo.processarRetorno();

    expect(relatorio.suspeito).toBe(true);
    expect(relatorio.ouro).toBe(0);
  });

  it('a campanha nao avanca sozinha enquanto o jogo esta fechado', async () => {
    const storage = new MemoryStorage();
    const relogio = new FakeClock(1_000_000);
    const jogo = await Jogo.carregar({ storage, clock: relogio, aoAtualizar: () => {} });
    const stageAntes = jogo.estadoAtual().stageMaximo;

    relogio.avancar(12 * HORA);
    jogo.processarRetorno();

    expect(jogo.estadoAtual().stageMaximo).toBe(stageAntes);
  });
});
