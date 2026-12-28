// Recuo manual é 1x por turno (jogador e IA). Troca de Ativo por
// efeito de carta (Switch etc.) não é recuo: não consome o recuo
// manual nem é bloqueada por ele — mas também não libera um
// segundo recuo manual no mesmo turno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  retreat, playTrainer, endTurn, isBasicPokemon,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const SWITCH = 'me01-130';

function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    const idx = state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, i, idx);
  }
  startBattle(state);
  state.primeiroJogador = 1;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
// Ativo + 2 Banco, todos de recuo 0 (custo não interfere).
function campo(state, i) {
  const basico = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic' && c.retreat === 0);
  const mk = (uid) => ({
    uid, id: basico.id, dano: 0, pilha: [], energias: [],
    ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
    entrouTurno: 0,
  });
  const p = state.jogadores[i];
  p.ativo = mk(`a${i}`);
  p.banco = [mk(`b${i}1`), mk(`b${i}2`)];
  p.recuoUsado = false;
  return p;
}

test('recuo manual: segundo no mesmo turno é recusado (jogador e IA)', () => {
  for (const i of [0, 1]) {
    const state = batalha();
    state.jogadorAtual = i;
    const p = campo(state, i);
    assert.equal(retreat(state, i, `b${i}1`).ok, true);
    assert.equal(p.ativo.uid, `b${i}1`);
    assert.equal(p.recuoUsado, true);
    const r = retreat(state, i, `b${i}2`);
    assert.equal(r.ok, false);
    assert.equal(r.erro, 'recuoInvalido');
    assert.equal(p.ativo.uid, `b${i}1`); // não trocou
  }
});

test('troca por efeito (Switch) não consome nem libera recuo manual', () => {
  // Switch primeiro: recuo manual continua disponível depois.
  let state = batalha();
  state.jogadorAtual = 0;
  let p = campo(state, 0);
  p.mao = [SWITCH];
  assert.equal(playTrainer(state, 0, 0, { fila: [['b01']] }).ok, true);
  assert.equal(p.ativo.uid, 'b01');
  assert.equal(p.recuoUsado, false);
  assert.equal(retreat(state, 0, 'b02').ok, true);
  assert.equal(retreat(state, 0, 'a0').ok, false);

  // Recuo manual primeiro: Switch continua jogável, mas um segundo
  // recuo manual segue recusado.
  state = batalha();
  state.jogadorAtual = 0;
  p = campo(state, 0);
  assert.equal(retreat(state, 0, 'b01').ok, true);
  p.mao = [SWITCH];
  assert.equal(playTrainer(state, 0, 0, { fila: [['b02']] }).ok, true);
  assert.equal(p.ativo.uid, 'b02');
  assert.equal(retreat(state, 0, 'a0').ok, false);
});

test('recuo volta a valer no turno seguinte do mesmo jogador', () => {
  const state = batalha();
  state.jogadorAtual = 0;
  const p = campo(state, 0);
  campo(state, 1);
  assert.equal(retreat(state, 0, 'b01').ok, true);
  endTurn(state, 0);
  endTurn(state, 1);
  assert.equal(state.jogadorAtual, 0);
  assert.equal(p.recuoUsado, false);
  assert.equal(retreat(state, 0, 'b02').ok, true);
});
