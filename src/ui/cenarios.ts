/**
 * Registro dos cenários pintados que existem.
 *
 * Mesma ideia do registro de sprites: o Vite resolve o glob em compilação, então
 * acrescentar um fundo é só colocar o arquivo com o id do cenário na pasta.
 * Enquanto ele não existe, a arena usa os gradientes de `cenario.ts` e o jogo
 * continua jogável — a arte nunca é pré-requisito da lógica.
 */
const ARQUIVOS = import.meta.glob<string>('../assets/cenarios/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

const POR_ID = new Map<string, string>(
  Object.entries(ARQUIVOS).map(([caminho, url]) => [
    caminho.split('/').pop()!.replace('.png', ''),
    url,
  ]),
);

export function fundoDe(id: string): string | null {
  return POR_ID.get(id) ?? null;
}

/** Quantos cenários já têm arte. Útil para acompanhar a produção. */
export function quantosFundos(): number {
  return POR_ID.size;
}
