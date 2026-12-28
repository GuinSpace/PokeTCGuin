// v0.12.1 — auditoria da v0.12 antes do teste no Windows:
// 1) biblioteca competitiva re-resolvida com o catálogo completo
//    (19/50 listas tinham carta substituída por outra de mesmo
//    nome, resolvida antes de SFA/PRE/BLK/WHT entrarem);
// 2) resolver não substitui Pokémon pelo nome quando código+número
//    foram informados e não casam;
// 3) parser aceita código começando com dígito (30C/30TH/30THC) —
//    exportar -> importar fecha nas 50 listas;
// 4) pacote guardado de coleção fora da loja (30th-c) ganha tile
//    só com Abrir na tela de pacotes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  importarDecklistTexto, exportarDecklistTexto, resolverCarta,
  indiceCatalogo, avaliarListaCompetitiva, cartasDeDecklistLimitless,
} from '../jogo/js/core/competitivos.js';
import { temArtePacote, isPackSet } from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) => [
  l, ler(`../jogo/data/cartas.${l}.json`),
]));
const biblioteca = ler('../jogo/data/decks-competitivos.json');
const bruto = ler('../tools/decks-competitivos-brutos.json');
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');

test('biblioteca = re-resolução das listas brutas com o catálogo atual', () => {
  const chave = (l) => `${l.torneio}|${l.jogador}|${l.colocacao}`;
  const brutos = new Map(bruto.listas.map((e) => [chave(e), e]));
  assert.equal(biblioteca.listas.length, 50);
  for (const lista of biblioteca.listas) {
    const e = brutos.get(chave(lista));
    assert.ok(e, chave(lista));
    const r = cartasDeDecklistLimitless(e.decklist, catalogos);
    const norm = (cs) => Object.fromEntries(
      cs.map((c) => [c.id, c.quantidade]));
    assert.deepEqual(norm(lista.cartas), norm(r.cartas),
      `${lista.arquetipo} ${lista.jogador}`);
    assert.deepEqual(lista.naoResolvidas, []);
    assert.equal(lista.aguardando, false);
  }
});

test('biblioteca: nenhuma carta da Coleção Clássica; Genesect ex é o BLK', () => {
  for (const lista of biblioteca.listas) {
    for (const c of lista.cartas) {
      assert.notEqual(catalogos.en[c.id].setId, '30th-c',
        `${lista.arquetipo} ${c.id}`);
    }
    assert.equal(avaliarListaCompetitiva(lista,
      { cardsById: catalogos.en }).jogavel, true, lista.id);
  }
  const excadrill = biblioteca.listas.filter(
    (l) => l.arquetipo === 'Mega Excadrill');
  assert.equal(excadrill.length, 3);
  for (const lista of excadrill) {
    assert.equal(lista.cartas.find(
      (c) => c.id === 'sv10.5b-067')?.quantidade, 2, lista.jogador);
  }
  // A única promo das 50 listas é o Pecharunt SVP 149 (2 cópias),
  // agora resolvido na carta certa em vez do Pecharunt de outra
  // coleção — obter promo na Carreira é decisão em aberto.
  const promos = biblioteca.listas.flatMap((l) => l.cartas
    .filter((c) => ['svp', 'mep'].includes(catalogos.en[c.id].setId))
    .map((c) => ({ lista: l.arquetipo, ...c })));
  assert.deepEqual(promos,
    [{ lista: 'Dragapult Blaziken', id: 'svp-149', quantidade: 2 }]);
});

test('resolver: código+número sem casamento não substitui Pokémon pelo nome', () => {
  const indice = indiceCatalogo(catalogos);
  // Coleção fora do catálogo / número errado: relatado, não trocado
  // por outra carta da mesma espécie.
  assert.equal(resolverCarta(
    { nome: 'Genesect', codigo: 'XYZ', numero: '999' }, indice), null);
  assert.equal(resolverCarta(
    { nome: 'Dragapult ex', codigo: 'XYZ', numero: '999' }, indice),
  null);
  // Treinador pelo nome continua resolvendo a reimpressão.
  assert.equal(resolverCarta(
    { nome: 'Pokégear 3.0', codigo: 'SVI', numero: '186' }, indice).id,
  'sv10.5b-084');
  assert.equal(resolverCarta(
    { nome: 'Energy Retrieval', codigo: 'SVI', numero: '171' },
    indice).id, 'me04-108');
  // Só o nome digitado (sem código+número) segue resolvendo.
  assert.ok(resolverCarta({ nome: 'Genesect' }, indice)?.id);
  // Código+número exatos das especiais e da promo.
  assert.equal(resolverCarta(
    { nome: 'Genesect', codigo: 'SFA', numero: '40' }, indice).id,
  'sv06.5-040');
  assert.equal(resolverCarta(
    { nome: 'Pecharunt', codigo: 'SVP', numero: '149' }, indice).id,
  'svp-149');
});

test('parser: 30C/30TH/30THC e sufixos EX/VMAX não viram código', () => {
  const casos = [
    ['1 Mew ex 30C 66', '30th-066'],
    ['1 Mew ex 30TH 66', '30th-066'],
    ['2 Genesect EX 30THC 4', '30th-c-004'],
    ['2 Genesect EX 4', '30th-c-004'],
    ['4 Pokégear 3.0 SVI 186', 'sv10.5b-084'],
    ['2 Pecharunt SVP 149', 'svp-149'],
  ];
  for (const [linha, id] of casos) {
    const r = importarDecklistTexto(linha, catalogos);
    assert.deepEqual(r.naoResolvidas, [], linha);
    assert.equal(r.cartas[0]?.id, id, linha);
  }
});

test('exportar -> importar fecha nas 50 listas da biblioteca', () => {
  const norm = (cs) => Object.fromEntries(
    cs.map((c) => [c.id, c.quantidade]));
  for (const lista of biblioteca.listas) {
    const texto = exportarDecklistTexto(lista.cartas, catalogos);
    const volta = importarDecklistTexto(texto, catalogos);
    assert.deepEqual(volta.naoResolvidas, [],
      `${lista.arquetipo} ${lista.jogador}`);
    assert.deepEqual(norm(volta.cartas), norm(lista.cartas),
      `${lista.arquetipo} ${lista.jogador}`);
  }
});

test('pacote guardado fora da loja: tile só com Abrir, sem arte quebrada', () => {
  assert.equal(isPackSet('30th-c'), false);
  assert.equal(temArtePacote('30th-c'), true);
  assert.equal(temArtePacote('svp'), false);
  assert.equal(temArtePacote('mep'), false);
  assert.match(mainJs, /colecoesDaTela/);
  assert.match(mainJs, /!isPackSet\(col\.id\) &&\s*\n?\s*guardadosDe\(col\.id\) > 0/);
  assert.match(mainJs, /temArtePacote\(col\.id\)/);
});

test('revanche de competitivo preserva tipo e competitivoId', () => {
  assert.match(mainJs,
    /entrada\.tipo === 'rival' \|\| entrada\.tipo === 'competitivo'/);
  assert.match(mainJs, /competitivoId: entrada\.competitivoId/);
});

test('versão v0.12.3 nas 6 línguas', () => {
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.0', lingua);
  }
});
