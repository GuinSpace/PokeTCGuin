// v0.3 — importação da me05 Pitch Black / Escuridão Absoluta
// (penúltima coleção regular, 2026-07-17) mesclada aos catálogos sem
// apagar a me06 nem as Energias Básicas mee-001..008.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packPool, PACK_RARITY_KEYS } from '../jogo/js/core/packs.js';
import { createBattle, attackSupported, trainerSupported } from '../jogo/js/core/battle.js';
import { STANDARD_MARKS } from '../jogo/js/core/format.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LANGS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(
  LANGS.map((l) => [l, read(`../jogo/data/cartas.${l}.json`)]),
);
const en = catalogos.en;
const colecoes = read('../jogo/data/colecoes.json');
const efeitos = read('../jogo/data/efeitos.json');

const porPrefixo = (catalogo, prefixo) =>
  Object.keys(catalogo).filter((id) => id.startsWith(prefixo));

test('catálogos nas 6 línguas: era Mega Evolution completa + mee (8) + promos = 3471', () => {
  const idsEn = Object.keys(en).sort();
  for (const lang of LANGS) {
    const catalogo = catalogos[lang];
    assert.equal(Object.keys(catalogo).length, 3471, lang);
    assert.equal(porPrefixo(catalogo, 'me05-').length, 120, lang);
    assert.equal(porPrefixo(catalogo, 'me06-').length, 141, lang);
    assert.equal(porPrefixo(catalogo, 'mee-').length, 8, lang);
    // Mesmo conjunto de IDs em todas as línguas.
    assert.deepEqual(Object.keys(catalogo).sort(), idsEn, lang);
    for (const id of porPrefixo(catalogo, 'me05-')) {
      assert.equal(catalogo[id].setId, 'me05', `${lang} ${id}`);
      assert.ok(catalogo[id].name, `${lang} ${id} sem nome`);
    }
  }
});

test('colecoes.json: mais nova primeiro (era completa), nomes por língua', () => {
  assert.deepEqual(colecoes.map((c) => c.id),
    ['me06', '30th', '30th-c', 'me05', 'me04', 'me03', 'me02.5', 'me02',
      'me01', 'mep', 'sv10.5b', 'sv10.5w', 'sv10', 'sv09', 'sv08.5', 'sv08',
      'sv07', 'sv06.5', 'sv06', 'sv05', 'svp']);
  const me05 = colecoes.find((c) => c.id === 'me05');
  assert.equal(me05.lancamento, '2026-07-17');
  assert.equal(me05.totalCartas, 120);
  assert.deepEqual(me05.nome, {
    'pt-BR': 'Escuridão Absoluta',
    en: 'Pitch Black',
    es: 'Oscuridad Absoluta',
    fr: 'Nuit Noire',
    de: 'Dunkelnacht',
    it: 'Buio Pesto',
  });
  // colecoes[0] é a coleção mais nova (pacotes iniciais).
  assert.equal(colecoes[0].nome.en, 'Delta Reign');
  assert.ok(colecoes[0].lancamento > me05.lancamento);
});

test('me05 no Padrão atual: regulationMark J (117) e I (3 reimpressões)', () => {
  const me05 = Object.values(en).filter((c) => c.id.startsWith('me05-'));
  const marcas = {};
  for (const c of me05) {
    assert.ok(STANDARD_MARKS.includes(c.regulationMark), `${c.id} marca ${c.regulationMark}`);
    marcas[c.regulationMark] = (marcas[c.regulationMark] || 0) + 1;
  }
  assert.deepEqual(marcas, { J: 117, I: 3 });
  assert.deepEqual(
    me05.filter((c) => c.regulationMark === 'I').map((c) => c.id),
    ['me05-104', 'me05-107', 'me05-110'],
  );
});

test('packPool da me05 por raridade (EN e PT): 120 cartas, sem mee-*', () => {
  const esperado = {
    common: 37, uncommon: 26, rare: 11, doubleRare: 10, ultraRare: 18,
    illustrationRare: 11, specialIllustrationRare: 6, megaHyperRare: 1,
  };
  for (const lang of ['en', 'pt-BR']) {
    const pool = packPool(catalogos[lang], 'me05');
    assert.deepEqual(Object.keys(pool), PACK_RARITY_KEYS, lang);
    for (const [chave, qtd] of Object.entries(esperado)) {
      assert.equal(pool[chave].length, qtd, `${lang} ${chave}`);
    }
    const todos = Object.values(pool).flat();
    assert.equal(todos.length, 120, lang);
    assert.ok(todos.every((id) => id.startsWith('me05-')), lang);
    // Energias Especiais da coleção saem no slot raro.
    assert.ok(pool.rare.includes('me05-083'), lang); // Shadowy Darkness Energy
    assert.ok(pool.rare.includes('me05-084'), lang); // Voltaic Lightning Energy
  }
  // Pool da me06 continua intacto depois da mescla.
  assert.equal(Object.values(packPool(en, 'me06')).flat().length, 141);
});

test('evolveFrom presente em toda evolução da me05, nas 6 línguas', () => {
  const evolucoes = Object.values(en).filter(
    (c) => c.id.startsWith('me05-') && c.category === 'Pokemon' && c.stage !== 'Basic',
  );
  assert.equal(evolucoes.length, 47);
  for (const lang of LANGS) {
    for (const c of evolucoes) {
      assert.ok(catalogos[lang][c.id].evolveFrom, `${lang} ${c.id} ${c.name}`);
    }
  }
  // Valores EN (o motor compara com o nome do catálogo en), incluindo
  // Mega que pula estágio e fósseis que viram Pokémon.
  const esperado = {
    'me05-004': 'Fomantis', 'me05-008': 'Braixen', 'me05-020': 'Brionne',
    'me05-026': 'Charjabug', 'me05-031': 'Slowpoke',
    'me05-038': 'Lampent', 'me05-041': 'Primeape',
    'me05-044': 'Antique Skull Fossil', 'me05-061': 'Antique Armor Fossil',
    'me05-062': 'Shieldon', 'me05-065': 'Drilbur', 'me05-070': 'Type: Null',
  };
  for (const [id, de] of Object.entries(esperado)) {
    assert.equal(en[id].evolveFrom, de, id);
  }
  // Nenhuma evolução da me06 perdeu o evolveFrom na mescla.
  for (const c of Object.values(en)) {
    if (c.id.startsWith('me06-') && c.category === 'Pokemon' && c.stage !== 'Basic') {
      assert.ok(c.evolveFrom, `${c.id} ${c.name}`);
    }
  }
});

// Ataques da me05 com definição estruturada em efeitos.json (só onde o
// vocabulário atual do motor cobre o texto fielmente).
const ATAQUES_DEFINIDOS = {
  'me05-003': [0], 'me05-085': [0], // Fomantis: dano em si mesmo
  'me05-007': [0], // Heatran: queimado
  'me05-008': [1], // Mega Delphox ex: queimado + confuso
  'me05-009': [1], // Sizzlipede: Bug Out (revelar fundo do deck)
  'me05-010': [1], // Centiskorch: dano em si mesmo
  'me05-021': [0], // Finizen: curar si mesmo
  'me05-023': [0], // Electrike: comprar 1
  'me05-028': [0], // Miraidon: dano em si mesmo
  'me05-034': [0], // Banette: buscar 1 carta qualquer
  'me05-037': [0], // Lampent: buscar até 3 Lampent p/ banco
  'me05-041': [0], // Annihilape: 50 num Pokémon do banco
  'me05-044': [0], // Cranidos: trocar ativo do oponente
  'me05-051': [0], // Inkay: buscar Item
  'me05-052': [0], // Malamar: confuso
  'me05-055': [1], 'me05-102': [1], 'me05-117': [1], // Morpeko ex: dano por contador
};

test('efeitos.json: definições me05 existem e o motor marca como suportadas', () => {
  const deck = Array(20).fill('me05-003');
  const state = createBattle({ deckA: deck, deckB: deck, cards: en, effects: efeitos, seed: 7 });
  for (const [id, indices] of Object.entries(ATAQUES_DEFINIDOS)) {
    assert.ok(efeitos[id]?.ataques, `${id} sem definição em efeitos.json`);
    for (const i of indices) {
      assert.ok(efeitos[id].ataques[String(i)], `${id} ataque ${i} sem definição`);
      assert.ok(en[id].attacks[i].effect, `${id} ataque ${i} deveria ter texto`);
      assert.equal(attackSupported(state, { id }, i), true, `${id} ataque ${i}`);
    }
  }
  // v0.5: suporte completo — toda carta me05 tem definição.
  const definidos = Object.keys(efeitos).filter((id) => id.startsWith('me05-'));
  assert.ok(definidos.length >= 107); // resto é dano puro, sem efeito
  assert.equal(attackSupported(state, { id: 'me05-002' }, 0), true);
  assert.equal(attackSupported(state, { id: 'me05-046' }, 0), true);
  // Ataque sem texto de efeito é suportado (só dano).
  assert.equal(attackSupported(state, { id: 'me05-013' }, 0), true); // Goldeen Pierce
});

test('Treinadores da me05: texto effect no catálogo, todos suportados (v0.5)', () => {
  const deck = Array(20).fill('me05-003');
  const state = createBattle({ deckA: deck, deckB: deck, cards: en, effects: efeitos, seed: 7 });
  const treinadores = Object.values(en).filter(
    (c) => c.id.startsWith('me05-') && c.category === 'Trainer',
  );
  assert.equal(treinadores.length, 23);
  for (const c of treinadores) {
    // A TCGdex traz o texto dos Treinadores da me05 em todas as línguas
    // (diferente da me06): o pop-up pode mostrar o effect importado.
    for (const lang of LANGS) {
      assert.ok(catalogos[lang][c.id].effect, `${lang} ${c.id} sem effect`);
    }
    assert.equal(trainerSupported(state, c.id), true, c.id);
  }
});
