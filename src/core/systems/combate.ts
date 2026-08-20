import { COMBATE } from '../sim/balance.ts';
import { modificadorDeDano } from './faccoes.ts';
import { estaVivo, type Combatente } from '../domain/tipos.ts';

/**
 * Simulação de batalha determinística.
 *
 * O passo é fixo e o alvo é escolhido por regra, nunca por sorteio. Isso é o
 * que permite o teste golden master e o que garante que rodar a batalha durante
 * o jogo e rodá-la no cálculo offline dê exatamente o mesmo resultado.
 */

export const PASSO_MS = 100;

export type ResultadoBatalha = 'vitoria' | 'derrota';

export interface Batalha {
  jogador: Combatente[];
  inimigos: Combatente[];
  decorridoMs: number;
  resultado: ResultadoBatalha | null;
  /** Ultimates que dispararam neste passo, para a camada de render reagir. */
  eventos: EventoDeCombate[];
}

export type EventoDeCombate =
  | { tipo: 'ataque'; de: string; para: string; dano: number; vantagem: boolean }
  | { tipo: 'ultimate'; de: string; nome: string; valor: number }
  | { tipo: 'morte'; de: string };

export function iniciarBatalha(jogador: Combatente[], inimigos: Combatente[]): Batalha {
  return { jogador, inimigos, decorridoMs: 0, resultado: null, eventos: [] };
}

/** A linha de frente protege a de trás enquanto houver alguém de pé nela. */
function escolherAlvo(inimigos: readonly Combatente[]): Combatente | null {
  const vivos = inimigos.filter(estaVivo);
  if (vivos.length === 0) return null;
  return vivos.find((c) => c.linha === 'frente') ?? vivos[0] ?? null;
}

function maisFerido(aliados: readonly Combatente[]): Combatente | null {
  const vivos = aliados.filter(estaVivo);
  if (vivos.length === 0) return null;
  return vivos.reduce((pior, c) =>
    c.hp / c.atributos.hp < pior.hp / pior.atributos.hp ? c : pior,
  );
}

function aplicarDano(alvo: Combatente, dano: number, eventos: EventoDeCombate[]): void {
  alvo.hp -= dano;
  alvo.energia = Math.min(COMBATE.energiaUltimate, alvo.energia + COMBATE.energiaPorDanoRecebido);
  if (alvo.hp <= 0) {
    alvo.hp = 0;
    eventos.push({ tipo: 'morte', de: alvo.id });
  }
}

function dispararUltimate(
  autor: Combatente,
  aliados: Combatente[],
  inimigos: Combatente[],
  eventos: EventoDeCombate[],
): void {
  const { ultimate, atributos } = autor;
  const valor = atributos.atk * ultimate.potencia;
  autor.energia = 0;
  eventos.push({ tipo: 'ultimate', de: autor.id, nome: ultimate.nome, valor });

  switch (ultimate.tipo) {
    case 'dano_unico': {
      const alvo = escolherAlvo(inimigos);
      if (alvo) aplicarDano(alvo, valor * modificadorDeDano(autor.faccao, alvo.faccao), eventos);
      break;
    }
    case 'dano_area': {
      for (const alvo of inimigos.filter(estaVivo)) {
        aplicarDano(alvo, valor * modificadorDeDano(autor.faccao, alvo.faccao), eventos);
      }
      break;
    }
    case 'cura': {
      const alvo = maisFerido(aliados);
      if (alvo) alvo.hp = Math.min(alvo.atributos.hp, alvo.hp + valor);
      break;
    }
    case 'escudo': {
      // Escudo é modelado como vida temporária somada ao HP atual, sem estourar
      // o máximo em mais de meia barra -- evita que um guardião vire imortal.
      const teto = autor.atributos.hp * 1.5;
      autor.hp = Math.min(teto, autor.hp + valor);
      break;
    }
  }
}

function agir(
  atuante: Combatente,
  aliados: Combatente[],
  inimigos: Combatente[],
  eventos: EventoDeCombate[],
): void {
  if (atuante.energia >= COMBATE.energiaUltimate) {
    dispararUltimate(atuante, aliados, inimigos, eventos);
    return;
  }

  const alvo = escolherAlvo(inimigos);
  if (!alvo) return;

  const modificador = modificadorDeDano(atuante.faccao, alvo.faccao);
  const dano = atuante.atributos.atk * modificador;

  aplicarDano(alvo, dano, eventos);
  atuante.energia = Math.min(
    COMBATE.energiaUltimate,
    atuante.energia + COMBATE.energiaPorAtaqueDado,
  );
  eventos.push({ tipo: 'ataque', de: atuante.id, para: alvo.id, dano, vantagem: modificador > 1 });
}

function ladoVivo(lado: readonly Combatente[]): boolean {
  return lado.some(estaVivo);
}

/** Avança a batalha um passo fixo. Muda o objeto no lugar e o devolve. */
export function passoDeBatalha(batalha: Batalha): Batalha {
  if (batalha.resultado !== null) return batalha;

  batalha.eventos = [];
  batalha.decorridoMs += PASSO_MS;

  // Os dois lados agem no mesmo passo, jogador primeiro. A ordem é fixa para
  // manter o resultado reproduzível.
  for (const c of batalha.jogador) {
    if (!estaVivo(c)) continue;
    c.recargaMs -= PASSO_MS;
    if (c.recargaMs <= 0) {
      agir(c, batalha.jogador, batalha.inimigos, batalha.eventos);
      c.recargaMs += 1000 / c.atributos.velocidade;
    }
  }

  for (const c of batalha.inimigos) {
    if (!estaVivo(c)) continue;
    c.recargaMs -= PASSO_MS;
    if (c.recargaMs <= 0) {
      agir(c, batalha.inimigos, batalha.jogador, batalha.eventos);
      c.recargaMs += 1000 / c.atributos.velocidade;
    }
  }

  if (!ladoVivo(batalha.inimigos)) batalha.resultado = 'vitoria';
  else if (!ladoVivo(batalha.jogador)) batalha.resultado = 'derrota';
  else if (batalha.decorridoMs >= COMBATE.duracaoMaximaMs) batalha.resultado = 'derrota';

  return batalha;
}

/**
 * Dispara a ultimate de um campeão do jogador, se ela estiver carregada.
 *
 * É a única entrada manual do jogo, e ela é sempre opcional: com o auto ligado
 * a ultimate sai sozinha ao encher. Tocar antes só antecipa o momento — nunca
 * dá dano extra — porque o valor de apertar é escolher a hora, não farmar clique.
 */
export function dispararUltimateManual(batalha: Batalha, indice: number): boolean {
  const autor = batalha.jogador[indice];
  if (!autor || !estaVivo(autor) || autor.energia < COMBATE.energiaUltimate) return false;
  if (batalha.resultado !== null) return false;

  dispararUltimate(autor, batalha.jogador, batalha.inimigos, batalha.eventos);
  return true;
}

/**
 * Roda a batalha até o fim, sem render. É o que o cálculo offline usa e o que
 * os testes de balanceamento exercitam.
 */
export function resolverBatalha(batalha: Batalha): { resultado: ResultadoBatalha; ms: number } {
  while (batalha.resultado === null) passoDeBatalha(batalha);
  return { resultado: batalha.resultado, ms: batalha.decorridoMs };
}
