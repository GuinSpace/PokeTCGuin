// Auditoria de construção de decks (2026-12-28, agente de
// deckbuilding): mesmo nome com estágios diferentes, Treinador
// morto por tipo/dono/requisito, Doce Raro do especialista, teto
// de Apoiadores, ancestral de passagem e cache do auto-deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { montarAutoDeck } from '../jogo/js/core/autodeck.js';
import {
  montarDeckRival, montarTresDecksRival,
} from '../jogo/js/core/rival.js';
import {
  gerarDeckEspecialista, analisarConsistenciaDeck,
} from '../jogo/js/core/especialista.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
const listas = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;
const colecoes = JSON.parse(texto('../jogo/data/colecoes.json'));
const cheia = Object.fromEntries(
  Object.keys(en).map((id) => [id, { normal: 4 }]));
const nomes = (cartas) => cartas.map((e) => en[e.id]?.name);
const qtdNome = (cartas, nome) => cartas
  .filter((e) => en[e.id]?.name === nome)
  .reduce((s, e) => s + e.quantidade, 0);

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

test('deckbuilding: Greninja ex Básico x Estágio 2 não vira órfão', () => {
  // Arte Básica primeiro no inventário: antes o grupo nascia
  // Básico e a emissão soltava o Estágio 2 contado como Básico.
  const inventario = { '30th-021': { normal: 4 }, ...cheia };
  const m = montarDeckRival({
    inventario, tipo: 'agua', cardsById: en, efeitos,
  });
  assert.ok(m.validacao.valido, m.validacao.erros.join(','));
  assert.ok(qtdNome(m.cartas, 'Greninja ex') <= 4);
  const estagio2 = m.cartas
    .filter((e) => en[e.id]?.name === 'Greninja ex'
      && en[e.id]?.stage !== 'Basic')
    .reduce((s, e) => s + e.quantidade, 0);
  assert.ok(qtdNome(m.cartas, 'Frogadier') >= estagio2,
    'Estágio 2 sem Frogadier suficiente');
  const basicosReais = m.cartas
    .filter((e) => en[e.id]?.stage === 'Basic')
    .reduce((s, e) => s + e.quantidade, 0);
  assert.equal(m.composicao.basicos, basicosReais);
  // Sem a linha no inventário, o Estágio 2 não entra de jeito
  // nenhum (só a arte Básica pode entrar).
  const semLinha = { ...cheia };
  for (const id of Object.keys(semLinha)) {
    if (['Froakie', 'Frogadier'].includes(en[id]?.name)) {
      delete semLinha[id];
    }
  }
  const m2 = montarDeckRival({
    inventario: { '30th-021': { normal: 4 }, ...semLinha },
    tipo: 'agua', cardsById: en, efeitos,
  });
  const orfao = m2.cartas.some((e) => en[e.id]?.name === 'Greninja ex'
    && en[e.id]?.stage !== 'Basic');
  assert.equal(orfao, false);
});

test('deckbuilding: Treinador morto não entra no Favorito/auto-deck', () => {
  const favorito = montarDeckRival({
    inventario: cheia, tipo: 'grama', cardsById: en, efeitos,
  });
  for (const morto of ["Janine's Secret Art", 'Wondrous Patch',
    "N's PP Up", 'Glass Trumpet', 'Antique Root Fossil']) {
    assert.equal(nomes(favorito.cartas).includes(morto), false, morto);
  }
  const apoiadores = favorito.cartas
    .filter((e) => en[e.id]?.trainerType === 'Supporter')
    .reduce((s, e) => s + e.quantidade, 0);
  assert.ok(apoiadores <= 12, `apoiadores ${apoiadores}`);
  const auto = montarAutoDeck({
    colecao: cheia, tipos: ['Grass'], cardsById: en, efeitos,
    listasCompetitivas: [],
  });
  for (const morto of ["Janine's Secret Art", 'Wondrous Patch',
    "N's PP Up", 'Glass Trumpet', "Ethan's Adventure"]) {
    assert.equal(nomes(auto.cartas).includes(morto), false, morto);
  }
});

test('deckbuilding: ancestral de passagem destrava a linha', () => {
  // Kirlia (Psíquico) não ataca com Energia Lutadora, mas é o
  // caminho p/ o Mega Gallade ex (Lutador).
  const inventario = {};
  for (const id of ['me01-058', 'me01-059', 'me04-048']) {
    inventario[id] = { normal: 4 };
  }
  let treinadores = 0;
  for (const [id, card] of Object.entries(en)) {
    if (card.category === 'Trainer' && treinadores < 25) {
      inventario[id] = { normal: 4 };
      treinadores++;
    }
  }
  const m = montarDeckRival({
    inventario, tipo: 'grama', cardsById: en, efeitos,
    tiposEnergia: ['Fighting'],
  });
  assert.ok(qtdNome(m.cartas, 'Mega Gallade ex') > 0,
    nomes(m.cartas).join(', '));
  assert.ok(qtdNome(m.cartas, 'Kirlia')
    >= qtdNome(m.cartas, 'Mega Gallade ex'));
});

test('deckbuilding: especialista com Estágio 2 leva Doce Raro', () => {
  let comEstagio2 = 0;
  let comDoce = 0;
  for (const dificuldade of ['facil', 'medio', 'dificil', 'lendario']) {
    for (const tipo of ['Grass', 'Fire', 'Water', 'Psychic', 'Dragon']) {
      for (let s = 0; s < 3; s++) {
        const deck = gerarDeckEspecialista({
          cardsById: en, efeitos, dificuldade, tipo,
          rng: rngSemeado(1000 + s * 97 + tipo.length), colecoes,
        });
        const analise = analisarConsistenciaDeck(deck.cartas,
          { cardsById: en });
        if (analise.linhasEstagio2) {
          comEstagio2++;
          if (analise.doceRaro >= 2) comDoce++;
        } else {
          assert.equal(analise.doceRaro, 0,
            `${dificuldade}/${tipo} Doce Raro sem Estágio 2`);
        }
        assert.ok(analise.energias <= 18,
          `${dificuldade}/${tipo} energias ${analise.energias}`);
      }
    }
  }
  assert.ok(comEstagio2 > 20, `comEstagio2 ${comEstagio2}`);
  assert.equal(comDoce, comEstagio2);
});

test('deckbuilding: cache do auto-deck não vaza mutação nem coleção', () => {
  const opcoes = {
    colecao: cheia, tipos: ['Grass'], cardsById: en, efeitos,
    listasCompetitivas: listas,
  };
  const primeira = montarAutoDeck(opcoes);
  const copia = JSON.parse(JSON.stringify(primeira.cartas));
  primeira.cartas.length = 0;
  const segunda = montarAutoDeck(opcoes);
  assert.deepEqual(segunda.cartas, copia);
  // Coleção sem nenhum Pokémon de Grama/Incolor: resultado muda
  // (cache não pode devolver o deck da coleção cheia).
  const semGrama = Object.fromEntries(Object.entries(cheia)
    .filter(([id]) => en[id]?.category !== 'Pokemon'
      || !(en[id].types || []).some(
        (t) => ['Grass', 'Colorless'].includes(t))));
  const terceira = montarAutoDeck({ ...opcoes, colecao: semGrama });
  assert.equal(terceira.validacao.valido, false);
});

test('deckbuilding: três decks do Rival válidos com coleção cheia', () => {
  const tres = montarTresDecksRival({
    inventario: cheia, tipo: 'grama', cardsById: en, efeitos,
    deckJogador: [], listasCompetitivas: listas,
  });
  for (const candidato of [tres.favorito, tres.modular,
    tres.competitivo]) {
    assert.ok(candidato.validacao.valido, candidato.tipo);
    assert.equal(candidato.total, 60);
    const porNome = new Map();
    for (const e of candidato.cartas) {
      const nome = en[e.id]?.name;
      if (nome && !/Energy$/.test(nome)) {
        porNome.set(nome, (porNome.get(nome) || 0) + e.quantidade);
      }
    }
    assert.ok([...porNome.values()].every((q) => q <= 4),
      `${candidato.tipo} acima de 4 cópias por nome`);
  }
});
