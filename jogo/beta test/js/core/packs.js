// Pacotes (boosters), coleção com variantes e venda de cartas — v0.3.
//
// Composição e probabilidades (booster americano atual, eras
// Scarlet & Violet / Mega Evolution):
//   pacote real = 10 cartas + 1 Energia Básica + código;
//   aqui a Energia sai (grátis/ilimitada no jogo) e o pacote mantém as
//   mesmas quantidades do booster: 10 cartas =
//   4 comuns, 3 incomuns, 2 slots reverse foil, 1 slot raro ou superior.
//   O 1º reverse é sempre reverse de comum/incomum/rara; o 2º reverse pode
//   ser substituído por Illustration Rare / Special Illustration Rare /
//   Mega Hyper Rare; o slot raro pode subir para Double Rare / Ultra Rare.
//   É assim que os hits se distribuem nos boosters reais.
//
// Fontes públicas (sem login), consultadas em 2026-12-18:
//   - TCGplayer, "Pokémon TCG: Mega Evolution Pull Rates" (Authentication
//     Center, 5.000+ pacotes abertos da coleção Mega Evolution):
//     https://www.tcgplayer.com/content/article/Pok%C3%A9mon-TCG-Mega-Evolution-Pull-Rates/40cbeedc-21ce-473b-aef1-74e3969d9f91
//     Taxas por pacote: Double Rare 20,91%, Ultra Rare 8,23%,
//     Illustration Rare 10,89%, Special Illustration Rare 0,99%,
//     Mega Hyper Rare ~0,08% (1 em ~1.260 pacotes).
//   - TCGplayer, "How Pokémon Booster Packs Are Changing in Scarlet &
//     Violet" (composição 4/3/2 reverse/1 raro+Energia e o que pode sair
//     em cada slot):
//     https://www.tcgplayer.com/content/article/How-Pok%C3%A9mon-Booster-Packs-Are-Changing-in-Scarlet-Violet/10d7fc22-264c-4822-9230-c445a3b4ab0b/?srsltid=AfmBOorkAWFb0vwmyMxHrQGgmtFnDyROS6QBErxtBCqqleutsKGRYJb5
//   - Conferência da alocação por slot (reverse 2 = IR/SIR/Mega Hyper;
//     slot raro = Rara/Double/Ultra):
//     https://worthapull.com/pokemon/pack-simulator/me01-mega-evolution/
//
// A me06 é uma coleção futura/fictícia (2026) sem pull rates publicados;
// usamos os números medidos da era Mega Evolution atual como referência,
// aplicados por slot (ver REVERSE_UPGRADE_RATES e RARE_SLOT_RATES abaixo).
// A The Pokémon Company não publica probabilidades oficiais.
//
// Auditoria v0.4.3 (Guinsilva achou o rate de especiais alto):
// simulação de 100.000 pacotes por coleção (me05 e me06, RNG com
// semente) mediu, por pacote: Rara Dupla 20,69% (real 20,91%),
// Ultra Rara 8,38% (8,23%), Ilustração Rara 10,95% (10,89%),
// Ilustração Especial 0,99% (0,99%), Mega Hiper 0,088% (~0,08%) —
// tudo dentro do ruído estatístico, sem divergência para corrigir.
// Os dois slots somam como no booster real: ~19,4% dos pacotes têm
// Ultra/Ilustração ou superior e ~36% têm Rara Dupla ou superior,
// por isso "hit" parece frequente — é o rate real da era.
//
// Auditoria por coleção (2026-12-28, pedido do Guinsilva): cada
// coleção segue a quantidade e as probabilidades do booster dela,
// não um padrão único. Ver PACK_CONFIGS abaixo, com fonte e
// incerteza por coleção. A Pokémon não publica odds oficiais;
// taxas são medições da comunidade (TCGplayer Authentication
// Center, salvo indicação). Energia Básica do booster continua
// fora (grátis/ilimitada no jogo), então 10 cartas = booster sem
// Energia; na 30th, 5 foil sem a Energia foil.
//
// Variantes: comuns/incomuns saem 'normal'; reverse de comum/incomum/rara
// sai 'reverse' (é a versão reverse holo daquela carta); Illustration Rare
// ou superior no slot reverse e qualquer carta do slot raro (rara holo,
// Double Rare, Ultra Rare) saem 'foil', pois essas raridades não têm
// versão reverse — a carta já é foil por natureza.

export const PACK_PRICE = 1000;
// Coleções especiais: pacote custa 2.000 moedas (pedido do
// Guinsilva na v0.6; v0.12 soma as especiais da era Scarlet &
// Violet SFA/PRE/BLK/WHT); as regulares continuam 1.000.
export const SPECIAL_SETS = [
  'me02.5', '30th', 'sv06.5', 'sv08.5', 'sv10.5b', 'sv10.5w',
];
// v0.7: a Coleção Clássica de 30 Anos saiu da loja e dos pacotes
// ganháveis/compráveis (pedido do Guinsilva). As cartas dela continuam
// no catálogo/coleção para não quebrar saves e decks existentes, e um
// pacote dela já guardado no save continua podendo ser aberto.
export const REMOVED_PACK_SETS = ['30th-c'];
// v0.12: promos Black Star (svp/mep) não têm pacote — as cartas
// entram no catálogo (Padrão H/I/J), mas nunca na loja, no sorteio
// de pacote ganhável nem no espelho do rival (tudo isso lista só
// coleções com isPackSet). Pacote guardado antigo continua abrindo
// via openPack, como o da 30th-c.
export const NO_PACK_SETS = ['svp', 'mep'];
export const isPackSet = (setId) =>
  !REMOVED_PACK_SETS.includes(setId) && !NO_PACK_SETS.includes(setId);
// Artes de pacote localizadas empacotadas (v0.7): setId -> línguas com
// foto real própria em img/pacotes/<set>.<lang>.jpg. Sem arte na língua
// do jogo, a loja usa a foto em inglês (img/pacotes/<set>.jpg).
export const PACK_ART_LANGS = {
  'me01': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me02': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me02.5': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me03': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me04': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me05': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'me06': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv05': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv06': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv07': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv08': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv09': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv10': ['pt-BR', 'es', 'fr', 'de', 'it'],
  '30th': ['pt-BR', 'es', 'fr', 'de', 'it'], // v0.12.3: arte oficial pt-BR do press
  // v0.12 (SFA/PRE/BLK/WHT): foto real por língua. v0.12.3: a
  // sv08.5 em pt-BR ganhou a arte oficial do press.pokemon.com
  // (booster wrap BRPT), como a 30th pt-BR — nenhuma coleção com
  // pacote usa mais foto em inglês no lugar da localizada.
  'sv06.5': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv08.5': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv10.5b': ['pt-BR', 'es', 'fr', 'de', 'it'],
  'sv10.5w': ['pt-BR', 'es', 'fr', 'de', 'it'],
};
export function packArtUrl(setId, lang) {
  return (PACK_ART_LANGS[setId] || []).includes(lang)
    ? `../img/pacotes/${setId}.${lang}.jpg`
    : `../img/pacotes/${setId}.jpg`;
}
// Coleções com foto de pacote empacotada: as da loja + a 30th-c
// (foto antiga continua no jogo p/ pacote guardado dela). Promo
// (svp/mep) não tem foto — tile de pacote guardado promo, se um dia
// existir no save, não pode mostrar imagem quebrada.
export const temArtePacote = (setId) =>
  setId === '30th-c' || setId in PACK_ART_LANGS;
export const SPECIAL_PACK_PRICE = 2000;
export const isSpecialSet = (setId) => SPECIAL_SETS.includes(setId);
// 30th: especial no sorteio, mas 1.000 moedas (5 cartas).
export const packPrice = (setId) =>
  (setId === '30th' ? PACK_PRICE
    : isSpecialSet(setId) ? SPECIAL_PACK_PRICE : PACK_PRICE);
export const PACK_SIZE = 10; // padrão; packSize(setId) é a verdade

export const RARITY_KEYS = [
  'common', 'uncommon', 'rare', 'doubleRare',
  'ultraRare', 'illustrationRare', 'specialIllustrationRare', 'megaHyperRare',
];
// Chaves só do pool de pacote (rarityKey continua equivalendo
// ACE SPEC/Mega Attack p/ venda/loja/rival): sem separar, ACE
// SPEC saía como Ultra no slot raro e Mega Attack idem.
export const PACK_RARITY_KEYS = [...RARITY_KEYS,
  'aceSpec', 'megaAttackRare', 'pikachuRare', 'futuristicRare',
  'rgbRare', 'classic'];

// Configuração por coleção. Taxas por pacote medidas; reverse1/
// reverse2/raro são upgrades daquele slot (restante = reverse ou
// rara). Fontes consultadas em 2026-12-28:
// - Regulares SV/Mega e especiais: TCGplayer Authentication
//   Center (amostras 700–8.500 pacotes; ver fonte por coleção).
// - sv06.5: sem estudo TCGplayer publicado; estimativa da era
//   (CardboardAlpha/cards.io, ~1.500 aberturas da comunidade).
// - me06: sem contagem TCGplayer até 2026-12-25; comunidade
//   1.836 pacotes (EvolVault/Pullnomics), taxas arredondadas.
// - 30th: TCGplayer 3.000+ pacotes (DR/IR/Classic/SIR) +
//   comunidade 4.063 (Futuristic 1/99, RGB 1/4.063).
// - sv10.5 Black White Rare: 0 em 700+ (TCGplayer); comunidade
//   ~1/496 (PokePatch via KolektaBase).
// Padrões Poké Ball/Master Ball (sv08.5/sv10.5) e reverse
// especial (me02.5) são variante cosmética da mesma carta: o
// jogo só tem normal/reverse/foil, então saem 'reverse' — a
// probabilidade da carta não muda, só o desenho do foil.
const cfg = (reverse2, raro, extra = {}) => ({
  cartas: 10, comuns: 4, incomuns: 3, reverse1: {}, reverse2, raro, ...extra,
});
export const PACK_CONFIGS = {
  // Scarlet & Violet regulares (ACE SPEC no 1º reverse, ~5%)
  'sv05': cfg({ illustrationRare: .0772, specialIllustrationRare: .0117, megaHyperRare: .0072 },
    { doubleRare: .1683, ultraRare: .0667 }, { reverse1: { aceSpec: .0500 }, fonte: 'TCGplayer 8.000+' }),
  'sv06': cfg({ illustrationRare: .0773, specialIllustrationRare: .0117, megaHyperRare: .0068 },
    { doubleRare: .1693, ultraRare: .0661 }, { reverse1: { aceSpec: .0506 }, fonte: 'TCGplayer 8.000+' }),
  'sv07': cfg({ illustrationRare: .0779, specialIllustrationRare: .0111, megaHyperRare: .0073 },
    { doubleRare: .1690, ultraRare: .0675 }, { reverse1: { aceSpec: .0494 }, fonte: 'TCGplayer 8.000+' }),
  'sv08': cfg({ illustrationRare: .0767, specialIllustrationRare: .0115, megaHyperRare: .0053 },
    { doubleRare: .1694, ultraRare: .0674 }, { reverse1: { aceSpec: .0503 }, fonte: 'TCGplayer 8.000+' }),
  'sv09': cfg({ illustrationRare: .0850, specialIllustrationRare: .0116, megaHyperRare: .0073 },
    { doubleRare: .2029, ultraRare: .0654 }, { fonte: 'TCGplayer 8.000+ (sem ACE SPEC na coleção)' }),
  'sv10': cfg({ illustrationRare: .0829, specialIllustrationRare: .0106, megaHyperRare: .0067 },
    { doubleRare: .1983, ultraRare: .0639 }, { fonte: 'TCGplayer 8.000+ (sem ACE SPEC na coleção)' }),
  // Especiais SV
  'sv06.5': cfg({ illustrationRare: 1/13, specialIllustrationRare: 1/88, megaHyperRare: 1/148 },
    { doubleRare: 1/6, ultraRare: 1/15 }, { reverse1: { aceSpec: 1/20 }, fonte: 'estimativa comunidade, sem estudo TCGplayer' }),
  // Prismatic: sem Illustration Rare; ACE no 1º reverse
  'sv08.5': cfg({ specialIllustrationRare: .0222, megaHyperRare: .0056 },
    { doubleRare: .1651, ultraRare: .0746 }, { reverse1: { aceSpec: .0468 }, fonte: 'TCGplayer 1.200+' }),
  // Black Bolt/White Flare: IR em ~1/6, sem ACE SPEC
  'sv10.5b': cfg({ illustrationRare: .1639, specialIllustrationRare: .0125, megaHyperRare: 1/496 },
    { doubleRare: .2111, ultraRare: .0583 }, { fonte: 'TCGplayer 700+ combinados; BWR comunidade' }),
  'sv10.5w': cfg({ illustrationRare: .1639, specialIllustrationRare: .0125, megaHyperRare: 1/496 },
    { doubleRare: .2111, ultraRare: .0583 }, { fonte: 'TCGplayer 700+ combinados; BWR comunidade' }),
  // Mega Evolution regulares
  'me01': cfg({ illustrationRare: .1089, specialIllustrationRare: .0099, megaHyperRare: .0008 },
    { doubleRare: .2091, ultraRare: .0823 }, { fonte: 'TCGplayer 5.000+' }),
  'me02': cfg({ illustrationRare: .1097, specialIllustrationRare: .0125, megaHyperRare: .0008 },
    { doubleRare: .2077, ultraRare: .0806 }, { fonte: 'TCGplayer 5.000+' }),
  'me03': cfg({ illustrationRare: .1120, specialIllustrationRare: .0123, megaHyperRare: .0006 },
    { doubleRare: .2097, ultraRare: .0854 }, { fonte: 'TCGplayer 3.500+' }),
  'me04': cfg({ illustrationRare: .1066, specialIllustrationRare: .0121, megaHyperRare: .0010 },
    { doubleRare: .2030, ultraRare: .0829 }, { fonte: 'TCGplayer 8.500+' }),
  'me05': cfg({ illustrationRare: .1101, specialIllustrationRare: .0125, megaHyperRare: .0009 },
    { doubleRare: .2102, ultraRare: .0830 }, { fonte: 'TCGplayer 4.000+' }),
  'me06': cfg({ illustrationRare: .10, specialIllustrationRare: 1/85, megaHyperRare: 1/1185 },
    { doubleRare: .20, ultraRare: .08 }, { fonte: 'comunidade 1.836 pacotes, sem TCGplayer' }),
  // Ascended Heroes: Mega Attack Rare no slot raro, Ultra cai
  'me02.5': cfg({ illustrationRare: .1125, specialIllustrationRare: .0144, megaHyperRare: .0019 },
    { doubleRare: .2037, ultraRare: .0481, megaAttackRare: .0347 }, { fonte: 'TCGplayer 2.000+' }),
  // 30th Celebration: 5 foil, Pikachu garantido, sem incomum;
  // Clássica pode sair no slot de hit. Energia foil fora.
  '30th': { cartas: 5, tipo: '30th', fonte: 'TCGplayer 3.000+ / comunidade 4.063' },
  // Clássica (pacote guardado): booster especial da UPC, 3 cartas
  '30th-c': { cartas: 3, tipo: 'classica', fonte: 'produto oficial UPC' },
};
export const packConfig = (setId) => PACK_CONFIGS[setId] || cfg(
  { illustrationRare: .1089, specialIllustrationRare: .0099, megaHyperRare: .0008 },
  { doubleRare: .2091, ultraRare: .0823 }, { fonte: 'coleção desconhecida: era Mega' });
export const packSize = (setId) => packConfig(setId).cartas;

// Compatibilidade: taxas da me01 (antes valiam p/ todas).
export const REVERSE_UPGRADE_RATES = PACK_CONFIGS.me01.reverse2;
export const RARE_SLOT_RATES = {
  rare: 1 - .2091 - .0823, doubleRare: .2091, ultraRare: .0823,
};

// Preço de venda base por raridade (moedas). Reverse/foil: ×1,5.
export const SELL_VALUES = {
  common: 10,
  uncommon: 30,
  rare: 80,
  doubleRare: 250,
  ultraRare: 500,
  illustrationRare: 700,
  specialIllustrationRare: 1500,
  megaHyperRare: 2500,
};

const VARIANTS = ['normal', 'reverse', 'foil'];

// Raridades EN e PT (com e sem acento/caixa) -> chave interna.
const RARITY_ALIASES = {
  common: 'common', comum: 'common',
  uncommon: 'uncommon', incomum: 'uncommon',
  rare: 'rare', rara: 'rare',
  'double rare': 'doubleRare', 'rara dupla': 'doubleRare',
  'ultra rare': 'ultraRare', 'ultra rara': 'ultraRare',
  'illustration rare': 'illustrationRare',
  'ilustracao rara': 'illustrationRare',
  'special illustration rare': 'specialIllustrationRare',
  'ilustracao rara especial': 'specialIllustrationRare',
  'ilustracao especial rara': 'specialIllustrationRare',
  'mega hyper rare': 'megaHyperRare',
  'mega hiper raro': 'megaHyperRare',
  'mega hiper rara': 'megaHyperRare',
  // Equivalente da era Scarlet & Violet, caso apareça em coleção futura.
  'hyper rare': 'megaHyperRare', 'hiper rara': 'megaHyperRare',
  // ACE SPEC (era Scarlet & Violet): sai no slot raro como as Ultra;
  // a regra de 1 por deck fica em decks.js.
  'ace spec rare': 'ultraRare', 'rara ace spec': 'ultraRare',
  'ace spec raro': 'ultraRare', 'ace spec selten': 'ultraRare',
  // Nomes localizados do ACE SPEC (TCGdex, era SV):
  'rara as tactico': 'ultraRare', 'high-tech rare': 'ultraRare',
  'ass-klasse': 'ultraRare', 'rara asso tattico': 'ultraRare',
  // Hyper Rare localizada (era SV) = equivalente da Mega Hyper:
  'rara hiper': 'megaHyperRare', hyperselten: 'megaHyperRare',
  'rara iper': 'megaHyperRare',
  // Raridades das especiais da era (v0.6): equivalência p/ pacote/venda.
  'mega attack rare': 'ultraRare',
  'pikachu rare': 'rare',
  'rgb rare': 'specialIllustrationRare',
  'futuristic rare': 'specialIllustrationRare',
  // Espanhol / francês / alemão / italiano (catálogos localizados).
  comun: 'common', 'rara doble': 'doubleRare',
  'rara ilustracion': 'illustrationRare',
  'rara ilustracion especial': 'specialIllustrationRare',
  commune: 'common', 'peu commune': 'uncommon',
  'illustration speciale rare': 'specialIllustrationRare',
  haufig: 'common', selten: 'rare', ungewohnlich: 'uncommon',
  doppelselten: 'doubleRare', 'selten, illustration': 'illustrationRare',
  'ultra selten': 'ultraRare',
  'selten, besondere illustration': 'specialIllustrationRare',
  'mega hyper selten': 'megaHyperRare',
  comune: 'common', 'non comune': 'uncommon', 'rara doppia': 'doubleRare',
  'rara illustrazione': 'illustrationRare', ultrarara: 'ultraRare',
  'rara illustrazione speciale': 'specialIllustrationRare',
  'mega iper raro': 'megaHyperRare',
  // Black White Rare (BLK/WHT, v0.12): raridade mais alta dessas
  // coleções (2 por coleção) = equivalente da Mega Hyper Rare
  // p/ pacote (slot reverse upgrade) e venda.
  'black white rare': 'megaHyperRare',
  'rara preto e branco': 'megaHyperRare',
  'rara blanca y negra': 'megaHyperRare',
  'rare noir blanc': 'megaHyperRare',
  'schwarz-weiss selten': 'megaHyperRare',
  'schwarz-weiß selten': 'megaHyperRare',
  'rara bianco e nero': 'megaHyperRare',
};

function normalizeText(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase().replace(/\s+/g, ' ');
}

// Raridade "ausente" da Coleção Clássica de 30 Anos (30th-c): a
// TCGdex traz rarity "None" (e equivalentes nas outras línguas)
// p/ as 30 cartas. Exibir isso cru vazava "None" na tela (print do
// Guinsilva, v0.11.7); o jogo mostra "Clássica" (strings.js) e, p/
// venda/troca/pool, trata como 'rare' — são reimpressões holo
// icônicas, não comuns de 10 moedas.
const RARIDADES_AUSENTES = new Set([
  'none', 'ninguno', 'sans rarete', 'keine', 'nessuna',
  // Promo (svp/mep, v0.12): raridade única das Black Star; sem
  // pacote, só importa p/ venda/troca — vale como 'rare', não
  // como comum de 10 moedas (ex de promo não é comum).
  'promo',
]);
export function raridadeAusente(card) {
  const rarity = typeof card === 'string' ? card : card?.rarity;
  return RARIDADES_AUSENTES.has(normalizeText(rarity));
}

// card: objeto do catálogo (usa card.rarity) ou a própria string de raridade.
// Desconhecida -> 'common'; ausente da clássica -> 'rare' (acima).
export function rarityKey(card) {
  const rarity = typeof card === 'string' ? card : card?.rarity;
  if (raridadeAusente(rarity)) return 'rare';
  return RARITY_ALIASES[normalizeText(rarity)] || 'common';
}

// Raridade p/ slot de pacote: separa as que rarityKey equivale.
export function packRarityKey(card) {
  const r = normalizeText(typeof card === 'string' ? card : card?.rarity);
  if (r.includes('ace spec') || r.includes('as tactico') ||
      r.includes('high-tech') || r.includes('ass-klasse') ||
      r.includes('asso tattico')) return 'aceSpec';
  if (r === 'mega attack rare') return 'megaAttackRare';
  if (r === 'pikachu rare') return 'pikachuRare';
  if (r === 'futuristic rare') return 'futuristicRare';
  if (r === 'rgb rare') return 'rgbRare';
  if (RARIDADES_AUSENTES.has(r) && card?.setId === '30th-c') return 'classic';
  return rarityKey(card);
}

// Imagem da carta (URL). A TCGdex não tem imagem da 30th-c em
// nenhuma língua (image null nas 30 cartas; pokemontcg.io idem,
// 404) — fallback verificado em 2026-12-23 (HEAD 200 image/png nas
// 30, low e high, com referer externo): CDN eyevo, foto em inglês
// nas 6 línguas, como a exceção já existente do pacote 30th em
// pt-BR. Demais cartas: base da TCGdex + /low.webp|/high.webp.
const IMAGEM_CLASSICA_BASE =
  'https://data.eyevo.app/eyevo/v6/images/supplemental/anniversary-2026-09-20';
// Mew RGB da 30th (R/G/B, v0.16.1): a TCGdex lista a carta com
// image .../me/30th/R (etc.), mas o arquivo nao existe no CDN
// (404 em low/high nas 6 linguas, conferido em 2026-12-25; as
// outras 158 da 30th respondem 200). Fallback: scan real em
// ingles do Pokellector (200 com referer externo nas 3), nas 6
// linguas, como a classica acima. O importador grava o mesmo.
export const IMAGEM_MEW_RGB = {
  '30th-R': 'https://den-cards.pokellector.com/434/Mew.30C.R0.62189.png',
  '30th-G': 'https://den-cards.pokellector.com/434/Mew.30C.G0.62190.png',
  '30th-B': 'https://den-cards.pokellector.com/434/Mew.30C.B0.62191.png',
};
export function cardImageUrl(card, tamanho = 'low', catalogos = null) {
  if (card?.id && IMAGEM_MEW_RGB[card.id]) return IMAGEM_MEW_RGB[card.id];
  if (card?.image) {
    if (/\.(png|jpe?g|webp)$/i.test(card.image)) return card.image;
    // Base do fallback clássico (gravada pelo importador): .png.
    return card.image.includes('data.eyevo.app')
      ? `${card.image}/${tamanho}.png`
      : `${card.image}/${tamanho}.webp`;
  }
  if (card?.setId === '30th-c' && card?.id) {
    return `${IMAGEM_CLASSICA_BASE}/${card.id}/${tamanho}.png`;
  }
  // Scan localizado ausente nos dados (v0.16.2): cai p/ outra
  // língua da mesma carta (inglês primeiro), em vez de quebrar —
  // o caso Mew RGB era o arquivo 404, este é o image vazio.
  if (card?.id && catalogos) {
    for (const code of ['en', 'pt-BR', 'es', 'fr', 'de', 'it']) {
      const outra = catalogos[code]?.[card.id];
      if (outra && outra !== card) {
        const url = cardImageUrl(outra, tamanho);
        if (url) return url;
      }
    }
  }
  return '';
}
// Próxima imagem quando a atual falha no carregamento (404/rede,
// v0.16.2): scan TCGdex de outra língua tenta o inglês da mesma
// carta; se o inglês também falhar (ou outra fonte), verso da
// carta local. null = já é o verso, não tenta de novo (sem loop).
export function proximaImagemFallback(urlAtual) {
  const url = String(urlAtual || '');
  if (!url || url.includes('img/verso-carta.jpg')) return null;
  const m = url.match(
    /^(https:\/\/assets\.tcgdex\.net\/)(pt|es|fr|de|it)(\/.*)$/);
  if (m) return `${m[1]}en${m[3]}`;
  return 'img/verso-carta.jpg';
}

// Cartas da coleção agrupadas por raridade (só ids). Energias Básicas
// (mee-*) ficam fora: no jogo elas são grátis e não vêm em pacote.
// A coleção é conferida pelo setId EXATO da carta (v0.11.7): antes
// era prefixo do id, e o prefixo '30th-' casava também '30th-c-*',
// vazando as 30 cartas da Coleção Clássica p/ dentro do pacote de
// Celebração de 30 Anos (como comuns, pela raridade "None").
// Sem setId no objeto, o segmento antes do último '-' do id é a
// coleção ('30th-c-008' -> '30th-c', 'me02.5-001' -> 'me02.5').
// Cache por catálogo: abrir pacote não varre 3.471 cartas de novo.
const poolCache = new WeakMap();
export function packPool(cardsById, setId) {
  const chave = cardsById && typeof cardsById === 'object' ? cardsById : null;
  let porColecao = chave ? poolCache.get(chave) : null;
  if (porColecao?.has(setId)) return porColecao.get(setId);
  const pool = Object.fromEntries(PACK_RARITY_KEYS.map((k) => [k, []]));
  for (const [id, card] of Object.entries(cardsById || {})) {
    const setDaCarta = card?.setId || id.slice(0, id.lastIndexOf('-'));
    if (setDaCarta !== setId) continue;
    if (id.startsWith('mee-') || card?.basicEnergy) continue;
    pool[packRarityKey(card)].push(id);
  }
  if (chave) {
    if (!porColecao) { porColecao = new Map(); poolCache.set(chave, porColecao); }
    porColecao.set(setId, pool);
  }
  return pool;
}

function pickWeighted(rates, pool, rng) {
  // Só raridades com carta no pool; renormaliza se alguma estiver vazia
  // (coleção sem Mega Hyper Rare, por exemplo).
  const entries = Object.entries(rates).filter(([k]) => pool[k]?.length);
  if (!entries.length) return null;
  const total = entries.reduce((s, [, p]) => s + p, 0);
  let roll = rng() * total;
  for (const [key, p] of entries) {
    roll -= p;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

function pickId(ids, rng, avoid = new Set()) {
  if (!ids?.length) return null;
  const options = ids.filter((id) => !avoid.has(id));
  const from = options.length ? options : ids; // pool pequeno: repete se preciso
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))];
}

// Abre um pacote seguindo a configuração da coleção
// (PACK_CONFIGS). Retorna [{ id, variante, slot }].
export function openPack({ cardsById, setId, rng = Math.random }) {
  const pool = packPool(cardsById, setId);
  const allIds = PACK_RARITY_KEYS.flatMap((k) => pool[k]);
  if (!allIds.length) return [];
  const conf = packConfig(setId);
  const pack = [];
  const baixas = [...pool.common, ...pool.uncommon, ...pool.rare];
  const fallbackBaixo = baixas.length ? baixas : allIds;
  const draw = (rarity, slot, variante, avoid = new Set(), fallback = allIds) => {
    const id = pickId(pool[rarity] || [], rng, avoid) ??
      pickId(fallback, rng, avoid);
    if (id) pack.push({ id, variante, slot });
    return id;
  };
  // Slot com upgrades: sorteia raridade pelas taxas da coleção;
  // restante cai no padrão do slot.
  const drawSlot = (upgrades, padrao, slot, variantePadrao) => {
    const resto = Math.max(0, 1 - Object.values(upgrades)
      .reduce((a, b) => a + b, 0));
    const escolha = pickWeighted({ ...upgrades, [padrao]: resto },
      { ...pool, [padrao]: pool[padrao]?.length ? pool[padrao] : fallbackBaixo }, rng);
    if (escolha && escolha !== padrao) {
      draw(escolha, slot, 'foil', new Set(), fallbackBaixo);
    } else if (padrao === 'reverse') {
      drawReverse();
    } else {
      draw(padrao, slot, variantePadrao, new Set(), fallbackBaixo);
    }
  };
  const reverses = new Set();
  const drawReverse = () => {
    const id = pickId(baixas, rng, reverses) ??
      pickId(fallbackBaixo, rng, reverses);
    if (id) { reverses.add(id); pack.push({ id, variante: 'reverse', slot: 'reverse' }); }
  };

  if (conf.tipo === 'classica') {
    // Booster especial da UPC: 3 Clássicas foil, sem repetir.
    const usados = new Set();
    for (let i = 0; i < 3; i++) usados.add(draw('classic', 'classica', 'foil', usados));
    return pack;
  }
  if (conf.tipo === '30th') {
    // 5 foil: 2 comuns, slot de hit, rara ou Double, Pikachu.
    // Hit: IR 19,72% / SIR 4,88% / Clássica 10,15% /
    // Futuristic ~1,01% / RGB ~0,025%; resto comum foil.
    const usados = new Set();
    for (let i = 0; i < 2; i++) usados.add(draw('common', 'comum', 'foil', usados, fallbackBaixo));
    const classicas = packPool(cardsById, '30th-c').classic;
    const hit = pickWeighted({
      illustrationRare: .1972, specialIllustrationRare: .0488,
      classic: .1015, futuristicRare: 1/99, rgbRare: 1/4063,
      common: 1 - .1972 - .0488 - .1015 - 1/99 - 1/4063,
    }, { ...pool, classic: classicas }, rng);
    if (hit === 'classic') {
      const id = pickId(classicas, rng);
      if (id) pack.push({ id, variante: 'foil', slot: 'hit' });
      else draw('common', 'hit', 'foil', usados, fallbackBaixo);
    } else {
      usados.add(draw(hit || 'common', 'hit', 'foil', usados, fallbackBaixo));
    }
    drawSlot({ doubleRare: .2102 }, 'rare', 'raro', 'foil');
    draw('pikachuRare', 'pikachu', 'foil', new Set(), fallbackBaixo);
    return pack;
  }

  const comuns = new Set();
  for (let i = 0; i < conf.comuns; i++) {
    comuns.add(draw('common', 'comum', 'normal', comuns, fallbackBaixo));
  }
  const incomuns = new Set();
  for (let i = 0; i < conf.incomuns; i++) {
    incomuns.add(draw('uncommon', 'incomum', 'normal', incomuns, fallbackBaixo));
  }
  drawSlot(conf.reverse1, 'reverse', 'reverse', 'reverse');
  drawSlot(conf.reverse2, 'reverse', 'reverse', 'reverse');
  drawSlot(conf.raro, 'rare', 'raro', 'foil');
  return pack;
}

export function sellValue(card, variante = 'normal') {
  const base = SELL_VALUES[rarityKey(card)];
  return variante === 'reverse' || variante === 'foil'
    ? Math.round(base * 1.5)
    : base;
}

// --- Coleção com variantes -------------------------------------------------
// Formato novo: colecao[id] = { normal, reverse, foil, favorito }.
// Formato antigo: colecao[id] = quantidade (tudo 'normal').
// Todas as funções devolvem objetos novos; nada é mutado na entrada.

function sanitizeCount(n) {
  const v = Math.floor(Number(n));
  // Teto seguro: contagem absurda (save editado/importado, 1e308)
  // somava p/ Infinity e a venda creditava Infinity moedas, que o
  // JSON grava como null e a normalização lê como 0 (saldo apagado).
  return Number.isFinite(v) && v > 0
    ? Math.min(v, Number.MAX_SAFE_INTEGER) : 0;
}

function normalizeEntry(entry) {
  if (typeof entry === 'number') {
    return { normal: sanitizeCount(entry), reverse: 0, foil: 0, favorito: false };
  }
  const e = entry && typeof entry === 'object' ? entry : {};
  return {
    normal: sanitizeCount(e.normal ?? e.quantidade),
    reverse: sanitizeCount(e.reverse),
    foil: sanitizeCount(e.foil),
    favorito: Boolean(e.favorito),
  };
}

function entryTotal(entry) {
  return entry.normal + entry.reverse + entry.foil;
}

export function normalizeCollection(colecao) {
  const out = {};
  for (const [id, entry] of Object.entries(colecao || {})) {
    const normalized = normalizeEntry(entry);
    // Entrada zerada e não favorita some (limpeza); favorita fica marcada
    // mesmo sem cópias, para não perder a marcação ao vender tudo.
    if (entryTotal(normalized) > 0 || normalized.favorito) out[id] = normalized;
  }
  return out;
}

// Total de cópias de uma carta (aceita formato antigo e novo).
export function collectionCount(colecao, id) {
  if (!colecao || !(id in colecao)) return 0;
  return entryTotal(normalizeEntry(colecao[id]));
}

function variantOf(item) {
  return VARIANTS.includes(item?.variante) ? item.variante : 'normal';
}

// itens: [{ id, variante, quantidade? }] -> { colecao, novas }
// novas: ids que tinham 0 cópias antes (carta nova na coleção), sem repetir.
export function addToCollection(colecao, itens) {
  const out = normalizeCollection(colecao);
  const novas = [];
  for (const item of itens || []) {
    if (!item?.id) continue;
    const qtd = sanitizeCount(item.quantidade ?? 1);
    if (!qtd) continue;
    if (!out[item.id]) {
      out[item.id] = { normal: 0, reverse: 0, foil: 0, favorito: false };
    }
    if (entryTotal(out[item.id]) === 0 && !novas.includes(item.id)) {
      novas.push(item.id);
    }
    const variante = variantOf(item);
    out[item.id][variante] = Math.min(Number.MAX_SAFE_INTEGER,
      out[item.id][variante] + qtd);
  }
  return { colecao: out, novas };
}

// Vende cópias de uma variante respeitando protegidoAte: o total da carta
// nunca cai abaixo desse número (ex.: cópias usadas num deck da Carreira).
// -> { colecao, moedas, vendidas }
export function sellFromCollection(colecao, { id, variante = 'normal', quantidade, cardsById, protegidoAte = 0 }) {
  const out = normalizeCollection(colecao);
  const entry = out[id];
  const variant = VARIANTS.includes(variante) ? variante : 'normal';
  // Cadeado (favorito) impede vender também no núcleo, não só no
  // botão desabilitado da tela; Energia Básica é grátis/ilimitada e
  // id fora do catálogo (save importado/editado) não vira moeda.
  if (!entry || entry.favorito || ehEnergiaBasica(id, cardsById?.[id]) ||
      (cardsById && !cardsById[id])) {
    return { colecao: out, moedas: 0, vendidas: 0 };
  }

  const podeVender = Math.max(0, entryTotal(entry) - sanitizeCount(protegidoAte));
  const vendidas = Math.min(sanitizeCount(quantidade), entry[variant], podeVender);
  if (vendidas > 0) {
    entry[variant] -= vendidas;
    if (entryTotal(entry) === 0 && !entry.favorito) delete out[id];
  }
  const moedas = vendidas * sellValue(cardsById?.[id], variant);
  return { colecao: out, moedas, vendidas };
}

// Maior quantidade de um id num único deck (decks: [{ cartas: [...] }]
// ou listas de entradas). Duplicado de decks.js de propósito: packs não
// importa decks, para não criar ciclo.
function maxUsedInDecks(decks, id) {
  let max = 0;
  for (const deck of decks || []) {
    const cartas = Array.isArray(deck) ? deck : deck?.cartas;
    let used = 0;
    for (const e of cartas || []) if (e?.id === id) used += sanitizeCount(e.quantidade);
    if (used > max) max = used;
  }
  return max;
}

// Máximo utilizável da carta num deck (v0.11.7, item 9): ACE SPEC só
// 1 por deck (regra da era SV, mesma raridade que decks.js reconhece —
// duplicado aqui p/ packs não importar decks e criar ciclo); as demais
// cartas, 4. Auditoria do catálogo em 2026-12-23: não há Pokémon
// Radiante, Prism Star nem outra regra de cópias especiais modelada —
// ACE SPEC é o único limite próprio (24 cartas).
export function limiteCopiasDeck(card) {
  return /ace spec|as táctico|as tactico|high-tech|ass-klasse|asso tattico/i
    .test(card?.rarity || '') ? 1 : 4;
}

function ehEnergiaBasica(id, card) {
  const s = String(id ?? '');
  return s.startsWith('mee-') || s.startsWith('energia-basica-') ||
    Boolean(card && (card.basicEnergy ||
      (card.category === 'Energy' &&
        /basic/i.test(card.energyType || card.name || ''))));
}

// Cópias excedentes vendáveis (v0.11.7, item 9): acima de
// max(limite da carta no deck, maior uso num deck) — ACE SPEC guarda 1,
// normal guarda 4, e a proteção de deck/favorito vale por cima.
// Energia Básica fica fora da venda (grátis e ilimitada). Vende primeiro
// as normais, depois reverse, por último foil — assim as versões
// bonitas ficam na coleção. cardsById é o catálogo p/ saber o limite de
// cada carta; sem ele, tudo cai no limite normal de 4.
// -> [{ id, variante, quantidade }]
export function excessCopies(colecao, decks, cardsById) {
  const normalized = normalizeCollection(colecao);
  const excess = [];
  for (const [id, entry] of Object.entries(normalized)) {
    if (entry.favorito) continue;
    // Com catálogo, id desconhecido não é excedente vendável (a
    // venda dele é recusada; listar prometeria moeda que não vem).
    if (cardsById && !cardsById[id]) continue;
    const card = cardsById?.[id];
    if (ehEnergiaBasica(id, card)) continue;
    const limite = Math.max(limiteCopiasDeck(card), maxUsedInDecks(decks, id));
    let sobra = entryTotal(entry) - limite;
    if (sobra <= 0) continue;
    for (const variante of VARIANTS) {
      if (sobra <= 0) break;
      const quantidade = Math.min(entry[variante], sobra);
      if (quantidade > 0) {
        excess.push({ id, variante, quantidade });
        sobra -= quantidade;
      }
    }
  }
  return excess;
}

// Rival recebe um pacote: guarda até 4 cópias de cada carta no inventário;
// o que passar disso vai para excedentes (como se tivesse vendido as
// repetidas). Cópias já acima de 4 de antes não são mexidas — só as novas
// excedentes são descartadas. Não muta o rival recebido.
// -> { inventario, excedentes, descartadas: [{ id, variante, quantidade }] }
export function rivalReceivePack(rival, itens) {
  const inventario = normalizeCollection(rival?.inventario);
  const excedentes = normalizeCollection(rival?.excedentes);
  const descartadas = [];

  const addTo = (target, id, variante, qtd) => {
    if (!target[id]) target[id] = { normal: 0, reverse: 0, foil: 0, favorito: false };
    target[id][variante] = Math.min(Number.MAX_SAFE_INTEGER,
      target[id][variante] + qtd);
  };

  for (const item of itens || []) {
    if (!item?.id) continue;
    const qtd = sanitizeCount(item.quantidade ?? 1);
    if (!qtd) continue;
    const variante = variantOf(item);
    const atual = inventario[item.id] ? entryTotal(inventario[item.id]) : 0;
    const guarda = Math.min(qtd, Math.max(0, 4 - atual));
    const descarta = qtd - guarda;
    if (guarda > 0) addTo(inventario, item.id, variante, guarda);
    if (descarta > 0) {
      addTo(excedentes, item.id, variante, descarta);
      const existing = descartadas.find((d) => d.id === item.id && d.variante === variante);
      if (existing) existing.quantidade += descarta;
      else descartadas.push({ id: item.id, variante, quantidade: descarta });
    }
  }
  return { inventario, excedentes, descartadas };
}
