// Apresentação das moedas em etapas (v0.16.1).
//
// O motor aplica a ação inteira de uma vez e entrega o estado
// final; sem isto, a tela desenhava dano/condição/compra/KO junto
// com o giro da moeda que causou aquilo — o efeito aparecia antes
// do resultado. Agora moeda() (battle.js) guarda um checkpoint do
// estado no instante de cada moeda (antes do efeito dela) e a
// interface apresenta em etapas: desenha o checkpoint, a moeda
// gira e revela, e só então desenha o checkpoint seguinte (que já
// traz o efeito da moeda anterior) ou o estado final.
//
// Moeda que já girou antes de uma escolha (moedasAntes, v0.11.2)
// não gira de novo: o resultado dela está na fila de supressão e
// o checkpoint correspondente é descartado aqui, na ordem — o
// efeito dela só entra na tela depois da escolha, com a moeda já
// revelada. Se a escolha foi rejogar as moedas (Backtrack Badge),
// quem chama limpa a supressão antes, porque aquelas moedas foram
// descartadas e as novas têm que girar.

// checkpoints: [{ cara, jogador, estado }] na ordem jogada.
// suprimidas: [cara, ...] resultados já mostrados antes da escolha.
// Retorna as etapas a apresentar, a supressão consumida/restante e
// quantos eventos de animação de cartas já pertencem às etapas
// suprimidas (eles animam no desenho final, depois da moeda
// revelada). Supressão desencontrada do próximo checkpoint é
// resíduo de uma ação que não rejogou aquela moeda: ela é
// descartada aqui, nunca guardada p/ comer uma moeda futura sem
// relação (relato 2026-12-25: Moeda Energética pareceu ligar com
// uma cara só — uma etapa suprimida a mais esconde um giro).
export function separarMoedasApresentacao(checkpoints, suprimidas) {
  const fila = [...(suprimidas || [])];
  const apresentar = [];
  const consumidas = [];
  let eventosOffset = 0;
  for (const checkpoint of checkpoints || []) {
    while (fila.length && fila[0] !== checkpoint.cara) fila.shift();
    if (fila.length) {
      consumidas.push(fila.shift());
      eventosOffset = checkpoint.estado?.eventosAnimacao?.length || 0;
      continue;
    }
    apresentar.push(checkpoint);
  }
  return { apresentar, suprimidasConsumidas: consumidas,
    suprimidasRestantes: fila, eventosOffset };
}

// Moeda × pop-up das cartas reveladas (relato 2026-12-28): os dois
// nunca aparecem juntos; quem aconteceu antes no efeito aparece
// antes. Carta pega/revelada antes da moeda (evento já na fila de
// animação ou pop-up já pedido) mostra o pop-up primeiro e a moeda
// espera fechar; moeda que decide a busca gira primeiro (o pop-up
// só é pedido no estado final, depois do giro) e, se um pop-up for
// pedido com o giro já na tela, ele espera o giro terminar. Moeda
// apenas enfileirada atrás do pop-up NÃO segura o pop-up (senão os
// dois esperariam um ao outro para sempre).
export function moedaEsperaPopupReveladas({ popupPendente = 0,
  eventosPendentes = [] } = {}) {
  if (popupPendente > 0) return true;
  return (eventosPendentes || []).some((ev) => ev &&
    (ev.revelar || ev.tipo === 'revelarMao' ||
      ev.tipo === 'revelarCartas'));
}
export function popupReveladasEsperaMoeda({ moedaNaTela = false } = {}) {
  return Boolean(moedaNaTela);
}

// Plano de etapas p/ teste de ordem: cada moeda gira/revela antes
// do efeito dela; o efeito da última é o estado final.
export function planoEtapasMoeda(apresentar) {
  const plano = [];
  for (const checkpoint of apresentar || []) {
    plano.push({ tipo: 'moeda', cara: checkpoint.cara,
      jogador: checkpoint.jogador });
    plano.push({ tipo: 'efeito', cara: checkpoint.cara,
      jogador: checkpoint.jogador });
  }
  return plano;
}
