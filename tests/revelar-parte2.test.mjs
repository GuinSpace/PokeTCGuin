// Revelar parte 2 (auditoria revelar 2026-12-27, grupos 3-5 +
// ordem do pop-up): revelação antes do modal da escolha filtrada,
// Prêmio virado/Zona Perdida renderizados, olhar-topo inteiro,
// IA reordenando e apresentação (viagem de frente, logs de zona
// certa, mulligan revelando, busca pública que cai na mão).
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
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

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
const ENERGIA = { Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
  Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
  Darkness: 'mee-007', Metal: 'mee-008' };
function setAtivo(state, i, id, tipos = []) {
  const ativo = state.jogadores[i].ativo;
  ativo.id = id;
  ativo.dano = 0;
  ativo.energias = tipos.map((tipo) => ({ id: ENERGIA[tipo], tipo }));
  return ativo;
}
const defensor = (state) => setAtivo(state, 1, 'sv10-150');

// ---------- (a) pop-up antes do modal da escolha filtrada ----------

test('Eri: mão inteira em revelarAntes, antes do modal filtrado', () => {
  const state = batalha();
  state.jogadores[0].mao = ['sv05-146'];
  state.jogadores[1].mao = ['sv10.5b-084', 'sv05-126', 'mee-001'];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha.tipo, 'cartasMao');
  // Só o Item é candidato no modal, mas a revelação prévia é a
  // mão inteira — e nada ficou aplicado (snapshot).
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta),
    ['sv10.5b-084']);
  assert.equal(r.precisaEscolha.revelarAntes.length, 1);
  assert.deepEqual(r.precisaEscolha.revelarAntes[0].ids,
    ['sv10.5b-084', 'sv05-126', 'mee-001']);
  assert.equal(r.precisaEscolha.revelarAntes[0].zona, 'mao');
  assert.equal(state.eventosAnimacao.length, 0);
  assert.deepEqual(state.jogadores[1].mao,
    ['sv10.5b-084', 'sv05-126', 'mee-001']);
  // Confirmando: o evento refeito vem marcado p/ a fila não
  // repetir o pop-up depois da escolha.
  const r2 = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r2.ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].vistoAntesEscolha, true);
});

test('Persian: topo 10 em revelarAntes, antes de copiar o ataque', () => {
  const state = batalha();
  setAtivo(state, 0, 'sv10-150', ['Grass', 'Grass']);
  defensor(state);
  const topo = ['sv05-126', ...Array(9).fill('mee-001')];
  state.jogadores[1].deck.unshift(...topo);
  const r = attack(state, 0, 0);
  assert.equal(r.precisaEscolha.tipo, 'copiarAtaque');
  assert.deepEqual(r.precisaEscolha.revelarAntes[0].ids, topo);
});

test('Eri da IA: sem modal, pop-up continua na fila de animação', () => {
  const state = batalha(true); // IA joga Eri contra o jogador
  state.jogadores[0].mao = ['sv05-146'];
  state.jogadores[1].mao = ['sv10.5b-084', 'sv05-126'];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.deepEqual(evs[0].ids, ['sv10.5b-084', 'sv05-126']);
  assert.ok(!evs[0].vistoAntesEscolha);
});

test('UI: revelarAntes abre antes do modal e suprime o modal', () => {
  assert.match(main, /precisaEscolha\.revelarAntes/);
  assert.match(main, /revelarAntesPendentes/);
  assert.match(main, /function revelacaoDeveMostrar\(ev\)/);
  assert.match(main, /ev\.vistoAntesEscolha/);
  // Modal de busca e de opções esperam a revelação fechar.
  assert.match(main,
    /batalha\.moedasAntesPendentes \|\| batalha\.revelarAntesPendentes\) return ''/);
});

// ---------- (b) Prêmio virado + Zona Perdida ----------

test('Cresselia vira Prêmio e pegar Prêmio ajusta o índice', () => {
  const state = batalha();
  setAtivo(state, 0, 'sv06.5-021', ['Psychic', 'Psychic', 'Psychic']);
  defensor(state);
  const r = attack(state, 0, 1, { fila: [['sim']] });
  assert.equal(r.ok, true);
  assert.deepEqual(state.jogadores[0].premiosVirados, [0]);
  assert.ok(state.log.some((e) => e.chave === 'logVirouPremio'));

  // Com virados em 0 e 2, pegar o de cima remove o 0 e desce o 2.
  const s2 = batalha();
  setAtivo(s2, 0, 'sv08.5-060', ['Lightning', 'Psychic', 'Darkness']);
  defensor(s2);
  s2.jogadores[0].premiosVirados = [0, 2];
  const premioTopo = s2.jogadores[0].premios[0];
  const premioVirado = s2.jogadores[0].premios[2];
  assert.equal(attack(s2, 0, 1).ok, true); // Umbreon ex Onyx
  assert.deepEqual(s2.jogadores[0].premiosVirados, [1]);
  assert.equal(s2.jogadores[0].premios[1], premioVirado);
  assert.ok(s2.jogadores[0].mao.includes(premioTopo));
  // Prêmio que estava virado viaja de frente, sem pop-up duplicado.
  const evPremio = s2.eventosAnimacao.find((e) => e.tipo === 'premio');
  assert.equal(evPremio.frentePublica, true);
  assert.ok(!evPremio.revelar);
});

test('UI: Prêmio virado de frente clicável e Zona Perdida visível', () => {
  assert.match(main, /jogador\.premiosVirados/);
  assert.match(main, /data-premio-virado/);
  assert.match(main, /data-zona-perdida/);
  assert.match(main, /function abrirZonaPerdida\(dono/);
  assert.match(css, /\.premio-virado/);
  assert.match(css, /\.pilha-zona-perdida/);
});

test('Gengar: Pokémon vai p/ Zona Perdida com log nomeando', () => {
  const state = batalha();
  setAtivo(state, 0, '30th-c-018', ['Psychic']);
  defensor(state);
  state.jogadores[1].mao = ['sv05-126', 'mee-001'];
  const r = attack(state, 0, 0, { fila: [[0]] });
  assert.equal(r.ok, true);
  assert.deepEqual(state.jogadores[1].zonaPerdida, ['sv05-126']);
  assert.ok(state.log.some((e) => e.chave === 'logZonaPerdida' &&
    e.params.carta === 'sv05-126' && e.params.jogador === 1));
});

// ---------- (c) Inkay, olhar-topo inteiro, IA reordenando ----------

test('Inkay: carta mostrada (privado) antes de decidir embaralhar', () => {
  const state = batalha();
  setAtivo(state, 0, 'sv06.5-033', ['Grass']);
  defensor(state);
  state.jogadores[1].deck.unshift('sv05-146');
  const r = attack(state, 0, 0);
  assert.equal(r.precisaEscolha.tipo, 'simNao');
  assert.equal(r.precisaEscolha.textoChave,
    'escolhaEmbaralharDeckOponente');
  assert.equal(r.precisaEscolha.objetoCarta, 'sv05-146');
  assert.deepEqual(r.precisaEscolha.revelarAntes[0].ids, ['sv05-146']);
  assert.equal(r.precisaEscolha.revelarAntes[0].publico, false);
  const r2 = attack(state, 0, 0, { fila: [['nao']] });
  assert.equal(r2.ok, true);
  // Não embaralhou: o Apoiador do topo foi a compra do turno dele.
  assert.ok(state.jogadores[1].mao.includes('sv05-146'));
  assert.ok(!state.log.some((e) => e.params.carta === 'sv05-146' &&
    e.chave === 'logOlhouTopoOponente'));
  assert.equal(revelados(state)[0].vistoAntesEscolha, true);
});

test('Inkay da IA: embaralha topo forte, mantém topo fraco', () => {
  const forte = batalha(true);
  setAtivo(forte, 0, 'sv06.5-033', ['Grass']);
  defensor(forte);
  forte.jogadores[1].deck.unshift('sv05-146'); // Apoiador
  assert.equal(attack(forte, 0, 0).ok, true);
  assert.ok(forte.log.some((e) =>
    e.chave === 'logEmbaralhouDeckOponente'));

  const fraco = batalha(true);
  setAtivo(fraco, 0, 'sv06.5-033', ['Grass']);
  defensor(fraco);
  fraco.jogadores[1].deck.unshift('mee-001'); // Energia Básica
  assert.equal(attack(fraco, 0, 0).ok, true);
  assert.ok(!fraco.log.some((e) =>
    e.chave === 'logEmbaralhouDeckOponente'));
  // Sem embaralhar: a Energia do topo foi a compra do turno dele.
  assert.ok(fraco.jogadores[1].mao.includes('mee-001'));
});

test('Waitress: modal com topo inteiro, só Energia Básica clicável', () => {
  const state = batalha();
  state.jogadores[0].mao = ['me02.5-215'];
  const topo = ['sv05-126', 'mee-001', 'sv10.5b-084', 'mee-002',
    'sv05-146', 'mee-003'];
  state.jogadores[0].deck.unshift(...topo);
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha.tipo, 'olharTopo');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta), topo);
  assert.deepEqual(r.precisaEscolha.candidatos, [1, 3, 5]);
  assert.equal(r.precisaEscolha.max, 1);
  const ativo = state.jogadores[0].ativo;
  const r2 = playTrainer(state, 0, 0,
    { fila: [[3], [ativo.uid]] });
  assert.equal(r2.ok, true);
  assert.ok(ativo.energias.some((e) => e.id === 'mee-002'));
});

test("Grimsley's Move: topo 7 inteiro, só {D} clicável", () => {
  const state = batalha();
  state.jogadores[0].mao = ['me02-090'];
  state.jogadores[0].banco = [];
  // sv06.5-033 Inkay é {D} Básico; resto não-candidato.
  const topo = ['mee-001', 'sv05-126', 'sv06.5-033', 'mee-002',
    'sv05-146', 'mee-003', 'sv10.5b-084'];
  state.jogadores[0].deck.unshift(...topo);
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha.tipo, 'olharTopo');
  assert.equal(r.precisaEscolha.opcoes.length, 7);
  assert.deepEqual(r.precisaEscolha.candidatos, [2]);
  const r2 = playTrainer(state, 0, 0, { fila: [[2]] });
  assert.equal(r2.ok, true);
  assert.equal(state.jogadores[0].banco[0]?.id, 'sv06.5-033');
});

test('Metang/Zacian: topo inteiro, candidatas do tipo', () => {
  const s1 = batalha();
  const metang = setAtivo(s1, 0, 'sv05-114');
  defensor(s1);
  s1.jogadores[0].deck.unshift('mee-008', 'sv05-126', 'mee-001', 'mee-008');
  const r1 = useAbility(s1, 0, metang.uid, 0);
  assert.equal(r1.precisaEscolha.tipo, 'olharTopo');
  assert.equal(r1.precisaEscolha.opcoes.length, 4);
  assert.deepEqual(r1.precisaEscolha.candidatos, [0, 3]);
  const r1b = useAbility(s1, 0, metang.uid, 0,
    { fila: [[0, 3], [metang.uid], [metang.uid]] });
  assert.equal(r1b.ok, true);
  assert.equal(metang.energias.filter((e) => e.id === 'mee-008').length, 2);

  const s2 = batalha();
  const zacian = setAtivo(s2, 0, '30th-c-028');
  defensor(s2);
  s2.jogadores[0].mao = [];
  s2.jogadores[0].deck.unshift('sv05-126', 'mee-008', 'mee-001');
  const r2 = useAbility(s2, 0, zacian.uid, 0);
  assert.equal(r2.precisaEscolha.opcoes.length, 3);
  assert.deepEqual(r2.precisaEscolha.candidatos, [1]);
  const r2b = useAbility(s2, 0, zacian.uid, 0, { fila: [[1]] });
  assert.equal(r2b.ok, true);
  assert.ok(zacian.energias.some((e) => e.id === 'mee-008'));
  assert.deepEqual([...s2.jogadores[0].mao].sort(),
    ['mee-001', 'sv05-126']);
});

test('Lapras ex: topo inteiro, só Energias clicáveis', () => {
  const state = batalha();
  setAtivo(state, 0, 'sv07-032', ['Water', 'Psychic', 'Metal']);
  defensor(state);
  const topo = ['sv05-126', 'mee-001', 'sv05-146', 'mee-002'];
  state.jogadores[0].deck = [...topo];
  const r = attack(state, 0, 1);
  assert.equal(r.precisaEscolha.tipo, 'olharTopo');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta), topo);
  assert.deepEqual(r.precisaEscolha.candidatos, [1, 3]);
});

test('auditoria: casos olhar-topo passam topo inteiro + candidatos', () => {
  for (const tipo of ['olharTopoBancoTipoFundo',
    'olharTopoAnexarEnergias', 'olharTopoAnexarEnergiasQualquer',
    'olharTopoAnexarEnergiaTipoSiRestoMao',
    'olharTopoAnexarEnergiaBasicaSeus',
    'olharTopoAnexarEnergiaBasicaTipoFundo']) {
    // lastIndexOf: o bloco sem-alvo (treinadorSemAlvo*) também tem cases.
    const idx = battleSrc.lastIndexOf(`case '${tipo}'`);
    assert.ok(idx >= 0, tipo);
    const bloco = battleSrc.slice(idx, idx + 2200);
    assert.match(bloco, /topo\.map\(\(id, idx\) => \(\{ indice: idx, carta: id \}\)\)/, tipo);
    assert.match(bloco, /candidatos/, tipo);
  }
});

test('IA reordena topo: próprio melhor primeiro, oponente enterrado', () => {
  const s1 = batalha(true);
  setAtivo(s1, 0, 'sv05-080', ['Psychic']); // Iron Valiant
  defensor(s1);
  s1.jogadores[0].deck.unshift('mee-001', 'sv05-146', 'mee-002', 'sv10-150');
  assert.equal(attack(s1, 0, 0).ok, true);
  assert.deepEqual(s1.jogadores[0].deck.slice(0, 4),
    ['sv10-150', 'sv05-146', 'mee-001', 'mee-002']);
  assert.ok(s1.log.some((e) => e.chave === 'logReordenouTopo' &&
    !e.params.carta));

  const s2 = batalha(true);
  setAtivo(s2, 0, 'sv10-088', ['Grass']); // Dottler
  defensor(s2);
  s2.jogadores[1].deck.unshift(
    'sv05-146', 'mee-001', 'sv10-150', 'mee-002', 'sv05-126');
  assert.equal(attack(s2, 0, 0).ok, true);
  const topo = s2.jogadores[1].deck.slice(0, 5);
  // Fraca primeiro: a Energia Básica do topo foi a compra do
  // turno do oponente; a seguinte também é Energia Básica.
  assert.ok(['mee-001', 'mee-002'].includes(topo[0]));
  assert.ok(topo.indexOf('sv05-146') > topo.indexOf('sv05-126'));
  assert.ok(s2.log.some((e) =>
    e.chave === 'logReordenouTopoOponente' && !e.params.carta));

  const s3 = batalha(true);
  s3.jogadores[0].mao = ['sv06-161']; // Raifort da IA
  s3.jogadores[0].deck.unshift(
    'mee-001', 'mee-002', 'sv05-146', 'mee-003', 'sv10-150');
  assert.equal(playTrainer(s3, 0, 0).ok, true);
  assert.equal(s3.jogadores[0].deck[0], 'sv10-150');
  assert.ok(s3.log.some((e) => e.chave === 'logReordenouTopo'));

  const s4 = batalha(true);
  s4.jogadores[0].mao = ['sv08-171']; // Deduction Kit da IA
  s4.jogadores[0].deck.unshift('mee-001', 'sv05-146', 'mee-002');
  assert.equal(playTrainer(s4, 0, 0).ok, true);
  assert.equal(s4.jogadores[0].deck[0], 'sv05-146');
});

// ---------- (d) apresentação ----------

test('UI: viagem de frente p/ destino/origem pública', () => {
  assert.match(main, /ev\.tipo === 'descarte' \|\| ev\.frentePublica/);
  assert.match(main,
    /\['descarte', 'campo', 'estadio'\]\.includes\(ev\.origem\)/);
});

test('descarte aleatório público: Registro nomeia a carta', () => {
  const s1 = batalha();
  setAtivo(s1, 0, 'me02.5-134', ['Darkness', 'Grass']); // Scraggy
  defensor(s1);
  s1.jogadores[1].mao = ['sv05-126'];
  assert.equal(attack(s1, 0, 0).ok, true);
  assert.ok(s1.log.some((e) => e.chave === 'logDescartouMaoOponente' &&
    e.params.carta === 'sv05-126'));

  const s2 = batalha();
  setAtivo(s2, 0, 'me03-067', ['Grass']); // Furfrou até 5
  defensor(s2);
  s2.jogadores[1].mao = ['sv05-126', 'mee-001', 'mee-002', 'mee-003',
    'mee-004', 'mee-005', 'mee-006'];
  assert.equal(attack(s2, 0, 0).ok, true);
  // 7 -> 5 no efeito, +1 da compra do turno do oponente.
  assert.equal(s2.jogadores[1].mao.length, 6);
  assert.equal(s2.log.filter((e) =>
    e.chave === 'logDescartouMaoOponente').length, 2);

  const s3 = batalha();
  setAtivo(s3, 0, 'sv05-043', ['Grass', 'Grass']); // Sharpedo 3 moedas
  defensor(s3);
  s3._forcarMoeda = 'cara';
  s3._forcarMoedaRestantes = 3;
  s3.jogadores[1].mao = ['sv05-126', 'mee-001', 'mee-002'];
  assert.equal(attack(s3, 0, 0).ok, true);
  assert.equal(s3.log.filter((e) =>
    e.chave === 'logDescartouMaoOponente').length, 3);
});

test('recuperar do descarte: log com zona certa, sem logBuscou', () => {
  const state = batalha();
  state.jogadores[0].mao = ['me01-173']; // Night Stretcher
  state.jogadores[0].descarte = ['sv05-126'];
  const r = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r.ok, true);
  assert.ok(state.jogadores[0].mao.includes('sv05-126'));
  assert.ok(state.log.some((e) => e.chave === 'logRecuperouDescarte' &&
    e.params.carta === 'sv05-126'));
  assert.ok(!state.log.some((e) => e.chave === 'logBuscou'));
});

test('mulligan revela a mão (evento p/ os dois, tela filtra)', () => {
  // Deck quase sem Básico: alguma semente dá mulligan nos dois.
  const semBasico = [...Array(55).fill('mee-001'),
    ...Array(5).fill('sv05-126')];
  let achouIA = false;
  let achouJogador = false;
  for (let seed = 1; seed <= 60 && !(achouIA && achouJogador); seed++) {
    const state = createBattle({
      deckA: semBasico, deckB: semBasico, cards, effects, markers,
      seed, nomes: ['Guinsilva', 'IA'], iaA: false, iaB: true,
    });
    for (const ev of revelados(state)) {
      assert.equal(ev.zona, 'mao');
      assert.equal(ev.tituloChave, 'revelarMaoTitulo');
      assert.equal(ev.ids.length, 7);
      if (ev.jogador === 1) achouIA = true;
      if (ev.jogador === 0) achouJogador = true;
    }
    for (const e of state.log.filter((x) => x.chave === 'logMulligan')) {
      assert.equal(e.params.n, 7);
    }
  }
  assert.ok(achouIA, 'mulligan da IA revela p/ o jogador');
  assert.ok(achouJogador, 'mulligan do jogador registrado');
  // Espectador ignora e mão do jogador não precisa pop-up: mesma
  // regra revelacaoDeveMostrar da fila.
  assert.match(main, /batalha\.espectador\) return false/);
});

test('busca p/ Banco cheio não busca (c3: limitada às vagas)', () => {
  const state = batalha();
  setAtivo(state, 0, 'me06-030', ['Grass']); // Electabuzz Call for Family
  defensor(state);
  // Banco cheio: os Básicos buscados não têm onde baixar.
  const banco = state.jogadores[0].banco;
  while (banco.length < 5) {
    banco.push({ ...state.jogadores[0].ativo, uid: `b${banco.length}` });
  }
  state.jogadores[0].deck.unshift('sv05-126', 'sv06.5-033');
  state.jogadores[0].mao = [];
  const r = attack(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r.ok, true);
  // c3: sem vaga no Banco não há busca — nada cai na mão revelada,
  // deck intacto e sem log de busca.
  assert.ok(!state.jogadores[0].mao.includes('sv05-126'));
  assert.equal(state.jogadores[0].deck[0], 'sv05-126');
  const evMao = state.eventosAnimacao.filter((e) =>
    e.tipo === 'mao' && e.revelar);
  assert.equal(evMao.length, 0);
  assert.ok(!state.log.some((e) => e.chave === 'logBuscou'));
});

test('UI: posição na mão da IA não rastreável', () => {
  assert.match(main, /ordemVisual/);
  assert.match(main, /verso qualquer/);
  assert.match(main, /Math\.random\(\) \* versos\.length/);
});

test('strings novas nas 6 línguas, logs ocultos sem {carta}', () => {
  const langs = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
  const chaves = ['zonaPerdida', 'zonaPerdidaDe', 'verZonaPerdida',
    'premioVirado', 'logZonaPerdida', 'logRecuperouDescarte',
    'logReordenouTopo', 'logReordenouTopoOponente',
    'logReordenouTopoFundo', 'logEmbaralhouDeckOponente',
    'escolhaAnexarEnergiasTopo', 'escolhaBaixarTopoBanco',
    'escolhaEmbaralharDeckOponente'];
  for (const lang of langs) {
    for (const chave of chaves) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
    for (const chave of ['logReordenouTopo', 'logReordenouTopoOponente',
      'logReordenouTopoFundo', 'logEmbaralhouDeckOponente']) {
      assert.ok(!STRINGS[lang][chave].includes('{carta}'),
        `${lang} ${chave}`);
    }
    assert.ok(STRINGS[lang].logMulligan.includes('{n}'), lang);
  }
});
