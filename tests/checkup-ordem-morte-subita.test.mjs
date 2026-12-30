// C13/C14 (2026-12-28): ordem do Pokémon Checkup escolhida por
// quem joga o próximo turno SOMENTE quando o conflito muda o
// resultado (sem conflito segue sozinho, sem pop-up; IA escolhe o
// vantajoso) e KO simultâneo no checkup com vitória simultânea
// indo p/ morte súbita oficial (partida nova, 1 Prêmio p/ cada
// um, repete se empatar de novo; quem vence em mais formas vence
// na hora).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, endTurn, resolvePending, flipCoin,
  melhorOrdemCheckup,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url),
  'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `x${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  naoPodeUsar: null, ...extra,
});
function batalha(opcoes = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true, ...opcoes,
  });
  for (const i of [0, 1]) {
    if (!state.jogadores[i].ativo) {
      setupChooseActive(state, i, state.jogadores[i].mao
        .findIndex((id) => isBasicPokemon(state, id)));
    }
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
    !(c.abilities || []).length && (c.hp || 0) >= 200).id;
function forcarMoedas(state, seqMoedas) {
  for (let s = 0; s < 100000; s++) {
    const clone = { rngState: s };
    if (seqMoedas.every((cara) => flipCoin(clone) === cara)) {
      state.rngState = s;
      return;
    }
  }
  throw new Error('sequência de moedas não encontrada');
}
// Snorlax Good Sleep Adormecido de um lado, Froslass do outro:
// o contador dela cai nele (tem Habilidade) e a cura apaga ou não
// conforme a ordem — o conflito que muda o resultado.
function cenarioConflito(donoSnorlax) {
  const state = batalha();
  const snorlax = inst('30th-119',
    { dano: 50, condicoes: { adormecido: true } });
  const froslass = inst('sv06-053');
  state.jogadores[donoSnorlax].ativo = snorlax;
  state.jogadores[donoSnorlax].banco = [];
  state.jogadores[1 - donoSnorlax].ativo = inst(basico);
  state.jogadores[1 - donoSnorlax].banco = [froslass];
  return { state, snorlax, froslass };
}

// ---------- C13: sem conflito, segue sozinho ----------
test('C13 sem efeito de checkup: Good Sleep resolve sem escolha', () => {
  const state = batalha();
  const snorlax = inst('30th-119',
    { dano: 50, condicoes: { adormecido: true } });
  state.jogadores[0].ativo = snorlax;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
  forcarMoedas(state, [false]); // continua dormindo, cura tudo
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(snorlax.dano, 0);
  assert.equal(state.jogadorAtual, 1);
});

test('C13 Froslass sem cura em jogo: contador entra sem escolha', () => {
  const state = batalha();
  const snorlax = inst('30th-119', { dano: 50 }); // acordado
  state.jogadores[0].ativo = snorlax;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [inst('sv06-053')];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(snorlax.dano, 60); // contador da Froslass ficou
  assert.equal(state.jogadorAtual, 1);
});

test('C13 contador prevenido não é conflito', () => {
  // Snorlax Adormecido e Froslass em jogo, mas a Habilidade dela
  // está suprimida pelo estádio: nenhum contador cai nele.
  const state = batalha();
  const snorlax = inst('30th-119',
    { dano: 50, condicoes: { adormecido: true } });
  state.jogadores[0].ativo = snorlax;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
  state.estadio = Object.keys(cards).find((id) =>
    effects[id]?.treinador?.passiva === 'evolucoesSemHabilidades');
  state.jogadores[1].banco = [inst('sv06-053')];
  forcarMoedas(state, [false]);
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(snorlax.dano, 0);
});

// ---------- C13: conflito, próximo é o humano ----------
test('C13 conflito: humano (próximo turno) escolhe a ordem', () => {
  for (const [ordem, danoEsperado] of [
    ['efeitosPrimeiro', 0], // contador entra, cura apaga
    ['condicoesPrimeiro', 10], // cura, depois o contador fica
  ]) {
    const { state, snorlax } = cenarioConflito(0);
    state.jogadorAtual = 1; // IA encerra, próximo é o humano
    assert.equal(endTurn(state, 1).ok, true);
    assert.equal(state.pendente?.tipo, 'ordemCheckup');
    assert.equal(state.pendente.jogador, 0);
    assert.deepEqual(state.pendente.opcoes.map((o) => o.valor),
      ['condicoesPrimeiro', 'efeitosPrimeiro']);
    // Nada do checkup aplicado ainda, turno não passou.
    assert.equal(snorlax.dano, 50);
    assert.equal(state.jogadorAtual, 1);
    assert.equal(resolvePending(state, 'valorErrado').ok, false);
    assert.equal(state.pendente?.tipo, 'ordemCheckup');
    forcarMoedas(state, [false]); // continua dormindo
    assert.equal(resolvePending(state, ordem).ok, true);
    assert.equal(state.pendente, null);
    assert.equal(snorlax.dano, danoEsperado, ordem);
    assert.equal(snorlax.condicoes.adormecido, true);
    assert.equal(state.jogadorAtual, 0);
  }
});

test('C13 conflito com Pecharunt: extras de veneno entram na ordem', () => {
  const state = batalha();
  const snorlax = inst('30th-119',
    { dano: 50, condicoes: { adormecido: true, envenenado: true } });
  state.jogadores[0].ativo = snorlax;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('svp-129'); // Toxic Subjugation
  state.jogadores[1].banco = [];
  state.jogadorAtual = 1;
  assert.equal(endTurn(state, 1).ok, true);
  assert.equal(state.pendente?.tipo, 'ordemCheckup');
  forcarMoedas(state, [false]);
  assert.equal(resolvePending(state, 'condicoesPrimeiro').ok, true);
  // Veneno 10 + cura total, depois +50 do Pecharunt ficam.
  assert.equal(snorlax.dano, 50);
  assert.equal(state.jogadorAtual, 0);
});

// ---------- C13: conflito, próximo é a IA ----------
test('C13 IA escolhe vantajoso: cura dela, efeitos primeiro', () => {
  const { state, snorlax } = cenarioConflito(1); // Snorlax da IA
  forcarMoedas(state, [false]);
  assert.equal(endTurn(state, 0).ok, true); // próximo é a IA
  assert.equal(state.pendente, null); // sem pop-up p/ ninguém
  assert.equal(snorlax.dano, 0); // contador apagado pela cura
  assert.equal(state.jogadorAtual, 1);
});

test('C13 IA escolhe vantajoso: cura do humano, condições primeiro', () => {
  const { state, snorlax } = cenarioConflito(0); // Snorlax do humano
  forcarMoedas(state, [false]);
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(snorlax.dano, 10); // contador depois da cura fica
  assert.equal(state.jogadorAtual, 1);
  assert.equal(melhorOrdemCheckup(state, 1), 'condicoesPrimeiro');
});

// ---------- C14: morte súbita ----------
function cenarioKoSimultaneo({ premios = [1, 1], banco = [true, true] } = {}) {
  const state = batalha();
  for (const i of [0, 1]) {
    state.jogadores[i].ativo = inst(basico,
      { dano: 1000, condicoes: { envenenado: true } });
    state.jogadores[i].banco = banco[i] ? [inst(basico)] : [];
    state.jogadores[i].premios =
      state.jogadores[i].premios.slice(0, premios[i]);
  }
  return state;
}

test('C14 KO simultâneo no checkup: os dois pegam o último Prêmio', () => {
  const state = cenarioKoSimultaneo();
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.morteSubita, 1);
  assert.equal(state.fase, 'preparacao');
  assert.equal(state.vencedor, null);
  assert.deepEqual(state.premiosIniciais, [1, 1]);
  assert.deepEqual(state.jogadores.map((p) => p.premios.length), [1, 1]);
  assert.ok(state.log.some((e) => e.chave === 'logMorteSubita'));
  // Preparação de novo: IA já posicionou, humano escolhe o Ativo.
  assert.ok(state.jogadores[1].ativo);
  assert.equal(state.jogadores[0].ativo, null);
  setupChooseActive(state, 0, state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id)));
  assert.equal(startBattle(state).ok, true);
  assert.equal(state.fase, 'jogando');
  assert.deepEqual(state.jogadores.map((p) => p.premios.length), [1, 1]);
});

test('C14 os dois sem Pokémon também é morte súbita', () => {
  const state = cenarioKoSimultaneo({ premios: [6, 6],
    banco: [false, false] });
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.morteSubita, 1);
  assert.equal(state.fase, 'preparacao');
  assert.equal(state.vencedor, null);
});

test('C14 quem vence em mais formas vence na hora, sem morte súbita', () => {
  // Os dois pegam o último Prêmio, mas só o jogador 0 fica sem
  // Pokémon: jogador 1 vence em 2 formas contra 1.
  const state = cenarioKoSimultaneo({ banco: [false, true] });
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.morteSubita, 0);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 1);
});

test('C14 morte súbita empatada repete outra', () => {
  const state = cenarioKoSimultaneo();
  endTurn(state, 0);
  assert.equal(state.morteSubita, 1);
  setupChooseActive(state, 0, state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id)));
  startBattle(state);
  for (const i of [0, 1]) {
    state.jogadores[i].ativo = inst(basico,
      { dano: 1000, condicoes: { envenenado: true } });
    state.jogadores[i].banco = [inst(basico)];
  }
  state.jogadorAtual = 0;
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.morteSubita, 2);
  assert.equal(state.fase, 'preparacao');
  assert.deepEqual(state.jogadores.map((p) => p.premios.length), [1, 1]);
});

test('C14 vencer a morte súbita vence a partida', () => {
  const state = cenarioKoSimultaneo();
  endTurn(state, 0);
  setupChooseActive(state, 0, state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id)));
  startBattle(state);
  // Só o Ativo da IA morre no checkup: humano pega o único Prêmio.
  state.jogadores[1].ativo = inst(basico,
    { dano: 1000, condicoes: { envenenado: true } });
  state.jogadores[1].banco = [inst(basico)];
  state.jogadorAtual = 0;
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.fase, 'fim');
  assert.equal(state.vencedor, 0);
  assert.equal(state.morteSubita, 1);
});

test('C13 promoção após KO no checkup não reaplica o checkup', () => {
  const state = batalha();
  state.jogadores[0].ativo = inst(basico,
    { dano: 1000, condicoes: { envenenado: true } });
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  const ativoIA = inst(basico, { condicoes: { envenenado: true } });
  state.jogadores[1].ativo = ativoIA;
  state.jogadores[1].banco = [];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente?.tipo, 'promover');
  assert.equal(ativoIA.dano, 10);
  assert.equal(resolvePending(state, reserva.uid).ok, true);
  assert.equal(ativoIA.dano, 10); // veneno não rodou de novo
  assert.equal(state.jogadorAtual, 1);
});

test('C14 IA vs IA: morte súbita volta p/ preparação posicionada', () => {
  const state = batalha({ iaA: true, iaB: true });
  for (const i of [0, 1]) {
    state.jogadores[i].ativo = inst(basico,
      { dano: 1000, condicoes: { envenenado: true } });
    state.jogadores[i].banco = [inst(basico)];
    state.jogadores[i].premios = state.jogadores[i].premios.slice(0, 1);
  }
  state.jogadorAtual = 0;
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.morteSubita, 1);
  assert.equal(state.fase, 'preparacao');
  assert.ok(state.jogadores[0].ativo && state.jogadores[1].ativo);
  assert.equal(startBattle(state).ok, true);
  assert.equal(state.fase, 'jogando');
  assert.deepEqual(state.jogadores.map((p) => p.premios.length), [1, 1]);
});

test('C13/C14 textos nas 6 línguas e UI ligada', () => {
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of ['escolhaOrdemCheckupTitulo',
      'escolhaCheckupCondicoesPrimeiro',
      'escolhaCheckupEfeitosPrimeiro', 'morteSubitaTitulo',
      'logMorteSubita']) {
      assert.ok(STRINGS[lang][chave], `${lang}.${chave}`);
    }
  }
  assert.match(main, /pendenteOrdemCheckup/);
  assert.match(main, /data-pendente-valor/);
  assert.match(main, /morteSubitaTitulo/);
  assert.match(main, /_morteSubitaVista/);
});
