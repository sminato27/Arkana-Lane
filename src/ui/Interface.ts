import { formatarDuracao, formatarNumero } from '../core/economy/formato.ts';
import { custoDoProximoNivel, nivelMaximo } from '../core/systems/campeoes.ts';
import { custoDaProximaEstrela, lerColecao, ESTRELAS_MAXIMAS } from '../core/systems/acoes.ts';
import { progressoDoPity } from '../core/systems/gacha.ts';
import {
  bonusDoLoadout,
  custoDoSlot,
  nivelMaximoDeSlot,
  tierDoLoadout,
} from '../core/systems/equipamento.ts';
import { ehStageDeChefe } from '../core/systems/progression.ts';
import { ondasDoStage } from '../core/sim/tick.ts';
import { nivelDeRessonancia } from '../core/systems/ressonancia.ts';
import { buscarCampeao } from '../core/data/campeoes.ts';
import { spriteDe } from './sprites.ts';
import { posicionar, posicaoDeChefe } from './formacao.ts';
import { cenarioDoStage } from './cenario.ts';
import { fundoDe } from './cenarios.ts';
import { COMBATE, PRESTIGIO } from '../core/sim/balance.ts';
import {
  custoDaReliquia,
  custoDoTalento,
  RELIQUIAS_DISPONIVEIS,
  TALENTOS_DISPONIVEIS,
  type ReliquiaId,
  type TalentoId,
} from '../core/systems/talentos.ts';
import { preverReconvocacao } from '../core/systems/prestigio.ts';
import { faccaoDoAndar, masmorraDoDia, tentativasDisponiveis } from '../core/systems/modos.ts';
import { lerMarcos, lerTarefas, pontosDe, PONTOS_MAXIMOS } from '../core/systems/diario.ts';
import { lerConquistas } from '../core/systems/conquistas.ts';
import { podeResgatar, premioDeHoje } from '../core/systems/login.ts';
import { SLOTS, type Papel, type Slot, type Combatente } from '../core/domain/tipos.ts';
import { timeDoJogador, type GameState } from '../core/sim/GameState.ts';
import type { RelatorioDeRetorno } from '../core/sim/offline.ts';
import type { PullResultado } from '../core/systems/gacha.ts';

const CORES_FACCAO: Record<string, string> = {
  aurora: 'var(--aurora)',
  abismo: 'var(--abismo)',
  verdejo: 'var(--verdejo)',
  forja: 'var(--forja)',
};

const NOMES_FACCAO: Record<string, string> = {
  aurora: 'Aurora',
  abismo: 'Abismo',
  verdejo: 'Verdejo',
  forja: 'Forja',
};

const NOMES_PAPEL: Record<Papel, string> = {
  guardiao: 'Guardião',
  cacador: 'Caçador',
  arcanista: 'Arcanista',
  atirador: 'Atirador',
  sentinela: 'Sentinela',
};

const NOMES_SLOT: Record<Slot, string> = {
  arma: 'Arma',
  elmo: 'Elmo',
  peito: 'Peito',
  botas: 'Botas',
  anel: 'Anel',
  talisma: 'Talismã',
};

const ROTULO_RECURSO: Record<string, string> = {
  ouro: 'Ouro',
  essencia: 'Essência',
  equipamento: 'Equipamento',
  todos: 'Tudo',
};

const CORES_RARIDADE: Record<string, string> = {
  comum: 'var(--texto-fraco)',
  raro: 'var(--arcano)',
  epico: 'var(--abismo)',
  lendario: 'var(--ouro)',
};

export type Aba = 'campeoes' | 'invocar' | 'equipar' | 'poder' | 'modos' | 'diario';

export interface Callbacks {
  aoSubirNivel: (indice: number) => void;
  aoSubirTudo: () => void;
  aoInvocar: (quantidade: number) => void;
  aoSubirEstrela: (id: string) => void;
  aoEscalar: (posicao: number, id: string) => void;
  aoSubirSlot: (papel: Papel, slot: Slot) => void;
  aoSubirLoadout: (papel: Papel) => void;
  aoComprarTalento: (id: TalentoId) => void;
  aoComprarReliquia: (id: ReliquiaId) => void;
  aoReconvocar: () => void;
  aoTentarAndar: () => void;
  aoTentarMasmorra: () => void;
  aoResgatarMarco: (indice: number) => void;
  aoResgatarConquista: (id: string) => void;
  aoResgatarLogin: () => void;
  aoDispararUltimate: (indice: number) => void;
}

const estrelas = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, ESTRELAS_MAXIMAS - n));

/**
 * Retrato de um campeão: o sprite, quando existe, ou o marcador de letra com a
 * cor da facção enquanto a arte não chegou.
 *
 * `espelhar` vira o sprite para o lado inimigo — é o que faz os dois lados se
 * encararem sem precisar de uma segunda arte.
 */
function retrato(id: string, faccao: string, nome: string, classe = '', espelhar = false): string {
  const sprite = spriteDe(id);
  if (sprite) {
    return `<img class="marca sprite${espelhar ? ' espelhado' : ''} ${classe}"
      src="${sprite}" alt="${nome}" draggable="false">`;
  }
  return `<div class="marca ${classe}" style="background:${CORES_FACCAO[faccao]}">${nome.charAt(0)}</div>`;
}

/**
 * Interface em DOM.
 *
 * Lê o estado e emite intenções; nunca altera a simulação diretamente. Só a aba
 * visível é redesenhada, e cada painel guarda uma assinatura do que mostrou —
 * redesenhar a 10 Hz sem necessidade custa bateria e derruba o foco no meio de
 * um clique.
 */
export class Interface {
  private readonly raiz: HTMLElement;
  private readonly callbacks: Callbacks;

  /** Nenhuma aba aberta significa arena limpa, sem folha por cima. */
  private aba: Aba | null = null;
  private papelAberto: Papel = 'guardiao';
  private escalando: number | null = null;
  private assinaturas = new Map<string, string>();

  private elMoedas!: HTMLElement;
  private elAbas!: HTMLElement;
  private elPainel!: HTMLElement;
  private elArena!: HTMLElement;
  private elCampo!: HTMLElement;
  private elTimeBarra!: HTMLElement;
  private elFolha!: HTMLElement;

  constructor(raiz: HTMLElement, callbacks: Callbacks) {
    this.raiz = raiz;
    this.callbacks = callbacks;
    this.montarEsqueleto();
  }

  private montarEsqueleto(): void {
    // A arena é a tela: fica sempre montada, no fundo, e a luta continua
    // rodando atrás de qualquer menu. Os menus sobem por baixo numa folha.
    this.raiz.innerHTML = `
      <div class="moedas"></div>
      <div class="arena">
        <div class="ceu"></div>
        <div class="chao"></div>
        <div class="bruma"></div>
        <div class="campo"></div>
        <div class="cabecalho-arena"></div>
      </div>
      <div class="time-barra"></div>
      <nav class="abas"></nav>
      <div class="folha" hidden>
        <button class="fechar-folha" data-fechar-folha aria-label="Fechar">▾</button>
        <div class="painel"></div>
      </div>
    `;

    this.elMoedas = this.raiz.querySelector('.moedas')!;
    this.elPainel = this.raiz.querySelector('.painel')!;
    this.elAbas = this.raiz.querySelector('.abas')!;
    this.elArena = this.raiz.querySelector('.arena')!;
    this.elCampo = this.raiz.querySelector('.campo')!;
    this.elTimeBarra = this.raiz.querySelector('.time-barra')!;
    this.elTimeBarra.addEventListener('click', (e) => this.tratarClique(e));
    this.elFolha = this.raiz.querySelector('.folha')!;

    this.elFolha.addEventListener('click', (e) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('[data-fechar-folha]') || alvo === this.elFolha) this.fecharFolha();
    });

    this.elAbas.innerHTML = (
      [
        ['campeoes', 'Campeões'],
        ['invocar', 'Invocar'],
        ['equipar', 'Equipar'],
        ['poder', 'Poder'],
        ['modos', 'Modos'],
        ['diario', 'Diário'],
      ] as const
    )
      .map(([id, rotulo]) => `<button data-aba="${id}">${rotulo}</button>`)
      .join('');

    // Delegação: um listener por região, não um por botão. Os painéis são
    // reconstruídos a cada mudança, e listeners individuais se perderiam.
    // Tocar na aba aberta fecha a folha e devolve a arena inteira ao jogador.
    this.elAbas.addEventListener('click', (e) => {
      const alvo = (e.target as HTMLElement).closest<HTMLElement>('[data-aba]');
      if (!alvo) return;
      const escolhida = alvo.dataset['aba'] as Aba;
      this.aba = this.aba === escolhida ? null : escolhida;
      this.escalando = null;
      this.assinaturas.clear();
      this.aoTrocarAba?.();
    });

    this.elPainel.addEventListener('click', (e) => this.tratarClique(e));
  }

  /** Ligado pelo main para forçar um redesenho imediato ao trocar de aba. */
  aoTrocarAba: (() => void) | null = null;

  /** Descarta as assinaturas para que o próximo desenho reconstrua tudo. */
  invalidar(): void {
    this.assinaturas.clear();
  }

  private tratarClique(evento: Event): void {
    const botao = (evento.target as HTMLElement).closest<HTMLElement>('button');
    if (!botao || botao.hasAttribute('disabled')) return;
    const d = botao.dataset;

    if (d['subirTudo'] !== undefined) return this.callbacks.aoSubirTudo();
    if (d['subir'] !== undefined) return this.callbacks.aoSubirNivel(Number(d['subir']));
    if (d['invocar'] !== undefined) return this.callbacks.aoInvocar(Number(d['invocar']));
    if (d['estrela'] !== undefined) return this.callbacks.aoSubirEstrela(d['estrela']);
    if (d['subirLoadout'] !== undefined) {
      return this.callbacks.aoSubirLoadout(d['subirLoadout'] as Papel);
    }
    if (d['slot'] !== undefined) {
      return this.callbacks.aoSubirSlot(this.papelAberto, d['slot'] as Slot);
    }
    if (d['talento'] !== undefined) {
      return this.callbacks.aoComprarTalento(d['talento'] as TalentoId);
    }
    if (d['reliquia'] !== undefined) {
      return this.callbacks.aoComprarReliquia(d['reliquia'] as ReliquiaId);
    }
    if (d['reconvocar'] !== undefined) return this.callbacks.aoReconvocar();
    if (d['andar'] !== undefined) return this.callbacks.aoTentarAndar();
    if (d['masmorra'] !== undefined) return this.callbacks.aoTentarMasmorra();
    if (d['marco'] !== undefined) return this.callbacks.aoResgatarMarco(Number(d['marco']));
    if (d['conquista'] !== undefined) return this.callbacks.aoResgatarConquista(d['conquista']);
    if (d['login'] !== undefined) return this.callbacks.aoResgatarLogin();
    if (d['ultimate'] !== undefined) {
      return this.callbacks.aoDispararUltimate(Number(d['ultimate']));
    }
    if (d['papel'] !== undefined) {
      this.papelAberto = d['papel'] as Papel;
      this.assinaturas.clear();
      return this.aoTrocarAba?.();
    }
    if (d['escalarPos'] !== undefined) {
      const pos = Number(d['escalarPos']);
      this.escalando = this.escalando === pos ? null : pos;
      this.assinaturas.clear();
      return this.aoTrocarAba?.();
    }
    if (d['escolher'] !== undefined && this.escalando !== null) {
      this.callbacks.aoEscalar(this.escalando, d['escolher']);
      this.escalando = null;
      this.assinaturas.clear();
      return this.aoTrocarAba?.();
    }
  }

  /** Redesenha só se a assinatura mudou. Devolve se de fato redesenhou. */
  private trocar(chave: string, assinatura: string, html: () => string, alvo: HTMLElement): void {
    if (this.assinaturas.get(chave) === assinatura) return;
    this.assinaturas.set(chave, assinatura);
    alvo.innerHTML = html();
  }

  fecharFolha(): void {
    this.aba = null;
    this.escalando = null;
    this.assinaturas.clear();
    this.aoTrocarAba?.();
  }

  atualizar(estado: GameState): void {
    this.desenharMoedas(estado);
    this.desenharAbas();

    // A arena e a barra de time são a tela. Continuam vivas atrás da folha,
    // porque a luta não para quando o jogador abre um menu.
    this.desenharArena(estado);
    this.desenharTimeBarra(estado);

    this.elFolha.hidden = this.aba === null;
    if (this.aba === null) return;

    switch (this.aba) {
      case 'campeoes':
        return this.desenharCampeoes(estado);
      case 'invocar':
        return this.desenharInvocar(estado);
      case 'equipar':
        return this.desenharEquipar(estado);
      case 'poder':
        return this.desenharPoder(estado);
      case 'modos':
        return this.desenharModos(estado);
      case 'diario':
        return this.desenharDiario(estado);
    }
  }

  // ----------------------------------------------------------------- diário

  private desenharDiario(estado: GameState): void {
    const tarefas = lerTarefas(estado);
    const marcos = lerMarcos(estado);
    const pontos = pontosDe(estado);
    const conquistas = lerConquistas(estado);
    const premio = premioDeHoje(estado);
    const podeLogin = podeResgatar(estado, this.agoraMs);

    const assinatura = [
      pontos,
      marcos.map((m) => (m.resgatado ? 1 : m.alcancado ? 2 : 0)).join(''),
      tarefas.map((t) => t.feito).join(','),
      `${estado.login.diasResgatados}${podeLogin ? 1 : 0}`,
      conquistas.map((c) => (c.resgatada ? 1 : c.completa ? 2 : 0)).join(''),
    ].join('|');

    this.trocar(
      'diario',
      assinatura,
      () => {
        const linhasTarefa = tarefas
          .map(
            (t) => `
            <div class="tarefa${t.completa ? ' feita' : ''}">
              <div class="info">
                <div class="nome">${t.nome}</div>
                <div class="detalhe">${t.feito} de ${t.meta} &middot; ${t.pontos} pontos</div>
              </div>
              <div class="barra"><i style="width:${((t.feito / t.meta) * 100).toFixed(0)}%"></i></div>
            </div>`,
          )
          .join('');

        const linhasMarco = marcos
          .map(
            (m) => `
            <button class="marco${m.resgatado ? ' resgatado' : ''}"
              data-marco="${m.indice}" ${m.alcancado && !m.resgatado ? '' : 'disabled'}>
              <span class="marco-pontos">${m.pontos}</span>
              <span class="custo">${m.gema} 💎${m.pergaminho > 0 ? ` · ${m.pergaminho} 📜` : ''}</span>
              <span class="marco-estado">${m.resgatado ? 'pego' : m.alcancado ? 'pegar' : '—'}</span>
            </button>`,
          )
          .join('');

        const prontas = conquistas.filter((c) => c.completa && !c.resgatada);
        const pendentes = conquistas.filter((c) => !c.completa).slice(0, 6);
        const listaConquistas = [...prontas, ...pendentes]
          .map(
            (c) => `
            <div class="carta${c.completa ? '' : ' bloqueada'}">
              <div class="marca ${c.completa ? 'insignia' : 'slot'}">${c.completa ? '✓' : '·'}</div>
              <div class="info">
                <div class="nome">${c.nome}</div>
                <div class="detalhe">${c.descricao} &middot; ${c.feito}/${c.meta}</div>
              </div>
              ${
                c.completa && !c.resgatada
                  ? `<button class="primario" data-conquista="${c.id}">
                       <span>Pegar</span><span class="custo">${c.gema} 💎</span></button>`
                  : `<span class="fraco">${c.gema} 💎</span>`
              }
            </div>`,
          )
          .join('');

        return `
          <div class="secao">
            <h3>Entrada diária <span class="dica">dia ${estado.login.diasResgatados} de 7</span></h3>
            ${
              premio
                ? `<div class="resumo"><span>Hoje: <strong>${premio.descricao}</strong></span></div>
                   <button class="primario" data-login ${podeLogin ? '' : 'disabled'}>
                     <span>${podeLogin ? 'Receber' : 'Já recebeu hoje'}</span></button>`
                : '<p class="nota">Calendário completo. Obrigado por ter ficado.</p>'
            }
          </div>

          <div class="secao">
            <h3>Missões de hoje <span class="dica">${pontos} de ${PONTOS_MAXIMOS} pontos</span></h3>
            <p class="nota">Você não precisa fazer tudo, só o bastante para o próximo baú.</p>
            <div class="marcos">${linhasMarco}</div>
            ${linhasTarefa}
          </div>

          <div class="secao">
            <h3>Conquistas
              <span class="dica">${conquistas.filter((c) => c.resgatada).length} de ${conquistas.length}</span>
            </h3>
            <div class="cartas">${listaConquistas}</div>
          </div>`;
      },
      this.elPainel,
    );
  }

  // ------------------------------------------------------------------ poder

  private desenharPoder(estado: GameState): void {
    const previa = preverReconvocacao(estado);
    const assinatura = [
      Math.floor(estado.moedas.ouro / 100),
      estado.insignias,
      TALENTOS_DISPONIVEIS.map((t) => estado.talentos[t.id]).join(','),
      RELIQUIAS_DISPONIVEIS.map((r) => estado.reliquias[r.id]).join(','),
      previa.disponivel ? previa.insignias : 'x',
    ].join('|');

    this.trocar(
      'poder',
      assinatura,
      () => {
        const talentos = TALENTOS_DISPONIVEIS.map((t) => {
          const nivel = estado.talentos[t.id];
          const custo = custoDoTalento(nivel);
          const pode = estado.moedas.ouro >= custo;
          return `
            <div class="campeao">
              <div class="marca slot">${t.nome.charAt(0)}</div>
              <div class="info">
                <div class="nome">${t.nome} <span class="fraco">nv ${nivel}</span></div>
                <div class="detalhe">${t.descricao}</div>
              </div>
              <button data-talento="${t.id}" ${pode ? '' : 'disabled'}>
                <span>Subir</span><span class="custo">${formatarNumero(custo)}</span>
              </button>
            </div>`;
        }).join('');

        const reliquias = RELIQUIAS_DISPONIVEIS.map((r) => {
          const nivel = estado.reliquias[r.id];
          const custo = custoDaReliquia(nivel);
          const pode = estado.insignias >= custo;
          return `
            <div class="campeao">
              <div class="marca insignia">${r.nome.charAt(0)}</div>
              <div class="info">
                <div class="nome">${r.nome} <span class="fraco">nv ${nivel}</span></div>
                <div class="detalhe">${r.descricao}</div>
              </div>
              <button data-reliquia="${r.id}" ${pode ? '' : 'disabled'}>
                <span>Subir</span><span class="custo insignia">${custo} ⬢</span>
              </button>
            </div>`;
        }).join('');

        return `
          <div class="secao">
            <h3>Reconvocação <span class="dica">${estado.reconvocacoes} até agora</span></h3>
            ${
              previa.disponivel
                ? `<div class="resumo">
                     <span>Ganha <strong>${previa.insignias} ⬢</strong></span>
                     <span>Volta ao <strong>stage ${previa.stageDeRetorno}</strong></span>
                   </div>
                   <p class="nota">Zera o stage, o Ouro, os níveis e os talentos.
                     <strong>Preserva</strong> a coleção inteira, as estrelas, os fragmentos,
                     as relíquias e as Insígnias. Reconvocar mais fundo paga mais.</p>
                   <button class="primario" data-reconvocar><span>Reconvocar</span></button>`
                : `<p class="nota">Destrava no stage ${PRESTIGIO.stageDestrava}.
                     Você está no ${estado.stageMaximo}.</p>`
            }
          </div>
          <div class="secao">
            <h3>Talentos <span class="dica">pagos em Ouro · zeram ao reconvocar</span></h3>
            ${talentos}
          </div>
          <div class="secao">
            <h3>Relíquias <span class="dica">${estado.insignias} ⬢ · sobrevivem ao reset</span></h3>
            <p class="nota">São elas que fazem a segunda corrida ser mais rápida que a primeira.</p>
            ${reliquias}
          </div>`;
      },
      this.elPainel,
    );
  }

  // ------------------------------------------------------------------ modos

  private desenharModos(estado: GameState): void {
    const tentativas = tentativasDisponiveis(estado, this.agoraMs);
    const dia = masmorraDoDia(new Date(this.agoraMs).getUTCDay());
    const assinatura = `${estado.torre.andar}|${estado.torre.maiorAndar}|${tentativas}|${dia.recurso}`;

    this.trocar(
      'modos',
      assinatura,
      () => `
        <div class="secao">
          <h3>Torre Infinita <span class="dica">andar ${estado.torre.andar}</span></h3>
          <p class="nota">Cresce mais rápido que a campanha, então é a parede opcional:
            travou num lado, empurre o outro. Tentativas ilimitadas, baú a cada 10 andares.</p>
          <div class="resumo">
            <span>Maior andar <strong>${estado.torre.maiorAndar}</strong></span>
            <span>Facção <strong>${NOMES_FACCAO[faccaoDoAndar(estado.torre.andar)]}</strong></span>
          </div>
          <button class="primario" data-andar><span>Tentar andar ${estado.torre.andar}</span></button>
        </div>
        <div class="secao">
          <h3>Masmorra Diária <span class="dica">${tentativas} de 3 hoje</span></h3>
          <p class="nota">Cada dia paga um recurso e traz uma facção fixa —
            é assim que o counter se aprende na prática.</p>
          <div class="resumo">
            <span>Hoje paga <strong>${ROTULO_RECURSO[dia.recurso]}</strong></span>
            <span>Facção <strong>${NOMES_FACCAO[dia.faccao]}</strong></span>
          </div>
          <button class="primario" data-masmorra ${tentativas > 0 ? '' : 'disabled'}>
            <span>${tentativas > 0 ? 'Entrar na masmorra' : 'Volte amanhã'}</span>
          </button>
        </div>`,
      this.elPainel,
    );
  }

  /** Relógio injetado pelo main, para a masmorra saber que dia é. */
  agoraMs = 0;

  /** Mostra o desfecho de uma tentativa de torre ou masmorra. */
  mostrarDesfecho(titulo: string, linhas: string[], aoFechar: () => void): void {
    const aviso = document.createElement('div');
    aviso.className = 'retorno';
    aviso.innerHTML = `
      <div class="cartao">
        <h2>${titulo}</h2>
        ${linhas.map((l) => `<p>${l}</p>`).join('')}
        <button class="primario" data-fechar><span>Continuar</span></button>
      </div>`;
    aviso.querySelector('[data-fechar]')?.addEventListener('click', () => {
      aviso.remove();
      aoFechar();
    });
    document.body.appendChild(aviso);
  }

  private desenharMoedas(estado: GameState): void {
    const m = estado.moedas;
    this.trocar(
      'moedas',
      `${Math.floor(m.ouro)}|${m.gema}|${m.pergaminho}|${estado.stageMaximo}`,
      () => `
        <div class="moeda"><span class="valor ouro">${formatarNumero(m.ouro)}</span><span class="rotulo">Ouro</span></div>
        <div class="moeda"><span class="valor gema">${formatarNumero(m.gema)}</span><span class="rotulo">Gemas</span></div>
        <div class="moeda"><span class="valor perg">${formatarNumero(m.pergaminho)}</span><span class="rotulo">Pergaminhos</span></div>
        <div class="moeda"><span class="valor">${estado.stageMaximo}</span><span class="rotulo">Stage máx.</span></div>
      `,
      this.elMoedas,
    );
  }

  private desenharAbas(): void {
    for (const b of this.elAbas.querySelectorAll<HTMLElement>('[data-aba]')) {
      b.classList.toggle('ativa', b.dataset['aba'] === this.aba);
    }
  }

  // ------------------------------------------------------------------ arena

  private desenharArena(estado: GameState): void {
    const cenario = cenarioDoStage(estado.stageAtual);
    const chefe = ehStageDeChefe(estado.stageAtual);

    // O cenário muda de capítulo em capítulo. É o que separa campanha de idle
    // genérico: passar um chefe muda o lugar onde se luta, e o jogador vê que
    // andou em vez de olhar sempre o mesmo fundo.
    this.trocar(
      'cenario',
      cenario.nome,
      () => '',
      this.elArena.querySelector('.ceu')!,
    );
    if (this.assinaturas.get('cenario-aplicado') !== cenario.nome) {
      this.assinaturas.set('cenario-aplicado', cenario.nome);

      // Com fundo pintado, ele substitui céu e chão inteiros: o horizonte passa
      // a ser o da imagem, e um gradiente por baixo só apareceria nas bordas.
      //
      // As propriedades vão por extenso, e não pelo atalho `background`: o
      // atalho zera `background-size` no estilo inline, que vence a folha de
      // estilo, e a imagem sairia no tamanho natural em vez de esticada.
      const fundo = fundoDe(cenario.id);
      const ceu = this.elArena.querySelector<HTMLElement>('.ceu')!;
      this.elArena.classList.toggle('pintada', fundo !== null);
      this.elArena.style.setProperty('--chao-de', `${cenario.chaoDe}%`);
      ceu.style.cssText = fundo
        ? `background-image:url(${fundo});background-size:100% 100%;background-repeat:no-repeat`
        : `background:${cenario.ceu}`;
      this.elArena.querySelector<HTMLElement>('.chao')!.style.background = fundo
        ? 'none'
        : cenario.chao;
      this.elArena.querySelector<HTMLElement>('.bruma')!.style.background = fundo
        ? 'none'
        : cenario.bruma;
    }

    this.trocar(
      'cabecalho-arena',
      `${estado.stageAtual}|${estado.ondaAtual}|${cenario.nome}`,
      () => `
        <div class="lugar">${cenario.nome}</div>
        <div class="stage-linha">
          <strong>Stage ${estado.stageAtual}</strong>
          <span>${chefe ? 'Guardião do Portal' : `Onda ${estado.ondaAtual} de ${ondasDoStage(estado.stageAtual)}`}</span>
          <span class="selo faccao-${estado.faccaoDoStage}">${NOMES_FACCAO[estado.faccaoDoStage]}</span>
        </div>`,
      this.elArena.querySelector('.cabecalho-arena')!,
    );

    const b = estado.batalha;
    if (!b) {
      this.elCampo.innerHTML = '';
      return;
    }

    this.elCampo.innerHTML = [
      ...this.posicionarLado(b.jogador, 'jogador'),
      ...this.posicionarLado(b.inimigos, 'inimigo'),
    ].join('');
  }

  /** Coloca um lado no campo, espelhando quando é o inimigo. */
  private posicionarLado(unidades: Combatente[], lado: 'jogador' | 'inimigo'): string[] {
    const posicoes =
      unidades.length === 1
        ? [posicaoDeChefe()]
        : posicionar(unidades.map((u) => u.linha));

    return unidades.map((c, i) => {
      const p = posicoes[i] ?? posicaoDeChefe();
      // `p.x` é medido sobre a metade do lado; metade da arena é 50% dela.
      const dentro = (p.x / 2).toFixed(2);
      const borda = lado === 'jogador' ? `left:${dentro}%` : `right:${dentro}%`;
      const morto = c.hp <= 0;
      const pronto = !morto && c.energia >= COMBATE.energiaUltimate;
      const vida = Math.max(0, Math.min(1, c.hp / c.atributos.hp));

      return `
        <div class="lutador ${lado}${morto ? ' morto' : ''}${pronto ? ' pronto' : ''}"
          style="${borda};top:${p.y}%;--escala:${p.escala}">
          ${retrato(c.id, c.faccao, c.nome, 'em-arena', lado === 'inimigo')}
          <div class="vida"><i style="width:${(vida * 100).toFixed(1)}%"></i></div>
        </div>`;
    });
  }

  /**
   * Barra do time: retrato, energia e nome de cada campeão.
   *
   * É também o botão da ultimate — quando a energia enche, o card acende e o
   * toque dispara. Toda a agência do jogador dentro da luta cabe aqui.
   */
  private desenharTimeBarra(estado: GameState): void {
    const time = timeDoJogador(estado);
    const emCampo = estado.batalha?.jogador ?? [];

    const assinatura = time
      .map((c, i) => {
        const lutador = emCampo[i];
        const energia = lutador ? Math.floor((lutador.energia / COMBATE.energiaUltimate) * 20) : 0;
        const vivo = lutador ? lutador.hp > 0 : true;
        return `${c.id}${c.nivel}${energia}${vivo ? 1 : 0}`;
      })
      .join('|');

    this.trocar(
      'time-barra',
      assinatura,
      () =>
        time
          .map((possuido, i) => {
            const def = buscarCampeao(possuido.id);
            const lutador = emCampo[i];
            const energia = lutador ? lutador.energia / COMBATE.energiaUltimate : 0;
            const morto = lutador ? lutador.hp <= 0 : false;
            const pronto = !morto && energia >= 1;

            return `
              <button class="card-time${morto ? ' morto' : ''}${pronto ? ' pronto' : ''}"
                data-ultimate="${i}" ${pronto ? '' : 'disabled'}>
                <span class="moldura faccao-${def.faccao}">
                  ${retrato(def.id, def.faccao, def.nome, 'em-card')}
                </span>
                <span class="energia-card"><i style="width:${(energia * 100).toFixed(0)}%"></i></span>
                <span class="card-nome">${def.nome}</span>
              </button>`;
          })
          .join(''),
      this.elTimeBarra,
    );
  }

  /**
   * Painel de níveis, agora dentro da folha de campeões.
   *
   * Saiu da tela de batalha porque a arena passou a ocupar a tela inteira: os
   * campeões precisam de espaço para serem vistos, que é o ponto do jogo.
   */
  private desenharPainelDeNivel(estado: GameState): void {
    const time = timeDoJogador(estado);
    const assinatura =
      time.map((c) => `${c.id}:${c.nivel}`).join(',') +
      '|' +
      time.map((c) => (estado.moedas.ouro >= custoDoProximoNivel(c.nivel) ? 1 : 0)).join('') +
      '|' +
      nivelMaximo(estado.stageMaximo);

    this.trocar(
      'timeBatalha',
      assinatura,
      () => {
        const teto = nivelMaximo(estado.stageMaximo);
        const podeAlgum = time.some(
          (c) => c.nivel < teto && estado.moedas.ouro >= custoDoProximoNivel(c.nivel),
        );
        const linhas = time
          .map((possuido, i) => {
            const def = buscarCampeao(possuido.id);
            const custo = custoDoProximoNivel(possuido.nivel);
            const noTeto = possuido.nivel >= teto;
            const pode = !noTeto && estado.moedas.ouro >= custo;
            return `
              <div class="campeao">
                ${retrato(def.id, def.faccao, def.nome)}
                <div class="info">
                  <div class="nome">${def.nome} <span class="fraco">nv ${possuido.nivel} / ${teto}</span></div>
                  <div class="detalhe">${
                    noTeto
                      ? 'No teto — avance na campanha para subir mais'
                      : `${NOMES_PAPEL[def.papel]} &middot; ${NOMES_FACCAO[def.faccao]}`
                  }</div>
                </div>
                <button data-subir="${i}" ${pode ? '' : 'disabled'}>
                  <span>Subir</span><span class="custo">${noTeto ? '—' : formatarNumero(custo)}</span>
                </button>
              </div>`;
          })
          .join('');

        return `${linhas}
          <div class="acoes">
            <button class="primario" data-subir-tudo ${podeAlgum ? '' : 'disabled'}>
              <span>Subir tudo que puder</span>
            </button>
          </div>`;
      },
      this.elPainel.querySelector('.niveis')!,
    );
  }

  // --------------------------------------------------------------- campeões

  private desenharCampeoes(estado: GameState): void {
    const colecao = lerColecao(estado);
    const ressonancia = nivelDeRessonancia(estado.colecao);
    const possuidos = colecao.filter((c) => c.possui).length;

    const assinatura =
      `${this.escalando}|${ressonancia}|` +
      colecao.map((c) => `${c.possui ? 1 : 0}${c.estrelas}${c.fragmentos}${c.noTime ? 1 : 0}`).join('');

    this.trocar(
      'colecao',
      assinatura,
      () => {
        const escalacao = estado.time
          .map((id, pos) => {
            const def = buscarCampeao(id);
            const ativo = this.escalando === pos;
            return `<button class="vaga${ativo ? ' ativa' : ''}" data-escalar-pos="${pos}">
              ${retrato(def.id, def.faccao, def.nome)}
              <span class="vaga-nome">${def.nome}</span>
              <span class="fraco">${NOMES_PAPEL[def.papel]}</span>
            </button>`;
          })
          .join('');

        const lista = colecao
          .map((c) => {
            const def = buscarCampeao(c.id);
            const custo = custoDaProximaEstrela(c.estrelas);
            const podeEstrela = c.possui && custo !== null && c.fragmentos >= custo;
            const selecionavel = c.possui && this.escalando !== null;

            return `
              <div class="carta${c.possui ? '' : ' bloqueada'}${c.noTime ? ' no-time' : ''}">
                ${retrato(def.id, def.faccao, def.nome)}
                <div class="info">
                  <div class="nome">${def.nome}
                    <span class="raridade" style="color:${CORES_RARIDADE[def.raridade]}">${def.raridade}</span>
                  </div>
                  <div class="detalhe">${NOMES_PAPEL[def.papel]} &middot; ${NOMES_FACCAO[def.faccao]}</div>
                  ${
                    c.possui
                      ? `<div class="detalhe"><span class="astros">${estrelas(c.estrelas)}</span>
                           nv ${c.nivel} &middot; ${c.fragmentos} frag.</div>`
                      : '<div class="detalhe">Ainda não invocado</div>'
                  }
                </div>
                ${
                  selecionavel
                    ? `<button class="primario" data-escolher="${c.id}"><span>Escalar</span></button>`
                    : c.possui && custo !== null
                      ? `<button data-estrela="${c.id}" ${podeEstrela ? '' : 'disabled'}>
                           <span>★</span><span class="custo">${c.fragmentos}/${custo}</span></button>`
                      : ''
                }
              </div>`;
          })
          .join('');

        return `
          <div class="secao">
            <h3>Time ${this.escalando !== null ? '<span class="dica">escolha um campeão abaixo</span>' : ''}</h3>
            <div class="escalacao">${escalacao}</div>
            <p class="nota">Ressonância: todo campeão fora do time entra automaticamente no
              nível <strong>${ressonancia}</strong>. Trocar de time não custa nada.</p>
          </div>
          <div class="secao"><div class="niveis"></div></div>
          <div class="secao">
            <h3>Coleção <span class="dica">${possuidos} de ${colecao.length}</span></h3>
            <div class="cartas">${lista}</div>
          </div>`;
      },
      this.elPainel,
    );

    this.desenharPainelDeNivel(estado);
  }

  // ---------------------------------------------------------------- invocar

  private desenharInvocar(estado: GameState): void {
    const pity = progressoDoPity(estado);
    const assinatura = `${estado.moedas.pergaminho}|${pity.paraLendario}|${pity.paraCarta}|${estado.gacha.cartasDeEscolha}`;

    this.trocar(
      'invocar',
      assinatura,
      () => {
        const pode = (n: number) => estado.moedas.pergaminho >= n;
        const pctLendario = (1 - pity.paraLendario / 60) * 100;
        const pctCarta = (1 - pity.paraCarta / 100) * 100;

        return `
          <div class="secao">
            <h3>Invocar</h3>
            <div class="pity">
              <div class="pity-linha">
                <span>Lendário garantido em <strong>${pity.paraLendario}</strong></span>
                <div class="barra grande"><i style="width:${pctLendario.toFixed(1)}%;background:var(--ouro)"></i></div>
              </div>
              <div class="pity-linha">
                <span>Carta de Escolha em <strong>${pity.paraCarta}</strong></span>
                <div class="barra grande"><i style="width:${pctCarta.toFixed(1)}%;background:var(--energia)"></i></div>
              </div>
            </div>
            <div class="acoes">
              <button data-invocar="1" ${pode(1) ? '' : 'disabled'}>
                <span>Invocar 1</span><span class="custo">1 pergaminho</span></button>
              <button class="primario" data-invocar="10" ${pode(10) ? '' : 'disabled'}>
                <span>Invocar 10</span><span class="custo">10 pergaminhos</span></button>
            </div>
            <p class="nota">Invocação de dez garante ao menos um Épico.
              Campeão repetido vira Fragmento dele mesmo — nenhum pull é perdido.</p>
          </div>
          <div class="secao">
            <h3>Probabilidades</h3>
            <table class="odds">
              <tr><td>Lendário</td><td>2,00%</td></tr>
              <tr><td>Épico</td><td>10,00%</td></tr>
              <tr><td>Raro</td><td>33,00%</td></tr>
              <tr><td>Comum</td><td>55,00%</td></tr>
            </table>
            <p class="nota">Taxas por invocação individual, antes das garantias acima.</p>
          </div>`;
      },
      this.elPainel,
    );
  }

  /** Mostra o que saiu numa invocação. Fica na tela até o jogador fechar. */
  mostrarPulls(pulls: PullResultado[], cartasGanhas: number, aoFechar: () => void): void {
    const aviso = document.createElement('div');
    aviso.className = 'retorno';
    aviso.innerHTML = `
      <div class="cartao largo">
        <h2>Invocação</h2>
        <div class="pulls">
          ${pulls
            .map((p) => {
              const def = buscarCampeao(p.id);
              return `<div class="pull" style="border-color:${CORES_RARIDADE[p.raridade]}">
                ${retrato(def.id, def.faccao, def.nome)}
                <div class="pull-nome">${def.nome}</div>
                <div class="pull-tag" style="color:${CORES_RARIDADE[p.raridade]}">
                  ${p.novo ? 'NOVO' : `+${p.fragmentos} frag.`}</div>
              </div>`;
            })
            .join('')}
        </div>
        ${cartasGanhas > 0 ? `<p class="destaque">+${cartasGanhas} Carta de Escolha</p>` : ''}
        <button class="primario" data-fechar><span>Continuar</span></button>
      </div>`;

    aviso.querySelector('[data-fechar]')?.addEventListener('click', () => {
      aviso.remove();
      aoFechar();
    });
    document.body.appendChild(aviso);
  }

  // ---------------------------------------------------------------- equipar

  private desenharEquipar(estado: GameState): void {
    const papel = this.papelAberto;
    const loadout = estado.equipamento[papel];
    const teto = nivelMaximoDeSlot(estado.stageMaximo);

    // A assinatura NÃO pode conter o ouro corrente: ele muda a cada quadro, o
    // painel seria reconstruído dez vezes por segundo, e um botão trocado entre
    // o apertar e o soltar não chega a gerar clique. O que importa é só se cada
    // botão cabe no bolso, e isso muda raramente.
    const cabeNoBolso = SLOTS.map((s) =>
      loadout[s] < teto && estado.moedas.ouro >= custoDoSlot(loadout[s]) ? 1 : 0,
    ).join('');
    const assinatura = `${papel}|${SLOTS.map((s) => loadout[s]).join(',')}|${teto}|${cabeNoBolso}`;

    this.trocar(
      'equipar',
      assinatura,
      () => {
        const abas = (Object.keys(NOMES_PAPEL) as Papel[])
          .map(
            (p) =>
              `<button class="chip${p === papel ? ' ativa' : ''}" data-papel="${p}">${NOMES_PAPEL[p]}</button>`,
          )
          .join('');

        const linhas = SLOTS.map((slot) => {
          const nivel = loadout[slot];
          const custo = custoDoSlot(nivel);
          const noTeto = nivel >= teto;
          const pode = !noTeto && estado.moedas.ouro >= custo;
          return `
            <div class="campeao">
              <div class="marca slot">${NOMES_SLOT[slot].charAt(0)}</div>
              <div class="info">
                <div class="nome">${NOMES_SLOT[slot]} <span class="fraco">nv ${nivel}</span></div>
                <div class="detalhe">${noTeto ? 'No limite do stage atual' : `+${(nivel * 2).toFixed(0)}% ATK e HP`}</div>
              </div>
              <button data-slot="${slot}" ${pode ? '' : 'disabled'}>
                <span>Subir</span><span class="custo">${noTeto ? '—' : formatarNumero(custo)}</span>
              </button>
            </div>`;
        }).join('');

        const podeAlgum = SLOTS.some(
          (s) => loadout[s] < teto && estado.moedas.ouro >= custoDoSlot(loadout[s]),
        );

        return `
          <div class="secao">
            <h3>Equipamento por classe</h3>
            <div class="chips">${abas}</div>
            <p class="nota">O kit pertence ao papel, não ao campeão. Qualquer
              ${NOMES_PAPEL[papel]} que entrar no time já usa este equipamento.</p>
            <div class="resumo">
              <span>Bônus atual <strong>+${(bonusDoLoadout(loadout) * 100).toFixed(0)}%</strong></span>
              <span>Conjunto <strong>tier ${tierDoLoadout(loadout)}</strong></span>
              <span>Teto <strong>nv ${teto}</strong></span>
            </div>
            ${linhas}
            <div class="acoes">
              <button class="primario" data-subir-loadout="${papel}" ${podeAlgum ? '' : 'disabled'}>
                <span>Melhorar o que puder</span>
              </button>
            </div>
          </div>`;
      },
      this.elPainel,
    );
  }

  // ---------------------------------------------------------------- retorno

  /** Tela de boas-vindas com o acúmulo offline. Só aparece se houve ganho. */
  mostrarRetorno(relatorio: RelatorioDeRetorno, aoFechar: () => void): void {
    if (relatorio.ouro <= 0) return;

    const aviso = document.createElement('div');
    aviso.className = 'retorno';
    aviso.innerHTML = `
      <div class="cartao">
        <h2>Enquanto você esteve fora</h2>
        <div class="ganho">${formatarNumero(relatorio.ouro)}</div>
        <p>de Ouro em ${formatarDuracao(relatorio.msCreditados)}${
          relatorio.msPerdidos > 0
            ? `.<br>O acúmulo encheu e ${formatarDuracao(relatorio.msPerdidos)} não renderam.`
            : '.'
        }</p>
        <button class="primario" data-fechar><span>Continuar</span></button>
      </div>`;

    aviso.querySelector('[data-fechar]')?.addEventListener('click', () => {
      aviso.remove();
      aoFechar();
    });
    document.body.appendChild(aviso);
  }
}
