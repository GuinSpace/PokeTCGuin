import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaultProfile, normalizarPerfil, validateProfile, createCareerFile, validateCareerFile, SCHEMA_VERSION } from '../jogo/js/core/save.js';
import { fallbackChain, pickLocalized } from '../jogo/js/core/i18n.js';
import { cardFormats, deckBadge, matchesFormatFilter } from '../jogo/js/core/format.js';
import { rivalTypeFor } from '../jogo/js/core/rival.js';
import { validateEffectBlock } from '../jogo/js/core/effects.js';

const decksIniciais = JSON.parse(readFileSync(new URL('../jogo/data/decks-iniciais.json', import.meta.url)));
const catalogoEn = JSON.parse(readFileSync(new URL('../jogo/data/cartas.en.json', import.meta.url)));
const catalogoPt = JSON.parse(readFileSync(new URL('../jogo/data/cartas.pt-BR.json', import.meta.url)));

test('save padrão é válido e versionado', () => {
  const save = defaultProfile();
  assert.equal(save.versao, SCHEMA_VERSION);
  assert.equal(save.configuracoes.lingua, 'pt-BR');
  assert.equal('nomeJogador' in save.configuracoes, false,
    'sem resíduo nomeJogador no perfil (v0.11.5)');
  assert.deepEqual(validateProfile(save), []);
});

test('perfil atual normaliza campos e corrige língua inválida', () => {
  const save = normalizarPerfil({ versao: SCHEMA_VERSION, tipo: 'perfil', configuracoes: { lingua: 'ja' } });
  assert.equal(save.versao, SCHEMA_VERSION);
  assert.equal(save.configuracoes.lingua, 'pt-BR');
  assert.equal('nomeJogador' in save.configuracoes, false,
    'sem resíduo nomeJogador no perfil (v0.11.5)');
  assert.equal(save.configuracoes.nomeRival, 'Rival');
  assert.deepEqual(validateProfile(save), []);
  assert.deepEqual(validateProfile(normalizarPerfil(null)), []);
  // Save de versão antiga não é migrado: cai no perfil padrão.
  assert.equal(normalizarPerfil({ versao: 0, configuracoes: { lingua: 'en' } }).configuracoes.lingua, 'pt-BR');
});

test('fallback de língua mantém o mesmo ID de carta', () => {
  assert.deepEqual(fallbackChain('fr').slice(0, 3), ['fr', 'pt-BR', 'en']);
  const catalogs = { 'pt-BR': catalogoPt, en: catalogoEn, fr: {} };
  const loc = pickLocalized(catalogs, 'me06-001', 'fr');
  assert.equal(loc.card.id, 'me06-001');
  assert.equal(loc.langUsed, 'pt-BR'); // fr vazio -> cai para português
  const locEn = pickLocalized(catalogs, 'me06-001', 'en');
  assert.equal(locEn.langUsed, 'en');
  assert.equal(locEn.card.id, loc.card.id);
});

test('selo de formato: marca J é Padrão, marca antiga é Expandido', () => {
  const atual = Object.values(catalogoEn).find((c) => c.regulationMark === 'J');
  assert.equal(cardFormats(atual).padrao, true);
  const antiga = { ...atual, regulationMark: 'F' };
  assert.equal(cardFormats(antiga).padrao, false);
  assert.equal(cardFormats(antiga).expandido, true);
  assert.equal(matchesFormatFilter(antiga, 'padrao'), false);
  assert.equal(matchesFormatFilter(antiga, 'expandido'), true);
  assert.equal(matchesFormatFilter(antiga, 'todas'), false);
});

test('deck inicial tem 60 cartas e selo Válido no Padrão', () => {
  for (const tipo of ['grama', 'fogo', 'agua']) {
    const badge = deckBadge(decksIniciais[tipo].cartas, catalogoEn);
    assert.equal(badge.total, 60, tipo);
    assert.equal(badge.selo, 'padrao', `${tipo}: ${badge.problems.join('; ')}`);
  }
});

test('deck com carta fora do Padrão vira Expandido', () => {
  const deck = structuredClone(decksIniciais.grama.cartas);
  const idAntiga = deck[0].id;
  const catalogo = structuredClone(catalogoEn);
  catalogo[idAntiga] = { ...catalogo[idAntiga], regulationMark: 'F' };
  const badge = deckBadge(deck, catalogo);
  assert.equal(badge.selo, 'expandido');
  assert.ok(badge.foraDoPadrao.includes(idAntiga));
});

test('rival escolhe o tipo forte contra o escolhido', () => {
  assert.equal(rivalTypeFor('grama'), 'fogo');
  assert.equal(rivalTypeFor('fogo'), 'agua');
  assert.equal(rivalTypeFor('agua'), 'grama');
});

test('criar Carreira: 1.000 moedas, 5 pacotes, rival espelhado', () => {
  const file = createCareerFile({
    nome: 'Teste', nomeRival: 'Azul', tipo: 'grama',
    starterDecks: decksIniciais, colecaoPacotes: 'me06',
  });
  assert.equal(file.carreira.moedas, 1000);
  assert.equal(file.carreira.pacotes[0].quantidade, 5);
  assert.equal(file.carreira.rival.tipo, 'fogo');
  assert.equal(file.carreira.rival.nome, 'Azul');
  assert.equal(file.decksCarreira.length, 1);
  assert.deepEqual(validateCareerFile(file), []);
});

test('Oficina: bloco de efeito válido e inválido', () => {
  const valido = {
    carta: 'me06-008',
    habilidade: {
      gatilho: 'ativada',
      limite: 'uma_vez_por_turno',
      acoes: [{ tipo: 'comprar_cartas', quantidade: 2, alvo: 'jogador' }],
    },
  };
  assert.deepEqual(validateEffectBlock(valido), []);
  const invalido = { habilidade: { gatilho: 'quando_quiser', acoes: [{ tipo: 'explodir' }] } };
  const erros = validateEffectBlock(invalido);
  assert.ok(erros.length >= 3);
});
