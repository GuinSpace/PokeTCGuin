// Contador exibido numa pilha de origem (deck/Prêmios) enquanto
// cartas dela viajam p/ a mão (comprar/Prêmio).
//
// Regra aprovada: o contador só atualiza quando a carta pousa —
// por isso `saindo` (cartas em viagem + na fila) soma de volta ao
// que restou na pilha. Exceção da última carta (pedido dele): se a
// pilha zerou, ela some já no INÍCIO da animação, p/ parecer a
// última carta se movendo, sem duplicar pilha + carta voando.
// Nesse caso o contador desconta cada carta que já começou a
// viajar (`iniciadas`, na cascata de 0,1s entre cartas): com 3
// cartas zerando a pilha, mostra 2, 1 e só zera/some quando a
// última começa. Carta ainda na fila (grupo seguinte) continua
// contando na pilha até a vez dela.
export function contadorPilhaOrigemAnimacao(restantes, saindo, iniciadas) {
  const resto = Math.max(0, restantes || 0);
  const totalSaindo = Math.max(0, saindo || 0);
  if (resto > 0) return resto + totalSaindo;
  return Math.max(0, totalSaindo - Math.max(0, iniciadas || 0));
}
