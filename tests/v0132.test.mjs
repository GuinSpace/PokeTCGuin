// v0.13.2 — coração nas cartas do rival, excedente = sobra real,
// ícones Font Awesome offline (sem emoji do Windows), cadeado
// abaixo do coração e vender/desejar/proteger no pop-up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import {
  excedenteCopiasJogador, filtrarCartasExcedentesJogador,
} from '../jogo/js/core/rival.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const texto = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const catalogo = Array.isArray(en)
  ? Object.fromEntries(en.map((c) => [c.id, c])) : en;
const telaRival = mainJs.slice(mainJs.indexOf('function telaRival()'),
  mainJs.indexOf('// Confirmação de venda'));

test('coração nas cartas novas recentes e no deck atual do rival', () => {
  const novas = telaRival.slice(telaRival.indexOf('cartasNovasRecentes.map'),
    telaRival.indexOf('rivalMudancasDeck'));
  assert.ok(novas.includes('iconesCartaHtml(x.id, desejadas)'), 'novas');
  const deck = telaRival.slice(telaRival.indexOf('c.rival.deck.map'),
    telaRival.indexOf('rivalExcedentes'));
  assert.ok(deck.includes('iconesCartaHtml(e.id, desejadas)'), 'deck rival');
  // Auditoria: histórico, pacote aberto e excedentes também têm.
  assert.ok(mainJs.includes(
    'coracao: iconesCartaHtml(e.id, desejadas),\n              extra:'));
  assert.ok(mainJs.includes(
    'coracao: iconesCartaHtml(item.id, desejadas, { cadeado: true })'));
  assert.ok(telaRival.includes('ligarCoracoes(() => telaRival())'));
});

test('excedente é sobra real: x1 fora de deck não aparece', () => {
  const ace = Object.keys(catalogo).find((id) =>
    catalogo[id].rarity === 'ACE SPEC Rare');
  const colecao = {
    a: { normal: 1 }, // fora de deck, x1 (caso do print)
    b: { normal: 5 }, // 4 num deck -> sobra 1
    c: { normal: 4 }, // fora de deck, no máximo utilizável
    d: { normal: 6 }, // usa 4 -> sobra 2
    [ace]: { normal: 2 }, // ACE SPEC guarda 1 -> sobra 1
  };
  const decks = [{ cartas: [
    { id: 'b', quantidade: 4 }, { id: 'd', quantidade: 4 }] }];
  assert.equal(excedenteCopiasJogador(colecao, decks, 'a', catalogo), 0);
  assert.equal(excedenteCopiasJogador(colecao, decks, 'b', catalogo), 1);
  assert.equal(excedenteCopiasJogador(colecao, decks, 'c', catalogo), 0);
  assert.equal(excedenteCopiasJogador(colecao, decks, 'd', catalogo), 2);
  assert.equal(excedenteCopiasJogador(colecao, decks, ace, catalogo), 1);
  const lista = ['a', 'b', 'c', 'd', ace].map((id) => ({ id }));
  assert.deepEqual(
    filtrarCartasExcedentesJogador(lista,
      { colecaoJogador: colecao, decksJogador: decks, cardsById: catalogo })
      .map((x) => x.id),
    ['b', 'd', ace]);
  // A tela passa o catálogo p/ saber o limite ACE SPEC.
  assert.ok(telaRival.includes('cardsById: catalogs.en,\n      })'));
});

test('ícones Font Awesome offline, sem emoji do Windows na UI', () => {
  for (const arquivo of ['fa-solid-900-subset.woff2',
      'fa-regular-400-subset.woff2', 'LICENSE-fontawesome.txt']) {
    const url = new URL(`../jogo/fonts/${arquivo}`, import.meta.url);
    assert.ok(existsSync(url), arquivo);
    assert.ok(statSync(url).size > 0, arquivo);
  }
  assert.ok(statSync(new URL(
    '../jogo/fonts/fa-solid-900-subset.woff2', import.meta.url)).size < 20000,
    'subset, não a fonte inteira');
  assert.ok(css.includes('fa-solid-900-subset.woff2'));
  assert.ok(css.includes('fa-regular-400-subset.woff2'));
  assert.ok(!/https?:\/\//.test(css), 'sem CDN');
  assert.ok(mainJs.includes("coracao: '\\uf004'"));
  assert.ok(mainJs.includes("cadeado: '\\uf023'"));
  // Nenhum emoji/símbolo de sistema sobrando na interface.
  for (const [nome, fonte] of [['main.js', mainJs], ['app.css', css],
      ['strings.js', texto('../jogo/js/core/strings.js')],
      ['index.html', texto('../jogo/index.html')]]) {
    for (const ch of fonte) {
      assert.ok(ch.codePointAt(0) <= 0x2500,
        `${nome}: símbolo ${ch} U+${ch.codePointAt(0).toString(16)}`);
    }
  }
});

test('cadeado abaixo do coração, em coluna sobre a carta', () => {
  // Lado direito desde a v0.14.3 (antes era o esquerdo): não cobre
  // a miniatura "evolui de" do canto superior esquerdo.
  assert.ok(css.includes('.icones-carta { position:absolute; top:6px; right:6px;'));
  assert.ok(css.includes('flex-direction:column'));
  const icones = mainJs.slice(mainJs.indexOf('function iconesCartaHtml'),
    mainJs.indexOf('function ligarCadeados'));
  assert.ok(icones.indexOf('coracao') < icones.indexOf('cadeadoBotao'),
    'coração em cima, cadeado abaixo');
  assert.ok(mainJs.includes('function cadeadoHtml(id)'));
  assert.ok(mainJs.includes('data-proteger='));
  // Selo de quantidade continua no canto superior direito; nas
  // grades com selo a coluna desce p/ começar abaixo dele (v0.14.3).
  assert.ok(css.includes('.editor-selo-qtd { position:absolute; top:-9px; right:-5px;'));
  assert.ok(css.includes('.editor-tile .icones-carta { top:20px; }'));
});

test('pop-up de leitura: vender, desejar e proteger', () => {
  const detalhe = mainJs.slice(mainJs.indexOf('function detalheCarta'),
    mainJs.indexOf('// ---------- Catálogo'));
  assert.ok(detalhe.includes('acoesColecaoHtml(id)'));
  assert.ok(detalhe.includes('ligarAcoesColecao(document.getElementById(\'modal\')'));
  const acoes = mainJs.slice(mainJs.indexOf('function acoesColecaoHtml'),
    mainJs.indexOf('// Barra de progresso'));
  assert.ok(acoes.includes('data-desejada='));
  assert.ok(acoes.includes('data-proteger='));
  assert.ok(acoes.includes('data-popup-vender='));
  assert.ok(acoes.includes("tr('venderUma')"));
  // Venda pelo modal de confirmação vigente, com proteção de deck.
  assert.ok(acoes.includes('mostrarModalConfirmarVenda'));
  assert.ok(acoes.includes('protegidoAte: copiesUsedInDecks'));
  // Prévia do construtor também.
  const preview = mainJs.slice(mainJs.indexOf('function mostrarPreviewEditor'),
    mainJs.indexOf('// Construtor de decks'));
  assert.ok(preview.includes('acoesColecaoHtml(id)'));
  assert.ok(preview.includes('ligarAcoesColecao(el,'));
});

test('versão v0.13.2 nas 6 línguas e no index', () => {
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    assert.equal(STRINGS[lingua].version, 'v0.16.7', lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.7<'));
});

// ---------- Itens 6 e 7 ----------
import {
  temMaximoUtilizavel, protegerNaoExcedentes,
} from '../jogo/js/core/loja.js';
import { excessCopies } from '../jogo/js/core/packs.js';

test('item 6: sem coração em carta já no máximo utilizável', () => {
  const ace = Object.keys(catalogo).find((id) =>
    catalogo[id].rarity === 'ACE SPEC Rare');
  const comum = Object.keys(catalogo).find((id) =>
    catalogo[id].rarity === 'Common' && !id.startsWith('mee-'));
  assert.equal(temMaximoUtilizavel({ [comum]: { normal: 4 } }, comum, catalogo), true);
  assert.equal(temMaximoUtilizavel({ [comum]: { normal: 3 } }, comum, catalogo), false);
  assert.equal(temMaximoUtilizavel(
    { [comum]: { normal: 2, reverse: 1, foil: 1 } }, comum, catalogo), true);
  assert.equal(temMaximoUtilizavel({ [ace]: { normal: 1 } }, ace, catalogo), true);
  assert.equal(temMaximoUtilizavel({}, ace, catalogo), false);
  // O coração some na fonte (coracaoHtml) e no botão do pop-up.
  const coracao = mainJs.slice(mainJs.indexOf('function coracaoHtml'),
    mainJs.indexOf('function cadeadoHtml'));
  assert.ok(coracao.includes('temMaximoUtilizavel('));
  const acoes = mainJs.slice(mainJs.indexOf('function acoesColecaoHtml'),
    mainJs.indexOf('// Barra de progresso'));
  assert.ok(acoes.includes('temMaximoUtilizavel(dados.colecao, id, catalogs.en)'));
});

test('item 7: proteger todas as não-excedentes de uma vez', () => {
  const ace = Object.keys(catalogo).find((id) =>
    catalogo[id].rarity === 'ACE SPEC Rare');
  const comuns = Object.keys(catalogo).filter((id) =>
    catalogo[id].rarity === 'Common' && !id.startsWith('mee-'));
  const [a, b, c] = comuns;
  const colecao = {
    [a]: { normal: 2 },              // sem excedente -> protege
    [b]: { normal: 6 },              // excedente 2 -> NÃO trava
    [c]: { normal: 4, favorito: true }, // já protegida
    [ace]: { normal: 1 },            // ACE no máximo -> protege
  };
  const decks = [{ cartas: [{ id: b, quantidade: 4 }] }];
  const r = protegerNaoExcedentes(colecao, decks, catalogo);
  assert.deepEqual(r.protegidas.sort(), [a, ace].sort());
  assert.equal(r.colecao[a].favorito, true);
  assert.equal(r.colecao[ace].favorito, true);
  assert.ok(!r.colecao[b].favorito, 'com excedente continua livre');
  assert.ok(!colecao[a].favorito, 'não muta a entrada');
  // Excedentes continuam vendáveis depois de proteger o resto.
  const excessos = excessCopies(r.colecao, decks, catalogo);
  assert.deepEqual(excessos,
    [{ id: b, variante: 'normal', quantidade: 2 }]);
  // Botão + confirmação em Coleção e venda, textos nas 6 línguas.
  assert.ok(mainJs.includes('id="proteger-nao-excedentes"'));
  assert.ok(mainJs.includes("tr('confirmarProtegerNaoExcedentes'"));
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['protegerNaoExcedentes',
        'confirmarProtegerNaoExcedentes', 'naoExcedentesProtegidas',
        'semNaoExcedentesProteger']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
});
