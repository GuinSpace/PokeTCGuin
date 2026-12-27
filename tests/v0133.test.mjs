// v0.13.3 — Estádio de mesmo nome não pode ser jogado, menu do
// topo "Loja (x)" e cartas avulsas antes dos pacotes na loja.
// (Pilotagem da IA tem teste próprio em v0133-ia.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = texto('../jogo/js/main.js');

function cenario() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed: 42, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  state.log = [];
  return state;
}

test('Estádio de mesmo nome do que está em campo não pode ser jogado', () => {
  const state = cenario();
  const p = state.jogadores[0];
  // Forest of Vitality já em campo (outra impressão, mesmo nome).
  state.estadio = 'me02.5-188';
  state.estadioDono = 1;
  state.estadioCartas = ['me02.5-188'];
  p.mao = ['me01-117', ...p.mao];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, false, 'mesmo nome bloqueado p/ o jogador');
  assert.equal(state.estadio, 'me02.5-188', 'estádio em campo intacto');
  assert.equal(p.mao[0], 'me01-117', 'carta continua na mão');
  // A IA também não pode.
  state.jogadorAtual = 1;
  state.jogadores[1].mao = ['me03-109', ...state.jogadores[1].mao];
  assert.equal(playTrainer(state, 1, 0).ok, false, 'mesmo nome bloqueado p/ a IA');
  assert.equal(state.estadio, 'me02.5-188');
  // Estádio de nome diferente continua podendo substituir.
  state.jogadorAtual = 0;
  p.mao = ['me01-129', ...p.mao.slice(1)]; // Surfing Beach
  assert.equal(playTrainer(state, 0, 0).ok, true, 'nome diferente joga');
  assert.equal(state.estadio, 'me01-129');
  // Sem estádio em campo, joga normalmente.
  const state2 = cenario();
  state2.jogadores[0].mao = ['me01-117', ...state2.jogadores[0].mao];
  assert.equal(playTrainer(state2, 0, 0).ok, true);
  assert.equal(state2.estadio, 'me01-117');
});

test('Estádio de mesmo nome fica apagado na mão', () => {
  const alvos = mainJs.slice(mainJs.indexOf('function alvosValidos'),
    mainJs.indexOf('function abrirEscolhaUI'));
  assert.ok(alvos.includes(
    "def.trainerType === 'Stadium' && state.estadio &&\n" +
    '        cardDef(state, state.estadio)?.name === def.name'),
    'alvosValidos apaga o Estádio de mesmo nome');
});

test('menu do topo é "Loja (x)" nas 6 línguas', () => {
  const esperado = {
    'pt-BR': 'Loja ({n})', en: 'Shop ({n})', es: 'Tienda ({n})',
    fr: 'Boutique ({n})', de: 'Shop ({n})', it: 'Negozio ({n})',
  };
  for (const [lang, rotulo] of Object.entries(esperado)) {
    assert.equal(STRINGS[lang].abrirPacotesX, rotulo, lang);
    assert.equal(STRINGS[lang].version, 'v0.16.7', lang);
    assert.ok(!/pacote|pack|sobre|booster|bustine/i.test(
      STRINGS[lang].abrirPacotes), `${lang} sem contador também é Loja`);
  }
  // v0.15.0: aba montada pelo JS com ícone, rótulo Loja (x).
  assert.ok(mainJs.includes("tela: 'pacotes', chave: 'abrirPacotes'"));
  assert.ok(mainJs.includes("tr('abrirPacotesX', { n: totalPacotesGuardados() })"));
});

test('cartas avulsas no topo da loja, antes dos pacotes', () => {
  const tela = mainJs.slice(mainJs.indexOf('function telaPacotes()'),
    mainJs.indexOf('function telaColecao()') > 0
      ? mainJs.indexOf('function telaColecao()')
      : mainJs.indexOf('function telaPacotes()') + 6000);
  const posAvulsas = tela.indexOf('${avulsasHtml}');
  const posPacotes = tela.indexOf('class="loja-pacotes"');
  assert.ok(posAvulsas > 0 && posPacotes > 0);
  assert.ok(posAvulsas < posPacotes, 'avulsas antes dos pacotes');
  assert.equal(tela.split('${avulsasHtml}').length - 1, 1,
    'vitrine aparece uma vez só');
});

test('voltar do fim da batalha vai p/ Batalhar com seleção preservada', () => {
  const handler = mainJs.slice(
    mainJs.indexOf("getElementById('voltar-carreira')"),
    mainJs.indexOf("getElementById('voltar-construtor')"));
  assert.ok(handler.includes("irPara('batalhaIA')"), 'destino Batalhar');
  assert.ok(!handler.includes("irPara('carreira')"), 'não vai p/ Carreira');
  assert.ok(handler.includes('selecaoIA.modo = meta.tipoBatalha'),
    'modo espelho/rival/livre preservado');
  assert.ok(handler.includes('selecaoIA.dificuldade = meta.dificuldade'),
    'dificuldade preservada (revanche/histórico)');
  assert.ok(handler.includes(
    'selecaoIA.tipo = meta.tipoPedido || meta.tipoOponente'),
    'tipo pedido preservado, aleatório continua aleatório');
  assert.ok(handler.includes("irPara('competitivos')"),
    'competitivo volta p/ a biblioteca');
  assert.ok(handler.includes('competitivoAberto = null'),
    'biblioteca, não a lista aberta');
  // tipoPedido nasce na partida e atravessa histórico/revanche.
  assert.ok(mainJs.includes('meta.tipoPedido = tipoPedido'));
  assert.ok(mainJs.includes('tipoPedido: meta.tipoPedido || null'));
  assert.ok(mainJs.includes('tipoPedido: entrada.tipoPedido || null'));
  for (const lang of Object.keys(STRINGS)) {
    assert.ok(STRINGS[lang].voltarBatalhar, `${lang} tem voltarBatalhar`);
  }
});
