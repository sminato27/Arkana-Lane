/**
 * Armazenamento persistente, atrás de uma interface.
 *
 * Na Fase 5 entra `@capacitor/preferences`, que grava no armazenamento nativo.
 * `localStorage` em WebView é descartável: o sistema recupera esse espaço quando
 * o aparelho aperta, e um jogador que perde meses de progresso não volta. A
 * interface existe para que essa troca não toque em nenhuma outra linha.
 */
export interface Storage {
  ler(chave: string): Promise<string | null>;
  escrever(chave: string, valor: string): Promise<void>;
  remover(chave: string): Promise<void>;
}

export class MemoryStorage implements Storage {
  private readonly mapa = new Map<string, string>();

  async ler(chave: string): Promise<string | null> {
    return this.mapa.get(chave) ?? null;
  }

  async escrever(chave: string, valor: string): Promise<void> {
    this.mapa.set(chave, valor);
  }

  async remover(chave: string): Promise<void> {
    this.mapa.delete(chave);
  }
}

export class LocalStorage implements Storage {
  async ler(chave: string): Promise<string | null> {
    try {
      return window.localStorage.getItem(chave);
    } catch {
      return null;
    }
  }

  async escrever(chave: string, valor: string): Promise<void> {
    try {
      window.localStorage.setItem(chave, valor);
    } catch (erro) {
      console.warn('Falha ao gravar o save:', erro);
    }
  }

  async remover(chave: string): Promise<void> {
    try {
      window.localStorage.removeItem(chave);
    } catch {
      // Remover é sempre melhor-esforço.
    }
  }
}

const SLOTS = ['arkana:save:a', 'arkana:save:b', 'arkana:save:c'] as const;
const CHAVE_SLOT_ATUAL = 'arkana:save:atual';

/**
 * Grava em slots rotativos.
 *
 * Se o aparelho desligar no meio de uma gravação, o slot em uso fica truncado —
 * mas os dois anteriores continuam íntegros. Ao carregar, tenta-se do mais
 * recente para o mais antigo, e o primeiro que passa no checksum vence.
 */
export class SaveRotativo {
  constructor(private readonly storage: Storage) {}

  async gravar(texto: string): Promise<void> {
    const atual = Number((await this.storage.ler(CHAVE_SLOT_ATUAL)) ?? '-1');
    const proximo = (atual + 1) % SLOTS.length;

    await this.storage.escrever(SLOTS[proximo]!, texto);
    await this.storage.escrever(CHAVE_SLOT_ATUAL, String(proximo));
  }

  /** Slots do mais recente para o mais antigo. */
  async candidatos(): Promise<string[]> {
    const atual = Number((await this.storage.ler(CHAVE_SLOT_ATUAL)) ?? '-1');
    if (atual < 0) return [];

    const textos: string[] = [];
    for (let i = 0; i < SLOTS.length; i++) {
      const indice = (atual - i + SLOTS.length) % SLOTS.length;
      const texto = await this.storage.ler(SLOTS[indice]!);
      if (texto !== null) textos.push(texto);
    }
    return textos;
  }

  async limpar(): Promise<void> {
    for (const slot of SLOTS) await this.storage.remover(slot);
    await this.storage.remover(CHAVE_SLOT_ATUAL);
  }
}
