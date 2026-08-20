import './ui/estilo.css';
import './ui/arena.css';
import './ui/sprites.css';
import './ui/tela.css';
import { Jogo } from './app/Jogo.ts';
import { LocalStorage } from './app/services/Storage.ts';
import { Interface } from './ui/Interface.ts';
import { subirEstrela, subirNivel, subirTudoQuePuder, escalar } from './core/systems/acoes.ts';
import { invocar } from './core/systems/gacha.ts';
import { subirLoadoutQuePuder, subirSlot } from './core/systems/equipamento.ts';
import { criarRng } from './core/sim/rng.ts';
import { dispararUltimateManual } from './core/systems/combate.ts';
import { comprarReliquia, comprarTalento } from './core/systems/talentos.ts';
import { reconvocar } from './core/systems/prestigio.ts';
import { tentarAndar, tentarMasmorra } from './core/systems/modos.ts';
import { formatarNumero } from './core/economy/formato.ts';
import { resgatarMarco, sincronizarDia } from './core/systems/diario.ts';
import { resgatarConquista } from './core/systems/conquistas.ts';
import { resgatarLogin } from './core/systems/login.ts';
import { buscarCampeao } from './core/data/campeoes.ts';

const raiz = document.querySelector<HTMLDivElement>('#app');
if (!raiz) throw new Error('Elemento #app não encontrado no documento.');

// A interface nasce antes do jogo, porque o jogo precisa avisá-la a cada passo,
// e a interface precisa consultar o jogo quando o jogador clica. Este suporte
// quebra o laço: os cliques só acontecem depois que o jogo já foi carregado.
const suporte: { jogo: Jogo | null } = { jogo: null };
const estadoAgora = () => suporte.jogo!.estadoAtual();
const redesenhar = () => ui.atualizar(estadoAgora());

const ui = new Interface(raiz, {
  aoSubirNivel: (indice) => {
    subirNivel(estadoAgora(), indice);
    redesenhar();
  },
  aoSubirTudo: () => {
    subirTudoQuePuder(estadoAgora());
    redesenhar();
  },
  aoSubirEstrela: (id) => {
    subirEstrela(estadoAgora(), id);
    redesenhar();
  },
  aoEscalar: (posicao, id) => {
    escalar(estadoAgora(), posicao, id);
    redesenhar();
  },
  aoSubirSlot: (papel, slot) => {
    subirSlot(estadoAgora(), papel, slot);
    redesenhar();
  },
  aoSubirLoadout: (papel) => {
    subirLoadoutQuePuder(estadoAgora(), papel);
    redesenhar();
  },
  aoComprarTalento: (id) => {
    comprarTalento(estadoAgora(), id);
    redesenhar();
  },
  aoComprarReliquia: (id) => {
    comprarReliquia(estadoAgora(), id);
    redesenhar();
  },
  aoReconvocar: () => {
    const r = reconvocar(estadoAgora());
    if (!r.ok) return;
    ui.mostrarDesfecho(
      'Reconvocado',
      [
        `Você ganhou <strong>${r.insigniasGanhas} ⬢</strong> em Insígnias.`,
        `A campanha recomeça no stage ${r.stageDeRetorno}. Sua coleção continua intacta.`,
      ],
      redesenhar,
    );
    void suporte.jogo!.salvar();
    redesenhar();
  },
  aoTentarAndar: () => {
    const r = tentarAndar(estadoAgora());
    if (!r.ok) return;
    ui.mostrarDesfecho(
      r.venceu ? `Andar ${r.andar} vencido` : `Andar ${r.andar} resistiu`,
      r.venceu
        ? [`+${r.gemas} Gemas${r.pergaminhos > 0 ? ` e +${r.pergaminhos} Pergaminho` : ''}.`]
        : ['Fortaleça o time e tente de novo — a torre não cobra tentativa.'],
      redesenhar,
    );
    redesenhar();
  },
  aoTentarMasmorra: () => {
    const r = tentarMasmorra(estadoAgora(), Date.now());
    if (!r.ok) return;
    ui.mostrarDesfecho(
      r.venceu ? 'Masmorra concluída' : 'Masmorra resistiu',
      r.venceu
        ? [
            `+${formatarNumero(r.ouro)} de Ouro e +${formatarNumero(r.essencia)} de Essência.`,
            `Restam ${r.restantes} tentativas hoje.`,
          ]
        : [`Restam ${r.restantes} tentativas hoje.`],
      redesenhar,
    );
    void suporte.jogo!.salvar();
    redesenhar();
  },
  aoResgatarMarco: (indice) => {
    resgatarMarco(estadoAgora(), indice);
    void suporte.jogo!.salvar();
    redesenhar();
  },
  aoResgatarConquista: (id) => {
    resgatarConquista(estadoAgora(), id);
    void suporte.jogo!.salvar();
    redesenhar();
  },
  aoResgatarLogin: () => {
    const r = resgatarLogin(estadoAgora(), Date.now());
    if (!r.ok) return;

    const linhas = [`Você recebeu <strong>${r.premio.descricao}</strong>.`];
    if (r.campeaoGanho) {
      linhas.push(`<strong>${buscarCampeao(r.campeaoGanho).nome}</strong> entrou na sua coleção.`);
    }
    ui.mostrarDesfecho(`Dia ${r.premio.dia}`, linhas, redesenhar);
    void suporte.jogo!.salvar();
    redesenhar();
  },
  aoDispararUltimate: (indice) => {
    const batalha = estadoAgora().batalha;
    if (batalha) dispararUltimateManual(batalha, indice);
    redesenhar();
  },
  aoInvocar: (quantidade) => {
    const estado = estadoAgora();
    // O gerador é semeado pelo estado do save, então a sequência de invocações
    // é reproduzível e a semente avança junto com o progresso.
    const rng = criarRng(estado.semente + estado.estatisticas.invocacoes);
    const resultado = invocar(estado, rng, quantidade);
    if (!resultado.ok) return;

    ui.mostrarPulls(resultado.invocacao.pulls, resultado.invocacao.cartasGanhas, redesenhar);
    void suporte.jogo!.salvar();
    redesenhar();
  },
});

ui.aoTrocarAba = redesenhar;

const jogo = await Jogo.carregar({
  storage: new LocalStorage(),
  aoAtualizar: (estado) => {
    const agora = Date.now();
    ui.agoraMs = agora;
    // Virou o dia: as missões e as tentativas de masmorra recomeçam.
    if (sincronizarDia(estado, agora)) ui.invalidar();
    ui.atualizar(estado);
  },
});
suporte.jogo = jogo;

ui.agoraMs = Date.now();
redesenhar();
ui.mostrarRetorno(jogo.processarRetorno(), redesenhar);
jogo.iniciar();

// Sair da aba para o loop e credita o tempo fora ao voltar. Sem isso o jogo
// continuaria simulando em segundo plano, gastando bateria para chegar ao mesmo
// resultado que o cálculo offline entrega de uma vez.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    jogo.parar();
    void jogo.salvar();
  } else {
    ui.mostrarRetorno(jogo.processarRetorno(), redesenhar);
    jogo.iniciar();
  }
});

window.addEventListener('pagehide', () => {
  jogo.parar();
  void jogo.salvar();
});
