import type { Campeao, Papel, Raridade, Atributos } from '../domain/tipos.ts';

/**
 * Atributos base por papel. É aqui que cada papel ganha sua identidade
 * mecânica, antes de qualquer facção ou raridade entrar na conta.
 */
export const BASE_POR_PAPEL: Record<Papel, Atributos> = {
  guardiao: { hp: 900, atk: 55, velocidade: 0.7 },
  cacador: { hp: 620, atk: 95, velocidade: 0.9 },
  arcanista: { hp: 420, atk: 130, velocidade: 0.65 },
  atirador: { hp: 400, atk: 120, velocidade: 1.2 },
  sentinela: { hp: 480, atk: 70, velocidade: 0.8 },
};

export const MULTIPLICADOR_RARIDADE: Record<Raridade, number> = {
  comum: 1.0,
  raro: 1.15,
  epico: 1.35,
  lendario: 1.6,
};

/**
 * Elenco de lançamento: 4 facções × 5 papéis.
 *
 * A grade é completa de propósito — cada facção consegue montar um time puro
 * com os cinco papéis, o que torna o bônus de facção jogável de verdade em vez
 * de teórico.
 */
export const CAMPEOES: readonly Campeao[] = [
  // Aurora — ordem, luz, cidadela fortificada
  {
    id: 'valmyr',
    nome: 'Valmyr',
    faccao: 'aurora',
    papel: 'guardiao',
    raridade: 'comum',
    ultimate: { nome: 'Muralha do Amanhecer', tipo: 'escudo', potencia: 4 },
  },
  {
    id: 'sivien',
    nome: 'Sivien',
    faccao: 'aurora',
    papel: 'cacador',
    raridade: 'comum',
    ultimate: { nome: 'Investida Solar', tipo: 'dano_unico', potencia: 3.2 },
  },
  {
    id: 'lumeia',
    nome: 'Luméia',
    faccao: 'aurora',
    papel: 'arcanista',
    raridade: 'raro',
    ultimate: { nome: 'Juízo Radiante', tipo: 'dano_area', potencia: 1.9 },
  },
  {
    id: 'corvane',
    nome: 'Corvane',
    faccao: 'aurora',
    papel: 'atirador',
    raridade: 'epico',
    ultimate: { nome: 'Flecha de Alvorada', tipo: 'dano_unico', potencia: 4.1 },
  },
  {
    id: 'aurelis',
    nome: 'Aurelis',
    faccao: 'aurora',
    papel: 'sentinela',
    raridade: 'lendario',
    ultimate: { nome: 'Bênção do Farol', tipo: 'cura', potencia: 3.4 },
  },

  // Abismo — morte, sombra, corrupção
  {
    id: 'morvekh',
    nome: 'Morvekh',
    faccao: 'abismo',
    papel: 'guardiao',
    raridade: 'comum',
    ultimate: { nome: 'Carne Insepulta', tipo: 'escudo', potencia: 4 },
  },
  {
    id: 'nyxara',
    nome: 'Nyxara',
    faccao: 'abismo',
    papel: 'cacador',
    raridade: 'comum',
    ultimate: { nome: 'Bote da Penumbra', tipo: 'dano_unico', potencia: 3.2 },
  },
  {
    id: 'vhael',
    nome: 'Vhael',
    faccao: 'abismo',
    papel: 'arcanista',
    raridade: 'epico',
    ultimate: { nome: 'Maré de Cinzas', tipo: 'dano_area', potencia: 2.1 },
  },
  {
    id: 'kaelith',
    nome: 'Kaelith',
    faccao: 'abismo',
    papel: 'atirador',
    raridade: 'raro',
    ultimate: { nome: 'Ferrão Vazio', tipo: 'dano_unico', potencia: 3.9 },
  },
  {
    id: 'nefira',
    nome: 'Nefira',
    faccao: 'abismo',
    papel: 'sentinela',
    raridade: 'lendario',
    ultimate: { nome: 'Pacto de Sanguessuga', tipo: 'cura', potencia: 3.4 },
  },

  // Verdejo — natureza selvagem, feras, raízes
  {
    id: 'torvak',
    nome: 'Torvak',
    faccao: 'verdejo',
    papel: 'guardiao',
    raridade: 'comum',
    ultimate: { nome: 'Casca Milenar', tipo: 'escudo', potencia: 4.2 },
  },
  {
    id: 'rhysa',
    nome: 'Rhysa',
    faccao: 'verdejo',
    papel: 'cacador',
    raridade: 'raro',
    ultimate: { nome: 'Salto da Matilha', tipo: 'dano_unico', potencia: 3.4 },
  },
  {
    id: 'yggren',
    nome: 'Yggren',
    faccao: 'verdejo',
    papel: 'arcanista',
    raridade: 'comum',
    ultimate: { nome: 'Raízes Famintas', tipo: 'dano_area', potencia: 1.8 },
  },
  {
    id: 'silvara',
    nome: 'Silvara',
    faccao: 'verdejo',
    papel: 'atirador',
    raridade: 'lendario',
    ultimate: { nome: 'Chuva de Espinhos', tipo: 'dano_area', potencia: 2.3 },
  },
  {
    id: 'fennik',
    nome: 'Fennik',
    faccao: 'verdejo',
    papel: 'sentinela',
    raridade: 'epico',
    ultimate: { nome: 'Seiva Restauradora', tipo: 'cura', potencia: 3.2 },
  },

  // Forja — magitek, engrenagem, armas de cerco
  {
    id: 'grimault',
    nome: 'Grimault',
    faccao: 'forja',
    papel: 'guardiao',
    raridade: 'raro',
    ultimate: { nome: 'Bigorna Reativa', tipo: 'escudo', potencia: 4.4 },
  },
  {
    id: 'zerek',
    nome: 'Zerek',
    faccao: 'forja',
    papel: 'cacador',
    raridade: 'epico',
    ultimate: { nome: 'Serra de Cerco', tipo: 'dano_unico', potencia: 3.6 },
  },
  {
    id: 'ohmara',
    nome: 'Ohmara',
    faccao: 'forja',
    papel: 'arcanista',
    raridade: 'lendario',
    ultimate: { nome: 'Sobrecarga em Cadeia', tipo: 'dano_area', potencia: 2.4 },
  },
  {
    id: 'vexil',
    nome: 'Vexil',
    faccao: 'forja',
    papel: 'atirador',
    raridade: 'comum',
    ultimate: { nome: 'Salva Perfurante', tipo: 'dano_unico', potencia: 3.7 },
  },
  {
    id: 'anvara',
    nome: 'Anvara',
    faccao: 'forja',
    papel: 'sentinela',
    raridade: 'comum',
    ultimate: { nome: 'Solda de Emergência', tipo: 'cura', potencia: 3 },
  },
];

const POR_ID = new Map(CAMPEOES.map((c) => [c.id, c]));

export function buscarCampeao(id: string): Campeao {
  const c = POR_ID.get(id);
  if (!c) throw new Error(`Campeão desconhecido: ${id}`);
  return c;
}

/**
 * Time inicial da Fase 1. Um de cada papel, de facções variadas, todos de
 * raridade Comum — o jogador conhece a mecânica antes de o gacha existir.
 */
export const TIME_INICIAL: readonly string[] = [
  'valmyr',
  'nyxara',
  'yggren',
  'vexil',
  'anvara',
];
