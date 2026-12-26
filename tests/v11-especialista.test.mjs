// v0.11 — núcleo especialista (jogo/js/core/especialista.js):
// dificuldades Fácil..Lendário + Nivelado, 9 tipos (sem Incolor),
// Dragão duplo, tema de coleção, recompensas com chance de pacote
// especial e avaliação de força do deck do jogador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DIFICULDADES, TIPOS_OPONENTE, RECOMPENSAS_DIFICULDADE,
  CARTAS_PROIBIDAS_IA, avaliarDeck, gerarDeckEspecialista,
  recompensaEspecialista,
} from '../jogo/js/core/especialista.js';
import { validateDeck, isAceSpec, isBasicEnergyEntry } from '../jogo/js/core/decks.js';
import { cardFormats } from '../jogo/js/core/format.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const starters = read('../jogo/data/decks-iniciais.json');
const colecoes = read('../jogo/data/colecoes.json');
const colecoesPadrao = ['me01', 'me02', 'me03', 'me04', 'me05', 'me06',
  'sv05', 'sv06', 'sv07', 'sv08', 'sv09', 'sv10'];
const colecoesEspeciais = ['me02.5', '30th'];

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

const gerar = (dificuldade, tipo, seed, extra = {}) => gerarDeckEspecialista({
  cardsById: cards, efeitos, dificuldade, tipo,
  rng: rngSemeado(seed), colecoes, ...extra,
});

// Validade completa de um deck gerado: regras do jogo + receita do
// especialista (linha completa não crescente, ataque pagável,
// Treinador sem símbolo de outro tipo, sem carta proibida/sem
// suporte, Básicos suficientes).
function conferirDeck(deck, formato = 'padrao') {
  const v = validateDeck(deck.cartas, { cardsById: cards });
  assert.equal(v.valido, true, `deck inválido: ${v.erros}`);
  assert.equal(deck.cartas.reduce((s, e) => s + e.quantidade, 0), 60);
  if (formato === 'padrao') assert.equal(v.selo, 'padrao');
  else assert.notEqual(v.selo, 'invalido');

  const porNome = new Map();
  const nomesNoDeck = new Set(deck.cartas.map((e) => cards[e.id]?.name));
  const passagem = new Set(deck.cartas
    .map((e) => cards[e.id]?.evolveFrom)
    .filter((nome) => nome && nomesNoDeck.has(nome)));
  let basicos = 0;
  let aceSpec = 0;
  const simbolosPermitidos = new Set([
    ...deck.energiasTipos.map((t) => ({
      Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P',
      Fighting: 'F', Darkness: 'D', Metal: 'M',
    }[t])), 'C',
  ]);
  for (const e of deck.cartas) {
    const card = cards[e.id];
    assert.ok(card, `id desconhecido ${e.id}`);
    assert.equal(CARTAS_PROIBIDAS_IA.has(e.id), false);
    assert.equal(cartaSemSuporte(card, efeitos), false, `sem suporte: ${card.name}`);
    assert.equal(cardFormats(card)[formato], true, `fora do formato: ${card.name}`);
    porNome.set(card.name, (porNome.get(card.name) || 0) + e.quantidade);
    if (isAceSpec(card)) aceSpec += e.quantidade;
    if (card.category === 'Pokemon') {
      if (card.stage === 'Basic') basicos += e.quantidade;
      const pagavel = (card.attacks || []).some((a) => (a.cost || []).every(
        (custo) => custo === 'Colorless' || deck.energiasTipos.includes(custo)));
      // Ancestral de passagem pode ter ataque impagável (ele
      // evolui); o topo da linha precisa atacar ou ter habilidade.
      assert.ok(passagem.has(card.name) || pagavel
        || (card.abilities || []).length > 0,
        `ataque impagável e sem habilidade: ${card.name}`);
    }
    if (card.category === 'Trainer') {
      for (const m of (card.effect || '').matchAll(/\{([A-Z])\}/g)) {
        assert.ok(simbolosPermitidos.has(m[1]),
          `Treinador de outro tipo: ${card.name} {${m[1]}}`);
      }
    }
  }
  for (const [nome, qtd] of porNome) {
    const card = Object.values(cards).find((c) => c.name === nome);
    if (!isBasicEnergyEntry(card.id, card)) {
      assert.ok(qtd <= 4, `mais de 4 cópias de ${nome}`);
    }
  }
  assert.ok(aceSpec <= 1, 'ACE SPEC acima de 1');
  assert.ok(basicos >= 8, `só ${basicos} Básicos`);
  for (const e of deck.cartas) {
    const card = cards[e.id];
    if (card.category === 'Pokemon' && card.evolveFrom) {
      assert.ok((porNome.get(card.evolveFrom) || 0) >= e.quantidade,
        `linha quebrada: ${card.name} sem ${card.evolveFrom} suficiente`);
    }
  }
}

test('constantes da API: dificuldades, tipos e recompensas', () => {
  assert.deepEqual(DIFICULDADES,
    ['facil', 'medio', 'dificil', 'experiente', 'lendario', 'nivelado']);
  assert.equal(TIPOS_OPONENTE.length, 9);
  assert.ok(TIPOS_OPONENTE.includes('Dragon'));
  assert.equal(TIPOS_OPONENTE.includes('Colorless'), false);
  assert.deepEqual(RECOMPENSAS_DIFICULDADE, {
    facil: { moedas: 300, pacotes: 1, chanceEspecial: 0, chancePromo: 0.05 },
    medio: { moedas: 400, pacotes: 1, chanceEspecial: 0.05, chancePromo: 0.15 },
    dificil: { moedas: 500, pacotes: 2, chanceEspecial: 0.10, chancePromo: 0.30 },
    experiente: { moedas: 650, pacotes: 2, chanceEspecial: 0.15, chancePromo: 0.60 },
    lendario: { moedas: 900, pacotes: 3, chanceEspecial: 0.25, chancePromo: 1 },
  });
});

test('validade de todos os tipos × dificuldades, várias sementes', () => {
  for (const dificuldade of DIFICULDADES.slice(0, 5)) {
    for (const tipo of TIPOS_OPONENTE) {
      for (let s = 0; s < 4; s++) {
        const deck = gerar(dificuldade, tipo, 1000 + s * 97 + tipo.length);
        assert.equal(deck.tipo, tipo);
        assert.equal(deck.dificuldade, dificuldade);
        assert.equal(deck.faixa, dificuldade);
        conferirDeck(deck);
      }
    }
  }
});

test('formato expandido gera deck válido no Expandido', () => {
  for (const tipo of ['Fire', 'Dragon', 'Metal']) {
    const deck = gerar('dificil', tipo, 77, { formato: 'expandido' });
    conferirDeck(deck, 'expandido');
  }
});

test('sem deck Incolor: tipo Colorless é recusado e aleatório nunca cai nele', () => {
  assert.throws(() => gerar('facil', 'Colorless', 1), /Incolor/);
  for (let s = 0; s < 40; s++) {
    const deck = gerar('medio', 'aleatorio', s * 31 + 5);
    assert.ok(TIPOS_OPONENTE.includes(deck.tipo));
    assert.equal(deck.tipoSolicitado, 'aleatorio');
  }
});

test('Dragão é tipo duplo em todas as dificuldades', () => {
  for (const dificuldade of DIFICULDADES.slice(0, 5)) {
    for (let s = 0; s < 4; s++) {
      const deck = gerar(dificuldade, 'Dragon', 2000 + s * 53);
      assert.equal(deck.energiasTipos.length, 2);
      let pokemon = 0;
      let dragoes = 0;
      const basicasPorTipo = new Map();
      for (const e of deck.cartas) {
        const card = cards[e.id];
        if (card.category === 'Pokemon') {
          pokemon += e.quantidade;
          if ((card.types || []).includes('Dragon')) dragoes += e.quantidade;
        }
        if (isBasicEnergyEntry(e.id, card)) {
          basicasPorTipo.set(card.types[0],
            (basicasPorTipo.get(card.types[0]) || 0) + e.quantidade);
        }
      }
      // Principal Dragão: maioria dos Pokémon; restante nos tipos
      // das Energias, com Energia Básica dos dois tipos.
      assert.ok(dragoes > pokemon / 2, `Dragão não é principal: ${dragoes}/${pokemon}`);
      assert.deepEqual([...basicasPorTipo.keys()].sort(),
        [...deck.energiasTipos].sort());
      for (const qtd of basicasPorTipo.values()) assert.ok(qtd >= 3);
      conferirDeck(deck);
    }
  }
});

test('mais de um arquétipo por tipo e evitarArquetipo não repete', () => {
  const arquetipos = new Set();
  for (let s = 0; s < 16; s++) arquetipos.add(gerar('facil', 'Fire', s * 41 + 3).arquetipo);
  assert.ok(arquetipos.size >= 3, `arquétipos de Fogo fácil: ${[...arquetipos]}`);
  const lendarios = new Set();
  for (let s = 0; s < 16; s++) lendarios.add(gerar('lendario', 'Fire', s * 41 + 3).arquetipo);
  assert.ok(lendarios.size >= 2, `arquétipos de Fogo lendário: ${[...lendarios]}`);

  const evitado = [...arquetipos][0];
  for (let s = 0; s < 16; s++) {
    const deck = gerar('facil', 'Fire', s * 41 + 3, { evitarArquetipo: evitado });
    assert.notEqual(deck.arquetipo, evitado);
  }
});

test('determinístico com rng semeado', () => {
  const a = gerar('experiente', 'Psychic', 4242);
  const b = gerar('experiente', 'Psychic', 4242);
  assert.deepEqual(a.cartas, b.cartas);
  assert.equal(a.arquetipo, b.arquetipo);
});

test('tema de coleção aparece e maioria dos Pokémon é da coleção', () => {
  let comTema = 0;
  let total = 0;
  for (const tipo of TIPOS_OPONENTE) {
    for (let s = 0; s < 8; s++) {
      const deck = gerar('medio', tipo, 3000 + s * 67 + tipo.length);
      total++;
      if (!deck.colecaoTema) continue;
      comTema++;
      let pokemon = 0;
      let doTema = 0;
      for (const e of deck.cartas) {
        const card = cards[e.id];
        if (card.category !== 'Pokemon') continue;
        pokemon += e.quantidade;
        if (card.setId === deck.colecaoTema) doTema += e.quantidade;
      }
      assert.ok(doTema / pokemon >= 0.5,
        `tema ${deck.colecaoTema} com só ${doTema}/${pokemon} Pokémon`);
      conferirDeck(deck);
    }
  }
  assert.ok(comTema / total >= 0.15, `tema em só ${comTema}/${total} decks`);
});

test('avaliarDeck: iniciais em facil e inicial < deck forte', () => {
  for (const deck of Object.values(starters)) {
    const avaliacao = avaliarDeck(deck.cartas, { cardsById: cards, efeitos });
    assert.equal(avaliacao.faixa, 'facil', `${deck.nome}: ${avaliacao.pontos}`);
  }
  const inicialFogo = avaliarDeck(starters.fogo.cartas, { cardsById: cards, efeitos });
  const forte = gerar('lendario', 'Fire', 3);
  const avaliacaoForte = avaliarDeck(forte.cartas, { cardsById: cards, efeitos });
  assert.ok(avaliacaoForte.pontos > inicialFogo.pontos,
    `forte ${avaliacaoForte.pontos} <= inicial ${inicialFogo.pontos}`);
  assert.ok(['experiente', 'lendario'].includes(avaliacaoForte.faixa),
    `deck forte em ${avaliacaoForte.faixa} (${avaliacaoForte.pontos})`);
  assert.equal(avaliacaoForte.detalhes.total, 60);
  assert.ok(avaliacaoForte.detalhes.mega >= 2);
});

test('nivelado: faixa é a do deck do jogador', () => {
  for (const deckInicial of Object.values(starters)) {
    const deck = gerar('nivelado', 'aleatorio', 123, { deckJogador: deckInicial.cartas });
    assert.equal(deck.dificuldade, 'nivelado');
    assert.equal(deck.faixa,
      avaliarDeck(deckInicial.cartas, { cardsById: cards, efeitos }).faixa);
    conferirDeck(deck);
  }
  const forte = gerar('lendario', 'Grass', 99);
  const nivelado = gerar('nivelado', 'aleatorio', 321, { deckJogador: forte.cartas });
  assert.equal(nivelado.faixa,
    avaliarDeck(forte.cartas, { cardsById: cards, efeitos }).faixa);
  conferirDeck(nivelado);
  assert.throws(() => gerar('nivelado', 'Fire', 1), /deckJogador/);
});

test('recompensas exatas por faixa, derrota 50% e desistência 0', () => {
  const esperado = {
    facil: [300, 1], medio: [400, 1], dificil: [500, 2],
    experiente: [650, 2], lendario: [900, 3],
  };
  for (const [faixa, [moedas, pacotes]] of Object.entries(esperado)) {
    const vitoria = recompensaEspecialista({
      faixa, vitoria: true, colecoesPadrao, colecoesEspeciais,
      rng: rngSemeado(9),
    });
    assert.equal(vitoria.moedas, moedas);
    assert.equal(vitoria.pacotes, pacotes);
    assert.equal(vitoria.colecoesPacotes.length, pacotes);
    const derrota = recompensaEspecialista({
      faixa, vitoria: false, colecoesPadrao, colecoesEspeciais,
      rng: rngSemeado(9),
    });
    assert.deepEqual(derrota, {
      moedas: moedas / 2, pacotes: 0, colecoesPacotes: [], especial: false,
      chancePromo: RECOMPENSAS_DIFICULDADE[faixa].chancePromo, promoId: null,
      cartaOponenteId: null,
    });
    const desistencia = recompensaEspecialista({
      faixa, vitoria: false, desistiu: true, colecoesPadrao,
      colecoesEspeciais, rng: rngSemeado(9),
    });
    assert.deepEqual(desistencia, {
      moedas: 0, pacotes: 0, colecoesPacotes: [], especial: false,
      chancePromo: RECOMPENSAS_DIFICULDADE[faixa].chancePromo, promoId: null,
      cartaOponenteId: null,
    });
  }
});

test('pacote normal é do tema; sem tema, coleção aleatória do Padrão', () => {
  // rng que nunca sorteia especial: só valores altos.
  const semEspecial = () => 0.99;
  const comTema = recompensaEspecialista({
    faixa: 'dificil', vitoria: true, colecaoTema: 'me03',
    colecoesPadrao, colecoesEspeciais, rng: semEspecial,
  });
  assert.deepEqual(comTema.colecoesPacotes, ['me03', 'me03']);
  assert.equal(comTema.especial, false);
  const semTema = recompensaEspecialista({
    faixa: 'dificil', vitoria: true, colecaoTema: null,
    colecoesPadrao, colecoesEspeciais, rng: rngSemeado(17),
  });
  for (const colecao of semTema.colecoesPacotes) {
    assert.ok(colecoesPadrao.includes(colecao));
  }
  // Especial sorteado substitui UM pacote.
  const comEspecial = recompensaEspecialista({
    faixa: 'lendario', vitoria: true, colecaoTema: 'me03',
    colecoesPadrao, colecoesEspeciais, rng: () => 0,
  });
  assert.equal(comEspecial.especial, true);
  assert.equal(comEspecial.colecoesPacotes.filter((c) => c === 'me03').length, 2);
  assert.ok(colecoesEspeciais.includes(comEspecial.colecoesPacotes[2]));
});

test('chance de pacote especial simulada por faixa', () => {
  const N = 4000;
  const chances = {
    facil: 0, medio: 0.05, dificil: 0.10, experiente: 0.15, lendario: 0.25,
  };
  for (const [faixa, chance] of Object.entries(chances)) {
    const rng = rngSemeado(2026);
    let especiais = 0;
    for (let i = 0; i < N; i++) {
      const r = recompensaEspecialista({
        faixa, vitoria: true, colecoesPadrao, colecoesEspeciais, rng,
      });
      if (r.especial) especiais++;
    }
    if (chance === 0) assert.equal(especiais, 0);
    else {
      assert.ok(Math.abs(especiais / N - chance) < 0.03,
        `${faixa}: ${especiais}/${N} vs ${chance}`);
    }
  }
});
