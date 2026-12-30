// d1/d3/c8 (2026-12-28): bônus de linha evolutiva completa no
// montador Rival/Auto-deck (calibrado em IA vs IA, ver
// BONUS_LINHA_COMPLETA_RIVAL), mínimo de 6 Básicos utilizáveis p/
// oferecer elemento no auto-deck e Rival ignorando Estágio 2 +
// Doce Raro sem o Estágio 1 no inventário (c8) nos três decks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  montarAutoDeck, tiposAutoDeckDisponiveis,
  basicosUtilizaveisAutoDeck, MIN_BASICOS_AUTO_DECK,
} from '../jogo/js/core/autodeck.js';
import {
  montarDeckRival, montarDeckModularRival,
  montarDeckCompetitivoRival, BONUS_LINHA_COMPLETA_RIVAL,
} from '../jogo/js/core/rival.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
const listas = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;
const cheia = Object.fromEntries(
  Object.keys(en).map((id) => [id, { normal: 4 }]));
const estagio = (id) => String(en[id]?.stage || '').replace(/\s+/g, '');
const qtdNome = (cartas, nome) => cartas
  .filter((e) => en[e.id]?.name === nome)
  .reduce((s, e) => s + e.quantidade, 0);
const evolucoes = (cartas) => cartas
  .filter((e) => estagio(e.id) === 'Stage1' || estagio(e.id) === 'Stage2')
  .reduce((s, e) => s + e.quantidade, 0);

test('d1: bônus ativo e linha completa entra concentrada', () => {
  assert.ok(BONUS_LINHA_COMPLETA_RIVAL > 0,
    'bônus calibrado em IA vs IA não pode voltar a 0');
  // Coleção cheia: sem bônus o Favorito é só Básico ex (0
  // evoluções); com o bônus calibrado cada tipo abre 1 linha
  // completa (evoluções no deck, teto de linhas respeitado).
  let evolucaoRepetida = false;
  for (const tipo of ['grama', 'fogo', 'agua']) {
    const sem = montarDeckRival({
      inventario: cheia, tipo, cardsById: en, efeitos,
      bonusLinhaCompleta: 0,
    });
    const com = montarDeckRival({
      inventario: cheia, tipo, cardsById: en, efeitos,
    });
    assert.ok(com.validacao.valido, tipo);
    assert.equal(evolucoes(sem.cartas), 0, `${tipo} sem bônus`);
    assert.ok(evolucoes(com.cartas) >= 2,
      `${tipo}: evoluções ${evolucoes(com.cartas)}`);
    if (com.cartas.some((e) => e.quantidade >= 2
      && (estagio(e.id) === 'Stage1' || estagio(e.id) === 'Stage2'))) {
      evolucaoRepetida = true;
    }
  }
  assert.ok(evolucaoRepetida,
    'alguma linha concentra evolução (>=2 cópias), não só singleton');
});

test('c8: sem nenhum Estágio 1, Rival ignora Estágio 2 e Doce Raro', () => {
  // Inventário cheio menos TODOS os Estágios 1: todo Estágio 2
  // vira órfão e o Doce Raro perde a linha que sustentava ele.
  const semEstagio1 = Object.fromEntries(Object.entries(cheia)
    .filter(([id]) => estagio(id) !== 'Stage1'));
  const favorito = montarDeckRival({
    inventario: semEstagio1, tipo: 'grama', cardsById: en, efeitos,
  });
  assert.ok(favorito.validacao.valido);
  assert.equal(favorito.cartas
    .filter((e) => estagio(e.id) === 'Stage2').length, 0,
  'Favorito sem Estágio 2 órfão');
  assert.equal(qtdNome(favorito.cartas, 'Rare Candy'), 0,
    'Favorito sem Doce Raro sem linha');
  const modular = montarDeckModularRival({
    inventario: semEstagio1, tipo: 'grama', cardsById: en, efeitos,
    deckJogador: favorito.cartas,
  });
  assert.equal(modular.cartas
    .filter((e) => estagio(e.id) === 'Stage2').length, 0,
  'Modular sem Estágio 2 órfão');
  assert.equal(qtdNome(modular.cartas, 'Rare Candy'), 0,
    'Modular sem Doce Raro sem linha');
  // Competitivo: nem o molde traz Estágio 2 órfão/Doce Raro.
  const competitivo = montarDeckCompetitivoRival({
    inventario: semEstagio1, tipo: 'grama', cardsById: en, efeitos,
    deckJogador: favorito.cartas, listasCompetitivas: listas,
  });
  assert.ok(competitivo, 'competitivo monta sem Estágio 1');
  assert.ok(competitivo.validacao.valido);
  assert.equal(competitivo.cartas
    .filter((e) => estagio(e.id) === 'Stage2').length, 0,
  'Competitivo sem Estágio 2 órfão');
  assert.equal(qtdNome(competitivo.cartas, 'Rare Candy'), 0,
    'Competitivo sem Doce Raro sem linha');
});

test('c8: com a linha completa, Estágio 2 e Doce Raro entram', () => {
  // Inventário enxuto centrado na linha do Mega Venusaur ex:
  // Básico + Estágio 1 + Estágio 2 + Doce Raro, tudo x4, mais
  // Treinadores de busca da coleção cheia.
  const inventario = {
    'me01-001': { normal: 4 }, // Bulbasaur
    'me01-002': { normal: 4 }, // Ivysaur
    'me01-003': { normal: 4 }, // Mega Venusaur ex
    'me01-125': { normal: 4 }, // Rare Candy
  };
  for (const [id, card] of Object.entries(en)) {
    if (card.category === 'Trainer' && card.legal?.standard
      && /search your deck|draw \d+ cards/i.test(card.effect || '')) {
      inventario[id] = { normal: 4 };
    }
  }
  const m = montarDeckRival({
    inventario, tipo: 'grama', cardsById: en, efeitos,
  });
  assert.ok(m.validacao.valido, m.validacao.erros.join(','));
  assert.ok(qtdNome(m.cartas, 'Mega Venusaur ex') >= 2,
    'Estágio 2 com linha entra');
  assert.ok(qtdNome(m.cartas, 'Rare Candy') >= 1,
    'Doce Raro com linha entra');
  assert.ok(qtdNome(m.cartas, 'Ivysaur')
    >= qtdNome(m.cartas, 'Mega Venusaur ex'),
  'linha nunca cresce p/ cima');
});

test('d3: elemento só é oferecido com 6+ Básicos utilizáveis', () => {
  assert.equal(MIN_BASICOS_AUTO_DECK, 6);
  // 5 Básicos utilizáveis de Grama (Heracross x4 + Shaymin x1) e
  // Treinadores de sobra: o deck até fecharia válido, mas Grama
  // não é oferecida. Com o 6º Básico, aparece.
  const treinadores = {};
  for (const [id, card] of Object.entries(en)) {
    if (card.category === 'Trainer' && card.legal?.standard) {
      treinadores[id] = { normal: 4 };
    }
  }
  const cinco = {
    ...treinadores,
    'me06-001': { normal: 4 }, // Heracross (Grama, custo Grama)
    'me06-008': { normal: 1 }, // Shaymin
  };
  assert.equal(basicosUtilizaveisAutoDeck('Grass', {
    colecao: cinco, formato: 'padrao', cardsById: en,
  }), 5);
  assert.ok(!tiposAutoDeckDisponiveis({
    colecao: cinco, formato: 'padrao', cardsById: en, efeitos,
    listasCompetitivas: listas,
  }).includes('Grass'), '5 Básicos: Grama fora da oferta');
  const seis = { ...cinco, 'me06-008': { normal: 2 } };
  assert.equal(basicosUtilizaveisAutoDeck('Grass', {
    colecao: seis, formato: 'padrao', cardsById: en,
  }), 6);
  assert.ok(tiposAutoDeckDisponiveis({
    colecao: seis, formato: 'padrao', cardsById: en, efeitos,
    listasCompetitivas: listas,
  }).includes('Grass'), '6 Básicos: Grama oferecida');
  // Teto de 4 por nome e formato: Genesect EX clássico conta 1
  // no Expandido e 0 no Padrão; arte repetida do mesmo nome não
  // passa de 4.
  assert.equal(basicosUtilizaveisAutoDeck('Grass', {
    colecao: { '30th-c-004': { normal: 4 } },
    formato: 'expandido', cardsById: en,
  }), 4);
  assert.equal(basicosUtilizaveisAutoDeck('Grass', {
    colecao: { '30th-c-004': { normal: 4 } },
    formato: 'padrao', cardsById: en,
  }), 0);
  // Montagem direta não muda: auto-deck existente continua
  // remontando mesmo abaixo do mínimo da oferta.
  const direto = montarAutoDeck({
    colecao: cinco, tipos: ['Grass'], formato: 'padrao',
    cardsById: en, efeitos, listasCompetitivas: listas,
  });
  assert.ok(direto.validacao.valido, direto.validacao.erros.join(','));
});
