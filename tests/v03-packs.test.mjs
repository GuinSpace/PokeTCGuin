import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PACK_PRICE, PACK_SIZE, RARITY_KEYS, PACK_RARITY_KEYS, rarityKey, packPool, openPack,
  sellValue, normalizeCollection, collectionCount, addToCollection,
  sellFromCollection, excessCopies, rivalReceivePack,
} from '../jogo/js/core/packs.js';
import { deckTotal, validateDeck, copiesUsedInDecks } from '../jogo/js/core/decks.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const cardsPt = read('../jogo/data/cartas.pt-BR.json');
const decksIniciais = read('../jogo/data/decks-iniciais.json');

// RNG semeado (mulberry32) para testes estatísticos determinísticos.
function rngSemeado(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('rarityKey mapeia raridades EN e PT, desconhecida vira common', () => {
  const casos = [
    ['Common', 'common'], ['Comum', 'common'],
    ['Uncommon', 'uncommon'], ['Incomum', 'uncommon'],
    ['Rare', 'rare'], ['Rara', 'rare'],
    ['Double rare', 'doubleRare'], ['Rara Dupla', 'doubleRare'],
    ['Ultra Rare', 'ultraRare'], ['Ultra Rara', 'ultraRare'],
    ['Illustration rare', 'illustrationRare'], ['Ilustração Rara', 'illustrationRare'],
    ['Special illustration rare', 'specialIllustrationRare'],
    ['Ilustração Rara Especial', 'specialIllustrationRare'],
    ['Ilustração Especial Rara', 'specialIllustrationRare'],
    ['Mega Hyper Rare', 'megaHyperRare'], ['Mega Hiper Raro', 'megaHyperRare'],
  ];
  for (const [raridade, chave] of casos) {
    assert.equal(rarityKey({ rarity: raridade }), chave, raridade);
  }
  assert.equal(rarityKey({ rarity: '???' }), 'common');
  assert.equal(rarityKey(null), 'common');
  assert.equal(rarityKey({}), 'common');
  // Toda carta real dos catálogos EN/PT cai numa chave conhecida.
  for (const catalogo of [cards, cardsPt]) {
    for (const carta of Object.values(catalogo)) {
      assert.ok(RARITY_KEYS.includes(rarityKey(carta)), carta.id);
    }
  }
});

test('packPool da me06: só a coleção, sem energias básicas mee-*', () => {
  const pool = packPool(cards, 'me06');
  assert.deepEqual(Object.keys(pool), PACK_RARITY_KEYS);
  assert.equal(pool.common.length, 50);
  assert.equal(pool.uncommon.length, 33);
  assert.equal(pool.rare.length, 10);
  assert.equal(pool.doubleRare.length, 10);
  assert.equal(pool.ultraRare.length, 17);
  assert.equal(pool.illustrationRare.length, 14);
  assert.equal(pool.specialIllustrationRare.length, 6);
  assert.equal(pool.megaHyperRare.length, 1);
  const todos = Object.values(pool).flat();
  assert.equal(todos.length, 141);
  assert.ok(todos.every((id) => id.startsWith('me06-')));
});

test('openPack: 10 cartas, slots 4 comuns/3 incomuns/2 reverse/1 raro', () => {
  assert.equal(PACK_PRICE, 1000);
  assert.equal(PACK_SIZE, 10);
  const rng = rngSemeado(42);
  for (let n = 0; n < 500; n++) {
    const pack = openPack({ cardsById: cards, setId: 'me06', rng });
    assert.equal(pack.length, 10);
    assert.deepEqual(pack.map((i) => i.slot),
      ['comum', 'comum', 'comum', 'comum', 'incomum', 'incomum', 'incomum', 'reverse', 'reverse', 'raro']);
    const raridade = (i) => rarityKey(cards[i.id]);
    for (const item of pack.slice(0, 4)) {
      assert.equal(raridade(item), 'common');
      assert.equal(item.variante, 'normal');
    }
    for (const item of pack.slice(4, 7)) {
      assert.equal(raridade(item), 'uncommon');
      assert.equal(item.variante, 'normal');
    }
    for (const item of pack.slice(7, 9)) {
      assert.ok(['reverse', 'foil'].includes(item.variante));
      // Reverse de comum/incomum/rara; foil só Illustration Rare ou acima.
      if (item.variante === 'reverse') {
        assert.ok(['common', 'uncommon', 'rare'].includes(raridade(item)));
      } else {
        assert.ok(['illustrationRare', 'specialIllustrationRare', 'megaHyperRare']
          .includes(raridade(item)));
      }
    }
    const raro = pack[9];
    assert.ok(['rare', 'doubleRare', 'ultraRare'].includes(raridade(raro)),
      'slot raro é sempre rara ou superior');
    assert.equal(raro.variante, 'foil');
    assert.ok(pack.every((i) => !i.id.startsWith('mee-')), 'sem energia no pacote');
    // Sem repetir a mesma carta no mesmo slot.
    for (const slot of ['comum', 'incomum', 'reverse']) {
      const ids = pack.filter((i) => i.slot === slot).map((i) => i.id);
      assert.equal(new Set(ids).size, ids.length, `slot ${slot} sem duplicata`);
    }
  }
});

test('pull rates em 20.000 pacotes ficam nas faixas da era Mega Evolution', () => {
  // Referência (TCGplayer, Mega Evolution, por pacote): Double Rare
  // 20,91%, Ultra Rare 8,23%, Illustration Rare 10,89%, Special
  // Illustration Rare 0,99%, Mega Hyper Rare ~0,08%. Faixas abaixo são
  // largas (± vários desvios) para não quebrar com outra semente.
  const rng = rngSemeado(20261218);
  const N = 20000;
  const contagem = Object.fromEntries(RARITY_KEYS.map((k) => [k, 0]));
  let raroSempreRaraOuMais = true;
  for (let n = 0; n < N; n++) {
    const pack = openPack({ cardsById: cards, setId: 'me06', rng });
    for (const item of pack) contagem[rarityKey(cards[item.id])]++;
    const raro = rarityKey(cards[pack[9].id]);
    if (!['rare', 'doubleRare', 'ultraRare'].includes(raro)) raroSempreRaraOuMais = false;
  }
  const taxa = (k) => contagem[k] / N; // cartas dessa raridade por pacote
  assert.ok(raroSempreRaraOuMais);
  assert.ok(taxa('doubleRare') > 0.18 && taxa('doubleRare') < 0.24,
    `doubleRare ${taxa('doubleRare')}`);
  assert.ok(taxa('ultraRare') > 0.065 && taxa('ultraRare') < 0.10,
    `ultraRare ${taxa('ultraRare')}`);
  assert.ok(taxa('illustrationRare') > 0.09 && taxa('illustrationRare') < 0.13,
    `illustrationRare ${taxa('illustrationRare')}`);
  assert.ok(taxa('specialIllustrationRare') > 0.005 && taxa('specialIllustrationRare') < 0.016,
    `specialIllustrationRare ${taxa('specialIllustrationRare')}`);
  // Mega Hyper Rare: bem rara (<1% dos pacotes), mas existe.
  assert.ok(contagem.megaHyperRare >= 1, 'mega hiper rara sai alguma vez');
  assert.ok(taxa('megaHyperRare') < 0.01, `megaHyperRare ${taxa('megaHyperRare')}`);
  // Ultra ou acima (ultra+ilustração+especial+mega): ~20% por pacote.
  const ultraOuMais = taxa('ultraRare') + taxa('illustrationRare') +
    taxa('specialIllustrationRare') + taxa('megaHyperRare');
  assert.ok(ultraOuMais > 0.17 && ultraOuMais < 0.235, `ultra+ ${ultraOuMais}`);
});

test('sellValue: valores do plano, reverse/foil multiplica 1,5', () => {
  const esperado = {
    Common: 10, Uncommon: 30, Rare: 80, 'Double rare': 250,
    'Ultra Rare': 500, 'Illustration rare': 700,
    'Special illustration rare': 1500, 'Mega Hyper Rare': 2500,
  };
  for (const [raridade, valor] of Object.entries(esperado)) {
    assert.equal(sellValue({ rarity: raridade }, 'normal'), valor, raridade);
    assert.equal(sellValue({ rarity: raridade }, 'foil'), Math.round(valor * 1.5), raridade);
    assert.equal(sellValue({ rarity: raridade }, 'reverse'), Math.round(valor * 1.5), raridade);
  }
  assert.equal(sellValue({ rarity: 'Common' }), 10, 'variante padrão é normal');
});

test('normalizeCollection converte formato antigo sem mutar o original', () => {
  const antiga = { 'me06-001': 3, 'me06-002': 0 };
  const nova = normalizeCollection(antiga);
  assert.deepEqual(nova, {
    'me06-001': { normal: 3, reverse: 0, foil: 0, favorito: false },
  });
  assert.deepEqual(antiga, { 'me06-001': 3, 'me06-002': 0 }, 'original intacto');
  const mista = normalizeCollection({
    a: { normal: 1, reverse: 2, foil: 1, favorito: true },
    b: 2,
    c: { normal: 0, reverse: 0, foil: 0, favorito: true },
  });
  assert.deepEqual(mista.a, { normal: 1, reverse: 2, foil: 1, favorito: true });
  assert.deepEqual(mista.b, { normal: 2, reverse: 0, foil: 0, favorito: false });
  assert.ok(mista.c, 'favorita sem cópias mantém a marcação');
  assert.deepEqual(normalizeCollection(null), {});
  assert.equal(collectionCount(antiga, 'me06-001'), 3);
  assert.equal(collectionCount(mista, 'a'), 4);
  assert.equal(collectionCount(mista, 'inexistente'), 0);
});

test('addToCollection soma variantes e aponta cartas novas', () => {
  const antes = { 'me06-001': 2 };
  const { colecao, novas } = addToCollection(antes, [
    { id: 'me06-001', variante: 'reverse' },
    { id: 'me06-010', variante: 'foil' },
    { id: 'me06-010', variante: 'normal' },
    { id: 'me06-011', variante: 'normal' },
  ]);
  assert.deepEqual(novas, ['me06-010', 'me06-011']);
  assert.deepEqual(colecao['me06-001'],
    { normal: 2, reverse: 1, foil: 0, favorito: false });
  assert.deepEqual(colecao['me06-010'],
    { normal: 1, reverse: 0, foil: 1, favorito: false });
  assert.deepEqual(antes, { 'me06-001': 2 }, 'original intacto');
  assert.equal(collectionCount(colecao, 'me06-010'), 2);
});

test('sellFromCollection respeita protegidoAte e paga por variante', () => {
  const colecao = { 'me06-001': { normal: 6, reverse: 0, foil: 0, favorito: false } };
  // 6 cópias, 4 protegidas (deck): só vende 2, mesmo pedindo 5.
  const venda = sellFromCollection(colecao, {
    id: 'me06-001', variante: 'normal', quantidade: 5,
    cardsById: cards, protegidoAte: 4,
  });
  assert.equal(venda.vendidas, 2);
  assert.equal(venda.moedas, 20); // comum normal = 10
  assert.equal(collectionCount(venda.colecao, 'me06-001'), 4);
  assert.equal(collectionCount(colecao, 'me06-001'), 6, 'original intacto');

  const ultra = Object.values(cards).find((c) => rarityKey(c) === 'ultraRare');
  const vendaFoil = sellFromCollection({ [ultra.id]: { normal: 0, reverse: 0, foil: 2 } }, {
    id: ultra.id, variante: 'foil', quantidade: 1, cardsById: cards,
  });
  assert.equal(vendaFoil.vendidas, 1);
  assert.equal(vendaFoil.moedas, 750); // 500 × 1,5

  const nada = sellFromCollection({}, {
    id: 'me06-001', variante: 'normal', quantidade: 1, cardsById: cards,
  });
  assert.deepEqual(nada, { colecao: {}, moedas: 0, vendidas: 0 });
});

test('excessCopies vende normais primeiro, preserva foil e cópias de deck', () => {
  const colecao = {
    // 9 cópias, limite 4: sobram 5, todas das normais.
    a: { normal: 5, reverse: 2, foil: 2, favorito: false },
    // 8 cópias, limite 4: sobram 4 = 2 normais + 2 reverse, foil fica.
    b: { normal: 2, reverse: 3, foil: 3, favorito: false },
    // Deck usa 6: limite sobe para 6, sobram só 2.
    c: { normal: 8, reverse: 0, foil: 0, favorito: false },
    // Favorita nunca entra na venda de repetidas.
    d: { normal: 10, reverse: 0, foil: 0, favorito: true },
    // Dentro do limite: nada.
    e: { normal: 4, reverse: 0, foil: 0, favorito: false },
  };
  const decks = [{ id: 'd1', nome: 'Deck', cartas: [{ id: 'c', quantidade: 6 }] }];
  const excesso = excessCopies(colecao, decks);
  assert.deepEqual(excesso, [
    { id: 'a', variante: 'normal', quantidade: 5 },
    { id: 'b', variante: 'normal', quantidade: 2 },
    { id: 'b', variante: 'reverse', quantidade: 2 },
    { id: 'c', variante: 'normal', quantidade: 2 },
  ]);
});

test('rivalReceivePack guarda até 4 e descarta o excedente', () => {
  const rival = { inventario: { 'me06-001': 3 }, excedentes: {} };
  const r = rivalReceivePack(rival, [
    { id: 'me06-001', variante: 'normal' },
    { id: 'me06-001', variante: 'reverse' },
    { id: 'me06-010', variante: 'foil' },
  ]);
  assert.equal(collectionCount(r.inventario, 'me06-001'), 4, 'teto de 4');
  assert.deepEqual(r.inventario['me06-001'],
    { normal: 4, reverse: 0, foil: 0, favorito: false });
  assert.deepEqual(r.excedentes['me06-001'],
    { normal: 0, reverse: 1, foil: 0, favorito: false });
  assert.deepEqual(r.descartadas, [{ id: 'me06-001', variante: 'reverse', quantidade: 1 }]);
  assert.equal(collectionCount(r.inventario, 'me06-010'), 1);
  assert.deepEqual(rival.inventario, { 'me06-001': 3 }, 'rival original intacto');

  // Pacote inteiro de repetidas: excedente agrega por variante.
  const cheio = rivalReceivePack(
    { inventario: { x: { normal: 4, reverse: 0, foil: 0 } }, excedentes: { x: 1 } },
    [{ id: 'x', variante: 'foil' }, { id: 'x', variante: 'foil' }],
  );
  assert.deepEqual(cheio.descartadas, [{ id: 'x', variante: 'foil', quantidade: 2 }]);
  assert.equal(collectionCount(cheio.excedentes, 'x'), 3);
});

// Catálogo sintético para as regras de deck.
function catalogoSintetico() {
  const catalogo = {
    'mee-001': {
      id: 'mee-001', name: 'Grass Energy', category: 'Energy',
      energyType: 'Basic', basicEnergy: true, rarity: 'Common',
    },
    'treino-1': {
      id: 'treino-1', name: 'Poção', category: 'Trainer',
      rarity: 'Common', regulationMark: 'J',
    },
    // Mesmo nome, ids diferentes: contam juntas no limite de 4.
    'dup-1': {
      id: 'dup-1', name: 'Sprigatito', category: 'Pokemon', stage: 'Basic',
      rarity: 'Common', regulationMark: 'J',
    },
    'dup-2': {
      id: 'dup-2', name: 'Sprigatito', category: 'Pokemon', stage: 'Basic',
      rarity: 'Illustration rare', regulationMark: 'J',
    },
  };
  for (let i = 1; i <= 15; i++) {
    catalogo[`poke-${i}`] = {
      id: `poke-${i}`, name: `Poke ${i}`, category: 'Pokemon', stage: 'Basic',
      rarity: 'Common', regulationMark: 'J',
    };
  }
  return catalogo;
}

const deckValidoSintetico = () => Array.from({ length: 15 }, (_, i) => (
  { id: `poke-${i + 1}`, quantidade: 4 }
));

test('validateDeck: deck de 60 válido, total e selo', () => {
  const catalogo = catalogoSintetico();
  const deck = deckValidoSintetico();
  assert.equal(deckTotal(deck), 60);
  const r = validateDeck(deck, { cardsById: catalogo });
  assert.deepEqual(r, { valido: true, total: 60, erros: [], selo: 'padrao' });

  const curto = validateDeck(deck.slice(0, 14), { cardsById: catalogo });
  assert.equal(curto.valido, false);
  assert.equal(curto.total, 56);
  assert.deepEqual(curto.erros, ['total']);
  assert.equal(curto.selo, 'invalido');
});

test('validateDeck: cópias por nome, básico, desconhecida, energia ilimitada', () => {
  const catalogo = catalogoSintetico();

  // 3 + 2 do mesmo nome (ids diferentes) = 5 cópias.
  const copias = validateDeck([
    { id: 'dup-1', quantidade: 3 }, { id: 'dup-2', quantidade: 2 },
    { id: 'mee-001', quantidade: 55 },
  ], { cardsById: catalogo });
  assert.deepEqual(copias.erros, ['copias']);
  assert.equal(copias.selo, 'invalido');

  const semBasico = validateDeck([
    { id: 'treino-1', quantidade: 4 }, { id: 'mee-001', quantidade: 56 },
  ], { cardsById: catalogo });
  assert.deepEqual(semBasico.erros, ['semBasico']);

  const desconhecida = validateDeck([
    { id: 'poke-1', quantidade: 4 }, { id: 'xxx-999', quantidade: 1 },
    { id: 'mee-001', quantidade: 55 },
  ], { cardsById: catalogo });
  assert.deepEqual(desconhecida.erros, ['cartaDesconhecida']);

  // Energia Básica ilimitada, inclusive o apelido antigo energia-basica-*.
  for (const energia of ['mee-001', 'energia-basica-grama']) {
    const r = validateDeck([
      { id: 'poke-1', quantidade: 4 }, { id: energia, quantidade: 56 },
    ], { cardsById: catalogo });
    assert.equal(r.valido, true, energia);
    assert.deepEqual(r.erros, []);
  }
});

test('validateDeck: coleção compartilhada entre decks da Carreira', () => {
  const catalogo = catalogoSintetico();
  const deck = deckValidoSintetico();
  const colecao = Object.fromEntries(deck.map((e) => [e.id, e.quantidade]));

  // Dois decks iguais com as mesmas 4 cópias: os dois valem, porque a
  // coleção é compartilhada e deck não consome cópia.
  for (let i = 0; i < 2; i++) {
    const r = validateDeck(deck, { cardsById: catalogo, colecao, exigirColecao: true });
    assert.equal(r.valido, true);
  }

  const faltando = { ...colecao, 'poke-1': 3 };
  const r = validateDeck(deck, {
    cardsById: catalogo, colecao: faltando, exigirColecao: true,
  });
  assert.deepEqual(r.erros, ['colecao']);
  // Sem exigir coleção (modo Livre), o mesmo deck vale.
  assert.equal(validateDeck(deck, { cardsById: catalogo }).valido, true);

  // Energia Básica não precisa estar na coleção.
  const comEnergia = validateDeck([
    { id: 'poke-1', quantidade: 4 }, { id: 'mee-001', quantidade: 56 },
  ], { cardsById: catalogo, colecao: { 'poke-1': 4 }, exigirColecao: true });
  assert.equal(comEnergia.valido, true);
});

test('validateDeck com deck inicial real e copiesUsedInDecks', () => {
  const deck = decksIniciais.grama.cartas;
  const r = validateDeck(deck, { cardsById: cards });
  assert.equal(r.valido, true);
  assert.equal(r.total, 60);
  assert.equal(r.selo, 'padrao');

  const decks = [
    { id: 'a', cartas: [{ id: 'x', quantidade: 2 }, { id: 'x', quantidade: 2 }, { id: 'y', quantidade: 1 }] },
    { id: 'b', cartas: [{ id: 'x', quantidade: 3 }] },
  ];
  assert.equal(copiesUsedInDecks(decks, 'x'), 4, 'maior uso num único deck');
  assert.equal(copiesUsedInDecks(decks, 'y'), 1);
  assert.equal(copiesUsedInDecks(decks, 'z'), 0);
  assert.equal(copiesUsedInDecks([], 'x'), 0);
});
