import './ui/estilo.css';
import { Jogo } from './app/Jogo.ts';
import { LocalStorage } from './app/services/Storage.ts';
import { Interface } from './ui/Interface.ts';
import { subirNivel, subirTudoQuePuder } from './core/systems/acoes.ts';

const raiz = document.querySelector<HTMLDivElement>('#app');
if (!raiz) throw new Error('Elemento #app não encontrado no documento.');

const jogo = await Jogo.carregar({ storage: new LocalStorage() });

const ui = new Interface(raiz, {
  aoSubirNivel: (indice) => {
    subirNivel(jogo.estadoAtual(), indice);
    ui.atualizar(jogo.estadoAtual());
  },
  aoSubirTudo: () => {
    subirTudoQuePuder(jogo.estadoAtual());
    ui.atualizar(jogo.estadoAtual());
  },
});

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
