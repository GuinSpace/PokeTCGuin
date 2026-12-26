// v0.12 (núcleo, sem interface — desenho da biblioteca em pausa
// aguardando aprovação): parser importar/exportar decklist,
// biblioteca competitiva offline íntegra, atualização Limitless
// (conversão + mescla sem duplicar, com fetch simulado) e o
// conserto do Night Stretcher achado na simulação IA vs IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  importarDecklistTexto, exportarDecklistTexto, resolverCarta,
  indiceCatalogo, avaliarListaCompetitiva, agruparPorArquetipo,
  cartasDeDecklistLimitless, listaDeStandingLimitless,
  mesclarListasCompetitivas, buscarListasLimitless,
} from '../jogo/js/core/competitivos.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { cartaCombina } from '../jogo/js/core/battle.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) =>
  [l, ler(`../jogo/data/cartas.${l}.json`)]));
const biblioteca = ler('../jogo/data/decks-competitivos.json');
const efeitos = ler('../jogo/data/efeitos.json');
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const platformJs = readFileSync(
  new URL('../jogo/js/platform.js', import.meta.url), 'utf8');
const shellCpp = readFileSync(
  new URL('../shell/Jogo.cpp', import.meta.url), 'utf8');

test('biblioteca: 50 listas reais, 26 arquétipos, fontes completas', () => {
  assert.equal(biblioteca.listas.length, 50);
  const grupos = agruparPorArquetipo(biblioteca.listas);
  assert.equal(grupos.length, 26);
  for (const lista of biblioteca.listas) {
    assert.ok(lista.jogador && lista.torneio && lista.data &&
      lista.colocacao >= 1 && lista.colocacao <= 16, lista.id);
    assert.ok(lista.data >= '2026-11-20' && lista.data <= '2026-12-21');
    const total = lista.cartas.reduce((s, c) => s + c.quantidade, 0) +
      lista.naoResolvidas.reduce(
        (s, l) => s + (parseInt(l, 10) || 0), 0);
    assert.equal(total, 60, `${lista.arquetipo} ${lista.jogador}`);
    for (const c of lista.cartas) {
      assert.equal(typeof c.id, 'string');
      assert.ok(catalogos.en[c.id], c.id);
    }
  }
});

test('biblioteca: 50/50 jogáveis (v0.12 importou SFA/PRE/BLK/WHT)', () => {
  const jogaveis = biblioteca.listas.filter((l) =>
    avaliarListaCompetitiva(l,
      { cardsById: catalogos.en, semSuporte: () => false }).jogavel);
  assert.equal(jogaveis.length, 50);
  assert.equal(new Set(jogaveis.map((l) => l.arquetipo)).size, 26);
  assert.equal(biblioteca.listas.filter((l) => l.aguardando).length, 0);
  for (const l of biblioteca.listas) {
    assert.deepEqual(l.naoResolvidas, [], l.id);
  }
});

test('parser: código+número, nome, energia e linha inválida relatada', () => {
  const texto = [
    'Pokémon: 5',
    '4 Dragapult ex TWM 130',
    '1 Carta Que Nao Existe XYZ 999',
    'Trainer: 4',
    '4 Ultra Ball MEG 131',
    'Energy: 7',
    '7 Basic Grass Energy SVE 1',
  ].join('\n');
  const r = importarDecklistTexto(texto, catalogos);
  assert.equal(r.totalDeclarado, 16);
  assert.equal(r.naoResolvidas.length, 1);
  assert.match(r.naoResolvidas[0].texto, /Carta Que Nao Existe/);
  const porId = Object.fromEntries(
    r.cartas.map((c) => [c.id, c.quantidade]));
  assert.equal(porId['sv06-130'], 4);
  assert.equal(porId['mee-001'], 7);
});

test('parser: nome em português resolve p/ o mesmo ID', () => {
  const nomePt = catalogos['pt-BR']['sv06-130'].name;
  const r = importarDecklistTexto(`2 ${nomePt} 130`, catalogos);
  assert.deepEqual(r.cartas, [{ id: 'sv06-130', quantidade: 2 }]);
});

test('exportar -> importar: ida e volta preserva as cartas', () => {
  const lista = biblioteca.listas.find((l) => !l.aguardando);
  const texto = exportarDecklistTexto(lista.cartas, catalogos);
  assert.match(texto, /Pokémon: \d+/);
  const volta = importarDecklistTexto(texto, catalogos);
  assert.equal(volta.naoResolvidas.length, 0, texto);
  const norm = (cs) => Object.fromEntries(
    cs.map((c) => [c.id, c.quantidade]));
  assert.deepEqual(norm(volta.cartas), norm(lista.cartas));
});

test('resolverCarta: código fora do catálogo sem reimpressão = null', () => {
  const indice = indiceCatalogo(catalogos);
  assert.equal(resolverCarta(
    { nome: 'Hilda', codigo: 'WHT', numero: '84' }, indice).id,
    'sv10.5w-084');
  assert.equal(resolverCarta(
    { nome: 'Carta Que Nao Existe', codigo: 'XYZ', numero: '999' },
    indice), null);
  assert.equal(resolverCarta(
    { nome: 'Dragapult ex', codigo: 'TWM', numero: '130' },
    indice).id, 'sv06-130');
});

test('Limitless: standing vira lista; mescla não duplica', () => {
  const torneio = { name: 'Regional Teste', date: '2026-12-20' };
  const standing = {
    name: 'Jogadora', placing: 1,
    deck: { name: 'Dragapult' },
    decklist: {
      pokemon: [{ count: 4, set: 'TWM', number: '130',
        name: 'Dragapult ex' }],
      trainer: [], energy: [{ count: 56, set: 'SVE', number: '1',
        name: 'Basic Grass Energy' }],
    },
  };
  const lista = listaDeStandingLimitless(torneio, standing, catalogos);
  assert.equal(lista.arquetipo, 'Dragapult');
  assert.equal(lista.aguardando, false);
  const uma = mesclarListasCompetitivas([], [lista]);
  assert.equal(uma.adicionadas.length, 1);
  const duas = mesclarListasCompetitivas(uma.listas, [lista]);
  assert.equal(duas.adicionadas.length, 0);
  assert.equal(duas.listas.length, 1);
});

test('Limitless: carta fora do catálogo marca aguardando', () => {
  const { cartas, naoResolvidas } = cartasDeDecklistLimitless({
    pokemon: [{ count: 4, set: 'XYZ', number: '999',
      name: 'Carta Que Nao Existe' }],
  }, catalogos);
  assert.equal(cartas.length, 0);
  assert.deepEqual(naoResolvidas, ['4 Carta Que Nao Existe XYZ 999']);
});

test('atualização com fetch simulado: torneios -> listas', async () => {
  const fetchFn = async (caminho) => {
    if (caminho.startsWith('/api/tournaments?')) {
      return [
        { id: 'a', name: 'Grande', date: '2026-12-21', players: 500 },
        { id: 'b', name: 'Pequeno', date: '2026-12-22', players: 20 },
      ];
    }
    assert.equal(caminho, '/api/tournaments/a/standings');
    return [{
      name: 'Jogador', placing: 2, deck: { name: 'Basic Box' },
      decklist: { pokemon: [], trainer: [], energy: [
        { count: 60, set: 'SVE', number: '2',
          name: 'Basic Fire Energy' }] },
    }];
  };
  const { listas, torneios } =
    await buscarListasLimitless(fetchFn, catalogos);
  assert.deepEqual(torneios, ['Grande']);
  assert.equal(listas.length, 1);
  assert.equal(listas[0].jogador, 'Jogador');
});

test('atualização offline: erro sobe e biblioteca não é tocada', async () => {
  await assert.rejects(
    buscarListasLimitless(async () => { throw new Error('sem rede'); },
      catalogos),
    /sem rede/);
});

test('plataforma/shell: save das listas e proxy restrito ao Limitless', () => {
  assert.match(platformJs, /loadCompetitiveLists/);
  assert.match(platformJs, /storeCompetitiveLists/);
  assert.match(platformJs, /fetchLimitless/);
  assert.match(shellCpp, /\/api\/competitivos/);
  assert.match(shellCpp, /decks-competitivos\.json/);
  assert.match(shellCpp, /play\.limitlesstcg\.com/);
  assert.match(shellCpp, /\/api\/tournaments/);
  // Carregamento mescla embutidas + baixadas do save/.
  assert.match(mainJs, /loadCompetitiveLists\(platform\)/);
  assert.match(mainJs, /atualizarListasCompetitivas/);
});

test('strings v0.12 nas 6 línguas', () => {
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.5', lingua);
    assert.ok(STRINGS[lingua].atualizarListas, lingua);
    assert.ok(STRINGS[lingua].atualizacaoFalhou, lingua);
    assert.ok(STRINGS[lingua].decksCompetitivos, lingua);
  }
});

test('Night Stretcher: só Pokémon ou Energia Básica (sem loop)', () => {
  for (const id of ['me01-173', 'me02.5-196', 'sv08-251']) {
    assert.deepEqual(
      efeitos[id].treinador.acoes[0].filtro,
      { pokemonOuEnergiaBasica: true }, id);
  }
  const state = { cards: catalogos.en, effects: efeitos, markers: {} };
  const filtro = { pokemonOuEnergiaBasica: true };
  assert.equal(cartaCombina(state, 'me02.5-196', filtro), false);
  assert.equal(cartaCombina(state, 'mee-001', filtro), true);
  assert.equal(cartaCombina(state, 'sv06-130', filtro), true);
});
