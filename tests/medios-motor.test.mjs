// Médios motor (relatório 02 itens M1, M2, M3, M5, M7): Angelite
// (naoSeUsouTurnoAnterior), Latios (aoMoverAtivo + nomeCondicao),
// "you may switch" opcional (trocarSiBanco/trocarAtivoOponente com
// opcional:true) e Acerola's Mischief (previneDeExUmSeu prevenindo
// efeitos de ataques de ex, não só dano). Definições sintéticas,
// sem depender da codificação de carta específica em efeitos.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, attackBlockReason, endTurn,
  retreat, resolvePending, preverDanoAtaque,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `m${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic').id;

function batalha(seed = 7) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['Guinsilva', 'IA'],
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
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
// Pokémon sintético (mesmo padrão de graves-sistema-motor).
// objetosAtaque: { idx: objeto inteiro do ataque em efeitos.json }
// (p/ campos fora de acoes, ex.: naoSeUsouTurnoAnterior).
function sintetico(state, id, {
  name = id, types = ['Colorless'], stage = 'Basic', hp = 300,
  abilities = [], attacks = [{ name: 'Hit', cost: [], damage: 40 }],
  suffix = undefined, acoesAtaque = null, objetosAtaque = null,
  habilidades = null,
} = {}) {
  state.cards[id] = {
    id, name, category: 'Pokemon', types, stage, hp,
    weaknesses: [], resistances: [], abilities, attacks,
    retreat: 1, suffix,
  };
  const eff = {};
  if (acoesAtaque || objetosAtaque) {
    eff.ataques = {};
    (acoesAtaque || []).forEach((acoes, idx) => {
      if (acoes) eff.ataques[String(idx)] = { acoes };
    });
    for (const [idx, obj] of Object.entries(objetosAtaque || {})) {
      eff.ataques[idx] = obj;
    }
  }
  if (habilidades) eff.habilidades = habilidades;
  if (Object.keys(eff).length) state.effects[id] = eff;
  return id;
}
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return state;
}

// ---------- M1: Angelite ----------
function angeliteState() {
  const state = batalha();
  sintetico(state, 'teste-sylveon', {
    name: 'Sylveon ex', suffix: 'ex',
    attacks: [
      { name: 'Angelite', cost: [], damage: 0, effect: 'x' },
      { name: 'Hit', cost: [], damage: 10 },
    ],
    objetosAtaque: {
      0: { acoes: [], naoSeUsouTurnoAnterior: 'Angelite' },
    },
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-sylveon', 'teste-alvo');
  return state;
}
test('M1 Angelite: trava no turno seguinte, libera no outro', () => {
  const state = angeliteState();
  const ativo = state.jogadores[0].ativo;
  assert.equal(attackBlockReason(state, 0, ativo, 0), null);
  assert.equal(attack(state, 0, 0, {}).ok, true, 'Angelite turno 1');
  assert.equal(state.jogadorAtual, 1);
  assert.equal(endTurn(state, 1).ok, true);
  // Turno seguinte do dono: Angelite travado na listagem e na
  // execução; o outro ataque continua livre.
  assert.equal(state.jogadorAtual, 0);
  assert.equal(attackBlockReason(state, 0, ativo, 0), 'ataqueBloqueado');
  assert.equal(attack(state, 0, 0, {}).ok, false);
  assert.equal(state.jogadorAtual, 0, 'recusa não consome o turno');
  assert.equal(attackBlockReason(state, 0, ativo, 1), null);
  assert.equal(attack(state, 0, 1, {}).ok, true, 'Hit no lugar');
  assert.equal(endTurn(state, 1).ok, true);
  // Turno anterior foi Hit: Angelite liberado de novo.
  assert.equal(attackBlockReason(state, 0, ativo, 0), null);
  assert.equal(attack(state, 0, 0, {}).ok, true);
});
test('M1 Angelite: trava vale p/ outro Pokémon do mesmo jogador', () => {
  const state = angeliteState();
  const copia = inst('teste-sylveon');
  state.jogadores[0].banco = [copia];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(endTurn(state, 1).ok, true);
  // Outra cópia sobe ao Ativo: "1 of your Pokémon used Angelite".
  const antigo = state.jogadores[0].ativo;
  state.jogadores[0].ativo = copia;
  state.jogadores[0].banco = [antigo];
  assert.equal(attackBlockReason(state, 0, copia, 0), 'ataqueBloqueado');
  assert.equal(attack(state, 0, 0, {}).ok, false);
});
test('M1 Angelite: IA travada; uso do oponente não trava o meu', () => {
  const state = angeliteState();
  // IA (jogador 1) com Sylveon; humano também tem um.
  state.jogadores[1].ativo = inst('teste-sylveon');
  state.jogadores[1].banco = [];
  state.jogadorAtual = 1;
  assert.equal(attack(state, 1, 0, {}).ok, true, 'IA usa Angelite');
  assert.equal(state.jogadorAtual, 0);
  // O Angelite da IA não trava o Angelite do humano.
  assert.equal(attackBlockReason(state, 0,
    state.jogadores[0].ativo, 0), null);
  assert.equal(endTurn(state, 0).ok, true);
  // Turno seguinte da IA: travada na listagem e na execução.
  assert.equal(state.jogadorAtual, 1);
  assert.equal(attackBlockReason(state, 1,
    state.jogadores[1].ativo, 0), 'ataqueBloqueado');
  assert.equal(attack(state, 1, 0, {}).ok, false);
  assert.equal(state.jogadorAtual, 1);
  assert.equal(attack(state, 1, 1, {}).ok, true, 'IA usa o outro');
});

// ---------- M2: Latios / Mega Latias ex ----------
function latiosState({ nomeCondicao = 'Mega Latias ex' } = {}) {
  const state = batalha();
  sintetico(state, 'teste-latios', {
    name: 'Latios',
    abilities: [{ name: 'Lustrous Assist', effect: 'x' }],
    habilidades: [{ tipo: 'aoMoverAtivo',
      ...(nomeCondicao ? { nomeCondicao } : {}),
      acoes: [{ tipo: 'comprar', n: 1 }] }],
  });
  sintetico(state, 'teste-latias', { name: 'Mega Latias ex', suffix: 'ex' });
  sintetico(state, 'teste-outro', { name: 'Outro' });
  state.jogadores[0].ativo = inst('teste-outro',
    { energias: [{ id: 'mee-001', tipo: 'Grass' }] });
  const latios = inst('teste-latios');
  const latias = inst('teste-latias');
  state.jogadores[0].banco = [latios, latias];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
  return { state, latios, latias };
}
test('M2 Latios: dispara quando a Mega Latias ex sobe', () => {
  const { state, latios, latias } = latiosState();
  const maoAntes = state.jogadores[0].mao.length;
  assert.equal(retreat(state, 0, latias.uid, {}).ok, true);
  assert.equal(state.jogadores[0].ativo, latias);
  assert.equal(state.pendente?.tipo, 'gatilhoHabilidade');
  assert.equal(state.pendente?.uid, latios.uid, 'gatilho é do Latios');
  assert.equal(resolvePending(state, 'usar').ok, true);
  assert.equal(state.jogadores[0].mao.length, maoAntes + 1);
});
test('M2 Latios: não dispara quando o próprio Latios sobe', () => {
  const { state, latios } = latiosState();
  const maoAntes = state.jogadores[0].mao.length;
  assert.equal(retreat(state, 0, latios.uid, {}).ok, true);
  assert.equal(state.jogadores[0].ativo, latios);
  assert.equal(state.pendente, null);
  assert.equal(state.jogadores[0].mao.length, maoAntes);
});
test('M2 Latios: outro nome subindo não dispara', () => {
  const { state } = latiosState();
  const outro2 = inst('teste-outro');
  state.jogadores[0].banco.push(outro2);
  assert.equal(retreat(state, 0, outro2.uid, {}).ok, true);
  assert.equal(state.pendente, null);
});
test('M2 sem nomeCondicao: comportamento atual (quem sobe dispara)', () => {
  const { state, latios, latias } = latiosState({ nomeCondicao: null });
  // Latias sobe: Latios no Banco não dispara.
  assert.equal(retreat(state, 0, latias.uid, {}).ok, true);
  assert.equal(state.pendente, null);
  // O próprio portador sobe: dispara.
  const s2 = latiosState({ nomeCondicao: null });
  assert.equal(retreat(s2.state, 0, s2.latios.uid, {}).ok, true);
  assert.equal(s2.state.pendente?.tipo, 'gatilhoHabilidade');
  assert.equal(s2.state.pendente?.uid, s2.latios.uid);
});
test('M2 Latios da IA: usa sozinha quando a Latias sobe', () => {
  const { state, latios, latias } = latiosState();
  // Lado da IA (1): atacante troca p/ o Banco, Latias é a 1ª do
  // Banco (auto da escolha), Latios observa do Banco.
  sintetico(state, 'teste-trocador', {
    attacks: [{ name: 'Swap', cost: [], damage: 0, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'trocarSiBanco' }]],
  });
  state.jogadores[1].ativo = inst('teste-trocador');
  state.jogadores[1].banco = [latias, latios];
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadorAtual = 1;
  const maoAntes = state.jogadores[1].mao.length;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, latias);
  assert.equal(state.pendente, null);
  assert.equal(state.jogadores[1].mao.length, maoAntes + 1,
    'habilidade do Latios comprou 1');
});

// ---------- M3: "you may switch" opcional ----------
function trocaState(acao, { dano = 30 } = {}) {
  const state = batalha();
  sintetico(state, 'teste-troca', {
    attacks: [{ name: 'Swap', cost: [], damage: dano, effect: 'x' }],
    acoesAtaque: [[acao]],
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-troca', 'teste-alvo');
  return state;
}
test('M3 trocarSiBanco opcional: humano pode recusar (min 0)', () => {
  let state = trocaState({ tipo: 'trocarSiBanco', opcional: true });
  const sub = inst(basico);
  state.jogadores[0].banco = [sub];
  const ativo = state.jogadores[0].ativo;
  const r = attack(state, 0, 0, {});
  assert.ok(r.precisaEscolha, 'pede a escolha do substituto');
  assert.equal(r.precisaEscolha.tipo, 'alvoPokemon');
  assert.equal(r.precisaEscolha.opcional, true);
  assert.equal(r.precisaEscolha.min, 0);
  // Recusar: fica o Ativo, dano principal entra igual.
  assert.equal(attack(state, 0, 0, { fila: [[]] }).ok, true);
  assert.equal(state.jogadores[0].ativo, ativo);
  assert.equal(state.jogadores[1].ativo.dano, 30);

  // Aceitar: troca p/ o escolhido.
  state = trocaState({ tipo: 'trocarSiBanco', opcional: true });
  const sub2 = inst(basico);
  state.jogadores[0].banco = [sub2];
  assert.equal(attack(state, 0, 0, { fila: [[sub2.uid]] }).ok, true);
  assert.equal(state.jogadores[0].ativo, sub2);
});
test('M3 trocarSiBanco sem opcional: troca continua obrigatória', () => {
  const state = trocaState({ tipo: 'trocarSiBanco' });
  const sub = inst(basico);
  state.jogadores[0].banco = [sub];
  const r = attack(state, 0, 0, {});
  assert.ok(r.precisaEscolha);
  assert.ok(!r.precisaEscolha.opcional);
  assert.equal(r.precisaEscolha.min, 1);
  assert.equal(attack(state, 0, 0, { fila: [[sub.uid]] }).ok, true);
  assert.equal(state.jogadores[0].ativo, sub);
});
test('M3 trocarSiBanco opcional: IA recusa saudável, troca ferida', () => {
  const montar = (danoAtivo) => {
    const state = trocaState({ tipo: 'trocarSiBanco', opcional: true });
    state.jogadores[1].ativo = inst('teste-troca', { dano: danoAtivo });
    const sub = inst(basico);
    state.jogadores[1].banco = [sub];
    state.jogadores[0].ativo = inst('teste-alvo');
    state.jogadores[0].banco = [];
    state.jogadorAtual = 1;
    return { state, sub };
  };
  let { state, sub } = montar(0);
  const ativo = state.jogadores[1].ativo;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, ativo, 'saudável: recusou');
  assert.equal(state.jogadores[0].ativo.dano, 30);

  ({ state, sub } = montar(200));
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, sub, 'ferida: trocou');
});
test('M3 trocarAtivoOponente opcional: humano pode recusar', () => {
  let state = trocaState({ tipo: 'trocarAtivoOponente', opcional: true });
  const bancoOpp = inst(basico);
  state.jogadores[1].banco = [bancoOpp];
  const ativoOpp = state.jogadores[1].ativo;
  const r = attack(state, 0, 0, {});
  assert.ok(r.precisaEscolha, 'pergunta se quer trocar');
  assert.equal(r.precisaEscolha.tipo, 'simNao');
  // Recusar: Ativo do oponente fica, dano entra nele.
  assert.equal(attack(state, 0, 0, { fila: [['nao']] }).ok, true);
  assert.equal(state.jogadores[1].ativo, ativoOpp);
  assert.equal(ativoOpp.dano, 30);
  assert.equal(state.pendente, null);

  // Aceitar (dono IA escolhe quem entra): troca acontece.
  state = trocaState({ tipo: 'trocarAtivoOponente', opcional: true });
  const banco2 = inst(basico);
  state.jogadores[1].banco = [banco2];
  assert.equal(attack(state, 0, 0, { fila: [['sim']] }).ok, true);
  assert.equal(state.jogadores[1].ativo, banco2);
});
test('M3 trocarAtivoOponente opcional: dono humano escolhe quem entra', () => {
  const state = trocaState({ tipo: 'trocarAtivoOponente', opcional: true });
  const bancoOpp = inst(basico);
  state.jogadores[1].banco = [bancoOpp];
  state.jogadores[1].ia = false;
  assert.equal(attack(state, 0, 0, { fila: [['sim']] }).ok, true);
  assert.equal(state.pendente?.tipo, 'trocarAtivo');
  assert.equal(state.pendente?.jogador, 1);
  assert.equal(resolvePending(state, bancoOpp.uid).ok, true);
  assert.equal(state.jogadores[1].ativo, bancoOpp);
});
test('M3 trocarAtivoOponente sem opcional: troca direta, sem pergunta', () => {
  const state = trocaState({ tipo: 'trocarAtivoOponente' });
  const bancoOpp = inst(basico);
  state.jogadores[1].banco = [bancoOpp];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, bancoOpp);
});
test('M3 trocarAtivoOponente opcional: IA recusa sem benefício', () => {
  const montar = (energiasAtivoOpp) => {
    const state = trocaState(
      { tipo: 'trocarAtivoOponente', opcional: true });
    state.jogadores[1].ativo = inst('teste-troca');
    state.jogadores[1].banco = [];
    state.jogadores[0].ativo = inst('teste-alvo', {
      energias: Array.from({ length: energiasAtivoOpp },
        () => ({ id: 'mee-001', tipo: 'Grass' })),
    });
    state.jogadores[0].banco = [inst(basico)];
    state.jogadorAtual = 1;
    return state;
  };
  // Ativo do humano sem Energia montada: trocar não ajuda a IA.
  let state = montar(0);
  const ativoHumano = state.jogadores[0].ativo;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo, ativoHumano, 'IA recusou');
  assert.equal(state.pendente, null);
  assert.equal(ativoHumano.dano, 30);

  // Ativo montado (3 Energias), Banco parado: IA força a troca e
  // o humano escolhe quem entra (pendente).
  state = montar(3);
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.pendente?.tipo, 'trocarAtivo');
  assert.equal(state.pendente?.jogador, 0);
});

// ---------- M7: Acerola's Mischief ----------
function acerolaState({ atacanteEx = true, protegerBanco = false } = {}) {
  const state = batalha();
  sintetico(state, 'teste-alvo', {});
  sintetico(state, 'teste-atacante', {
    name: atacanteEx ? 'Atacante ex' : 'Atacante',
    suffix: atacanteEx ? 'ex' : undefined,
    attacks: [{ name: 'Hit', cost: [], damage: 50, effect: 'x' }],
    acoesAtaque: [[
      { tipo: 'condicaoOponente', condicao: 'paralisado' },
      { tipo: 'descartarEnergiaDefensor' },
    ]],
  });
  state.cards['teste-acerola'] = {
    id: 'teste-acerola', name: "Acerola's Mischief",
    category: 'Trainer', trainerType: 'Supporter',
  };
  state.effects['teste-acerola'] = { treinador: { acoes: [
    { tipo: 'previneDeExUmSeu' }] } };
  const alvo = inst('teste-alvo',
    { energias: [{ id: 'mee-001', tipo: 'Grass' }] });
  const banco = inst('teste-alvo');
  state.jogadores[0].ativo = protegerBanco ? inst(basico) : alvo;
  state.jogadores[0].banco = protegerBanco ? [alvo, banco] : [banco];
  state.jogadores[0].mao = ['teste-acerola'];
  state.jogadores[1].ativo = inst('teste-atacante');
  state.jogadores[1].banco = [];
  const r = playTrainer(state, 0, 0, { fila: [[alvo.uid]] });
  assert.equal(r.ok, true, 'Acerola jogada');
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.jogadorAtual, 1);
  return { state, alvo, banco };
}
test('M7 Acerola: previne dano, condição e descarte de Energia de ex', () => {
  const { state, alvo } = acerolaState();
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(alvo.dano, 0, 'dano prevenido');
  assert.ok(!alvo.condicoes.paralisado, 'condição prevenida');
  assert.equal(alvo.energias.length, 1, 'Energia mantida');
});
test('M7 Acerola: ataque de não-ex entra normal', () => {
  const { state, alvo } = acerolaState({ atacanteEx: false });
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(alvo.dano, 50);
  assert.equal(alvo.condicoes.paralisado, true);
  assert.equal(alvo.energias.length, 0);
});
test('M7 Acerola: expira depois do turno do oponente', () => {
  const { state, alvo } = acerolaState();
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(alvo.dano, 0);
  assert.equal(endTurn(state, 0).ok, true);
  // Segundo turno do oponente: proteção acabou.
  assert.equal(state.jogadorAtual, 1);
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(alvo.dano, 50);
  assert.equal(alvo.condicoes.paralisado, true);
  assert.equal(alvo.energias.length, 0);
});
test('M7 previneDeEx só-dano (C.O.D.E. Protect) não previne efeito', () => {
  const state = batalha();
  sintetico(state, 'teste-alvo', {});
  sintetico(state, 'teste-atacante', {
    name: 'Atacante ex', suffix: 'ex',
    attacks: [{ name: 'Hit', cost: [], damage: 50, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'condicaoOponente', condicao: 'paralisado' }]],
  });
  campo(state, 'teste-alvo', 'teste-atacante', {
    atk: { efeitos: [{ tipo: 'previneDeEx', expiraContagem: 999 }] },
  });
  state.jogadorAtual = 1;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 0, 'dano prevenido');
  assert.equal(state.jogadores[0].ativo.condicoes.paralisado, true,
    'efeito entra: produtor só-dano intacto');
});
test('M7 Acerola no Banco: dano de efeito de ex também prevenido', () => {
  const { state, alvo, banco } = acerolaState({ protegerBanco: true });
  // Atacante ex com dano em 1 Pokémon do oponente (escolhe o
  // protegido do Banco).
  sintetico(state, 'teste-atacante-banco', {
    name: 'Atacante ex', suffix: 'ex',
    attacks: [{ name: 'Snipe', cost: [], damage: 0, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'danoUmOponente', n: 30 }]],
  });
  state.jogadores[1].ativo = inst('teste-atacante-banco');
  assert.equal(attack(state, 1, 0, { fila: [[alvo.uid]] }).ok, true);
  assert.equal(alvo.dano, 0, 'protegido não toma');
  assert.equal(banco.dano, 0);
});

// ---------- M5: Push Down/Kick Away — dano impresso no Defensor
// original, troca forçada só depois (quem entra não toma o dano).
// Drag Off (danoNovoAtivo) é o inverso explícito e fica intacto.
test('M5 BancoDanoPrincipal: dano no Ativo original, quem entra sai ileso', () => {
  // Dono IA escolhe quem entra.
  let state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 50 });
  const original = state.jogadores[1].ativo;
  const novo = inst(basico);
  state.jogadores[1].banco = [novo];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, novo, 'troca acontece');
  assert.equal(original.dano, 50, 'dano impresso no Defensor original');
  assert.equal(novo.dano, 0, 'quem entra não toma o dano');
  assert.ok(state.jogadores[1].banco.includes(original));

  // Dono humano escolhe quem entra (escolha continua do dono).
  state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 50 });
  const originalH = state.jogadores[1].ativo;
  const novoH = inst(basico);
  const outroH = inst(basico);
  state.jogadores[1].banco = [outroH, novoH];
  state.jogadores[1].ia = false;
  assert.equal(attack(state, 0, 0, { fila: [[novoH.uid]] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novoH, 'entrou o escolhido pelo dono');
  assert.equal(originalH.dano, 50);
  assert.equal(novoH.dano, 0);
  assert.equal(outroH.dano, 0);
});
test('M5 Fraqueza/Resistência e prevenção são as do Defensor original', () => {
  // Atacante Incolor: original fraco a Incolor (dobra), quem entra
  // resistente a Incolor — se o alvo fosse quem entra, seria 0.
  let state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 30 });
  state.cards['teste-alvo'].weaknesses = [{ type: 'Colorless', value: '×2' }];
  sintetico(state, 'teste-entra', {});
  state.cards['teste-entra'].resistances = [{ type: 'Colorless', value: '-30' }];
  const original = state.jogadores[1].ativo;
  const novo = inst('teste-entra');
  state.jogadores[1].banco = [novo];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(original.dano, 60, 'Fraqueza do original dobra');
  assert.equal(novo.dano, 0);

  // Prevenção no original zera o dano, mas a troca ainda acontece;
  // prevenção em quem entra não protege o original.
  state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 30 });
  const originalP = state.jogadores[1].ativo;
  originalP.efeitos = [{ tipo: 'previneDano', expiraContagem: 999 }];
  const novoP = inst(basico);
  state.jogadores[1].banco = [novoP];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(originalP.dano, 0, 'prevenção do original vale');
  assert.equal(state.jogadores[1].ativo, novoP, 'troca acontece mesmo sem dano');

  state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 30 });
  const originalQ = state.jogadores[1].ativo;
  const novoQ = inst(basico, {
    efeitos: [{ tipo: 'previneDano', expiraContagem: 999 }],
  });
  state.jogadores[1].banco = [novoQ];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(originalQ.dano, 30, 'prevenção de quem entra não protege o original');
  assert.equal(novoQ.dano, 0);
});
test('M5 nocaute do original: Prêmio + promoção, sem troca por cima', () => {
  // Dono IA: original cai pelo dano, promoção automática, sem
  // pendente de troca e sem dano em quem sobe.
  let state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 50 });
  state.cards['teste-alvo'].hp = 50;
  const original = state.jogadores[1].ativo;
  const novo = inst(basico);
  const outro = inst(basico);
  state.jogadores[1].banco = [novo, outro];
  const premiosAntes = state.jogadores[0].premios.length;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].premios.length, premiosAntes - 1,
    'nocaute rende Prêmio');
  assert.ok(!state.jogadores[1].banco.includes(original),
    'original nocauteado não vai p/ o Banco');
  assert.ok([novo, outro].includes(state.jogadores[1].ativo),
    'promoção põe um do Banco');
  assert.equal(state.jogadores[1].ativo.dano, 0, 'quem sobe não toma o dano');
  assert.equal(state.pendente, null);

  // Dono humano: pendente é promover (não trocarAtivo por cima do
  // nocaute), e quem ele escolher sobe ileso.
  state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 50 });
  state.cards['teste-alvo'].hp = 50;
  const novoH = inst(basico);
  const outroH = inst(basico);
  state.jogadores[1].banco = [novoH, outroH];
  state.jogadores[1].ia = false;
  const premiosH = state.jogadores[0].premios.length;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].premios.length, premiosH - 1);
  assert.equal(state.pendente?.tipo, 'promover');
  assert.equal(resolvePending(state, outroH.uid).ok, true);
  assert.equal(state.jogadores[1].ativo, outroH);
  assert.equal(outroH.dano, 0);
  assert.equal(state.pendente, null);
});
test('M5 sem Banco: dano normal no Ativo, sem troca', () => {
  const state = trocaState(
    { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }, { dano: 50 });
  const original = state.jogadores[1].ativo;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[1].ativo, original);
  assert.equal(original.dano, 50);
  assert.equal(state.pendente, null);
});
test('M5 trocarAtivoOponente com dano impresso: original toma, quem entra não', () => {
  // Opcional aceito, dono IA (Squawkabilly/Kyogre ex).
  let state = trocaState(
    { tipo: 'trocarAtivoOponente', opcional: true }, { dano: 20 });
  const original = state.jogadores[1].ativo;
  const novo = inst(basico);
  state.jogadores[1].banco = [novo];
  assert.equal(attack(state, 0, 0, { fila: [['sim']] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(original.dano, 20, 'dano no original');
  assert.equal(novo.dano, 0, 'quem entra ileso');

  // Não opcional, dono humano (Cranidos): dano já está no original
  // antes de o dono escolher quem entra no pendente.
  state = trocaState({ tipo: 'trocarAtivoOponente' }, { dano: 70 });
  const originalH = state.jogadores[1].ativo;
  const novoH = inst(basico);
  state.jogadores[1].banco = [novoH];
  state.jogadores[1].ia = false;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(originalH.dano, 70, 'dano aplicado antes da escolha da troca');
  assert.equal(state.pendente?.tipo, 'trocarAtivo');
  assert.equal(resolvePending(state, novoH.uid).ok, true);
  assert.equal(state.jogadores[1].ativo, novoH);
  assert.equal(novoH.dano, 0);
  assert.ok(state.jogadores[1].banco.includes(originalH));

  // Não opcional, dono humano, nocaute do original: só promoção,
  // sem pendente de troca duplicado.
  state = trocaState({ tipo: 'trocarAtivoOponente' }, { dano: 70 });
  state.cards['teste-alvo'].hp = 70;
  const novoK = inst(basico);
  const outroK = inst(basico);
  state.jogadores[1].banco = [novoK, outroK];
  state.jogadores[1].ia = false;
  const premiosK = state.jogadores[0].premios.length;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].premios.length, premiosK - 1);
  assert.equal(state.pendente?.tipo, 'promover',
    'sem trocarAtivo por cima da promoção');
  assert.equal(resolvePending(state, novoK.uid).ok, true);
  assert.equal(state.jogadores[1].ativo, novoK);
  assert.equal(novoK.dano, 0);
  assert.equal(state.pendente, null);
});
test('M5 Drag Off intacto: danoNovoAtivo continua em quem entra', () => {
  // Gust do atacante (Drag Off): 40 em quem entra, original ileso,
  // sem somar dano impresso.
  let state = trocaState(
    { tipo: 'trocarBancoOponente', danoNovoAtivo: 40 }, { dano: 30 });
  const original = state.jogadores[1].ativo;
  const novo = inst(basico);
  state.jogadores[1].banco = [novo];
  assert.equal(attack(state, 0, 0, { fila: [[novo.uid]] }).ok, true);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(novo.dano, 40);
  assert.equal(original.dano, 0);

  // Dono escolhe (Grimmsnarl): 160 em quem entra.
  state = trocaState({
    tipo: 'trocarAtivoOponenteBancoDanoPrincipal', danoNovoAtivo: 160,
  }, { dano: 0 });
  const originalG = state.jogadores[1].ativo;
  const novoG = inst(basico);
  state.jogadores[1].banco = [novoG];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(novoG.dano, 160);
  assert.equal(originalG.dano, 0);
});
test('M5 cartas reais: Bayleef, Squawkabilly e Cranidos', () => {
  // Bayleef me01-009 Push Down 50 (BancoDanoPrincipal).
  let state = batalha();
  sintetico(state, 'teste-alvo', {});
  state.jogadores[0].ativo = inst('me01-009', { energias: [
    { id: 'mee-001', tipo: 'Grass' }, { id: 'mee-001', tipo: 'Grass' }] });
  state.jogadores[0].banco = [];
  const original = inst('teste-alvo');
  const novo = inst(basico);
  state.jogadores[1].ativo = original;
  state.jogadores[1].banco = [novo];
  // Prévia: 50 no Ativo (original), nada no Banco.
  assert.deepEqual(preverDanoAtaque(state, 0, 0).ativo, { min: 50, max: 50 });
  assert.deepEqual(preverDanoAtaque(state, 0, 0).banco, []);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(original.dano, 50, 'Push Down no original');
  assert.equal(novo.dano, 0);
  assert.equal(state.jogadores[1].ativo, novo);

  // Squawkabilly sv10-160 Push Down 20 opcional aceito.
  state = batalha();
  sintetico(state, 'teste-alvo', {});
  state.jogadores[0].ativo = inst('sv10-160', { energias: [
    { id: 'mee-001', tipo: 'Grass' }] });
  state.jogadores[0].banco = [];
  const originalS = inst('teste-alvo');
  const novoS = inst(basico);
  state.jogadores[1].ativo = originalS;
  state.jogadores[1].banco = [novoS];
  assert.equal(attack(state, 0, 0, { fila: [['sim']] }).ok, true);
  assert.equal(originalS.dano, 20);
  assert.equal(novoS.dano, 0);
  assert.equal(state.jogadores[1].ativo, novoS);

  // Cranidos me05-044 Push Down 70 (trocarAtivoOponente direto).
  state = batalha();
  sintetico(state, 'teste-alvo', {});
  state.jogadores[0].ativo = inst('me05-044', { energias: [
    { id: 'mee-006', tipo: 'Fighting' }, { id: 'mee-006', tipo: 'Fighting' }] });
  state.jogadores[0].banco = [];
  const originalC = inst('teste-alvo');
  const novoC = inst(basico);
  state.jogadores[1].ativo = originalC;
  state.jogadores[1].banco = [novoC];
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(originalC.dano, 70);
  assert.equal(novoC.dano, 0);
  assert.equal(state.jogadores[1].ativo, novoC);
});
test('M5 combo trocarSiBanco + troca do oponente (Palkia/Iron Bundle)', () => {
  const state = batalha();
  sintetico(state, 'teste-combo', {
    attacks: [{ name: 'Interjet', cost: [], damage: 60, effect: 'x' }],
    acoesAtaque: [[{ tipo: 'trocarSiBanco' },
      { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }]],
  });
  sintetico(state, 'teste-alvo', {});
  campo(state, 'teste-combo', 'teste-alvo');
  const sub = inst(basico);
  state.jogadores[0].banco = [sub];
  const original = state.jogadores[1].ativo;
  const novo = inst(basico);
  const outro = inst(basico);
  state.jogadores[1].banco = [outro, novo];
  state.jogadores[1].ia = false;
  // Ordem das escolhas preservada: substituto próprio, depois
  // quem entra do lado do oponente (escolha do dono).
  assert.equal(attack(state, 0, 0,
    { fila: [[sub.uid], [novo.uid]] }).ok, true);
  assert.equal(state.jogadores[0].ativo, sub);
  assert.equal(state.jogadores[1].ativo, novo);
  assert.equal(original.dano, 60, 'dano no Defensor original');
  assert.equal(novo.dano, 0);
});
test('M5 opcional com nocaute: nem pergunta se quer trocar', () => {
  const state = trocaState(
    { tipo: 'trocarAtivoOponente', opcional: true }, { dano: 20 });
  state.cards['teste-alvo'].hp = 20;
  const novo = inst(basico);
  state.jogadores[1].banco = [novo];
  const premiosAntes = state.jogadores[0].premios.length;
  // Sem fila: se perguntasse sim/não, pediria escolha.
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadores[0].premios.length, premiosAntes - 1);
  assert.equal(state.jogadores[1].ativo, novo, 'promoção automática (IA)');
  assert.equal(novo.dano, 0);
  assert.equal(state.pendente, null);
});
