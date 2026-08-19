import { describe, it, expect } from 'vitest';
import { OFFLINE } from '../../src/core/sim/balance.ts';
import { calcularGanhoOffline, taxaOffline, capOffline } from '../../src/core/systems/income.ts';
import { FakeClock } from '../../src/app/services/Clock.ts';

const HORA = 60 * 60 * 1000;
const SEM_UPGRADES = { upgradesDeTaxa: 0, temAssinatura: false };

describe('taxa offline', () => {
  it('comeca na base', () => {
    expect(taxaOffline(SEM_UPGRADES)).toBe(OFFLINE.taxaBase);
  });

  it('upgrades em Ouro levam ate o teto sem assinatura', () => {
    expect(taxaOffline({ upgradesDeTaxa: 1, temAssinatura: false })).toBe(
      OFFLINE.taxaMaximaPorUpgrade,
    );
  });

  it('a assinatura fecha o resto', () => {
    expect(taxaOffline({ upgradesDeTaxa: 0, temAssinatura: true })).toBe(1);
  });

  it('e monotona, entao investir nunca piora', () => {
    let anterior = 0;
    for (let p = 0; p <= 1.0001; p += 0.1) {
      const atual = taxaOffline({ upgradesDeTaxa: p, temAssinatura: false });
      expect(atual).toBeGreaterThanOrEqual(anterior);
      anterior = atual;
    }
  });

  it('nunca passa de 100%, mesmo com entrada absurda', () => {
    expect(taxaOffline({ upgradesDeTaxa: 99, temAssinatura: false })).toBeLessThanOrEqual(1);
  });
});

describe('ganho offline', () => {
  it('respeita o teto de doze horas', () => {
    const r = calcularGanhoOffline(30 * HORA, 50, SEM_UPGRADES);
    expect(r.msCreditados).toBe(OFFLINE.capBaseMs);
    expect(r.msPerdidos).toBe(30 * HORA - OFFLINE.capBaseMs);
  });

  it('a assinatura estende o teto para vinte e quatro horas', () => {
    const r = calcularGanhoOffline(30 * HORA, 50, { upgradesDeTaxa: 0, temAssinatura: true });
    expect(r.msCreditados).toBe(OFFLINE.capMaximoMs);
  });

  it('abaixo do teto nada e perdido', () => {
    const r = calcularGanhoOffline(3 * HORA, 50, SEM_UPGRADES);
    expect(r.msCreditados).toBe(3 * HORA);
    expect(r.msPerdidos).toBe(0);
  });

  it('tempo negativo nao paga nada, entao voltar o relogio e inutil', () => {
    const r = calcularGanhoOffline(-99 * HORA, 50, SEM_UPGRADES);
    expect(r.ouro).toBe(0);
    expect(r.msCreditados).toBe(0);
  });

  it('adiantar o relogio rende no maximo uma coleta cheia', () => {
    const umAno = 365 * 24 * HORA;
    const trapaca = calcularGanhoOffline(umAno, 50, SEM_UPGRADES);
    const honesto = calcularGanhoOffline(12 * HORA, 50, SEM_UPGRADES);
    expect(trapaca.ouro).toBe(honesto.ouro);
  });

  it('avancar na campanha rende mais ouro offline', () => {
    const raso = calcularGanhoOffline(HORA, 10, SEM_UPGRADES);
    const fundo = calcularGanhoOffline(HORA, 60, SEM_UPGRADES);
    expect(fundo.ouro).toBeGreaterThan(raso.ouro);
  });
});

describe('catraca de relogio', () => {
  it('tempo normal decorre normalmente', () => {
    const c = new FakeClock(1_000_000);
    const marca = c.agora();
    c.avancar(5 * HORA);
    const { ms, suspeito } = c.decorridoDesde(marca);
    expect(ms).toBe(5 * HORA);
    expect(suspeito).toBe(false);
  });

  it('relogio para tras devolve zero e sinaliza suspeita', () => {
    const c = new FakeClock(1_000_000);
    const marca = c.agora();
    c.definir(500_000);
    const { ms, suspeito } = c.decorridoDesde(marca);
    expect(ms).toBe(0);
    expect(suspeito).toBe(true);
  });
});

describe('teto de acumulo', () => {
  it('doze horas na base, vinte e quatro com assinatura', () => {
    expect(capOffline(false)).toBe(12 * HORA);
    expect(capOffline(true)).toBe(24 * HORA);
  });
});
