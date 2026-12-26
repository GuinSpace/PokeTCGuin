// v1.0 — decks iniciais refeitos: 60 cartas, só Pokémon Básicos do tipo,
// só marcas de regulamentação I/J (sem H, já pensando na próxima rotação;
// Energias Básicas não têm marca), Treinadores úteis e coerentes (sem item
// de Mega, sem busca de Energia de outro tipo, sem carta de evolução),
// máx. 4 cópias por nome, ACE SPEC máx. 1 (no catálogo todas são H, então
// os decks ficam sem nenhuma) e válidos no Padrão via validateDeck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateDeck, isAceSpec, deckTotal } from '../jogo/js/core/decks.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { isBasicEnergy } from '../jogo/js/core/format.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');

// chave do deck -> tipo no catálogo (en), símbolo de Energia no texto e
// id da Energia Básica do tipo.
const TIPOS = {
  grama: { tipo: 'Grass', simbolo: 'G', energia: 'mee-001' },
  fogo: { tipo: 'Fire', simbolo: 'R', energia: 'mee-002' },
  agua: { tipo: 'Water', simbolo: 'W', energia: 'mee-003' },
};

test('estrutura dos decks iniciais preservada (chaves, nome, tipo, cartas)', () => {
  assert.deepEqual(Object.keys(decks).sort(), ['agua', 'fogo', 'grama']);
  for (const chave of Object.keys(TIPOS)) {
    assert.equal(typeof decks[chave].nome, 'string', chave);
    assert.ok(decks[chave].nome.length > 0, chave);
    assert.equal(typeof decks[chave].tipo, 'string', chave);
    assert.ok(Array.isArray(decks[chave].cartas), chave);
    for (const e of decks[chave].cartas) {
      assert.equal(typeof e.id, 'string', `${chave}: id`);
      assert.ok(Number.isInteger(e.quantidade) && e.quantidade > 0,
        `${chave}/${e.id}: quantidade`);
    }
    // Sem id repetido: cada carta aparece numa entrada só.
    const ids = decks[chave].cartas.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, `${chave}: ids duplicados`);
  }
});

for (const [chave, { tipo, simbolo, energia }] of Object.entries(TIPOS)) {
  test(`deck inicial de ${chave}: 60 cartas, válido no Padrão, sem marca H`, () => {
    const { cartas } = decks[chave];
    assert.equal(deckTotal(cartas), 60, 'total');

    const v = validateDeck(cartas, { cardsById: cards });
    assert.deepEqual(v.erros, [], `erros: ${v.erros}`);
    assert.equal(v.valido, true);
    assert.equal(v.selo, 'padrao', 'selo do formato');

    let pokemon = 0;
    let treinadores = 0;
    let energias = 0;
    let aceSpec = 0;
    const porNome = new Map();

    for (const e of cartas) {
      const card = cards[e.id];
      assert.ok(card, `${e.id} fora do catálogo`);
      assert.equal(cartaSemSuporte(card, efeitos), false,
        `${e.id} (${card.name}) sem suporte total`);
      if (isAceSpec(card)) aceSpec += e.quantidade;
      if (!isBasicEnergy(card)) {
        porNome.set(card.name, (porNome.get(card.name) || 0) + e.quantidade);
        // Sem H (nem G): só I/J, lido de regulationMark como em format.js.
        assert.ok(['I', 'J'].includes(card.regulationMark),
          `${e.id} (${card.name}) marca ${card.regulationMark}`);
      }

      if (card.category === 'Pokemon') {
        pokemon += e.quantidade;
        // Só Básicos, mesmo os que têm evolução, e só do tipo do deck.
        assert.equal(card.stage, 'Basic', `${e.id} (${card.name}) não é Básico`);
        assert.deepEqual(card.types, [tipo],
          `${e.id} (${card.name}) tipo ${card.types}`);
        // Todo ataque pagável só com a Energia do deck (+ Incolor).
        assert.ok((card.attacks || []).length > 0, `${e.id} sem ataque`);
        for (const atk of card.attacks) {
          for (const custo of atk.cost || []) {
            assert.ok(custo === tipo || custo === 'Colorless',
              `${e.id} (${card.name}) ataque ${atk.name} custa ${custo}`);
          }
        }
      } else if (card.category === 'Trainer') {
        treinadores += e.quantidade;
        const texto = `${card.name} ${card.effect || ''}`;
        // Coerência: nada de Mega, nada de evolução (deck só de Básicos).
        assert.doesNotMatch(texto, /mega/i, `${e.id} (${card.name}) cita Mega`);
        assert.doesNotMatch(texto, /evol/i, `${e.id} (${card.name}) cita evolução`);
        // Símbolos de Energia citados só do tipo do deck (ou Incolor):
        // sem busca/uso de Energia de outro tipo.
        for (const [, s] of texto.matchAll(/\{([A-Z])\}/g)) {
          assert.ok(s === simbolo || s === 'C',
            `${e.id} (${card.name}) cita Energia {${s}}`);
        }
      } else if (card.category === 'Energy') {
        energias += e.quantidade;
        // Só Energia Básica do tipo do deck (sem Energia Especial).
        assert.equal(e.id, energia, `${e.id} (${card.name}) não é a básica do tipo`);
        assert.ok(isBasicEnergy(card), `${e.id} não é Energia Básica`);
        assert.deepEqual(card.types, [tipo], `${e.id} tipo ${card.types}`);
      } else {
        assert.fail(`${e.id} categoria inesperada: ${card.category}`);
      }
    }

    for (const [nome, qtd] of porNome) {
      assert.ok(qtd <= 4, `${nome}: ${qtd} cópias (máx. 4)`);
    }
    assert.ok(aceSpec <= 1, `ACE SPEC: ${aceSpec} (máx. 1)`);
    // Composição do desenho: 18 Pokémon / 26 Treinadores / 16 Energias.
    assert.deepEqual({ pokemon, treinadores, energias },
      { pokemon: 18, treinadores: 26, energias: 16 });
  });
}
