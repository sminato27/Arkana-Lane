/**
 * TODA constante de tuning do jogo vive neste arquivo.
 *
 * A razao e simples: balancear um idle e um processo iterativo de centenas de
 * ajustes pequenos. Se as constantes estiverem espalhadas pelo codigo, cada
 * ajuste vira uma cacada. Aqui, um diff neste arquivo e o registro completo de
 * uma mudanca de balanceamento.
 *
 * Os valores sao pontos de partida derivados de benchmarks do genero, nao dogma.
 * Ver secao 15 do GDD para como afina-los.
 */

export const CURVA = {
  /** Poder do inimigo no stage 1. */
  poderBase: 100,
  /** Crescimento do inimigo por stage, ate o ponto de desaceleracao. */
  crescimentoInimigo: 1.14,
  /**
   * Crescimento depois da desaceleracao. Sem essa quebra, a parede fica
   * intransponivel antes do primeiro prestigio e o jogador desiste.
   */
  crescimentoInimigoTardio: 1.09,
  /** Stage em que a curva do inimigo desacelera. */
  stageDesaceleracao: 100,

  /** Ouro por minuto no stage 1. */
  ouroBase: 130,
  /**
   * Crescimento da producao por stage. Fica ABAIXO do crescimento do inimigo de
   * proposito: a diferenca entre os dois expoentes e o que gera a parede.
   */
  crescimentoOuro: 1.13,

  /** Crescimento do custo de cada nivel de campeao. */
  crescimentoCustoNivel: 1.07,
} as const;

export const CAMPEAO = {
  /**
   * Ganho de atributos por nível. Precisa ser exponencial: o inimigo cresce a
   * 1.14 por stage, então progressão linear jamais alcançaria.
   */
  crescimentoPorNivel: 1.06,
  /** Custo em Ouro do primeiro nível. */
  custoBaseNivel: 25,

  /**
   * Teto de nível, amarrado ao progresso da campanha:
   * `nivelMaximo = base + porStage × maiorStage`.
   *
   * Um teto fixo seria uma parede dura no meio do jogo — o jogador precisa de
   * cerca de 2,25 níveis por stage, então um teto de 200 travaria lá pelo stage
   * 89, sem aviso e sem saída. Amarrado ao stage ele nunca prende quem está
   * avançando, e ainda impede o caso patológico de ficar horas num stage baixo
   * acumulando nível para depois atravessar meia campanha de uma vez.
   */
  nivelMaximoBase: 20,
  nivelMaximoPorStage: 3,
} as const;

export const INIMIGO = {
  /** Conversão do poder do stage em HP total do esquadrão inimigo. */
  hpPorPoder: 40,
  /** Conversão do poder do stage em dano por segundo do esquadrão inimigo. */
  dpsPorPoder: 0.75,
  /** Quantidade de inimigos num esquadrão. */
  tamanhoEsquadrao: 5,
} as const;

export const COMBATE = {
  /** Duracao maxima de uma batalha. Estourou, e derrota -- e o teste de dano. */
  duracaoMaximaMs: 60_000,
  /**
   * Um chefe é unidade única, e isso já o torna bem mais duro do que o
   * multiplicador sugere: contra um esquadrão de cinco, cada morte derruba um
   * quinto do dano recebido, e é esse desgaste que carrega o jogador pelos
   * stages comuns. Chefe não oferece esse alívio. Por isso ele ganha HP a mais,
   * mas não dano a mais — é um teste de dano contra o relógio de 60 s, não um
   * teste de sobrevivência.
   *
   * O peso ainda entra em rampa: o primeiro chefe aparece lá pelo terceiro
   * minuto, e uma parede longa ali é onde o gênero mais perde jogador novo.
   */
  multiplicadorHpChefeInicial: 1.25,
  multiplicadorHpChefeFinal: 2,
  /** Stage em que o chefe atinge o peso cheio. */
  stagePesoChefeCheio: 40,
  multiplicadorDanoChefe: 1,
  /** Stages de chefe dentro de cada capitulo de 20. */
  stagesDeChefe: [5, 10, 15, 20],
  /** Ondas por stage normal. */
  ondasPorStage: 3,

  /** Vantagem de faccao: dano causado a mais. */
  bonusCounterDano: 0.15,
  /** Vantagem de faccao: dano recebido a menos. */
  reducaoCounterDano: 0.15,
  /**
   * Bonus por quantidade de campeoes da mesma faccao no time.
   * O valor de 5 precisa COMPETIR com o counter -- e isso que faz o jogador
   * querer um time por faccao, ou seja, colecionar cinco vezes mais.
   */
  bonusFaccao: { 3: 0.10, 4: 0.16, 5: 0.25 },

  /** Energia necessaria para a ultimate. */
  energiaUltimate: 100,
  energiaPorAtaqueDado: 10,
  energiaPorDanoRecebido: 5,
} as const;

export const OFFLINE = {
  /** Teto de acumulo, em milissegundos. */
  capBaseMs: 12 * 60 * 60 * 1000,
  capMaximoMs: 24 * 60 * 60 * 1000,

  /**
   * Taxa offline em relacao ao ativo.
   *
   * A escada existe para neutralizar o efeito colateral classico: se ficar
   * offline custa caro, o jogador deixa o celular ligado a noite toda e depois
   * culpa o jogo pela bateria. Aqui os upgrades em Ouro levam quase ate o topo,
   * e a assinatura fecha o resto.
   */
  taxaBase: 0.60,
  taxaMaximaPorUpgrade: 0.85,
  taxaComAssinatura: 1.0,
} as const;

export const PRESTIGIO = {
  /**
   * Stage em que a Reconvocação destrava.
   *
   * O GDD fixa a janela em 45 a 60 minutos na primeira corrida, e o stage era
   * uma estimativa. A simulação de ritmo mediu o stage 30 em ~60 min e o 40 em
   * ~99 min, então o 30 é que honra a decisão de design.
   */
  stageDestrava: 30,
  /** Insignias = floor(fator * (stageMax / stageDestrava) ^ expoente) */
  fator: 20,
  expoente: 0.6,
} as const;

export const GACHA = {
  /** Taxas por raridade. Precisam somar 1. */
  taxas: { comum: 0.55, raro: 0.33, epico: 0.10, lendario: 0.02 },
  /** Pity duro: Lendario garantido neste pull. Reseta ao sair um Lendario. */
  pityLendario: 60,
  /** Pity de escolha: uma Carta de Escolha a cada N pulls. Nunca reseta sozinho. */
  pityEscolha: 100,
  /** Uma invocacao de dez garante ao menos um Epico. */
  pullsPorMulti: 10,
  /** Fragmentos devolvidos por duplicata. Nenhum pull e lixo. */
  fragmentosPorDuplicata: { comum: 1, raro: 3, epico: 10, lendario: 30 },
  /** Fragmentos para subir cada estrela, de 1 a 5. */
  custoEstrela: [20, 40, 80, 160],
  /** Ganho de atributos por estrela. */
  bonusPorEstrela: 0.12,
} as const;

export const EQUIPAMENTO = {
  /** Seis slots por papel, como manda o padrão do gênero. */
  slots: ['arma', 'elmo', 'peito', 'botas', 'anel', 'talisma'] as const,
  custoBase: 60,
  crescimentoCusto: 1.09,
  /** Ganho de ATK e HP por nível de slot, para todo campeão daquele papel. */
  bonusPorNivel: 0.02,
  /**
   * Bônus de conjunto: a cada dez níveis no slot mais fraco do papel. Amarrar
   * ao mais fraco recompensa subir tudo em vez de despejar num slot só.
   */
  bonusPorTier: 0.05,
  niveisPorTier: 10,
} as const;

export const TALENTOS = {
  /**
   * Árvore da conta: o sorvedouro de Ouro que nunca acaba.
   *
   * Sem ela o Ouro de fim de jogo perde sentido, porque o teto de nível segura
   * os campeões e o equipamento tem o teto do stage. Aqui não há teto — só o
   * custo, que cresce mais rápido que o ganho.
   */
  custoBase: 500,
  crescimentoCusto: 1.12,
} as const;

export const RELIQUIAS = {
  /** Compradas com Insígnia e sobrevivem à Reconvocação. */
  custoBase: 1,
  crescimentoCusto: 1.35,
} as const;

export const MASMORRA = {
  tentativasPorDia: 3,
  /** Dificuldade relativa ao maior stage alcançado. */
  fatorDeStage: 0.8,
  /** Multiplicador da recompensa do dia sobre uma coleta AFK de uma hora. */
  multiplicadorRecompensa: 2.5,
} as const;

export const DIARIO = {
  /**
   * Escada de pontos de atividade, não checklist.
   *
   * O jogador não precisa fazer tudo, só o bastante. Um checklist binário vira
   * sensação de dívida diária, e dívida diária é o que faz alguém desinstalar
   * numa semana ruim.
   */
  marcos: [20, 40, 60, 80],
  pontosPorMarco: [
    { gema: 20, pergaminho: 0 },
    { gema: 30, pergaminho: 0 },
    { gema: 30, pergaminho: 1 },
    { gema: 20, pergaminho: 1 },
  ],
} as const;

export const LOGIN = {
  /** Sete dias, com um Épico garantido no último. */
  dias: 7,
} as const;

export const RECOMPENSAS = {
  /**
   * Faucet provisório de Pergaminho e Gema.
   *
   * As missões diárias e o calendário de login chegam na Fase 4, e são eles que
   * vão sustentar a economia de invocação. Até lá o progresso na campanha faz
   * esse papel — generoso de propósito, para que o gacha possa ser exercitado.
   */
  pergaminhoPorStageNovo: 1,
  gemasPorChefe: 25,
} as const;

export const TORRE = {
  /**
   * A torre cresce mais rapido que a campanha de proposito: ela e a parede
   * OPCIONAL. Travou na campanha, o jogador empurra a torre, e vice-versa.
   */
  crescimentoPorAndar: 1.18,
  bauACadaAndares: 10,
} as const;
