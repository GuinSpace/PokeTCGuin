// v0.12.2 — promo como recompensa de vitória em qualquer batalha da
// Carreira: chance por dificuldade/faixa (5/15/30/60/100), Rival
// +10 p.p. (15/25/40/70/100), Espelho pela faixa do deck dele,
// Nivelado/competitivo pela faixa avaliada; derrota/desistência sem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  RECOMPENSAS_DIFICULDADE, chancePromoFaixa, promosDoCatalogo,
  sortearPromoRecompensa, recompensaEspecialista, recompensaRivalFaixa,
} from '../jogo/js/core/especialista.js';
import {
  applyBattleReward, registrarHistoricoBatalha,
} from '../jogo/js/core/save.js';
import { collectionCount } from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const en = ler('../jogo/data/cartas.en.json');
const promos = promosDoCatalogo(en);
const FAIXAS = ['facil', 'medio', 'dificil', 'experiente', 'lendario'];

test('tabela de chance de promo por dificuldade e Rival +10 p.p.', () => {
  assert.deepEqual(FAIXAS.map((f) => RECOMPENSAS_DIFICULDADE[f].chancePromo),
    [0.05, 0.15, 0.30, 0.60, 1]);
  assert.deepEqual(FAIXAS.map((f) => chancePromoFaixa(f)),
    [0.05, 0.15, 0.30, 0.60, 1]);
  assert.deepEqual(FAIXAS.map((f) => chancePromoFaixa(f, { rival: true })),
    [0.15, 0.25, 0.40, 0.70, 1]);
  assert.deepEqual(FAIXAS.map((f) => recompensaRivalFaixa(f).chancePromo),
    [0.15, 0.25, 0.40, 0.70, 1]);
  assert.equal(chancePromoFaixa('nivelado'), 0);
});

test('pool: as 223 promos legais svp/mep do catálogo', () => {
  assert.equal(promos.length, 223);
  assert.ok(promos.every((id) => ['svp', 'mep'].includes(en[id].setId)));
});

test('pool: só promo legal no Padrão, nunca só do Expandido', async () => {
  const { cardFormats } = await import('../jogo/js/core/format.js');
  // Todas as 223 atuais são do Padrão (marcas H/I/J).
  assert.ok(promos.every((id) => cardFormats(en[id]).padrao));
  // Promo hipotética só do Expandido (marca fora do Padrão) e
  // carta não-promo do Padrão ficam fora do pool.
  const sintetico = {
    'svp-999': { id: 'svp-999', setId: 'svp', regulationMark: 'G',
      legal: { expanded: true } },
    'mep-999': { id: 'mep-999', setId: 'mep', regulationMark: 'J',
      legal: { expanded: true } },
    'sv01-001': { id: 'sv01-001', setId: 'sv01', regulationMark: 'J',
      legal: { expanded: true } },
  };
  assert.deepEqual(promosDoCatalogo(sintetico), ['mep-999']);
});

test('sorteio: repetição permitida, sem excluir as que já tem', () => {
  // Mesmo rng sorteia a mesma promo duas vezes seguidas: o pool
  // não filtra pela coleção do jogador.
  const sorteio = () => sortearPromoRecompensa({
    faixa: 'lendario', vitoria: true, promos,
    rng: (() => { const v = [0, 0]; return () => v.shift(); })(),
  }).promoId;
  assert.equal(sorteio(), sorteio());
});

test('sorteio: só vitória; Lendário 100% mesmo com rng no teto', () => {
  const teto = () => 0.999999;
  for (const faixa of FAIXAS) {
    assert.equal(sortearPromoRecompensa({
      faixa, vitoria: false, promos, rng: () => 0 }).promoId, null);
    assert.equal(sortearPromoRecompensa({
      faixa, vitoria: true, desistiu: true, promos, rng: () => 0 }).promoId,
      null);
  }
  const lendario = sortearPromoRecompensa({
    faixa: 'lendario', vitoria: true, promos, rng: teto });
  assert.ok(promos.includes(lendario.promoId));
  // Fácil: abaixo de 5% ganha, acima não.
  assert.ok(sortearPromoRecompensa({
    faixa: 'facil', vitoria: true, promos,
    rng: (() => { const v = [0.049, 0]; return () => v.shift(); })(),
  }).promoId);
  assert.equal(sortearPromoRecompensa({
    faixa: 'facil', vitoria: true, promos, rng: () => 0.05 }).promoId, null);
  // Rival Fácil 15%: 0,14 ganha (não ganharia sem o bônus).
  assert.ok(sortearPromoRecompensa({
    faixa: 'facil', vitoria: true, rival: true, promos,
    rng: (() => { const v = [0.14, 0]; return () => v.shift(); })(),
  }).promoId);
});

test('distribuição simulada bate com a tabela (semente fixa)', () => {
  let seed = 123456789;
  const rng = () => { // mulberry32
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (const [faixa, rival, esperado] of [
    ['facil', false, 0.05], ['dificil', false, 0.30],
    ['experiente', true, 0.70], ['lendario', false, 1],
  ]) {
    const N = 20000;
    let ganhos = 0;
    for (let i = 0; i < N; i++) {
      if (sortearPromoRecompensa({ faixa, vitoria: true, rival, promos, rng })
        .promoId) ganhos++;
    }
    assert.ok(Math.abs(ganhos / N - esperado) < 0.015,
      `${faixa} rival=${rival}: ${ganhos / N} vs ${esperado}`);
  }
});

test('recompensaEspecialista carrega promoId/chancePromo', () => {
  const vitoria = recompensaEspecialista({
    faixa: 'lendario', vitoria: true, promos, rng: () => 0.5 });
  assert.ok(promos.includes(vitoria.promoId));
  assert.equal(vitoria.chancePromo, 1);
  const derrota = recompensaEspecialista({
    faixa: 'lendario', vitoria: false, promos, rng: () => 0 });
  assert.equal(derrota.promoId, null);
  const desistiu = recompensaEspecialista({
    faixa: 'lendario', vitoria: false, desistiu: true, promos,
    rng: () => 0 });
  assert.deepEqual([desistiu.moedas, desistiu.promoId], [0, null]);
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

test('crédito: promo entra 1× na coleção, sem espelho p/ o rival', () => {
  const dados = carreiraFake();
  const promoId = promos[0];
  const r = applyBattleReward(dados, {
    vitoria: true, tipoBatalha: 'rival', promoId,
    recompensaPronta: { moedas: 375, pacotes: 1, colecoesPacotes: ['me06'] },
  });
  assert.equal(r.promoId, promoId);
  assert.equal(collectionCount(dados.colecao, promoId), 1);
  // Pacote espelha como sempre; promo NÃO vai p/ o inventário do rival.
  assert.equal(dados.carreira.rival.pacotesCredito, 1);
  assert.deepEqual(dados.carreira.rival.inventario, {});
  // Derrota/desistência nunca creditam, mesmo com promoId vindo.
  for (const opcoes of [{ vitoria: false }, { vitoria: false, desistiu: true }]) {
    const d2 = carreiraFake();
    const r2 = applyBattleReward(d2, {
      ...opcoes, tipoBatalha: 'espelho', promoId });
    assert.equal(r2.promoId, null);
    assert.equal(collectionCount(d2.colecao, promoId), 0);
  }
});

test('Espelho: moedas da tabela antiga + promo pela faixa do deck', () => {
  const dados = carreiraFake();
  const { promoId } = sortearPromoRecompensa({
    faixa: 'experiente', vitoria: true, promos,
    rng: (() => { const v = [0.5, 0]; return () => v.shift(); })() });
  const r = applyBattleReward(dados, {
    vitoria: true, tipoBatalha: 'espelho', promoId,
    colecaoPacotes: 'me06' });
  assert.deepEqual([r.moedas, r.pacotes], [400, 1]);
  assert.equal(collectionCount(dados.colecao, promoId), 1);
});

test('histórico registra a promo ganha', () => {
  const dados = carreiraFake();
  registrarHistoricoBatalha(dados, {
    tipo: 'aleatoria', vitoria: true,
    recompensa: { moedas: 900, pacotes: 3, promoId: promos[1] } });
  assert.equal(dados.historicoBatalhas[0].recompensa.promoId, promos[1]);
});

test('textos da promo e versão nas 6 línguas', () => {
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    assert.equal(STRINGS[lingua].version, 'v0.17.2', lingua);
    assert.match(STRINGS[lingua].chancePromo, /\{n\} ?%/, lingua);
    assert.match(STRINGS[lingua].recompensaPromoRecebida, /\{nome\}/, lingua);
  }
  const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url),
    'utf8');
  // v0.15.0: chance de promo NÃO aparece nas telas (só a promo
  // recebida, no banner de fim e no histórico).
  const telaBatalhar = main.slice(main.indexOf('function telaBatalhaIA'),
    main.indexOf('// ---------- Histórico'));
  assert.ok(!telaBatalhar.includes('chancePromo'));
  assert.match(main, /meta\.faixaPromo/);
  assert.match(main, /recompensaPromoRecebida/);
});
