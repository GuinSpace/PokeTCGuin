// Glitter foil (v0.11.1): cada aparição nasce em ponto aleatório da
// carta; no Foil/Holo a cor também é sorteada a cada brilho (nunca
// repete a cor anterior da mesma partícula). Reverse: cor única
// branca. Frequência aprovada: ciclo do Foil/Holo 10% mais curto
// (2,4s) que o do Reverse (2,64s) — frequência, não tamanho.
export const CORES_GLITTER = ['#ff5a4e', '#ffb340', '#ffe45c', '#4ade80', '#38bdf8', '#c084fc'];
export const COR_GLITTER_REVERSE = '#ffffff';
export const DURACAO_GLITTER = { foil: 2.4, reverse: 2.64 };
export const ATRASO_GLITTER = { foil: 0.8, reverse: 0.88 };

// Sorteia uma aparição: posição (%) dentro da carta inteira e cor.
export function sortearGlitter(variante, rng = Math.random, corAnterior = null) {
  const esquerda = 6 + rng() * 86;
  const topo = 5 + rng() * 88;
  let cor = COR_GLITTER_REVERSE;
  if (variante === 'foil') {
    const opcoes = CORES_GLITTER.filter((c) => c !== corAnterior);
    cor = opcoes[Math.floor(rng() * opcoes.length)];
  }
  return { esquerda, topo, cor };
}
