// Línguas ocidentais das cartas. O ID da carta nunca muda; só a apresentação.
export const LANGUAGES = [
  { code: 'pt-BR', label: 'Português (Brasil)', tcgdex: 'pt' },
  { code: 'en', label: 'English', tcgdex: 'en' },
  { code: 'es', label: 'Español', tcgdex: 'es' },
  { code: 'fr', label: 'Français', tcgdex: 'fr' },
  { code: 'de', label: 'Deutsch', tcgdex: 'de' },
  { code: 'it', label: 'Italiano', tcgdex: 'it' },
];
export const DEFAULT_LANGUAGE = 'pt-BR';

export function isSupportedLanguage(code) {
  return LANGUAGES.some((l) => l.code === code);
}

// Ordem de reserva: língua escolhida -> português -> inglês -> demais.
export function fallbackChain(lang) {
  const chain = [lang, 'pt-BR', 'en', ...LANGUAGES.map((l) => l.code)];
  return [...new Set(chain.filter(isSupportedLanguage))];
}

// catalogs: { 'pt-BR': { id: carta, ... }, en: {...}, ... }
export function pickLocalized(catalogs, cardId, lang) {
  for (const code of fallbackChain(lang)) {
    const card = catalogs[code] && catalogs[code][cardId];
    if (card) return { card, langUsed: code };
  }
  return null;
}
