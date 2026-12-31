// v0.14.3 — Adormecido no checkup + auditoria de TODOS os status.
// Bug do Guinsilva: a moeda do Adormecido era jogada com flipCoin
// direto, sem logMoedaCara/Coroa no registro — a moeda nunca girava
// na tela (a animação nasce do registro) e na coroa nada era
// registrado. A passiva do Snorlax 30th-119 ainda jogava uma
// segunda moeda escondida. Agora: uma moeda, visível, cara acorda,
// coroa continua dormindo (e cura tudo se tiver a passiva).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, setupChooseActive, startBattle, endTurn, attack,
  retreat, evolve, resolvePending, flipCoin, hpMax,
} from '../jogo/js/core/battle.js';
import { rotacaoCondicao } from '../jogo/js/core/coin.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// Cenário sintético mínimo: B1/B2 básicos com ataque Incolor 30,
// B1E evolução do B1, E1 Energia. Efeitos por teste via parâmetro.
function cenario(effects = {}, seed = 7) {
  const cartas = {
    b1: { id: 'b1', name: 'B1', category: 'Pokemon', stage: 'Basic', hp: 100,
      types: ['Grass'], retreat: 1,
      attacks: [{ name: 'Bater', cost: ['Colorless'], damage: 30 }] },
    b2: { id: 'b2', name: 'B2', category: 'Pokemon', stage: 'Basic', hp: 90,
      types: ['Fire'], retreat: 1,
      attacks: [{ name: 'Bater', cost: ['Colorless'], damage: 30 }] },
    b1e: { id: 'b1e', name: 'B1E', category: 'Pokemon', stage: 'Stage 1',
      evolveFrom: 'B1', hp: 140, types: ['Grass'], retreat: 1,
      attacks: [{ name: 'Bater', cost: ['Colorless'], damage: 50 }] },
    e1: { id: 'e1', name: 'E1', category: 'Energy', types: ['Grass'] },
  };
  const deck = [...Array(4).fill('b1'), ...Array(4).fill('b2'),
    ...Array(52).fill('e1')];
  const state = createBattle({
    deckA: deck, deckB: deck, cards: cartas, effects, seed,
    nomes: ['Eu', 'IA'],
  });
  const idx = state.jogadores[0].mao.findIndex((id) => id === 'b1' || id === 'b2');
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.log = [];
  state.eventosAnimacao = [];
  for (const p of state.jogadores) {
    p.ativo.condicoes = {};
    p.ativo.dano = 0;
    p.ativo.energias = [{ id: 'e1', tipo: 'Grass' }];
  }
  return state;
}
function moedaForcada(state, cara) {
  for (let k = 1; k < 10000; k++) {
    if (flipCoin({ rngState: k }) === cara) { state.rngState = k; return; }
  }
  throw new Error('sem seed p/ moeda');
}
const chaves = (state) => state.log.map((e) => e.chave);

test('adormecido: moeda visível no checkup, cara acorda e coroa continua', () => {
  for (const dono of [0, 1]) {
    for (const cara of [true, false]) {
      const state = cenario();
      const ativo = state.jogadores[dono].ativo;
      ativo.condicoes = { adormecido: true };
      assert.equal(rotacaoCondicao(ativo.condicoes), -90);
      moedaForcada(state, cara);
      assert.equal(endTurn(state, 0).ok, true);
      // A moeda entra no registro (é isso que faz girar na tela).
      assert.ok(chaves(state).includes(cara ? 'logMoedaCara' : 'logMoedaCoroa'),
        `dono ${dono} cara ${cara}: ${chaves(state)}`);
      assert.equal(Boolean(ativo.condicoes.adormecido), !cara);
      assert.equal(chaves(state).includes('logAcordou'), cara);
      assert.equal(chaves(state).includes('logContinuaAdormecido'), !cara);
      assert.equal(rotacaoCondicao(ativo.condicoes), cara ? 0 : -90);
    }
  }
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].logContinuaAdormecido?.includes('{carta}'), lingua);
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
  }
});

test('adormecido com passiva de curar tudo: uma moeda só, sem segunda escondida', () => {
  const effects = { b1: { habilidades: [{ tipo: 'passiva',
    passiva: 'dormindoCheckupCuraTudo', acoes: [] }] } };
  for (const cara of [true, false]) {
    const state = cenario(effects);
    const ativo = state.jogadores[0].ativo;
    ativo.id = 'b1';
    ativo.dano = 50;
    ativo.condicoes = { adormecido: true };
    moedaForcada(state, cara);
    assert.equal(endTurn(state, 0).ok, true);
    const moedas = chaves(state)
      .filter((c) => c === 'logMoedaCara' || c === 'logMoedaCoroa');
    assert.equal(moedas.length, 1, `cara ${cara}`);
    if (cara) { // acordou: não cura
      assert.equal(ativo.condicoes.adormecido, undefined);
      assert.equal(ativo.dano, 50);
    } else { // continuou dormindo: cura tudo
      assert.equal(ativo.condicoes.adormecido, true);
      assert.equal(ativo.dano, 0);
    }
  }
});

test('checkup dos demais: veneno, queimado, paralisado e confuso', () => {
  // Envenenado: 1 contador por checkup, continua envenenado.
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { envenenado: true };
    ativo.venenoContadores = 1;
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.dano, 10);
    assert.equal(ativo.condicoes.envenenado, true);
    assert.ok(chaves(state).includes('logVeneno'));
  }
  // Queimado: 2 contadores sempre, moeda visível, cara recupera.
  for (const cara of [true, false]) {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { queimado: true };
    ativo.queimadoContadores = 2;
    moedaForcada(state, cara);
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.dano, 20);
    assert.ok(chaves(state).includes(cara ? 'logMoedaCara' : 'logMoedaCoroa'));
    assert.equal(Boolean(ativo.condicoes.queimado), !cara);
  }
  // Paralisado: fica no fim do turno do oponente, sai no fim do
  // turno do dono.
  {
    const state = cenario();
    const ativo = state.jogadores[1].ativo;
    ativo.condicoes = { paralisado: true };
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.condicoes.paralisado, true);
    assert.equal(rotacaoCondicao(ativo.condicoes), 90);
    state.jogadorAtual = 1;
    assert.equal(endTurn(state, 1).ok, true);
    assert.equal(ativo.condicoes.paralisado, undefined);
    assert.equal(rotacaoCondicao(ativo.condicoes), 0);
  }
  // Confuso: checkup não remove.
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { confuso: true };
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.condicoes.confuso, true);
    assert.equal(rotacaoCondicao(ativo.condicoes), 180);
  }
});

test('ordem oficial do checkup: veneno, queimado, adormecido, paralisado', () => {
  const state = cenario();
  const ativo = state.jogadores[0].ativo;
  ativo.condicoes = { envenenado: true, queimado: true, adormecido: true };
  ativo.venenoContadores = 1;
  ativo.queimadoContadores = 2;
  // Seed em que as duas moedas (queimado e adormecido) dão cara.
  for (let k = 1; k < 10000; k++) {
    const probe = { rngState: k };
    if (flipCoin(probe) && flipCoin(probe)) { state.rngState = k; break; }
  }
  assert.equal(endTurn(state, 0).ok, true);
  const log = chaves(state);
  const ordem = ['logVeneno', 'logQueimadura', 'logRecuperouQueimadura',
    'logAcordou'].map((c) => log.indexOf(c));
  assert.ok(ordem.every((n) => n >= 0), log.join(','));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem);
  assert.equal(ativo.dano, 30); // 10 veneno + 20 queimado
});

test('nocaute por condição no checkup: prêmio e promoção', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  // Banco p/ promover (instância mínima no formato do motor).
  p.banco = [{ ...p.ativo, uid: 'banco-teste', condicoes: {}, dano: 0,
    energias: [] }];
  p.ativo.condicoes = { envenenado: true };
  p.ativo.venenoContadores = 1;
  p.ativo.dano = hpMax(state, p.ativo) - 10;
  const premiosAntes = opp.premios.length;
  const maoAntes = opp.mao.length;
  assert.equal(endTurn(state, 0).ok, true);
  assert.ok(chaves(state).includes('logNocaute'), chaves(state).join(','));
  assert.ok(chaves(state).includes('logPremio'));
  assert.equal(opp.premios.length, premiosAntes - 1);
  assert.equal(opp.mao.length, maoAntes + 1);
  assert.equal(state.pendente?.tipo, 'promover');
  assert.equal(resolvePending(state, 'banco-teste').ok, true);
  assert.equal(p.ativo.uid, 'banco-teste');
});

test('aplicar: registro, substituição entre dormindo/paralisado/confuso e coexistência', () => {
  const effects = { b1: { ataques: { 0: { acoes: [
    { tipo: 'condicoesOponente', condicoes: ['adormecido'] }] } } } };
  const state = cenario(effects);
  state.jogadores[0].ativo.id = 'b1';
  const alvo = state.jogadores[1].ativo;
  alvo.condicoes = { envenenado: true, queimado: true, confuso: true };
  // O ataque encerra o turno e o checkup joga as moedas do Queimado
  // e do Adormecido: coroa nas duas p/ os status continuarem lá.
  for (let k = 1; k < 10000; k++) {
    const probe = { rngState: k };
    if (!flipCoin(probe) && !flipCoin(probe)) { state.rngState = k; break; }
  }
  assert.equal(attack(state, 0, 0).ok, true);
  // Adormecido substitui o Confuso; Envenenado/Queimado coexistem.
  assert.deepEqual(Object.keys(alvo.condicoes).sort(),
    ['adormecido', 'envenenado', 'queimado']);
  assert.ok(state.log.some((e) => e.chave === 'logCondicao' &&
    e.params.condicao === 'adormecido'));
});

test('imunidade: condição não entra e o registro explica', () => {
  const effects = {
    b1: { ataques: { 0: { acoes: [
      { tipo: 'condicoesOponente', condicoes: ['envenenado'] }] } } },
    b2: { habilidades: [{ tipo: 'passiva', passiva: 'imuneCondicoes',
      acoes: [] }] },
  };
  const state = cenario(effects);
  state.jogadores[0].ativo.id = 'b1';
  const alvo = state.jogadores[1].ativo;
  alvo.id = 'b2';
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(alvo.condicoes.envenenado, undefined);
  assert.ok(state.log.some((e) => e.chave === 'logCondicaoPrevenida' &&
    e.params.condicao === 'envenenado'));
});

test('bloqueios: dormindo/paralisado não atacam nem recuam; confuso joga moeda', () => {
  for (const condicao of ['adormecido', 'paralisado']) {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { [condicao]: true };
    state.jogadores[0].banco = [{ ...ativo, uid: 'banco-teste',
      condicoes: {}, energias: [] }];
    assert.equal(attack(state, 0, 0).ok, false, condicao);
    assert.equal(retreat(state, 0, 'banco-teste').ok, false, condicao);
  }
  // Confuso coroa: 30 em si, ataque falha, moeda no registro.
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { confuso: true };
    ativo.confusoContadores = 3;
    moedaForcada(state, false);
    assert.equal(attack(state, 0, 0).ok, true);
    assert.equal(ativo.dano, 30);
    assert.equal(state.jogadores[1].ativo.dano, 0);
    assert.ok(chaves(state).includes('logMoedaCoroa'));
    assert.ok(chaves(state).includes('logConfusao'));
  }
  // Confuso cara: ataca normal.
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { confuso: true };
    moedaForcada(state, true);
    assert.equal(attack(state, 0, 0).ok, true);
    assert.equal(state.jogadores[1].ativo.dano, 30);
    assert.ok(chaves(state).includes('logMoedaCara'));
  }
});

test('sair ao evoluir e ao recuar: todas as condições somem', () => {
  const todas = { envenenado: true, queimado: true, adormecido: true };
  // Evoluir.
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.id = 'b1';
    ativo.entrouTurno = 0;
    ativo.condicoes = { ...todas };
    state.jogadores[0].mao = ['b1e'];
    assert.equal(evolve(state, 0, 0, ativo.uid, {}).ok, true);
    assert.deepEqual(ativo.condicoes, {});
  }
  // Recuar (envenenado/queimado/confuso não bloqueiam o recuo).
  {
    const state = cenario();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { envenenado: true, queimado: true, confuso: true };
    state.jogadores[0].banco = [{ ...ativo, uid: 'banco-teste',
      condicoes: {}, energias: [] }];
    assert.equal(retreat(state, 0, 'banco-teste').ok, true);
    assert.deepEqual(ativo.condicoes, {});
    assert.equal(rotacaoCondicao(ativo.condicoes), 0);
  }
});

test('visual: selos e marcadores de cada status existem na interface', () => {
  // Envenenado/Queimado: marcador físico; os outros três: selo +
  // rotação da carta.
  for (const classe of ['cond-adormecido', 'cond-paralisado',
    'cond-confuso', 'marcador-veneno', 'marcador-queimadura']) {
    assert.ok(mainJs.includes(classe), classe);
  }
  assert.equal(rotacaoCondicao({ adormecido: true }), -90);
  assert.equal(rotacaoCondicao({ paralisado: true }), 90);
  assert.equal(rotacaoCondicao({ confuso: true }), 180);
  assert.equal(rotacaoCondicao({ envenenado: true, queimado: true }), 0);
});

test('arrastar Apoiador/Item/Estádio: só valida acima da mão, abaixo cancela', () => {
  // Extrai a função pura real do main.js e executa.
  const inicio = mainJs.indexOf('function soltarCampoValido(');
  assert.ok(inicio >= 0);
  const fim = mainJs.indexOf('\n}', inicio) + 2;
  const soltarCampoValido = new Function(
    `${mainJs.slice(inicio, fim)}\nreturn soltarCampoValido;`)();
  const topoMao = 600;
  assert.equal(soltarCampoValido(599, topoMao), true); // acima: joga
  assert.equal(soltarCampoValido(600, topoMao), false); // na mão: cancela
  assert.equal(soltarCampoValido(720, topoMao), false); // abaixo: cancela
  // O limiar vale p/ a zona campo (Apoiador, Item e Estádio usam a
  // mesma zona em alvosValidos) e o destaque usa a mesma regra.
  assert.ok(mainJs.includes("el.dataset.zona === 'campo'"));
  assert.ok(mainJs.includes('soltarCampoValido(ev.clientY, topoMao)'));
  assert.ok(mainJs.includes("vazio.zonas.add('campo')"));
});
