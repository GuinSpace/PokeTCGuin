// Animações internas (sem zip/push): arrasto na preparação e
// última carta da pilha.
// 1) Pokémon arrastado da mão p/ Ativo/Banco na preparação (e p/
//    Banco jogando) voa do ponto da soltura: o FLIP roda depois do
//    redesenho (antes procurava o elemento novo na tela velha e
//    ele aparecia já no destino); trocar o Ativo na preparação faz
//    o antigo voar do campo de volta p/ a mão.
// 2) Última carta do deck/Prêmios p/ a mão: a pilha some no
//    início da viagem (contador 0), sem duplicar pilha + carta
//    voando; contador dos demais casos só muda no pouso, como
//    aprovado. Outros destinos da última carta auditados: mill
//    (deck→descarte) e busca (deck/descarte→mão) não têm ajuste
//    "extra" na origem, então a pilha já some no redesenho
//    anterior à viagem; destino pilha (descarte/deck) já espera o
//    pouso via descarteMenos/deckMenos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBattle, setupChooseActive, setupToggleBench }
  from '../jogo/js/core/battle.js';
import { contadorPilhaOrigemAnimacao }
  from '../jogo/js/core/animacao-pilhas.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

test('contador da pilha: só muda no pouso, exceto pilha zerada', () => {
  // Deck 30 -> comprou 1 (restam 29, 1 saindo): mostra 30 até pousar,
  // mesmo depois de a carta começar a viajar.
  assert.equal(contadorPilhaOrigemAnimacao(29, 1, 0), 30);
  assert.equal(contadorPilhaOrigemAnimacao(29, 1, 1), 30);
  // Última carta: antes de começar mostra 1; no início da viagem
  // zera (pilha some), sem duplicar.
  assert.equal(contadorPilhaOrigemAnimacao(0, 1, 0), 1);
  assert.equal(contadorPilhaOrigemAnimacao(0, 1, 1), 0);
  // Zerando com 3 em cascata: 2, 1, 0 conforme cada uma começa;
  // a pilha só some quando a última começa.
  assert.equal(contadorPilhaOrigemAnimacao(0, 3, 1), 2);
  assert.equal(contadorPilhaOrigemAnimacao(0, 3, 2), 1);
  assert.equal(contadorPilhaOrigemAnimacao(0, 3, 3), 0);
  // Carta ainda na fila (grupo seguinte) continua na pilha.
  assert.equal(contadorPilhaOrigemAnimacao(0, 2, 1), 1);
  // Sem animação: o que restou, e pilha vazia continua 0.
  assert.equal(contadorPilhaOrigemAnimacao(7, 0, 0), 7);
  assert.equal(contadorPilhaOrigemAnimacao(0, 0, 0), 0);
});

test('deck e Prêmios usam o contador da última carta', () => {
  assert.match(mainJs, /from '.\/core\/animacao-pilhas\.js'/);
  const sw = readFileSync(new URL('../jogo/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'js/core/animacao-pilhas.js'")); // offline PWA
  assert.match(mainJs, /contadorPilhaOrigemAnimacao\(jogador\.premios\.length,\s*\n\s*aj\.premiosExtra\[indice\], aj\.premiosIniciadas\[indice\]\)/);
  assert.match(mainJs, /contadorPilhaOrigemAnimacao\(\s*\n\s*Math\.max\(0, jogador\.deck\.length - aj\.deckMenos\[indice\]\),\s*\n\s*aj\.deckExtra\[indice\], aj\.deckIniciadas\[indice\]\)/);
  // Iniciadas contam por carta que começou, na cascata.
  assert.match(mainJs, /aj\.deckIniciadas\[ev\.jogador\] \+= Math\.min\(n, ev\._iniciadas \|\| 0\)/);
  assert.match(mainJs, /aj\.premiosIniciadas\[ev\.jogador\] \+= Math\.min\(n, ev\._iniciadas \|\| 0\)/);
  assert.match(mainJs, /if \(!carta\.iniciada && decorrido >= atraso\) \{\s*\n\s*carta\.iniciada = true;\s*\n\s*ev\._iniciadas = \(ev\._iniciadas \|\| 0\) \+ 1;\s*\n\s*atualizarPilhaOrigemAnimacao\(ev\);/);
  // No início da viagem a pilha zerada some no DOM (sem redesenho).
  assert.match(mainJs, /function atualizarPilhaOrigemAnimacao\(ev\)/);
  assert.match(mainJs, /el\.classList\.toggle\('pilha-acabada', n === 0\)/);
});

test('outros destinos da última carta não duplicam a pilha', () => {
  // Só comprar/Prêmio têm ajuste "extra" na origem; mill e busca
  // (tipo mao/descarte) não somam de volta, então a pilha zerada
  // já some no redesenho anterior à viagem.
  const ajustes = mainJs.slice(mainJs.indexOf('function ajustesAnimCartas()'),
    mainJs.indexOf('function atualizarPilhaOrigemAnimacao'));
  assert.match(ajustes, /ev\.tipo === 'comprar'.*deckExtra/);
  assert.match(ajustes, /ev\.tipo === 'premio'.*premiosExtra/);
  assert.doesNotMatch(ajustes, /ev\.tipo === 'mao'.*Extra/);
  assert.doesNotMatch(ajustes, /ev\.tipo === 'descarte'.*Extra/);
  // Destino pilha espera o pouso: descarte/deck só contam depois.
  assert.match(ajustes, /ev\.tipo === 'descarte'.*descarteMenos/);
  assert.match(ajustes, /ev\.tipo === 'voltarDeck'.*deckMenos/);
});

const CARTAS = {
  b1: { id: 'b1', name: 'B1', category: 'Pokemon', stage: 'Basic', hp: 70, types: ['Grass'] },
  b2: { id: 'b2', name: 'B2', category: 'Pokemon', stage: 'Basic', hp: 60, types: ['Grass'] },
  e1: { id: 'e1', name: 'E1', category: 'Energy', types: ['Grass'] },
};
const DECK = [...Array(4).fill('b1'), ...Array(4).fill('b2'),
  ...Array(52).fill('e1')];
function preparacao() {
  const state = createBattle({
    deckA: DECK, deckB: DECK, cards: CARTAS, effects: {}, seed: 7,
    nomes: ['Eu', 'IA'],
  });
  state.jogadores[0].ativo = null;
  state.jogadores[0].banco = [];
  state.jogadores[0].mao = ['b1', 'b2', 'e1'];
  state.eventosAnimacao = [];
  return state;
}

test('preparação: trocar o Ativo faz o antigo voar do campo p/ a mão', () => {
  const state = preparacao();
  assert.equal(setupChooseActive(state, 0, 0).ok, true); // b1 Ativo
  assert.deepEqual(state.eventosAnimacao, []); // sem antigo, sem voo
  const uidAntigo = state.jogadores[0].ativo.uid;
  assert.equal(setupChooseActive(state, 0, 0).ok, true); // b2 no lugar
  assert.equal(state.jogadores[0].ativo.id, 'b2');
  assert.ok(state.jogadores[0].mao.includes('b1'));
  assert.deepEqual(state.eventosAnimacao, [{
    tipo: 'mao', jogador: 0, ids: ['b1'], origem: 'campo', uid: uidAntigo,
  }]);
  // Baixar no Banco não emite voo (quem voa é o arrasto da mão).
  state.eventosAnimacao = [];
  state.jogadores[0].mao = ['b1', 'e1'];
  assert.equal(setupToggleBench(state, 0, 0).ok, true);
  assert.deepEqual(state.eventosAnimacao, []);
});

test('preparação: Pokémon novo voa do ponto da soltura (FLIP pós-redesenho)', () => {
  // prepararAnimacao só reserva o tempo; não procura mais o
  // elemento novo na tela velha (era o bug: aparecia no destino).
  const preparar = mainJs.slice(mainJs.indexOf('function prepararAnimacao()'),
    mainJs.indexOf('function agendarLimpezaAnimacaoAtiva'));
  assert.doesNotMatch(preparar, /app\.querySelector\(`\.poke/);
  assert.match(preparar, /origemArrasto\?\.tipo === 'mao' &&\s*\n\s*!batalha\.origemArrasto\.cancelado/);
  // O FLIP roda em animarMudancasBatalha (depois do redesenho),
  // do retângulo da soltura, p/ uid novo do jogador com o id arrastado.
  const animar = mainJs.slice(mainJs.indexOf('function animarMudancasBatalha'),
    mainJs.indexOf('// ---------- Animações de cartas em fila'));
  assert.match(animar, /Pokémon que acabou de entrar arrastado da mão \(preparação:/);
  assert.match(animar, /anterior\.pokemons\.has\(uid\) \|\| agora\.dono !== 0 \|\|\s*\n\s*agora\.id !== batalha\.origemArrasto\.id/);
  assert.match(animar, /flipPokemonDe\(\s*\n\s*app\.querySelector\(`\.poke\[data-uid="\$\{CSS\.escape\(uid\)\}"\]`\),\s*\n\s*batalha\.origemArrasto\.rect\)/);
  // Mesma viagem da troca Banco↔Ativo (0,45s, mesma curva).
  assert.match(animar, /const flipPokemonDe = \(el, origem\) =>/);
  assert.match(animar, /transform \.45s cubic-bezier\(\.3,\.7,\.3,1\)/);
});
