// v0.11.6 — habilidade como botão no pop-up, prévia de dano nos
// ataques, Outras Batalhas logo abaixo de Dificuldade como seleção
// (oculta Tipo do oponente; Livre/IA vs IA com decks na própria
// página) e tooltip "Deck salvo" no editor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createBattle, preverDanoAtaque,
} from '../jogo/js/core/battle.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const cartas = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const efeitos = JSON.parse(readFileSync(
  new URL('../jogo/data/efeitos.json', import.meta.url), 'utf8'));
const marcadores = JSON.parse(readFileSync(
  new URL('../jogo/data/marcadores.json', import.meta.url), 'utf8'));
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(
  new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(
  new URL('../jogo/index.html', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

let uidSeq = 0;
const mk = (id, energias = []) => ({
  uid: `t${++uidSeq}`, id, dano: 0,
  energias: energias.map((tipo) => ({ id: 'mee-001', tipo })),
  ferramenta: null, condicoes: {}, pilha: [], efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
  naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  habilidadeUsadaContagem: -1, curouContagem: -1, venenoContadores: 1,
});
function cenario(atacante, oponenteAtivo, bancoOponente = []) {
  const deck = Array(60).fill('mee-001');
  const state = createBattle({
    deckA: deck, deckB: deck, cards: cartas, effects: efeitos,
    markers: marcadores, seed: 5, iaB: true,
  });
  state.fase = 'jogando';
  state.jogadorAtual = 0;
  state.turno = 2;
  state.contagemTurnos = 2;
  state.jogadores[0].ativo = atacante;
  state.jogadores[0].banco = [];
  state.jogadores[0].mao = [];
  state.jogadores[1].ativo = oponenteAtivo;
  state.jogadores[1].banco = bancoOponente;
  return state;
}

// ---------- Item 2: prévia de dano ----------
test('item 2: dano variável por Energia + Fraqueza (Ogerpon ex)', () => {
  // Chuva Infinita de Folhas: 30 + 30 por Energia nos dois Ativos.
  // 5 dele + 2 do oponente = 240; Fraqueza a Grama dobra p/ 480.
  const state = cenario(
    mk('sv06-025', ['Grass', 'Grass', 'Grass', 'Grass', 'Grass']),
    mk('me06-067', ['Fire', 'Fire'])); // Zoroark ex, fraco a Grama
  const p = preverDanoAtaque(state, 0, 0);
  assert.deepEqual(p.ativo, { min: 480, max: 480 });
  assert.deepEqual(p.banco, []);
  assert.equal(p.variavel, false);
});

test('item 2: Resistência reduz e pode zerar (mostra 0)', () => {
  // Shieldon resiste a Grama (-30).
  const forte = cenario(
    mk('sv06-025', ['Grass', 'Grass', 'Grass', 'Grass', 'Grass']),
    mk('me05-061'));
  assert.deepEqual(preverDanoAtaque(forte, 0, 0).ativo,
    { min: 150, max: 150 }); // 30 + 30×5 − 30
  // Overrun 20 de Grama contra Resistência: 0 no Ativo, e o Banco
  // escolhido recebe 20 (sem Fraqueza/Resistência no Banco).
  const banco1 = mk('me06-001');
  const banco2 = mk('me06-004');
  const fraco = cenario(mk('me06-008', ['Grass']), mk('me05-061'),
    [banco1, banco2]);
  const p = preverDanoAtaque(fraco, 0, 0);
  assert.deepEqual(p.ativo, { min: 0, max: 0 });
  assert.equal(p.banco.length, 2);
  for (const b of p.banco) {
    assert.deepEqual({ min: b.min, max: b.max }, { min: 20, max: 20 });
  }
  assert.deepEqual(p.banco.map((b) => b.carta).sort(),
    ['me06-001', 'me06-004']);
});

test('item 2: moeda vira faixa mín–máx, sem número inventado', () => {
  // Knock Away: 10 + 10 se cara.
  const state = cenario(mk('me06-004', ['Colorless']), mk('me06-001'));
  const p = preverDanoAtaque(state, 0, 0);
  assert.deepEqual(p.ativo, { min: 10, max: 20 });
  assert.equal(p.variavel, true);
});

test('item 2: dano em todos mostra Ativo e cada um do Banco', () => {
  const state = cenario(mk('me01-043', ['Water', 'Water']),
    mk('me06-001'), [mk('me06-004'), mk('me06-008')]);
  const p = preverDanoAtaque(state, 0, 0);
  assert.deepEqual(p.ativo, { min: 20, max: 20 });
  assert.equal(p.banco.length, 2);
  assert.ok(p.banco.every((b) => b.min === 20 && b.max === 20));
});

test('item 2: ataque que copia outro depende da escolha', () => {
  const state = cenario(mk('me05-054', ['Colorless']), mk('me06-001'));
  const p = preverDanoAtaque(state, 0, 0);
  assert.equal(p.dependeEscolha, true);
  assert.equal(p.ativo, null);
});

test('item 2: prévia não toca no estado real', () => {
  const state = cenario(
    mk('sv06-025', ['Grass', 'Grass', 'Grass', 'Grass', 'Grass']),
    mk('me06-067', ['Fire', 'Fire']), [mk('me05-061')]);
  const antes = JSON.stringify({
    jogadores: state.jogadores, rng: state.rngState, log: state.log,
  });
  preverDanoAtaque(state, 0, 0);
  const depois = JSON.stringify({
    jogadores: state.jogadores, rng: state.rngState, log: state.log,
  });
  assert.equal(depois, antes);
  assert.equal(state._registroDano, undefined);
});

test('item 2: interface só mostra prévia em ataque usável do Ativo', () => {
  const fn = mainJs.slice(mainJs.indexOf('function acoesAtivoHtml'),
    mainJs.indexOf('function detalheCarta'));
  assert.ok(fn.includes('if (usavel)'));
  assert.ok(fn.includes('preverDanoAtaque(state, 0, atkIdx)'));
  assert.ok(fn.includes("tr('danoPrevisto'"));
  assert.ok(fn.includes("tr('danoPrevistoBanco'"));
  assert.ok(fn.includes("tr('danoDependeEscolha')"));
  // Abaixo da descrição do ataque, dentro do botão.
  assert.ok(fn.indexOf('ataque-efeito') < fn.indexOf('${previaHtml}'));
});

// ---------- Item 1: habilidade como botão ----------
test('item 1: descrição da habilidade é o botão, sem amarelo duplicado', () => {
  assert.ok(!mainJs.includes(
    "${esc(tr('usarHabilidade'))}: ${esc(loc?.name || '')}"));
  assert.ok(!mainJs.includes(
    "${esc(tr('usarHabilidade'))}: ${esc(cartaLocalizada(id)?.card.abilities?.[0]?.name || '')}"));
  const detalhe = mainJs.slice(mainJs.indexOf('function detalheCarta'),
    mainJs.indexOf('// ---------- Catálogo'));
  assert.ok(detalhe.includes('habilidade-popup'));
  assert.ok(detalhe.includes('data-popup-acao="habilidade"'));
  assert.ok(detalhe.includes('abilityUsable(state, 0, inst, habIdx)'));
  // Não usável/passiva: botão desabilitado (legível, apagado, sem ação).
  assert.ok(detalhe.includes("${usavelHab ? '' : 'disabled'}"));
  // Fora da batalha continua leitura normal.
  assert.ok(detalhe.includes('if (!contextoBatalhaHab) return `<li>${conteudo}</li>`;'));
  assert.ok(css.includes('.botao.habilidade-popup'));
  assert.ok(css.includes('.ataque-previa'));
});

// ---------- Itens 3–6: tela Batalhar ----------
test('itens 3-6: ordem, seleção, Tipo oculto e decks na página', () => {
  const tela = mainJs.slice(mainJs.indexOf('function telaBatalhaIA'),
    mainJs.indexOf('// ---------- Histórico'));
  const pos = (s) => tela.indexOf(s);
  assert.ok(pos("tr('escolherDificuldade')") <
    pos("tr('outrasBatalhas')"));
  assert.ok(pos("tr('outrasBatalhas')") < pos("tr('tipoOponente')"));
  assert.ok(pos("tr('tipoOponente')") < pos('comecar-batalha-ia'));
  assert.ok(!tela.includes('recompensa-ia')); // v0.15.0 sem cálculo na tela
  // Seleção mutuamente exclusiva.
  assert.ok(tela.includes('data-modo-batalha'));
  assert.ok(tela.includes('selecaoIA.modo = b.dataset.modoBatalha'));
  assert.ok(tela.includes('selecaoIA.modo = null; // dificuldade desativa o modo'));
  assert.ok(tela.includes('!modo && selecaoIA.dificuldade === d'));
  // Tipo do oponente oculto com modo selecionado.
  assert.ok(tela.includes("${modo ? '' : `<div class=\"selecao-ia-grupo\"><h3>${esc(tr('tipoOponente'))}</h3>"));
  // Livre/IA vs IA: decks dos dois lados na própria página.
  assert.ok(tela.includes("id=\"deck-livre-jogador\"") ||
    tela.includes("'deck-livre-jogador'"));
  assert.ok(tela.includes("'deck-livre-ia'"));
  assert.ok(tela.includes("'deck-ia-1'"));
  assert.ok(tela.includes("'deck-ia-2'"));
  assert.ok(tela.includes('decksParaIAvsIA()'));
  // Nada começa no clique do modo; Começar despacha pelo modo.
  assert.ok(tela.includes("iniciarBatalha('espelho')"));
  assert.ok(tela.includes("iniciarBatalha('rival')"));
  assert.ok(tela.includes("iniciarBatalha('livre'"));
  assert.ok(tela.includes('iniciarBatalhaIAvsIA(a, b)'));
  assert.ok(!tela.includes("irPara('livre')"));
  assert.ok(!tela.includes("irPara('iaVsIa')"));
  // v0.15.0: recompensa não é exibida antes da partida.
  assert.ok(!tela.includes("tr('recompensaRival'"));
  assert.ok(!tela.includes("tr('semRecompensa')"));
  // Rotas antigas só apontam p/ Batalhar com o modo selecionado.
  assert.ok(mainJs.includes("selecaoIA.modo = 'livre';\n  return telaBatalhaIA();"));
  assert.ok(mainJs.includes("selecaoIA.modo = 'iaVsIa';\n  return telaBatalhaIA();"));
});

// ---------- Item 7: tooltip Deck salvo ----------
test('item 7: tooltip "Deck salvo" acima do Salvar, some sozinho', () => {
  assert.ok(mainJs.includes('tooltip-deck-salvo'));
  assert.ok(mainJs.includes("tr('deckSalvo')"));
  assert.ok(mainJs.includes("salvarComTooltip('topo')"));
  assert.ok(mainJs.includes("salvarComTooltip('rodape')"));
  // Some sozinho depois de alguns segundos e permanece no editor.
  assert.ok(mainJs.includes('timerTooltipDeckSalvo = setTimeout'));
  assert.ok(mainJs.includes('2600'));
  const salvar = mainJs.slice(mainJs.indexOf('const salvarComTooltip'),
    mainJs.indexOf("document.getElementById('tirar-de-uso-editor')"));
  assert.ok(!salvar.includes("irPara('decks')"));
  assert.ok(css.includes('.tooltip-deck-salvo'));
  assert.ok(css.includes('bottom:calc(100% + 9px)'));
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].deckSalvo, lingua);
  }
  assert.equal(t('pt-BR', 'deckSalvo'), 'Deck salvo.');
});

// ---------- Versão, línguas, save, coroa ----------
test('v0.11.6: versão, textos novos nas 6 línguas, schema 5, coroa intacta', () => {
  assert.equal(SCHEMA_VERSION, 5);
  assert.ok(indexHtml.includes('v0.16.5'));
  const chaves = LINGUAS.map((l) => Object.keys(STRINGS[l]).length);
  assert.ok(chaves.every((n) => n === chaves[0]), chaves.join(','));
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.5', lingua);
    for (const chave of ['danoPrevisto', 'danoPrevistoBanco',
      'danoDependeEscolha', 'recompensaRival', 'semRecompensa']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  assert.equal(t('pt-BR', 'danoPrevisto', { n: 0 }),
    'Dano que causará: 0');
  const coroa = readFileSync(
    new URL('../jogo/img/moeda-coroa.png', import.meta.url));
  assert.equal(createHash('md5').update(coroa).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});
