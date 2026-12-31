// Limpeza e renderização segura de textos vindos da TCGdex.
// Os textos podem trazer HTML embutido (<p>, <em>, <span class="energy-symbol">).
// cleanCardText normaliza para uma forma interna segura:
//   - <span class="energy-symbol Fire">...</span> vira o token {Fire}
//   - <em>/<i> viram <em> (única tag preservada, sem atributos)
//   - qualquer outra tag é removida, entidades são decodificadas
// renderCardText escapa tudo e só então restaura <em> e os símbolos de Energia.
import { energyTextSymbolHtml } from './energy.js';

const ENTITIES = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
  '&#39;': "'", '&apos;': "'", '&nbsp;': ' ',
};

export function cleanCardText(input) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  text = text.replace(
    /<span[^>]*class="[^"]*energy-symbol\s+([A-Za-z]+)[^"]*"[^>]*>.*?<\/span>/gis,
    '{$1}',
  );
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p\s*>/gi, '\n');
  text = text.replace(/<\/?(?:em|i)(?:\s[^>]*)?>/gi, (tag) =>
    tag.startsWith('</') ? '\u0001/em\u0002' : '\u0001em\u0002');
  text = text.replace(/<[^>]*>/g, '');
  text = text.replace(/\u0001(\/?em)\u0002/g, '<$1>');
  text = text.replace(/&(?:amp|lt|gt|quot|apos|nbsp);|&#39;/g, (e) => ENTITIES[e] || e);
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n');
  return text.trim();
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// v0.7: menção a Energia no texto vira o ícone da Energia na cor do
// texto (branco no pop-up), sem fundo colorido — pedido do Guinsilva.
// A TCGdex mantém o nome do tipo em inglês no texto de todas as
// línguas ("Energia Fire Básica", "Energias Colorless", "Basic Fire
// Energy", "Basis-Fire-Energiekarte"); também tratamos o nome
// localizado quando ele aparece colado à palavra Energia/Energy.
// Só substitui em contexto de Energia: nome de Pokémon/ataque com
// palavra de tipo ("Ataque de Dragão", "Dragon Strike") não muda.
const ENERGY_TYPES_EN = [
  'Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting',
  'Darkness', 'Metal', 'Colorless', 'Dragon', 'Fairy',
];
// Nome localizado -> tipo canônico (só os que podem aparecer no texto).
const ENERGY_TYPES_LOCAL = {
  Planta: 'Grass', Grama: 'Grass', Fogo: 'Fire', 'Água': 'Water',
  'Elétrico': 'Lightning', 'Psíquico': 'Psychic', Lutador: 'Fighting',
  Sombrio: 'Darkness', 'Metálico': 'Metal', Incolor: 'Colorless',
  'Dragão': 'Dragon', Fada: 'Fairy',
  Fuego: 'Fire', Agua: 'Water', Rayo: 'Lightning', 'Psíquico': 'Psychic',
  Lucha: 'Fighting', Oscura: 'Darkness', 'Metálica': 'Metal',
  Incolora: 'Colorless', 'Dragón': 'Dragon', Hada: 'Fairy',
  Plante: 'Grass', Feu: 'Fire', Eau: 'Water', 'Électrique': 'Lightning',
  Psy: 'Psychic', Combat: 'Fighting', Obscurité: 'Darkness',
  'Métallique': 'Metal', Incolore: 'Colorless', Fée: 'Fairy',
  Pflanze: 'Grass', Feuer: 'Fire', Wasser: 'Water', Elektro: 'Lightning',
  Psycho: 'Psychic', Kampf: 'Fighting', Unlicht: 'Darkness',
  Metall: 'Metal', Farblos: 'Colorless', Drache: 'Dragon', Fee: 'Fairy',
  Erba: 'Grass', Fuoco: 'Fire', Acqua: 'Water', Lampo: 'Lightning',
  Psico: 'Psychic', Lotta: 'Fighting', Oscurità: 'Darkness',
  Metallo: 'Metal', Drago: 'Dragon',
};
const ENERGY_WORD = '(?:Energias?|Energ[ií]as?|[ÉE]nergies?|Energien?|Energy|Energiekarten?)';
const TYPE_ALT = [...ENERGY_TYPES_EN, ...Object.keys(ENERGY_TYPES_LOCAL)]
  .sort((a, b) => b.length - a.length).join('|');
const canonicalOf = (name) => ENERGY_TYPES_LOCAL[name] || name;

// Troca o nome do tipo pelo ícone quando ele está em contexto de
// Energia: antes/depois da palavra Energia (com até 2 palavras no
// meio, ex.: "Energia base Fire", "Basic Fire Energy") ou hifenizado
// com ela (alemão: "Basis-Fire-Energiekarte", "Grass-Energien").
function energyMentionsToIcons(text) {
  const icon = (name) => `\u0003${canonicalOf(name)}\u0004`;
  let out = text;
  // Hifenizado: Fire-Energie..., Colorless-Energien
  out = out.replace(new RegExp(`(?<![A-Za-zÀ-ÿ])(${TYPE_ALT})-(${ENERGY_WORD})`, 'g'),
    (m, type, word) => `${icon(type)}-${word}`);
  out = out.replace(new RegExp(`(${ENERGY_WORD})-(${TYPE_ALT})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, word, type) => `${word}-${icon(type)}`);
  // Palavra Energia ... Tipo (até 2 palavras entre elas)
  out = out.replace(
    new RegExp(`(?<![A-Za-zÀ-ÿ])(${ENERGY_WORD})((?:\\s+\\S+){0,2}?\\s+)(${TYPE_ALT})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, word, meio, type) => `${word}${meio}${icon(type)}`);
  // Tipo ... palavra Energia (até 2 palavras entre elas)
  out = out.replace(
    new RegExp(`(?<![A-Za-zÀ-ÿ])(${TYPE_ALT})((?:\\s+\\S+){0,2}?\\s+)(${ENERGY_WORD})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, type, meio, word) => `${icon(type)}${meio}${word}`);
  // v0.11.2 (item 13): tipo do Pokémon também é ícone, mesmo sem a
  // palavra Energia por perto — "Colorless Mega Evolution Pokémon ex"
  // e "Pokémon ex de Megaevolução Colorless" (Talonflame ex
  // me06-088), "Dragon Pokémon"/"Pokémon Dragon". Nome de ataque ou
  // de carta com palavra de tipo ("Dragon Strike", "Ataque de
  // Dragão", "Rayo Destellante") NÃO muda: nenhum padrão abaixo casa
  // com eles, porque o tipo precisa estar colado a Pokémon/Mega.
  out = out.replace(
    new RegExp(`(?<![A-Za-zÀ-ÿ])(${TYPE_ALT})(\\s+|-)(Pokémon)`, 'g'),
    (m, type, sep, poke) => `${icon(type)}${sep}${poke}`);
  out = out.replace(
    new RegExp(`(Pokémon)(\\s+)(${TYPE_ALT})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, poke, sep, type) => `${poke}${sep}${icon(type)}`);
  out = out.replace(
    new RegExp(`(?<![A-Za-zÀ-ÿ])(${TYPE_ALT})([-\\s]+)(Mega)`, 'g'),
    (m, type, sep, mega) => `${icon(type)}${sep}${mega}`);
  out = out.replace(
    new RegExp(`(M[ée]ga(?:evolução|evolución|evoluzione|-Évolution| Evolution)?\\s+)(${TYPE_ALT})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, mega, type) => `${mega}${icon(type)}`);
  // Fraqueza/Resistência virando um tipo: "a Fraqueza ... agora é
  // Lightning" vira ícone também.
  out = out.replace(
    new RegExp(`((?:Fraqueza|Weakness|Debilidad|Faiblesse|Schwäche|Debolezza|Resistência|Resistance|Resistencia|Résistance|Resistenz|Resistenza)[^.]{0,40}?\\s(?:é|is|es|est|ist|è)\\s+)(${TYPE_ALT})(?![A-Za-zÀ-ÿ])`, 'g'),
    (m, antes, type) => `${antes}${icon(type)}`);
  // Custo alternativo escrito por extenso (Kyurem/Plasma Bane,
  // v0.12): "puede usar el ataque Triple Escarcha por Colorless" —
  // preposição + tipo no fim da frase é custo de Energia.
  out = out.replace(
    new RegExp(`((?:por|for|per|pour|für|para)\\s+)(${TYPE_ALT})(?=\\.|$)`, 'g'),
    (m, antes, type) => `${antes}${icon(type)}`);
  // Tipo repetido colado ao token do ícone ("Wasser {W}-Energie"):
  // sai a palavra, fica só o ícone (sem duplicar).
  out = out.replace(
    new RegExp(`(?<![A-Za-zÀ-ÿ])(${TYPE_ALT})\\s+(?=\\{[A-Za-z]+\\}-)`, 'g'), '');
  return out;
}

// HTML seguro para exibição: sem tags literais, ênfase preservada e
// tokens {Fire}/{G} e menções a Energia viram o ícone na cor do texto.
export function renderCardText(input) {
  let texto = energyMentionsToIcons(cleanCardText(input));
  let html = esc(texto);
  html = html.replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>');
  html = html.replace(/\{([A-Za-z]+)\}/g, (whole, name) => energyTextSymbolHtml(name));
  html = html.replace(/\u0003([A-Za-z]+)\u0004/g,
    (whole, name) => energyTextSymbolHtml(name));
  html = html.replace(/\n/g, '<br>');
  return html;
}
