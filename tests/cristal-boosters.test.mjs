import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, hpMax, retreatCost, attackCost,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');


let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `s2-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  naoPodeUsar: null, ...extra,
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
  for (const p of state.jogadores) {
    p.turnosJogados = 2;
    p.apoiadorUsado = false;
    p.energiaAnexada = false;
    p.recuoUsado = false;
    p.descarte = [];
  }
  state.eventosAnimacao = [];
  state.pendente = null;
  state.filaPendentes = [];
  const sint = (id, opts = {}) => {
    state.cards[id] = {
      id, name: opts.name || id, category: 'Pokemon',
      types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
      hp: opts.hp || 300, weaknesses: [], resistances: [],
      abilities: opts.abilities || [],
      attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
      retreat: opts.retreat ?? 1, suffix: opts.suffix,
      evolveFrom: opts.evolveFrom,
    };
    if (opts.eff) state.effects[id] = opts.eff;
    return id;
  };
  sint('x-a');
  sint('x-b');
  sint('x-psi', { types: ['Psychic'] });
  sint('x-tanque', { hp: 300 });
  state.jogadores[0].ativo = inst('x-a');
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('x-tanque');
  state.jogadores[1].banco = [];
  return state;
}

// c2: Cristal Cintilante/Boosters equipam em qualquer Pokémon;
// efeito só no marcador certo.
test('c2 Cristal equipa sem Tera, sem desconto; com Tera desconta', () => {
  const s = batalha(); const p = s.jogadores[0];
  s.cards[p.ativo.id].attacks=[{name:'Hit',cost:['Colorless'],damage:40}]; p.mao = ['sv07-142'];
  const r = playTrainer(s, 0, 0, { alvo: p.ativo.uid });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(p.ativo.ferramenta, 'sv07-142');
  assert.deepEqual(attackCost(s, p.ativo, 0), ['Colorless']);
  s.markers[p.ativo.id] = ['Tera'];
  assert.deepEqual(attackCost(s, p.ativo, 0), []);
});
test('c2 Boosters equipam sem marcador, sem efeito', () => {
  const s = batalha(); const p = s.jogadores[0];
  p.ativo.condicoes = { envenenado: true };
  p.mao = ['sv05-140'];
  assert.ok(playTrainer(s, 0, 0, { alvo: p.ativo.uid }).ok);
  assert.equal(hpMax(s, p.ativo), 300);
  assert.deepEqual(p.ativo.condicoes, { envenenado: true });
  const s2 = batalha(); const p2 = s2.jogadores[0];
  p2.mao = ['sv05-149'];
  assert.ok(playTrainer(s2, 0, 0, { alvo: p2.ativo.uid }).ok);
  assert.equal(retreatCost(s2, p2.ativo), 1);
});
