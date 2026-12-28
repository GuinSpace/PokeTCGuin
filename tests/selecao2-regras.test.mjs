// Seleção do Guilherme (2026-12-28), itens c3+c7+c10+c11+c12:
//  c3 Telepathic Energy com Banco (quase) cheio: busca limitada
//     pelo espaço livre; sem espaço, sem busca (nada cai na mão).
//  c7 Treinador de comprar/buscar com deck vazio não é jogável
//     (motor bloqueia, IA não tenta), sem bloquear quem tem outro
//     benefício real (Emma revela, Perrin troca, Surfer troca,
//     Lillie/Judge embaralham a mão antes de comprar...).
//  c10 Ancient Bulwark (Bastiodon) conta UNIDADES de Energia do
//     atacante (vale 2 conta 2; Básica dobrada conta 2).
//  c11 Sandy Flapping (Flygon, "you may") ao nocautear por dano
//     de ataque do oponente vira escolha do dono (pendente de
//     gatilho Usar/Pular); IA usa salvo deck do oponente vazio.
//  c12 Wild Growth (Meganium): Básica de Grama dobrada também
//     paga recuo dobrada (motor + IA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attachEnergy, playTrainer, attack, retreat,
  resolvePending, treinadorSemAlvoGeral, effectDef, stadiumUsable,
  unidadesEnergiaAnexadas, danoEstimadoContraAlvo,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiTakeTurn, aiResolvePending }
  from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');

const TELEPATHIC = 'me03-088';
const BASTIODON = 'me05-062';
const FLYGON = 'me02-053';
const MEGANIUM = 'me01-010';
const GRAMA = 'mee-001';
const FOGO = 'mee-002';
const TR_ENERGIA = 'sv10-182'; // Team Rocket's: vale 2

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `s2-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  naoPodeUsar: null, ...extra,
});
const en = (id, tipo, quantidade = 1) => ({ id, tipo, quantidade });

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
  for (const p of state.jogadores) {
    p.turnosJogados = 2;
    p.apoiadorUsado = false;
    p.energiaAnexada = false;
    p.recuoUsado = false;
    p.descarte = [];
  }
  state.eventosAnimacao = [];
  state.pendente = null;
  state.filaPendentes = [];
  const sint = (id, opts = {}) => {
    state.cards[id] = {
      id, name: opts.name || id, category: 'Pokemon',
      types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
      hp: opts.hp || 300, weaknesses: [], resistances: [],
      abilities: opts.abilities || [],
      attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
      retreat: opts.retreat ?? 1, suffix: opts.suffix,
      evolveFrom: opts.evolveFrom,
    };
    if (opts.eff) state.effects[id] = opts.eff;
    return id;
  };
  sint('x-a');
  sint('x-b');
  sint('x-psi', { types: ['Psychic'] });
  sint('x-tanque', { hp: 300 });
  state.jogadores[0].ativo = inst('x-a');
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst('x-tanque');
  state.jogadores[1].banco = [];
  return state;
}
const basicosPsi = Object.values(cards).filter((c) =>
  c.category === 'Pokemon' && c.stage === 'Basic' &&
  (c.types || []).includes('Psychic')).slice(0, 2).map((c) => c.id);

// ---------- c3 ----------
test('c3 Telepathic com 1 vaga no Banco busca no máximo 1', () => {
  const s = batalha();
  const p = s.jogadores[0];
  p.ativo = inst('x-psi');
  p.banco = [inst('x-b'), inst('x-b'), inst('x-b'), inst('x-b')];
  p.deck = [...basicosPsi, 'x-a', 'x-a'];
  p.mao = [TELEPATHIC];
  // O modal já nasce com max = vagas (1), não 2.
  const r0 = attachEnergy(s, 0, 0, p.ativo.uid);
  assert.equal(r0.precisaEscolha?.tipo, 'buscarNoDeck');
  assert.equal(r0.precisaEscolha?.max, 1);
  assert.deepEqual(p.mao, [TELEPATHIC], 'escolha não aplicada');
  // Resposta com 2 é saneada p/ 1: o outro continua no deck,
  // nada cai na mão.
  const r = attachEnergy(s, 0, 0, p.ativo.uid, { fila: [[0, 1]] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(p.banco.length, 5);
  assert.equal(p.mao.length, 0);
  assert.equal(p.deck.filter((id) => basicosPsi.includes(id)).length, 1,
    'o segundo Básico Psíquico ficou no deck');
});

test('c3 Telepathic com Banco cheio: sem busca, sem embaralhar', () => {
  const s = batalha();
  const p = s.jogadores[0];
  p.ativo = inst('x-psi');
  p.banco = Array.from({ length: 5 }, () => inst('x-b'));
  p.deck = [...basicosPsi, 'x-a', 'x-b'];
  const deckAntes = [...p.deck];
  p.mao = [TELEPATHIC];
  const r = attachEnergy(s, 0, 0, p.ativo.uid);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(p.banco.length, 5);
  assert.equal(p.mao.length, 0, 'buscado não caiu na mão revelada');
  assert.deepEqual(p.deck, deckAntes, 'deck nem foi embaralhado');
  assert.equal(p.ativo.energias.length, 1, 'Energia anexou normal');
});

test('c3 IA com Telepathic e 1 vaga também busca só 1', () => {
  const s = batalha();
  const p = s.jogadores[1];
  s.jogadorAtual = 1;
  p.ativo = inst('x-psi');
  p.banco = Array.from({ length: 4 }, () => inst('x-b'));
  p.deck = [...basicosPsi, 'x-a'];
  p.mao = [TELEPATHIC];
  const r = attachEnergy(s, 1, 0, p.ativo.uid);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(p.banco.length, 5);
  assert.equal(p.mao.length, 0);
});

test('c3 busca p/ o Banco em geral respeita as vagas (Poffin)', () => {
  const s = batalha();
  const p = s.jogadores[0];
  p.banco = Array.from({ length: 4 }, () => inst('x-b'));
  const pequenos = Object.values(cards).filter((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic' &&
    (c.hp || 999) <= 70).slice(0, 2).map((c) => c.id);
  p.deck = [...pequenos, 'x-a'];
  p.mao = ['me01-167']; // Buddy-Buddy Poffin: até 2 p/ o Banco
  const r = playTrainer(s, 0, 0, { fila: [[0, 1]] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(p.banco.length, 5, 'só 1 vaga, só 1 baixou');
  assert.equal(p.mao.length, 0);
});

// ---------- c7 ----------
const geral = (s, id, i = 0) =>
  treinadorSemAlvoGeral(s, i, effectDef(s, id));

test('c7 Carmine/Larry e busca/compra com deck vazio: motor bloqueia',
  () => {
    for (const id of ['sv06-145', 'sv08.5-115', 'sv09-146',
      'me03-080', 'sv08.5-093', 'me03-079', 'sv05-143']) {
      const s = batalha();
      const p = s.jogadores[0];
      p.deck = [];
      p.mao = [id, 'x-a'];
      assert.equal(geral(s, id), true, `${cards[id].name} sem alvo`);
      const r = playTrainer(s, 0, 0, { fila: [[0]] });
      assert.equal(r.ok, false, `${cards[id].name} bloqueado`);
      assert.ok(p.mao.includes(id), 'carta continua na mão');
      assert.equal(p.apoiadorUsado, false);
    }
    // Com deck, Carmine joga normal.
    const s = batalha();
    const p = s.jogadores[0];
    p.deck = Array(10).fill('x-a');
    p.mao = ['sv06-145', 'x-b'];
    assert.equal(geral(s, 'sv06-145'), false);
    assert.ok(playTrainer(s, 0, 0).ok);
    assert.equal(p.mao.length, 5);
  });

test('c7 comprar-por-contagem e Gwynn com deck vazio, mesmo com alvo',
  () => {
    // Awakening Drum com Ancient em jogo.
    let s = batalha();
    s.markers['x-a'] = ['Ancient'];
    s.jogadores[0].deck = [];
    assert.equal(geral(s, 'sv05-141'), true, 'Drum deck vazio');
    s.jogadores[0].deck = ['x-a'];
    assert.equal(geral(s, 'sv05-141'), false, 'Drum com deck');
    // Jett com Mega ex do oponente em jogo.
    s = batalha();
    s.cards['x-mega'] = { ...s.cards['x-a'], id: 'x-mega',
      name: 'Mega X ex', suffix: 'ex' };
    s.jogadores[1].banco = [inst('x-mega')];
    s.jogadores[0].deck = [];
    assert.equal(geral(s, 'me05-079'), true, 'Jett deck vazio');
    // Morty com Banco do oponente.
    s.jogadores[1].banco = [inst('x-b')];
    assert.equal(geral(s, 'sv05-155'), true, 'Morty deck vazio');
    // Gwynn com Pokémon sem Caixa de Regras na mão.
    s = batalha();
    s.jogadores[0].deck = [];
    s.jogadores[0].mao = ['me05-078', 'x-a'];
    assert.equal(geral(s, 'me05-078'), true, 'Gwynn deck vazio');
    // Mela sem Energia de Fogo Básica no descarte: nem anexa
    // nem compra, mesmo com deck.
    s = batalha();
    s.jogadores[0].deck = ['x-a', 'x-a'];
    assert.equal(geral(s, 'sv08.5-140'), true, 'Mela sem alvo');
    s.jogadores[0].descarte = [FOGO];
    assert.equal(geral(s, 'sv08.5-140'), false, 'Mela com alvo');
  });

test('c7 outro benefício real não bloqueia com deck vazio', () => {
  // Emma revela a mão do oponente (informação) além de comprar.
  let s = batalha();
  s.jogadores[0].deck = [];
  assert.equal(geral(s, 'me04-077'), false, 'Emma revela');
  // Perrin embaralha Pokémon da mão no deck antes de buscar.
  s.jogadores[0].mao = ['sv06-160', 'x-a'];
  assert.equal(geral(s, 'sv06-160'), false, 'Perrin troca');
  // Surfer troca o Ativo além de comprar até ter 5.
  s.jogadores[0].banco = [inst('x-b')];
  assert.equal(geral(s, 'me02.5-200'), false, 'Surfer troca');
  // Lillie/Lacey embaralham a mão no deck: com outras cartas na
  // mão há compra mesmo de deck vazio; só com ela, não.
  s = batalha();
  s.jogadores[0].deck = [];
  s.jogadores[0].mao = ['me01-119', 'x-a', 'x-b'];
  assert.equal(geral(s, 'me01-119'), false, 'Lillie com mão');
  s.jogadores[0].mao = ['me01-119'];
  assert.equal(geral(s, 'me01-119'), true, 'Lillie sozinha');
  s.jogadores[0].mao = ['sv07-139'];
  assert.equal(geral(s, 'sv07-139'), true, 'Lacey sozinha');
  // Judge: oponente com mão embaralha/compra; ninguém com mão
  // nem deck, sem efeito.
  s = batalha();
  s.jogadores[0].deck = [];
  s.jogadores[1].deck = [];
  s.jogadores[0].mao = ['me03-076'];
  s.jogadores[1].mao = ['x-a'];
  assert.equal(geral(s, 'me03-076'), false, 'Judge mexe na mão dele');
  s.jogadores[1].mao = [];
  assert.equal(geral(s, 'me03-076'), true, 'Judge sem mão nem deck');
  // Tyme: se o oponente acertar o HP, ELE compra — deck dele
  // com carta mantém a carta jogável; os dois vazios, não.
  s = batalha();
  s.jogadores[0].deck = [];
  s.jogadores[0].mao = ['sv08-190', 'x-a'];
  s.jogadores[1].deck = ['x-a'];
  assert.equal(geral(s, 'sv08-190'), false, 'Tyme ele pode comprar');
  s.jogadores[1].deck = [];
  assert.equal(geral(s, 'sv08-190'), true, 'Tyme decks vazios');
});

test('c7 IA não tenta comprar/buscar com deck vazio', () => {
  const s = batalha();
  s.jogadorAtual = 1;
  const p = s.jogadores[1];
  p.deck = [];
  p.mao = ['sv09-146']; // Brock's Scouting
  p.energiaAnexada = true;
  p.ativo.condicoes = { paralisado: true };
  const acao = aiNextAction(s, 1, { dificuldade: 'dificil' });
  assert.notEqual(acao?.carta, 'sv09-146');
  assert.ok(p.mao.includes('sv09-146'), 'Brock continua na mão da IA');
});

test('c7 Estádio ativável de compra/busca não ativa sem efeito', () => {
  const s = batalha();
  const p = s.jogadores[0];
  p.deck = [];
  p.mao = ['x-a', 'x-b'];
  s.estadio = 'me04-080'; // Prism Tower: descarta 2, compra 1
  assert.equal(stadiumUsable(s, 0), false, 'Prism deck vazio');
  p.deck = ['x-a'];
  assert.equal(stadiumUsable(s, 0), true, 'Prism com deck');
  // Fossil Quarry busca p/ o Banco: Banco cheio não ativa.
  s.estadio = 'me05-076';
  p.banco = Array.from({ length: 5 }, () => inst('x-b'));
  assert.equal(stadiumUsable(s, 0), false, 'Quarry Banco cheio');
  p.banco = p.banco.slice(0, 4);
  assert.equal(stadiumUsable(s, 0), true, 'Quarry com vaga');
});

// ---------- c10 ----------
test('c10 Ancient Bulwark conta unidades, não cartas', () => {
  const montar = (energias, bancoAtacante = []) => {
    const s = batalha();
    s.jogadores[0].ativo = inst('x-tanque');
    s.jogadores[0].banco = [inst(BASTIODON)];
    s.jogadores[1].ativo = inst('x-a', { energias });
    s.jogadores[1].banco = bancoAtacante;
    s.jogadorAtual = 1;
    return s;
  };
  const dano = (s) => {
    assert.ok(attack(s, 1, 0).ok);
    return s.jogadores[0].ativo.dano;
  };
  // 2 cartas, 3 unidades (Team Rocket's vale 2 + Básica): fura.
  let s = montar([en(TR_ENERGIA, 'Psychic', 2), en(FOGO, 'Fire')]);
  assert.equal(unidadesEnergiaAnexadas(s, s.jogadores[1].ativo), 3);
  assert.equal(danoEstimadoContraAlvo(s, 1, s.jogadores[1].ativo, 0,
    s.jogadores[0].ativo, 0, 40), 40, 'estimativa também fura');
  assert.equal(dano(s), 40);
  // 1 carta, 2 unidades: previne.
  s = montar([en(TR_ENERGIA, 'Psychic', 2)]);
  assert.equal(dano(s), 0);
  // 2 Básicas: previne (controle).
  s = montar([en(FOGO, 'Fire'), en(FOGO, 'Fire')]);
  assert.equal(dano(s), 0);
  // Básica de Grama dobrada pelo Wild Growth do atacante:
  // 1 carta = 2 unidades previne; 2 cartas = 4 unidades fura.
  s = montar([en(GRAMA, 'Grass')], [inst(MEGANIUM)]);
  assert.equal(unidadesEnergiaAnexadas(s, s.jogadores[1].ativo), 2);
  assert.equal(dano(s), 0);
  s = montar([en(GRAMA, 'Grass'), en(GRAMA, 'Grass')],
    [inst(MEGANIUM)]);
  assert.equal(unidadesEnergiaAnexadas(s, s.jogadores[1].ativo), 4);
  assert.equal(dano(s), 40);
});

// ---------- c11 ----------
function cenarioFlygonHumano() {
  const s = batalha();
  const p = s.jogadores[0];
  const opp = s.jogadores[1];
  p.ativo = inst(FLYGON, { dano: 140 }); // 150 HP, Hit de 40 nocauteia
  p.banco = [inst('x-b')];
  p.deck = Array(10).fill('x-a');
  p.mao = [];
  opp.ativo = inst('x-a');
  opp.banco = [];
  opp.deck = ['x-a', 'x-b', 'x-a', 'x-b'];
  opp.mao = [];
  s.jogadorAtual = 1;
  return s;
}

test('c11 Sandy Flapping humano escolhe: pular não descarta', () => {
  const s = cenarioFlygonHumano();
  const opp = s.jogadores[1];
  assert.ok(attack(s, 1, 0).ok);
  assert.equal(s.pendente?.tipo, 'gatilhoHabilidade');
  assert.equal(s.pendente?.aoNocaute, true);
  assert.equal(s.pendente?.jogador, 0);
  assert.equal(s.pendente?.carta, FLYGON);
  assert.equal(opp.deck.length, 4, 'nada descartado antes da escolha');
  assert.ok(resolvePending(s, 'pular').ok);
  assert.equal(opp.deck.length, 4, 'pular mantém o deck dele');
  // Depois da escolha vem a promoção; resolvida, o turno passa.
  assert.equal(s.pendente?.tipo, 'promover');
  assert.ok(resolvePending(s, s.jogadores[0].banco[0].uid).ok);
  assert.equal(s.jogadorAtual, 0);
  assert.equal(s.pendente, null);
});

test('c11 Sandy Flapping humano escolhe: usar descarta o topo 2', () => {
  const s = cenarioFlygonHumano();
  const opp = s.jogadores[1];
  assert.ok(attack(s, 1, 0).ok);
  assert.ok(resolvePending(s, 'usar').ok);
  assert.deepEqual(opp.deck, ['x-a', 'x-b']);
  assert.deepEqual(opp.descarte.slice(-2), ['x-a', 'x-b']);
  assert.equal(s.pendente?.tipo, 'promover');
});

test('c11 Sandy Flapping IA usa na hora; deck vazio nem pergunta', () => {
  // Flygon da IA nocauteado pelo humano: usa pelo critério.
  let s = batalha();
  s.jogadores[0].ativo = inst('x-a');
  s.jogadores[0].deck = ['x-a', 'x-b', 'x-a', 'x-b'];
  s.jogadores[0].mao = [];
  s.jogadores[1].ativo = inst(FLYGON, { dano: 140 });
  s.jogadores[1].banco = [inst('x-b')];
  s.jogadores[1].deck = Array(10).fill('x-a');
  assert.ok(attack(s, 0, 0).ok);
  assert.equal(s.jogadores[0].deck.length, 2, 'IA descartou o topo');
  assert.notEqual(s.pendente?.aoNocaute, true);
  // Deck do atacante vazio: humano nem é perguntado.
  s = cenarioFlygonHumano();
  s.jogadores[1].deck = [];
  assert.ok(attack(s, 1, 0).ok);
  assert.equal(s.pendente?.tipo, 'promover');
  // Pendente retomado da IA: aiResolvePending usa o critério.
  s = batalha();
  s.jogadores[0].deck = ['x-a', 'x-b', 'x-a'];
  s.pendente = { tipo: 'gatilhoHabilidade', jogador: 1,
    uid: 'sumiu', habIndex: 0, carta: FLYGON,
    opcoes: ['usar', 'pular'], aoNocaute: true };
  aiResolvePending(s);
  assert.equal(s.jogadores[0].deck.length, 1);
  assert.equal(s.pendente, null);
});

// ---------- c12 ----------
test('c12 Wild Growth: 1 Grama Básica paga recuo 2', () => {
  const montar = (banco) => {
    const s = batalha();
    s.cards['x-recuo2'] = { ...s.cards['x-a'], id: 'x-recuo2',
      retreat: 2 };
    const p = s.jogadores[0];
    p.ativo = inst('x-recuo2', { energias: [en(GRAMA, 'Grass')] });
    p.banco = banco;
    return s;
  };
  // Com Meganium no Banco: recua descartando só a Grama.
  let s = montar([inst(MEGANIUM), inst('x-b')]);
  const destino = s.jogadores[0].banco[1].uid;
  assert.equal(unidadesEnergiaAnexadas(s, s.jogadores[0].ativo), 2);
  assert.ok(retreat(s, 0, destino).ok);
  assert.equal(s.jogadores[0].ativo.id, 'x-b');
  assert.ok(s.jogadores[0].descarte.includes(GRAMA));
  // Sem Meganium: 1 unidade não paga recuo 2.
  s = montar([inst('x-b')]);
  assert.equal(retreat(s, 0, s.jogadores[0].banco[0].uid).ok, false);
  // Meganium suprimida pelo Estádio: não dobra nem no recuo.
  s = montar([inst(MEGANIUM), inst('x-b')]);
  s.estadio = 'me06-094'; // Evoluções sem Habilidades
  assert.equal(unidadesEnergiaAnexadas(s, s.jogadores[0].ativo), 1);
  assert.equal(retreat(s, 0, s.jogadores[0].banco[1].uid).ok, false);
});

test('c12 pagamento do recuo: escolha carta a carta com o dobro', () => {
  const montar = () => {
    const s = batalha();
    s.cards['x-recuo2'] = { ...s.cards['x-a'], id: 'x-recuo2',
      retreat: 2 };
    const p = s.jogadores[0];
    p.ativo = inst('x-recuo2', {
      energias: [en(GRAMA, 'Grass'), en(FOGO, 'Fire')],
    });
    p.banco = [inst(MEGANIUM), inst('x-b')];
    return s;
  };
  // Escolher a Grama dobrada paga sozinha; o Fogo fica.
  let s = montar();
  let r = retreat(s, 0, s.jogadores[0].banco[1].uid,
    { fila: [[0]] });
  assert.ok(r.ok, JSON.stringify(r));
  const exAtivo = s.jogadores[0].banco
    .find((b) => b.id === 'x-recuo2');
  assert.deepEqual(exAtivo.energias.map((e) => e.id), [FOGO]);
  // Sem resposta, pergunta qual Energia paga (modal existente).
  s = montar();
  r = retreat(s, 0, s.jogadores[0].banco[1].uid);
  assert.equal(r.precisaEscolha?.tipo, 'descartarEnergiaSi');
  // Escolher o Fogo primeiro (1 unidade) consome a Grama também:
  // a segunda carta é a única restante, sem pergunta nova.
  r = retreat(s, 0, s.jogadores[0].banco[1].uid, { fila: [[1]] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(s.jogadores[0].banco
    .find((b) => b.id === 'x-recuo2').energias.length, 0);
});

test('c12 IA recua pagando com a Grama dobrada e ataca', () => {
  const s = batalha();
  s.cards['x-fraco'] = { ...s.cards['x-a'], id: 'x-fraco',
    types: ['Grass'], retreat: 2,
    attacks: [{ name: 'Hit', cost: ['Fire', 'Fire'], damage: 40 }] };
  s.cards['x-pronto'] = { ...s.cards['x-a'], id: 'x-pronto',
    attacks: [{ name: 'Hit', cost: [], damage: 100 }] };
  const p = s.jogadores[1];
  s.jogadorAtual = 1;
  p.ativo = inst('x-fraco', { energias: [en(GRAMA, 'Grass')] });
  p.banco = [inst(MEGANIUM), inst('x-pronto')];
  p.mao = [];
  p.deck = Array(10).fill('x-a');
  s.jogadores[0].ativo = inst('x-tanque');
  aiTakeTurn(s, 1, { dificuldade: 'dificil' });
  assert.equal(p.ativo.id, 'x-pronto', 'IA recuou p/ o pronto');
  assert.ok(p.descarte.includes(GRAMA), 'Grama pagou o recuo');
  assert.equal(s.jogadores[0].ativo.dano, 100, 'pronto atacou');
});

test('c12 IA anexa a Grama que destrava o recuo dobrado', () => {
  const s = batalha();
  s.cards['x-fraco'] = { ...s.cards['x-a'], id: 'x-fraco',
    types: ['Grass'], retreat: 2,
    attacks: [{ name: 'Hit', cost: ['Fire', 'Fire'], damage: 40 }] };
  s.cards['x-pronto'] = { ...s.cards['x-a'], id: 'x-pronto',
    attacks: [{ name: 'Hit', cost: [], damage: 100 }] };
  const p = s.jogadores[1];
  s.jogadorAtual = 1;
  p.ativo = inst('x-fraco');
  p.banco = [inst(MEGANIUM), inst('x-pronto')];
  p.mao = [GRAMA];
  p.deck = Array(10).fill('x-a');
  s.jogadores[0].ativo = inst('x-tanque');
  aiTakeTurn(s, 1, { dificuldade: 'dificil' });
  assert.equal(p.ativo.id, 'x-pronto',
    'anexou a Grama no Ativo, recuou e trocou');
  assert.ok(p.descarte.includes(GRAMA));
  assert.equal(s.jogadores[0].ativo.dano, 100);
});
