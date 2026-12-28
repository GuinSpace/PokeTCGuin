// Auditoria economia/persistência (2026-12-28): loja.js, packs.js,
// save.js. Reproduções dirigidas + fuzz com seeds dos invariantes:
// moedas nunca negativas/NaN/Infinity nem duplicadas, compra/venda
// só com saldo/carta, pacote sem hit vazando p/ slot comum/incomum/
// reverse (coleção sem incomum, ex. 30th), save parcial/overflow
// não derruba nem apaga a carreira, import/export sem perda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  comprarAvulsa, normalizarVitrine, sortearVitrine, precoAvulsa,
  alternarDesejadaManual,
} from '../jogo/js/core/loja.js';
import {
  openPack, packPool, rarityKey, sellFromCollection, excessCopies,
  addToCollection, normalizeCollection, collectionCount,
  rivalReceivePack, sellValue, isPackSet,
} from '../jogo/js/core/packs.js';
import {
  createCareerFile, normalizarArquivoCarreira, normalizarPerfil,
  validateCareerFile, applyBattleReward, careerSummary,
  SCHEMA_VERSION,
} from '../jogo/js/core/save.js';

const en = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const colecoes = JSON.parse(readFileSync(
  new URL('../jogo/data/colecoes.json', import.meta.url), 'utf8'));

// RNG determinístico (mulberry32) p/ fuzz reproduzível.
function rngSeed(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const comum = Object.keys(en).find((id) => en[id].rarity === 'Common');
const HIT = ['doubleRare', 'ultraRare', 'illustrationRare',
  'specialIllustrationRare', 'megaHyperRare'];

// ---------- Pacotes: slot nunca recebe raridade de hit ----------
test('openPack 30th: 5 foil, Pikachu garantido, sem incomum', () => {
  const rng = rngSeed(12345);
  for (let i = 0; i < 500; i++) {
    const pack = openPack({ cardsById: en, setId: '30th', rng });
    assert.equal(pack.length, 5);
    assert.ok(pack.every((x) => x.variante === 'foil'));
    assert.equal(pack.filter((x) => x.slot === 'pikachu').length, 1);
    assert.equal(en[pack.find((x) => x.slot === 'pikachu').id].rarity,
      'Pikachu Rare');
    for (const item of pack) {
      assert.ok(['30th', '30th-c'].includes(en[item.id].setId), item.id);
      if (item.slot === 'comum') assert.equal(rarityKey(en[item.id]), 'common');
      if (item.slot === 'raro') {
        assert.ok(['rare', 'doubleRare'].includes(rarityKey(en[item.id])));
      }
    }
  }
});

test('openPack fuzz: toda coleção com pacote, invariantes de slot', () => {
  const rng = rngSeed(777);
  let pacotes = 0;
  for (const col of colecoes.filter((c) => isPackSet(c.id))) {
    for (let i = 0; i < 60; i++) {
      const pack = openPack({ cardsById: en, setId: col.id, rng });
      pacotes++;
      assert.equal(pack.length, col.id === '30th' ? 5 : 10, col.id);
      const porSlot = {};
      for (const item of pack) {
        porSlot[item.slot] = (porSlot[item.slot] || 0) + 1;
        assert.ok(['30th', '30th-c'].includes(en[item.id].setId) ||
          en[item.id].setId === col.id, item.id);
        assert.ok(!item.id.startsWith('mee-'), item.id);
        const rar = rarityKey(en[item.id]);
        if (item.slot === 'comum') assert.equal(rar, 'common', item.id);
        if (item.slot === 'incomum') assert.equal(rar, 'uncommon', item.id);
        if (item.slot === 'raro' && col.id !== '30th') {
          assert.ok(['rare', 'doubleRare', 'ultraRare'].includes(rar),
            `${col.id} raro ${rar}`);
        }
      }
      assert.deepEqual(porSlot, col.id === '30th'
        ? { comum: 2, hit: 1, raro: 1, pikachu: 1 }
        : { comum: 4, incomum: 3, reverse: 2, raro: 1 }, col.id);
    }
  }
  assert.ok(pacotes >= 900, `${pacotes} pacotes`);
});

test('openPack coleção sintética sem raridades: 10 cartas, sem hit comum', () => {
  // Só rara + SIR: comum/incomum/reverse caem na rara, nunca na SIR
  // fora do slot de upgrade.
  const cards = {};
  for (let i = 0; i < 8; i++) {
    cards[`x-00${i}`] = { id: `x-00${i}`, setId: 'x', rarity: 'Rare' };
  }
  cards['x-100'] = { id: 'x-100', setId: 'x',
    rarity: 'Special Illustration Rare' };
  const rng = rngSeed(9);
  for (let i = 0; i < 300; i++) {
    const pack = openPack({ cardsById: cards, setId: 'x', rng });
    assert.equal(pack.length, 10);
    for (const item of pack) {
      if (item.slot !== 'reverse' || item.variante !== 'foil') {
        assert.notEqual(item.id, 'x-100',
          `SIR fora do upgrade: ${item.slot}/${item.variante}`);
      }
    }
  }
  assert.deepEqual(openPack({ cardsById: cards, setId: 'nada', rng }), []);
});

// ---------- Loja de avulsas ----------
function dadosLoja(moedas) {
  return {
    carreira: { moedas, rival: { inventario: {}, excedentes: {} } },
    colecao: {},
    vitrineAvulsas: [comum, null, null, null, null, null],
  };
}
test('comprarAvulsa: NaN/Infinity/sem carreira não compra de graça', () => {
  for (const moedas of [NaN, Infinity, -Infinity, -500, 0,
    precoAvulsa(en[comum]) - 1, '1000', null, undefined]) {
    const dados = dadosLoja(moedas);
    const r = comprarAvulsa(dados, 0, { cardsById: en });
    assert.equal(r.ok, false, `moedas=${moedas}`);
    assert.deepEqual(dados.colecao, {}, `moedas=${moedas}`);
    assert.equal(dados.vitrineAvulsas[0], comum);
    assert.deepEqual(dados.carreira.rival.inventario, {});
  }
  // Sem objeto carreira: recusa, não lança.
  assert.equal(comprarAvulsa(
    { colecao: {}, vitrineAvulsas: [comum] }, 0,
    { cardsById: en }).ok, false);
  // Saldo exato compra 1, debita 1 vez, rival ganha 1.
  const dados = dadosLoja(precoAvulsa(en[comum]));
  const r = comprarAvulsa(dados, 0, { cardsById: en });
  assert.equal(r.ok, true);
  assert.equal(dados.carreira.moedas, 0);
  assert.equal(collectionCount(dados.colecao, comum), 1);
  assert.equal(collectionCount(dados.carreira.rival.inventario, comum), 1);
  // Segunda compra no mesmo espaço: vazio, sem debitar de novo.
  assert.equal(comprarAvulsa(dados, 0, { cardsById: en }).ok, false);
  assert.equal(dados.carreira.moedas, 0);
});

test('vitrine salva com repetida normaliza p/ espaços distintos', () => {
  assert.deepEqual(
    normalizarVitrine([comum, comum, comum, null, null, null]),
    [comum, null, null, null, null, null]);
  assert.deepEqual(alternarDesejadaManual([], undefined), []);
  assert.deepEqual(alternarDesejadaManual([], ''), []);
});

test('sortearVitrine fuzz: 6 distintas, elegíveis, sem Energia Básica', () => {
  const rng = rngSeed(31);
  const ids = Object.keys(en);
  for (let rodada = 0; rodada < 60; rodada++) {
    const colecao = {};
    for (let i = 0; i < 200; i++) {
      colecao[ids[Math.floor(rng() * ids.length)]] =
        { normal: Math.floor(rng() * 7) };
    }
    const vitrine = sortearVitrine({ cardsById: en, colecao, rng });
    assert.equal(vitrine.length, 6);
    const presentes = vitrine.filter(Boolean);
    assert.equal(new Set(presentes).size, presentes.length);
    for (const id of presentes) {
      assert.ok(collectionCount(colecao, id) < 4, id);
      assert.ok(!id.startsWith('mee-'), id);
    }
  }
});

// ---------- Venda / excedentes ----------
test('venda: favorita (cadeado), Energia Básica e id fora do catálogo não vendem', () => {
  const favorita = { [comum]: { normal: 3, favorito: true } };
  const r1 = sellFromCollection(favorita,
    { id: comum, quantidade: 1, cardsById: en });
  assert.equal(r1.vendidas, 0);
  assert.equal(r1.moedas, 0);
  assert.equal(collectionCount(r1.colecao, comum), 3);

  const r2 = sellFromCollection({ 'mee-001': { normal: 5 } },
    { id: 'mee-001', quantidade: 5, cardsById: en });
  assert.equal(r2.vendidas, 0);
  assert.equal(r2.moedas, 0);

  const r3 = sellFromCollection({ 'fake-999': { normal: 9 } },
    { id: 'fake-999', quantidade: 9, cardsById: en });
  assert.equal(r3.vendidas, 0);
  assert.equal(r3.moedas, 0);
  assert.deepEqual(excessCopies(
    { 'fake-999': { normal: 9 }, [comum]: { normal: 9 } }, [], en),
    [{ id: comum, variante: 'normal', quantidade: 5 }]);
});

test('venda fuzz: conservação, proteção de deck e preço por variante', () => {
  const rng = rngSeed(2026);
  const ids = Object.keys(en).filter((id) => !id.startsWith('mee-'));
  for (let rodada = 0; rodada < 400; rodada++) {
    const id = ids[Math.floor(rng() * ids.length)];
    const entrada = {
      normal: Math.floor(rng() * 8),
      reverse: Math.floor(rng() * 4),
      foil: Math.floor(rng() * 4),
      favorito: rng() < 0.25,
    };
    const variante = ['normal', 'reverse', 'foil'][Math.floor(rng() * 3)];
    const protegidoAte = Math.floor(rng() * 8);
    const pedido = Math.floor(rng() * 12);
    const antes = entrada.normal + entrada.reverse + entrada.foil;
    const r = sellFromCollection({ [id]: entrada },
      { id, variante, quantidade: pedido, cardsById: en, protegidoAte });
    const depois = collectionCount(r.colecao, id);
    assert.equal(antes - depois, r.vendidas);
    assert.equal(r.moedas, r.vendidas * sellValue(en[id], variante));
    assert.ok(Number.isInteger(r.moedas) && r.moedas >= 0);
    if (entrada.favorito) assert.equal(r.vendidas, 0);
    if (r.vendidas > 0) assert.ok(depois >= Math.min(protegidoAte, antes));
    assert.ok(r.vendidas <= entrada[variante]);
  }
});

// ---------- Coleção: overflow / conservação ----------
test('coleção overflow: contagens limitadas, JSON sem virar null', () => {
  const norm = normalizeCollection(
    { [comum]: { normal: 1e308, reverse: 1e308, foil: Infinity } });
  for (const v of ['normal', 'reverse', 'foil']) {
    assert.ok(Number.isFinite(norm[comum][v]), v);
    assert.ok(norm[comum][v] <= Number.MAX_SAFE_INTEGER, v);
  }
  assert.ok(Number.isFinite(collectionCount(norm, comum)));
  const venda = sellFromCollection(norm,
    { id: comum, quantidade: 1e308, cardsById: en });
  assert.ok(Number.isFinite(venda.moedas));
  assert.equal(JSON.parse(JSON.stringify({ m: venda.moedas })).m,
    venda.moedas);
  const add = addToCollection(norm,
    [{ id: comum, variante: 'normal', quantidade: 1e308 }]);
  assert.ok(Number.isFinite(collectionCount(add.colecao, comum)));
});

test('rivalReceivePack fuzz: conservação e teto de 4 no inventário', () => {
  const rng = rngSeed(55);
  const ids = Object.keys(en).slice(0, 300);
  for (let rodada = 0; rodada < 200; rodada++) {
    const itens = Array.from({ length: 10 }, () => ({
      id: ids[Math.floor(rng() * ids.length)],
      variante: ['normal', 'reverse', 'foil'][Math.floor(rng() * 3)],
      quantidade: 1 + Math.floor(rng() * 3),
    }));
    const r = rivalReceivePack({ inventario: {}, excedentes: {} }, itens);
    const recebido = itens.reduce((s, i) => s + i.quantidade, 0);
    let guardado = 0;
    for (const id of new Set(itens.map((i) => i.id))) {
      assert.ok(collectionCount(r.inventario, id) <= 4, id);
      guardado += collectionCount(r.inventario, id) +
        collectionCount(r.excedentes, id);
    }
    assert.equal(guardado, recebido);
    const descartadas = r.descartadas.reduce((s, d) => s + d.quantidade, 0);
    const excedentes = Object.keys(r.excedentes).reduce(
      (s, id) => s + collectionCount(r.excedentes, id), 0);
    assert.equal(descartadas, excedentes);
  }
});

// ---------- Recompensa de batalha ----------
function carreiraBase(moedas = 1000) {
  return {
    nome: 'X', colecao: {},
    carreira: {
      moedas, pacotes: [],
      rival: { pacotesCredito: 0,
        estatisticas: { vitorias: 0, derrotas: 0 } },
      estatisticas: { vitorias: 0, derrotas: 0 },
    },
  };
}
test('applyBattleReward: recompensa/saldo malformados não negativam nem NaN', () => {
  const casos = [
    { moedasIniciais: 1000, pronta: { moedas: -5000, pacotes: -2 } },
    { moedasIniciais: NaN, pronta: null },
    { moedasIniciais: Infinity, pronta: null },
    { moedasIniciais: -100, pronta: null },
    { moedasIniciais: 1000, pronta: { moedas: 100.5, pacotes: 2.5,
      colecoesPacotes: ['me06', 'me06', 'me06'] } },
    { moedasIniciais: 1000, pronta: { moedas: NaN, pacotes: NaN } },
    { moedasIniciais: '1000', pronta: null },
  ];
  for (const { moedasIniciais, pronta } of casos) {
    const dados = carreiraBase(moedasIniciais);
    dados.carreira.rival.pacotesCredito = '2';
    const r = applyBattleReward(dados, {
      vitoria: true, colecaoPacotes: 'me06', recompensaPronta: pronta,
    });
    const c = dados.carreira;
    assert.ok(Number.isInteger(c.moedas) && c.moedas >= 0,
      `moedas=${c.moedas}`);
    assert.ok(Number.isInteger(r.moedas) && r.moedas >= 0);
    assert.ok(Number.isInteger(c.rival.pacotesCredito) &&
      c.rival.pacotesCredito >= 0, `credito=${c.rival.pacotesCredito}`);
    const pacotesDados = c.pacotes.reduce((s, p) => s + p.quantidade, 0);
    assert.equal(pacotesDados, r.pacotes);
    assert.equal(c.rival.pacotesCredito, r.pacotes);
    for (const p of c.pacotes) {
      assert.equal(typeof p.colecao, 'string');
      assert.ok(p.colecao.length > 0);
      assert.ok(Number.isInteger(p.quantidade) && p.quantidade > 0);
    }
    // Persistível: JSON não transforma saldo em null.
    assert.equal(JSON.parse(JSON.stringify(c)).moedas, c.moedas);
  }
  // Sem coleção de pacote resolvível: nenhum pacote fantasma
  // (entrada sem colecao some no save e o jogador perde o pacote).
  const dados = carreiraBase();
  const r = applyBattleReward(dados, { vitoria: true });
  assert.equal(r.pacotes, 0);
  assert.deepEqual(dados.carreira.pacotes, []);
  assert.equal(dados.carreira.rival.pacotesCredito, 0);
  assert.equal(dados.carreira.moedas, 1400);
});

// ---------- Save: overflow, parcial, roundtrip ----------
function carreiraValida() {
  return createCareerFile({
    nome: 'Guinsilva', nomeRival: 'Azul', tipo: 'fogo',
    starterDecks: {
      fogo: { nome: 'Fogo', cartas: [{ id: comum, quantidade: 4 }] },
      agua: { nome: 'Água', cartas: [{ id: comum, quantidade: 4 }] },
    },
    colecaoPacotes: 'me06',
  });
}
test('normalizar save overflow: teto seguro, decremento de pacote funciona', () => {
  const raw = JSON.parse(JSON.stringify(carreiraValida()));
  raw.carreira.moedas = 1e308;
  raw.carreira.pacotes = [{ colecao: 'me06', quantidade: 1e21,
    origem: 'compra' }];
  raw.colecao = { [comum]: { normal: 1e308 } };
  raw.carreira.rival.pacotesCredito = 1e21;
  const dados = normalizarArquivoCarreira(raw);
  assert.ok(dados);
  assert.ok(dados.carreira.moedas <= Number.MAX_SAFE_INTEGER);
  assert.ok(dados.carreira.pacotes[0].quantidade <=
    Number.MAX_SAFE_INTEGER);
  assert.ok(dados.carreira.rival.pacotesCredito <=
    Number.MAX_SAFE_INTEGER);
  // Abrir 1 pacote decrementa de verdade (1e21 - 1 === 1e21 antes).
  assert.equal(dados.carreira.pacotes[0].quantidade - 1,
    dados.carreira.pacotes[0].quantidade - 1);
  assert.notEqual(dados.carreira.pacotes[0].quantidade - 1,
    dados.carreira.pacotes[0].quantidade);
  assert.deepEqual(validateCareerFile(dados), []);
  assert.ok(Number.isFinite(careerSummary(dados, 'x.json').pacotes));
  // Export -> import sem perda.
  const volta = normalizarArquivoCarreira(
    JSON.parse(JSON.stringify(dados)));
  assert.deepEqual(volta, dados);
});

test('normalizarPerfil parcial: listas/objetos malformados saneados', () => {
  const perfil = normalizarPerfil({
    versao: SCHEMA_VERSION, tipo: 'perfil', configuracoes: [],
    decksLivres: [null, 'x', { nome: 'ok', cartas: [] }],
    cartasPersonalizadas: [null, { id: 'c1' }],
    efeitosPersonalizados: [1, 2],
  });
  assert.deepEqual(perfil.decksLivres, [{ nome: 'ok', cartas: [] }]);
  assert.deepEqual(perfil.cartasPersonalizadas, [{ id: 'c1' }]);
  assert.deepEqual(perfil.efeitosPersonalizados, {});
});

test('fuzz mutação parcial do save: nunca lança, saldo sempre são', () => {
  const rng = rngSeed(4242);
  const lixo = [null, undefined, NaN, Infinity, -1e308, 1e308, 'x', '',
    [], [null], {}, { normal: 'x' }, 2.5, -3, true];
  const caminhos = [
    ['carreira', 'moedas'], ['carreira', 'pacotes'],
    ['carreira', 'estatisticas'], ['colecao'],
    ['carreira', 'rival', 'inventario'],
    ['carreira', 'rival', 'pacotesCredito'],
    ['decksCarreira'], ['historicoBatalhas'], ['vitrineAvulsas'],
    ['desejadasManuais'], ['carreira', 'medalhas'],
  ];
  for (let rodada = 0; rodada < 500; rodada++) {
    const raw = JSON.parse(JSON.stringify(carreiraValida()));
    const caminho = caminhos[Math.floor(rng() * caminhos.length)];
    let alvo = raw;
    for (const chave of caminho.slice(0, -1)) alvo = alvo[chave];
    alvo[caminho[caminho.length - 1]] =
      lixo[Math.floor(rng() * lixo.length)];
    let dados;
    assert.doesNotThrow(() => {
      dados = normalizarArquivoCarreira(raw);
    }, caminho.join('.'));
    if (dados) {
      assert.ok(Number.isInteger(dados.carreira.moedas) &&
        dados.carreira.moedas >= 0 &&
        dados.carreira.moedas <= Number.MAX_SAFE_INTEGER);
      for (const p of dados.carreira.pacotes) {
        assert.ok(Number.isInteger(p.quantidade) && p.quantidade > 0);
      }
      // O que normalizou sobrevive a export/import igual.
      assert.deepEqual(
        normalizarArquivoCarreira(JSON.parse(JSON.stringify(dados))),
        dados);
    }
  }
});

test('main/shell: guardas da loja e prune de backup', () => {
  const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
  // Saldo NaN/Infinity nao compra pacote (NaN < preco e falso).
  assert.equal(main.split('!Number.isFinite(c.moedas)').length - 1, 2);
  // Pacote guardado abre antes de decrementar; vazio nao consome.
  const abrir = main.slice(main.indexOf('const abrirGuardado'));
  assert.ok(abrir.indexOf('openPack') < abrir.indexOf('entrada.quantidade -= 1'));
  assert.ok(abrir.includes('if (!itens.length) return false;'));
  // Estadio ja jogado no turno apaga na mao (excecao Ange Floette).
  assert.ok(main.includes('eu.estadioJogadoContagem === state.contagemTurnos'));
  const cpp = readFileSync(new URL('../shell/Jogo.cpp', import.meta.url), 'utf8');
  assert.ok(!cpp.includes('std::stoi(numero)'));
  assert.ok(cpp.includes('nome != L"backup-1.json"'));
});
