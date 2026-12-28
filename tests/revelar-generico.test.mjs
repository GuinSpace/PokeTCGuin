// Revelação genérica + vazamentos do Registro (auditoria revelar
// 2026-12-27, grupos 1 e 2): evento revelarCartas p/ o pop-up
// aprovado (grade clicável, IA espera, IA vs IA ignora, movimento
// reduzido mantém) e logs de zona oculta sem nomear carta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, attack, useAbility, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');

function batalha(iaA = false) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA, iaB: true,
  });
  for (const i of [0, 1]) {
    const idx = state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, i, idx);
  }
  startBattle(state);
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.jogadorAtual = 0;
  state.eventosAnimacao = [];
  state.log = [];
  return state;
}
const revelados = (state) =>
  state.eventosAnimacao.filter((ev) => ev.tipo === 'revelarCartas');
const ENERGIA = { Grass: 'mee-001', Fire: 'mee-002', Lightning: 'mee-004',
  Psychic: 'mee-005', Darkness: 'mee-007' };
function setAtivo(state, i, id, tipos = []) {
  const ativo = state.jogadores[i].ativo;
  ativo.id = id;
  ativo.dano = 0;
  ativo.energias = tipos.map((tipo) => ({ id: ENERGIA[tipo], tipo }));
  return ativo;
}
// Defensor com HP alto p/ o ataque de teste não nocautear.
const defensor = (state) => setAtivo(state, 1, 'sv10-150');

test('Emma (mão sem escolha): evento com a mão inteira da IA', () => {
  const state = batalha();
  state.jogadores[0].mao = ['me04-077'];
  state.jogadores[1].mao = ['sv05-126', 'mee-001', 'sv10.5b-084'];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.deepEqual(evs[0].ids, ['sv05-126', 'mee-001', 'sv10.5b-084']);
  assert.equal(evs[0].jogador, 1); // dono da mão
  assert.equal(evs[0].ator, 0);
  assert.equal(evs[0].zona, 'mao');
  assert.equal(evs[0].tituloChave, 'revelarMaoTitulo');
  assert.equal(evs[0].fonte, 'me04-077');
});

test('Rotom (descarta Itens sem escolha): mão inteira antes do descarte', () => {
  const state = batalha();
  setAtivo(state, 0, 'sv08-061', ['Lightning']);
  defensor(state);
  state.jogadores[1].mao = ['sv10.5b-084', 'sv05-126', 'mee-001'];
  assert.equal(attack(state, 0, 0).ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.deepEqual(evs[0].ids, ['sv10.5b-084', 'sv05-126', 'mee-001']);
  const idxRev = state.eventosAnimacao.indexOf(evs[0]);
  const idxDesc = state.eventosAnimacao
    .findIndex((ev) => ev.tipo === 'descarte');
  assert.ok(idxRev < idxDesc);
});

test('Eri (escolha filtrada): mão inteira, não só os Itens', () => {
  const state = batalha();
  state.jogadores[0].mao = ['sv05-146'];
  state.jogadores[1].mao = ['sv10.5b-084', 'sv05-126', 'mee-001'];
  const r = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r.ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.deepEqual(evs[0].ids, ['sv10.5b-084', 'sv05-126', 'mee-001']);
});

test('Aipom (aleatória): carta revelada antes de embaralhar', () => {
  const state = batalha();
  setAtivo(state, 0, 'me02-078', ['Grass', 'Grass']);
  defensor(state);
  const maoAntes = ['sv05-126', 'mee-001', 'sv10.5b-084'];
  state.jogadores[1].mao = [...maoAntes];
  assert.equal(attack(state, 0, 0).ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].zona, 'maoAleatoria');
  assert.equal(evs[0].jogador, 1);
  assert.ok(maoAntes.includes(evs[0].ids[0]));
  assert.ok(!state.jogadores[1].mao.includes(evs[0].ids[0]));
  const idxRev = state.eventosAnimacao.indexOf(evs[0]);
  const idxVolta = state.eventosAnimacao
    .findIndex((ev) => ev.tipo === 'voltarDeck');
  assert.ok(idxRev < idxVolta);
  assert.ok(state.log.some((e) =>
    e.chave === 'logRevelouCartaMaoOponente' && !e.params.carta));
});

test('Masquerain (fundo p/ dano) e Iron Thorns (topo p/ dano)', () => {
  const s1 = batalha(true); // IA usando: jogador confere o dano
  setAtivo(s1, 0, 'me06-003', ['Grass']);
  defensor(s1);
  const fundo = ['mee-001', 'sv05-126', 'mee-002', 'sv10.5b-084',
    'mee-003', 'mee-004', 'mee-005'];
  s1.jogadores[0].deck.push(...fundo);
  assert.equal(attack(s1, 0, 1).ok, true);
  assert.deepEqual(revelados(s1)[0].ids, fundo);
  assert.equal(revelados(s1)[0].zona, 'fundoDeck');
  assert.equal(revelados(s1)[0].tituloChave, 'revelarFundoDeckTitulo');

  const s2 = batalha();
  setAtivo(s2, 0, 'sv05-062', ['Lightning', 'Grass']);
  defensor(s2);
  const topo = ['mee-001', 'sv05-126', 'mee-002', 'mee-003', 'mee-004'];
  s2.jogadores[0].deck.unshift(...topo);
  assert.equal(attack(s2, 0, 0).ok, true);
  assert.deepEqual(revelados(s2)[0].ids, topo);
  assert.equal(revelados(s2)[0].zona, 'topoDeck');
});

test('Kecleon e Perrin da IA: própria mão revelada ao jogador', () => {
  const s1 = batalha(true);
  setAtivo(s1, 0, 'me06-083', ['Grass', 'Grass']);
  defensor(s1);
  s1.jogadores[0].mao = ['sv05-126', 'mee-001'];
  assert.equal(attack(s1, 0, 0).ok, true);
  assert.deepEqual(revelados(s1)[0].ids, ['sv05-126']);
  assert.equal(revelados(s1)[0].jogador, 0);
  assert.equal(revelados(s1)[0].zona, 'mao');

  const s2 = batalha(true);
  s2.jogadores[0].mao = ['sv06-160', 'sv05-126', 'me06-060'];
  assert.equal(playTrainer(s2, 0, 0).ok, true);
  const ev = revelados(s2)[0];
  assert.deepEqual([...ev.ids].sort(), ['me06-060', 'sv05-126']);
  assert.equal(ev.zona, 'mao');
  const idxRev = s2.eventosAnimacao.indexOf(ev);
  const idxVolta = s2.eventosAnimacao
    .findIndex((e) => e.tipo === 'voltarDeck');
  assert.ok(idxRev < idxVolta);
  assert.ok(s2.log.some((e) => e.chave === 'logRevelouCartasMao'));
});

test('Sableye da IA: topo do jogador revelado (resto embaralha)', () => {
  const state = batalha(true);
  setAtivo(state, 0, 'me06-060', ['Darkness']);
  defensor(state);
  const topo = ['sv05-126', 'mee-001', 'mee-002', 'sv10.5b-084', 'mee-003'];
  state.jogadores[1].deck.unshift(...topo);
  state.jogadores[1].banco = [];
  assert.equal(attack(state, 0, 0).ok, true);
  const ev = revelados(state)[0];
  assert.deepEqual(ev.ids, topo);
  assert.equal(ev.jogador, 1);
  assert.equal(ev.vistoNaEscolha, false);
});

test('Persian da IA: topo 10 revelado, Registro não nomeia a carta', () => {
  const state = batalha(true);
  setAtivo(state, 0, 'sv10-150', ['Grass', 'Grass']);
  defensor(state);
  const topo = ['sv05-126', ...Array(9).fill('mee-001')];
  state.jogadores[1].deck.unshift(...topo);
  assert.equal(attack(state, 0, 0).ok, true);
  assert.deepEqual(revelados(state)[0].ids, topo);
  assert.ok(state.log.some((e) =>
    e.chave === 'logCopiouAtaqueTopo' && !e.params.carta));
  assert.ok(!state.log.some((e) => e.chave === 'logCopiouAtaque'));

  // Sem Pokémon no topo: revela mesmo assim (antes não via nada).
  const s2 = batalha();
  setAtivo(s2, 0, 'sv10-150', ['Grass', 'Grass']);
  defensor(s2);
  const topo2 = Array(10).fill('mee-001');
  s2.jogadores[1].deck.unshift(...topo2);
  assert.equal(attack(s2, 0, 0).ok, true);
  assert.deepEqual(revelados(s2)[0].ids, topo2);
});

test('Tyme da IA: carta revelada após o palpite, log com zona certa', () => {
  const state = batalha(true);
  state.jogadores[0].mao = ['sv08-190', 'sv05-126'];
  const hp = cards['sv05-126'].hp;
  const r = playTrainer(state, 0, 0, { fila: [undefined, [String(hp)]] });
  assert.equal(r.ok, true);
  assert.deepEqual(revelados(state)[0].ids, ['sv05-126']);
  assert.ok(state.log.some((e) =>
    e.chave === 'logRevelouCartaMao' && e.params.carta === 'sv05-126'));
  assert.ok(!state.log.some((e) => e.chave === 'logBuscou'));
});

test('Bother-Bot da IA: jogador vê qual carta saiu e qual entrou', () => {
  const state = batalha(true);
  state.jogadores[0].mao = ['sv10-172'];
  state.jogadores[1].mao = ['sv05-126'];
  state.jogadores[1].premios = ['me06-060', ...state.jogadores[1].premios.slice(1)];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  const ev = revelados(state)[0];
  assert.deepEqual(ev.ids, ['sv05-126', 'me06-060']);
  assert.equal(ev.zona, 'trocaPremio');
  assert.deepEqual(state.jogadores[1].mao, ['me06-060']);
  assert.equal(state.jogadores[1].premios[0], 'sv05-126');
  assert.ok(state.log.some((e) => e.chave === 'logTrocouPremioMao'));
  assert.ok(!state.log.some((e) => e.chave === 'logRevelouMaoOponente'));
});

test('Blipbug: olhar privado, Registro sem nomear o Prêmio', () => {
  for (const iaA of [true, false]) {
    const state = batalha(iaA);
    setAtivo(state, 0, 'sv10-015', ['Grass']);
    defensor(state);
    const premio = state.jogadores[1].premios[0];
    assert.equal(attack(state, 0, 0).ok, true);
    const ev = revelados(state)[0];
    assert.deepEqual(ev.ids, [premio]);
    assert.equal(ev.publico, false);
    assert.equal(ev.ator, 0);
    const logs = state.log.filter((e) => e.chave === 'logOlhouPremio');
    assert.equal(logs.length, 1);
    assert.ok(!logs[0].params.carta);
  }
});

test('Morpeko: log próprio do topo, sem nomear a carta', () => {
  for (const iaA of [true, false]) {
    const state = batalha(iaA);
    const ativo = setAtivo(state, 0, 'sv06-072');
    const topo = state.jogadores[0].deck[0];
    const r = useAbility(state, 0, ativo.uid, 0,
      iaA ? {} : { fila: [['nao']] });
    assert.equal(r.ok, true);
    const logs = state.log.filter((e) => e.chave === 'logOlhouTopoDeck');
    assert.equal(logs.length, 1);
    assert.ok(!logs[0].params.carta);
    assert.ok(!state.log.some((e) => e.chave === 'logOlhouPremio'));
    assert.equal(state.jogadores[0].deck[0], topo);
  }
});

test('UI: pop-up genérico, espectador ignora, reduzido mantém', () => {
  // Mesmo pop-up aprovado, na fila antes do próximo movimento.
  assert.match(main, /e\.tipo === 'revelarCartas'/);
  assert.match(main, /mostrarCartasReveladas\(ev\.ids \|\| \[\],\s*\n\s*tr\(ev\.tituloChave/);
  // Dentro do bloco que o espectador (IA vs IA) ignora.
  const bloco = main.slice(main.indexOf('if (!batalha.espectador) {'),
    main.indexOf('Treinador saindo da zona'));
  assert.match(bloco, /revelarCartas/);
  // Olhar privado da IA não mostra; já visto no modal não repete;
  // mão do próprio jogador não precisa pop-up.
  assert.match(main, /ev\.publico === false && ator\.ia/);
  assert.match(main, /ev\.vistoNaEscolha && !ator\.ia/);
  assert.match(main, /ev\.zona === 'maoAleatoria'\) &&\s*\n\s*!dono\.ia/);
  // Movimento reduzido mantém (informação) e não viaja.
  assert.match(main, /ev\.tipo === 'revelarMao' \|\| ev\.tipo === 'revelarCartas'/);
});

test('strings: toda chave logada existe nas 6 línguas, sem vazar', () => {
  const chaves = new Set(
    [...battleSrc.matchAll(/'(log[A-Z][A-Za-z]*)'/g)].map((m) => m[1]));
  assert.ok(chaves.size > 80, String(chaves.size));
  const langs = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
  for (const lang of langs) {
    for (const chave of chaves) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
    // Zona oculta: string sem {carta} em nenhuma língua.
    for (const chave of ['logOlhouPremio', 'logOlhouTopoDeck',
      'logOlhouTopoOponente', 'logCartaTopoDeck', 'logVirouPremio',
      'logEquipou', 'logTurnoTerminouEfeito', 'logEfeitoJogador',
      'logCopiouAtaqueTopo', 'logRevelouCartaMaoOponente',
      'logTrocouPremioMao']) {
      assert.ok(!STRINGS[lang][chave].includes('{carta}'),
        `${lang} ${chave}`);
    }
    for (const chave of ['revelarCartasTitulo', 'revelarTopoDeckTitulo',
      'revelarFundoDeckTitulo', 'olharPremioTitulo',
      'revelarTrocaPremioTitulo']) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
  // E o motor nem guarda a carta secreta no log.
  for (const chave of ['logOlhouPremio', 'logOlhouTopoDeck',
    'logOlhouTopoOponente', 'logCartaTopoDeck', 'logVirouPremio',
    'logEquipou', 'logTurnoTerminouEfeito']) {
    const re = new RegExp(`log\\(state, '${chave}', \\{[^}]*carta`);
    assert.ok(!re.test(battleSrc), chave);
  }
});

test('auditoria: cada caso da família emite revelarCartas', () => {
  const casos = [
    'revelarTopoOponenteBanco', 'revelarFundoDano',
    'revelarMaoTiposDano', 'revelarNomesMaoDano',
    'embaralharCartaAleatoriaMaoOponente',
    'moedasAteCoroaEmbaralharAleatoriasMaoOponente',
    'moedasEmbaralharAleatoriasMaoOponente',
    'revelarMaoComprarPorPokemon', 'revelarMaoDanoPorEnergia',
    'revelarMaoDescartarItensFerramentas',
    'revelarMaoOponenteBaixarBasicos', 'revelarMaoDescartarItens',
    'escolherCartaMaoOponenteFundo', 'revelarMaoItemFundoDeckOponente',
    'olharMaoOponentePokemonZonaPerdida', 'usarApoiadorMaoOponente',
    'revelarTopoDanoDescartarMarcador', 'revelarPokemonMaoDeckBuscar',
    'adivinharHpPokemonMao', 'premioVirarTrocarMao',
    'olharPremioOponente',
  ];
  for (const tipo of casos) {
    // lastIndexOf: o bloco sem-alvo (treinadorSemAlvo*) também tem cases.
    const idx = battleSrc.lastIndexOf(`case '${tipo}'`);
    assert.ok(idx >= 0, tipo);
    assert.match(battleSrc.slice(idx, idx + 1600),
      /revelarCartas\(|revelarMaoInteira\(/, tipo);
  }
  // Persian não é case: bloco copiarTopo revela antes de embaralhar.
  const idx = battleSrc.indexOf('} else if (copiarTopo) {');
  assert.match(battleSrc.slice(idx, idx + 700), /revelarCartas\(/);
});
