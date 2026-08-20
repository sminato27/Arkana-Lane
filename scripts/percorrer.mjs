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

console.log(JSON.stringify({ relatorio, voltou, erros }, null, 2));
await navegador.close();

const falhou = relatorio.some((r) => !r.todosClicaveis || !r.barraVisivel) || !voltou;
process.exit(falhou ? 1 : 0);
