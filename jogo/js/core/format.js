// Legalidade de formato. A TCGdex não mantém legal.standard confiável,
// então o Padrão é calculado pela marca de regulamentação impressa na carta.
// Atualizar STANDARD_MARKS a cada rotação anual.
export const STANDARD_MARKS = ['H', 'I', 'J'];
export const FORMATS = { PADRAO: 'padrao', EXPANDIDO: 'expandido' };

export function isBasicEnergy(card) {
  return Boolean(card && (card.basicEnergy ||
    (card.category === 'Energy' && /basic/i.test(card.energyType || card.name || ''))));
}

// Retorna { padrao: bool, expandido: bool } para uma carta do catálogo.
export function cardFormats(card) {
  if (!card) return { padrao: false, expandido: false };
  if (card.personalizada) return { padrao: false, expandido: false };
  const expandido = card.legal ? card.legal.expanded !== false : true;
  const padrao =
    isBasicEnergy(card) ||
    (card.regulationMark && STANDARD_MARKS.includes(card.regulationMark));
  return { padrao: !!padrao, expandido: !!expandido };
}

// Filtro de formato das telas estilo catálogo (v0.11.7): só
// 'padrao' e 'expandido' — a opção 'todas' saiu porque o Expandido
// já mostra tudo que é legal nele (no catálogo atual, todas as
// cartas). Estado antigo 'todas' (filtros em memória de versão
// anterior ou chamada antiga) mapeia p/ 'expandido', que é o que
// 'todas' mostrava; valor inválido/ausente cai no padrão da tela
// (catálogo e construtor nascem em 'padrao').
export function normalizarFiltroFormato(filtro, padrao = 'padrao') {
  if (filtro === 'padrao' || filtro === 'expandido') return filtro;
  if (filtro === 'todas') return 'expandido';
  return padrao === 'expandido' ? 'expandido' : 'padrao';
}

export function matchesFormatFilter(card, filter) {
  if (!filter) return true; // sem filtro informado: não filtra
  const f = cardFormats(card);
  return normalizarFiltroFormato(filter) === 'padrao'
    ? f.padrao : f.expandido;
}

// entries: [{ id, quantidade }]; cardsById: { id: carta }
// Selo: 'padrao' | 'expandido' | 'personalizado' | 'invalido'
export function deckBadge(entries, cardsById) {
  const problems = [];
  const foraDoPadrao = [];
  let total = 0;
  let temPersonalizada = false;
  let tudoPadrao = true;
  let tudoExpandido = true;
  const porNome = new Map();

  for (const e of entries || []) {
    total += e.quantidade;
    const card = cardsById[e.id];
    if (!card) {
      if (String(e.id).startsWith('energia-basica-')) continue; // energia básica grátis
      problems.push(`Carta desconhecida: ${e.id}`);
      tudoPadrao = false;
      tudoExpandido = false;
      continue;
    }
    if (card.personalizada) temPersonalizada = true;
    const f = cardFormats(card);
    if (!f.padrao) {
      tudoPadrao = false;
      foraDoPadrao.push(e.id);
    }
    if (!f.expandido) tudoExpandido = false;
    if (!isBasicEnergy(card)) {
      porNome.set(card.name, (porNome.get(card.name) || 0) + e.quantidade);
    }
  }
  for (const [name, qtd] of porNome) {
    if (qtd > 4) problems.push(`Mais de 4 cópias de ${name} (${qtd})`);
  }
  if (total !== 60) problems.push(`Deck com ${total} cartas (precisa de 60)`);

  let selo;
  if (problems.length) selo = 'invalido';
  else if (temPersonalizada) selo = 'personalizado';
  else if (tudoPadrao) selo = 'padrao';
  else if (tudoExpandido) selo = 'expandido';
  else selo = 'invalido';

  return { selo, total, problems, foraDoPadrao };
}

export const BADGE_LABELS = {
  padrao: 'Válido no Padrão',
  expandido: 'Expandido',
  personalizado: 'Personalizado',
  invalido: 'Inválido',
};

// Tipos que existem de fato nas cartas de um formato (v0.11.3,
// item 10): filtro/seleção de tipo deriva daqui, nunca de lista
// fixa — Fada, por exemplo, só aparece no Expandido se houver carta
// Fada legal no Expandido (hoje: M Gardevoir EX da Coleção
// Clássica); no Padrão ela não existe e não é listada.
// cards: mapa id->carta ou lista de cartas; formato:
// 'padrao' | 'expandido' ('todas' antigo mapeia p/ 'expandido',
// v0.11.7). Tipos canônicos (catálogo EN), ordenados
// alfabeticamente como o filtro sempre mostrou.
export function tiposPresentes(cards, formato = 'expandido') {
  const lista = Array.isArray(cards) ? cards : Object.values(cards || {});
  const tipos = new Set();
  for (const card of lista) {
    if (!card || !matchesFormatFilter(card, formato)) continue;
    for (const tipo of card.types || []) if (tipo) tipos.add(tipo);
  }
  return [...tipos].sort();
}
