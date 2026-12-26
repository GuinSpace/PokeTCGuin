// v0.12 — coleções especiais do Padrão importadas (SFA/PRE/BLK/WHT):
// contagens por coleção/língua, 0 sem suporte, formato/marcas,
// pacotes especiais sem vazamento, marcadores e biblioteca 50/50.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { cardFormats } from '../jogo/js/core/format.js';
import {
  packPool, packPrice, isSpecialSet, isPackSet, openPack,
  rarityKey, packArtUrl, PACK_ART_LANGS,
} from '../jogo/js/core/packs.js';
import {
  avaliarListaCompetitiva, resolverCarta, indiceCatalogo,
} from '../jogo/js/core/competitivos.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) =>
  [l, ler(`../jogo/data/cartas.${l}.json`)]));
const efeitos = ler('../jogo/data/efeitos.json');
const colecoes = ler('../jogo/data/colecoes.json');
const marcadores = ler('../jogo/data/marcadores.json');
const NOVAS = { 'sv06.5': 99, 'sv08.5': 180, 'sv10.5b': 172, 'sv10.5w': 173 };

test('importação: 624 cartas novas, 3471/língua com promos, colecoes[0] segue me06', () => {
  assert.equal(colecoes[0].id, 'me06');
  for (const lang of LINGUAS) {
    const cat = catalogos[lang];
    assert.equal(Object.keys(cat).length, 3471, lang);
    for (const [set, n] of Object.entries(NOVAS)) {
      assert.equal(Object.values(cat)
        .filter((c) => c.setId === set).length, n, `${lang} ${set}`);
    }
    // Mesmos ids nas 6 línguas.
    assert.deepEqual(Object.keys(cat).sort(),
      Object.keys(catalogos.en).sort(), lang);
  }
  for (const set of Object.keys(NOVAS)) {
    assert.ok(colecoes.some((c) => c.id === set), set);
  }
});

test('suporte total: 0 cartas sem suporte nas 6 línguas', () => {
  for (const lang of LINGUAS) {
    const sem = Object.values(catalogos[lang])
      .filter((c) => cartaSemSuporte(c, efeitos));
    assert.deepEqual(sem.map((c) => c.id), [], lang);
  }
});

test('formato: H/I no Padrão, G só no Expandido, Pokégear legal', () => {
  const en = catalogos.en;
  assert.equal(en['sv10.5b-084'].name, 'Pokégear 3.0');
  assert.equal(cardFormats(en['sv10.5b-084']).padrao, true);
  // Reimpressões G de PRE/SFA/BLK ficam fora do Padrão.
  assert.equal(en['sv06.5-096'].regulationMark, 'G');
  assert.equal(cardFormats(en['sv06.5-096']).padrao, false);
  assert.equal(cardFormats(en['sv06.5-096']).expandido, true);
  assert.equal(cardFormats(en['sv10.5b-085']).padrao, false);
  const gPre = Object.values(en)
    .filter((c) => c.setId === 'sv08.5' && c.regulationMark === 'G');
  assert.equal(gPre.length, 29);
  assert.ok(gPre.every((c) => !cardFormats(c).padrao));
  const hi = Object.values(en).filter((c) =>
    Object.keys(NOVAS).includes(c.setId) &&
    ['H', 'I'].includes(c.regulationMark));
  assert.ok(hi.every((c) => cardFormats(c).padrao));
});

test('pacotes: especiais a 2000, pool sem vazamento BLK x WHT', () => {
  const en = catalogos.en;
  for (const set of Object.keys(NOVAS)) {
    assert.equal(isSpecialSet(set), true, set);
    assert.equal(isPackSet(set), true, set);
    assert.equal(packPrice(set), 2000, set);
    const pool = packPool(en, set);
    const ids = Object.values(pool).flat();
    assert.equal(ids.length, NOVAS[set], set);
    assert.ok(ids.every((id) => en[id].setId === set), set);
    let seed = 7;
    const rng = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const pack = openPack({ cardsById: en, setId: set, rng });
    assert.equal(pack.length, 10, set);
    assert.ok(pack.every((i) => en[i.id].setId === set), set);
  }
  // Black White Rare = equivalente Mega Hyper Rare p/ pacote/venda.
  assert.equal(rarityKey('Black White Rare'), 'megaHyperRare');
  assert.equal(rarityKey('Rara Preto e Branco'), 'megaHyperRare');
  assert.equal(rarityKey(catalogos['pt-BR']['sv10.5b-172']),
    'megaHyperRare');
});

test('fotos de pacote: arquivos existem, PRE pt-BR oficial (v0.12.3)', () => {
  for (const set of Object.keys(NOVAS)) {
    assert.ok(existsSync(new URL(
      `../jogo/img/pacotes/${set}.jpg`, import.meta.url)), set);
    for (const lang of PACK_ART_LANGS[set] || []) {
      assert.ok(existsSync(new URL(
        `../jogo/img/pacotes/${set}.${lang}.jpg`, import.meta.url)),
      `${set}.${lang}`);
    }
  }
  assert.equal(packArtUrl('sv08.5', 'pt-BR'), 'img/pacotes/sv08.5.pt-BR.jpg');
  assert.equal(packArtUrl('sv06.5', 'pt-BR'),
    'img/pacotes/sv06.5.pt-BR.jpg');
});

test('marcadores: SFA 5, PRE 56, BLK/WHT 0 (pokemontcg.io subtypes)', () => {
  const por = (p) => Object.entries(marcadores.cartas)
    .filter(([id]) => id.startsWith(`${p}-`));
  assert.equal(por('sv06.5').length, 5);
  assert.equal(por('sv08.5').length, 56);
  assert.equal(por('sv10.5b').length, 0);
  assert.equal(por('sv10.5w').length, 0);
  assert.deepEqual(marcadores.cartas['sv06.5-015'], ['Tera']);
  assert.deepEqual(marcadores.cartas['sv06.5-026'], ['Ancient']);
  assert.deepEqual(marcadores.cartas['sv06.5-009'], ['Future']);
});

test('biblioteca competitiva: 50/50 jogáveis, códigos novos resolvem', () => {
  const biblioteca = ler('../jogo/data/decks-competitivos.json');
  assert.equal(biblioteca.listas.length, 50);
  for (const lista of biblioteca.listas) {
    const a = avaliarListaCompetitiva(lista, {
      cardsById: catalogos.en,
      semSuporte: (id) => cartaSemSuporte(catalogos.en[id], efeitos),
    });
    assert.equal(a.jogavel, true, `${lista.arquetipo} ${lista.jogador}`);
    assert.deepEqual(lista.naoResolvidas, [], lista.id);
  }
  const indice = indiceCatalogo(catalogos);
  assert.equal(resolverCarta(
    { nome: "Pecharunt ex", codigo: 'SFA', numero: '39' }, indice).id,
  'sv06.5-039');
  assert.equal(resolverCarta(
    { nome: 'Pokégear 3.0', codigo: 'SVI', numero: '186' }, indice).id,
  'sv10.5b-084');
});
