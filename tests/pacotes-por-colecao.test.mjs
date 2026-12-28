// Pacotes por coleção (2026-12-28): quantidade e probabilidade
// do booster de cada coleção, não padrão único.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PACK_CONFIGS, packSize, packRarityKey, openPack,
} from '../jogo/js/core/packs.js';

const en = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const colecoes = JSON.parse(readFileSync(
  new URL('../jogo/data/colecoes.json', import.meta.url), 'utf8'));

function rngSeed(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('toda coleção com pacote tem configuração própria com fonte', () => {
  for (const col of colecoes) {
    if (['svp', 'mep', 'mee'].includes(col.id)) continue;
    assert.ok(PACK_CONFIGS[col.id], col.id);
    assert.ok(PACK_CONFIGS[col.id].fonte, col.id);
  }
  assert.equal(packSize('30th'), 5);
  assert.equal(packSize('30th-c'), 3);
  for (const id of Object.keys(PACK_CONFIGS)) {
    if (!id.startsWith('30th')) assert.equal(packSize(id), 10, id);
  }
});

test('taxas medidas por coleção (simulação semeada)', () => {
  // Esperado %/pacote das fontes em PACK_CONFIGS; tolerância larga.
  const casos = {
    'sv05': { aceSpec: 5.0, doubleRare: 16.83, illustrationRare: 7.72 },
    'sv09': { aceSpec: 0, doubleRare: 20.29, illustrationRare: 8.50 },
    'sv08.5': { aceSpec: 4.68, illustrationRare: 0, specialIllustrationRare: 2.22 },
    'sv10.5b': { illustrationRare: 16.39, doubleRare: 21.11, ultraRare: 5.83 },
    'me01': { doubleRare: 20.91, specialIllustrationRare: 0.99 },
    'me02.5': { megaAttackRare: 3.47, ultraRare: 4.81, illustrationRare: 11.25 },
    '30th': { pikachuRare: 100, doubleRare: 21.02, illustrationRare: 19.72, classic: 10.15 },
  };
  for (const [setId, esperado] of Object.entries(casos)) {
    const rng = rngSeed(20261228);
    const N = 8000;
    const cont = {};
    for (let i = 0; i < N; i++) {
      const pack = openPack({ cardsById: en, setId, rng });
      assert.equal(pack.length, packSize(setId), setId);
      for (const k of new Set(pack.map((x) => packRarityKey(en[x.id])))) {
        cont[k] = (cont[k] || 0) + 1;
      }
    }
    for (const [k, pct] of Object.entries(esperado)) {
      const medido = (cont[k] || 0) / N * 100;
      assert.ok(Math.abs(medido - pct) <= (pct === 0 || pct === 100 ? 0 : 1.8),
        `${setId} ${k}: ${medido.toFixed(2)}% vs ${pct}%`);
    }
  }
});

test('30th-c guardado: 3 clássicas foil sem repetir', () => {
  const rng = rngSeed(5);
  for (let i = 0; i < 200; i++) {
    const pack = openPack({ cardsById: en, setId: '30th-c', rng });
    assert.equal(pack.length, 3);
    assert.equal(new Set(pack.map((x) => x.id)).size, 3);
    assert.ok(pack.every((x) => en[x.id].setId === '30th-c' &&
      x.variante === 'foil'));
  }
});
