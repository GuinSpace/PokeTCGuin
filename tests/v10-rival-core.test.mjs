// v1.0 — núcleo do rival da Carreira (jogo/js/core/rival.js):
// inicialização a partir do deck inicial, pacote espelhado, montagem/
// evolução do deck só do inventário, troca por raridade com proteção
// das cartas do jogador e resumo de progresso. Funções puras: nada
// muta a entrada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  rivalTypeFor, inicializarRival, normalizarRival, registrarPacoteRival,
  montarDeckRival, evoluirDeckRival, pontuarCartaRival, forcaDeckRival,
  diferencaDecks, excedentesTrocaveisRival, cartasTrocaveisJogador,
  validarTrocaRival, aplicarTrocaRival, resumoProgressoRival,
} from '../jogo/js/core/rival.js';
import { openPack, collectionCount } from '../jogo/js/core/packs.js';
import { validateDeck, isBasicEnergyEntry } from '../jogo/js/core/decks.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const starters = read('../jogo/data/decks-iniciais.json');

const multiset = (cartas) => cartas
  .map((e) => `${e.id}x${e.quantidade}`).sort();
const totalDeck = (cartas) => cartas.reduce((s, e) => s + e.quantidade, 0);
const qtdNoDeck = (cartas, id) => cartas
  .filter((e) => e.id === id).reduce((s, e) => s + e.quantidade, 0);

function rngSemeado(seed) {
  let estado = seed;
  return () => {
    estado |= 0;
    estado = (estado + 0x6D2B79F5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catálogo sintético p/ regras precisas (linha evolutiva, ACE SPEC,
// órfão sem básico, ataque impagável com a Energia do rival).
function catalogoSintetico() {
  const pokemon = (id, name, extra = {}) => ({
    id, name, category: 'Pokemon', stage: 'Basic', hp: 80,
    types: ['Fire'], rarity: 'Common', regulationMark: 'J',
    attacks: [{ cost: ['Fire'], name: 'Brasa', damage: 30 }],
    retreat: 1, ...extra,
  });
  const treinador = (id, name, extra = {}) => ({
    id, name, category: 'Trainer', trainerType: 'Supporter',
    rarity: 'Uncommon', regulationMark: 'J',
    effect: 'Draw 3 cards.', ...extra,
  });
  return {
    'mee-001': { id: 'mee-001', name: 'Grass Energy', category: 'Energy', energyType: 'Basic', basicEnergy: true, types: ['Grass'], rarity: 'Common' },
    'mee-002': { id: 'mee-002', name: 'Fire Energy', category: 'Energy', energyType: 'Basic', basicEnergy: true, types: ['Fire'], rarity: 'Common' },
    'mee-003': { id: 'mee-003', name: 'Water Energy', category: 'Energy', energyType: 'Basic', basicEnergy: true, types: ['Water'], rarity: 'Common' },
    // Linha forte de Fogo 4/3/3.
    'f-1': pokemon('f-1', 'Brasinha', { hp: 70 }),
    'f-2': pokemon('f-2', 'Brasa', {
      stage: 'Stage 1', evolveFrom: 'Brasinha', hp: 120,
      attacks: [{ cost: ['Fire', 'Colorless'], name: 'Chama', damage: 70 }],
    }),
    'f-3': pokemon('f-3', 'Brasão ex', {
      stage: 'Stage 2', evolveFrom: 'Brasa', hp: 320, rarity: 'Double rare',
      suffix: 'EX',
      attacks: [{ cost: ['Fire', 'Fire'], name: 'Incêndio', damage: 220 }],
    }),
    // Básico forte avulso e básico fraco de preenchimento.
    'f-4': pokemon('f-4', 'Vulcão ex', {
      hp: 220, rarity: 'Double rare', suffix: 'EX',
      attacks: [{ cost: ['Fire', 'Fire', 'Colorless'], name: 'Erupção', damage: 180 }],
    }),
    'f-5': pokemon('f-5', 'Fagulha', { hp: 60, attacks: [{ cost: ['Colorless'], name: 'Faísca', damage: 10 }] }),
    'f-6': pokemon('f-6', 'Cinza', { hp: 90 }),
    // Evolução órfã: o básico dela não está no inventário.
    'f-7': pokemon('f-7', 'Órfão ex', {
      stage: 'Stage 2', evolveFrom: 'Inexistente', hp: 340,
      rarity: 'Ultra Rare', suffix: 'EX',
      attacks: [{ cost: ['Fire'], name: 'Sozinho', damage: 250 }],
    }),
    // Forte, mas o ataque exige Energia de Água: impagável p/ o rival.
    'w-1': pokemon('w-1', 'Maré ex', {
      types: ['Water'], hp: 300, rarity: 'Double rare', suffix: 'EX',
      attacks: [{ cost: ['Water', 'Water'], name: 'Tsunami', damage: 240 }],
    }),
    't-1': treinador('t-1', 'Pesquisadora'),
    't-2': treinador('t-2', 'Buscador', {
      trainerType: 'Item', rarity: 'Common',
      effect: 'Search your deck for a Pokémon, reveal it, and put it into your hand.',
    }),
    't-3': treinador('t-3', 'Troca Rápida', {
      trainerType: 'Item', rarity: 'Common', effect: 'Switch your Active Pokémon with 1 of your Benched Pokémon.',
    }),
    // Dois ACE SPEC diferentes: só 1 pode entrar no deck.
    'ace-1': treinador('ace-1', 'Tambor Supremo', {
      trainerType: 'Item', rarity: 'ACE SPEC Rare', effect: 'Draw a card for each of your Pokémon in play.',
    }),
    'ace-2': treinador('ace-2', 'Bola Suprema', {
      trainerType: 'Item', rarity: 'ACE SPEC Rare', effect: 'Search your deck for a Pokémon and put it onto your Bench.',
    }),
    // Energia Especial de outro tipo: inútil no deck de Fogo.
    'e-1': {
      id: 'e-1', name: 'Energia Molhada', category: 'Energy',
      rarity: 'Rare', regulationMark: 'J', types: ['Water'],
      effect: 'As long as this card is attached to a Pokémon, it provides {W} Energy.',
    },
    'e-2': {
      id: 'e-2', name: 'Energia Ardente', category: 'Energy',
      rarity: 'Rare', regulationMark: 'J', types: ['Fire'],
      effect: 'As long as this card is attached to a Pokémon, it provides {R} Energy.',
    },
  };
}

test('inicializar: tipo forte contra, inventário do deck inicial, deck intacto', () => {
  for (const tipoJogador of ['grama', 'fogo', 'agua']) {
    const rival = inicializarRival({
      nome: 'Azul', tipoJogador, starterDecks: starters,
      cardsById: cards, efeitos,
    });
    assert.equal(rival.tipo, rivalTypeFor(tipoJogador));
    assert.equal(rival.nome, 'Azul');
    assert.deepEqual(rival.historicoPacotes, []);
    assert.deepEqual(rival.historicoTrocas, []);
    assert.equal(rival.deckAnterior, null);
    assert.deepEqual(rival.estatisticas, {
      pacotesAbertos: 0, cartasRecebidas: 0, cartasNovas: 0,
      excedentesGerados: 0, trocas: 0,
    });
    // Inventário = cartas não-Energia do deck inicial dele.
    for (const e of starters[rival.tipo].cartas) {
      if (isBasicEnergyEntry(e.id, cards[e.id])) {
        assert.equal(collectionCount(rival.inventario, e.id), 0, e.id);
      } else {
        assert.equal(collectionCount(rival.inventario, e.id), e.quantidade, e.id);
      }
    }
    // Deck atual sai igual ao inicial (mesmas condições do jogador).
    assert.deepEqual(multiset(rival.deck), multiset(starters[rival.tipo].cartas));
    const validacao = validateDeck(rival.deck, {
      cardsById: cards, colecao: rival.inventario, exigirColecao: true,
    });
    assert.equal(validacao.valido, true, validacao.erros.join(','));
  }
  // Sem catálogo: deck é o inicial como veio.
  const semCatalogo = inicializarRival({
    tipo: 'fogo', deckInicial: starters.fogo,
  });
  assert.deepEqual(multiset(semCatalogo.deck), multiset(starters.fogo.cartas));
});

test('normalizar save antigo: inventário derivado do deck, campos preenchidos', () => {
  const antigo = {
    nome: 'Azul', tipo: 'fogo', inventario: {}, excedentes: {},
    pacotesCredito: 2, deck: starters.fogo.cartas,
    historicoPacotes: [{
      data: '2026-12-20T00:00:00.000Z', colecao: 'me06',
      cartas: ['me06-018'], descartadas: [],
    }],
  };
  const copia = structuredClone(antigo);
  const rival = normalizarRival(antigo, { cardsById: cards });
  assert.deepEqual(antigo, copia, 'entrada intacta');
  assert.ok(Object.keys(rival.inventario).length > 0, 'inventário derivado');
  assert.equal(rival.pacotesCredito, 2);
  assert.equal(rival.estatisticas.pacotesAbertos, 1);
  assert.equal(rival.estatisticas.cartasRecebidas, 1);
  assert.deepEqual(rival.historicoTrocas, []);
  assert.equal(rival.deckAnterior, null);
});

test('pontuação: tipo do rival, ex e Energia Especial do tipo valem mais', () => {
  const catalogo = catalogoSintetico();
  const fogo = pontuarCartaRival(catalogo['f-6'], { tipo: 'fogo' });
  const agua = pontuarCartaRival(catalogo['w-1'], { tipo: 'fogo' });
  assert.ok(fogo > 30);
  assert.ok(agua < fogo, 'ex impagável de outro tipo não domina');
  assert.ok(pontuarCartaRival(catalogo['f-4'], { tipo: 'fogo' })
    > pontuarCartaRival(catalogo['f-5'], { tipo: 'fogo' }));
  assert.ok(pontuarCartaRival(catalogo['e-2'], { tipo: 'fogo' })
    > pontuarCartaRival(catalogo['e-1'], { tipo: 'fogo' }) + 20);
  assert.equal(pontuarCartaRival(catalogo['mee-002'], { tipo: 'fogo' }), 0);
});

test('montar deck: linha completa, ACE SPEC máx. 1, sem órfão nem impagável', () => {
  const catalogo = catalogoSintetico();
  const inventario = {
    'f-1': 4, 'f-2': 3, 'f-3': 3, 'f-4': 2, 'f-5': 4, 'f-6': 4,
    'f-7': 2, 'w-1': 2, 't-1': 4, 't-2': 4, 't-3': 4,
    'ace-1': 1, 'ace-2': 1, 'e-1': 2, 'e-2': 2,
  };
  const montagem = montarDeckRival({
    inventario, tipo: 'fogo', cardsById: catalogo,
  });
  assert.equal(montagem.total, 60);
  assert.equal(montagem.validacao.valido, true, montagem.validacao.erros.join(','));
  assert.equal(montagem.energiaBasica, 'mee-002');
  // Linha evolutiva em quantidades lógicas: básico >= estágio 1 >= 2.
  const [b, s1, s2] = ['f-1', 'f-2', 'f-3'].map((id) => qtdNoDeck(montagem.cartas, id));
  assert.ok(b >= s1 && s1 >= s2 && s2 >= 2, `linha ${b}/${s1}/${s2}`);
  assert.ok(qtdNoDeck(montagem.cartas, 'f-4') >= 1, 'ex avulso entra');
  assert.equal(qtdNoDeck(montagem.cartas, 'f-7'), 0, 'órfão fora');
  assert.equal(qtdNoDeck(montagem.cartas, 'w-1'), 0, 'impagável fora');
  assert.equal(qtdNoDeck(montagem.cartas, 'e-1'), 0, 'Energia de outro tipo fora');
  assert.ok(montagem.composicao.aceSpec <= 1, 'ACE SPEC máx. 1');
  assert.ok(montagem.composicao.basicos >= 8, 'básicos p/ consistência');
  // Só inventário + Energia Básica grátis.
  for (const e of montagem.cartas) {
    if (e.id === 'mee-002') continue;
    assert.ok(e.quantidade <= collectionCount(inventario, e.id), e.id);
  }
  // Determinístico.
  assert.deepEqual(
    montarDeckRival({ inventario, tipo: 'fogo', cardsById: catalogo }).cartas,
    montagem.cartas);
});

test('registrar pacote: inventário/excedentes/histórico/estatísticas e deck novo', () => {
  const catalogo = catalogoSintetico();
  const rival = {
    ...inicializarRival({
      tipo: 'fogo',
      deckInicial: [
        { id: 'f-5', quantidade: 4 }, { id: 'f-6', quantidade: 4 },
        { id: 't-1', quantidade: 4 }, { id: 'mee-002', quantidade: 48 },
      ],
      cardsById: catalogo,
    }),
    pacotesCredito: 1,
  };
  const copia = structuredClone(rival);
  const itens = [
    { id: 'f-5', variante: 'reverse' }, // 5ª cópia: excedente
    { id: 'f-1', variante: 'normal' },
    { id: 'f-2', variante: 'normal' },
    { id: 'f-3', variante: 'foil' }, // nova relevante (Double rare)
    { id: 'mee-002', variante: 'normal' }, // Energia Básica: ignorada
  ];
  const r = registrarPacoteRival(rival, {
    itens, colecao: 'teste', cardsById: catalogo,
    data: '2026-12-22T00:00:00.000Z',
  });
  assert.deepEqual(rival, copia, 'entrada intacta');
  assert.deepEqual(r.novas.sort(), ['f-1', 'f-2', 'f-3']);
  assert.ok(r.relevantes.includes('f-3'));
  assert.deepEqual(r.descartadas, [{ id: 'f-5', variante: 'reverse', quantidade: 1 }]);
  assert.deepEqual(r.ignoradas, ['mee-002']);
  assert.equal(collectionCount(r.rival.inventario, 'f-5'), 4, 'teto de 4');
  assert.equal(collectionCount(r.rival.excedentes, 'f-5'), 1);
  assert.equal(r.rival.pacotesCredito, 0, 'crédito consumido');
  assert.equal(r.rival.historicoPacotes.length, 1);
  assert.equal(r.rival.historicoPacotes[0].colecao, 'teste');
  assert.deepEqual(r.rival.estatisticas, {
    pacotesAbertos: 1, cartasRecebidas: 4, cartasNovas: 3,
    excedentesGerados: 1, trocas: 0,
  });
  assert.equal(totalDeck(r.rival.deck), 60);
  assert.ok(qtdNoDeck(r.rival.deck, 'f-3') >= 1, 'linha nova entrou no deck');
  assert.ok(r.mudancasDeck.totalAlterado > 0);
  assert.ok(r.rival.deckAnterior, 'deck anterior guardado p/ o resumo');
});

test('simulação: vários pacotes, deck sempre 60 válido só do inventário e evoluindo', () => {
  const colecoes = ['me06', 'me05', 'me01', 'me02', 'sv10', 'sv09'];
  for (const tipoJogador of ['grama', 'fogo', 'agua']) {
    let rival = inicializarRival({
      tipoJogador, starterDecks: starters, cardsById: cards, efeitos,
    });
    const forcaInicial = forcaDeckRival(rival.deck, {
      cardsById: cards, tipo: rival.tipo, efeitos,
    });
    const energiaDoTipo = { grama: 'mee-001', fogo: 'mee-002', agua: 'mee-003' }[rival.tipo];
    const tipoCanonico = { grama: 'Grass', fogo: 'Fire', agua: 'Water' }[rival.tipo];
    const rng = rngSemeado(42);
    for (let i = 0; i < 40; i++) {
      const colecao = colecoes[i % colecoes.length];
      const itens = openPack({ cardsById: cards, setId: colecao, rng });
      rival = registrarPacoteRival(rival, {
        itens, colecao, cardsById: cards, efeitos,
      }).rival;
      const validacao = validateDeck(rival.deck, {
        cardsById: cards, colecao: rival.inventario, exigirColecao: true,
      });
      assert.equal(validacao.valido, true,
        `${rival.tipo} pacote ${i}: ${validacao.erros.join(',')}`);
      assert.equal(totalDeck(rival.deck), 60);
      for (const e of rival.deck) {
        if (isBasicEnergyEntry(e.id, cards[e.id])) {
          assert.equal(e.id, energiaDoTipo, 'só Energia Básica do tipo dele');
        } else {
          assert.ok(e.quantidade <= collectionCount(rival.inventario, e.id),
            `${e.id} fora do inventário`);
        }
      }
      for (const id of Object.keys(rival.inventario)) {
        assert.ok(collectionCount(rival.inventario, id) <= 4, `${id} acima de 4`);
      }
    }
    assert.equal(rival.estatisticas.pacotesAbertos, 40);
    assert.equal(rival.historicoPacotes.length, 40);
    const forcaFinal = forcaDeckRival(rival.deck, {
      cardsById: cards, tipo: rival.tipo, efeitos,
    });
    assert.ok(forcaFinal > forcaInicial,
      `${rival.tipo}: deck evoluiu (${forcaInicial} -> ${forcaFinal})`);
    // Coerência de tipo: maioria dos Pokémon é do tipo dele ou Incolor.
    let pokemon = 0;
    let coerentes = 0;
    let basicos = 0;
    for (const e of rival.deck) {
      const card = cards[e.id];
      if (card?.category !== 'Pokemon') continue;
      pokemon += e.quantidade;
      if ((card.types || []).includes(tipoCanonico)
        || (card.types || []).includes('Colorless')) coerentes += e.quantidade;
      if (card.stage === 'Basic') basicos += e.quantidade;
    }
    assert.ok(coerentes / pokemon >= 0.8, `${rival.tipo}: ${coerentes}/${pokemon}`);
    assert.ok(basicos >= 8, `${rival.tipo}: ${basicos} básicos`);
    // Evoluir de novo sem pacote novo não muda o deck (estável).
    const deNovo = evoluirDeckRival(rival, { cardsById: cards, efeitos });
    assert.deepEqual(multiset(deNovo.rival.deck), multiset(rival.deck));
  }
});

test('troca válida: mesma raridade, excedente do rival entra na coleção do jogador', () => {
  const catalogo = catalogoSintetico();
  const rival = {
    nome: 'Azul', tipo: 'fogo',
    inventario: { 'f-5': 4, 'f-6': 4, 't-1': 4 },
    excedentes: { 'f-3': { normal: 0, reverse: 0, foil: 1, favorito: false } },
    deck: [], historicoPacotes: [], historicoTrocas: [],
    pacotesCredito: 0,
  };
  const colecaoJogador = { 'f-4': 1, 't-2': 2 }; // f-4 Double rare, como f-3
  const copiaRival = structuredClone(rival);
  const copiaColecao = structuredClone(colecaoJogador);

  const trocaveis = excedentesTrocaveisRival(rival, { cardsById: catalogo });
  assert.deepEqual(trocaveis.map((e) => [e.id, e.variante, e.raridade]),
    [['f-3', 'foil', 'doubleRare']]);

  const args = {
    rival, colecaoJogador, decksJogador: [], favoritos: [],
    ofertaRival: { id: 'f-3', variante: 'foil' },
    ofertaJogador: { id: 'f-4', variante: 'normal' },
    cardsById: catalogo,
  };
  assert.equal(validarTrocaRival(args).ok, true);
  const r = aplicarTrocaRival({ ...args, data: '2026-12-22T00:00:00.000Z' });
  assert.equal(r.ok, true, r.erros.join(','));
  assert.deepEqual(rival, copiaRival, 'rival de entrada intacto');
  assert.deepEqual(colecaoJogador, copiaColecao, 'coleção de entrada intacta');
  assert.equal(collectionCount(r.colecaoJogador, 'f-3'), 1);
  assert.equal(r.colecaoJogador['f-3'].foil, 1, 'variante preservada');
  assert.equal(collectionCount(r.colecaoJogador, 'f-4'), 0);
  assert.equal(collectionCount(r.rival.excedentes, 'f-3'), 0);
  assert.equal(collectionCount(r.rival.inventario, 'f-4'), 1,
    'carta recebida entra no inventário do rival');
  assert.equal(totalDeck(r.rival.deck), 60, 'deck reconstruído');
  assert.ok(qtdNoDeck(r.rival.deck, 'f-4') >= 1, 'recebida entra no deck');
  assert.equal(r.rival.estatisticas.trocas, 1);
  assert.equal(r.rival.historicoTrocas.length, 1);
  assert.equal(r.troca.enviada.id, 'f-3');
  assert.equal(r.troca.recebida.id, 'f-4');
});

test('troca inválida/protegida: raridade, favorito, deck, excedente e mesma carta', () => {
  const catalogo = catalogoSintetico();
  const rival = {
    nome: 'Azul', tipo: 'fogo',
    inventario: { 'f-5': 4 },
    excedentes: { 'f-6': 1, 'f-3': 1 }, // comum e Double rare
    deck: [], historicoPacotes: [], historicoTrocas: [],
  };
  const base = {
    rival, decksJogador: [], favoritos: [], cardsById: catalogo,
    colecaoJogador: { 't-2': 3, 'f-4': 2, 'f-5': 1 },
  };
  const validar = (extra) => validarTrocaRival({ ...base, ...extra });

  // Raridades diferentes: comum do rival x Double rare do jogador.
  assert.ok(validar({
    ofertaRival: { id: 'f-6' }, ofertaJogador: { id: 'f-4' },
  }).erros.includes('raridadeDiferente'));

  // Sem excedente do rival (carta está no inventário, não no excedente).
  assert.ok(validar({
    ofertaRival: { id: 'f-5' }, ofertaJogador: { id: 'f-5' },
  }).erros.includes('semExcedenteRival'));

  // Mesma carta dos dois lados.
  assert.ok(validar({
    ofertaRival: { id: 'f-6' }, ofertaJogador: { id: 'f-6' },
    colecaoJogador: { 'f-6': 1 },
  }).erros.includes('mesmaCarta'));

  // Favorita (lista recebida e marca na coleção) não sai.
  assert.ok(validar({
    ofertaRival: { id: 'f-3' }, ofertaJogador: { id: 'f-4' },
    favoritos: ['f-4'],
  }).erros.includes('cartaProtegidaFavorito'));
  assert.ok(validar({
    ofertaRival: { id: 'f-3' }, ofertaJogador: { id: 'f-4' },
    colecaoJogador: { 'f-4': { normal: 1, reverse: 0, foil: 0, favorito: true } },
  }).erros.includes('cartaProtegidaFavorito'));

  // Presa em deck do jogador: 2 cópias, deck usa 2 -> protegida;
  // com 3 cópias, 1 fica livre e a troca passa.
  const decksJogador = [{ cartas: [{ id: 'f-4', quantidade: 2 }] }];
  const protegida = validar({
    ofertaRival: { id: 'f-3' }, ofertaJogador: { id: 'f-4' }, decksJogador,
  });
  assert.ok(protegida.erros.includes('cartaProtegidaDeck'));
  assert.equal(protegida.protegidoAte, 2);
  assert.equal(validar({
    ofertaRival: { id: 'f-3' }, ofertaJogador: { id: 'f-4' }, decksJogador,
    colecaoJogador: { 'f-4': 3 },
  }).ok, true);

  // Energia Básica não é trocável.
  assert.ok(validar({
    ofertaRival: { id: 'f-6' }, ofertaJogador: { id: 'mee-002' },
    colecaoJogador: { 'mee-002': 10 },
  }).erros.includes('energiaBasica'));

  // Aplicar troca inválida não muda nada.
  const r = aplicarTrocaRival({
    ...base, ofertaRival: { id: 'f-6' }, ofertaJogador: { id: 'f-4' },
  });
  assert.equal(r.ok, false);
  assert.equal(collectionCount(r.colecaoJogador, 'f-4'), 2);
  assert.equal(collectionCount(r.rival.excedentes, 'f-6'), 1);

  // Lista do jogador respeita favorito e proteção de deck.
  const lista = cartasTrocaveisJogador({
    colecaoJogador: { 'f-4': 3, 't-2': 2, 'f-5': 1 },
    decksJogador, favoritos: ['f-5'], cardsById: catalogo,
  });
  assert.deepEqual(lista.map((e) => [e.id, e.quantidade]).sort(),
    [['f-4', 1], ['t-2', 2]]);
});

test('resumo de progresso: pacotes, novas relevantes e mudanças no deck', () => {
  let rival = inicializarRival({
    tipoJogador: 'grama', starterDecks: starters, cardsById: cards, efeitos,
  });
  const rng = rngSemeado(99);
  for (let i = 0; i < 12; i++) {
    rival = registrarPacoteRival(rival, {
      itens: openPack({ cardsById: cards, setId: 'me06', rng }),
      colecao: 'me06', cardsById: cards, efeitos,
    }).rival;
  }
  const resumo = resumoProgressoRival(rival, { cardsById: cards, efeitos });
  assert.equal(resumo.tipo, 'fogo');
  assert.equal(resumo.pacotesAbertos, 12);
  assert.equal(resumo.ultimaColecao, 'me06');
  assert.ok(resumo.inventario.distintas > 16, 'inventário cresceu');
  assert.ok(resumo.excedentes.trocaveis >= 0);
  assert.ok(resumo.cartasNovasRecentes.length > 0);
  for (const carta of resumo.cartasNovasRecentes) {
    assert.ok(carta.nome && carta.raridade, carta.id);
  }
  assert.equal(resumo.deck.total, 60);
  assert.ok(resumo.deck.pontuacao > 0);
  assert.equal(resumo.deck.composicao.total, 60);
  // Mudanças batem com a diferença deckAnterior -> deck atual.
  assert.deepEqual(resumo.mudancasDeck,
    diferencaDecks(rival.deckAnterior, rival.deck));
  const diferenca = diferencaDecks(
    [{ id: 'a', quantidade: 2 }, { id: 'b', quantidade: 1 }],
    [{ id: 'a', quantidade: 3 }, { id: 'c', quantidade: 1 }]);
  assert.deepEqual(diferenca.entraram, [{ id: 'c', quantidade: 1 }]);
  assert.deepEqual(diferenca.sairam, [{ id: 'b', quantidade: 1 }]);
  assert.deepEqual(diferenca.alteradas,
    [{ id: 'a', de: 2, para: 3, diferenca: 1 }]);
  assert.equal(diferenca.totalAlterado, 2);
});
