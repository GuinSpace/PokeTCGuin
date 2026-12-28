// Seleção 2 — c15: posse de decks competitivos por nome. Outra
// arte/reimpressão da MESMA carta conta nos faltantes/%/núcleo e
// entra no deck-base com o id possuído; carta diferente de mesmo
// nome (efeito/estágio/tipo de Treinador diferente) NÃO conta.
// Base = agrupamento do rival (nome + estágio), com assinatura
// funcional por cima (ver bloco c15 em competitivos.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  posseListaCompetitiva, faltantesListaCompetitiva,
  cartasPrincipaisArquetipo, posseNucleoArquetipo, deckBaseDoNucleo,
  cartasListaComArtesPossuidas,
} from '../jogo/js/core/competitivos.js';

const en = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url)));
const posse = (cartas, colecao, cardsById = en) =>
  posseListaCompetitiva(cartas, { cardsById, colecao });

test('c15: outra arte de Treinador/Pokémon/Energia Especial conta', () => {
  // Switch me01-130 na lista, cópias da arte me02-123/30th-127.
  assert.deepEqual(posse([{ id: 'me01-130', quantidade: 4 }],
    { 'me02-123': 2, '30th-127': 2 }),
  { possuidas: 4, necessarias: 4, faltam: 0, percentual: 100 });
  // Boss's Orders e Ultra Ball reimpressos.
  assert.equal(posse([{ id: 'me01-114', quantidade: 2 }],
    { 'me02.5-256': 2 }).possuidas, 2);
  // Dreepy/Dragapult ex de outra coleção (mesmos ataques/HP).
  assert.equal(posse([{ id: 'sv06-128', quantidade: 4 }],
    { 'me02.5-247': 3 }).possuidas, 3);
  assert.equal(posse([{ id: 'sv06-130', quantidade: 3 }],
    { 'me02.5-160': 3 }).possuidas, 3);
  // Energia Especial reimpressa (Prism Energy).
  assert.equal(posse([{ id: 'me02.5-216', quantidade: 1 }],
    { 'sv10.5b-086': 1 }).possuidas, 1);
  // Sobra de outra arte não passa do necessário.
  assert.equal(posse([{ id: 'me01-130', quantidade: 2 }],
    { 'me02-123': 99 }).possuidas, 2);
});

test('c15: mesmo nome, carta diferente não conta', () => {
  // Heracross Básico me06-001 (HP130) x sv06-008 (HP120, outros
  // ataques): mesmo nome+estágio, carta diferente — 0 (é o par do
  // teste c16 "posse por id exato", que segue valendo p/ este caso).
  assert.deepEqual(posse([{ id: 'me06-001', quantidade: 4 }],
    { 'sv06-008': 4 }),
  { possuidas: 0, necessarias: 4, faltam: 4, percentual: 0 });
  // Greninja ex Básico (30th-021) não é o Greninja ex Estágio 2
  // (sv06-106): estágio diferente não conta.
  assert.equal(posse([{ id: 'sv06-106', quantidade: 2 }],
    { '30th-021': 2 }).possuidas, 0);
  // Sintético: tipo de Treinador e categoria diferentes, mesmo nome.
  const catalogo = {
    'x-1': { id: 'x-1', name: 'Foo', category: 'Trainer',
      trainerType: 'Item', effect: 'Draw a card.' },
    'x-2': { id: 'x-2', name: 'Foo', category: 'Trainer',
      trainerType: 'Supporter', effect: 'Draw a card.' },
    'x-3': { id: 'x-3', name: 'Foo', category: 'Pokemon',
      stage: 'Basic', hp: 60, types: ['Colorless'], retreat: 1,
      attacks: [] },
    'x-4': { id: 'x-4', name: 'Foo', category: 'Trainer',
      trainerType: 'Item', effect: 'Discard a card.' },
  };
  assert.equal(posse([{ id: 'x-1', quantidade: 4 }],
    { 'x-2': 4 }, catalogo).possuidas, 0, 'Item x Apoiador');
  assert.equal(posse([{ id: 'x-1', quantidade: 4 }],
    { 'x-3': 4 }, catalogo).possuidas, 0, 'Treinador x Pokémon');
  assert.equal(posse([{ id: 'x-1', quantidade: 4 }],
    { 'x-4': 4 }, catalogo).possuidas, 0, 'efeito diferente');
});

test('c15: campo ausente na reimpressão é curinga, sem encadear', () => {
  // Ultra Ball 30th-128 não tem `effect` no catálogo: conta nos
  // dois sentidos.
  assert.equal(posse([{ id: 'me01-131', quantidade: 4 }],
    { '30th-128': 4 }).possuidas, 4);
  assert.equal(posse([{ id: '30th-128', quantidade: 4 }],
    { 'me01-131': 4 }).possuidas, 4);
  // Growing Grass Energy nova (me06-133: só tipo, sem texto) x
  // antiga (me03-086: texto, sem tipo).
  assert.equal(posse([{ id: 'me03-086', quantidade: 4 }],
    { 'me06-133': 4 }).possuidas, 4);
  // Sem encadear: cópia sem efeito (b) serve p/ a ou c, mas não
  // faz a+c virarem a mesma carta — 2 cópias de b cobrem só 2 das
  // 4 necessárias, e a cópia exata de c não é roubada pelo curinga.
  const catalogo = {
    a: { id: 'a', name: 'Foo', category: 'Trainer',
      trainerType: 'Item', effect: 'Draw a card.' },
    b: { id: 'b', name: 'Foo', category: 'Trainer',
      trainerType: 'Item' },
    c: { id: 'c', name: 'Foo', category: 'Trainer',
      trainerType: 'Item', effect: 'Discard a card.' },
  };
  const lista = [{ id: 'a', quantidade: 2 },
    { id: 'c', quantidade: 2 }];
  assert.equal(posse(lista, { b: 2 }, catalogo).possuidas, 2);
  assert.equal(posse(lista, { b: 2, c: 2 }, catalogo).possuidas, 4);
});

test('c15: pool consumido uma vez; exato antes de outra arte', () => {
  // Lista com 2 artes do Switch, só 2 cópias de uma 3ª arte:
  // conta 2, não 2+2.
  assert.equal(posse(
    [{ id: 'me01-130', quantidade: 2 },
      { id: 'me02-123', quantidade: 2 }],
    { '30th-127': 2 }).possuidas, 2);
  // Faltantes: a cópia exata abate da sua entrada; a outra arte,
  // da que sobrou.
  assert.deepEqual(faltantesListaCompetitiva(
    [{ id: 'me01-130', quantidade: 4 },
      { id: 'me02-123', quantidade: 4 }],
    { cardsById: en, colecao: { 'me01-130': 4, '30th-127': 1 } }),
  [{ id: 'me02-123', noDeck: 4, possuidas: 1, faltam: 3 }]);
});

test('c15: faltantes por nome; Energia Básica segue grátis', () => {
  assert.deepEqual(faltantesListaCompetitiva(
    [{ id: 'me01-130', quantidade: 4 },
      { id: 'mee-001', quantidade: 10 },
      { id: 'sv06-128', quantidade: 4 }],
    { cardsById: en, colecao: { 'me02-123': 3 } }),
  [{ id: 'me01-130', noDeck: 4, possuidas: 3, faltam: 1 },
    { id: 'sv06-128', noDeck: 4, possuidas: 0, faltam: 4 }]);
  // Básica possuída não substitui Especial nem o contrário, e
  // mee-* desconhecida continua faltando (só conta id exato).
  assert.equal(posse([{ id: 'me02.5-216', quantidade: 1 }],
    { 'mee-001': 99 }).possuidas, 0);
  assert.deepEqual(posse([{ id: 'mee-999', quantidade: 10 }],
    { 'mee-001': 99 }),
  { possuidas: 0, necessarias: 10, faltam: 10, percentual: 0 });
  assert.equal(posse([{ id: 'mee-999', quantidade: 2 }],
    { 'mee-999': 2 }).possuidas, 2, 'desconhecida: id exato conta');
  assert.equal(posse([{ id: 'zzz-999', quantidade: 2 }],
    { 'me01-130': 99 }).possuidas, 0,
  'necessidade fora do catálogo não casa por nome');
});

test('c15: principais/núcleo agrupam artes; carta diferente, não', () => {
  // Switch arte A em 2 listas + arte B em 2: com catálogo é uma
  // principal de núcleo (4/4); sem catálogo segue por id (2/4
  // cada, ajuste) — a tela precisa passar cardsById p/ agrupar.
  const listas = [0, 1, 2, 3].map((i) => ({ cartas: [
    { id: i < 2 ? 'me01-130' : 'me02-123', quantidade: 4 },
    { id: 'mee-001', quantidade: 56 }] }));
  const comCatalogo = cartasPrincipaisArquetipo(listas,
    { cardsById: en });
  const sw = comCatalogo.find((p) => p.copiasRecomendadas === 4);
  assert.equal(sw.listasPresente, 4);
  assert.equal(sw.nucleo, true);
  assert.ok(['me01-130', 'me02-123'].includes(sw.id));
  const semCatalogo = cartasPrincipaisArquetipo(listas);
  assert.equal(semCatalogo.filter((p) => !p.nucleo).length, 2);
  // % do núcleo com cópias de uma 3ª arte: 100%.
  assert.deepEqual(posseNucleoArquetipo(listas,
    { cardsById: en, colecao: { '30th-127': 4 } }),
  { possuidas: 60, necessarias: 60, faltam: 0, percentual: 100 });
  // Heracross diferentes divididos entre listas não viram núcleo.
  const heracross = [0, 1, 2, 3].map((i) => ({ cartas: [
    { id: i < 2 ? 'me06-001' : 'sv06-008', quantidade: 4 },
    { id: 'mee-001', quantidade: 56 }] }));
  const principais = cartasPrincipaisArquetipo(heracross,
    { cardsById: en });
  assert.equal(principais.filter((p) => p.nucleo).length, 1,
    'só a Energia Básica é núcleo');
});

test('c15: deck-base sai com a arte possuída, tetos preservados', () => {
  const listas = [0, 1, 2, 3].map((i) => ({ cartas: [
    { id: i < 2 ? 'me01-130' : 'me02-123', quantidade: 4 },
    { id: 'mee-001', quantidade: 56 }] }));
  // Só tem a 3ª arte (2) + uma das artes das listas (2): entra
  // 2+2 com os ids possuídos, nunca o id que ele não tem.
  const base = deckBaseDoNucleo(listas,
    { cardsById: en, colecao: { '30th-127': 2, 'me02-123': 2 } });
  const porId = Object.fromEntries(
    base.map((e) => [e.id, e.quantidade]));
  assert.deepEqual(porId,
    { 'mee-001': 56, '30th-127': 2, 'me02-123': 2 });
  // Sem cópia nenhuma do Switch: só a Energia Básica grátis.
  assert.deepEqual(deckBaseDoNucleo(listas,
    { cardsById: en, colecao: {} }),
  [{ id: 'mee-001', quantidade: 56 }]);
  // Teto de 4 por nome mesmo com artes de sobra (lista pede 4).
  const cheia = deckBaseDoNucleo(listas, { cardsById: en,
    colecao: { 'me01-130': 99, 'me02-123': 99, '30th-127': 99 } });
  assert.equal(cheia.filter((e) => e.id !== 'mee-001')
    .reduce((s, e) => s + e.quantidade, 0), 4);
});

test('c15: coleção malformada não derruba nem inventa posse', () => {
  for (const colecao of [null, 'abc', 42, []]) {
    assert.equal(posse([{ id: 'me01-130', quantidade: 4 }],
      colecao).possuidas, 0);
  }
  const p = posse([{ id: 'me01-130', quantidade: 1e308 }],
    { 'me02-123': { normal: 1e308 } });
  assert.ok(Number.isFinite(p.possuidas));
  assert.ok(Number.isFinite(p.percentual));
  assert.deepEqual(faltantesListaCompetitiva('abc',
    { cardsById: en, colecao: {} }), []);
});

test('c15: copiar lista troca p/ a arte possuída, falta mantém id', () => {
  const cartas = cartasListaComArtesPossuidas(
    [{ id: 'me01-130', quantidade: 4 },
     { id: 'mee-001', quantidade: 10 }],
    { cardsById: en, colecao: { 'me02-123': 3 } });
  const porId = Object.fromEntries(
    cartas.map((e) => [e.id, e.quantidade]));
  // 3 Switch da arte possuída + 1 faltante no id da lista.
  assert.deepEqual(porId,
    { 'me02-123': 3, 'me01-130': 1, 'mee-001': 10 });
});
