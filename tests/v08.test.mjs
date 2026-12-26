// v0.8 — animações de cartas em fila (referência aprovada), arrastar
// sem duplicar a carta na mão e tela de pacotes nova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  playTrainer, endTurn, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { applyBattleReward } from '../jogo/js/core/save.js';
import { isPackSet } from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const colecoes = read('../jogo/data/colecoes.json');
const main = readText('../jogo/js/main.js');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

function cenario(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}

test('fila: compra de turno gera evento comprar do deck p/ mão', () => {
  const state = cenario();
  assert.equal(endTurn(state, 0).ok, true);
  // Turno da IA começa comprando: evento dela, sem revelar na UI.
  const compras = state.eventosAnimacao.filter((e) => e.tipo === 'comprar');
  assert.ok(compras.length >= 1);
  assert.equal(compras[0].jogador, 1);
  assert.equal(compras[0].origem, 'deck');
  assert.equal(compras[0].ids.length, 1);
});

test('fila em ordem: embaralhar a mão no deck, embaralhar e comprar', () => {
  const state = cenario();
  // Acha um Treinador suportado de embaralhar a mão e comprar.
  const id = Object.keys(effects).find((cid) => {
    const t = effects[cid]?.treinador;
    return t?.acoes?.some((a) => a.tipo === 'embaralharMaoComprarSi');
  });
  assert.ok(id, 'treinador de embaralhar mão existe');
  state.jogadores[0].mao = [id, ...state.jogadores[0].mao.slice(0, 3)];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const tipos = state.eventosAnimacao.map((e) => e.tipo);
  const iVoltar = tipos.indexOf('voltarDeck');
  const iEmb = tipos.indexOf('embaralhar');
  const iComprar = tipos.indexOf('comprar');
  assert.ok(iVoltar >= 0 && iEmb > iVoltar && iComprar > iEmb,
    `ordem descarta/volta -> embaralha -> compra: ${tipos.join(',')}`);
  // O próprio Treinador usado vai ao descarte (animado também).
  assert.ok(tipos.includes('descarte'));
});

test('fila: descarte p/ deck e Prêmio p/ mão geram eventos', () => {
  const state = cenario();
  const id = Object.keys(effects).find((cid) => {
    const t = effects[cid]?.treinador;
    return t?.acoes?.some((a) => a.tipo === 'embaralharDescarte');
  });
  assert.ok(id, 'treinador de embaralhar descarte existe');
  state.jogadores[0].descarte = ['mee-001', 'mee-002'];
  state.jogadores[0].mao = [id];
  const r = playTrainer(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  const voltar = state.eventosAnimacao.filter((e) => e.tipo === 'voltarDeck');
  assert.ok(voltar.length >= 1);
  assert.equal(voltar[0].origem, 'descarte');
  assert.ok(state.eventosAnimacao.some((e) => e.tipo === 'embaralhar'));

  // Nocaute: cartas do derrotado ao descarte + Prêmio p/ mão do vencedor.
  const s2 = cenario(7);
  const opp = s2.jogadores[1];
  opp.ativo.dano = 9999; // já nocauteado: afterAction no próximo ataque
  s2.jogadores[0].ativo.energias = Array.from({ length: 5 },
    () => ({ id: 'mee-001', tipo: 'Grass' }));
  const atk = (cards[s2.jogadores[0].ativo.id].attacks || [])
    .findIndex((a) => a.damage);
  const r2 = attack(s2, 0, Math.max(0, atk), {});
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.ok(s2.eventosAnimacao.some((e) => e.tipo === 'descarte' && e.jogador === 1),
    'descarte do nocaute animado');
  assert.ok(s2.eventosAnimacao.some((e) => e.tipo === 'premio' && e.jogador === 0),
    'Prêmio p/ mão animado');
});

test('parâmetros aprovados e fila na interface', () => {
  // Tempos pela metade desde a v0.8.2 (pedido do Guinsilva).
  for (const trecho of ['comprar: 450', 'comprarIA: 400', 'embaralhar: 550',
    'descarte: 375', 'voltarDeck: 425', 'premio: 500',
    'RESPIRO_ANIM_CARTA = 125', 'prefers-reduced-motion',
    'ajustesAnimCartas', 'rodarFilaAnimCartas', 'animarEmbaralhar',
    'carta-viajante', 'batalha.pausado']) {
    assert.ok(main.includes(trecho) || css.includes(trecho), trecho);
  }
  // Flip entre 35% e 65% com scaleX = cos(progresso × π).
  assert.ok(main.includes('tBruto > 0.35 && tBruto < 0.65'));
  assert.ok(main.includes('Math.cos(prog * Math.PI)'));
  // Ações bloqueadas durante a fila; leitura continua (overlay sem clique).
  assert.ok(main.includes('batalha.animCartasAtuais'));
  assert.ok(css.includes('.carta-viajante { position:fixed; z-index:96; pointer-events:none;'));
});

test('arrastar: original com opacidade 0, cópia visível, restaura ao soltar', () => {
  assert.ok(css.includes('.arrastando-origem { opacity:0 !important; }'));
  // Mão e promoção do banco escondem o original e tiram a classe da cópia.
  assert.equal(main.split("el.classList.add('arrastando-origem')").length - 1, 2);
  // v0.15.2: a cópia nasce no helper, no tamanho exato da carta.
  assert.equal(main.split("fantasma.classList.remove('arrastando-origem', 'selecionada')").length - 1, 1);
  assert.equal(main.split('= criarFantasmaArrasto(el)').length - 1, 2);
  assert.ok(main.includes("el.classList.remove('arrastando-origem')"));
});

test('tela de pacotes nova: sem áreas antigas, abrir/comprar por pacote', () => {
  const tela = main.slice(main.indexOf('function telaPacotes()'),
    main.indexOf('function telaColecao()'));
  assert.ok(!tela.includes("tr('abrirPacotes')"), 'sem área de abrir pacotes');
  assert.ok(!tela.includes("tr('lojaPacotes')"), 'sem título da loja');
  assert.ok(!tela.includes("tr('lojaPacotesDica')"), 'sem descrição da loja');
  assert.ok(!tela.includes('comprar-pacote"'), 'sem botão comprar selecionado');
  assert.ok(!tela.includes('data-loja-pacote'), 'sem seleção de pacote');
  assert.ok(tela.includes("tr('abrirPacoteX', { n: guardados })"));
  assert.ok(tela.includes("tr('comprarX', { n: preco })"));
  assert.ok(tela.includes("guardados > 0 ? 'tem-pacote'"), 'pacote guardado marcado');
  // v0.15.0: UM botão por pacote (guardado só Abrir).
  assert.ok(tela.includes('${guardados > 0'));
  assert.ok(tela.includes('c.moedas >= preco ? \'\' : \'disabled\''));
  // Comprar já abre direto.
  assert.ok(tela.includes('await abrirGuardado(colecao)'));
  assert.ok(css.includes('.loja-pacote.tem-pacote'));
  for (const lang of LINGUAS) {
    assert.ok(STRINGS[lang].abrirPacoteX.includes('({n})'), lang);
    assert.ok(STRINGS[lang].comprarX.includes('({n})'), lang);
    assert.ok(!/moeda|coin|moneda|pièce|Münze|moneta/i
      .test(STRINGS[lang].comprarX), lang);
  }
});

test('pacote de vitória: qualquer coleção do Padrão, inclusive sem suporte total', () => {
  // Lista sorteável = coleções com pacote (todas menos 30th-c removida).
  const sorteaveis = colecoes.filter((c) => isPackSet(c.id)).map((c) => c.id);
  assert.deepEqual(sorteaveis, ['me06', '30th', 'me05', 'me04', 'me03',
    'me02.5', 'me02', 'me01', 'sv10.5b', 'sv10.5w', 'sv10', 'sv09',
    'sv08.5', 'sv08', 'sv07', 'sv06.5', 'sv06', 'sv05']);
  assert.ok(main.includes('colecoesComPacote().map((c) => c.id)'));
  // Varre o RNG: todo índice da lista sai, inclusive especiais/SV.
  const vistos = new Set();
  for (let k = 0; k < sorteaveis.length; k++) {
    const career = { carreira: { moedas: 0, pacotes: [], rival: null,
      estatisticas: { vitorias: 0, derrotas: 0 } } };
    const r = applyBattleReward(career, {
      vitoria: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
      colecoesPadrao: sorteaveis, rng: () => (k + 0.5) / sorteaveis.length,
    });
    vistos.add(r.colecaoPacote);
    assert.equal(career.carreira.pacotes.at(-1).colecao, r.colecaoPacote);
  }
  assert.deepEqual([...vistos].sort(), [...sorteaveis].sort());
});

test('strings v0.8 nas 6 línguas, mesmo número de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.16.5', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, n, lang);
  }
});
