// v0.6 — construtor sem pop-up no hover, coleções da era Mega Evolution,
// loja de pacotes com foto real e modo IA vs IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn } from '../jogo/js/core/ai.js';
import {
  packPrice, isSpecialSet, openPack, SPECIAL_SETS,
} from '../jogo/js/core/packs.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const colecoes = read('../jogo/data/colecoes.json');

const ESPERADO = {
  me01: 188, me02: 130, 'me02.5': 295, me03: 124, me04: 122,
  me05: 120, '30th': 161, '30th-c': 30, me06: 141,
};

test('catálogo: era Mega Evolution completa nas 6 línguas (3471/língua)', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    const catalogo = read(`../jogo/data/cartas.${lang}.json`);
    assert.equal(Object.keys(catalogo).length, 3471, lang);
    for (const [setId, total] of Object.entries(ESPERADO)) {
      const n = Object.values(catalogo)
        .filter((c) => c.setId === setId).length;
      assert.equal(n, total, `${lang} ${setId}`);
    }
  }
  assert.deepEqual(colecoes.map((c) => c.id),
    ['me06', '30th', '30th-c', 'me05', 'me04', 'me03', 'me02.5', 'me02',
      'me01', 'mep', 'sv10.5b', 'sv10.5w', 'sv10', 'sv09', 'sv08.5', 'sv08',
      'sv07', 'sv06.5', 'sv06', 'sv05', 'svp']);
  // dexId/evolveFrom presentes onde aplicável.
  for (const c of Object.values(cards)) {
    if (c.category === 'Pokemon') assert.ok(c.dexId, `${c.id} sem dexId`);
    if (c.stage && c.stage !== 'Basic') {
      assert.ok(c.evolveFrom, `${c.id} sem evolveFrom`);
    }
  }
});

test('preços: especial 2.000, regular e 30th 1.000', () => {
  for (const setId of SPECIAL_SETS) {
    assert.equal(isSpecialSet(setId), true);
    assert.equal(packPrice(setId), setId === '30th' ? 1000 : 2000, setId);
  }
  for (const setId of ['me01', 'me02', 'me03', 'me04', 'me05', 'me06']) {
    assert.equal(packPrice(setId), 1000, setId);
  }
});

test('pacote de cada coleção abre no tamanho do booster dela', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (const setId of Object.keys(ESPERADO)) {
    for (let i = 0; i < 50; i++) {
      const pack = openPack({ cardsById: cards, setId, rng });
      assert.equal(pack.length,
        setId === '30th' ? 5 : setId === '30th-c' ? 3 : 10, setId);
      for (const item of pack) {
        assert.ok(item.id.startsWith(`${setId}-`) ||
          (setId === '30th' && item.id.startsWith('30th-c-')),
          `${setId}: ${item.id}`);
      }
    }
  }
});

test('loja: foto real de cada pacote empacotada + fontes documentadas', () => {
  for (const setId of Object.keys(ESPERADO)) {
    const caminho = new URL(`../jogo/img/pacotes/${setId}.jpg`, import.meta.url);
    assert.ok(existsSync(caminho), `falta foto do pacote ${setId}`);
  }
  const fontes = readText('../jogo/img/pacotes/FONTES.md');
  for (const setId of Object.keys(ESPERADO)) {
    assert.ok(fontes.includes(setId), `FONTES.md sem ${setId}`);
  }
  const main = readText('../jogo/js/main.js');
  assert.ok(main.includes('packArtUrl(col.id, lang())')); // v0.7: arte na língua
  assert.ok(main.includes('packPrice(col.id)'));
});

test('construtor: leitura só no clique, pop-up centralizado, sem hover', () => {
  const main = readText('../jogo/js/main.js');
  const css = readText('../jogo/css/app.css');
  assert.ok(!main.includes("addEventListener('mouseenter'"),
    'não pode abrir leitura no hover');
  assert.ok(!main.includes("addEventListener('mouseover'"));
  assert.ok(css.includes('.editor-preview { left:50%; top:50%; ' +
    'transform:translate(-50%,-50%); }'));
});

test('IA vs IA: partida automática termina sozinha (decks iniciais)', () => {
  for (const [a, b] of [['grama', 'fogo'], ['fogo', 'agua'], ['agua', 'grama']]) {
    const state = createBattle({
      deckA: expandDeck(decks[a].cartas),
      deckB: expandDeck(decks[b].cartas),
      cards, efeitos, iaA: true, iaB: true, seed: 7,
    });
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      assert.ok(!state.pendente, 'pendente sem resolver no IA vs IA');
    }
    assert.equal(state.fase, 'fim', `${a} vs ${b} não terminou`);
    assert.ok([0, 1].includes(state.vencedor));
  }
});

test('cobertura de efeitos das coleções novas (honesta, com selo)', () => {
  // me05/me06 continuam completas; nas novas, parte suportada e o resto
  // marcado sem suporte (nunca inventado).
  for (const setId of ['me05', 'me06']) {
    const sem = Object.values(cards)
      .filter((c) => c.setId === setId && cartaSemSuporte(c, efeitos));
    assert.equal(sem.length, 0, setId);
  }
  for (const setId of ['me01', 'me02', 'me02.5', 'me03', 'me04', '30th']) {
    const cs = Object.values(cards).filter((c) => c.setId === setId);
    const com = cs.filter((c) => !cartaSemSuporte(c, efeitos));
    assert.ok(com.length > 20, `${setId}: só ${com.length} suportadas`);
  }
});

test('strings v0.6 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.keys(STRINGS);
  const base = Object.keys(STRINGS['pt-BR']).length;
  for (const lingua of linguas) {
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
    assert.equal(Object.keys(STRINGS[lingua]).length, base, lingua);
    for (const chave of ['iaVsIa', 'pausar', 'continuar', 'encerrarDisputa',
      'lojaPacotes', 'colecaoEspecial', 'assistirPartida']) {
      assert.ok(STRINGS[lingua][chave], `${lingua} sem ${chave}`);
    }
  }
});
