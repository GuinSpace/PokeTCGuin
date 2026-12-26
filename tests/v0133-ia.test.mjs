// v0.13.3 (item 1) — pilotagem da IA: recuar/trocar p/ atacar.
// Relato: IA vs IA Hydrapple x Hydrapple, bancos cheios de Energia,
// Ativos sem atacar — preparava muito o banco e não recuava o
// Ativo p/ o substituto pronto atacar. Causas corrigidas em ai.js:
// recuo exigia ganho >= 55 com qualquer ataque pagável (mesmo fraco)
// e penalidade que vetava recuo 3; Ogerpon no banco era avaliado
// com a Energia do Ativo atual (Myriad Leaf Shower subestimado);
// Energia do turno ia preparar mais banco em vez de pagar/progredir
// o recuo; habilidade de anexar da mão (Teal Dance) consumia a
// Energia que destravaria o Ativo; Switch era "sempre útil" p/ o
// banco[0] e o Fácil nunca o jogava nem recuava; estádio que
// encerra o turno (Lumiose City) era ativado como 1ª ação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending, PILOTAGEM }
  from '../jogo/js/core/ai.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const decks = ler('../jogo/data/decks-iniciais.json');
const competitivos = ler('../jogo/data/decks-competitivos.json');

const CELEBI = 'me01-012'; // Solar Cutter 30 por 1 Grama, recuo 1
const OGERPON = 'sv06-025'; // Myriad Leaf Shower 30+30/Energia dos Ativos
const HYDRAPPLE = 'sv07-014'; // Syrup Storm 30+30/Grama sua, recuo 3
const DIPPLIN = 'sv06-018'; // Do the Wave 20x banco, recuo 2
const APPLIN = 'sv06-017';
const MEOWTH = 'me03-062'; // Tuck Tail 60 por 3 Incolores, recuo 1
const TAPU_BULU = 'sv06.5-006'; // Wood Hammer 220, recuo 3
const TANQUE = 'me06-011'; // Mega Golisopod ex, 340 HP
const SWITCH = 'me01-130';
const LATIAS = 'sv08-076'; // recuo grátis p/ Básicos (passiva)
const DHELMISE = 'me05-039'; // Vengeful Anchor 30 por 1 Psíquica
const LUMIOSE = 'me03-077'; // buscar Básico e o turno acaba
const GRAMA = 'mee-001';
const FOGO = 'mee-002';
const PSIQUICA = 'mee-005';
const ENERGIA_ID = { Grass: GRAMA, Fire: FOGO, Psychic: PSIQUICA,
  Colorless: GRAMA };

let seq = 0;
function inst(id, energias = []) {
  return {
    uid: `v0133-${seq++}`, id, dano: 0, pilha: [],
    energias: energias.map((tipo) => ({ id: ENERGIA_ID[tipo], tipo })),
    ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
    entrouTurno: 0, habilidadeUsadaContagem: -1, venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  };
}
// Vez da IA (jogador 0), campo/mão controlados, oponente com tanque.
function cenario({ ativo, banco = [], mao = [], estadio = null }) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects: efeitos, markers: marcadores, seed: 42,
    nomes: ['IA', 'B'], iaA: true, iaB: true,
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  const [a, b] = state.jogadores;
  a.ativo = ativo;
  a.banco = banco;
  a.mao = mao;
  a.deck = Array(20).fill(GRAMA);
  b.ativo = inst(TANQUE);
  b.banco = [];
  b.mao = [];
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.pendente = null;
  state.estadio = estadio;
  for (const p of state.jogadores) {
    p.turnosJogados = 3;
    p.apoiadorUsado = false;
    p.energiaAnexada = false;
    p.recuoUsado = false;
    p.descarte = [];
  }
  return state;
}

test('recua p/ atacar: Ativo fraco pagável sai p/ Ogerpon pronto', () => {
  const celebi = inst(CELEBI, ['Grass']);
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const state = cenario({ ativo: celebi, banco: [ogerpon] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, ogerpon.uid,
    'recuou o Celebi (30) p/ o Ogerpon pronto');
  assert.equal(state.jogadores[1].ativo.dano, 120,
    'Myriad Leaf Shower: 30 + 30x3 Energias do Ogerpon');
  assert.equal(celebi.energias.length, 0, 'pagou o custo do recuo');
});

test('não recua à toa: Ativo já ataca bem e banco não é melhor', () => {
  const hydrapple = inst(HYDRAPPLE, ['Grass', 'Grass']);
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const state = cenario({ ativo: hydrapple, banco: [ogerpon] });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, hydrapple.uid,
    'Hydrapple pronto continua Ativo');
  assert.equal(hydrapple.energias.length, 2, 'não descartou Energia à toa');
  assert.equal(state.jogadores[1].ativo.dano, 180,
    'Syrup Storm: 30 + 30x5 Gramas em campo');
});

test('anexa p/ pagar o recuo e ataca com o substituto pronto', () => {
  const meowth = inst(MEOWTH); // sem Energia, recuo 1, ataque custa 3
  const dipplin = inst(DIPPLIN, ['Grass']);
  const celebi = inst(CELEBI);
  const state = cenario({
    ativo: meowth, banco: [dipplin, celebi], mao: [FOGO],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, dipplin.uid,
    'anexou no Meowth só p/ pagar o recuo');
  assert.equal(state.jogadores[1].ativo.dano, 40,
    'Do the Wave com 2 no banco');
});

test('Energia progride o recuo em vez de preparar mais banco', () => {
  // Ativo de recuo 3 com 1 Energia e Ogerpon pronto esperando:
  // a Energia vai p/ o Ativo (recuo no próximo turno), não p/
  // preparar o Celebi do banco enquanto o Ativo apanha.
  const tapu = inst(TAPU_BULU, ['Grass']);
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const celebi = inst(CELEBI);
  const state = cenario({
    ativo: tapu, banco: [ogerpon, celebi], mao: [FOGO],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(tapu.energias.length, 2, 'Energia progrediu o recuo');
  assert.equal(celebi.energias.length, 0, 'não preparou mais banco');
  assert.equal(ogerpon.energias.length, 3, 'não acumulou no pronto');
});

test('Teal Dance não consome a Energia que destrava o Ativo', () => {
  const dipplin = inst(DIPPLIN); // falta 1 Grama p/ Do the Wave
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const celebi = inst(CELEBI);
  const state = cenario({
    ativo: dipplin, banco: [ogerpon, celebi], mao: [GRAMA],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(ogerpon.energias.length, 3,
    'Ogerpon pronto não acumulou a 4ª Energia');
  assert.equal(state.jogadores[1].ativo.dano, 40,
    'Dipplin atacou neste turno (Do the Wave, 2 no banco)');
});

test('Switch troca p/ o substituto pronto, não p/ o banco[0]', () => {
  const celebi = inst(CELEBI); // sem Energia, não ataca
  const applin = inst(APPLIN);
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const state = cenario({
    ativo: celebi, banco: [applin, ogerpon], mao: [SWITCH],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, ogerpon.uid);
  assert.equal(state.jogadores[1].ativo.dano, 120);
  assert.ok(!state.jogadores[0].mao.includes(SWITCH), 'usou o Switch');
});

test('Switch não é jogado à toa com Ativo atacando bem', () => {
  const hydrapple = inst(HYDRAPPLE, ['Grass', 'Grass']);
  const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
  const state = cenario({
    ativo: hydrapple, banco: [ogerpon], mao: [SWITCH],
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, hydrapple.uid);
  assert.ok(state.jogadores[0].mao.includes(SWITCH),
    'guardou o Switch');
  assert.equal(state.jogadores[1].ativo.dano, 180);
});

test('Fácil recua p/ atacar, mas ainda erra às vezes', () => {
  assert.ok(PILOTAGEM.facil.erroRecuo > 0, 'Fácil tem erro de recuo');
  assert.equal(PILOTAGEM.facil.recuo, false,
    'recuo fino continua fora do Fácil');
  const monta = () => {
    const celebi = inst(CELEBI, ['Grass']);
    const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
    return { celebi, ogerpon,
      state: cenario({ ativo: celebi, banco: [ogerpon] }) };
  };
  // Sem erro no sorteio: recua e ataca com o Ogerpon.
  const certo = monta();
  aiTakeTurn(certo.state, 0, { dificuldade: 'facil', rng: () => 0.99 });
  assert.equal(certo.state.jogadores[0].ativo.uid, certo.ogerpon.uid,
    'Fácil recuou p/ atacar');
  assert.equal(certo.state.jogadores[1].ativo.dano, 120);
  // Com erro no sorteio: não recua, bate fraco com o Celebi.
  const errado = monta();
  aiTakeTurn(errado.state, 0, { dificuldade: 'facil', rng: () => 0 });
  assert.equal(errado.state.jogadores[0].ativo.uid, errado.celebi.uid,
    'Fácil errou e não recuou');
  assert.equal(errado.state.jogadores[1].ativo.dano, 30,
    'atacou fraco em vez de trocar');
});

test('Fácil usa Switch p/ atacar, mas ainda erra às vezes', () => {
  const monta = () => {
    const celebi = inst(CELEBI);
    const ogerpon = inst(OGERPON, ['Grass', 'Grass', 'Grass']);
    return { celebi, ogerpon,
      state: cenario({ ativo: celebi, banco: [ogerpon], mao: [SWITCH] }) };
  };
  const certo = monta();
  aiTakeTurn(certo.state, 0, { dificuldade: 'facil', rng: () => 0.99 });
  assert.equal(certo.state.jogadores[0].ativo.uid, certo.ogerpon.uid,
    'Fácil trocou com Switch e atacou');
  assert.equal(certo.state.jogadores[1].ativo.dano, 120);
  const errado = monta();
  aiTakeTurn(errado.state, 0, { dificuldade: 'facil', rng: () => 0 });
  assert.equal(errado.state.jogadores[0].ativo.uid, errado.celebi.uid,
    'Fácil errou e não trocou');
  assert.equal(errado.state.jogadores[1].ativo.dano, 0);
});

test('estádio que encerra o turno não rouba o ataque (Lumiose)', () => {
  const latias = inst(LATIAS); // recuo grátis, sem Energia
  const dhelmise = inst(DHELMISE); // falta 1 Psíquica p/ 30
  const state = cenario({
    ativo: latias, banco: [dhelmise], mao: [PSIQUICA],
    estadio: LUMIOSE,
  });
  aiTakeTurn(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.uid, dhelmise.uid,
    'anexou, recuou de graça e pôs o Dhelmise');
  assert.equal(state.jogadores[1].ativo.dano, 30, 'atacou neste turno');
});

test('Hydrapple x Hydrapple (listas competitivas) termina atacando', () => {
  const hydra = competitivos.listas
    .filter((l) => l.arquetipo === 'Hydrapple' && !l.aguardando);
  assert.equal(hydra.length, 2);
  for (const seed of [1000, 1274]) {
    const state = createBattle({
      deckA: expandDeck(hydra[0].cartas),
      deckB: expandDeck(hydra[1].cartas),
      cards, effects: efeitos, markers: marcadores, seed,
      nomes: ['A', 'B'], iaA: true, iaB: true,
    });
    startBattle(state);
    let guard = 0;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual, { dificuldade: 'dificil' });
      let g = 0;
      while (state.pendente && g++ < 20) aiResolvePending(state);
    }
    assert.equal(state.fase, 'fim', `seed ${seed} termina sem travar`);
    const premios = state.jogadores
      .reduce((s, p) => s + (6 - p.premios.length), 0);
    assert.ok(premios >= 3,
      `seed ${seed}: houve nocautes (${premios} Prêmios tomados)`);
  }
});
