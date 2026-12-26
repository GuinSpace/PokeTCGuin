import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

// Regressão v0.16.4: Batalhar (e Histórico/Competitivos, que usam o
// mesmo helper) não abria com "ReferenceError: deck is not defined"
// porque deckAtualJogavel usava `deck` sem declarar. Executa a
// função real extraída do main.js com stubs mínimos.
test('deckAtualJogavel declara o deck selecionado e não lança', () => {
  const inicio = mainJs.indexOf('function deckAtualJogavel()');
  assert.ok(inicio >= 0);
  const fim = mainJs.indexOf('\n}\n', inicio) + 3;
  const fonte = mainJs.slice(inicio, fim);
  const deck = { id: 'd1', nome: 'Grama', cartas: [] };
  const carreiraAtual = { dados: { colecao: {}, decksCarreira: [deck], deckSelecionado: 'd1' } };
  const deckSelecionado = () => deck;
  const catalogs = { en: {} };
  const deckJogavelCarreira = () => ({ jogavel: true, selo: 'padrao', faltantes: [] });
  const fn = new Function('carreiraAtual', 'deckSelecionado', 'catalogs',
    'deckJogavelCarreira', `${fonte}; return deckAtualJogavel;`)(
    carreiraAtual, deckSelecionado, catalogs, deckJogavelCarreira);
  const atual = fn();
  assert.equal(atual.deck, deck);
  assert.equal(atual.jogavel, true);
});
