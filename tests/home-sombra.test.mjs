import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

test('home sem recorte: sombra do cartão não corta nas bordas', () => {
  // Causa do corte reto embaixo/esquerda: .home com
  // overflow:hidden e o cartão encostando nas bordas dela.
  // Respiro no main sozinho não resolve; a .home não recorta.
  assert.match(css, /\.home \{ overflow:visible; \}/);
});

test('respiro do main em todos os lados comporta a sombra', () => {
  // .home-cartao: 0 8px 28px -> 20 cima / 28 lados / 36 baixo
  assert.match(css, /main:has\(> \.home\) \{\s*padding:24px calc\(32px/);
  assert.match(css, /calc\(42px \+ env\(safe-area-inset-bottom\)\)/);
  // .painel: 0 6px 22px -> 16 cima / 22 lados / 28 baixo
  assert.match(css, /main:has\(> \.painel\) \{\s*padding:20px calc\(26px/);
  assert.match(css, /calc\(32px \+ env\(safe-area-inset-bottom\)\)/);
});

test('tela baixa: respiro curto inteiro e sombra menor', () => {
  assert.match(css, /@media \(max-height:520px\) \{[\s\S]*?main:has\(> \.home\) \{\s*padding:10px calc\(20px/);
  assert.match(css, /\.home-cartao \{ box-shadow:0 3px 9px/);
});
