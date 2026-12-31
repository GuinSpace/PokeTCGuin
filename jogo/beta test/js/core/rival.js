// Rival da Carreira (núcleo puro, v1.0): carreira paralela espelhada.
//
// O rival começa nas mesmas condições do jogador, com o tipo forte
// contra o escolhido (Grama -> Fogo -> Água -> Grama), sem dinheiro:
// cada pacote que o jogador abre/ganha é espelhado para ele (main.js
// abre o pacote e entrega os itens aqui). Ele guarda até 4 cópias de
// cada carta no inventário; o que passar disso vira excedente
// (rivalReceivePack, packs.js) e é o que ele oferece em troca.
//
// Este módulo é só lógica pura e testável: nenhuma função muta a
// entrada, todas devolvem objetos novos para o main.js gravar no save.
// Formato do rival (compatível com o save atual, campos novos são
// aditivos e normalizarRival preenche o que faltar num save antigo):
//   {
//     nome, tipo: 'grama'|'fogo'|'agua',
//     inventario: colecao,   // { id: { normal, reverse, foil, favorito } }
//     excedentes: colecao,   // cópias acima de 4, trocáveis
//     deck: [{ id, quantidade }],          // deck atual, sempre 60
//     deckAnterior: [{ id, quantidade }] | null, // p/ mostrar a evolução
//     historicoPacotes: [{ data, colecao, cartas: [id], itens,
//                          novas, relevantes, descartadas }],
//     historicoTrocas: [{ data, enviada, recebida }],
//     pacotesCredito: n,     // pacotes espelhados ainda não abertos
//     estatisticas: { pacotesAbertos, cartasRecebidas, cartasNovas,
//                     excedentesGerados, trocas },
//   }
//
// O deck é reconstruído do zero a cada pacote/troca, só com o
// inventário + Energias Básicas grátis. Desde a v0.14 ele mantém
// três decks (Favorito do tipo inicial, Modular contra o deck ativo
// do jogador e Competitivo no molde das listas da biblioteca) e usa
// o melhor no confronto, com histerese; rival.deck continua sendo o
// deck em uso e rival.deckEscolhido diz qual dos três é (ver a seção
// "três decks do rival" neste arquivo). A pontuação de
// cada carta usa só dados impressos no catálogo (HP, dano, custo,
// raridade, ex, habilidade/efeito presente) — nenhum efeito é
// inventado: texto de efeito só entra como "tem efeito" e palavras
// reais do texto (comprar/buscar no deck etc.); com `efeitos`
// informado, carta sem suporte no motor perde pontos, mas não é
// banida.

import {
  normalizeCollection, collectionCount, addToCollection,
  rivalReceivePack, rarityKey, RARITY_KEYS, limiteCopiasDeck,
} from './packs.js';
import {
  validateDeck, isAceSpec, isBasicEnergyEntry, copiesUsedInDecks,
} from './decks.js';
import { canonicalEnergyType } from './energy.js';
import { cartaSemSuporte } from './effects.js';
import { cardFormats } from './format.js';
import { cartaProibidaIA } from './ia-proibidas.js';
// v0.14: força avaliada/faixa do deck (a mesma conta da recompensa)
// p/ comparar os três decks do rival no confronto com o jogador.
import { avaliarDeck, pokemonUtilizavelNoDeck } from './especialista.js';

export const STARTER_TYPES = ['grama', 'fogo', 'agua'];
export const TYPE_LABELS = { grama: 'Grama', fogo: 'Fogo', agua: 'Água' };
const COUNTER = { grama: 'fogo', fogo: 'agua', agua: 'grama' };

// Tipo do rival (PT) -> tipo canônico do catálogo EN e Energia Básica.
const TIPO_CANONICO = { grama: 'Grass', fogo: 'Fire', agua: 'Water' };
const CANONICO_PARA_TIPO = { Grass: 'grama', Fire: 'fogo', Water: 'agua' };
export const ENERGIA_BASICA_DO_TIPO = {
  grama: 'mee-001', fogo: 'mee-002', agua: 'mee-003',
};
const ENERGIA_BASICA_CANONICA = {
  Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
  Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
  Darkness: 'mee-007', Metal: 'mee-008',
};

export function rivalTypeFor(playerType) {
  return COUNTER[normalizarTipo(playerType)] || null;
}

// Aceita 'grama'/'fogo'/'agua' (com ou sem acento), o nome canônico
// ('Grass') ou localizado ('Planta'); devolve o tipo PT dos iniciais
// ou null se não for um dos três.
export function normalizarTipo(tipo) {
  const texto = normalizarTexto(tipo);
  if (STARTER_TYPES.includes(texto)) return texto;
  const canonico = canonicalEnergyType(tipo);
  return CANONICO_PARA_TIPO[canonico] || null;
}

// Tipo canônico ('Grass'/'Fire'/'Water'/...) a partir de qualquer
// grafia aceita; null se desconhecido.
export function tipoCanonicoRival(tipo) {
  const pt = normalizarTipo(tipo);
  if (pt) return TIPO_CANONICO[pt];
  return canonicalEnergyType(tipo);
}

// Id da Energia Básica grátis do tipo (mee-001..008) ou null.
export function energiaBasicaDoTipo(tipo) {
  const pt = normalizarTipo(tipo);
  if (pt) return ENERGIA_BASICA_DO_TIPO[pt];
  return ENERGIA_BASICA_CANONICA[canonicalEnergyType(tipo)] || null;
}

// ---------- utilidades internas ----------

// v0.14.1 (performance): caches internos que NÃO mudam nenhuma
// conta — só evitam refazer a mesma leitura da mesma carta milhares
// de vezes na reavaliação dos três decks (o Competitivo varre o
// inventário inteiro p/ cada falta de cada lista da biblioteca).
// Carta do catálogo é imutável na sessão, então WeakMap por objeto
// da carta é seguro; textos normalizados têm cache com teto.
const cacheTextoNormalizado = new Map();
function normalizarTexto(s) {
  const bruto = String(s ?? '');
  let pronto = cacheTextoNormalizado.get(bruto);
  if (pronto === undefined) {
    pronto = bruto
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .trim().toLowerCase().replace(/\s+/g, ' ');
    if (cacheTextoNormalizado.size > 30000) cacheTextoNormalizado.clear();
    cacheTextoNormalizado.set(bruto, pronto);
  }
  return pronto;
}

function clonar(valor) {
  if (valor == null || typeof valor !== 'object') return valor;
  return structuredClone(valor);
}

function inteiroNaoNegativo(n) {
  const v = Math.floor(Number(n));
  // Teto seguro (auditoria Rival 2026-12-28, mesma regra de
  // save.js/packs.js): contagem absurda de save editado (1e308)
  // somava p/ Infinity e o JSON gravava null, apagando o campo
  // na leitura seguinte; 1e21 nem decrementava ao abrir pacote.
  return Number.isFinite(v) && v > 0
    ? Math.min(v, Number.MAX_SAFE_INTEGER) : 0;
}

// Objeto puro (não lista/texto/número) ou {}: campo malformado de
// save editado/importado não derruba a normalização nem vira
// coleção de índices ("0", "1"...).
const ehObjeto = (v) => Boolean(v) && typeof v === 'object'
  && !Array.isArray(v);
const objetoOuVazio = (v) => (ehObjeto(v) ? v : {});
const textoOuNull = (v) => (typeof v === 'string' && v ? v : null);

// Entradas de deck [{ id, quantidade }] mescladas por id, sem zeros.
// Só lista de verdade: deck como objeto lançava "not iterable" e
// deck como texto virava uma carta por letra (auditoria Rival
// 2026-12-28); id só texto, quantidade com teto seguro.
function normalizarEntradasDeck(cartas) {
  const porId = new Map();
  for (const e of Array.isArray(cartas) ? cartas : []) {
    const id = typeof e === 'string' ? e : e?.id;
    const quantidade = typeof e === 'string'
      ? 1 : inteiroNaoNegativo(e?.quantidade);
    if (typeof id !== 'string' || !id || !quantidade) continue;
    porId.set(id, Math.min(Number.MAX_SAFE_INTEGER,
      (porId.get(id) || 0) + quantidade));
  }
  return [...porId.entries()].map(([id, quantidade]) => ({ id, quantidade }));
}

// Características derivadas de uma carta, calculadas uma vez por
// objeto de carta (v0.14.1): categoria, estágio, tipo de Treinador,
// tipos/Fraquezas/Resistências canônicos, dano máximo, ex/Mega,
// chaves de nome, ACE SPEC, funções do texto e tipos de Energia que
// ela fornece. Mesmas leituras de sempre, sem repetir regex/parse.
const cacheCaracteristicas = new WeakMap();
function caracteristicasCarta(card) {
  if (!card || typeof card !== 'object') return null;
  let c = cacheCaracteristicas.get(card);
  if (c) return c;
  const categoriaTexto = normalizarTexto(card.category);
  const categoria = categoriaTexto.startsWith('pok') ? 'pokemon'
    : categoriaTexto.startsWith('energ') ? 'energia' : 'treinador';
  let estagio = null;
  if (categoria === 'pokemon') {
    const e = normalizarTexto(card.stage).replace(/\s+/g, '');
    if (['basic', 'basico', 'basis', 'base'].includes(e)) estagio = 0;
    else if (['stage1', 'estagio1', 'rang1', 'niveau1', 'fase1'].includes(e)) estagio = 1;
    else if (['stage2', 'estagio2', 'rang2', 'niveau2', 'fase2',
      'break', 'turbo', 'vmax'].includes(e)) estagio = 2;
    else estagio = card.evolveFrom ? 1 : 0;
  }
  let tipoTreinadorValor = 'treinador';
  const tt = normalizarTexto(card.trainerType);
  // Fóssil antes do tipo impresso: no catálogo ele é Item, e a
  // checagem no fim da cadeia nunca disparava (auditoria
  // deckbuilding 2026-12-28). Treinador jogado como Pokémon
  // Básico (texto real da carta).
  if (categoria === 'treinador'
    && /as if it were a \d+-hp basic|como se fosse um pokemon basico/i
      .test(normalizarTexto(card.effect))) tipoTreinadorValor = 'fossil';
  else if (['supporter', 'apoiador', 'partidario', 'soutien',
    'unterstutzerkarte', 'aiuto'].includes(tt)) tipoTreinadorValor = 'apoiador';
  else if (['item', 'objeto', 'objet', 'oggetto', 'gegenstand'].includes(tt)) tipoTreinadorValor = 'item';
  else if (['tool', 'ferramenta', 'herramienta', 'outil',
    'werkzeug', 'strumento'].includes(tt)) tipoTreinadorValor = 'ferramenta';
  else if (['stadium', 'estadio', 'stade', 'stadion'].includes(tt)) tipoTreinadorValor = 'estadio';
  const tipos = (card.types || [])
    .map((t) => canonicalEnergyType(t)).filter(Boolean);
  // Tipos de Energia fornecidos: campo types ou símbolo {R}/{D}/...
  // do texto real ("provides {D} Energy", "provides every type").
  const simbolos = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning',
    P: 'Psychic', F: 'Fighting', D: 'Darkness', M: 'Metal',
    C: 'Colorless', N: 'Dragon', Y: 'Fairy' };
  const fornecidos = new Set(tipos);
  for (const m of String(card.effect || '').matchAll(/\{([A-Z])\}/g)) {
    if (simbolos[m[1]]) fornecidos.add(simbolos[m[1]]);
  }
  c = {
    categoria,
    estagio,
    tipoTreinador: tipoTreinadorValor,
    tipos,
    fraquezas: (card.weaknesses || [])
      .map((w) => canonicalEnergyType(w?.type)).filter(Boolean),
    resistencias: (card.resistances || [])
      .map((r) => canonicalEnergyType(r?.type)).filter(Boolean),
    danoMaximo: Math.max(0, ...(card.attacks || []).map(danoDoAtaque)),
    ex: /^(ex|EX)$/.test(card.suffix || '')
      || /\s(ex|EX)$/.test(card.name || ''),
    mega: /^mega\s/i.test(card.name || ''),
    chaveNome: normalizarTexto(card.name) || card.id || '',
    evolveFromChave: card.evolveFrom
      ? normalizarTexto(card.evolveFrom) : null,
    aceSpec: isAceSpec(card),
    // Consistência: busca/compra sustenta evolução; Doce Raro
    // resolve o gargalo do Estágio 1 numa linha de Estágio 2.
    buscaCompra: categoria === 'treinador' && /search your deck|draw \d+ cards?|shuffle your hand .*draw|procure no seu baralho|compre \d+ cartas?/i
      .test(card.effect || ''),
    doceRaro: categoria === 'treinador' && (/rare candy|doce raro/i
      .test(card.name || '')
      || /evolve .*stage 2|evolua .*est[aá]gio 2/i.test(card.effect || '')),
    fornecidos,
    forneceTodoTipo: /provides every type/i.test(card.effect || ''),
    funcoes: null, // preguiçoso: só o substituto competitivo usa
  };
  cacheCaracteristicas.set(card, c);
  return c;
}

function categoriaDaCarta(card) {
  return caracteristicasCarta(card)?.categoria ?? 'treinador';
}

// 0 Básico, 1 Estágio 1, 2 Estágio 2 (BREAK/VMAX evoluem de alguém:
// contam como evolução final p/ a montagem), null se não for Pokémon.
function estagioDaCarta(card) {
  return caracteristicasCarta(card)?.estagio ?? null;
}

function tipoTreinador(card) {
  return caracteristicasCarta(card)?.tipoTreinador ?? 'treinador';
}

const ehEx = (card) => caracteristicasCarta(card)?.ex ?? false;
const ehMega = (card) => caracteristicasCarta(card)?.mega ?? false;

function danoDoAtaque(ataque) {
  const dano = parseInt(String(ataque?.damage ?? ''), 10);
  return Number.isFinite(dano) ? dano : 0;
}

// Ataque pagável só com Energias Básicas dos tipos de Energia do
// deck (+ Incolor). v0.14: aceita 1 tipo (Favorito, como sempre) ou
// até 2 tipos (Modular/Competitivo).
function ataquePagavel(ataque, tiposEnergia) {
  const tipos = Array.isArray(tiposEnergia)
    ? tiposEnergia : [tiposEnergia];
  return (ataque?.cost || []).every((custo) => {
    const canonico = canonicalEnergyType(custo);
    return canonico === 'Colorless' || tipos.includes(canonico);
  });
}

function tiposCanonicos(card) {
  return caracteristicasCarta(card)?.tipos ?? [];
}

// Palavras reais do texto de efeito (EN/PT): só contam se estiverem
// escritas na carta. Teto p/ um texto longo não dominar a pontuação.
const PALAVRAS_EFEITO = [
  [/draw \d+ cards?|compre \d+ cartas?|comprar \d+ cartas?/i, 10],
  [/search your deck|procure no seu baralho|buscar no baralho/i, 9],
  [/attach .*energy|anexe .*energia/i, 6],
  [/switch .*active|troque .*ativo/i, 5],
  [/heal \d+|cure \d+/i, 5],
  [/discard .*from your opponent|descarte .*do oponente/i, 5],
  [/shuffle .*into .*deck|embaralhe .*no baralho/i, 3],
];
function bonusTextoEfeito(texto) {
  if (!texto) return 0;
  let bonus = 0;
  for (const [padrao, pontos] of PALAVRAS_EFEITO) {
    if (padrao.test(texto)) bonus += pontos;
  }
  return Math.min(16, bonus);
}

// ---------- pontuação de carta ----------

// Pontuação transparente de uma carta para o deck do rival (~0-140).
// tipo: tipo do rival em qualquer grafia. efeitos: mapa de
// efeitos.json (opcional) — carta sem suporte no motor perde 14.
// v0.14: tiposEnergia (1-2 tipos canônicos) substitui o tipo único
// nos decks Modular/Competitivo; sem ele, a conta é exatamente a de
// sempre (Favorito intocado).
// Cache de pontuação (v0.14.1): a conta só depende da carta, dos
// tipos de Energia do deck e do mapa de efeitos (suporte). WeakMap
// por mapa de efeitos -> por carta -> por tipos. Mesmo resultado,
// sem recalcular texto/raridade/suporte a cada varredura.
const SEM_EFEITOS = {};
const cachePontuacao = new WeakMap();
const cacheSemSuporte = new WeakMap();
function cartaSemSuporteCacheado(card, efeitos) {
  if (!efeitos || !card) return cartaSemSuporte(card, efeitos);
  let porCarta = cacheSemSuporte.get(efeitos);
  if (!porCarta) { porCarta = new WeakMap(); cacheSemSuporte.set(efeitos, porCarta); }
  let valor = porCarta.get(card);
  if (valor === undefined) {
    valor = cartaSemSuporte(card, efeitos);
    porCarta.set(card, valor);
  }
  return valor;
}
export function pontuarCartaRival(card, {
  tipo = null, efeitos = null, tiposEnergia = null,
} = {}) {
  if (!card) return 0;
  const tipoCanonico = tipoCanonicoRival(tipo);
  const tiposEnergiaCanon = (tiposEnergia
    ? tiposEnergia.map((t) => tipoCanonicoRival(t)).filter(Boolean)
    : (tipoCanonico ? [tipoCanonico] : []));
  const chaveEfeitos = efeitos && typeof efeitos === 'object'
    ? efeitos : SEM_EFEITOS;
  let porCarta = cachePontuacao.get(chaveEfeitos);
  if (!porCarta) { porCarta = new WeakMap(); cachePontuacao.set(chaveEfeitos, porCarta); }
  let porTipos = porCarta.get(card);
  if (!porTipos) { porTipos = new Map(); porCarta.set(card, porTipos); }
  const chaveTipos = tiposEnergiaCanon.join('|');
  let pontos = porTipos.get(chaveTipos);
  if (pontos === undefined) {
    pontos = pontuarCartaRivalSemCache(card, tiposEnergiaCanon, efeitos);
    porTipos.set(chaveTipos, pontos);
  }
  return pontos;
}
function pontuarCartaRivalSemCache(card, tiposEnergiaCanon, efeitos) {
  if (isBasicEnergyEntry(card.id, card)) return 0;
  const raridade = Math.max(0, RARITY_KEYS.indexOf(rarityKey(card)));
  let pontos = raridade * 1.6;
  if (cardFormats(card).padrao) pontos += 3;
  if (efeitos && cartaSemSuporteCacheado(card, efeitos)) pontos -= 14;

  const categoria = categoriaDaCarta(card);
  if (categoria === 'pokemon') {
    const estagio = estagioDaCarta(card);
    pontos += (Number(card.hp) || 0) / 8;
    pontos += estagio === 2 ? 8 : estagio === 1 ? 4 : 0;
    if (ehEx(card)) pontos += 12;
    if (ehMega(card)) pontos += 6;
    pontos -= (Number(card.retreat) || 0) * 1.5;

    const tipos = tiposCanonicos(card);
    if (tiposEnergiaCanon.length
      && tipos.some((t) => tiposEnergiaCanon.includes(t))) pontos += 18;
    else if (tipos.includes('Colorless')) pontos += 7;
    else if (tiposEnergiaCanon.length) pontos -= 12;

    const ataques = card.attacks || [];
    const pagaveis = tiposEnergiaCanon.length
      ? ataques.filter((a) => ataquePagavel(a, tiposEnergiaCanon))
      : ataques;
    const avaliados = pagaveis.length ? pagaveis : ataques;
    let melhorAtaque = 0;
    for (const ataque of avaliados) {
      const dano = danoDoAtaque(ataque);
      const custo = (ataque.cost || []).length;
      const valor = dano / 6 + (custo ? dano / custo / 4 : dano / 3)
        + (ataque.effect ? 2.5 : 0)
        + bonusTextoEfeito(ataque.effect) * 0.5;
      if (valor > melhorAtaque) melhorAtaque = valor;
    }
    pontos += pagaveis.length ? melhorAtaque : melhorAtaque * 0.3;
    // Sem nenhum ataque pagável com a Energia do deck, a carta só
    // serve como apoio de habilidade útil sem atacar (v0.14.4, a
    // mesma regra do especialista: Solgaleo buscando Energia Metal
    // num deck sem Metal é peso morto, não apoio).
    if (tiposEnergiaCanon.length && ataques.length && !pagaveis.length) {
      pontos -= pokemonUtilizavelNoDeck(card, tiposEnergiaCanon) ? 30 : 80;
    }
    const habilidades = card.abilities || [];
    pontos += Math.min(14, habilidades.length * 7);
    for (const habilidade of habilidades) {
      pontos += bonusTextoEfeito(habilidade.effect) * 0.5;
    }
  } else if (categoria === 'treinador') {
    const base = {
      apoiador: 34, item: 30, ferramenta: 24,
      estadio: 22, fossil: 16, treinador: 26,
    }[tipoTreinador(card)];
    pontos += base;
    if (isAceSpec(card)) pontos += 16;
    // Sem texto no catálogo (ex.: Treinadores da me06) vale o valor
    // genérico do tipo de Treinador — nenhum efeito é presumido.
    pontos += card.effect ? bonusTextoEfeito(card.effect) : 5;
    // Treinador morto p/ as Energias do deck (auditoria
    // deckbuilding 2026-12-28): Janine/Wondrous Patch/N's PP Up
    // entravam x3 num Favorito de Grama porque a pontuação só via
    // "buscar/anexar Energia". Citar Energia/Pokémon de tipo que o
    // deck não fornece (e nenhum tipo aproveitável) derruba a
    // carta; Tera/Ancient/Future perde menos (o marcador é por id
    // em marcadores.json, que o montador não recebe — pode haver
    // alvo no deck, mas sem garantia não vale preço cheio).
    if (tiposEnergiaCanon.length && card.effect) {
      const simbolos = { G: 'Grass', R: 'Fire', W: 'Water',
        L: 'Lightning', P: 'Psychic', F: 'Fighting', D: 'Darkness',
        M: 'Metal', C: 'Colorless', N: 'Dragon', Y: 'Fairy' };
      const citadosEnergia = new Set();
      const citadosPokemon = new Set();
      for (const m of card.effect.matchAll(
        /\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Fairy|Colorless)\s+(Energy|Pokémon)/g)) {
        (m[2] === 'Energy' ? citadosEnergia : citadosPokemon).add(m[1]);
      }
      for (const m of card.effect.matchAll(/\{([A-Z])\}\s*(Energy|Pokémon)/g)) {
        if (simbolos[m[1]]) {
          (m[2] === 'Energy' ? citadosEnergia : citadosPokemon)
            .add(simbolos[m[1]]);
        }
      }
      const util = (t) => t === 'Colorless'
        || tiposEnergiaCanon.includes(t);
      if ((citadosEnergia.size && ![...citadosEnergia].some(util))
        || (citadosPokemon.size && ![...citadosPokemon].some(util))) {
        pontos -= 38;
      }
      if (/\b(Tera|Ancient|Future) Pokémon\b/.test(card.effect)) {
        pontos -= 25;
      }
    }
  } else { // Energia Especial (a Básica já saiu com 0 acima)
    pontos += 24;
    const caract = caracteristicasCarta(card);
    const fornecidos = new Set(caract.fornecidos);
    if (caract.forneceTodoTipo) {
      for (const t of tiposEnergiaCanon) fornecidos.add(t);
    }
    if (tiposEnergiaCanon.some((t) => fornecidos.has(t))) pontos += 10;
    else if (!fornecidos.size || fornecidos.has('Colorless')) pontos += 5;
    else pontos -= 24; // fornece só Energia de outro tipo: inútil aqui
    if (card.effect) pontos += 4;
  }
  return Math.round(pontos * 10) / 10;
}

// Força bruta de um deck: soma da pontuação das cartas que não são
// Energia Básica. Serve p/ comparar o deck antes/depois de pacotes.
export function forcaDeckRival(cartas, { cardsById = {}, tipo = null, efeitos = null } = {}) {
  let total = 0;
  for (const e of normalizarEntradasDeck(cartas)) {
    total += pontuarCartaRival(cardsById[e.id], { tipo, efeitos }) * e.quantidade;
  }
  return Math.round(total * 10) / 10;
}

// ---------- diferença entre decks ----------

// O que mudou do deck anterior para o atual (por id).
// -> { entraram, sairam, alteradas: [{ id, de, para, diferenca }],
//      totalAlterado }  (totalAlterado = cópias que entraram)
export function diferencaDecks(deckAnterior, deckAtual) {
  const antes = new Map(normalizarEntradasDeck(deckAnterior)
    .map((e) => [e.id, e.quantidade]));
  const depois = new Map(normalizarEntradasDeck(deckAtual)
    .map((e) => [e.id, e.quantidade]));
  const entraram = [];
  const sairam = [];
  const alteradas = [];
  let totalAlterado = 0;
  for (const [id, quantidade] of depois) {
    const de = antes.get(id) || 0;
    if (!de) entraram.push({ id, quantidade });
    else if (de !== quantidade) {
      alteradas.push({ id, de, para: quantidade, diferenca: quantidade - de });
    }
    if (quantidade > de) totalAlterado += quantidade - de;
  }
  for (const [id, quantidade] of antes) {
    if (!depois.has(id)) sairam.push({ id, quantidade });
  }
  const porId = (a, b) => a.id.localeCompare(b.id);
  return {
    entraram: entraram.sort(porId),
    sairam: sairam.sort(porId),
    alteradas: alteradas.sort(porId),
    totalAlterado,
  };
}

// ---------- montagem / evolução do deck ----------

// Donos de Pokémon do catálogo ("N", "Team Rocket", "Ethan"...).
const cacheDonosRival = new WeakMap();
function donosDoCatalogo(cardsById) {
  if (!cardsById || typeof cardsById !== 'object') return [];
  let donos = cacheDonosRival.get(cardsById);
  if (!donos) {
    donos = [...new Set(Object.values(cardsById)
      .map((c) => c?.name?.match(/^(.+?)'s /)?.[1]).filter(Boolean))];
    cacheDonosRival.set(cardsById, donos);
  }
  return donos;
}

// O que o inventário tem de verdade, p/ Treinador com requisito
// impossível nem entrar (dono ausente, Mega/ex/Estágio 2 que ele
// não tem): carta morta certa, não questão de pontuação.
function contextoInventario(inventario, cardsById) {
  const nomesPokemon = new Set();
  const nomesEstagio1 = new Set();
  const estagios2 = [];
  let temMega = false;
  let temEx = false;
  let temEstagio1 = false;
  for (const id of Object.keys(inventario || {})) {
    if (!collectionCount(inventario, id)) continue;
    const card = cardsById?.[id];
    if (!card || categoriaDaCarta(card) !== 'pokemon') continue;
    nomesPokemon.add(card.name);
    if (ehMega(card)) temMega = true;
    if (ehEx(card)) temEx = true;
    if (estagioDaCarta(card) === 1) {
      temEstagio1 = true;
      nomesEstagio1.add(normalizarTexto(card.name));
    }
    if (estagioDaCarta(card) === 2) estagios2.push(card);
  }
  // Decisão c8 (2026-12-28): Estágio 2 sem o Estágio 1 dele no
  // inventário é ignorado pelo Rival — nem ele nem o Doce Raro
  // entram contando com pular o Estágio 1. Por isso temEstagio2
  // aqui é só Estágio 2 com linha (Estágio 1 presente); o órfão
  // não sustenta Treinador de Estágio 2/Doce Raro.
  const temEstagio2 = estagios2.some((card) => card.evolveFrom
    && nomesEstagio1.has(normalizarTexto(card.evolveFrom)));
  return {
    nomesPokemon, temMega, temEx, temEstagio1, temEstagio2,
    donos: donosDoCatalogo(cardsById),
  };
}

function treinadorRequisitoImpossivel(card, contexto) {
  const texto = card?.effect || '';
  if (!texto || !contexto) return false;
  for (const dono of contexto.donos) {
    if (texto.includes(`${dono}'s Pokémon`)
      && ![...contexto.nomesPokemon].some(
        (nome) => nome.startsWith(`${dono}'s `))) return true;
  }
  // Mega/ex próprios: menção ao ex do oponente, negação ("isn't a
  // Mega", Poké Pad buscando quem NÃO tem Rule Box) e uso parcial
  // (AZ/Kieran) não são requisito.
  if (!contexto.temMega
    && /your Mega Evolution Pokémon ex|for a Mega Evolution Pokémon ex/
      .test(texto)) return true;
  if (!contexto.temEx
    && /Search your deck for [^.]*Pokémon ex/.test(texto)) return true;
  if (!contexto.temEstagio2
    && (/skipping the Stage 1/.test(texto)
      || (/Stage 2 Pokémon/.test(texto)
        && !/Basic Pokémon/.test(texto)))) return true;
  if (!contexto.temEstagio1 && /Stage 1 Pokémon/.test(texto)
    && !/Basic Pokémon/.test(texto)) return true;
  if (!contexto.temEstagio1 && !contexto.temEstagio2
    && /Evolution Pokémon/.test(texto)) return true;
  return false;
}

// Agrupa o inventário por nome (regra de 4 cópias é por nome: artes
// diferentes da mesma carta contam juntas, entra a de maior pontuação
// primeiro). Cartas fora do catálogo e Energias Básicas ficam fora.
function gruposDoInventario(inventario, cardsById, tipo, efeitos,
  { tiposEnergia = null, bonusCarta = null } = {}) {
  const grupos = new Map();
  const ignoradas = [];
  for (const id of Object.keys(inventario || {})) {
    const quantidade = collectionCount(inventario, id);
    if (!quantidade) continue;
    const card = cardsById?.[id];
    if (!card) { ignoradas.push(id); continue; }
    // Lista oculta (v0.11): carta que trava a IA não entra no deck
    // do rival (continua no inventário/excedentes normalmente).
    if (cartaProibidaIA(id)) continue;
    if (isBasicEnergyEntry(id, card)) continue;
    const caract = caracteristicasCarta(card);
    // Mesmo nome com estágios diferentes (Greninja ex Básico da
    // 30th x Estágio 2, Gengar ex, Espeon ex...): grupo separado
    // por estágio, senão o estágio do grupo era o da primeira arte
    // do inventário e a emissão podia soltar evolução órfã contada
    // como Básico. O teto de 4 por nome continua valendo entre os
    // grupos do mesmo nome (elegivel em montarDeckRival).
    const nomeChave = caract.chaveNome || id;
    const chave = caract.categoria === 'pokemon'
      ? `${nomeChave}#${caract.estagio ?? 0}` : nomeChave;
    if (!grupos.has(chave)) {
      grupos.set(chave, {
        chave,
        nomeChave,
        card,
        nome: card.name || id,
        categoria: caract.categoria,
        estagio: caract.estagio,
        tipoTreinador: caract.categoria === 'treinador'
          ? caract.tipoTreinador : null,
        evolveFromChave: caract.evolveFromChave,
        aceSpec: caract.aceSpec,
        buscaCompra: caract.buscaCompra,
        doceRaro: caract.doceRaro,
        ex: caract.ex,
        mega: caract.mega,
        ids: [],
        disponivel: 0,
        pontuacao: 0,
        potencial: 0,
        // v0.14.4: Pokémon que não ataca com as Energias do deck nem
        // serve de apoio pela habilidade (regra do especialista).
        // Só vira false se alguma arte dele funcionar no deck.
        morto: caract.categoria === 'pokemon',
        utilizavelDisponivel: 0,
        ancestralChave: null,
      });
    }
    const grupo = grupos.get(chave);
    // v0.14: bônus do confronto (Modular) entra na pontuação do
    // grupo — e no potencial da linha, p/ o Básico da evolução que
    // bate na Fraqueza entrar junto. Sem bônus, conta de sempre.
    const pontuacao = pontuarCartaRival(card,
      { tipo, efeitos, tiposEnergia })
      + (bonusCarta ? bonusCarta(card) || 0 : 0);
    const tiposEfetivos = (tiposEnergia
      ? tiposEnergia.map((t) => tipoCanonicoRival(t)).filter(Boolean)
      : [tipoCanonicoRival(tipo)].filter(Boolean));
    // Artes do mesmo nome podem ter ataques diferentes (Pikachu ex
    // de custo misto x de custo Incolor): só a arte que funciona
    // com as Energias do deck conta p/ entrar, e entra primeiro.
    const utilizavel = caract.categoria !== 'pokemon'
      || !tiposEfetivos.length
      || pokemonUtilizavelNoDeck(card, tiposEfetivos);
    grupo.ids.push({ id, quantidade, pontuacao, utilizavel });
    if (utilizavel) {
      grupo.morto = false;
      grupo.utilizavelDisponivel = Math.min(4,
        grupo.utilizavelDisponivel + quantidade);
    }
    grupo.disponivel = Math.min(4, grupo.disponivel + quantidade);
    if (pontuacao > grupo.pontuacao) grupo.pontuacao = pontuacao;
    if (caract.aceSpec) grupo.aceSpec = true;
  }
  for (const grupo of grupos.values()) {
    grupo.ids.sort((a, b) => Number(b.utilizavel) - Number(a.utilizavel)
      || b.pontuacao - a.pontuacao
      || a.id.localeCompare(b.id));
  }
  // Potencial da linha: melhor descendente que o inventário permite
  // montar. É o que faz o Básico fraco de uma linha forte entrar.
  const filhos = new Map();
  for (const grupo of grupos.values()) {
    if (!grupo.evolveFromChave) continue;
    if (!filhos.has(grupo.evolveFromChave)) filhos.set(grupo.evolveFromChave, []);
    filhos.get(grupo.evolveFromChave).push(grupo);
  }
  // Ancestral de passagem não é morto: Kirlia (Psíquico) não ataca
  // num deck Lutador, mas é o caminho p/ o Mega Gallade ex. Só
  // vale se algum descendente direto funciona no deck.
  for (const estagio of [2, 1, 0]) {
    for (const grupo of grupos.values()) {
      if (!grupo.morto || grupo.categoria !== 'pokemon'
        || grupo.estagio !== estagio) continue;
      const filhoUtil = (filhos.get(grupo.nomeChave) || [])
        .some((filho) => !filho.morto
          && (filho.estagio ?? 0) > (grupo.estagio ?? 0));
      if (filhoUtil) {
        grupo.morto = false;
        grupo.utilizavelDisponivel = grupo.disponivel;
      }
    }
  }
  // Treinador com requisito impossível no inventário é morto.
  const contextoInv = contextoInventario(inventario, cardsById);
  for (const grupo of grupos.values()) {
    if (grupo.categoria === 'treinador'
      && treinadorRequisitoImpossivel(grupo.card, contextoInv)) {
      grupo.morto = true;
    }
    // Grupo ancestral concreto (estágio anterior do mesmo nome de
    // evolução; fóssil pré-estágio cai p/ o grupo do nome puro).
    if (grupo.evolveFromChave) {
      const alvo = `${grupo.evolveFromChave}#${(grupo.estagio ?? 1) - 1}`;
      grupo.ancestralChave = grupos.has(alvo) ? alvo
        : (grupos.has(grupo.evolveFromChave)
          ? grupo.evolveFromChave : null);
    }
    // c8: Estágio 2 sem o Estágio 1 dele no inventário é morto
    // nesta montagem (o Doce Raro não o ressuscita); sem isso ele
    // ainda pesava no potencial/linha e sustentava Doce Raro.
    if (grupo.categoria === 'pokemon' && grupo.estagio === 2
      && grupos.get(grupo.ancestralChave)?.estagio !== 1) {
      grupo.morto = true;
    }
  }
  const potencialDe = (grupo, vistos) => {
    let melhor = grupo.pontuacao;
    for (const filho of filhos.get(grupo.nomeChave) || []) {
      // Evolução morta não puxa os ancestrais p/ o deck (v0.14.4).
      if (vistos.has(filho.chave) || filho.morto) continue;
      vistos.add(filho.chave);
      melhor = Math.max(melhor, potencialDe(filho, vistos));
    }
    return melhor;
  };
  for (const grupo of grupos.values()) {
    grupo.potencial = potencialDe(grupo, new Set([grupo.chave]));
  }
  // Linha evolutiva de cada grupo (consistência): raiz, estágio
  // máximo alcançável com o inventário e menor quantidade
  // disponível na cadeia até esse topo. Linha de Estágio 2 com
  // mínimo 1 é a 1/1/1 frágil: peça única pode estar nos Prêmios
  // e montar leva dois turnos — o marginal cobra isso.
  const raizDe = (grupo) => {
    let atual = grupo;
    const vistos = new Set([atual.chave]);
    while (atual.ancestralChave && grupos.has(atual.ancestralChave)
      && !vistos.has(atual.ancestralChave)) {
      atual = grupos.get(atual.ancestralChave);
      vistos.add(atual.chave);
    }
    return atual;
  };
  for (const grupo of grupos.values()) {
    if (grupo.categoria !== 'pokemon') {
      grupo.linhaChave = null;
      grupo.linhaEstagioMax = 0;
      grupo.linhaMinimoDisponivel = 0;
      grupo.linhaCompleta = false;
      continue;
    }
    const raiz = raizDe(grupo);
    grupo.linhaChave = raiz.nomeChave;
    // Melhor caminho descendente a partir da raiz (maior estágio;
    // desempate pelo caminho menos frágil).
    let melhor = { estagio: raiz.estagio ?? 0, minimo: raiz.disponivel };
    const andar = (atual, minimo, vistos) => {
      for (const filho of filhos.get(atual.nomeChave) || []) {
        if (vistos.has(filho.chave) || filho.morto) continue;
        const minFilho = Math.min(minimo, filho.disponivel);
        const est = filho.estagio ?? 0;
        if (est > melhor.estagio
          || (est === melhor.estagio && minFilho > melhor.minimo)) {
          melhor = { estagio: est, minimo: minFilho };
        }
        andar(filho, minFilho, new Set([...vistos, filho.chave]));
      }
    };
    andar(raiz, raiz.disponivel, new Set([raiz.chave]));
    grupo.linhaEstagioMax = melhor.estagio;
    grupo.linhaMinimoDisponivel = melhor.minimo;
    // Linha completa no inventário (d1): raiz Básica e cadeia
    // presente até pelo menos o Estágio 1 (Estágio 2 órfão, sem
    // Estágio 1, não completa linha nenhuma — c8).
    grupo.linhaCompleta = (raiz.estagio ?? 0) === 0
      && melhor.estagio >= 1;
  }
  return { grupos: [...grupos.values()], ignoradas };
}

// Quantas cópias o rival quer de cada carta quando há escolha:
// linha principal 4/3/3, ex Básico 2-3 (prêmio), Apoiador forte 4,
// Ferramenta/Estádio 2, ACE SPEC 1 (regra), Energia Especial 2.
function copiasDesejadas(grupo) {
  if (grupo.aceSpec) return 1;
  if (grupo.categoria === 'pokemon') {
    if (grupo.estagio >= 1) return 3;
    if (grupo.potencial > grupo.pontuacao) {
      return grupo.potencial >= 60 ? 4 : 3;
    }
    if (/\s(ex|EX)$/.test(grupo.nome || '')) return grupo.pontuacao >= 90 ? 3 : 2;
    return grupo.pontuacao >= 60 ? 3 : 2;
  }
  if (grupo.categoria === 'treinador') {
    if (grupo.tipoTreinador === 'apoiador') {
      return grupo.pontuacao >= 50 ? 4 : 3;
    }
    if (grupo.tipoTreinador === 'item') {
      return grupo.pontuacao >= 45 ? 4 : 3;
    }
    return 2; // ferramenta, estádio, fóssil
  }
  return 2; // Energia Especial
}

// Bônus de linha evolutiva completa (d1, 2026-12-28), em pontos
// do marginal (abertura/concentração, ver marginal). Medido em
// IA vs IA com sementes pareadas contra especialista Lendário,
// desenho final: inventário realista (deck inicial + 30/80
// pacotes, 6 cenários, 36 jogos/valor) linhas/deck 0 -> 0,67 e
// evoluções 0 -> 1,7 com 50, vitória 36,1% -> 33,3%; coleção
// cheia (3 tipos, 54 jogos/valor) 1 linha concentrada por tipo
// (grama/fogo 2/2/2/2), vitória 44,4% -> 38,9%. Valores menores
// (20-35) abriam linha singleton 1/1/1 e perdiam mais; 70 não
// melhorou a composição realista. Ou seja: a pilha de Básicos ex
// continua um pouco mais forte na IA atual e o bônus cobra esse
// preço p/ o deck ter linha evolutiva de verdade; 50 é o platô.
// 0 = comportamento anterior, só Básicos ex.
export const BONUS_LINHA_COMPLETA_RIVAL = 50;

// Monta o melhor deck de 60 só do inventário + Energias Básicas
// grátis do tipo do rival. Determinístico: mesmo inventário, mesmo
// deck. Evolução só entra com a linha completa no inventário e nunca
// em quantidade maior que a do estágio anterior (3/3/3, 4/3/2...).
// Sem catálogo não há como pontuar: devolve deckAtual (ou vazio).
// -> { cartas, total, pontuacao, energiaBasica, composicao,
//      validacao, ignoradas }
export function montarDeckRival({
  inventario = {}, tipo = null, cardsById = null,
  efeitos = null, deckAtual = null,
  // v0.14 (Modular): tipos de Energia do deck (1-2), bônus de
  // confronto por carta e como repartir as Energias Básicas grátis
  // entre os tipos. Sem essas opções é o Favorito de sempre,
  // carta por carta igual ao comportamento anterior.
  tiposEnergia = null, bonusCarta = null, repartirEnergiasBasicas = null,
  // d1 (2026-12-28): bônus p/ abrir/completar linha evolutiva
  // completa no inventário, contra o deck só de Básicos ex que a
  // pontuação bruta montava. Valor calibrado em IA vs IA (ver
  // marginal); o parâmetro fica p/ a simulação comparar valores
  // sem editar o código.
  bonusLinhaCompleta = BONUS_LINHA_COMPLETA_RIVAL,
} = {}) {
  inventario = objetoOuVazio(inventario);
  const energiaBasica = energiaBasicaDoTipo(tipo) || 'mee-001';
  if (!cardsById || !Object.keys(cardsById).length) {
    const cartas = normalizarEntradasDeck(deckAtual);
    return {
      cartas,
      total: cartas.reduce((s, e) => s + e.quantidade, 0),
      pontuacao: 0,
      energiaBasica,
      composicao: composicaoDoDeck(cartas, cardsById),
      validacao: null,
      ignoradas: [],
    };
  }

  const { grupos, ignoradas } = gruposDoInventario(
    inventario, cardsById, tipo, efeitos, { tiposEnergia, bonusCarta });
  const porChave = new Map(grupos.map((g) => [g.chave, g]));
  const alocadas = new Map(grupos.map((g) => [g.chave, 0]));
  // Nomes com grupo em mais de um estágio: o teto de 4 cópias é
  // por nome, somando os estágios (Greninja ex Básico + Estágio 2).
  const gruposPorNome = new Map();
  for (const g of grupos) {
    if (!gruposPorNome.has(g.nomeChave)) gruposPorNome.set(g.nomeChave, []);
    gruposPorNome.get(g.nomeChave).push(g);
  }
  const estado = {
    pokemon: 0, basicos: 0, treinadores: 0, apoiadores: 0,
    estadios: 0, energiasEspeciais: 0, aceSpec: 0, total: 0,
    // Consistência: linhas evolutivas abertas (raiz -> cópias),
    // linhas de Estágio 2, espécies/Treinadores distintos e
    // busca/compra já alocada.
    linhas: new Map(), linhasEstagio2: new Map(),
    especies: new Set(), treinadoresDistintos: new Set(),
    buscaCompra: 0, evolucoes: 0,
  };
  const FATOR_COPIA = [1, 0.95, 0.9, 0.82];

  const elegivel = (grupo, limites) => {
    if (grupo.morto) return false;
    const atual = alocadas.get(grupo.chave);
    if (atual >= Math.min(grupo.disponivel, limites.copias(grupo),
      grupo.categoria === 'pokemon' ? grupo.utilizavelDisponivel : 4)) {
      return false;
    }
    if (estado.total >= limites.total) return false;
    if (grupo.aceSpec && estado.aceSpec >= 1) return false;
    const mesmoNome = gruposPorNome.get(grupo.nomeChave);
    if (mesmoNome.length > 1
      && mesmoNome.reduce((soma, g) => soma + alocadas.get(g.chave), 0) >= 4) {
      return false;
    }
    if (grupo.categoria === 'pokemon') {
      if (estado.pokemon >= limites.pokemon) return false;
      // Teto de linhas: muitas linhas evolutivas diferentes (e
      // principalmente de Estágio 2) viram peças soltas. Linha já
      // aberta continua podendo concentrar cópias.
      if (grupo.linhaEstagioMax >= 1
        && !estado.linhas.has(grupo.linhaChave)
        && estado.linhas.size >= (limites.linhasEvolucao ?? 99)) {
        return false;
      }
      if (grupo.linhaEstagioMax >= 2
        && !estado.linhasEstagio2.has(grupo.linhaChave)
        && estado.linhasEstagio2.size >= (limites.linhasEstagio2 ?? 99)) {
        return false;
      }
      if (grupo.estagio >= 1) {
        // Linha completa: evolução exige o estágio anterior no
        // inventário e no deck, em quantidade >= a dela.
        const ancestral = porChave.get(grupo.ancestralChave);
        if (!ancestral || alocadas.get(ancestral.chave) <= atual) return false;
      }
    } else if (grupo.categoria === 'treinador') {
      if (estado.treinadores >= limites.treinadores) return false;
      if (grupo.tipoTreinador === 'apoiador'
        && estado.apoiadores >= limites.apoiadores) return false;
      if (grupo.tipoTreinador === 'estadio' && estado.estadios >= 3) return false;
    } else if (estado.energiasEspeciais >= limites.energiasEspeciais) {
      return false;
    }
    return true;
  };

  const marginal = (grupo) => {
    const atual = alocadas.get(grupo.chave);
    let valor = grupo.pontuacao;
    // Primeira cópia do Básico/Estágio 1 carrega o potencial da linha.
    if (atual === 0 && grupo.potencial > grupo.pontuacao) {
      valor += (grupo.potencial - grupo.pontuacao) * 0.4;
    }
    if (atual === 0 && grupo.categoria === 'pokemon' && grupo.estagio >= 1) {
      valor += 4; // completar a linha
    }
    valor *= FATOR_COPIA[Math.min(atual, 3)];
    // --- consistência (pedido do Guinsilva: linha 1/1/1 é deck
    // ruim mesmo com topo forte) ---
    if (grupo.categoria === 'pokemon') {
      const linhaAberta = grupo.linhaChave
        && estado.linhas.has(grupo.linhaChave);
      if (atual === 0 && grupo.linhaEstagioMax >= 1 && !linhaAberta) {
        // Abrir linha evolutiva nova custa: cada linha a mais
        // disputa busca e turno; Estágio 2 custa mais (dois
        // turnos p/ montar) e linha frágil (mínimo 1 na cadeia,
        // risco de peça nos Prêmios) custa muito mais.
        valor -= 8 + estado.linhas.size * 10;
        if (grupo.linhaEstagioMax >= 2) {
          valor -= 12 + estado.linhasEstagio2.size * 18;
          valor -= grupo.linhaMinimoDisponivel <= 1 ? 24
            : grupo.linhaMinimoDisponivel === 2 ? 9 : 0;
        } else {
          valor -= grupo.linhaMinimoDisponivel <= 1 ? 13
            : grupo.linhaMinimoDisponivel === 2 ? 5 : 0;
        }
      }
      if (bonusLinhaCompleta > 0 && grupo.linhaCompleta
        && atual <= 2) {
        // d1: linha evolutiva completa no inventário ganha bônus
        // p/ abrir E concentrar. Só a abertura (1ª cópia de cada
        // estágio) abria várias linhas 1/1/1 singleton — mediu
        // pior em IA vs IA e a consistência cobra. Então: abrir a
        // PRIMEIRA linha ganha cheio, abrir outra ganha fração
        // decrescente, e completar/concentrar linha já aberta
        // (evolução que entra, 2ª/3ª cópia de cada estágio) ganha
        // fração alta — o deck fica com 1-2 linhas de verdade em
        // vez de peças soltas. Escalado pela robustez da cadeia:
        // linha frágil (mínimo 1) ganha pouco, linha com 3+
        // cópias em cada estágio ganha cheio, e linha de Estágio 2
        // ganha um pouco mais que a de Estágio 1. É o contrapeso
        // ao Básico ex solto, que avalia alto mas entrega 2-3
        // Prêmios por nocaute.
        const robustez = grupo.linhaMinimoDisponivel >= 3 ? 1
          : grupo.linhaMinimoDisponivel === 2 ? 0.75 : 0.4;
        const linhaAberta = grupo.linhaChave
          && estado.linhas.has(grupo.linhaChave);
        const fracao = linhaAberta
          ? [1, 1.2, 1][atual]
          : (estado.linhas.size === 0 ? 1
            : estado.linhas.size === 1 ? 0.45 : 0.2);
        valor += bonusLinhaCompleta * robustez * fracao
          * (grupo.linhaEstagioMax >= 2 ? 1.2 : 1);
      }
      if (atual === 0 && !estado.especies.has(grupo.chave)
        && estado.especies.size >= 8) {
        // Espécie nova além do núcleo: singleton solto rende menos
        // que repetir o que já funciona (ex forte escapa em parte).
        valor -= Math.min(20, (estado.especies.size - 7) * 2.5);
        if (grupo.ex && grupo.pontuacao >= 90) valor += 6;
      }
      if (atual > 0) {
        // Concentrar: cópia repetida da linha principal, do ex ou
        // do Básico forte vale mais que topo único novo.
        if (grupo.estagio >= 1) valor += atual === 1 ? 11 : 8;
        else if (grupo.linhaEstagioMax >= 1) valor += 8;
        else if (grupo.ex || grupo.pontuacao >= 70) valor += 9;
        else valor += 4;
      }
      // Básicos suficientes p/ não dar mulligan toda hora.
      if (grupo.estagio === 0 && estado.basicos < 8) {
        valor += atual === 0 ? 5 : 2;
      }
      if (estado.pokemon >= 16) valor *= 0.82;
    } else if (grupo.categoria === 'treinador') {
      const consistencia = grupo.buscaCompra || grupo.doceRaro;
      if (consistencia) {
        // Busca/compra proporcional às evoluções que o deck tenta
        // montar; Doce Raro vale pela linha de Estágio 2.
        const necessidade = 3 * estado.linhas.size
          + 6 * estado.linhasEstagio2.size
          + Math.min(6, estado.evolucoes / 2)
          + (grupo.doceRaro && estado.linhasEstagio2.size ? 8 : 0);
        valor += Math.min(20, necessidade);
        // Doce Raro sem linha de Estágio 2 NO DECK é carta morta,
        // mesmo havendo Estágio 2 no inventário (coleção real do
        // Guinsilva: 2 Doce Raro num auto-deck só de Básicos).
        if (grupo.doceRaro && !estado.linhasEstagio2.size) valor -= 34;
        if (estado.buscaCompra >= 14) valor -= 6;
      }
      if (atual === 0 && grupo.disponivel <= 1 && !grupo.aceSpec) {
        valor -= consistencia ? 3 : 8; // singleton solto
      }
      if (atual > 0) valor += consistencia ? 10 - atual * 2 : 5;
      if (estado.treinadores >= 20) valor *= 0.88;
      if (grupo.tipoTreinador === 'apoiador' && estado.apoiadores >= 10) {
        valor *= 0.8;
      }
    } else {
      if (atual === 0 && grupo.disponivel <= 1) valor -= 4;
      if (atual > 0) valor += 3;
    }
    return valor;
  };

  const alocar = (grupo, delta = 1) => {
    alocadas.set(grupo.chave, alocadas.get(grupo.chave) + delta);
    estado.total += delta;
    if (grupo.aceSpec) estado.aceSpec += delta;
    if (grupo.categoria === 'pokemon') {
      estado.pokemon += delta;
      if (grupo.estagio === 0) estado.basicos += delta;
      if (grupo.estagio >= 1) estado.evolucoes += delta;
      const copias = alocadas.get(grupo.chave);
      if (copias > 0) estado.especies.add(grupo.chave);
      else estado.especies.delete(grupo.chave);
      if (grupo.linhaEstagioMax >= 1 && grupo.linhaChave) {
        const totalLinha = (estado.linhas.get(grupo.linhaChave) || 0) + delta;
        if (totalLinha > 0) estado.linhas.set(grupo.linhaChave, totalLinha);
        else estado.linhas.delete(grupo.linhaChave);
        if (grupo.linhaEstagioMax >= 2) {
          if (totalLinha > 0) {
            estado.linhasEstagio2.set(grupo.linhaChave, totalLinha);
          } else estado.linhasEstagio2.delete(grupo.linhaChave);
        }
      }
    } else if (grupo.categoria === 'treinador') {
      estado.treinadores += delta;
      if (grupo.tipoTreinador === 'apoiador') estado.apoiadores += delta;
      if (grupo.tipoTreinador === 'estadio') estado.estadios += delta;
      if (grupo.buscaCompra || grupo.doceRaro) {
        estado.buscaCompra += delta;
      }
      if (alocadas.get(grupo.chave) > 0) {
        estado.treinadoresDistintos.add(grupo.chave);
      } else estado.treinadoresDistintos.delete(grupo.chave);
    } else {
      estado.energiasEspeciais += delta;
    }
  };

  const preencher = (limites, limiar) => {
    for (;;) {
      let melhor = null;
      let melhorValor = limiar;
      for (const grupo of grupos) {
        if (!elegivel(grupo, limites)) continue;
        const valor = marginal(grupo);
        if (valor > melhorValor
          || (melhor && valor === melhorValor
            && grupo.chave < melhor.chave)) {
          melhor = grupo;
          melhorValor = valor;
        }
      }
      if (!melhor) return;
      alocar(melhor);
    }
  };

  // Fase 1: só cartas boas, nas quantidades lógicas, deck
  // equilibrado e consistente (até 48 cartas + 12 Energias
  // Básicas; Treinador tem espaço de verdade — teto antigo de 18
  // empurrava o resto p/ Pokémon singleton e Energia em excesso).
  // No máximo 4 linhas evolutivas, 2 delas de Estágio 2.
  preencher({
    total: 48, pokemon: 20, treinadores: 26, apoiadores: 12,
    energiasEspeciais: 4, copias: copiasDesejadas,
    linhasEvolucao: 4, linhasEstagio2: 2,
  }, 23);
  // Fase 2: completa com o que houver de aproveitável em vez de
  // encher de Energia Básica. Inventário ainda pequeno (começo da
  // carreira, até 48 cartas): entra tudo, sem teto por categoria —
  // é o que mantém o deck inicial intacto. Inventário grande: só
  // completa até 48 cartas, respeitando o equilíbrio do deck e
  // sem abrir linha de Estágio 2 nova além da terceira.
  const disponivelTotal = grupos.reduce(
    (soma, g) => soma + (g.aceSpec ? 1 : g.disponivel), 0);
  const alvoFase2 = Math.min(48, Math.max(44, disponivelTotal));
  if (estado.total < alvoFase2) {
    const soInicial = disponivelTotal <= 48;
    const limitesFase2 = {
      total: alvoFase2,
      pokemon: soInicial ? 30 : 20,
      treinadores: soInicial ? 34 : 28,
      apoiadores: soInicial ? 20 : 12,
      energiasEspeciais: soInicial ? 8 : 4,
      linhasEvolucao: soInicial ? 99 : 5,
      linhasEstagio2: soInicial ? 99 : 3,
      copias: (grupo) => (grupo.aceSpec ? 1
        : grupo.tipoTreinador === 'estadio' ? 3 : 4),
    };
    preencher(limitesFase2, 15);
    // Inventário esparso: carta utilizável fraca ainda é melhor
    // que a 20ª Energia Básica (auditoria 2026-12-28). Treinador
    // morto por tipo/dono continua fora: o marginal dele é
    // negativo, abaixo deste limiar também.
    if (estado.total < alvoFase2) {
      preencher({ ...limitesFase2,
        energiasEspeciais: estado.energiasEspeciais }, 8);
    }
  }
  // Acerto do Doce Raro: a montagem gulosa pode abrir a linha de
  // Estágio 2 depois de já ter passado pelo Doce Raro (ou nunca
  // abrir). No fim, Doce Raro só fica se há Estágio 2 no deck; se
  // há e ele ficou de fora, entra trocando pelo Treinador mais
  // fraco que não é busca/compra.
  {
    const doces = grupos.filter((g) => g.doceRaro && !g.morto);
    const docesNoDeck = doces.reduce(
      (s, g) => s + alocadas.get(g.chave), 0);
    if (!estado.linhasEstagio2.size && docesNoDeck) {
      for (const g of doces) {
        while (alocadas.get(g.chave) > 0) alocar(g, -1);
      }
      preencher({
        total: 48, pokemon: 20, treinadores: 28, apoiadores: 12,
        energiasEspeciais: estado.energiasEspeciais, linhasEvolucao: 5, linhasEstagio2: 3,
        copias: (grupo) => (grupo.aceSpec ? 1
          : grupo.tipoTreinador === 'estadio' ? 3 : 4),
      }, 8);
    } else if (estado.linhasEstagio2.size && !docesNoDeck) {
      const doce = doces.sort((a, b) => b.disponivel - a.disponivel)[0];
      const querer = doce ? Math.min(2, doce.disponivel) : 0;
      for (let i = 0; i < querer; i++) {
        if (estado.total >= 48) {
          const removivel = grupos
            .filter((g) => g.categoria === 'treinador' && !g.doceRaro
              && !g.buscaCompra && alocadas.get(g.chave) > 0)
            .sort((a, b) => a.pontuacao - b.pontuacao)[0];
          if (!removivel) break;
          alocar(removivel, -1);
        }
        alocar(doce);
      }
    }
  }
  // Acerto de requisito no deck (auditoria deckbuilding
  // 2026-12-28): Treinador cujo alvo não entrou no deck montado
  // (N's PP Up sem Pokémon do N, Rosa sem Estágio 2, fóssil sem a
  // evolução dele) é carta morta mesmo existindo alvo no
  // inventário. Sai e o espaço é repreenchido; o grupo fica morto
  // nesta montagem p/ não voltar no repreenchimento.
  for (let volta = 0; volta < 2; volta++) {
    const noDeck = grupos.filter((g) => alocadas.get(g.chave) > 0);
    const contextoDeck = {
      nomesPokemon: new Set(noDeck
        .filter((g) => g.categoria === 'pokemon').map((g) => g.nome)),
      temMega: noDeck.some((g) => g.categoria === 'pokemon' && g.mega),
      temEx: noDeck.some((g) => g.categoria === 'pokemon' && g.ex),
      temEstagio1: noDeck.some(
        (g) => g.categoria === 'pokemon' && g.estagio === 1),
      // c8 também no deck: Estágio 2 só sustenta Doce Raro/
      // Treinador de Estágio 2 com o Estágio 1 dele no deck.
      temEstagio2: noDeck.some(
        (g) => g.categoria === 'pokemon' && g.estagio === 2
          && noDeck.some((p) => p.categoria === 'pokemon'
            && p.estagio === 1 && p.nomeChave === g.evolveFromChave)),
      donos: donosDoCatalogo(cardsById),
    };
    const mortosDeck = noDeck.filter((g) => {
      if (g.categoria !== 'treinador') return false;
      if (treinadorRequisitoImpossivel(g.card, contextoDeck)) return true;
      // Fóssil sem a evolução dele no deck só fica se o deck está
      // curto de Básico (ele mesmo joga como Básico de 60 HP).
      return g.tipoTreinador === 'fossil' && estado.basicos >= 8
        && !noDeck.some((p) => p.categoria === 'pokemon'
          && p.evolveFromChave === g.nomeChave);
    });
    if (!mortosDeck.length) break;
    for (const g of mortosDeck) {
      while (alocadas.get(g.chave) > 0) alocar(g, -1);
      g.morto = true;
    }
    preencher({
      total: 48, pokemon: 20, treinadores: 28, apoiadores: 12,
      energiasEspeciais: estado.energiasEspeciais, linhasEvolucao: 5, linhasEstagio2: 3,
      copias: (grupo) => (grupo.aceSpec ? 1
        : grupo.tipoTreinador === 'estadio' ? 3 : 4),
    }, 8);
  }
  // Garantia de Básicos: se a pontuação deixou o deck sem Básico
  // suficiente havendo Básico no inventário, entra o melhor deles
  // (trocando pelo Treinador/Energia Especial mais fraco se preciso).
  const basicosDisponiveis = grupos
    .filter((g) => g.categoria === 'pokemon' && g.estagio === 0 && !g.morto)
    .reduce((s, g) => s + g.disponivel, 0);
  // A garantia/reserva aloca direto, fora do elegivel: precisa
  // respeitar os mesmos tetos duros dele. Sem isso, Greninja ex
  // Básico x4 entrava por cima do Greninja ex Estágio 2 x2 já no
  // deck (6 cópias do mesmo nome, deck inválido que nenhum dos
  // três candidatos conseguia usar — auditoria Rival 2026-12-28).
  const podeAlocarGarantia = (grupo, { reservaMorta = false } = {}) => {
    if (alocadas.get(grupo.chave) >= grupo.disponivel) return false;
    if (!reservaMorta
      && alocadas.get(grupo.chave) >= grupo.utilizavelDisponivel) {
      return false;
    }
    if (grupo.aceSpec && estado.aceSpec >= 1) return false;
    const mesmoNome = gruposPorNome.get(grupo.nomeChave);
    if (mesmoNome.length > 1
      && mesmoNome.reduce((soma, g) => soma + alocadas.get(g.chave), 0) >= 4) {
      return false;
    }
    return true;
  };
  while (estado.basicos < Math.min(8, basicosDisponiveis)) {
    const candidato = grupos
      .filter((g) => g.categoria === 'pokemon' && g.estagio === 0 && !g.morto
        && podeAlocarGarantia(g))
      .sort((a, b) => b.pontuacao - a.pontuacao
        || a.chave.localeCompare(b.chave))[0];
    if (!candidato) break;
    if (estado.total >= 48) {
      const removivel = grupos
        .filter((g) => g.categoria !== 'pokemon' && alocadas.get(g.chave) > 0)
        .sort((a, b) => a.pontuacao - b.pontuacao)[0];
      if (!removivel) break;
      alocar(removivel, -1);
    }
    alocar(candidato);
  }
  // Inventário sem nenhum Básico utilizável: um Básico morto entra
  // só p/ o deck continuar válido (sem Básico não há partida).
  if (estado.basicos === 0) {
    const reserva = grupos
      .filter((g) => g.categoria === 'pokemon' && g.estagio === 0
        && podeAlocarGarantia(g, { reservaMorta: true }))
      .sort((a, b) => b.pontuacao - a.pontuacao
        || a.chave.localeCompare(b.chave))[0];
    if (reserva) {
      if (estado.total >= 48) {
        const removivel = grupos
          .filter((g) => g.categoria !== 'pokemon' && alocadas.get(g.chave) > 0)
          .sort((a, b) => a.pontuacao - b.pontuacao)[0];
        if (removivel) alocar(removivel, -1);
      }
      if (estado.total < 48) alocar(reserva);
    }
  }

  // Entradas por id (artes melhores primeiro), Pokémon -> Treinadores
  // -> Energias Especiais -> Energia Básica completando os 60.
  const ordemCategoria = { pokemon: 0, treinador: 1, energia: 2 };
  const cartas = [];
  let pontuacao = 0;
  const gruposNoDeck = grupos
    .filter((g) => alocadas.get(g.chave) > 0)
    .sort((a, b) => ordemCategoria[a.categoria] - ordemCategoria[b.categoria]
      || (a.estagio ?? 9) - (b.estagio ?? 9)
      || b.pontuacao - a.pontuacao
      || a.chave.localeCompare(b.chave));
  for (const grupo of gruposNoDeck) {
    let restante = alocadas.get(grupo.chave);
    pontuacao += grupo.pontuacao * restante;
    for (const { id, quantidade } of grupo.ids) {
      if (!restante) break;
      const usar = Math.min(quantidade, restante);
      cartas.push({ id, quantidade: usar });
      restante -= usar;
    }
  }
  const energiasBasicas = Math.max(0, 60 - estado.total);
  if (energiasBasicas) {
    // Repartição entre tipos (Modular/Competitivo): a função recebe
    // o total e as cartas já escolhidas e devolve entradas de
    // Energia Básica somando o total; qualquer desvio cai p/ a
    // Energia única do tipo, como sempre.
    const repartidas = repartirEnergiasBasicas
      ? normalizarEntradasDeck(repartirEnergiasBasicas(energiasBasicas, cartas))
        .filter((e) => isBasicEnergyEntry(e.id, cardsById[e.id]))
      : [];
    if (repartidas.reduce((s, e) => s + e.quantidade, 0) === energiasBasicas) {
      cartas.push(...repartidas);
    } else {
      cartas.push({ id: energiaBasica, quantidade: energiasBasicas });
    }
  }

  return {
    cartas,
    total: estado.total + energiasBasicas,
    pontuacao: Math.round(pontuacao * 10) / 10,
    energiaBasica,
    composicao: { ...estado, energiasBasicas, total: estado.total + energiasBasicas },
    validacao: validateDeck(cartas, {
      cardsById, colecao: inventario, exigirColecao: true,
    }),
    ignoradas,
  };
}

function composicaoDoDeck(cartas, cardsById) {
  const composicao = {
    pokemon: 0, basicos: 0, treinadores: 0, apoiadores: 0,
    estadios: 0, energiasEspeciais: 0, energiasBasicas: 0, aceSpec: 0,
    total: 0,
  };
  for (const e of normalizarEntradasDeck(cartas)) {
    composicao.total += e.quantidade;
    const card = cardsById?.[e.id];
    if (isBasicEnergyEntry(e.id, card)) {
      composicao.energiasBasicas += e.quantidade;
      continue;
    }
    if (!card) continue;
    if (isAceSpec(card)) composicao.aceSpec += e.quantidade;
    const categoria = categoriaDaCarta(card);
    if (categoria === 'pokemon') {
      composicao.pokemon += e.quantidade;
      if (estagioDaCarta(card) === 0) composicao.basicos += e.quantidade;
    } else if (categoria === 'treinador') {
      composicao.treinadores += e.quantidade;
      if (tipoTreinador(card) === 'apoiador') composicao.apoiadores += e.quantidade;
      if (tipoTreinador(card) === 'estadio') composicao.estadios += e.quantidade;
    } else {
      composicao.energiasEspeciais += e.quantidade;
    }
  }
  return composicao;
}

// ---------- três decks do rival (v0.14) ----------
//
// Desenho do Guinsilva + sugestões aprovadas por ele: o rival mantém
// TRÊS decks montados só do inventário dele (+ Energias Básicas
// grátis, regra dura nos três, sem exceção) e usa o melhor deles
// contra o deck ativo do jogador:
//
//   1. Favorito: o funcionamento de sempre — tipo inicial dele,
//      evoluindo com o inventário (montarDeckRival sem opções novas,
//      carta por carta igual ao comportamento anterior).
//   2. Modular: montado do inventário p/ bater nas Fraquezas das
//      cartas principais do deck ativo do jogador (ex/Mega/atacantes
//      pesam mais que Básico de apoio), com linhas evolutivas
//      completas, Energia coerente (1-2 tipos) e Treinadores úteis;
//      a Resistência das cartas dele contra o tipo do jogador (e a
//      Fraqueza delas p/ o tipo do jogador) entra na conta.
//   3. Competitivo: molde das listas da biblioteca competitiva
//      (incluindo as baixadas depois — entram na próxima
//      reavaliação, porque a biblioteca atual é passada a cada vez).
//      Mede quanto de cada lista ele já tem, segue a lista onde tem
//      as cartas e completa com parecido em função onde falta
//      (mesmo estágio/tipo, mesmo tipo de Treinador, Energia
//      coerente), preferindo arquétipo forte contra o deck do
//      jogador. Lista que ele mal tem vira molde fraco: abaixo da
//      fidelidade mínima (d5) nem concorre; acima dela, a avaliação
//      desconta a parte que não veio da lista.
//
// A escolha compara os três NO CONFRONTO com o deck ativo do
// jogador, não só força solta:
//   confronto = força avaliada (avaliarDeck, a mesma conta da faixa
//   de recompensa, ~700-1050) + vantagem de Fraqueza/Resistência
//   contra as cartas principais do jogador − desvantagem (Fraqueza
//   do rival p/ o tipo do jogador, Resistência do jogador contra o
//   tipo do rival). Pesos em PESOS_CONFRONTO_RIVAL.
// Empate ou diferença colada mantém o deck atual (histerese de
// HISTERESE_RIVAL pontos): sem alternar à toa. A reavaliação roda a
// cada ação do jogador com decks/pacotes/compras (gatilhos no
// main.js: comprar/abrir pacote, comprar avulsa, trocar deck ativo,
// editar o deck ativo, trocar carta com o rival, baixar listas
// novas) e, por segurança, na reconstrução antes da batalha contra
// o rival que já existia. Nenhum aviso: só a aba do Rival mostra
// qual deck ele está usando (rival.deckEscolhido, campo aditivo do
// save, schema v5).

export const TIPOS_DECK_RIVAL = ['favorito', 'modular', 'competitivo'];
// Diferença mínima (pontos de confronto) p/ trocar de deck: abaixo
// disso é empate/colado e o atual fica.
export const HISTERESE_RIVAL = 12;
// Fidelidade mínima do molde p/ o Competitivo concorrer (d5,
// 2026-12-28): abaixo de metade da lista vinda do molde, o deck é
// substituto avulso fingindo ser o arquétipo — o candidato é
// descartado em montarDeckCompetitivoRival e, se nenhum passar, o
// Competitivo não concorre (null). Mesmo piso que o auto-deck já
// usava p/ aceitar candidato competitivo.
export const FIDELIDADE_MINIMA_COMPETITIVO_RIVAL = 0.5;
// Pesos do confronto (pontos somados à força avaliada):
// - coberturaFraqueza: fração do peso atacante do rival cujo tipo
//   é a Fraqueza das principais do jogador (ponderado pelo peso
//   delas). Cobertura total vale +160 — mais que uma faixa de
//   recompensa, porque dano dobrado decide partida.
// - resistenciaRival: fração do peso do rival que resiste ao tipo
//   atacante do jogador: +40 no máximo (−30 por ataque é menor).
// - fraquezaRival: fração do peso do rival fraca p/ o tipo do
//   jogador: −90 no máximo (é o Favorito de Fogo contra Água).
// - resistenciaJogador: fração do peso do jogador que resiste ao
//   tipo atacante do rival: −45 no máximo.
// - infidelidadeCompetitivo: parte do deck competitivo que NÃO veio
//   da lista (substitutos): −420 × (essa fração)^1,5. Molde que ele
//   mal tem não finge ser o arquétipo: com ~20% da lista o desconto
//   é ~290 e ele perde sozinho; com 80% é ~38; lista inteira, 0.
// - incoerenciaEnergia: fração do peso atacante do deck sem nenhum
//   ataque pagável com as Energias do próprio deck: −200 × fração,
//   e −12 por carta de Energia que faltar p/ 8. Deck que não
//   consegue atacar não é forte, por maior que seja a força solta
//   (é o que impede substituto avulso de inflar o Competitivo).
export const PESOS_CONFRONTO_RIVAL = {
  coberturaFraqueza: 160,
  resistenciaRival: 40,
  fraquezaRival: 90,
  resistenciaJogador: 45,
  infidelidadeCompetitivo: 420,
  incoerenciaEnergia: 200,
  colocacaoCompetitivo: 4,
};

const TIPOS_COM_ENERGIA_BASICA = [
  'Grass', 'Fire', 'Water', 'Lightning',
  'Psychic', 'Fighting', 'Darkness', 'Metal',
];

function danoMaximoCarta(card) {
  return caracteristicasCarta(card)?.danoMaximo ?? 0;
}

function fraquezasCanonicas(card) {
  return caracteristicasCarta(card)?.fraquezas ?? [];
}
function resistenciasCanonicas(card) {
  return caracteristicasCarta(card)?.resistencias ?? [];
}

// Peso de uma carta como "principal" de um deck: ex/Mega e atacante
// pesado contam muito mais que Básico de apoio; carta de passagem
// (evolui p/ outra do mesmo deck) conta pouco, porque quem fica em
// campo é a evolução. É o peso usado dos dois lados do confronto.
function pesoPrincipal(card, nomesQueEvoluemNoDeck) {
  if (!card || categoriaDaCarta(card) !== 'pokemon') return 0;
  let peso = 1;
  if (ehMega(card)) peso *= 3;
  else if (ehEx(card)) peso *= 2.2;
  const estagio = estagioDaCarta(card);
  if (estagio === 2) peso *= 1.6;
  else if (estagio === 1) peso *= 1.25;
  const dano = danoMaximoCarta(card);
  if (dano >= 180) peso *= 1.5;
  else if (dano >= 120) peso *= 1.25;
  else if (!dano) peso *= 0.4;
  if ((Number(card.hp) || 0) >= 300) peso *= 1.2;
  if (nomesQueEvoluemNoDeck?.has(normalizarTexto(card.name))) peso *= 0.35;
  return peso;
}

// Perfil de confronto de um deck (o ativo do jogador, em geral):
// quem são as cartas principais e, ponderado pelo peso delas, a
// fração fraca p/ cada tipo, a fração que resiste a cada tipo e a
// fração atacante de cada tipo. Deck vazio/sem Pokémon: frações
// zeradas (confronto vira só força, e o Favorito se mantém).
export function perfilConfrontoDeck(cartas, { cardsById = {} } = {}) {
  const entradas = normalizarEntradasDeck(cartas);
  const evoluem = new Set(entradas
    .map((e) => cardsById[e.id]?.evolveFrom)
    .filter(Boolean).map((nome) => normalizarTexto(nome)));
  const principais = [];
  let pesoTotal = 0;
  const fraqueza = {};
  const resistencia = {};
  const tipoAtacante = {};
  for (const e of entradas) {
    const card = cardsById[e.id];
    if (!card || categoriaDaCarta(card) !== 'pokemon') continue;
    const peso = pesoPrincipal(card, evoluem) * e.quantidade;
    if (!peso) continue;
    pesoTotal += peso;
    principais.push({
      id: e.id, nome: card.name, quantidade: e.quantidade,
      tipos: tiposCanonicos(card),
      fraquezas: fraquezasCanonicas(card),
      resistencias: resistenciasCanonicas(card),
      peso: Math.round(peso * 100) / 100,
    });
    for (const t of fraquezasCanonicas(card)) {
      fraqueza[t] = (fraqueza[t] || 0) + peso;
    }
    for (const t of resistenciasCanonicas(card)) {
      resistencia[t] = (resistencia[t] || 0) + peso;
    }
    if (danoMaximoCarta(card) > 0) {
      for (const t of tiposCanonicos(card)) {
        tipoAtacante[t] = (tipoAtacante[t] || 0) + peso;
      }
    }
  }
  const fracoes = (mapa) => Object.fromEntries(
    Object.entries(mapa).map(([t, peso]) => [t, pesoTotal ? peso / pesoTotal : 0]));
  principais.sort((a, b) => b.peso - a.peso || a.id.localeCompare(b.id));
  return {
    principais,
    pesoTotal: Math.round(pesoTotal * 100) / 100,
    fraquezaPorTipo: fracoes(fraqueza),
    resistenciaPorTipo: fracoes(resistencia),
    tipoAtacantePorTipo: fracoes(tipoAtacante),
  };
}

// Avaliação de um deck do rival NO CONFRONTO com o deck do jogador:
// força avaliada + vantagem − desvantagem (pesos acima). Devolve os
// componentes p/ o relatório/teste enxergar a conta, não só o total.
// Cache da força avaliada (v0.14.1): o mesmo deck (mesma sequência
// de entradas) contra o mesmo catálogo/efeitos tem sempre a mesma
// força — os candidatos competitivos convergem p/ decks iguais e a
// reavaliação repete Favorito/Modular. Teto pequeno, limpa inteiro.
const cacheForcaDeck = new WeakMap();
function avaliarDeckCacheado(cartas, cardsById, efeitos) {
  const chaveCatalogo = cardsById && typeof cardsById === 'object'
    ? cardsById : SEM_EFEITOS;
  let porEfeitos = cacheForcaDeck.get(chaveCatalogo);
  if (!porEfeitos) { porEfeitos = new WeakMap(); cacheForcaDeck.set(chaveCatalogo, porEfeitos); }
  const chaveEfeitos = efeitos && typeof efeitos === 'object'
    ? efeitos : SEM_EFEITOS;
  let porAssinatura = porEfeitos.get(chaveEfeitos);
  if (!porAssinatura) { porAssinatura = new Map(); porEfeitos.set(chaveEfeitos, porAssinatura); }
  const assinatura = normalizarEntradasDeck(cartas)
    .map((e) => `${e.id}:${e.quantidade}`).join(',');
  let forca = porAssinatura.get(assinatura);
  if (!forca) {
    forca = avaliarDeck(cartas, { cardsById, efeitos });
    if (porAssinatura.size > 512) porAssinatura.clear();
    porAssinatura.set(assinatura, forca);
  }
  return forca;
}

export function avaliarConfrontoRival(cartas, {
  deckJogador = [], cardsById = {}, efeitos = null, perfilJogador = null,
} = {}) {
  const forca = avaliarDeckCacheado(cartas, cardsById, efeitos);
  const perfil = perfilJogador
    || perfilConfrontoDeck(deckJogador, { cardsById });
  const meu = perfilConfrontoDeck(cartas, { cardsById });
  let coberturaFraqueza = 0;
  let resistenciaJogador = 0;
  for (const [tipo, fracao] of Object.entries(meu.tipoAtacantePorTipo)) {
    coberturaFraqueza += fracao * (perfil.fraquezaPorTipo[tipo] || 0);
    resistenciaJogador += fracao * (perfil.resistenciaPorTipo[tipo] || 0);
  }
  let fraquezaRival = 0;
  let resistenciaRival = 0;
  for (const [tipo, fracao] of Object.entries(perfil.tipoAtacantePorTipo)) {
    fraquezaRival += fracao * (meu.fraquezaPorTipo[tipo] || 0);
    resistenciaRival += fracao * (meu.resistenciaPorTipo[tipo] || 0);
  }
  const vantagem = PESOS_CONFRONTO_RIVAL.coberturaFraqueza * coberturaFraqueza
    + PESOS_CONFRONTO_RIVAL.resistenciaRival * resistenciaRival;
  const desvantagem = PESOS_CONFRONTO_RIVAL.fraquezaRival * fraquezaRival
    + PESOS_CONFRONTO_RIVAL.resistenciaJogador * resistenciaJogador;
  // Incoerência de Energia do próprio deck: atacante sem ataque
  // pagável com as Energias dele (Básicas + tipos que as Especiais
  // fornecem) e Energia de menos no total.
  const tiposFornecidos = new Set();
  let cartasEnergia = 0;
  for (const e of normalizarEntradasDeck(cartas)) {
    const card = cardsById[e.id];
    if (!card || categoriaDaCarta(card) !== 'energia') continue;
    cartasEnergia += e.quantidade;
    const caract = caracteristicasCarta(card);
    for (const t of caract.fornecidos) tiposFornecidos.add(t);
    if (caract.forneceTodoTipo) {
      for (const t of TIPOS_COM_ENERGIA_BASICA) tiposFornecidos.add(t);
    }
  }
  let pesoAtacante = 0;
  let pesoSemAtaquePagavel = 0;
  for (const principal of meu.principais) {
    const card = cardsById[principal.id];
    if (!danoMaximoCarta(card)) continue;
    pesoAtacante += principal.peso;
    const pagavel = (card.attacks || []).some((ataque) =>
      danoDoAtaque(ataque) > 0 && ataquePagavel(ataque, [...tiposFornecidos]));
    if (!pagavel) pesoSemAtaquePagavel += principal.peso;
  }
  const fracaoSemAtaque = pesoAtacante
    ? pesoSemAtaquePagavel / pesoAtacante : 0;
  const incoerencia = PESOS_CONFRONTO_RIVAL.incoerenciaEnergia
    * fracaoSemAtaque + Math.max(0, 8 - cartasEnergia) * 12;
  // Força efetiva no confronto: acima do limiar da faixa Lendário
  // (990) cada ponto extra vale 0,35 — a força solta soma ex/Mega
  // sem ver Prêmio nem consistência, e sem isso uma pilha de ex
  // substitutos passaria qualquer deck coerente.
  const forcaEfetiva = forca.pontos <= 990 ? forca.pontos
    : 990 + (forca.pontos - 990) * 0.35;
  return {
    forca: forca.pontos,
    forcaEfetiva: Math.round(forcaEfetiva * 10) / 10,
    faixa: forca.faixa,
    vantagem: Math.round(vantagem * 10) / 10,
    desvantagem: Math.round(desvantagem * 10) / 10,
    incoerencia: Math.round(incoerencia * 10) / 10,
    confronto: Math.round(
      (forcaEfetiva + vantagem - desvantagem - incoerencia) * 10) / 10,
    coberturaFraqueza: Math.round(coberturaFraqueza * 1000) / 1000,
    fraquezaRival: Math.round(fraquezaRival * 1000) / 1000,
    resistenciaRival: Math.round(resistenciaRival * 1000) / 1000,
    resistenciaJogador: Math.round(resistenciaJogador * 1000) / 1000,
  };
}

// Regra dura dos três decks, conferível: toda carta que não é
// Energia Básica está no inventário dele, na quantidade do deck
// (por id; artes diferentes do mesmo nome somam no inventário, mas
// o deck nunca pede de um id mais do que ele tem daquele id).
export function deckDentroDoInventario(cartas, inventario, cardsById = {}) {
  const fora = [];
  for (const e of normalizarEntradasDeck(cartas)) {
    if (isBasicEnergyEntry(e.id, cardsById[e.id])) continue;
    const tem = collectionCount(inventario, e.id);
    if (e.quantidade > tem) {
      fora.push({ id: e.id, noDeck: e.quantidade, noInventario: tem });
    }
  }
  return { ok: !fora.length, fora };
}

// Bônus de confronto de uma carta p/ o Modular (pontos na escala da
// pontuação de carta, ~0-140): bater na Fraqueza das principais do
// jogador é o maior prêmio; resistir ao tipo dele ajuda; ser fraco
// p/ o tipo dele ou bater na Resistência dele penaliza. Escala pelo
// quanto a carta realmente ataca (apoio sem ataque não ganha o
// bônus de atacante só pelo tipo).
const cacheBonusConfronto = new WeakMap();
function bonusConfrontoCarta(card, perfilJogador) {
  if (!card || categoriaDaCarta(card) !== 'pokemon') return 0;
  let porCarta = cacheBonusConfronto.get(perfilJogador);
  if (!porCarta) { porCarta = new WeakMap(); cacheBonusConfronto.set(perfilJogador, porCarta); }
  let bonusCacheado = porCarta.get(card);
  if (bonusCacheado !== undefined) return bonusCacheado;
  bonusCacheado = bonusConfrontoCartaSemCache(card, perfilJogador);
  porCarta.set(card, bonusCacheado);
  return bonusCacheado;
}
function bonusConfrontoCartaSemCache(card, perfilJogador) {
  const dano = danoMaximoCarta(card);
  const fatorAtaque = dano >= 100 ? 1 : dano >= 60 ? 0.8
    : dano > 0 ? 0.55 : 0.25;
  let bonus = 0;
  for (const tipo of tiposCanonicos(card)) {
    bonus += 45 * (perfilJogador.fraquezaPorTipo[tipo] || 0) * fatorAtaque;
    bonus -= 16 * (perfilJogador.resistenciaPorTipo[tipo] || 0) * fatorAtaque;
  }
  for (const tipo of fraquezasCanonicas(card)) {
    bonus -= 32 * (perfilJogador.tipoAtacantePorTipo[tipo] || 0);
  }
  for (const tipo of resistenciasCanonicas(card)) {
    bonus += 18 * (perfilJogador.tipoAtacantePorTipo[tipo] || 0);
  }
  // Modular é contra-deck, não "melhor deck genérico": atacante
  // pesado cujo tipo não bate em nenhuma Fraqueza das principais
  // (nem resiste ao tipo do jogador) perde prioridade — senão um ex
  // forte de outro tipo tomaria o lugar do Favorito mesmo sem
  // vantagem nenhuma no confronto.
  const bateFraqueza = tiposCanonicos(card).some(
    (t) => (perfilJogador.fraquezaPorTipo[t] || 0) >= 0.05);
  const resiste = resistenciasCanonicas(card).some(
    (t) => (perfilJogador.tipoAtacantePorTipo[t] || 0) >= 0.05);
  if (dano >= 60 && !bateFraqueza && !resiste
    && perfilJogador.pesoTotal > 0) bonus -= 12;
  return Math.round(bonus * 10) / 10;
}

// Tipos de Energia do Modular: os 1-2 tipos em que o inventário dele
// tem força de verdade já contando o bônus de confronto. O segundo
// tipo só entra se tiver pelo menos 45% da força do primeiro (deck
// de dois tipos sem base nos dois vira deck travado). Sem inventário
// utilizável, fica o tipo inicial dele.
function tiposEnergiaModular(inventario, tipo, cardsById, efeitos, perfil) {
  const forcaPorTipo = new Map();
  const melhorPorNome = new Map();
  for (const id of Object.keys(inventario || {})) {
    const quantidade = collectionCount(inventario, id);
    const card = cardsById[id];
    if (!quantidade || !card || cartaProibidaIA(id)) continue;
    if (categoriaDaCarta(card) !== 'pokemon') continue;
    const chave = caracteristicasCarta(card).chaveNome || id;
    const valor = Math.max(0, pontuarCartaRival(card, { efeitos }))
      + Math.max(0, bonusConfrontoCarta(card, perfil)) * 1.5;
    const atual = melhorPorNome.get(chave);
    if (!atual || valor > atual.valor) {
      melhorPorNome.set(chave, { card, valor, quantidade });
    } else {
      atual.quantidade = Math.min(4, atual.quantidade + quantidade);
    }
  }
  for (const { card, valor, quantidade } of melhorPorNome.values()) {
    // Custo colorido dos ataques diz a Energia que a linha pede;
    // tipo da carta sem custo do próprio tipo (ex.: Dragão) não
    // força Energia que não existe.
    const custos = new Set();
    for (const ataque of card.attacks || []) {
      for (const custo of ataque.cost || []) {
        const canonico = canonicalEnergyType(custo);
        if (TIPOS_COM_ENERGIA_BASICA.includes(canonico)) custos.add(canonico);
      }
    }
    const tipos = custos.size ? [...custos]
      : tiposCanonicos(card).filter((t) => TIPOS_COM_ENERGIA_BASICA.includes(t));
    for (const t of tipos) {
      // O confronto manda na Energia: tipo que bate na Fraqueza das
      // principais vale até ~2×; tipo sem vantagem nenhuma vale
      // 0,3× (só entra se o inventário não tiver contra-ataque).
      const multiplicador = 0.3
        + 1.7 * (perfil.fraquezaPorTipo[t] || 0);
      forcaPorTipo.set(t, (forcaPorTipo.get(t) || 0)
        + valor * multiplicador
          * (Math.min(quantidade, 4) / 4) / tipos.length);
    }
  }
  const ordenados = [...forcaPorTipo.entries()]
    .filter(([, forca]) => forca > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!ordenados.length) {
    const inicial = tipoCanonicoRival(tipo);
    return inicial ? [inicial] : ['Grass'];
  }
  const tipos = [ordenados[0][0]];
  if (ordenados[1] && ordenados[1][1] >= ordenados[0][1] * 0.45) {
    tipos.push(ordenados[1][0]);
  }
  return tipos;
}

// Reparte as Energias Básicas grátis entre os tipos do deck conforme
// o custo colorido dos ataques das cartas escolhidas (ponderado
// pelas cópias e pelo dano do ataque pagável). Tipo pedido por
// atacante de verdade nunca fica com menos de 4 se houver Energia
// p/ isso; sobra vai p/ o tipo mais pedido.
function repartirEnergiasPorCusto(tiposEnergia, cardsById) {
  return (total, cartasEscolhidas) => {
    const tipos = tiposEnergia.filter(
      (t) => TIPOS_COM_ENERGIA_BASICA.includes(t));
    if (!tipos.length || total <= 0) return [];
    if (tipos.length === 1) {
      return [{ id: ENERGIA_BASICA_CANONICA[tipos[0]], quantidade: total }];
    }
    const peso = Object.fromEntries(tipos.map((t) => [t, 0]));
    for (const e of cartasEscolhidas) {
      const card = cardsById[e.id];
      if (!card || categoriaDaCarta(card) !== 'pokemon') continue;
      const pagaveis = (card.attacks || [])
        .filter((a) => ataquePagavel(a, tipos));
      const melhor = pagaveis.sort(
        (a, b) => danoDoAtaque(b) - danoDoAtaque(a))[0];
      if (!melhor) continue;
      for (const custo of melhor.cost || []) {
        const canonico = canonicalEnergyType(custo);
        if (canonico in peso) {
          peso[canonico] += e.quantidade * (1 + danoDoAtaque(melhor) / 200);
        }
      }
    }
    const pesoTotal = tipos.reduce((s, t) => s + peso[t], 0);
    const quantidades = {};
    let restante = total;
    for (const t of tipos) {
      quantidades[t] = pesoTotal
        ? Math.floor(total * peso[t] / pesoTotal)
        : Math.floor(total / tipos.length);
      restante -= quantidades[t];
    }
    const porPeso = [...tipos].sort((a, b) => peso[b] - peso[a]
      || a.localeCompare(b));
    for (let i = 0; restante > 0; i++, restante--) {
      quantidades[porPeso[i % porPeso.length]]++;
    }
    // Mínimo de 4 p/ tipo com custo de verdade no deck (se o total
    // comporta), tirando do tipo com mais Energia.
    for (const t of tipos) {
      if (peso[t] > 0 && quantidades[t] < 4 && total >= tipos.length * 4) {
        const doador = [...tipos].sort(
          (a, b) => quantidades[b] - quantidades[a])[0];
        const mover = Math.min(4 - quantidades[t],
          quantidades[doador] - 4);
        if (mover > 0 && doador !== t) {
          quantidades[t] += mover;
          quantidades[doador] -= mover;
        }
      }
    }
    return tipos
      .filter((t) => quantidades[t] > 0)
      .map((t) => ({ id: ENERGIA_BASICA_CANONICA[t], quantidade: quantidades[t] }));
  };
}

// Deck Modular (v0.14): mesmo montador consistente do Favorito
// (linhas completas, quantidades lógicas, Treinadores úteis, tetos
// por categoria), mas pontuando as cartas pelo confronto com o deck
// ativo do jogador e com a Energia dos tipos que batem nele.
export function montarDeckModularRival({
  inventario = {}, tipo = null, cardsById = null, efeitos = null,
  deckJogador = [], perfilJogador = null,
} = {}) {
  inventario = objetoOuVazio(inventario);
  const perfil = perfilJogador
    || perfilConfrontoDeck(deckJogador, { cardsById: cardsById || {} });
  const tiposEnergia = cardsById
    ? tiposEnergiaModular(inventario, tipo, cardsById, efeitos, perfil)
    : [tipoCanonicoRival(tipo) || 'Grass'];
  const montagem = montarDeckRival({
    inventario, tipo, cardsById, efeitos,
    tiposEnergia,
    bonusCarta: (card) => bonusConfrontoCarta(card, perfil),
    repartirEnergiasBasicas: cardsById
      ? repartirEnergiasPorCusto(tiposEnergia, cardsById) : null,
  });
  return { ...montagem, tiposEnergia };
}

// ---------- deck Competitivo do rival (v0.14) ----------

// Chave do grupo de uma carta: nome + estágio p/ Pokémon (mesmo
// nome com arte Básica e de evolução são grupos diferentes; o teto
// de 4 por nome é aplicado somando os grupos).
function chaveGrupoDe(card) {
  const caract = caracteristicasCarta(card);
  if (!caract) return null;
  return caract.categoria === 'pokemon'
    ? `${caract.chaveNome}#${caract.estagio ?? 0}` : caract.chaveNome;
}

// Inventário dele agrupado por nome+estágio (arte diferente da
// mesma carta/estágio serve igual p/ o molde). Só cartas do
// catálogo, fora Energia Básica e fora a lista oculta da IA.
function inventarioPorNome(inventario, cardsById, efeitos) {
  const porNome = new Map();
  for (const id of Object.keys(inventario || {})) {
    const quantidade = collectionCount(inventario, id);
    const card = cardsById[id];
    if (!quantidade || !card || cartaProibidaIA(id)) continue;
    if (isBasicEnergyEntry(id, card)) continue;
    const caract = caracteristicasCarta(card);
    const chave = chaveGrupoDe(card) || id;
    if (!porNome.has(chave)) {
      porNome.set(chave, {
        chave, nomeChave: caract.chaveNome || id,
        nome: card.name, card, ids: [], total: 0,
        requisitoImpossivel: false,
        pontuacaoCard: -Infinity, caract, bonusConfronto: 0,
        // Índice p/ substituto (v0.14.1): só grupo da mesma
        // categoria/estágio (ou tipo de Treinador) pode substituir.
        balde: caract.categoria === 'pokemon'
          ? `pokemon:${caract.estagio}`
          : caract.categoria === 'treinador'
            ? `treinador:${caract.tipoTreinador}` : 'energia',
        pontuacaoPorTipos: new Map(),
      });
    }
    const grupo = porNome.get(chave);
    const pontuacao = pontuarCartaRival(card, { efeitos });
    grupo.ids.push({ id, quantidade, pontuacao });
    grupo.total += quantidade;
    if (pontuacao > grupo.pontuacaoCard) {
      grupo.pontuacaoCard = pontuacao;
      grupo.card = card;
      grupo.caract = caract;
      grupo.balde = caract.categoria === 'pokemon'
        ? `pokemon:${caract.estagio}`
        : caract.categoria === 'treinador'
          ? `treinador:${caract.tipoTreinador}` : 'energia';
    }
  }
  const contextoInv = contextoInventario(inventario, cardsById);
  for (const grupo of porNome.values()) {
    grupo.ids.sort((a, b) => b.pontuacao - a.pontuacao
      || a.id.localeCompare(b.id));
    grupo.total = Math.min(4, grupo.total);
    // Substituto/completamento com requisito impossível no
    // inventário (dono/Mega/Estágio 2 ausente) não entra; carta
    // do molde em si é preservada (fidelidade manda).
    grupo.requisitoImpossivel = grupo.caract.categoria === 'treinador'
      && treinadorRequisitoImpossivel(grupo.card, contextoInv);
    // c8: Doce Raro sem Estágio 2 com Estágio 1 no inventário é
    // ignorado até vindo do molde (o Estágio 2 órfão já não entra
    // pela linha; o Doce sozinho seria carta morta). Outros
    // Treinadores do molde continuam preservados pela fidelidade.
    grupo.doceSemLinha = Boolean(grupo.caract.doceRaro)
      && !contextoInv.temEstagio2;
  }
  return porNome;
}

// Pontuação do grupo nos tipos de Energia de uma lista, cacheada no
// próprio grupo (v0.14.1): as listas repetem os mesmos tipos.
function pontuacaoGrupoTipos(grupo, efeitos, tiposEnergia, chaveTipos = null) {
  const chave = chaveTipos ?? tiposEnergia.join('|');
  let pontos = grupo.pontuacaoPorTipos.get(chave);
  if (pontos === undefined) {
    pontos = pontuarCartaRival(grupo.card, { efeitos, tiposEnergia });
    grupo.pontuacaoPorTipos.set(chave, pontos);
  }
  return pontos;
}

// Palavras de função do texto real da carta, p/ substituto parecido
// em função (comprar, buscar, trocar, anexar, curar, descartar do
// oponente, embaralhar de volta). Só contam se estiverem escritas.
const FUNCOES_CARTA = [
  ['comprar', /draw \d+ cards?|shuffle your hand .*draw/i],
  ['buscar', /search your deck/i],
  ['trocar', /switch (in )?(1 of )?your opponent|switch your active/i],
  ['anexar', /attach .*energy/i],
  ['curar', /heal \d+/i],
  ['descartar-oponente', /discard .*from your opponent/i],
  ['embaralhar', /shuffle .*into .*deck/i],
  ['recuperar', /put .*from your discard pile into your hand/i],
];
function funcoesDaCarta(card) {
  const caract = caracteristicasCarta(card);
  if (!caract) return new Set();
  if (!caract.funcoes) {
    const texto = [card.effect,
      ...(card.attacks || []).map((a) => a.effect),
      ...(card.abilities || []).map((a) => a.effect),
    ].filter(Boolean).join(' ');
    caract.funcoes = new Set(FUNCOES_CARTA
      .filter(([, padrao]) => padrao.test(texto)).map(([nome]) => nome));
  }
  return caract.funcoes;
}

// Quanto um substituto parece com a carta que falta do molde:
// mesma categoria é obrigatório (senão nem é candidato); Pokémon
// pede mesmo estágio e premia mesmo tipo/ex-Mega/HP e dano próximos
// e bater na mesma Fraqueza do jogador; Treinador pede mesmo tipo
// de Treinador e premia função parecida no texto; Energia Especial
// premia fornecer o mesmo tipo. A pontuação base da carta entra por
// fora (carta forte e consistente ganha do parecido fraco).
function semelhancaSubstituto(falta, candidato, perfilJogador) {
  const cf = caracteristicasCarta(falta);
  const cc = caracteristicasCarta(candidato);
  if (!cf || !cc || cc.categoria !== cf.categoria) return null;
  let pontos = 0;
  if (cf.categoria === 'pokemon') {
    if (cc.estagio !== cf.estagio) return null;
    pontos += 18;
    if (cc.tipos.some((t) => cf.tipos.includes(t))) {
      pontos += 16;
    }
    if (cc.ex === cf.ex) pontos += 6;
    else if (cc.ex) pontos -= 16; // ex entrega 2 Prêmios
    if (cc.mega === cf.mega) pontos += 4;
    else if (cc.mega) pontos -= 12; // Mega entrega 3
    pontos -= Math.abs((Number(candidato.hp) || 0)
      - (Number(falta.hp) || 0)) / 25;
    pontos -= Math.abs(cc.danoMaximo - cf.danoMaximo) / 18;
    // Bater na mesma Fraqueza do jogador que a carta do molde batia.
    for (const tipo of cc.tipos) {
      pontos += 20 * (perfilJogador.fraquezaPorTipo[tipo] || 0);
    }
    if (cc.fraquezas.some((t) => cf.fraquezas.includes(t))) pontos += 2;
  } else if (cf.categoria === 'treinador') {
    if (cc.tipoTreinador !== cf.tipoTreinador) return null;
    pontos += 18;
    const funcoesFalta = funcoesDaCarta(falta);
    for (const funcao of funcoesDaCarta(candidato)) {
      if (funcoesFalta.has(funcao)) pontos += 7;
    }
    if (cc.aceSpec === cf.aceSpec) pontos += 4;
  } else {
    pontos += 14;
    if (cc.tipos.some((t) => cf.tipos.includes(t))) {
      pontos += 10;
    }
  }
  return pontos;
}

// Monta UM candidato competitivo a partir de uma lista da biblioteca:
// segue a lista onde ele tem as cartas (por nome, qualquer arte) e
// completa o que falta com substituto parecido em função do
// inventário, respeitando linha evolutiva (evolução nunca acima do
// estágio anterior no deck), teto de 4 por nome, ACE SPEC 1 e
// Básicos suficientes. Energia Básica grátis nos tipos da lista
// (repartida pelo custo dos ataques do deck montado). Lista com
// carta desconhecida/sem suporte não vira molde (aguardando, como
// na biblioteca) — devolve null.
function montarCandidatoCompetitivo(lista, {
  inventario, tipo, cardsById, efeitos, perfilJogador, porNome,
  baldes = null, cacheSemelhanca = null,
  basicosDisponiveisInventario = null,
}) {
  const entradas = normalizarEntradasDeck(lista?.cartas);
  if (entradas.reduce((s, e) => s + e.quantidade, 0) !== 60) return null;
  for (const e of entradas) {
    const card = cardsById[e.id];
    if (!card && !isBasicEnergyEntry(e.id, card)) return null;
    if (card && efeitos && cartaSemSuporteCacheado(card, efeitos)) return null;
    if (cartaProibidaIA(e.id)) return null;
  }
  // Tipos de Energia da lista (das Básicas dela); sem Básica na
  // lista, os custos coloridos dos Pokémon dela.
  const tiposEnergia = [];
  for (const e of entradas) {
    const card = cardsById[e.id];
    if (isBasicEnergyEntry(e.id, card)) {
      const t = tiposCanonicos(card)[0]
        || Object.entries(ENERGIA_BASICA_CANONICA)
          .find(([, id]) => id === e.id)?.[0];
      if (t && !tiposEnergia.includes(t)) tiposEnergia.push(t);
    }
  }
  if (!tiposEnergia.length) {
    for (const e of entradas) {
      for (const ataque of cardsById[e.id]?.attacks || []) {
        for (const custo of ataque.cost || []) {
          const canonico = canonicalEnergyType(custo);
          if (TIPOS_COM_ENERGIA_BASICA.includes(canonico)
            && !tiposEnergia.includes(canonico)) tiposEnergia.push(canonico);
        }
      }
    }
  }
  if (!tiposEnergia.length) tiposEnergia.push(tipoCanonicoRival(tipo) || 'Grass');
  const tiposEnergiaDeck = tiposEnergia.slice(0, 3);

  // Alvo de não-Básicas: o da lista, mas garantindo Energia de
  // verdade no deck montado. Lista só de Energias Especiais que ele
  // NÃO tem viraria deck sem Energia nenhuma se os substitutos
  // fossem Pokémon/Treinador — então reserva Básicas grátis até
  // completar ~10 cartas de Energia (contando as Especiais do
  // molde que ele tem). Lista que ele tem inteira não muda nada.
  const basicasDaLista = entradas
    .filter((e) => isBasicEnergyEntry(e.id, cardsById[e.id]))
    .reduce((s, e) => s + e.quantidade, 0);
  const especiaisDoMoldeQueEleTem = entradas
    .filter((e) => !isBasicEnergyEntry(e.id, cardsById[e.id])
      && categoriaDaCarta(cardsById[e.id]) === 'energia')
    .reduce((s, e) => s + Math.min(e.quantidade,
      porNome.get(chaveGrupoDe(cardsById[e.id]))?.total || 0), 0);
  const basicasAlvo = Math.max(basicasDaLista,
    Math.min(16, 10 - especiaisDoMoldeQueEleTem));
  const alvoNaoBasica = 60 - basicasAlvo;
  const noDeck = new Map(); // chave nome -> { grupo, quantidade, doMolde }
  let aceSpecNoDeck = 0;
  let totalNaoBasica = 0;
  const faltas = []; // { card, quantidade } do molde sem carta dele

  const copiasAncestral = (card) => {
    const caract = caracteristicasCarta(card);
    if (!caract?.evolveFromChave) return Infinity;
    const alvo = `${caract.evolveFromChave}#${(caract.estagio ?? 1) - 1}`;
    return noDeck.get(alvo)?.quantidade
      ?? noDeck.get(caract.evolveFromChave)?.quantidade ?? 0;
  };
  // Nomes que são ancestral de algum grupo do inventário: a arte
  // de passagem pode não atacar com as Energias da lista e mesmo
  // assim é o caminho da evolução (Kirlia -> Mega Gallade ex).
  const nomesAncestrais = new Set([...porNome.values()]
    .map((g) => g.caract.evolveFromChave).filter(Boolean));
  const nomesMultiplos = new Set();
  {
    const vistos = new Set();
    for (const g of porNome.values()) {
      if (vistos.has(g.nomeChave)) nomesMultiplos.add(g.nomeChave);
      vistos.add(g.nomeChave);
    }
  }
  // v0.14.4: Pokémon morto p/ as Energias da lista (nem ataca, nem
  // apoia pela habilidade) não entra — nem vindo do molde (a falta
  // vira substituto) nem como substituto/completamento.
  const cacheUtilizavel = new Map();
  // Cópias utilizáveis do grupo (artes do mesmo nome têm ataques
  // diferentes: só a arte que funciona com as Energias da lista
  // pode entrar, e ela entra primeiro na emissão).
  const copiasUtilizaveis = (grupo) => {
    if (grupo.caract.categoria !== 'pokemon') return grupo.total;
    if (nomesAncestrais.has(grupo.nomeChave)) return grupo.total;
    let valor = cacheUtilizavel.get(grupo.chave);
    if (valor === undefined) {
      valor = grupo.ids.reduce((s, { id, quantidade }) => s
        + (pokemonUtilizavelNoDeck(cardsById[id], tiposEnergiaDeck)
          ? quantidade : 0), 0);
      cacheUtilizavel.set(grupo.chave, valor);
    }
    return valor;
  };
  const podeEntrar = (grupo, quantidade) => {
    const atual = noDeck.get(grupo.chave)?.quantidade || 0;
    let limite = Math.min(grupo.total, 4, copiasUtilizaveis(grupo)) - atual;
    const caract = grupo.caract;
    if (caract.aceSpec) limite = Math.min(limite, 1 - aceSpecNoDeck);
    if (caract.categoria === 'pokemon' && caract.estagio >= 1) {
      limite = Math.min(limite, copiasAncestral(grupo.card) - atual);
    }
    if (nomesMultiplos.has(grupo.nomeChave)) {
      const mesmoNome = [...noDeck.values()]
        .filter((x) => x.grupo.nomeChave === grupo.nomeChave)
        .reduce((soma, x) => soma + x.quantidade, 0);
      limite = Math.min(limite, 4 - mesmoNome);
    }
    return Math.max(0, Math.min(quantidade, limite));
  };
  const colocar = (grupo, quantidade, doMolde) => {
    if (quantidade <= 0) return 0;
    const atual = noDeck.get(grupo.chave)
      || { grupo, quantidade: 0, doMolde: 0 };
    atual.quantidade += quantidade;
    if (doMolde) atual.doMolde += quantidade;
    noDeck.set(grupo.chave, atual);
    if (grupo.caract.aceSpec) aceSpecNoDeck += quantidade;
    totalNaoBasica += quantidade;
    return quantidade;
  };

  // 1) Segue a lista onde ele tem: Pokémon por estágio crescente
  // (Básico antes da evolução, p/ o teto da linha valer), depois
  // Treinadores e Energias Especiais.
  const naoBasicas = entradas
    .filter((e) => !isBasicEnergyEntry(e.id, cardsById[e.id]))
    .sort((a, b) => {
      const ca = cardsById[a.id];
      const cb = cardsById[b.id];
      // Fóssil é o "Básico" da evolução dele (Cranidos/Shieldon...):
      // entra antes dos Pokémon, senão a evolução do molde era
      // processada sem ancestral no deck, virava falta e a lista
      // que ele tinha inteira saía com fidelidade < 1 (auditoria
      // Rival 2026-12-28).
      const ordem = (card) => (tipoTreinador(card) === 'fossil' ? 0
        : { pokemon: 1, treinador: 2, energia: 3 }[categoriaDaCarta(card)]);
      return ordem(ca) - ordem(cb)
        || (estagioDaCarta(ca) ?? 9) - (estagioDaCarta(cb) ?? 9)
        || a.id.localeCompare(b.id);
    });
  let copiasDoMolde = 0;
  let copiasMoldeTotal = 0;
  for (const e of naoBasicas) {
    const card = cardsById[e.id];
    copiasMoldeTotal += e.quantidade;
    const grupo = porNome.get(chaveGrupoDe(card));
    // c8: Doce Raro sem Estágio 2 com Estágio 1 no inventário nem
    // vindo do molde entra (vira falta e o substituto ocupa o
    // lugar); Estágio 2 órfão já é barrado pelo teto do ancestral
    // em podeEntrar.
    const entram = grupo && !grupo.doceSemLinha
      ? podeEntrar(grupo, e.quantidade) : 0;
    if (entram) {
      colocar(grupo, entram, true);
      copiasDoMolde += entram;
    }
    if (entram < e.quantidade) {
      faltas.push({ card, quantidade: e.quantidade - entram });
    }
  }

  // 2) Completa cada falta com o substituto mais parecido em função
  // que ele tem (pontuação da carta nos tipos de Energia da lista +
  // semelhança + bônus de confronto). Evolução substituta só entra
  // com a linha no deck; Básico substituto de linha que ele tem
  // completa entra bem pela pontuação/potencial implícito do tipo.
  const substituicoes = [];
  const chaveTiposDeck = tiposEnergiaDeck.join('|');
  for (const falta of faltas) {
    const caractFalta = caracteristicasCarta(falta.card);
    // Índice (v0.14.1): substituto só pode ser da mesma categoria/
    // estágio (ou tipo de Treinador) — os outros dariam semelhança
    // nula de qualquer jeito. Ordem dentro do balde é a mesma do
    // inventário, então o desempate não muda.
    const baldeFalta = caractFalta.categoria === 'pokemon'
      ? `pokemon:${caractFalta.estagio}`
      : caractFalta.categoria === 'treinador'
        ? `treinador:${caractFalta.tipoTreinador}` : 'energia';
    const candidatosFalta = baldes?.get(baldeFalta)
      || [...porNome.values()];
    // Semelhança falta×grupo cacheada entre listas (v0.14.1): o
    // perfil do jogador é o mesmo p/ a biblioteca inteira e as
    // faltas se repetem (mesmos Treinadores em toda lista).
    let semelhancasFalta = cacheSemelhanca?.get(falta.card.id);
    if (cacheSemelhanca && !semelhancasFalta) {
      semelhancasFalta = new Map();
      cacheSemelhanca.set(falta.card.id, semelhancasFalta);
    }
    let restante = falta.quantidade;
    while (restante > 0 && totalNaoBasica < alvoNaoBasica) {
      let melhor = null;
      let melhorValor = -Infinity;
      for (const grupo of candidatosFalta) {
        if (grupo.chave === chaveGrupoDe(falta.card)) continue;
        if (grupo.requisitoImpossivel) continue;
        let semelhanca = semelhancasFalta?.get(grupo.chave);
        if (semelhanca === undefined) {
          semelhanca = semelhancaSubstituto(
            falta.card, grupo.card, perfilJogador);
          semelhancasFalta?.set(grupo.chave, semelhanca);
        }
        if (semelhanca == null) continue;
        if (!podeEntrar(grupo, 1)) continue;
        const jaNoDeck = noDeck.get(grupo.chave)?.quantidade || 0;
        const valor = pontuacaoGrupoTipos(
            grupo, efeitos, tiposEnergiaDeck, chaveTiposDeck)
          + semelhanca
          + grupo.bonusConfronto
          // Consistência também no substituto (o molde em si é
          // preservado): repetir a mesma carta vale mais que
          // espalhar singleton (auditoria 2026-12-28: o desconto
          // antigo gerava 7-10 Treinadores singleton no deck).
          + jaNoDeck * 12;
        if (valor > melhorValor
          || (valor === melhorValor && melhor
            && grupo.chave < melhor.chave)) {
          melhor = grupo;
          melhorValor = valor;
        }
      }
      if (!melhor) break;
      const entram = colocar(melhor, podeEntrar(melhor, restante), false);
      if (!entram) break;
      substituicoes.push({
        falta: falta.card.id, substituto: melhor.ids[0].id,
        quantidade: entram,
      });
      restante -= entram;
    }
  }

  // 3) Se ainda falta p/ o alvo de não-Básicas (inventário curto ou
  // sem substituto da categoria), completa com as melhores cartas
  // dele nos tipos da lista, respeitando linha/tetos — deck de 60
  // válido sempre, nunca carta de fora.
  if (totalNaoBasica < alvoNaoBasica) {
    const candidatos = [...porNome.values()]
      .filter((grupo) => !grupo.requisitoImpossivel)
      .map((grupo) => [pontuacaoGrupoTipos(grupo, efeitos, tiposEnergiaDeck, chaveTiposDeck), grupo])
      .sort((a, b) => b[0] - a[0] || a[1].chave.localeCompare(b[1].chave))
      .map(([, grupo]) => grupo);
    // Primeira passada respeita a proporção do molde: sem teto, o
    // completamento enchia o deck de Básico ex singleton (33
    // Pokémon num inventário esparso). Só se ainda faltar carta é
    // que a segunda passada libera qualquer categoria — fechar
    // 60 válido continua mandando.
    const pokemonDoMolde = naoBasicas
      .filter((e) => categoriaDaCarta(cardsById[e.id]) === 'pokemon')
      .reduce((s, e) => s + e.quantidade, 0);
    const pokemonNoDeck = () => [...noDeck.values()]
      .filter((x) => x.grupo.caract.categoria === 'pokemon')
      .reduce((s, x) => s + x.quantidade, 0);
    for (const grupo of candidatos) {
      if (totalNaoBasica >= alvoNaoBasica) break;
      if (grupo.caract.categoria === 'pokemon'
        && pokemonNoDeck() >= pokemonDoMolde + 4) continue;
      colocar(grupo, podeEntrar(grupo, alvoNaoBasica - totalNaoBasica), false);
    }
    for (const grupo of candidatos) {
      if (totalNaoBasica >= alvoNaoBasica) break;
      colocar(grupo, podeEntrar(grupo, alvoNaoBasica - totalNaoBasica), false);
    }
  }
  // Básicos suficientes: se o molde+substitutos deixou poucos,
  // troca Treinador/Energia Especial mais fraco por Básico dele.
  const contarBasicos = () => [...noDeck.values()]
    .filter(({ grupo }) => grupo.caract.categoria === 'pokemon'
      && grupo.caract.estagio === 0)
    .reduce((s, x) => s + x.quantidade, 0);
  const basicosDisponiveis = basicosDisponiveisInventario
    ?? [...porNome.values()]
      .filter((g) => g.caract.categoria === 'pokemon'
        && g.caract.estagio === 0)
      .reduce((s, g) => s + g.total, 0);
  let guarda = 0;
  while (contarBasicos() < Math.min(8, basicosDisponiveis) && guarda++ < 12) {
    const candidato = [...porNome.values()]
      .filter((g) => g.caract.categoria === 'pokemon'
        && g.caract.estagio === 0 && podeEntrar(g, 1))
      .map((g) => [pontuacaoGrupoTipos(g, efeitos, tiposEnergiaDeck, chaveTiposDeck), g])
      .sort((a, b) => b[0] - a[0] || a[1].chave.localeCompare(b[1].chave))
      .map(([, g]) => g)[0];
    if (!candidato) break;
    if (totalNaoBasica >= alvoNaoBasica) {
      const removivel = [...noDeck.values()]
        .filter(({ grupo, quantidade }) => quantidade > 0
          && grupo.caract.categoria !== 'pokemon')
        .map((x) => [pontuacaoGrupoTipos(x.grupo, efeitos, tiposEnergiaDeck, chaveTiposDeck), x])
        .sort((a, b) => a[0] - b[0])
        .map(([, x]) => x)[0];
      if (!removivel) break;
      removivel.quantidade -= 1;
      removivel.doMolde = Math.min(removivel.doMolde, removivel.quantidade);
      if (removivel.grupo.caract.aceSpec) aceSpecNoDeck -= 1;
      totalNaoBasica -= 1;
      copiasDoMolde = [...noDeck.values()]
        .reduce((s, x) => s + x.doMolde, 0);
    }
    colocar(candidato, 1, false);
  }

  // Entradas por id (artes dele, melhores primeiro) + Energias
  // Básicas grátis completando os 60 nos tipos da lista.
  const ordemCategoria = { pokemon: 0, treinador: 1, energia: 2 };
  const cartas = [];
  for (const { grupo, quantidade } of [...noDeck.values()]
    .filter((x) => x.quantidade > 0)
    .sort((a, b) => ordemCategoria[categoriaDaCarta(a.grupo.card)]
      - ordemCategoria[categoriaDaCarta(b.grupo.card)]
      || (estagioDaCarta(a.grupo.card) ?? 9)
        - (estagioDaCarta(b.grupo.card) ?? 9)
      || a.grupo.chave.localeCompare(b.grupo.chave))) {
    let restante = quantidade;
    const idsOrdenados = [...grupo.ids].sort((a, b) => Number(
      grupo.caract.categoria !== 'pokemon'
      || pokemonUtilizavelNoDeck(cardsById[b.id], tiposEnergiaDeck))
      - Number(grupo.caract.categoria !== 'pokemon'
        || pokemonUtilizavelNoDeck(cardsById[a.id], tiposEnergiaDeck)));
    for (const { id, quantidade: tem } of idsOrdenados) {
      if (!restante) break;
      const usar = Math.min(tem, restante);
      cartas.push({ id, quantidade: usar });
      restante -= usar;
    }
  }
  const energiasBasicas = Math.max(0, 60 - totalNaoBasica);
  if (energiasBasicas) {
    const repartidas = repartirEnergiasPorCusto(tiposEnergiaDeck, cardsById)(
      energiasBasicas, cartas);
    if (repartidas.reduce((s, e) => s + e.quantidade, 0) === energiasBasicas) {
      cartas.push(...repartidas);
    } else {
      cartas.push({
        id: ENERGIA_BASICA_CANONICA[tiposEnergiaDeck[0]],
        quantidade: energiasBasicas,
      });
    }
  }
  const validacao = validateDeck(cartas, {
    cardsById, colecao: inventario, exigirColecao: true,
  });
  if (!validacao.valido) return null;
  const fidelidade = copiasMoldeTotal
    ? copiasDoMolde / copiasMoldeTotal : 0;
  // Posse da lista: o que ele TEM por nome (cópias até o necessário
  // de cada carta do molde), mesmo se alguma não coube no deck pela
  // linha evolutiva — é a medida de "quanto da lista ele já tem".
  let possuidasMolde = 0;
  for (const e of naoBasicas) {
    const grupo = porNome.get(chaveGrupoDe(cardsById[e.id]));
    possuidasMolde += Math.min(e.quantidade, grupo?.total || 0);
  }
  return {
    cartas,
    total: cartas.reduce((s, e) => s + e.quantidade, 0),
    tiposEnergia: tiposEnergiaDeck,
    arquetipo: lista.arquetipo || lista.arquetipoId || lista.id,
    listaId: lista.id || null,
    colocacao: Number(lista.colocacao) || null,
    // Quanto da lista ele já tem (por nome, cópias até o necessário,
    // Energias Básicas grátis contam como possuídas).
    posse: {
      possuidas: possuidasMolde + (60 - copiasMoldeTotal),
      necessarias: 60,
      percentual: Math.round(
        ((possuidasMolde + (60 - copiasMoldeTotal)) / 60) * 100),
    },
    fidelidade: Math.round(fidelidade * 1000) / 1000,
    copiasDoMolde,
    copiasMoldeTotal,
    substituicoes,
    validacao,
  };
}

// Deck Competitivo (v0.14): avalia TODAS as listas da biblioteca
// atual (empacotadas + baixadas — quem chama passa a biblioteca do
// momento, então lista baixada entra na próxima reavaliação sem
// nenhum cadastro extra) e fica com o molde de melhor avaliação no
// confronto, já descontada a infidelidade (parte que não veio da
// lista) e com um bônus pequeno pela colocação da lista. Candidato
// com fidelidade abaixo de FIDELIDADE_MINIMA_COMPETITIVO_RIVAL nem
// concorre (d5); sem lista utilizável acima do piso, devolve null
// e o Competitivo simplesmente não concorre.
export function montarDeckCompetitivoRival({
  inventario = {}, tipo = null, cardsById = null, efeitos = null,
  deckJogador = [], perfilJogador = null, listasCompetitivas = [],
} = {}) {
  if (!cardsById || !Array.isArray(listasCompetitivas)
    || !listasCompetitivas.length) return null;
  inventario = objetoOuVazio(inventario);
  const perfil = perfilJogador
    || perfilConfrontoDeck(deckJogador, { cardsById });
  const porNome = inventarioPorNome(inventario, cardsById, efeitos);
  // Índice de substitutos por categoria/estágio/tipo de Treinador e
  // cache de semelhança compartilhados entre as listas (v0.14.1).
  const baldes = new Map();
  let basicosDisponiveisInventario = 0;
  for (const grupo of porNome.values()) {
    if (!baldes.has(grupo.balde)) baldes.set(grupo.balde, []);
    baldes.get(grupo.balde).push(grupo);
    // Bônus de confronto do grupo uma vez p/ a biblioteca inteira
    // (o perfil do jogador não muda entre as listas).
    grupo.bonusConfronto = bonusConfrontoCarta(grupo.card, perfil);
    if (grupo.caract.categoria === 'pokemon'
      && grupo.caract.estagio === 0) {
      basicosDisponiveisInventario += grupo.total;
    }
  }
  const cacheSemelhanca = new Map();
  let melhor = null;
  for (const lista of listasCompetitivas) {
    const candidato = montarCandidatoCompetitivo(lista, {
      inventario, tipo, cardsById, efeitos,
      perfilJogador: perfil, porNome, baldes, cacheSemelhanca,
      basicosDisponiveisInventario,
    });
    // d5: molde abaixo da fidelidade mínima não concorre, mesmo
    // que os substitutos fechem um deck válido forte no confronto.
    if (!candidato
      || candidato.fidelidade < FIDELIDADE_MINIMA_COMPETITIVO_RIVAL) {
      continue;
    }
    const avaliacao = avaliarConfrontoRival(candidato.cartas, {
      deckJogador, cardsById, efeitos, perfilJogador: perfil,
    });
    const descontoInfidelidade = PESOS_CONFRONTO_RIVAL
      .infidelidadeCompetitivo * Math.pow(1 - candidato.fidelidade, 1.5);
    const bonusColocacao = candidato.colocacao
      ? Math.max(0, PESOS_CONFRONTO_RIVAL.colocacaoCompetitivo
        * (17 - Math.min(16, candidato.colocacao)) / 16)
      : 0;
    const confronto = Math.round((avaliacao.confronto
      - descontoInfidelidade + bonusColocacao) * 10) / 10;
    const completo = {
      ...candidato, avaliacao, confronto,
      descontoInfidelidade: Math.round(descontoInfidelidade * 10) / 10,
      bonusColocacao: Math.round(bonusColocacao * 10) / 10,
    };
    if (!melhor || completo.confronto > melhor.confronto
      || (completo.confronto === melhor.confronto
        && (completo.fidelidade > melhor.fidelidade
          || (completo.fidelidade === melhor.fidelidade
            && String(completo.arquetipo).localeCompare(
              String(melhor.arquetipo)) < 0)))) {
      melhor = completo;
    }
  }
  return melhor;
}

// ---------- escolha entre os três decks (v0.14) ----------

// Monta e avalia os três decks contra o deck ativo do jogador.
// -> { favorito, modular, competitivo } — cada um { tipo, cartas,
// total, avaliacao (confronto), confronto, validacao, ... };
// competitivo pode ser null (sem biblioteca utilizável).
// Cache dos três decks por assinatura das entradas (v0.14.1):
// inventário + tipo + deck ativo + biblioteca iguais => os mesmos
// candidatos, sem remontar nada. É o que faz reavaliar sem mudança
// (trocar de deck e voltar, salvar sem mexer, abrir a aba de novo)
// custar só a assinatura. Poucas entradas, limpa inteiro no teto.
const cacheTresDecks = new WeakMap();
function assinaturaTresDecks({ inventario, tipo, deckJogador, listas }) {
  const inv = Object.keys(inventario || {}).sort()
    .map((id) => `${id}:${collectionCount(inventario, id)}`).join(',');
  const deck = normalizarEntradasDeck(deckJogador)
    .map((e) => `${e.id}:${e.quantidade}`).join(',');
  const bib = (Array.isArray(listas) ? listas : []).map((lista) => [
    lista?.id || '', lista?.arquetipo || lista?.arquetipoId || '',
    lista?.colocacao || '',
    normalizarEntradasDeck(lista?.cartas)
      .map((e) => `${e.id}:${e.quantidade}`).join(','),
  ].join('|')).join(';');
  return `${tipo || ''}#${inv}#${deck}#${bib}`;
}
export function montarTresDecksRival({
  inventario = {}, tipo = null, cardsById = null, efeitos = null,
  deckJogador = [], listasCompetitivas = [],
} = {}) {
  inventario = objetoOuVazio(inventario);
  let cacheAssinaturas = null;
  let assinatura = null;
  if (cardsById && typeof cardsById === 'object') {
    let porEfeitos = cacheTresDecks.get(cardsById);
    if (!porEfeitos) { porEfeitos = new WeakMap(); cacheTresDecks.set(cardsById, porEfeitos); }
    const chaveEfeitos = efeitos && typeof efeitos === 'object'
      ? efeitos : SEM_EFEITOS;
    cacheAssinaturas = porEfeitos.get(chaveEfeitos);
    if (!cacheAssinaturas) {
      cacheAssinaturas = new Map();
      porEfeitos.set(chaveEfeitos, cacheAssinaturas);
    }
    assinatura = assinaturaTresDecks({
      inventario, tipo, deckJogador, listas: listasCompetitivas,
    });
    const prontos = cacheAssinaturas.get(assinatura);
    if (prontos) return structuredClone(prontos);
  }
  const candidatos = montarTresDecksRivalSemCache({
    inventario, tipo, cardsById, efeitos, deckJogador,
    listasCompetitivas,
  });
  if (cacheAssinaturas) {
    if (cacheAssinaturas.size > 4) cacheAssinaturas.clear();
    cacheAssinaturas.set(assinatura, structuredClone(candidatos));
  }
  return candidatos;
}
function montarTresDecksRivalSemCache({
  inventario = {}, tipo = null, cardsById = null, efeitos = null,
  deckJogador = [], listasCompetitivas = [],
} = {}) {
  const perfilJogador = perfilConfrontoDeck(deckJogador,
    { cardsById: cardsById || {} });
  const favoritoMontagem = montarDeckRival({
    inventario, tipo, cardsById, efeitos,
  });
  const modularMontagem = montarDeckModularRival({
    inventario, tipo, cardsById, efeitos, deckJogador, perfilJogador,
  });
  const competitivoMontagem = montarDeckCompetitivoRival({
    inventario, tipo, cardsById, efeitos, deckJogador, perfilJogador,
    listasCompetitivas,
  });
  const candidato = (tipoDeck, montagem) => {
    if (!montagem) return null;
    const avaliacao = montagem.avaliacao || avaliarConfrontoRival(
      montagem.cartas,
      { deckJogador, cardsById: cardsById || {}, efeitos, perfilJogador });
    return {
      tipo: tipoDeck,
      cartas: montagem.cartas,
      total: montagem.total,
      avaliacao,
      // Competitivo já traz o confronto com desconto de
      // infidelidade/bônus de colocação; os outros, o confronto puro.
      confronto: montagem.confronto ?? avaliacao.confronto,
      validacao: montagem.validacao || null,
      tiposEnergia: montagem.tiposEnergia || null,
      arquetipo: montagem.arquetipo || null,
      listaId: montagem.listaId || null,
      fidelidade: montagem.fidelidade ?? null,
      posse: montagem.posse || null,
      substituicoes: montagem.substituicoes || null,
    };
  };
  return {
    favorito: candidato('favorito', favoritoMontagem),
    modular: candidato('modular', modularMontagem),
    competitivo: candidato('competitivo', competitivoMontagem),
    perfilJogador,
  };
}

// Escolha com histerese: o melhor confronto vence, mas trocar de
// deck exige passar o atual por mais de HISTERESE_RIVAL pontos —
// empate/colado mantém o atual, sem alternar à toa. Candidato
// inválido (não 60/válido) não concorre; se o atual sumiu/invalidou,
// vai o melhor válido. Sem nenhum válido, mantém o atual.
export function escolherDeckRival(candidatos, tipoAtual = 'favorito') {
  const validos = TIPOS_DECK_RIVAL
    .map((t) => candidatos?.[t])
    .filter((c) => c && c.total === 60
      && (c.validacao ? c.validacao.valido : true));
  if (!validos.length) {
    return { escolhido: null, trocou: false, motivo: 'sem-candidato-valido' };
  }
  // Confronto não-finito (NaN de conta/campo malformado) vale
  // -infinito: antes ele vencia a ordenação e a histerese nunca
  // trocava, porque toda comparação com NaN é falsa.
  const confrontoDe = (c) => (Number.isFinite(c.confronto)
    ? c.confronto : -Infinity);
  const melhor = [...validos].sort((a, b) => confrontoDe(b) - confrontoDe(a)
    || TIPOS_DECK_RIVAL.indexOf(a.tipo) - TIPOS_DECK_RIVAL.indexOf(b.tipo))[0];
  const atual = validos.find((c) => c.tipo === tipoAtual) || null;
  if (!atual) {
    return { escolhido: melhor, trocou: melhor.tipo !== tipoAtual,
      motivo: 'atual-indisponivel' };
  }
  if (melhor.tipo === atual.tipo) {
    return { escolhido: atual, trocou: false, motivo: 'atual-e-o-melhor' };
  }
  if (confrontoDe(melhor) > confrontoDe(atual) + HISTERESE_RIVAL) {
    return { escolhido: melhor, trocou: true, motivo: 'desafiante-melhor' };
  }
  return { escolhido: atual, trocou: false, motivo: 'histerese' };
}

// deckEscolhido gravado no save (aditivo, schema v5): qual dos três
// ele está usando e a foto da última avaliação. Save antigo sem o
// campo nasce Favorito (o comportamento que ele já tinha).
export function normalizarDeckEscolhidoRival(valor) {
  const tipo = TIPOS_DECK_RIVAL.includes(valor?.tipo)
    ? valor.tipo : 'favorito';
  return {
    tipo,
    arquetipo: tipo === 'competitivo' ? textoOuNull(valor?.arquetipo) : null,
    listaId: tipo === 'competitivo' ? textoOuNull(valor?.listaId) : null,
    gatilho: textoOuNull(valor?.gatilho),
    confronto: typeof valor?.confronto === 'number'
      && Number.isFinite(valor.confronto) ? valor.confronto : null,
    avaliacoes: ehObjeto(valor?.avaliacoes)
      ? clonar(valor.avaliacoes) : null,
  };
}

// Reavalia os três decks e grava o escolhido como deck atual dele.
// gatilho: nome da ação que disparou (pacote, avulsa, deck-ativo,
// editar-deck-ativo, troca, listas-baixadas, batalha...) — só p/
// registro no save/teste, nada aparece na tela por causa disso.
// -> { rival, candidatos, escolhido, trocou, motivo, mudancasDeck }
export function reavaliarDecksRival(rival, {
  cardsById = null, efeitos = null, deckJogador = [],
  listasCompetitivas = [], gatilho = null,
} = {}) {
  const atual = normalizarRival(rival, { cardsById });
  if (!cardsById || !Object.keys(cardsById).length) {
    return {
      rival: atual, candidatos: null, escolhido: null,
      trocou: false, motivo: 'sem-catalogo', mudancasDeck: null,
    };
  }
  const candidatos = montarTresDecksRival({
    inventario: atual.inventario, tipo: atual.tipo, cardsById, efeitos,
    deckJogador, listasCompetitivas,
  });
  const tipoAtual = normalizarDeckEscolhidoRival(atual.deckEscolhido).tipo;
  // Biblioteca ainda não carregada (listas vazias) não derruba um
  // Competitivo em uso: sem molde p/ comparar, mantém o deck atual
  // e a próxima reavaliação com a biblioteca decide.
  if (tipoAtual === 'competitivo' && !candidatos.competitivo
    && atual.deck.reduce((s, e) => s + e.quantidade, 0) === 60) {
    return {
      rival: atual, candidatos, escolhido: null,
      trocou: false, motivo: 'competitivo-sem-biblioteca',
      mudancasDeck: null,
    };
  }
  const { escolhido, trocou, motivo } = escolherDeckRival(
    candidatos, tipoAtual);
  if (!escolhido) {
    return {
      rival: atual, candidatos, escolhido: null,
      trocou: false, motivo, mudancasDeck: null,
    };
  }
  const mudancasDeck = diferencaDecks(atual.deck, escolhido.cartas);
  const novo = {
    ...atual,
    reavaliacaoPendente: false,
    reavaliacaoGatilho: null,
    deck: escolhido.cartas.map((e) => ({ ...e })),
    deckEscolhido: {
      tipo: escolhido.tipo,
      arquetipo: escolhido.tipo === 'competitivo'
        ? escolhido.arquetipo : null,
      listaId: escolhido.tipo === 'competitivo'
        ? escolhido.listaId : null,
      gatilho: gatilho || null,
      confronto: escolhido.confronto,
      avaliacoes: Object.fromEntries(TIPOS_DECK_RIVAL.map((t) => [t,
        candidatos[t] ? {
          confronto: candidatos[t].confronto,
          forca: candidatos[t].avaliacao.forca,
          faixa: candidatos[t].avaliacao.faixa,
          vantagem: candidatos[t].avaliacao.vantagem,
          desvantagem: candidatos[t].avaliacao.desvantagem,
          ...(t === 'competitivo' ? {
            arquetipo: candidatos[t].arquetipo,
            fidelidade: candidatos[t].fidelidade,
            possePercentual: candidatos[t].posse?.percentual ?? null,
          } : {}),
        } : null])),
    },
  };
  if (mudancasDeck.totalAlterado || mudancasDeck.sairam.length) {
    novo.deckAnterior = atual.deck;
  }
  return { rival: novo, candidatos, escolhido, trocou, motivo, mudancasDeck };
}

// Reconstrói o deck do rival a partir do inventário atual dele.
// v0.14: com `contexto` ({ deckJogador, listasCompetitivas,
// gatilho }) reavalia os três decks e usa o melhor no confronto;
// sem contexto, é o Favorito de sempre (compatibilidade).
// -> { rival, mudancasDeck, montagem } (rival novo, entrada intacta)
export function evoluirDeckRival(rival, {
  cardsById = null, efeitos = null, contexto = null,
} = {}) {
  const atual = normalizarRival(rival);
  if (!cardsById || !Object.keys(cardsById).length) {
    // Sem catálogo não reconstruiu nada: marca pendente p/ a aba
    // do Rival/batalha reavaliarem quando houver catálogo, em vez
    // de o deck ficar velho em silêncio (auditoria Rival).
    return {
      rival: { ...atual, reavaliacaoPendente: true },
      mudancasDeck: null, montagem: null,
    };
  }
  if (contexto) {
    const reavaliado = reavaliarDecksRival(atual, {
      cardsById, efeitos,
      deckJogador: contexto.deckJogador || [],
      listasCompetitivas: contexto.listasCompetitivas || [],
      gatilho: contexto.gatilho || null,
    });
    return {
      rival: reavaliado.rival,
      mudancasDeck: reavaliado.mudancasDeck,
      montagem: reavaliado.escolhido,
      candidatos: reavaliado.candidatos,
      trocouDeck: reavaliado.trocou,
      motivoEscolha: reavaliado.motivo,
    };
  }
  const montagem = montarDeckRival({
    inventario: atual.inventario, tipo: atual.tipo,
    cardsById, efeitos, deckAtual: atual.deck,
  });
  const mudancasDeck = diferencaDecks(atual.deck, montagem.cartas);
  // Sem contexto o deck em uso passa a ser o Favorito: o
  // deckEscolhido gravado tem que dizer isso (antes continuava
  // "modular/competitivo" sobre um deck Favorito, e a histerese
  // da próxima reavaliação comparava contra o tipo errado). A
  // pendência fica marcada: os três decks ainda não foram
  // avaliados contra o deck do jogador.
  const novo = {
    ...atual,
    deck: montagem.cartas,
    deckEscolhido: normalizarDeckEscolhidoRival({
      tipo: 'favorito',
      gatilho: atual.deckEscolhido?.gatilho || null,
    }),
    reavaliacaoPendente: true,
  };
  if (mudancasDeck.totalAlterado || mudancasDeck.sairam.length) {
    novo.deckAnterior = atual.deck;
  }
  return { rival: novo, mudancasDeck, montagem };
}

// ---------- criação / normalização do rival ----------

function estatisticasPadrao(rival) {
  const historico = Array.isArray(rival?.historicoPacotes)
    ? rival.historicoPacotes : [];
  const trocas = Array.isArray(rival?.historicoTrocas)
    ? rival.historicoTrocas : [];
  const atuais = objetoOuVazio(rival?.estatisticas);
  const saida = {
    ...atuais,
    pacotesAbertos: inteiroNaoNegativo(atuais.pacotesAbertos) || historico.length,
    cartasRecebidas: inteiroNaoNegativo(atuais.cartasRecebidas)
      || historico.reduce((s, p) => s + (Array.isArray(p?.cartas)
        ? p.cartas.length : 0), 0),
    cartasNovas: inteiroNaoNegativo(atuais.cartasNovas),
    excedentesGerados: inteiroNaoNegativo(atuais.excedentesGerados),
    trocas: inteiroNaoNegativo(atuais.trocas) || trocas.length,
  };
  // Vitórias/derrotas contra o jogador (save.js) também saneadas:
  // texto/negativo/gigante não vai p/ a tela nem p/ a próxima soma.
  for (const campo of ['vitorias', 'derrotas']) {
    if (campo in saida) saida[campo] = inteiroNaoNegativo(saida[campo]);
  }
  return saida;
}

// Rival de qualquer save -> formato completo atual, sem mutar a
// entrada. Save antigo (inventário vazio, só o deck inicial gravado):
// o inventário é derivado das cartas não-Energia do deck, que é de
// onde ele partiu. Campos desconhecidos são preservados.
export function normalizarRival(rival, { cardsById = null } = {}) {
  const base = objetoOuVazio(rival);
  const deck = normalizarEntradasDeck(base.deck);
  let inventario = normalizeCollection(objetoOuVazio(base.inventario));
  let excedentes = normalizeCollection(objetoOuVazio(base.excedentes));
  if (!Object.keys(inventario).length && deck.length) {
    const derivado = {};
    for (const e of deck) {
      if (isBasicEnergyEntry(e.id, cardsById?.[e.id])) continue;
      derivado[e.id] = (derivado[e.id] || 0) + e.quantidade;
    }
    // Teto de 4 por carta no inventário; o resto é excedente.
    const itens = Object.entries(derivado)
      .map(([id, quantidade]) => ({ id, variante: 'normal', quantidade }));
    const resultado = rivalReceivePack({ inventario: {}, excedentes }, itens);
    inventario = resultado.inventario;
    excedentes = resultado.excedentes;
  }
  return {
    // Cópia rasa + campos conhecidos reconstruídos (v0.14.1): o
    // histórico de pacotes não é mais clonado fundo a cada
    // normalização; quem acrescenta pacote/troca cria lista nova.
    ...base,
    nome: textoOuNull(base.nome) || 'Rival',
    // Tipo fora dos três iniciais (objeto/texto qualquer de save
    // editado) vira null, não é preservado p/ quebrar Energia/
    // pontuação depois; o montador já cai p/ a Energia padrão.
    tipo: normalizarTipo(base.tipo),
    inventario,
    excedentes,
    deck,
    deckAnterior: Array.isArray(base.deckAnterior)
      ? normalizarEntradasDeck(base.deckAnterior) : null,
    // Entrada null/texto no histórico derrubava o resumo da aba
    // do Rival; só objeto fica (mesma regra do save.js).
    historicoPacotes: Array.isArray(base.historicoPacotes)
      ? base.historicoPacotes.filter(ehObjeto) : [],
    historicoTrocas: Array.isArray(base.historicoTrocas)
      ? base.historicoTrocas.filter(ehObjeto) : [],
    pacotesCredito: inteiroNaoNegativo(base.pacotesCredito),
    estatisticas: estatisticasPadrao(base),
    // v0.14 (aditivo): qual dos três decks ele está usando; save
    // antigo sem o campo nasce Favorito.
    deckEscolhido: normalizarDeckEscolhidoRival(base.deckEscolhido),
    // v0.14.1 (aditivo, desenho do Guinsilva): reavaliação pendente.
    // Ação dele (comprar/abrir pacote, avulsa, trocar/editar deck
    // ativo, troca, baixar listas) só marca pendente e responde na
    // hora; a reavaliação acontece ao entrar na aba do Rival ou ao
    // apertar Começar batalha contra ele. Save antigo sem o campo
    // nasce pendente — seguro: reavalia no primeiro desses momentos.
    reavaliacaoPendente: base.reavaliacaoPendente === false ? false : true,
    reavaliacaoGatilho: textoOuNull(base.reavaliacaoGatilho),
  };
}

// Marca a reavaliação como pendente SEM reavaliar nada (v0.14.1):
// é o que toda ação do jogador faz agora. Devolve rival novo; o
// deck em uso continua o gravado até a aba do Rival ou a batalha.
export function marcarReavaliacaoPendenteRival(rival, gatilho = null) {
  const atual = normalizarRival(rival);
  return {
    ...atual,
    reavaliacaoPendente: true,
    reavaliacaoGatilho: textoOuNull(gatilho)
      || atual.reavaliacaoGatilho || null,
  };
}
export function rivalReavaliacaoPendente(rival) {
  return rival?.reavaliacaoPendente !== false;
}

// Rival novo a partir do deck inicial dele: inventário = cartas
// não-Energia do deck (teto de 4, resto excedente), deck atual
// montado do inventário (com catálogo, sai igual ao inicial, só
// reordenado), histórico/estatísticas zerados.
// tipo: tipo do rival; ou tipoJogador p/ derivar o forte contra.
// deckInicial: { cartas } ou a lista de cartas; ou starterDecks
// (mapa tipo -> deck, como decks-iniciais.json).
export function inicializarRival({
  nome = 'Rival', tipo = null, tipoJogador = null,
  deckInicial = null, starterDecks = null,
  cardsById = null, efeitos = null, pacotesCredito = 0,
} = {}) {
  const tipoRival = normalizarTipo(tipo)
    || rivalTypeFor(tipoJogador)
    || normalizarTipo(deckInicial?.tipo)
    || null;
  const cartasIniciais = normalizarEntradasDeck(
    Array.isArray(deckInicial) ? deckInicial
      : deckInicial?.cartas
        || (tipoRival ? starterDecks?.[tipoRival]?.cartas : null));
  const itens = cartasIniciais
    .filter((e) => !isBasicEnergyEntry(e.id, cardsById?.[e.id]))
    .map((e) => ({ id: e.id, variante: 'normal', quantidade: e.quantidade }));
  const { inventario, excedentes } = rivalReceivePack(
    { inventario: {}, excedentes: {} }, itens);
  const deck = cardsById
    ? montarDeckRival({
      inventario, tipo: tipoRival, cardsById, efeitos,
      deckAtual: cartasIniciais,
    }).cartas
    : cartasIniciais;
  return {
    nome: textoOuNull(nome) || 'Rival',
    tipo: tipoRival,
    inventario,
    excedentes,
    deck,
    deckAnterior: null,
    historicoPacotes: [],
    historicoTrocas: [],
    pacotesCredito: inteiroNaoNegativo(pacotesCredito),
    estatisticas: {
      pacotesAbertos: 0, cartasRecebidas: 0, cartasNovas: 0,
      excedentesGerados: 0, trocas: 0,
    },
    deckEscolhido: normalizarDeckEscolhidoRival(null),
    reavaliacaoPendente: false,
    reavaliacaoGatilho: null,
  };
}

// ---------- pacote espelhado ----------

// Registra um pacote já aberto para o rival (itens de openPack:
// [{ id, variante }]): atualiza inventário/excedentes (teto de 4,
// via rivalReceivePack), histórico e estatísticas, consome 1
// pacotesCredito se houver e reconstrói o deck (com cardsById).
// Energias Básicas nos itens são ignoradas (grátis no jogo).
// -> { rival, novas, relevantes, descartadas, ignoradas,
//      mudancasDeck, pontuacaoDeck }
// novas: ids que ele não tinha (nem no excedente);
// relevantes: novas raras+, fortes ou que entraram no deck.
export function registrarPacoteRival(rival, pacote, opcoes = {}) {
  const {
    itens: itensBrutos, colecao = null, setId = null,
    cardsById = null, efeitos = null, data = null,
    consumirCredito = true, contexto = null,
    // v0.14.1: adiar = só marca pendente (desenho do Guinsilva);
    // o deck dele não é remontado na ação de abrir/comprar pacote.
    adiarReavaliacao = false,
    // v0.14: opcoes e pacote se somam (o main.js passa cardsById/
    // efeitos/contexto nas opcoes e itens/colecao no pacote; antes
    // as opcoes eram ignoradas quando o pacote era objeto e o deck
    // dele só reconstruía na batalha).
  } = Array.isArray(pacote)
    ? { ...objetoOuVazio(opcoes), itens: pacote }
    : { ...objetoOuVazio(opcoes), ...objetoOuVazio(pacote) };
  const antes = normalizarRival(rival, { cardsById });

  const itens = [];
  const ignoradas = [];
  for (const item of Array.isArray(itensBrutos) ? itensBrutos : []) {
    if (typeof item?.id !== 'string' || !item.id) continue;
    // Quantidade zero/negativa não inventa carta (antes virava 1);
    // gigante tem teto de sanidade — pacote real tem ~10 cartas e
    // o histórico guarda uma entrada por cópia, então quantidade
    // absurda estourava memória/save (auditoria Rival 2026-12-28).
    const quantidade = item.quantidade === undefined
      ? 1 : Math.min(10000, inteiroNaoNegativo(item.quantidade));
    if (!quantidade) continue;
    if (isBasicEnergyEntry(item.id, cardsById?.[item.id])) {
      ignoradas.push(item.id);
      continue;
    }
    itens.push({
      id: item.id,
      variante: item.variante || 'normal',
      quantidade,
    });
  }

  const novas = [];
  for (const item of itens) {
    const tinha = collectionCount(antes.inventario, item.id)
      + collectionCount(antes.excedentes, item.id);
    if (!tinha && !novas.includes(item.id)) novas.push(item.id);
  }

  const { inventario, excedentes, descartadas } = rivalReceivePack(antes, itens);
  const novo = {
    ...antes,
    inventario,
    excedentes,
    pacotesCredito: consumirCredito && antes.pacotesCredito > 0
      ? antes.pacotesCredito - 1 : antes.pacotesCredito,
    estatisticas: {
      ...antes.estatisticas,
      pacotesAbertos: Math.min(Number.MAX_SAFE_INTEGER,
        antes.estatisticas.pacotesAbertos + 1),
      cartasRecebidas: Math.min(Number.MAX_SAFE_INTEGER,
        antes.estatisticas.cartasRecebidas
        + itens.reduce((s, i) => s + i.quantidade, 0)),
      cartasNovas: Math.min(Number.MAX_SAFE_INTEGER,
        antes.estatisticas.cartasNovas + novas.length),
      excedentesGerados: Math.min(Number.MAX_SAFE_INTEGER,
        antes.estatisticas.excedentesGerados
        + descartadas.reduce((s, d) => s + d.quantidade, 0)),
    },
  };

  let mudancasDeck = null;
  let pontuacaoDeck = null;
  if (adiarReavaliacao) {
    novo.reavaliacaoPendente = true;
    novo.reavaliacaoGatilho = textoOuNull(contexto?.gatilho) || 'pacote';
  } else if (cardsById) {
    const evoluido = evoluirDeckRival(novo, { cardsById, efeitos, contexto });
    Object.assign(novo, evoluido.rival);
    mudancasDeck = evoluido.mudancasDeck;
    pontuacaoDeck = evoluido.montagem?.pontuacao
      ?? evoluido.montagem?.confronto ?? null;
  } else {
    // Inventário cresceu sem reconstruir o deck: pendente p/ a
    // aba do Rival/batalha, não deck velho em silêncio.
    novo.reavaliacaoPendente = true;
    novo.reavaliacaoGatilho = textoOuNull(contexto?.gatilho) || 'pacote';
  }

  const idsNoDeck = new Set(novo.deck.map((e) => e.id));
  const relevantes = novas.filter((id) => {
    const card = cardsById?.[id];
    return idsNoDeck.has(id)
      || RARITY_KEYS.indexOf(rarityKey(card)) >= RARITY_KEYS.indexOf('rare')
      || (card && pontuarCartaRival(card, { tipo: novo.tipo, efeitos }) >= 55);
  });

  novo.historicoPacotes = [...antes.historicoPacotes, {
    data: textoOuNull(data) || new Date().toISOString(),
    colecao: textoOuNull(colecao) || textoOuNull(setId),
    cartas: itens.flatMap((i) => Array(i.quantidade).fill(i.id)),
    itens: itens.map(({ id, variante }) => ({ id, variante })),
    novas,
    relevantes,
    descartadas,
  }];

  return {
    rival: novo, novas, relevantes, descartadas, ignoradas,
    mudancasDeck, pontuacaoDeck,
  };
}

// ---------- troca com o jogador ----------

const VARIANTES = ['normal', 'reverse', 'foil'];
const varianteValida = (v) => (VARIANTES.includes(v) ? v : null);

// Excedentes do rival que ele oferece em troca, por variante,
// melhores primeiro. -> [{ id, nome, variante, quantidade,
// raridade, pontuacao }] (raridade = rarityKey; null sem catálogo)
export function excedentesTrocaveisRival(rival, { cardsById = null, efeitos = null } = {}) {
  const { excedentes, tipo } = normalizarRival(rival, { cardsById });
  const lista = [];
  for (const [id, entrada] of Object.entries(excedentes)) {
    const card = cardsById?.[id];
    if (isBasicEnergyEntry(id, card)) continue;
    for (const variante of VARIANTES) {
      if (!entrada[variante]) continue;
      lista.push({
        id,
        nome: card?.name || id,
        variante,
        quantidade: entrada[variante],
        raridade: card ? rarityKey(card) : null,
        pontuacao: card
          ? pontuarCartaRival(card, { tipo, efeitos }) : null,
      });
    }
  }
  return lista.sort((a, b) =>
    RARITY_KEYS.indexOf(b.raridade) - RARITY_KEYS.indexOf(a.raridade)
    || (b.pontuacao || 0) - (a.pontuacao || 0)
    || a.id.localeCompare(b.id)
    || VARIANTES.indexOf(a.variante) - VARIANTES.indexOf(b.variante));
}

// Coleção/decks/favoritos do jogador malformados (save editado)
// não derrubam a troca: coleção só objeto puro, decks/favoritos
// só lista (copiesUsedInDecks lançava com decks como objeto e
// coleção como lista virava cartas de id "0", "1"...).
const colecaoJogadorValida = (colecao) =>
  normalizeCollection(objetoOuVazio(colecao));
const decksJogadorValidos = (decks) => (Array.isArray(decks) ? decks : []);
const favoritosValidos = (favoritos) =>
  (Array.isArray(favoritos) ? favoritos : []);

// Excedente de uma carta do jogador (checkbox "Exibir apenas
// excedentes" na troca): SOBRA REAL (v0.13.2) — cópias possuídas
// além de max(máximo utilizável num deck, maior quantidade usada
// num ÚNICO deck dele), a mesma conta da venda de excedentes.
// Carta fora de deck com 1 cópia NÃO é excedente (ele ainda pode
// usar até 4); 5 cópias e 4 num deck -> 1; ACE SPEC com 2 -> 1.
// cardsById diz o limite da carta (ACE SPEC 1, normal 4).
export function excedenteCopiasJogador(colecaoJogador, decksJogador, id,
  cardsById = null) {
  const possuidas = collectionCount(colecaoJogadorValida(colecaoJogador), id);
  const guarda = Math.max(limiteCopiasDeck(cardsById?.[id]),
    copiesUsedInDecks(decksJogadorValidos(decksJogador), id));
  return Math.max(0, possuidas - guarda);
}

// Filtra uma lista de cartas do jogador (ex.: cartasTrocaveisJogador)
// p/ só as com sobra real > 0 pela conta acima.
export function filtrarCartasExcedentesJogador(lista,
  { colecaoJogador = {}, decksJogador = [], cardsById = null } = {}) {
  return (Array.isArray(lista) ? lista : []).filter((x) =>
    excedenteCopiasJogador(colecaoJogador, decksJogador, x.id,
      cardsById) > 0);
}

// Cartas do jogador que podem ir para a troca: fora favoritas e
// respeitando as cópias presas nos decks dele (a maior quantidade
// num único deck fica protegida, como na venda de repetidas).
// favoritos: lista de ids (a marca favorito da coleção também vale).
// -> [{ id, nome, variante, quantidade, raridade, protegidoAte,
//       possuidas, excedente }]
export function cartasTrocaveisJogador({
  colecaoJogador = {}, decksJogador = [], favoritos = [], cardsById = null,
} = {}) {
  const colecao = colecaoJogadorValida(colecaoJogador);
  const favoritosSet = new Set(favoritosValidos(favoritos));
  const lista = [];
  for (const [id, entrada] of Object.entries(colecao)) {
    const card = cardsById?.[id];
    if (isBasicEnergyEntry(id, card)) continue;
    if (entrada.favorito || favoritosSet.has(id)) continue;
    const protegidoAte = copiesUsedInDecks(decksJogadorValidos(decksJogador), id);
    const possuidas = collectionCount(colecao, id);
    const excedente = Math.max(0, possuidas - protegidoAte);
    let disponivel = excedente;
    if (disponivel <= 0) continue;
    // Oferece primeiro as variantes menos valiosas (normal, reverse,
    // foil), igual à venda de excedentes.
    for (const variante of VARIANTES) {
      if (disponivel <= 0) break;
      const quantidade = Math.min(entrada[variante], disponivel);
      if (!quantidade) continue;
      lista.push({
        id,
        nome: card?.name || id,
        variante,
        quantidade,
        raridade: card ? rarityKey(card) : null,
        protegidoAte,
        possuidas,
        excedente,
      });
      disponivel -= quantidade;
    }
  }
  return lista.sort((a, b) =>
    RARITY_KEYS.indexOf(b.raridade) - RARITY_KEYS.indexOf(a.raridade)
    || a.id.localeCompare(b.id));
}

function raridadeDaOferta(oferta, cardsById) {
  const card = cardsById?.[oferta?.id];
  if (card) return rarityKey(card);
  if (oferta?.raridade) return rarityKey(oferta.raridade);
  if (oferta?.rarity) return rarityKey(oferta.rarity);
  return null;
}

// Valida uma troca: mesma raridade dos dois lados (rarityKey do
// catálogo, ou a raridade bruta informada na oferta), carta do rival
// saindo dos excedentes dele e carta do jogador livre (fora de
// favoritos e das cópias presas nos decks dele).
// ofertaRival/ofertaJogador: { id, variante?, quantidade? = 1 }
// Erros são códigos estáveis p/ a interface traduzir:
//   'ofertaInvalida' 'quantidadeInvalida' 'quantidadeDiferente'
//   'mesmaCarta' 'cartaDesconhecida' 'raridadeDesconhecida'
//   'raridadeDiferente' 'energiaBasica' 'semExcedenteRival'
//   'semCartaJogador' 'cartaProtegidaFavorito' 'cartaProtegidaDeck'
// -> { ok, valida, erros, raridadeRival, raridadeJogador,
//      disponivelRival, disponivelJogador, protegidoAte }
export function validarTrocaRival({
  rival, colecaoJogador = {}, decksJogador = [], favoritos = [],
  ofertaRival = null, ofertaJogador = null, cardsById = null,
} = {}) {
  const erros = new Set();
  const resultado = {
    ok: false, valida: false, erros: [],
    raridadeRival: null, raridadeJogador: null,
    disponivelRival: 0, disponivelJogador: 0, protegidoAte: 0,
  };
  if (typeof ofertaRival?.id !== 'string' || !ofertaRival.id
    || typeof ofertaJogador?.id !== 'string' || !ofertaJogador.id) {
    resultado.erros = ['ofertaInvalida'];
    return resultado;
  }
  const qtdRival = ofertaRival.quantidade ?? 1;
  const qtdJogador = ofertaJogador.quantidade ?? 1;
  if (!Number.isInteger(qtdRival) || qtdRival < 1
    || !Number.isInteger(qtdJogador) || qtdJogador < 1) {
    erros.add('quantidadeInvalida');
  } else if (qtdRival !== qtdJogador) {
    erros.add('quantidadeDiferente');
  }
  if (ofertaRival.id === ofertaJogador.id) erros.add('mesmaCarta');

  const cardRival = cardsById?.[ofertaRival.id];
  const cardJogador = cardsById?.[ofertaJogador.id];
  if (cardsById && (!cardRival || !cardJogador)) erros.add('cartaDesconhecida');
  if (isBasicEnergyEntry(ofertaRival.id, cardRival)
    || isBasicEnergyEntry(ofertaJogador.id, cardJogador)) {
    erros.add('energiaBasica');
  }
  resultado.raridadeRival = raridadeDaOferta(ofertaRival, cardsById);
  resultado.raridadeJogador = raridadeDaOferta(ofertaJogador, cardsById);
  if (!resultado.raridadeRival || !resultado.raridadeJogador) {
    erros.add('raridadeDesconhecida');
  } else if (resultado.raridadeRival !== resultado.raridadeJogador) {
    erros.add('raridadeDiferente');
  }

  // Lado do rival: só sai dos excedentes (o inventário/deck dele
  // nunca é desfalcado pela troca).
  const { excedentes } = normalizarRival(rival, { cardsById });
  const entradaRival = excedentes[ofertaRival.id];
  const varianteRival = varianteValida(ofertaRival.variante);
  resultado.disponivelRival = entradaRival
    ? (varianteRival ? entradaRival[varianteRival]
      : collectionCount(excedentes, ofertaRival.id))
    : 0;
  if (resultado.disponivelRival < qtdRival) erros.add('semExcedenteRival');

  // Lado do jogador: favorita não sai; cópias presas em deck também
  // não (protegidoAte = maior uso num único deck dele).
  const colecao = colecaoJogadorValida(colecaoJogador);
  const entradaJogador = colecao[ofertaJogador.id];
  const totalJogador = collectionCount(colecao, ofertaJogador.id);
  resultado.protegidoAte = copiesUsedInDecks(
    decksJogadorValidos(decksJogador), ofertaJogador.id);
  resultado.disponivelJogador = Math.max(
    0, totalJogador - resultado.protegidoAte);
  if (entradaJogador?.favorito
    || favoritosValidos(favoritos).includes(ofertaJogador.id)) {
    erros.add('cartaProtegidaFavorito');
  }
  const varianteJogador = varianteValida(ofertaJogador.variante);
  const daVariante = entradaJogador
    ? (varianteJogador ? entradaJogador[varianteJogador] : totalJogador)
    : 0;
  if (daVariante < qtdJogador || totalJogador < qtdJogador) {
    erros.add('semCartaJogador');
  } else if (resultado.disponivelJogador < qtdJogador) {
    erros.add('cartaProtegidaDeck');
  }

  const ORDEM = ['ofertaInvalida', 'quantidadeInvalida', 'quantidadeDiferente',
    'mesmaCarta', 'cartaDesconhecida', 'energiaBasica',
    'raridadeDesconhecida', 'raridadeDiferente', 'semExcedenteRival',
    'semCartaJogador', 'cartaProtegidaFavorito', 'cartaProtegidaDeck'];
  resultado.erros = ORDEM.filter((codigo) => erros.has(codigo));
  resultado.ok = resultado.erros.length === 0;
  resultado.valida = resultado.ok;
  return resultado;
}

// Remove cópias de uma coleção (variante pedida, ou normal -> reverse
// -> foil). Devolve { colecao, removidas: [{ variante, quantidade }] }.
function removerDaColecao(colecao, id, variante, quantidade) {
  const saida = normalizeCollection(colecao);
  const entrada = saida[id];
  const removidas = [];
  if (!entrada) return { colecao: saida, removidas };
  let restante = quantidade;
  const ordem = varianteValida(variante)
    ? [variante] : VARIANTES;
  for (const v of ordem) {
    if (!restante) break;
    const tirar = Math.min(entrada[v], restante);
    if (!tirar) continue;
    entrada[v] -= tirar;
    restante -= tirar;
    removidas.push({ variante: v, quantidade: tirar });
  }
  if (collectionCount(saida, id) === 0 && !entrada.favorito) delete saida[id];
  return { colecao: saida, removidas };
}

// Aplica a troca validada: excedente do rival vai p/ a coleção do
// jogador (variante preservada); carta do jogador entra no inventário
// do rival (teto de 4, resto volta p/ os excedentes dele) e o deck
// dele é reconstruído. Troca inválida não muda nada.
// -> { ok, erros, rival, colecaoJogador, mudancasDeck, troca }
export function aplicarTrocaRival({
  rival, colecaoJogador = {}, decksJogador = [], favoritos = [],
  ofertaRival = null, ofertaJogador = null,
  cardsById = null, efeitos = null, data = null, contexto = null,
  adiarReavaliacao = false,
} = {}) {
  const validacao = validarTrocaRival({
    rival, colecaoJogador, decksJogador, favoritos,
    ofertaRival, ofertaJogador, cardsById,
  });
  const rivalAntes = normalizarRival(rival, { cardsById });
  if (!validacao.ok) {
    return {
      ok: false,
      erros: validacao.erros,
      rival: rivalAntes,
      colecaoJogador: colecaoJogadorValida(colecaoJogador),
      mudancasDeck: null,
      troca: null,
    };
  }
  const quantidade = ofertaRival.quantidade ?? 1;

  const saidaRival = removerDaColecao(
    rivalAntes.excedentes, ofertaRival.id, ofertaRival.variante, quantidade);
  const saidaJogador = removerDaColecao(
    colecaoJogadorValida(colecaoJogador),
    ofertaJogador.id, ofertaJogador.variante, quantidade);

  let colecaoNova = saidaJogador.colecao;
  for (const { variante, quantidade: qtd } of saidaRival.removidas) {
    colecaoNova = addToCollection(colecaoNova, [
      { id: ofertaRival.id, variante, quantidade: qtd },
    ]).colecao;
  }
  const itensRecebidos = saidaJogador.removidas.map(
    ({ variante, quantidade: qtd }) => ({
      id: ofertaJogador.id, variante, quantidade: qtd,
    }));
  const recebido = rivalReceivePack(
    { inventario: rivalAntes.inventario, excedentes: saidaRival.colecao },
    itensRecebidos);

  const troca = {
    data: textoOuNull(data) || new Date().toISOString(),
    enviada: {
      id: ofertaRival.id,
      variante: saidaRival.removidas[0]?.variante || 'normal',
      quantidade,
      raridade: validacao.raridadeRival,
    },
    recebida: {
      id: ofertaJogador.id,
      variante: saidaJogador.removidas[0]?.variante || 'normal',
      quantidade,
      raridade: validacao.raridadeJogador,
    },
  };
  let novo = {
    ...rivalAntes,
    inventario: recebido.inventario,
    excedentes: recebido.excedentes,
    historicoTrocas: [...rivalAntes.historicoTrocas, troca],
    estatisticas: {
      ...rivalAntes.estatisticas,
      trocas: Math.min(Number.MAX_SAFE_INTEGER,
        rivalAntes.estatisticas.trocas + 1),
    },
  };
  let mudancasDeck = null;
  if (adiarReavaliacao) {
    novo = {
      ...novo,
      reavaliacaoPendente: true,
      reavaliacaoGatilho: textoOuNull(contexto?.gatilho) || 'troca',
    };
  } else if (cardsById) {
    const evoluido = evoluirDeckRival(novo, { cardsById, efeitos, contexto });
    novo = evoluido.rival;
    mudancasDeck = evoluido.mudancasDeck;
  } else {
    // Inventário mudou sem reconstruir o deck: pendente p/ a aba
    // do Rival/batalha, não deck velho em silêncio.
    novo = {
      ...novo,
      reavaliacaoPendente: true,
      reavaliacaoGatilho: textoOuNull(contexto?.gatilho) || 'troca',
    };
  }
  return {
    ok: true, erros: [], rival: novo,
    colecaoJogador: colecaoNova, mudancasDeck, troca,
  };
}

// ---------- resumo de progresso ----------

// Resumo p/ a tela do rival: pacotes abertos, cartas novas
// relevantes dos últimos pacotes e o que mudou no deck dele em
// relação ao deck anterior à última reconstrução que mexeu nele.
// -> { nome, tipo, pacotesAbertos, pacotesCredito, trocas,
//      inventario: { distintas, copias }, excedentes: { distintas,
//      copias, trocaveis }, cartasNovasRecentes: [{ id, nome,
//      raridade, pontuacao, relevante, noDeck, colecao, data }],
//      mudancasDeck, deck: { total, pontuacao, composicao },
//      ultimaColecao, ultimoPacoteEm, estatisticas }
export function resumoProgressoRival(rival, {
  cardsById = null, efeitos = null,
  ultimosPacotes = 5, limiteCartas = 12,
} = {}) {
  const atual = normalizarRival(rival, { cardsById });
  const idsNoDeck = new Set(atual.deck.map((e) => e.id));
  const limitePacotes = Number.isFinite(ultimosPacotes)
    ? Math.max(0, Math.floor(ultimosPacotes)) : 5;
  const recentes = limitePacotes
    ? atual.historicoPacotes.slice(-limitePacotes) : [];

  // Novas/relevantes dos últimos pacotes, sem repetir id (vale a
  // ocorrência mais recente). Pacote antigo gravado pelo main.js sem
  // novas/relevantes: as cartas raras+ dele contam como relevantes.
  const porId = new Map();
  for (const pacote of recentes) {
    const idsTexto = (lista) => (Array.isArray(lista)
      ? lista.filter((id) => typeof id === 'string' && id) : []);
    const novas = idsTexto(pacote.novas);
    const relevantes = Array.isArray(pacote.relevantes)
      ? idsTexto(pacote.relevantes)
      : idsTexto(pacote.cartas).filter((id) =>
        RARITY_KEYS.indexOf(rarityKey(cardsById?.[id]))
          >= RARITY_KEYS.indexOf('rare'));
    for (const id of new Set([...novas, ...relevantes])) {
      const card = cardsById?.[id];
      porId.set(id, {
        id,
        nome: card?.name || id,
        raridade: card ? rarityKey(card) : null,
        pontuacao: card
          ? pontuarCartaRival(card, { tipo: atual.tipo, efeitos }) : null,
        relevante: relevantes.includes(id),
        noDeck: idsNoDeck.has(id),
        colecao: textoOuNull(pacote.colecao),
        data: textoOuNull(pacote.data),
      });
    }
  }
  const limite = Number.isFinite(limiteCartas)
    ? Math.max(0, Math.floor(limiteCartas)) : 12;
  const cartasNovasRecentes = [...porId.values()]
    .sort((a, b) => Number(b.relevante) - Number(a.relevante)
      || Number(b.noDeck) - Number(a.noDeck)
      || (b.pontuacao || 0) - (a.pontuacao || 0)
      || a.id.localeCompare(b.id))
    .slice(0, limite);

  const totais = (colecao) => ({
    distintas: Object.keys(colecao).length,
    copias: Object.keys(colecao)
      .reduce((s, id) => s + collectionCount(colecao, id), 0),
  });
  const ultimoPacote = atual.historicoPacotes[atual.historicoPacotes.length - 1];

  return {
    nome: atual.nome,
    tipo: atual.tipo,
    pacotesAbertos: atual.estatisticas.pacotesAbertos,
    pacotesCredito: atual.pacotesCredito,
    trocas: atual.estatisticas.trocas,
    inventario: totais(atual.inventario),
    excedentes: {
      ...totais(atual.excedentes),
      trocaveis: excedentesTrocaveisRival(atual, { cardsById, efeitos })
        .reduce((s, e) => s + e.quantidade, 0),
    },
    cartasNovasRecentes,
    mudancasDeck: atual.deckAnterior
      ? diferencaDecks(atual.deckAnterior, atual.deck)
      : diferencaDecks([], []),
    deck: {
      total: atual.deck.reduce((s, e) => s + e.quantidade, 0),
      pontuacao: cardsById
        ? forcaDeckRival(atual.deck, { cardsById, tipo: atual.tipo, efeitos })
        : null,
      composicao: composicaoDoDeck(atual.deck, cardsById),
    },
    ultimaColecao: textoOuNull(ultimoPacote?.colecao),
    ultimoPacoteEm: textoOuNull(ultimoPacote?.data),
    estatisticas: atual.estatisticas,
    // v0.14: qual dos três decks ele está usando (só a aba do Rival
    // mostra; nenhum aviso em outro lugar).
    deckEscolhido: normalizarDeckEscolhidoRival(atual.deckEscolhido),
    reavaliacaoPendente: atual.reavaliacaoPendente,
  };
}
