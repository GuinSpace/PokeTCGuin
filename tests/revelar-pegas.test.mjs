// Cartas que o efeito manda revelar ao pegar ("revele-a e coloque
// na mão"): evento de animação marcado revelar p/ pop-up antes de ir
// p/ mão da IA. Busca de qualquer carta é secreta: sem revelar e sem
// nomear no registro. IA vs IA ignora na tela (espectador).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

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
  state.eventosAnimacao = [];
  return state;
}
const revelados = (state) =>
  state.eventosAnimacao.filter((ev) => ev.revelar);

test('Ultra Ball da IA: carta pegada marcada revelar, com fonte', () => {
  const state = batalha(true);
  state.jogadorAtual = 0;
  const p = state.jogadores[0];
  p.mao = ['me01-131', ...p.deck.splice(0, 2)]; // Ultra Ball + descarte
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].tipo, 'mao');
  assert.equal(evs[0].jogador, 0);
  assert.equal(evs[0].fonte, 'me01-131');
  assert.equal(cards[evs[0].ids[0]].category, 'Pokemon');
  assert.ok(p.mao.includes(evs[0].ids[0]));
  assert.ok(state.log.some((e) => e.chave === 'logBuscou' &&
    e.params.carta === evs[0].ids[0]));
});

test('Cassiopeia (qualquer carta): secreta, sem revelar nem nomear', () => {
  const state = batalha(true);
  state.jogadorAtual = 0;
  const p = state.jogadores[0];
  p.mao = ['sv06.5-056']; // última carta da mão
  const antes = p.mao.length;
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, true);
  assert.ok(p.mao.length > antes - 1);
  assert.equal(revelados(state).length, 0);
  const logs = state.log.filter((e) => e.chave.startsWith('logBuscou'));
  assert.ok(logs.length >= 1);
  assert.ok(logs.every((e) => e.chave === 'logBuscouSecreto' &&
    !e.params.carta));
});

test('Hassel (olhar topo sem filtro) secreta; Pokégear revela', () => {
  const s1 = batalha(true);
  s1.jogadorAtual = 0;
  s1.jogadores[0].koNoUltimoTurnoOponente = true;
  s1.jogadores[0].mao = ['sv06-151'];
  assert.equal(playTrainer(s1, 0, 0).ok, true);
  assert.equal(revelados(s1).length, 0);

  const s2 = batalha(true);
  s2.jogadorAtual = 0;
  s2.jogadores[0].deck.unshift('sv06-154'); // Apoiador no topo
  s2.jogadores[0].mao = ['sv10.5b-084']; // Pokégear 3.0
  assert.equal(playTrainer(s2, 0, 0).ok, true);
  const evs = revelados(s2);
  assert.equal(evs.length, 1);
  assert.deepEqual(evs[0].ids, ['sv06-154']);
});

test('Crispin: as duas Energias reveladas, uma p/ mão outra anexa', () => {
  const state = batalha(true);
  state.jogadorAtual = 0;
  state.jogadores[0].deck.unshift('mee-002', 'mee-003');
  state.jogadores[0].mao = ['sv07-133'];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.ok, true);
  const evs = revelados(state);
  assert.equal(evs.length, 1);
  const todas = [...evs[0].ids, ...(evs[0].revelarTambem || [])];
  assert.equal(todas.length, 2);
});

test('revelarMaoOponente emite evento com a mão revelada', () => {
  const state = batalha();
  state.jogadorAtual = 0;
  // Hoothoot sv05-126: ataque revela a mão do oponente (ação direta
  // via efeito estruturado do ataque).
  const def = effects['sv05-126'];
  assert.ok(JSON.stringify(def).includes('revelarMaoOponente'));
  assert.match(main, /ev\.tipo === 'revelarMao'/);
});

test('UI: pop-up antes da viagem, espectador ignora, textos 6 línguas', () => {
  assert.match(main, /function mostrarCartasReveladas\(/);
  assert.match(main, /popup-descarte popup-reveladas/);
  assert.match(main, /data-revelada-carta/);
  // Só IA pegando contra humano; IA vs IA (espectador) sem pop-up.
  assert.match(main, /if \(!batalha\.espectador\) \{\s*\n\s*const pegas/);
  assert.match(main, /batalha\.state\.jogadores\[ev\.jogador\]\?\.ia/);
  // Carta revelada viaja de frente.
  assert.match(main, /batalha\.espectador \|\| ev\.revelar/);
  // Movimento reduzido mantém o pop-up (informação, não animação).
  assert.match(main, /ev\.revelar \|\|\s*\n\s*ev\.tipo === 'revelarMao'/);
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['revelarPegouTitulo', 'revelarMaoTitulo',
      'logBuscouSecreto']) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
});

test('auditoria: reveal->mão sempre com filtro, secreta sem filtro', () => {
  // Regra do motor conferida contra o texto en do catálogo inteiro:
  // buscarNoDeck/olharTopo p/ mão revelam sse filtro restrito.
  const walk = (o, out = []) => {
    if (Array.isArray(o)) o.forEach((v) => walk(v, out));
    else if (o && typeof o === 'object') {
      if (o.tipo) out.push(o);
      Object.values(o).forEach((v) => walk(v, out));
    }
    return out;
  };
  const textos = (c) => [c.effect || '',
    ...(c.attacks || []).map((a) => a.effect || ''),
    ...(c.abilities || []).map((a) => a.effect || '')];
  let conferidas = 0;
  for (const [id, def] of Object.entries(effects)) {
    if (id.startsWith('_') || !cards[id]) continue;
    const rev = textos(cards[id]).some((t) =>
      /reveal/i.test(t) && /into (your|their) hand/i.test(t));
    for (const a of walk(def)) {
      if (!['buscarNoDeck', 'olharTopo'].includes(a.tipo)) continue;
      if ((a.destino || 'mao') !== 'mao') continue;
      if (!textos(cards[id]).some(Boolean)) continue; // me06 sem texto en
      assert.equal(Boolean(a.filtro && Object.keys(a.filtro).length), rev,
        `${id} ${cards[id].name}`);
      conferidas++;
    }
  }
  assert.ok(conferidas > 150, String(conferidas));
});
