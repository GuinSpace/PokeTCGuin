// Graves sistema/motor (relatórios 01 itens 1,2,5,6,7 e 02
// G2/G3/G4/G6): snapshot das marcas de habilidade, mulligan sem
// teto, pendente pós-fim, Blowtorch/Estádio lendário, fóssil com
// 2ª Ferramenta, prevenção qualificada, danoExtraFixo, Milotic
// (oponenteNaoVoltaMao), fontes/condições novas, custo de
// habilidade, Full Metal Lab e Drag Off (danoNovoAtivo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, useAbility, abilityUsable,
  concede, resolvePending, discardFossil,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `g${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic').id;

function batalha(seed = 7) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['Guinsilva', 'IA'],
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
// Pokémon sintético p/ testar o esquema do motor sem depender da
// codificação de uma carta específica.
function sintetico(state, id, {
  name = id, types = ['Colorless'], stage = 'Basic', hp = 300,
  weaknesses = [], resistances = [], abilities = [],
  attacks = [{ name: 'Hit', cost: [], damage: 40 }],
  suffix = undefined, acoesAtaque = null, habilidades = null,
  marcador = null,
} = {}) {
  state.cards[id] = {
    id, name, category: 'Pokemon', types, stage, hp, weaknesses,
    resistances, abilities, attacks, retreat: 1, suffix,
  };
  const eff = {};
  if (acoesAtaque) {
    eff.ataques = {};
    acoesAtaque.forEach((acoes, idx) => {
      if (acoes) eff.ataques[String(idx)] = { acoes };
    });
  }
  if (habilidades) eff.habilidades = habilidades;
  if (Object.keys(eff).length) state.effects[id] = eff;
  if (marcador) state.markers[id] = [marcador];
  return id;
}
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return state;
}

// ---------- Relatório 01.1: snapshot das marcas ----------
test('Pecharunt ex: escolha não consome a marca 1x/turno pelo nome', () => {
  const state = batalha();
  state.jogadores[0].ativo = inst(basico);
  const pecharunt = inst('sv06.5-039');
  const alvo = inst('me06-060'); // Sableye (Darkness)
  state.jogadores[0].banco = [pecharunt, alvo, inst('me06-063')];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];

  const r1 = useAbility(state, 0, pecharunt.uid, 0, {});
  assert.ok(r1.precisaEscolha, 'pede a escolha do alvo');
  // A tentativa desfeita não deixa a marca para trás.
  assert.equal(state.habilidadeNomeUsadaContagem?.['0:Subjugating Chains'],
    undefined);
  assert.equal(abilityUsable(state, 0, pecharunt, 0), true);

  const r2 = useAbility(state, 0, pecharunt.uid, 0,
    { fila: [[alvo.uid]] });
  assert.equal(r2.ok, true);
  assert.equal(state.jogadores[0].ativo, alvo);
  assert.equal(alvo.condicoes.envenenado, true);
  // Agora sim a marca vale pelo resto do turno.
  assert.equal(abilityUsable(state, 0, pecharunt, 0), false);
});

test('Arceus VSTAR: escolha não consome a marca 1x no jogo', () => {
  const state = batalha();
  const arceus = inst('30th-c-027');
  state.jogadores[0].ativo = arceus;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[0].deck = ['mee-001', 'mee-002', 'mee-003'];
  const maoAntes = state.jogadores[0].mao.length;

  const r1 = useAbility(state, 0, arceus.uid, 0, {});
  assert.ok(r1.precisaEscolha, 'pede a busca no deck');
  assert.equal(state.habilidadeJogoUsada?.['0:VSTAR Power'], undefined);

  const r2 = useAbility(state, 0, arceus.uid, 0, { fila: [[0, 1]] });
  assert.equal(r2.ok, true);
  assert.equal(state.jogadores[0].mao.length, maoAntes + 2);
  assert.equal(state.habilidadeJogoUsada['0:VSTAR Power'], true);
  assert.equal(useAbility(state, 0, arceus.uid, 0, {}).ok, false);
});

// ---------- Relatório 01.2: mulligan ----------
test('mulligan sem teto: 1 Básico em 60, seeds 1..400 sempre com mão', () => {
  const deckUmBasico = [basico, ...Array(59).fill('mee-001')];
  const deckNormal = [...Array(10).fill(basico),
    ...Array(50).fill('mee-002')];
  for (let seed = 1; seed <= 400; seed++) {
    const state = createBattle({
      deckA: deckUmBasico, deckB: deckNormal,
      cards, effects, markers, seed, iaA: false, iaB: true,
    });
    const [a, b] = state.jogadores;
    assert.ok(a.mao.some((id) => isBasicPokemon(state, id)),
      `seed ${seed}: mão com Básico`);
    assert.equal(a.mao.length + a.deck.length + a.premios.length, 60,
      `seed ${seed}: conservação A`);
    const totalB = b.mao.length + b.deck.length + b.premios.length +
      (b.ativo ? 1 : 0) + b.banco.length;
    assert.equal(totalB, 60, `seed ${seed}: conservação B`);
  }
});

test('mulligan: deck sem nenhum Básico mantém a mão (não esvazia)', () => {
  const state = createBattle({
    deckA: Array(60).fill('mee-001'),
    deckB: [...Array(10).fill(basico), ...Array(50).fill('mee-002')],
    cards, effects, markers, seed: 22, iaA: false, iaB: true,
  });
  assert.equal(state.jogadores[0].mao.length, 7);
  assert.equal(state.jogadores[0].premios.length, 6);
});

// ---------- Relatório 01.5: pendente pós-fim ----------
test('desistir com pendente limpa tudo e resolvePending recusa', () => {
  const state = batalha();
  campo(state, basico, basico);
  const banco = inst(basico);
  state.jogadores[0].banco = [banco];
  state.jogadores[0].descarte = [];
  state.pendente = { tipo: 'promover', jogador: 0, opcoes: [banco.uid] };
  state.filaPendentes = [
    { tipo: 'powerglass', jogador: 0, carta: 'x' },
    { tipo: 'moverEnergiaKO', jogador: 0, energias: ['mee-001'],
      opcoes: [banco.uid] },
  ];
  state.aguardandoFimTurno = true;
  const ativoAntes = state.jogadores[0].ativo;

  assert.equal(concede(state, 0).ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.pendente, null);
  assert.deepEqual(state.filaPendentes, []);
  assert.equal(state.aguardandoFimTurno, false);
  // Energia do KO pendente foi ao descarte (conservação).
  assert.deepEqual(state.jogadores[0].descarte, ['mee-001']);
  // Nada promove depois do fim nem grava log depois da vitória.
  assert.equal(resolvePending(state, banco.uid).ok, false);
  assert.equal(state.jogadores[0].ativo, ativoAntes);
  assert.equal(state.log[state.log.length - 1].chave, 'logVitoria');
});

// ---------- Relatório 01.6: Blowtorch / Estádio ----------
function blowtorchState(estadio, estadioCartas) {
  const state = batalha();
  campo(state, basico, basico);
  state.cards['teste-blowtorch'] = {
    id: 'teste-blowtorch', name: 'Blowtorch', category: 'Trainer',
    trainerType: 'Item',
  };
  state.effects['teste-blowtorch'] = { treinador: { acoes: [
    { tipo: 'descartarFerramentaOuEnergiaEspecialOuEstadio' }] } };
  state.estadio = estadio;
  state.estadioDono = 1;
  state.estadioCartas = estadioCartas;
  state.jogadores[0].mao = ['teste-blowtorch'];
  state.jogadores[1].descarte = [];
  return state;
}
test('Blowtorch em Estádio comum: sem resíduo, carta no descarte do dono', () => {
  const state = blowtorchState('sv07-131', ['sv07-131']);
  const r = playTrainer(state, 0, 0, { fila: [['estadio']] });
  assert.equal(r.ok, true);
  assert.equal(state.estadio, null);
  assert.equal(state.estadioDono, null);
  assert.deepEqual(state.estadioCartas, []);
  assert.deepEqual(state.jogadores[1].descarte, ['sv07-131']);
});
test('Blowtorch em Estádio lendário: as duas metades vão ao descarte', () => {
  const state = blowtorchState('me06-094', ['me06-094', 'me06-095']);
  const r = playTrainer(state, 0, 0, { fila: [['estadio']] });
  assert.equal(r.ok, true);
  assert.equal(state.estadio, null);
  assert.equal(state.estadioDono, null);
  assert.deepEqual(state.estadioCartas, []);
  assert.deepEqual([...state.jogadores[1].descarte].sort(),
    ['me06-094', 'me06-095']);
});

// ---------- Relatório 01.7: fóssil com 2ª Ferramenta ----------
test('discardFossil descarta pilha, Energias e as duas Ferramentas', () => {
  const state = batalha();
  const fossil = inst('me05-072', {
    ferramenta: 'ferr-a', ferramenta2: 'ferr-b',
    energias: [{ id: 'mee-001', tipo: 'Grass' }],
  });
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [fossil];
  state.jogadores[0].descarte = [];
  assert.equal(discardFossil(state, 0, fossil.uid).ok, true);
  assert.deepEqual([...state.jogadores[0].descarte].sort(),
    ['ferr-a', 'ferr-b', 'me05-072', 'mee-001']);
  assert.equal(state.jogadores[0].banco.length, 0);
});

// ---------- G4: prevenção qualificada ----------
function danoAposAtaque({ atk, def, efeitoDef, marcadorAtk = null }) {
  const state = batalha();
  sintetico(state, 'teste-atk', { ...atk, marcador: marcadorAtk });
  sintetico(state, 'teste-def', def);
  campo(state, 'teste-atk', 'teste-def', {
    def: efeitoDef ? { efeitos: [{ tipo: 'previneDano',
      expiraContagem: 999, ...efeitoDef }] } : {},
  });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  return state.jogadores[1].ativo.dano;
}
test('previneDano de basicoNaoIncolor / comHabilidade / antigo', () => {
  const hit = [{ name: 'Hit', cost: [], damage: 40 }];
  // Básico não-Incolor previne; Incolor e Evolução, não.
  assert.equal(danoAposAtaque({
    atk: { types: ['Fire'], attacks: hit }, def: {},
    efeitoDef: { de: 'basicoNaoIncolor' } }), 0);
  assert.equal(danoAposAtaque({
    atk: { types: ['Colorless'], attacks: hit }, def: {},
    efeitoDef: { de: 'basicoNaoIncolor' } }), 40);
  assert.equal(danoAposAtaque({
    atk: { types: ['Fire'], stage: 'Stage1', attacks: hit }, def: {},
    efeitoDef: { de: 'basicoNaoIncolor' } }), 40);
  // Com Habilidade previne; sem, não.
  assert.equal(danoAposAtaque({
    atk: { attacks: hit, abilities: [{ name: 'Hab', effect: 'x' }] },
    def: {}, efeitoDef: { de: 'comHabilidade' } }), 0);
  assert.equal(danoAposAtaque({
    atk: { attacks: hit }, def: {},
    efeitoDef: { de: 'comHabilidade' } }), 40);
  // Ancient (marcador) previne; sem marcador, não.
  assert.equal(danoAposAtaque({
    atk: { attacks: hit }, def: {}, efeitoDef: { de: 'antigo' },
    marcadorAtk: 'Ancient' }), 0);
  assert.equal(danoAposAtaque({
    atk: { attacks: hit }, def: {}, efeitoDef: { de: 'antigo' } }), 40);
});
test('previneDano de danoAte compara após Fraqueza/Resistência', () => {
  const hit = (damage) => [{ name: 'Hit', cost: [], damage }];
  const efeitoDef = { de: 'danoAte', teto: 60 };
  assert.equal(danoAposAtaque({
    atk: { attacks: hit(60) }, def: {}, efeitoDef }), 0);
  assert.equal(danoAposAtaque({
    atk: { attacks: hit(70) }, def: {}, efeitoDef }), 70);
  // Fraqueza dobra antes da comparação: 40 -> 80, não previne.
  assert.equal(danoAposAtaque({
    atk: { types: ['Fire'], attacks: hit(40) },
    def: { weaknesses: [{ type: 'Fire', value: '×2' }] },
    efeitoDef }), 80);
  // 30 -> 60 na Fraqueza: previne.
  assert.equal(danoAposAtaque({
    atk: { types: ['Fire'], attacks: hit(30) },
    def: { weaknesses: [{ type: 'Fire', value: '×2' }] },
    efeitoDef }), 0);
  // Resistência tira 30 antes: 90 -> 60, previne.
  assert.equal(danoAposAtaque({
    atk: { types: ['Fire'], attacks: hit(90) },
    def: { resistances: [{ type: 'Fire', value: '-30' }] },
    efeitoDef }), 0);
});
test('efeitoDefensivoSi de danoAte guarda o teto e previne no turno seguinte', () => {
  const state = batalha();
  sintetico(state, 'teste-defensivo', {
    attacks: [{ name: 'Guard', cost: [], damage: 0, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'efeitoDefensivoSi', efeito: 'previneDano',
      de: 'danoAte', teto: 60 }]],
  });
  sintetico(state, 'teste-atacante', {
    attacks: [{ name: 'Hit', cost: [], damage: 50 }],
  });
  campo(state, 'teste-defensivo', 'teste-atacante');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo.efeitos[0].teto, 60);
  // Turno do oponente: 50 <= 60, prevenido.
  assert.equal(state.jogadorAtual, 1);
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 0);
});

// ---------- G6: danoExtraFixo ----------
test('danoExtraFixo soma no dano (topo e dentro de moedasAmbas)', () => {
  const state = batalha();
  sintetico(state, 'teste-fixo', {
    attacks: [{ name: 'Hit', cost: [], damage: 10, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'danoExtraFixo', n: 20 }]],
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-fixo', 'teste-alvo');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 30);

  // Bewear: 2 caras -> +100.
  let achou = false;
  for (let k = 1; k < 200 && !achou; k++) {
    const s2 = batalha();
    sintetico(s2, 'teste-bewear', {
      attacks: [{ name: 'Hyper', cost: [], damage: 10, effect: 'x' }],
      acoesAtaque: [[{ tipo: 'moedasAmbas',
        acoes: [{ tipo: 'danoExtraFixo', n: 100 }] }]],
    });
    sintetico(s2, 'teste-alvo', {});
    campo(s2, 'teste-bewear', 'teste-alvo');
    s2.rngState = k;
    assert.equal(attack(s2, 0, 0, {}).ok, true);
    if (s2.jogadores[1].ativo.dano === 110) achou = true;
    else assert.equal(s2.jogadores[1].ativo.dano, 10);
  }
  assert.ok(achou, 'alguma seed dá 2 caras');
});

// ---------- G6: Milotic ----------
function turoState({ miloticBanco = null } = {}) {
  const state = batalha();
  campo(state, basico, basico);
  state.cards['teste-turo'] = {
    id: 'teste-turo', name: "Professor Turo's Scenario",
    category: 'Trainer', trainerType: 'Supporter',
  };
  state.effects['teste-turo'] = { treinador: { acoes: [
    { tipo: 'voltarPokemonSeuMao' }] } };
  state.jogadores[0].ativo.energias = [{ id: 'mee-001', tipo: 'Grass' }];
  state.jogadores[0].banco = [inst(basico)];
  state.jogadores[0].mao = ['teste-turo'];
  if (miloticBanco != null) {
    state.jogadores[miloticBanco].banco = [
      ...state.jogadores[miloticBanco].banco, inst('sv06-050')];
  }
  return state;
}
test('Milotic: Acerola/Turo do oponente não joga; do dono, joga', () => {
  // Milotic no Banco do oponente: Apoiador sem alvo, fica na mão.
  let state = turoState({ miloticBanco: 1 });
  const ativo = state.jogadores[0].ativo;
  assert.equal(playTrainer(state, 0, 0, {}).ok, false);
  assert.deepEqual(state.jogadores[0].mao, ['teste-turo']);
  assert.equal(state.jogadores[0].ativo, ativo);

  // Milotic do próprio jogador: os dele voltam normalmente.
  state = turoState({ miloticBanco: 0 });
  assert.equal(playTrainer(state, 0, 0,
    { fila: [[state.jogadores[0].ativo.uid]] }).ok, true);
  assert.ok(state.jogadores[0].mao.includes(ativo.id));

  // Sem Milotic: volta Pokémon + Energia anexada.
  state = turoState();
  const idAtivo = state.jogadores[0].ativo.id;
  assert.equal(playTrainer(state, 0, 0,
    { fila: [[state.jogadores[0].ativo.uid]] }).ok, true);
  assert.ok(state.jogadores[0].mao.includes(idAtivo));
  assert.ok(state.jogadores[0].mao.includes('mee-001'));
});
test('Milotic: Energia do Defensor e devolução não vão à mão', () => {
  const montar = (acao) => {
    const state = batalha();
    sintetico(state, 'teste-acao', {
      attacks: [{ name: 'Hit', cost: [], damage: 0, effect: 'x' }],
      acoesAtaque: [[acao]],
    });
    sintetico(state, 'teste-evo', { stage: 'Stage1' });
    campo(state, 'teste-acao', 'teste-evo', {
      def: { pilha: [basico],
        energias: [{ id: 'mee-002', tipo: 'Fire' }] },
    });
    state.jogadores[1].mao = [];
    return state;
  };
  // Energia do Defensor p/ a mão dele: bloqueada com Milotic.
  let state = montar({ tipo: 'energiaDefensorParaMao', n: 1 });
  // Milotic do atacante: o Defensor é o oponente dela.
  state.jogadores[0].banco = [inst('sv06-050')];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.energias.length, 1);
  assert.ok(!state.jogadores[1].mao.includes('mee-002'));
  // Sem Milotic, vai. (A mão também ganha a compra do turno dele.)
  state = montar({ tipo: 'energiaDefensorParaMao', n: 1 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.energias.length, 0);
  assert.ok(state.jogadores[1].mao.includes('mee-002'));

  // Devolver a evolução do Ativo oponente: bloqueada com Milotic.
  state = montar({ tipo: 'devolveAtivoOponente' });
  state.jogadores[0].banco = [inst('sv06-050')];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.id, 'teste-evo');
  assert.ok(!state.jogadores[1].mao.includes('teste-evo'));
  state = montar({ tipo: 'devolveAtivoOponente' });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.id, basico);
  assert.ok(state.jogadores[1].mao.includes('teste-evo'));
});
test('Milotic: voltarParaMao próprio trava, embaralhar no deck não', () => {
  const montar = (tipo) => {
    const state = batalha();
    sintetico(state, 'teste-volta', {
      attacks: [{ name: 'Hit', cost: [], damage: 0, effect: 'x' }],
      acoesAtaque: [[{ tipo }]],
    });
    campo(state, 'teste-volta', basico);
    state.jogadores[0].banco = [inst(basico)];
    state.jogadores[1].banco = [inst('sv06-050')];
    return state;
  };
  let state = montar('voltarParaMao');
  const ativo = state.jogadores[0].ativo;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo, ativo, 'ficou em jogo');

  state = montar('embaralharSiNoDeck');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.ok(state.jogadores[0].deck.includes('teste-volta'),
    'embaralhar no deck continua valendo');
});

// ---------- G2: fontes ----------
function danoComFonte(fonte, montar) {
  const state = batalha();
  sintetico(state, 'teste-fonte', {
    attacks: [{ name: 'Hit', cost: [], damage: 0, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'danoExtraPor', fonte, n: 10 }]],
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-fonte', 'teste-alvo');
  montar(state);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  return state.jogadores[1].ativo.dano;
}
test('fontes pokemonPrefixo/Tipo/Marcador/Estagio/ExV/contadoresBanco', () => {
  assert.equal(danoComFonte("pokemonPrefixoSeus:Erika's", (s) => {
    sintetico(s, 't-erika1', { name: "Erika's Oddish" });
    sintetico(s, 't-erika2', { name: "Erika's Gloom", stage: 'Stage1' });
    sintetico(s, 't-outro', { name: 'Outro' });
    s.jogadores[0].banco = [inst('t-erika1'), inst('t-erika2'),
      inst('t-outro')];
  }), 20);
  assert.equal(danoComFonte('pokemonTipoSeus:Grass', (s) => {
    sintetico(s, 't-grama', { types: ['Grass'] });
    sintetico(s, 't-fogo', { types: ['Fire'] });
    s.jogadores[0].banco = [inst('t-grama'), inst('t-grama'),
      inst('t-fogo')];
  }), 20);
  assert.equal(danoComFonte('pokemonMarcadorSeus:Ancient', (s) => {
    sintetico(s, 't-antigo', { marcador: 'Ancient' });
    sintetico(s, 't-comum', {});
    s.jogadores[0].banco = [inst('t-antigo'), inst('t-antigo'),
      inst('t-comum')];
  }), 20);
  assert.equal(danoComFonte('pokemonEstagioSeus:Stage1', (s) => {
    sintetico(s, 't-e1', { stage: 'Stage1' });
    sintetico(s, 't-basico', {});
    s.jogadores[0].banco = [inst('t-e1'), inst('t-e1'), inst('t-basico')];
  }), 20);
  assert.equal(danoComFonte('pokemonEstagioSeus:Basic', (s) => {
    sintetico(s, 't-e1', { stage: 'Stage1' });
    sintetico(s, 't-basico', {});
    // Ativo (Básico) + 1 Básico no Banco = 2.
    s.jogadores[0].banco = [inst('t-e1'), inst('t-basico')];
  }), 20);
  assert.equal(danoComFonte('pokemonExVOponente', (s) => {
    sintetico(s, 't-ex', { name: 'Coisa ex', suffix: 'ex' });
    sintetico(s, 't-v', { name: 'Coisa V' });
    sintetico(s, 't-comum', {});
    s.jogadores[1].ativo = inst('t-ex');
    s.jogadores[1].banco = [inst('t-v'), inst('t-comum')];
  }), 20);
  assert.equal(danoComFonte('pokemonExOponente', (s) => {
    sintetico(s, 't-ex', { name: 'Coisa ex', suffix: 'ex' });
    sintetico(s, 't-v', { name: 'Coisa V' });
    s.jogadores[1].ativo = inst('t-ex');
    s.jogadores[1].banco = [inst('t-v')];
  }), 10);
  assert.equal(danoComFonte("contadoresBancoPrefixo:Cynthia's", (s) => {
    sintetico(s, 't-cynthia', { name: "Cynthia's Spiritomb" });
    sintetico(s, 't-outro', { name: 'Outro' });
    s.jogadores[0].banco = [inst('t-cynthia', { dano: 30 }),
      inst('t-cynthia', { dano: 20 }), inst('t-outro', { dano: 50 })];
  }), 50);
  assert.equal(danoComFonte('contadoresBancoTipo:Fighting', (s) => {
    sintetico(s, 't-lutador', { types: ['Fighting'] });
    sintetico(s, 't-fogo', { types: ['Fire'] });
    s.jogadores[0].banco = [inst('t-lutador', { dano: 40 }),
      inst('t-fogo', { dano: 90 })];
  }), 40);
});

// ---------- G2: condições ----------
function danoComCondicao(condicao, montar) {
  const state = batalha();
  sintetico(state, 'teste-cond', {
    attacks: [{ name: 'Hit', cost: [], damage: 10, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'danoExtraSe', condicao, n: 80 }]],
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-cond', 'teste-alvo');
  montar(state);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  return state.jogadores[1].ativo.dano;
}
test('condições siComEnergiaTipo / jogouApoiadorNomeContem / Marcador', () => {
  assert.equal(danoComCondicao('siComEnergiaTipo:Lightning', (s) => {
    s.jogadores[0].ativo.energias = [{ id: 'mee-004', tipo: 'Lightning' }];
  }), 90);
  assert.equal(danoComCondicao('siComEnergiaTipo:Lightning', (s) => {
    s.jogadores[0].ativo.energias = [{ id: 'mee-002', tipo: 'Fire' }];
  }), 10);

  const apoiador = (s, id, name, trainerType = 'Supporter') => {
    s.cards[id] = { id, name, category: 'Trainer', trainerType };
    s.jogadores[0].cartasJogadasTurno = [name];
    s.jogadores[0].cartasJogadasTurnoIds = [id];
  };
  assert.equal(danoComCondicao('jogouApoiadorNomeContem:Team Rocket',
    (s) => apoiador(s, 't-ap1', "Team Rocket's Giovanni")), 90);
  // Item com o trecho no nome não é Apoiador.
  assert.equal(danoComCondicao('jogouApoiadorNomeContem:Team Rocket',
    (s) => apoiador(s, 't-ap2', "Team Rocket's Ball", 'Item')), 10);
  assert.equal(danoComCondicao('jogouApoiadorNomeContem:Team Rocket',
    (s) => apoiador(s, 't-ap3', "Professor's Research")), 10);

  // Ciphermaniac's Codebreaking tem marcador Future.
  assert.equal(danoComCondicao('jogouApoiadorMarcador:Future', (s) => {
    s.jogadores[0].cartasJogadasTurnoIds = ['sv05-145'];
  }), 90);
  assert.equal(danoComCondicao('jogouApoiadorMarcador:Future',
    (s) => apoiador(s, 't-ap4', "Professor's Research")), 10);
});

// ---------- G2: custo de habilidade ----------
test('custoDescartarEnergiaBasicaTipo libera e descarta a Básica certa', () => {
  const montar = (mao, acoes) => {
    const state = batalha();
    sintetico(state, 'teste-volcarona', {
      types: ['Fire'], stage: 'Stage1',
      abilities: [{ name: 'Hab', effect: 'x' }],
      habilidades: [{ tipo: 'ativada',
        custoDescartarEnergiaBasicaTipo: 'Fire', acoes }],
    });
    campo(state, 'teste-volcarona', basico);
    state.jogadores[0].mao = mao;
    state.jogadores[0].descarte = [];
    return state;
  };
  // Sem Energia Básica de Fogo na mão: não libera.
  let state = montar(['mee-001'],
    [{ tipo: 'condicaoOponente', condicao: 'queimado' }]);
  assert.equal(abilityUsable(state, 0, state.jogadores[0].ativo, 0),
    false);
  // Com: descarta só a de Fogo e aplica o efeito.
  state = montar(['mee-001', 'mee-002'],
    [{ tipo: 'condicaoOponente', condicao: 'queimado' }]);
  assert.equal(useAbility(state, 0,
    state.jogadores[0].ativo.uid, 0, {}).ok, true);
  assert.deepEqual(state.jogadores[0].mao, ['mee-001']);
  assert.deepEqual(state.jogadores[0].descarte, ['mee-002']);
  assert.equal(state.jogadores[1].ativo.condicoes.queimado, true);

  // Com escolha depois do custo: tentativa desfeita não descarta,
  // retomada descarta uma vez só.
  state = montar(['mee-002'],
    [{ tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao' }]);
  state.jogadores[0].deck = ['mee-003'];
  const uid = state.jogadores[0].ativo.uid;
  assert.ok(useAbility(state, 0, uid, 0, {}).precisaEscolha);
  assert.deepEqual(state.jogadores[0].mao, ['mee-002']);
  assert.equal(useAbility(state, 0, uid, 0, { fila: [[0]] }).ok, true);
  assert.deepEqual(state.jogadores[0].descarte, ['mee-002']);
  assert.deepEqual(state.jogadores[0].mao, ['mee-003']);
});

// ---------- G2: Full Metal Lab ----------
test('reducaoTipoAmbos:Metal -30 dos dois lados; reducaoNomeAmbos intacta', () => {
  const montar = (defTypes, estadio, effEstadio = null) => {
    const state = batalha();
    sintetico(state, 'teste-atk50', {
      attacks: [{ name: 'Hit', cost: [], damage: 50 }],
    });
    sintetico(state, 'teste-defmetal', { types: defTypes });
    campo(state, 'teste-atk50', 'teste-defmetal');
    state.estadio = estadio;
    state.estadioDono = 1;
    state.estadioCartas = [estadio];
    if (effEstadio) state.effects[estadio] = effEstadio;
    return state;
  };
  let state = montar(['Metal'], 'sv05-148');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 20);
  // Tipo errado: sem redução.
  state = montar(['Fire'], 'sv05-148');
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 50);
  // Outro lado atacando Metal: também -30 (ambos).
  state = montar(['Metal'], 'sv05-148');
  state.jogadores[0].ativo = inst('teste-defmetal');
  state.jogadores[1].ativo = inst('teste-atk50');
  state.jogadorAtual = 1;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 20);
  // Estádio antigo por nome continua funcionando.
  state = montar(['Fire'], 'teste-estadio-nome',
    { treinador: { reducaoNomeAmbos: { nome: 'teste-defmetal', n: 30 } } });
  state.cards['teste-estadio-nome'] = {
    id: 'teste-estadio-nome', name: 'Estadio Nome',
    category: 'Trainer', trainerType: 'Stadium',
  };
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 20);
});

// ---------- G3: Drag Off ----------
function dragOffState(acao, { damage = 0, banco = true, defExtra = {} } = {}) {
  const state = batalha();
  sintetico(state, 'teste-drag', {
    types: ['Fire'],
    attacks: [{ name: 'Drag Off', cost: [], damage, effect: 'x' }],
    acoesAtaque: [[acao]],
  });
  sintetico(state, 'teste-velho', {});
  sintetico(state, 'teste-novo', { ...defExtra });
  campo(state, 'teste-drag', 'teste-velho');
  const novo = inst('teste-novo');
  state.jogadores[1].banco = banco ? [novo] : [];
  return { state, novo };
}
test('Drag Off: troca e causa danoNovoAtivo no novo Ativo (Fraqueza)', () => {
  const { state, novo } = dragOffState(
    { tipo: 'trocarBancoOponente', danoNovoAtivo: 40 },
    { defExtra: { weaknesses: [{ type: 'Fire', value: '×2' }] } });
  const velho = state.jogadores[1].ativo;
  assert.equal(attack(state, 0, 0,
    { fila: [[novo.uid]] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(novo.dano, 80, '40 dobrado na Fraqueza');
  assert.equal(velho.dano, 0);
  assert.ok(state.jogadores[1].banco.includes(velho));
});
test('Drag Off: sem Banco não acerta o atual; com Banco não duplica impresso', () => {
  // Dano impresso 30 + danoNovoAtivo 40: só os 40 do novo Ativo.
  let { state, novo } = dragOffState(
    { tipo: 'trocarBancoOponente', danoNovoAtivo: 40 }, { damage: 30 });
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(novo.dano, 40);
  // Sem Banco: nada de dano no Ativo atual.
  ({ state } = dragOffState(
    { tipo: 'trocarBancoOponente', danoNovoAtivo: 40 },
    { damage: 30, banco: false }));
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 0);
  // Prevenção no novo Ativo zera o dano, mas a troca acontece.
  ({ state, novo } = dragOffState(
    { tipo: 'trocarBancoOponente', danoNovoAtivo: 40 }));
  novo.efeitos = [{ tipo: 'previneDano', expiraContagem: 999 }];
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(novo.dano, 0);
});
test('Drag Off variantes: BancoDanoPrincipal / OuSemDano / HpMax / dono escolhe', () => {
  // Grimmsnarl: oponente (IA) escolhe, 160 no novo.
  let { state, novo } = dragOffState({
    tipo: 'trocarAtivoOponenteBancoDanoPrincipal', danoNovoAtivo: 160 });
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(novo.dano, 160);
  // Malamar: com Banco 120; sem Banco, sem dano.
  ({ state, novo } = dragOffState(
    { tipo: 'trocarBancoOponenteOuSemDano', danoNovoAtivo: 120 }));
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(novo.dano, 120);
  ({ state } = dragOffState(
    { tipo: 'trocarBancoOponenteOuSemDano', danoNovoAtivo: 120 },
    { banco: false }));
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 0);
  // HpMax.
  ({ state, novo } = dragOffState(
    { tipo: 'trocarBancoOponenteHpMax', hp: 300, danoNovoAtivo: 30 }));
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(novo.dano, 30);
  // trocarAtivoOponente com dono humano: dano após a escolha,
  // com nocaute resolvendo Prêmio e promoção.
  ({ state, novo } = dragOffState(
    { tipo: 'trocarAtivoOponente', danoNovoAtivo: 40 },
    { defExtra: { hp: 40 } }));
  state.jogadores[1].ia = false;
  const outro = inst(basico);
  state.jogadores[1].banco = [novo, outro];
  const premiosAntes = state.jogadores[0].premios.length;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.pendente?.tipo, 'trocarAtivo');
  assert.equal(novo.dano, 0, 'dano só depois da escolha');
  assert.equal(resolvePending(state, novo.uid).ok, true);
  assert.equal(state.jogadores[0].premios.length, premiosAntes - 1,
    'nocaute do novo Ativo rende Prêmio');
  assert.equal(state.pendente?.tipo, 'promover');
});
test('Drag Off real: Druddigon me06-072 causa 40 no novo Ativo', () => {
  const state = batalha();
  const druddigon = inst('me06-072', { energias: [
    { id: 'mee-002', tipo: 'Fire' }, { id: 'mee-003', tipo: 'Water' }] });
  sintetico(state, 'teste-novo', {});
  state.jogadores[0].ativo = druddigon;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  const novo = inst('teste-novo');
  state.jogadores[1].banco = [novo];
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(novo.dano, 40);
});
