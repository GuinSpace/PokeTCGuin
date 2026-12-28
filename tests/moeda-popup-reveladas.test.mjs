// Moeda × pop-up das cartas reveladas (relato 2026-12-28): a moeda
// girava por cima do pop-up do que a IA pegou. Ordem certa é a do
// efeito: cartas pegas/reveladas antes da moeda mostram o pop-up
// primeiro e a moeda espera fechar; moeda que decide a busca gira
// primeiro e o pop-up espera o giro revelar. Nunca os dois juntos,
// e sem espera circular (moeda enfileirada atrás do pop-up não o
// segura).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  moedaEsperaPopupReveladas, popupReveladasEsperaMoeda,
} from '../jogo/js/core/apresentacao-moedas.js';

const main = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');

test('moeda espera pop-up já pedido ou evento de revelar na fila', () => {
  assert.equal(moedaEsperaPopupReveladas({ popupPendente: 1 }), true);
  assert.equal(moedaEsperaPopupReveladas({
    eventosPendentes: [{ tipo: 'mao', revelar: true }],
  }), true);
  assert.equal(moedaEsperaPopupReveladas({
    eventosPendentes: [{ tipo: 'revelarMao' }],
  }), true);
  assert.equal(moedaEsperaPopupReveladas({
    eventosPendentes: [{ tipo: 'revelarCartas' }],
  }), true);
  // Busca secreta/viagem comum não segura a moeda.
  assert.equal(moedaEsperaPopupReveladas({
    eventosPendentes: [{ tipo: 'mao' }, { tipo: 'comprar' }],
  }), false);
  assert.equal(moedaEsperaPopupReveladas({}), false);
});

test('pop-up só espera moeda já girando na tela, não enfileirada', () => {
  assert.equal(popupReveladasEsperaMoeda({ moedaNaTela: true }), true);
  assert.equal(popupReveladasEsperaMoeda({ moedaNaTela: false }), false);
  assert.equal(popupReveladasEsperaMoeda({}), false);
});

test('tela liga os dois lados da espera sequencial', () => {
  // Moeda: antes de pôr o overlay, espera pop-up/fila de revelar.
  assert.match(main, /moedaEsperaPopupReveladas\(\{\s*popupPendente: popupReveladasPendentes,/);
  assert.match(main, /moedaOverlayAtiva = true;/);
  assert.match(main, /moedaOverlayAtiva = false;/);
  // Pop-up: registrado no pedido, liberado ao fechar, e espera
  // giro já na tela antes de abrir a grade.
  assert.match(main, /popupReveladasPendentes\+\+;/);
  assert.match(main, /popupReveladasPendentes =\s*Math\.max\(0, popupReveladasPendentes - 1\);/);
  assert.match(main, /popupReveladasEsperaMoeda\(\s*\{ moedaNaTela: moedaOverlayAtiva \}\)/);
});
