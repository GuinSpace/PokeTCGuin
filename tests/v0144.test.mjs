// v0.14.4 — Pokémon de outro tipo sem Energia p/ atacar não entra
// mais no deck da IA: o caso do print era um deck Água Médio com a
// linha Cosmog/Cosmoem/Solgaleo (Metal) sem nenhuma Energia Metal —
// o Solgaleo entrava "pela habilidade", mas a habilidade dele busca
// Energia Metal Básica, que o deck não tinha. Regra aprovada:
// outro tipo só entra com ataque pagável pelas Energias do deck ou
// como apoio de habilidade útil sem atacar (e atacante ex/Mega ou
// de dano 100+ nunca entra só pela habilidade). Linha evolutiva
// inteira segue a regra: evolução impagável não entra nem arrasta
// os ancestrais. Vale p/ especialista (todas as dificuldades,
// Nivelado incluso) e p/ os três decks do rival.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  gerarDeckEspecialista, pokemonUtilizavelNoDeck,
  habilidadeUtilSemAtacar, TIPOS_OPONENTE,
} from '../jogo/js/core/especialista.js';
import {
  inicializarRival, montarTresDecksRival, montarDeckRival,
} from '../jogo/js/core/rival.js';
import { validateDeck, isBasicEnergyEntry } from '../jogo/js/core/decks.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const colecoes = read('../jogo/data/colecoes.json');
const iniciais = read('../jogo/data/decks-iniciais.json');
const listas = read('../jogo/data/decks-competitivos.json').listas;

const porNome = {};
for (const c of Object.values(cards)) (porNome[c.name] ||= []).push(c);
const carta = (nome) => porNome[nome][0];
const danoMax = (c) => Math.max(0,
  ...(c.attacks || []).map((a) => parseInt(a.damage) || 0));
const ehEx = (c) => /^(ex|EX)$/.test(c.suffix || '') || /\s(ex|EX)$/.test(c.name);
const ataquePagavel = (c, tipos) => (c.attacks || []).some(
  (a) => (a.cost || []).every(
    (custo) => custo === 'Colorless' || tipos.includes(custo)));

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

// Todo topo de linha do deck funciona com as Energias dele:
// atacante (ex/Mega ou dano 100+) tem ataque pagável; apoio sem
// ataque pagável tem habilidade útil sem atacar. Ancestral de
// passagem é isento (ele evolui p/ o topo conferido).
function conferirCoerenciaEnergia(cartas, tiposEnergia, rotulo) {
  const nomes = new Set(cartas.map((e) => cards[e.id]?.name));
  const passagem = new Set(cartas
    .map((e) => cards[e.id]?.evolveFrom)
    .filter((nome) => nome && nomes.has(nome)));
  for (const e of cartas) {
    const c = cards[e.id];
    if (!c || c.category !== 'Pokemon' || passagem.has(c.name)) continue;
    assert.ok(pokemonUtilizavelNoDeck(c, tiposEnergia),
      `${rotulo}: ${c.name} [${c.types}] morto com Energias ${tiposEnergia}`);
    if (ehEx(c) || danoMax(c) >= 100) {
      assert.ok(ataquePagavel(c, tiposEnergia),
        `${rotulo}: atacante ${c.name} sem ataque pagável (${tiposEnergia})`);
    }
  }
}

test('regra: Solgaleo sem Metal é peso morto; com Metal funciona', () => {
  const solgaleo = cards['30th-105'];
  assert.equal(solgaleo.name, 'Solgaleo');
  assert.equal(pokemonUtilizavelNoDeck(solgaleo, ['Water']), false);
  assert.equal(habilidadeUtilSemAtacar(solgaleo, ['Water']), false,
    'habilidade busca Energia Metal que o deck não tem');
  assert.equal(pokemonUtilizavelNoDeck(solgaleo, ['Metal']), true);
  // Atacante ex não entra só pela habilidade.
  const pikachuEx = porNome['Pikachu ex']
    .find((c) => !ataquePagavel(c, ['Lightning']));
  assert.ok(pikachuEx, 'existe Pikachu ex de custo misto no catálogo');
  assert.equal(pokemonUtilizavelNoDeck(pikachuEx, ['Lightning']), false);
  // Apoio de verdade continua entrando pela habilidade.
  const drakloak = carta('Drakloak');
  assert.equal(ataquePagavel(drakloak, ['Water']), false);
  assert.equal(pokemonUtilizavelNoDeck(drakloak, ['Water']), true,
    'Recon Directive funciona sem atacar');
  const tatsugiri = porNome.Tatsugiri
    .find((c) => (c.abilities || []).length && !ataquePagavel(c, ['Water']));
  if (tatsugiri) {
    assert.equal(pokemonUtilizavelNoDeck(tatsugiri, ['Water']), true);
  }
});

test('especialista: auditoria tipos × dificuldades, todo atacante ataca', () => {
  let decks = 0;
  for (const dificuldade of ['facil', 'medio', 'dificil',
    'experiente', 'lendario', 'nivelado']) {
    for (const tipo of TIPOS_OPONENTE) {
      for (let seed = 1; seed <= 12; seed++) {
        const deck = gerarDeckEspecialista({
          cardsById: cards, efeitos, dificuldade, tipo, colecoes,
          rng: rngSemeado(seed * 7919 + dificuldade.length * 131 + tipo.length),
          deckJogador: iniciais.grama.cartas,
        });
        decks++;
        assert.equal(deck.cartas.reduce((s, e) => s + e.quantidade, 0), 60);
        conferirCoerenciaEnergia(deck.cartas, deck.energiasTipos,
          `${dificuldade}/${tipo}#${seed}`);
        // O caso do print, direto: nada de Solgaleo fora de Metal.
        if (tipo !== 'Metal') {
          assert.ok(!deck.cartas.some((e) => cards[e.id]?.name === 'Solgaleo'),
            `${dificuldade}/${tipo}: Solgaleo sem Energia Metal`);
        }
      }
    }
  }
  assert.equal(decks, 6 * 9 * 12);
});

function addInv(inv, id, q) {
  inv[id] = {
    normal: Math.min(4, (inv[id]?.normal || 0) + q),
    reverse: 0, foil: 0, favorito: false,
  };
}
function addLinha(inv, nomeEvolucao, copias = 4) {
  let c = carta(nomeEvolucao);
  addInv(inv, c.id, copias);
  while (c.evolveFrom) {
    c = carta(c.evolveFrom);
    addInv(inv, c.id, 4);
  }
}
const tiposBasicasDoDeck = (cartas) => [...new Set(cartas
  .filter((e) => isBasicEnergyEntry(e.id, cards[e.id]))
  .flatMap((e) => cards[e.id]?.types || []))];

test('rival: Favorito/Modular/Competitivo sem Pokémon morto p/ a Energia', () => {
  const rival = inicializarRival({
    nome: 'Rival', tipoJogador: 'grama', starterDecks: iniciais,
    cardsById: cards, efeitos,
  });
  // Inventário tentador: linha do Solgaleo inteira, ex de custo
  // misto e linhas fortes de outros tipos.
  addLinha(rival.inventario, 'Solgaleo');
  addLinha(rival.inventario, 'Mega Venusaur ex');
  addLinha(rival.inventario, 'Jolteon ex');
  addLinha(rival.inventario, 'Drakloak');
  for (const c of porNome['Pikachu ex']) addInv(rival.inventario, c.id, 4);

  const candidatos = montarTresDecksRival({
    inventario: rival.inventario, tipo: rival.tipo, cardsById: cards,
    efeitos, deckJogador: iniciais.agua.cartas,
    listasCompetitivas: listas,
  });
  for (const nome of ['favorito', 'modular', 'competitivo']) {
    const c = candidatos[nome];
    if (!c) continue;
    assert.equal(c.total, 60, `${nome}: 60 cartas`);
    const v = validateDeck(c.cartas, {
      cardsById: cards, colecao: rival.inventario, exigirColecao: true,
    });
    assert.equal(v.valido, true, `${nome} válido: ${v.erros}`);
    const tipos = c.tiposEnergia?.length
      ? c.tiposEnergia : tiposBasicasDoDeck(c.cartas);
    conferirCoerenciaEnergia(c.cartas, tipos, `rival/${nome}`);
    if (!tipos.includes('Metal')) {
      assert.ok(!c.cartas.some((e) => cards[e.id]?.name === 'Solgaleo'),
        `rival/${nome}: Solgaleo sem Energia Metal`);
    }
  }
  // Favorito é de Fogo: a linha do Solgaleo não pode ser arrastada.
  assert.ok(!candidatos.favorito.cartas
    .some((e) => cards[e.id]?.name === 'Solgaleo'));
});

test('rival: montarDeckRival direto também barra a linha morta', () => {
  const inventario = {};
  for (const e of iniciais.fogo.cartas) {
    if (!e.id.startsWith('mee-')) addInv(inventario, e.id, e.quantidade);
  }
  addLinha(inventario, 'Solgaleo');
  const montagem = montarDeckRival({
    inventario, tipo: 'fogo', cardsById: cards, efeitos,
  });
  assert.equal(montagem.total, 60);
  assert.ok(!montagem.cartas.some((e) => cards[e.id]?.name === 'Solgaleo'));
  conferirCoerenciaEnergia(montagem.cartas, ['Fire'], 'rival/favorito-direto');
});
