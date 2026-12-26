// v0.15.0 — Busca do Brock (sv09-146) só embaralhava: o gerador de
// efeitos casou o padrão genérico "up to N (.+?) Pokémon" e gravou
// nomeContem "Basic Pokémon or 1 Evolution", que não casa com carta
// nenhuma — busca sem candidatos, sem escolha, só embaralhar.
// Correção na causa: padrão de alternativas no gerador + ação
// buscarAlternativas no motor (modal aprovado com validação da
// combinação: até 2 Básicos OU 1 Evolução, nunca mistura) + IA
// escolhendo evolução quando tem o Básico em campo. Auditoria da
// mesma família: todo filtro de busca que casava com ZERO cartas do
// catálogo (40 filtros) foi corrigido no gerador e regenerado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, playTrainer,
  attack, cartaCombina, isBasicPokemon, isEvolution, cardDef,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn } from '../jogo/js/core/ai.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const gerador = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');

const BROCK = 'sv09-146';
const BASICO_A = 'me01-001'; // Bulbasaur
const BASICO_B = 'me02-011'; // Charmander
const EVOLUCAO = 'me01-002'; // Ivysaur (evolui de Bulbasaur)
const EVOLUCAO_B = 'me02-012'; // Charmeleon

function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guilherme', 'IA'], iaB: true,
  });
  for (const i of [0, 1]) {
    const idx = state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, i, idx);
  }
  startBattle(state);
  return state;
}
// Jogador 0 no próprio turno, Brock na mão, deck controlado:
// 2 Básicos + 2 Evoluções + Energia (não pode aparecer na escolha).
function batalhaComBrock() {
  const state = batalha();
  const eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.turnosJogados = 2;
  eu.apoiadorUsado = false;
  eu.deck = [BASICO_A, EVOLUCAO, BASICO_B, EVOLUCAO_B,
    'mee-001', ...eu.deck.filter((id) => isBasicPokemon(state, id))];
  eu.mao = [BROCK];
  return state;
}
const indiceNaEscolha = (escolha, id) =>
  escolha.opcoes.find((o) => o.carta === id)?.indice;

test('Brock: abre escolha com Básicos e Evoluções (não só embaralha)', () => {
  const state = batalhaComBrock();
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  const opcoes = r.precisaEscolha.opcoes.map((o) => o.carta);
  for (const id of [BASICO_A, BASICO_B, EVOLUCAO, EVOLUCAO_B]) {
    assert.ok(opcoes.includes(id), `${id} deveria estar na escolha`);
  }
  assert.ok(!opcoes.includes('mee-001'), 'Energia fora da escolha');
  assert.equal(r.precisaEscolha.max, 2);
  // Grupos p/ a UI validar a combinação: 2 Básicos OU 1 Evolução.
  const grupos = r.precisaEscolha.grupos;
  assert.equal(grupos.length, 2);
  assert.equal(grupos[0].max, 2);
  assert.equal(grupos[1].max, 1);
  assert.ok(grupos[0].indices.includes(indiceNaEscolha(r.precisaEscolha, BASICO_A)));
  assert.ok(grupos[1].indices.includes(indiceNaEscolha(r.precisaEscolha, EVOLUCAO)));
  assert.equal(r.precisaEscolha.textoChave, 'escolhaBrock');
});

test('Brock modo Básicos: pega até 2 Básicos p/ a mão e embaralha', () => {
  const state = batalhaComBrock();
  const eu = state.jogadores[0];
  const r1 = playTrainer(state, 0, 0, {});
  const sel = [indiceNaEscolha(r1.precisaEscolha, BASICO_A),
    indiceNaEscolha(r1.precisaEscolha, BASICO_B)];
  const r2 = playTrainer(state, 0, 0, { fila: [sel] });
  assert.equal(r2.ok, true);
  assert.deepEqual([...eu.mao].sort(), [BASICO_A, BASICO_B].sort());
  assert.ok(eu.descarte.includes(BROCK));
});

test('Brock modo Evolução: pega 1 Evolução p/ a mão', () => {
  const state = batalhaComBrock();
  const eu = state.jogadores[0];
  const r1 = playTrainer(state, 0, 0, {});
  const sel = [indiceNaEscolha(r1.precisaEscolha, EVOLUCAO)];
  const r2 = playTrainer(state, 0, 0, { fila: [sel] });
  assert.equal(r2.ok, true);
  assert.deepEqual(eu.mao, [EVOLUCAO]);
});

test('Brock: mistura ou 2 Evoluções nunca passa (motor valida)', () => {
  for (const ids of [[BASICO_A, EVOLUCAO], [EVOLUCAO, EVOLUCAO_B],
    [BASICO_A, BASICO_B, EVOLUCAO]]) {
    const state = batalhaComBrock();
    const eu = state.jogadores[0];
    const r1 = playTrainer(state, 0, 0, {});
    const sel = ids.map((id) => indiceNaEscolha(r1.precisaEscolha, id));
    const r2 = playTrainer(state, 0, 0, { fila: [sel] });
    assert.equal(r2.ok, true);
    const pegas = eu.mao;
    const basicos = pegas.filter((id) => isBasicPokemon(state, id));
    const evolucoes = pegas.filter((id) => isEvolution(state, id));
    assert.ok(
      (evolucoes.length === 0 && basicos.length <= 2) ||
      (evolucoes.length === 1 && basicos.length === 0),
      `combinação inválida passou: ${pegas}`);
  }
});

test('Brock: confirmar com zero é busca falhada válida (up to)', () => {
  const state = batalhaComBrock();
  const eu = state.jogadores[0];
  const r2 = playTrainer(state, 0, 0, { fila: [[]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(eu.mao, []);
  assert.ok(eu.descarte.includes(BROCK));
});

test('IA com Brock: evolução se tem o Básico em campo, senão Básicos', () => {
  // Com Bulbasaur em campo e Ivysaur no deck: pega a evolução.
  let state = batalha();
  let ia = state.jogadores[1];
  state.jogadorAtual = 1;
  ia.turnosJogados = 2;
  ia.apoiadorUsado = false;
  ia.ativo.id = BASICO_A;
  ia.banco = [];
  ia.deck = [BASICO_B, EVOLUCAO, BASICO_A, ...ia.deck];
  ia.mao = [BROCK];
  let r = playTrainer(state, 1, 0, {});
  assert.equal(r.ok, true);
  assert.ok(ia.mao.includes(EVOLUCAO), `IA devia pegar Ivysaur: ${ia.mao}`);
  assert.equal(ia.mao.length, 1);

  // Sem Básico correspondente em campo: pega 2 Básicos.
  state = batalha();
  ia = state.jogadores[1];
  state.jogadorAtual = 1;
  ia.turnosJogados = 2;
  ia.apoiadorUsado = false;
  ia.ativo.id = 'me02.5-055'; // Pikachu, sem Raichu no deck abaixo
  ia.banco = [];
  ia.deck = [EVOLUCAO, BASICO_A, BASICO_B, ...ia.deck];
  ia.mao = [BROCK];
  r = playTrainer(state, 1, 0, {});
  assert.equal(r.ok, true);
  assert.equal(ia.mao.length, 2);
  assert.ok(ia.mao.every((id) => isBasicPokemon(state, id)),
    `IA devia pegar 2 Básicos: ${ia.mao}`);
});

test('IA joga Brock no turno dela sem travar (aiTakeTurn)', () => {
  const state = batalha();
  const ia = state.jogadores[1];
  state.jogadorAtual = 1;
  ia.turnosJogados = 2;
  ia.mao = [BROCK, ...ia.mao];
  ia.deck = [BASICO_A, BASICO_B, EVOLUCAO, ...ia.deck];
  aiTakeTurn(state, 1, { dificuldade: 'medio' });
  assert.ok(ia.descarte.includes(BROCK) || ia.mao.includes(BROCK));
  // Se jogou, pegou carta de verdade (não só embaralhou).
  if (ia.descarte.includes(BROCK)) {
    assert.ok(ia.mao.includes(BASICO_A) || ia.mao.includes(BASICO_B) ||
      ia.mao.includes(EVOLUCAO) || ia.banco.length > 0 ||
      ia.ativo.id === EVOLUCAO);
  }
});

test('auditoria: nenhum filtro de busca casa com zero cartas', () => {
  const state = { cards, effects, markers: markers.cartas || markers };
  const ids = Object.keys(cards);
  const zerados = [];
  const walk = (o, path, card) => {
    if (Array.isArray(o)) return o.forEach((v, i) => walk(v, `${path}[${i}]`, card));
    if (o && typeof o === 'object') {
      if (o.filtro && typeof o.filtro === 'object' &&
          !o.filtro.tipoEnergiaAnexadaOrigem) {
        const n = ids.filter((id) => cartaCombina(state, id, o.filtro, card)).length;
        if (!n) zerados.push(`${card} ${cards[card]?.name} ${JSON.stringify(o.filtro)}`);
      }
      for (const [k, v] of Object.entries(o)) walk(v, `${path}/${k}`, card);
    }
  };
  for (const [cid, def] of Object.entries(effects)) {
    if (!cid.startsWith('_')) walk(def, '', cid);
  }
  assert.deepEqual(zerados, []);
});

test('cartas corrigidas da auditoria têm o filtro certo no dado', () => {
  const acaoDe = (id) => {
    const def = effects[id];
    return def.treinador?.acoes?.[0] ||
      def.habilidades?.[0]?.acoes?.[0] ||
      def.ataques?.['0']?.acoes?.[0];
  };
  // Brock nas duas artes: alternativas 2 Básicos / 1 Evolução.
  for (const id of ['sv09-146', 'sv09-179']) {
    const a = acaoDe(id);
    assert.equal(a.tipo, 'buscarAlternativas', id);
    assert.deepEqual(a.alternativas.map((x) => x.max), [2, 1]);
    assert.equal(a.alternativas[0].filtro.basico, true);
    assert.equal(a.alternativas[1].filtro.evolucao, true);
  }
  // Tipo entre chaves não é nome: {L}/{P}/{D} viram tipoPokemon.
  assert.equal(acaoDe('me02.5-185').filtro.tipoPokemon, 'Lightning'); // Canari
  assert.equal(acaoDe('me01-064').filtro.tipoPokemon, 'Psychic'); // Xerneas
  assert.equal(acaoDe('sv10.5w-055').filtro.tipoPokemon, 'Darkness'); // Purrloin
  // Descritores: Stage 1, Evolution {M}, Future, Basic Team Rocket's.
  assert.ok(acaoDe('sv06-152').filtro.estagio); // Hyper Aroma
  assert.equal(acaoDe('sv10.5b-067').filtro.evolucao, true); // Genesect ex
  assert.equal(acaoDe('sv10.5b-067').filtro.tipoPokemon, 'Metal');
  assert.equal(acaoDe('sv08.5-130').filtro.marcador, 'Future'); // Techno Radar
  assert.equal(acaoDe('sv10-177').filtro.basico, true); // Proton
  assert.equal(acaoDe('sv10-177').filtro.nomeContem, "Team Rocket's");
  // Item/Estádio/Energia/Ferramenta não são nome de carta.
  assert.deepEqual(acaoDe('sv05-047').filtro.trainerTypes, ['Item']); // Wiglett
  assert.deepEqual(acaoDe('30th-076').filtro.trainerTypes, ['Stadium']); // Xerneas
  assert.equal(acaoDe('sv08-155').filtro.energia, true); // Heliolisk
  assert.deepEqual(acaoDe('me02.5-156').filtro.trainerTypes, ['Tool']); // Noibat
  // Combinações "in any combination of X and Y": filtro OU de verdade.
  for (const id of ['me01-012', 'sv10-165', 'sv10.5w-019']) {
    assert.ok(acaoDe(id).filtro.alternativas?.length === 2, id);
  }
  // Silcoon OU Cascoon; Maushold/Charjabug vão p/ o Banco mesmo
  // sendo Evolução; Fighting Gong só Básico ou Energia Básica.
  assert.ok(acaoDe('me02.5-012').filtro.alternativas?.length === 2);
  assert.equal(acaoDe('sv08-158').bancoQualquer, true);
  assert.ok(!acaoDe('sv08-158').filtro.basico);
  assert.equal(acaoDe('sv07-052').bancoQualquer, true);
  assert.ok(acaoDe('me01-116').filtro.alternativas?.length === 2);
  // Ho-Oh/Salamence: recuperar do descarte por filtro, com escolha.
  assert.equal(acaoDe('me04-010').filtro.basico, true);
  assert.equal(acaoDe('30th-109').filtro.tipoPokemon, 'Dragon');
});

test('buscas corrigidas funcionam em batalha (amostra)', () => {
  // Canari: até 4 Pokémon {L} — Pikachu entra, Bulbasaur não.
  let state = batalha();
  let eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.turnosJogados = 2;
  eu.apoiadorUsado = false;
  eu.deck = ['me02.5-055', BASICO_A, ...eu.deck];
  eu.mao = ['me02.5-185', BASICO_B]; // Canari + descarte do custo
  let r = playTrainer(state, 0, 0, {});
  // Custo (descartar outra carta) pode vir antes da busca.
  const fila = [];
  for (let k = 0; k < 4 && r.precisaEscolha; k++) {
    const esc = r.precisaEscolha;
    if (esc.tipo === 'buscarNoDeck') {
      const cartas = esc.opcoes.map((o) => o.carta);
      assert.ok(cartas.includes('me02.5-055'));
      assert.ok(!cartas.includes(BASICO_A));
      fila.push([indiceNaEscolha(esc, 'me02.5-055')]);
    } else {
      fila.push([esc.opcoes[0].indice ?? esc.opcoes[0].valor]);
    }
    r = playTrainer(state, 0, 0, { fila: [...fila] });
  }
  assert.equal(r.ok, true);
  assert.ok(eu.mao.includes('me02.5-055'));

  // Hyper Aroma: Stage 1 nas duas grafias (Stage1 e Stage 1).
  state = batalha();
  eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.turnosJogados = 2;
  eu.deck = [EVOLUCAO, 'sv05-052', BASICO_A, ...eu.deck]; // Ivysaur, Raichu
  eu.mao = ['sv06-152'];
  r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  const cartas = r.precisaEscolha.opcoes.map((o) => o.carta);
  assert.ok(cartas.includes(EVOLUCAO) && cartas.includes('sv05-052'),
    `Stage1/Stage 1: ${cartas}`);
  assert.ok(!cartas.includes(BASICO_A));
});

test('UI: modal valida a combinação e texto do Brock nas 6 línguas', () => {
  assert.match(mainJs, /gruposEscolha|escolha\.grupos/);
  assert.match(mainJs, /textoChave/);
  for (const [lingua, dict] of Object.entries(STRINGS)) {
    assert.ok(dict.escolhaBrock, `${lingua} sem escolhaBrock`);
  }
});

test('gerador: padrão de alternativas antes do genérico que engolia o ou', () => {
  assert.match(gerador, /buscarAlternativas/);
  assert.match(gerador, /Basic Pokémon or 1 Evolution|up to \(\\d\+\) Basic Pokémon or/);
});

// ---- Doce Raro (me01-175/me01-125): sem alvo válido não joga ----
// Reportado: jogou sem poder evoluir e o Item foi descartado direto.
const DOCE = 'me01-175';
const VENUSAUR_EX = 'sv07-001'; // Stage2 (grafia sem espaço), de Ivysaur
function batalhaComDoce({ mao, ativoId = BASICO_A, entrouTurno = -1,
    turnosJogados = 2, banco = [] } = {}) {
  const state = batalha();
  const eu = state.jogadores[0];
  state.jogadorAtual = 0;
  eu.turnosJogados = turnosJogados;
  eu.apoiadorUsado = false;
  eu.ativo.id = ativoId;
  eu.ativo.entrouTurno = entrouTurno;
  eu.ativo.evoluiuTurno = -1;
  eu.banco = banco;
  eu.mao = mao;
  return state;
}

test('Doce Raro sem Estágio 2 na mão: bloqueado, carta fica na mão', () => {
  const state = batalhaComDoce({ mao: [DOCE, BASICO_B] });
  const eu = state.jogadores[0];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(eu.mao.includes(DOCE), 'Doce Raro não pode ser descartado');
  assert.ok(!eu.descarte.includes(DOCE));
});

test('Doce Raro sem Básico correspondente: bloqueado', () => {
  // Venusaur ex na mão, mas o Básico em campo é Charmander.
  const state = batalhaComDoce({ mao: [DOCE, VENUSAUR_EX], ativoId: BASICO_B });
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(state.jogadores[0].mao.includes(DOCE));
});

test('Doce Raro: Básico que entrou neste turno não é alvo', () => {
  const state = batalhaComDoce({ mao: [DOCE, VENUSAUR_EX] });
  state.jogadores[0].ativo.entrouTurno = state.turno;
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(state.jogadores[0].mao.includes(DOCE));
});

test('Doce Raro: primeiro turno do jogador não joga', () => {
  const state = batalhaComDoce({ mao: [DOCE, VENUSAUR_EX], turnosJogados: 1 });
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(state.jogadores[0].mao.includes(DOCE));
});

test('Doce Raro com alvo: evolui pulando o Estágio 1, dano fica, condição sai', () => {
  const state = batalhaComDoce({ mao: [DOCE, VENUSAUR_EX] });
  const eu = state.jogadores[0];
  eu.ativo.dano = 50;
  eu.ativo.condicoes = { envenenado: true, confuso: true };
  eu.ativo.venenoContadores = 3;
  // Escolha do Básico (alvo) e depois do Estágio 2 da mão.
  let r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha.tipo, 'alvoPokemon');
  const uid = r.precisaEscolha.opcoes[0].uid;
  r = playTrainer(state, 0, 0, { fila: [[uid]] });
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha.tipo, 'cartasMao');
  const idx = r.precisaEscolha.opcoes
    .find((o) => o.carta === VENUSAUR_EX).indice;
  r = playTrainer(state, 0, 0, { fila: [[uid], [idx]] });
  assert.equal(r.ok, true);
  assert.equal(eu.ativo.id, VENUSAUR_EX);
  assert.deepEqual(eu.ativo.pilha, [BASICO_A], 'pulou o Ivysaur');
  assert.equal(eu.ativo.dano, 50, 'dano mantido ao evoluir');
  assert.deepEqual(eu.ativo.condicoes, {}, 'condições saem ao evoluir');
  assert.equal(eu.ativo.venenoContadores, 1);
  assert.ok(eu.descarte.includes(DOCE));
  assert.ok(!eu.mao.includes(VENUSAUR_EX));
});

test('Doce Raro: outra arte (me01-125) idem; UI apaga sem alvo', () => {
  const state = batalhaComDoce({ mao: ['me01-125'] });
  assert.equal(playTrainer(state, 0, 0, {}).ok, false);
  assert.match(mainJs, /treinadorSemAlvoEvolucao/);
});

test('IA não desperdiça Doce Raro sem alvo e usa com alvo', () => {
  let state = batalha();
  let ia = state.jogadores[1];
  state.jogadorAtual = 1;
  ia.turnosJogados = 2;
  ia.ativo.id = BASICO_A;
  ia.ativo.entrouTurno = -1;
  ia.banco = [];
  ia.mao = [DOCE];
  aiTakeTurn(state, 1, { dificuldade: 'medio' });
  assert.ok(ia.mao.includes(DOCE), 'sem Estágio 2, IA guarda o Doce');
  assert.ok(!ia.descarte.includes(DOCE));

  state = batalha();
  ia = state.jogadores[1];
  state.jogadorAtual = 1;
  ia.turnosJogados = 2;
  ia.ativo.id = BASICO_A;
  ia.ativo.entrouTurno = -1;
  ia.banco = [];
  ia.mao = [DOCE, VENUSAUR_EX];
  aiTakeTurn(state, 1, { dificuldade: 'medio' });
  assert.equal(ia.ativo.id, VENUSAUR_EX, 'IA evolui com o Doce');
  assert.ok(ia.descarte.includes(DOCE));
});

test('Salvatore e Strange Timepiece sem alvo também não desperdiçam', () => {
  // Salvatore (Apoiador): sem evolução sem habilidade no deck p/
  // quem está em campo, bloqueado e Apoiador do turno não gasta.
  let state = batalhaComDoce({ mao: ['sv05-160'] });
  state.jogadores[0].deck = [BASICO_B, BASICO_B];
  let r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(state.jogadores[0].mao.includes('sv05-160'));
  assert.equal(state.jogadores[0].apoiadorUsado, false);
  // Strange Timepiece: sem Pokémon {P} evoluído em campo, bloqueado.
  state = batalhaComDoce({ mao: ['me01-128'] });
  r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  assert.ok(state.jogadores[0].mao.includes('me01-128'));
});

test('Grand Tree sem alvo não consome o uso do Estádio', async () => {
  const { stadiumUsable } = await import('../jogo/js/core/battle.js');
  const state = batalhaComDoce({ mao: [] });
  state.estadio = 'sv07-136'; // Grand Tree
  state.jogadores[0].deck = [BASICO_B, BASICO_B]; // sem Ivysaur
  assert.equal(stadiumUsable(state, 0), false);
  state.jogadores[0].deck = [EVOLUCAO, BASICO_B];
  assert.equal(stadiumUsable(state, 0), true);
});
