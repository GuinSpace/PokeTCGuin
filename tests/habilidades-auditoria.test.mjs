// Auditoria Habilidades de Pokémon (2026-12-28): 662 habilidades
// codificadas / 298 textos EN distintos (343 passivas, 237 ativadas,
// 43 aoEvoluir, 23 aoJogarBanco, 7 aoMoverAtivo, 3 aoMoverBanco,
// 3 naMao, 3 aoEvoluirOuNocaute). Achados travados aqui:
//  H1 "You can't use more than 1 X Ability each turn" / VSTAR Power:
//     marca era global (bloqueava o outro jogador no VSTAR) e o
//     gatilho aoJogarBanco ignorava umaVezNome (2 Meowth ex buscavam).
//  H2 Energy Burn (Charizard 30th-c-001): "can't be used if Asleep,
//     Confused, or Paralyzed" não era codificado.
//  H3 Empilhamento: cópias de passiva sem "doesn't stack" não
//     acumulavam (dano extra Garganacl, recuo Toedscruel, contra
//     Spiritomb, checkup Froslass/Magmortar).
//  H4 Wild Growth (Meganium) valia mesmo com a habilidade suprimida;
//     Sticky Bind (Gastrodon) suprimia mesmo suprimido pelo Estádio.
//  H5 Usar habilidade e evoluir no mesmo turno bloqueava a
//     habilidade da forma evoluída (marca por instância, não por carta).
//  H6 Sandy Flapping (Flygon) disparava em qualquer nocaute do Ativo,
//     não só "Knocked Out by damage from an attack".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playBasic, useAbility, abilityUsable, attack,
  endTurn, retreatCost, canPayCostInst, evolve,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const geradorAuto = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `h${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.cards = { ...cards };
  state.effects = { ...effects };
  state.markers = { ...(markers.cartas || markers) };
  state.jogadorAtual = 0;
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic' &&
    !(c.abilities || []).length && (c.hp || 0) >= 100).id;
function sintetico(state, id, opts = {}) {
  state.cards[id] = {
    id, name: opts.name || id, category: 'Pokemon',
    types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
    hp: opts.hp || 300, weaknesses: [], resistances: [],
    abilities: opts.abilities || [],
    attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
    retreat: opts.retreat ?? 3, evolveFrom: opts.evolveFrom,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}

// ---------- Cobertura ----------
test('cobertura: 662 habilidades, 298 textos, tipos por família', () => {
  const rows = [];
  for (const [cid, e] of Object.entries(effects)) {
    if (!e || typeof e !== 'object') continue;
    (e.habilidades || []).forEach((h, i) => {
      if (h) rows.push([cid, cards[cid].abilities[i].effect, h]);
    });
  }
  assert.equal(rows.length, 662);
  assert.equal(new Set(rows.map((r) => r[1])).size, 298);
  const por = {};
  for (const [, , h] of rows) por[h.tipo] = (por[h.tipo] || 0) + 1;
  assert.deepEqual(por, {
    passiva: 343, ativada: 237, aoEvoluir: 43, aoJogarBanco: 23,
    aoMoverAtivo: 7, naMao: 3, aoMoverBanco: 3, aoEvoluirOuNocaute: 3,
  });
  // "as often as you like" <=> semLimite; "can't use more than 1"
  // sempre tem umaVezNome/umaVezJogoNome.
  for (const [cid, texto, h] of rows) {
    assert.equal(/as often as you like/i.test(texto), Boolean(h.semLimite),
      cid);
    if (/can't use more than 1 .* Ability/i.test(texto)) {
      assert.ok(h.umaVezNome, cid);
    }
  }
});

// ---------- H1 ----------
test('H1 Meowth ex: 2º Last-Ditch Catch no mesmo turno não dispara', () => {
  const state = batalha();
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
  const apoiador = Object.values(cards)
    .find((c) => c.trainerType === 'Supporter').id;
  state.jogadores[0].deck = [apoiador, apoiador, basico];
  state.jogadores[0].mao = ['me03-062', 'me03-062'];
  const r1 = playBasic(state, 0, 0, { usarHabilidade: true, fila: [[0]] });
  assert.equal(r1.ok, true);
  assert.ok(state.jogadores[0].mao.includes(apoiador));
  const maoAntes = state.jogadores[0].mao.length;
  const r2 = playBasic(state, 0,
    state.jogadores[0].mao.indexOf('me03-062'),
    { usarHabilidade: true, fila: [[0]] });
  assert.equal(r2.ok, true);
  assert.equal(state.pendente, null, 'sem pendente do 2º Meowth');
  assert.equal(state.jogadores[0].mao.length, maoAntes - 1,
    '2º Meowth não buscou Apoiador');
});

test('H1 VSTAR Power é por jogador, não global', () => {
  const state = batalha();
  const a0 = inst('30th-c-027');
  state.jogadores[0].ativo = a0;
  state.jogadores[0].banco = [];
  state.jogadores[0].deck = ['mee-001', 'mee-002', 'mee-003'];
  state.jogadores[1].ativo = inst(basico);
  const r = useAbility(state, 0, a0.uid, 0, { fila: [[0, 1]] });
  assert.equal(r.ok, true);
  assert.equal(abilityUsable(state, 0, a0, 0), false);
  // Turno do oponente com o próprio Arceus VSTAR: pode usar.
  state.jogadorAtual = 1;
  state.contagemTurnos++;
  const a1 = inst('30th-c-027');
  state.jogadores[1].ativo = a1;
  state.jogadores[1].deck = ['mee-001', 'mee-002'];
  assert.equal(abilityUsable(state, 1, a1, 0), true);
});

// ---------- H2 ----------
test('H2 Energy Burn bloqueado Adormecido/Confuso/Paralisado', () => {
  const state = batalha();
  const zard = inst('30th-c-001');
  state.jogadores[0].ativo = zard;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  assert.equal(abilityUsable(state, 0, zard, 0), true);
  for (const c of ['adormecido', 'confuso', 'paralisado']) {
    zard.condicoes = { [c]: true };
    assert.equal(abilityUsable(state, 0, zard, 0), false, c);
  }
  zard.condicoes = { queimado: true };
  assert.equal(abilityUsable(state, 0, zard, 0), true,
    'Queimado não bloqueia');
  // Codificação na origem (gerador) + dado gerado.
  assert.match(geradorAuto, /bloqueiaSeCondicao/);
  assert.deepEqual(effects['30th-c-001'].habilidades[0].bloqueiaSeCondicao,
    ['adormecido', 'confuso', 'paralisado']);
});

// ---------- H3 ----------
test('H3 Garganacl x2: dano extra de Fighting empilha (+60)', () => {
  const state = batalha();
  sintetico(state, 'syn-fight', { types: ['Fighting'] });
  sintetico(state, 'syn-alvo');
  state.jogadores[0].ativo = inst('syn-fight');
  state.jogadores[0].banco = [inst('me01-084'), inst('me01-084')];
  state.jogadores[1].ativo = inst('syn-alvo');
  state.jogadores[1].banco = [];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 100, '40 + 30 + 30');
});

test('H3 Toedscruel x2 no Banco: recuo do Ativo -4', () => {
  const state = batalha();
  sintetico(state, 'syn-ativo', { retreat: 4 });
  state.jogadores[0].ativo = inst('syn-ativo');
  state.jogadores[0].banco = [inst('sv09-089'), inst('sv09-089')];
  assert.equal(retreatCost(state, state.jogadores[0].ativo), 0);
});

test('H3 Spiritomb x2: contra coloca 2 contadores', () => {
  const state = batalha();
  sintetico(state, 'syn-atk');
  sintetico(state, 'syn-dark', { types: ['Darkness'] });
  state.jogadores[0].ativo = inst('syn-atk');
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('syn-dark');
  state.jogadores[1].banco = [inst('me01-087'), inst('me01-087')];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 20);
});

test('H3 checkup: Froslass x2 e Magmortar x2 empilham', () => {
  const state = batalha();
  sintetico(state, 'syn-com-hab', {
    abilities: [{ name: 'X', effect: 'Once during your turn...' }],
  });
  state.jogadores[0].ativo = inst('syn-com-hab');
  state.jogadores[0].banco = [inst('sv06-053'), inst('sv06-053')];
  state.jogadores[1].ativo = inst(basico,
    { condicoes: { queimado: true } });
  state.jogadores[1].banco = [inst('sv09-021'), inst('sv09-021')];
  // Queimado do jogador 1: Magmortar é do próprio dono, não vale;
  // põe os Magmortar do lado 0 p/ valer contra o queimado do 1.
  state.jogadores[0].banco.push(inst('sv09-021'), inst('sv09-021'));
  state.jogadores[1].banco = [];
  const danoAntes = state.jogadores[1].ativo.dano;
  assert.equal(endTurn(state, 0).ok, true);
  // Ativo com habilidade: 1 contador de cada Froslass = 20.
  assert.equal(state.jogadores[0].ativo.dano, 20);
  // Queimadura 2 + 3 + 3 contadores = 80.
  assert.equal(state.jogadores[1].ativo.dano - danoAntes, 80);
});

// ---------- H4 ----------
test('H4 Wild Growth suprimida (Legendary Pyroduct) não dobra', () => {
  const state = batalha();
  sintetico(state, 'syn-planta', { types: ['Grass'] });
  const planta = inst('syn-planta', {
    energias: [{ id: 'mee-001', tipo: 'Grass', quantidade: 1 }],
  });
  state.jogadores[0].ativo = planta;
  state.jogadores[0].banco = [inst('me01-010')];
  state.jogadores[1].ativo = inst(basico);
  assert.equal(canPayCostInst(state, planta, ['Grass', 'Grass']), true);
  state.estadio = 'me06-094'; // Evoluções sem Habilidades
  assert.equal(canPayCostInst(state, planta, ['Grass', 'Grass']), false);
});

test('H4 Damp suprimido pelo Estádio não bloqueia habilidade de KO', () => {
  const state = batalha();
  sintetico(state, 'syn-ko-si', {
    abilities: [{ name: 'Boom', effect: 'Once during your turn...' }],
    eff: { habilidades: [{ tipo: 'ativada',
      acoes: [{ tipo: 'comprar', n: 1, nocauteiaSi: true }] }] },
  });
  const boom = inst('syn-ko-si');
  state.jogadores[0].ativo = boom;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [inst('mep-008')]; // Golduck (Damp)
  assert.equal(abilityUsable(state, 0, boom, 0), false, 'Damp ativo');
  state.estadio = 'me06-094'; // Golduck (Evolução) perde o Damp
  assert.equal(abilityUsable(state, 0, boom, 0), true,
    'holder suprimido não suprime');
});

// ---------- H5 ----------
test('H5 usar habilidade, evoluir e usar a da evolução no mesmo turno',
  () => {
    const state = batalha();
    sintetico(state, 'syn-base', {
      name: 'SynBase',
      abilities: [{ name: 'A', effect: 'Once during your turn...' }],
      eff: { habilidades: [{ tipo: 'ativada',
        acoes: [{ tipo: 'comprar', n: 1 }] }] },
    });
    sintetico(state, 'syn-evo', {
      name: 'SynEvo', stage: 'Stage1', evolveFrom: 'SynBase',
      abilities: [{ name: 'B', effect: 'Once during your turn...' }],
      eff: { habilidades: [{ tipo: 'ativada',
        acoes: [{ tipo: 'comprar', n: 1 }] }] },
    });
    const base = inst('syn-base', { entrouTurno: -1 });
    state.jogadores[0].ativo = base;
    state.jogadores[0].banco = [];
    state.jogadores[0].mao = ['syn-evo'];
    state.jogadores[1].ativo = inst(basico);
    assert.equal(useAbility(state, 0, base.uid, 0, {}).ok, true);
    assert.equal(abilityUsable(state, 0, base, 0), false);
    assert.equal(evolve(state, 0, 0, base.uid, {}).ok, true);
    assert.equal(base.id, 'syn-evo');
    assert.equal(abilityUsable(state, 0, base, 0), true,
      'habilidade da evolução é outra habilidade');
    assert.equal(useAbility(state, 0, base.uid, 0, {}).ok, true);
    assert.equal(abilityUsable(state, 0, base, 0), false);
  });

// ---------- H6 ----------
test('H6 Flygon: KO por habilidade/checkup não descarta topo', () => {
  const state = batalha();
  sintetico(state, 'syn-killer', {
    abilities: [{ name: 'Zap', effect: 'Once during your turn...' }],
    eff: { habilidades: [{ tipo: 'ativada',
      acoes: [{ tipo: 'contadoresUmOponente', n: 20 }] }] },
  });
  const killer = inst('syn-killer');
  state.jogadores[0].ativo = killer;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('me02-053');
  state.jogadores[1].banco = [inst(basico)];
  state.jogadores[0].deck = [basico, basico, basico, basico];
  const deckAntes = state.jogadores[0].deck.length;
  const r = useAbility(state, 0, killer.uid, 0,
    { fila: [[state.jogadores[1].ativo.uid]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].deck.length, deckAntes,
    'KO por contadores de habilidade não dispara Sandy Flapping');
});
