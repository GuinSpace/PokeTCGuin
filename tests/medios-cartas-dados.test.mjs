// Médios M1/M3/M4/M6 da auditoria de cartas 2026-12-28 (relatório
// 02-analista-cartas-mecanicas): codificação em efeitos.json conferida
// carta a carta contra o texto EN. Correção na origem (geradores +
// regeneração, com travas no validador de gerar-efeitos-auto.mjs);
// este teste trava as famílias por ID. M1/M3 aqui são só os dados —
// o comportamento no motor é de outro agente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cartas = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const geradorAuto = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');
const geradorManual = readFileSync(
  new URL('../tools/gerar-efeitos.mjs', import.meta.url), 'utf8');

const hab = (id, idx = 0) => efeitos[id]?.habilidades?.[idx];
const atk = (id, idx = 0) => efeitos[id]?.ataques?.[String(idx)];

test('M4: umaVezNome = nome EN da habilidade (14 IDs)', () => {
  const esperado = {
    'Lunar Cycle': ['me01-074', 'me02.5-105', 'mep-004'],
    'Run Errand': ['me01-104', 'me01-164', 'me01-182', 'mep-025'],
    'Fan Call': ['me02.5-171', 'me02.5-250', 'sv07-118', 'sv08.5-085'],
    // Trava por nome contendo "Last-Ditch": chave compartilhada é o
    // nome completo, igual nas 3 artes.
    'Last-Ditch Catch': ['me03-062', 'me03-107', 'me03-121'],
  };
  let total = 0;
  for (const [nome, ids] of Object.entries(esperado)) {
    for (const id of ids) {
      total++;
      assert.equal(cartas[id].abilities[0].name, nome, id);
      assert.match(cartas[id].abilities[0].effect,
        /You can't use more than 1/, id);
      assert.equal(hab(id)?.umaVezNome, nome, id);
    }
  }
  assert.equal(total, 14);
  // Quem já tinha trava por nome/jogo não muda.
  for (const id of ['me02.5-142', 'sv06.5-038']) {
    assert.equal(hab(id).umaVezNome, 'Flip the Script', id);
  }
  for (const id of ['sv06.5-039', 'sv08.5-163']) {
    assert.equal(hab(id).umaVezNome, 'Subjugating Chains', id);
  }
  assert.equal(hab('30th-c-027').umaVezJogoNome, 'VSTAR Power');
  assert.equal(hab('30th-c-027').umaVezNome, undefined);
});

test('M6: Buddy Boost me06 igual à arte mep-112 (2 IDs)', () => {
  const esperado = [{ tipo: 'anexarEnergiaMaoTiposOpcionais',
    tipos: ['Fire', 'Lightning'],
    nomesAlvo: ['Electivire', 'Magmortar'] }];
  for (const id of ['me06-021', 'me06-107', 'mep-112']) {
    assert.match(cartas[id].abilities[0].effect,
      /or 1 of each from your hand/, id);
    assert.deepEqual(hab(id).acoes, esperado, id);
  }
  // Correção na fonte manual me05/me06, não só no JSON gerado.
  assert.match(geradorManual, /anexarEnergiaMaoTiposOpcionais/);
  assert.doesNotMatch(geradorManual, /tipo: 'anexarEnergiaMao',/);
});

test('M1 dados: Angelite com naoSeUsouTurnoAnterior (3 IDs)', () => {
  for (const id of ['sv08-086', 'sv08.5-041', 'sv08.5-156']) {
    const idx = cartas[id].attacks.findIndex((a) => a.name === 'Angelite');
    assert.ok(idx >= 0, id);
    assert.match(cartas[id].attacks[idx].effect,
      /used Angelite during your last turn/, id);
    assert.equal(atk(id, idx).naoSeUsouTurnoAnterior, 'Angelite', id);
    assert.deepEqual(atk(id, idx).acoes,
      [{ tipo: 'embaralharBancoOponenteDois' }], id);
    // O outro ataque não ganha a trava.
    assert.equal(atk(id, 0).naoSeUsouTurnoAnterior, undefined, id);
  }
  // Giratina (manual me06) continua com restricaoUltimoTurno.
  assert.ok(atk('me06-045').acoes.some(
    (a) => a.tipo === 'restricaoUltimoTurno'));
  assert.equal(atk('me06-045').naoSeUsouTurnoAnterior, undefined);
});

test('M3 dados: "You may switch" com opcional:true (13 IDs)', () => {
  const siBanco = ['me01-100', 'me01-163', 'me01-181', 'mep-011',
    'me03-054', '30th-066', '30th-152', '30th-158', 'sv08-106',
    'sv08-222', 'sv08.5-091'];
  for (const id of siBanco) {
    assert.match(cartas[id].attacks[0].effect,
      /^You may switch this Pokémon/, id);
    assert.deepEqual(atk(id).acoes,
      [{ tipo: 'trocarSiBanco', opcional: true }], id);
  }
  // sv10-160/svp-178: só o opcional aqui (alvo do dano é o M5).
  for (const id of ['sv10-160', 'svp-178']) {
    assert.match(cartas[id].attacks[0].effect,
      /^You may switch out your opponent's Active Pokémon/, id);
    assert.deepEqual(atk(id).acoes,
      [{ tipo: 'trocarAtivoOponente', opcional: true }], id);
  }
  assert.equal(siBanco.length + 2, 13);
  // Troca obrigatória continua obrigatória (sem opcional).
  for (const id of ['me01-017', 'me02-083', 'sv08-006']) {
    assert.match(cartas[id].attacks[0].effect, /^Switch this Pokémon/, id);
    assert.deepEqual(atk(id).acoes, [{ tipo: 'trocarSiBanco' }], id);
  }
});

test('validador do gerador trava M1/M3/M4/M6 na regeneração', () => {
  assert.match(geradorAuto, /sem naoSeUsouTurnoAnterior=/);
  assert.match(geradorAuto, /"You may switch" sem/);
  assert.match(geradorAuto, /habilidade sem umaVezNome/);
  assert.match(geradorAuto, /Buddy Boost sem/);
});
