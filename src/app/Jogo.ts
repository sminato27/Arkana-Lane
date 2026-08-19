import { tick } from '../core/sim/tick.ts';
import { retornarDoOffline, type RelatorioDeRetorno } from '../core/sim/offline.ts';
import { carregarOuComecar, desserializar, serializar } from '../core/save/codec.ts';
import { novoJogo, type GameState } from '../core/sim/GameState.ts';
import { DeviceClock, type Clock } from './services/Clock.ts';
import { SaveRotativo, type Storage } from './services/Storage.ts';

const HZ_SIMULACAO = 10;
const PASSO_MS = 1000 / HZ_SIMULACAO;
const INTERVALO_SALVAR_MS = 15_000;
/** Um passo grande demais só pode vir de aba suspensa; o offline cuida disso. */
const PASSO_MAXIMO_MS = 2000;

export interface OpcoesDoJogo {
  storage: Storage;
  clock?: Clock;
  /**
   * Chamado a cada passo da simulação.
   *
   * Obrigatório de propósito. Quando era opcional, esquecer de ligá-lo deixava
   * o jogo rodando corretamente e a tela congelada — o pior tipo de falha,
   * porque nada quebra e nada avisa. Agora o TypeScript recusa.
   */
  aoAtualizar: (estado: GameState) => void;
  aoRetornar?: (relatorio: RelatorioDeRetorno) => void;
}

/**
 * Orquestra o jogo: carrega, roda o loop, salva.
 *
 * A simulação roda em passo fixo de 10 Hz, desacoplada do render. Um idle não
 * tem motivo para simular a 60 quadros por segundo, e no celular essa diferença
 * é bateria — que vira avaliação de uma estrela.
 */
export class Jogo {
  private estado: GameState;
  private readonly clock: Clock;
  private readonly saves: SaveRotativo;
  private readonly opcoes: OpcoesDoJogo;

  private handle: ReturnType<typeof setInterval> | null = null;
  private ultimoMs = 0;
  private desdeSalvar = 0;
  private rodando = false;

  private constructor(estado: GameState, opcoes: OpcoesDoJogo, clock: Clock) {
    this.estado = estado;
    this.opcoes = opcoes;
    this.clock = clock;
    this.saves = new SaveRotativo(opcoes.storage);
  }

  static async carregar(opcoes: OpcoesDoJogo): Promise<Jogo> {
    const clock = opcoes.clock ?? new DeviceClock();
    const saves = new SaveRotativo(opcoes.storage);
    const agora = clock.agora();

    // Do mais recente para o mais antigo: o primeiro que passa no checksum
    // vence. Uma gravação interrompida custa segundos, nunca a conta inteira.
    for (const texto of await saves.candidatos()) {
      const r = desserializar(texto);
      if (r.ok) return new Jogo(r.estado, opcoes, clock);
    }

    const { estado } = carregarOuComecar(null, agora);
    return new Jogo(estado, opcoes, clock);
  }

  estadoAtual(): GameState {
    return this.estado;
  }

  /** Credita o acúmulo offline. Chame ao abrir e ao voltar do segundo plano. */
  processarRetorno(): RelatorioDeRetorno {
    const relatorio = retornarDoOffline(this.estado, this.clock.agora());
    this.opcoes.aoRetornar?.(relatorio);
    this.opcoes.aoAtualizar(this.estado);
    return relatorio;
  }

  iniciar(): void {
    if (this.rodando) return;
    this.rodando = true;
    this.ultimoMs = this.clock.agora();
    this.handle = setInterval(() => this.passo(), PASSO_MS);
  }

  parar(): void {
    if (this.handle !== null) clearInterval(this.handle);
    this.handle = null;
    this.rodando = false;
    this.estado.ultimaPresencaMs = this.clock.agora();
  }

  private passo(): void {
    const agora = this.clock.agora();
    const decorrido = Math.min(PASSO_MAXIMO_MS, Math.max(0, agora - this.ultimoMs));
    this.ultimoMs = agora;

    tick(this.estado, decorrido);
    this.estado.ultimaPresencaMs = agora;
    this.estado.catracaRelogioMs = Math.max(this.estado.catracaRelogioMs, agora);

    this.desdeSalvar += decorrido;
    if (this.desdeSalvar >= INTERVALO_SALVAR_MS) {
      this.desdeSalvar = 0;
      void this.salvar();
    }

    this.opcoes.aoAtualizar(this.estado);
  }

  async salvar(): Promise<void> {
    this.estado.ultimaPresencaMs = this.clock.agora();
    await this.saves.gravar(serializar(this.estado));
  }

  async recomecar(): Promise<void> {
    this.parar();
    await this.saves.limpar();
    this.estado = novoJogo(this.clock.agora());
    this.opcoes.aoAtualizar(this.estado);
  }
}
