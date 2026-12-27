// v0.3.1: escolha obrigatória de busca com limite, leitura sobre o
// pop-up e ver a mesa sem perder a escolha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, playTrainer,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

// Batalha no turno do jogador, com o Arão (me06-089: buscar até 3
// Apoiadores/Estádios) na mão e candidatos de sobra no deck.
function batalhaComArao() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed: 42, nomes: ['Guinsilva', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  const eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.turnosJogados = 2; // fora das restrições do primeiro turno
  eu.apoiadorUsado = false;
  // Garante pelo menos 5 candidatos (Apoiador/Estádio) no deck.
  eu.deck = ['me06-089', 'me06-102', 'me06-092', 'me06-089', 'me06-102',
    ...eu.deck];
  eu.mao.push('me06-089');
  return state;
}

test('busca do Arão: precisaEscolha carrega o máximo do efeito (3)', () => {
  const state = batalhaComArao();
  const eu = state.jogadores[0];
  const r = playTrainer(state, 0, eu.mao.length - 1, {});
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  assert.equal(r.precisaEscolha.max, 3);
  assert.ok(r.precisaEscolha.opcoes.length > 3,
    'há mais candidatos que o máximo, como no print do Guinsilva');
});

test('motor nunca pega mais que o máximo, mesmo se a UI mandar mais', () => {
  const state = batalhaComArao();
  const eu = state.jogadores[0];
  const maoAntes = eu.mao.length;
  const r1 = playTrainer(state, 0, eu.mao.length - 1, {});
  const todos = r1.precisaEscolha.opcoes.map((o) => o.indice);
  const r2 = playTrainer(state, 0, eu.mao.length - 1, { fila: [todos] });
  assert.equal(r2.ok, true);
  // Saiu o Arão da mão (-1) e entraram só 3 cartas buscadas.
  assert.equal(eu.mao.length, maoAntes - 1 + 3);
});

test('UI da busca: limite bloqueia, contador, leitura sobre e ver a mesa', () => {
  // Selecionar além do máximo é bloqueado até desselecionar.
  // v0.15.0: bloqueio pela validação de grupos (máximo simples ou
  // alternativas do Brock), mesma regra do motor.
  assert.match(mainJs, /opcaoBuscaBloqueada\(escolha, indice, selecionados\)/);
  assert.match(mainJs, /selecaoValidaGrupos/);
  assert.match(mainJs, /buscaSelecionadas/);
  assert.match(mainJs, /bloqueada/);
  assert.match(css, /\.busca-opcao\.bloqueada \{ opacity:/);
  // Ler a carta abre sobre a escolha, sem fechá-la.
  assert.match(mainJs, /data-busca-ler/);
  assert.match(mainJs, /contexto\?\.tipo === 'busca'/);
  assert.match(css, /\.modal\.sobre-escolha \{ z-index:80; \}/);
  assert.match(css, /\.modal-escolha \{[^}]*z-index:70;/);
  // Ver a mesa minimiza preservando seleções; voltar restaura.
  assert.match(mainJs, /id="ver-mesa"/);
  assert.match(mainJs, /id="voltar-escolha"/);
  assert.match(mainJs, /escolhaUI\.minimizada = true/);
  assert.match(mainJs, /escolhaUI\.minimizada = false/);
  assert.match(mainJs, /faixa-escolha-minimizada/);
  // Minimizada, clicar nas cartas só lê (não joga nem cancela a escolha).
  assert.match(mainJs, /leituraLiberada\(\) && eu\.mao\[idx\]/);
});

test('strings novas da v0.3.1 nas 6 línguas', () => {
  const chaves = ['buscaSelecionadas', 'verMesa', 'voltarEscolha',
    'escolhaPendente', 'limiteBusca'];
  for (const [lingua, dict] of Object.entries(STRINGS)) {
    for (const chave of chaves) {
      assert.ok(dict[chave], `${lingua} sem ${chave}`);
    }
  }
});

test('recuo e ações de alvo: escolha na mesa, sem lista no pop-up', () => {
  // Pop-up não lista Pokémon do banco para recuar nem alvos da mão.
  assert.doesNotMatch(mainJs, /data-popup-acao="recuar"/);
  assert.doesNotMatch(mainJs, /recuarPara/);
  assert.match(mainJs, /data-popup-acao="modo-recuar"/);
  assert.match(mainJs, /data-popup-acao="modo-alvo"/);
  // Modo de escolha na mesa com cancelamento sem custo.
  assert.match(mainJs, /batalha\.modoAlvo = \{/);
  assert.match(mainJs, /id="cancelar-alvo"/);
  assert.match(mainJs, /batalha\.modoAlvo\.uids\.includes\(uid\)/);
  for (const [lingua, dict] of Object.entries(STRINGS)) {
    for (const chave of ['recuar', 'escolhaRecuar', 'escolhaAlvoCarta']) {
      assert.ok(dict[chave], `${lingua} sem ${chave}`);
    }
  }
});
