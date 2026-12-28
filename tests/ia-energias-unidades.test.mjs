// IA: heurísticas de Energia contam unidades/tipos reais
// (quantidade, tipos flexíveis, Wild Growth), não cartas.
// Cenários em que contar cartas mudava a decisão da IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const decks = ler('../jogo/data/decks-iniciais.json');
const GRAMA = 'mee-001';
const FOGO = 'mee-002';
const PSI = 'mee-005';
const IGNITION = 'me02-124'; // Evolução: 3 Incolores
const PRISM = 'me02.5-216'; // Básico: qualquer tipo
const TR = 'sv10-182'; // Team Rocket's: 2 Psíquico/Sombrio
const NEO = 'sv05-162'; // Estágio 2: 2 qualquer tipo
const LEGACY = 'sv06-167'; // qualquer tipo, reduz Prêmio
const LUMINOUS = 'sv06-226'; // qualquer tipo se única Especial
const BOSS = 'me01-114';
const SCRAMBLE = 'sv08-186';
const OGERPON = 'sv06-025'; // Teal Dance: anexa Grama da mão em si

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `eu-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
});
const en = (id, tipo, extra = {}) => ({ id, tipo, quantidade: 1, ...extra });
const FLEX = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
  'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'];

function cenario({ mao = [], banco = [], bancoOpp = [] } = {}) {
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
  const sint = (id, hp, custo, dano, extra = {}) => {
    state.cards[id] = {
      id, name: id, category: 'Pokemon', types: ['Grass'],
      stage: 'Basic', hp, weaknesses: [], resistances: [],
      abilities: [], retreat: 1,
      attacks: [{ name: 'Hit', cost: custo, damage: dano }],
      ...extra,
    };
  };
  sint('atkG', 300, ['Grass'], 100);
  sint('atkG60', 200, ['Grass'], 60);
  sint('atkGG', 300, ['Grass', 'Grass'], 120);
  sint('atkGF', 300, ['Grass', 'Fire'], 150);
  sint('evoCCC', 300, ['Colorless', 'Colorless', 'Colorless'], 100,
    { stage: 'Stage1', evolveFrom: 'baseX' });
  sint('evoCCCC', 300,
    ['Colorless', 'Colorless', 'Colorless', 'Colorless'], 100,
    { stage: 'Stage1', evolveFrom: 'baseX' });
  sint('baseX', 100, ['Grass'], 20);
  sint('est2GF', 320, ['Grass', 'Fire'], 150,
    { stage: 'Stage2', evolveFrom: 'est1X' });
  sint('est1X', 180, ['Grass'], 60,
    { stage: 'Stage1', evolveFrom: 'baseX' });
  sint('tanque', 300, ['Grass'], 100);
  sint('fraco', 90, ['Grass'], 10);
  sint('trAtk', 300, ['Psychic', 'Psychic'], 120,
    { name: "Team Rocket's Atk", types: ['Psychic'] });
  const [a, b] = state.jogadores;
  a.ativo = inst('atkG', { energias: [en(GRAMA, 'Grass')] });
  a.banco = banco;
  a.mao = mao;
  a.deck = Array(20).fill(GRAMA);
  b.ativo = inst('tanque');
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
const turno = (state) => aiTakeTurn(state, 0, { dificuldade: 'dificil' });

test('plano: Ignition (3) no Ativo Evolução destrava já, antes do Banco', () => {
  const banco = inst('atkG60');
  const state = cenario({ mao: [IGNITION, GRAMA], banco: [banco] });
  state.jogadores[0].ativo = inst('evoCCC');
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 100, 'Ativo atacou');
  assert.equal(banco.energias.length, 0, 'Grama não foi p/ o Banco');
});

test('plano: Prism flexível paga o custo específico do Básico', () => {
  const state = cenario({ mao: [PRISM] });
  state.jogadores[0].ativo = inst('atkG');
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 100, 'anexou Prism e atacou');
});

test('plano: Team Rocket (2 flex) vence a Básica do mesmo tipo na mão', () => {
  const state = cenario({ mao: [PSI, TR] });
  state.jogadores[0].ativo = inst('trAtk');
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 120, 'TR destravou PP');
  assert.ok(state.jogadores[0].mao.includes(PSI), 'Básica ficou na mão');
});

test('plano: Legacy guardada quando Prism basta p/ o Básico', () => {
  const state = cenario({ mao: [LEGACY, PRISM] });
  state.jogadores[0].ativo = inst('atkG');
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 100);
  assert.ok(state.jogadores[0].mao.includes(LEGACY),
    'Legacy (Prêmio) preservada');
});

test('plano: Ignition já anexada (3) = falta 1 p/ custo 4, não 3', () => {
  const banco = inst('atkG60');
  const state = cenario({ mao: [GRAMA], banco: [banco] });
  state.jogadores[0].ativo = inst('evoCCCC', {
    energias: [en(IGNITION, 'Colorless', { quantidade: 3 })],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 100,
    'Grama destravou o Ativo neste turno');
  assert.equal(banco.energias.length, 0);
});

test('plano: Luminous flexível + Básica específica destrava GF', () => {
  const banco = inst('atkG60');
  const state = cenario({ mao: [FOGO], banco: [banco] });
  state.jogadores[0].ativo = inst('atkGF', {
    energias: [en(LUMINOUS, 'Colorless', { tiposFlexiveis: FLEX })],
  });
  // Banco precisa de Grama, não de Fogo: sem competição direta,
  // o ponto é o Ativo destravar (antes: falta 2 -> só progresso,
  // mas anexava igual). Competição: mão tem Fogo e o Banco
  // destrava com Fogo também (custo Fogo).
  state.cards.atkF60 = { ...state.cards.atkG60, id: 'atkF60',
    name: 'atkF60', types: ['Fire'],
    attacks: [{ name: 'Hit', cost: ['Fire'], damage: 100 }] };
  banco.id = 'atkF60';
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 150, 'Ativo destravou GF');
  assert.equal(banco.energias.length, 0);
});

test('plano evolução: Neo Upper no Estágio 1 já paga a evolução Estágio 2', () => {
  // Banco não pode evoluir neste turno (entrou agora): preparar
  // Energia p/ a evolução não pode gastar a Grama que destrava
  // outro Banco, pois Neo Upper valerá 2 flexíveis no Estágio 2.
  const comNeo = inst('est1X', {
    energias: [en(NEO, 'Colorless')], entrouTurno: 999,
  });
  const outro = inst('atkG');
  const state = cenario({ mao: ['est2GF', GRAMA], banco: [comNeo, outro] });
  comNeo.entrouTurno = state.turno;
  turno(state);
  assert.equal(outro.energias.length, 1, 'Grama destravou o outro Banco');
  assert.equal(comNeo.energias.length, 1, 'sem Energia à toa no Neo');
});

test('gust: Ignition na mão destrava o nocaute do Banco (Boss)', () => {
  const banco = inst('atkG60');
  const state = cenario({ mao: [BOSS, IGNITION, GRAMA],
    banco: [banco], bancoOpp: [inst('fraco')] });
  state.jogadores[0].ativo = inst('evoCCC');
  turno(state);
  assert.equal(state.jogadores[0].premios.length, 5,
    'Boss + Ignition + nocaute');
});

test('gust preso: Banco com 1 unidade e recuo 3 está preso', () => {
  const preso = inst('atkGG', {
    energias: [en(GRAMA, 'Grass')],
  });
  const state = cenario({ mao: [BOSS], bancoOpp: [preso] });
  state.cards.presoRet = { ...state.cards.atkGG, id: 'presoRet',
    name: 'presoRet', retreat: 3, hp: 200 };
  preso.id = 'presoRet';
  // Ativo nosso bate 60; Ativo adversário ameaça 100.
  state.jogadores[0].ativo = inst('atkG60', {
    energias: [en(GRAMA, 'Grass')],
  });
  state.jogadores[1].ativo = inst('tanque', {
    energias: [en(GRAMA, 'Grass')],
  });
  turno(state);
  assert.ok(!state.jogadores[0].mao.includes(BOSS), 'usou o Boss no preso');
  assert.equal(state.jogadores[1].ativo.uid, preso.uid);
});

test('Scramble: mover Ignition (3) destrava quem entra', () => {
  const entra = inst('evoCCC');
  const state = cenario({ mao: [SCRAMBLE], banco: [entra] });
  state.jogadores[0].ativo = inst('evoCCC', {
    energias: [en(IGNITION, 'Colorless', { quantidade: 3 })],
  });
  // Ativo atual não ataca bem? Ele ataca 100 pagável; troca só
  // vale se quem entra ataca melhor. Quem entra bate 100 igual:
  // use dano maior no Banco.
  state.cards.evoCCC150 = { ...state.cards.evoCCC, id: 'evoCCC150',
    name: 'evoCCC150',
    attacks: [{ name: 'Hit',
      cost: ['Colorless', 'Colorless', 'Colorless'], damage: 150 }] };
  entra.id = 'evoCCC150';
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 150,
    'Scramble moveu a Ignition e quem entrou atacou');
});

test('reserva: Teal Dance não come a Grama que destrava custo 4 (Ignition=3)', () => {
  const ogerpon = inst(OGERPON);
  const state = cenario({ mao: [GRAMA], banco: [ogerpon] });
  state.jogadores[0].ativo = inst('evoCCCC', {
    energias: [en(IGNITION, 'Colorless', { quantidade: 3 })],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 100, 'Ativo destravou e atacou');
  assert.equal(ogerpon.energias.length, 0, 'Teal Dance não consumiu');
});

test('habilidade anexar: Prism flexível + Fogo da habilidade destrava GF', () => {
  // Habilidade sintética: anexa 1 Fogo da mão num alvo (1 slot).
  const ajudante = inst('ajudante');
  const alvo = inst('atkGF', {
    energias: [en(PRISM, 'Colorless', { tiposFlexiveis: FLEX })],
  });
  const outro = inst('atkF60b');
  const state = cenario({ mao: [FOGO], banco: [ajudante, alvo, outro] });
  state.cards.ajudante = { ...state.cards.atkG, id: 'ajudante',
    name: 'ajudante' };
  state.effects.ajudante = { habilidades: [{ tipo: 'ativada',
    acoes: [{ tipo: 'anexarEnergiaMaoTipo', tipoEnergia: 'Fire' }] }] };
  state.cards.atkF60b = { ...state.cards.atkG60, id: 'atkF60b',
    name: 'atkF60b', types: ['Fire'],
    attacks: [{ name: 'Hit', cost: ['Fire'], damage: 90 }] };
  turno(state);
  assert.equal(alvo.energias.length, 2,
    'Fogo foi p/ quem destrava 150, não p/ o de 60');
  assert.equal(outro.energias.length, 0);
});

test('habilidade anexar: Wild Growth — 1 Grama já paga GG, não empilha', () => {
  const ajudante = inst('ajudanteG');
  const alvo = inst('atkGG', { energias: [en(GRAMA, 'Grass')] });
  const outro = inst('atkG60');
  const state = cenario({ mao: [GRAMA], banco: [ajudante, alvo, outro] });
  state.cards.ajudanteG = { ...state.cards.atkG, id: 'ajudanteG',
    name: 'ajudanteG',
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 10 }] };
  state.effects.ajudanteG = { habilidades: [
    { passiva: 'energiaBasicaTipoValeDobro:Grass' },
    { tipo: 'ativada',
      acoes: [{ tipo: 'anexarEnergiaMaoTipo', tipoEnergia: 'Grass' }] },
  ] };
  turno(state);
  assert.equal(alvo.energias.length, 1, 'já pagava GG com o dobro');
  assert.equal(outro.energias.length, 1, 'Grama destravou o outro');
});

test('promoção: 1 carta de 3 unidades vale o investimento de 3', () => {
  const comIgnition = inst('evoCCC', {
    energias: [en(IGNITION, 'Colorless', { quantidade: 3 })],
  });
  const comDuas = inst('atkG200', {
    energias: [en(GRAMA, 'Grass'), en(GRAMA, 'Grass')],
  });
  const state = cenario({ banco: [comDuas, comIgnition] });
  state.cards.atkG200 = { ...state.cards.atkG, id: 'atkG200',
    name: 'atkG200', hp: 200 };
  state.cards.evoCCC200 = { ...state.cards.evoCCC, id: 'evoCCC200',
    name: 'evoCCC200', hp: 200 };
  comIgnition.id = 'evoCCC200';
  state.jogadores[0].ativo = null;
  state.pendente = { tipo: 'promover', jogador: 0 };
  aiResolvePending(state);
  assert.equal(state.jogadores[0].ativo.uid, comIgnition.uid,
    'promoveu quem bate igual, mesmo HP, com 3 unidades em 1 carta');
});

test('ataque descartar tudo: perder 3 unidades pesa mais que 1 carta', () => {
  const state = cenario({});
  state.cards.descarta = { ...state.cards.evoCCC, id: 'descarta',
    name: 'descarta',
    attacks: [
      { name: 'Big', cost: ['Colorless'], damage: 100 },
      { name: 'Safe', cost: ['Colorless'], damage: 80 },
    ] };
  state.effects.descarta = { ataques: { 0: { acoes: [
    { tipo: 'descartarEnergiaSi', todos: true },
  ] } } };
  state.jogadores[0].ativo = inst('descarta', {
    energias: [en(IGNITION, 'Colorless', { quantidade: 3 })],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 80,
    'preferiu o ataque seguro a descartar 3 unidades por +20');
  // Ignition descarta no fim do turno (motor), mas não foi o
  // ataque que a descartou: o dano foi o do ataque seguro.
  assert.ok(state.jogadores[0].descarte.includes(IGNITION));
});

test('ataque descartar do Defensor: tirar 2 unidades vale mais', () => {
  const state = cenario({});
  state.cards.tira = { ...state.cards.atkG, id: 'tira', name: 'tira',
    attacks: [
      { name: 'Strip', cost: ['Grass'], damage: 50 },
      { name: 'Hit', cost: ['Grass'], damage: 85 },
    ] };
  state.effects.tira = { ataques: { 0: { acoes: [
    { tipo: 'descartarEnergiaDefensor' },
  ] } } };
  state.jogadores[0].ativo = inst('tira', {
    energias: [en(GRAMA, 'Grass')],
  });
  state.jogadores[1].ativo = inst('trAtk', {
    energias: [en(TR, 'Psychic', {
      quantidade: 2, tiposFlexiveis: ['Psychic', 'Darkness'],
    })],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 50, 'usou o Strip');
  assert.equal(state.jogadores[1].ativo.energias.length, 0,
    'Team Rocket descartada');
});

test('escala por Básica: Especial na mão não aumenta dano por Básica', () => {
  const banco = inst('atkC60');
  const state = cenario({ mao: [LEGACY], banco: [banco] });
  state.cards.atkC60 = { ...state.cards.atkG60, id: 'atkC60',
    name: 'atkC60',
    attacks: [{ name: 'Hit', cost: ['Colorless'], damage: 60 }] };
  state.effects.atkG = { ataques: { 0: { acoes: [
    { tipo: 'danoExtraPor', fonte: 'energiaBasicaSi', n: 50 },
  ] } } };
  // Ativo bate 100+50=150; tanque com 200 restantes. Legacy não
  // é Básica: anexar nela não cruza nocaute nenhum.
  state.jogadores[1].ativo = inst('tanque', { dano: 100 });
  turno(state);
  assert.equal(banco.energias.length, 1,
    'Legacy destravou o Banco em vez de inflar o Ativo');
});

test('danoExtraEnergiaExtra: só cruzar o limiar conta (cartas, motor)', () => {
  const banco = inst('atkG60');
  const state = cenario({ mao: [GRAMA], banco: [banco] });
  state.effects.atkG = { ataques: { 0: { acoes: [
    { tipo: 'danoExtraEnergiaExtra', extra: 1, n: 50 },
  ] } } };
  // Ativo já tem 2 cartas (custo 1 + extra 1): limiar já cruzado.
  state.cards.atkG170 = { ...state.cards.atkG, id: 'atkG170',
    name: 'atkG170',
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 170 }] };
  state.effects.atkG170 = state.effects.atkG;
  state.jogadores[0].ativo = inst('atkG170', {
    energias: [en(GRAMA, 'Grass'), en(FOGO, 'Fire')],
  });
  state.jogadores[1].ativo = inst('tanque', { dano: 100 }); // 200 rest.
  turno(state);
  assert.equal(banco.energias.length, 1,
    'Grama destravou o Banco; Ativo já tinha o bônus');
});

test('plano: Ignition não prepara Banco (descarta no fim do turno)', () => {
  const banco = inst('evoCCC');
  const state = cenario({ mao: [IGNITION], banco: [banco] });
  turno(state);
  assert.equal(banco.energias.length, 0, 'não jogou a Ignition fora');
  assert.ok(state.jogadores[0].mao.includes(IGNITION));
});

test('plano recuo: Ignition cobre falta de 2 unidades do recuo', () => {
  const pronto = inst('atkG150', { energias: [en(GRAMA, 'Grass')] });
  const outro = inst('atkG');
  const state = cenario({ mao: [IGNITION, GRAMA], banco: [pronto, outro] });
  state.cards.atkG150 = { ...state.cards.atkG, id: 'atkG150',
    name: 'atkG150',
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 150 }] };
  state.cards.presoEvo = { ...state.cards.evoCCC, id: 'presoEvo',
    name: 'presoEvo', retreat: 3,
    attacks: [{ name: 'Hit',
      cost: ['Colorless', 'Colorless', 'Colorless'], damage: 10 }] };
  state.jogadores[0].ativo = inst('presoEvo', {
    energias: [en(GRAMA, 'Grass')],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 150,
    'anexou Ignition, recuou e o pronto atacou');
});

test('Zinnia: mover Team Rocket (2) destrava quem entra', () => {
  const entra = inst('tr150');
  const state = cenario({ mao: ['me06-103'], banco: [entra] });
  state.cards.tr150 = { ...state.cards.trAtk, id: 'tr150',
    name: "Team Rocket's Entra",
    attacks: [{ name: 'Hit', cost: ['Psychic', 'Psychic'], damage: 150 }] };
  state.jogadores[0].ativo = inst('atkG60', {
    energias: [en(TR, 'Psychic', {
      quantidade: 2, tiposFlexiveis: ['Psychic', 'Darkness'],
    }), en(GRAMA, 'Grass')],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 150,
    'Zinnia moveu a Team Rocket e quem entrou atacou');
});

test('habilidade: Luminous com outra Especial é só Incolor', () => {
  const ajudante = inst('ajudante');
  const alvo = inst('atkGF', {
    energias: [en(LUMINOUS, 'Colorless', { tiposFlexiveis: FLEX }),
      en(LEGACY, 'Colorless', { tiposFlexiveis: FLEX })],
  });
  const outro = inst('atkF60b');
  const state = cenario({ mao: [FOGO], banco: [ajudante, alvo, outro] });
  state.cards.ajudante = { ...state.cards.atkG, id: 'ajudante',
    name: 'ajudante',
    attacks: [{ name: 'Hit', cost: ['Grass'], damage: 10 }] };
  state.effects.ajudante = { habilidades: [{ tipo: 'ativada',
    acoes: [{ tipo: 'anexarEnergiaMaoTipo', tipoEnergia: 'Fire' }] }] };
  state.cards.atkF60b = { ...state.cards.atkG60, id: 'atkF60b',
    name: 'atkF60b', types: ['Fire'],
    attacks: [{ name: 'Hit', cost: ['Fire'], damage: 60 }] };
  turno(state);
  // Legacy flexível cobre Grama, Fogo cobre Fogo, Luminous é o
  // Incolor extra: GF destravado. Contando tipos das cartas
  // (Incolor, Incolor), faltavam 2 e o Fogo ia p/ o de 60.
  assert.equal(alvo.energias.length, 3);
  assert.equal(outro.energias.length, 0);
});

test('ataque moeda descartar: tirar 2 unidades vale o dobro', () => {
  const state = cenario({});
  state.cards.moedaTira = { ...state.cards.atkG, id: 'moedaTira',
    name: 'moedaTira',
    attacks: [
      { name: 'Strip', cost: ['Grass'], damage: 50 },
      { name: 'Hit', cost: ['Grass'], damage: 75 },
    ] };
  state.effects.moedaTira = { ataques: { 0: { acoes: [
    { tipo: 'moedaDescartarEnergiaOponente' },
  ] } } };
  state.jogadores[0].ativo = inst('moedaTira', {
    energias: [en(GRAMA, 'Grass')],
  });
  state.jogadores[1].ativo = inst('trAtk', {
    energias: [en(TR, 'Psychic', {
      quantidade: 2, tiposFlexiveis: ['Psychic', 'Darkness'],
    })],
  });
  turno(state);
  assert.equal(state.jogadores[1].ativo.dano, 50, 'usou o Strip');
});

test('ataque trocar Ativo oponente: unidades investidas contam', () => {
  const state = cenario({ bancoOpp: [inst('tanque')] });
  state.cards.empurra = { ...state.cards.atkG, id: 'empurra',
    name: 'empurra',
    attacks: [
      { name: 'Push', cost: ['Grass'], damage: 50 },
      { name: 'Hit', cost: ['Grass'], damage: 90 },
    ] };
  state.effects.empurra = { ataques: { 0: { acoes: [
    { tipo: 'trocarAtivoOponente' },
  ] } } };
  state.cards.oppPPP = { ...state.cards.trAtk, id: 'oppPPP',
    name: 'oppPPP',
    attacks: [{ name: 'Hit',
      cost: ['Psychic', 'Psychic', 'Psychic'], damage: 120 }] };
  state.jogadores[0].ativo = inst('empurra', {
    energias: [en(GRAMA, 'Grass')],
  });
  state.jogadores[1].ativo = inst('oppPPP', {
    energias: [en(TR, 'Psychic', {
      quantidade: 2, tiposFlexiveis: ['Psychic', 'Darkness'],
    })],
  });
  turno(state);
  assert.equal(state.jogadores[1].banco[0].dano, 50,
    'empurrou quem tinha 2 unidades investidas');
});
