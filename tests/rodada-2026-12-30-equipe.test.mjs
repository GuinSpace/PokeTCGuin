// Rodada da equipe 2026-12-30 (noite): reparos internos segurados,
// sem zip/push. Achados das frentes de cartas e back-end:
//  C1 Levincia/Academy at Night ativaveis sem efeito consumiam o
//     uso do Estadio do turno (faltavam os cases em
//     acaoTreinadorSemEfeito).
//  C2 Heavy Baton lia o recuo IMPRESSO; ruling considera o custo
//     modificado (Rescue Board/Gravity Gemstone etc.).
//  C3 TM Fluorite anexada sob Jamming Tower nunca descartava
//     (igualdade de turno nunca mais batia) e o ataque ficava
//     reutilizavel quando o Estadio saia.
//  B1 Gerador de manifesto aceitava nome fora do charset do
//     shell (manifesto inteiro recusado pelo update.exe),
//     --check aceitava Jogo.exe duplicado em executaveis e
//     --versao/--shell-versao sem validacao.
//  B2 Shell: reconferir jogo aberto depois do download e
//     rollback honesto (restauracao incompleta avisa) — travado
//     por fonte aqui; compilacao conferida com llvm-mingw,
//     comportamento so fecha no Windows do Guinsilva.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync,
  cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, stadiumUsable, endTurn,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');
const comumSrc = readFileSync(
  new URL('../shell/atualizacao_comum.h', import.meta.url), 'utf8');
const updateSrc = readFileSync(
  new URL('../shell/Update.cpp', import.meta.url), 'utf8');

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

test('C1 Levincia sem Energia Eletrica no descarte nao ativa', () => {
  const state = batalha();
  state.estadio = 'sv09-150'; // Levincia
  state.jogadores[0].descarte = [];
  assert.equal(stadiumUsable(state, 0), false);
  // Com Energia Eletrica Basica no descarte, ativa.
  const eletrica = Object.keys(cards).find((id) =>
    cards[id].category === 'Energy' &&
    (cards[id].energyType === 'Lightning' ||
     /Lightning Energy/.test(cards[id].name || '')) &&
    !cards[id].effect);
  assert.ok(eletrica, 'carta de Energia Eletrica Basica no catalogo');
  state.jogadores[0].descarte = [eletrica];
  assert.equal(stadiumUsable(state, 0), true);
});

test('C1 Academy at Night com mao vazia nao ativa', () => {
  const state = batalha();
  state.estadio = 'sv06.5-054'; // Academy at Night
  state.jogadores[0].mao = [];
  assert.equal(stadiumUsable(state, 0), false);
  state.jogadores[0].mao = [state.jogadores[0].deck[0]];
  assert.equal(stadiumUsable(state, 0), true);
});

test('C2 Heavy Baton usa retreatCost modificado, nao o impresso', () => {
  assert.match(battleSrc,
    /retreatCost\(state, inst\) !==\s*\n?\s*ferr\.moverEnergiaBasicaBancoAoNocauteSeRecuo/);
  assert.doesNotMatch(battleSrc,
    /cardDef\(state, inst\.id\)\?\.retreat !==/);
});

test('C3 TM Fluorite descarta no fim de turno seguinte ao da ' +
  'anexacao sob supressao', () => {
  const state = batalha();
  const ativo = state.jogadores[0].ativo;
  ativo.ferramenta = 'sv08-188'; // TM Fluorite
  // Anexada 2 contagens atras (ex.: sob Jamming Tower): o fim
  // deste turno tem que descartar, nao esperar igualdade.
  ativo.ferramentaTurno = state.contagemTurnos - 2;
  const r = endTurn(state, 0);
  assert.equal(r.ok, true);
  assert.equal(ativo.ferramenta, null);
  assert.ok(state.jogadores[0].descarte.includes('sv08-188'));
});

test('B1 gerador recusa nome fora do charset e versao invalida', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'manifest-'));
  mkdirSync(join(raiz, 'jogo', 'js'), { recursive: true });
  mkdirSync(join(raiz, 'tools'), { recursive: true });
  cpSync(new URL('../tools/gerar-manifest-atualizacao.mjs',
    import.meta.url), join(raiz, 'tools', 'gerar.mjs'));
  writeFileSync(join(raiz, 'Jogo.exe'), 'exe');
  writeFileSync(join(raiz, 'jogo', 'index.html'),
    '<span class="versao">v0.0.1</span>');
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), '//');
  const rodar = (args) => spawnSync(process.execPath,
    [join(raiz, 'tools', 'gerar.mjs'), ...args],
    { encoding: 'utf8' });
  // Nome com espaco: falha na geracao, nao no update.exe.
  writeFileSync(join(raiz, 'jogo', 'minha imagem.png'), 'x');
  let r = rodar(['--shell-versao', '2.0.0']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /fora do escopo/);
  rmSync(join(raiz, 'jogo', 'minha imagem.png'));
  // --versao invalida.
  r = rodar(['--shell-versao', '2.0.0', '--versao', 'abc']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr + r.stdout, /--versao invalida/);
});

test('B2 shell reconfere jogo aberto e rollback avisa incompleto',
  () => {
    assert.match(comumSrc, /o jogo foi aberto durante o download/);
    assert.match(comumSrc, /restauracao INCOMPLETA/);
    assert.match(comumSrc, /bool restaurou = desfazer\(\)/);
    assert.match(updateSrc, /INCOMPLETA/);
  });
