import './ui/estilo.css';
import { Jogo } from './app/Jogo.ts';
import { LocalStorage } from './app/services/Storage.ts';
import { Interface } from './ui/Interface.ts';
import { subirNivel, subirTudoQuePuder } from './core/systems/acoes.ts';

const raiz = document.querySelector<HTMLDivElement>('#app');
if (!raiz) throw new Error('Elemento #app não encontrado no documento.');

// A interface nasce antes do jogo, porque o jogo precisa avisá-la a cada passo,
// e a interface precisa consultar o jogo quando o jogador clica. Este suporte
// quebra o laço: os cliques só acontecem depois que o jogo já foi carregado.
const suporte: { jogo: Jogo | null } = { jogo: null };
const estadoAgora = () => suporte.jogo!.estadoAtual();

const ui = new Interface(raiz, {
  aoSubirNivel: (indice) => {
    subirNivel(estadoAgora(), indice);
    ui.atualizar(estadoAgora());
  },
  aoSubirTudo: () => {
    subirTudoQuePuder(estadoAgora());
    ui.atualizar(estadoAgora());
  },
});

const jogo = await Jogo.carregar({
  storage: new LocalStorage(),
  aoAtualizar: (estado) => ui.atualizar(estado),
});
suporte.jogo = jogo;

ui.atualizar(jogo.estadoAtual());
ui.mostrarRetorno(jogo.processarRetorno(), () => ui.atualizar(jogo.estadoAtual()));
jogo.iniciar();

// Sair da aba para o loop e credita o tempo fora ao voltar. Sem isso o jogo
// continuaria simulando em segundo plano, gastando bateria para chegar ao mesmo
// resultado que o cálculo offline entrega de uma vez.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    jogo.parar();
    void jogo.salvar();
  } else {
    ui.mostrarRetorno(jogo.processarRetorno(), () => ui.atualizar(jogo.estadoAtual()));
    jogo.iniciar();
  }
});

window.addEventListener('pagehide', () => {
  jogo.parar();
  void jogo.salvar();
});
