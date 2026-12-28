// Família slice(N) em passiva numérica (2026-12-28, integração da
// rodada Condições/IA/Competitivos): 13 ocorrências em battle.js
// cortavam 1–2 chars a menos que o prefixo da passiva, gerando
// Number('us40') = NaN — HP extra (Tyrantrum/Brambleghast/
// Ludicolo), recuo (Zoroark), contadores ao evoluir (Team
// Rocket's Ampharos) e ao anexar Energia da mão (Gengar ex),
// ignorar Incolor (Decidueye ex), dano extra (Ampharos e por
// Prêmio tomado), redução de dano (Regirock) e prevenção mínima
// (Drednaw, nas duas cópias do cálculo). O Dugtrio já tinha sido
// corrigido na frente de Condições; esta varredura fecha a família
// e trava a regressão estaticamente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attachEnergy, hpMax,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');

test('estático: todo passiva.slice(N) corta exatamente o prefixo', () => {
  const dir = new URL('../jogo/js/', import.meta.url);
  const arquivos = [];
  const andar = (u) => {
    for (const e of readdirSync(u, { withFileTypes: true })) {
      if (e.isDirectory()) andar(new URL(`${e.name}/`, u));
      else if (e.name.endsWith('.js')) arquivos.push(new URL(e.name, u));
    }
  };
  andar(dir);
  let conferidos = 0;
  for (const u of arquivos) {
    const linhas = readFileSync(u, 'utf8').split('\n');
    linhas.forEach((linha, idx) => {
      const m = linha.match(/passiva\.slice\((\d+)\)/);
      if (!m) return;
      const ctx = linhas.slice(Math.max(0, idx - 8), idx + 1).join('\n');
      const prefs = [...ctx.matchAll(/\^([A-Za-z]+)\\d/g)];
      assert.ok(prefs.length, `${u.pathname}:${idx + 1} sem regex de prefixo`);
      const prefixo = prefs[prefs.length - 1][1];
      assert.equal(Number(m[1]), prefixo.length,
        `${u.pathname}:${idx + 1} ${prefixo} tem ${prefixo.length} chars, slice(${m[1]}) gera NaN`);
      conferidos++;
    });
  }
  assert.ok(conferidos >= 30, `só ${conferidos} slices conferidos`);
});

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `s${seq++}`, id, dano: 0, pilha: [], energias: [],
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
  state.jogadorAtual = 0;
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic' &&
    !(c.abilities || []).length && (c.hp || 0) >= 100).id;

test('Ludicolo (hpExtraTodosSeus40): +40 HP p/ todos os seus, sem NaN', () => {
  const state = batalha();
  const alvo = inst(basico);
  state.jogadores[0].ativo = alvo;
  state.jogadores[0].banco = [inst('sv09-037')]; // Ludicolo
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
  assert.equal(hpMax(state, alvo), cards[basico].hp + 40);
});

test('Gengar ex: anexar Energia da mão coloca 2 contadores, sem NaN', () => {
  const state = batalha();
  const ativo = inst(basico);
  state.jogadores[0].ativo = ativo;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('sv05-104'); // Gengar ex
  state.jogadores[1].banco = [];
  state.jogadores[0].mao = ['mee-001']; // Grass Energy
  state.jogadores[0].energiaAnexada = false;
  assert.equal(attachEnergy(state, 0, 0, ativo.uid).ok, true);
  assert.equal(ativo.dano, 20);
});
