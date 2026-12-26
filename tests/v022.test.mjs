import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attachEnergy,
  resolvePending, cardDef, isBasicPokemon, isBasicEnergyId, BASIC_ENERGY,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiTakeTurn } from '../jogo/js/core/ai.js';
import { deckBadge, cardFormats } from '../jogo/js/core/format.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

function batalha(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['Guilherme', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  return state;
}

test('Energias Básicas são cartas reais do banco de dados (mee-001..008)', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    const catalogo = read(`../jogo/data/cartas.${lang}.json`);
    for (let n = 1; n <= 8; n++) {
      const id = `mee-00${n}`;
      const carta = catalogo[id];
      assert.ok(carta, `${lang} tem ${id}`);
      assert.ok(carta.name, `${lang} ${id} tem nome`);
      assert.match(carta.image, /limitlesstcg.*MEE_00\d_R_[A-Z]{2}_LG\.png$/,
        `${lang} ${id} tem imagem real da carta`);
      assert.equal(carta.basicEnergy, true);
      assert.ok(isBasicEnergyId(id));
      assert.equal(cardFormats(carta).padrao, true, 'energia básica é do Padrão');
    }
  }
  // Decks iniciais usam as cartas reais, não o desenho genérico.
  assert.ok(decks.grama.cartas.some((e) => e.id === 'mee-001'));
  assert.ok(decks.fogo.cartas.some((e) => e.id === 'mee-002'));
  assert.ok(decks.agua.cartas.some((e) => e.id === 'mee-003'));
  for (const deck of Object.values(decks)) {
    assert.ok(!deck.cartas.some((e) => String(e.id).startsWith('energia-basica-')));
    assert.equal(deckBadge(deck.cartas, cards).selo, 'padrao');
  }
  // Nome localizado vem do banco de dados.
  const pt = read('../jogo/data/cartas.pt-BR.json');
  assert.equal(pt['mee-001'].name, 'Energia de Grama');
  assert.equal(cards['mee-001'].name, 'Grass Energy');
});

test('save antigo com energia-basica-* continua funcionando (apelido)', () => {
  const state = batalha(7);
  startBattle(state);
  const eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.mao.push('energia-basica-grama');
  const idx = eu.mao.length - 1;
  assert.equal(cardDef(state, 'energia-basica-grama').name, 'Grass Energy');
  assert.equal(attachEnergy(state, 0, idx, eu.ativo.uid).ok, true);
  assert.equal(eu.ativo.energias[0].tipo, 'Grass');
  assert.equal(BASIC_ENERGY['mee-001'], 'Grass');
});

test('IA joga uma ação por vez (passo a passo para a interface)', () => {
  const state = batalha(13);
  startBattle(state);
  // Força a vez da IA com mão conhecida.
  const opp = state.jogadores[1];
  state.jogadorAtual = 1;
  state.primeiroJogador = 0;
  opp.turnosJogados = 2;
  opp.banco = [];
  opp.mao = ['me06-018', 'mee-002']; // Growlithe + Energia de Fogo
  const logAntes = state.log.length;
  const acao1 = aiNextAction(state, 1);
  assert.equal(acao1.tipo, 'baixou', 'primeira ação: baixar o Básico');
  assert.equal(opp.banco.length, 1);
  assert.equal(state.jogadorAtual, 1, 'turno continua com a IA');
  assert.ok(state.log.length - logAntes <= 2, 'só uma ação registrada');
  const acao2 = aiNextAction(state, 1);
  assert.equal(acao2.tipo, 'energia', 'segunda ação: anexar Energia');
  assert.ok(acao2.uid, 'ação indica a carta afetada para destacar');
  // Chamando até o fim, o turno passa para o jogador.
  let guard = 0;
  while (state.jogadorAtual === 1 && state.fase === 'jogando' &&
         !state.pendente && guard++ < 30) {
    assert.ok(aiNextAction(state, 1), 'cada passo faz uma ação');
  }
  assert.ok(state.jogadorAtual === 0 || state.fase === 'fim' || state.pendente);
});

test('ritmo da IA não trava escolha pendente do jogador', () => {
  const state = batalha(9);
  startBattle(state);
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  const inst = (uid, id, energias = []) => ({
    uid, id, dano: 0,
    energias: energias.map((tipo) => ({ id: 'mee-002', tipo })),
    ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1,
    naoPodeUsar: null,
  });
  opp.ativo = inst('growlithe', 'me06-018', ['Colorless']);
  opp.banco = [];
  opp.mao = [];
  eu.ativo = inst('heracross', 'me06-001');
  eu.banco = [inst('cacnea', 'me06-004'), inst('surskit', 'me06-002')];
  state.jogadorAtual = 1;
  state.primeiroJogador = 0;
  opp.turnosJogados = 2;
  const acao = aiNextAction(state, 1); // Roar: força a troca do jogador
  assert.equal(acao.tipo, 'ataque');
  assert.ok(state.pendente, 'escolha obrigatória criada');
  // Com escolha pendente, a IA não age (a interface pausa aqui).
  assert.equal(aiNextAction(state, 1), null);
  assert.ok(state.pendente, 'escolha continua esperando o jogador');
  assert.equal(resolvePending(state, 'cacnea').ok, true);
  assert.equal(state.jogadorAtual, 0, 'turno passou após a escolha');
});

test('oponente virado na preparação, revelado ao começar (interface)', () => {
  // A tela só revela o lado do oponente fora da preparação.
  assert.match(mainJs, /oponenteVirado = state\.fase === 'preparacao'/);
  assert.match(mainJs, /virada" data-uid/);
  assert.match(mainJs, /cartaVirada/);
  // Clique em carta virada não lê as informações dela.
  assert.match(mainJs, /doOponente && state\.fase === 'preparacao'\) return/);
});

test('layout em grade fixa sem sobreposição (interface)', () => {
  // Playmats com destaque de turno, log chat lateral, ações em área própria.
  // v0.3: layout aprovado (metades vermelho/azul, arena, log chat).
  assert.match(mainJs, /metade-oponente/);
  assert.match(mainJs, /metade-jogador/);
  assert.match(mainJs, /chat-msg/);
  assert.match(css, /body\.em-batalha header, body\.em-batalha nav \{ display:none; \}/);
  assert.match(css, /\.metade-jogador\.vez \{[^}]*var\(--destaque\)/);
  assert.match(css, /\.batalha-tela \{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.banco \{[^}]*display:flex/);
  // Arrastar com pointer events + fantasma; clique lê a carta.
  assert.match(mainJs, /pointerdown/);
  assert.match(mainJs, /elementsFromPoint/);
  assert.match(mainJs, /detalheCarta\(\s*el\.dataset\.catalogoCarta/);
  // IA passo a passo com pausa na interface.
  assert.match(mainJs, /aiNextAction\(state, 1,/);
  assert.match(mainJs, /dormir\(Math\.max\(acao\?\.tipo === 'ataque' \? 1300 : 950,/);
});

test('strings novas presentes nas 6 línguas', () => {
  for (const [lang, dict] of Object.entries(STRINGS)) {
    for (const chave of ['cartaVirada', 'lerCarta', 'iaJogando', 'version']) {
      assert.ok(dict[chave], `${lang} tem ${chave}`);
    }
    assert.equal(dict.version, 'v0.16.5');
  }
});

test('IA contra IA continua terminando (aiTakeTurn sobre o passo a passo)', () => {
  for (const seed of [1, 2, 3, 99]) {
    const state = createBattle({
      deckA: expandDeck(decks.agua.cartas),
      deckB: expandDeck(decks.grama.cartas),
      cards, effects, seed, nomes: ['IA1', 'IA2'], iaB: true,
    });
    state.jogadores[0].ia = true;
    const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, 0, idx);
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      if (state.pendente) break;
    }
    assert.equal(state.fase, 'fim', `seed ${seed} terminou`);
  }
});
