// Loja de cartas avulsas + desejadas (v0.13, ideias do Guinsilva
// com as sugestões aprovadas). Núcleo puro e testável: a tela fica
// no main.js e NENHUMA destas regras é escrita na tela do jogador
// (lá só aparecem as cartas e os preços).
//
// Vitrine: 6 espaços na tela de pacotes. Cada carta compra 1 vez
// por sorteio; o espaço comprado fica vazio até a troca. A vitrine
// troca a cada partida DISPUTADA (vitória, derrota, desistência
// depois de a partida andar, IA vs IA assistida até o fim) e
// persiste no save entre sessões; a primeira vitrine só sorteia ao
// abrir a loja. Carta já no máximo de cópias utilizável (ACE SPEC
// 1, normal 4) nunca entra no sorteio. Prioridade mensurável:
// desejada (manual ou automática de deck incompleto) e carta de
// deck competitivo pesam mais no sorteio (pesos abaixo).
// O rival ganha a mesma carta comprada, sem pagar: entra no
// inventário dele (acima de 4 vira excedente, como nos pacotes).
//
// Desejadas: marca manual (coração, persistida no save) +
// automática (o que falta num deck incompleto dele, cartasDesejadas
// de decks.js). Desmarcar o coração apaga só a marca manual — a
// automática continua enquanto faltar carta no deck, e a manual
// nunca é apagada pela automática. Favorito/protegida é outra
// marca (cadeado, campo favorito da coleção): impede vender/
// trocar sem querer e não se mistura com desejada.
import {
  rarityKey, collectionCount, addToCollection, rivalReceivePack,
  limiteCopiasDeck, normalizeCollection,
} from './packs.js';
import {
  isBasicEnergyEntry, cartasDesejadas, copiesUsedInDecks,
} from './decks.js';

export const VITRINE_TAMANHO = 6;

// Preço da avulsa por raridade (tabela aprovada). Promo e ACE SPEC
// pagam pela raridade equivalente (rarityKey: promo/clássica =
// rara 400; ACE SPEC = Ultra 1500), como na venda/troca.
export const PRECOS_AVULSAS = {
  common: 100,
  uncommon: 200,
  rare: 400,
  doubleRare: 800,
  ultraRare: 1500,
  illustrationRare: 1800,
  specialIllustrationRare: 3500,
  megaHyperRare: 6000,
};
export function precoAvulsa(card) {
  return PRECOS_AVULSAS[rarityKey(card)] ?? PRECOS_AVULSAS.common;
}

// Pesos do sorteio da vitrine (prioridade aprovada, sem texto na
// tela): base 1; carta que aparece em lista competitiva pesa
// PESO_COMPETITIVA; desejada pesa PESO_DESEJADA; os dois juntos
// multiplicam. Simulação em tests/v013.test.mjs mede a fatia de
// competitivas/desejadas na vitrine contra a fatia no catálogo.
export const PESO_COMPETITIVA = 6;
export const PESO_DESEJADA = 25;

// Já tem a quantidade máxima utilizável da carta (4, ACE SPEC 1)?
// Energia Básica é grátis/ilimitada: também não faz sentido desejar.
export function temMaximoUtilizavel(colecao, id, cardsById = null) {
  if (isBasicEnergyEntry(id, cardsById?.[id])) return true;
  return collectionCount(normalizeCollection(colecao), id) >=
    limiteCopiasDeck(cardsById?.[id]);
}

// Protege de uma vez todas as cartas NÃO-excedentes que ele tem
// (v0.13.2, item 7): carta sem sobra real (possuídas <=
// max(máximo utilizável, maior uso num deck)) ganha o cadeado.
// Carta COM excedente fica de fora de propósito — o cadeado é por
// carta e travaria também as cópias excedentes, que continuam
// vendáveis/trocáveis. Não muta a entrada.
// -> { colecao, protegidas: [id] } (só as recém-protegidas)
export function protegerNaoExcedentes(colecao, decks, cardsById = null) {
  const saida = normalizeCollection(colecao);
  const protegidas = [];
  for (const [id, entrada] of Object.entries(saida)) {
    if (entrada.favorito) continue;
    if (isBasicEnergyEntry(id, cardsById?.[id])) continue;
    const possuidas = collectionCount(saida, id);
    if (possuidas <= 0) continue;
    const guarda = Math.max(limiteCopiasDeck(cardsById?.[id]),
      copiesUsedInDecks(decks, id));
    if (possuidas > guarda) continue; // tem excedente: não trava
    entrada.favorito = true;
    protegidas.push(id);
  }
  return { colecao: saida, protegidas };
}

// ---------- Desejadas (manual + automática) ----------

// Normaliza a lista manual do save: só ids string, sem repetir.
export function normalizarDesejadasManuais(lista) {
  const saida = [];
  for (const id of Array.isArray(lista) ? lista : []) {
    if (typeof id === 'string' && id && !saida.includes(id)) {
      saida.push(id);
    }
  }
  return saida;
}

// Marca/desmarca o coração manual. Não toca na automática.
// -> nova lista manual
export function alternarDesejadaManual(manuais, id) {
  const lista = normalizarDesejadasManuais(manuais);
  if (typeof id !== 'string' || !id) return lista;
  return lista.includes(id)
    ? lista.filter((x) => x !== id)
    : [...lista, id];
}

// Conjunto completo de desejadas da carreira: manuais ∪ faltantes
// dos decks incompletos dele (automáticas).
// -> { manuais: Set, automaticas: Map id->faltam, todas: Set }
export function desejadasDaCarreira(dados, { cardsById = {} } = {}) {
  const manuais = new Set(
    normalizarDesejadasManuais(dados?.desejadasManuais));
  const automaticas = cartasDesejadas(dados?.decksCarreira || [],
    { cardsById, colecao: dados?.colecao || null });
  return {
    manuais,
    automaticas,
    todas: new Set([...manuais, ...automaticas.keys()]),
  };
}

// ---------- Vitrine ----------

// Vitrine guardada no save: null = nunca sorteada (primeira
// abertura da loja sorteia); senão array de 6 espaços, cada um id
// ou null (comprado/vazio até a troca). Valor estranho vira null.
export function normalizarVitrine(vitrine) {
  if (!Array.isArray(vitrine)) return null;
  // Distintas como no sorteio: repetida em save importado/editado
  // viraria compra repetida da mesma carta; fica só a primeira.
  const vistas = new Set();
  const espacos = vitrine.slice(0, VITRINE_TAMANHO).map((id) => {
    if (typeof id !== 'string' || !id || vistas.has(id)) return null;
    vistas.add(id);
    return id;
  });
  while (espacos.length < VITRINE_TAMANHO) espacos.push(null);
  return espacos;
}

// Carta pode entrar na vitrine? Fora Energia Básica (grátis) e
// carta já no máximo utilizável (ACE SPEC 1, normal 4).
export function elegivelVitrine(id, { cardsById = {}, colecao = null } = {}) {
  const card = cardsById[id];
  if (!card || isBasicEnergyEntry(id, card)) return false;
  return collectionCount(colecao, id) < limiteCopiasDeck(card);
}

// Ids que aparecem em alguma lista competitiva da biblioteca.
export function idsCompetitivos(listas) {
  const ids = new Set();
  for (const lista of listas || []) {
    for (const e of lista?.cartas || []) {
      if (e?.id) ids.add(e.id);
    }
  }
  return ids;
}

export function pesoVitrine(id, { competitivas = null, desejadas = null } = {}) {
  let peso = 1;
  if (competitivas?.has(id)) peso *= PESO_COMPETITIVA;
  if (desejadas?.has(id)) peso *= PESO_DESEJADA;
  return peso;
}

// Sorteia uma vitrine nova: 6 cartas distintas (sem repetir na
// mesma vitrine; pode reaparecer em sorteio futuro), ponderadas
// pela prioridade. Pool elegível menor que 6 completa com vazio.
// -> [id|null × 6]
export function sortearVitrine({ cardsById = {}, colecao = null,
  listasCompetitivas = [], desejadas = null, rng = Math.random } = {}) {
  const competitivas = idsCompetitivos(listasCompetitivas);
  const pool = Object.keys(cardsById)
    .filter((id) => elegivelVitrine(id, { cardsById, colecao }))
    .map((id) => ({ id, peso: pesoVitrine(id, { competitivas, desejadas }) }));
  const vitrine = [];
  while (vitrine.length < VITRINE_TAMANHO && pool.length) {
    const total = pool.reduce((soma, p) => soma + p.peso, 0);
    let rolagem = rng() * total;
    let indice = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      rolagem -= pool[i].peso;
      if (rolagem < 0) { indice = i; break; }
    }
    vitrine.push(pool[indice].id);
    pool.splice(indice, 1);
  }
  while (vitrine.length < VITRINE_TAMANHO) vitrine.push(null);
  return vitrine;
}

function contextoSorteio(dados, { cardsById, listasCompetitivas, rng }) {
  return {
    cardsById,
    colecao: dados?.colecao || null,
    listasCompetitivas,
    desejadas: desejadasDaCarreira(dados, { cardsById }).todas,
    rng,
  };
}

// Primeira abertura da loja: se a vitrine nunca foi sorteada,
// sorteia e guarda no save (quem chama persiste). Vitrine já
// existente fica como está — abrir/fechar a loja não troca.
// -> { vitrine, sorteou }
export function garantirVitrine(dados, opcoes = {}) {
  const atual = normalizarVitrine(dados?.vitrineAvulsas);
  if (atual) {
    dados.vitrineAvulsas = atual;
    return { vitrine: atual, sorteou: false };
  }
  const vitrine = sortearVitrine(contextoSorteio(dados, opcoes));
  dados.vitrineAvulsas = vitrine;
  return { vitrine, sorteou: true };
}

// Troca a vitrine inteira (partida disputada). Se ela nunca foi
// sorteada, continua sem sortear: a primeira vitrine nasce ao
// abrir a loja, já refletindo a coleção daquele momento.
// -> { vitrine, trocou }
export function trocarVitrine(dados, opcoes = {}) {
  if (!normalizarVitrine(dados?.vitrineAvulsas)) {
    return { vitrine: null, trocou: false };
  }
  const vitrine = sortearVitrine(contextoSorteio(dados, opcoes));
  dados.vitrineAvulsas = vitrine;
  return { vitrine, trocou: true };
}

// Compra 1 carta da vitrine: debita o preço, entra na coleção
// (variante normal), o espaço fica vazio e o rival ganha a mesma
// carta sem pagar (inventário; acima de 4, excedente trocável).
// Sem moedas, espaço vazio ou carta já no máximo: nada muda.
// -> { ok, motivo?, id?, preco? }
export function comprarAvulsa(dados, indice, { cardsById = {} } = {}) {
  const vitrine = normalizarVitrine(dados?.vitrineAvulsas);
  const id = vitrine?.[indice] || null;
  if (!id) return { ok: false, motivo: 'espacoVazio' };
  const card = cardsById[id];
  if (!card) return { ok: false, motivo: 'cartaDesconhecida' };
  if (!elegivelVitrine(id, { cardsById, colecao: dados.colecao })) {
    return { ok: false, motivo: 'maximoCopias' };
  }
  const preco = precoAvulsa(card);
  const c = dados.carreira;
  // NaN/Infinity não são saldo: NaN < preco é falso e comprava de
  // graça (e o saldo NaN gravava null no JSON, apagando as moedas).
  if (!c || typeof c !== 'object' || !Number.isFinite(c.moedas) ||
      c.moedas < preco) {
    return { ok: false, motivo: 'semMoedas', preco };
  }
  c.moedas -= preco;
  dados.colecao = addToCollection(dados.colecao,
    [{ id, variante: 'normal', quantidade: 1 }]).colecao;
  vitrine[indice] = null;
  dados.vitrineAvulsas = vitrine;
  if (c.rival) {
    const recebido = rivalReceivePack(c.rival,
      [{ id, variante: 'normal', quantidade: 1 }]);
    c.rival = {
      ...c.rival,
      inventario: normalizeCollection(recebido.inventario),
      excedentes: normalizeCollection(recebido.excedentes),
    };
  }
  return { ok: true, id, preco };
}

// A partida conta p/ trocar a vitrine? Só partida DISPUTADA:
// terminou (fase 'fim') e andou de verdade — contagemTurnos >= 2
// (o segundo jogador já começou o turno dele). Desistência na
// preparação ou ainda no primeiro turno é imediata e não troca;
// abrir e fechar sem terminar também não (fase nunca chega a
// 'fim'). Vale ganhando, perdendo, desistindo depois disso e no
// IA vs IA assistido até o fim (mesmo state do motor).
export function partidaDisputada(state) {
  return Boolean(state) && state.fase === 'fim' &&
    (state.contagemTurnos || 0) >= 2;
}
