// Auditoria fuzz de legalidade/robustez dos decks gerados
// (2026-12-28, agente de construção de decks): especialista em
// todos os tipos × dificuldades (incl. Nivelado) × formatos com
// sementes fixas, auto-deck por elementos e três decks do Rival
// com coleções cheia/esparsas. Por deck: 60 cartas, máx. 4 por
// nome (Energia Básica isenta), ≥1 Básico, máx. 1 ACE SPEC, só
// cartas legais no formato e dentro da coleção, sem id
// desconhecido/duplicado, linha evolutiva completa (ou Doce
// Raro pulando o Estágio 1), atacante principal com ataque
// pagável pelas Energias do deck e Apoiadores em faixa sã.
// Bug achado pelo fuzz: a impressão de tema do especialista
// trocava o principal por impressão de outro tipo sem ataque
// pagável (Ariados Escuridão -> Grama, semente 9005).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  gerarDeckEspecialista, DIFICULDADES, TIPOS_OPONENTE,
} from '../jogo/js/core/especialista.js';
import { montarAutoDeck } from '../jogo/js/core/autodeck.js';
import { montarTresDecksRival } from '../jogo/js/core/rival.js';
import { isAceSpec, isBasicEnergyEntry } from '../jogo/js/core/decks.js';
import { cardFormats } from '../jogo/js/core/format.js';
import { canonicalEnergyType } from '../jogo/js/core/energy.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
const listas = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;
const colecoes = JSON.parse(texto('../jogo/data/colecoes.json'));
const cheia = Object.fromEntries(
  Object.keys(en).map((id) => [id, { normal: 4 }]));

function rngSemeado(seed) {
  let estado = seed;
  return () => {
    estado |= 0;
    estado = (estado + 0x6D2B79F5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function colecaoAleatoria(seed, fracao) {
  const rng = rngSemeado(seed);
  const colecao = {};
  for (const id of Object.keys(en)) {
    if (rng() < fracao) colecao[id] = { normal: 1 + Math.floor(rng() * 4) };
  }
  return colecao;
}

// Legalidade completa de um deck gerado. principal: nome do
// atacante principal (só especialista); colecao: limite de posse
// (auto-deck/Rival); apoiadoresMax: molde competitivo real pode
// passar da faixa do gerador genérico (lista real com 18-20).
function assertDeckLegal(cartas, contexto, {
  formato = null, colecao = null, principal = null,
  apoiadoresMax = 14,
} = {}) {
  const ids = new Set();
  const porNome = new Map();
  const tiposEnergia = new Set();
  let total = 0;
  let basicos = 0;
  let aceSpec = 0;
  let apoiadores = 0;
  for (const e of cartas) {
    assert.ok(!ids.has(e.id), `${contexto}: id duplicado ${e.id}`);
    ids.add(e.id);
    assert.ok(Number.isInteger(e.quantidade) && e.quantidade > 0,
      `${contexto}: quantidade inválida ${e.id} x${e.quantidade}`);
    total += e.quantidade;
    const card = en[e.id];
    assert.ok(card, `${contexto}: id desconhecido ${e.id}`);
    if (!isBasicEnergyEntry(e.id, card)) {
      porNome.set(card.name, (porNome.get(card.name) || 0) + e.quantidade);
    }
    if (card.category === 'Pokemon' && card.stage === 'Basic') {
      basicos += e.quantidade;
    }
    if (isAceSpec(card)) aceSpec += e.quantidade;
    if (card.trainerType === 'Supporter') apoiadores += e.quantidade;
    if (formato) {
      assert.ok(cardFormats(card)[formato],
        `${contexto}: ${card.name} (${e.id}) fora do ${formato}`);
    }
    if (card.category === 'Energy') {
      for (const t of card.types || []) {
        tiposEnergia.add(canonicalEnergyType(t));
      }
      if (/provides every type/i.test(card.effect || '')) {
        for (const t of TIPOS_OPONENTE) tiposEnergia.add(t);
      }
      const simbolo = {
        G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning',
        P: 'Psychic', F: 'Fighting', D: 'Darkness', M: 'Metal',
      };
      for (const m of (card.effect || '')
        .matchAll(/provides \{([A-Z])\}/g)) {
        if (simbolo[m[1]]) tiposEnergia.add(simbolo[m[1]]);
      }
    }
    if (colecao && !isBasicEnergyEntry(e.id, card)) {
      const possuidas = colecao[e.id]
        ? Object.values(colecao[e.id]).reduce((s, x) => s + (+x || 0), 0)
        : 0;
      assert.ok(e.quantidade <= possuidas,
        `${contexto}: ${e.id} x${e.quantidade} > coleção ${possuidas}`);
    }
  }
  assert.equal(total, 60, `${contexto}: total ${total}`);
  for (const [nome, qtd] of porNome) {
    assert.ok(qtd <= 4, `${contexto}: ${nome} x${qtd}`);
  }
  assert.ok(basicos >= 1, `${contexto}: sem Básico`);
  assert.ok(aceSpec <= 1, `${contexto}: ACE SPEC x${aceSpec}`);
  assert.ok(apoiadores >= 4 && apoiadores <= apoiadoresMax,
    `${contexto}: Apoiadores ${apoiadores}`);
  // Linha evolutiva: cópias da evolução nunca passam do ancestral
  // (Estágio 2 pode pular o Estágio 1 com Doce Raro, mas o Básico
  // continua obrigatório em quantidade suficiente).
  const temDoceRaro = cartas.some(
    (e) => /skipping the Stage 1/i.test(en[e.id]?.effect || ''));
  for (const e of cartas) {
    const card = en[e.id];
    if (!card.evolveFrom) continue;
    if ((porNome.get(card.evolveFrom) || 0) >= e.quantidade) continue;
    const estagio1 = Object.values(en)
      .find((c) => c.name === card.evolveFrom);
    const viaDoce = temDoceRaro && card.stage === 'Stage2'
      && estagio1?.evolveFrom
      && (porNome.get(estagio1.evolveFrom) || 0) >= e.quantidade;
    assert.ok(viaDoce,
      `${contexto}: ${card.name} x${e.quantidade} sem `
      + `${card.evolveFrom} suficiente`);
  }
  if (principal) {
    const entrada = cartas.find((e) => en[e.id]?.name === principal);
    assert.ok(entrada, `${contexto}: principal ${principal} ausente`);
    const pagavel = (en[entrada.id].attacks || []).some((ataque) =>
      (ataque.cost || []).every((custo) => {
        const tipo = canonicalEnergyType(custo);
        return tipo === 'Colorless' || tiposEnergia.has(tipo);
      }));
    assert.ok(pagavel,
      `${contexto}: principal ${principal} (${entrada.id}) sem `
      + 'ataque pagável pelas Energias do deck');
  }
}

test('fuzz especialista: tipos × dificuldades × formatos legais', () => {
  const deckJogador = gerarDeckEspecialista({
    cardsById: en, efeitos, dificuldade: 'dificil', tipo: 'Fire',
    rng: rngSemeado(1), colecoes,
  }).cartas;
  let decks = 0;
  for (const dificuldade of DIFICULDADES) {
    for (const tipo of TIPOS_OPONENTE) {
      for (let s = 0; s < 3; s++) {
        const seed = 1000 + s * 7919 + tipo.length * 131
          + dificuldade.length * 17;
        const deck = gerarDeckEspecialista({
          cardsById: en, efeitos, dificuldade, tipo,
          formato: s === 2 ? 'expandido' : 'padrao',
          rng: rngSemeado(seed), colecoes, deckJogador,
        });
        assertDeckLegal(deck.cartas,
          `especialista ${dificuldade}/${tipo}/seed${seed}`,
          { formato: deck.formato, principal: deck.arquetipo });
        decks++;
      }
    }
  }
  assert.equal(decks, DIFICULDADES.length * TIPOS_OPONENTE.length * 3);
});

test('fuzz especialista: impressão de tema não quebra o principal', () => {
  // Regressão da semente 9005: Fácil/Escuridão com tema trocava o
  // Ariados Escuridão (ataque Escuridão/Incolor) pelo Ariados
  // Grama (ataque só Grama, salvo pela habilidade) como principal.
  const deck = gerarDeckEspecialista({
    cardsById: en, efeitos, dificuldade: 'facil', tipo: 'aleatorio',
    rng: rngSemeado(9005), colecoes,
  });
  assertDeckLegal(deck.cartas, 'especialista seed9005',
    { formato: 'padrao', principal: deck.arquetipo });
  // rng extremos não travam nem quebram o total.
  for (const rng of [() => 0, () => 0.999999, () => 1]) {
    for (const tipo of TIPOS_OPONENTE) {
      const extremo = gerarDeckEspecialista({
        cardsById: en, efeitos, dificuldade: 'lendario', tipo,
        rng, colecoes,
      });
      assertDeckLegal(extremo.cartas, `especialista rng extremo ${tipo}`,
        { formato: 'padrao', principal: extremo.arquetipo });
    }
  }
});

test('fuzz auto-deck: elementos × formatos × coleções legais', () => {
  const colecoesTeste = [
    ['cheia', cheia],
    ['esparsa30', colecaoAleatoria(42, 0.3)],
    ['esparsa60', colecaoAleatoria(99, 0.6)],
  ];
  const combinacoes = [
    ['Grass'], ['Fire'], ['Water'], ['Lightning'], ['Psychic'],
    ['Fighting'], ['Darkness'], ['Metal'], ['Dragon'], ['Colorless'],
    ['Grass', 'Fire'], ['Water', 'Darkness'], ['Dragon', 'Colorless'],
  ];
  let validos = 0;
  for (const formato of ['padrao', 'expandido']) {
    for (const tipos of combinacoes) {
      for (const [nome, colecao] of colecoesTeste) {
        const montagem = montarAutoDeck({
          colecao, tipos, formato, cardsById: en, efeitos,
          listasCompetitivas: listas,
        });
        if (!montagem.validacao.valido) {
          // Inválido nasce vazio, nunca deck parcial disfarçado.
          assert.equal(montagem.cartas.length, 0,
            `auto ${formato}/${tipos}/${nome} inválido não-vazio`);
          continue;
        }
        validos++;
        assertDeckLegal(montagem.cartas,
          `auto ${formato}/${tipos}/${nome} ${montagem.origem}`,
          // Molde competitivo segue a lista real (até 20 Apoiadores).
          { formato, colecao, apoiadoresMax: 20 });
      }
    }
  }
  assert.ok(validos > 40, `auto-decks válidos ${validos}`);
});

test('fuzz rival: três decks legais dentro do inventário', () => {
  const deckJogador = gerarDeckEspecialista({
    cardsById: en, efeitos, dificuldade: 'medio', tipo: 'Water',
    rng: rngSemeado(2), colecoes,
  }).cartas;
  let validos = 0;
  for (const [nome, inventario] of [
    ['cheia', cheia],
    ['esparsa30', colecaoAleatoria(42, 0.3)],
    ['esparsa60', colecaoAleatoria(99, 0.6)],
  ]) {
    for (const tipo of ['grama', 'fogo', 'agua']) {
      const tres = montarTresDecksRival({
        inventario, tipo, cardsById: en, efeitos, deckJogador,
        listasCompetitivas: listas,
      });
      for (const candidato of [tres.favorito, tres.modular,
        tres.competitivo]) {
        if (!candidato?.validacao?.valido) continue;
        validos++;
        assertDeckLegal(candidato.cartas,
          `rival ${nome}/${tipo}/${candidato.tipo}`,
          { colecao: inventario, apoiadoresMax: 20 });
      }
    }
  }
  assert.ok(validos > 15, `decks do Rival válidos ${validos}`);
});
