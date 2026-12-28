// Auditoria Condições Especiais + Pokémon Checkup (2026-12-28):
// 342 cartas mencionam condição no texto EN; famílias conferidas
// contra o texto e a regra (ordem Veneno>Queimado>Adormecido>
// Paralisado, KO só no fim do checkup, novo veneno/queimadura
// substitui o antigo, prevenção remove condição existente).
// Achados travados aqui:
//  C1 "remove/recover from A Special Condition" (Lumiose Galette,
//     Indeedee) removia TODAS, sem escolha.
//  C2 Prevenção só-de-ataque (Empoleon ex/Skeledirge/Cover Fossil)
//     bloqueava condição de Habilidade/Treinador/Ferramenta;
//     Hide 'n' Sneak (ataques+Habilidades) era a mesma passiva;
//     sem-alvo de Dangerous Laser/Dark Bell ignorava imunidade
//     de verdade (Garganacl ex) e contava prevenção de ataque.
//  C3 Gatilhos "Ativo move p/ o Banco no turno dele" (Magcargo
//     queima o novo Ativo, Dugtrio contadores, Clawitzer/Palafin)
//     só disparavam em recuo/trocarSiBanco — Switch e demais
//     trocas próprias não chamavam; Mismagius ex confundia na
//     promoção sem o antigo ir ao Banco (KO/mão).
//  C4 Florges sem Banco do oponente confundia o Ativo atual
//     (texto: só o novo Ativo, se trocar).
//  C5 Battle Cage ignorado pelos contadores de checkup
//     (Froslass/Tyranitar) e do Dugtrio no Banco.
//  C6 Imunidade ganhada não removia condição existente fora dos
//     caminhos diretos (Garganacl/Hoothoot/Slowpoke, energia/
//     ferramenta movida ou buscada por efeito); condição no
//     Banco não era limpa.
//  C7 Moeda de Confusão contava como moeda do ataque p/ Backtrack
//     Badge (prompt sem moeda do ataque; reflip rejogava a
//     Confusão) e a escolha/moeda de ataque copiado vinha antes
//     da moeda de Confusão.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, playBasic, useAbility, attack,
  endTurn, retreat, resolvePending, flipCoin, attachEnergy,
  treinadorSemAlvoGeral, evolve,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const geradorAuto = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');
const geradorManual = readFileSync(
  new URL('../tools/gerar-efeitos.mjs', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `c${seq++}`, id, dano: 0, pilha: [], energias: [],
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
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic' &&
    !(c.abilities || []).length && (c.hp || 0) >= 200).id;
const energia = (tipo) => ({
  id: Object.keys(cards).find((id) => cards[id].name === `${tipo} Energy`),
  tipo, quantidade: 1,
});
function sintetico(state, id, opts = {}) {
  state.cards[id] = {
    id, name: opts.name || id, category: 'Pokemon',
    types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
    hp: opts.hp || 300, weaknesses: [], resistances: [],
    abilities: opts.abilities || [],
    attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
    retreat: opts.retreat ?? 1, evolveFrom: opts.evolveFrom,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return [state.jogadores[0].ativo, state.jogadores[1].ativo];
}
// Força a sequência de moedas (true = cara) ajustando o rngState.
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

// ---------- Cobertura ----------
test('cobertura: textos de condição e passivas de checkup', () => {
  const re = /Poisoned|Burned|Asleep|Paralyzed|Confused|Special Condition/i;
  let n = 0;
  for (const c of Object.values(cards)) {
    const textos = [...(c.attacks || []).map((a) => a.effect || ''),
      ...(c.abilities || []).map((a) => a.effect || ''), c.effect || ''];
    if (textos.some((t) => re.test(t))) n++;
  }
  assert.equal(n, 342);
  // Hide 'n' Sneak (ataques+Habilidades) ≠ prevenção só-de-ataque.
  for (const id of ['me05-005', 'me05-006', 'me05-033', 'me05-034']) {
    assert.equal(effects[id].habilidades[0].passiva,
      'previneEfeitosAtaqueHabilidade', id);
  }
  assert.match(geradorManual, /previneEfeitosAtaqueHabilidade/);
  assert.match(geradorAuto, /previneEfeitosAtaqueHabilidade/);
  // Lumiose Galette: singular marcado no dado.
  assert.deepEqual(effects['me03-078'].treinador.acoes,
    [{ tipo: 'curarCondicaoAtivo', n: 20, uma: true }]);
});

// ---------- C1 ----------
test('C1 Lumiose Galette remove só 1 Condição, à escolha', () => {
  const state = batalha();
  const [ativo] = campo(state, basico, basico, {
    atk: { dano: 50, condicoes: { envenenado: true, queimado: true } },
  });
  state.jogadores[0].mao = ['me03-078'];
  const r = playTrainer(state, 0, 0, { fila: [['envenenado']] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ativo.dano, 30);
  assert.deepEqual(ativo.condicoes, { queimado: true });
});

test('C1 Indeedee recupera de só 1 Condição, à escolha', () => {
  const state = batalha();
  const [ativo] = campo(state, basico, basico, {
    atk: { dano: 50, condicoes: { envenenado: true, confuso: true } },
  });
  state.jogadores[0].mao = ['sv08-093'];
  const r = playBasic(state, 0, 0,
    { usarHabilidade: true, fila: [['confuso']] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ativo.dano, 20);
  assert.deepEqual(ativo.condicoes, { envenenado: true });
});

// ---------- C2 ----------
test('C2 habilidade queima Empoleon ex (prevenção é só de ataque)', () => {
  const state = batalha();
  const [volcanion, empoleon] = campo(state, 'sv09-031', 'me02-070');
  const r = useAbility(state, 0, volcanion.uid, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(empoleon.condicoes.queimado, true);
});

test('C2 habilidade NÃO queima Hide n Sneak; ataque também não', () => {
  const state = batalha();
  const [volcanion, shuppet] = campo(state, 'sv09-031', 'me05-033');
  assert.equal(useAbility(state, 0, volcanion.uid, 0, {}).ok, true);
  assert.deepEqual(shuppet.condicoes, {});
  // Ataque com condição contra Empoleon continua prevenido.
  const state2 = batalha();
  const [, empoleon] = campo(state2, 'me06-058', 'me02-070', {
    atk: { energias: [energia('Darkness')] },
  });
  assert.equal(attack(state2, 0, 0).ok, true);
  assert.deepEqual(empoleon.condicoes, {});
});

test('C2 Dark Bell confunde Empoleon ex; Dark próprio fica fora', () => {
  const state = batalha();
  sintetico(state, 'sint-dark', { types: ['Darkness'] });
  const [meu, empoleon] = campo(state, 'sint-dark', 'me02-070');
  state.jogadores[0].mao = ['me05-075'];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  assert.deepEqual(meu.condicoes, {});
  assert.equal(empoleon.condicoes.confuso, true);
});

test('C2 Dangerous Laser: entra em Hide n Sneak, sem alvo em Garganacl', () => {
  const state = batalha();
  const [, shuppet] = campo(state, basico, 'me05-033');
  state.jogadores[0].mao = ['sv06.5-058'];
  assert.equal(treinadorSemAlvoGeral(state, 0, effects['sv06.5-058']), false);
  assert.equal(playTrainer(state, 0, 0).ok, true);
  assert.deepEqual(shuppet.condicoes, { queimado: true, confuso: true });
  const state2 = batalha();
  campo(state2, basico, 'sv07-089');
  state2.jogadores[0].mao = ['sv06.5-058'];
  assert.equal(treinadorSemAlvoGeral(state2, 0, effects['sv06.5-058']), true);
  assert.equal(playTrainer(state2, 0, 0).ok, false);
});

test('C2 contra-condição de habilidade envenena Empoleon atacante', () => {
  const state = batalha();
  sintetico(state, 'sint-emp', {
    eff: { habilidades: [{ tipo: 'passiva', passiva: 'previneEfeitos', acoes: [] }] },
  });
  const [atacante] = campo(state, 'sint-emp', 'me04-052');
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(atacante.condicoes.envenenado, true);
});

// ---------- C3 ----------
test('C3 Switch contra Magcargo: novo Ativo fica Queimado', () => {
  const state = batalha();
  const [,] = campo(state, basico, basico);
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  state.jogadores[1].banco = [inst('sv05-029')];
  state.jogadores[0].mao = ['me01-130'];
  const r = playTrainer(state, 0, 0, { fila: [[reserva.uid]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(state.jogadores[0].ativo, reserva);
  assert.equal(reserva.condicoes.queimado, true);
});

test('C3 Switch contra Dugtrio: quem foi ao Banco toma 2 contadores', () => {
  const state = batalha();
  const [antigo] = campo(state, basico, basico);
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  state.jogadores[1].banco = [inst('me02.5-101')];
  state.jogadores[0].mao = ['me01-130'];
  assert.equal(playTrainer(state, 0, 0, { fila: [[reserva.uid]] }).ok, true);
  assert.equal(antigo.dano, 20);
});

test('C3 Mismagius ex não confunde promoção sem ir ao Banco', () => {
  const state = batalha();
  sintetico(state, 'sint-volta', {
    eff: { ataques: { 0: { acoes: [{ tipo: 'voltarParaMao' }] } } },
  });
  campo(state, 'sint-volta', 'me02-036');
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(state.pendente?.tipo, 'promover');
  assert.equal(resolvePending(state, reserva.uid).ok, true);
  assert.deepEqual(reserva.condicoes, {});
});

test('C3 Switch com Clawitzer dispara a habilidade ao ir ao Banco', () => {
  const state = batalha();
  campo(state, 'me01-038', basico);
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  state.jogadores[0].mao = ['me01-130'];
  assert.equal(playTrainer(state, 0, 0, { fila: [[reserva.uid]] }).ok, true);
  assert.equal(state.pendente?.tipo, 'gatilhoHabilidade');
});

// ---------- C4 ----------
test('C4 Florges sem Banco do oponente não confunde o Ativo atual', () => {
  const state = batalha();
  const [, alvo] = campo(state, basico, basico);
  const florges = inst('sv06-088');
  state.jogadores[0].banco = [florges];
  forcarMoedas(state, [true]);
  assert.equal(useAbility(state, 0, florges.uid, 0, {}).ok, true);
  assert.deepEqual(alvo.condicoes, {});
});

// ---------- C5 ----------
test('C5 Battle Cage previne contador da Froslass no Banco', () => {
  const state = batalha();
  sintetico(state, 'sint-hab', { abilities: [{ name: 'X', effect: '' }] });
  campo(state, basico, basico);
  const banco = inst('sint-hab');
  state.jogadores[0].banco = [banco];
  state.jogadores[1].banco = [inst('sv06-053')];
  state.estadio = 'me02-085';
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(banco.dano, 0);
});

test('C5 Battle Cage previne Sand Stream no Banco, não no Ativo', () => {
  const state = batalha();
  const [ativo] = campo(state, basico, 'sv10-096');
  const banco = inst(basico);
  state.jogadores[0].banco = [banco];
  state.estadio = 'me02-085';
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(banco.dano, 0);
  assert.equal(ativo.dano, 20);
});

// ---------- C6 ----------
test('C6 Transformation Tome p/ Hoothoot remove o Adormecido', () => {
  const state = batalha();
  const [ativo] = campo(state, basico, basico, {
    atk: { condicoes: { adormecido: true, envenenado: true } },
  });
  state.jogadores[0].descarte = ['sv08.5-077'];
  state.jogadores[0].mao = ['me04-083', 'me04-083'];
  const r = playTrainer(state, 0, 0, { fila: [[0], [ativo.uid]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ativo.id, 'sv08.5-077');
  assert.deepEqual(ativo.condicoes, { envenenado: true });
});

test('C6 Garganacl ex envenenado: imunidade limpa antes do checkup', () => {
  const state = batalha();
  const [ativo] = campo(state, 'sv07-089', basico, {
    atk: { condicoes: { envenenado: true }, venenoContadores: 3 },
  });
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(ativo.dano, 0);
  assert.deepEqual(ativo.condicoes, {});
});

test('C6 condição no Banco é limpa (Banco é imune)', () => {
  const state = batalha();
  campo(state, basico, basico);
  const banco = inst(basico, { condicoes: { envenenado: true } });
  state.jogadores[0].banco = [banco];
  assert.equal(endTurn(state, 0).ok, true);
  assert.deepEqual(banco.condicoes, {});
  assert.equal(banco.dano, 0);
});

// ---------- C7 ----------
test('C7 Backtrack Badge não oferece reflip da moeda de Confusão', () => {
  const state = batalha();
  sintetico(state, 'sint-incolor', { types: ['Colorless'] });
  const [, defensor] = campo(state, 'sint-incolor', basico, {
    atk: { condicoes: { confuso: true }, ferramenta: 'me05-074' },
  });
  forcarMoedas(state, [true]);
  const r = attack(state, 0, 0);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(defensor.dano, 40);
});

test('C7 reflip do Badge não rejoga a Confusão já passada', () => {
  const state = batalha();
  sintetico(state, 'sint-incolor2', {
    types: ['Colorless'],
    eff: { ataques: { 0: { acoes: [{ tipo: 'moedaCondicao', condicao: 'paralisado' }] } } },
  });
  const [atacante, defensor] = campo(state, 'sint-incolor2', basico, {
    atk: { condicoes: { confuso: true }, ferramenta: 'me05-074' },
  });
  // Confusão cara, moeda do ataque coroa, próxima cara.
  forcarMoedas(state, [true, false, true]);
  const r1 = attack(state, 0, 0);
  assert.equal(r1.precisaEscolha?.tipo, 'revirarMoedas', JSON.stringify(r1));
  const r2 = attack(state, 0, 0, { reflip: 'revirar', avancarMoedas: r1.precisaEscolha.moedas });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(atacante.dano, 0);
  assert.equal(defensor.condicoes.paralisado, true);
});

test('C7 Skill Thief confuso: moeda de Confusão antes da escolha', () => {
  const state = batalha();
  const [atacante] = campo(state, 'me05-054', basico, {
    atk: {
      condicoes: { confuso: true },
      energias: [energia('Colorless'), energia('Colorless')],
    },
  });
  state.jogadores[0].mao = [];
  forcarMoedas(state, [false]);
  const r = attack(state, 0, 0);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(atacante.dano, 30);
  assert.equal(state.jogadorAtual, 1);
});

// ---------- Verificado sem bug ----------
test('V checkup: veneno forte, extras de Pecharunt/Magmortar/Perilous', () => {
  // Pecharunt ativo: veneno 1 + 5 extras.
  let state = batalha();
  let [, alvo] = campo(state, basico, 'svp-129', {
    atk: { condicoes: { envenenado: true } },
  });
  let meu = state.jogadores[0].ativo;
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(meu.dano, 60);
  // Magmortar no Banco do oponente: queimadura 2 + 3 extras.
  state = batalha();
  campo(state, basico, basico, { atk: { condicoes: { queimado: true } } });
  meu = state.jogadores[0].ativo;
  state.jogadores[1].banco = [inst('sv09-021')];
  forcarMoedas(state, [false]);
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(meu.dano, 50);
  assert.equal(meu.condicoes.queimado, true);
  // Perilous Jungle: não-{D} envenenado +2; {D} não.
  state = batalha();
  sintetico(state, 'sint-dark2', { types: ['Darkness'] });
  campo(state, 'sint-dark2', basico, {
    atk: { condicoes: { envenenado: true } },
    def: { condicoes: { envenenado: true } },
  });
  state.estadio = 'sv05-156';
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 10);
  assert.equal(state.jogadores[1].ativo.dano, 30);
});

test('V reenvenenar substitui os contadores (8 -> 1)', () => {
  const state = batalha();
  const [, alvo] = campo(state, 'me06-058', basico, {
    atk: { energias: [energia('Darkness')] },
    def: { condicoes: { envenenado: true }, venenoContadores: 8 },
  });
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(alvo.venenoContadores, 1);
});

test('V Paralisado sai só no checkup após o turno do dono', () => {
  const state = batalha();
  const [meu, dele] = campo(state, basico, basico, {
    atk: { condicoes: { paralisado: true } },
    def: { condicoes: { paralisado: true } },
  });
  assert.equal(endTurn(state, 0).ok, true);
  assert.deepEqual(meu.condicoes, {});
  assert.equal(dele.condicoes.paralisado, true);
});

test('V Adormecido/Paralisado não ataca nem recua; Confuso recua', () => {
  for (const condicao of ['adormecido', 'paralisado']) {
    const state = batalha();
    campo(state, basico, basico, { atk: { condicoes: { [condicao]: true } } });
    const reserva = inst(basico);
    state.jogadores[0].banco = [reserva];
    assert.equal(attack(state, 0, 0).ok, false, condicao);
    assert.equal(retreat(state, 0, reserva.uid).ok, false, condicao);
  }
  const state = batalha();
  const [ativo] = campo(state, basico, basico, {
    atk: { condicoes: { confuso: true, envenenado: true } },
  });
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  assert.equal(retreat(state, 0, reserva.uid).ok, true);
  assert.deepEqual(ativo.condicoes, {});
});

test('V evoluir limpa condições; Dizzying Valley mantém Confuso', () => {
  const state = batalha();
  sintetico(state, 'sint-base', { name: 'SintBase' });
  sintetico(state, 'sint-evo', {
    name: 'SintEvo', stage: 'Stage1', evolveFrom: 'SintBase',
  });
  const [ativo] = campo(state, 'sint-base', basico, {
    atk: { condicoes: { confuso: true, envenenado: true } },
  });
  state.estadio = 'me02-088';
  state.jogadores[0].mao = ['sint-evo'];
  const r = evolve(state, 0, 0, ativo.uid, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(ativo.condicoes, { confuso: true });
});

test('V Lanturn confunde com 8 contadores; coroa = 80 em si', () => {
  const state = batalha();
  sintetico(state, 'sint-alvo', {});
  campo(state, 'sv07-049', 'sint-alvo', {
    atk: { energias: [energia('Colorless'), energia('Colorless')] },
  });
  assert.equal(attack(state, 0, 0).ok, true);
  const alvo = state.jogadores[1].ativo;
  assert.equal(alvo.confusoContadores, 8);
  // Turno do defensor confuso: coroa = 80 nele, ataque falha.
  forcarMoedas(state, [false]);
  const danoAntes = state.jogadores[0].ativo.dano;
  assert.equal(attack(state, 1, 0).ok, true);
  assert.equal(alvo.dano, 80);
  assert.equal(state.jogadores[0].ativo.dano, danoAntes);
});

test('V Bubbly Water Energy e Festival Grounds curam ao ganhar', () => {
  let state = batalha();
  sintetico(state, 'sint-agua', { types: ['Water'] });
  let [ativo] = campo(state, 'sint-agua', basico, {
    atk: { condicoes: { envenenado: true } },
  });
  state.jogadores[0].mao = ['me04-084'];
  assert.equal(attachEnergy(state, 0, 0, ativo.uid).ok, true);
  assert.deepEqual(ativo.condicoes, {});
  state = batalha();
  [ativo] = campo(state, basico, basico, {
    atk: { condicoes: { envenenado: true }, energias: [energia('Fire')] },
  });
  state.jogadores[0].mao = ['sv06-149'];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  assert.deepEqual(ativo.condicoes, {});
});

test('V contra-condição vale mesmo com o defensor nocauteado', () => {
  const state = batalha();
  sintetico(state, 'sint-atacante', {});
  const [atacante] = campo(state, 'sint-atacante', 'me04-052', {
    def: { dano: 80 },
  });
  const premiosAntes = state.jogadores[0].premios.length;
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(atacante.condicoes.envenenado, true);
  assert.equal(state.jogadores[0].premios.length, premiosAntes - 1);
});

test('V Good Sleep: continua dormindo e cura tudo no checkup', () => {
  const state = batalha();
  const [snorlax] = campo(state, '30th-119', basico, {
    atk: { dano: 150, condicoes: { adormecido: true, envenenado: true } },
  });
  forcarMoedas(state, [false]);
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(snorlax.dano, 0);
  assert.equal(snorlax.condicoes.adormecido, true);
  assert.equal(state.jogadores[0].ativo, snorlax);
});

test('V KO no checkup rende Prêmio e promoção', () => {
  const state = batalha();
  sintetico(state, 'sint-fraco', { hp: 60 });
  campo(state, 'sint-fraco', basico, {
    atk: { dano: 50, condicoes: { envenenado: true } },
  });
  const reserva = inst(basico);
  state.jogadores[0].banco = [reserva];
  const premiosAntes = state.jogadores[1].premios.length;
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.jogadores[1].premios.length, premiosAntes - 1);
  assert.equal(state.pendente?.tipo, 'promover');
});
