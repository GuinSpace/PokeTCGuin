// v0.5 — suporte completo Reinado Delta (me06) + Escuridão Absoluta
// (me05): cobertura total, cenários por família de efeito, IA usando
// habilidades/Estádio e correção da seleção de texto ao arrastar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  playBasic, playTrainer, evolve, retreat, endTurn, resolvePending,
  useAbility, useAbilityFromHand, useStadium, discardFossil, attachEnergy,
  attackSupported, trainerSupported, isBasicPokemon, remainingHp,
  retreatCost, hpMax, prizeValue, cardDef,
} from '../jogo/js/core/battle.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { aiNextAction, aiTakeTurn } from '../jogo/js/core/ai.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

test('cobertura: nenhuma carta me06/me05 sem suporte', () => {
  for (const set of ['me06', 'me05']) {
    const cs = Object.values(cards).filter((c) => c.setId === set);
    assert.equal(cs.length, set === 'me06' ? 141 : 120);
    for (const c of cs) {
      assert.equal(cartaSemSuporte(c, effects), false, `${c.id} ${c.name}`);
    }
  }
  // Contagem de cobertura (relatório v0.5).
  const conta = (set) => {
    const cs = Object.values(cards).filter((c) => c.setId === set);
    return {
      ataquesComEfeito: cs.flatMap((c) => c.attacks || []).filter((a) => a.effect).length,
      habilidades: cs.flatMap((c) => c.abilities || []).length,
      treinadores: cs.filter((c) => c.category === 'Trainer').length,
      energias: cs.filter((c) => c.category === 'Energy').length,
    };
  };
  assert.deepEqual(conta('me06'),
    { ataquesComEfeito: 118, habilidades: 28, treinadores: 24, energias: 3 });
  assert.deepEqual(conta('me05'),
    { ataquesComEfeito: 104, habilidades: 21, treinadores: 23, energias: 2 });
});

test('dados corrigidos: Azurill é ataque e ex me06 evoluem', () => {
  assert.equal(cards['me06-080'].attacks[0].name, 'Bouncy-Bounce Charge');
  assert.equal(cards['me06-011'].stage, 'Stage1');
  assert.equal(cards['me06-011'].evolveFrom, 'Wimpod');
  assert.equal(cards['me06-014'].stage, 'Stage2');
  assert.equal(cards['me06-088'].evolveFrom, 'Fletchinder');
});

// Batalha forçada editável: jogador 0 na vez, fora do primeiro turno.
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
  return state;
}
function porId(state, dono, id, energias = []) {
  const p = state.jogadores[dono];
  const inst = dono === 0 && p.ativo && p.ativo.id === id ? p.ativo : null;
  const alvo = inst || p.ativo;
  alvo.id = id;
  alvo.dano = 0;
  alvo.condicoes = {};
  alvo.ferramenta = null;
  alvo.efeitos = [];
  alvo.pilha = [];
  alvo.energias = energias.map((tipo) => ({
    id: { Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
      Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
      Darkness: 'mee-007', Metal: 'mee-008', Colorless: 'mee-001' }[tipo],
    tipo,
  }));
  return alvo;
}
function bancoCom(state, dono, ids) {
  const p = state.jogadores[dono];
  p.banco = ids.map((id, k) => ({
    uid: `b${dono}-${k}`, id, dano: 0, energias: [], ferramenta: null,
    condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
    pilha: [], efeitos: [], venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
    habilidadeUsadaContagem: -1, curouContagem: -1,
  }));
  return p.banco;
}

test('prêmios: Mega ex me06 vale 3, ex vale 2 (sufixo EX maiúsculo)', () => {
  const state = cenario();
  assert.equal(prizeValue(state, { id: 'me06-084' }), 3); // Mega Rayquaza ex
  assert.equal(prizeValue(state, { id: 'me06-029' }), 2); // Wishiwashi ex
  assert.equal(prizeValue(state, { id: 'me05-048' }), 3); // Mega Darkrai ex
  assert.equal(prizeValue(state, { id: 'me06-001' }), 1);
});

test('dano condicional e por contagem', () => {
  const state = cenario();
  // Vespiquen Clean Hit: +80 contra Evolução.
  porId(state, 0, 'me06-007', ['Grass', 'Colorless', 'Colorless']);
  porId(state, 1, 'me06-013'); // Floragato (Evolução), fraqueza Fogo
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.ok(state.log.some((e) => e.chave === 'logDano' && e.params.n === 160));
});

test('impedir ataque/recuo do Defensor no próximo turno', () => {
  const state = cenario();
  porId(state, 0, 'me06-003', ['Colorless']); // Masquerain Frightening Pattern
  porId(state, 1, 'me06-008', ['Grass']);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadorAtual, 1);
  const r = attack(state, 1, 0, {});
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'ataqueBloqueado');
});

test('habilidade ativada: Toucannon compra, 1x por turno', () => {
  const state = cenario();
  const [toucannon] = bancoCom(state, 0, ['me05-068']);
  const maoAntes = state.jogadores[0].mao.length;
  assert.equal(useAbility(state, 0, toucannon.uid, 0, {}).ok, true);
  assert.equal(state.jogadores[0].mao.length, maoAntes + 1);
  assert.equal(useAbility(state, 0, toucannon.uid, 0, {}).ok, false);
});

test('habilidade passiva: Altaria zera recuo dos Básicos', () => {
  const state = cenario();
  porId(state, 0, 'me06-001'); // Heracross, recuo 3
  bancoCom(state, 0, ['me06-082']); // Altaria
  assert.equal(retreatCost(state, state.jogadores[0].ativo), 0);
});

test('Golurk ex não ataca com menos de 10 cartas na mão', () => {
  const state = cenario();
  porId(state, 0, 'me06-047', ['Psychic', 'Psychic']);
  state.jogadores[0].mao = state.jogadores[0].mao.slice(0, 5);
  assert.equal(attack(state, 0, 0, {}).erro, 'maoInsuficiente');
  state.jogadores[0].mao = Array(10).fill('mee-001');
  assert.equal(attack(state, 0, 0, {}).ok, true);
});

test('fóssil: baixa como Básico, evolui e pode descartar do jogo', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  eu.mao = ['me05-073', 'me05-044']; // Skull Fossil, Cranidos
  eu.banco = [];
  assert.equal(playBasic(state, 0, 0).ok, true);
  const fossil = eu.banco[0];
  assert.equal(cardDef(state, fossil.id).hp, 60);
  fossil.entrouTurno = 0;
  assert.equal(evolve(state, 0, 0, fossil.uid).ok, true);
  assert.equal(eu.banco[0].id, 'me05-044');
  // Descartar do jogo.
  eu.mao = ['me05-072'];
  assert.equal(playBasic(state, 0, 0).ok, true);
  const armor = eu.banco[eu.banco.length - 1];
  assert.equal(discardFossil(state, 0, armor.uid).ok, true);
  assert.ok(eu.descarte.includes('me05-072'));
});

test('Estádio lendário exige as duas metades e suprime habilidades', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  eu.mao = ['me06-094'];
  assert.equal(playTrainer(state, 0, 0, {}).erro, 'estadioPrecisaPar');
  eu.mao = ['me06-094', 'me06-095'];
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  assert.equal(state.estadio, 'me06-094');
  assert.equal(eu.mao.length, 0);
  // Toucannon (Evolução) perde a habilidade com o Pyroduct em jogo.
  const [toucannon] = bancoCom(state, 0, ['me05-068']);
  assert.equal(useAbility(state, 0, toucannon.uid, 0, {}).ok, false);
});

test('Fossil Quarry: Estádio ativável busca fósseis p/ o Banco', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  eu.mao = ['me05-076'];
  eu.deck = ['me05-072', 'me05-073', ...eu.deck];
  eu.banco = [];
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  const r = useStadium(state, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  const opcoes = r.precisaEscolha.opcoes.map((o) => o.indice);
  assert.equal(useStadium(state, 0, { fila: [opcoes] }).ok, true);
  assert.equal(eu.banco.length, 2);
  assert.equal(useStadium(state, 0, {}).ok, false); // 1x por turno
});

test('Energia Especial: tipo, +20 HP, imunidade e volta p/ mão', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  // Growing Grass: +20 HP em Pokémon de Planta.
  const heracross = porId(state, 0, 'me06-001');
  heracross.energias = [{ id: 'me06-133', tipo: 'Grass' }];
  assert.equal(hpMax(state, heracross), 150);
  // Bubbly Water: cura condições e imuniza.
  const mantine = porId(state, 0, 'me06-025', ['Water']);
  mantine.condicoes = { envenenado: true };
  eu.mao = ['me06-132'];
  eu.energiaAnexada = false;
  assert.equal(attachEnergy(state, 0, 0, mantine.uid).ok, true);
  assert.deepEqual(mantine.condicoes, {}); // recuperou das condições
});

test('Nitro Fire volta para a mão ao descartar no próprio ataque', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  const rotom = porId(state, 0, 'me06-023', ['Fire', 'Fire', 'Colorless']);
  rotom.energias[0] = { id: 'me06-134', tipo: 'Fire' };
  porId(state, 1, 'me06-008');
  // 1.7: escolhe quais 2 descarta (a Nitro + 1 Fogo).
  const rNitro = attack(state, 0, 1, {});
  assert.equal(rNitro.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(attack(state, 0, 1, { fila: [[0, 1]] }).ok, true);
  assert.ok(eu.mao.includes('me06-134'));
});

test('Ferramenta com ataque: Mega Rayquaza Cap busca e anexa Energia', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  const ativo = porId(state, 0, 'me06-078', ['Colorless']); // Eevee
  ativo.ferramenta = 'me06-100';
  eu.deck = ['mee-002', ...eu.deck];
  const r = attack(state, 0, -1, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  const idx = r.precisaEscolha.opcoes.find((o) => o.carta === 'mee-002').indice;
  assert.equal(attack(state, 0, -1, { fila: [[idx]] }).ok, true);
  assert.ok(ativo.energias.some((e) => e.id === 'mee-002'));
});

test('Treinadores novos: Grisham cura todos, Zinnia troca e move Energia', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  porId(state, 0, 'me06-001', ['Grass']);
  eu.ativo.dano = 80;
  porId(state, 1, 'me06-008');
  state.jogadores[1].ativo.dano = 60;
  eu.mao = ['me06-093'];
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  assert.equal(eu.ativo.dano, 30);
  assert.equal(state.jogadores[1].ativo.dano, 10);

  const state2 = cenario();
  const eu2 = state2.jogadores[0];
  porId(state2, 0, 'me06-001', ['Grass']);
  const [banco] = bancoCom(state2, 0, ['me06-008']);
  eu2.mao = ['me06-103'];
  const r = playTrainer(state2, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'alvoPokemon');
  assert.equal(playTrainer(state2, 0, 0, { fila: [[banco.uid]] }).ok, true);
  assert.equal(eu2.ativo.id, 'me06-008');
  assert.equal(eu2.ativo.energias.length, 1);
});

test('Gladion só como última carta; Misty termina o turno', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  eu.mao = ['me05-077', 'mee-001'];
  assert.equal(playTrainer(state, 0, 0, {}).erro, 'condicaoUso');
  eu.mao = ['me05-077'];
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);

  const state2 = cenario();
  const eu2 = state2.jogadores[0];
  eu2.mao = ['me05-080'];
  eu2.deck = ['mee-003', 'mee-003', ...eu2.deck];
  const r = playTrainer(state2, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  const indices = r.precisaEscolha.opcoes.slice(0, 2).map((o) => o.indice);
  const r2 = playTrainer(state2, 0, 0, { fila: [indices, [eu2.ativo.uid]] });
  assert.equal(r2.ok, true);
  assert.equal(state2.jogadorAtual, 1); // turno terminou
});

test('Hide n Sneak previne efeitos, não dano; contadores de Sinistcha', () => {
  const state = cenario();
  porId(state, 0, 'me06-058', ['Darkness']); // Spinarak Poison Sting
  porId(state, 1, 'me05-005'); // Poltchageist
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.deepEqual(state.jogadores[1].ativo.condicoes, {});

  const state2 = cenario();
  porId(state2, 0, 'me05-006', ['Colorless']); // Sinistcha
  porId(state2, 1, 'me06-008');
  state2.jogadores[0].descarte = Array(6).fill('me05-005');
  assert.equal(attack(state2, 0, 0, {}).ok, true);
  assert.equal(state2.jogadores[1].ativo.dano, 40);
});

test('veneno potencializado: 4 contadores no checkup', () => {
  const state = cenario();
  porId(state, 0, 'me06-059', ['Darkness']); // Ariados
  porId(state, 1, 'me06-001');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  // Fim do turno da IA: checkup aplica 40 de veneno no Ativo dela.
  assert.equal(state.jogadorAtual, 1);
  assert.equal(state.jogadores[1].ativo.dano, 40); // checkup do meu turno
  assert.equal(endTurn(state, 1).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 80); // checkup do turno dela
});

test('Talonflame ex entra pela habilidade na mão', () => {
  const state = cenario();
  const eu = state.jogadores[0];
  porId(state, 0, 'me06-084'); // Mega Rayquaza ex Incolor
  eu.mao = ['me06-088'];
  eu.banco = [];
  assert.equal(useAbilityFromHand(state, 0, 0).ok, true);
  assert.equal(eu.banco[0].id, 'me06-088');
});

test('IA usa habilidade e termina o turno sem travar', () => {
  const state = cenario();
  state.jogadorAtual = 1;
  const ia = state.jogadores[1];
  ia.ativo.id = 'me05-068'; // Toucannon no Ativo da IA
  ia.ativo.energias = [{ id: 'mee-001', tipo: 'Colorless' }];
  const maoAntes = ia.mao.length;
  const acao = aiNextAction(state, 1);
  assert.ok(acao);
  // Em algum ponto do turno a habilidade de comprar é usada.
  aiTakeTurn(state, 1);
  // v0.11.2: a IA joga a Ultra Bola pagando o custo (descarta outras
  // 2 cartas antes de buscar), então a mão pode cair 3 no turno
  // (antes a Ultra Bola saía de graça e o limite era maoAntes - 2).
  assert.ok(state.log.some((e) => e.chave === 'logHabilidade' &&
    e.params.carta === 'me05-068'));
  assert.ok(ia.mao.length >= maoAntes - 3);
  assert.ok(state.jogadorAtual === 0 || state.fase === 'fim');
});

test('IA contra IA com decks das coleções termina', () => {
  const deck = [
    ...Array(4).fill('me05-072'), ...Array(4).fill('me05-061'),
    ...Array(4).fill('me06-080'), ...Array(4).fill('me06-001'),
    ...Array(4).fill('me05-068'), ...Array(4).fill('me06-089'),
    ...Array(4).fill('me05-105'), ...Array(32).fill('mee-001'),
  ];
  const state = createBattle({
    deckA: deck, deckB: deck, cards, effects, seed: 7,
    nomes: ['A', 'B'], iaB: true,
  });
  state.jogadores[0].ia = true;
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  if (!state.jogadores[0].ativo && idx >= 0) setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  let guard = 0;
  while (state.fase === 'jogando' && guard++ < 300) {
    aiTakeTurn(state, state.jogadorAtual);
    if (state.pendente) {
      const pend = state.pendente;
      resolvePending(state, pend.tipo === 'gatilhoHabilidade'
        ? 'usar' : pend.opcoes?.[0]);
    }
  }
  assert.equal(state.fase, 'fim', `guard=${guard}`);
});

test('arrastar não seleciona texto do HTML (CSS + limpar seleção)', () => {
  assert.match(css, /body\.em-batalha \.batalha-tela[^{]*\{[^}]*user-select:none/);
  assert.match(css, /body\.em-batalha input[^{]*\{[^}]*user-select:text/);
  assert.match(mainJs, /getSelection\(\)\?\.removeAllRanges\(\)/);
});

test('strings v0.5 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.keys(STRINGS);
  const base = Object.keys(STRINGS['pt-BR']).length;
  for (const lingua of linguas) {
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
    assert.equal(Object.keys(STRINGS[lingua]).length, base, lingua);
    assert.ok(STRINGS[lingua].usarHabilidade, lingua);
    assert.ok(STRINGS[lingua].logHabilidade, lingua);
  }
});
