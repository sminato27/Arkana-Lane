// Percorre as seis abas num Firefox de verdade, tira print de cada uma e
// verifica que a barra de abas continua clicável em todas — que é o defeito que
// o jsdom não consegue pegar, por não calcular layout.
import { firefox } from 'playwright';

const URL = process.argv[2] ?? 'http://localhost:5210/';
const SAIDA = process.argv[3] ?? 'tmp-prints';
const ABAS = ['campeoes', 'invocar', 'equipar', 'poder', 'modos', 'diario'];

const navegador = await firefox.launch();
const pagina = await navegador.newPage({ viewport: { width: 412, height: 892 } });

const erros = [];
pagina.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
pagina.on('console', (m) => {
  if (m.type() === 'error') erros.push(`console: ${m.text()}`);
});

await pagina.goto(URL, { waitUntil: 'networkidle' });

// Adianta o jogo para que as abas tenham conteúdo de verdade.
await pagina.evaluate(() => {
  localStorage.clear();
});
await pagina.reload({ waitUntil: 'networkidle' });
await pagina.waitForTimeout(4000);

const fechar = pagina.locator('.retorno [data-fechar]');
if (await fechar.count()) await fechar.first().click();

const relatorio = [];

for (const aba of ABAS) {
  await pagina.click(`[data-aba="${aba}"]`);
  await pagina.waitForTimeout(700);
  await pagina.screenshot({ path: `${SAIDA}/aba-${aba}.png` });

  const medida = await pagina.evaluate(() => {
    const barra = document.querySelector('.abas');
    const painel = document.querySelector('.painel');
    const b = barra.getBoundingClientRect();

    // Cada botão da barra precisa receber o próprio clique, não outra coisa.
    const botoes = [...barra.querySelectorAll('button')].map((btn) => {
      const r = btn.getBoundingClientRect();
      const alvo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { aba: btn.dataset.aba, clicavel: alvo === btn || btn.contains(alvo) };
    });

    return {
      barraVisivel: b.bottom <= window.innerHeight && b.top >= 0,
      painelRola: painel.scrollHeight > painel.clientHeight,
      painelCabe: painel.clientHeight <= window.innerHeight,
      todosClicaveis: botoes.every((x) => x.clicavel),
      naoClicaveis: botoes.filter((x) => !x.clicavel).map((x) => x.aba),
      alturaPainel: painel.clientHeight,
    };
  });

  relatorio.push({ aba, ...medida });
}

// Tocar na aba aberta fecha a folha: a arena precisa voltar inteira, com os
// lutadores em campo. É o caminho de volta que o jogador usa o tempo todo.
await pagina.click(`[data-aba="${ABAS[ABAS.length - 1]}"]`);
await pagina.waitForTimeout(400);
const voltou =
  (await pagina.locator('.folha[hidden]').count()) > 0 &&
  (await pagina.locator('.campo .lutador').count()) >= 5;
await pagina.screenshot({ path: `${SAIDA}/arena-limpa.png` });

// Nenhum lutador pode vazar pelas bordas da arena nem cruzar a linha do meio
// para o lado do adversário. Só medindo o retângulo renderizado dá para saber:
// as posições são porcentagens, e uma porcentagem sempre "cabe" no papel.
const arena = await pagina.evaluate(() => {
  const caixa = document.querySelector('.arena').getBoundingClientRect();
  const meio = caixa.left + caixa.width / 2;
  const folga = 1;
  // A linha de frente encosta na do adversário de propósito. O que não pode é
  // atravessar o campo: meia largura de sprite é o limite do encontro.
  const encontro = caixa.width * 0.16;

  const lutadores = [...document.querySelectorAll('.campo .lutador')].map((el) => {
    const r = el.getBoundingClientRect();
    const meuLado = el.classList.contains('inimigo') ? 'inimigo' : 'jogador';
    return {
      lado: meuLado,
      vazaLateral: r.left < caixa.left - folga || r.right > caixa.right + folga,
      vazaVertical: r.top < caixa.top - folga || r.bottom > caixa.bottom + folga,
      invadeMeio:
        meuLado === 'jogador' ? r.right > meio + encontro : r.left < meio - encontro,
      largura: Math.round(r.width),
    };
  });

  return {
    total: lutadores.length,
    vazando: lutadores.filter((l) => l.vazaLateral || l.vazaVertical).length,
    invadindo: lutadores.filter((l) => l.invadeMeio).length,
    // Os dois lados precisam ser simétricos: mesma quantidade em campo.
    porLado: {
      jogador: lutadores.filter((l) => l.lado === 'jogador').length,
      inimigo: lutadores.filter((l) => l.lado === 'inimigo').length,
    },
    larguras: [...new Set(lutadores.map((l) => l.largura))].sort((a, b) => a - b),
  };
});

console.log(JSON.stringify({ relatorio, voltou, arena, erros }, null, 2));
await navegador.close();

const falhou =
  relatorio.some((r) => !r.todosClicaveis || !r.barraVisivel) ||
  !voltou ||
  arena.vazando > 0 ||
  arena.invadindo > 0;
process.exit(falhou ? 1 : 0);
