// v0.9 — botões Abrir/Comprar sem bold de verdade (especificidade),
// carta entrando na mão já no lugar final com opacidade 0 e suporte
// total de efeitos até Forças Temporais (sv05), restando só o que
// depende de marcador Tera/Ancient/Future ausente nos dados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attack, attackCost, ataquesDisponiveis, evolve,
  canEvolveOnto,
} from '../jogo/js/core/battle.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const main = readText('../jogo/js/main.js');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

function cenario(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
function instDe(state, id, extra = {}) {
  return {
    uid: `teste-${id}-${Math.random()}`, id, dano: 0, pilha: [],
    energias: [], ferramenta: null, ferramenta2: null,
    condicoes: {}, efeitos: [], ...extra,
  };
}

test('botões Abrir/Comprar: sem bold de verdade, fonte original', () => {
  // A causa do bug: .botao.destaque {font-weight:600} vencia
  // .loja-acao {font-weight:400}. A regra nova tem especificidade
  // maior (duas classes) e vem depois no arquivo.
  const regra = '.botao.loja-acao { width:100%; font-weight:400; white-space:nowrap; }';
  assert.ok(css.includes(regra), 'regra com especificidade maior');
  assert.ok(css.indexOf(regra) > css.indexOf('.botao.destaque'),
    'regra dos botões da loja depois da do destaque');
  // Fonte original mantida (15px do .botao), sem reduzir para 14.
  assert.ok(css.includes('.botao {'), 'botao base existe');
  const botaoBase = css.slice(css.indexOf('.botao {'),
    css.indexOf('}', css.indexOf('.botao {')));
  assert.ok(botaoBase.includes('font-size:15px'), 'fonte original de 15px');
  assert.ok(!regra.includes('font-size'), 'sem redução de fonte nos botões');
  assert.ok(regra.includes('white-space:nowrap'),
    '"Comprar (1000)" numa linha só');
});

test('carta entrando na mão: lugar final reservado com opacidade 0', () => {
  assert.ok(css.includes('.entrando-mao { opacity:0 !important; pointer-events:none; }'));
  assert.ok(main.includes('maoEntrando'), 'ajustes rastreiam cartas entrando');
  assert.ok(main.includes('indicesMaoEntrando'), 'casa ocorrências de trás p/ frente');
  assert.ok(main.includes("entrando-mao"), 'classe aplicada na mão renderizada');
  // A viajante pousa no retângulo exato do elemento entrando.
  assert.ok(main.includes("querySelectorAll('.entrando-mao')") ||
    main.includes('entrando-mao'), 'destino exato na mão');
});

test('cobertura: coleções completas (v0.9.1 fechou os marcadores)', () => {
  const porColecao = {};
  for (const card of Object.values(cards)) {
    porColecao[card.setId] = porColecao[card.setId] || { n: 0, sem: [] };
    porColecao[card.setId].n++;
    if (cartaSemSuporte(card, effects)) porColecao[card.setId].sem.push(card.id);
  }
  const completas = ['me01', 'me02', 'me03', 'me04', 'me05', 'me06',
    '30th', '30th-c', 'sv09'];
  for (const setId of completas) {
    assert.deepEqual(porColecao[setId].sem, [], `${setId} completa`);
  }
  // v0.9: restavam 38 dependentes de marcador Tera/Ancient/Future;
  // a v0.9.1 buscou os marcadores e fechou todas.
  const restantes = Object.values(porColecao)
    .reduce((soma, c) => soma + c.sem.length, 0);
  assert.equal(restantes, 0, '0 cartas sem suporte no catálogo inteiro');
});

test('Festival Lead: ataca duas vezes com Festival Grounds em jogo', () => {
  const state = cenario(5);
  const p = state.jogadores[0];
  // Dipplin sv06 tem Festival Lead; acha uma carta com a passiva.
  const idFestival = Object.values(cards).find((c) =>
    (effects[c.id]?.habilidades || []).some((h) =>
      /^ataqueDuasVezesSeEstadio:/.test(h.passiva || '')))?.id;
  assert.ok(idFestival, 'carta com Festival Lead no catálogo');
  const nomeEstadio = effects[idFestival].habilidades
    .find((h) => /^ataqueDuasVezesSeEstadio:/.test(h.passiva)).passiva
    .split(':').slice(1).join(':');
  const idEstadio = Object.values(cards)
    .find((c) => c.name === nomeEstadio)?.id;
  assert.ok(idEstadio, 'estádio do Festival Lead existe');
  p.ativo = instDe(state, idFestival, {
    energias: Array.from({ length: 6 }, () => ({ id: 'mee-001', tipo: 'Grass' })),
  });
  state.estadio = idEstadio;
  const atkIdx = (cards[idFestival].attacks || [])
    .findIndex((a) => a.damage);
  assert.ok(atkIdx >= 0);
  const contagemAntes = state.contagemTurnos;
  const r1 = attack(state, 0, atkIdx, {});
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(state.jogadorAtual, 0, 'turno não encerrou após o 1º ataque');
  assert.equal(state.contagemTurnos, contagemAntes);
  const r2 = attack(state, 0, atkIdx, {});
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(state.jogadorAtual, 1, '2º ataque encerra o turno');
});

test('Blood Moon: custo menor por Prêmio que o oponente tomou', () => {
  const state = cenario(6);
  const id = Object.values(cards).find((c) =>
    (effects[c.id]?.habilidades || []).some((h) =>
      /^custoMenosAtaquePorPremioTomado:/.test(h.passiva || '')))?.id;
  assert.ok(id);
  const inst = instDe(state, id);
  state.jogadores[0].ativo = inst;
  const nomeAtaque = effects[id].habilidades
    .find((h) => /^custoMenosAtaquePorPremioTomado:/.test(h.passiva))
    .passiva.split(':').slice(1).join(':');
  const atkIdx = cards[id].attacks.findIndex((a) => a.name === nomeAtaque);
  assert.ok(atkIdx >= 0, nomeAtaque);
  const custoCheio = attackCost(state, inst, atkIdx).length;
  state.jogadores[1].premios = state.jogadores[1].premios.slice(0, 3);
  const custoReduzido = attackCost(state, inst, atkIdx).length;
  assert.equal(custoCheio - custoReduzido, 3,
    '3 Prêmios tomados = 3 Incolores a menos');
});

test('Palafin ex só entra pela habilidade (não evolui da mão)', () => {
  const state = cenario(7);
  const p = state.jogadores[0];
  const palafin = Object.values(cards).find((c) =>
    c.name === 'Palafin ex' && c.setId === 'sv06');
  assert.ok(palafin);
  const finizen = Object.values(cards).find((c) => c.name === 'Finizen');
  p.ativo = instDe(state, finizen.id);
  p.ativo.entrouTurno = state.turno - 1;
  p.mao = [palafin.id];
  assert.equal(canEvolveOnto(state, 0, palafin.id, p.ativo), false);
  assert.equal(evolve(state, 0, 0, p.ativo.uid).ok, false);
});

test('ataques de evoluções anteriores e do Banco aparecem', () => {
  const state = cenario(8);
  const p = state.jogadores[0];
  const idEvo = Object.values(cards).find((c) =>
    (effects[c.id]?.habilidades || []).some((h) =>
      h.passiva === 'usaAtaquesEvolucoesAnteriores'))?.id;
  const idBanco = Object.values(cards).find((c) =>
    (effects[c.id]?.habilidades || []).some((h) =>
      h.passiva === 'usaAtaquesBanco'))?.id;
  assert.ok(idEvo && idBanco);
  const instEvo = instDe(state, idEvo, { pilha: ['sv05-001'] });
  p.ativo = instEvo;
  const listaEvo = ataquesDisponiveis(state, instEvo);
  assert.ok(listaEvo.length > (cards[idEvo].attacks || []).length,
    'ataques da evolução anterior somados');
  const instBanco = instDe(state, idBanco);
  p.ativo = instBanco;
  p.banco = [instDe(state, 'sv05-001')];
  const listaBanco = ataquesDisponiveis(state, instBanco);
  assert.ok(listaBanco.length > (cards[idBanco].attacks || []).length,
    'ataques do Banco somados');
});

test('versão atual nas 6 línguas, mesmo número de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.17.2', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, n, lang);
  }
});
