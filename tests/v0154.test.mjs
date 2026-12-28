// v0.15.4 tinha compactado a barra do topo por faixa de largura
// (fonte/ícones encolhendo, sem rolagem horizontal) a partir do
// print da barra em 3 linhas. Guinsilva esclareceu em 2026-12-24
// que nunca pediu compactar nem tirar a rolagem: ele elogiou a
// barra da v0.15.0 (tudo numa linha, deslizando na horizontal) e
// o único pedido era a rodinha do mouse sobre o menu rolar de
// lado. A v0.15.5 desfez a compactação e restaurou a barra da
// v0.15.0; este arquivo guarda essa correção (estrutura e
// tamanhos restaurados, nada de compactação/ajuste fino) e a
// v0.15.5 testa rodinha + segurar e deslizar sem clique
// acidental. Save compatível (schema v5), coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const indexHtml = texto('../jogo/index.html');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.16.8', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(indexHtml.includes('>v0.16.8<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.16.8';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('barra: estrutura da v0.15.0, nada aprovado some', () => {
  const cabeca = indexHtml.slice(indexHtml.indexOf('<header'),
    indexHtml.indexOf('</header>'));
  const pos = ['logo-jogo', 'id="menu"', 'id="moedas-topo"',
    'id="botao-configuracoes"'].map((s) => cabeca.indexOf(s));
  assert.ok(pos.every((p) => p >= 0), cabeca);
  assert.deepEqual([...pos].sort((a, b) => a - b), pos);
  assert.equal((indexHtml.match(/<nav/g) || []).length, 1);
  assert.equal((indexHtml.match(/<header/g) || []).length, 1);
  const itens = main.slice(main.indexOf('const ITENS_MENU'),
    main.indexOf('];', main.indexOf('const ITENS_MENU')));
  const telas = [...itens.matchAll(/tela: '(\w+)'/g)]
    .map((m) => m[1]);
  assert.deepEqual(telas, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  for (const l of LINGUAS) {
    for (const chave of ['navCareer', 'batalhar', 'verDecks',
      'verColecao', 'abrirPacotesX', 'decksCompetitivos',
      'historicoBatalhas', 'verRival', 'navCatalog',
      'navSettings', 'coins']) {
      assert.ok(STRINGS[l][chave], `${l} sem ${chave}`);
    }
    assert.ok(STRINGS[l].abrirPacotesX.includes('{n}'), l);
  }
  assert.ok(main.includes('moeda-pilula'));
  assert.ok(main.includes("iconeHtml('engrenagem')"));
});

test('barra: tamanhos e deslizamento exatamente como na v0.15.0', () => {
  assert.ok(css.includes(
    'header.barra-jogo { flex:0 0 auto; display:flex;'
    + ' align-items:center;\n  gap:14px; padding:8px'));
  assert.ok(!css.includes(
    'header.barra-jogo { flex:0 0 auto; display:flex;'
    + ' align-items:center;\n  flex-wrap:wrap'));
  assert.ok(css.includes('.logo-img { height:44px;'));
  // Exceção pedida na v0.15.6 (simulação dele): a versão saiu do
  // lado do logo p/ baixo da parte escrita, 10px, absoluta — sem
  // aumentar a barra, sem diminuir o logo, liberando o menu. O
  // resto da barra continua exatamente como na v0.15.0/v0.15.5.
  assert.ok(css.includes('.logo-jogo .versao { position:absolute;'));
  assert.ok(css.includes('font-size:10px; line-height:1;'));
  assert.ok(css.includes(
    'header.barra-jogo nav { flex:1; display:flex; gap:4px;'
    + ' padding:0;\n  flex-wrap:nowrap; overflow-x:auto;'
    + ' scrollbar-width:none; }'));
  assert.ok(css.includes(
    'header.barra-jogo nav::-webkit-scrollbar { display:none; }'));
  assert.ok(css.includes('font-size:15px;\n  padding:9px 13px;'));
  assert.ok(css.includes('white-space:nowrap;\n'
    + '  display:inline-flex; align-items:center; gap:7px;'));
  assert.ok(css.includes(
    'border-radius:999px; padding:7px 20px 7px 9px;'
    + ' font-size:17px; }'));
  assert.ok(css.includes('.moeda-pilula { width:26px; height:26px;'));
  assert.ok(css.includes(
    '.botao-engrenagem { flex:0 0 auto; background:transparent;'
    + ' border:none;\n  color:var(--azul-escuro); font-size:30px;'));
  // Faixa de celular deitado que já existia na v0.15.0 continua
  // (logo 34, item 13,5, moedas 14,5, pílula 21, engrenagem 24).
  for (const regra of ['.logo-img { height:34px; }',
    'header.barra-jogo nav button { font-size:13.5px;'
      + ' padding:7px 10px; }',
    '.moedas-topo { font-size:14.5px; padding:5px 14px 5px 6px; }',
    '.moeda-pilula { width:21px; height:21px; font-size:12px; }',
    '.botao-engrenagem { font-size:24px; }']) {
    assert.ok(css.includes(regra), regra);
  }
});

test('barra: sem compactação, sem quebra, sem ajuste fino em JS', () => {
  assert.ok(!css.includes('--barra-escala'));
  assert.ok(!css.includes('--b-fonte'));
  assert.ok(!css.includes('/* ================= v0.15.4'));
  assert.ok(!css.includes('header.barra-jogo nav { order:3'));
  assert.ok(!css.includes('nav button .icone { display:none'));
  assert.ok(!css.includes('@media (max-width:1320px)'));
  assert.ok(!css.includes('@media (max-width:1560px)'));
  assert.ok(!main.includes('ajustarBarraTopo'));
  assert.ok(!main.includes('agendarAjusteBarra'));
  assert.ok(main.includes('function ligarDeslizamentoMenu()'));
  assert.ok(main.includes('ligarDeslizamentoMenu();'));
});
