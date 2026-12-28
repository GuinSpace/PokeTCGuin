// v0.8.1 — botão "Abrir (x)" e fotos de pacote padronizadas
// (trim do fundo branco, mesmo tamanho na grade, sem deformar).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';

const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// Dimensões de um JPEG pelo marcador SOF0/SOF2, sem dependência.
function tamanhoJpeg(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marcador = buf[i + 1];
    const tamanho = buf.readUInt16BE(i + 2);
    if (marcador === 0xc0 || marcador === 0xc2) {
      return { altura: buf.readUInt16BE(i + 5), largura: buf.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  throw new Error('JPEG sem SOF');
}

test('botão vira só "Abrir (x)" nas 6 línguas, Comprar (x) mantido', () => {
  assert.equal(STRINGS['pt-BR'].abrirPacoteX, 'Abrir ({n})');
  assert.equal(STRINGS.en.abrirPacoteX, 'Open ({n})');
  assert.equal(STRINGS.es.abrirPacoteX, 'Abrir ({n})');
  assert.equal(STRINGS.fr.abrirPacoteX, 'Ouvrir ({n})');
  assert.equal(STRINGS.de.abrirPacoteX, 'Öffnen ({n})');
  assert.equal(STRINGS.it.abrirPacoteX, 'Apri ({n})');
  for (const lang of LINGUAS) {
    assert.ok(STRINGS[lang].comprarX.includes('({n})'), lang);
    assert.equal(STRINGS[lang].version, 'v0.16.8', lang);
  }
});

test('todas as fotos de pacote recortadas, sem fundo branco nem esticar', () => {
  const pasta = new URL('../jogo/img/pacotes/', import.meta.url);
  const arquivos = readdirSync(pasta).filter((f) => f.endsWith('.jpg'));
  assert.equal(arquivos.length, 109); // 84 + 23 da v0.12 + 2 pt-BR da v0.12.3
  for (const arquivo of arquivos) {
    const { largura, altura } = tamanhoJpeg(
      readFileSync(new URL(arquivo, pasta)));
    const proporcao = largura / altura;
    // Pacote de booster ≈ 0,547. Antes do trim havia quadradas (1,0),
    // paisagem (1,33) e a esticada me04.pt-BR (0,67).
    assert.ok(proporcao > 0.49 && proporcao < 0.60,
      `${arquivo}: ${largura}x${altura} proporção ${proporcao.toFixed(3)}`);
    assert.ok(altura <= 805, arquivo);
  }
});

test('grade exibe as fotos numa caixa fixa, sem deformar', () => {
  assert.ok(css.includes('.loja-pacote img { width:104px; height:190px;'));
  assert.ok(css.includes('object-fit:contain;'));
});
