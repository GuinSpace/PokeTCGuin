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
    getJson(`https://api.tcgdex.net/v2/en/cards/${c.id}`).then(trimCard));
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
    getJson(`https://api.tcgdex.net/v2/${lang.tcgdex}/cards/${c.id}`).then(trimCard),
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
