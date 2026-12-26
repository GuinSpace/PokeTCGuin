import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCareerFile, migrateLegacySave, uniqueCareerFilename, slugify,
  isSafeCareerFilename, applyBattleReward, careerSummary, validateCareerFile,
  validateProfile,
} from '../jogo/js/core/save.js';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  retreat, attachEnergy, endTurn, canPayCost, attackSupported,
  trainerSupported, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

function novaCarreira(nome = 'Guinsilva', tipo = 'grama') {
  return createCareerFile({
    nome, jogador: 'Guinsilva', nomeRival: 'Azul', tipo,
    starterDecks: decks, colecaoPacotes: 'me06',
  });
}

test('símbolos de Energia com fonte preta', () => {
  assert.match(css, /\.energia \{[^}]*color:#000/);
  // O glifo continua preto; só o NÚMERO do agrupado em fundo
  // escuro é branco (simulação aprovada v0.16.3).
  assert.doesNotMatch(css, /\.energia \{[^}]*color:#fff/);
});

test('saves múltiplos: nomes de arquivo únicos e seguros', () => {
  assert.equal(slugify('Guinsilva Água!'), 'guinsilva-agua');
  assert.equal(uniqueCareerFilename('Guinsilva', []), 'guinsilva.json');
  assert.equal(uniqueCareerFilename('Guinsilva', ['guinsilva.json']), 'guinsilva-2.json');
  assert.equal(uniqueCareerFilename('Guinsilva', ['guinsilva.json', 'guinsilva-2.json']),
    'guinsilva-3.json');
  assert.ok(isSafeCareerFilename('guinsilva-2.json'));
  assert.ok(!isSafeCareerFilename('../save.json'));
  assert.ok(!isSafeCareerFilename('Guinsilva.json'));
  // Duas carreiras coexistem sem se tocar.
  const a = novaCarreira('A', 'grama');
  const b = novaCarreira('B', 'fogo');
  assert.equal(a.carreira.tipoInicial, 'grama');
  assert.equal(b.carreira.tipoInicial, 'fogo');
  assert.deepEqual(validateCareerFile(a), []);
  const resumo = careerSummary(a, 'a.json');
  assert.equal(resumo.moedas, 1000);
  assert.equal(resumo.pacotes, 5);
});

test('migração do save único antigo sem perder nada', () => {
  const legado = {
    versao: 2, criadoEm: '2026-12-18T00:00:00Z',
    configuracoes: { lingua: 'pt-BR', nomeJogador: 'Guinsilva', nomeRival: 'Azul' },
    carreira: {
      criadaEm: '2026-12-18T00:00:00Z', tipoInicial: 'agua', moedas: 777,
      pacotes: [{ colecao: 'me06', quantidade: 5 }], medalhas: [],
      rival: { nome: 'Azul', tipo: 'grama', inventario: {}, excedentes: {}, deck: decks.grama.cartas },
    },
    colecao: { 'me06-025': 4 }, decksLivres: [], decksCarreira: [decks.agua],
    cartasPersonalizadas: [], efeitosPersonalizados: {},
  };
  const { profile, careerFile, arquivo } = migrateLegacySave(legado, []);
  assert.equal(arquivo, 'guinsilva-agua.json');
  assert.equal('nomeJogador' in profile.configuracoes, false,
    'nome legado vira nome da carreira, sem resíduo no perfil');
  assert.equal(profile.ultimaCarreira, arquivo);
  assert.deepEqual(validateProfile(profile), []);
  assert.equal(careerFile.carreira.moedas, 777);
  assert.equal(careerFile.colecao['me06-025'].normal, 4);
  assert.equal(careerFile.nome, 'Guinsilva');
  assert.equal('jogador' in careerFile, false);
  assert.deepEqual(validateCareerFile(careerFile), []);
  // Sem carreira antiga: só perfil.
  const sem = migrateLegacySave({ configuracoes: { lingua: 'en' }, carreira: null }, []);
  assert.equal(sem.careerFile, null);
  assert.equal(sem.profile.configuracoes.lingua, 'en');
});

test('recompensas: vitória 400+pacote, derrota 250, espelha p/ rival', () => {
  const file = novaCarreira();
  const r1 = applyBattleReward(file, { vitoria: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06' });
  assert.deepEqual([r1.moedas, r1.pacotes, r1.colecaoPacote], [400, 1, 'me06']);
  assert.equal(file.carreira.moedas, 1400);
  assert.equal(file.carreira.pacotes.reduce((soma, p) => soma + p.quantidade, 0), 6);
  assert.equal(file.carreira.rival.pacotesCredito, 1);
  const r2 = applyBattleReward(file, { vitoria: false, tipoBatalha: 'espelho', colecaoPacotes: 'me06' });
  assert.deepEqual([r2.moedas, r2.pacotes, r2.colecaoPacote], [250, 0, null]);
  assert.equal(file.carreira.moedas, 1650);
  assert.equal(file.carreira.estatisticas.vitorias, 1);
  assert.equal(file.carreira.estatisticas.derrotas, 1);
});

test('todos os ataques e treinadores dos decks iniciais são suportados', () => {
  const state = { cards, effects };
  for (const tipo of ['grama', 'fogo', 'agua']) {
    for (const e of decks[tipo].cartas) {
      const def = cards[e.id];
      if (!def) continue; // energia básica
      if (def.category === 'Pokemon') {
        const inst = { id: e.id };
        (def.attacks || []).forEach((atk, idx) => {
          assert.ok(attackSupported(state, inst, idx),
            `${e.id} ataque ${idx} (${atk.name}) sem suporte`);
        });
      } else if (def.category === 'Trainer') {
        assert.ok(trainerSupported(state, e.id), `${e.id} treinador sem suporte`);
      }
    }
  }
});

function batalha(seed = 42, iaAmbos = false) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['A', 'B'], iaB: true,
  });
  if (iaAmbos) state.jogadores[0].ia = true;
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  assert.ok(idx >= 0, 'mão inicial tem Básico (mulligan)');
  setupChooseActive(state, 0, idx);
  assert.equal(state.jogadores[0].premios.length, 6);
  assert.ok(state.jogadores[1].ativo);
  assert.equal(startBattle(state).ok, true);
  return state;
}

test('preparação: mão de 7, prêmios 6, primeiro turno compra mas não ataca', () => {
  const state = batalha();
  const primeiro = state.jogadores[state.primeiroJogador];
  // Mão inicial 7 (+extras de mulligan) menos ativo/banco, +1 da compra
  // do primeiro turno (quem começa também compra).
  assert.ok(primeiro.mao.length <= 9);
  assert.equal(state.fase, 'jogando');
  if (state.primeiroJogador === 0) {
    const r = attack(state, 0, 0, {});
    assert.equal(r.ok, false);
    assert.equal(r.erro, 'semAtaquePrimeiroTurno');
  }
});

test('custo de ataque e recuo', () => {
  assert.ok(canPayCost([{ tipo: 'Grass' }], ['Grass']));
  assert.ok(canPayCost([{ tipo: 'Grass' }], ['Colorless']));
  assert.ok(!canPayCost([{ tipo: 'Grass' }], ['Fire']));
  assert.ok(!canPayCost([{ tipo: 'Grass' }], ['Grass', 'Colorless']));
  const state = batalha(7);
  // Força cenário: turno do jogador 0, ativo com energias, banco presente.
  state.jogadorAtual = 0;
  state.jogadores[0].turnosJogados = 2;
  state.primeiroJogador = 1;
  const eu = state.jogadores[0];
  eu.ativo.energias = [{ id: 'energia-basica-grama', tipo: 'Grass' },
    { id: 'energia-basica-grama', tipo: 'Grass' },
    { id: 'energia-basica-grama', tipo: 'Grass' }];
  const basicoIdx = eu.mao.findIndex((id) => isBasicPokemon(state, id));
  if (basicoIdx >= 0 && !eu.banco.length) {
    eu.banco.push({ uid: 'teste-banco', id: eu.mao[basicoIdx], dano: 0, energias: [], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null });
  }
  if (eu.banco.length) {
    const custoRecuo = cards[eu.ativo.id].retreat ?? 0;
    const r = retreat(state, 0, eu.banco[0].uid);
    assert.equal(r.ok, true);
    assert.equal(eu.recuoUsado, true);
    assert.ok(custoRecuo <= 3);
  }
});

test('dano com Fraqueza, nocaute e prêmio', () => {
  const state = batalha(11);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  // Heracross (Grama) Spike Draw 20; defensor fraco a Grama? usa Cacnea? Não:
  // monta cenário direto: atacante Grama, defensor com fraqueza a Grama.
  eu.ativo = { uid: 'atk', id: 'me06-001', dano: 0, energias: [{ id: 'energia-basica-grama', tipo: 'Grass' }], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null };
  // Acha um Pokémon do catálogo fraco a Grama com HP baixo.
  const fraco = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic' &&
    (c.weaknesses || []).some((w) => w.type === 'Grass'));
  assert.ok(fraco, 'existe básico fraco a Grama no catálogo');
  opp.ativo = { uid: 'def', id: fraco.id, dano: fraco.hp - 40, energias: [], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null };
  opp.banco = [{ uid: 'def-banco', id: 'me06-018', dano: 0, energias: [], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null }];
  const premiosAntes = eu.premios.length;
  const r = attack(state, 0, 0, {}); // 20 x2 fraqueza = 40 -> nocaute
  assert.equal(r.ok, true);
  assert.equal(eu.premios.length, premiosAntes - 1, 'pegou 1 prêmio');
  assert.equal(opp.ativo.id, 'me06-018', 'promoveu o banco (IA)');
});

test('vitória ao pegar o último prêmio', () => {
  const state = batalha(13);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  eu.premios = eu.premios.slice(0, 1);
  eu.ativo = { uid: 'atk2', id: 'me06-001', dano: 0, energias: [{ id: 'energia-basica-grama', tipo: 'Grass' }], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null };
  opp.ativo = { uid: 'def2', id: 'me06-002', dano: 40, energias: [], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null };
  opp.banco = [{ uid: 'def2b', id: 'me06-018', dano: 0, energias: [], ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null }];
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 0);
  assert.equal(state.motivoVitoria, 'premios');
});

test('anexar só 1 Energia por turno', () => {
  const state = batalha(17);
  state.jogadorAtual = 0;
  const eu = state.jogadores[0];
  eu.mao.push('energia-basica-grama', 'energia-basica-grama');
  const i1 = eu.mao.length - 2;
  assert.equal(attachEnergy(state, 0, i1, eu.ativo.uid).ok, true);
  const i2 = eu.mao.lastIndexOf('energia-basica-grama');
  const r = attachEnergy(state, 0, i2, eu.ativo.uid);
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'energiaJaAnexada');
});

test('IA contra IA termina a partida', () => {
  for (const seed of [1, 2, 3, 99]) {
    const state = createBattle({
      deckA: expandDeck(decks.agua.cartas),
      deckB: expandDeck(decks.grama.cartas),
      cards, effects, seed, nomes: ['IA1', 'IA2'], iaB: true,
    });
    state.jogadores[0].ia = true;
    // Ativo do lado 0 (setup automático só roda na criação p/ IA).
    const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, 0, idx);
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      if (state.pendente) break;
    }
    assert.equal(state.fase, 'fim', `seed ${seed} terminou (guard=${guard})`);
    assert.ok(state.vencedor === 0 || state.vencedor === 1);
  }
});

test('ataque sem suporte libera o dano base, efeito não inventado (v0.4.2)', () => {
  const state = batalha(19);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  // Carta com efeito sem definição estruturada: acha uma no catálogo.
  // v0.5: me06/me05 têm suporte completo; simula coleção futura sem
  // definições para manter a cobertura do ataque parcial.
  state.effects = {};
  const semSuporte = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.attacks?.some((a) => a.effect));
  assert.ok(semSuporte);
  const idx = semSuporte.attacks.findIndex((a) => a.effect);
  state.jogadores[0].ativo = {
    uid: 'sem-suporte', id: semSuporte.id, dano: 0,
    energias: Array.from({ length: 5 }, () => ({ id: 'energia-basica-grama', tipo: 'Grass' })),
    ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
  };
  const r = attack(state, 0, idx, {});
  // Não bloqueia mais o ataque inteiro: entra só a parte possível,
  // com aviso no registro, sem inventar o efeito.
  assert.equal(r.ok, true);
  assert.ok(state.log.some((e) => e.chave === 'logAtaqueParcial'));
});
