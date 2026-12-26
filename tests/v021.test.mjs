import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  createCareerFile, applyBattleReward, syncPlayerName, defaultProfile,
} from '../jogo/js/core/save.js';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  endTurn, playTrainer, evolve, resolvePending, concede,
  isBasicPokemon, isFirstPlayerFirstTurn, canEvolveOnto,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

function batalha(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['Guilherme', 'IA'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  return state;
}

function inst(uid, id, energias = []) {
  return {
    uid, id, dano: 0,
    energias: energias.map((tipo) => ({ id: 'energia-basica-grama', tipo })),
    ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1,
    naoPodeUsar: null,
  };
}

test('cara ou coroa: cara = jogador começa, coroa = computador', () => {
  let viuCara = false;
  let viuCoroa = false;
  for (let seed = 1; seed <= 40 && !(viuCara && viuCoroa); seed++) {
    const state = batalha(seed);
    if (state.moedaInicial === 'cara') {
      viuCara = true;
      assert.equal(state.primeiroJogador, 0);
    } else {
      assert.equal(state.moedaInicial, 'coroa');
      viuCoroa = true;
      assert.equal(state.primeiroJogador, 1);
    }
    assert.ok(state.log.some((e) => e.chave === 'logMoedaInicial'));
  }
  assert.ok(viuCara && viuCoroa, 'os dois resultados aparecem');
});

test('primeiro turno: quem começa compra, mas não ataca nem joga Apoiador', () => {
  // Acha uma semente em que o jogador começa.
  let state;
  for (let seed = 1; seed < 100; seed++) {
    state = batalha(seed);
    if (state.primeiroJogador === 0) break;
  }
  assert.equal(state.primeiroJogador, 0);
  const maoAntes = state.jogadores[0].mao.length;
  const deckAntes = state.jogadores[0].deck.length;
  assert.equal(startBattle(state).ok, true);
  // Comprou carta no primeiro turno.
  assert.equal(state.jogadores[0].mao.length, maoAntes + 1);
  assert.equal(state.jogadores[0].deck.length, deckAntes - 1);
  assert.ok(isFirstPlayerFirstTurn(state, 0));
  // Não ataca.
  state.jogadores[0].ativo.energias = [{ id: 'energia-basica-grama', tipo: 'Grass' }];
  const rAtaque = attack(state, 0, 0, {});
  assert.equal(rAtaque.ok, false);
  assert.equal(rAtaque.erro, 'semAtaquePrimeiroTurno');
  // Não joga Apoiador.
  const apoiador = Object.values(cards).find((c) =>
    c.category === 'Trainer' && c.trainerType === 'Supporter' && effects[c.id]);
  state.jogadores[0].mao.push(apoiador.id);
  const rApoiador = playTrainer(state, 0, state.jogadores[0].mao.length - 1, {});
  assert.equal(rApoiador.ok, false);
  assert.equal(rApoiador.erro, 'apoiadorPrimeiroTurno');
  // Segundo jogador, no primeiro turno dele, PODE atacar (só quem
  // começa tem a restrição) e também compra.
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.jogadorAtual, 1);
  assert.ok(!isFirstPlayerFirstTurn(state, 1));
});

test('ninguém evolui no próprio primeiro turno', () => {
  const state = batalha(5);
  startBattle(state);
  // Cenário direto: Surskit em campo, Masquerain na mão.
  const eu = state.jogadores[0];
  eu.ativo = inst('surskit', 'me06-002');
  eu.mao.push('me06-003'); // Masquerain, evolveFrom Surskit
  const idx = eu.mao.length - 1;
  state.jogadorAtual = 0;
  eu.turnosJogados = 1; // primeiro turno dele
  assert.equal(canEvolveOnto(state, 0, 'me06-003', eu.ativo), false);
  const r = evolve(state, 0, idx, eu.ativo.uid);
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'evolucaoCedo');
  // Do segundo turno em diante, evolui.
  eu.turnosJogados = 2;
  state.turno = 3;
  assert.equal(canEvolveOnto(state, 0, 'me06-003', eu.ativo), true);
  assert.equal(evolve(state, 0, idx, eu.ativo.uid).ok, true);
  assert.equal(eu.ativo.id, 'me06-003');
});

test('Growlithe (Roar) força troca e a partida não trava', () => {
  const state = batalha(9);
  startBattle(state);
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  // IA com Growlithe ativo e Energia; jogador com ativo + 2 no banco.
  opp.ativo = inst('growlithe', 'me06-018', ['Colorless']);
  eu.ativo = inst('heracross', 'me06-001');
  eu.banco = [inst('cacnea', 'me06-004'), inst('surskit', 'me06-002')];
  state.jogadorAtual = 1;
  state.primeiroJogador = 0;
  opp.turnosJogados = 2;
  const r = attack(state, 1, 0, {}); // Roar: troca o Ativo do oponente
  assert.equal(r.ok, true);
  // Escolha obrigatória registrada com as opções do banco.
  assert.ok(state.pendente, 'escolha pendente existe');
  assert.equal(state.pendente.tipo, 'trocarAtivo');
  assert.equal(state.pendente.jogador, 0);
  assert.deepEqual([...state.pendente.opcoes].sort(), ['cacnea', 'surskit']);
  // Clicar em outras coisas / tentar agir não cancela a escolha.
  assert.equal(endTurn(state, 0).ok, false);
  assert.ok(state.pendente, 'escolha continua lá');
  assert.equal(resolvePending(state, 'uid-invalido').ok, false);
  assert.ok(state.pendente, 'escolha continua lá após alvo inválido');
  // Escolhendo um Pokémon do banco, a troca acontece e o turno passa.
  assert.equal(resolvePending(state, 'cacnea').ok, true);
  assert.equal(state.pendente, null);
  assert.equal(eu.ativo.id, 'me06-004');
  assert.ok(eu.banco.some((b) => b.id === 'me06-001'), 'antigo ativo foi ao banco');
  assert.equal(state.jogadorAtual, 0, 'turno passou para o jogador');
  assert.equal(state.fase, 'jogando');
});

test('promoção após nocaute também é escolha com opções (sem travar)', () => {
  const state = batalha(11);
  startBattle(state);
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  opp.ativo = inst('growlithe2', 'me06-018', ['Fire', 'Colorless', 'Colorless']);
  eu.ativo = inst('fraco', 'me06-002'); // Surskit 50 HP, fraco a Fogo? dano 50
  eu.ativo.dano = 40;
  eu.banco = [inst('reserva', 'me06-004')];
  state.jogadorAtual = 1;
  state.primeiroJogador = 0;
  opp.turnosJogados = 2;
  const r = attack(state, 1, 1, {}); // Rear Kick 50 -> nocaute
  assert.equal(r.ok, true);
  assert.ok(state.pendente);
  assert.equal(state.pendente.tipo, 'promover');
  assert.deepEqual(state.pendente.opcoes, ['reserva']);
  assert.equal(resolvePending(state, 'reserva').ok, true);
  assert.equal(eu.ativo.id, 'me06-004');
  assert.equal(state.jogadorAtual, 0);
});

test('desistir dá recompensa zero; derrota jogada paga 250', () => {
  const file = createCareerFile({
    nome: 'Teste', jogador: 'Guilherme', nomeRival: 'Azul', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  const moedasAntes = file.carreira.moedas;
  const pacotesAntes = file.carreira.pacotes[0].quantidade;
  const creditoAntes = file.carreira.rival.pacotesCredito;
  const r = applyBattleReward(file, {
    vitoria: false, desistiu: true, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
  });
  assert.deepEqual([r.moedas, r.pacotes, r.colecaoPacote], [0, 0, null]);
  assert.equal(file.carreira.moedas, moedasAntes, 'sem moedas ao desistir');
  assert.equal(file.carreira.pacotes[0].quantidade, pacotesAntes, 'sem pacote');
  assert.equal(file.carreira.rival.pacotesCredito, creditoAntes, 'sem espelhar p/ rival');
  assert.equal(file.carreira.estatisticas.derrotas, 1, 'conta como derrota');
  // Derrota jogada até o fim continua pagando.
  const r2 = applyBattleReward(file, {
    vitoria: false, tipoBatalha: 'aleatoria', colecaoPacotes: 'me06',
  });
  assert.deepEqual([r2.moedas, r2.pacotes, r2.colecaoPacote], [250, 0, null]);
  assert.equal(file.carreira.moedas, moedasAntes + 250);
  // Motor: desistir encerra com motivo desistencia.
  const state = batalha(3);
  startBattle(state);
  assert.equal(concede(state, 0).ok, true);
  assert.equal(state.motivoVitoria, 'desistencia');
  assert.equal(state.vencedor, 1);
});

test('nome do jogador é o nome da carreira, campo único (v0.11.5)', () => {
  const profile = defaultProfile();
  profile.configuracoes.nomeJogador = 'Guilherme';
  const file = createCareerFile({
    nome: 'Guinsilva', jogador: 'Jogador', nomeRival: 'Rival', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  // A carreira manda: perfil antigo/padrão não sobrescreve o nome dela.
  assert.equal(syncPlayerName(profile, file), 'Guinsilva');
  assert.equal(file.nome, 'Guinsilva');
  assert.equal('jogador' in file, false, 'sem campo jogador duplicado');
  assert.equal('nomeJogador' in profile.configuracoes, false,
    'sem resíduo nomeJogador no perfil');
  // Renomear nas Configurações grava na carreira e sincroniza.
  file.nome = 'Gui';
  assert.equal(syncPlayerName(profile, file), 'Gui');
  assert.equal(file.nome, 'Gui');
  assert.equal('jogador' in file, false);
});

test('verso da carta empacotado localmente com borda redonda', () => {
  assert.ok(existsSync(new URL('../jogo/img/verso-carta.jpg', import.meta.url)));
  assert.match(css, /\.verso-carta \{[^}]*border-radius/);
  assert.match(css, /\.verso-carta \{[^}]*aspect-ratio:63\/88/);
  assert.match(mainJs, /img\/verso-carta\.jpg/);
  // Mão do oponente e prêmios virados. (Na v0.2.2 a Energia Básica
  // desenhada saiu: agora é a carta real do banco de dados, mee-001..008.)
  assert.match(mainJs, /mao-oponente/);
  assert.ok(!mainJs.includes('cartaEnergiaHtml'));
});

test('tela da Carreira enxuta e batalha com arrastar/escolha fixa', () => {
  const trecho = mainJs.slice(mainJs.indexOf('function telaCarreiraCarregada'),
    mainJs.indexOf('// ---------- Pacotes, coleção'));
  for (const removido of ['pacotesGuardados', 'cardsInCollection', 'arquivoSave',
    'batalhaAleatoriaDesc', 'batalhaEspelhoDesc', 'recompensaInfo', 'initialType']) {
    assert.ok(!trecho.includes(removido), `carreira sem ${removido}`);
  }
  // v0.2.2: arrastar com pointer events (o HTML5 drag não funcionava).
  assert.match(mainJs, /pointerdown/);
  assert.match(mainJs, /fantasma-arrasto/);
  assert.match(mainJs, /faixa-escolha/);
  assert.match(mainJs, /escolhaObrigatoria\(\)/);
});

test('IA contra IA continua terminando com as regras novas', () => {
  for (const seed of [1, 2, 3, 99]) {
    const state = createBattle({
      deckA: expandDeck(decks.agua.cartas),
      deckB: expandDeck(decks.grama.cartas),
      cards, effects, seed, nomes: ['IA1', 'IA2'], iaB: true,
    });
    state.jogadores[0].ia = true;
    const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, 0, idx);
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      if (state.pendente) break;
    }
    assert.equal(state.fase, 'fim', `seed ${seed} terminou`);
  }
});
