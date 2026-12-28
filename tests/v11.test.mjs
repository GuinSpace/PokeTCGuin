// v0.11 — batalha contra IA por dificuldade/tipo, Nivelado, revanche/
// histórico, copiar deck, construtor com não possuídas, Incarnate.
// (Gerador especialista em tests/v11-especialista.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attackCost, allPokemon,
} from '../jogo/js/core/battle.js';
import { aiNextAction, PILOTAGEM } from '../jogo/js/core/ai.js';
import {
  createCareerFile, normalizarArquivoCarreira, applyBattleReward,
  registrarHistoricoBatalha, HISTORICO_MAX, BONUS_PRIMEIRA_VITORIA,
} from '../jogo/js/core/save.js';
import {
  cartasFaltantesDeck, deckJogavelCarreira, cartasDesejadas,
} from '../jogo/js/core/decks.js';
import { podeAdicionarAoDeck } from '../jogo/js/core/deckbuilder.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

const carreira = () => createCareerFile({
  nome: 'Gui', jogador: 'Gui', nomeRival: 'Azul', tipo: 'grama',
  starterDecks: decks, colecaoPacotes: 'me06',
});

test('Incarnate: avaliar Thundurus/Landorus fora de jogo não quebra a IA', () => {
  const state = createBattle({
    deckA: expandDeck(decks.agua.cartas), deckB: expandDeck(decks.grama.cartas),
    cards, effects, seed: 42, nomes: ['Guinsilva', 'IA'], iaB: true,
  });
  // Pseudo-instância como a IA cria ao avaliar carta da mão (sem dono).
  for (const id of ['me06-035', 'me06-054', 'me06-085', 'me06-048']) {
    const pseudo = { uid: 'novo', id, dano: 0, energias: [], condicoes: {} };
    const custo = attackCost(state, pseudo, 0);
    assert.ok(Array.isArray(custo), `${id} custo calculado sem quebrar`);
    assert.ok(custo.includes('Colorless'), `${id} fora de jogo paga Incolor normal`);
  }
  assert.deepEqual(allPokemon(undefined), []);
  // Com os 4 em jogo, ignora os Incolores do custo.
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  const mk = (id) => ({ uid: `u-${id}`, id, dano: 0, energias: [],
    ferramenta: null, condicoes: {}, pilha: [id], efeitos: [] });
  state.jogadores[1].ativo = mk('me06-035');
  state.jogadores[1].banco = [mk('me06-054'), mk('me06-085'), mk('me06-048')];
  assert.deepEqual(attackCost(state, state.jogadores[1].ativo, 0), ['Lightning']);
});

test('IA que falha numa decisão passa a vez em vez de congelar', () => {
  const state = createBattle({
    deckA: expandDeck(decks.agua.cartas), deckB: expandDeck(decks.grama.cartas),
    cards, effects, seed: 42, nomes: ['Guinsilva', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  state.jogadorAtual = 1;
  state.jogadores[1].mao = [null]; // carta inválida força erro interno
  const acao = aiNextAction(state, 1, { dificuldade: 'facil' });
  assert.ok(acao, 'retorna ação');
  assert.ok(state.jogadorAtual === 0 || acao.tipo !== 'fimTurno' || acao.erro,
    'passou a vez ou agiu sem travar');
});

test('Dewgong Wash Out não faz a IA repetir habilidade sem encerrar', () => {
  const state = createBattle({
    deckA: expandDeck(decks.agua.cartas), deckB: expandDeck(decks.agua.cartas),
    cards, effects, seed: 7, nomes: ['Guinsilva', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  state.jogadorAtual = 1;
  const ia = state.jogadores[1];
  ia.mao = [];
  ia.ativo.id = 'me03-019'; // Dewgong Wash Out (sem limite)
  if (ia.banco[0]) ia.banco[0].energias = ['mee-003'];
  for (let n = 0; n < 6 && state.jogadorAtual === 1; n++) {
    const acao = aiNextAction(state, 1, { dificuldade: 'lendario' });
    assert.notEqual(acao?.tipo, 'habilidade', 'não repete Wash Out');
    if (!acao) break;
  }
});

test('pilotagem sobe com a dificuldade', () => {
  assert.ok(PILOTAGEM.facil.erroAtaque > PILOTAGEM.medio.erroAtaque);
  assert.equal(PILOTAGEM.lendario.erroAtaque, 0);
  assert.equal(PILOTAGEM.facil.recuo, false);
  assert.equal(PILOTAGEM.lendario.recuo, true);
});

test('histórico limitado às últimas 100 partidas', () => {
  const f = carreira();
  for (let i = 0; i < 130; i++) {
    registrarHistoricoBatalha(f, { data: `d${i}`, deckOponente: [] });
  }
  assert.equal(f.historicoBatalhas.length, HISTORICO_MAX);
  assert.equal(f.historicoBatalhas[0].data, 'd30');
  const migrada = normalizarArquivoCarreira(JSON.parse(JSON.stringify(f)));
  assert.equal(migrada.historicoBatalhas.length, HISTORICO_MAX);
  assert.deepEqual(migrada.carreira.estatisticasDificuldade, {});
});

test('recompensa pronta: pacotes por coleção, espelho e bônus único', () => {
  const f = carreira();
  const moedas0 = f.carreira.moedas;
  const r = applyBattleReward(f, {
    vitoria: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
    recompensaPronta: { moedas: 500, pacotes: 2, colecoesPacotes: ['me05', 'me02.5'] },
    dificuldade: 'dificil', chaveDificuldade: 'dificil:Fire',
  });
  assert.equal(r.moedas, 500 + BONUS_PRIMEIRA_VITORIA);
  assert.equal(r.bonusPrimeiraVitoria, BONUS_PRIMEIRA_VITORIA);
  assert.equal(f.carreira.moedas, moedas0 + 500 + BONUS_PRIMEIRA_VITORIA);
  assert.ok(f.carreira.pacotes.some((p) => p.colecao === 'me05' && p.origem === 'batalha'));
  assert.ok(f.carreira.pacotes.some((p) => p.colecao === 'me02.5' && p.origem === 'batalha'));
  assert.equal(f.carreira.rival.pacotesCredito, 2);
  assert.equal(f.carreira.estatisticasDificuldade.dificil.vitorias, 1);
  // Segunda vitória igual: sem bônus de novo.
  const r2 = applyBattleReward(f, {
    vitoria: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
    recompensaPronta: { moedas: 500, pacotes: 2, colecoesPacotes: ['me05', 'me05'] },
    dificuldade: 'dificil', chaveDificuldade: 'dificil:Fire',
  });
  assert.equal(r2.bonusPrimeiraVitoria, 0);
  // Derrota 50% sem pacote e desistência zero vêm prontas da faixa.
  const r3 = applyBattleReward(f, {
    vitoria: false, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
    recompensaPronta: { moedas: 250, pacotes: 0, colecoesPacotes: [] },
    dificuldade: 'dificil', chaveDificuldade: 'dificil:Fire',
  });
  assert.deepEqual([r3.moedas, r3.pacotes], [250, 0]);
  assert.equal(f.carreira.estatisticasDificuldade.dificil.derrotas, 1);
});

test('deck copiado/montado sem cartas: faltantes, não jogável, desejadas', () => {
  const f = carreira();
  const deck = [
    { id: 'me06-035', quantidade: 4 }, // Thundurus: não possui
    { id: 'mee-004', quantidade: 56 },
  ];
  const faltantes = cartasFaltantesDeck(deck,
    { cardsById: cards, colecao: f.colecao });
  assert.deepEqual(faltantes, [{ id: 'me06-035', noDeck: 4, possuidas: 0, faltam: 4 }]);
  const v = deckJogavelCarreira(deck, { cardsById: cards, colecao: f.colecao });
  assert.equal(v.jogavel, false);
  const desejadas = cartasDesejadas([{ cartas: deck }],
    { cardsById: cards, colecao: f.colecao });
  assert.equal(desejadas.get('me06-035'), 4);
  // Com as cartas na coleção, volta a ser jogável.
  f.colecao['me06-035'] = { normal: 4, reverse: 0, foil: 0, favorito: false };
  assert.equal(deckJogavelCarreira(deck,
    { cardsById: cards, colecao: f.colecao }).jogavel, true);
});

test('construtor: adicionar não possuída só vendo as não possuídas', () => {
  const base = { id: 'me06-035', card: cards['me06-035'], possuidas: 0,
    noDeck: 0, copiasDoNome: 0, totalDeck: 10 };
  assert.equal(podeAdicionarAoDeck(base), false);
  assert.equal(podeAdicionarAoDeck({ ...base, permitirNaoPossuidas: true }), true);
  assert.equal(podeAdicionarAoDeck({ ...base, permitirNaoPossuidas: true,
    copiasDoNome: 4 }), false, 'limite de 4 por nome continua');
  assert.equal(podeAdicionarAoDeck({ ...base, permitirNaoPossuidas: true,
    totalDeck: 60 }), false, 'limite de 60 continua');
});

test('telas v0.11 ligadas e textos nas 6 línguas', () => {
  assert.match(mainJs, /function telaBatalhaIA\(\)/);
  assert.match(mainJs, /function telaHistorico\(\)/);
  assert.match(mainJs, /function iniciarRevanche\(/);
  assert.match(mainJs, /gerarDeckEspecialista\(/);
  assert.match(mainJs, /recompensaEspecialista\(/);
  assert.match(mainJs, /desejadasDaCarreira\(/); // v0.13: manual ♥ + automática
  for (const lang of Object.keys(STRINGS)) {
    assert.equal(STRINGS[lang].version, 'v0.17.0', lang);
    for (const chave of ['batalhaContraIA', 'dificuldade_nivelado',
      'historicoBatalhas', 'revanche', 'copiarDeck', 'deckNaoJogavel',
      'cartaDesejada', 'tipo_Dragon']) {
      assert.ok(STRINGS[lang][chave], `${lang}.${chave}`);
    }
  }
});
