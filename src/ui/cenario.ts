import { capituloDoStage } from '../core/systems/progression.ts';

/**
 * Cenário da arena, trocando a cada capítulo.
 *
 * É o que separa "campanha" de "idle genérico": passar um chefe muda o lugar
 * onde se luta, e o jogador vê que andou. Enquanto não há arte de fundo, os
 * cenários são gradientes com as cores de cada região — trocáveis por uma imagem
 * depois, sem tocar em mais nada.
 */
export interface Cenario {
  /** Nome do arquivo do fundo pintado, em `src/assets/cenarios/<id>.png`. */
  id: string;
  nome: string;
  /**
   * Onde começa o chão pisável, em % a partir do topo da arena.
   *
   * É a arte que manda nisto, não o layout: se a faixa de combate começar acima
   * do chão desenhado, a linha de trás pisa na água do cenário. Cada fundo
   * pintado traz o seu número; quem ainda usa gradiente fica no padrão.
   */
  chaoDe: number;
  ceu: string;
  chao: string;
  bruma: string;
}

/** Faixa de combate dos cenários que ainda são gradiente, sem chão desenhado. */
const CHAO_PADRAO = 20;

const CENARIOS: readonly Cenario[] = [
  {
    id: 'baixios-de-aurora',
    nome: 'Baixios de Aurora',
    // A calçada de primeiro plano da arte começa aqui.
    chaoDe: 56,
    ceu: 'linear-gradient(180deg, #2a3a5c 0%, #4a5b7d 45%, #6b6a72 100%)',
    chao: 'linear-gradient(180deg, #6b5c48 0%, #3a3128 100%)',
    bruma: 'rgba(217, 164, 65, 0.10)',
  },
  {
    id: 'mata-sussurrante',
    nome: 'Mata Sussurrante',
    chaoDe: CHAO_PADRAO,
    ceu: 'linear-gradient(180deg, #16351f 0%, #24503a 50%, #3c6b4e 100%)',
    chao: 'linear-gradient(180deg, #2f4030 0%, #1a2419 100%)',
    bruma: 'rgba(79, 169, 110, 0.12)',
  },
  {
    id: 'fossa-cinerea',
    nome: 'Fossa Cinérea',
    chaoDe: CHAO_PADRAO,
    ceu: 'linear-gradient(180deg, #1a1030 0%, #2a1740 55%, #45285e 100%)',
    chao: 'linear-gradient(180deg, #2b2036 0%, #14101c 100%)',
    bruma: 'rgba(155, 111, 214, 0.12)',
  },
  {
    id: 'fundicoes-de-ferro-sol',
    nome: 'Fundições de Ferro-Sol',
    chaoDe: CHAO_PADRAO,
    ceu: 'linear-gradient(180deg, #2b1408 0%, #5a2a12 50%, #8a3c1c 100%)',
    chao: 'linear-gradient(180deg, #3c2418 0%, #1d120b 100%)',
    bruma: 'rgba(212, 112, 63, 0.14)',
  },
  {
    id: 'passo-vitral',
    nome: 'Passo Vitral',
    chaoDe: CHAO_PADRAO,
    ceu: 'linear-gradient(180deg, #0a2e36 0%, #12525f 50%, #1e7a8c 100%)',
    chao: 'linear-gradient(180deg, #26414a 0%, #101d22 100%)',
    bruma: 'rgba(79, 201, 214, 0.12)',
  },
];

export function cenarioDoStage(stage: number): Cenario {
  return CENARIOS[(capituloDoStage(stage) - 1) % CENARIOS.length]!;
}

export function quantosCenarios(): number {
  return CENARIOS.length;
}
