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

// Filtro de formato das telas estilo catálogo: só 'padrao' e
// 'expandido'; valor inválido/ausente cai no padrão da tela.
export function normalizarFiltroFormato(filtro, padrao = 'padrao') {
  if (filtro === 'padrao' || filtro === 'expandido') return filtro;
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

  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || typeof e.id !== 'string') {
      problems.push('Entrada inválida no deck');
      tudoPadrao = false;
      tudoExpandido = false;
      continue;
    }
    const quantidade = Number.isFinite(Number(e.quantidade))
      ? Math.max(0, Math.floor(Number(e.quantidade))) : 0;
    total += quantidade;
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
      porNome.set(card.name, (porNome.get(card.name) || 0) + quantidade);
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
// 'padrao' | 'expandido'. Tipos canônicos (catálogo EN), ordenados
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
