// Resíduos 2026-12-28 (rodadas 08:35/08:59): treinadorSemAlvoGeral
// existia no motor, mas a mão não apagava a carta e a IA não
// consultava; ataque pagável na UI usava canPayCost puro (sem
// Energia flexível que perde o tipo / Wild Growth); recuo contava
// cartas em vez de unidades; Ferramenta no 2º slot do Rotom não
// era alvo na mão nem na IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, effectDef, treinadorSemAlvoGeral,
  treinadorSemAlvoEvolucao, treinadorSemAlvoCura,
  treinadorSemAlvoDescarte, canPayCost, canPayCostInst,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const ai = readFileSync(
  new URL('../jogo/js/core/ai.js', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `u${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  naoPodeUsar: null, ...extra,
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
  for (const id of ['x-a', 'x-b', 'x-def']) {
    state.cards[id] = {
      id, name: id, category: 'Pokemon', types: ['Colorless'],
      stage: 'Basic', hp: 300, weaknesses: [], resistances: [],
      abilities: [], attacks: [{ name: 'Hit', cost: [], damage: 40 }],
      retreat: 2,
    };
  }
  state.jogadores[0].ativo = inst('x-a');
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('x-def');
  state.jogadores[1].banco = [];
  return state;
}
const geral = (state, id, i = 0) =>
  treinadorSemAlvoGeral(state, i, effectDef(state, id));

test('Geral: sem efeito público apaga; com alvo, não', () => {
  const s = batalha();
  // Switch sem Banco / Boss sem Banco do oponente / Enhanced
  // Hammer sem Energia Especial em jogo.
  assert.equal(geral(s, 'me01-130'), true, 'Switch');
  assert.equal(geral(s, 'me01-114'), true, 'Boss');
  assert.equal(geral(s, 'sv06-148'), true, 'Enhanced Hammer');
  s.jogadores[0].banco = [inst('x-b')];
  s.jogadores[1].banco = [inst('x-b')];
  assert.equal(geral(s, 'me01-130'), false, 'Switch com Banco');
  assert.equal(geral(s, 'me01-114'), false, 'Boss com Banco');
});

test('Geral é complementar: Evolução/Cura fora, Descarte dentro', () => {
  const s = batalha();
  // Doce Raro sem alvo: quem apaga é Evolucao, não o Geral.
  assert.equal(treinadorSemAlvoEvolucao(s, 0,
    effectDef(s, 'me01-125')), true);
  assert.equal(geral(s, 'me01-125'), false);
  // Superpoção sem ferido: quem apaga é Cura, não o Geral.
  assert.equal(treinadorSemAlvoCura(s, 0,
    effectDef(s, 'sv09-158')), true);
  assert.equal(geral(s, 'sv09-158'), false);
  // Night Stretcher sem alvo no descarte: Descarte e Geral (este
  // engloba aquele — a ordem na mão/IA não duplica nem quebra).
  assert.equal(treinadorSemAlvoDescarte(s, 0,
    effectDef(s, 'me01-173')), true);
  assert.equal(geral(s, 'me01-173'), true);
});

test('sem vazamento: conteúdo oculto não apaga a carta', () => {
  const s = batalha();
  // Eri depende do conteúdo da mão do oponente: nunca apaga,
  // tenha ela Item ou não.
  s.jogadores[1].mao = ['x-a', 'x-b'];
  assert.equal(geral(s, 'sv05-146'), false, 'Eri sem Item na mão dele');
  s.jogadores[1].mao = ['me01-130'];
  assert.equal(geral(s, 'sv05-146'), false, 'Eri com Item');
  // Busca no deck pode falhar: deck não vazio = jogável mesmo sem
  // o alvo lá dentro (Ultra Ball com deck só de Energia).
  const energia = Object.keys(cards)
    .find((id) => cards[id].name === 'Fire Energy');
  s.jogadores[0].deck = [energia];
  assert.equal(geral(s, 'me01-131'), false, 'busca que falha');
  // Hand Trimmer só olha tamanhos de mão (contagem pública):
  // ambas <= 5 apaga; oponente com 6 (contagem visível) libera,
  // independente do conteúdo.
  s.jogadores[0].mao = ['sv05-150', 'x-a'];
  s.jogadores[1].mao = ['x-a', 'x-b', 'x-def'];
  assert.equal(geral(s, 'sv05-150'), true, 'mãos <= 5');
  s.jogadores[1].mao = Array(6).fill('x-a');
  assert.equal(geral(s, 'sv05-150'), false, 'mão dele com 6');
});

test('IA não tenta Treinador sem efeito público', () => {
  const s = batalha();
  s.jogadorAtual = 1;
  s.jogadores[1].mao = ['me01-130']; // Switch sem Banco
  s.jogadores[1].energiaAnexada = true;
  const acao = aiNextAction(s, 1, { dificuldade: 'dificil' });
  assert.notEqual(acao?.carta, 'me01-130');
  assert.ok(s.jogadores[1].mao.includes('me01-130'),
    'Switch continua na mão da IA');
  assert.ok(!s.jogadores[1].descarte.includes('me01-130'));
});

test('canPayCostInst diverge do puro onde o motor diverge', () => {
  const s = batalha();
  // Energia flexível que perde os tipos com outra Especial junto
  // (Luminous): puro diz pagável, motor/Inst diz não.
  const lum = Object.entries(effects).find(([, e]) =>
    e?.energia?.tiposFlexiveisSeSemOutraEspecial)?.[0];
  const outra = Object.entries(effects).find(([id, e]) =>
    e?.energia && id !== lum && !e.energia.tiposFlexiveisSeSemOutraEspecial)?.[0];
  assert.ok(lum && outra, 'cartas de Energia Especial p/ o caso');
  const flex = effectDef(s, lum).energia.tiposFlexiveis || ['Fire'];
  const tipo = flex.find((t) => t !== 'Colorless') || 'Fire';
  const atacante = s.jogadores[0].ativo;
  atacante.energias = [
    { id: lum, tipo: 'Colorless', quantidade: 1, tiposFlexiveis: flex },
    { id: outra, tipo: 'Colorless', quantidade: 1 },
  ];
  assert.equal(canPayCost(atacante.energias, [tipo]), true, 'puro');
  assert.equal(canPayCostInst(s, atacante, [tipo]), false, 'motor');
});

test('scan: mão, IA, ataque, recuo e 2º slot fiados', () => {
  // Mão apaga pelo Geral no mesmo mecanismo das outras famílias
  // (alvosValidos sem zona = carta apagada/inativa).
  assert.match(main, /treinadorSemAlvoGeral\(state, 0, effectDef\(state, id\)\)/);
  assert.match(ai, /treinadorSemAlvoGeral\(state, i, eff\)/);
  // Ataque pagável igual ao motor; nenhum canPayCost puro sobra.
  assert.match(main,
    /canPayCostInst\(state, inst, attackCost\(state, inst, atkIdx\)\)/);
  assert.ok(!/\bcanPayCost\(/.test(main), 'canPayCost puro no main.js');
  // Recuo por unidades nos dois arquivos + bloqueio envenenado.
  assert.match(main, /unidadesRecuo >= custo/);
  assert.match(ai, /unidades < custo/);
  assert.match(main, /envenenadosNaoRecuam/);
  assert.match(ai, /envenenadosNaoRecuam/);
  // Ferramenta 2º slot do Rotom como alvo (mão e IA).
  for (const src of [main, ai]) {
    assert.match(src, /rotomDuasFerramentas/);
    assert.match(src, /!a\.ferramenta2|!inst\.ferramenta2/);
  }
  // Estádio já jogado no turno continua apagado (rodada 07:41).
  assert.match(main, /estadioJogadoContagem === state\.contagemTurnos/);
});
