/**
 * O tempo entra no jogo por aqui, nunca por `Date.now()` solto (o lint reforca
 * isso dentro de src/core).
 *
 * Alem de tornar os testes triviais, essa interface e onde mora a defesa contra
 * relogio adulterado. `Date.now()` e relogio de parede: o usuario pode move-lo
 * para frente e para tras a vontade.
 */
export interface Clock {
  /** Milissegundos desde a epoca, ja saneados. */
  agora(): number;
  /**
   * Tempo decorrido desde uma marca, nunca negativo.
   * Retorna 0 e sinaliza suspeita quando o relogio andou para tras.
   */
  decorridoDesde(marca: number): { ms: number; suspeito: boolean };
}

/** Relogio do aparelho, com catraca contra retrocesso. */
export class DeviceClock implements Clock {
  /**
   * Maior valor de relogio ja observado. Persistido junto com o save.
   *
   * Se o relogio atual for menor que a catraca, o jogador voltou o relogio.
   * O acumulo congela ate o tempo real ultrapassar a marca de novo -- assim a
   * manipulacao nao rende nada, em vez de render infinito.
   */
  private catraca: number;

  constructor(catracaInicial = 0) {
    this.catraca = catracaInicial;
  }

  agora(): number {
    const relogio = Date.now();
    if (relogio > this.catraca) this.catraca = relogio;
    return relogio;
  }

  decorridoDesde(marca: number): { ms: number; suspeito: boolean } {
    const relogio = Date.now();

    if (relogio < this.catraca || relogio < marca) {
      return { ms: 0, suspeito: true };
    }

    this.catraca = relogio;
    return { ms: relogio - marca, suspeito: false };
  }

  /** Para persistir no save e restaurar na proxima sessao. */
  catracaAtual(): number {
    return this.catraca;
  }
}

/** Relogio controlado, para testes. */
export class FakeClock implements Clock {
  constructor(private t = 0) {}

  agora(): number {
    return this.t;
  }

  decorridoDesde(marca: number): { ms: number; suspeito: boolean } {
    const delta = this.t - marca;
    return delta < 0 ? { ms: 0, suspeito: true } : { ms: delta, suspeito: false };
  }

  avancar(ms: number): void {
    this.t += ms;
  }

  definir(ms: number): void {
    this.t = ms;
  }
}
