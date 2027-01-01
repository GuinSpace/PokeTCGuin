// Auto-deck (v0.16.3, pedido do Guinsilva): ele escolhe os
// elementos (tipos) e o jogo monta o melhor deck possível só com
// as cartas que ele tem na Carreira + Energias Básicas grátis,
// com o mesmo sistema do Rival (montarDeckRival: linhas evolutivas
// completas, atacante com ataque pagável pelas Energias do deck,
// Treinadores coerentes, tetos por categoria) e, quando uma lista
// competitiva dos elementos escolhidos serve de molde e ele já tem
// boa parte dela, o molde competitivo do Rival concorre e pode
// vencer. Auto-deck não é editável: Atualizar remonta com a
// coleção atual e os mesmos elementos; duplicar cria cópia
// editável normal. Vários auto-decks podem existir e ser
// excluídos como qualquer deck. Atualizar reabre a escolha de
// elementos com os atuais pré-selecionados: confirmar remonta o
// mesmo deck (id mantido) com a combinação nova; cancelar não
// altera nada.
//
// Campo aditivo no deck (schema v5, save antigo sem ele continua
// valendo): autoDeck: { tipos: ['Grass', ...], formato } — tipos
// canônicos EN, na ordem escolhida, e o formato pedido na criação
// ('padrao' | 'expandido'; save antigo sem formato é inferido das
// cartas ao atualizar). O formato EFETIVO do deck é sempre o das
// cartas: Expandido que só usa carta do Padrão age como Padrão
// (selo e formato do oponente saem de deckBadge/formatoDoDeck).
// Sem o campo, deck normal editável.

import {
  montarDeckRival, montarDeckCompetitivoRival, energiaBasicaDoTipo,
  FIDELIDADE_MINIMA_COMPETITIVO_RIVAL,
} from './rival.js';
import { validateDeck, isBasicEnergyEntry } from './decks.js';
import { canonicalEnergyType } from './energy.js';
import { collectionCount } from './packs.js';
import { avaliarDeck, pokemonUtilizavelNoDeck } from './especialista.js';
import { cartaProibidaIA } from './ia-proibidas.js';
import { capaPrincipalCopiada, capaDoDeck } from './deckbuilder.js';
import { cardFormats, deckBadge } from './format.js';

// Elementos possíveis, na ordem da tela. O pop-up só OFERECE os
// com pelo menos 6 Básicos utilizáveis (d3) que fecham deck válido
// com a coleção atual no formato escolhido
// (tiposAutoDeckDisponiveis): sem carta Fada, Fada nem aparece.
export const TIPOS_AUTO_DECK = [
  'Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting',
  'Darkness', 'Metal', 'Dragon', 'Colorless', 'Fairy',
];
const TIPOS_COM_ENERGIA_BASICA = [
  'Grass', 'Fire', 'Water', 'Lightning',
  'Psychic', 'Fighting', 'Darkness', 'Metal',
];
const ENERGIA_BASICA = Object.fromEntries(
  TIPOS_COM_ENERGIA_BASICA.map((t) => [t, energiaBasicaDoTipo(t)]));

// Molde competitivo x genérico no auto-deck (d2, 2026-12-28):
// fidelidade alta (>= 0,75 da lista na mão) faz o molde vencer
// mesmo avaliando um pouco abaixo do genérico — a consistência de
// Treinador da lista real não aparece na força bruta —, mas só com
// força mínima: a força do molde já descontada a infidelidade
// precisa ser pelo menos 70% da força do genérico. Molde fraco/
// stall com fidelidade alta (ex.: Toucannon ~580 contra genérico
// ~1500) não vence mais só por ser fiel à lista; abaixo do piso
// ele só vence pela regra de sempre, avaliando mais que o
// genérico. A origem continua interna (campo origem da montagem),
// sem aparecer na tela.
export const FIDELIDADE_ALTA_MOLDE_AUTO_DECK = 0.75;
export const FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK = 0.7;

export function normalizarTiposAutoDeck(tipos) {
  const saida = [];
  for (const tipo of tipos || []) {
    const canonico = canonicalEnergyType(tipo);
    if (canonico && TIPOS_AUTO_DECK.includes(canonico)
      && !saida.includes(canonico)) saida.push(canonico);
  }
  return saida;
}

export function ehAutoDeck(deck) {
  return Array.isArray(deck?.autoDeck?.tipos)
    && normalizarTiposAutoDeck(deck.autoDeck.tipos).length > 0;
}

export function normalizarFormatoAutoDeck(formato) {
  return formato === 'expandido' ? 'expandido' : 'padrao';
}

// Formato pedido gravado no auto-deck; save antigo (sem formato)
// infere das cartas: só é Expandido se alguma carta é fora do
// Padrão, senão nasce Padrão ao atualizar.
export function formatoAutoDeck(deck, cardsById = {}) {
  if (deck?.autoDeck?.formato === 'padrao'
    || deck?.autoDeck?.formato === 'expandido') {
    return deck.autoDeck.formato;
  }
  return deckBadge(deck?.cartas || [], cardsById).selo === 'expandido'
    ? 'expandido' : 'padrao';
}

// Coleção restrita ao formato: Padrão só carta legal no Padrão,
// Expandido só carta legal no Expandido. Energia Básica grátis
// entra depois, fora da coleção, e é legal nos dois.
function colecaoNoFormato(colecao, cardsById, formato) {
  const saida = {};
  for (const [id, entrada] of Object.entries(colecao || {})) {
    const card = cardsById?.[id];
    if (!card) continue;
    if (!cardFormats(card)[formato]) continue;
    saida[id] = entrada;
  }
  return saida;
}

function cartasNoFormato(cartas, cardsById, formato) {
  return (cartas || []).every((e) => {
    if (isBasicEnergyEntry(e.id, cardsById?.[e.id])) return true;
    const card = cardsById?.[e.id];
    return !!card && cardFormats(card)[formato];
  });
}

// Tipos de Energia Básica do deck: os elementos escolhidos que têm
// Energia Básica. Dragão/Incolor/Fada não têm: a Energia vem dos
// custos coloridos dos Pokémon possuídos desses tipos (os 2 mais
// pedidos). Sem custo colorido nenhum (só custo Incolor), qualquer
// Básica paga — fica a do tipo mais presente na coleção dele, p/
// não ser um tipo aleatório sem relação com o que ele tem.
export function tiposEnergiaAutoDeck(tipos, { colecao = {}, cardsById = {} } = {}) {
  const escolhidos = normalizarTiposAutoDeck(tipos);
  if (!escolhidos.length) return [];
  const comBasica = escolhidos.filter(
    (t) => TIPOS_COM_ENERGIA_BASICA.includes(t));
  if (comBasica.length) return comBasica;
  const peso = new Map();
  for (const id of Object.keys(colecao || {})) {
    const card = cardsById[id];
    const qtd = collectionCount(colecao, id);
    if (!card || !qtd || card.category !== 'Pokemon') continue;
    const tiposCarta = (card.types || [])
      .map((t) => canonicalEnergyType(t)).filter(Boolean);
    if (!tiposCarta.some((t) => escolhidos.includes(t))) continue;
    for (const ataque of card.attacks || []) {
      for (const custo of ataque.cost || []) {
        const canonico = canonicalEnergyType(custo);
        if (TIPOS_COM_ENERGIA_BASICA.includes(canonico)) {
          peso.set(canonico, (peso.get(canonico) || 0)
            + Math.min(qtd, 4));
        }
      }
    }
  }
  const ordenados = [...peso.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t]) => t);
  if (ordenados.length) return ordenados.slice(0, 2);
  // Só custo Incolor: Energia do tipo que ele mais tem em Pokémon.
  const porTipo = new Map();
  for (const id of Object.keys(colecao || {})) {
    const card = cardsById[id];
    const qtd = collectionCount(colecao, id);
    if (!card || !qtd || card.category !== 'Pokemon') continue;
    for (const t of card.types || []) {
      const canonico = canonicalEnergyType(t);
      if (TIPOS_COM_ENERGIA_BASICA.includes(canonico)) {
        porTipo.set(canonico, (porTipo.get(canonico) || 0)
          + Math.min(qtd, 4));
      }
    }
  }
  const melhor = [...porTipo.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return [melhor?.[0] || 'Grass'];
}

// Reparte as Energias Básicas grátis entre os tipos de Energia do
// deck conforme o custo colorido dos ataques escolhidos (mesma
// ideia do Modular do Rival). Tipo pedido por atacante nunca fica
// zerado se houver Energia p/ todos.
function repartirEnergiasAuto(tiposEnergia, cardsById) {
  return (total, cartasEscolhidas) => {
    const tipos = tiposEnergia.filter(
      (t) => TIPOS_COM_ENERGIA_BASICA.includes(t));
    if (!tipos.length || total <= 0) return [];
    if (tipos.length === 1) {
      return [{ id: ENERGIA_BASICA[tipos[0]], quantidade: total }];
    }
    const peso = Object.fromEntries(tipos.map((t) => [t, 0]));
    for (const e of cartasEscolhidas) {
      const card = cardsById[e.id];
      if (!card || card.category !== 'Pokemon') continue;
      for (const ataque of card.attacks || []) {
        const dano = parseInt(String(ataque.damage ?? ''), 10) || 0;
        for (const custo of ataque.cost || []) {
          const canonico = canonicalEnergyType(custo);
          if (canonico in peso) {
            peso[canonico] += e.quantidade * (1 + dano / 200);
          }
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
    for (const t of tipos) {
      if (peso[t] > 0 && quantidades[t] < 4
        && total >= tipos.length * 4) {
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
      .map((t) => ({ id: ENERGIA_BASICA[t], quantidade: quantidades[t] }));
  };
}

const SIMBOLOS = {
  G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning', P: 'Psychic',
  F: 'Fighting', D: 'Darkness', M: 'Metal', C: 'Colorless',
  N: 'Dragon', Y: 'Fairy',
};

// Bônus de elemento na pontuação do montador: Pokémon dos tipos
// escolhidos manda; Incolor entra como apoio (é o papel dele em
// qualquer deck); Pokémon de outro elemento só entra se não houver
// alternativa p/ fechar deck válido. Treinador que só serve p/
// outro elemento/Energia (busca Energia de Fogo num deck de Água,
// "Pokémon de Grama" num deck de Metal) perde do mesmo jeito, e o
// que serve p/ elemento escolhido ganha.
function bonusElemento(escolhidos, tiposEnergia) {
  const conjunto = new Set(escolhidos);
  const energias = new Set(tiposEnergia);
  return (card) => {
    if (!card) return 0;
    if (card.category === 'Pokemon') {
      const tipos = (card.types || [])
        .map((t) => canonicalEnergyType(t)).filter(Boolean);
      if (tipos.some((t) => conjunto.has(t))) return 35;
      if (tipos.includes('Colorless')) return 2;
      return -70;
    }
    if (card.category === 'Trainer') {
      const texto = String(card.effect || '');
      let bonus = 0;
      // "Basic Fire Energy", "{R} Energy", "Fire Pokémon" etc. (EN,
      // a língua do catálogo usado na montagem).
      const citados = new Set();
      for (const t of TIPOS_AUTO_DECK) {
        if (new RegExp(`\\b${t}\\s+(Energy|Pokémon|Pokemon)\\b`).test(texto)) {
          citados.add(t);
        }
      }
      for (const m of texto.matchAll(/\{([A-Z])\}\s*Energy/g)) {
        if (SIMBOLOS[m[1]]) citados.add(SIMBOLOS[m[1]]);
      }
      const uteis = [...citados].filter(
        (t) => conjunto.has(t) || energias.has(t) || t === 'Colorless');
      if (citados.size && !uteis.length) bonus -= 45;
      else if (uteis.length) bonus += 8;
      return bonus;
    }
    return 0; // Energia Especial: a pontuação do rival já julga
  };
}

// A lista competitiva serve de molde p/ estes elementos? A maioria
// dos Pokémon dela (por cópias) é dos tipos escolhidos ou Incolor,
// com pelo menos um Pokémon de tipo escolhido, e as Energias
// Básicas dela são dos tipos de Energia do auto-deck (Dragão/
// Incolor/Fada aceitam a Energia que a lista usa, porque o
// elemento não tem Básica própria).
export function listaCompetitivaServeAutoDeck(lista, tipos, {
  cardsById = {}, tiposEnergia = null,
} = {}) {
  const escolhidos = normalizarTiposAutoDeck(tipos);
  if (!escolhidos.length || !lista?.cartas?.length) return false;
  const conjunto = new Set(escolhidos);
  const energiasOk = new Set(tiposEnergia
    || tiposEnergiaAutoDeck(escolhidos, { cardsById }));
  const elementoSemBasica = escolhidos.every(
    (t) => !TIPOS_COM_ENERGIA_BASICA.includes(t));
  let pokemon = 0;
  let doElemento = 0;
  let apoio = 0;
  for (const e of lista.cartas) {
    const card = cardsById[e.id];
    if (!card) {
      if (!isBasicEnergyEntry(e.id, card)) return false;
      continue;
    }
    if (isBasicEnergyEntry(e.id, card)) {
      const t = (card.types || [])
        .map((x) => canonicalEnergyType(x)).find(Boolean)
        || Object.entries(ENERGIA_BASICA)
          .find(([, id]) => id === e.id)?.[0];
      if (t && !elementoSemBasica && !energiasOk.has(t)) return false;
      continue;
    }
    if (card.category !== 'Pokemon') continue;
    const tiposCarta = (card.types || [])
      .map((t) => canonicalEnergyType(t)).filter(Boolean);
    pokemon += e.quantidade;
    if (tiposCarta.some((t) => conjunto.has(t))) {
      doElemento += e.quantidade;
    } else if (tiposCarta.includes('Colorless')) {
      apoio += e.quantidade;
    }
  }
  if (!pokemon || !doElemento) return false;
  return (doElemento + apoio) / pokemon >= 0.7;
}

// Monta o auto-deck: genérico do Rival sempre; molde competitivo
// quando há lista dos elementos e ele já tem boa parte dela
// (fidelidade >= 0,5) e o resultado avalia melhor que o genérico
// já descontada a parte que não veio da lista — ou, com fidelidade
// alta (>= 0,75), avalia pelo menos 70% do genérico (d2). Nunca
// inventa carta: só coleção + Energia Básica grátis. Sem Básico dos
// elementos na coleção, o deck sai inválido (Deck inválido na
// tela) em vez de trocar o elemento escolhido por outro.
// -> { cartas, total, tipos, formato, formatoEfetivo,
//      tiposEnergia, validacao, origem, arquetipo, forca }
// formato é o pedido; formatoEfetivo é o das cartas resultantes
// (Expandido só com carta do Padrão => 'padrao').
// Cache da montagem (auditoria deckbuilding 2026-12-28): abrir o
// modal monta 11 auto-decks (um por elemento) e confirmar remonta
// o escolhido — com coleção cheia eram ~1s de modal travado.
// Mesma coleção/elementos/formato/catálogo/efeitos/biblioteca =>
// mesmo resultado, devolvido clonado p/ quem chama não mutar o
// cache. Biblioteca baixada troca o array e invalida sozinha.
const cacheAutoDeck = new WeakMap();
const SEM_EFEITOS_AUTO = {};
const SEM_LISTAS_AUTO = [];
export function montarAutoDeck(opcoes = {}) {
  const {
    colecao = {}, tipos = [], formato = 'padrao', cardsById = null,
    efeitos = null, listasCompetitivas = [],
  } = opcoes;
  if (!cardsById || typeof cardsById !== 'object') {
    return montarAutoDeckSemCache(opcoes);
  }
  let porEfeitos = cacheAutoDeck.get(cardsById);
  if (!porEfeitos) {
    porEfeitos = new WeakMap();
    cacheAutoDeck.set(cardsById, porEfeitos);
  }
  const chaveEfeitos = efeitos && typeof efeitos === 'object'
    ? efeitos : SEM_EFEITOS_AUTO;
  let porListas = porEfeitos.get(chaveEfeitos);
  if (!porListas) {
    porListas = new WeakMap();
    porEfeitos.set(chaveEfeitos, porListas);
  }
  const chaveListas = Array.isArray(listasCompetitivas)
    && listasCompetitivas.length ? listasCompetitivas : SEM_LISTAS_AUTO;
  let porAssinatura = porListas.get(chaveListas);
  if (!porAssinatura) {
    porAssinatura = new Map();
    porListas.set(chaveListas, porAssinatura);
  }
  const assinatura = [
    normalizarTiposAutoDeck(tipos).join('|'),
    normalizarFormatoAutoDeck(formato),
    Object.keys(colecao || {}).sort()
      .map((id) => `${id}:${collectionCount(colecao, id)}`).join(','),
  ].join('#');
  const pronto = porAssinatura.get(assinatura);
  if (pronto) return structuredClone(pronto);
  const montagem = montarAutoDeckSemCache(opcoes);
  if (porAssinatura.size > 64) porAssinatura.clear();
  porAssinatura.set(assinatura, structuredClone(montagem));
  return montagem;
}

function montarAutoDeckSemCache({
  colecao = {}, tipos = [], formato = 'padrao', cardsById = null,
  efeitos = null, listasCompetitivas = [],
} = {}) {
  const escolhidos = normalizarTiposAutoDeck(tipos);
  const formatoPedido = normalizarFormatoAutoDeck(formato);
  const colecaoFormato = cardsById
    ? colecaoNoFormato(colecao, cardsById, formatoPedido) : {};
  const tiposEnergia = tiposEnergiaAutoDeck(escolhidos,
    { colecao: colecaoFormato, cardsById: cardsById || {} });
  if (!escolhidos.length || !cardsById
    || !Object.keys(cardsById).length) {
    return {
      cartas: [], total: 0, tipos: escolhidos,
      formato: formatoPedido, formatoEfetivo: formatoPedido,
      tiposEnergia,
      validacao: validateDeck([], { cardsById: cardsById || {} }),
      origem: 'generico', arquetipo: null, forca: 0,
      fidelidade: null, posse: null, substituicoes: [], listaId: null,
    };
  }
  // Genérico estrito no elemento: Pokémon de outro tipo nem entra
  // na montagem (a garantia de Básicos do montador puxaria um
  // Básico de outro elemento só p/ fechar 60 válido, e o deck
  // deixaria de ser do elemento escolhido). Incolor fica como
  // apoio, que é o papel dele em qualquer deck. Treinador e
  // Energia Especial continuam julgados pela pontuação/bônus.
  const colecaoElemento = {};
  for (const [id, entrada] of Object.entries(colecaoFormato)) {
    const card = cardsById[id];
    if (card?.category === 'Pokemon') {
      const tiposCarta = (card.types || [])
        .map((t) => canonicalEnergyType(t)).filter(Boolean);
      if (!tiposCarta.some((t) => escolhidos.includes(t))
        && !tiposCarta.includes('Colorless')) continue;
    }
    colecaoElemento[id] = entrada;
  }
  // Mesmo nome com estágios diferentes (Greninja ex Básico da
  // 30th x Greninja ex Estágio 2): o montador agrupa por nome e
  // trataria o grupo pelo primeiro estágio, podendo emitir a arte
  // Estágio 2 sem a linha. Fica só um estágio por nome: o maior
  // cuja linha ele tem, senão o menor (Básico jogável sozinho).
  const estagioDe = (card) => {
    const e = String(card?.stage || '').replace(/\s+/g, '');
    return { Basic: 0, Stage1: 1, Stage2: 2, BREAK: 2 }[e] ?? 0;
  };
  const porNome = new Map();
  for (const id of Object.keys(colecaoElemento)) {
    const card = cardsById[id];
    if (card?.category !== 'Pokemon') continue;
    if (!porNome.has(card.name)) porNome.set(card.name, []);
    porNome.get(card.name).push(id);
  }
  const nomesPossuidos = new Set(Object.keys(colecaoFormato)
    .map((id) => cardsById[id]?.name).filter(Boolean));
  for (const ids of porNome.values()) {
    const estagios = [...new Set(ids.map((id) => estagioDe(cardsById[id])))];
    if (estagios.length < 2) continue;
    const maior = Math.max(...estagios);
    const linhaDoMaior = ids.some((id) =>
      estagioDe(cardsById[id]) === maior
      && (!cardsById[id].evolveFrom
        || nomesPossuidos.has(cardsById[id].evolveFrom)));
    const manter = linhaDoMaior ? maior : Math.min(...estagios);
    for (const id of ids) {
      if (estagioDe(cardsById[id]) !== manter) {
        delete colecaoElemento[id];
      }
    }
  }
  const generico = montarDeckRival({
    inventario: colecaoElemento,
    tipo: tiposEnergia[0],
    cardsById,
    efeitos,
    tiposEnergia,
    bonusCarta: bonusElemento(escolhidos, tiposEnergia),
    repartirEnergiasBasicas: repartirEnergiasAuto(tiposEnergia, cardsById),
  });
  let melhor = {
    cartas: generico.cartas,
    total: generico.total,
    validacao: generico.validacao,
    origem: 'generico',
    arquetipo: null,
    fidelidade: null, posse: null, substituicoes: [],
    listaId: null,
    forca: avaliarDeck(generico.cartas, { cardsById, efeitos }).pontos,
  };
  const listas = (listasCompetitivas || []).filter((lista) =>
    listaCompetitivaServeAutoDeck(lista, escolhidos,
      { cardsById, tiposEnergia }));
  if (listas.length) {
    const candidato = montarDeckCompetitivoRival({
      inventario: colecaoFormato,
      tipo: tiposEnergia[0],
      cardsById,
      efeitos,
      listasCompetitivas: listas,
    });
    if (candidato
      && candidato.fidelidade >= FIDELIDADE_MINIMA_COMPETITIVO_RIVAL) {
      // Substituto do molde não pode trocar o elemento: a maioria
      // dos Pokémon continua dos tipos escolhidos/Incolor.
      const serve = cartasNoFormato(candidato.cartas, cardsById,
        formatoPedido)
        && listaCompetitivaServeAutoDeck(
        { cartas: candidato.cartas }, escolhidos,
        { cardsById, tiposEnergia })
        // Cada elemento escolhido aparece de verdade no molde:
        // Água+Escuridão não vira só Escuridão porque a lista do
        // Zoroark avaliou melhor que a do Greninja.
        && escolhidos.every((tipo) => candidato.cartas.some((e) => {
          const card = cardsById[e.id];
          return card?.category === 'Pokemon'
            && (card.types || []).some(
              (t) => canonicalEnergyType(t) === tipo);
        }))
        // Linha evolutiva completa também no molde (mesmo nome
        // com estágios diferentes não pode emitir evolução órfã).
        && candidato.cartas.every((e) => {
          const ancestral = cardsById[e.id]?.evolveFrom;
          if (!ancestral) return true;
          const copiasAncestral = candidato.cartas
            .filter((x) => cardsById[x.id]?.name === ancestral)
            .reduce((s, x) => s + x.quantidade, 0);
          return copiasAncestral >= e.quantidade;
        });
      const forca = avaliarDeck(candidato.cartas,
        { cardsById, efeitos }).pontos
        - Math.round(420 * Math.pow(1 - candidato.fidelidade, 1.5));
      // Molde real com fidelidade alta é o deck melhor de verdade
      // (consistência de Treinador não aparece na força bruta, que
      // premia empilhar ex/Mega): com >= 0,75 da lista na mão, o
      // competitivo vence o genérico mesmo avaliando um pouco
      // abaixo — mas só com força mínima (d2): a força já
      // descontada a infidelidade precisa ser >= 70% da do
      // genérico, senão molde fraco/stall fiel à lista perde p/ o
      // genérico forte. Abaixo da fidelidade alta (ou do piso de
      // força), só vence avaliando melhor que o genérico. Genérico
      // inválido continua sendo resgatado pelo molde válido.
      const fidelidadeAltaComForcaMinima =
        candidato.fidelidade >= FIDELIDADE_ALTA_MOLDE_AUTO_DECK
        && forca >= FORCA_MINIMA_RELATIVA_MOLDE_AUTO_DECK * melhor.forca;
      if (serve && candidato.validacao?.valido
        && (!melhor.validacao?.valido
          || fidelidadeAltaComForcaMinima
          || forca > melhor.forca)) {
        melhor = {
          cartas: candidato.cartas,
          total: candidato.total,
          validacao: candidato.validacao,
          origem: 'competitivo',
          arquetipo: candidato.arquetipo || null,
          fidelidade: candidato.fidelidade ?? null,
          posse: candidato.posse || null,
          substituicoes: candidato.substituicoes || [],
          listaId: candidato.listaId || null,
          forca,
        };
      }
    }
  }
  // Sem nenhum Pokémon do elemento escolhido no resultado (não
  // tem, ou o que tem não ataca com as Energias possíveis, ex.:
  // Fada sem Energia Básica de Fada no jogo), o auto-deck nasce
  // inválido e vazio — nunca um deck válido de outro elemento
  // disfarçado. Atualizar depois de conseguir cartas resolve.
  const temDoElemento = melhor.cartas.some((e) => {
    const card = cardsById[e.id];
    return card?.category === 'Pokemon'
      && (card.types || []).some(
        (t) => escolhidos.includes(canonicalEnergyType(t)));
  });
  if (!temDoElemento
    || !cartasNoFormato(melhor.cartas, cardsById, formatoPedido)) {
    return {
      cartas: [], total: 0, tipos: escolhidos,
      formato: formatoPedido, formatoEfetivo: formatoPedido,
      tiposEnergia,
      validacao: validateDeck([], { cardsById }),
      origem: 'generico', arquetipo: null, forca: 0,
      fidelidade: null, posse: null, substituicoes: [], listaId: null,
    };
  }
  const selo = deckBadge(melhor.cartas, cardsById).selo;
  return {
    ...melhor, tipos: escolhidos, formato: formatoPedido,
    formatoEfetivo: selo === 'expandido' ? 'expandido' : 'padrao',
    tiposEnergia,
  };
}

// Mínimo de Básicos utilizáveis do elemento p/ ele ser OFERECIDO
// no pop-up (d3, 2026-12-28): com 1-5 Básicos o deck até fechava
// válido (Energia Básica completando os 60), mas era mulligan e
// Ativo único — elemento assim nem aparece. Montar direto
// (montarAutoDeck) continua como antes; a trava é só da oferta.
export const MIN_BASICOS_AUTO_DECK = 6;

// Básicos utilizáveis do elemento na coleção, no formato: cópias
// (teto de 4 por nome) de Pokémon Básico do tipo, legal no
// formato, fora da lista oculta da IA, que funciona com as
// Energias do elemento (ataca ou apoia pela habilidade) ou é
// ancestral de evolução que ele tem no formato (Básico de
// passagem da linha conta, mesmo sem atacar sozinho).
export function basicosUtilizaveisAutoDeck(tipo, {
  colecao = {}, formato = 'padrao', cardsById = {},
} = {}) {
  const [elemento] = normalizarTiposAutoDeck([tipo]);
  if (!elemento || !cardsById) return 0;
  const formatoPedido = normalizarFormatoAutoDeck(formato);
  const colecaoFormato = colecaoNoFormato(colecao, cardsById,
    formatoPedido);
  const tiposEnergia = tiposEnergiaAutoDeck([elemento],
    { colecao: colecaoFormato, cardsById });
  const nomesAncestrais = new Set();
  for (const id of Object.keys(colecaoFormato)) {
    const card = cardsById[id];
    if (card?.category === 'Pokemon' && card.evolveFrom
      && collectionCount(colecaoFormato, id)) {
      nomesAncestrais.add(card.evolveFrom);
    }
  }
  const porNome = new Map();
  for (const id of Object.keys(colecaoFormato)) {
    const card = cardsById[id];
    const qtd = collectionCount(colecaoFormato, id);
    if (!card || !qtd || cartaProibidaIA(id)) continue;
    if (card.category !== 'Pokemon') continue;
    const estagio = String(card.stage || '').replace(/\s+/g, '');
    if (estagio !== 'Basic') continue;
    const tiposCarta = (card.types || [])
      .map((t) => canonicalEnergyType(t)).filter(Boolean);
    if (!tiposCarta.includes(elemento)) continue;
    if (!pokemonUtilizavelNoDeck(card, tiposEnergia)
      && !nomesAncestrais.has(card.name)) continue;
    porNome.set(card.name,
      Math.min(4, (porNome.get(card.name) || 0) + qtd));
  }
  return [...porNome.values()].reduce((s, q) => s + q, 0);
}

// Elementos que o pop-up pode oferecer: só os com pelo menos
// MIN_BASICOS_AUTO_DECK Básicos utilizáveis (d3) E que fecham deck
// válido de verdade com a coleção atual no formato escolhido
// (linha evolutiva, atacante pagável e montagem inteira julgados
// pela própria montagem, um elemento por vez). Sem carta do
// elemento, ou só evolução sem Básico, ou atacante sem Energia
// pagável, o elemento nem aparece.
export function tiposAutoDeckDisponiveis(opcoes = {}) {
  // Atalho: se o genérico já fecha deck válido, o elemento está
  // disponível sem varrer a biblioteca competitiva inteira (era o
  // custo do modal). Só elemento que o genérico não fecha tenta o
  // molde competitivo como resgate.
  return TIPOS_AUTO_DECK.filter((tipo) =>
    basicosUtilizaveisAutoDeck(tipo, opcoes) >= MIN_BASICOS_AUTO_DECK
    && (montarAutoDeck({ ...opcoes, tipos: [tipo], listasCompetitivas: [] })
      .validacao?.valido
    || montarAutoDeck({ ...opcoes, tipos: [tipo] })
      .validacao?.valido));
}

// Deck novo a partir da montagem: nome e capa pelo principal
// (quem chama traduz os tipos p/ o nome; sem nome informado, fica
// o nome do principal ou 'Auto-deck'). Campo autoDeck guarda os
// elementos p/ o Atualizar remontar igual.
export function deckAutoMontado(montagem, {
  id = null, nome = '', cardsById = {},
} = {}) {
  const cartas = (montagem?.cartas || [])
    .map((e) => ({ id: e.id, quantidade: e.quantidade }));
  const capa = capaPrincipalCopiada(cartas, cardsById,
    { arquetipo: montagem?.arquetipo || '' })
    || capaDoDeck({ cartas });
  const principal = capa ? cardsById[capa]?.name : null;
  return {
    id,
    nome: nome || principal || 'Auto-deck',
    cartas,
    capa,
    autoDeck: {
      tipos: normalizarTiposAutoDeck(montagem?.tipos),
      formato: normalizarFormatoAutoDeck(montagem?.formato),
      // Recomendado (beta): Atualizar recalcula a recomendação
      // com a coleção do momento, em vez de remontar só os tipos
      // dominantes gravados. Campo aditivo; sem ele, auto-deck
      // de elementos de sempre.
      ...(montagem?.recomendado ? { recomendado: true } : {}),
    },
  };
}

// Atualizar: remonta com a coleção atual e os elementos
// confirmados no pop-up (opcoes.tipos; sem eles, os atuais do
// deck), mantendo o id. O nome acompanha a combinação nova em
// quem chama. Devolve deck novo, sem mutar o antigo — cancelar o
// pop-up nem chega aqui, então o deck atual fica intacto.
export function ehAutoDeckRecomendado(deck) {
  return ehAutoDeck(deck) && deck.autoDeck.recomendado === true;
}

export function atualizarAutoDeck(deck, opcoes = {}) {
  // tipos: [] explícito é "nenhum" (montagem vazia/inválida), não
  // "usa os atuais" — só a ausência do campo herda os do deck.
  // recomendado explícito manda; sem ele e sem tipos, um
  // auto-deck Recomendado continua Recomendado ao atualizar.
  const recomendado = opcoes.recomendado === true
    || (opcoes.recomendado === undefined
      && !Array.isArray(opcoes.tipos)
      && deck?.autoDeck?.recomendado === true);
  const tipos = normalizarTiposAutoDeck(
    Array.isArray(opcoes.tipos) ? opcoes.tipos : deck?.autoDeck?.tipos);
  const formato = opcoes.formato
    ? normalizarFormatoAutoDeck(opcoes.formato)
    : formatoAutoDeck(deck, opcoes.cardsById || {});
  const montagem = recomendado
    ? montarRecomendado({ ...opcoes, formato })
    : montarAutoDeck({ ...opcoes, tipos, formato });
  const novo = deckAutoMontado(montagem, {
    id: deck?.id || null,
    nome: deck?.nome || '',
    cardsById: opcoes.cardsById || {},
  });
  return { deck: novo, montagem };
}

// Mesma montagem, deck EDITÁVEL normal (Novo deck com elementos
// e botão Auto-deck dentro do editor): sem campo autoDeck, capa
// pelo principal, Energias auto desligadas (a lista gerada já vem
// fechada; ele edita a partir dela).
export function deckEditavelAutoMontado(montagem, {
  id = null, nome = '', cardsById = {},
} = {}) {
  const deck = deckAutoMontado(montagem, { id, nome, cardsById });
  delete deck.autoDeck;
  deck.energiasAuto = [];
  deck.ordemEnergiasBasicas = deck.cartas.map((e) => e.id)
    .filter((idCarta) => /^mee-00[1-8]$/.test(idCarta));
  return deck;
}

// Gerar dentro do editor: substitui a lista atual mantendo id e
// nome do deck e continua editável (sem autoDeck). Capa antiga só
// fica se a carta continuar na lista nova; senão capa pelo
// principal da montagem. Não muta o deck recebido — cancelar o
// pop-up nem chega aqui.
export function aplicarAutoDeckEditor(deck, montagem, cardsById = {}) {
  const novo = deckEditavelAutoMontado(montagem, {
    id: deck?.id ?? null, nome: deck?.nome || '', cardsById,
  });
  if (deck?.capa && novo.cartas.some((e) => e.id === deck.capa)) {
    novo.capa = deck.capa;
  }
  return novo;
}

// Duplicar um auto-deck gera cópia EDITÁVEL normal: mesmo conteúdo
// e capa, sem o campo autoDeck.
export function duplicarAutoDeck(deck, novoId) {
  const copia = JSON.parse(JSON.stringify(deck || {}));
  copia.id = novoId;
  copia.nome = `${deck?.nome || 'Auto-deck'} (2)`;
  delete copia.autoDeck;
  return copia;
}

// ---------- Recomendado (beta) ----------
// Além de escolher elementos: o jogo recomenda o melhor deck que
// dá p/ montar com a coleção dele no formato escolhido. Concorrem:
// - um auto-deck por elemento disponível (tipo mais forte que ele
//   possui, já com o molde competitivo daquele elemento quando
//   ele tem boa parte da lista — montarAutoDeck de sempre);
// - o molde competitivo mais próximo que ele possui entre TODAS
//   as listas (fidelidade/posse), com substituições viáveis da
//   coleção p/ o que falta — esse candidato também resgata quem
//   tem quase um deck competitivo mas nenhum elemento com
//   Básicos suficientes p/ ser oferecido.
// Só entra candidato válido de 60 cartas, legal no formato, só
// com carta da coleção + Energia Básica grátis e linha evolutiva
// completa. Pontuação: força avaliada (competitivo já com o
// desconto de infidelidade de sempre) + bônus de fidelidade
// (180 x fidelidade^2: lista inteira +180, 75% +101, 50% +45) —
// a consistência da lista real não aparece na força bruta, que
// premia empilhar ex/Mega (mesma razão da regra d2). Empate:
// maior fidelidade, maior força, ordem dos elementos/arquétipo.
// Sem candidato válido, devolve montagem vazia/inválida (a tela
// avisa e não cria deck) em vez de inventar carta.
export const BONUS_FIDELIDADE_RECOMENDADO = 180;

export function pontuacaoRecomendado({ forca = 0, fidelidade = null } = {}) {
  const f = Number.isFinite(fidelidade) ? fidelidade : 0;
  return Math.round((forca + BONUS_FIDELIDADE_RECOMENDADO * f * f) * 10) / 10;
}

// Tipos dominantes de um deck (p/ nome e p/ gravar no autoDeck):
// Pokémon por cópias, sem Incolor (apoio); o segundo tipo só
// entra se tiver pelo menos 25% das cópias de Pokémon. Deck só
// Incolor devolve ['Colorless'].
export function tiposDominantesDeck(cartas, cardsById = {}) {
  const copias = new Map();
  let pokemon = 0;
  for (const e of cartas || []) {
    const card = cardsById[e.id];
    if (card?.category !== 'Pokemon') continue;
    pokemon += e.quantidade;
    for (const t of (card.types || [])
      .map((x) => canonicalEnergyType(x)).filter(Boolean)) {
      if (t === 'Colorless') continue;
      copias.set(t, (copias.get(t) || 0) + e.quantidade);
    }
  }
  const ordenados = [...copias.entries()]
    .sort((a, b) => b[1] - a[1]
      || TIPOS_AUTO_DECK.indexOf(a[0]) - TIPOS_AUTO_DECK.indexOf(b[0]));
  if (!ordenados.length) return pokemon ? ['Colorless'] : [];
  const tipos = [ordenados[0][0]];
  if (ordenados[1] && pokemon
    && ordenados[1][1] / pokemon >= 0.25) tipos.push(ordenados[1][0]);
  return tipos;
}

function linhaEvolutivaCompleta(cartas, cardsById) {
  return (cartas || []).every((e) => {
    const ancestral = cardsById[e.id]?.evolveFrom;
    if (!ancestral) return true;
    const copias = (cartas || [])
      .filter((x) => cardsById[x.id]?.name === ancestral)
      .reduce((soma, x) => soma + x.quantidade, 0);
    return copias >= e.quantidade;
  });
}

const cacheRecomendado = new WeakMap();
export function montarRecomendado(opcoes = {}) {
  const {
    colecao = {}, formato = 'padrao', cardsById = null,
    efeitos = null, listasCompetitivas = [],
  } = opcoes;
  if (!cardsById || typeof cardsById !== 'object') {
    return montarRecomendadoSemCache(opcoes);
  }
  let porEfeitos = cacheRecomendado.get(cardsById);
  if (!porEfeitos) {
    porEfeitos = new WeakMap();
    cacheRecomendado.set(cardsById, porEfeitos);
  }
  const chaveEfeitos = efeitos && typeof efeitos === 'object'
    ? efeitos : SEM_EFEITOS_AUTO;
  let porListas = porEfeitos.get(chaveEfeitos);
  if (!porListas) {
    porListas = new WeakMap();
    porEfeitos.set(chaveEfeitos, porListas);
  }
  const chaveListas = Array.isArray(listasCompetitivas)
    && listasCompetitivas.length ? listasCompetitivas : SEM_LISTAS_AUTO;
  let porAssinatura = porListas.get(chaveListas);
  if (!porAssinatura) {
    porAssinatura = new Map();
    porListas.set(chaveListas, porAssinatura);
  }
  const assinatura = [
    normalizarFormatoAutoDeck(formato),
    Object.keys(colecao || {}).sort()
      .map((id) => `${id}:${collectionCount(colecao, id)}`).join(','),
  ].join('#');
  const pronto = porAssinatura.get(assinatura);
  if (pronto) return structuredClone(pronto);
  const montagem = montarRecomendadoSemCache(opcoes);
  if (porAssinatura.size > 16) porAssinatura.clear();
  porAssinatura.set(assinatura, structuredClone(montagem));
  return montagem;
}

function montarRecomendadoSemCache({
  colecao = {}, formato = 'padrao', cardsById = null,
  efeitos = null, listasCompetitivas = [],
} = {}) {
  const formatoPedido = normalizarFormatoAutoDeck(formato);
  const vazio = {
    cartas: [], total: 0, tipos: [], formato: formatoPedido,
    formatoEfetivo: formatoPedido, tiposEnergia: [],
    validacao: validateDeck([], { cardsById: cardsById || {} }),
    origem: 'generico', arquetipo: null, forca: 0,
    fidelidade: null, posse: null, substituicoes: [], listaId: null,
    recomendado: true, pontuacao: 0, alternativas: [],
  };
  if (!cardsById || !Object.keys(cardsById).length) return vazio;
  const candidatos = [];
  const registrar = (montagem, via) => {
    if (!montagem?.validacao?.valido || montagem.total !== 60) return;
    if (!cartasNoFormato(montagem.cartas, cardsById, formatoPedido)) return;
    if (!linhaEvolutivaCompleta(montagem.cartas, cardsById)) return;
    candidatos.push({
      ...montagem, via,
      pontuacao: pontuacaoRecomendado(montagem),
    });
  };
  // Um por elemento disponível (mesma trava de oferta do pop-up:
  // Básicos utilizáveis suficientes e deck válido de verdade).
  for (const tipo of tiposAutoDeckDisponiveis({
    colecao, formato: formatoPedido, cardsById, efeitos,
    listasCompetitivas,
  })) {
    registrar(montarAutoDeck({
      colecao, tipos: [tipo], formato: formatoPedido, cardsById,
      efeitos, listasCompetitivas,
    }), 'tipo');
  }
  // Molde competitivo mais próximo entre todas as listas legais
  // no formato, substituições só da coleção dele no formato.
  const colecaoFormato = colecaoNoFormato(colecao, cardsById,
    formatoPedido);
  const listas = (listasCompetitivas || []).filter((lista) =>
    lista?.cartas?.length
    && cartasNoFormato(lista.cartas, cardsById, formatoPedido));
  if (listas.length) {
    const candidato = montarDeckCompetitivoRival({
      inventario: colecaoFormato, tipo: null, cardsById, efeitos,
      listasCompetitivas: listas,
    });
    if (candidato
      && candidato.fidelidade >= FIDELIDADE_MINIMA_COMPETITIVO_RIVAL) {
      const bonusColocacao = candidato.colocacao
        ? Math.max(0, 4 * (17 - Math.min(16, candidato.colocacao)) / 16)
        : 0;
      const forca = avaliarDeck(candidato.cartas,
        { cardsById, efeitos }).pontos
        - Math.round(420 * Math.pow(1 - candidato.fidelidade, 1.5))
        + bonusColocacao;
      registrar({
        cartas: candidato.cartas, total: candidato.total,
        validacao: candidato.validacao, origem: 'competitivo',
        arquetipo: candidato.arquetipo || null,
        fidelidade: candidato.fidelidade, posse: candidato.posse,
        substituicoes: candidato.substituicoes || [],
        listaId: candidato.listaId || null,
        tipos: tiposDominantesDeck(candidato.cartas, cardsById),
        tiposEnergia: candidato.tiposEnergia || [],
        formato: formatoPedido, forca,
      }, 'competitivo');
    }
  }
  if (!candidatos.length) return vazio;
  // Mesmo deck vindo por dois caminhos (elemento e molde direto)
  // conta uma vez, pelo caminho de maior pontuação.
  const porAssinaturaDeck = new Map();
  for (const c of candidatos) {
    const chave = [...c.cartas]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((e) => `${e.id}:${e.quantidade}`).join(',');
    const atual = porAssinaturaDeck.get(chave);
    if (!atual || c.pontuacao > atual.pontuacao) {
      porAssinaturaDeck.set(chave, c);
    }
  }
  const ordenados = [...porAssinaturaDeck.values()].sort((a, b) =>
    b.pontuacao - a.pontuacao
    || (b.fidelidade || 0) - (a.fidelidade || 0)
    || b.forca - a.forca
    || String(a.arquetipo || a.tipos?.[0] || '')
      .localeCompare(String(b.arquetipo || b.tipos?.[0] || '')));
  const melhor = ordenados[0];
  const selo = deckBadge(melhor.cartas, cardsById).selo;
  return {
    ...melhor,
    tipos: normalizarTiposAutoDeck(melhor.tipos).length
      ? normalizarTiposAutoDeck(melhor.tipos)
      : tiposDominantesDeck(melhor.cartas, cardsById),
    formato: formatoPedido,
    formatoEfetivo: selo === 'expandido' ? 'expandido' : 'padrao',
    recomendado: true,
    alternativas: ordenados.slice(0, 5).map((c) => ({
      via: c.via, origem: c.origem, tipos: c.tipos,
      arquetipo: c.arquetipo, forca: Math.round(c.forca),
      fidelidade: c.fidelidade,
      possePercentual: c.posse?.percentual ?? null,
      pontuacao: c.pontuacao,
    })),
  };
}
