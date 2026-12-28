// IA do adversário: gust/dano extra/refresh só quando mudam o turno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, danoEstimadoContraAlvo,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const decks = ler('../jogo/data/decks-iniciais.json');
const BOSS = 'me01-114';
const BLACK_BELT = 'sv09-143';
const CARMINE = 'sv06-145';
const GRAMA = 'mee-001';
const ULTRA = 'me01-131';
const AREA_ZERO = 'sv07-131';
const JAMMING = 'sv06-153';
const FOGO = 'mee-002';
const ELETRICA = 'mee-004';
const BRAVE_BANGLE = 'me05-104';
const ORICORIO = 'me02-018';
const BELLIBOLT = 'me02.5-070';
const EMBOAR = 'sv10.5w-013';

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `ia-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
function cenario({ mao = [], bancoOpp = [], ativoOppDano = 0, banco = [] } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects: efeitos, markers: marcadores, seed: 11,
    nomes: ['IA', 'B'], iaA: true, iaB: true,
  });
  setupChooseActive(state, 0, state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id)));
  assert.equal(startBattle(state).ok, true);
  state.cards = { ...cards };
  state.effects = { ...efeitos };
  const sintetico = (id, hp, danoAtaque = 100, extra = {}) => {
    state.cards[id] = {
      id, name: id, category: 'Pokemon', types: ['Grass'],
      stage: 'Basic', hp, weaknesses: [], resistances: [],
      abilities: [], retreat: 1,
      attacks: [{ name: 'Hit', cost: ['Grass'], damage: danoAtaque }],
      ...extra,
    };
  };
  sintetico('atk', 300, 100);
  sintetico('tanque', 300, 100);
  sintetico('fraco', 90, 10);
  sintetico('exAlvo', 130, 10, { suffix: 'ex' });
  const [a, b] = state.jogadores;
  a.ativo = inst('atk', { energias: [{ id: GRAMA, tipo: 'Grass' }] });
  a.banco = banco;
  a.mao = mao;
  a.deck = Array(20).fill(GRAMA);
  b.ativo = inst('tanque', { dano: ativoOppDano });
  b.banco = bancoOpp;
  b.mao = [];
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.pendente = null;
  for (const p of state.jogadores) {
    p.turnosJogados = 3;
    p.apoiadorUsado = false;
    p.energiaAnexada = false;
    p.recuoUsado = false;
    p.descarte = [];
  }
  return state;
}

test('Boss: puxa o nocaute do Banco em vez de bater no tanque', () => {
  const fraco = inst('fraco');
  const state = cenario({ mao: [BOSS], bancoOpp: [fraco] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.ok(!state.jogadores[0].mao.includes(BOSS), 'usou o Boss');
  assert.equal(state.jogadores[0].premios.length, 5, 'pegou o Prêmio');
});

test('Boss: sem nocaute alcançável, guarda o Apoiador', () => {
  const tanqueBanco = inst('tanque');
  const state = cenario({ mao: [BOSS], bancoOpp: [tanqueBanco] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.ok(state.jogadores[0].mao.includes(BOSS), 'Boss ficou na mão');
  assert.equal(state.jogadores[1].ativo.dano, 100, 'bateu no Ativo');
});

test('Black Belt: só quando o bônus cruza o nocaute em ex', () => {
  const semCruzar = cenario({ mao: [BLACK_BELT] });
  semCruzar.jogadores[1].ativo = inst('exAlvo'); // 130 HP, bate 100+40
  aiTakeTurn(semCruzar, 0, { dificuldade: 'dificil' });
  assert.equal(semCruzar.jogadores[0].premios.length, 4,
    'usou e nocauteou o ex (2 Prêmios)');

  const jaNocauteia = cenario({ mao: [BLACK_BELT], ativoOppDano: 250 });
  jaNocauteia.jogadores[1].ativo = inst('exAlvo', { dano: 50 });
  aiTakeTurn(jaNocauteia, 0, { dificuldade: 'dificil' });
  assert.ok(jaNocauteia.jogadores[0].mao.includes(BLACK_BELT),
    'já nocauteava: guardou o Black Belt');
});

test('Carmine: mão grande com outro Apoiador não se joga fora', () => {
  const state = cenario({
    mao: [CARMINE, BOSS, GRAMA, GRAMA, GRAMA, GRAMA, GRAMA],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.ok(state.jogadores[0].mao.includes(CARMINE),
    'Carmine ficou na mão');
  assert.ok(state.jogadores[0].mao.includes(BOSS), 'Boss preservado');
});

test('Carmine: mão pequena compra cartas novas', () => {
  const state = cenario({ mao: [CARMINE] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.ok(!state.jogadores[0].mao.includes(CARMINE), 'usou a Carmine');
  assert.ok(state.jogadores[0].mao.length >= 4, 'comprou');
});

test('Dusclops: não se nocauteia por dano inútil', () => {
  const dusclops = inst('sv06.5-019');
  const state = cenario({ banco: [dusclops] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.ok(state.jogadores[0].banco.includes(dusclops),
    'Dusclops continua no banco');
  assert.equal(state.jogadores[1].premios.length, 6,
    'oponente não pegou Prêmio de graça');
});

test('Prime Catcher: entra quem nocauteia o alvo do gust', () => {
  const fracoBanco = inst('fraco');
  const state = cenario({
    mao: ['sv05-157'], banco: [fracoBanco, inst('atk', {
      energias: [{ id: GRAMA, tipo: 'Grass' }],
    })],
    bancoOpp: [inst('fraco')],
  });
  // Ativo atual sem Energia: quem entra é o segundo do banco.
  state.jogadores[0].ativo.energias = [];
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].premios.length, 5,
    'nocauteou o alvo puxado');
});

test('Energia escala dano além do custo p/ cruzar o nocaute', () => {
  const state = cenario({ mao: [GRAMA], ativoOppDano: 150 });
  state.effects.atk = { ataques: { 0: { acoes: [
    { tipo: 'danoExtraPor', fonte: 'energiaSi', n: 50 },
  ] } } };
  // Ativo bate 100+50=150; tanque a 150 restantes: +1 Energia = 200.
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].premios.length, 5,
    'anexou a Energia extra e nocauteou');
});

test('promoção: fodder de 1 Prêmio antes do ex condenado', () => {
  const celebi = inst('fraco'); // 90 HP, 1 Prêmio
  const ex = inst('exAlvo', { dano: 80 }); // 50 restantes, 2 Prêmios
  const state = cenario({ banco: [ex, celebi] });
  state.jogadores[0].ativo = null;
  state.pendente = { tipo: 'promover', jogador: 0 };
  aiResolvePending(state);
  assert.equal(state.jogadores[0].ativo.uid, celebi.uid,
    'promoveu o de 1 Prêmio');
});

// --- Auditoria IA 08 (relatório 08-ia-adversario): achados 1-4 ---

test('IA 08/1: não ataca imunidade p/ sempre; recua p/ quem fere', () => {
  const reserva = inst('atk', { energias: [{ id: GRAMA, tipo: 'Grass' }] });
  const state = cenario({ banco: [reserva] });
  state.cards.megaGigante = {
    id: 'megaGigante', name: 'Mega Gigante ex', category: 'Pokemon',
    types: ['Grass'], stage: 'Basic', hp: 340, suffix: 'ex',
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 200 }],
  };
  state.jogadores[0].ativo = inst('megaGigante', {
    energias: [{ id: GRAMA, tipo: 'Grass' }],
  });
  state.jogadores[1].ativo = inst('sv10-012'); // Crustle: imune a ex
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.id, 'atk',
    'recuo p/ o reserva sem Caixa de Regras');
  assert.equal(state.jogadores[1].ativo.dano, 100,
    'dano de verdade no Crustle, não 0 repetido');
});

test('IA 08/1: estimativa contra alvo aplica prevenção/redução/Sturdy', () => {
  const state = cenario({});
  const [a, b] = state.jogadores;
  const bruto = 200;
  b.ativo = inst('tanque', {
    efeitos: [{ tipo: 'previneDanoEfeitos', expiraContagem: 999 }],
  });
  assert.equal(danoEstimadoContraAlvo(state, 0, a.ativo, 0,
    b.ativo, 1, bruto), 0, 'prevenção temporária zera');
  b.ativo = inst('tanque', {
    efeitos: [{ tipo: 'reduzDano', n: 30, expiraContagem: 999 }],
  });
  assert.equal(danoEstimadoContraAlvo(state, 0, a.ativo, 0,
    b.ativo, 1, bruto), 170, 'redução desconta');
  state.cards.sturdy = {
    id: 'sturdy', name: 'sturdy', category: 'Pokemon',
    types: ['Grass'], stage: 'Basic', hp: 100,
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 10 }],
  };
  state.effects.sturdy = {
    habilidades: [{ passiva: 'sobreviveHpCheio' }],
  };
  b.ativo = inst('sturdy');
  assert.equal(danoEstimadoContraAlvo(state, 0, a.ativo, 0,
    b.ativo, 1, bruto), 90, 'sobreviveHpCheio não conta nocaute');
});

test('IA 08/2: não troca Area Zero desmontando o próprio Banco', () => {
  const state = cenario({
    mao: [JAMMING],
    banco: Array.from({ length: 7 }, () => inst('tanque')),
  });
  state.estadio = AREA_ZERO;
  state.estadioDono = 0;
  state.markers = { ...state.markers, atk: ['Tera'] };
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.estadio, AREA_ZERO, 'Area Zero continua');
  assert.equal(state.jogadores[0].banco.length, 7, 'Banco intacto');
  assert.ok(state.jogadores[0].mao.includes(JAMMING),
    'Jamming Tower ficou na mão');
});

test('IA 08/2: Jamming Tower só com Ferramenta própria não joga', () => {
  const state = cenario({ mao: [JAMMING] });
  state.jogadores[0].ativo.ferramenta = 'me05-104';
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.estadio, null, 'sem Estádio jogado');
  assert.ok(state.jogadores[0].mao.includes(JAMMING));
});

test('IA 08/3: Ultra Ball busca a evolução do Ativo, não o maior HP', () => {
  const state = cenario({ mao: [ULTRA, GRAMA, GRAMA] });
  const a = state.jogadores[0];
  const sintetico = (id, hp, dano, extra = {}) => {
    state.cards[id] = {
      id, name: id, category: 'Pokemon', types: ['Grass'],
      stage: 'Basic', hp, weaknesses: [], resistances: [],
      abilities: [], retreat: 1,
      attacks: [{ name: 'Hit', cost: ['Grass'], damage: dano }],
      ...extra,
    };
  };
  sintetico('baseEvo', 80, 20);
  sintetico('evoNecessaria', 110, 150,
    { stage: 'Stage1', evolveFrom: 'baseEvo' });
  sintetico('megaGigante', 340, 200,
    { suffix: 'ex', name: 'Mega Gigante ex' });
  a.ativo = inst('baseEvo', { energias: [{ id: GRAMA, tipo: 'Grass' }] });
  a.deck = ['evoNecessaria', 'megaGigante', ...Array(18).fill(GRAMA)];
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(a.ativo.id, 'evoNecessaria',
    'buscou e evoluiu quem estava em campo');
});

test('IA 08/4: Ultra Ball não come a Energia do nocaute', () => {
  const state = cenario({ mao: [ULTRA, GRAMA, BOSS] });
  const [a, b] = state.jogadores;
  state.cards.megaGigante = {
    id: 'megaGigante', name: 'Mega Gigante ex', category: 'Pokemon',
    types: ['Grass'], stage: 'Basic', hp: 340, suffix: 'ex',
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 200 }],
  };
  a.mao.push('megaGigante');
  a.ativo.energias = []; // ataque 100/1 Grama
  b.ativo = inst('fraco'); // 90 HP: nocaute com a Grama da mão
  a.deck = ['tanque', ...Array(19).fill(GRAMA)];
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(a.premios.length, 5, 'anexou a Grama e nocauteou');
  assert.ok(!a.descarte.includes(GRAMA), 'Grama não foi descartada');
  assert.ok(!a.descarte.includes(BOSS), 'Boss não foi descartado');
});

test('IA 08/4: com sobra, descarte paga com cópia repetida', () => {
  const state = cenario({ mao: [ULTRA, GRAMA, GRAMA, GRAMA, BOSS] });
  const [a, b] = state.jogadores;
  a.ativo.energias = [];
  b.ativo = inst('fraco');
  a.deck = ['tanque', ...Array(19).fill(GRAMA)];
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(a.premios.length, 5, 'buscou, anexou e nocauteou');
  assert.ok(!a.descarte.includes(BOSS),
    'Boss preservado; custo saiu das Gramas repetidas');
});

// --- Auditoria IA 08: achados 5, 6 e 7a ---

function sinteticoFogo(state) {
  state.cards.megaFogo = {
    id: 'megaFogo', name: 'Mega Fogo ex', category: 'Pokemon',
    types: ['Fire'], stage: 'Basic', hp: 340, suffix: 'ex',
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Fire'], damage: 200 }],
  };
  state.cards.fogoBanco = {
    id: 'fogoBanco', name: 'fogoBanco', category: 'Pokemon',
    types: ['Fire'], stage: 'Basic', hp: 120,
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Fire'], damage: 120 }],
  };
}

test('IA 08/5: Oricorio anexa em quem precisa, não empilha nele', () => {
  const oricorio = inst(ORICORIO);
  const atacante = inst('fogoBanco'); // precisa de 1 Fogo p/ bater 120
  const state = cenario({
    mao: [FOGO, FOGO, FOGO], banco: [oricorio, atacante],
  });
  sinteticoFogo(state);
  state.jogadores[0].ativo = inst('megaFogo', {
    energias: [{ id: FOGO, tipo: 'Fire' }],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(atacante.energias.length, 1,
    'atacante destravado com a 1ª Energia');
  assert.ok(oricorio.energias.length <= 2,
    'restante prepara o Oricorio (custo 3), sem passar do custo');
});

test('IA 08/5: alvos já pagando o ataque, habilidade para', () => {
  const oricorio = inst(ORICORIO, {
    energias: [{ id: FOGO, tipo: 'Fire' }, { id: FOGO, tipo: 'Fire' },
      { id: GRAMA, tipo: 'Grass' }], // Fire Wing FFC já pagável
  });
  const atacante = inst('fogoBanco', {
    energias: [{ id: FOGO, tipo: 'Fire' }],
  });
  const state = cenario({
    mao: [FOGO, FOGO], banco: [oricorio, atacante],
  });
  sinteticoFogo(state);
  state.jogadores[0].ativo = inst('megaFogo', {
    energias: [{ id: FOGO, tipo: 'Fire' }],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(oricorio.energias.length, 3, 'não empilhou além do custo');
  assert.equal(atacante.energias.length, 1);
  assert.equal(state.jogadores[0].mao.length, 2,
    'Energias ficaram na mão');
});

test('IA 08/5: não consome a Energia que destrava o Ativo', () => {
  const oricorio = inst(ORICORIO);
  const atacante = inst('fogoBanco');
  const state = cenario({ mao: [FOGO], banco: [oricorio, atacante] });
  sinteticoFogo(state);
  const a = state.jogadores[0];
  a.ativo = inst('megaFogo'); // sem Energia: a da mão destrava 200
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(a.ativo.energias.length, 1,
    'anexação manual destravou o Ativo');
  assert.equal(atacante.energias.length, 0,
    'habilidade não comeu a única Energia');
  assert.equal(state.jogadores[1].ativo.dano, 200, 'Ativo atacou');
});

test('IA 08/5: Bellibolt semeia o Iono que destrava, não o padrão', () => {
  const bellibolt = inst(BELLIBOLT);
  const state = cenario({ mao: [ELETRICA], banco: [bellibolt] });
  state.cards.ionoAtacante = {
    id: 'ionoAtacante', name: "Iono's Atacante", category: 'Pokemon',
    types: ['Lightning'], stage: 'Basic', hp: 120,
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Lightning'], damage: 120 }],
  };
  const atacante = inst('ionoAtacante');
  state.jogadores[0].banco.push(atacante);
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(atacante.energias.length, 1, 'destravou quem precisava');
  assert.equal(bellibolt.energias.length, 0,
    'não empilhou no próprio Bellibolt');
});

test('IA 08/5: Emboar (TipoSeus) semeia alvo útil, não o Ativo pronto', () => {
  const emboar = inst(EMBOAR);
  const atacante = inst('fogoBanco');
  const state = cenario({ mao: [FOGO], banco: [emboar, atacante] });
  sinteticoFogo(state);
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(atacante.energias.length, 1, 'destravou o atacante');
  assert.equal(state.jogadores[0].ativo.energias.length, 1,
    'Ativo já pronto não recebeu a Energia');
});

test('IA 08/6: Médio/Nivelado equipam Ferramenta e jogam Estádio', () => {
  for (const dificuldade of ['medio', 'nivelado']) {
    const comFerramenta = cenario({ mao: [BRAVE_BANGLE] });
    aiTakeTurn(comFerramenta, 0, { dificuldade });
    assert.equal(comFerramenta.jogadores[0].ativo.ferramenta,
      BRAVE_BANGLE, `${dificuldade} equipou a Ferramenta`);

    const comEstadio = cenario({ mao: [JAMMING] });
    aiTakeTurn(comEstadio, 0, { dificuldade });
    assert.equal(comEstadio.estadio, JAMMING,
      `${dificuldade} jogou o Estádio`);
  }
  // Veto do achado 2 continua: equipou a própria Ferramenta, o
  // Jamming Tower só desligaria ela — fica na mão.
  const ambos = cenario({ mao: [BRAVE_BANGLE, JAMMING] });
  aiTakeTurn(ambos, 0, { dificuldade: 'medio' });
  assert.equal(ambos.jogadores[0].ativo.ferramenta, BRAVE_BANGLE);
  assert.equal(ambos.estadio, null, 'Jamming prejudicial não jogou');
  assert.ok(ambos.jogadores[0].mao.includes(JAMMING));
});

test('IA 08/6: Fácil continua sem Ferramenta nem Estádio', () => {
  const state = cenario({ mao: [BRAVE_BANGLE, JAMMING] });
  aiTakeTurn(state, 0, { dificuldade: 'facil', rng: () => 0.99 });
  assert.equal(state.jogadores[0].ativo.ferramenta, null);
  assert.equal(state.estadio, null);
  assert.ok(state.jogadores[0].mao.includes(BRAVE_BANGLE));
  assert.ok(state.jogadores[0].mao.includes(JAMMING));
});

function cenarioComprar({ mao, deck }) {
  const state = cenario({ mao });
  state.cards.compra = {
    id: 'compra', name: 'compra', category: 'Pokemon',
    types: ['Grass'], stage: 'Basic', hp: 120,
    weaknesses: [], resistances: [], abilities: [], retreat: 1,
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 100 }],
  };
  state.effects.compra = {
    habilidades: [{ tipo: 'ativada',
      acoes: [{ tipo: 'comprar', n: 3 }] }],
  };
  state.jogadores[0].banco = [inst('compra')];
  state.jogadores[0].deck = Array(deck).fill(GRAMA);
  return state;
}

test('IA 08/7a: habilidade de comprar freia com mão enorme', () => {
  const state = cenarioComprar({ mao: Array(15).fill(GRAMA), deck: 20 });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].deck.length, 20,
    'não comprou com a mão já enorme');
});

test('IA 08/7a: freio de deck-out com deck baixo e mão cheia', () => {
  const state = cenarioComprar({ mao: Array(8).fill(GRAMA), deck: 9 });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].deck.length, 9,
    'não acelerou o deck-out');
});

test('IA 08/7a: uso normal de comprar continua', () => {
  const state = cenarioComprar({ mao: [GRAMA, GRAMA], deck: 20 });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].deck.length, 17, 'comprou 3');
  assert.ok(state.jogadores[0].mao.length >= 4, 'mão cresceu');
});
