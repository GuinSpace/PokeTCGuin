// v0.11.7 — textos do Livre/IA vs IA, borda de "Outras Batalhas",
// recompensa do Rival +25%, select do deck das batalhas e filtro de
// formato só Padrão/Expandido (catálogo nasce em Padrão).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION, createCareerFile, applyBattleReward,
  registrarHistoricoBatalha } from '../jogo/js/core/save.js';
import {
  RECOMPENSAS_DIFICULDADE, recompensaEspecialista,
  recompensaRivalFaixa, BONUS_MOEDAS_RIVAL,
} from '../jogo/js/core/especialista.js';
import {
  decksJogaveisCarreira, trocarDeckDasBatalhas, deckJogavelCarreira,
} from '../jogo/js/core/decks.js';
import {
  normalizarFiltroFormato, matchesFormatFilter, tiposPresentes,
} from '../jogo/js/core/format.js';
import { filtrarCartasEditor } from '../jogo/js/core/deckbuilder.js';
import {
  excessCopies, limiteCopiasDeck, sellFromCollection,
} from '../jogo/js/core/packs.js';

const cartas = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const decksIniciais = JSON.parse(readFileSync(
  new URL('../jogo/data/decks-iniciais.json', import.meta.url), 'utf8'));
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(
  new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(
  new URL('../jogo/index.html', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const telaBatalhar = mainJs.slice(mainJs.indexOf('function telaBatalhaIA'),
  mainJs.indexOf('// ---------- Histórico'));

// ---------- Itens 1 e 2: textos exatos, parágrafos fora ----------
test('item 1: Modo Livre com o texto exato pedido, sem o parágrafo', () => {
  assert.equal(t('pt-BR', 'semRecompensa'),
    'Modo de treino. Sem recompensas no final da partida e permitido ' +
    'usar decks com cartas que você ainda não tem.');
  // Parágrafo antigo removido da tela e do dicionário (6 línguas).
  assert.ok(!telaBatalhar.includes("tr('livreDesc')"));
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].livreDesc, undefined, lingua);
    assert.ok(STRINGS[lingua].semRecompensa, lingua);
  }
  const valoresPt = Object.values(STRINGS['pt-BR']).join('\n');
  assert.ok(!valoresPt.includes('Escolha o deck de cada lado'));
  assert.ok(!valoresPt.includes('Sem recompensa — não mexe no save.'));
  // v0.15.0: sem recompensa/regra interna na tela Batalhar.
  assert.ok(!telaBatalhar.includes("tr('semRecompensa')"));
});

test('item 2: IA vs IA com o texto exato pedido, sem o parágrafo', () => {
  assert.equal(t('pt-BR', 'semRecompensaEspectador'),
    'Partida de exibição com bots nos dois lados do jogo, sem ' +
    'recompensa ao final da partida.');
  assert.ok(!telaBatalhar.includes("tr('iaVsIaDica')"));
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].iaVsIaDica, undefined, lingua);
    assert.ok(STRINGS[lingua].semRecompensaEspectador, lingua);
  }
  const valoresPt = Object.values(STRINGS['pt-BR']).join('\n');
  assert.ok(!valoresPt.includes('Selecione um deck para cada IA'));
  assert.ok(!valoresPt.includes('Partida de exibição, sem recompensa.'));
  assert.ok(!telaBatalhar.includes("tr('semRecompensaEspectador')"));
  // Escolha dos decks dos dois lados continua na própria página.
  assert.ok(telaBatalhar.includes("'deck-livre-jogador'"));
  assert.ok(telaBatalhar.includes("'deck-ia-1'"));
});

// ---------- Item 3: borda acima de Outras Batalhas ----------
test('item 3: sem borda acima de "Outras Batalhas"', () => {
  assert.ok(!/\.outras-batalhas\s*\{[^}]*border/.test(css));
  assert.ok(!css.includes('.outras-batalhas { border-top'));
  // A seção continua existindo, logo abaixo de Dificuldade.
  assert.ok(telaBatalhar.includes('selecao-ia-grupo outras-batalhas'));
  assert.ok(telaBatalhar.indexOf("tr('escolherDificuldade')") <
    telaBatalhar.indexOf("tr('outrasBatalhas')"));
});

// ---------- Item 4: recompensa do Rival +25% ----------
const ESPERADO_RIVAL = {
  // faixa: [vitória, derrota, pacotes, chanceEspecial]
  facil: [375, 187, 1, 0],
  medio: [500, 250, 1, 0.05],
  dificil: [625, 312, 2, 0.10],
  experiente: [813, 406, 2, 0.15],
  lendario: [1125, 562, 3, 0.25],
};

test('item 4: tabela do Rival por faixa (round .5 p/ cima, derrota 50%)', () => {
  assert.equal(BONUS_MOEDAS_RIVAL, 0.25);
  for (const [faixa, [moedas, derrota, pacotes, chance]] of
    Object.entries(ESPERADO_RIVAL)) {
    assert.deepEqual(recompensaRivalFaixa(faixa),
      { moedas, derrota, pacotes, chanceEspecial: chance,
        chancePromo: Math.min(1, Math.round(
          (RECOMPENSAS_DIFICULDADE[faixa].chancePromo + 0.10) * 100) / 100) },
      faixa);
    // 25% sobre a base da batalha normal, arredondado.
    assert.equal(moedas,
      Math.round(RECOMPENSAS_DIFICULDADE[faixa].moedas * 1.25), faixa);
    assert.equal(derrota, Math.floor(moedas / 2), faixa);
    // Pacotes e chance de especial seguem a faixa, sem bônus.
    assert.equal(pacotes, RECOMPENSAS_DIFICULDADE[faixa].pacotes, faixa);
    assert.equal(chance,
      RECOMPENSAS_DIFICULDADE[faixa].chanceEspecial, faixa);
  }
  assert.equal(recompensaRivalFaixa('nivelado'), null);
  assert.equal(recompensaRivalFaixa(undefined), null);
});

test('item 4: crédito do Rival = exibido, por faixa, incl. derrota', () => {
  const colecoesPadrao = ['me06', 'me05'];
  const colecoesEspeciais = ['me02.5', '30th'];
  for (const [faixa, [moedas, derrota, pacotes]] of
    Object.entries(ESPERADO_RIVAL)) {
    const vitoria = recompensaEspecialista({
      faixa, vitoria: true, rival: true,
      colecoesPadrao, colecoesEspeciais, rng: () => 0.99,
    });
    assert.equal(vitoria.moedas, moedas, faixa);
    assert.equal(vitoria.pacotes, pacotes, faixa);
    assert.equal(vitoria.colecoesPacotes.length, pacotes, faixa);
    const derrotaR = recompensaEspecialista({
      faixa, vitoria: false, rival: true,
      colecoesPadrao, colecoesEspeciais, rng: () => 0.99,
    });
    assert.deepEqual(derrotaR, {
      moedas: derrota, pacotes: 0, colecoesPacotes: [], especial: false,
      chancePromo: recompensaRivalFaixa(faixa).chancePromo, promoId: null,
      cartaOponenteId: null,
    }, faixa);
    const desistiu = recompensaEspecialista({
      faixa, vitoria: false, desistiu: true, rival: true,
      colecoesPadrao, colecoesEspeciais,
    });
    assert.deepEqual(desistiu, {
      moedas: 0, pacotes: 0, colecoesPacotes: [], especial: false,
      chancePromo: recompensaRivalFaixa(faixa).chancePromo, promoId: null,
      cartaOponenteId: null,
    }, faixa);
    // Batalha normal na mesma faixa continua sem os 25%.
    const normal = recompensaEspecialista({
      faixa, vitoria: true, colecoesPadrao, colecoesEspeciais,
      rng: () => 0.99,
    });
    assert.equal(normal.moedas, RECOMPENSAS_DIFICULDADE[faixa].moedas, faixa);
  }
  // Chance de especial da faixa continua valendo p/ o Rival.
  const especial = recompensaEspecialista({
    faixa: 'lendario', vitoria: true, rival: true,
    colecoesPadrao, colecoesEspeciais, rng: () => 0,
  });
  assert.equal(especial.especial, true);
  assert.equal(especial.moedas, 1125);
  const facil = recompensaEspecialista({
    faixa: 'facil', vitoria: true, rival: true,
    colecoesPadrao, colecoesEspeciais, rng: () => 0,
  });
  assert.equal(facil.especial, false);
});

test('item 4: exibição, crédito, histórico e revanche coerentes', () => {
  // v0.15.0: recompensa não é exibida antes da partida (Batalhar
  // nem Rival); o crédito continua igual por dentro.
  assert.ok(!telaBatalhar.includes('textoRecompensaFaixa'));
  assert.ok(mainJs.includes('recompensaEspecialista({'));
  // Crédito ao fim da partida usa o mesmo cálculo (tipo 'rival').
  const fim = mainJs.slice(mainJs.indexOf('async function finalizarBatalhaInterno'),
    mainJs.indexOf('// Rede de segurança'));
  assert.ok(fim.includes("rival: alvo.tipoBatalha === 'rival'"));
  // Histórico grava o valor creditado (com os 25%).
  assert.ok(fim.includes('recompensa: { moedas: alvo.recompensa.moedas,'));
  assert.ok(fim.includes('promoId: alvo.recompensa.promoId || null'));
  // Revanche contra o Rival mantém o tipo, então paga igual
  // (v0.12.1: idem p/ 'competitivo').
  assert.ok(mainJs.includes(
    "entrada.tipo === 'rival' || entrada.tipo === 'competitivo'"));
  // Crédito de verdade na carreira + histórico com o novo valor.
  const file = createCareerFile({
    nome: 'Gui', nomeRival: 'Azul', tipo: 'grama',
    starterDecks: decksIniciais, colecaoPacotes: 'me06',
  });
  const antes = file.carreira.moedas;
  const pronta = recompensaEspecialista({
    faixa: 'experiente', vitoria: true, rival: true,
    colecoesPadrao: ['me06'], colecoesEspeciais: ['30th'],
    rng: () => 0.99,
  });
  const creditada = applyBattleReward(file, {
    vitoria: true, tipoBatalha: 'rival', colecaoPacotes: 'me06',
    colecoesPadrao: ['me06'], recompensaPronta: pronta,
    dificuldade: 'experiente',
  });
  assert.equal(creditada.moedas, 813);
  assert.equal(file.carreira.moedas, antes + 813);
  assert.equal(creditada.pacotes, 2);
  registrarHistoricoBatalha(file, {
    data: new Date().toISOString(), tipo: 'rival', vitoria: true,
    faixa: 'experiente',
    recompensa: { moedas: creditada.moedas, pacotes: creditada.pacotes },
  });
  assert.equal(file.historicoBatalhas.at(-1).recompensa.moedas, 813);
});

// ---------- Item 5: select do deck das batalhas ----------
const deckValido = (id, nome, basico = 'me06-001', energia = 'mee-001') => ({
  id, nome,
  cartas: [{ id: basico, quantidade: 4 },
    { id: energia, quantidade: 56 }],
});

test('item 5: lista do select só com válidos e jogáveis na Carreira', () => {
  const colecao = { 'me06-001': 4, 'sv05-001': 4 };
  const jogavel1 = deckValido('d1', 'Jogável 1');
  const jogavel2 = deckValido('d2', 'Jogável 2', 'sv05-001');
  // Válido de regra, mas incompleto de posse (não tem as 4 cópias).
  const incompleto = deckValido('d3', 'Incompleto', 'me06-004');
  // Inválido de regra (59 cartas), mesmo tendo as cartas.
  const invalido = {
    id: 'd4', nome: 'Inválido',
    cartas: [{ id: 'me06-001', quantidade: 4 },
      { id: 'mee-001', quantidade: 55 }],
  };
  // Inválido de regra (sem Básico: só Energia).
  const semBasico = {
    id: 'd5', nome: 'Sem básico',
    cartas: [{ id: 'mee-001', quantidade: 60 }],
  };
  const decks = [jogavel1, incompleto, invalido, jogavel2, semBasico];
  assert.equal(deckJogavelCarreira(incompleto.cartas,
    { cardsById: cartas, colecao }).jogavel, false);
  const lista = decksJogaveisCarreira(decks,
    { cardsById: cartas, colecao });
  assert.deepEqual(lista.map((d) => d.id), ['d1', 'd2']);
});

test('item 5: trocar no select troca o deck atual de verdade', () => {
  const dados = {
    deckSelecionado: 'd1',
    colecao: { 'me06-001': 4, 'sv05-001': 4 },
    decksCarreira: [
      deckValido('d1', 'Jogável 1'),
      deckValido('d2', 'Jogável 2', 'sv05-001'),
      deckValido('d3', 'Incompleto', 'me06-004'),
    ],
  };
  const trocado = trocarDeckDasBatalhas(dados, 'd2',
    { cardsById: cartas });
  assert.equal(trocado.id, 'd2');
  assert.equal(dados.deckSelecionado, 'd2');
  // Incompleto de posse, inexistente e vazio não trocam nada.
  for (const id of ['d3', 'nao-existe', '', null]) {
    assert.equal(trocarDeckDasBatalhas(dados, id,
      { cardsById: cartas }), null, String(id));
    assert.equal(dados.deckSelecionado, 'd2');
  }
});

test('item 5: tela Batalhar tem select abaixo do título, sem (60/60)', () => {
  // No HTML montado: título, select, depois Dificuldade.
  const html = telaBatalhar.slice(
    telaBatalhar.indexOf('desenharApp(`<div class="painel">'));
  const posTitulo = html.indexOf("tr('batalhar')");
  const posSelect = html.indexOf('${selectDeckBatalhasHtml}');
  const posDificuldade = html.indexOf("tr('escolherDificuldade')");
  assert.ok(posTitulo >= 0 && posTitulo < posSelect);
  assert.ok(posSelect < posDificuldade);
  assert.ok(telaBatalhar.includes('id="deck-batalhas-select"'));
  // Sem quantidade de cartas nessa tela (nem no select, nem na linha).
  assert.ok(!telaBatalhar.includes('atual.total}/60'));
  assert.ok(!telaBatalhar.includes('(60/60)'));
  // Opções vêm só dos jogáveis; atual fora da lista nasce placeholder.
  assert.ok(telaBatalhar.includes('decksJogaveisCarreira(dados.decksCarreira'));
  assert.ok(telaBatalhar.includes("tr('escolherDeckBatalhas')"));
  assert.ok(telaBatalhar.includes('atualNaLista'));
  // Trocar persiste como deck atual e redesenha (recalcula tudo).
  const handler = telaBatalhar.slice(
    telaBatalhar.indexOf("getElementById('deck-batalhas-select')"));
  assert.ok(handler.includes('trocarDeckDasBatalhas(dados, e.target.value'));
  assert.ok(handler.includes('await persistirCarreira()'));
  assert.ok(handler.includes('telaBatalhaIA()'));
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].escolherDeckBatalhas, lingua);
  }
});

// ---------- Item 6: filtro de formato sem "Todas" ----------
test('item 6: normalização do filtro (só Padrão/Expandido)', () => {
  assert.equal(normalizarFiltroFormato('padrao'), 'padrao');
  assert.equal(normalizarFiltroFormato('expandido'), 'expandido');
  assert.equal(normalizarFiltroFormato('todas'), 'padrao');
  assert.equal(normalizarFiltroFormato(undefined), 'padrao');
  assert.equal(normalizarFiltroFormato('lixo'), 'padrao');
  assert.equal(normalizarFiltroFormato('lixo', 'expandido'), 'expandido');
  // Carta fora do Padrão (30th-c): só no Expandido.
  const classica = cartas['30th-c-023'];
  assert.equal(matchesFormatFilter(classica, 'padrao'), false);
  assert.equal(matchesFormatFilter(classica, 'expandido'), true);
  assert.equal(matchesFormatFilter(classica, 'todas'), false);
  const padrao = cartas['me06-001'];
  assert.equal(matchesFormatFilter(padrao, 'padrao'), true);
  assert.equal(matchesFormatFilter(padrao, 'expandido'), true);
  // Tipos derivam do formato normalizado (Fada só no Expandido).
  assert.ok(!tiposPresentes(cartas, 'padrao').includes('Fairy'));
  assert.ok(tiposPresentes(cartas, 'expandido').includes('Fairy'));
  assert.ok(!tiposPresentes(cartas, 'todas').includes('Fairy'));
});

test('item 6: grade filtra Padrão/Expandido', () => {
  const entradas = ['me06-001', '30th-c-023', 'sv05-022'].map((id) => ({
    id, card: cartas[id], nome: cartas[id].name, possuidas: 4, noDeck: 0,
  }));
  const ids = (formato) => filtrarCartasEditor(entradas,
    { formato }).map((c) => c.id).sort();
  assert.deepEqual(ids('padrao'), ['me06-001']);
  assert.deepEqual(ids('expandido'),
    ['30th-c-023', 'me06-001', 'sv05-022']);
  assert.deepEqual(ids('todas'), ids('padrao'));
});

test('item 6: telas sem botão Todas; catálogo nasce em Padrão', () => {
  assert.ok(!mainJs.includes('data-formato-editor="todas"'));
  assert.ok(!mainJs.includes('data-formato-catalogo="todas"'));
  assert.ok(!mainJs.includes("tr('formatAll')"));
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].formatAll, undefined, lingua);
    assert.ok(STRINGS[lingua].formatStandard, lingua);
    assert.ok(STRINGS[lingua].formatExpanded, lingua);
  }
  // Construtor e catálogo (incl. coleção do rival, mesma tela):
  // só os dois botões e estado normalizado ao abrir.
  const editor = mainJs.slice(mainJs.indexOf('function telaEditorDeck'),
    mainJs.indexOf('\n// ---------- Batalha ----------'));
  assert.ok(editor.includes('data-formato-editor="padrao"'));
  assert.ok(editor.includes('data-formato-editor="expandido"'));
  assert.ok(editor.includes(
    'f.formato = normalizarFiltroFormato(f.formato);'));
  const catalogo = mainJs.slice(mainJs.indexOf('async function telaCatalogo'),
    mainJs.indexOf('// ---------- Configurações'));
  assert.ok(catalogo.includes('data-formato-catalogo="padrao"'));
  assert.ok(catalogo.includes('data-formato-catalogo="expandido"'));
  assert.ok(catalogo.includes(
    'f.formato = normalizarFiltroFormato(f.formato);'));
  // Padrão selecionado ao abrir o catálogo é Padrão (não mais Todas).
  assert.ok(catalogo.includes("busca: '', formato: 'padrao'"));
  assert.ok(!catalogo.includes("formato: 'todas'"));
});

// ---------- Versão, línguas, save, coroa ----------
test('v0.11.7: versão, textos nas 6 línguas, schema 5, coroa intacta', () => {
  assert.equal(SCHEMA_VERSION, 5);
  assert.ok(indexHtml.includes('v0.17.0'));
  const chaves = LINGUAS.map((l) => Object.keys(STRINGS[l]).length);
  assert.ok(chaves.every((n) => n === chaves[0]), chaves.join(','));
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.0', lingua);
    for (const chave of ['semRecompensa', 'semRecompensaEspectador',
      'escolherDeckBatalhas']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  const coroa = readFileSync(
    new URL('../jogo/img/moeda-coroa.png', import.meta.url));
  assert.equal(createHash('md5').update(coroa).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

// ---------- Item 7: pacote 30th sem cartas da clássica ----------
import {
  packPool, openPack, rarityKey, sellValue, raridadeAusente,
  cardImageUrl, isPackSet,
} from '../jogo/js/core/packs.js';
import { addToCollection, normalizeCollection, collectionCount }
  from '../jogo/js/core/packs.js';

const colecoes = JSON.parse(readFileSync(
  new URL('../jogo/data/colecoes.json', import.meta.url), 'utf8'));
const rngSemeado = (semente) => {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

test('item 7: pool de cada pacote só tem cartas da própria coleção', () => {
  for (const colecao of colecoes) {
    const ids = Object.values(packPool(cartas, colecao.id)).flat();
    const doCatalogo = Object.values(cartas)
      .filter((c) => c.setId === colecao.id).length;
    assert.equal(ids.length, doCatalogo, colecao.id);
    for (const id of ids) {
      assert.equal(cartas[id].setId, colecao.id, `${colecao.id}: ${id}`);
    }
  }
  // O vazamento do print: 30th não contém nenhuma 30th-c.
  const pool30 = Object.values(packPool(cartas, '30th')).flat();
  assert.equal(pool30.length, 161);
  assert.ok(!pool30.some((id) => id.startsWith('30th-c-')));
  // Especiais auditadas: me02 não vaza me02.5 e vice-versa.
  assert.ok(!Object.values(packPool(cartas, 'me02')).flat()
    .some((id) => cartas[id].setId === 'me02.5'));
  assert.ok(!Object.values(packPool(cartas, 'me02.5')).flat()
    .some((id) => cartas[id].setId === 'me02'));
});

test('item 7: abrir pacotes de todas as coleções nunca vaza carta', () => {
  for (const colecao of colecoes) {
    // Inclui a 30th-c guardada de antes (fora da loja, abre igual).
    const rng = rngSemeado(20261223);
    for (let pacote = 0; pacote < 300; pacote++) {
      const itens = openPack({
        cardsById: cartas, setId: colecao.id, rng,
      });
      assert.equal(itens.length, colecao.id === '30th' ? 5 : colecao.id === '30th-c' ? 3 : 10, colecao.id);
      for (const item of itens) {
        // 30th pode trazer Clássica (30th-c) no slot de hit.
        assert.ok(cartas[item.id].setId === colecao.id ||
          (colecao.id === '30th' && cartas[item.id].setId === '30th-c'),
          `${colecao.id} sorteou ${item.id}`);
      }
    }
  }
  assert.equal(isPackSet('30th-c'), false);
  assert.equal(isPackSet('30th'), true);
});

test('item 7: raridade clássica legível nas 6 línguas, venda coerente', () => {
  const esperado = {
    'pt-BR': 'Clássica', en: 'Classic', es: 'Clásica',
    fr: 'Classique', de: 'Klassisch', it: 'Classica',
  };
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].raridadeClassica, esperado[lingua], lingua);
    const catalogo = JSON.parse(readFileSync(
      new URL(`../jogo/data/cartas.${lingua}.json`, import.meta.url), 'utf8'));
    for (let i = 1; i <= 30; i++) {
      const carta = catalogo[`30th-c-${String(i).padStart(3, '0')}`];
      assert.ok(raridadeAusente(carta), `${lingua}: ${carta.id}`);
      assert.equal(rarityKey(carta), 'rare', `${lingua}: ${carta.id}`);
    }
  }
  // Venda como rara (80; reverse/foil 120), não comum de 10.
  assert.equal(sellValue(cartas['30th-c-008']), 80);
  assert.equal(sellValue(cartas['30th-c-008'], 'reverse'), 120);
  assert.equal(sellValue(cartas['30th-c-006'], 'foil'), 120);
  // Nenhum lugar exibe a raridade crua (pacote/coleção/catálogo/
  // construtor/leitura/filtro usam textoRaridade).
  assert.ok(!mainJs.includes('loc?.rarity'));
  assert.ok(!mainJs.includes('c.rarity,'));
  assert.ok(mainJs.includes('function textoRaridade(card)'));
  assert.ok(mainJs.includes("tr('raridadeClassica')"));
  assert.equal(mainJs.split('opcoesRaridadeHtml(valoresUnicos').length - 1, 3); // +coleção v0.13
});

test('item 7: imagem da clássica carrega (fallback), demais iguais', () => {
  for (let i = 1; i <= 30; i++) {
    const id = `30th-c-${String(i).padStart(3, '0')}`;
    // TCGdex traz image null nas 30; o fallback monta a URL real.
    assert.equal(cartas[id].image, undefined, id);
    assert.equal(cardImageUrl(cartas[id], 'low'),
      'https://data.eyevo.app/eyevo/v6/images/supplemental/' +
      `anniversary-2026-09-20/${id}/low.png`, id);
    assert.ok(cardImageUrl(cartas[id], 'high').endsWith('/high.png'), id);
  }
  // Carta normal continua na base da TCGdex; sem imagem e sem
  // fallback continua vazio (nada inventado).
  assert.equal(cardImageUrl(cartas['30th-010'], 'low'),
    'https://assets.tcgdex.net/en/me/30th/010/low.webp');
  assert.equal(cardImageUrl({ id: 'x-001', setId: 'x' }), '');
  assert.equal(cardImageUrl(null), '');
  assert.ok(mainJs.includes('return cardImageUrl(card, tamanho, catalogs);')); // v0.16.2: fallback de língua
});

test('item 7: clássicas já no save permanecem e deck com elas joga', () => {
  const { colecao } = addToCollection({}, [
    { id: '30th-c-008', variante: 'normal' },
    { id: '30th-c-017', variante: 'normal' },
    { id: '30th-c-006', variante: 'reverse' },
  ]);
  const normalizada = normalizeCollection(colecao);
  assert.equal(collectionCount(normalizada, '30th-c-008'), 1);
  assert.equal(collectionCount(normalizada, '30th-c-006'), 1);
  // Deck usando clássica possuída continua jogável na Carreira.
  const deck = {
    id: 'classico', nome: 'Clássico',
    cartas: [{ id: '30th-c-008', quantidade: 4 },
      { id: 'mee-004', quantidade: 56 }],
  };
  const v = deckJogavelCarreira(deck.cartas, {
    cardsById: cartas, colecao: { '30th-c-008': 4 },
  });
  assert.equal(v.jogavel, true);
  assert.equal(v.selo, 'expandido');
});

// ---------- Item 8: checkbox "Exibir apenas excedentes" ----------
import {
  excedenteCopiasJogador, filtrarCartasExcedentesJogador,
  cartasTrocaveisJogador,
} from '../jogo/js/core/rival.js';

test('item 8: conta do excedente (sobra real, v0.13.2)', () => {
  const deck = (id, qtd) => ({
    id: `deck-${id}-${qtd}`, nome: 'Deck',
    cartas: [{ id, quantidade: qtd }],
  });
  // Tem 6, deck que mais usa tem 4 -> excedente 2, aparece.
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 6 }, [deck('me06-001', 4)], 'me06-001'), 2);
  // Tem 4 e usa 4 num deck -> excedente 0, não aparece.
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 4 }, [deck('me06-001', 4)], 'me06-001'), 0);
  // Fora de qualquer deck: só acima do máximo utilizável (4) sobra;
  // 3 cópias ainda podem entrar num deck, não são excedente.
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 3 }, [deck('me06-004', 4)], 'me06-001'), 0);
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 3 }, [], 'me06-001'), 0);
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 5 }, [], 'me06-001'), 1);
  // Maior uso num ÚNICO deck, sem somar decks (cópias compartilhadas):
  // 6 cópias, decks usando 4 e 4 -> excedente continua 2.
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 6 },
    [deck('me06-001', 4), deck('me06-001', 4)], 'me06-001'), 2);
  // Variantes somam nas possuídas.
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': { normal: 4, reverse: 1, foil: 1 } },
    [deck('me06-001', 4)], 'me06-001'), 2);
  // Sem a carta: 0, nunca negativo.
  assert.equal(excedenteCopiasJogador(
    {}, [deck('me06-001', 4)], 'me06-001'), 0);
  assert.equal(excedenteCopiasJogador(
    { 'me06-001': 2 }, [deck('me06-001', 4)], 'me06-001'), 0);
});

test('item 8: filtro mostra só excedentes e proteção não muda', () => {
  const decks = [
    { id: 'a', nome: 'A', cartas: [{ id: 'me06-001', quantidade: 4 },
      { id: 'me06-004', quantidade: 4 }] },
  ];
  const colecao = {
    'me06-001': 6, // excedente 2
    'me06-004': 4, // usa 4, excedente 0
    'me06-008': 2, // sem deck e abaixo do máximo: não é excedente
    'me06-010': { normal: 5, favorito: true }, // favorito protegido
  };
  const trocaveis = cartasTrocaveisJogador({
    colecaoJogador: colecao, decksJogador: decks, cardsById: cartas,
  });
  // Favorito continua fora e a quantidade ofertada é o excedente.
  assert.ok(!trocaveis.some((x) => x.id === 'me06-010'));
  const filtradas = filtrarCartasExcedentesJogador(trocaveis, {
    colecaoJogador: colecao, decksJogador: decks,
  });
  assert.deepEqual(
    [...new Set(filtradas.map((x) => x.id))].sort(),
    ['me06-001']);
  assert.equal(
    filtradas.find((x) => x.id === 'me06-001').quantidade, 2);
  assert.equal(
    filtradas.find((x) => x.id === 'me06-001').excedente, 2);
  assert.ok(!filtradas.some((x) => x.id === 'me06-004'));
});

test('item 8: checkbox na troca, texto exato e 6 línguas', () => {
  assert.equal(t('pt-BR', 'exibirApenasExcedentes'),
    'Exibir apenas excedentes');
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].exibirApenasExcedentes, lingua);
  }
  const rival = mainJs.slice(mainJs.indexOf('function telaRival'),
    mainJs.indexOf('function telaColecao'));
  assert.ok(rival.includes('id="troca-so-excedentes"'));
  assert.ok(rival.includes("tr('exibirApenasExcedentes')"));
  assert.ok(rival.includes('filtrarCartasExcedentesJogador(minhasTodas'));
  assert.ok(rival.includes('trocaRivalSoExcedentes = e.target.checked'));
  // Estado só da tela: variável em memória, nada gravado no save.
  assert.ok(mainJs.includes('let trocaRivalSoExcedentes = false;'));
});

// ---------- Item 9: vender todas as excedentes (limite por carta) ----------
test('item 9: botão "Vender todas as excedentes" nas 6 línguas', () => {
  assert.equal(t('pt-BR', 'venderRepetidas'), 'Vender todas as excedentes');
  for (const lang of LINGUAS) {
    assert.ok(t(lang, 'venderRepetidas').length > 3, lang);
    assert.ok(!t(lang, 'venderRepetidas').includes('4'), lang);
    assert.ok(!t(lang, 'semRepetidas').includes('4'), lang);
    assert.ok(!t(lang, 'confirmarVendaRepetidas',
      { quantidade: 2, n: 100 }).includes('acima de 4'), lang);
  }
});

test('item 9: ACE SPEC com 3 vende 2, normal com 6 vende 2, protegida não vende', () => {
  const ace = Object.values(cartas).find((c) => limiteCopiasDeck(c) === 1);
  assert.ok(ace, 'catálogo tem ACE SPEC');
  const normal = Object.values(cartas).find((c) =>
    c.category === 'Pokemon' && limiteCopiasDeck(c) === 4);
  const protegida = Object.values(cartas).find((c) =>
    c.category === 'Pokemon' && limiteCopiasDeck(c) === 4 &&
    c.id !== normal.id);
  const colecao = normalizeCollection({
    [ace.id]: { normal: 3 },
    [normal.id]: { normal: 6 },
    // Favorita com 9: proteção vale por cima do excedente.
    [protegida.id]: { normal: 9, favorito: true },
    // Energia Básica fora da venda, mesmo com muitas cópias.
    'mee-001': { normal: 30 },
  });
  const excessos = excessCopies(colecao, [], cartas);
  assert.deepEqual(excessos, [
    { id: ace.id, variante: 'normal', quantidade: 2 },
    { id: normal.id, variante: 'normal', quantidade: 2 },
  ]);
  // Resumo do modal = venda de verdade (mesma conta da tela).
  const quantidade = excessos.reduce((soma, ex) => soma + ex.quantidade, 0);
  const total = excessos.reduce((soma, ex) =>
    soma + ex.quantidade * sellValue(cartas[ex.id], ex.variante), 0);
  let atual = colecao;
  let moedas = 0;
  for (const ex of excessos) {
    const r = sellFromCollection(atual, {
      id: ex.id, variante: ex.variante, quantidade: ex.quantidade,
      cardsById: cartas,
      protegidoAte: Math.max(limiteCopiasDeck(cartas[ex.id]), 0),
    });
    atual = r.colecao;
    moedas += r.moedas;
  }
  assert.equal(quantidade, 4);
  assert.equal(moedas, total);
  assert.equal(collectionCount(atual, ace.id), 1, 'fica 1 ACE SPEC');
  assert.equal(collectionCount(atual, normal.id), 4, 'ficam 4 normais');
  assert.equal(collectionCount(atual, protegida.id), 9, 'favorita intacta');
  assert.equal(collectionCount(atual, 'mee-001'), 30, 'energia intacta');
});

test('item 9: proteção de deck vale por cima do limite da carta', () => {
  const ace = Object.values(cartas).find((c) => limiteCopiasDeck(c) === 1);
  const normal = Object.values(cartas).find((c) =>
    c.category === 'Pokemon' && limiteCopiasDeck(c) === 4);
  // Deck usa 2 ACE SPEC (deck antigo/inválido) e 6 da normal: o maior
  // uso num deck protege acima do limite, nada vende além disso.
  const decks = [{ id: 'd', nome: 'D', cartas: [
    { id: ace.id, quantidade: 2 }, { id: normal.id, quantidade: 6 }] }];
  const colecao = normalizeCollection({
    [ace.id]: { normal: 3 }, [normal.id]: { normal: 8 } });
  assert.deepEqual(excessCopies(colecao, decks, cartas), [
    { id: ace.id, variante: 'normal', quantidade: 1 },
    { id: normal.id, variante: 'normal', quantidade: 2 },
  ]);
  // Sem catálogo, limite normal de 4 (compatível com chamadas antigas).
  assert.equal(limiteCopiasDeck(null), 4);
  assert.deepEqual(excessCopies(colecao, [], null), [
    { id: normal.id, variante: 'normal', quantidade: 4 }]);
  // Tela passa o catálogo e protege pelo limite da carta no crédito.
  assert.ok(mainJs.includes(
    'excessCopies(dados.colecao, dados.decksCarreira,'));
  assert.ok(mainJs.includes(
    'protegidoAte: Math.max(limiteCopiasDeck(catalogs.en[ex.id]),'));
  assert.ok(mainJs.includes("tr('confirmarVendaRepetidas',"));
});
