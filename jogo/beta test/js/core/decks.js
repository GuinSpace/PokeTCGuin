// Validação de decks (construtor da v0.3).
//
// Regras: exatamente 60 cartas, no máximo 4 cópias por nome (Energias
// Básicas ilimitadas), pelo menos 1 Pokémon Básico e, na Carreira,
// quantidade de cada carta limitada ao que existe na coleção. Como os
// decks da Carreira compartilham a coleção (não consomem cópias), a
// checagem é por deck: o mesmo 4x pode estar em vários decks.
//
// Erros são códigos estáveis para a interface traduzir:
//   'total'             deck sem exatamente 60 cartas
//   'copias'            mais de 4 cópias de um mesmo nome
//   'semBasico'         nenhum Pokémon Básico
//   'colecao'           pede mais cópias do que a coleção tem
//   'cartaDesconhecida' id fora do catálogo (exceto energia-basica-*)
//   'aceSpec'          mais de 1 carta ACE SPEC no deck (regra da era SV)

import { deckBadge, isBasicEnergy } from './format.js';
import { collectionCount } from './packs.js';

// Energias Básicas: cartas reais mee-001..008 e o apelido antigo
// energia-basica-* dos saves. Grátis e ilimitadas em qualquer deck.
export function isBasicEnergyEntry(id, card) {
  const s = String(id ?? '');
  return s.startsWith('mee-') || s.startsWith('energia-basica-') || isBasicEnergy(card);
}

// ACE SPEC: raridade própria da era Scarlet & Violet; só 1 por deck.
export function isAceSpec(card) {
  return /ace spec|as táctico|as tactico|high-tech|ass-klasse|asso tattico/i
    .test(card?.rarity || '');
}

function entriesOf(cartas) {
  // Entrada malformada (save/importação) não derruba a validação:
  // não-lista vira deck vazio, que já reprova em total/semBasico.
  return (Array.isArray(cartas) ? cartas : [])
    .map((e) => (typeof e === 'string'
      ? { id: e, quantidade: 1 }
      : { id: e?.id, quantidade: Math.max(0, Math.floor(Number(e?.quantidade) || 0)) }))
    .filter((e) => e.id && e.quantidade > 0);
}

export function deckTotal(cartas) {
  return entriesOf(cartas).reduce((s, e) => s + e.quantidade, 0);
}

// Pokémon Básico nos idiomas do catálogo (stage localizado).
const BASIC_STAGES = new Set(['basic', 'basico', 'basis', 'base']);
function isBasicPokemon(card) {
  if (!card) return false;
  const stage = String(card.stage || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const category = String(card.category || '').toLowerCase();
  return BASIC_STAGES.has(stage) && category.startsWith('pok');
}

// cartas: [{ id, quantidade }]; cardsById: catálogo { id: carta }.
// colecao + exigirColecao: limita cada id ao total na coleção (Energias
// Básicas não precisam estar na coleção). selo vem de deckBadge (formato
// Padrão/Expandido/Personalizado) quando o deck tem 60 cartas; abaixo ou
// acima disso o selo é 'invalido'. O selo é do formato: um deck de 60 sem
// Básico continua com selo de formato, mas valido=false.
// -> { valido, total, erros: [códigos], selo }
export function validateDeck(cartas, { cardsById = {}, colecao = null, exigirColecao = false } = {}) {
  const entries = entriesOf(cartas);
  const total = entries.reduce((s, e) => s + e.quantidade, 0);
  const erros = new Set();

  if (total !== 60) erros.add('total');

  const porNome = new Map();
  const porId = new Map();
  let temBasico = false;
  let totalAceSpec = 0;

  for (const e of entries) {
    porId.set(e.id, (porId.get(e.id) || 0) + e.quantidade);
    const card = cardsById[e.id];
    if (!card) {
      // energia-basica-* é apelido válido fora do catálogo; mee-* deveria
      // estar no catálogo, então fora dele conta como desconhecida.
      if (!String(e.id).startsWith('energia-basica-')) erros.add('cartaDesconhecida');
      continue;
    }
    if (isBasicPokemon(card)) temBasico = true;
    if (isAceSpec(card)) totalAceSpec += e.quantidade;
    if (!isBasicEnergyEntry(e.id, card)) {
      porNome.set(card.name, (porNome.get(card.name) || 0) + e.quantidade);
    }
  }

  for (const qtd of porNome.values()) {
    if (qtd > 4) { erros.add('copias'); break; }
  }
  if (!temBasico) erros.add('semBasico');
  if (totalAceSpec > 1) erros.add('aceSpec');

  if (exigirColecao) {
    for (const [id, qtd] of porId) {
      const card = cardsById[id];
      if (!card && !String(id).startsWith('energia-basica-')) continue; // já é cartaDesconhecida
      if (isBasicEnergyEntry(id, card)) continue;
      if (qtd > collectionCount(colecao, id)) { erros.add('colecao'); break; }
    }
  }

  // Ordem estável dos códigos, independente da ordem das cartas.
  const ORDEM = ['cartaDesconhecida', 'total', 'copias', 'semBasico', 'aceSpec', 'colecao'];
  const lista = ORDEM.filter((codigo) => erros.has(codigo));

  return {
    valido: lista.length === 0,
    total,
    erros: lista,
    selo: total === 60 ? deckBadge(entries, cardsById).selo : 'invalido',
  };
}

// Maior quantidade de um id num único deck — é a proteção de venda:
// vender repetidas nunca pode deixar menos cópias do que um deck usa.
// decks: [{ cartas: [{ id, quantidade }] }] (ou listas de entradas).
export function copiesUsedInDecks(decks, id) {
  let max = 0;
  for (const deck of decks || []) {
    const cartas = Array.isArray(deck) ? deck : deck?.cartas;
    let used = 0;
    for (const e of entriesOf(cartas)) if (e.id === id) used += e.quantidade;
    if (used > max) max = used;
  }
  return max;
}

// Mesmo resultado de copiesUsedInDecks p/ todos os ids de uma vez
// (proposta 4 do relatório back-end): mapa id -> maior quantidade
// num único deck, montado 1x por desenho da grade em vez de
// varrer todos os decks em cada tile. Id fora do mapa = 0.
export function mapaCopiasUsadasEmDecks(decks) {
  const mapa = new Map();
  for (const deck of decks || []) {
    const cartas = Array.isArray(deck) ? deck : deck?.cartas;
    const nesteDeck = new Map();
    for (const e of entriesOf(cartas)) {
      nesteDeck.set(e.id, (nesteDeck.get(e.id) || 0) + e.quantidade);
    }
    for (const [id, used] of nesteDeck) {
      if (used > (mapa.get(id) || 0)) mapa.set(id, used);
    }
  }
  return mapa;
}


// Cartas que faltam para o deck ser jogável na Carreira (v0.11):
// deck copiado do histórico ou montado com cartas não possuídas entra
// sempre, mas só pode ser usado nas batalhas da Carreira quando tiver
// todas as cópias. Energias Básicas são grátis e nunca faltam.
// -> [{ id, noDeck, possuidas, faltam }]
export function cartasFaltantesDeck(cartas, { cardsById = {}, colecao = null } = {}) {
  const porId = new Map();
  for (const e of entriesOf(cartas)) {
    porId.set(e.id, (porId.get(e.id) || 0) + e.quantidade);
  }
  const faltantes = [];
  for (const [id, noDeck] of porId) {
    const card = cardsById[id];
    // Só Energia Básica de verdade (no catálogo ou apelido antigo)
    // é grátis: mee-* desconhecida é cartaDesconhecida e também
    // aparece como faltante, em vez de sumir da lista.
    if ((card || String(id).startsWith('energia-basica-')) &&
        isBasicEnergyEntry(id, card)) continue;
    const possuidas = collectionCount(colecao, id);
    if (noDeck > possuidas) {
      faltantes.push({ id, noDeck, possuidas, faltam: noDeck - possuidas });
    }
  }
  return faltantes.sort((a, b) => a.id.localeCompare(b.id));
}

// Jogável na Carreira = válido pelas regras E com todas as cartas.
// Para testar/IA vs IA basta válido pelas regras (sem exigir coleção).
export function deckJogavelCarreira(cartas, { cardsById = {}, colecao = null } = {}) {
  const v = validateDeck(cartas, { cardsById, colecao, exigirColecao: true });
  return { ...v, jogavel: v.valido,
    faltantes: cartasFaltantesDeck(cartas, { cardsById, colecao }) };
}

// Cartas desejadas (v0.11): o que falta nos decks dele. Na troca com
// o rival, excedente dele que esteja aqui aparece destacado.
// -> Map id -> maior quantidade que falta num único deck
export function cartasDesejadas(decks, { cardsById = {}, colecao = null } = {}) {
  const desejadas = new Map();
  for (const deck of decks || []) {
    const cartas = Array.isArray(deck) ? deck : deck?.cartas;
    for (const f of cartasFaltantesDeck(cartas, { cardsById, colecao })) {
      desejadas.set(f.id, Math.max(desejadas.get(f.id) || 0, f.faltam));
    }
  }
  return desejadas;
}

// Decks que podem ser o deck das batalhas (v0.11.7, select na tela
// Batalhar): só os válidos de regra E jogáveis na Carreira (com
// todas as cartas) — inválido de regra e incompleto de posse ficam
// fora da lista. Ordem = ordem salva dos decks.
export function decksJogaveisCarreira(decks, { cardsById = {}, colecao = null } = {}) {
  return (decks || []).filter((deck) =>
    deckJogavelCarreira(deck.cartas, { cardsById, colecao }).jogavel);
}

// Troca o deck das batalhas de verdade (v0.11.7): só aceita deck da
// lista acima; qualquer outro id (inválido, incompleto, inexistente)
// não muda nada e retorna null. Quem chama persiste o save.
export function trocarDeckDasBatalhas(dados, deckId,
  { cardsById = {}, colecao = null } = {}) {
  if (!dados || !Array.isArray(dados.decksCarreira)) return null;
  const deck = decksJogaveisCarreira(dados.decksCarreira, {
    cardsById, colecao: colecao ?? dados.colecao,
  }).find((d) => d.id === deckId) || null;
  if (!deck) return null;
  dados.deckSelecionado = deck.id;
  return deck;
}
