// v0.4.2: tudo que foi acertado desde a v0.4.1 — descarte sem marcação
// de topo, ataque parcial (dano base liberado), barra do Banco sem
// nome, sem barrinha de estado vazia, promoção vendo qualquer carta
// (arrastar ou botão), home sem rival e brilho foil animado em dois
// tipos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  attackSupported, attackPartialInfo, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

// Batalha forçada: Masquerain (me06-104) ativa contra Shaymin, turno
// do jogador 0 já fora do primeiro turno.
function cenario(ativoId = 'me06-104') {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects: {}, seed: 42, nomes: ['A', 'B'], iaB: true, // v0.5: sem definições = parcial
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  eu.ativo.id = ativoId;
  eu.ativo.dano = 0;
  eu.ativo.condicoes = {};
  eu.ativo.energias = [{ id: 'mee-001', tipo: 'Grass' }];
  opp.ativo.id = 'me06-008'; // Shaymin, 80 HP, fraqueza a Fogo
  opp.ativo.dano = 0;
  opp.ativo.condicoes = {};
  return state;
}

test('ataque parcial: Masquerain causa o dano base, efeito pulado com aviso', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  assert.equal(attackSupported(state, eu.ativo, 0), false);
  assert.deepEqual(attackPartialInfo(state, eu.ativo, 0),
    { danoBase: 30, semDano: false });
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, 'ataque não fica totalmente bloqueado');
  assert.equal(state.jogadores[1].ativo.dano, 30, 'dano base aplicado');
  assert.ok(state.log.some((e) => e.chave === 'logAtaqueParcial'),
    'aviso no registro');
});

test('ataque parcial: dano "×" depende do efeito, não inventa dano', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  assert.deepEqual(attackPartialInfo(state, eu.ativo, 1),
    { danoBase: 0, semDano: true });
  const r = attack(state, 0, 1, {});
  assert.equal(r.ok, true, 'pode usar, só não causa dano');
  assert.equal(state.jogadores[1].ativo.dano, 0);
});

test('ataque parcial: dano "10+" libera o mínimo garantido', () => {
  const state = cenario('me06-005'); // Cacturne, Punishing Needles 10+
  const eu = state.jogadores[0];
  assert.deepEqual(attackPartialInfo(state, eu.ativo, 1),
    { danoBase: 10, semDano: false });
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 10);
});

test('IA usa ataque parcial pela parte suportada', () => {
  const state = cenario();
  // Vez da IA com Masquerain ativa e Energia para o Padrão Pavoroso.
  state.jogadorAtual = 1;
  state.jogadores[1].turnosJogados = 2;
  const ia = state.jogadores[1];
  ia.ativo.id = 'me06-104';
  ia.ativo.energias = [{ id: 'mee-001', tipo: 'Grass' }];
  ia.mao = [];
  state.jogadores[0].ativo.id = 'me06-008';
  state.jogadores[0].ativo.dano = 0;
  let acao = null;
  for (let k = 0; k < 12 && state.jogadorAtual === 1; k++) {
    acao = aiNextAction(state, 1);
    if (!acao || acao.tipo === 'ataque' || acao.tipo === 'fim') break;
  }
  assert.equal(acao?.tipo, 'ataque');
  assert.equal(state.jogadores[0].ativo.dano, 30,
    'IA causou o dano base do ataque parcial');
});

test('descarte sem marcação de topo', () => {
  assert.ok(!mainJs.includes('topoDoDescarte'));
  assert.ok(!mainJs.includes('descarte-topo'));
  assert.ok(!css.includes('.descarte-topo'));
});

test('barra do Banco sem nome; Ativo mantém nome à direita', () => {
  assert.match(mainJs, /barra-vida \$\{ativo \? '' : 'barra-banco'\}/);
  assert.match(mainJs,
    /\$\{ativo \? `<span class="barra-vida-nome">\$\{esc\(nomeCarta\(inst\.id\)\)\}<\/span>` : ''\}/);
  assert.match(css, /\.barra-banco \.barra-vida-topo \{ justify-content:flex-end; \}/);
  assert.match(css, /\.poke-ativo \.barra-vida \{[^}]*left:calc\(100% \+ 14px\);/);
});

test('sem barrinha de estado vazia no pop-up', () => {
  assert.match(mainJs, /const estadoPartes = inst \? \[/);
  assert.match(mainJs,
    /\$\{estadoPartes\.length\s*\? `<div class="popup-estado">/);
});

test('promoção: ver qualquer carta, arrastar ou botão no pop-up', () => {
  // Clique durante a promoção abre leitura (banco destacado ganha botão).
  assert.match(mainJs, /const promocaoAberta = \(\) =>/);
  assert.match(mainJs, /\{ tipo: 'promover', uid \} : \{ tipo: 'campo' \}/);
  assert.match(mainJs, /data-popup-acao="promover"/);
  assert.match(mainJs, /acao === 'promover'/);
  // Arrastar do Banco até o slot do Ativo promove.
  assert.match(mainJs, /zonas: new Set\(\['ativo'\]\)/);
  assert.match(mainJs, /acaoTroca === 'promover'\) \{\s*if \(resolvePending\(state, uid\)\.ok\)/);
  // Leitura liberada (mão/descarte/estádio/ferramenta) sem cancelar.
  assert.match(mainJs, /const leituraLiberada = \(\) =>/);
  // v0.15.2: sem parágrafo de dica no pop-up de promoção —
  // só o título curto da escolha.
  assert.doesNotMatch(mainJs, /escolhaPromoverDica/);
});

test('home sem menção ao rival no card da Carreira', () => {
  for (const [lingua, strings] of Object.entries(STRINGS)) {
    assert.ok(!/rival/i.test(strings.homeCareerSummary), lingua);
    assert.ok(!/rival/i.test(strings.homeCareerEmpty), lingua);
  }
  assert.ok(!/homeCareerSummary', \{[^}]*rival/.test(mainJs));
});

test('brilho foil animado em dois tipos, sem degradê estático', () => {
  assert.match(mainJs, /function brilhoHtml\(variante\)/);
  assert.match(mainJs, /brilhoHtml\(variante\)/); // coleção/pacote
  assert.match(mainJs, /brilhoHtml\(variantePossuida\(id\)\)/); // construtor
  assert.match(mainJs, /brilhoHtml\(contexto\?\.variante\)/); // leitura
  // Glitter aleatório + feixe ocasional (sorteio em core/glitter.js
  // desde a v0.11.1, re-sorteado a cada aparição).
  assert.match(mainJs, /sortearGlitter\(variante\)/);
  assert.match(css, /@keyframes glitter-brilha/);
  assert.match(css, /@keyframes brilho-feixe-passa/);
  // Foil: arco-íris e frequência 10% maior (ciclo 2.4s contra 2.64s).
  assert.match(css, /\.brilho-foil \.glitter \{ animation-duration:2\.4s; \}/);
  assert.match(css, /animation:glitter-brilha 2\.64s/);
  assert.match(css, /\.brilho-foil \.brilho-feixe \{[^}]*rgba\(255,90,78/);
  // Reverse: feixe branco sobre a carta toda, sem máscara.
  assert.match(css, /\.brilho-reverse \.brilho-feixe \{[^}]*rgba\(255,255,255/);
  assert.ok(!/\.brilho-reverse \{[^}]*inset:(?!0)/.test(css),
    'reverse sem recorte/máscara');
  // Pausa fora da tela e respeita reduced-motion.
  assert.match(mainJs, /IntersectionObserver/);
  assert.match(css, /prefers-reduced-motion/);
  // Degradê estático antigo removido.
  assert.ok(!css.includes('.brilho-foil::after'));
});

test('strings v0.4.2 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.entries(STRINGS);
  assert.equal(linguas.length, 6);
  const total = Object.keys(linguas[0][1]).length;
  for (const [lingua, strings] of linguas) {
    assert.equal(Object.keys(strings).length, total, lingua);
    assert.equal(strings.version, 'v0.17.2', lingua);
    assert.ok(strings.ataqueParcialDano && strings.ataqueParcialSemDano &&
      strings.logAtaqueParcial && strings.escolhaPromoverDica, lingua);
  }
});

test('coroa da moeda intocada', () => {
  assert.ok(mainJs.includes('src="img/moeda-coroa.png"'));
});
