// Escolha entre efeitos (Kieran sv06-154 e afins): botões com o
// rótulo real de cada opção, título curto, nunca Sim/Não genérico.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';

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
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
function campo(state, i, comBanco = true) {
  const basico = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic');
  const mk = (uid, id = basico.id) => ({
    uid, id, dano: 0, pilha: [], energias: [], ferramenta: null,
    ferramenta2: null, condicoes: {}, efeitos: [], entrouTurno: 0,
  });
  const p = state.jogadores[i];
  p.ativo = mk(`a${i}`);
  p.banco = comBanco ? [mk(`b${i}`)] : [];
  return p;
}
const exId = Object.values(cards).find((c) =>
  c.category === 'Pokemon' && String(c.suffix || '').toLowerCase() === 'ex')?.id;

test('Kieran: escolhaOpcoes com rótulos reais, não simNao', () => {
  const state = batalha();
  campo(state, 0); campo(state, 1);
  state.jogadores[0].mao = ['sv06-154'];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha?.tipo, 'escolhaOpcoes');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.valor),
    ['trocar', 'dano']);
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.rotuloChave),
    ['escolhaTrocarAtivo', 'escolhaDanoExtraExV']);
  assert.equal(r.precisaEscolha.textoChave, 'escolhaOpcoesTitulo');
  assert.equal(r.precisaEscolha.topicosNosBotoes, true);
  assert.equal(r.precisaEscolha.cartaId, 'sv06-154');
  // Escolher dano aplica o efeito; trocar pede o alvo do Banco.
  const r2 = playTrainer(state, 0, 0, { fila: [['dano']] });
  assert.equal(r2.ok, true);
  assert.ok(state.jogadores[0].efeitosJogador
    .some((e) => e.tipo === 'danoExtraContraExV' && e.n === 30));
});

test('Kieran IA: dano contra ex/V, trocar sem ex/V com Banco', () => {
  for (const [oppEx, esperado] of [[true, 'dano'], [false, 'trocar']]) {
    const state = batalha(true);
    campo(state, 0);
    const opp = campo(state, 1);
    if (oppEx) opp.ativo.id = exId;
    state.jogadores[0].mao = ['sv06-154'];
    const antes = state.jogadores[0].ativo.uid;
    const r = playTrainer(state, 0, 0);
    assert.equal(r.ok, true);
    if (esperado === 'dano') {
      assert.ok(state.jogadores[0].efeitosJogador
        .some((e) => e.tipo === 'danoExtraContraExV'));
      assert.equal(state.jogadores[0].ativo.uid, antes);
    } else {
      assert.notEqual(state.jogadores[0].ativo.uid, antes);
    }
  }
});

test('outras escolhas 1-entre-opções não usam simNao', () => {
  // Condição, HP, contadores e tipo de Energia emitem escolhaOpcoes
  // com rótulo por opção; simNao só resta p/ sim/não de verdade.
  for (const trecho of ['moedaEscolherCondicao', 'moedaEscolherCondicaoEntre',
    'adivinharHpPokemonMao', 'opcionalContadoresSiDano',
    'descartarBasicasTipoOuTipoDano', 'escolhaTrocarOuDanoExtraExV']) {
    // Handler de verdade é a última ocorrência (o sem-efeito de
    // Treinador usa o mesmo nome de ação, antes no fonte).
    const i = battleSrc.lastIndexOf(`case '${trecho}'`);
    assert.ok(i >= 0, trecho);
    const bloco = battleSrc.slice(i, i + 1400).split(/\n      case '/)[0];
    assert.match(bloco, /'escolhaOpcoes'/, trecho);
    assert.doesNotMatch(bloco, /'simNao'/, trecho);
  }
  assert.doesNotMatch(battleSrc, /'simNao',\s*\[\{ valor: '(trocar|dano)'/);
});

test('UI: botões com rótulo real e textos nas 6 línguas', () => {
  assert.match(main, /function modalOpcoesHtml\(\)/);
  assert.match(main, /modal-opcoes-caixa/);
  assert.match(main, /textoEfeito/);
  assert.doesNotMatch(main, /escolha-opcoes-botoes/);
  assert.match(main, /rotuloOpcaoEscolha\(o, idx\)/);
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['escolhaOpcoesTitulo', 'escolhaTrocarAtivo',
      'escolhaDanoExtraExV', 'escolhaCondicaoTitulo', 'escolhaHpTitulo',
      'escolhaContadoresTitulo', 'escolhaTipoEnergiaTitulo']) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
  assert.equal(t('pt-BR', 'escolhaTrocarAtivo'),
    'Troque o seu Pokémon Ativo por 1 dos seus Pokémon no Banco.');
  assert.match(t('pt-BR', 'escolhaDanoExtraExV', { n: 30 }),
    /causarão 30 pontos de dano a mais.*Fraqueza e Resistência/);
  assert.match(main, /topicosNosBotoes/);
  assert.match(main, /topico-popup/);
  assert.equal(t('pt-BR', 'escolhaOpcoesTitulo'), 'Escolha 1:');
});
