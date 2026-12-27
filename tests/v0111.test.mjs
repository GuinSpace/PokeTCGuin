// v0.11.1 — glitter foil: cada aparição em ponto aleatório da carta
// e, no Foil/Holo arco-íris, cor sorteada a cada brilho. Reverse
// segue branco de cor única. Frequência 10% maior no Foil/Holo
// (frequência, não tamanho) e save compatível com a v0.11.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CORES_GLITTER, COR_GLITTER_REVERSE, DURACAO_GLITTER, ATRASO_GLITTER,
  sortearGlitter,
} from '../jogo/js/core/glitter.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../jogo/index.html', import.meta.url), 'utf8');

// RNG determinístico (mulberry32) para o teste ser reproduzível.
function rngSemeado(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('posições variam entre aparições, sem conjunto fixo', () => {
  for (const variante of ['foil', 'reverse']) {
    const rng = rngSemeado(1234);
    const pontos = new Set();
    let anterior = null;
    for (let i = 0; i < 200; i++) {
      const g = sortearGlitter(variante, rng, anterior);
      anterior = g.cor;
      assert.ok(g.esquerda >= 6 && g.esquerda <= 92, 'left dentro da carta');
      assert.ok(g.topo >= 5 && g.topo <= 93, 'top dentro da carta');
      pontos.add(`${g.esquerda.toFixed(1)},${g.topo.toFixed(1)}`);
    }
    // 200 aparições => praticamente todas em pontos distintos.
    assert.ok(pontos.size >= 195, `${variante}: ${pontos.size} pontos distintos`);
  }
});

test('foil: cor aleatória a cada brilho, sem repetir a anterior', () => {
  const rng = rngSemeado(99);
  const cores = new Set();
  let anterior = null;
  for (let i = 0; i < 200; i++) {
    const g = sortearGlitter('foil', rng, anterior);
    assert.ok(CORES_GLITTER.includes(g.cor), 'cor da paleta arco-íris');
    assert.notEqual(g.cor, anterior, 'não repete a cor do brilho anterior');
    cores.add(g.cor);
    anterior = g.cor;
  }
  assert.equal(cores.size, CORES_GLITTER.length, 'todas as cores aparecem');
});

test('reverse: glitter sempre branco, cor única', () => {
  const rng = rngSemeado(7);
  for (let i = 0; i < 100; i++) {
    assert.equal(sortearGlitter('reverse', rng).cor, COR_GLITTER_REVERSE);
  }
  assert.equal(COR_GLITTER_REVERSE, '#ffffff');
});

test('frequência do foil 10% maior que a do reverse (ciclo 10% mais curto)', () => {
  assert.equal(DURACAO_GLITTER.foil, 2.4);
  assert.equal(DURACAO_GLITTER.reverse, 2.64);
  assert.ok(Math.abs(DURACAO_GLITTER.reverse / DURACAO_GLITTER.foil - 1.1) < 1e-9);
  assert.ok(Math.abs(ATRASO_GLITTER.reverse / ATRASO_GLITTER.foil - 1.1) < 1e-9);
  // CSS mantém os mesmos ciclos e o mesmo tamanho de partícula.
  assert.match(css, /\.brilho-foil \.glitter \{ animation-duration:2\.4s; \}/);
  assert.match(css, /animation:glitter-brilha 2\.64s/);
  assert.match(css, /\.glitter \{ position:absolute; width:11px; height:11px;/);
});

test('main re-sorteia a cada ciclo (animationiteration), não só na criação', () => {
  assert.match(mainJs, /addEventListener\('animationiteration'/);
  assert.match(mainJs, /animationName !== 'glitter-brilha'/);
  assert.match(mainJs, /sortearGlitter\(el\.dataset\.variante, Math\.random, el\.dataset\.cor\)/);
  // Aprovados mantidos: carta inteira sem máscara, feixes, pausa fora
  // da tela e prefers-reduced-motion.
  assert.match(css, /\.brilho \{ position:absolute; inset:0;/);
  assert.ok(!/\.brilho-(foil|reverse) \{[^}]*inset:/.test(css));
  assert.match(css, /\.brilho-foil \.brilho-feixe \{[^}]*rgba\(255,90,78/);
  assert.match(css, /\.brilho-reverse \.brilho-feixe \{[^}]*rgba\(255,255,255/);
  assert.match(css, /\.brilho-pausado \.brilho-feixe, \.brilho-pausado \.glitter/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test('versão v0.11.5 e save compatível (schema 5)', () => {
  assert.match(indexHtml, />v0.16.7</);
  assert.equal(SCHEMA_VERSION, 5);
});
