/**
 * Raiz de composicao.
 *
 * Na Fase 1 este arquivo passa a montar o GameLoop, os servicos de plataforma e
 * as cenas. Por enquanto ele so prova que a simulacao pura roda tambem no
 * navegador, sem nenhuma dependencia de render -- exatamente o mesmo codigo que
 * os testes exercitam no Node.
 */
import { poderDoStage, ouroPorMinuto } from './core/systems/progression.ts';
import { calcularGanhoOffline } from './core/systems/income.ts';

const HORA = 60 * 60 * 1000;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Elemento #app nao encontrado no documento.');

const coletaDeDozeHoras = calcularGanhoOffline(12 * HORA, 25, {
  upgradesDeTaxa: 0,
  temAssinatura: false,
});

app.innerHTML = `
  <div>
    <h1 style="margin:0 0 8px;font-size:2rem;letter-spacing:-.02em">Arkana Lane</h1>
    <p style="margin:0 0 28px;color:#8b93a8">Fase 0 &mdash; simulacao pura no ar.</p>
    <dl style="display:grid;grid-template-columns:auto auto;gap:8px 20px;
               font-family:ui-monospace,monospace;font-size:14px;margin:0;text-align:left">
      <dt style="color:#8b93a8">Poder no stage 25</dt>
      <dd style="margin:0">${poderDoStage(25).toFixed(0)}</dd>
      <dt style="color:#8b93a8">Ouro por minuto</dt>
      <dd style="margin:0">${ouroPorMinuto(25).toFixed(1)}</dd>
      <dt style="color:#8b93a8">Coleta de 12 h</dt>
      <dd style="margin:0">${coletaDeDozeHoras.ouro.toFixed(0)} de ouro</dd>
    </dl>
  </div>
`;
