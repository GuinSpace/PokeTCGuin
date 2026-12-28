// Página do Rival sem a lista "Mudanças recentes no deck"
// (pedido dele): a seção sai da tela, mas os dados e a
// reavaliação dos decks continuam intactos por dentro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resumoProgressoRival } from '../jogo/js/core/rival.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const texto = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const telaRival = mainJs.slice(mainJs.indexOf('function telaRival()'),
  mainJs.indexOf('// Confirmação de venda'));

test('tela do Rival não mostra mudanças recentes no deck', () => {
  assert.ok(!telaRival.includes('rivalMudancasDeck'));
  assert.ok(!telaRival.includes('mudHtml'));
  assert.ok(!telaRival.includes('resumo.mudancasDeck'));
  // O resto da página continua: cartas novas, deck atual, excedentes.
  assert.ok(telaRival.includes("tr('rivalCartasNovas')"));
  assert.ok(telaRival.includes("tr('rivalDeckAtual')"));
  assert.ok(telaRival.includes("tr('rivalExcedentes')"));
  // Textos que só a lista usava saíram das 6 línguas.
  for (const [lingua, strings] of Object.entries(STRINGS)) {
    assert.ok(!('rivalMudancasDeck' in strings), lingua);
    assert.ok(!('entrouDeck' in strings), lingua);
    assert.ok(!('saiuDeck' in strings), lingua);
  }
});

test('dados de mudanças e reavaliação continuam por dentro', () => {
  const resumo = resumoProgressoRival({
    deck: [{ id: 'a', quantidade: 4 }],
    deckAnterior: [{ id: 'b', quantidade: 4 }],
    reavaliacaoPendente: true,
  });
  assert.deepEqual(resumo.mudancasDeck.entraram,
    [{ id: 'a', quantidade: 4 }]);
  assert.deepEqual(resumo.mudancasDeck.sairam,
    [{ id: 'b', quantidade: 4 }]);
  assert.equal(resumo.reavaliacaoPendente, true);
  // Entrar na aba continua reavaliando os decks.
  assert.ok(telaRival.includes('reavaliarRivalSePendente'));
});
