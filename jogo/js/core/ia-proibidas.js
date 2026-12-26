// Lista oculta de cartas que a IA não pode usar (v0.11).
//
// Regra do Guilherme: se uma carta pode travar a IA, primeiro tenta
// corrigir a causa no motor; o que não der para corrigir entra aqui e
// o gerador especialista e o rival simplesmente não montam deck com
// ela. A lista é invisível na interface — nenhum selo, nenhum aviso.
//
// Estado atual: vazia. Os casos que motivaram a lista foram
// corrigidos na causa: a passiva Incarnate de Thundurus/Landorus
// (quebrava a IA ao avaliar Pokémon fora de jogo) no motor
// (attackCost/allPokemon com guarda de dono) e o Dewgong me03-019
// (Wash Out sem limite fazia a IA repetir a habilidade sem encerrar
// o turno) na pilotagem (ai.js não usa mover-Energia sem limite).
// Nenhuma carta precisou ser banida. Se uma carta nova
// quebrar a decisão da IA sem correção viável, adicionar o id aqui
// com o motivo em comentário.
export const CARTAS_PROIBIDAS_IA = new Set([
  // (vazio por enquanto)
]);

export function cartaProibidaIA(id) {
  return CARTAS_PROIBIDAS_IA.has(id);
}
