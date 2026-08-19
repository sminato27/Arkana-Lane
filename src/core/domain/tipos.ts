export const FACCOES = ['aurora', 'abismo', 'verdejo', 'forja'] as const;
export type Faccao = (typeof FACCOES)[number];

export const PAPEIS = ['guardiao', 'cacador', 'arcanista', 'atirador', 'sentinela'] as const;
export type Papel = (typeof PAPEIS)[number];

export const RARIDADES = ['comum', 'raro', 'epico', 'lendario'] as const;
export type Raridade = (typeof RARIDADES)[number];

export type Linha = 'frente' | 'tras';

/** Definição estática de um campeão. Nunca muda em tempo de execução. */
export interface Campeao {
  readonly id: string;
  readonly nome: string;
  readonly faccao: Faccao;
  readonly papel: Papel;
  readonly raridade: Raridade;
  readonly ultimate: Ultimate;
}

export interface Ultimate {
  readonly nome: string;
  readonly tipo: 'dano_unico' | 'dano_area' | 'cura' | 'escudo';
  /** Multiplicador sobre o ataque do campeão. */
  readonly potencia: number;
}

/** O que o jogador possui de um campeão. Isto vai para o save. */
export interface CampeaoPossuido {
  readonly id: string;
  nivel: number;
  estrelas: number;
}

/** Atributos derivados, já com nível, estrelas e bônus aplicados. */
export interface Atributos {
  readonly hp: number;
  readonly atk: number;
  /** Ataques por segundo. */
  readonly velocidade: number;
}

/** Unidade dentro de uma batalha. Estado mutável e efêmero. */
export interface Combatente {
  readonly id: string;
  readonly nome: string;
  readonly faccao: Faccao;
  readonly papel: Papel;
  readonly linha: Linha;
  readonly lado: 'jogador' | 'inimigo';
  readonly atributos: Atributos;
  readonly ultimate: Ultimate;
  hp: number;
  energia: number;
  /** Milissegundos até o próximo ataque automático. */
  recargaMs: number;
}

export function estaVivo(c: Combatente): boolean {
  return c.hp > 0;
}

/** A linha de frente absorve os ataques enquanto houver alguém de pé nela. */
export function linhaDoPapel(papel: Papel): Linha {
  return papel === 'guardiao' || papel === 'cacador' ? 'frente' : 'tras';
}

export const SLOTS = ['arma', 'elmo', 'peito', 'botas', 'anel', 'talisma'] as const;
export type Slot = (typeof SLOTS)[number];

/**
 * Equipamento pertence ao papel, não ao campeão.
 *
 * Você melhora "o kit do Guardião", e qualquer Guardião que entrar no time já
 * usa. Isso elimina a microgestão de inventário e torna trocar de campeão
 * barato — o que, por sua vez, é o que faz o gacha valer alguma coisa.
 */
export type Loadout = Record<Slot, number>;

export function loadoutVazio(): Loadout {
  return { arma: 0, elmo: 0, peito: 0, botas: 0, anel: 0, talisma: 0 };
}
