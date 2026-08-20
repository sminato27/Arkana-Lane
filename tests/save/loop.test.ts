import { describe, it, expect, vi, afterEach } from 'vitest';
import { Jogo } from '../../src/app/Jogo.ts';
import { MemoryStorage } from '../../src/app/services/Storage.ts';
import { FakeClock } from '../../src/app/services/Clock.ts';

/**
 * Regressão do bug que deixou a tela congelada no Firefox.
 *
 * O loop rodava, a simulação avançava e o save gravava — só a interface nunca
 * era avisada, porque `main.ts` não passou o callback e o `Jogo` o chamava com
 * encadeamento opcional. Nada quebrava, nada avisava, e só o refresh mostrava
 * o estado novo.
 *
 * O callback agora é obrigatório no tipo, então o TypeScript recusa a omissão.
 * Estes testes cobrem o comportamento em si.
 */

afterEach(() => {
  vi.useRealTimers();
});

/** Avança o relógio falso e os timers juntos, como o navegador faria. */
function avancar(relogio: FakeClock, ms: number): void {
  const passo = 100;
  for (let t = 0; t < ms; t += passo) {
    relogio.avancar(passo);
    vi.advanceTimersByTime(passo);
  }
}

describe('o loop avisa a interface', () => {
  it('notifica repetidamente enquanto esta rodando', async () => {
    vi.useFakeTimers();
    const relogio = new FakeClock(1_000_000);
    const avisos: number[] = [];

    const jogo = await Jogo.carregar({
      storage: new MemoryStorage(),
      clock: relogio,
      aoAtualizar: (estado) => avisos.push(estado.moedas.ouro),
    });

    jogo.iniciar();
    avancar(relogio, 3000);

    expect(avisos.length).toBeGreaterThan(20);
  });

  it('o ouro cresce entre um aviso e outro, entao a tela teria o que mostrar', async () => {
    vi.useFakeTimers();
    const relogio = new FakeClock(1_000_000);
    const avisos: number[] = [];

    const jogo = await Jogo.carregar({
      storage: new MemoryStorage(),
      clock: relogio,
      aoAtualizar: (estado) => avisos.push(estado.moedas.ouro),
    });

    jogo.iniciar();
    avancar(relogio, 5000);

    expect(avisos.at(-1)!).toBeGreaterThan(avisos[0]!);
  });

  it('a batalha avanca de verdade durante o loop', async () => {
    vi.useFakeTimers();
    const relogio = new FakeClock(1_000_000);
    let ultimo: number | null = null;

    const jogo = await Jogo.carregar({
      storage: new MemoryStorage(),
      clock: relogio,
      aoAtualizar: (estado) => {
        ultimo = estado.batalha?.decorridoMs ?? null;
      },
    });

    jogo.iniciar();
    avancar(relogio, 2000);

    expect(ultimo).not.toBeNull();
    expect(ultimo!).toBeGreaterThan(0);
  });

  it('parar interrompe os avisos', async () => {
    vi.useFakeTimers();
    const relogio = new FakeClock(1_000_000);
    let contagem = 0;

    const jogo = await Jogo.carregar({
      storage: new MemoryStorage(),
      clock: relogio,
      aoAtualizar: () => {
        contagem += 1;
      },
    });

    jogo.iniciar();
    avancar(relogio, 1000);
    const depoisDeRodar = contagem;

    jogo.parar();
    avancar(relogio, 1000);

    expect(depoisDeRodar).toBeGreaterThan(0);
    expect(contagem).toBe(depoisDeRodar);
  });

  it('iniciar duas vezes nao cria dois loops', async () => {
    vi.useFakeTimers();
    const relogio = new FakeClock(1_000_000);
    let contagem = 0;

    const jogo = await Jogo.carregar({
      storage: new MemoryStorage(),
      clock: relogio,
      aoAtualizar: () => {
        contagem += 1;
      },
    });

    jogo.iniciar();
    jogo.iniciar();
    avancar(relogio, 1000);

    // Um loop a 10 Hz por 1 s da ~10 avisos. Dois dariam ~20.
    expect(contagem).toBeLessThan(16);
  });
});
