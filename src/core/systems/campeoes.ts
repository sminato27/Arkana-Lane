import { CAMPEAO, COMBATE, CURVA, GACHA, INIMIGO } from '../sim/balance.ts';
import { BASE_POR_PAPEL, MULTIPLICADOR_RARIDADE, buscarCampeao } from '../data/campeoes.ts';
import { bonusDeFaccao } from './faccoes.ts';
import { bonusDoLoadout } from './equipamento.ts';
import { comRessonancia } from './ressonancia.ts';
import { multiplicadorHpChefe, poderDoStage } from './progression.ts';
import {
  linhaDoPapel,
  PAPEIS,
  type Atributos,
  type CampeaoPossuido,
  type Combatente,
  type Faccao,
  type Loadout,
  type Papel,
} from '../domain/tipos.ts';

export function multiplicadorDeNivel(nivel: number): number {
  return CAMPEAO.crescimentoPorNivel ** (nivel - 1);
}

/** Teto de nível no momento, dado o progresso da campanha. */
export function nivelMaximo(stageMaximo: number): number {
  return CAMPEAO.nivelMaximoBase + CAMPEAO.nivelMaximoPorStage * Math.max(1, stageMaximo);
}

export function multiplicadorDeEstrelas(estrelas: number): number {
  return 1 + GACHA.bonusPorEstrela * (estrelas - 1);
}

/**
 * Custo em Ouro para levar um campeão do nível atual para o seguinte.
 *
 * O custo cresce mais rápido que o poder que o nível concede. Essa folga é o
 * que impede o jogador de comprar níveis indefinidamente e é onde a progressão
 * ganha ritmo.
 */
export function custoDoProximoNivel(nivelAtual: number): number {
  return Math.ceil(CAMPEAO.custoBaseNivel * CURVA.crescimentoCustoNivel ** (nivelAtual - 1));
}

export function atributosDe(possuido: CampeaoPossuido, bonusTime = 0): Atributos {
  const def = buscarCampeao(possuido.id);
  const base = BASE_POR_PAPEL[def.papel];

  const escala =
    MULTIPLICADOR_RARIDADE[def.raridade] *
    multiplicadorDeNivel(possuido.nivel) *
    multiplicadorDeEstrelas(possuido.estrelas) *
    (1 + bonusTime);

  return {
    hp: base.hp * escala,
    atk: base.atk * escala,
    velocidade: base.velocidade,
  };
}

/** Poder total de um time, usado para leitura na interface e para testes. */
export function poderDoTime(time: readonly CampeaoPossuido[]): number {
  const bonus = bonusDeFaccao(time.map((c) => buscarCampeao(c.id).faccao));
  return time.reduce((soma, c) => {
    const a = atributosDe(c, bonus);
    return soma + a.hp / 10 + a.atk * a.velocidade;
  }, 0);
}

export interface ContextoDoTime {
  /** Quinto nível mais alto da coleção. Ver `ressonancia.ts`. */
  nivelRessonancia?: number;
  /** Loadout por papel. Cada campeão herda o do seu papel. */
  equipamento?: Record<Papel, Loadout>;
  /** Bônus de talentos e relíquias, que valem para o time inteiro. */
  bonusExtra?: number;
}

export function montarTimeDoJogador(
  time: readonly CampeaoPossuido[],
  contexto: ContextoDoTime = {},
): Combatente[] {
  const bonusFaccao = bonusDeFaccao(time.map((c) => buscarCampeao(c.id).faccao));
  const nivelRessonancia = contexto.nivelRessonancia ?? 0;

  return time.map((bruto) => {
    const possuido = comRessonancia(bruto, nivelRessonancia);
    const def = buscarCampeao(possuido.id);
    const loadout = contexto.equipamento?.[def.papel];
    const bonus =
      bonusFaccao + (loadout ? bonusDoLoadout(loadout) : 0) + (contexto.bonusExtra ?? 0);
    const atributos = atributosDe(possuido, bonus);
    return {
      id: def.id,
      nome: def.nome,
      faccao: def.faccao,
      papel: def.papel,
      linha: linhaDoPapel(def.papel),
      lado: 'jogador' as const,
      atributos,
      ultimate: def.ultimate,
      hp: atributos.hp,
      energia: 0,
      recargaMs: 1000 / atributos.velocidade,
    };
  });
}

/**
 * Gera o esquadrão inimigo de um stage.
 *
 * O poder do stage é distribuído entre cinco unidades com os mesmos papéis do
 * time do jogador, o que mantém a leitura da batalha simétrica: a linha de
 * frente do inimigo também absorve o dano.
 */
export function montarEsquadraoInimigo(
  stage: number,
  faccao: Faccao,
  ehChefe: boolean,
  poderOverride?: number,
): Combatente[] {
  const poder = poderOverride ?? poderDoStage(stage);
  const hpTotal = poder * INIMIGO.hpPorPoder * (ehChefe ? multiplicadorHpChefe(stage) : 1);
  const dpsTotal = poder * INIMIGO.dpsPorPoder * (ehChefe ? COMBATE.multiplicadorDanoChefe : 1);

  if (ehChefe) {
    const velocidade = 0.8;
    const atributos: Atributos = { hp: hpTotal, atk: dpsTotal / velocidade, velocidade };
    return [
      {
        id: `chefe-${stage}`,
        nome: `Guardião do Portal ${stage}`,
        faccao,
        papel: 'guardiao',
        linha: 'frente',
        lado: 'inimigo',
        atributos,
        ultimate: { nome: 'Ruptura', tipo: 'dano_area', potencia: 1.6 },
        hp: atributos.hp,
        energia: 0,
        recargaMs: 1000 / velocidade,
      },
    ];
  }

  const fatia = 1 / INIMIGO.tamanhoEsquadrao;
  return PAPEIS.map((papel, i) => {
    const base = BASE_POR_PAPEL[papel];
    const velocidade = base.velocidade;
    const atributos: Atributos = {
      hp: hpTotal * fatia,
      atk: (dpsTotal * fatia) / velocidade,
      velocidade,
    };
    return {
      id: `inimigo-${stage}-${i}`,
      nome: 'Sentinela Corrompida',
      faccao,
      papel,
      linha: linhaDoPapel(papel),
      lado: 'inimigo' as const,
      atributos,
      ultimate: { nome: 'Descarga', tipo: 'dano_unico', potencia: 2 },
      hp: atributos.hp,
      energia: 0,
      recargaMs: 1000 / velocidade,
    };
  });
}
