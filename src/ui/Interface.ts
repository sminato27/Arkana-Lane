import { formatarDuracao, formatarNumero } from '../core/economy/formato.ts';
import { custoDoProximoNivel } from '../core/systems/campeoes.ts';
import { ehStageDeChefe } from '../core/systems/progression.ts';
import { ondasDoStage } from '../core/sim/tick.ts';
import { buscarCampeao } from '../core/data/campeoes.ts';
import { COMBATE } from '../core/sim/balance.ts';
import type { GameState } from '../core/sim/GameState.ts';
import type { RelatorioDeRetorno } from '../core/sim/offline.ts';
import type { Combatente } from '../core/domain/tipos.ts';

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

const NOMES_PAPEL: Record<string, string> = {
  guardiao: 'Guardião',
  cacador: 'Caçador',
  arcanista: 'Arcanista',
  atirador: 'Franco-atirador',
  sentinela: 'Sentinela',
};

export interface Callbacks {
  aoSubirNivel: (indice: number) => void;
  aoSubirTudo: () => void;
}

/**
 * Interface em DOM.
 *
 * Ela lê o estado e emite intenções; nunca altera a simulação diretamente. A
 * arena também é DOM por enquanto — com arte placeholder não há o que uma
 * engine de render resolveria, e a camada está isolada para a troca por Pixi
 * quando a arte real chegar.
 */
export class Interface {
  private readonly raiz: HTMLElement;
  private readonly callbacks: Callbacks;

  private elMoedas!: HTMLElement;
  private elStage!: HTMLElement;
  private elArena!: HTMLElement;
  private elCampeoes!: HTMLElement;
  private assinaturaCampeoes = "";

  constructor(raiz: HTMLElement, callbacks: Callbacks) {
    this.raiz = raiz;
    this.callbacks = callbacks;
    this.montarEsqueleto();
  }

  private montarEsqueleto(): void {
    this.raiz.innerHTML = `
      <div class="moedas"></div>
      <div class="stage"></div>
      <div class="arena">
        <div class="lado inimigo"></div>
        <div class="divisor"><span>ARKANA LANE</span></div>
        <div class="lado jogador"></div>
      </div>
      <div class="campeoes"></div>
    `;

    this.elMoedas = this.raiz.querySelector('.moedas')!;
    this.elStage = this.raiz.querySelector('.stage')!;
    this.elArena = this.raiz.querySelector('.arena')!;
    this.elCampeoes = this.raiz.querySelector('.campeoes')!;

    // Delegação: um listener só, preso ao contêiner. O painel é redesenhado a
    // cada mudança de estado, e reanexar listeners por botão a 10 Hz custaria
    // caro e ainda deixaria cliques se perderem entre um quadro e outro.
    this.elCampeoes.addEventListener('click', (evento) => {
      const alvo = (evento.target as HTMLElement).closest<HTMLElement>('button');
      if (!alvo || alvo.hasAttribute('disabled')) return;

      if (alvo.dataset['subirTudo'] !== undefined) this.callbacks.aoSubirTudo();
      else if (alvo.dataset['subir'] !== undefined) {
        this.callbacks.aoSubirNivel(Number(alvo.dataset['subir']));
      }
    });
  }

  atualizar(estado: GameState): void {
    this.desenharMoedas(estado);
    this.desenharStage(estado);
    this.desenharArena(estado);
    this.desenharCampeoes(estado);
  }

  private desenharMoedas(estado: GameState): void {
    this.elMoedas.innerHTML = `
      <div class="moeda">
        <span class="valor">${formatarNumero(estado.moedas.ouro)}</span>
        <span class="rotulo">Ouro</span>
      </div>
      <div class="moeda">
        <span class="valor">${estado.stageMaximo}</span>
        <span class="rotulo">Stage máximo</span>
      </div>
      <div class="moeda">
        <span class="valor">${formatarDuracao(estado.estatisticas.msJogados)}</span>
        <span class="rotulo">Tempo jogado</span>
      </div>
    `;
  }

  private desenharStage(estado: GameState): void {
    const chefe = ehStageDeChefe(estado.stageAtual);
    const total = ondasDoStage(estado.stageAtual);
    const faccao = estado.faccaoDoStage;

    this.elStage.innerHTML = `
      <div>
        <div class="titulo">Stage ${estado.stageAtual}</div>
        <div class="sub">${chefe ? 'Guardião do Portal' : `Onda ${estado.ondaAtual} de ${total}`}
          &middot; ${estado.estatisticas.batalhasVencidas} vitórias</div>
      </div>
      <div style="display:flex;gap:6px">
        ${chefe ? '<span class="selo chefe">Chefe</span>' : ''}
        <span class="selo faccao-${faccao}">${NOMES_FACCAO[faccao]}</span>
      </div>
    `;
  }

  private desenharArena(estado: GameState): void {
    const inimigos = this.elArena.querySelector<HTMLElement>('.lado.inimigo')!;
    const jogador = this.elArena.querySelector<HTMLElement>('.lado.jogador')!;

    if (!estado.batalha) {
      inimigos.innerHTML = '';
      jogador.innerHTML = '';
      return;
    }

    inimigos.innerHTML = estado.batalha.inimigos.map((c) => this.unidade(c)).join('');
    jogador.innerHTML = estado.batalha.jogador.map((c) => this.unidade(c)).join('');
  }

  private unidade(c: Combatente): string {
    const vida = Math.max(0, Math.min(1, c.hp / c.atributos.hp));
    const energia = c.energia / COMBATE.energiaUltimate;
    const morto = c.hp <= 0;
    const pronto = !morto && c.energia >= COMBATE.energiaUltimate;

    return `
      <div class="unidade${morto ? ' morto' : ''}${pronto ? ' pronto' : ''}">
        <div class="marca" style="background:${CORES_FACCAO[c.faccao]}">${c.nome.charAt(0)}</div>
        <div class="nome">${c.nome}</div>
        <div class="barra"><i style="width:${(vida * 100).toFixed(1)}%"></i></div>
        <div class="barra energia"><i style="width:${(energia * 100).toFixed(1)}%"></i></div>
      </div>
    `;
  }

  private desenharCampeoes(estado: GameState): void {
    const podeAlgum = estado.time.some(
      (c) => estado.moedas.ouro >= custoDoProximoNivel(c.nivel),
    );

    // O painel só muda quando um nível sobe ou quando um botão passa a caber no
    // bolso. Redesenhar a 10 Hz sem necessidade custa bateria e ainda derruba o
    // foco do teclado no meio de um clique.
    const assinatura =
      estado.time.map((c) => c.nivel).join(',') +
      '|' +
      estado.time.map((c) => (estado.moedas.ouro >= custoDoProximoNivel(c.nivel) ? 1 : 0)).join('');

    if (assinatura === this.assinaturaCampeoes) return;
    this.assinaturaCampeoes = assinatura;

    const linhas = estado.time
      .map((possuido, i) => {
        const def = buscarCampeao(possuido.id);
        const custo = custoDoProximoNivel(possuido.nivel);
        const pode = estado.moedas.ouro >= custo;

        return `
          <div class="campeao">
            <div class="marca" style="background:${CORES_FACCAO[def.faccao]}">${def.nome.charAt(0)}</div>
            <div class="info">
              <div class="nome">${def.nome} <span style="color:var(--texto-fraco);font-weight:400">nv ${possuido.nivel}</span></div>
              <div class="detalhe">${NOMES_PAPEL[def.papel]} &middot; ${NOMES_FACCAO[def.faccao]}</div>
            </div>
            <button data-subir="${i}" ${pode ? '' : 'disabled'}>
              <span>Subir</span>
              <span class="custo">${formatarNumero(custo)}</span>
            </button>
          </div>
        `;
      })
      .join('');

    this.elCampeoes.innerHTML = `
      ${linhas}
      <div class="acoes">
        <button class="primario" data-subir-tudo ${podeAlgum ? '' : 'disabled'}>
          <span>Subir tudo que puder</span>
        </button>
      </div>
    `;
  }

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
      </div>
    `;

    aviso.querySelector('[data-fechar]')?.addEventListener('click', () => {
      aviso.remove();
      aoFechar();
    });

    document.body.appendChild(aviso);
  }
}

