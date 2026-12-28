// v0.15.6 — home no celular sem corte + versão embaixo do logo.
// Prints dele (760x360): (1) a faixa azul superior do painel da
// home cortada em cima, escondendo o nome da carreira, e os cards
// de baixo cortados; (2) simulação dele com a versão embaixo da
// parte escrita do logo, menor (~10px), liberando área p/ o menu.
// Causa do corte: filhos da coluna flex do cartão encolhiam
// (flex-shrink) em vez de rolar, e a faixa azul (overflow:hidden,
// altura mínima automática zero) esmagava. Correção: filho nunca
// encolhe (cartão rola por dentro, limpo) + home compacta por
// altura em tela baixa p/ caber inteira. Barra do topo intacta
// (v0.15.0/v0.15.5: uma linha, deslizando segurando e com a
// rodinha, sem compactar/quebrar), logo no mesmo tamanho, altura
// da barra igual, sem barra inferior nova, cartas flutuantes e
// visual branco/azul/vermelho mantidos. Save compatível (schema
// v5), coroa intocada, sem commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const bloco156 = css.slice(css.indexOf('v0.15.6 — home no celular'));

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.0', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.0<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.17.0';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('versão embaixo da parte escrita do logo, ~10px, absoluta', () => {
  // Dentro da caixa do logo (position:relative no pai), alinhada
  // com o fim do texto do SVG, no respiro de baixo do logo:
  // não ocupa largura do menu nem altura da barra.
  assert.ok(css.includes('flex:0 0 auto; position:relative; }'));
  assert.ok(css.includes(
    '.logo-jogo .versao { position:absolute; right:13%;'
    + ' bottom:-2px;\n  font-size:10px; line-height:1;'));
  assert.ok(css.includes('white-space:nowrap;'
    + ' pointer-events:none; }'));
  // Não voltou p/ o lado do logo (align-self/padding de antes).
  assert.ok(!css.includes('align-self:flex-end; padding-bottom:4px;'));
  // Estrutura continua: img do logo + span.versao dentro do h1.
  const cabeca = texto('../jogo/index.html');
  const logo = cabeca.slice(cabeca.indexOf('logo-jogo'),
    cabeca.indexOf('</h1>'));
  assert.ok(logo.indexOf('logo-img') < logo.indexOf('versao'));
  assert.ok(main.includes('class="versao">${esc(tr(\'version\'))}'));
});

test('barra do topo intacta: altura, logo, uma linha deslizando', () => {
  // Altura da barra e tamanho do logo como aprovados (a versão
  // absoluta não empurra nada): header padding 8, logo 44; na
  // faixa de celular deitado, padding 5 e logo 34.
  assert.ok(css.includes(
    'header.barra-jogo { flex:0 0 auto; display:flex;'
    + ' align-items:center;\n  gap:14px; padding:8px'));
  assert.ok(css.includes('.logo-img { height:44px;'));
  assert.ok(css.includes('.logo-img { height:34px; }'));
  assert.ok(css.includes(
    'padding-top:calc(5px + env(safe-area-inset-top));'));
  // Menu numa linha, deslizando na horizontal, sem compactar,
  // sem quebrar, sem ajuste fino — e os dois jeitos de deslizar
  // (segurar e rodinha) continuam ligados no #menu.
  assert.ok(css.includes(
    'header.barra-jogo nav { flex:1; display:flex; gap:4px;'
    + ' padding:0;\n  flex-wrap:nowrap; overflow-x:auto;'
    + ' scrollbar-width:none; }'));
  assert.ok(!css.includes('--barra-escala'));
  assert.ok(!css.includes('header.barra-jogo nav { order:3'));
  assert.ok(!main.includes('ajustarBarraTopo'));
  assert.ok(main.includes("menu.addEventListener('wheel'"));
  assert.ok(main.includes("menu.addEventListener('pointerdown'"));
  assert.ok(main.includes('function ligarDeslizamentoMenu()'));
  // Sem barra inferior mobile (não aprovada).
  assert.ok(!css.includes('barra-inferior'));
  assert.ok(!main.includes('barra-inferior'));
});

test('home: filho do cartão nunca encolhe (rola, não corta)', () => {
  // A correção da causa: sem flex-shrink, a faixa azul não
  // esmaga mais; se não couber, o cartão rola por dentro.
  assert.ok(bloco156.includes(
    '.home-cartao > * { flex:0 0 auto; }'));
  assert.ok(css.includes('overflow-y:auto; }'));
  assert.ok(css.includes('.home { flex:1; min-height:0;'));
  // Atalhos sem estourar a largura com rótulo longo.
  assert.ok(bloco156.includes(
    '.home-atalhos { grid-template-columns:'
    + 'repeat(3,minmax(0,1fr)); }'));
  // Estrutura da home: faixa com nome/coleção, sem deck ativo,
  // Batalhar, 6 atalhos, Trocar de carreira e cartas flutuantes.
  const home = main.slice(main.indexOf('function telaCarreiraCarregada()'),
    main.indexOf('function telaBatalhaIA') > 0
      ? main.indexOf('function telaBatalhaIA')
      : main.indexOf('function telaCarreiraCarregada()') + 4000);
  for (const trecho of ['home-cartao', 'home-cabecalho',
    'home-colecao', 'home-batalhar',
    'home-atalhos', 'home-trocar', 'home-cartas',
    'home-carta-flutuante']) {
    assert.ok(home.includes(trecho), trecho);
  }
  assert.ok(!home.includes('home-deck-ativo'));
  assert.ok(!home.includes('deckAtivoNome'));
  assert.equal((home.match(/atalho\('/g) || []).length, 6);
  assert.ok(css.includes('.home-cabecalho { background:'
    + 'var(--azul-escuro);'));
  assert.ok(css.includes('filter:drop-shadow(0 12px 18px'));
});

test('home em 760x360 cabe inteira (conta de altura)', () => {
  // Faixa forte de tela baixa presente, com os tamanhos da conta.
  assert.ok(bloco156.includes('@media (max-height:400px)'));
  for (const regra of [
    '.home-cabecalho { padding:7px 22px 5px; }',
    '.home-cabecalho h2 { font-size:24px; margin-bottom:2px; }',
    '.home-batalhar { font-size:17px; padding:7px 40px;',
    '.home-atalhos { padding:6px 22px; gap:6px; }',
    '.home-atalho { padding:5px 11px; min-height:44px; gap:0; }',
    '.home-trocar { margin:0 22px 7px; min-height:42px;',
  ]) assert.ok(bloco156.includes(regra), regra);
  // Disponível p/ o cartão em 360px: barra ~48 (logo 34 + padding
  // 5+5 + borda 4) e respiro do main 10+10.
  const disponivel = 360 - 48 - 20;
  // Pior caso: faixa (7 + nome 24*1,05 + 2 + deck com selo 20 +
  // 1 + coleção 13*1,15 + 5) + Batalhar (6 + 42) + atalhos
  // (6 + 2*44 + 6 + 6) + Trocar (42 + 7).
  const faixa = 7 + 24 * 1.05 + 2 + 20 + 1 + 13 * 1.15 + 5;
  const total = faixa + (6 + 42) + (6 + 2 * 44 + 6 + 6) + (42 + 7);
  assert.ok(total <= disponivel,
    `total ${total.toFixed(1)} > ${disponivel}`);
  // Alvos de dedo: atalhos 44, Batalhar/Trocar 42.
  assert.ok(bloco156.includes('min-height:44px; gap:0;'));
  assert.ok(bloco156.includes('min-height:42px;'));
});

test('home em tela baixa moderada (~430px) também cabe inteira', () => {
  assert.ok(bloco156.includes('@media (max-height:520px)'));
  for (const regra of [
    '.home-cabecalho { padding:14px 22px 10px; }',
    '.home-cabecalho h2 { font-size:32px; line-height:1.05;',
    '.home-atalho { padding:9px 12px; min-height:52px; gap:1px;',
    '.home-trocar { margin:0 22px 12px; min-height:44px;',
  ]) assert.ok(bloco156.includes(regra), regra);
  // Respiro do main só na home em tela baixa (safe-area mantida).
  assert.ok(bloco156.includes('main:has(> .home) { padding-top:10px;'));
  assert.ok(bloco156.includes(
    'padding-bottom:calc(10px + env(safe-area-inset-bottom));'));
  const disponivel = 430 - 48 - 20;
  // Faixa (14 + 32*1,05 + 6 + deck com selo 26 + 2 + 15*1,15 +
  // 10) + Batalhar (10 + 44) + atalhos (10 + 2*55,8 + 9 + 10) +
  // Trocar (44 + 12). Atalho: padding 18 + borda 4 + strong
  // 15,5*1,15 + gap 1 + span 13*1,15 = 55,8.
  const atalho = 18 + 4 + 15.5 * 1.15 + 1 + 13 * 1.15;
  const faixa = 14 + 32 * 1.05 + 6 + 26 + 2 + 15 * 1.15 + 10;
  const total = faixa + (10 + 44)
    + (10 + 2 * atalho + 9 + 10) + (44 + 12);
  assert.ok(total <= disponivel,
    `total ${total.toFixed(1)} > ${disponivel}`);
});
