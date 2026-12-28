// Auditoria Rival/progressão da Carreira (2026-12-28): três decks
// só do inventário, troca sem aviso com reavaliação só na aba do
// Rival/batalha, inventário crescendo com pacotes espelhados,
// decks sempre válidos e save parcial/malformado sem derrubar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  inicializarRival, normalizarRival, registrarPacoteRival,
  montarDeckRival, montarDeckCompetitivoRival, montarTresDecksRival,
  escolherDeckRival, evoluirDeckRival, reavaliarDecksRival,
  marcarReavaliacaoPendenteRival, rivalReavaliacaoPendente,
  aplicarTrocaRival, validarTrocaRival, cartasTrocaveisJogador,
  excedenteCopiasJogador, resumoProgressoRival, deckDentroDoInventario,
  normalizarDeckEscolhidoRival,
} from '../jogo/js/core/rival.js';
import { openPack, collectionCount } from '../jogo/js/core/packs.js';
import { validateDeck } from '../jogo/js/core/decks.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const starters = read('../jogo/data/decks-iniciais.json');
const listasRaw = read('../jogo/data/decks-competitivos.json');
const listas = Array.isArray(listasRaw) ? listasRaw : listasRaw.listas;

const total = (cartas) => cartas.reduce((s, e) => s + e.quantidade, 0);
const inv = (o) => Object.fromEntries(
  Object.entries(o).map(([k, v]) => [k, { normal: v }]));

// Catálogo sintético mínimo p/ regras precisas.
const P = (id, name, extra = {}) => ({
  id, name, category: 'Pokemon', stage: 'Basic', hp: 200,
  types: ['Fire'], rarity: 'Double rare', suffix: 'EX',
  regulationMark: 'J',
  attacks: [{ cost: ['Fire'], name: 'Brasa', damage: 200 }],
  retreat: 1, ...extra,
});
const T = (id, name, extra = {}) => ({
  id, name, category: 'Trainer', trainerType: 'Supporter',
  rarity: 'Uncommon', regulationMark: 'J', effect: 'Draw 3 cards.',
  ...extra,
});
const ENERGIA_FOGO = {
  id: 'mee-002', name: 'Fire Energy', category: 'Energy',
  energyType: 'Basic', basicEnergy: true, types: ['Fire'],
  rarity: 'Common',
};

test('garantia de Básicos respeita o teto de 4 por nome (mesmo nome multi-estágio)', () => {
  // Greninja ex Básico + Greninja ex Estágio 2: a garantia de
  // Básicos alocava direto e punha 4 do Básico sobre 2 do
  // Estágio 2 (6 cópias do nome, deck inválido).
  const catalogo = {
    'mee-002': ENERGIA_FOGO,
    'g-b': P('g-b', 'Greninja ex', {
      hp: 60, rarity: 'Common', suffix: '',
      attacks: [{ cost: ['Fire'], damage: 10 }],
    }),
    'g-0': P('g-0', 'Froakie', {
      hp: 60, rarity: 'Common', suffix: '',
      attacks: [{ cost: ['Fire'], damage: 10 }],
    }),
    'g-1': P('g-1', 'Frogadier', {
      stage: 'Stage 1', evolveFrom: 'Froakie', hp: 100,
    }),
    'g-2': P('g-2', 'Greninja ex', {
      stage: 'Stage 2', evolveFrom: 'Frogadier', hp: 340,
      attacks: [{ cost: ['Fire'], damage: 300 }],
    }),
  };
  for (let i = 0; i < 14; i++) catalogo['t' + i] = T('t' + i, 'Apoiador ' + i);
  const inventario = inv({
    'g-b': 4, 'g-0': 4, 'g-1': 4, 'g-2': 4,
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => ['t' + i, 4])),
  });
  const montagem = montarDeckRival({
    inventario, tipo: 'fogo', cardsById: catalogo,
  });
  assert.equal(montagem.total, 60);
  assert.equal(montagem.validacao.valido, true,
    montagem.validacao.erros.join(','));
  const greninja = montagem.cartas
    .filter((e) => e.id === 'g-b' || e.id === 'g-2')
    .reduce((s, e) => s + e.quantidade, 0);
  assert.ok(greninja <= 4, `Greninja ex x${greninja}`);
});

test('Competitivo: lista com fóssil que ele tem inteira sai com fidelidade 1', () => {
  // A evolução do fóssil era processada antes do fóssil (Treinador)
  // e virava falta, mesmo com a lista completa no inventário.
  const catalogo = {
    'mee-002': ENERGIA_FOGO,
    fos: T('fos', 'Antique Fossil', {
      trainerType: 'Item',
      effect: 'Play this card as if it were a 60-HP Basic Pokémon.',
    }),
    ev: P('ev', 'Fossilmon', {
      stage: 'Stage 1', evolveFrom: 'Antique Fossil', hp: 250,
    }),
    b1: P('b1', 'Basico Forte'),
  };
  for (let i = 0; i < 10; i++) catalogo['t' + i] = T('t' + i, 'Apoiador ' + i);
  const lista = {
    id: 'l1', arquetipo: 'Fossil',
    cartas: [
      { id: 'fos', quantidade: 4 }, { id: 'ev', quantidade: 4 },
      { id: 'b1', quantidade: 4 },
      ...Array.from({ length: 10 }, (_, i) => ({ id: 't' + i, quantidade: 4 })),
      { id: 'mee-002', quantidade: 8 },
    ],
  };
  const inventario = inv({
    fos: 4, ev: 4, b1: 4,
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['t' + i, 4])),
  });
  const candidato = montarDeckCompetitivoRival({
    inventario, tipo: 'fogo', cardsById: catalogo,
    listasCompetitivas: [lista],
  });
  assert.ok(candidato);
  assert.equal(candidato.fidelidade, 1);
  assert.equal(candidato.total, 60);
  assert.equal(candidato.validacao.valido, true);
});

test('evoluir sem contexto: deckEscolhido vira Favorito e pendência fica marcada', () => {
  const rival = inicializarRival({
    tipoJogador: 'grama', starterDecks: starters,
    cardsById: cards, efeitos,
  });
  rival.deckEscolhido = { tipo: 'modular' };
  rival.reavaliacaoPendente = false;
  const evoluido = evoluirDeckRival(rival, { cardsById: cards, efeitos });
  assert.equal(evoluido.rival.deckEscolhido.tipo, 'favorito');
  assert.equal(evoluido.rival.reavaliacaoPendente, true);
  // Sem catálogo também não finge que reconstruiu.
  const semCatalogo = evoluirDeckRival(
    { ...rival, reavaliacaoPendente: false }, {});
  assert.equal(semCatalogo.rival.reavaliacaoPendente, true);
  assert.equal(semCatalogo.montagem, null);
});

test('pacote/troca sem catálogo marcam pendência (deck não fica velho em silêncio)', () => {
  const rival = inicializarRival({
    tipoJogador: 'grama', starterDecks: starters, cardsById: cards,
  });
  assert.equal(rival.reavaliacaoPendente, false);
  const pacote = registrarPacoteRival(rival, { itens: [{ id: 'x-1' }] }, {});
  assert.equal(pacote.rival.reavaliacaoPendente, true);
  assert.equal(pacote.rival.reavaliacaoGatilho, 'pacote');

  const catalogo = { 'mee-002': ENERGIA_FOGO, a: T('a', 'A'), b: T('b', 'B') };
  const troca = aplicarTrocaRival({
    rival: {
      tipo: 'fogo', deck: [], inventario: {},
      excedentes: { a: { normal: 1 } }, reavaliacaoPendente: false,
    },
    colecaoJogador: { b: { normal: 2 } },
    ofertaRival: { id: 'a' }, ofertaJogador: { id: 'b' },
    cardsById: catalogo,
  });
  assert.equal(troca.ok, true);
  // Sem contexto remontou o Favorito: escolhido coerente + pendente.
  assert.equal(troca.rival.deckEscolhido.tipo, 'favorito');
  assert.equal(troca.rival.reavaliacaoPendente, true);
});

test('save malformado nos campos do Rival não derruba nem inventa carta', () => {
  const rival = normalizarRival({
    nome: { x: 1 }, tipo: { x: 1 },
    deck: { id: 'x', quantidade: 4 },
    deckAnterior: { id: 'y' },
    inventario: [{ normal: 2 }], excedentes: 'abc',
    historicoPacotes: [null, 'x', { cartas: 'y', novas: 'z' }],
    historicoTrocas: [null],
    pacotesCredito: 1e308,
    estatisticas: { pacotesAbertos: 1e308, vitorias: 'x', derrotas: -3 },
    deckEscolhido: {
      tipo: 'competitivo', arquetipo: { x: 1 }, listaId: 42,
      gatilho: {}, confronto: [], avaliacoes: [1, 2],
    },
    reavaliacaoGatilho: { x: 1 },
  });
  assert.equal(rival.nome, 'Rival');
  assert.equal(rival.tipo, null);
  assert.deepEqual(rival.deck, []);
  assert.equal(rival.deckAnterior, null);
  assert.deepEqual(rival.inventario, {});
  assert.equal(rival.historicoPacotes.length, 1);
  assert.equal(rival.historicoTrocas.length, 0);
  assert.equal(rival.pacotesCredito, Number.MAX_SAFE_INTEGER);
  assert.equal(rival.estatisticas.pacotesAbertos, Number.MAX_SAFE_INTEGER);
  assert.equal(rival.estatisticas.vitorias, 0);
  assert.equal(rival.estatisticas.derrotas, 0);
  assert.deepEqual(rival.deckEscolhido, {
    tipo: 'competitivo', arquetipo: null, listaId: null,
    gatilho: null, confronto: null, avaliacoes: null,
  });
  assert.equal(rival.reavaliacaoGatilho, null);
  // Resumo da aba do Rival com esse histórico não lança.
  const resumo = resumoProgressoRival(rival, { cardsById: cards });
  assert.equal(resumo.deck.total, 0);
  assert.deepEqual(resumo.cartasNovasRecentes, []);
  // Deck como texto não vira uma carta por letra; quantidade
  // gigante tem teto seguro (soma não vira Infinity/null no JSON).
  assert.deepEqual(normalizarRival({ deck: 'abc' }).deck, []);
  const gigante = normalizarRival({
    deck: [{ id: 'a', quantidade: 1e308 }, { id: 'b', quantidade: 1e308 }],
  });
  assert.ok(Number.isFinite(total(gigante.deck)));
  assert.deepEqual(normalizarDeckEscolhidoRival(null).tipo, 'favorito');
});

test('pacote espelhado: quantidade zero/negativa não inventa, gigante tem teto', () => {
  const base = { tipo: 'fogo', deck: [], inventario: {} };
  const r = registrarPacoteRival(base, {
    itens: [
      { id: 'a', quantidade: -5 }, { id: 'b', quantidade: 0 },
      { id: 'c', quantidade: 2.9 }, { id: 'd' },
    ],
  }, { cardsById: cards });
  assert.equal(collectionCount(r.rival.inventario, 'a'), 0);
  assert.equal(collectionCount(r.rival.inventario, 'b'), 0);
  assert.equal(collectionCount(r.rival.inventario, 'c'), 2);
  assert.equal(collectionCount(r.rival.inventario, 'd'), 1);
  const gigante = registrarPacoteRival(base, {
    itens: [{ id: 'a', quantidade: 1e9 }],
  }, {});
  assert.ok(gigante.rival.historicoPacotes[0].cartas.length <= 10000);
  assert.ok(Number.isFinite(gigante.rival.estatisticas.cartasRecebidas));
  // Itens como objeto não lançam.
  assert.doesNotThrow(() => registrarPacoteRival(base, { itens: { id: 'a' } }, {}));
});

test('troca com favoritos/decks/coleção malformados não lança', () => {
  assert.deepEqual(
    cartasTrocaveisJogador({ colecaoJogador: [{ normal: 2 }] }), []);
  assert.doesNotThrow(() => cartasTrocaveisJogador({
    colecaoJogador: { a: { normal: 2 } }, decksJogador: {}, favoritos: {},
  }));
  assert.equal(excedenteCopiasJogador({ a: { normal: 5 } }, {}, 'a'), 1);
  const validacao = validarTrocaRival({
    rival: { excedentes: { a: { normal: 1 } } },
    colecaoJogador: { b: { normal: 1 } }, favoritos: {},
    decksJogador: {}, ofertaRival: { id: 'a' }, ofertaJogador: { id: 'b' },
  });
  assert.ok(Array.isArray(validacao.erros));
  assert.deepEqual(validarTrocaRival({
    ofertaRival: { id: 42 }, ofertaJogador: { id: 'b' },
  }).erros, ['ofertaInvalida']);
});

test('escolha com confronto NaN não trava o deck atual', () => {
  const escolha = escolherDeckRival({
    favorito: {
      tipo: 'favorito', total: 60, confronto: NaN,
      validacao: { valido: true },
    },
    modular: {
      tipo: 'modular', total: 60, confronto: 900,
      validacao: { valido: true },
    },
  }, 'favorito');
  assert.equal(escolha.escolhido.tipo, 'modular');
  assert.equal(escolha.trocou, true);
});

test('biblioteca/deck do jogador malformados não derrubam os três decks', () => {
  assert.equal(montarDeckCompetitivoRival({
    inventario: {}, cardsById: cards, listasCompetitivas: { length: 1 },
  }), null);
  assert.equal(montarDeckCompetitivoRival({
    inventario: {}, cardsById: cards,
    listasCompetitivas: [{ id: 'l', cartas: { id: 'x' } }],
  }), null);
  const tres = montarTresDecksRival({
    inventario: 'abc', tipo: 'fogo', cardsById: cards,
    deckJogador: { id: 'x' }, listasCompetitivas: {},
  });
  assert.equal(tres.favorito.total, 60);
  assert.equal(tres.competitivo, null);
});

test('progressão: carreira nova, 200 pacotes espelhados, três decks válidos só do inventário', () => {
  let rival = inicializarRival({
    tipoJogador: 'grama', starterDecks: starters,
    cardsById: cards, efeitos,
  });
  assert.equal(total(rival.deck), 60);
  assert.equal(rivalReavaliacaoPendente(rival), false);
  let seed = 7;
  const rng = () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 200; i++) {
    const itens = openPack({ cardsById: cards, setId: 'me06', rng });
    rival = registrarPacoteRival(rival, { itens, colecao: 'me06' }, {
      cardsById: cards, efeitos, adiarReavaliacao: true,
    }).rival;
  }
  // Inventário teto de 4/carta; excedente é o que ele oferece.
  for (const id of Object.keys(rival.inventario)) {
    assert.ok(collectionCount(rival.inventario, id) <= 4, id);
  }
  assert.equal(rival.estatisticas.pacotesAbertos, 200);
  // Ação só marca pendência: deck em uso continua o gravado até
  // entrar na aba do Rival ou começar a batalha contra ele.
  assert.equal(rivalReavaliacaoPendente(rival), true);
  const reavaliado = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: starters.grama.cartas,
    listasCompetitivas: listas, gatilho: 'aba-rival',
  });
  assert.equal(reavaliado.rival.reavaliacaoPendente, false);
  assert.equal(total(reavaliado.rival.deck), 60);
  assert.equal(
    deckDentroDoInventario(reavaliado.rival.deck, rival.inventario, cards).ok,
    true);
  for (const tipo of ['favorito', 'modular', 'competitivo']) {
    const candidato = reavaliado.candidatos[tipo];
    // d5: Competitivo abaixo da fidelidade mínima não concorre
    // (null); Favorito/Modular sempre existem.
    if (tipo === 'competitivo' && !candidato) continue;
    assert.ok(candidato, tipo);
    assert.equal(candidato.total, 60, tipo);
    assert.equal(candidato.validacao.valido, true,
      `${tipo}: ${candidato.validacao.erros.join(',')}`);
    assert.equal(
      deckDentroDoInventario(candidato.cartas, rival.inventario, cards).ok,
      true, tipo);
  }
  // Marcar pendente não troca o deck nem avisa nada por si só.
  const marcado = marcarReavaliacaoPendenteRival(
    reavaliado.rival, 'deck-ativo');
  assert.deepEqual(marcado.deck, reavaliado.rival.deck);
  assert.equal(marcado.deckEscolhido.tipo, reavaliado.rival.deckEscolhido.tipo);
});

test('inventário vazio/pequeno: sem candidato válido mantém o deck e a pendência', () => {
  // Sem nenhum Básico no inventário não há deck válido só do
  // inventário + Energia Básica: não inventa carta, mantém o
  // gravado e a pendência p/ quando ele tiver cartas.
  const vazio = reavaliarDecksRival(
    { tipo: 'fogo', deck: [], inventario: {}, reavaliacaoPendente: true },
    { cardsById: cards, efeitos });
  assert.equal(vazio.motivo, 'sem-candidato-valido');
  assert.deepEqual(vazio.rival.deck, []);
  assert.equal(vazio.rival.reavaliacaoPendente, true);
  // Um Básico só já fecha deck válido de 60 (resto Energia Básica).
  const basico = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && /basic/i.test(c.stage || ''));
  const pequeno = reavaliarDecksRival({
    tipo: 'fogo', deck: [], reavaliacaoPendente: true,
    inventario: { [basico.id]: { normal: 1 } },
  }, { cardsById: cards, efeitos });
  assert.ok(pequeno.escolhido);
  assert.equal(total(pequeno.rival.deck), 60);
  assert.equal(validateDeck(pequeno.rival.deck, {
    cardsById: cards,
    colecao: pequeno.rival.inventario, exigirColecao: true,
  }).valido, true);
});

test('cache dos três decks não vaza mutação do chamador', () => {
  const args = {
    inventario: 'abc', tipo: 'fogo', cardsById: cards,
    deckJogador: { id: 'x' }, listasCompetitivas: {},
  };
  const primeira = montarTresDecksRival(args);
  primeira.favorito.cartas.length = 0;
  const segunda = montarTresDecksRival(args);
  assert.equal(segunda.favorito.total, 60);
  assert.ok(segunda.favorito.cartas.length > 0);
});
