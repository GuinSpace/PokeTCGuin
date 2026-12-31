// v0.6: brilho cobrindo a carta INTEIRA nos dois tipos (sem máscara
// de janela de arte) e fim de partida à prova de falha — banner de
// resultado e recompensa sempre aparecem, sem espera longa escondida
// (o shell single-thread com recv sem timeout segurava o PUT do save
// por minutos e a tela ficava presa na última jogada).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  endTurn, concede, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { createCareerFile, applyBattleReward } from '../jogo/js/core/save.js';
import { openPack, rarityKey, packPool } from '../jogo/js/core/packs.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const platformJs = readFileSync(new URL('../jogo/js/platform.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const shell = readFileSync(new URL('../shell/Jogo.cpp', import.meta.url), 'utf8');

test('brilho cobre a carta inteira nos dois tipos, sem máscara de arte', () => {
  // O contêiner do brilho é a carta toda…
  assert.match(css, /\.brilho \{ position:absolute; inset:0;/);
  // …e nenhum tipo recorta para uma área limitada (janela da arte).
  assert.ok(!/\.brilho-(foil|reverse) \{[^}]*inset:/.test(css),
    'foil/reverse sem inset recortado');
  assert.ok(!css.includes('inset:11%'), 'sem a antiga janela da arte');
  // Foil/Holo arco-íris + glitter colorido 10% mais frequente;
  // Reverse feixe branco + glitter branco (cores mantidas).
  assert.match(css, /\.brilho-foil \.brilho-feixe \{[^}]*rgba\(255,90,78/);
  assert.match(css, /\.brilho-reverse \.brilho-feixe \{[^}]*rgba\(255,255,255/);
  assert.match(css, /\.brilho-foil \.glitter \{ animation-duration:2\.4s; \}/);
  assert.match(css, /animation:glitter-brilha 2\.64s/);
  assert.match(mainJs, /sortearGlitter/); // cores em core/glitter.js (v0.11.1)
});

function cenario() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed: 42, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  // Oponente também precisa de Ativo para começar.
  const idxB = state.jogadores[1].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 1, idxB);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  eu.ativo.id = 'me06-008'; // Shaymin: Atropelar 20 (+20 no Banco)
  eu.ativo.dano = 0;
  eu.ativo.condicoes = {};
  eu.ativo.energias = [{ id: 'mee-001', tipo: 'Grass' }];
  opp.ativo.id = 'me06-008';
  opp.ativo.condicoes = {};
  return state;
}

test('vitória por Prêmios: pegar o último Prêmio encerra a partida', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  eu.premios = eu.premios.slice(0, 1); // falta 1 Prêmio
  opp.banco = []; // sem alvo de Banco para o efeito do Shaymin
  opp.ativo.dano = 70; // 80 HP, morre com 20 (sem fraqueza a Grama)
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 0);
  assert.equal(state.motivoVitoria, 'premios');
  assert.equal(eu.premios.length, 0);
});

test('vitória por oponente sem Pokémon em jogo', () => {
  const state = cenario();
  const opp = state.jogadores[1];
  opp.banco = [];
  opp.ativo.dano = 70;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 0);
  assert.equal(state.motivoVitoria, 'semPokemon');
});

test('derrota por deck vazio ao começar o turno', () => {
  const state = cenario();
  state.jogadores[1].deck = [];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 0);
  assert.equal(state.motivoVitoria, 'deckVazio');
});

test('desistência encerra com motivo próprio (recompensa zero)', () => {
  const state = cenario();
  assert.equal(concede(state, 0).ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 1);
  assert.equal(state.motivoVitoria, 'desistencia');
});

function carreira() {
  return createCareerFile({
    nome: 'Teste', jogador: 'Teste', nomeRival: 'Rival', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
}

test('recompensa: vitória 400 + 1 pacote, derrota 250, desistência 0', () => {
  const f1 = carreira();
  const moedasAntes = f1.carreira.moedas;
  const r1 = applyBattleReward(f1, {
    vitoria: true, tipoBatalha: 'aleatoria', colecoesPadrao: ['me06'],
  });
  assert.deepEqual({ moedas: r1.moedas, pacotes: r1.pacotes },
    { moedas: 400, pacotes: 1 });
  assert.equal(f1.carreira.moedas, moedasAntes + 400);
  const pacotesBatalha = f1.carreira.pacotes
    .filter((p) => p.origem === 'batalha')
    .reduce((s, p) => s + p.quantidade, 0);
  assert.equal(pacotesBatalha, 1);

  const f2 = carreira();
  const r2 = applyBattleReward(f2, { vitoria: false, tipoBatalha: 'espelho' });
  assert.deepEqual({ moedas: r2.moedas, pacotes: r2.pacotes },
    { moedas: 250, pacotes: 0 });

  const f3 = carreira();
  const antes3 = f3.carreira.moedas;
  const r3 = applyBattleReward(f3, {
    vitoria: false, desistiu: true, tipoBatalha: 'aleatoria',
  });
  assert.deepEqual({ moedas: r3.moedas, pacotes: r3.pacotes },
    { moedas: 0, pacotes: 0 });
  assert.equal(f3.carreira.moedas, antes3);
});

test('recompensa não quebra com save antigo incompleto', () => {
  const f = carreira();
  delete f.carreira.pacotes;
  f.carreira.moedas = undefined;
  const r = applyBattleReward(f, {
    vitoria: true, tipoBatalha: 'aleatoria', colecoesPadrao: ['me06'],
  });
  assert.equal(r.moedas, 400);
  assert.equal(f.carreira.moedas, 400);
  assert.equal(f.carreira.pacotes.length, 1);
});

test('fim de partida à prova de falha: watchdog, crédito único, sem espera longa', () => {
  // finalizar só marca aplicada DEPOIS de creditar e nunca lança.
  const fim = mainJs.slice(mainJs.indexOf('async function finalizarBatalhaInterno'),
    mainJs.indexOf('function garantirRevisaoBatalha'));
  assert.ok(fim.indexOf('applyBattleReward') <
    fim.indexOf('recompensaAplicada = true', fim.indexOf('applyBattleReward')),
    'marca aplicada só depois de creditar');
  assert.match(fim, /catch/);
  assert.match(fim, /recompensaSalva/);
  // Watchdog redesenha quando a animação termina e garante finalizar.
  assert.match(mainJs, /function garantirRevisaoBatalha\(\)/);
  assert.match(mainJs, /garantirRevisaoBatalha\(\);\n\}/);
  assert.match(mainJs, /timerRevisao = setTimeout/);
  // Fluxos async com recuperação em caso de exceção.
  assert.match(mainJs, /console\.error\('Falha após ação de batalha'/);
  assert.match(mainJs, /console\.error\('Falha no turno da IA'/);
  // Botão voltar tenta gravar de novo e sempre sai.
  assert.match(mainJs, /voltar-carreira[\s\S]{0,700}finalizarBatalhaSeFim/);
  // Nenhuma espera escondida longa: animação final limitada a ~1,95 s (v0.11.2: moeda revela no fim)
  // e fila de moedas curta.
  assert.match(mainJs, /duracao = Math\.max\(duracao, 1950\)/);
  // Nenhuma moeda é descartada da fila (v0.16.1: a fila curta
  // apagava moedas comuns e o efeito aparecia antes do giro).
  assert.ok(!mainJs.includes('filaMoedas.splice'));
  assert.match(mainJs, /NENHUMA moeda é descartada da fila/);
  // Cliente: fetch do save com timeout curto.
  assert.match(platformJs, /AbortSignal\.timeout\(timeoutMs\)/);
  assert.match(platformJs, /timeoutMs = 6000/);
  // Shell: thread por conexão + timeout de socket (a causa da espera
  // de minutos) e ping na versão atual.
  assert.match(shell, /clientThread/);
  assert.match(shell, /SO_RCVTIMEO/);
  assert.match(shell, /SO_SNDTIMEO/);
  assert.match(shell, /kVersaoShell/); // ping anuncia a versão do shell
  assert.match(shell, /rotas/);
});

test('strings v0.6 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.entries(STRINGS);
  assert.equal(linguas.length, 6);
  const total = Object.keys(linguas[0][1]).length;
  for (const [lingua, strings] of linguas) {
    assert.equal(Object.keys(strings).length, total, lingua);
    assert.equal(strings.version, 'v0.17.3', lingua);
    assert.ok(strings.erroSalvarRecompensa, lingua);
  }
});

test('pacotes: rates simulados batem com o real da era Mega Evolution', () => {
  // Auditoria pedida pelo Guinsilva (achou especiais frequentes demais).
  // Simulação com semente fixa; tolerância larga para o ruído, estreita
  // o bastante para pegar slot somando chance em dobro ou pool errado.
  const mulberry = (a) => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const esperadoPorColecao = { // % por pacote, cada coleção a sua
    me05: { doubleRare: 21.02, ultraRare: 8.30, illustrationRare: 11.01,
      specialIllustrationRare: 1.25, megaHyperRare: 0.09 },
    me06: { doubleRare: 20, ultraRare: 8, illustrationRare: 10,
      specialIllustrationRare: 1.18, megaHyperRare: 0.08 },
  };
  for (const setId of ['me05', 'me06']) {
    const esperado = esperadoPorColecao[setId];
    const pool = packPool(cards, setId);
    for (const rk of Object.keys(esperado)) {
      assert.ok(pool[rk].length > 0, `${setId} tem ${rk} no pool`);
    }
    const N = 20000;
    const rng = mulberry(12345);
    const packsCom = {};
    for (let i = 0; i < N; i++) {
      const pack = openPack({ cardsById: cards, setId, rng });
      assert.equal(pack.length, 10);
      for (const rk of new Set(pack.map((item) => rarityKey(cards[item.id])))) {
        packsCom[rk] = (packsCom[rk] || 0) + 1;
      }
    }
    for (const [rk, pct] of Object.entries(esperado)) {
      const medido = (packsCom[rk] || 0) / N * 100;
      const tolerancia = pct < 1 ? 0.35 : 1.6;
      assert.ok(Math.abs(medido - pct) <= tolerancia,
        `${setId} ${rk}: medido ${medido.toFixed(2)}% vs real ${pct}%`);
    }
  }
  // Raridade localizada mapeia certo nas 6 línguas do catálogo.
  assert.equal(rarityKey('Ilustração Rara Especial'), 'specialIllustrationRare');
  assert.equal(rarityKey('Rara Ilustración Especial'), 'specialIllustrationRare');
  assert.equal(rarityKey('Illustration spéciale rare'), 'specialIllustrationRare');
  assert.equal(rarityKey('Ultra Selten'), 'ultraRare');
  assert.equal(rarityKey('Ultrarara'), 'ultraRare');
});

test('fim do turno da IA redesenha depois de liberar iaJogando', () => {
  // Regressão achada dirigindo o jogo: o último redesenho do turno da
  // IA ainda era com iaJogando=true e o finally só zerava a flag sem
  // redesenhar — "Encerrar turno"/"Desistir" ficavam desabilitados e
  // o aviso "oponente jogando" preso mesmo já sendo a vez do jogador.
  const ia = mainJs.slice(mainJs.indexOf('async function rodarTurnoIA'),
    mainJs.indexOf('async function aposAcaoBatalha'));
  assert.match(ia, /alvo\.iaJogando = false;[\s\S]*?telaBatalha\(\)/);
});
