// v0.12 — regressão do travamento das listas Slowking na simulação
// IA vs IA (tools/simular-competitivos.mjs --jogos 3: 5 'guard',
// todos nas 3 listas Slowking). Causa: a IA ativava o Estádio
// Academy at Night (pôr uma carta da mão no topo do deck) todo
// turno, dos dois lados, sem nenhum ataque que lesse o topo — a
// carta colocada era a compra do turno seguinte, o deck nunca
// andava e a partida não terminava em 400 turnos. Correção
// genérica em ai.js: Estádio mão→topo só p/ preparar ataque
// pagável que consome o topo neste turno, com a carta certa
// escolhida; e o ataque que copia o topo (Seek Inspiration) passou
// a valer o dano copiado esperado, senão a IA nunca o usava.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const decks = ler('../jogo/data/decks-iniciais.json');
const competitivos = ler('../jogo/data/decks-competitivos.json');

const ACADEMY = 'sv06.5-054';
const SLOWPOKE = 'sv07-057';
const SLOWKING = 'sv07-058';
const ANNIHILAPE = 'me05-041'; // Ghostly Blow: 100 + contadores no Banco
const DRAPION = 'me03-052';
const VIRIZION = 'me06-009';
const SHAYMIN = 'me06-008';
const TANQUE = 'me06-011'; // Mega Golisopod ex, 340 HP

function cenario() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects: efeitos, markers: marcadores, seed: 42,
    nomes: ['A', 'B'], iaA: true, iaB: true,
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.pendente = null;
  state.estadio = ACADEMY;
  for (const p of state.jogadores) {
    p.turnosJogados = 3;
    p.apoiadorUsado = false;
    p.energiaAnexada = false;
    p.recuoUsado = false;
    p.banco = [];
    p.descarte = [];
  }
  return state;
}
let seq = 0;
function inst(id, energias = []) {
  return {
    uid: `slow-${seq++}`, id, dano: 0, pilha: [],
    energias: energias.map((tipo) => ({
      id: tipo === 'Psychic' ? 'mee-005' : 'mee-001', tipo,
    })),
    ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
    entrouTurno: 0, habilidadeUsadaContagem: -1, venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  };
}
const usosTopo = (state) =>
  state.log.filter((l) => l.chave === 'logCartaTopoDeck');

test('Academy sem ataque que leia o topo: IA não usa e o deck anda', () => {
  const state = cenario();
  const [a, b] = state.jogadores;
  // O estado travado da simulação: Ativos sem Energia, mão com a
  // carta que seria devolvida ao topo todo turno, dos dois lados.
  a.ativo = inst(SLOWPOKE);
  a.mao = [ANNIHILAPE];
  a.deck = Array(20).fill('mee-005');
  b.ativo = inst(VIRIZION);
  b.mao = [SHAYMIN];
  b.deck = Array(20).fill('mee-001');
  const decksAntes = [a.deck.length, b.deck.length];
  for (let rodada = 0; rodada < 6 && state.fase === 'jogando'; rodada++) {
    aiTakeTurn(state, state.jogadorAtual);
    let g = 0;
    while (state.pendente && g++ < 10) aiResolvePending(state);
  }
  assert.equal(usosTopo(state).length, 0,
    'nenhum lado devolve a carta da mão ao topo sem payoff');
  assert.ok(a.deck.length < decksAntes[0] && b.deck.length < decksAntes[1],
    'as compras avançam (deck diminui dos dois lados)');
});

test('Academy com Seek Inspiration pagável: põe o alvo e copia o ataque', () => {
  const state = cenario();
  const [a, b] = state.jogadores;
  a.ativo = inst(SLOWKING, ['Psychic', 'Colorless']);
  a.mao = [ANNIHILAPE];
  a.deck = Array(20).fill('mee-005');
  b.ativo = inst(VIRIZION);
  b.banco = [inst(SHAYMIN)];
  b.mao = [];
  b.deck = Array(20).fill('mee-001');
  aiTakeTurn(state, 0);
  // Log não nomeia a carta posta no topo (zona oculta, auditoria
  // revelar 2026-12-27): prova pelo estado, não pelo Registro.
  assert.equal(usosTopo(state).length, 1, 'Academy pôs 1 carta no topo');
  assert.ok(usosTopo(state).every((l) => !l.params.carta));
  assert.ok([...a.deck, ...a.descarte].includes(ANNIHILAPE),
    'a carta escolhida p/ o topo é o Annihilape da mão');
  assert.ok(state.log.some((l) => l.chave === 'logCopiouAtaque'),
    'Seek Inspiration copiou o ataque do topo');
  assert.equal(b.ativo.dano, 100, 'Ghostly Blow acertou o Ativo');
  assert.ok(!a.mao.includes(ANNIHILAPE), 'a carta não voltou p/ a mão');
});

test('Academy não prepara topo pior que o outro ataque pagável', () => {
  const state = cenario();
  const [a, b] = state.jogadores;
  // Super Psy Bolt (120) já pagável; Drapion no topo valeria menos.
  a.ativo = inst(SLOWKING, ['Psychic', 'Psychic', 'Colorless']);
  a.mao = [DRAPION];
  a.deck = Array(20).fill('mee-005');
  b.ativo = inst(TANQUE);
  b.mao = [];
  b.deck = Array(20).fill('mee-001');
  aiTakeTurn(state, 0);
  assert.equal(usosTopo(state).length, 0);
  assert.equal(b.ativo.dano, 120, 'atacou com Super Psy Bolt');
});

test('as 5 partidas Slowking que travavam agora terminam', () => {
  const starter = decks.grama.cartas;
  const slowking = competitivos.listas
    .filter((l) => l.arquetipo === 'Slowking');
  assert.equal(slowking.length, 3);
  // Combinações lista×semente que davam 'guard' antes da correção.
  const travadas = [
    ['Richard Anderson', 1274],
    ['Leander Andreichuk', 1000],
    ['Leander Andreichuk', 1137],
    ['Alejandro Luciano Eijo', 1137],
    ['Alejandro Luciano Eijo', 1274],
  ];
  for (const [jogador, seed] of travadas) {
    const lista = slowking.find((l) => l.jogador === jogador);
    const state = createBattle({
      deckA: expandDeck(lista.cartas), deckB: expandDeck(starter),
      cards, effects: efeitos, markers: marcadores, seed,
      nomes: ['A', 'B'], iaA: true, iaB: true,
    });
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      let g = 0;
      while (state.pendente && g++ < 10) aiResolvePending(state);
    }
    assert.equal(state.fase, 'fim',
      `${jogador} seed ${seed} termina (turnos=${state.contagemTurnos})`);
    assert.ok(usosTopo(state).length < 10,
      `${jogador} seed ${seed}: Academy só com payoff ` +
      `(${usosTopo(state).length} usos)`);
  }
});
