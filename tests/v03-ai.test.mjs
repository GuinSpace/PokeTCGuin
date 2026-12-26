import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  cardDef, isBasicPokemon, isBasicEnergyId, BASIC_ENERGY,
  attackSupported, trainerSupported,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');

const TIPO_DECK = { grama: 'Grass', fogo: 'Fire', agua: 'Water' };
const ENERGIA_DECK = { grama: 'mee-001', fogo: 'mee-002', agua: 'mee-003' };

test('decks iniciais coerentes: 60 cartas, só Básicos do tipo, sem incoerências', () => {
  for (const [chave, deck] of Object.entries(decks)) {
    const total = deck.cartas.reduce((s, e) => s + e.quantidade, 0);
    assert.equal(total, 60, `${chave} tem 60 cartas`);
    const porNome = new Map();
    for (const { id, quantidade } of deck.cartas) {
      const def = cards[id];
      assert.ok(def, `${chave}: ${id} existe no catálogo`);
      assert.ok(!['me06-090', 'me06-091', 'me06-100', 'me06-126', 'me06-127'].includes(id),
        `${chave}: sem Lanterna/Colete/Chapéu de Mega (${id})`);
      if (isBasicEnergyId(id)) {
        assert.equal(id, ENERGIA_DECK[chave], `${chave}: Energia só do tipo`);
        continue;
      }
      porNome.set(def.name, (porNome.get(def.name) || 0) + quantidade);
      assert.ok(quantidade <= 4, `${chave}: no máximo 4 cópias de ${id}`);
      if (def.category === 'Pokemon') {
        assert.equal(def.stage, 'Basic', `${chave}: ${id} é Básico`);
        assert.ok([TIPO_DECK[chave], 'Colorless'].includes(def.types[0]),
          `${chave}: ${id} é do tipo ou Incolor de apoio`);
        assert.ok(!(def.abilities || []).length,
          `${chave}: ${id} sem Habilidade não suportada`);
      }
      // Nenhum efeito do deck busca Energia de outro tipo nem cita Mega.
      const eff = JSON.stringify(effects[id] || {});
      assert.ok(!eff.includes('contraMegaEx'), `${chave}: ${id} não referencia Mega`);
      for (const tipos of eff.matchAll(/"energiaBasicaTipos":\[([^\]]*)\]/g)) {
        assert.ok(tipos[1].includes(TIPO_DECK[chave]) &&
          !/Fire|Water|Grass|Lightning/.test(tipos[1].replace(TIPO_DECK[chave], '')),
          `${chave}: ${id} só busca Energia do tipo`);
      }
    }
    for (const [nome, qtd] of porNome) assert.ok(qtd <= 4, `${chave}: ${nome} x${qtd}`);
  }
});

test('todos os efeitos dos decks iniciais são suportados pelo motor', () => {
  for (const [chave, deck] of Object.entries(decks)) {
    const state = createBattle({
      deckA: expandDeck(deck.cartas), deckB: expandDeck(decks.fogo.cartas),
      cards, effects, seed: 7, nomes: ['A', 'IA'], iaB: true,
    });
    for (const { id } of deck.cartas) {
      const def = cardDef(state, id);
      if (def.category === 'Pokemon') {
        const inst = { uid: 'x', id, dano: 0, energias: [], condicoes: {} };
        def.attacks.forEach((atk, idx) =>
          assert.ok(attackSupported(state, inst, idx),
            `${chave}: ataque ${idx} de ${id} suportado`));
      } else if (def.category === 'Trainer') {
        assert.ok(trainerSupported(state, id), `${chave}: Treinador ${id} suportado`);
      } else {
        assert.ok(isBasicEnergyId(id), `${chave}: ${id} é Energia Básica`);
        assert.equal(BASIC_ENERGY[id], TIPO_DECK[chave]);
      }
    }
  }
});

// Cenário controlado: vez da IA (jogador 1), mão/campo conhecidos.
function cenario({ ativo, banco = [], mao = [], oppAtivo, deckIa } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.agua.cartas), deckB: expandDeck(decks.grama.cartas),
    cards, effects, seed: 42, nomes: ['Guilherme', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  const eu = state.jogadores[0];
  const ia = state.jogadores[1];
  ia.ativo = ativo;
  ia.banco = banco;
  ia.mao = mao;
  if (deckIa) ia.deck = deckIa;
  ia.apoiadorUsado = false;
  ia.energiaAnexada = false;
  ia.recuoUsado = false;
  ia.turnosJogados = 3;
  if (oppAtivo) eu.ativo = oppAtivo;
  eu.banco = [];
  state.jogadorAtual = 1;
  state.primeiroJogador = 0;
  state.pendente = null;
  return state;
}
let seq = 0;
function inst(id, energias = [], dano = 0) {
  return {
    uid: `u${++seq}`, id, dano,
    energias: energias.map((tipo) => ({ id: 'mee-001', tipo })),
    ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1,
    naoPodeUsar: null,
  };
}

test('Energia: Ativo já pronto com 1 não recebe outra; prepara o banco', () => {
  const ativo = inst('me06-008', ['Grass']); // Shaymin: Overrun custa 1 Grama
  const banco = inst('me06-009'); // Virizion sem Energia
  const state = cenario({
    ativo, banco: [banco], mao: ['mee-001'],
    oppAtivo: inst('me06-026'),
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'energia');
  assert.equal(acao.uid, banco.uid, 'anexou no banco, não empilhou no Ativo');
  assert.equal(ativo.energias.length, 1);
  assert.equal(banco.energias.length, 1);
});

test('Energia: Ativo a 1 do ataque forte recebe a Energia', () => {
  const ativo = inst('me06-001', ['Grass', 'Grass']); // Heracross: falta 1 p/ 130
  const banco = inst('me06-008'); // Shaymin também destravaria com 1
  const state = cenario({
    ativo, banco: [banco], mao: ['mee-001'],
    oppAtivo: inst('me06-026'),
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'energia');
  assert.equal(acao.uid, ativo.uid, 'destravar 130 agora vale mais que preparar banco');
  assert.equal(ativo.energias.length, 3);
});

test('Energia: Ativo condenado não recebe investimento; prepara o substituto', () => {
  const ativo = inst('me06-015', [], 50); // Smoliv 60 HP, 10 restantes, sem Energia
  const banco = inst('me06-001', ['Grass', 'Grass']); // Heracross a 1 do ataque forte
  const state = cenario({
    ativo, banco: [banco], mao: ['mee-001'],
    oppAtivo: inst('me06-022', ['Fire', 'Colorless']), // Torkoal pronto, Fraqueza x2
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'energia');
  assert.equal(acao.uid, banco.uid, 'não investiu no Ativo que cai no próximo turno');
  assert.equal(ativo.energias.length, 0);
});

test('Energia: escolhe o tipo certo da mão e preserva o específico do banco', () => {
  const ativo = inst('me06-001', ['Grass', 'Grass']); // falta 1 Incolor p/ o ataque forte
  const banco = inst('me06-008'); // Shaymin precisa de Grama específica
  const state = cenario({
    ativo, banco: [banco], mao: ['mee-002', 'mee-001'], // Fogo antes da Grama
    oppAtivo: inst('me06-026'),
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'energia');
  assert.equal(acao.uid, ativo.uid);
  assert.equal(ativo.energias.at(-1).tipo, 'Fire',
    'pagou o espaço Incolor com Fogo e guardou a Grama para o Shaymin');
  assert.deepEqual(state.jogadores[1].mao, ['mee-001']);
});

test('Energia: ninguém precisando, a IA ataca em vez de empilhar', () => {
  const ativo = inst('me06-008', ['Grass']); // Shaymin pronto
  const banco = inst('me06-078', ['Grass']); // Eevee pronto (custo Incolor)
  const state = cenario({
    ativo, banco: [banco], mao: ['mee-001'],
    oppAtivo: inst('me06-026'),
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'ataque');
  assert.equal(ativo.energias.length, 1, 'não empilhou Energia no Ativo pronto');
  assert.equal(banco.energias.length, 1);
});

test('Treinador inútil não é jogado: busca sem alvo e ferramenta anti-Mega sem Mega', () => {
  const ativo = inst('me06-008', ['Grass']);
  const state = cenario({
    ativo, banco: [inst('me06-009', ['Grass'])],
    mao: ['me06-089', 'me06-091'], // Arão + Colete Customizado
    oppAtivo: inst('me06-026'), // Kyogre, nada de Mega ex em campo
    deckIa: ['mee-001', 'mee-001', 'me06-001'], // nenhum Apoiador/Estádio p/ buscar
  });
  const acao = aiNextAction(state, 1);
  assert.equal(acao.tipo, 'ataque', 'atacou em vez de gastar Treinador inútil');
  assert.deepEqual(state.jogadores[1].mao, ['me06-089', 'me06-091']);
});

test('promoção escolhe o melhor substituto, não banco[0]', () => {
  const fraco = inst('me06-078'); // Eevee sem Energia
  const pronto = inst('me06-022', ['Fire', 'Colorless']); // Torkoal pronto p/ atacar
  const state = cenario({
    ativo: null, banco: [fraco, pronto], mao: [],
    oppAtivo: inst('me06-001', ['Grass']),
  });
  state.pendente = { tipo: 'promover', jogador: 1, opcoes: [fraco.uid, pronto.uid] };
  aiResolvePending(state);
  assert.equal(state.jogadores[1].ativo.uid, pronto.uid);
  assert.equal(state.pendente, null);
});

test('IA contra IA termina com os decks novos (todos os confrontos)', () => {
  const chaves = Object.keys(decks);
  for (const a of chaves) {
    for (const b of chaves) {
      if (a === b) continue;
      for (const seed of [1, 7, 42]) {
        const state = createBattle({
          deckA: expandDeck(decks[a].cartas), deckB: expandDeck(decks[b].cartas),
          cards, effects, seed, nomes: ['IA1', 'IA2'], iaB: true,
        });
        state.jogadores[0].ia = true;
        const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
        setupChooseActive(state, 0, idx);
        startBattle(state);
        let guard = 0;
        while (state.fase === 'jogando' && guard++ < 400) {
          aiTakeTurn(state, state.jogadorAtual);
          if (state.pendente) aiResolvePending(state);
        }
        assert.equal(state.fase, 'fim', `${a} x ${b} seed ${seed} terminou`);
      }
    }
  }
});
