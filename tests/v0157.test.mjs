// v0.15.7 — construtor utilizável no celular deitado + Ativo
// primeiro na preparação.
// Print dele: construtor espremido no celular deitado, filtros
// gigantes e painel do deck cortado/espremendo a grade. Correção
// só na faixa de celular (desktop aprovado intacto): grade em
// largura inteira com alvos de 44px, filtros recolhíveis em folha
// sobre a grade e painel do deck em gaveta lateral (contador /60
// no cabeçalho, Salvar/Testar fixos embaixo, dois scrolls
// independentes). Telas irmãs do mesmo layout (catálogo, coleção
// e venda, coleção do rival) ganham o mesmo tratamento.
// Bug da preparação: a primeira carta jogada tem que ser o
// Pokémon Ativo — sem Ativo, o Banco é recusado no motor e na
// interface (alvo, arrastar e botão do pop-up), com cadeado nos
// lugares do Banco e título curto no banner, sem parágrafo.
// Save compatível (schema v5), coroa intocada, sem commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createBattle, setupChooseActive, setupToggleBench, startBattle,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const battle = texto('../jogo/js/core/battle.js');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const bloco157 = css.slice(css.indexOf('v0.15.7 — construtor'));
const mediaCelular = bloco157.slice(
  bloco157.indexOf('@media (max-width:900px)'));

const CARTAS = {
  b1: { id: 'b1', name: 'B1', category: 'Pokemon', stage: 'Basic', hp: 70, types: ['Grass'] },
  b2: { id: 'b2', name: 'B2', category: 'Pokemon', stage: 'Basic', hp: 60, types: ['Grass'] },
  e1: { id: 'e1', name: 'E1', category: 'Energy', types: ['Grass'] },
};
const DECK = [...Array(4).fill('b1'), ...Array(4).fill('b2'),
  ...Array(52).fill('e1')];

function preparacao(seed = 7, extra = {}) {
  const state = createBattle({
    deckA: DECK, deckB: DECK, cards: CARTAS, effects: {}, seed,
    nomes: ['Eu', 'IA'], ...extra,
  });
  state.jogadores[0].ativo = null;
  state.jogadores[0].banco = [];
  state.jogadores[0].mao = ['b1', 'b2', 'e1'];
  return state;
}

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.16.7', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
    assert.ok(STRINGS[l].filtros, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.7<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.16.7';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('preparação: Banco antes do Ativo é recusado e nada muda', () => {
  const state = preparacao();
  const r = setupToggleBench(state, 0, 0);
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'semAtivo');
  // Carta continua na mão, Banco vazio, sem Ativo: dá p/ escolher.
  assert.deepEqual(state.jogadores[0].mao, ['b1', 'b2', 'e1']);
  assert.equal(state.jogadores[0].banco.length, 0);
  assert.equal(state.jogadores[0].ativo, null);
  // E a partida não começa sem Ativo (como já era).
  assert.equal(startBattle(state).ok, false);
});

test('preparação: Ativo primeiro, Banco depois, partida inicia', () => {
  const state = preparacao();
  assert.equal(setupChooseActive(state, 0, 0).ok, true);
  assert.equal(state.jogadores[0].ativo.id, 'b1');
  assert.equal(setupToggleBench(state, 0, 0).ok, true);
  assert.equal(state.jogadores[0].banco[0].id, 'b2');
  assert.equal(startBattle(state).ok, true);
  assert.equal(state.fase, 'jogando');
  // Trocar o Ativo com Banco já posto continua valendo e não trava.
  const outro = preparacao();
  setupChooseActive(outro, 0, 0);
  setupToggleBench(outro, 0, 0); // b2 no Banco, mão ['e1']
  outro.jogadores[0].mao = ['b2', 'e1'];
  assert.equal(setupChooseActive(outro, 0, 0).ok, true);
  assert.equal(outro.jogadores[0].ativo.id, 'b2');
  assert.equal(outro.jogadores[0].banco.length, 1);
  assert.equal(startBattle(outro).ok, true);
});

test('preparação: IA segue a mesma regra e mulligan nunca trava', () => {
  // Lado da IA já nasce com Ativo (antes do Banco) em toda semente;
  // mão do jogador sempre tem Básico p/ escolher o Ativo e a
  // partida sempre inicia seguindo Ativo -> Banco.
  for (let seed = 1; seed <= 60; seed++) {
    const state = createBattle({
      deckA: DECK, deckB: DECK, cards: CARTAS, effects: {}, seed,
      nomes: ['Eu', 'IA'],
    });
    assert.ok(state.jogadores[1].ativo, `IA sem Ativo (seed ${seed})`);
    const idx = state.jogadores[0].mao
      .findIndex((id) => isBasicPokemon(state, id));
    assert.ok(idx >= 0, `mão sem Básico (seed ${seed})`);
    assert.equal(setupChooseActive(state, 0, idx).ok, true);
    const idxBanco = state.jogadores[0].mao
      .findIndex((id) => isBasicPokemon(state, id));
    if (idxBanco >= 0) {
      assert.equal(setupToggleBench(state, 0, idxBanco).ok, true);
    }
    assert.equal(startBattle(state).ok, true, `seed ${seed}`);
  }
  // IA vs IA: os dois lados com Ativo, partida inicia direto.
  const espelho = createBattle({
    deckA: DECK, deckB: DECK, cards: CARTAS, effects: {}, seed: 3,
    nomes: ['IA 1', 'IA 2'], iaA: true, iaB: true,
  });
  assert.ok(espelho.jogadores[0].ativo && espelho.jogadores[1].ativo);
  assert.equal(startBattle(espelho).ok, true);
  // A trava mora no motor (causa), não só na tela.
  assert.ok(battle.includes(
    "if (state.fase === 'preparacao' && !p.ativo) return fail('semAtivo');"));
});

test('preparação na interface: alvo, pop-up e indicação visual', () => {
  // Arrastar/destaque: Banco só é zona válida com Ativo escolhido.
  const alvos = main.slice(main.indexOf('function alvosValidos'),
    main.indexOf('function alvosValidos') + 1400);
  assert.ok(alvos.includes(
    "if (eu.ativo && eu.banco.length < limiteBanco(state, 0))"));
  // Pop-up da carta: "Baixar no Banco" apagado sem Ativo.
  assert.ok(main.includes(
    "${!eu.ativo || eu.banco.length >= limiteBanco(batalha.state, 0) ? 'disabled' : ''}"));
  // Indicação sem texto (v0.16.3): cadeado nos lugares do Banco
  // e lugar do Ativo pulsando; banner sem mandar colocar o Ativo.
  assert.ok(!main.includes('escolhaAtivoTitulo'));
  assert.ok(main.includes("' banco-bloqueado'"));
  assert.ok(main.includes("' ativo-aguardando'"));
  assert.ok(bloco157.includes('.banco-bloqueado .slot-vazio::before'));
  assert.ok(bloco157.includes("content:'\\f023'"));
  assert.ok(bloco157.includes('.ativo-aguardando .slot-vazio'));
  // Começar continua apagado sem Ativo e, desde a v0.16.2,
  // também durante o giro da moeda inicial.
  assert.ok(main.includes(
    "id=\"comecar\" ${eu.ativo && batalha.moedaInicialRevelada ? '' : 'disabled'}"));
});

test('construtor no celular: gaveta, filtros recolhíveis, grade livre', () => {
  // Estrutura: botões Filtros e Deck /60, gaveta com fechar e
  // fundo clicável, topo/rodapé fixos da gaveta.
  for (const trecho of [
    'id="abrir-painel-deck"', '${iconeHtml(\'camadas\')} ${v.total}/60',
    'id="fechar-painel-deck"', 'id="gaveta-fundo"',
    'class="editor-painel-topo"', 'class="editor-painel-rodape"',
    'function definirPainelDeck(aberto)',
    'function botaoFiltrosHtml()', 'function ligarBotaoFiltros()',
  ]) assert.ok(main.includes(trecho), trecho);
  // As 4 telas de grade ligam os filtros recolhíveis (construtor,
  // coleção e venda, catálogo/coleção do rival): 3 folhas + botão.
  assert.equal((main.match(/construtor-filtros\$\{classeFiltrosMobile\(\)\}/g) || []).length, 3);
  assert.equal((main.match(/ligarBotaoFiltros\(\);/g) || []).length, 3);
  assert.equal((main.match(/\$\{botaoFiltrosHtml\(\)\}/g) || []).length, 3);
  // Lápis, Testar, Salvar e Auto continuam existindo e ligados.
  for (const trecho of [
    'id="editar-nome-capa"', 'id="testar-deck"', 'id="salvar-deck"',
    'id="salvar-deck-topo"', 'switchAutoHtml(e.id',
    'data-energia-auto',
  ]) assert.ok(main.includes(trecho), trecho);
  // CSS do celular: grade em 1 coluna (painel fora dela), gaveta
  // fixa deslizando, filtros escondidos até abrir a folha.
  for (const regra of [
    '.construtor { grid-template-columns:minmax(0,1fr); gap:0; }',
    '.construtor-filtros { display:none; }',
    '.construtor-filtros.filtros-abertos { display:grid;',
    'position:absolute; top:58px;',
    '.editor-painel { position:fixed; top:0; right:0; bottom:0;',
    'width:min(400px,92dvw);',
    'transform:translateX(105%);',
    '.editor-painel.aberto { visibility:visible; transform:none;',
    '.editor-painel-topo { display:block; position:sticky; top:0;',
    '.editor-painel-rodape { display:flex; gap:10px;',
    'position:sticky; bottom:0;',
    'env(safe-area-inset-right)', 'env(safe-area-inset-bottom)',
    'env(safe-area-inset-top)',
    '#meus-decks { display:none; }',
  ]) assert.ok(mediaCelular.includes(regra), regra);
  // Dois scrolls independentes: grade e gaveta rolam por dentro.
  assert.ok(css.includes('.editor-grade { flex:1; min-height:0;'
    + ' overflow-y:auto;'));
  assert.ok(css.includes('.editor-painel { min-height:0;'
    + ' overflow-y:auto;'));
});

test('geometria do celular deitado: carta legível, alvo de 44px', () => {
  // Números lidos do bloco novo (não copiados à mão).
  const minTile = Number(mediaCelular.match(
    /\.editor-grade \{ grid-template-columns:repeat\(auto-fill,\s*minmax\((\d+)px,1fr\)\); gap:(\d+)px;/)[1]);
  const gap = Number(mediaCelular.match(
    /\.editor-grade \{ grid-template-columns:repeat\(auto-fill,\s*minmax\(\d+px,1fr\)\); gap:(\d+)px;/)[1]);
  assert.ok(mediaCelular.includes(
    '.editor-tile-rodape .botao.mini { min-width:44px;'));
  assert.ok(mediaCelular.includes('min-height:44px; padding:0;'));
  assert.ok(mediaCelular.includes(
    '.construtor-cabecalho .botao { min-height:44px;'));
  assert.ok(mediaCelular.includes(
    '.energia-auto-switch { min-height:44px;'));
  // Conta por aparelho deitado: largura útil da grade = tela
  // - respiro do main (10+10) - padding/borda do painel (10+10+2)
  // - padding da grade (8+8); altura da grade = tela - barra do
  // topo (~48) - respiro do main (6+8) - padding do painel (8+8)
  // - cabeçalho (44+8).
  for (const [w, h] of [[760, 360], [844, 390], [915, 412]]) {
    const util = w - 20 - 22 - 16;
    const colunas = Math.floor((util + gap) / (minTile + gap));
    const tile = (util - (colunas - 1) * gap) / colunas;
    const linha = tile * 88 / 63 + 6 + 44; // carta + respiro + +/-
    const alturaGrade = h - 48 - 14 - 16 - 52;
    assert.ok(colunas >= 5, `${w}x${h}: ${colunas} colunas`);
    assert.ok(tile >= 100 && tile <= 125,
      `${w}x${h}: carta de ${tile.toFixed(0)}px`);
    assert.ok(linha <= alturaGrade,
      `${w}x${h}: linha ${linha.toFixed(0)} > grade ${alturaGrade}`);
  }
});

test('desktop aprovado intacto (mudança só na faixa de celular)', () => {
  // Layout aprovado do construtor continua valendo fora da faixa.
  assert.ok(css.includes(
    '.construtor { display:grid; grid-template-columns:minmax(0,1fr) 368px;'));
  assert.ok(css.includes(
    '.construtor { grid-template-columns:minmax(0,1fr) 320px; }'));
  // Botões novos e fundo da gaveta não aparecem no desktop;
  // topo/rodapé do painel não mudam o layout (contents).
  assert.ok(bloco157.includes(
    '.botao-filtros-mobile, .botao-abrir-deck, .fechar-painel-deck,\n'
    + '.gaveta-fundo { display:none; }'));
  assert.ok(bloco157.includes(
    '.editor-painel-topo, .editor-painel-rodape { display:contents; }'));
  // A gaveta/folha só existem dentro da media query do celular:
  // antes dela, nenhuma regra fixa o painel nem esconde filtros.
  const antesDaMedia = bloco157.slice(0,
    bloco157.indexOf('@media (max-width:900px)'));
  assert.ok(!antesDaMedia.includes('.editor-painel { position:fixed'));
  assert.ok(!antesDaMedia.includes('.construtor-filtros { display:none'));
  // Barra do topo, pop-ups e fim de partida como aprovados.
  assert.ok(css.includes('header.barra-jogo nav { flex:1;'));
  assert.ok(!css.includes('barra-inferior'));
  assert.ok(main.includes("'fimVitoria'"));
});
