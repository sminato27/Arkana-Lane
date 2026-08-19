// Abre o jogo no Firefox de verdade, tira prints e mede a geometria dos
// elementos. Existe porque o jsdom não calcula layout, e o defeito da aba de
// campeões é exatamente de layout.
import { firefox } from 'playwright';

const URL = process.argv[2] ?? 'http://localhost:5210/';
const SAIDA = process.argv[3] ?? 'tmp-prints';

const navegador = await firefox.launch();
const pagina = await navegador.newPage({ viewport: { width: 412, height: 892 } });

const erros = [];
pagina.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
pagina.on('console', (m) => {
  if (m.type() === 'error') erros.push(`console: ${m.text()}`);
});

await pagina.goto(URL, { waitUntil: 'networkidle' });
await pagina.waitForTimeout(1500);

// Fecha a tela de retorno do offline, se aparecer.
const fechar = pagina.locator('.retorno [data-fechar]');
if (await fechar.count()) await fechar.first().click();

async function medir(rotulo) {
  return pagina.evaluate((r) => {
    const caixa = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return {
        top: Math.round(b.top),
        bottom: Math.round(b.bottom),
        altura: Math.round(b.height),
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      };
    };

    const abas = document.querySelector('.abas');
    const caixaAbas = abas?.getBoundingClientRect();
    let sobreposto = null;
    if (caixaAbas) {
      const x = caixaAbas.left + caixaAbas.width / 2;
      const y = caixaAbas.top + caixaAbas.height / 2;
      const noPonto = document.elementFromPoint(x, y);
      sobreposto = {
        // Quem realmente recebe o clique no centro da barra de abas.
        recebeClique: noPonto ? `${noPonto.tagName}.${noPonto.className}` : 'nada',
        ehAba: !!noPonto?.closest('.abas'),
      };
    }

    return {
      rotulo: r,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      app: caixa('#app'),
      painel: caixa('.painel'),
      abas: caixa('.abas'),
      moedas: caixa('.moedas'),
      cartas: document.querySelectorAll('.carta').length,
      sobreposto,
    };
  }, rotulo);
}

const relatorio = [];
relatorio.push(await medir('batalha'));
await pagina.screenshot({ path: `${SAIDA}/01-batalha.png` });

await pagina.click('[data-aba="campeoes"]');
await pagina.waitForTimeout(600);
relatorio.push(await medir('campeoes'));
await pagina.screenshot({ path: `${SAIDA}/02-campeoes.png` });

// Tenta voltar para a batalha clicando na aba: é o que o jogador não consegue.
let voltou = false;
try {
  await pagina.click('[data-aba="batalha"]', { timeout: 3000 });
  await pagina.waitForTimeout(400);
  voltou = (await pagina.locator('.arena').count()) > 0;
} catch (e) {
  relatorio.push({ rotulo: 'falha ao clicar na aba batalha', erro: String(e).slice(0, 200) });
}
relatorio.push({ rotulo: 'conseguiu voltar para batalha', voltou });

console.log(JSON.stringify({ relatorio, erros }, null, 2));
await navegador.close();
