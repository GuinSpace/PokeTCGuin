// Consistência do montador Rival/Auto-deck (pedido do Guinsilva
// ao mandar a lista do auto-deck de Grama dele: 22 Pokémon com 12
// singleton, duas linhas de Estágio 2 em 1/1/1, 13 Treinadores
// singleton e 18 Energias). Linha frágil paga na montagem e na
// avaliação; cópia repetida da linha principal e busca/compra/
// Doce Raro repetidos valem mais que topo único novo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { montarAutoDeck } from '../jogo/js/core/autodeck.js';
import {
  montarDeckRival, montarTresDecksRival,
} from '../jogo/js/core/rival.js';
import {
  avaliarDeck, analisarConsistenciaDeck,
} from '../jogo/js/core/especialista.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
const listas = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;

// Lista exata que o Guinsilva mandou (ids/quantidades).
const ITENS_DELE = [
  ['sv06-025', 1], ['me02.5-177', 1], ['me03-062', 1],
  ['me06-001', 3], ['sv10-026', 3], ['me02-008', 2],
  ['me06-009', 2], ['me03-063', 1], ['sv07-118', 1],
  ['sv06-003', 1], ['sv10-016', 1], ['me06-086', 1],
  ['sv06-018', 1], ['me06-087', 1], ['me06-088', 1],
  ['sv07-014', 1], ['sv06-165', 1], ['me01-119', 2],
  ['sv06-144', 1], ['me04-076', 1], ['sv06-145', 1],
  ['sv06-157', 1], ['sv09-146', 1], ['sv06-160', 1],
  ['sv06-143', 1], ['me03-081', 1], ['me02.5-198', 1],
  ['sv08-189', 1], ['me02.5-184', 1], ['me03-072', 2],
  ['me01-131', 2], ['sv09-153', 1], ['me01-126', 1],
  ['me03-086', 1], ['sv06-166', 1],
];
const colecaoDele = Object.fromEntries(
  ITENS_DELE.map(([id, q]) => [id, { normal: q }]));
const deckAntigoDele = [
  ...ITENS_DELE.map(([id, quantidade]) => ({ id, quantidade })),
  { id: 'mee-001', quantidade: 16 },
];
// Mesma coleção com repetições plausíveis do núcleo e da busca:
// é onde concentrar cópias tem espaço p/ acontecer.
const colecaoEnriquecida = { ...colecaoDele };
for (const [id, q] of [
  ['me06-001', 4], ['sv10-026', 4], ['sv06-025', 2],
  ['me01-131', 4], ['me02.5-184', 4], ['me01-119', 4],
  ['sv06-145', 4], ['sv09-146', 3], ['sv10-016', 3],
  ['sv06-018', 3], ['sv07-014', 2], ['me03-086', 2],
]) colecaoEnriquecida[id] = { normal: q };

test('consistência: avaliação cobra linha 1/1/1 do deck dele', () => {
  const analise = analisarConsistenciaDeck(deckAntigoDele,
    { cardsById: en });
  assert.equal(analise.linhasEstagio2, 2);
  assert.equal(analise.linhas111, 2);
  assert.equal(analise.singletonPokemon, 12);
  assert.ok(analise.penalidade >= 80,
    `penalidade ${analise.penalidade}`);
  const avaliacao = avaliarDeck(deckAntigoDele,
    { cardsById: en, efeitos });
  assert.equal(avaliacao.detalhes.penalidadeConsistencia,
    analise.penalidade);
});

test('consistência: auto-deck da coleção dele corta linha frágil', () => {
  const m = montarAutoDeck({
    colecao: colecaoDele, tipos: ['Grass'], cardsById: en,
    efeitos, listasCompetitivas: listas,
  });
  assert.ok(m.validacao.valido, m.validacao.erros.join(','));
  const analise = analisarConsistenciaDeck(m.cartas, { cardsById: en });
  // Antes: 2 linhas 1/1/1 e 12 Pokémon singleton. Agora no
  // máximo 1 linha 1/1/1 (a coleção exata não tem alternativa
  // p/ a outra) e singleton de Pokémon cai.
  assert.ok(analise.linhas111 <= 1, JSON.stringify(analise));
  assert.ok(analise.singletonPokemon < 12, JSON.stringify(analise));
});

test('consistência: com repetições, concentra e busca sobe', () => {
  const m = montarAutoDeck({
    colecao: colecaoEnriquecida, tipos: ['Grass'], cardsById: en,
    efeitos, listasCompetitivas: listas,
  });
  assert.ok(m.validacao.valido, m.validacao.erros.join(','));
  const analise = analisarConsistenciaDeck(m.cartas, { cardsById: en });
  assert.equal(analise.linhas111, 0, JSON.stringify(analise));
  assert.ok(analise.singletonPokemon <= 5, JSON.stringify(analise));
  assert.ok(analise.singletonTreinador <= 8, JSON.stringify(analise));
  assert.ok(analise.buscaCompra >= 14, JSON.stringify(analise));
  assert.ok(analise.energias <= 16, JSON.stringify(analise));
  // Linha principal concentrada em vez de segunda linha 1/1/1:
  // Applin/Dipplin repetidos e Talonflame fora.
  const qtd = (nome) => m.cartas
    .filter((e) => en[e.id]?.name === nome)
    .reduce((s, e) => s + e.quantidade, 0);
  assert.ok(qtd('Applin') >= 2 && qtd('Dipplin') >= 2);
  assert.equal(qtd('Talonflame ex'), 0);
});

test('consistência: Rival Favorito/Modular respeitam teto de linhas', () => {
  const cheia = Object.fromEntries(
    Object.keys(en).map((id) => [id, { normal: 4 }]));
  const favorito = montarDeckRival({
    inventario: cheia, tipo: 'grama', cardsById: en, efeitos,
  });
  assert.ok(favorito.validacao.valido);
  const analiseFav = analisarConsistenciaDeck(favorito.cartas,
    { cardsById: en });
  assert.ok(analiseFav.linhasEstagio2 <= 2, JSON.stringify(analiseFav));
  assert.equal(analiseFav.linhas111, 0);
  const tres = montarTresDecksRival({
    inventario: cheia, tipo: 'grama', cardsById: en, efeitos,
    deckJogador: deckAntigoDele, listasCompetitivas: listas,
  });
  for (const candidato of [tres.favorito, tres.modular]) {
    assert.ok(candidato.validacao.valido);
    const analise = analisarConsistenciaDeck(candidato.cartas,
      { cardsById: en });
    assert.ok(analise.linhasEstagio2 <= 3,
      `${candidato.tipo} ${JSON.stringify(analise)}`);
    assert.equal(analise.linhas111, 0, candidato.tipo);
  }
  // Competitivo: molde preservado quando ele tem a lista.
  assert.ok(tres.competitivo);
  assert.ok(tres.competitivo.fidelidade >= 0.9,
    `fidelidade ${tres.competitivo.fidelidade}`);
});

test('consistência: Doce Raro só com Estágio 2 no deck', () => {
  // Coleção real do Guinsilva (save enviado): auto-decks de um
  // elemento só vinham com 2 Doce Raro e nenhum Estágio 2.
  for (const tipos of [['Grass'], ['Fire'], ['Water']]) {
    const m = montarAutoDeck({
      colecao: colecaoEnriquecida, tipos, cardsById: en,
      efeitos, listasCompetitivas: listas,
    });
    const analise = analisarConsistenciaDeck(m.cartas, { cardsById: en });
    if (!analise.linhasEstagio2) assert.equal(analise.doceRaro, 0, tipos[0]);
  }
  const rival = montarDeckRival({
    inventario: colecaoEnriquecida, tipo: 'grama',
    cardsById: en, efeitos,
  });
  const analise = analisarConsistenciaDeck(rival.cartas, { cardsById: en });
  if (!analise.linhasEstagio2) assert.equal(analise.doceRaro, 0);
});
