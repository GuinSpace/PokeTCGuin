// Proposta 4 (back-end): índice de nome normalizado em cache,
// mapa de cópias usadas em decks 1x por desenho da grade e
// loading="lazy" nas grades/listas. Só performance: resultado do
// filtro e do protegido tem que ser idêntico ao de antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  filtrarCartasEditor, normalizarTextoBusca, limparCacheTextoBusca,
} from '../jogo/js/core/deckbuilder.js';
import {
  copiesUsedInDecks, mapaCopiasUsadasEmDecks,
} from '../jogo/js/core/decks.js';

const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const en = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const pt = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.pt-BR.json', import.meta.url), 'utf8'));

const todas = Object.keys(en).map((id) => ({
  id, card: en[id], nome: pt[id]?.name || en[id].name,
  possuidas: 4, noDeck: 0,
}));

test('busca: cache frio e quente dão o mesmo filtro', () => {
  for (const busca of ['', 'pikachu', 'DETERMINAÇÃO', 'determinacao',
      'mega', 'sv06-154', 'ß', 'carta-que-nao-existe']) {
    limparCacheTextoBusca();
    const frio = filtrarCartasEditor(todas,
      { busca, formato: 'expandido', ordem: 'padrao' })
      .map((c) => c.id);
    const quente = filtrarCartasEditor(todas,
      { busca, formato: 'expandido', ordem: 'padrao' })
      .map((c) => c.id);
    assert.deepEqual(quente, frio, `busca ${JSON.stringify(busca)}`);
  }
});

test('busca: trocar o nome (outra língua) não usa nome velho', () => {
  const cartas = [
    { id: 'x-001', card: en['sv06-154'], nome: 'Determinação da Kiran',
      possuidas: 1, noDeck: 0 },
  ];
  assert.equal(filtrarCartasEditor(cartas, { busca: 'determinacao' }).length, 1);
  // Mesmo id, nome de outra língua: a busca nova vale na hora,
  // com ou sem limpar o cache (a chave é o texto, não o id).
  cartas[0] = { ...cartas[0], nome: 'Kiran Entschlossenheit' };
  assert.equal(filtrarCartasEditor(cartas, { busca: 'determinacao' }).length, 0);
  assert.equal(filtrarCartasEditor(cartas, { busca: 'entschlossenheit' }).length, 1);
  limparCacheTextoBusca();
  assert.equal(filtrarCartasEditor(cartas, { busca: 'entschlossenheit' }).length, 1);
});

test('normalizarTextoBusca: mesmos resultados de sempre', () => {
  limparCacheTextoBusca();
  const casos = [
    ['Determinação', 'determinacao'], ['  Pikachu  ', 'pikachu'],
    ['Straße', 'strasse'], ['Æther', 'aether'], ['Œuvre', 'oeuvre'],
    ['Øya', 'oya'], ['Đakovo', 'dakovo'], ['Łódź', 'lodz'],
    ['Þing', 'thing'], ['', ''], [null, ''], [undefined, ''], [0, ''],
  ];
  for (const [entrada, esperado] of casos) {
    assert.equal(normalizarTextoBusca(entrada), esperado);
    assert.equal(normalizarTextoBusca(entrada), esperado); // cache
  }
});

test('mapa de cópias: igual a copiesUsedInDecks id a id', () => {
  const decks = [
    { cartas: [{ id: 'a', quantidade: 2 }, { id: 'a', quantidade: 2 },
      { id: 'b', quantidade: 1 }] },
    { cartas: [{ id: 'a', quantidade: 3 }, 'b', 'b'] },
    [{ id: 'c', quantidade: 4 }],
    { cartas: [] }, null, undefined, {},
    { cartas: [{ id: 'd', quantidade: 0 }, { id: 'e', quantidade: -2 },
      { quantidade: 3 }] },
  ];
  const mapa = mapaCopiasUsadasEmDecks(decks);
  for (const id of ['a', 'b', 'c', 'd', 'e', 'fora']) {
    assert.equal(mapa.get(id) || 0, copiesUsedInDecks(decks, id), id);
  }
  assert.equal(mapa.get('a'), 4); // 2+2 no mesmo deck vence 3 no outro
  assert.equal(mapaCopiasUsadasEmDecks(null).size, 0);
  assert.equal(mapaCopiasUsadasEmDecks([]).size, 0);
});

test('mapa de cópias: 20 decks sorteados conferem com o cálculo antigo', () => {
  const ids = Object.keys(en).slice(0, 800);
  let semente = 42;
  const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2 ** 31)
    / 2 ** 31;
  const decks = Array.from({ length: 20 }, () => ({
    cartas: Array.from({ length: 25 }, () => ({
      id: ids[Math.floor(sorteio() * ids.length)],
      quantidade: 1 + Math.floor(sorteio() * 4),
    })),
  }));
  const mapa = mapaCopiasUsadasEmDecks(decks);
  for (const id of ids) {
    assert.equal(mapa.get(id) || 0, copiesUsedInDecks(decks, id), id);
  }
});

test('grade da coleção: mapa 1x por desenho, sem varrer decks por tile', () => {
  const colecao = mainJs.slice(mainJs.indexOf('function telaColecao'),
    mainJs.indexOf('// ---------- Auto-deck'));
  assert.ok(colecao.includes(
    'const protegidosPorDeck = mapaCopiasUsadasEmDecks(dados.decksCarreira);'));
  assert.ok(colecao.includes('const protegido = protegidosPorDeck.get(id) || 0;'));
  // Venda (clique) continua calculando na hora, como antes.
  assert.ok(colecao.includes('copiesUsedInDecks(dados.decksCarreira, id)'));
});

test('lazy: grades/listas têm, batalha e pop-up não', () => {
  // Já tinham: tile genérico, pacotes, coleção, construtor,
  // catálogo/rival e moeda. Novos: capa na lista de decks, grade
  // de capa do modal e miniatura do painel do construtor.
  assert.ok(mainJs.includes('<img class="deck-capa" loading="lazy"'));
  assert.ok(mainJs.includes(
    '<img loading="lazy" src="${esc(img)}" alt="${esc(nomeCarta(e.id))}"'));
  assert.ok(mainJs.includes('<img loading="lazy" src="${esc(img)}" alt=""'));
  assert.ok((mainJs.match(/loading="lazy"/g) || []).length >= 9);
  // Carta em campo/mão e leitura em pop-up: sem lazy, como antes.
  assert.ok(!mainJs.includes('<img class="poke-img" loading="lazy"'));
  assert.ok(!mainJs.includes('<img class="carta-imagem" loading="lazy"'));
  assert.ok(!mainJs.includes('class="editor-preview-img" loading="lazy"'));
});
