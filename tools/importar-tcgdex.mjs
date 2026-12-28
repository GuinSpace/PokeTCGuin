// Importador TCGdex: baixa uma coleção nas línguas ocidentais e MESCLA
// nos JSON locais em jogo/data/, sem apagar as coleções já importadas
// nem as Energias Básicas (mee-001..008). Uso:
//   node tools/importar-tcgdex.mjs [setId]
//   node tools/importar-tcgdex.mjs svp --marcas H,I,J   (v0.12: promos)
// Com --marcas, só entram as cartas cuja marca de regulamentação (no
// catálogo EN, que define o recorte) está na lista — ex.: promos
// legais no Padrão, sem as G. Carta do recorte que a TCGdex não tem
// numa língua entra nessa língua com o texto em inglês (o fallback
// língua->pt->en do jogo mostraria o mesmo), p/ os IDs serem os
// mesmos nas 6 línguas e catálogo/construtor não quebrarem.
// Reimportar a mesma coleção substitui só as cartas dela. Os decks
// iniciais (decks-iniciais.json) só são gerados se o arquivo ainda não
// existir — as listas definitivas são editadas à mão e nunca são
// sobrescritas. colecoes.json fica ordenado da coleção mais nova para
// a mais antiga (o jogo usa colecoes[0] como coleção mais nova).
// Sem chave de API. Depois de importar, o jogo funciona offline
// (só as imagens das cartas ainda vêm por URL nesta fundação).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanCardText } from '../jogo/js/core/text.js';

const args = process.argv.slice(2);
const SET_ID = args.find((a) => !a.startsWith('--')) || 'me06';
const argMarcas = args.find((a) => a.startsWith('--marcas'));
const MARCAS = argMarcas
  ? (argMarcas.includes('=')
      ? argMarcas.split('=')[1]
      : args[args.indexOf(argMarcas) + 1] || '')
      .split(',').map((m) => m.trim().toUpperCase()).filter(Boolean)
  : null;
const LANGS = [
  { code: 'pt-BR', tcgdex: 'pt' },
  { code: 'en', tcgdex: 'en' },
  { code: 'es', tcgdex: 'es' },
  { code: 'fr', tcgdex: 'fr' },
  { code: 'de', tcgdex: 'de' },
  { code: 'it', tcgdex: 'it' },
];
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'jogo', 'data');
mkdirSync(OUT, { recursive: true });

// L1 (auditoria 2026-12-28, relatório 07-leves-l1-l2): textos que a
// TCGdex não traz por língua. Cópia exata de reprint na mesma língua
// (mep-087=me03-042, 30th-126=me03-081, 30th-127=me01-130) é
// resolvida no catálogo já mesclado; aqui ficam os compostos do EN
// com o fraseado oficial do catálogo (Misty/N da Coleção Clássica e
// ataques de svp-155/158 em de), p/ reimportar não apagar o texto.
// Só preenche campo faltante: se a TCGdex passar a trazer o texto
// oficial localizado, ele vence. EN da Misty vinha "missy" (o nome
// impresso é Misty; o gerador de efeitos captura esse nome).
const CORRECOES_TEXTO = {
  '30th-c-005': {
    'pt-BR': 'Descarte 2 das outras cartas da sua mão para jogar esta carta. Se o ataque deste turno causar dano ao Pokémon Defensor (depois de aplicar Fraqueza e Resistência) e o Pokémon atacante tiver Misty no nome, o ataque causará 20 pontos de dano a mais ao Pokémon Defensor.',
    es: 'Descarta 2 de las demás cartas de tu mano para jugar esta carta. Si el ataque de este turno inflige daño al Pokémon Defensor (después de aplicar Debilidad y Resistencia) y el Pokémon atacante tiene Misty en su nombre, el ataque inflige 20 puntos de daño más al Pokémon Defensor.',
    fr: "Défaussez 2 des autres cartes de votre main pour jouer cette carte. Si l'attaque de ce tour inflige des dégâts au Pokémon Défenseur (après application de la Faiblesse et de la Résistance) et si le Pokémon attaquant a Ondine dans son nom, l'attaque inflige 20 dégâts supplémentaires au Pokémon Défenseur.",
    de: 'Lege 2 der anderen Karten aus deiner Hand auf deinen Ablagestapel, um diese Karte zu spielen. Wenn die Attacke dieses Zuges dem Verteidigenden Pokémon Schaden zufügt (nachdem Schwäche und Resistenz verrechnet wurden) und das angreifende Pokémon Misty in seinem Namen hat, fügt die Attacke dem Verteidigenden Pokémon 20 Schadenspunkte mehr zu.',
    it: "Scarta 2 delle altre carte che hai in mano per giocare questa carta. Se l'attacco di questo turno infligge danni al Pokémon difensore (dopo aver applicato Debolezza e Resistenza) e il Pokémon attaccante ha Misty nel nome, l'attacco infligge 20 danni in più al Pokémon difensore.",
  },
  '30th-c-021': {
    'pt-BR': 'Cada jogador embaralha a própria mão no próprio baralho. Em seguida, cada jogador compra uma carta para cada uma das suas cartas de Prêmio restantes.',
    es: 'Cada jugador baraja las cartas de su mano en su baraja. Después, cada jugador roba 1 carta por cada una de sus cartas de Premio restantes.',
    fr: 'Chaque joueur mélange sa main avec son deck. Ensuite, chaque joueur pioche 1 carte pour chacune de ses cartes Récompense restantes.',
    de: 'Jeder Spieler mischt seine Handkarten in sein Deck und zieht dann 1 Karte für jede seiner verbleibenden Preiskarten. Du kannst während deines Zuges nur 1 Unterstützerkarte spielen.',
    it: 'Ciascun giocatore rimischia le carte che ha in mano nel proprio mazzo. Poi ciascun giocatore pesca una carta per ciascuna delle proprie carte Premio rimanenti.',
  },
  // Cópias exatas de reprint (30th-126=me03-081, 30th-127=me01-130).
  '30th-126': {
    es: 'Busca en tu baraja 1 Pokémon que no tenga un recuadro de regla, enséñalo y ponlo en tu mano. Después, baraja las cartas de tu baraja. (Los Pokémon ex, Pokémon V, etc., tienen recuadros de regla).',
    fr: "Cherchez dans votre deck un Pokémon n'ayant pas d'encadré Règle, montrez-le, puis ajoutez-le à votre main. Mélangez ensuite votre deck. (Les Pokémon-ex, Pokémon-V, etc. ont des encadrés Règle.)",
    de: 'Durchsuche dein Deck nach 1 Pokémon, das kein Regelfeld hat, zeige es deinem Gegner und nimm es auf deine Hand. Mische anschließend dein Deck. (Pokémon-ex, Pokémon-V usw. haben Regelfelder.) Du kannst während deines Zuges beliebig viele Itemkarten spielen.',
    it: 'Cerca nel tuo mazzo un Pokémon che non ha una regola speciale, mostralo e aggiungilo alle carte che hai in mano. Poi rimischia il tuo mazzo. I Pokémon-ex, i Pokémon-V, ecc. hanno regole speciali.',
  },
  '30th-127': {
    es: 'Cambia tu Pokémon Activo por uno de tus Pokémon en Banca.',
    fr: "Échangez votre Pokémon Actif contre l'un de vos Pokémon de Banc.",
    de: 'Tausche dein Aktives Pokémon gegen 1 Pokémon auf deiner Bank aus. Du kannst während deines Zuges beliebig viele Itemkarten spielen.',
    it: 'Scambia il tuo Pokémon attivo con uno nella tua panchina.',
  },
};
const CORRECOES_ATAQUE = {
  // mep-087 = me03-042 (cópia exata por língua).
  'mep-087': {
    'pt-BR': [{ effect: 'Compre 2 cartas.' }],
    es: [{ effect: 'Roba 2 cartas.' }],
    de: [{ effect: 'Ziehe 2 Karten.' }],
    it: [{ effect: 'Pesca due carte.' }],
  },
  // Kopfnuss/Mini-Blitz: nome exato das outras artes; os demais,
  // compostos do EN com fraseado de me02-080/30th-103 em de.
  'svp-155': { de: [
    { name: 'Wasserschöpfen',
      effect: 'Mische bis zu 3 Basis-{W}-Energiekarten aus deinem Ablagestapel in dein Deck.' },
    { name: 'Kopfnuss' },
  ] },
  'svp-158': { de: [
    { name: 'Knisternde Ladung',
      effect: 'Wirf 3 Münzen. Lege bis zu so viele Basis-{L}-Energiekarten, wie du Kopf geworfen hast, aus deinem Ablagestapel beliebig an die Pokémon auf deiner Bank an.' },
    { name: 'Mini-Blitz' },
  ] },
};
function aplicarCorrecoesTexto(langCode, carta) {
  if (!carta) return carta;
  if (carta.id === '30th-c-005' && typeof carta.effect === 'string') {
    carta.effect = carta.effect.replace('has missy in its name',
      'has Misty in its name');
  }
  const texto = CORRECOES_TEXTO[carta.id]?.[langCode];
  if (texto && !carta.effect) carta.effect = texto;
  if (CORRECOES_ATAQUE[carta.id]?.[langCode]) {
    (carta.attacks || []).forEach((atk, i) => {
      const corr = CORRECOES_ATAQUE[carta.id][langCode][i];
      if (!corr) return;
      if (corr.name && !atk.name) atk.name = corr.name;
      if (corr.effect && !atk.effect) atk.effect = corr.effect;
    });
  }
  return carta;
}

function lerJson(caminho, padrao) {
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch {
    return padrao;
  }
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  return r.json();
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

// Mantém só os campos que o jogo usa (fora preços e variantes detalhadas).
function trimCard(c) {
  if (!c) return null;
  const keep = [
    'id', 'localId', 'name', 'category', 'rarity', 'image', 'hp', 'types',
    'stage', 'evolveFrom', 'suffix', 'dexId', 'attacks', 'abilities', 'weaknesses',
    'resistances', 'retreat', 'regulationMark', 'legal', 'trainerType',
    'energyType', 'effect', 'description', 'illustrator',
  ];
  const out = {};
  for (const k of keep) if (c[k] !== undefined) out[k] = c[k];
  // Número da Pokédex (ordenação padrão do construtor): a TCGdex traz
  // dexId como lista; o jogo guarda só o primeiro número.
  if (Array.isArray(out.dexId)) out.dexId = out.dexId[0];
  // Textos da TCGdex podem trazer HTML (<p>, <em>, span de energia):
  // normaliza na importação para nunca aparecer tag literal no jogo.
  for (const k of ['effect', 'description']) {
    if (typeof out[k] === 'string') out[k] = cleanCardText(out[k]);
  }
  for (const k of ['attacks', 'abilities']) {
    if (Array.isArray(out[k])) {
      out[k] = out[k].map((a) => ({ ...a, effect: a.effect ? cleanCardText(a.effect) : a.effect }));
    }
  }
  out.setId = c.set && c.set.id;
  // Marca de regulamentação sempre maiúscula (a TCGdex traz uma
  // promo mep com 'j' minúsculo; o formato compara 'J').
  if (typeof out.regulationMark === 'string') {
    const original = out.regulationMark;
    out.regulationMark = original.trim().toUpperCase();
    // mep-051: marca 'j' minúscula vinha com legal.standard=false;
    // corrigida a marca, a carta é legal no Padrão como as demais J.
    if (original !== out.regulationMark && out.legal) {
      out.legal = { ...out.legal, standard: true };
    }
  }
  // Correções conferidas na imagem real da carta (v0.12): a TCGdex
  // traz HP 50 no Pikachu SVP 190; a carta impressa tem HP 70
  // (mesmo texto dos Pikachu de Worlds SVP 225/MEP 093).
  if (out.id === 'svp-190') out.hp = 70;
  // Coleção Clássica (30th-c): a TCGdex não tem imagem dela em
  // nenhuma língua; guarda a base do fallback usado pelo jogo
  // (packs.js cardImageUrl completa /low.png|/high.png).
  // Mew RGB da 30th (v0.16.1): a TCGdex aponta p/ .../me/30th/R
  // (etc.), mas o arquivo nao existe no CDN (404 nas 6 linguas);
  // grava o scan real do Pokellector p/ nao voltar na reimportacao
  // (packs.js cardImageUrl tem o mesmo fallback p/ dados antigos).
  const MEW_RGB = {
    '30th-R': 'https://den-cards.pokellector.com/434/Mew.30C.R0.62189.png',
    '30th-G': 'https://den-cards.pokellector.com/434/Mew.30C.G0.62190.png',
    '30th-B': 'https://den-cards.pokellector.com/434/Mew.30C.B0.62191.png',
  };
  if (MEW_RGB[out.id]) out.image = MEW_RGB[out.id];
  if (out.setId === '30th-c' && !out.image) {
    out.image = 'https://data.eyevo.app/eyevo/v6/images/supplemental/' +
      `anniversary-2026-09-20/${out.id}`;
  }
  return out;
}

// Imagem real alternativa p/ promo sem imagem na TCGdex (v0.12:
// 144 das 223 H/I/J). Candidatos em ordem, só grava URL que
// responde 200 (HEAD) — nunca URL chutada quebrada nem arte criada:
// CDN do Limitless (mesmo padrão das Energias Básicas mee-*),
// pokemontcg.io e Serebii (Worlds/Illustration Contest, que não
// estão nas duas primeiras). Cache por id entre as línguas.
const cacheImagem = new Map();
async function imagemAlternativa(carta) {
  if (cacheImagem.has(carta.id)) return cacheImagem.get(carta.id);
  const set = String(carta.setId || '').toUpperCase();
  const num = String(carta.localId || '');
  const candidatos = [
    'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/' +
      `${set}/${set}_${num}_R_EN_LG.png`,
    `https://images.pokemontcg.io/${carta.setId}/${Number(num)}.png`,
    carta.setId === 'svp'
      ? `https://www.serebii.net/card/svpromos/${Number(num)}.jpg`
      : `https://www.serebii.net/card/megapromos/${Number(num)}.jpg`,
  ];
  let achada = null;
  for (const url of candidatos) {
    try {
      const r = await fetch(url, {
        method: 'HEAD', headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (r.ok) { achada = url; break; }
    } catch { /* tenta a próxima fonte */ }
  }
  cacheImagem.set(carta.id, achada);
  return achada;
}

// Com --marcas, o recorte é definido pelo catálogo EN (marca
// maiúscula na lista): as outras línguas importam os mesmos IDs,
// mesmo se a marca localizada vier ausente/diferente, e carta que
// falta numa língua entra com o texto em inglês.
let recorteEn = null; // Map id -> carta EN (só com --marcas)
if (MARCAS) {
  const setEn = await getJson(
    `https://api.tcgdex.net/v2/en/sets/${SET_ID}`);
  if (!setEn?.cards) {
    console.error(`Coleção ${SET_ID} não encontrada em en; nada feito.`);
    process.exit(1);
  }
  const detalhesEn = await mapLimit(setEn.cards, 8, (c) =>
    getJson(`https://api.tcgdex.net/v2/en/cards/${c.id}`).then(trimCard)
      .then((carta) => aplicarCorrecoesTexto('en', carta)));
  recorteEn = new Map(detalhesEn
    .filter((c) => c && MARCAS.includes(c.regulationMark))
    .map((c) => [c.id, c]));
  console.log(`${SET_ID}: recorte marcas ${MARCAS.join('/')} = ` +
    `${recorteEn.size} cartas (de ${setEn.cards.length} em en)`);
  // Resolve a imagem alternativa já no recorte EN; as línguas
  // herdam a mesma URL quando a localizada não tem imagem.
  await mapLimit([...recorteEn.values()].filter((c) => !c.image), 8,
    async (c) => { c.image = await imagemAlternativa(c); });
  const semImagem = [...recorteEn.values()].filter((c) => !c.image);
  if (semImagem.length) {
    console.log('SEM IMAGEM em fonte nenhuma: ' +
      semImagem.map((c) => c.id).join(', '));
  }
}

const colecoes = [];
let catalogoEn = null;

for (const lang of LANGS) {
  const set = await getJson(`https://api.tcgdex.net/v2/${lang.tcgdex}/sets/${SET_ID}`);
  if (!set || !set.cards) {
    console.log(`${lang.code}: coleção ${SET_ID} não encontrada, pulando (catálogo atual mantido)`);
    continue;
  }
  const lista = recorteEn
    ? set.cards.filter((c) => recorteEn.has(c.id))
    : set.cards;
  let details = await mapLimit(lista, 8, (c) =>
    getJson(`https://api.tcgdex.net/v2/${lang.tcgdex}/cards/${c.id}`).then(trimCard)
      .then((carta) => aplicarCorrecoesTexto(lang.code, carta)),
  );
  let emIngles = 0;
  if (recorteEn) {
    const porId = new Map(details.filter(Boolean).map((c) => [c.id, c]));
    details = [...recorteEn.values()].map((en) => {
      const localizada = porId.get(en.id);
      if (!localizada) { emIngles++; return structuredClone(en); }
      // Campos estruturais que faltarem na localizada vêm do EN
      // (imagem inclusive: sem ela o pop-up abriria sem foto).
      for (const k of ['image', 'dexId', 'evolveFrom', 'suffix',
        'trainerType', 'energyType', 'retreat', 'legal']) {
        if (localizada[k] === undefined || localizada[k] === null) {
          if (en[k] !== undefined) localizada[k] = structuredClone(en[k]);
        }
      }
      localizada.regulationMark = en.regulationMark;
      return localizada;
    });
  }
  // Mescla no catálogo existente: remove só as cartas antigas DESTA
  // coleção (reimportação) e mantém as demais coleções e as Energias
  // Básicas mee-001..008 já mescladas.
  const caminho = join(OUT, `cartas.${lang.code}.json`);
  const catalogo = lerJson(caminho, {});
  const antes = Object.keys(catalogo).length;
  for (const id of Object.keys(catalogo)) {
    // setId exato (v0.11.7): prefixo '30th-' apagaria também a
    // Coleção Clássica '30th-c-*' ao reimportar a Celebração.
    const setDaCarta = catalogo[id]?.setId ||
      id.slice(0, id.lastIndexOf('-'));
    if (setDaCarta === SET_ID) delete catalogo[id];
  }
  let ok = 0;
  for (const c of details) if (c) { catalogo[c.id] = c; ok++; }
  writeFileSync(caminho, JSON.stringify(catalogo));
  console.log(
    `${lang.code}: ${ok}/${recorteEn ? recorteEn.size : set.cards.length} ` +
    `cartas de "${set.name}" mescladas` +
    (recorteEn ? ` (${emIngles} em inglês, sem versão nesta língua)` : '') +
    ` (catálogo: ${antes} -> ${Object.keys(catalogo).length})`,
  );
  if (lang.code === 'en') catalogoEn = catalogo;
  colecoes.push({
    id: set.id,
    nome: { [lang.code]: set.name },
    lancamento: set.releaseDate,
    // Com recorte por marca, totalCartas é o que entrou no jogo
    // (ex.: svp 105 H/I, não as 226 da coleção inteira).
    totalCartas: recorteEn ? recorteEn.size
      : (set.cardCount && set.cardCount.total),
    logo: set.logo || null,
    simbolo: set.symbol || null,
  });
}

if (!colecoes.length) {
  console.error(`Nenhuma língua importou a coleção ${SET_ID}; nada foi alterado.`);
  process.exit(1);
}

// A TCGdex não traz evolveFrom nestas coleções; sem ele, evoluir nunca
// funciona. Completa pelo nome em inglês (o motor compara com o nome
// do catálogo en). Ampliar ao importar coleções novas.
const EVOLVE_FROM = {
  // me06 Delta Reign / Reinado Delta
  Masquerain: 'Surskit', Cacturne: 'Cacnea', Vespiquen: 'Combee',
  Floragato: 'Sprigatito', Dolliv: 'Smoliv', Arboliva: 'Dolliv',
  Arcanine: 'Growlithe', Magmortar: 'Magmar', Jellicent: 'Frillish',
  Electivire: 'Electabuzz', Jolteon: 'Eevee', Pawmo: 'Pawmi',
  Pawmot: 'Pawmo', Kilowattrel: 'Wattrel', Hypno: 'Drowzee',
  Sandslash: 'Sandshrew', Steelix: 'Onix', Nidorina: 'Nidoran♀',
  Nidoqueen: 'Nidorina', Ariados: 'Spinarak', Sharpedo: 'Carvanha',
  Liepard: 'Purrloin', 'Hakamo-o': 'Jangmo-o', 'Kommo-o': 'Hakamo-o',
  Altaria: 'Swablu', Fletchinder: 'Fletchling',
  // ex da me06: a TCGdex traz stage Basic e sem evolveFrom (errado,
  // conferido nas imagens das cartas na v0.5)
  'Mega Golisopod ex': 'Wimpod', 'Meowscarada ex': 'Floragato',
  'Mega Golurk ex': 'Golett', 'Zoroark ex': 'Zorua',
  'Mega Malamar ex': 'Inkay', 'Talonflame ex': 'Fletchinder',
  // me05 Pitch Black (nomes EN; a TCGdex já traz evolveFrom nesta
  // coleção, o mapa é rede de segurança para reimportação — Mega
  // Slowbro ex evolui direto de Slowpoke; Braixen, de quem Mega
  // Delphox ex evolui, não está na coleção)
  'Lurantis ex': 'Fomantis', Sinistcha: 'Poltchageist',
  'Mega Delphox ex': 'Braixen', Centiskorch: 'Sizzlipede',
  Armarouge: 'Charcadet', Seaking: 'Goldeen', 'Wailord ex': 'Wailmer',
  Brionne: 'Popplio', Primarina: 'Brionne', Palafin: 'Finizen',
  Manectric: 'Electrike', Charjabug: 'Grubbin', Vikavolt: 'Charjabug',
  Slowbro: 'Slowpoke', 'Mega Slowbro ex': 'Slowpoke',
  Banette: 'Shuppet', Lampent: 'Litwick',
  'Mega Chandelure ex': 'Lampent', Annihilape: 'Primeape',
  Primeape: 'Mankey', Cranidos: 'Antique Skull Fossil',
  Shieldon: 'Antique Armor Fossil', 'Rampardos ex': 'Cranidos',
  'Mega Excadrill ex': 'Drilbur', Mandibuzz: 'Vullaby',
  Malamar: 'Inkay', Thievul: 'Nickit', Mabosstiff: 'Maschiff',
  Bastiodon: 'Shieldon', Bronzong: 'Bronzor', Trumbeak: 'Pikipek',
  Toucannon: 'Trumbeak', Silvally: 'Type: Null',
};
if (catalogoEn) {
  for (const lang of LANGS) {
    const caminho = join(OUT, `cartas.${lang.code}.json`);
    try {
      const dados = JSON.parse(readFileSync(caminho, 'utf8'));
      for (const [id, carta] of Object.entries(dados)) {
        const nomeEn = catalogoEn[id]?.name;
        if (nomeEn && EVOLVE_FROM[nomeEn] && !carta.evolveFrom) {
          carta.evolveFrom = EVOLVE_FROM[nomeEn];
        }
        // Estágio dos ex da me06 (a TCGdex traz Basic para todos).
        const ESTAGIO_EX = {
          'Mega Golisopod ex': 1, 'Meowscarada ex': 2, 'Mega Golurk ex': 1,
          'Zoroark ex': 1, 'Mega Malamar ex': 1, 'Talonflame ex': 2,
        };
        if (ESTAGIO_EX[nomeEn]) {
          const rotulos = {
            'pt-BR': ['Estágio 1', 'Estágio 2'], en: ['Stage1', 'Stage2'],
            es: ['Fase 1', 'Fase 2'], fr: ['Niveau 1', 'Niveau 2'],
            de: ['Rang 1', 'Rang 2'], it: ['Livello 1', 'Livello 2'],
          };
          carta.stage = rotulos[lang.code][ESTAGIO_EX[nomeEn] - 1];
        }
        // Azurill: na carta é ataque de custo Incolor, não Habilidade.
        if (nomeEn === 'Azurill' && carta.abilities?.length) {
          const incolor = {
            'pt-BR': 'Incolor', en: 'Colorless', es: 'Incolora',
            fr: 'Incolore', de: 'Farblos', it: 'Incolore',
          }[lang.code];
          const ab = carta.abilities[0];
          delete carta.abilities;
          carta.attacks = [{ cost: [incolor], name: ab.name, effect: ab.effect }];
        }
      }
      writeFileSync(caminho, JSON.stringify(dados));
    } catch { /* língua não importada */ }
  }
}

// Mescla os nomes da coleção por língua num registro só e funde no
// colecoes.json existente (substitui o registro da mesma coleção),
// ordenado da mais nova para a mais antiga pela data de lançamento.
const colecao = colecoes.reduce((acc, c) => {
  if (!acc) return c;
  Object.assign(acc.nome, c.nome);
  return acc;
}, null);
const caminhoColecoes = join(OUT, 'colecoes.json');
const colecoesExistentes = lerJson(caminhoColecoes, []);
const todasColecoes = [
  ...colecoesExistentes.filter((c) => c.id !== colecao.id),
  colecao,
].sort((a, b) => String(b.lancamento || '').localeCompare(String(a.lancamento || '')));
writeFileSync(caminhoColecoes, JSON.stringify(todasColecoes, null, 2));
console.log(`colecoes.json: ${todasColecoes.map((c) => c.id).join(', ')} (mais nova primeiro)`);

// Decks iniciais simplificados a partir desta coleção: só Pokémon básicos
// (sem ex/Mega), Treinadores da coleção e Energias básicas grátis.
// SÓ gera se decks-iniciais.json ainda não existir: as listas atuais
// foram refeitas à mão e importar outra coleção não pode sobrescrevê-las.
const caminhoDecks = join(OUT, 'decks-iniciais.json');
if (existsSync(caminhoDecks)) {
  console.log('decks-iniciais.json já existe: mantido como está (não sobrescrito)');
} else if (catalogoEn) {
  function starterDeck(tipoEn, tipoPt, energiaId) {
    const cards = Object.values(catalogoEn).filter((c) => c.setId === SET_ID);
    const basics = cards
      .filter((c) => c.category === 'Pokemon' && c.stage === 'Basic' && !c.suffix)
      .sort((a, b) => a.localId.localeCompare(b.localId));
    const doTipo = basics.filter((c) => (c.types || []).includes(tipoEn));
    const incolores = basics.filter((c) => (c.types || []).includes('Colorless'));
    const pokemon = [];
    let totalPokemon = 0;
    const nomesPokemon = new Set();
    for (const c of [...doTipo, ...incolores]) {
      if (nomesPokemon.has(c.name)) continue; // outra impressão da mesma carta
      nomesPokemon.add(c.name);
      if (totalPokemon >= 20) break;
      const qtd = Math.min(4, 20 - totalPokemon);
      pokemon.push({ id: c.id, quantidade: qtd });
      totalPokemon += qtd;
    }
    const trainers = [];
    const nomesUsados = new Set();
    let totalTrainers = 0;
    for (const c of cards.filter((x) => x.category === 'Trainer').sort((a, b) => a.localId.localeCompare(b.localId))) {
      if (totalTrainers >= 16) break;
      if (nomesUsados.has(c.name)) continue;
      nomesUsados.add(c.name);
      trainers.push({ id: c.id, quantidade: 4 });
      totalTrainers += 4;
    }
    const energias = 60 - totalPokemon - totalTrainers;
    return {
      nome: `Deck inicial de ${tipoPt}`,
      tipo: tipoPt.toLowerCase(),
      cartas: [...pokemon, ...trainers, { id: energiaId, quantidade: energias }],
    };
  }

  const decks = {
    grama: starterDeck('Grass', 'Grama', 'mee-001'),
    fogo: starterDeck('Fire', 'Fogo', 'mee-002'),
    agua: starterDeck('Water', 'Água', 'mee-003'),
  };
  writeFileSync(caminhoDecks, JSON.stringify(decks, null, 2));
  for (const [k, d] of Object.entries(decks)) {
    const total = d.cartas.reduce((s, e) => s + e.quantidade, 0);
    console.log(`deck ${k}: ${total} cartas (${d.cartas.length} entradas)`);
  }
}
console.log('Importação concluída em jogo/data/');
