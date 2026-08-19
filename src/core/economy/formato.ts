const SUFIXOS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/**
 * Formata número grande para leitura rápida.
 *
 * Num idle o jogador vê esses números o tempo todo e precisa comparar dois de
 * relance, não lê-los com precisão. Três dígitos significativos e um sufixo
 * bastam, e mais que isso atrapalha.
 */
export function formatarNumero(valor: number): string {
  if (!Number.isFinite(valor)) return '∞';
  if (valor < 0) return `-${formatarNumero(-valor)}`;
  if (valor < 1000) return valor < 10 ? valor.toFixed(1) : Math.floor(valor).toString();

  const escala = Math.min(Math.floor(Math.log10(valor) / 3), SUFIXOS.length - 1);
  const reduzido = valor / 1000 ** escala;
  const casas = reduzido < 10 ? 2 : reduzido < 100 ? 1 : 0;
  return `${reduzido.toFixed(casas)}${SUFIXOS[escala]}`;
}

export function formatarDuracao(ms: number): string {
  const totalMinutos = Math.floor(ms / 60_000);
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;
  if (horas === 0) return `${minutos} min`;
  if (minutos === 0) return `${horas} h`;
  return `${horas} h ${minutos} min`;
}
