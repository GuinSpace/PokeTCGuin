// v0.6.1 — auditoria da v0.6: IA vs IA não pode oferecer deck inválido
// da Carreira (incompleto/sem Básico salvo no construtor abria a tela
// de preparação e a partida nunca começava), deck válido com poucos
// Básicos pode falhar no limite de mulligans ('semAtivo') e Encerrar
// Disputa durante a pausa entre ações zerava batalha antes do loop
// tocar nela (TypeError no console).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiResolvePending } from '../jogo/js/core/ai.js';
import { validateDeck } from '../jogo/js/core/decks.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const main = readText('../jogo/js/main.js');

const trecho = (inicio, fim) => {
  const i = main.indexOf(inicio);
  assert.ok(i >= 0, `não achei ${inicio}`);
  const j = main.indexOf(fim, i);
  assert.ok(j > i, `não achei ${fim}`);
  return main.slice(i, j);
};

test('deck inválido da Carreira é inválido p/ batalha; iniciais válidos', () => {
  for (const tipo of ['grama', 'fogo', 'agua']) {
    assert.equal(validateDeck(decks[tipo].cartas,
      { cardsById: cards }).valido, true, tipo);
  }
  // Os que o construtor deixa salvar (Salvar não exige deck fechado):
  for (const cartas of [
    [], // deck novo vazio
    [{ id: 'mee-001', quantidade: 60 }], // 60 cartas, nenhum Básico
    [{ id: 'me06-001', quantidade: 4 }, { id: 'mee-001', quantidade: 6 }],
  ]) {
    assert.equal(validateDeck(cartas, { cardsById: cards }).valido, false,
      JSON.stringify(cartas));
    // E é esse deck que travava: sem Ativo, startBattle recusa e a
    // fase fica em 'preparacao' para sempre no modo espectador.
    const state = createBattle({
      deckA: expandDeck(cartas), deckB: expandDeck(decks.grama.cartas),
      cards, effects: efeitos, seed: 3, iaA: true, iaB: true,
    });
    if (!cartas.some((e) => cards[e.id]?.stage === 'Basic')) {
      assert.deepEqual(startBattle(state), { ok: false, erro: 'semAtivo' });
      assert.equal(state.fase, 'preparacao');
    }
  }
});

test('IA vs IA: lista de decks filtra os inválidos da Carreira', () => {
  const fn = trecho('function decksParaIAvsIA()', 'function telaIAvsIA()');
  assert.ok(fn.includes('validateDeck(d.cartas'), fn);
  assert.ok(fn.includes('validateDeck(d.cartas, { cardsById: catalogs.en })'), fn); // v0.11: posse não importa no IA vs IA
  assert.ok(fn.includes('if (v.valido)'), fn);
});

test('deck válido com 1 Básico sempre começa; início mantém tentativa segura', () => {
  const deck1 = [{ id: 'me06-001', quantidade: 1 },
    { id: 'mee-001', quantidade: 59 }];
  assert.equal(validateDeck(deck1, { cardsById: cards }).valido, true);
  // Mulligan sem teto: em 200 sementes, nenhuma fica sem Ativo.
  let falhas = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const state = createBattle({
      deckA: expandDeck(deck1), deckB: expandDeck(decks.grama.cartas),
      cards, effects: efeitos, seed, iaA: true, iaB: true,
    });
    if (!startBattle(state).ok) falhas++;
  }
  assert.equal(falhas, 0, 'mulligan não pode deixar mão sem Básico');
  // Defesa em profundidade: iniciarBatalhaIAvsIA só entra na batalha com
  // startBattle ok (tentando outra semente) e volta à seleção se
  // nenhuma tentativa começar — nunca a preparação travada.
  const fn = trecho('function iniciarBatalhaIAvsIA(',
    'async function rodarEspectadorIAvsIA()');
  assert.ok(fn.includes('if (startBattle(candidato).ok) state = candidato;'), fn);
  // v0.11.6: volta p/ a tela Batalhar com IA vs IA selecionado.
  assert.ok(fn.includes("if (!state) { batalha = null; selecaoIA.modo = 'iaVsIa'; irPara('batalhaIA'); return; }"), fn);
  assert.ok(!fn.includes('startBattle(state);'),
    'startBattle não pode rodar duas vezes (beginTurn duplicado)');
});

test('Encerrar durante a pausa: loop confere batalha antes de tocar nela', () => {
  const fn = trecho('async function rodarEspectadorIAvsIA()',
    'function iniciarBatalha(tipoBatalha, opcoes = {})');
  const iCheck = fn.indexOf('if (!batalha || batalha.geracao !== geracao) return;\n      batalha.destaqueUid = null;');
  assert.ok(iCheck >= 0, fn);
});

test('IA vs IA passo a passo (aiNextAction, como a tela) termina', () => {
  for (const [a, b] of [['grama', 'fogo'], ['fogo', 'agua'], ['agua', 'grama']]) {
    for (const seed of [1, 7, 22, 42]) {
      const state = createBattle({
        deckA: expandDeck(decks[a].cartas),
        deckB: expandDeck(decks[b].cartas),
        cards, effects: efeitos, seed, iaA: true, iaB: true,
      });
      assert.ok(startBattle(state).ok);
      let guard = 0;
      while (state.fase === 'jogando' && guard++ < 600) {
        aiResolvePending(state);
        if (state.pendente) {
          aiResolvePending(state);
          assert.ok(!state.pendente, `${a}x${b} seed ${seed}: pendente travado`);
        }
        aiNextAction(state, state.jogadorAtual);
        aiResolvePending(state);
      }
      assert.equal(state.fase, 'fim', `${a}x${b} seed ${seed}`);
    }
  }
});

test('strings v0.6.1 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.keys(STRINGS);
  const base = Object.keys(STRINGS['pt-BR']).length;
  for (const lingua of linguas) {
    assert.equal(STRINGS[lingua].version, 'v0.17.2', lingua);
    assert.equal(Object.keys(STRINGS[lingua]).length, base, lingua);
  }
});
