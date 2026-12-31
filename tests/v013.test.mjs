// v0.13 — barra de progresso + principais do arquétipo (núcleo vs
// ajuste, % do núcleo, deck-base), loja de avulsas na tela de
// pacotes, desejada (manual + automática) vs protegida e
// coleção/venda no layout da coleção do rival.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PRECOS_AVULSAS, precoAvulsa, elegivelVitrine, sortearVitrine,
  garantirVitrine, trocarVitrine, comprarAvulsa, partidaDisputada,
  desejadasDaCarreira, alternarDesejadaManual, idsCompetitivos,
  PESO_COMPETITIVA, PESO_DESEJADA,
} from '../jogo/js/core/loja.js';
import {
  cartasPrincipaisArquetipo, posseNucleoArquetipo, deckBaseDoNucleo,
  agruparPorArquetipo, posseListaCompetitiva,
} from '../jogo/js/core/competitivos.js';
import {
  collectionCount, normalizeCollection, excessCopies, sellValue,
  limiteCopiasDeck,
} from '../jogo/js/core/packs.js';
import { validateDeck } from '../jogo/js/core/decks.js';
import {
  createCareerFile, normalizarArquivoCarreira, SCHEMA_VERSION,
} from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = ler('../jogo/data/cartas.en.json');
const biblioteca = ler('../jogo/data/decks-competitivos.json').listas;
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
// RNG com semente (mulberry32) p/ simulação reproduzível.
const rngSemente = (semente) => () => {
  semente |= 0; semente = (semente + 0x6D2B79F5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const colecaoDe = (pares) => normalizeCollection(Object.fromEntries(
  pares.map(([id, n]) => [id, { normal: n, reverse: 0, foil: 0 }])));

// ---------- 1. Competitivos: principais, núcleo, deck-base ----------
test('principais: núcleo é maioria das listas, ajuste é minoria', () => {
  const listas = [
    { cartas: [{ id: 'a', quantidade: 4 }, { id: 'b', quantidade: 2 },
      { id: 'c', quantidade: 1 }] },
    { cartas: [{ id: 'a', quantidade: 4 }, { id: 'b', quantidade: 3 },
      { id: 'd', quantidade: 1 }] },
    { cartas: [{ id: 'a', quantidade: 3 }, { id: 'c', quantidade: 2 }] },
  ];
  const principais = cartasPrincipaisArquetipo(listas);
  const porId = Object.fromEntries(principais.map((p) => [p.id, p]));
  assert.equal(porId.a.nucleo, true); // 3/3
  assert.equal(porId.b.nucleo, true); // 2/3 maioria
  assert.equal(porId.c.nucleo, true); // 2/3 maioria
  assert.equal(porId.d.nucleo, false); // 1/3 ajuste
  assert.equal(porId.a.copiasRecomendadas, 4); // moda
  assert.equal(porId.b.copiasRecomendadas, 3); // empate -> maior
  assert.equal(porId.a.listasPresente, 3);
  assert.equal(porId.a.totalListas, 3);
  // Núcleo ordenado antes do ajuste.
  assert.equal(principais.at(-1).id, 'd');
  // Arquétipo de 1 lista: tudo núcleo.
  assert.ok(cartasPrincipaisArquetipo([listas[0]])
    .every((p) => p.nucleo));
});

test('principais reais: todo arquétipo tem núcleo e % do núcleo', () => {
  const grupos = agruparPorArquetipo(biblioteca);
  assert.equal(grupos.length, 26);
  for (const grupo of grupos) {
    const principais = cartasPrincipaisArquetipo(grupo.listas);
    assert.ok(principais.some((p) => p.nucleo), grupo.nome);
    const posse = posseNucleoArquetipo(grupo.listas,
      { cardsById: en, colecao: {} });
    // Coleção vazia: só Energia Básica do núcleo conta.
    const basicas = principais.filter((p) => p.nucleo &&
      p.id.startsWith('mee-'))
      .reduce((s, p) => s + p.copiasRecomendadas, 0);
    assert.equal(posse.possuidas, basicas, grupo.nome);
    assert.ok(posse.percentual >= 0 && posse.percentual <= 100);
  }
});

test('deck-base: só principais do núcleo que ele já tem, teto 60', () => {
  const grupo = agruparPorArquetipo(biblioteca)
    .find((g) => g.listas.length >= 3);
  const principais = cartasPrincipaisArquetipo(grupo.listas)
    .filter((p) => p.nucleo);
  // Ele tem metade de cada carta do núcleo (arredondando p/ cima).
  const colecao = colecaoDe(principais
    .filter((p) => !p.id.startsWith('mee-'))
    .map((p) => [p.id, Math.ceil(p.copiasRecomendadas / 2)]));
  const base = deckBaseDoNucleo(grupo.listas,
    { cardsById: en, colecao });
  const total = base.reduce((s, e) => s + e.quantidade, 0);
  assert.ok(total > 0 && total <= 60, `total ${total}`);
  for (const e of base) {
    const pr = principais.find((p) => p.id === e.id);
    assert.ok(pr, `${e.id} fora do núcleo`);
    if (!e.id.startsWith('mee-')) {
      assert.ok(e.quantidade <= collectionCount(colecao, e.id), e.id);
      assert.ok(e.quantidade <= pr.copiasRecomendadas, e.id);
    }
  }
  // Sem coleção: só Energias Básicas do núcleo, deck incompleto.
  const vazia = deckBaseDoNucleo(grupo.listas,
    { cardsById: en, colecao: {} });
  assert.ok(vazia.every((e) => e.id.startsWith('mee-')));
  assert.equal(validateDeck(vazia, { cardsById: en }).valido, false);
  // Coleção completa do núcleo: entra o núcleo inteiro (<=60).
  const completa = colecaoDe(principais
    .filter((p) => !p.id.startsWith('mee-'))
    .map((p) => [p.id, 99]));
  const cheia = deckBaseDoNucleo(grupo.listas,
    { cardsById: en, colecao: completa });
  assert.ok(cheia.reduce((s, e) => s + e.quantidade, 0) <= 60);
});

test('barra de progresso junto da % (lista, arquétipo, núcleo)', () => {
  assert.ok(mainJs.includes('function barraPosseHtml(percentual)'));
  assert.ok(css.includes('.barra-posse'));
  assert.ok(css.includes('.barra-posse-preenchimento'));
  // Cor conforme enche: matiz 0 (vermelho) -> 130 (verde).
  assert.ok(mainJs.includes('pct * 1.3'));
  const tela = mainJs.slice(mainJs.indexOf('async function telaCompetitivos'),
    mainJs.indexOf('function cartaTileHtml'));
  assert.ok(tela.includes('barraPosseHtml(posse.percentual)'));
  assert.ok(tela.includes('barraPosseHtml(grupo.melhorPosse)'));
  assert.ok(tela.includes('barraPosseHtml(possePorId.get(lista.id)'));
  assert.ok(tela.includes('barraPosseHtml(posseNucleo.percentual)'));
  assert.ok(tela.includes("tr('posseNucleo'"));
  assert.ok(tela.includes('cartasPrincipaisArquetipo(grupo.listas,')); // c15 c/ catálogo
  assert.ok(tela.includes('deckBaseDoNucleo(grupo.listas'));
  assert.ok(tela.includes("tr('montarDeckBase')"));
});

// ---------- 2. Loja de avulsas ----------
test('preços das avulsas por raridade (promo/ACE SPEC pela raridade)', () => {
  assert.deepEqual(PRECOS_AVULSAS, {
    common: 100, uncommon: 200, rare: 400, doubleRare: 800,
    ultraRare: 1500, illustrationRare: 1800,
    specialIllustrationRare: 3500, megaHyperRare: 6000,
  });
  const porRaridade = (rarity) => Object.values(en)
    .find((c) => c.rarity === rarity);
  assert.equal(precoAvulsa(porRaridade('Common')), 100);
  assert.equal(precoAvulsa(porRaridade('Uncommon')), 200);
  assert.equal(precoAvulsa(porRaridade('Rare')), 400);
  assert.equal(precoAvulsa(porRaridade('Double rare')), 800);
  assert.equal(precoAvulsa(porRaridade('Ultra Rare')), 1500);
  assert.equal(precoAvulsa(porRaridade('Illustration rare')), 1800);
  assert.equal(precoAvulsa(porRaridade('Special illustration rare')), 3500);
  assert.equal(precoAvulsa(porRaridade('Mega Hyper Rare')), 6000);
  assert.equal(precoAvulsa(porRaridade('Promo')), 400);
  assert.equal(precoAvulsa(porRaridade('ACE SPEC Rare')), 1500);
});

test('vitrine nunca sorteia carta no máximo nem Energia Básica', () => {
  const ace = Object.keys(en).find((id) =>
    en[id].rarity === 'ACE SPEC Rare');
  const comum = Object.keys(en).find((id) =>
    en[id].rarity === 'Common' && !id.startsWith('mee-'));
  const colecao = colecaoDe([[ace, 1], [comum, 4]]);
  assert.equal(elegivelVitrine(ace, { cardsById: en, colecao }), false);
  assert.equal(elegivelVitrine(comum, { cardsById: en, colecao }), false);
  assert.equal(elegivelVitrine('mee-001',
    { cardsById: en, colecao: {} }), false);
  // 1 cópia de ACE SPEC já é o máximo; 3 de comum ainda pode.
  assert.equal(elegivelVitrine(comum,
    { cardsById: en, colecao: colecaoDe([[comum, 3]]) }), true);
  const rng = rngSemente(42);
  for (let k = 0; k < 300; k++) {
    const vitrine = sortearVitrine({ cardsById: en, colecao,
      listasCompetitivas: biblioteca, rng });
    assert.equal(vitrine.length, 6);
    assert.equal(new Set(vitrine).size, 6, 'sem repetir na vitrine');
    for (const id of vitrine) {
      assert.ok(elegivelVitrine(id, { cardsById: en, colecao }), id);
      assert.notEqual(id, ace);
      assert.notEqual(id, comum);
    }
  }
});

test('simulação: prioridade competitiva/desejada é mensurável', () => {
  const competitivas = idsCompetitivos(biblioteca);
  const desejada = Object.keys(en).find((id) =>
    en[id].rarity === 'Rare' && !competitivas.has(id));
  const desejadas = new Set([desejada]);
  const rng = rngSemente(20261223);
  const SORTEIOS = 4000;
  let espacos = 0;
  let comp = 0;
  let des = 0;
  for (let k = 0; k < SORTEIOS; k++) {
    const vitrine = sortearVitrine({ cardsById: en, colecao: {},
      listasCompetitivas: biblioteca, desejadas, rng });
    for (const id of vitrine) {
      espacos++;
      if (competitivas.has(id)) comp++;
      if (id === desejada) des++;
    }
  }
  const fatiaCompVitrine = comp / espacos;
  const fatiaCompCatalogo = competitivas.size / Object.keys(en).length;
  // Competitivas aparecem muito acima da fatia delas no catálogo.
  assert.ok(fatiaCompVitrine > fatiaCompCatalogo * 2,
    `competitivas na vitrine ${(fatiaCompVitrine * 100).toFixed(1)}% ` +
    `vs catálogo ${(fatiaCompCatalogo * 100).toFixed(1)}%`);
  // 1 desejada entre ~3.463 cartas aparece em fração visível dos
  // sorteios (peso 25), não 1 em milhares.
  const fatiaDes = des / SORTEIOS;
  assert.ok(fatiaDes > 0.005,
    `desejada em ${(fatiaDes * 100).toFixed(2)}% dos sorteios`);
  assert.ok(PESO_COMPETITIVA > 1 && PESO_DESEJADA > PESO_COMPETITIVA);
  console.log(`vitrine: competitivas ${(fatiaCompVitrine * 100).toFixed(1)}% ` +
    `(catálogo ${(fatiaCompCatalogo * 100).toFixed(1)}%), ` +
    `desejada em ${(fatiaDes * 100).toFixed(2)}% dos sorteios`);
});

const dadosLoja = () => ({
  carreira: { moedas: 10000, rival: {
    inventario: {}, excedentes: {}, deck: [],
  } },
  colecao: {}, decksCarreira: [], desejadasManuais: [],
  vitrineAvulsas: null,
});

test('primeira vitrine sorteia ao abrir a loja e persiste no save', () => {
  const dados = dadosLoja();
  const primeira = garantirVitrine(dados,
    { cardsById: en, listasCompetitivas: biblioteca,
      rng: rngSemente(7) });
  assert.equal(primeira.sorteou, true);
  assert.equal(primeira.vitrine.length, 6);
  // Abrir/fechar de novo não troca.
  const segunda = garantirVitrine(dados,
    { cardsById: en, listasCompetitivas: biblioteca,
      rng: rngSemente(999) });
  assert.equal(segunda.sorteou, false);
  assert.deepEqual(segunda.vitrine, primeira.vitrine);
  // Persiste: migração do save mantém vitrine e desejadas.
  const migrado = normalizarArquivoCarreira({ versao: SCHEMA_VERSION,
    tipo: 'carreira', nome: 'Teste', carreira: { tipoInicial: 'grama', moedas: 5,
      rival: { tipo: 'fogo' } },
    colecao: {}, decksCarreira: [],
    desejadasManuais: ['sv05-001', 'sv05-001'],
    vitrineAvulsas: [...primeira.vitrine.slice(0, 5), null],
  });
  assert.deepEqual(migrado.vitrineAvulsas,
    [...primeira.vitrine.slice(0, 5), null]);
  assert.deepEqual(migrado.desejadasManuais, ['sv05-001']);
  assert.equal(migrado.versao, SCHEMA_VERSION);
});

test('comprar: debita, espaço fica vazio, rival ganha a mesma carta', () => {
  const dados = dadosLoja();
  garantirVitrine(dados, { cardsById: en,
    listasCompetitivas: biblioteca, rng: rngSemente(11) });
  const id = dados.vitrineAvulsas[0];
  const preco = precoAvulsa(en[id]);
  const r = comprarAvulsa(dados, 0, { cardsById: en });
  assert.deepEqual(r, { ok: true, id, preco });
  assert.equal(dados.carreira.moedas, 10000 - preco);
  assert.equal(collectionCount(dados.colecao, id), 1);
  assert.equal(dados.vitrineAvulsas[0], null, 'espaço comprado vazio');
  assert.equal(collectionCount(dados.carreira.rival.inventario, id), 1,
    'rival ganhou a mesma carta sem pagar');
  // Mesmo espaço de novo: nada muda.
  assert.equal(comprarAvulsa(dados, 0, { cardsById: en }).ok, false);
  // Sem moedas: nada muda.
  dados.carreira.moedas = 0;
  const antes = JSON.stringify(dados.vitrineAvulsas);
  assert.equal(comprarAvulsa(dados, 1, { cardsById: en }).ok, false);
  assert.equal(JSON.stringify(dados.vitrineAvulsas), antes);
  // Rival já com 4: a cópia dele vira excedente trocável.
  const dados2 = dadosLoja();
  garantirVitrine(dados2, { cardsById: en,
    listasCompetitivas: biblioteca, rng: rngSemente(11) });
  const id2 = dados2.vitrineAvulsas[0];
  dados2.carreira.rival.inventario = colecaoDe([[id2, 4]]);
  assert.equal(comprarAvulsa(dados2, 0, { cardsById: en }).ok, true);
  assert.equal(collectionCount(dados2.carreira.rival.excedentes, id2), 1);
});

test('troca só em partida disputada/concluída', () => {
  // Desistência imediata (preparação/primeiro turno): não troca.
  assert.equal(partidaDisputada(
    { fase: 'fim', motivoVitoria: 'desistencia', contagemTurnos: 0 }), false);
  assert.equal(partidaDisputada(
    { fase: 'fim', motivoVitoria: 'desistencia', contagemTurnos: 1 }), false);
  // Abrir e fechar sem terminar: não troca.
  assert.equal(partidaDisputada(
    { fase: 'jogando', contagemTurnos: 9 }), false);
  assert.equal(partidaDisputada(
    { fase: 'preparacao', contagemTurnos: 0 }), false);
  // Ganhando/perdendo/desistindo depois de andar: troca.
  assert.equal(partidaDisputada(
    { fase: 'fim', motivoVitoria: 'premios', contagemTurnos: 5 }), true);
  assert.equal(partidaDisputada(
    { fase: 'fim', motivoVitoria: 'desistencia', contagemTurnos: 2 }), true);
  // Vitrine nunca sorteada não nasce na troca (nasce na loja).
  const dados = dadosLoja();
  assert.equal(trocarVitrine(dados,
    { cardsById: en, listasCompetitivas: biblioteca }).trocou, false);
  assert.equal(dados.vitrineAvulsas, null);
  garantirVitrine(dados, { cardsById: en,
    listasCompetitivas: biblioteca, rng: rngSemente(3) });
  const antes = [...dados.vitrineAvulsas];
  const troca = trocarVitrine(dados, { cardsById: en,
    listasCompetitivas: biblioteca, rng: rngSemente(4) });
  assert.equal(troca.trocou, true);
  assert.notDeepEqual(troca.vitrine, antes);
  // Ligação na tela: fim de partida + IA vs IA até o fim.
  assert.ok(mainJs.includes('async function trocarVitrineAposPartida(alvo = batalha,'));
  assert.ok(mainJs.includes('partidaDisputada(alvo.state)'));
  assert.ok(mainJs.includes('alvo.vitrineTrocada = true'));
});

test('loja na tela de pacotes: só cartas e preços, sem regras', () => {
  const tela = mainJs.slice(mainJs.indexOf('function telaPacotes()'),
    mainJs.indexOf('// ---------- Rival'));
  assert.ok(tela.includes("tr('lojaAvulsasTitulo')"));
  assert.ok(tela.includes('garantirVitrine(dados'));
  assert.ok(tela.includes('data-comprar-avulsa'));
  assert.ok(tela.includes('precoAvulsa(catalogs.en[id])'));
  assert.ok(tela.includes('espaco-vazio'));
  // Nenhuma regra da vitrine escrita p/ o jogador na tela.
  for (const proibido of ['partida disputada', 'troca a cada',
      'prioriza', 'máximo de cópias', 'rival ganha']) {
    assert.ok(!tela.toLowerCase().includes(proibido), proibido);
  }
});

// ---------- 3. Desejadas vs protegida ----------
test('desejada manual + automática sem apagar uma à outra', () => {
  const faltante = Object.keys(en).find((id) =>
    en[id].category === 'Pokemon' && !id.startsWith('mee-'));
  const dados = {
    colecao: {},
    decksCarreira: [{ id: 'd1', nome: 'D',
      cartas: [{ id: faltante, quantidade: 4 }] }],
    desejadasManuais: [],
  };
  let d = desejadasDaCarreira(dados, { cardsById: en });
  assert.ok(d.automaticas.has(faltante), 'faltante vira desejada auto');
  assert.ok(d.todas.has(faltante));
  assert.ok(!d.manuais.has(faltante));
  // Marcar manual por cima e desmarcar: automática continua.
  dados.desejadasManuais = alternarDesejadaManual(
    dados.desejadasManuais, faltante);
  d = desejadasDaCarreira(dados, { cardsById: en });
  assert.ok(d.manuais.has(faltante) && d.automaticas.has(faltante));
  dados.desejadasManuais = alternarDesejadaManual(
    dados.desejadasManuais, faltante);
  d = desejadasDaCarreira(dados, { cardsById: en });
  assert.ok(!d.manuais.has(faltante) && d.todas.has(faltante),
    'desmarcar manual não apaga a automática');
  // Manual fora de deck persiste sozinha.
  dados.desejadasManuais = alternarDesejadaManual(
    dados.desejadasManuais, 'sv05-001');
  assert.ok(desejadasDaCarreira(dados, { cardsById: en })
    .todas.has('sv05-001'));
});

test('coração em catálogo/construtor/competitiva/coleção/loja/troca', () => {
  assert.ok(mainJs.includes('function coracaoHtml(id, desejadas)'));
  assert.ok(mainJs.includes("iconeHtml('coracao'"));
  assert.ok(!mainJs.includes('★'), 'estrela saiu (coração/cadeado)');
  const trechos = {
    catalogo: mainJs.slice(mainJs.indexOf('async function telaCatalogo'),
      mainJs.indexOf('// ---------- Configurações')),
    construtor: mainJs.slice(mainJs.indexOf('function telaEditorDeck'),
      mainJs.indexOf('const TEXTOS_TREINADOR')),
    competitiva: mainJs.slice(
      mainJs.indexOf('async function telaCompetitivos'),
      mainJs.indexOf('function cartaTileHtml')),
    colecao: mainJs.slice(mainJs.indexOf('function telaColecao'),
      mainJs.indexOf('function telaDecks')),
    loja: mainJs.slice(mainJs.indexOf('function telaPacotes()'),
      mainJs.indexOf('// ---------- Rival')),
    troca: mainJs.slice(mainJs.indexOf('function telaRival'),
      mainJs.indexOf('function mostrarModalConfirmarVenda')),
  };
  for (const [nome, trecho] of Object.entries(trechos)) {
    assert.ok(trecho.includes('iconesCartaHtml('), nome);
    assert.ok(trecho.includes('ligarCoracoes('), nome);
  }
  // Desejada destacada na loja e nos excedentes do rival.
  assert.ok(trechos.loja.includes(
    "desejadas.todas.has(id) ? 'carta-desejada'"));
  assert.ok(trechos.troca.includes(
    "desejadas.todas.has(x.id) ? 'carta-desejada'"));
  // Cadeado p/ protegida, coração p/ desejada: distintos.
  assert.ok(trechos.colecao.includes("iconeHtml('cadeado')"));
  assert.ok(css.includes('.botao-coracao.manual'));
  assert.ok(css.includes('.botao-coracao.automatica'));
});

// ---------- 4. Coleção e venda no layout do rival ----------
test('coleção: layout catálogo sem coluna direita, funções intactas', () => {
  const colecao = mainJs.slice(mainJs.indexOf('function telaColecao'),
    mainJs.indexOf('function telaDecks'));
  // Mesmo layout da coleção do rival (grade + filtros/formato).
  assert.ok(colecao.includes('class="catalogo"'));
  assert.ok(colecao.includes('construtor-filtros'));
  assert.ok(colecao.includes('data-formato-colecao="padrao"'));
  assert.ok(colecao.includes('data-formato-colecao="expandido"'));
  assert.ok(colecao.includes('filtrarCartasEditor(todas'));
  assert.ok(!colecao.includes('editor-painel'), 'sem coluna direita');
  // Quantidades/variantes, valor, protegida/desejada, vender.
  assert.ok(colecao.includes("tr('copiasQuantidade'"));
  assert.ok(colecao.includes("tr('valorDeVenda'"));
  assert.ok(colecao.includes('data-vender='));
  assert.ok(colecao.includes('data-favoritar='));
  assert.ok(colecao.includes("iconeHtml('cadeado')"));
  assert.ok(colecao.includes('id="vender-repetidas"'));
  assert.ok(colecao.includes('mostrarModalConfirmarVenda'));
  assert.ok(colecao.includes('excessCopies(dados.colecao'));
  assert.ok(colecao.includes('limiteCopiasDeck(catalogs.en[ex.id])'));
  assert.ok(!colecao.includes('confirm('));
});

test('excedentes: ACE SPEC guarda 1, favorito/deck protegidos', () => {
  const ace = Object.keys(en).find((id) =>
    en[id].rarity === 'ACE SPEC Rare');
  const comum = Object.keys(en).find((id) =>
    en[id].rarity === 'Common' && !id.startsWith('mee-'));
  assert.equal(limiteCopiasDeck(en[ace]), 1);
  const colecao = normalizeCollection({
    [ace]: { normal: 3 }, [comum]: { normal: 7, favorito: true },
  });
  const excessos = excessCopies(colecao, [], en);
  assert.deepEqual(excessos,
    [{ id: ace, variante: 'normal', quantidade: 2 }]);
  assert.ok(sellValue(en[comum]) > 0);
});

// ---------- Save / versão / línguas ----------
test('save atual normaliza campos, schema v5', () => {
  const antigo = normalizarArquivoCarreira({ versao: SCHEMA_VERSION,
    tipo: 'carreira', nome: 'Guinsilva',
    carreira: { tipoInicial: 'grama', moedas: 1234,
      rival: { tipo: 'fogo', inventario: {}, excedentes: {} } },
    colecao: { 'sv05-001': { normal: 2 } }, decksCarreira: [],
  });
  assert.equal(antigo.versao, 5);
  assert.deepEqual(antigo.desejadasManuais, []);
  assert.equal(antigo.vitrineAvulsas, null);
  assert.equal(collectionCount(antigo.colecao, 'sv05-001'), 2);
  assert.equal(antigo.carreira.moedas, 1234);
});

test('v0.13: textos novos nas 6 línguas, mesmo nº de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
    assert.equal(Object.keys(STRINGS[lingua]).length, n, lingua);
    for (const chave of ['cartasPrincipais', 'nucleoArquetipo',
        'ajusteArquetipo', 'posseNucleo', 'montarDeckBase',
        'lojaAvulsasTitulo', 'desejadaMarcar', 'soDesejadas',
        'soProtegidas']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
    assert.match(STRINGS[lingua].posseNucleo, /\{n\} ?%/, lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('v0.17.3'));
});

// ---------- Bug Onix me01-070: moeda → condição especial ----------
// Guinsilva: Ligação, moeda cara, oponente não ficou paralisado.
// Auditoria: 63 ataques moeda→condição (51 moedaCondicao + variantes)
// conferidos contra o texto; motor aplica cara/não aplica coroa em
// todos. Causa do silêncio: imunidade/prevenção bloqueava sem log —
// agora registra logCondicaoPrevenida nas 6 línguas.
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  retreat, endTurn, isBasicPokemon,
} from '../jogo/js/core/battle.js';
const efeitos = ler('../jogo/data/efeitos.json');
const decksIniciais = ler('../jogo/data/decks-iniciais.json');
function cenarioMoedaCondicao(seed = 1) {
  const state = createBattle({
    deckA: expandDeck(decksIniciais.grama.cartas),
    deckB: expandDeck(decksIniciais.fogo.cartas),
    cards: en, effects: efeitos, seed, nomes: ['A', 'B'], iaB: true,
  });
  setupChooseActive(state, 0,
    state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id)));
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  const defensor = state.jogadores[1].ativo;
  defensor.dano = -500; // não nocauteia no dano principal
  defensor.condicoes = {};
  defensor.efeitos = [];
  defensor.ferramenta = null;
  defensor.energias = [{ id: 'mee-002', tipo: 'Fire' },
    { id: 'mee-002', tipo: 'Fire' }];
  return state;
}
function prepararAtacante(state, id) {
  const atacante = state.jogadores[0].ativo;
  atacante.id = id;
  atacante.dano = 0;
  atacante.condicoes = {};
  atacante.efeitos = [];
  atacante.ferramenta = null;
  atacante.pilha = [];
  const tipos = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
    'Fighting', 'Darkness', 'Metal'];
  const ids = ['mee-001', 'mee-002', 'mee-003', 'mee-004', 'mee-005',
    'mee-006', 'mee-007', 'mee-008'];
  atacante.energias = tipos.flatMap((tipo, k) => [
    { id: ids[k], tipo }, { id: ids[k], tipo }]);
  state.jogadores[0].ia = true; // escolhas automáticas na auditoria
  return atacante;
}

test('Onix me01-070 Ligação: cara paralisa, coroa não (sementes reais)', () => {
  // Semente 1: cara. Semente 3: coroa (conferido no motor).
  let state = cenarioMoedaCondicao(1);
  prepararAtacante(state, 'me01-070');
  assert.equal(attack(state, 0, 0).ok, true);
  assert.ok(state.log.some((e) => e.chave === 'logMoedaCara'));
  assert.equal(state.jogadores[1].ativo.condicoes.paralisado, true);
  assert.ok(state.log.some((e) => e.chave === 'logCondicao' &&
    e.params.condicao === 'paralisado'));
  // Paralisado não ataca nem recua no turno dele; limpa no fim dele.
  assert.equal(state.jogadorAtual, 1);
  assert.equal(attack(state, 1, 0).ok, false);
  assert.equal(retreat(state, 1, 0).ok, false);
  assert.equal(endTurn(state, 1).ok, true);
  assert.equal(state.jogadores[1].ativo.condicoes.paralisado, undefined);

  state = cenarioMoedaCondicao(3);
  prepararAtacante(state, 'me01-070');
  assert.equal(attack(state, 0, 0).ok, true);
  assert.ok(state.log.some((e) => e.chave === 'logMoedaCoroa'));
  assert.deepEqual(state.jogadores[1].ativo.condicoes, {});
});

test('auditoria moeda→condição: todos os padrões, cara aplica/coroa não', () => {
  const esperado = (acao, cara) => {
    switch (acao.tipo) {
      case 'moedaCondicao':
      case 'moedaCondicaoDescartarEnergiaDefensor':
      case 'moedasDanoCondicaoSeMinimo':
        return cara ? [acao.condicao] : [];
      case 'moedaCondicoesOponente':
        return cara ? acao.condicoes : [];
      case 'moedaCondicoesOuCondicao':
        return cara ? acao.caras : acao.coroas;
      case 'moedaEscolherCondicao':
        return cara ? ['paralisado'] : []; // escolha automática da IA
      case 'moedasEnergiaDefensorEscolherCondicao':
        // IA escolhe a melhor que o Defensor não tem: confuso.
        return cara ? ['confuso'] : [];
      case 'moedasDanoSeAmbasCoroaCondicao':
        return cara ? [] : [acao.condicao];
      default: return null;
    }
  };
  let total = 0;
  for (const [id, efeito] of Object.entries(efeitos)) {
    if (!efeito || typeof efeito !== 'object') continue;
    for (const [idx, atk] of Object.entries(efeito.ataques || {})) {
      for (const acao of atk.acoes || []) {
        if (esperado(acao, true) === null) continue;
        total++;
        for (const cara of [true, false]) {
          const state = cenarioMoedaCondicao(7);
          prepararAtacante(state, id);
          const defensor = state.jogadores[1].ativo;
          state._forcarMoeda = cara ? 'cara' : 'coroa';
          state._forcarMoedaRestantes = 24;
          const r = attack(state, 0, Number(idx));
          assert.equal(r.ok, true, `${id} ataque ${idx} ${acao.tipo}`);
          for (const condicao of esperado(acao, cara)) {
            // Queimado aplicado no ataque passa pelo checkup do
            // fim do turno: com a moeda forçada cara, ele se
            // recupera no mesmo checkup (v0.16.1: checkup usa o
            // moeda() central e respeita a moeda forçada).
            const recuperouNoCheckup = condicao === 'queimado' &&
              state.log.some((e) =>
                e.chave === 'logRecuperouQueimadura');
            assert.ok(defensor.condicoes[condicao] === true ||
              recuperouNoCheckup,
              `${id} ${acao.tipo} cara=${cara} deveria aplicar ${condicao}`);
          }
          if (!esperado(acao, cara).length) {
            assert.deepEqual(defensor.condicoes, {},
              `${id} ${acao.tipo} cara=${cara} não deveria aplicar nada`);
          }
        }
      }
    }
  }
  assert.equal(total, 63); // 51 moedaCondicao + 12 variantes
});

test('condição prevenida por imunidade registra no log (sem silêncio)', () => {
  const state = cenarioMoedaCondicao(1);
  prepararAtacante(state, 'me01-070');
  // Festival Grounds: Pokémon com Energia não é afetado.
  state.estadio = 'sv06-149';
  const r = attack(state, 0, 0);
  assert.equal(r.ok, true);
  assert.ok(state.log.some((e) => e.chave === 'logMoedaCara'));
  assert.deepEqual(state.jogadores[1].ativo.condicoes, {});
  assert.ok(state.log.some((e) => e.chave === 'logCondicaoPrevenida' &&
    e.params.condicao === 'paralisado'));
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].logCondicaoPrevenida, lingua);
  }
});
