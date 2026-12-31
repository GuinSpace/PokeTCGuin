// v0.13.2 — checkbox "Exibir apenas excedentes" na parte das
// cartas do jogador na troca com o rival (não na do rival, que já
// só mostra excedentes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filtrarCartasExcedentesJogador } from '../jogo/js/core/rival.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const telaRival = mainJs.slice(mainJs.indexOf('function telaRival()'),
  mainJs.indexOf('// Confirmação de venda'));

test('checkbox fica nas cartas do jogador, não nas do rival', () => {
  const excedentesRival = telaRival.indexOf("tr('rivalExcedentes')");
  const gradeRival = telaRival.indexOf('excedentes.map');
  const oferecer = telaRival.indexOf("tr('rivalOferecer')");
  const checkbox = telaRival.indexOf('id="troca-so-excedentes"');
  assert.ok(excedentesRival >= 0 && gradeRival > excedentesRival);
  assert.ok(oferecer > gradeRival, 'seção do jogador depois da do rival');
  assert.ok(checkbox > oferecer, 'checkbox dentro da seção do jogador');
  assert.equal(telaRival.split('id="troca-so-excedentes"').length - 1, 1);
  // Sem carta do rival selecionada a seção do jogador não existe:
  // o listener não pode quebrar.
  assert.ok(telaRival.includes("getElementById('troca-so-excedentes')\n    ?.addEventListener"));
});

test('filtro mantém só a sobra real (v0.13.2)', () => {
  const colecaoJogador = {
    a: { normal: 6, reverse: 0, foil: 0 },
    b: { normal: 4, reverse: 0, foil: 0 },
    c: { normal: 2, reverse: 0, foil: 0 },
  };
  const decksJogador = [
    { cartas: [{ id: 'a', quantidade: 4 }, { id: 'b', quantidade: 4 }] },
    { cartas: [{ id: 'a', quantidade: 2 }] },
  ];
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(
    filtrarCartasExcedentesJogador(lista, { colecaoJogador, decksJogador })
      .map((x) => x.id),
    ['a']); // c: 2 cópias fora de deck não é excedente
});

test('versão atual nas 6 línguas e no index', () => {
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
    assert.ok(STRINGS[lingua].exibirApenasExcedentes, lingua);
  }
  const indexHtml = readFileSync(
    new URL('../jogo/index.html', import.meta.url), 'utf8');
  assert.ok(indexHtml.includes('>v0.17.3<'));
});
