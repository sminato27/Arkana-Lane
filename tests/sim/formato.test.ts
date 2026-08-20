import { describe, it, expect } from 'vitest';
import { formatarNumero, formatarDuracao } from '../../src/core/economy/formato.ts';

describe('formatar numero', () => {
  it('mostra valores pequenos com precisao util', () => {
    expect(formatarNumero(0)).toBe('0.0');
    expect(formatarNumero(7.42)).toBe('7.4');
    expect(formatarNumero(42)).toBe('42');
    expect(formatarNumero(999)).toBe('999');
  });

  it('encurta a partir do milhar', () => {
    expect(formatarNumero(1000)).toBe('1.00K');
    expect(formatarNumero(12_345)).toBe('12.3K');
    expect(formatarNumero(999_999)).toBe('1000K');
    expect(formatarNumero(1_000_000)).toBe('1.00M');
    expect(formatarNumero(2_500_000_000)).toBe('2.50B');
  });

  it('aguenta a escala que um idle alcanca no fim de jogo', () => {
    expect(formatarNumero(1e15)).toBe('1.00Qa');
    expect(formatarNumero(1e30)).toContain('No');
  });

  it('nunca perde o sinal negativo', () => {
    expect(formatarNumero(-1500)).toBe('-1.50K');
  });

  it('degrada com elegancia em vez de mostrar NaN ao jogador', () => {
    expect(formatarNumero(Infinity)).toBe('∞');
    expect(formatarNumero(NaN)).toBe('∞');
  });

  it('e sempre curto o bastante para caber na interface', () => {
    for (let expoente = 0; expoente < 30; expoente++) {
      expect(formatarNumero(10 ** expoente).length).toBeLessThanOrEqual(7);
    }
  });
});

describe('formatar duracao', () => {
  it('usa minutos abaixo de uma hora', () => {
    expect(formatarDuracao(0)).toBe('0 min');
    expect(formatarDuracao(90_000)).toBe('1 min');
    expect(formatarDuracao(59 * 60_000)).toBe('59 min');
  });

  it('omite os minutos quando sao zero', () => {
    expect(formatarDuracao(2 * 60 * 60_000)).toBe('2 h');
  });

  it('combina horas e minutos', () => {
    expect(formatarDuracao(3 * 60 * 60_000 + 25 * 60_000)).toBe('3 h 25 min');
  });

  it('lida com o teto de doze horas do acumulo', () => {
    expect(formatarDuracao(12 * 60 * 60_000)).toBe('12 h');
  });
});
