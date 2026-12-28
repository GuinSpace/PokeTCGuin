// v0.8.2 — animações pela metade e juntas (delay 0,1s), origem real
// da carta (sem o bug da carta gigante), mão suave com transition e
// tela de pacotes sem tag Especial e botões alinhados embaixo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';

const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = readText('../jogo/js/main.js');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('tempos das animações pela metade, respiro proporcional', () => {
  for (const trecho of ['comprar: 450', 'comprarIA: 400',
    'embaralhar: 550', 'descarte: 375', 'voltarDeck: 425',
    'premio: 500', 'mao: 450', 'RESPIRO_ANIM_CARTA = 125']) {
    assert.ok(main.includes(trecho), trecho);
  }
  for (const antigo of ['comprar: 900', 'embaralhar: 1100',
    'RESPIRO_ANIM_CARTA = 250']) {
    assert.ok(!main.includes(antigo), `sem tempo antigo: ${antigo}`);
  }
});

test('várias cartas juntas: delay de 0,1s entre inícios', () => {
  assert.ok(main.includes('DELAY_ENTRE_CARTAS_ANIM = 100'));
  assert.ok(main.includes('atraso: (ev._atrasoGrupo || 0) + k * DELAY_ENTRE_CARTAS_ANIM'));
  assert.ok(main.includes('(decorrido - atraso) / duracao'));
  // Todas as cartas do movimento viajam (sem teto de 6).
  assert.ok(!main.includes('ev.ids.slice(0, 6)'));
  assert.ok(main.includes('const cartas = ev.ids.map('));
  // Duração do evento conta o delay das cartas seguintes.
  assert.ok(main.includes('(n - 1) * DELAY_ENTRE_CARTAS_ANIM'));
});

test('os dois jogadores ao mesmo tempo, etapas distintas em fila', () => {
  // Grupo = eventos consecutivos do mesmo tipo/origem (os dois
  // embaralham, os dois compram), animados em paralelo.
  assert.ok(main.includes('function mesmoGrupoAnim(a, b)'));
  assert.ok(main.includes('a.tipo === b.tipo'));
  assert.ok(main.includes('Promise.all(grupo.map('));
  assert.ok(main.includes('batalha.animCartasAtuais = grupo'));
  // Grupo seguinte só depois, com respiro entre grupos.
  assert.ok(main.includes('await esperarAnim(RESPIRO_ANIM_CARTA, geracao)'));
});

test('origem real capturada: sem carta gigante no meio da animação', () => {
  // Posição inicial capturada na tela anterior à ação.
  assert.ok(main.includes('function capturarOrigensAnim(eventos)'));
  assert.ok(main.includes('capturarOrigensAnim(eventos);'));
  assert.ok(main.includes('ev._origens'));
  // Apoiador sai da carta dele na mão; derrotado, do Pokémon em campo.
  assert.ok(main.includes('data-carta-id="${esc(id)}"'));
  assert.ok(main.includes('`.carta-mao[data-carta-id='));
  assert.ok(main.includes('`.poke[data-carta-id='));
  // Âncora mão/campo nunca vira tamanho da carta: usa carta amostra.
  assert.ok(main.includes('function rectCartaAncora(nome)'));
  assert.ok(main.includes("'.mao-jogador .carta-mao'"));
  assert.ok(!main.includes('w: Math.max(44, de.width)'));
  // Tamanho inicial já no primeiro quadro (sem flash gigante).
  assert.ok(main.includes('el.style.width = `${r.width}px`;'));
});

test('mão suave: transition de movimento/tamanho + FLIP no redesenho', () => {
  assert.ok(main.includes('function capturarRectsMao()'));
  assert.ok(main.includes('function animarMaoSuave(rectsAntes)'));
  assert.ok(main.includes('animarMaoSuave(rectsMaoAntes)'));
  assert.ok(main.includes("el.style.transition = 'transform .35s ease, opacity .35s ease'"));
  // Transition no CSS p/ tamanho e posição das cartas da mão.
  const cartaMao = css.slice(css.indexOf('.carta-mao {'),
    css.indexOf('.carta-mao:first-child'));
  assert.ok(cartaMao.includes('height .35s ease'), cartaMao);
  assert.ok(cartaMao.includes('margin-left .35s ease'), cartaMao);
  assert.ok(css.includes('.mao-oponente-carta {'));
  assert.ok(css.includes('.mao-visivel-carta {'));
  // Hover/arrastar continuam: hover sobe, arrastando some o original.
  assert.ok(css.includes('.carta-mao:hover, .carta-mao.selecionada'));
  assert.ok(css.includes('.arrastando-origem { opacity:0 !important; }'));
});

test('pacotes: sem tag Especial, botões alinhados embaixo naturalmente', () => {
  const tela = main.slice(main.indexOf('function telaPacotes()'),
    main.indexOf('function telaColecao()'));
  assert.ok(!tela.includes('selo-especial'), 'sem tag Especial');
  assert.ok(!tela.includes("tr('colecaoEspecial')"), 'sem texto Especial');
  assert.ok(!css.includes('.selo-especial'), 'sem CSS da tag');
  // Botões num bloco empurrado p/ o rodapé pelo flex (margin-top:auto),
  // sem quebra forçada nem margem compensatória no título.
  assert.ok(tela.includes('<div class="loja-acoes">'));
  assert.ok(css.includes('.loja-acoes { margin-top:auto;'));
  assert.ok(css.includes('.loja-pacote { height:100%; }'));
  assert.ok(!tela.includes('<br'), 'sem quebra de linha forçada');
});

test('versão v0.8.2 nas 6 línguas, mesmo número de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.17.0', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, n, lang);
  }
});
