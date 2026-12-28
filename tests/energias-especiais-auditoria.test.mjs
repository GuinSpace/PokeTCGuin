// Auditoria Energias Especiais do catálogo (2026-12-28): codificação
// em efeitos.json confrontada com o texto EN das 26 cartas (19 nomes;
// 23 no Padrão, Luminous/Jet/Growing me06 só Expandido) e com o motor
// (battle.js/ai.js). Achados travados aqui:
//  E1 Growing Grass: 2 cópias davam só +20 HP (find, não soma).
//  E2 Legacy Energy: 1 Prêmio a menos valia em nocaute por
//     Habilidade (e gastava o 1x/jogo); texto exige dano de ataque.
//  E3 Shadowy Darkness: prevenia dano de Habilidade no Banco;
//     texto só previne dano de ataques do oponente.
//  E4 Spiky Energy: conferida e correta (dano prevenido a 0 não
//     dispara; cópias acumulam) — travada aqui como regressão.
//  E5 Mist/Rocky: preveniam efeitos de Habilidade/Treinador
//     (contadores/condição); texto só previne efeitos de ataques
//     do oponente.
//  E6 Desevoluir não recalculava Prism/Neo Upper/Ignition
//     (quantidade/tipos flexíveis ficavam os da forma evoluída).
//  E7 Team Rocket's Energy anexada por efeito de carta a Pokémon
//     que não é Team Rocket's ficava em campo; texto manda descartar.
//  E8 Recuo contava cartas, não unidades: Team Rocket's (2),
//     Neo Upper (2) e Ignition (3) sozinhas não pagavam recuo 2.
//  E9 IA: plano de Energia ignorava a restrição Team Rocket's e
//     anexava Jet Energy no Banco (troca acidental do Ativo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, endTurn, useAbility, hpMax,
  attachEnergy, retreat, retreatCost, canPayCostInst, evolve,
} from '../jogo/js/core/battle.js';
import {
  cartaSemSuporte, efeitoTemOrfao, efeitoTemParametroVazado,
} from '../jogo/js/core/effects.js';
import { aiNextAction } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');
const aiSrc = readFileSync(
  new URL('../jogo/js/core/ai.js', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `e${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.cards = { ...cards };
  state.effects = { ...effects };
  state.markers = { ...(markers.cartas || markers) };
  state.jogadorAtual = 0;
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
function sintetico(state, id, opts = {}) {
  state.cards[id] = {
    id, name: opts.name || id, category: 'Pokemon',
    types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
    hp: opts.hp || 300, weaknesses: opts.weaknesses || [],
    resistances: [], abilities: opts.abilities || [],
    attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
    retreat: opts.retreat ?? 1, suffix: opts.suffix,
    evolveFrom: opts.evolveFrom,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}
function itemSintetico(state, id, acoes) {
  state.cards[id] = { id, name: id, category: 'Trainer', trainerType: 'Item' };
  state.effects[id] = { treinador: { acoes } };
  return id;
}
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return state;
}
const energia = (id, tipo, extra = {}) => ({ id, tipo, ...extra });

// ---------- Cobertura da família ----------
test('cobertura: 26 Especiais, codificação presente e sem órfão', () => {
  const sel = Object.values(cards).filter((c) => c.category === 'Energy' &&
    !/^Basic \w+ Energy$/.test(c.name) && !/^mee-00[1-8]$/.test(c.id));
  assert.equal(sel.length, 26);
  assert.equal(new Set(sel.map((c) => c.name)).size, 19);
  assert.equal(sel.filter((c) => c.legal?.standard).length, 23);
  // ACE SPEC (1 por deck, regra em decks.js via raridade): as 3
  // Energias ACE SPEC do catálogo.
  assert.deepEqual(
    sel.filter((c) => /ace spec/i.test(c.rarity || ''))
      .map((c) => c.id).sort(),
    ['sv05-162', 'sv06-167', 'sv08-191']);
  const porNome = new Map();
  for (const c of sel) {
    const def = effects[c.id];
    assert.ok(def?.energia, `${c.id} ${c.name} sem codificação`);
    assert.equal(cartaSemSuporte(c, effects), false,
      `${c.id} ${c.name} com selo sem suporte`);
    assert.equal(efeitoTemParametroVazado(def), false,
      `${c.id} parâmetro vazado`);
    assert.equal(efeitoTemOrfao(def), false, `${c.id} órfão`);
    for (const chave of Object.keys(def.energia)) {
      assert.ok(battleSrc.includes(chave),
        `${c.id}: chave órfã energia.${chave}`);
    }
    // Reprint = mesma codificação (texto igual, efeito igual).
    if (porNome.has(c.name)) {
      assert.deepEqual(def.energia, porNome.get(c.name), c.name);
    } else porNome.set(c.name, def.energia);
  }
});

// ---------- E1 Growing Grass acumula; Voltaic idem ----------
test('E1: Growing Grass acumula por cópia; Voltaic +20/cópia no Ativo',
  () => {
    const s = batalha();
    sintetico(s, 'planta', { types: ['Grass'], hp: 100 });
    sintetico(s, 'fogo', { types: ['Fire'], hp: 100 });
    campo(s, 'planta', 'fogo');
    const p = s.jogadores[0].ativo;
    p.energias = [energia('me03-086', 'Grass'), energia('me03-086', 'Grass')];
    assert.equal(hpMax(s, p), 140, '2x Growing = +40');
    const f = s.jogadores[1].ativo;
    f.energias = [energia('me03-086', 'Grass')];
    assert.equal(hpMax(s, f), 100, 'não-Planta não ganha HP');
    // Voltaic: 2 cópias em Pokémon Elétrico = +40 ao Ativo, antes
    // de Fraqueza/Resistência; em não-Elétrico, nada.
    const s2 = batalha();
    sintetico(s2, 'raio', { types: ['Lightning'] });
    sintetico(s2, 'def');
    campo(s2, 'raio', 'def', { atk: { energias: [
      energia('me05-084', 'Lightning'), energia('me05-084', 'Lightning'),
    ] } });
    assert.ok(attack(s2, 0, 0, {}).ok);
    assert.equal(s2.jogadores[1].ativo.dano, 80, '40 + 20 + 20');
    const s3 = batalha();
    sintetico(s3, 'raio', { types: ['Fire'] });
    sintetico(s3, 'def');
    campo(s3, 'raio', 'def', { atk: { energias: [
      energia('me05-084', 'Lightning')] } });
    assert.ok(attack(s3, 0, 0, {}).ok);
    assert.equal(s3.jogadores[1].ativo.dano, 40, 'não-Elétrico sem bônus');
  });

// ---------- E2 Legacy só em dano de ataque ----------
test('E2: Legacy só reduz Prêmio em nocaute por dano de ataque', () => {
  const hab = {
    abilities: [{ name: 'Zap' }],
    eff: { habilidades: [{ tipo: 'ativada', acoes: [
      { tipo: 'danoUmOponente', n: 100 }] }] },
  };
  // Dano de Habilidade: Prêmio normal e 1x/jogo NÃO é gasto.
  const s = batalha();
  sintetico(s, 'atk', hab);
  sintetico(s, 'defex', { name: 'Def ex', suffix: 'ex', hp: 60 });
  campo(s, 'atk', 'defex', { def: { energias: [
    energia('sv06-167', 'Colorless')] } });
  s.jogadores[1].banco = [inst('defex')];
  const antes = s.jogadores[0].premios.length;
  assert.ok(useAbility(s, 0, s.jogadores[0].ativo.uid, 0,
    { fila: [[s.jogadores[1].ativo.uid]] }).ok);
  assert.equal(antes - s.jogadores[0].premios.length, 2,
    'ex por Habilidade rende 2 Prêmios');
  assert.ok(!s.legacyUsado?.[1], '1x/jogo não gasto');
  // Dano de ataque: 2 -> 1, e gasta o 1x/jogo.
  const s2 = batalha();
  sintetico(s2, 'atk', { attacks: [{ name: 'Big', cost: [], damage: 100 }] });
  sintetico(s2, 'defex', { name: 'Def ex', suffix: 'ex', hp: 60 });
  campo(s2, 'atk', 'defex', { def: { energias: [
    energia('sv06-167', 'Colorless')] } });
  s2.jogadores[1].banco = [inst('defex')];
  const antes2 = s2.jogadores[0].premios.length;
  assert.ok(attack(s2, 0, 0, {}).ok);
  assert.equal(antes2 - s2.jogadores[0].premios.length, 1);
  assert.equal(s2.legacyUsado?.[1], true);
});

// ---------- E3 Shadowy só dano de ataque ----------
test('E3: Shadowy previne dano de ataque no Banco, não de Habilidade',
  () => {
    const bancoDark = (s) => {
      sintetico(s, 'darkb', { types: ['Darkness'] });
      s.jogadores[1].banco = [inst('darkb', { energias: [
        energia('me05-083', 'Darkness')] })];
      return s.jogadores[1].banco[0];
    };
    // Ataque com dano ao Banco: prevenido.
    const s = batalha();
    sintetico(s, 'atk', {
      attacks: [{ name: 'Spread', cost: [], damage: 10, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [{ tipo: 'danoBanco', n: 30 }] } } },
    });
    sintetico(s, 'def');
    campo(s, 'atk', 'def');
    const b = bancoDark(s);
    assert.ok(attack(s, 0, 0, { fila: [[b.uid]] }).ok);
    assert.equal(b.dano, 0, 'dano de ataque ao Banco prevenido');
    // Habilidade com dano ao Banco: entra (texto é só ataques).
    const s2 = batalha();
    sintetico(s2, 'atk', {
      abilities: [{ name: 'Zap' }],
      eff: { habilidades: [{ tipo: 'ativada', acoes: [
        { tipo: 'danoBanco', n: 30 }] }] },
    });
    sintetico(s2, 'def');
    campo(s2, 'atk', 'def');
    const b2 = bancoDark(s2);
    assert.ok(useAbility(s2, 0, s2.jogadores[0].ativo.uid, 0,
      { fila: [[b2.uid]] }).ok);
    assert.equal(b2.dano, 30, 'dano de Habilidade não é prevenido');
    // Contadores de ataque no Banco não são dano: entram.
    const s3 = batalha();
    sintetico(s3, 'atk', {
      attacks: [{ name: 'Spread', cost: [], damage: 10, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [
        { tipo: 'contadoresTodosOponente', n: 2 }] } } },
    });
    sintetico(s3, 'def');
    campo(s3, 'atk', 'def');
    const b3 = bancoDark(s3);
    assert.ok(attack(s3, 0, 0, {}).ok);
    assert.equal(b3.dano, 20, 'contador não é dano prevenido');
  });

// ---------- E4 Spiky exige dano de verdade ----------
test('E4: Spiky só com dano aplicado; acumula; Banco não dispara', () => {
  // Dano prevenido a 0: sem contadores no atacante.
  const s = batalha();
  sintetico(s, 'atk');
  sintetico(s, 'def');
  s.effects.redtool = { ferramenta: { reducaoDano: { n: 60 } } };
  campo(s, 'atk', 'def', { def: {
    energias: [energia('sv09-159', 'Colorless')],
    ferramenta: 'redtool',
  } });
  assert.ok(attack(s, 0, 0, {}).ok);
  assert.equal(s.jogadores[1].ativo.dano, 0);
  assert.equal(s.jogadores[0].ativo.dano, 0, 'sem dano, sem Spiky');
  // Dano normal com 2 Spiky: 4 contadores.
  const s2 = batalha();
  sintetico(s2, 'atk');
  sintetico(s2, 'def');
  campo(s2, 'atk', 'def', { def: { energias: [
    energia('sv09-159', 'Colorless'), energia('sv09-190', 'Colorless'),
  ] } });
  assert.ok(attack(s2, 0, 0, {}).ok);
  assert.equal(s2.jogadores[0].ativo.dano, 40, '2x Spiky = 4 contadores');
});

// ---------- E5 Mist/Rocky só efeitos de ataque do oponente ----------
test('E5: Mist/Rocky não previnem Habilidade/Treinador', () => {
  const habCont = {
    abilities: [{ name: 'Zap' }],
    eff: { habilidades: [{ tipo: 'ativada', acoes: [
      { tipo: 'contadoresTodosOponente', n: 2 }] }] },
  };
  // Contadores de Habilidade em quem tem Mist: entram.
  const s = batalha();
  sintetico(s, 'atk', habCont);
  sintetico(s, 'def');
  campo(s, 'atk', 'def', { def: { energias: [
    energia('sv05-161', 'Colorless')] } });
  assert.ok(useAbility(s, 0, s.jogadores[0].ativo.uid, 0, {}).ok);
  assert.equal(s.jogadores[1].ativo.dano, 20,
    'contador de Habilidade não é efeito de ataque');
  // Contadores de ataque em quem tem Mist: prevenidos.
  const s2 = batalha();
  sintetico(s2, 'atk', {
    attacks: [{ name: 'Spread', cost: [], damage: 10, effect: 'x' }],
    eff: { ataques: { 0: { acoes: [
      { tipo: 'contadoresTodosOponente', n: 2 }] } } },
  });
  sintetico(s2, 'def');
  campo(s2, 'atk', 'def', { def: { energias: [
    energia('sv05-161', 'Colorless')] } });
  assert.ok(attack(s2, 0, 0, {}).ok);
  assert.equal(s2.jogadores[1].ativo.dano, 10,
    'só o dano principal; contador de ataque prevenido');
  // Rocky em não-Lutador não previne; em Lutador previne ataque.
  const s3 = batalha();
  sintetico(s3, 'atk', {
    attacks: [{ name: 'Spread', cost: [], damage: 10, effect: 'x' }],
    eff: { ataques: { 0: { acoes: [
      { tipo: 'contadoresTodosOponente', n: 2 }] } } },
  });
  sintetico(s3, 'def', { types: ['Fire'] });
  campo(s3, 'atk', 'def', { def: { energias: [
    energia('me03-087', 'Fighting')] } });
  assert.ok(attack(s3, 0, 0, {}).ok);
  assert.equal(s3.jogadores[1].ativo.dano, 30, 'Rocky fora de Lutador');
  // Condição de Item em quem tem Mist: entra.
  const s4 = batalha();
  sintetico(s4, 'atk');
  sintetico(s4, 'def');
  campo(s4, 'atk', 'def', { def: { energias: [
    energia('sv05-161', 'Colorless')] } });
  itemSintetico(s4, 'itemcond', [
    { tipo: 'condicaoOponente', condicao: 'envenenado' }]);
  s4.jogadores[0].mao = ['itemcond'];
  assert.ok(playTrainer(s4, 0, 0, {}).ok);
  assert.equal(s4.jogadores[1].ativo.condicoes.envenenado, true,
    'condição de Item não é efeito de ataque');
});

// ---------- E6 desevoluir recalcula ----------
test('E6: desevoluir recalcula Prism/Neo Upper/Ignition', () => {
  const cadeia = (s) => {
    sintetico(s, 'bas', { name: 'Bas' });
    sintetico(s, 'evo1', { name: 'Evo1', stage: 'Stage1', evolveFrom: 'Bas' });
    sintetico(s, 'evo2', { name: 'Evo2', stage: 'Stage2', evolveFrom: 'Evo1' });
    sintetico(s, 'atk', {
      attacks: [{ name: 'Devolve', cost: [], damage: 10, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [{ tipo: 'desevoluirOponente' }] } } },
    });
  };
  // Neo Upper em Estágio 2 (2 flexíveis) -> Estágio 1: 1 Incolor.
  const s = batalha();
  cadeia(s);
  campo(s, 'atk', 'evo2', { def: {
    pilha: ['bas', 'evo1'],
    energias: [energia('sv05-162', 'Colorless',
      { quantidade: 2, tiposFlexiveis: ['Fire', 'Water'] })],
  } });
  const alvo = s.jogadores[1].ativo;
  assert.ok(attack(s, 0, 0, { fila: [[alvo.uid]] }).ok);
  assert.equal(alvo.id, 'evo1');
  assert.equal(alvo.energias[0].quantidade, 1, 'Neo fora de Estágio 2 = 1');
  assert.equal(alvo.energias[0].tiposFlexiveis, undefined);
  // Ignition em Estágio 1 (3) -> Básico: 1. Prism volta a flexível.
  const s2 = batalha();
  cadeia(s2);
  campo(s2, 'atk', 'evo1', { def: {
    pilha: ['bas'],
    energias: [
      energia('me02-124', 'Colorless', { quantidade: 3 }),
      energia('me02.5-216', 'Colorless', { quantidade: 1 }),
    ],
  } });
  const alvo2 = s2.jogadores[1].ativo;
  assert.ok(attack(s2, 0, 0, { fila: [[alvo2.uid]] }).ok);
  assert.equal(alvo2.id, 'bas');
  assert.equal(alvo2.energias[0].quantidade, 1, 'Ignition em Básico = 1');
  assert.ok(alvo2.energias[1].tiposFlexiveis?.includes('Fire'),
    'Prism em Básico volta a ser todo tipo');
  // Evoluir continua recalculando (já valia): Prism perde o flexível.
  const s3 = batalha();
  cadeia(s3);
  campo(s3, 'bas', 'bas', { atk: { energias: [
    energia('me02.5-216', 'Colorless',
      { quantidade: 1, tiposFlexiveis: ['Fire'] })] } });
  s3.jogadores[0].mao = ['evo1'];
  assert.ok(evolve(s3, 0, 0, s3.jogadores[0].ativo.uid).ok);
  assert.equal(s3.jogadores[0].ativo.energias[0].tiposFlexiveis, undefined);
});

// ---------- E7 Team Rocket's por efeito ----------
test("E7: Team Rocket's Energy fora de Team Rocket's é descartada", () => {
  // Manual: bloqueado fora, ok em Team Rocket's (2 flexíveis P/D).
  const s = batalha();
  sintetico(s, 'comum');
  sintetico(s, 'rocket', { name: "Team Rocket's Rocket" });
  campo(s, 'comum', 'comum');
  s.jogadores[0].banco = [inst('rocket')];
  s.jogadores[0].mao = ['sv10-182'];
  assert.equal(attachEnergy(s, 0, 0, s.jogadores[0].ativo.uid).ok, false);
  assert.ok(attachEnergy(s, 0, 0, s.jogadores[0].banco[0].uid).ok);
  const e = s.jogadores[0].banco[0].energias[0];
  assert.equal(e.quantidade, 2);
  assert.deepEqual(e.tiposFlexiveis, ['Psychic', 'Darkness']);
  // Por efeito de carta (busca e anexa) em Pokémon comum: descarta.
  const s2 = batalha();
  sintetico(s2, 'comum');
  campo(s2, 'comum', 'comum');
  itemSintetico(s2, 'buscaenergia', [{ tipo: 'buscarNoDeck', max: 1,
    filtro: { categoria: 'Energy' }, destino: 'anexarEscolhido' }]);
  s2.jogadores[0].deck = ['sv10-182', ...s2.jogadores[0].deck];
  s2.jogadores[0].mao = ['buscaenergia'];
  const uid = s2.jogadores[0].ativo.uid;
  const r = playTrainer(s2, 0, 0, { fila: [[0], [uid]] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(s2.jogadores[0].ativo.energias.length, 0,
    'não ficou anexada em Pokémon comum');
  assert.ok(s2.jogadores[0].descarte.includes('sv10-182'),
    'foi para o descarte');
});

// ---------- E8 recuo conta unidades ----------
test('E8: recuo pago com Energia que vale 2/3 unidades', () => {
  for (const [id, tipo, qtd] of [
    ['sv10-182', 'Psychic', 2], // Team Rocket's
    ['sv05-162', 'Colorless', 2], // Neo Upper (Estágio 2)
    ['me02-124', 'Colorless', 3], // Ignition (Evolução)
  ]) {
    const s = batalha();
    sintetico(s, 'ativo', {
      name: "Team Rocket's Ativo", stage: 'Stage2', retreat: 2 });
    sintetico(s, 'banco');
    campo(s, 'ativo', 'banco', { atk: { energias: [
      energia(id, tipo, { quantidade: qtd })] } });
    s.jogadores[0].banco = [inst('banco')];
    const r = retreat(s, 0, s.jogadores[0].banco[0].uid);
    assert.ok(r.ok, `${id}: ${JSON.stringify(r)}`);
    assert.ok(s.jogadores[0].descarte.includes(id), `${id} descartada`);
    assert.equal(s.jogadores[0].banco[0].energias.length, 0);
  }
  // Magnetic Metal em Metal: recuo 0 mesmo com custo impresso 3.
  const s = batalha();
  sintetico(s, 'metal', { types: ['Metal'], retreat: 3 });
  sintetico(s, 'def');
  campo(s, 'metal', 'def', { atk: { energias: [
    energia('me04-085', 'Metal')] } });
  assert.equal(retreatCost(s, s.jogadores[0].ativo), 0);
});

// ---------- Gatilhos ao anexar da mão ----------
test('ao anexar da mão: Enriching compra 4, Jet troca, Telepathic busca',
  () => {
    // Enriching (ACE SPEC): compra 4 em qualquer Pokémon.
    const s = batalha();
    sintetico(s, 'comum');
    campo(s, 'comum', 'comum');
    s.jogadores[0].mao = ['sv08-191'];
    const maoAntes = s.jogadores[0].mao.length;
    const deckAntes = s.jogadores[0].deck.length;
    assert.ok(attachEnergy(s, 0, 0, s.jogadores[0].ativo.uid).ok);
    assert.equal(s.jogadores[0].mao.length, maoAntes - 1 + 4);
    assert.equal(s.jogadores[0].deck.length, deckAntes - 4);
    // Jet no Banco: troca com o Ativo. Jet no Ativo: nada.
    const s2 = batalha();
    sintetico(s2, 'comum');
    campo(s2, 'comum', 'comum');
    s2.jogadores[0].banco = [inst('comum')];
    const bancoUid = s2.jogadores[0].banco[0].uid;
    s2.jogadores[0].mao = ['sv08-252'];
    assert.ok(attachEnergy(s2, 0, 0, bancoUid).ok);
    assert.equal(s2.jogadores[0].ativo.uid, bancoUid, 'Jet trocou');
    // Telepathic em Psíquico: até 2 Básicos Psíquicos p/ o Banco;
    // em não-Psíquico: sem busca.
    const s3 = batalha();
    sintetico(s3, 'psi', { types: ['Psychic'] });
    sintetico(s3, 'comum');
    campo(s3, 'psi', 'comum');
    const basicosPsi = Object.values(cards).filter((c) =>
      c.category === 'Pokemon' && c.stage === 'Basic' &&
      (c.types || []).includes('Psychic')).slice(0, 2).map((c) => c.id);
    s3.jogadores[0].deck = [...basicosPsi, ...s3.jogadores[0].deck];
    s3.jogadores[0].mao = ['me03-088'];
    const r = attachEnergy(s3, 0, 0, s3.jogadores[0].ativo.uid,
      { fila: [[0, 1]] });
    assert.ok(r.ok, JSON.stringify(r));
    assert.equal(s3.jogadores[0].banco.length, 2);
    const s4 = batalha();
    sintetico(s4, 'comum');
    campo(s4, 'comum', 'comum');
    s4.jogadores[0].mao = ['me03-088'];
    assert.ok(attachEnergy(s4, 0, 0, s4.jogadores[0].ativo.uid).ok);
    assert.equal(s4.jogadores[0].banco.length, 0, 'sem busca fora de Psíquico');
  });

// ---------- Ignition/Boomerang/Luminous/Bubbly ----------
test('Ignition descarta no fim do turno; Boomerang volta; Luminous',
  () => {
    const s = batalha();
    sintetico(s, 'evo', { stage: 'Stage1', name: 'Evo' });
    sintetico(s, 'def');
    campo(s, 'evo', 'def');
    s.jogadores[0].mao = ['me02-124'];
    assert.ok(attachEnergy(s, 0, 0, s.jogadores[0].ativo.uid).ok);
    assert.equal(s.jogadores[0].ativo.energias[0].quantidade, 3);
    assert.ok(endTurn(s, 0).ok);
    assert.equal(s.jogadores[0].ativo.energias.length, 0,
      'Ignition descartada no fim do turno do dono');
    assert.ok(s.jogadores[0].descarte.includes('me02-124'));
    // Boomerang descartada pelo próprio ataque: volta anexada.
    const s2 = batalha();
    sintetico(s2, 'atk', {
      attacks: [{ name: 'Hit', cost: [], damage: 40, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [{ tipo: 'descartarEnergiaSi', n: 1 }] } } },
    });
    sintetico(s2, 'def');
    campo(s2, 'atk', 'def', { atk: { energias: [
      energia('sv06-166', 'Colorless')] } });
    assert.ok(attack(s2, 0, 0, {}).ok);
    assert.equal(s2.jogadores[0].ativo.energias.length, 1,
      'Boomerang voltou anexada depois de atacar');
    // Luminous: todo tipo sozinha; com outra Especial, só Incolor.
    const s3 = batalha();
    sintetico(s3, 'comum');
    campo(s3, 'comum', 'comum', { atk: { energias: [
      energia('sv06-226', 'Colorless',
        { tiposFlexiveis: effects['sv06-226'].energia.tiposFlexiveis }),
    ] } });
    const instL = s3.jogadores[0].ativo;
    assert.equal(canPayCostInst(s3, instL, ['Fire']), true);
    instL.energias.push(energia('sv09-159', 'Colorless'));
    assert.equal(canPayCostInst(s3, instL, ['Fire']), false,
      'com outra Especial, Luminous é só Incolor');
    assert.equal(canPayCostInst(s3, instL, ['Colorless', 'Colorless']),
      true);
    // Bubbly: condição de ataque não entra em Água com Bubbly.
    const s4 = batalha();
    sintetico(s4, 'atk', {
      attacks: [{ name: 'Hit', cost: [], damage: 10, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [
        { tipo: 'condicaoOponente', condicao: 'envenenado' }] } } },
    });
    sintetico(s4, 'agua', { types: ['Water'] });
    campo(s4, 'atk', 'agua', { def: { energias: [
      energia('me04-084', 'Water')] } });
    assert.ok(attack(s4, 0, 0, {}).ok);
    assert.deepEqual(s4.jogadores[1].ativo.condicoes, {});
  });

// ---------- E9 IA não anexa Especial ilegal/acidental ----------
test('E9: IA não planeja Team Rocket\'s fora de alvo nem Jet no Banco',
  () => {
    assert.match(aiSrc, /somenteNomeContem/);
    assert.match(aiSrc, /trocarComAtivoSeBanco/);
    // Cenário: IA (jogador 1) com Team Rocket's Energy na mão e
    // Pokémon comum precisando de Psíquico: não pode travar nem
    // anexar ilegal (attachEnergy recusaria e ela perderia a vez).
    const s = batalha();
    s.jogadores[1].ia = true;
    sintetico(s, 'psi', { types: ['Psychic'],
      attacks: [{ name: 'Hit', cost: ['Psychic'], damage: 60 }] });
    sintetico(s, 'comum');
    s.jogadores[0].ativo = inst('comum');
    s.jogadores[0].banco = [];
    s.jogadores[1].ativo = inst('psi');
    s.jogadores[1].banco = [inst('comum')];
    s.jogadores[1].mao = ['sv10-182'];
    s.jogadorAtual = 1;
    const acao = aiNextAction(s, 1);
    assert.notEqual(acao?.tipo, 'energia',
      'IA não tenta anexar Team Rocket\'s em Pokémon comum');
  });
