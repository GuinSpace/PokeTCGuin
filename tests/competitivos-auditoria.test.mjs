// Auditoria do núcleo de Decks Competitivos (equipe, 2026-12-28):
// só lógica/dados de competitivos.js — import/export de decklist,
// faltantes/%/núcleo/deck-base, biblioteca guardada e atualização
// online com dados malformados sem derrubar nem trocar carta em
// silêncio. Visual/grade fora (discussão segurada por Guinsilva).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  importarDecklistTexto, exportarDecklistTexto, resolverCarta,
  indiceCatalogo, avaliarListaCompetitiva, posseListaCompetitiva,
  cartasPrincipaisArquetipo, posseNucleoArquetipo, deckBaseDoNucleo,
  agruparPorArquetipo, deduplicarListasCompetitivas,
  mesclarListasCompetitivas, normalizarListaCompetitiva,
  cartasDeDecklistLimitless, listaDeStandingLimitless,
  buscarListasLimitless,
} from '../jogo/js/core/competitivos.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) =>
  [l, ler(`../jogo/data/cartas.${l}.json`)]));
const en = catalogos.en;
const biblioteca = ler('../jogo/data/decks-competitivos.json').listas;
const normCartas = (cs) => Object.fromEntries(
  cs.map((c) => [c.id, c.quantidade]));

test('round-trip: catálogo inteiro e 50 listas nas 6 línguas', () => {
  // Inclui Mew 30TH B/G/R (número em letra), que exportava e não
  // reimportava.
  const todas = Object.keys(en).map((id) => ({ id, quantidade: 1 }));
  const volta = importarDecklistTexto(
    exportarDecklistTexto(todas, catalogos), catalogos);
  assert.deepEqual(volta.naoResolvidas, []);
  assert.deepEqual(normCartas(volta.cartas), normCartas(todas));
  for (const lingua of LINGUAS) {
    for (const lista of biblioteca) {
      const r = importarDecklistTexto(
        exportarDecklistTexto(lista.cartas, catalogos, { lingua }),
        catalogos);
      assert.deepEqual(r.naoResolvidas, [], `${lingua} ${lista.id}`);
      assert.deepEqual(normCartas(r.cartas), normCartas(lista.cartas),
        `${lingua} ${lista.id}`);
    }
  }
});

test('exportar: Energia na seção certa em qualquer língua; desconhecida não some', () => {
  for (const lingua of LINGUAS) {
    const texto = exportarDecklistTexto(
      [{ id: 'mee-001', quantidade: 4 }], catalogos, { lingua });
    assert.match(texto, /^(Energy|Energia|Energía|Énergie|Energie): 4$/m,
      `${lingua}: ${texto}`);
    assert.doesNotMatch(texto, /Trainer: 4/, lingua);
  }
  const texto = exportarDecklistTexto([
    { id: 'mee-999', quantidade: 4 },
    { id: 'energia-basica-fogo', quantidade: 4 },
    null, { id: 'sv06-095', quantidade: NaN },
    { id: 'sv06-112', quantidade: -2 },
    { id: 'sv06-128', quantidade: 2 },
    { id: 'sv06-128', quantidade: 2 },
  ], catalogos);
  assert.match(texto, /4 mee-999/); // relatada ao reimportar
  assert.match(texto, /4 Fire Energy SVE 2/); // apelido vira carta real
  assert.match(texto, /4 Dreepy TWM 128/); // duplicatas somam
  assert.doesNotMatch(texto, /NaN|-2/);
  const volta = importarDecklistTexto(texto, catalogos);
  assert.equal(volta.naoResolvidas.length, 1);
  assert.match(volta.naoResolvidas[0].texto, /mee-999/);
});

test('parser: formatos comuns e cabeçalho não engole carta', () => {
  const casos = [
    '4 Dragapult ex TWM 130', '4 Dragapult ex twm 130',
    '4x Dragapult ex TWM 130', '4xDragapult ex TWM 130',
    'x4 Dragapult ex TWM 130', '- 4 Dragapult ex TWM 130',
    'Dragapult ex TWM 130 x4',
  ];
  for (const linha of casos) {
    const r = importarDecklistTexto(linha, catalogos);
    assert.deepEqual(r.cartas, [{ id: 'sv06-130', quantidade: 4 }], linha);
    assert.deepEqual(r.naoResolvidas, [], linha);
  }
  // "Energy Switch"/"Pokémon Center Lady" começam com palavra de
  // seção, mas são cartas: não somem como cabeçalho.
  const r = importarDecklistTexto([
    'Pokémon: 12', 'Trainer Cards (34)', 'Energy: 14', 'Total: 60',
    'Energy Switch x4', 'Pokémon Center Lady x2',
  ].join('\n'), catalogos);
  assert.equal(r.naoResolvidas.length, 0, JSON.stringify(r));
  assert.equal(r.totalDeclarado, 6);
  assert.equal(r.cartas.reduce((s, c) => s + c.quantidade, 0), 6);
});

test('parser: quantidade 0/absurda é relatada, não vira carta', () => {
  const r = importarDecklistTexto([
    '0 Dragapult ex TWM 130',
    '999999999999999999999 Dragapult ex TWM 130',
    '4 Dreepy TWM 128',
  ].join('\n'), catalogos);
  assert.deepEqual(r.cartas, [{ id: 'sv06-128', quantidade: 4 }]);
  assert.equal(r.naoResolvidas.length, 2);
  assert.ok(Number.isFinite(r.totalDeclarado));
  assert.deepEqual(importarDecklistTexto(123, catalogos).cartas, []);
  assert.deepEqual(importarDecklistTexto(null, catalogos).cartas, []);
});

test('resolver: nome e código contraditórios não trocam a carta', () => {
  const indice = indiceCatalogo(catalogos);
  // Nome exato de outra carta + código+número de outra: relatado.
  assert.equal(resolverCarta(
    { nome: 'Grass Energy', codigo: 'SVE', numero: '2' }, indice), null);
  assert.equal(resolverCarta(
    { nome: 'Pikachu', codigo: 'TWM', numero: '130' }, indice), null);
  // Pokémon com código de outra coleção não resolve por
  // nome+número coincidente da coleção errada.
  assert.equal(resolverCarta(
    { nome: 'Dragapult ex', codigo: 'XXX', numero: '130' }, indice), null);
  assert.equal(resolverCarta(
    { nome: 'Dragapult ex', codigo: 'MEG', numero: '130' }, indice), null);
  // Sem código, nome+número segue; Treinador reimpresso segue;
  // typo no nome com código+número certos segue resolvendo.
  assert.equal(resolverCarta(
    { nome: 'Dragapult ex', numero: '130' }, indice).id, 'sv06-130');
  assert.equal(resolverCarta(
    { nome: 'Pokégear 3.0', codigo: 'SVI', numero: '186' }, indice).id,
  'sv10.5b-084');
  assert.equal(resolverCarta(
    { nome: 'Dragaput ex', codigo: 'TWM', numero: '130' }, indice).id,
  'sv06-130');
  assert.equal(resolverCarta({ nome: 'Dreepy' }, null), null);
  assert.equal(resolverCarta(null, indice), null);
});

test('catálogo malformado não derruba importação', () => {
  const r = importarDecklistTexto('4 Dreepy TWM 128',
    { en: { x: null, y: 'lixo', 'sv06-128': en['sv06-128'] } });
  assert.deepEqual(r.cartas, [{ id: 'sv06-128', quantidade: 4 }]);
  const r2 = importarDecklistTexto('4 Dreepy TWM 128', 'lixo');
  assert.equal(r2.cartas.length, 0);
  assert.equal(r2.naoResolvidas.length, 1);
  // Cache do índice invalida quando uma língua entra depois.
  const parcial = { en };
  const antes = indiceCatalogo(parcial);
  parcial['pt-BR'] = catalogos['pt-BR'];
  const depois = indiceCatalogo(parcial);
  assert.notEqual(depois, antes);
  assert.ok(depois.porNome.size > antes.porNome.size);
  assert.equal(indiceCatalogo(parcial), depois); // cache reaproveitado
});

test('avaliar: aguardando/malformada não é jogável, sem lançar', () => {
  const boa = biblioteca[0];
  assert.equal(avaliarListaCompetitiva(boa,
    { cardsById: en }).jogavel, true);
  const aguardando = { ...boa, naoResolvidas: ['4 Foo XXX 1'],
    aguardando: true };
  const a = avaliarListaCompetitiva(aguardando, { cardsById: en });
  assert.equal(a.valido, true);
  assert.equal(a.jogavel, false);
  assert.equal(a.aguardando, true);
  for (const lixo of [null, 'abc', { cartas: 'abc' },
    { cartas: [null] }, { cartas: [{ id: 'sv06-128', quantidade: 1e308 }] }]) {
    const v = avaliarListaCompetitiva(lixo, { cardsById: en });
    assert.equal(v.jogavel, false, JSON.stringify(lixo));
  }
  // Entrada inválida junto de 60 válidas reprova a lista.
  const comLixo = { ...boa, cartas: [...boa.cartas, null] };
  assert.equal(avaliarListaCompetitiva(comLixo,
    { cardsById: en }).jogavel, false);
});

test('posse: mee desconhecida falta; coleção/quantidade malformadas saneadas', () => {
  assert.deepEqual(posseListaCompetitiva(
    [{ id: 'mee-999', quantidade: 10 }], { cardsById: en, colecao: {} }),
  { possuidas: 0, necessarias: 10, faltam: 10, percentual: 0 });
  assert.deepEqual(posseListaCompetitiva(
    [{ id: 'mee-001', quantidade: 10 }], { cardsById: en, colecao: {} }),
  { possuidas: 10, necessarias: 10, faltam: 0, percentual: 100 });
  const p = posseListaCompetitiva(
    [{ id: 'sv06-095', quantidade: 1e308 },
      { id: 'sv06-112', quantidade: 1e308 }],
    { cardsById: en, colecao: 'abc' });
  assert.ok(Number.isFinite(p.necessarias));
  assert.ok(Number.isFinite(p.percentual));
  assert.equal(posseListaCompetitiva('abc', { cardsById: en }).percentual, 0);
});

test('principais/núcleo: lista malformada não dilui frequência', () => {
  const principais = cartasPrincipaisArquetipo([
    { cartas: [{ id: 'sv06-095', quantidade: 4 }] },
    { cartas: 'x' }, { cartas: [null] }, null, 'lixo',
  ]);
  assert.equal(principais.length, 1);
  assert.equal(principais[0].totalListas, 1);
  assert.equal(principais[0].nucleo, true);
  assert.deepEqual(cartasPrincipaisArquetipo({ a: 1 }), []);
  const gigante = cartasPrincipaisArquetipo([
    { cartas: [{ id: 'a', quantidade: 1e308 }] },
    { cartas: [{ id: 'a', quantidade: 1e308 }] },
  ]);
  assert.ok(Number.isFinite(gigante[0].copiasRecomendadas));
  assert.ok(Number.isFinite(gigante[0].copiasMedia));
  const posse = posseNucleoArquetipo('lixo', { cardsById: en });
  assert.equal(posse.percentual, 0);
});

test('deck-base: desconhecida fora; ACE SPEC pela regra multilíngue', () => {
  assert.deepEqual(deckBaseDoNucleo(
    [{ cartas: [{ id: 'zzz-999', quantidade: 4 },
      { id: 'mee-999', quantidade: 10 }] }],
    { cardsById: en, colecao: { 'zzz-999': 4 } }), []);
  // Catálogo em espanhol: raridade "Rara AS TÁCTICO" também é
  // ACE SPEC (1 no total), igual à validação de deck.
  const es = catalogos.es;
  const aces = Object.values(es)
    .filter((c) => /AS TÁCTICO/i.test(c.rarity || '')).slice(0, 2);
  assert.equal(aces.length, 2);
  const base = deckBaseDoNucleo(
    [{ cartas: aces.map((c) => ({ id: c.id, quantidade: 1 })) }],
    { cardsById: es,
      colecao: Object.fromEntries(aces.map((c) => [c.id, 1])) });
  assert.equal(base.reduce((s, e) => s + e.quantidade, 0), 1);
});

test('agrupar/dedup/mesclar: arquivo guardado malformado saneado', () => {
  assert.deepEqual(agruparPorArquetipo('abc'), []);
  assert.equal(agruparPorArquetipo([null, { arquetipo: 'X' }]).length, 1);
  assert.deepEqual(deduplicarListasCompetitivas('abc'), []);
  assert.deepEqual(mesclarListasCompetitivas([], { a: 1 }),
    { listas: [], adicionadas: [], atualizadas: [] });
  const limpa = normalizarListaCompetitiva({
    arquetipo: { x: 1 }, jogador: ['Ana'], torneio: null,
    data: 20261228, colocacao: '3',
    cartas: [{ id: 'sv06-128', quantidade: 2 },
      { id: 'sv06-128', quantidade: 2 }, null,
      { id: 'mee-001', quantidade: 56 }],
    naoResolvidas: [{ texto: 'Nome x4' }, 42, null],
    fonteUrl: { url: 'x' },
  });
  assert.equal(limpa.arquetipo, 'Outro');
  assert.equal(limpa.jogador, '—');
  assert.equal(limpa.colocacao, 3);
  assert.deepEqual(normCartas(limpa.cartas),
    { 'sv06-128': 4, 'mee-001': 56 });
  assert.deepEqual(limpa.naoResolvidas, ['Nome x4', '42']);
  assert.equal(limpa.aguardando, true);
  assert.ok(limpa.id.startsWith('lim-'));
  assert.equal(limpa.fonteUrl, undefined);
  // Biblioteca real normalizada continua 50, sem duplicar.
  assert.equal(deduplicarListasCompetitivas(biblioteca).length, 50);
  const mescla = mesclarListasCompetitivas(biblioteca, biblioteca);
  assert.equal(mescla.adicionadas.length, 0);
  assert.equal(mescla.listas.length, 50);
  for (const lista of mescla.listas) {
    assert.equal(typeof lista.id, 'string');
    assert.equal(lista.aguardando, false, lista.id);
  }
});

test('Limitless: count/item malformado relatado, nunca silencioso', () => {
  const r = cartasDeDecklistLimitless([
    { count: 0, name: 'Dreepy', set: 'TWM', number: 128 },
    { count: -4, name: 'Drakloak', set: 'TWM', number: 129 },
    { count: 2.5, name: 'Dragapult ex', set: 'TWM', number: 130 },
    { count: Infinity, name: 'Grass Energy', set: 'SVE', number: 1 },
    { count: '4', name: 'Dreepy', set: 'TWM', number: 128 },
    '4 Drakloak TWM 129', null, 42,
  ], catalogos);
  assert.deepEqual(normCartas(r.cartas),
    { 'sv06-128': 4, 'sv06-129': 4 });
  assert.equal(r.naoResolvidas.length, 6, JSON.stringify(r));
  assert.deepEqual(cartasDeDecklistLimitless(42, catalogos),
    { cartas: [], naoResolvidas: ['42'] });
  const secao = cartasDeDecklistLimitless(
    { pokemon: 'lixo' }, catalogos);
  assert.equal(secao.naoResolvidas.length, 1);
  // Standing com negativo não fecha 60 nem sai de aguardando.
  const lista = listaDeStandingLimitless(
    { name: { x: 1 }, date: '2026-01-01' },
    { name: { y: 2 }, placing: { z: 3 }, deck: { name: { w: 4 } },
      decklist: [
        { count: 64, name: 'Dreepy', set: 'TWM', number: 128 },
        { count: -4, name: 'Drakloak', set: 'TWM', number: 129 },
      ] }, catalogos);
  assert.equal(lista.aguardando, true);
  assert.equal(lista.jogador, '—');
  assert.equal(lista.arquetipo, 'Outro');
  assert.equal(lista.colocacao, null);
});

test('buscar: limites saneados, id escapado, erro não engolido', async () => {
  const caminhos = [];
  const fetchFn = async (caminho) => {
    caminhos.push(caminho);
    if (!caminho.includes('standings')) {
      return [{ id: 'a/b c', name: 'T', date: '2026-01-01',
        players: null }];
    }
    return [
      { placing: 1, name: 'Ana', decklist: '60 Grass Energy' },
      { placing: 2, name: 'Beto', decklist: '60 Fire Energy' },
    ];
  };
  const r = await buscarListasLimitless(fetchFn, catalogos,
    { limiteTorneios: NaN, maxTorneios: NaN, top: -1 });
  assert.match(caminhos[0], /limit=50/);
  assert.equal(caminhos[1], '/api/tournaments/a%2Fb%20c/standings');
  assert.equal(r.listas.length, 1); // top -1 vira 1, não "todos menos um"
  // Standings com decklist vazia + outro torneio com erro: falha.
  await assert.rejects(buscarListasLimitless(async (caminho) => {
    if (!caminho.includes('standings')) {
      return [
        { id: '1', name: 'T1', date: '2026-01-02', players: 200 },
        { id: '2', name: 'T2', date: '2026-01-01', players: 200 },
      ];
    }
    if (caminho.includes('/1/')) {
      return [{ placing: 1, name: 'Ana', decklist: [] }];
    }
    throw new Error('HTTP 500');
  }, catalogos), /HTTP 500/);
});
