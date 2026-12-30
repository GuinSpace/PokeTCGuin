// v0.13 — atualizar listas com causa de verdade (shell antigo
// detectado, chamada direta primeiro, erro classificado), % de
// cartas que ele já tem na biblioteca competitiva e carta do deck
// do oponente como recompensa do competitivo (no lugar da promo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  posseListaCompetitiva, buscarListasLimitless, erroAtualizacaoListas,
} from '../jogo/js/core/competitivos.js';
import {
  sortearCartaDoDeckOponente, recompensaEspecialista,
  promosDoCatalogo,
} from '../jogo/js/core/especialista.js';
import { applyBattleReward } from '../jogo/js/core/save.js';
import { collectionCount } from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = ler('../jogo/data/cartas.en.json');
const biblioteca = ler('../jogo/data/decks-competitivos.json').listas;
const mainJs = texto('../jogo/js/main.js');
const platformJs = texto('../jogo/js/platform.js');
const shellCpp = texto('../shell/Jogo.cpp');
const indexHtml = texto('../jogo/index.html');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('posse: % por cópias, Energia Básica conta como possuída', () => {
  const lista = biblioteca[0];
  const total = lista.cartas.reduce((s, c) => s + c.quantidade, 0);
  assert.equal(total, 60);
  // Coleção vazia: só as Energias Básicas contam.
  const basicas = lista.cartas
    .filter((c) => c.id.startsWith('mee-'))
    .reduce((s, c) => s + c.quantidade, 0);
  const vazia = posseListaCompetitiva(lista.cartas,
    { cardsById: en, colecao: {} });
  assert.equal(vazia.necessarias, 60);
  assert.equal(vazia.possuidas, basicas);
  assert.equal(vazia.percentual, Math.round((basicas / 60) * 100));
  assert.equal(vazia.faltam, 60 - basicas);
  // Coleção completa (cópias de sobra não passam do necessário).
  const completa = {};
  for (const c of lista.cartas) {
    completa[c.id] = { normal: 99, reverse: 0, foil: 0, favorito: false };
  }
  const cheia = posseListaCompetitiva(lista.cartas,
    { cardsById: en, colecao: completa });
  assert.equal(cheia.percentual, 100);
  assert.equal(cheia.faltam, 0);
  // Metade de uma carta de 4 cópias conta 2.
  const parcial = posseListaCompetitiva(
    [{ id: 'sv05-001', quantidade: 4 }, { id: 'mee-001', quantidade: 6 }],
    { cardsById: en,
      colecao: { 'sv05-001': { normal: 2, reverse: 0, foil: 0 } } });
  assert.deepEqual(parcial,
    { possuidas: 8, necessarias: 10, faltam: 2, percentual: 80 });
  // Sem coleção nenhuma: só Energia Básica.
  assert.equal(posseListaCompetitiva(lista.cartas,
    { cardsById: en, colecao: null }).possuidas, basicas);
});

test('biblioteca exibe % na lista, no arquétipo e ordena por posse', () => {
  assert.match(mainJs, /posseListaCompetitiva\(lista\.cartas/);
  assert.match(mainJs, /posseLista', \{ n: possePorId\.get\(lista\.id\)/);
  assert.match(mainJs, /melhorPosseArquetipo/);
  assert.match(mainJs, /ordenarCompetitivosPorPosse/);
  assert.match(mainJs, /id="ordenar-posse"/);
  for (const lingua of LINGUAS) {
    assert.match(STRINGS[lingua].posseLista, /\{n\} ?%/, lingua);
    assert.ok(STRINGS[lingua].melhorPosseArquetipo, lingua);
    assert.ok(STRINGS[lingua].ordenarPorPosse, lingua);
  }
});


function carreiraFake() {
  return {
    nome: 'Teste', colecao: {}, historicoBatalhas: [],
    carreira: {
      moedas: 0, pacotes: [], estatisticas: { vitorias: 0, derrotas: 0 },
      rival: { pacotesCredito: 0, inventario: {}, excedentes: {},
        estatisticas: { vitorias: 0, derrotas: 0 } },
    },
  };
}

test('carta do oponente: mesma chance por faixa, sem Energia Básica', () => {
  const deck = [
    { id: 'sv05-001', quantidade: 4 },
    { id: 'mee-001', quantidade: 20 },
    { id: 'sv05-002', quantidade: 2 },
  ];
  // Lendário 100%: sempre carta do deck, nunca a Energia Básica,
  // ponderado pelas cópias (rng 0 -> primeira do pool expandido).
  for (let i = 0; i < 50; i++) {
    const r = sortearCartaDoDeckOponente({
      faixa: 'lendario', vitoria: true, deckOponente: deck,
      cardsById: en, rng: () => i / 50 });
    assert.ok(['sv05-001', 'sv05-002'].includes(r.cartaOponenteId));
  }
  // Fácil 5%: acima da chance não ganha; derrota/desistência nunca.
  assert.equal(sortearCartaDoDeckOponente({
    faixa: 'facil', vitoria: true, deckOponente: deck,
    cardsById: en, rng: () => 0.05 }).cartaOponenteId, null);
  assert.ok(sortearCartaDoDeckOponente({
    faixa: 'facil', vitoria: true, deckOponente: deck,
    cardsById: en, rng: () => 0 }).cartaOponenteId);
  for (const extra of [{ vitoria: false }, { vitoria: true, desistiu: true }]) {
    assert.equal(sortearCartaDoDeckOponente({
      faixa: 'lendario', deckOponente: deck, cardsById: en,
      rng: () => 0, ...extra }).cartaOponenteId, null);
  }
  // Deck só de Energia Básica: pool vazio, sem carta.
  assert.equal(sortearCartaDoDeckOponente({
    faixa: 'lendario', vitoria: true, cardsById: en, rng: () => 0,
    deckOponente: [{ id: 'mee-002', quantidade: 60 }],
  }).cartaOponenteId, null);
});

test('competitivo paga carta do oponente em vez de promo; resto igual', () => {
  const lista = biblioteca[0];
  const promos = promosDoCatalogo(en);
  const comp = recompensaEspecialista({
    faixa: 'lendario', vitoria: true, promos, rng: () => 0.5,
    competitivo: true, deckOponente: lista.cartas, cardsById: en,
    colecoesPadrao: ['me06'], colecoesEspeciais: [],
  });
  assert.equal(comp.promoId, null);
  assert.ok(lista.cartas.some((c) => c.id === comp.cartaOponenteId));
  assert.ok(!comp.cartaOponenteId.startsWith('mee-'));
  // Sem competitivo, promo continua como na v0.12.2.
  const normal = recompensaEspecialista({
    faixa: 'lendario', vitoria: true, promos, rng: () => 0.5,
    colecoesPadrao: ['me06'], colecoesEspeciais: [],
  });
  assert.ok(promos.includes(normal.promoId));
  assert.equal(normal.cartaOponenteId, null);
  // Crédito na coleção + retorno p/ banner/histórico.
  const carreira = carreiraFake();
  const antes = collectionCount(carreira.colecao, comp.cartaOponenteId);
  const r = applyBattleReward(carreira, {
    vitoria: true, tipoBatalha: 'competitivo',
    cartaOponenteId: comp.cartaOponenteId,
    recompensaPronta: comp, colecoesPadrao: ['me06'],
  });
  assert.equal(r.cartaOponenteId, comp.cartaOponenteId);
  assert.equal(collectionCount(carreira.colecao, comp.cartaOponenteId),
    antes + 1);
  // Derrota/desistência não creditam, mesmo com id.
  const outra = carreiraFake();
  const rd = applyBattleReward(outra, {
    vitoria: false, tipoBatalha: 'competitivo',
    cartaOponenteId: comp.cartaOponenteId,
    recompensaPronta: { moedas: 0, pacotes: 0, colecoesPacotes: [] },
  });
  assert.equal(rd.cartaOponenteId, null);
  assert.equal(collectionCount(outra.colecao, comp.cartaOponenteId), 0);
  // Banner, histórico e chance exibida usam a carta do oponente.
  assert.match(mainJs, /recompensaCartaOponenteRecebida/);
  assert.match(mainJs, /cartaOponenteId: alvo\.recompensa\.cartaOponenteId/);
  // v0.15.0: chance não é exibida; só a carta recebida aparece.
  for (const lingua of LINGUAS) {
    assert.match(STRINGS[lingua].chanceCartaOponente, /\{n\} ?%/, lingua);
    assert.ok(STRINGS[lingua].recompensaCartaOponenteRecebida, lingua);
  }
});

test('atualizar: resposta inesperada e standings com erro sobem', async () => {
  await assert.rejects(
    buscarListasLimitless(async () => ({ inesperado: true }), { en }),
    (e) => e.tipoAtualizacao === 'resposta');
  const fetchStandingsFalha = async (caminho) => {
    if (caminho.startsWith('/api/tournaments?')) {
      return [{ id: 'a', name: 'Grande', date: '2026-12-21',
        players: 500 }];
    }
    throw erroAtualizacaoListas('fonte', 'HTTP 500');
  };
  await assert.rejects(
    buscarListasLimitless(fetchStandingsFalha, { en }),
    (e) => e.tipoAtualizacao === 'fonte' &&
      e.detalheAtualizacao === 'HTTP 500');
});

test('shell antigo: ping anuncia rotas e o jogo detecta/avisa', () => {
  assert.match(shellCpp, /kVersaoShell/); // ping anuncia a versão do shell
  assert.match(shellCpp, /competitivos\\",\\"limitless/);
  assert.match(shellCpp, /\/api\/competitivos/);
  assert.match(shellCpp, /\/api\/limitless/);
  assert.match(platformJs, /shellTemRotasCompetitivas/);
  assert.match(platformJs, /export function shellAntigo/);
  assert.match(mainJs, /shellAntigoAviso/);
  assert.match(indexHtml, /id="aviso-shell"/);
  assert.ok(indexHtml.includes('>v0.17.2<'));
  // Direta primeiro (CORS liberado), shell como reserva, erro
  // classificado com detalhe — nunca só "sem internet".
  assert.match(platformJs, /fetchLimitlessDireto/);
  assert.match(platformJs, /play\.limitlesstcg\.com/);
  assert.match(platformJs, /shell-antigo/);
  assert.match(mainJs, /atualizacaoShellAntigo/);
  assert.match(mainJs, /atualizacaoFalhouRede/);
  assert.match(mainJs, /detalheAtualizacao/);
  // PUT 404 (rota desconhecida) não passa por sucesso.
  assert.match(platformJs, /r\.status === 404 && \(!resto\.method/);
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.2', lingua);
    for (const chave of ['atualizacaoFalhouRede', 'atualizacaoFalhouFonte',
      'atualizacaoFalhouResposta', 'atualizacaoShellAntigo',
      'atualizacaoNaoSalvou', 'shellAntigoAviso']) {
      assert.ok(STRINGS[lingua][chave], `${lingua} ${chave}`);
    }
  }
});

test('shell: proxy com diagnóstico por etapa e envio completo', () => {
  assert.match(shellCpp, /ResultadoLimitless/);
  assert.match(shellCpp, /WinHttpReadData/);
  assert.match(shellCpp, /statusHttp/);
  assert.match(shellCpp, /enviarTudo/);
  assert.match(shellCpp, /Accept-Encoding: identity/);
});

// Item 4: Okidogi Adrena-poder — HP +100 E dano +100 com Energia
// Sombria ligada (antes só o HP; prévia/dano ficavam 70, não 170).
import { createBattle, attack, preverDanoAtaque, hpMax } from
  '../jogo/js/core/battle.js';
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
let uidSeq = 0;
const mkPoke = (id, energias = []) => ({
  uid: `v124-${++uidSeq}`, id, dano: 0,
  energias: energias.map((tipo) => ({ id: 'mee-001', tipo })),
  ferramenta: null, condicoes: {}, pilha: [], efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
  naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  habilidadeUsadaContagem: -1, curouContagem: -1, venenoContadores: 1,
});
function cenarioOkidogi(energias) {
  const deck = Array(60).fill('mee-001');
  const state = createBattle({
    deckA: deck, deckB: deck, cards: en, effects: efeitos,
    markers: marcadores, seed: 5, iaB: true,
  });
  state.fase = 'jogando';
  state.jogadorAtual = 0;
  state.turno = 2;
  state.contagemTurnos = 2;
  const okidogi = mkPoke('sv06-111', energias);
  const defensor = mkPoke('sv06-111', []);
  state.jogadores[0].ativo = okidogi;
  state.jogadores[0].banco = [];
  state.jogadores[0].mao = [];
  state.jogadores[1].ativo = defensor;
  state.jogadores[1].banco = [mkPoke('sv06-111', [])];
  return { state, okidogi, defensor };
}

test('Okidogi sem Energia Sombria: HP 130, prévia e dano 70', () => {
  const { state, okidogi, defensor } =
    cenarioOkidogi(['Fighting', 'Fighting']);
  assert.equal(hpMax(state, okidogi), 130);
  assert.equal(preverDanoAtaque(state, 0, 0).ativo.min, 70);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(defensor.dano, 70);
});

test('Okidogi com Energia Sombria: HP 230, prévia e dano 170', () => {
  for (const id of ['sv06-111', 'sv06.5-074', 'sv08.5-057']) {
    assert.equal(efeitos[id].habilidades[0].passiva,
      'hpExtraSeEnergiaTipo:Darkness:100:100', id);
  }
  const { state, okidogi, defensor } =
    cenarioOkidogi(['Fighting', 'Fighting', 'Darkness']);
  assert.equal(hpMax(state, okidogi), 230);
  const previa = preverDanoAtaque(state, 0, 0);
  assert.equal(previa.ativo.min, 170);
  assert.equal(previa.ativo.max, 170);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(defensor.dano, 170);
});

test('auditoria: Victini/Lilligant dano extra de tipo/evolução', () => {
  assert.equal(efeitos['sv08-021'].habilidades[0].passiva,
    'danoExtraEvolucaoTipoSeus:Fire:10');
  assert.equal(efeitos['sv09-007'].habilidades[0].passiva,
    'danoExtraTiposSeus:Grass,Fire:20');
  // Lilligant no banco: Bulbasaur (Grama) bate 10 + 20 = 30.
  const { state, defensor } = cenarioOkidogi([]);
  const bulbasaur = mkPoke('me01-001', ['Grass']);
  state.jogadores[0].ativo = bulbasaur;
  state.jogadores[0].banco = [mkPoke('sv09-007', [])];
  assert.equal(preverDanoAtaque(state, 0, 0).ativo.min, 30);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(defensor.dano, 30);
  // Gerador emite o formato combinado/novo (não volta o bug).
  const gerador = texto('../tools/gerar-efeitos-auto.mjs');
  assert.match(gerador, /hpExtraSeEnergiaTipo:\$\{TIPO\[m\[1\]\]\}:\$\{m\[2\]\}:\$\{m\[3\]\}/);
  assert.match(gerador, /danoExtraEvolucaoTipoSeus/);
  assert.match(gerador, /danoExtraTiposSeus/);
});
