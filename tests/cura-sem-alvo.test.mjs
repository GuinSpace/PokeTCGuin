// Cura sem alvo ferido/elegível não é jogável/ativável: o Rival
// gastou 2 Superpoções (sv09-158) no 1º turno sem ninguém ferido.
// Vale p/ Treinador só de cura (apagado na mão, IA não usa, motor
// bloqueia), habilidade ativada só de cura e Estádio ativável só de
// cura. Efeito misto (AZ troca de Ativo) e remover Condição
// Especial (Crepe/Dama) continuam valendo como benefício.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, isBasicPokemon, treinadorSemAlvoCura, effectDef,
  abilityUsable, stadiumUsable, useStadium,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const mainJs = texto('../jogo/js/main.js');

const SUPER = 'sv09-158';
const POCAO = 'me03-083';
const CREPE = 'me03-078';
const DAMA = 'me01-123';
const JACI = 'me03-075'; // cura 150 de 1 Psíquico
const BIANCA = 'sv05-142'; // cura tudo se HP restante <= 30
const WALLY = 'me01-132'; // cura tudo de 1 Mega ex
const JUMBO = 'me02-091'; // Ativo com 3+ Energias
const CHEF = 'sv06-147'; // cura 70 do Ativo
const FENNEL = 'sv10.5b-082'; // cura 40 de cada um
const GRISHAM = 'me06-093'; // cura 50 de todos (os dois lados)
const AZ = 'me04-076'; // troca Ativo + cura ex (misto)
const CENTRO = 'sv06-146'; // Estádio ativável: cura 10 de cada um
const VENUSAUR = 'sv07-001'; // habilidade ativada: cura 60 de 1 seu
const MEGA_VENUSAUR = 'me01-003';

function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    const idx = state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, i, idx);
  }
  startBattle(state);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.jogadores[0].apoiadorUsado = false;
  state.eventosAnimacao = [];
  return state;
}
let seq = 0;
const instDe = (id, extra = {}) => ({
  uid: `tcura-${id}-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, ...extra,
});

test('Superpoção/Poção sem ninguém ferido: motor bloqueia, carta fica na mão', () => {
  for (const id of [SUPER, POCAO, CHEF, FENNEL, GRISHAM]) {
    const state = batalha();
    const eu = state.jogadores[0];
    eu.mao = [id];
    assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, id)),
      true, id);
    const r = playTrainer(state, 0, 0);
    assert.equal(r.ok, false, id);
    assert.deepEqual(eu.mao, [id], id);
  }
});

test('Superpoção com alvo ferido joga e cura', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.mao = [SUPER];
  eu.ativo.dano = 50;
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, SUPER)),
    false);
  const r = playTrainer(state, 0, 0, { fila: [[eu.ativo.uid]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(eu.ativo.dano, 0);
});

test('alvo precisa ser elegível: tipo, HP restante, Mega ex, Energias', () => {
  // Jaci só cura Psíquico: ferido de outro tipo não libera.
  let state = batalha();
  state.jogadores[0].ativo.dano = 50;
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, JACI)),
    true);
  // Bianca só com HP restante <= 30.
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, BIANCA)),
    true);
  // Wally só Mega ex ferido.
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, WALLY)),
    true);
  state.jogadores[0].banco = [instDe(MEGA_VENUSAUR, { dano: 10 })];
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, WALLY)),
    false);
  // Jumbo exige Ativo ferido com 3+ Energias.
  state = batalha();
  state.jogadores[0].ativo.dano = 50;
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, JUMBO)),
    true);
  state.jogadores[0].ativo.energias = [0, 1, 2].map(() =>
    ({ id: 'mee-001', tipo: 'Grass' }));
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, JUMBO)),
    false);
});

test('remover Condição Especial conta: Crepe e Dama com HP cheio', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, CREPE)),
    true);
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, DAMA)),
    true);
  eu.ativo.condicoes = { envenenado: true };
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, CREPE)),
    false);
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, DAMA)),
    false);
  eu.mao = [DAMA];
  const r = playTrainer(state, 0, 0, { fila: [[eu.ativo.uid]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(eu.ativo.condicoes, {});
});

test('efeito misto não bloqueia: AZ troca de Ativo sem ninguém ferido', () => {
  const state = batalha();
  assert.equal(treinadorSemAlvoCura(state, 0, effectDef(state, AZ)),
    false);
});

test('IA não gasta Superpoção sem alvo ferido (2 cópias, 1º turno)', () => {
  const state = batalha();
  state.jogadorAtual = 1;
  const ia = state.jogadores[1];
  ia.mao = [SUPER, SUPER];
  for (let k = 0; k < 12 && state.jogadorAtual === 1 &&
       state.fase === 'jogando'; k++) {
    aiNextAction(state, 1, { dificuldade: 'lendario' });
    if (state.pendente) break;
  }
  assert.equal(ia.mao.filter((id) => id === SUPER).length, 2);
  assert.equal(ia.descarte.includes(SUPER), false);
});

test('habilidade só de cura inativa com HP cheio, ativa com ferido', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.ativo = instDe(VENUSAUR); // habilidade exige Ativo
  const hab = effects[VENUSAUR].habilidades
    .findIndex((h) => h.tipo === 'ativada');
  assert.equal(abilityUsable(state, 0, eu.ativo, hab), false);
  eu.ativo.dano = 30;
  assert.equal(abilityUsable(state, 0, eu.ativo, hab), true);
});

test('Estádio ativável só de cura não ativa sem ferido', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  state.estadio = CENTRO;
  state.estadioDono = 0;
  state.estadioCartas = [CENTRO];
  eu.apoiadorUsado = true; // condição do Centro Comunitário
  assert.equal(stadiumUsable(state, 0), false);
  assert.equal(useStadium(state, 0).ok, false);
  eu.ativo.dano = 20;
  assert.equal(stadiumUsable(state, 0), true);
});

test('mão apaga cura sem alvo (visual coerente com o motor)', () => {
  assert.match(mainJs, /treinadorSemAlvoCura\(state, 0/);
});
