// Sobe o servidor, percorre as abas num Firefox de verdade e falha se o layout
// quebrar. Roda separado do vitest porque precisa de servidor e de navegador.
//
// Existe por um motivo concreto: o defeito que travou a aba de campeões por
// duas rodadas era de layout, e o jsdom não calcula layout. Nenhum teste de
// unidade conseguiria pegá-lo.
import { spawn } from 'node:child_process';
import { setTimeout as esperar } from 'node:timers/promises';

const PORTA = 5299;
const URL = `http://localhost:${PORTA}/`;

const servidor = spawn('npx', ['vite', '--port', String(PORTA), '--strictPort'], {
  stdio: 'ignore',
  shell: true,
});

async function esperarServidor(tentativas = 40) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return true;
    } catch {
      // ainda subindo
    }
    await esperar(500);
  }
  return false;
}

let codigo = 1;
try {
  if (!(await esperarServidor())) {
    console.error('O servidor não subiu a tempo.');
  } else {
    const { execSync } = await import('node:child_process');
    execSync(`node scripts/percorrer.mjs ${URL} tmp-prints`, { stdio: 'inherit' });
    codigo = 0;
  }
} catch {
  codigo = 1;
} finally {
  servidor.kill();
}

process.exit(codigo);
