// v0.14.3 — (1) coração (desejada) e cadeado (protegida) sobre a
// carta no lado DIREITO, cadeado abaixo do coração, sem cobrir a
// miniatura "evolui de" (canto superior esquerdo) nem o selo de
// quantidade (canto superior direito); (2) filtro de tipo de
// Pokémon diferente de "Todos" força a categoria "Pokémon" no
// construtor e nas páginas do mesmo layout, espelhando a regra
// existente (categoria Treinador/Energia volta o tipo p/ Todos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  aplicarMudancaCategoriaFiltro, aplicarMudancaTipoFiltro,
  filtrarCartasEditor,
} from '../jogo/js/core/deckbuilder.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');

// ---------- Item 1: ícones no lado direito da carta ----------

test('coluna de ícones encostada à direita, coração em cima e cadeado abaixo', () => {
  assert.ok(css.includes(
    '.icones-carta { position:absolute; top:6px; right:6px;'),
    'ícones no lado direito da carta');
  assert.ok(!css.includes(
    '.icones-carta { position:absolute; top:6px; left:6px;'),
    'nada de coluna no canto esquerdo (miniatura "evolui de" livre)');
  const coluna = css.slice(css.indexOf('.icones-carta {'),
    css.indexOf('.botao-coracao, .botao-cadeado'));
  assert.ok(coluna.includes('flex-direction:column'),
    'coluna vertical');
  const icones = mainJs.slice(mainJs.indexOf('function iconesCartaHtml'),
    mainJs.indexOf('function ligarCadeados'));
  assert.ok(icones.indexOf('coracao') < icones.indexOf('cadeadoBotao'),
    'coração em cima, cadeado abaixo');
  assert.ok(icones.includes('class="icones-carta"'));
});

test('selo de quantidade continua no canto superior direito, sem sobreposição', () => {
  // Selo no lugar de sempre (ex.: 0/1), numa linha só p/ ficar legível.
  assert.ok(css.includes(
    '.editor-selo-qtd { position:absolute; top:-9px; right:-5px;'));
  const selo = css.slice(css.indexOf('.editor-selo-qtd {'),
    css.indexOf('.editor-selo-qtd.esgotada'));
  assert.ok(selo.includes('white-space:nowrap'));
  // Nas grades com selo (editor-tile: construtor, catálogo,
  // coleção e venda, coleção do rival), a coluna começa abaixo
  // dele: selo termina ~13px dentro da carta (top:-9 + ~22 de
  // altura), ícones a partir de 20px.
  assert.ok(css.includes('.editor-tile .icones-carta { top:20px; }'));
  // Geometria (cuidado do Guinsilva: coração/cadeado NUNCA em
  // cima do contador 0/1, 0/2): selo top:-9px, fonte 13px com
  // line-height 1.2, padding vertical 1px e borda 2px => termina
  // a ~12,6px dentro da carta; a coluna começa a 20px, logo
  // abaixo do contador, como no print dele.
  assert.ok(selo.includes('font-size:13px'));
  assert.ok(selo.includes('line-height:1.2'));
  assert.ok(-9 + 13 * 1.2 + 2 * 1 + 2 * 2 < 20,
    'base do selo acima do topo da coluna de ícones');
  // Os únicos contadores sobre a carta são os 3 .editor-selo-qtd
  // (construtor, coleção e venda, catálogo/coleção do rival),
  // todos dentro de .editor-tile — onde vale o top:20px acima.
  assert.equal((mainJs.match(/class="editor-selo-qtd/g) || []).length, 3);
  assert.equal((mainJs.match(/editor-tile/g) || []).length >= 3, true);
});

test('todas as telas com ícone sobre a carta usam a mesma coluna', () => {
  // Um único caminho (iconesCartaHtml -> .icones-carta): construtor
  // (grade e painel), catálogo, coleção e venda, loja de avulsas,
  // competitivas (lista e principais), rival (novas, deck,
  // excedentes, troca), pacote aberto e histórico.
  const usos = mainJs.match(/iconesCartaHtml\(/g) || [];
  assert.ok(usos.length >= 14, `usos de iconesCartaHtml: ${usos.length}`);
  // Painel do construtor: linha da lista, não sobre a carta —
  // continua estática em linha, sem virar coluna sobre a miniatura.
  assert.ok(css.includes(
    '.editor-painel-linha .icones-carta { position:static;'));
  // Regras de sempre mantidas: coração some no máximo utilizável
  // e, no lado do rival, só coração (sem cadeado).
  const coracao = mainJs.slice(mainJs.indexOf('function coracaoHtml'),
    mainJs.indexOf('function cadeadoHtml'));
  assert.ok(coracao.includes('temMaximoUtilizavel'));
  assert.ok(mainJs.includes(
    'iconesCartaHtml(id, desejadas, { cadeado: !doRival })'),
    'coleção do rival: só coração');
  // Ícones continuam Font Awesome subset offline, sem emoji.
  assert.ok(mainJs.includes("coracao: '\\uf004'"));
  assert.ok(mainJs.includes("cadeado: '\\uf023'"));
});

// ---------- Item 2: tipo força categoria Pokémon ----------

test('tipo diferente de Todos força categoria Pokémon', () => {
  for (const categoria of ['todas', 'Trainer', 'Energy', 'Pokemon']) {
    const f = { categoria, tipo: 'todos' };
    aplicarMudancaTipoFiltro(f, 'Fire');
    assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'Fire' },
      `categoria ${categoria} -> Pokemon ao escolher tipo`);
  }
  // Trocar de um tipo p/ outro mantém Pokémon.
  const f = { categoria: 'Pokemon', tipo: 'Fire' };
  aplicarMudancaTipoFiltro(f, 'Water');
  assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'Water' });
});

test('tipo Todos não força categoria nenhuma', () => {
  for (const categoria of ['todas', 'Trainer', 'Energy', 'Pokemon']) {
    const f = { categoria, tipo: 'Fire' };
    aplicarMudancaTipoFiltro(f, 'todos');
    assert.deepEqual(f, { categoria, tipo: 'todos' },
      `categoria ${categoria} intacta ao voltar p/ Todos`);
  }
});

test('sem loop entre os dois filtros (regra espelhada)', () => {
  const f = { categoria: 'todas', tipo: 'todos' };
  aplicarMudancaTipoFiltro(f, 'Grass');
  assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'Grass' });
  // Categoria Treinador continua zerando o tipo (regra existente)…
  aplicarMudancaCategoriaFiltro(f, 'Trainer');
  assert.deepEqual(f, { categoria: 'Trainer', tipo: 'todos' });
  // …e escolher tipo de novo volta p/ Pokémon, sem oscilar:
  // repetir as mesmas escolhas é estável.
  aplicarMudancaTipoFiltro(f, 'Grass');
  aplicarMudancaTipoFiltro(f, 'Grass');
  assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'Grass' });
  aplicarMudancaCategoriaFiltro(f, 'Pokemon');
  assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'Grass' },
    'categoria Pokémon não mexe no tipo escolhido');
  // Grade coerente com o par (Pokémon + tipo): só Pokémon do tipo.
  const entradas = [
    { id: 'a', nome: 'A', possuidas: 1, noDeck: 0,
      card: { category: 'Pokemon', types: ['Grass'] } },
    { id: 'b', nome: 'B', possuidas: 1, noDeck: 0,
      card: { category: 'Pokemon', types: ['Fire'] } },
    { id: 'c', nome: 'C', possuidas: 1, noDeck: 0,
      card: { category: 'Trainer', types: [] } },
  ];
  assert.deepEqual(
    filtrarCartasEditor(entradas, { ...f }).map((c) => c.id), ['a']);
});

test('construtor, catálogo/rival e coleção e venda ligam o helper do tipo', () => {
  const telas = {
    colecao: mainJs.slice(mainJs.indexOf('function telaColecao()'),
      mainJs.indexOf('function telaEditorDeck()')),
    editor: mainJs.slice(mainJs.indexOf('function telaEditorDeck()'),
      mainJs.indexOf('\n// ---------- Batalha ----------')),
    catalogo: mainJs.slice(mainJs.indexOf('async function telaCatalogo()'),
      mainJs.indexOf('// ---------- Configurações')),
  };
  for (const [nome, tela] of Object.entries(telas)) {
    assert.ok(tela.includes("else if (chave === 'tipo')"), nome);
    assert.ok(tela.includes(
      'aplicarMudancaTipoFiltro(f, e.target.value)'), nome);
    // A regra espelhada continua ligada na mesma tela.
    assert.ok(tela.includes(
      'aplicarMudancaCategoriaFiltro(f, e.target.value)'), nome);
  }
  // Só essas três telas têm filtro categoria+tipo neste layout.
  assert.equal(
    (mainJs.match(/aplicarMudancaTipoFiltro\(f, e\.target\.value\)/g) || [])
      .length, 3);
  assert.equal((mainJs.match(/filtroCategoria/g) || []).length, 3);
});

// ---------- Versão e save ----------

test('versão v0.15.0 nas 6 línguas e no index; schema do save intacto', () => {
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    assert.equal(STRINGS[lingua].version, 'v0.16.7', lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.7<'));
  assert.equal(SCHEMA_VERSION, 5, 'save compatível com a v0.15.0');
});
