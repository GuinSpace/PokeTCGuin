// Barra de filtros: opções dos selects na língua do usuário,
// valores internos crus do catálogo inglês intactos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('Categoria, Tipo e Raridade localizados nas 3 telas da barra', () => {
  assert.equal(mainJs.split('rotuloCategoriaFiltro)').length - 1, 3);
  assert.equal(mainJs.split('opcoesFiltroHtml(tipos, f.tipo, rotuloTipo)').length - 1, 3);
  assert.equal(mainJs.split('opcoesRaridadeHtml(valoresUnicos').length - 1, 3);
  // Valor interno continua cru; só o rótulo muda.
  assert.match(mainJs, /<option value="\$\{esc\(valor\)\}"/);
  assert.doesNotMatch(mainJs, /const opcoesDe =/);
});

test('rótulos de categoria/tipo/raridade nas 6 línguas', () => {
  for (const l of LINGUAS) {
    for (const chave of ['categoriaFiltro_Pokemon', 'categoriaFiltro_Trainer',
      'categoriaFiltro_Energy', 'tipo_Grass', 'tipo_Fire', 'tipo_Fairy',
      'raridadeFiltroCommon', 'raridadeFiltroUncommon', 'raridadeFiltroRare',
      'raridadeFiltroDoubleRare', 'raridadeFiltroUltraRare',
      'raridadeFiltroIllustrationRare',
      'raridadeFiltroSpecialIllustrationRare', 'raridadeFiltroHyperRare',
      'raridadeFiltroAceSpecRare', 'raridadeFiltroMegaHyperRare',
      'raridadeFiltroBlackWhiteRare', 'raridadeFiltroPromo',
      'filtroCategoria', 'filtroTipo', 'filtroColecao', 'filtroRaridade',
      'ordenar', 'ordemPadrao', 'ordemNome', 'ordemColecao', 'ordemHp',
      'ordemRaridade', 'ordemPossuidas']) {
      assert.ok(STRINGS[l][chave], `${l} ${chave}`);
    }
  }
  assert.equal(STRINGS['pt-BR'].categoriaFiltro_Trainer, 'Treinador');
  assert.equal(STRINGS['pt-BR'].tipo_Grass, 'Grama');
  assert.equal(STRINGS['pt-BR'].raridadeFiltroCommon, 'Comum');
  assert.equal(STRINGS.en.categoriaFiltro_Trainer, 'Trainer');
  assert.equal(STRINGS.en.tipo_Grass, 'Grass');
});

test('opções em ordem alfabética na língua, Todos/Todas primeiro', () => {
  assert.match(mainJs, /rotulo\(a\)\.localeCompare\(rotulo\(b\), lang\(\)\)/);
  assert.match(mainJs, /nomeColecao\(a\.id\)\.localeCompare\(nomeColecao\(b\.id\), lang\(\)\)/);
  assert.match(mainJs, /tr\(a\[1\]\)\.localeCompare\(tr\(b\[1\]\), lang\(\)\)/);
  // Todos/Todas é opção fixa antes das ordenadas, nas 3 telas.
  assert.equal(mainJs.split("value=\"todas\">${esc(tr('filtroTodas'))}").length - 1, 9);
  assert.equal(mainJs.split("value=\"todos\">${esc(tr('filtroTodos'))}").length - 1, 3);
  const tipos = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting',
    'Darkness', 'Metal', 'Dragon', 'Colorless', 'Fairy'];
  const pt = tipos.map((t) => STRINGS['pt-BR'][`tipo_${t}`])
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  assert.deepEqual(pt.slice(0, 3), ['Água', 'Dragão', 'Elétrico']);
  const en = tipos.map((t) => STRINGS.en[`tipo_${t}`])
    .sort((a, b) => a.localeCompare(b, 'en'));
  assert.deepEqual(en.slice(0, 3), ['Colorless', 'Darkness', 'Dragon']);
});
