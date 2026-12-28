// Auditoria de escolhas 2026-12-27, itens 1.1–1.5: Celebi sem tela
// (condicao), Area Zero sem clique, IA suprimindo escolha do humano
// (Tomila/Barganha/Ortega), Kit/Barganha como Sim/Não cego e
// Blowtorch colapsando Ferramenta/Energia/Estádio no mesmo uid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, resolvePending,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiTakeTurn } from '../jogo/js/core/ai.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');
const aiSrc = readFileSync(
  new URL('../jogo/js/core/ai.js', import.meta.url), 'utf8');

function batalha(seed = 7) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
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
function campo(state) {
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
}
// Responde a escolha propagada da IA na posição em que foi pedida.
function responder(acao, resposta) {
  const fila = [];
  fila[acao.precisaEscolha.escolhaIdx] = resposta;
  return acao.retomar(fila);
}

test('1.1 Celebi: escolhaOpcoes de condição, nunca tipo condicao', () => {
  assert.doesNotMatch(battleSrc, /'condicao',\s*\n?\s*opcoes/);
  let achou = false;
  for (let seed = 1; seed < 40 && !achou; seed++) {
    const state = batalha(seed);
    state.jogadorAtual = 0;
    campo(state);
    state.jogadores[0].ativo = inst('30th-c-024', {
      energias: [{ id: 'mee-001', tipo: 'Grass' },
        { id: 'mee-005', tipo: 'Psychic' }],
    });
    state.jogadores[1].ativo.energias = [{ id: 'mee-001', tipo: 'Grass' }];
    const r = attack(state, 0, 1, {});
    if (!r.precisaEscolha) continue; // coroa: sem escolha
    achou = true;
    assert.equal(r.precisaEscolha.tipo, 'escolhaOpcoes');
    assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.valor),
      ['adormecido', 'confuso', 'envenenado']);
    assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.rotuloChave),
      ['cond_adormecido', 'cond_confuso', 'cond_envenenado']);
    assert.equal(r.precisaEscolha.textoChave, 'escolhaCondicaoTitulo');
    const r2 = attack(state, 0, 1, { fila: [['confuso']] });
    assert.equal(r2.ok, true);
    assert.equal(state.jogadores[1].ativo.condicoes.confuso, true);
  }
  assert.ok(achou, 'alguma seed dá cara');
});

test('1.2 Area Zero: pendente resolve clicando no Banco (UI) até caber', () => {
  // Motor: excesso 3 pede um descarte por vez.
  const state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.estadio = 'sv07-131'; state.estadioDono = 0;
  state.jogadores[0].banco = Array.from({ length: 8 }, () => inst(basico));
  state.jogadores[0].mao = ['me02.5-197']; // substitui o Area Zero
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  assert.equal(state.pendente?.tipo, 'descartarBancoExcedente');
  assert.equal(state.pendente.excesso, 3);
  assert.equal(state.pendente.opcoes.length, 8);
  for (let k = 0; k < 3; k++) {
    assert.equal(state.pendente?.tipo, 'descartarBancoExcedente');
    assert.equal(resolvePending(state,
      state.pendente.opcoes[0]).ok, true);
  }
  assert.equal(state.jogadores[0].banco.length, 5);
  assert.equal(state.pendente, null);
  // UI: o clique no Pokémon destacado resolve o pendente (antes só
  // sacudia a faixa — softlock).
  assert.match(main,
    /obrigatoria\.tipo === 'descartarBancoExcedente'\) \{\s*\n\s*if \(!obrigatoria\.uids\.includes\(uid\)\) return sacudirFaixa\(\);\s*\n\s*if \(resolvePending\(state, uid\)\.ok\) await aposAcaoBatalha\(\);/);
});

test('1.3 IA joga Barganha: escolha do humano propaga e retoma', () => {
  for (const [resposta, premios, maoIA] of
    [['comprar', [6, 6], 5], ['premio', [5, 5], 2]]) {
    const state = batalha();
    state.jogadorAtual = 1;
    campo(state);
    state.jogadores[1].banco = Array.from({ length: 5 }, () => inst(basico));
    state.jogadores[1].mao = ['me01-120', basico];
    state.jogadores[0].mao = [basico];
    const acao = aiNextAction(state, 1, { dificuldade: 'dificil' });
    assert.equal(acao.tipo, 'precisaEscolha');
    assert.equal(acao.tipoAcao, 'treinador');
    assert.equal(acao.carta, 'me01-120');
    assert.equal(acao.precisaEscolha.jogador, 0);
    assert.equal(acao.precisaEscolha.tipo, 'escolhaOpcoes');
    assert.deepEqual(acao.precisaEscolha.opcoes.map((o) => o.valor),
      ['premio', 'comprar']);
    // Carta ainda na mão da IA enquanto a escolha não fecha.
    assert.ok(state.jogadores[1].mao.includes('me01-120'));
    const r = responder(acao, [resposta]);
    assert.equal(r.ok, true);
    assert.deepEqual(state.jogadores.map((p) => p.premios.length), premios);
    assert.equal(state.jogadores[1].mao.length, maoIA);
    assert.ok(!state.jogadores[1].mao.includes('me01-120'));
  }
});

test('1.3 IA joga Tomila: palpite do humano não é consumido pela escolha da IA', () => {
  const state = batalha();
  state.jogadorAtual = 1;
  campo(state);
  state.jogadores[1].banco = Array.from({ length: 5 }, () => inst(basico));
  state.jogadores[1].mao = ['sv08-190', basico];
  state.jogadores[0].mao = [basico];
  const acao = aiNextAction(state, 1, { dificuldade: 'dificil' });
  assert.equal(acao.tipo, 'precisaEscolha');
  assert.equal(acao.precisaEscolha.tipo, 'escolhaOpcoes');
  assert.equal(acao.precisaEscolha.jogador, 0);
  // A IA escolheu o Pokémon antes (escolha automática na posição 0);
  // o palpite é a posição 1 e retomar não pode trocá-los.
  assert.equal(acao.precisaEscolha.escolhaIdx, 1);
  const hp = String(cards[basico].hp);
  assert.ok(acao.precisaEscolha.opcoes.some((o) => o.valor === hp));
  const r = responder(acao, [hp]); // acertou: humano compra 4
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].mao.length, 5);
  assert.deepEqual(state.jogadores[1].mao, [basico]);
});

test('1.3 IA joga Ortega: humano decide comprar, escolha da IA preservada', () => {
  for (const [resposta, maoHumano] of [['sim', 1], ['nao', 0]]) {
    const state = batalha();
    state.jogadorAtual = 1;
    campo(state);
    state.jogadores[1].banco = Array.from({ length: 5 }, () => inst(basico));
    state.jogadores[1].mao = ['sv08.5-141'];
    state.jogadores[0].mao = [basico];
    const deckAntes = state.jogadores[0].deck.length;
    const acao = aiNextAction(state, 1, { dificuldade: 'dificil' });
    assert.equal(acao.tipo, 'precisaEscolha');
    assert.equal(acao.precisaEscolha.tipo, 'simNao');
    assert.equal(acao.precisaEscolha.jogador, 0);
    assert.equal(acao.precisaEscolha.escolhaIdx, 1);
    const r = responder(acao, [resposta]);
    assert.equal(r.ok, true);
    // Carta da mão do humano foi p/ o fundo; comprar é decisão dele.
    assert.equal(state.jogadores[0].mao.length, maoHumano);
    assert.equal(state.jogadores[0].deck.length,
      deckAntes + 1 - maoHumano);
    assert.equal(state.jogadores[0].deck.at(-1), basico);
  }
});

test('1.3 aiTakeTurn para na escolha do humano em vez de descartar', () => {
  const state = batalha();
  state.jogadorAtual = 1;
  campo(state);
  state.jogadores[1].banco = Array.from({ length: 5 }, () => inst(basico));
  state.jogadores[1].mao = ['me01-120', basico];
  const acao = aiTakeTurn(state, 1, { dificuldade: 'dificil' });
  assert.equal(acao?.tipo, 'precisaEscolha');
  assert.equal(state.jogadorAtual, 1); // turno da IA não foi encerrado
  assert.match(aiSrc, /precisaEscolha/);
  // UI abre a escolha e retoma a mesma ação da IA.
  assert.match(main, /acao\.retomar\(\[\.\.\.fila\], extra\)/);
  assert.match(main, /abrirEscolhaUI\(acao\.precisaEscolha, executar\)/);
});

test('1.4 Kit de Investigação: escolhaOpcoes reordenar/fundo', () => {
  const state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].mao = ['sv08-171'];
  const topo = state.jogadores[0].deck.slice(0, 3);
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha?.tipo, 'escolhaOpcoes');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.valor),
    ['reordenar', 'fundo']);
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.rotuloChave),
    ['escolhaKitReordenar', 'escolhaKitFundo']);
  const r2 = playTrainer(state, 0, 0, { fila: [['reordenar']] });
  assert.equal(r2.precisaEscolha?.tipo, 'olharTopo');
  const r3 = playTrainer(state, 0, 0, { fila: [['reordenar'], [2, 1, 0]] });
  assert.equal(r3.ok, true);
  assert.deepEqual(state.jogadores[0].deck.slice(0, 3), [...topo].reverse());

  const state2 = batalha();
  state2.jogadorAtual = 0;
  campo(state2);
  state2.jogadores[0].mao = ['sv08-171'];
  const topo2 = state2.jogadores[0].deck.slice(0, 3);
  assert.equal(playTrainer(state2, 0, 0, { fila: [['fundo']] }).ok, true);
  assert.deepEqual(state2.jogadores[0].deck.slice(-3).sort(),
    [...topo2].sort());
});

test('1.4 Barganha humano joga: IA responde pelo ramo próprio', () => {
  const state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].mao = ['me01-120'];
  const maoAntes = state.jogadores[0].mao.length;
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, true); // IA com 6 Prêmios não aceita: humano compra 4
  assert.equal(state.jogadores[0].mao.length, maoAntes - 1 + 4);
});

test('1.5 Blowtorch: Ferramenta, Energia e Estádio distinguíveis', () => {
  const ferramenta = Object.values(cards)
    .find((c) => c.trainerType === 'Tool').id;
  const especial = Object.values(cards).find((c) =>
    c.category === 'Energy' && !/Basic/.test(c.name || '')).id;
  const montar = () => {
    const state = batalha();
    state.jogadorAtual = 0;
    campo(state);
    state.jogadores[1].ativo = inst(basico, {
      ferramenta,
      energias: [{ id: especial, tipo: 'Colorless' }],
    });
    state.estadio = 'sv07-131'; state.estadioDono = 1;
    state.jogadores[0].mao = ['me02-086', 'mee-002'];
    return state;
  };
  const r = playTrainer(montar(), 0, 0);
  assert.equal(r.precisaEscolha?.tipo, 'descartarCartaEmJogo');
  assert.equal(r.precisaEscolha.min, 1);
  assert.equal(r.precisaEscolha.max, 1);
  const valores = r.precisaEscolha.opcoes.map((o) => o.valor);
  assert.equal(new Set(valores).size, valores.length, 'valores únicos');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.tipo),
    ['ferramenta', 'energia', 'estadio']);
  assert.match(main, /'descartarCartaEmJogo',/);

  // Escolher a Energia mantém Ferramenta e Estádio.
  let state = montar();
  let valor = playTrainer(state, 0, 0).precisaEscolha.opcoes
    .find((o) => o.tipo === 'energia').valor;
  assert.equal(playTrainer(state, 0, 0, { fila: [[valor]] }).ok, true);
  assert.equal(state.jogadores[1].ativo.ferramenta, ferramenta);
  assert.equal(state.jogadores[1].ativo.energias.length, 0);
  assert.equal(state.estadio, 'sv07-131');

  // Escolher a Ferramenta mantém Energia e Estádio.
  state = montar();
  valor = playTrainer(state, 0, 0).precisaEscolha.opcoes
    .find((o) => o.tipo === 'ferramenta').valor;
  assert.equal(playTrainer(state, 0, 0, { fila: [[valor]] }).ok, true);
  assert.equal(state.jogadores[1].ativo.ferramenta, null);
  assert.equal(state.jogadores[1].ativo.energias.length, 1);
  assert.equal(state.estadio, 'sv07-131');

  // Escolher o Estádio (antes inalcançável) mantém o resto.
  state = montar();
  assert.equal(playTrainer(state, 0, 0, { fila: [['estadio']] }).ok, true);
  assert.equal(state.estadio, null);
  assert.equal(state.jogadores[1].ativo.ferramenta, ferramenta);
  assert.equal(state.jogadores[1].ativo.energias.length, 1);
});

test('rótulos novos nas 6 línguas; Kiran aprovado intacto', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['escolhaKitReordenar', 'escolhaKitFundo',
      'escolhaBarganhaPremio', 'escolhaBarganhaComprar',
      'escolhaDescartarEmJogo']) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
  // Pop-up Kiran: tópicos inteiros nos botões, como aprovado.
  assert.match(battleSrc, /topicosNosBotoes: true/);
  assert.match(main, /topico-popup/);
  assert.match(main, /rotuloOpcaoEscolha\(o, idx\)/);
});
