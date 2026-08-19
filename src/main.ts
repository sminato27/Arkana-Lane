import './ui/estilo.css';
import { Jogo } from './app/Jogo.ts';
import { LocalStorage } from './app/services/Storage.ts';
import { Interface } from './ui/Interface.ts';
import { subirEstrela, subirNivel, subirTudoQuePuder, escalar } from './core/systems/acoes.ts';
import { invocar } from './core/systems/gacha.ts';
import { subirLoadoutQuePuder, subirSlot } from './core/systems/equipamento.ts';
import { criarRng } from './core/sim/rng.ts';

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
  aoAtualizar: (estado) => ui.atualizar(estado),
});
suporte.jogo = jogo;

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
