// Ajuste dos prints: nomes encostados no canto esquerdo,
// alinhados pelo canto esquerdo com indicador de turno e
// Prêmios; respiro indicador-nome igual espelhado; indicador
// já na preparação depois da moeda revelar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');

test('nome, indicador e Prêmios alinhados pelo canto esquerdo', () => {
  // Desktop: os três em 12px.
  assert.ok(css.includes('.selo-turno { position:absolute; left:12px;'));
  assert.ok(css.includes('.nome-lado { position:absolute; left:12px;'));
  assert.ok(css.includes('.premios { position:absolute; left:12px;'));
  assert.ok(css.includes('align-items:flex-start; gap:3px; }'));
  // Celular: os três em 10px + safe-area (nome saiu dos 46px).
  const mobile = css.slice(css.indexOf('Batalha no celular deitado'));
  assert.ok(mobile.includes(
    '.nome-lado { left:calc(10px + env(safe-area-inset-left));'));
  assert.ok(mobile.includes(
    '.premios { left:calc(10px + env(safe-area-inset-left)); }'));
  assert.ok(mobile.includes(
    '.selo-turno { left:calc(10px + env(safe-area-inset-left));'));
  assert.ok(!css.includes('left:calc(46px + env(safe-area-inset-left))'));
});

test('respiro indicador-nome igual espelhado, nome não desloca', () => {
  // Desktop: selo jogador +12..+44, nome +51 (respiro 7);
  // nome oponente -74..-51, selo -44 (respiro 7).
  assert.ok(css.includes(
    '.selo-turno.do-jogador { top:calc(var(--divisa) + 12px); }'));
  assert.ok(css.includes(
    '.nome-jogador { top:calc(var(--divisa) + 51px); }'));
  assert.ok(css.includes(
    '.nome-oponente { top:calc(var(--divisa) - 74px); }'));
  assert.ok(css.includes(
    '.selo-turno.do-oponente { top:calc(var(--divisa) - 44px); }'));
  // Celular: nome do jogador e Prêmios alguns px mais baixos;
  // respiro 7 dos dois lados (selo ~24px de altura).
  assert.ok(css.includes(
    '.nome-jogador { top:calc(var(--divisa) + 43px); }'));
  assert.ok(css.includes(
    '.nome-oponente { top:calc(var(--divisa) - 69px); }'));
  assert.ok(css.includes(
    '.premios-jogador { bottom:calc(var(--mao-visivel) + 24px); }'));
  // Nome absoluto ancorado na divisa: indicador não empurra.
  assert.ok(css.includes('.nome-lado { position:absolute;'));
});

test('indicador de vez já na preparação após a moeda', () => {
  assert.ok(mainJs.includes(
    "state.fase === 'preparacao' && batalha.moedaInicialRevelada"));
  assert.ok(mainJs.includes(
    'state.primeiroJogador === 1'));
  // Antes da revelação continua sem entregar quem começa.
  assert.ok(!mainJs.includes(
    "state.fase === 'preparacao' || batalha.moedaInicialRevelada"));
});
