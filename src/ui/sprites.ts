/**
 * Registro dos sprites que existem.
 *
 * O Vite resolve o glob em tempo de compilação, então acrescentar arte é só
 * colocar o arquivo com o id do campeão na pasta — nenhuma lista para manter em
 * dia, e nenhum caminho quebrado passa despercebido.
 *
 * Enquanto um campeão não tem sprite, a interface cai no marcador de letra com
 * a cor da facção. Isso deixa o jogo inteiro jogável durante a produção da arte,
 * em vez de esperar as vinte peças ficarem prontas.
 */
const ARQUIVOS = import.meta.glob<string>('../assets/sprites/campeoes/*.png', {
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

export function spriteDe(id: string): string | null {
  return POR_ID.get(id) ?? null;
}

export function temSprite(id: string): boolean {
  return POR_ID.has(id);
}

/** Quantos campeões já têm arte. Útil para acompanhar a produção. */
export function quantosSprites(): number {
  return POR_ID.size;
}
