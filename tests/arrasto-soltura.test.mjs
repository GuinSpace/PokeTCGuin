// Animação da carta arrastada começa do ponto onde foi solta,
// não do lugar de origem (pedido dele, 2026-12-26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

test('soltar guarda o retângulo do fantasma como origem da animação', () => {
  assert.match(mainJs, /function registrarSoltadaArrasto\(fantasma, dados\)/);
  assert.match(mainJs, /batalha\.origemArrasto = \{ \.\.\.dados,/);
  // Banco→Ativo e mão→campo registram antes de remover o fantasma.
  assert.match(mainJs, /registrarSoltadaArrasto\(fantasma,\s*\n\s*\{ tipo: 'poke', uid, cancelado: !alvoEl \}\)/);
  assert.match(mainJs, /registrarSoltadaArrasto\(fantasma,\s*\n\s*\{ tipo: 'mao', idx, id: eu\.mao\[idx\], cancelado: !alvoEl \}\)/);
});

test('troca Banco/Ativo voa do ponto da soltura, não do Banco', () => {
  assert.match(mainJs, /if \(batalha\.origemArrasto\?\.tipo === 'poke'\) \{\s*\n\s*rectsAntes\.set\(batalha\.origemArrasto\.uid, batalha\.origemArrasto\.rect\);/);
});

test('Básico arrastado da mão voa da soltura até Banco/Ativo', () => {
  // Preparação (Ativo/Banco) e jogando (Banco): FLIP depois do
  // redesenho, do retângulo da soltura (animacao-ultima-carta).
  assert.match(mainJs, /Pokémon que acabou de entrar arrastado da mão \(preparação:/);
  assert.match(mainJs, /agora\.id !== batalha\.origemArrasto\.id/);
  assert.match(mainJs, /batalha\.origemArrasto\.rect\)/);
});

test('Treinador arrastado viaja da soltura p/ a zona/descarte', () => {
  assert.match(mainJs, /batalha\.origemArrasto\?\.tipo === 'mao' &&\s*\n\s*batalha\.origemArrasto\.id === id/);
  assert.match(mainJs, /return batalha\.origemArrasto\.rect;/);
});

test('cancelar o arrasto volta voando do ponto da soltura', () => {
  assert.match(mainJs, /voltouDoArrasto = batalha\.origemArrasto\?\.tipo === 'poke' &&\s*\n\s*batalha\.origemArrasto\.cancelado/);
  assert.match(mainJs, /soltada\.cancelado &&\s*\n\s*Number\(el\.dataset\.mao\) === soltada\.idx/);
});

test('origem da soltura é consumida num redesenho só', () => {
  assert.match(mainJs, /batalha\.origemArrasto = null; \/\/ consumida neste redesenho/);
});
