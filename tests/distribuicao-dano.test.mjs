// Distribuição de dano/contadores (sv08.5-073 Dragapult ex e
// família): humano escolhe um a um podendo repetir o mesmo
// Pokémon; IA planeja a alocação (Prêmios, ameaça, limiares) sem
// desperdiçar unidade em alvo já nocauteado ou prevenido — o
// guloso antigo perseguia o menor HP restante e continuava
// colocando contador no Pokémon já nocauteado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attack,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `d${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});

function batalha(iaA = false) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA, iaB: !iaA,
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
function sintetico(state, id, {
  hp = 300, suffix = undefined, acoes = null, habilidades = null,
  abilities = [], danoAtaque = 10,
} = {}) {
  state.cards[id] = {
    id, name: id, category: 'Pokemon', types: ['Colorless'],
    stage: 'Basic', hp, weaknesses: [], resistances: [], abilities,
    attacks: [{ name: 'Hit', cost: [], damage: danoAtaque,
      ...(acoes ? { effect: 'efeito' } : {}) }],
    retreat: 1, suffix,
  };
  const eff = {};
  if (acoes) eff.ataques = { 0: { acoes } };
  if (habilidades) eff.habilidades = habilidades;
  if (Object.keys(eff).length) state.effects[id] = eff;
  return id;
}
// Atacante sintético com a ação dada; defensor com Banco montado
// a partir de [id, hp, extra] e Ativo de 300 HP.
function campo(state, acoes, banco, { ativoHp = 300, ativoDano = 0 } = {}) {
  sintetico(state, 'atk', { hp: 320, acoes });
  sintetico(state, 'defAtivo', { hp: ativoHp });
  state.jogadores[0].ativo = inst('atk');
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('defAtivo', { dano: ativoDano });
  state.jogadores[1].banco = banco.map(([id, hp, extra]) => {
    sintetico(state, id, { hp, ...(extra?.sintetico || {}) });
    const { sintetico: _ignora, ...resto } = extra || {};
    return inst(id, resto);
  });
  return state.jogadores[1].banco;
}
const phantom = [{ tipo: 'contadoresBancoOponenteDistribuir', n: 6 }];

test('sv08.5-073: humano distribui como quiser, um contador por escolha', () => {
  const state = batalha(false);
  // Dragapult ex real, com as Energias do Mergulho Fantasma.
  const dragapult = inst('sv08.5-073', {
    energias: [
      { id: 'mee-002', tipo: 'Fire' },
      { id: 'mee-005', tipo: 'Psychic' },
    ],
  });
  sintetico(state, 'bancoA', { hp: 90 });
  sintetico(state, 'bancoB', { hp: 90 });
  sintetico(state, 'defAtivo', { hp: 300 });
  state.jogadores[0].ativo = dragapult;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('defAtivo');
  const [a, b] = [inst('bancoA'), inst('bancoB')];
  state.jogadores[1].banco = [a, b];

  const r1 = attack(state, 0, 1, {});
  assert.ok(r1.precisaEscolha, 'pede a distribuição');
  assert.equal(r1.precisaEscolha.tipo, 'alvoPokemon');
  assert.equal(r1.precisaEscolha.textoChave,
    'escolhaDistribuirContadores');
  assert.equal(r1.precisaEscolha.posicao, 1);
  assert.equal(r1.precisaEscolha.total, 6);
  assert.deepEqual(r1.precisaEscolha.opcoes.map((o) => o.uid),
    [a.uid, b.uid], 'só o Banco é opção (não o Ativo)');

  // 2 num, 4 no outro: distribuição livre, repetindo o mesmo alvo.
  const fila = [a, a, b, b, b, b].map((x) => [x.uid]);
  const r2 = attack(state, 0, 1, { fila });
  assert.equal(r2.ok, true);
  assert.equal(a.dano, 20);
  assert.equal(b.dano, 40);
  assert.equal(state.jogadores[1].ativo.dano, 200,
    'dano principal do Mergulho Fantasma continua');
});

test('IA: não desperdiça contador em alvo já nocauteado', () => {
  const state = batalha(true);
  const banco = campo(state, phantom, [['fraco', 30], ['medio', 60]]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // Nocauteia o de 30 e os outros 3 vão p/ o de 60 (antes: os 6
  // iam p/ o de 30 e o de 60 ficava intacto).
  assert.equal(state.jogadores[1].banco.length, 1);
  assert.equal(state.jogadores[1].banco[0], banco[1]);
  assert.equal(banco[1].dano, 30);
  assert.equal(state.jogadores[0].premios.length, 5);
});

test('IA: nocaute duplo quando a distribuição alcança dois', () => {
  const state = batalha(true);
  campo(state, phantom, [['um', 30], ['dois', 30], ['grande', 200]]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].banco.length, 1);
  assert.equal(state.jogadores[1].banco[0].dano, 0);
  assert.equal(state.jogadores[0].premios.length, 4, '2 Prêmios');
});

test('IA: entre dois nocautes possíveis, prefere o de mais Prêmios', () => {
  const state = batalha(true);
  const banco = campo(state, phantom, [
    ['comum', 60],
    ['premio', 60, { sintetico: { suffix: 'ex' } }],
  ]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].banco.length, 1);
  assert.equal(state.jogadores[1].banco[0], banco[0],
    'quem saiu foi o ex (2 Prêmios)');
  assert.equal(state.jogadores[0].premios.length, 4);
});

test('IA: sem nocaute, concentra p/ deixar alvo no limiar do próximo', () => {
  const state = batalha(true);
  const banco = campo(state, phantom, [['a120', 120], ['b120', 120]]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // 6 num só deixa 60 de HP (cai no próximo Mergulho); 3+3 deixaria
  // os dois com 90, sem ameaçar nenhum.
  assert.deepEqual(banco.map((x) => x.dano).sort((x, y) => y - x),
    [60, 0]);
});

test('IA: evita alvo que previne os contadores no Banco', () => {
  const state = batalha(true);
  const banco = campo(state, phantom, [
    ['blindado', 30, {
      sintetico: {
        habilidades: [{ tipo: 'passiva', acoes: [],
          passiva: 'previneDanoEfeitosBanco' }],
      },
    }],
    ['normal', 60],
  ]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(banco[0].dano, 0);
  assert.equal(state.jogadores[1].banco.length, 1,
    'nocauteou o alvo normal em vez de gastar no blindado');
});

test('família: contadores em todos do oponente incluem o Ativo', () => {
  const state = batalha(true);
  const banco = campo(state,
    [{ tipo: 'contadoresOponenteDistribuir', total: 4 }],
    [['banco40', 40]], { ativoHp: 300, ativoDano: 270 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // Ativo com 30 restantes e Banco com 40: 4 contadores não
  // nocauteiam os dois; o plano nocauteia um deles sem desperdício.
  const nocautes = (state.jogadores[1].ativo ? 0 : 1) +
    (state.jogadores[1].banco.includes(banco[0]) ? 0 : 1);
  assert.equal(nocautes, 1);
  assert.equal(state.jogadores[0].premios.length, 5);
});

test('família: Arboliva ex escolhe 6 vezes sem desperdiçar', () => {
  const state = batalha(true);
  campo(state,
    [{ tipo: 'escolherOponenteVezesDano', vezes: 6, n: 20 }],
    [['banco40', 40]], { ativoHp: 40 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // 2 escolhas em cada um nocauteiam os dois (sobram 2 sem alvo
  // útil); antes o guloso gastava as 6 no primeiro.
  assert.equal(state.jogadores[0].premios.length, 4, '2 Prêmios');
});

test('família: contadores em K distintos não repete o mesmo alvo', () => {
  const state = batalha(true);
  const banco = campo(state,
    [{ tipo: 'contadoresMultiOponente', alvos: 2, contadores: 3 }],
    [['fraco', 30], ['medio', 90]]);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].banco.length, 1);
  assert.equal(banco[1].dano, 30,
    'segunda leva foi p/ o outro Pokémon, não repetiu o nocauteado');
});

test('família: dano em até K distintos planeja os alvos', () => {
  const state = batalha(true);
  const banco = campo(state,
    [{ tipo: 'danoDoisOponente', n: 60, quantidade: 2 }],
    [['fraco', 60], ['medio', 60],
      ['exposto', 60, { sintetico: { suffix: 'ex' } }]],
    { ativoHp: 300 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // Dois nocautes, um deles o ex: 3 Prêmios.
  assert.equal(state.jogadores[0].premios.length, 3);
  assert.equal(state.jogadores[1].banco.length, 1);
  assert.ok(banco.includes(state.jogadores[1].banco[0]));
});

test('família: IA rearranja contadores do oponente p/ nocautear', () => {
  const state = batalha(true);
  const banco = campo(state,
    [{ tipo: 'moverContadoresOponenteQualquer' }],
    [['banco50', 50]], { ativoHp: 60, ativoDano: 50 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // Mover os 5 contadores do Ativo p/ o Banco nocauteia o Banco;
  // antes a IA simplesmente não usava o efeito.
  assert.equal(state.jogadores[1].banco.includes(banco[0]), false);
  assert.equal(state.jogadores[0].premios.length, 5);
});

test('família: IA move contadores seus p/ o nocaute no oponente', () => {
  const state = batalha(true);
  const banco = campo(state,
    [{ tipo: 'moverContadoresSeuParaOponente', max: 3 }],
    [['banco30', 30], ['banco90', 90]]);
  state.jogadores[0].ativo.dano = 30;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].banco.includes(banco[0]), false);
  assert.equal(state.jogadores[0].ativo.dano, 0);
});

test('textos da distribuição nas 6 línguas e faixa ligada', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['escolhaDistribuirContadores',
      'escolhaDistribuirContadoresMulti', 'escolhaDistribuirDano']) {
      assert.ok(STRINGS[lang][chave], `${lang}.${chave}`);
      assert.match(STRINGS[lang][chave], /\{posicao\}/);
      assert.match(STRINGS[lang][chave], /\{total\}/);
    }
  }
  assert.match(main, /escolha\?\.textoChave/);
  assert.match(main, /posicao: escolha\.posicao/);
});
