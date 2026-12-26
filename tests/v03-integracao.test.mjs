// v0.3 integração: save com variantes, deck selecionado e pacote ganho
// de coleção aleatória do Padrão (me05 + me06).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCareerFile, migrateCareerFile, applyBattleReward, SCHEMA_VERSION,
} from '../jogo/js/core/save.js';
import { validateDeck } from '../jogo/js/core/decks.js';
import { collectionCount } from '../jogo/js/core/packs.js';

const decks = JSON.parse(readFileSync(new URL('../jogo/data/decks-iniciais.json', import.meta.url)));
const cards = JSON.parse(readFileSync(new URL('../jogo/data/cartas.en.json', import.meta.url)));

test('carreira nova: coleção normalizada, 5 pacotes iniciais da coleção nova, deck selecionado', () => {
  const file = createCareerFile({
    nome: 'Teste', jogador: 'Guilherme', nomeRival: 'Rival', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  assert.equal(file.versao, SCHEMA_VERSION);
  assert.deepEqual(file.carreira.pacotes,
    [{ colecao: 'me06', quantidade: 5, origem: 'inicial' }]);
  assert.equal(file.deckSelecionado, 'deck-inicial');
  const alguma = Object.keys(file.colecao)[0];
  assert.equal(typeof file.colecao[alguma], 'object');
  assert.ok(collectionCount(file.colecao, alguma) > 0);
  // Deck inicial editável e válido usando a coleção (cópias compartilhadas).
  const v = validateDeck(file.decksCarreira[0].cartas,
    { cardsById: cards, colecao: file.colecao, exigirColecao: true });
  assert.equal(v.valido, true, JSON.stringify(v));
});

test('migração de save v0.2.2: coleção antiga vira variantes sem perder cópias', () => {
  const antigo = createCareerFile({
    nome: 'Antiga', jogador: 'Guilherme', nomeRival: 'Rival', tipo: 'fogo',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  antigo.versao = 3;
  antigo.colecao = { 'me06-018': 4, 'me06-020': 2 };
  delete antigo.deckSelecionado;
  antigo.carreira.pacotes = [{ colecao: 'me06', quantidade: 3 }];
  antigo.carreira.rival.inventario = { 'me06-001': 2 };
  const migrado = migrateCareerFile(JSON.parse(JSON.stringify(antigo)));
  assert.equal(migrado.versao, SCHEMA_VERSION);
  assert.equal(collectionCount(migrado.colecao, 'me06-018'), 4);
  assert.equal(migrado.colecao['me06-018'].normal, 4);
  assert.equal(migrado.deckSelecionado, 'deck-inicial');
  assert.equal(migrado.carreira.pacotes[0].quantidade, 3);
  assert.equal(collectionCount(migrado.carreira.rival.inventario, 'me06-001'), 2);
});

test('pacote ganho em batalha: coleção aleatória do Padrão entre me05 e me06', () => {
  const file = createCareerFile({
    nome: 'Teste', jogador: 'Guilherme', nomeRival: 'Rival', tipo: 'agua',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  const r1 = applyBattleReward(file, {
    vitoria: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
    colecoesPadrao: ['me06', 'me05'], rng: () => 0.99,
  });
  assert.equal(r1.colecaoPacote, 'me05');
  assert.ok(file.carreira.pacotes.some(
    (p) => p.colecao === 'me05' && p.origem === 'batalha' && p.quantidade === 1));
  const r2 = applyBattleReward(file, {
    vitoria: true, tipoBatalha: 'espelho', colecaoPacotes: 'me06',
    colecoesPadrao: ['me06', 'me05'], rng: () => 0,
  });
  assert.equal(r2.colecaoPacote, 'me06');
  // Iniciais continuam separados dos ganhos.
  assert.equal(file.carreira.pacotes.find((p) => p.origem === 'inicial').quantidade, 5);
});
