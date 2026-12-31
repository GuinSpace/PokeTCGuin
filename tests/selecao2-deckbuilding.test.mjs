// Seleção 2 do Guinsilva, d2+d5 (2026-12-28):
// - d2: no auto-deck, molde competitivo com fidelidade alta
//   (>= 0,75) só vence o genérico se a força já descontada a
//   infidelidade for >= 70% da força do genérico; molde
//   fraco/stall fiel à lista (Toucannon ~580 x genérico ~1500)
//   não vence mais só pela fidelidade.
// - d5: Competitivo do Rival só concorre com fidelidade >= 0,5
//   (FIDELIDADE_MINIMA_COMPETITIVO_RIVAL, mesmo piso do auto-deck);
//   abaixo disso o candidato é descartado e, sem nenhum acima do
//   piso, montarDeckCompetitivoRival devolve null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  montarAutoDeck, tiposEnergiaAutoDeck,
  FIDELIDADE_ALTA_MOLDE_AUTO_DECK,
  FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK,
} from '../jogo/js/core/autodeck.js';
import {
  montarDeckCompetitivoRival,
  FIDELIDADE_MINIMA_COMPETITIVO_RIVAL,
} from '../jogo/js/core/rival.js';
import { avaliarDeck } from '../jogo/js/core/especialista.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
const listas = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;
const cheia = Object.fromEntries(
  Object.keys(en).map((id) => [id, { normal: 4 }]));
const listasDoArquetipo = (arquetipo) =>
  listas.filter((l) => l.arquetipo === arquetipo);
// Mesma conta do auto-deck: força avaliada menos o desconto da
// infidelidade (420 x (1 - fidelidade)^1,5).
const forcaDescontada = (candidato) =>
  avaliarDeck(candidato.cartas, { cardsById: en, efeitos }).pontos
  - Math.round(420 * Math.pow(1 - candidato.fidelidade, 1.5));
const candidatoDireto = (tipo, arquetipo, inventario = cheia) =>
  montarDeckCompetitivoRival({
    inventario,
    tipo: tiposEnergiaAutoDeck([tipo],
      { colecao: inventario, cardsById: en })[0],
    cardsById: en, efeitos,
    listasCompetitivas: listasDoArquetipo(arquetipo),
  });

test('d2: limiares nomeados (fidelidade alta 0,75, força 70%)', () => {
  assert.equal(FIDELIDADE_ALTA_MOLDE_AUTO_DECK, 0.75);
  assert.equal(FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK, 0.7);
  assert.equal(FIDELIDADE_MINIMA_COMPETITIVO_RIVAL, 0.5);
});

test('d2: molde forte com fidelidade alta vence o genérico', () => {
  // Coleção cheia, só listas Mega Camerupt: fidelidade alta e
  // força descontada entre 70% e 100% do genérico de Fogo — vence
  // pela fidelidade alta com força mínima, não por avaliar mais.
  const generico = montarAutoDeck({
    colecao: cheia, tipos: ['Fire'], cardsById: en, efeitos,
  });
  assert.equal(generico.origem, 'generico');
  assert.ok(generico.validacao.valido);
  const candidato = candidatoDireto('Fire', 'Mega Camerupt');
  assert.ok(candidato, 'molde Mega Camerupt monta');
  assert.ok(candidato.fidelidade >= FIDELIDADE_ALTA_MOLDE_AUTO_DECK,
    `fidelidade ${candidato.fidelidade}`);
  const forca = forcaDescontada(candidato);
  assert.ok(forca >= FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK
    * generico.forca, `força ${forca} x genérico ${generico.forca}`);
  // (Com o bônus de linha do d1 o molde pode até avaliar acima do
  // genérico; o que o d2 trava é o piso de 70% acima.)
  const montagem = montarAutoDeck({
    colecao: cheia, tipos: ['Fire'], cardsById: en, efeitos,
    listasCompetitivas: listasDoArquetipo('Mega Camerupt'),
  });
  assert.equal(montagem.origem, 'competitivo');
  assert.equal(montagem.arquetipo, 'Mega Camerupt');
  assert.ok(montagem.validacao.valido);
  assert.equal(montagem.forca, forca);
});

test('d2: molde fraco com fidelidade alta NÃO vence genérico forte', () => {
  // Toucannon (stall): fidelidade alta na coleção cheia, mas força
  // descontada muito abaixo de 70% do genérico Incolor — o
  // auto-deck fica com o genérico, sem mostrar origem na tela
  // (origem é só campo interno da montagem).
  const generico = montarAutoDeck({
    colecao: cheia, tipos: ['Colorless'], cardsById: en, efeitos,
  });
  assert.equal(generico.origem, 'generico');
  assert.ok(generico.validacao.valido);
  const candidato = candidatoDireto('Colorless', 'Toucannon');
  assert.ok(candidato, 'molde Toucannon monta');
  assert.ok(candidato.fidelidade >= FIDELIDADE_ALTA_MOLDE_AUTO_DECK,
    `fidelidade ${candidato.fidelidade}`);
  const forca = forcaDescontada(candidato);
  assert.ok(forca < FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK
    * generico.forca, `força ${forca} x genérico ${generico.forca}`);
  const montagem = montarAutoDeck({
    colecao: cheia, tipos: ['Colorless'], cardsById: en, efeitos,
    listasCompetitivas: listasDoArquetipo('Toucannon'),
  });
  assert.equal(montagem.origem, 'generico');
  assert.equal(montagem.arquetipo, null);
  assert.ok(montagem.validacao.valido);
  assert.equal(montagem.forca, generico.forca);
  assert.deepEqual(montagem.cartas, generico.cartas);
});

// Inventário cheio, mas sem os nomes do molde além dos primeiros
// `manter` nomes da lista Toucannon (fidelidade conta por nome):
// manter 10 media fidelidade 0,417 e manter 12 media 0,55 antes
// do d5 — um de cada lado do piso de 0,5.
function inventarioParcialToucannon(manter) {
  const lista = listasDoArquetipo('Toucannon')[0];
  assert.ok(lista, 'lista Toucannon na biblioteca');
  const nomesMolde = [...new Set(lista.cartas
    .filter((e) => !/^mee-/.test(e.id))
    .map((e) => en[e.id]?.name).filter(Boolean))];
  const manterNomes = new Set(nomesMolde.slice(0, manter));
  const inventario = Object.fromEntries(Object.entries(cheia)
    .filter(([id]) => !nomesMolde.includes(en[id]?.name)
      || manterNomes.has(en[id]?.name)));
  return { lista, inventario };
}

test('d5: competitivo com fidelidade < 0,5 não concorre (null)', () => {
  // Parcial abaixo do piso: os substitutos fechariam um deck
  // válido, mas o molde mal está na mão — não concorre.
  const parcial = inventarioParcialToucannon(10);
  assert.equal(montarDeckCompetitivoRival({
    inventario: parcial.inventario, tipo: 'fogo', cardsById: en,
    efeitos, listasCompetitivas: [parcial.lista],
  }), null);
  // Sem nenhum nome do molde: fidelidade 0, idem.
  const semMolde = inventarioParcialToucannon(0);
  assert.equal(montarDeckCompetitivoRival({
    inventario: semMolde.inventario, tipo: 'fogo', cardsById: en,
    efeitos, listasCompetitivas: [semMolde.lista],
  }), null);
  // Biblioteca inteira sem nenhum molde acima do piso também é
  // null quando o inventário não tem carta de lista nenhuma que
  // baste — aqui, inventário só de Energias Básicas (grátis não
  // contam como molde possuído além das da própria lista).
  assert.equal(montarDeckCompetitivoRival({
    inventario: {}, tipo: 'fogo', cardsById: en, efeitos,
    listasCompetitivas: listas,
  }), null);
});

test('d5: fidelidade >= 0,5 continua concorrendo', () => {
  // Logo acima do piso (media 0,55): continua concorrendo.
  const parcial = inventarioParcialToucannon(12);
  const acima = montarDeckCompetitivoRival({
    inventario: parcial.inventario, tipo: 'fogo', cardsById: en,
    efeitos, listasCompetitivas: [parcial.lista],
  });
  assert.ok(acima, 'molde acima do piso concorre');
  assert.ok(acima.fidelidade >= FIDELIDADE_MINIMA_COMPETITIVO_RIVAL,
    `fidelidade ${acima.fidelidade}`);
  assert.ok(acima.fidelidade < FIDELIDADE_ALTA_MOLDE_AUTO_DECK,
    'cenário é logo acima do piso, não fidelidade alta');
  assert.ok(acima.validacao.valido);
  // Coleção cheia com a biblioteca inteira: Competitivo monta com
  // fidelidade acima do piso, como antes do d5.
  const cheio = montarDeckCompetitivoRival({
    inventario: cheia, tipo: 'fogo', cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.ok(cheio, 'competitivo monta na coleção cheia');
  assert.ok(cheio.fidelidade >= FIDELIDADE_MINIMA_COMPETITIVO_RIVAL);
  assert.ok(cheio.validacao.valido);
});
