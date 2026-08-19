import { firefox } from 'playwright';

const navegador = await firefox.launch();
const pagina = await navegador.newPage({ viewport: { width: 412, height: 892 } });
await pagina.goto(process.argv[2] ?? 'http://localhost:5210/', { waitUntil: 'networkidle' });
await pagina.waitForTimeout(1200);

const fechar = pagina.locator('.retorno [data-fechar]');
if (await fechar.count()) await fechar.first().click();
await pagina.click('[data-aba="campeoes"]', { force: true });
await pagina.waitForTimeout(500);

const dados = await pagina.evaluate(() => {
  const props = [
    'display',
    'height',
    'minHeight',
    'maxHeight',
    'overflowY',
    'gridTemplateRows',
    'flexShrink',
    'flexBasis',
    'alignSelf',
    'position',
    'zIndex',
  ];
  const ler = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return Object.fromEntries(props.map((p) => [p, cs[p]]));
  };
  return {
    html: ler('html'),
    body: ler('body'),
    app: ler('#app'),
    painel: ler('.painel'),
    abas: ler('.abas'),
    primeiraSecao: ler('.painel > .secao'),
  };
});

console.log(JSON.stringify(dados, null, 2));
await navegador.close();
