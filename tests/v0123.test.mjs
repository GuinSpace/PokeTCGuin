// v0.12.3 — artes oficiais de pacote do press.pokemon.com:
// sv08.5 e 30th ganham arte pt-BR própria; artes de baixa
// resolução/com defeito trocadas em pt-BR/de/it/en. Sorteio de
// promo intocado (decisão pendente).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PACK_ART_LANGS, packArtUrl } from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const caminho = (rel) => new URL(`../jogo/img/pacotes/${rel}`, import.meta.url);

// Dimensões JPEG pelo SOF0/SOF2, sem dependência externa.
function dimensoesJpeg(url) {
  const b = readFileSync(url);
  assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8);
  let i = 2;
  while (i < b.length - 9) {
    assert.equal(b[i], 0xff);
    const marcador = b[i + 1];
    const tamanho = b.readUInt16BE(i + 2);
    if (marcador === 0xc0 || marcador === 0xc2) {
      return { altura: b.readUInt16BE(i + 5), largura: b.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  throw new Error('SOF não encontrado');
}

test('versão v0.12.3 nas 6 línguas', () => {
  for (const l of LINGUAS) assert.equal(STRINGS[l].version, 'v0.16.7', l);
});

test('sv08.5 e 30th têm arte pt-BR própria (não caem no inglês)', () => {
  assert.equal(packArtUrl('sv08.5', 'pt-BR'), 'img/pacotes/sv08.5.pt-BR.jpg');
  assert.equal(packArtUrl('30th', 'pt-BR'), 'img/pacotes/30th.pt-BR.jpg');
});

test('toda coleção com pacote tem arte nas 6 línguas empacotada', () => {
  for (const [setId, langs] of Object.entries(PACK_ART_LANGS)) {
    assert.deepEqual([...langs].sort(), ['de', 'es', 'fr', 'it', 'pt-BR'], setId);
    for (const l of LINGUAS) {
      const rel = packArtUrl(setId, l).replace('img/pacotes/', '');
      assert.ok(existsSync(caminho(rel)), `${setId}/${l}: ${rel}`);
    }
  }
});

test('artes trocadas padronizadas: altura 805 e proporção de pacote', () => {
  const trocadas = [
    'sv05.pt-BR.jpg', 'sv06.pt-BR.jpg', 'sv07.pt-BR.jpg', 'sv08.pt-BR.jpg',
    'sv09.pt-BR.jpg', 'sv10.pt-BR.jpg', 'me01.pt-BR.jpg', 'me02.pt-BR.jpg',
    'me02.5.pt-BR.jpg', 'me03.pt-BR.jpg', 'me04.pt-BR.jpg', 'me05.pt-BR.jpg',
    'sv08.5.pt-BR.jpg', '30th.pt-BR.jpg',
    'sv05.de.jpg', 'sv06.de.jpg', 'sv06.it.jpg', 'sv06.jpg', 'sv06.5.de.jpg',
    'sv06.5.it.jpg', 'sv07.de.jpg', 'sv07.jpg', 'sv08.it.jpg', 'sv08.jpg',
    'sv09.de.jpg', 'sv09.it.jpg', 'sv09.jpg', 'sv10.it.jpg', 'sv10.jpg',
    'sv10.5b.de.jpg', 'sv10.5w.de.jpg', 'sv10.5w.it.jpg', 'me01.de.jpg',
    'me01.it.jpg', 'me02.de.jpg', 'me02.5.de.jpg', 'me02.5.it.jpg',
    'me03.de.jpg', 'me03.it.jpg', 'me04.de.jpg', 'me04.it.jpg', 'me05.de.jpg',
    'me05.it.jpg', 'me06.de.jpg', '30th.it.jpg',
  ];
  assert.equal(trocadas.length, 45);
  for (const rel of trocadas) {
    const { largura, altura } = dimensoesJpeg(caminho(rel));
    assert.equal(altura, 805, rel);
    const proporcao = largura / altura;
    assert.ok(proporcao > 0.53 && proporcao < 0.56, `${rel}: ${proporcao}`);
  }
});
