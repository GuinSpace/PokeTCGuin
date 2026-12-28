// Auditoria de escolhas 2026-12-27, item 1.7 ("qual Energia"):
// distintas -> jogador escolhe no modal de Energias; idênticas ->
// sem pergunta desnecessária; IA automática sensata. Cobre
// descartarEnergiaSi n fixo, recuo, descartar/mover do oponente,
// mover própria, anexar Básica qualquer do descarte/deck/mão e
// representantes citados. Pop-up Kiran preservado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, retreat,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');

function batalha({ iaA = false, iaB = true } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA, iaB,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  state.jogadorAtual = 0;
  return state;
}
let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `u${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, ...extra,
});
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic').id;
const E = {
  grama: { id: 'mee-001', tipo: 'Grass' },
  fogo: { id: 'mee-002', tipo: 'Fire' },
  agua: { id: 'mee-003', tipo: 'Water' },
  eletrica: { id: 'mee-004', tipo: 'Lightning' },
  especial: { id: 'sv09-159', tipo: 'Colorless' }, // Spiky Energy
};
function campo(state) {
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
}
const idsEnergias = (x) => x.energias.map((e) => e.id);

// ---------- descartarEnergiaSi n fixo ----------
test('1.7 descartarEnergiaSi n=1: distintas perguntam, escolha vale', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('me05-070', { // Silvally, descarta 1
    energias: [{ ...E.grama }, { ...E.fogo }, { ...E.agua }],
  });
  const r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEnergiaDescartar');
  assert.equal(r.precisaEscolha.min, 1);
  assert.equal(r.precisaEscolha.max, 1);
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta),
    ['mee-001', 'mee-002', 'mee-003']);
  // Nada aplicado pela metade enquanto a escolha não fecha.
  assert.equal(state.jogadores[0].ativo.energias.length, 3);
  const r2 = attack(state, 0, 0, { fila: [[1]] }); // descarta a de Fogo
  assert.equal(r2.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo),
    ['mee-001', 'mee-003']);
  assert.ok(state.jogadores[0].descarte.includes('mee-002'));
});

test('1.7 descartarEnergiaSi n=2 e idênticas não perguntam', () => {
  let state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('me06-023', { // Heat Rotom ex, descarta 2
    energias: [{ ...E.fogo }, { ...E.fogo }, { ...E.agua }],
  });
  const r = attack(state, 0, 1, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.max, 2);
  const r2 = attack(state, 0, 1, { fila: [[0, 2]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo), ['mee-002']);

  // Todas idênticas: sem modal, descarta direto.
  state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('me05-070', {
    energias: [{ ...E.grama }, { ...E.grama }, { ...E.grama }],
  });
  const r3 = attack(state, 0, 0, {});
  assert.equal(r3.ok, true);
  assert.equal(r3.precisaEscolha, undefined);
  assert.equal(state.jogadores[0].ativo.energias.length, 2);
});

test('1.7 IA descarta a própria sem gastar Especial nem o tipo dela', () => {
  const state = batalha();
  campo(state);
  state.jogadorAtual = 1;
  state.jogadores[1].ativo = inst('me06-023', { // Fogo
    energias: [{ ...E.especial }, { ...E.fogo }, { ...E.fogo },
      { ...E.agua }],
  });
  const r = attack(state, 1, 1, {}); // descarta 2
  assert.equal(r.ok, true);
  // Poupa a Especial; descarta Água e 1 Fogo.
  assert.deepEqual(idsEnergias(state.jogadores[1].ativo),
    ['sv09-159', 'mee-002']);
});

// ---------- recuo ----------
test('1.7 recuo: escolhe quais Energias pagam; idênticas não perguntam', () => {
  let state = batalha();
  campo(state);
  const banco = inst(basico);
  state.jogadores[0].ativo = inst('me05-070', { // custo de recuo 2
    energias: [{ ...E.grama }, { ...E.fogo }, { ...E.especial }],
  });
  state.jogadores[0].banco = [banco];
  const r = retreat(state, 0, banco.uid, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEnergiaRecuo');
  assert.equal(r.precisaEscolha.max, 2);
  assert.equal(state.jogadores[0].ativo.id, 'me05-070'); // não recuou ainda
  const r2 = retreat(state, 0, banco.uid, { fila: [[0, 1]] });
  assert.equal(r2.ok, true);
  assert.equal(state.jogadores[0].ativo.uid, banco.uid);
  // A Especial ficou no Pokémon que recuou.
  assert.deepEqual(idsEnergias(state.jogadores[0].banco[0]), ['sv09-159']);

  state = batalha();
  campo(state);
  const banco2 = inst(basico);
  state.jogadores[0].ativo = inst('me05-070', {
    energias: [{ ...E.grama }, { ...E.grama }, { ...E.grama }],
  });
  state.jogadores[0].banco = [banco2];
  const r3 = retreat(state, 0, banco2.uid, {});
  assert.equal(r3.ok, true);
  assert.equal(r3.precisaEscolha, undefined);
});

test('1.7 recuo da IA poupa a Especial', () => {
  const state = batalha();
  campo(state);
  state.jogadorAtual = 1;
  const banco = inst(basico);
  state.jogadores[1].ativo = inst('me05-070', {
    energias: [{ ...E.especial }, { ...E.grama }, { ...E.fogo }],
  });
  state.jogadores[1].banco = [banco];
  assert.equal(retreat(state, 1, banco.uid, {}).ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[1].banco[0]), ['sv09-159']);
});

// ---------- descartar/mover do oponente ----------
test('1.7 Rust Syndicate Grunt: escolhe Pokémon e qual Energia', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].koNoUltimoTurnoOponente = true;
  state.jogadores[0].mao = ['me05-081'];
  const alvo = inst(basico, { energias: [{ ...E.grama }, { ...E.especial }] });
  state.jogadores[1].banco = [alvo];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  const r2 = playTrainer(state, 0, 0, { fila: [[alvo.uid]] });
  assert.equal(r2.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r2.precisaEscolha.jogador, 0);
  const r3 = playTrainer(state, 0, 0, { fila: [[alvo.uid], [0]] });
  assert.equal(r3.ok, true);
  assert.deepEqual(idsEnergias(alvo), ['sv09-159']); // descartou a Grama
});

test('1.7 Enhanced Hammer: entre Especiais distintas, escolhe qual', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].mao = ['sv06-148'];
  const alvo = inst(basico, {
    energias: [{ ...E.grama }, { ...E.especial },
      { id: 'sv06-166', tipo: 'Colorless' }], // Boomerang Energy
  });
  state.jogadores[1].ativo = alvo;
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  const r2 = playTrainer(state, 0, 0, { fila: [[alvo.uid]] });
  assert.equal(r2.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.deepEqual(r2.precisaEscolha.opcoes.map((o) => o.carta),
    ['sv09-159', 'sv06-166']);
  const r3 = playTrainer(state, 0, 0, { fila: [[alvo.uid], [2]] });
  assert.equal(r3.ok, true);
  assert.deepEqual(idsEnergias(alvo), ['mee-001', 'sv09-159']);
});

test('1.7 Giacomo: 1 Especial de cada um, escolhida por Pokémon', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].mao = ['sv08.5-138'];
  state.jogadores[1].ativo = inst(basico, {
    energias: [{ ...E.especial }, { id: 'sv06-166', tipo: 'Colorless' }],
  });
  state.jogadores[1].banco = [inst(basico, {
    energias: [{ ...E.grama }, { ...E.especial }],
  })];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  const r2 = playTrainer(state, 0, 0, { fila: [[1]] });
  assert.equal(r2.ok, true); // Banco só tem 1 Especial: não pergunta
  assert.deepEqual(idsEnergias(state.jogadores[1].ativo), ['sv09-159']);
  assert.deepEqual(idsEnergias(state.jogadores[1].banco[0]), ['mee-001']);
});

test('1.7 Unfezant: escolhe as 2 Energias que voltam p/ a mão dele', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('sv05-135', {
    energias: [{ ...E.grama }, { ...E.fogo }],
  });
  state.jogadores[1].ativo = inst(basico, {
    energias: [{ ...E.grama }, { ...E.especial }, { ...E.agua }],
  });
  const maoAntes = state.jogadores[1].mao.length;
  const r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEnergiaParaMao');
  assert.equal(r.precisaEscolha.max, 2);
  const r2 = attack(state, 0, 0, { fila: [[0, 2]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[1].ativo), ['sv09-159']);
  // +2 Energias devolvidas +1 da compra do turno dele.
  assert.equal(state.jogadores[1].mao.length, maoAntes + 3);
});

test('1.7 Elgyem: mover Energia do oponente escolhe qual', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('sv10.5b-040', {
    energias: [{ id: 'mee-005', tipo: 'Psychic' }],
  });
  const fonte = inst(basico, { energias: [{ ...E.grama }, { ...E.especial }] });
  const destino = inst(basico);
  state.jogadores[1].ativo = fonte;
  state.jogadores[1].banco = [destino];
  let r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = attack(state, 0, 0, { fila: [[fonte.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = attack(state, 0, 0, { fila: [[fonte.uid], [destino.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEnergiaMover');
  r = attack(state, 0, 0, { fila: [[fonte.uid], [destino.uid], [1]] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(fonte), ['mee-001']);
  assert.deepEqual(idsEnergias(destino), ['sv09-159']);
});

// ---------- mover própria ----------
test('1.7 Energy Switch: escolhe fonte, destino e o tipo da Básica', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].mao = ['me01-115'];
  const fonte = inst(basico, { energias: [{ ...E.grama }, { ...E.fogo }] });
  const destino = inst(basico);
  state.jogadores[0].ativo = fonte;
  state.jogadores[0].banco = [destino];
  let r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = playTrainer(state, 0, 0, { fila: [[fonte.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = playTrainer(state, 0, 0, { fila: [[fonte.uid], [destino.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  r = playTrainer(state, 0, 0,
    { fila: [[fonte.uid], [destino.uid], [1]] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(fonte), ['mee-001']);
  assert.deepEqual(idsEnergias(destino), ['mee-002']);
});

test('1.7 Scramble Switch e Zinnia: qual Energia vai p/ o novo Ativo', () => {
  let state = batalha();
  campo(state);
  state.jogadores[0].mao = ['sv08-186'];
  const antigo = inst(basico, { energias: [{ ...E.grama }, { ...E.especial }] });
  const novo = inst(basico);
  state.jogadores[0].ativo = antigo;
  state.jogadores[0].banco = [novo];
  let r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = playTrainer(state, 0, 0, { fila: [[novo.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'simNao'); // mover mais uma?
  r = playTrainer(state, 0, 0, { fila: [[novo.uid], ['sim']] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  r = playTrainer(state, 0, 0, { fila: [[novo.uid], ['sim'], [1], ['nao']] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(novo), ['sv09-159']);
  assert.deepEqual(idsEnergias(antigo), ['mee-001']);

  state = batalha();
  campo(state);
  state.jogadores[0].mao = ['me06-103']; // Zinnia's Trust
  const antigo2 = inst(basico, { energias: [{ ...E.grama }, { ...E.fogo }] });
  const novo2 = inst(basico);
  state.jogadores[0].ativo = antigo2;
  state.jogadores[0].banco = [novo2];
  r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = playTrainer(state, 0, 0, { fila: [[novo2.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  r = playTrainer(state, 0, 0, { fila: [[novo2.uid], [0]] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(novo2), ['mee-001']);
});

test("1.7 N's Plan: qual Energia do Banco vai p/ o Ativo", () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].mao = ['sv10.5b-083'];
  const fonte = inst(basico, { energias: [{ ...E.grama }, { ...E.fogo }] });
  state.jogadores[0].banco = [fonte];
  let r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = playTrainer(state, 0, 0, { fila: [[fonte.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  // Move a de Fogo; na 2ª rodada, Pular no alvo opcional encerra.
  r = playTrainer(state, 0, 0, { fila: [[fonte.uid], [1], []] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo), ['mee-002']);
  assert.deepEqual(idsEnergias(fonte), ['mee-001']);
});

// ---------- anexar Básica qualquer ----------
test('1.7 Landorus: anexa do descarte a Energia escolhida', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('sv08-110', {
    energias: [{ id: 'mee-006', tipo: 'Fighting' }],
  });
  state.jogadores[0].descarte = ['mee-001', 'sv09-159', 'mee-002'];
  const r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEnergiaAnexar');
  const r2 = attack(state, 0, 0, { fila: [[2]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo),
    ['mee-006', 'mee-002']);
});

test('1.7 Arceus VSTAR: busca no deck o tipo escolhido p/ cada V', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('30th-c-027', {
    energias: [{ ...E.grama }, { ...E.fogo }, { ...E.agua }],
  });
  state.jogadores[0].deck = ['mee-001', 'mee-001', 'mee-002', 'mee-003'];
  let r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  r = attack(state, 0, 0, { fila: [[state.jogadores[0].ativo.uid]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  // Cópias idênticas aparecem uma vez só (Grama x2 = 1 opção).
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta),
    ['mee-001', 'mee-002', 'mee-003']);
  const uid = state.jogadores[0].ativo.uid;
  r = attack(state, 0, 0, { fila: [[uid], [3], [uid], [2], [uid], [0]] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo).slice(3),
    ['mee-003', 'mee-002', 'mee-001']);
});

test('1.7 Snorlax: anexa da mão a Energia escolhida e cura', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('sv06-136', {
    dano: 60, energias: [{ ...E.grama }],
  });
  state.jogadores[0].mao = ['mee-002', 'sv09-159'];
  const r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  const r2 = attack(state, 0, 0, { fila: [[1]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo),
    ['mee-001', 'sv09-159']);
  assert.equal(state.jogadores[0].ativo.dano, 0);
});

test('1.7 Delibird: cada jogador escolhe a própria Energia da mão', () => {
  const state = batalha({ iaB: false }); // oponente humano
  campo(state);
  state.jogadores[0].ativo = inst('me04-018', { energias: [{ ...E.grama }] });
  state.jogadores[0].mao = ['mee-002'];
  state.jogadores[1].mao = ['mee-001', 'mee-003'];
  // Oponente primeiro: alvo dele, Energia dele.
  let r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'alvoPokemon');
  assert.equal(r.precisaEscolha.jogador, 1);
  const alvoOpp = state.jogadores[1].ativo.uid;
  r = attack(state, 0, 0, { fila: [[alvoOpp]] });
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(r.precisaEscolha.jogador, 1);
  const alvoEu = state.jogadores[0].ativo.uid;
  r = attack(state, 0, 0,
    { fila: [[alvoOpp], [1], [], [alvoEu], [0], []] });
  assert.equal(r.ok, true);
  assert.deepEqual(idsEnergias(state.jogadores[1].ativo), ['mee-003']);
  assert.deepEqual(idsEnergias(state.jogadores[0].ativo),
    ['mee-001', 'mee-002']);
});

test('1.7 Turtonator: defensor escolhe a Energia do atacante', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('me05-070', {
    energias: [{ ...E.grama }, { ...E.fogo }, { ...E.agua }],
  });
  state.jogadores[1].ativo = inst('me03-017'); // Turtonator
  // Silvally descarta 1 (escolha dele) e o Turtonator descarta
  // outra do atacante (escolha do defensor = IA aqui, automática
  // sensata: poupa nada p/ ele, mira o tipo... atacante Incolor).
  const r = attack(state, 0, 0, { fila: [[0]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.energias.length, 1);
});

// ---------- Kiran preservado + textos/UI ----------
test('1.7 Kiran continua escolhaOpcoes com rótulos reais', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].mao = ['sv06-154'];
  state.jogadores[0].banco = [inst(basico)];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'escolhaOpcoes');
  assert.ok(r.precisaEscolha.opcoes.every((o) => o.rotuloChave));
  assert.match(main, /modalOpcoesHtml/);
  assert.match(main, /topicosNosBotoes/);
});

test('1.7 textos nas 6 línguas e recuo/anexar pela UI com escolhas', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['escolhaEnergiaDescartar', 'escolhaEnergiaMover',
      'escolhaEnergiaAnexar', 'escolhaEnergiaParaMao',
      'escolhaEnergiaRecuo', 'escolhaEnergiaVoltarDeck',
      'escolhaMoverEnergiaKOEscolha']) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
  assert.match(main, /async function executarRecuo\(uid\)/);
  assert.match(main, /executarComEscolhas\(\(c\) => retreat\(state, 0, uid, c\)\)/);
  assert.match(main,
    /executarComEscolhas\(\(c\) => attachEnergy\(state, 0, maoIndex, alvoUid, c\)\)/);
  // Modal reusado: o tipo continua na lista de modais da UI.
  assert.match(main, /'descartarEnergiaSi'/);
  assert.match(battleSrc, /function escolherEnergias\(/);
});
