// Decks competitivos reais (v0.12): biblioteca offline, importação e
// exportação de decklist em texto no formato Pokémon TCG Live /
// Limitless ("quantidade nome CÓDIGO número", seções Pokémon /
// Treinador / Energia).
//
// Resolução p/ IDs do catálogo, nesta ordem, sem inventar substituto:
//   1. código da coleção + número exatos;
//   2. nome (em qualquer língua do catálogo) + número;
//   3. nome único no catálogo (ou reimpressão equivalente mais nova
//      do Padrão, quando o nome aparece em várias coleções) — mas,
//      com código+número informados, nome sozinho não resolve
//      Pokémon (espécie não é identidade; ver resolverCarta);
//   4. Energia Básica pelo nome, em qualquer língua.
// Linha que não resolve é RELATADA (nunca descartada em silêncio) e a
// lista fica marcada como aguardando — não entra como jogável.

import { validateDeck, isBasicEnergyEntry } from './decks.js';
import { cardFormats } from './format.js';
import { collectionCount } from './packs.js';

// Código impresso/PTCGL -> setId interno do catálogo. Inclui códigos
// de coleções fora do catálogo (ex.: SVI): carta dessas coleções só
// resolve se houver reimpressão equivalente no catálogo pelo nome;
// senão a linha é relatada como não resolvida.
export const CODIGO_PARA_SET = {
  TEF: 'sv05', TWM: 'sv06', SCR: 'sv07', SSP: 'sv08', JTG: 'sv09',
  DRI: 'sv10', MEG: 'me01', PFL: 'me02', ASC: 'me02.5', POR: 'me03',
  CRI: 'me04', PBL: 'me05', DLR: 'me06', '30TH': '30th',
  // 30C é o código da Celebração de 30 Anos nas listas do
  // Limitless (ex.: Mew ex 30C 66); 30THC é código interno da
  // Coleção Clássica, só p/ exportar/importar não colidir com a
  // Celebração (as duas exportavam 30TH e a clássica voltava como
  // carta da Celebração de mesmo número — auditoria v0.12.1).
  '30C': '30th', '30THC': '30th-c',
  // Apelidos que aparecem em listas antigas/ferramentas:
  MEW: 'me01', OBF: 'sv03', PAF: 'sv04.5', PAR: 'sv04', PAL: 'sv02',
  SVI: 'sv01', SFA: 'sv06.5', PRE: 'sv08.5', BLK: 'sv10.5b',
  WHT: 'sv10.5w',
  // Promos Black Star (v0.12): SVP/MEP são os códigos do Live e do
  // Limitless; PR-SV/PR-ME são as variantes impressas antigas que
  // ainda aparecem em listas exportadas de outras ferramentas.
  SVP: 'svp', MEP: 'mep', 'PR-SV': 'svp', 'PR-ME': 'mep',
  SVE: 'mee', MEE: 'mee', ENE: 'mee',
};
export const SET_PARA_CODIGO = {
  sv05: 'TEF', 'sv06.5': 'SFA', sv06: 'TWM', sv07: 'SCR',
  sv08: 'SSP', 'sv08.5': 'PRE', sv09: 'JTG', sv10: 'DRI',
  'sv10.5b': 'BLK', 'sv10.5w': 'WHT',
  me01: 'MEG', me02: 'PFL', 'me02.5': 'ASC',
  me03: 'POR', me04: 'CRI', me05: 'PBL', me06: 'DLR',
  '30th': '30TH', '30th-c': '30THC', mee: 'SVE',
  svp: 'SVP', mep: 'MEP',
};

const norm = (s) => String(s ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

// Energia Básica por nome, nas línguas do jogo + inglês do Live.
const ENERGIA_BASICA_POR_NOME = (() => {
  const tipos = [
    ['mee-001', ['grass', 'grama', 'planta', 'plante', 'pflanze', 'erba']],
    ['mee-002', ['fire', 'fogo', 'fuego', 'feu', 'feuer', 'fuoco']],
    ['mee-003', ['water', 'agua', 'eau', 'wasser', 'acqua']],
    ['mee-004', ['lightning', 'eletrico', 'electrico', 'electrique',
      'elektro', 'elettro', 'electric']],
    ['mee-005', ['psychic', 'psiquico', 'psychique', 'psycho']],
    ['mee-006', ['fighting', 'lutador', 'lucha', 'combat', 'kampf',
      'lotta']],
    ['mee-007', ['darkness', 'sombrio', 'oscuro', 'obscurite',
      'finsternis', 'oscurita', 'dark']],
    ['mee-008', ['metal', 'metalica', 'metall']],
  ];
  const mapa = new Map();
  for (const [id, palavras] of tipos) {
    for (const p of palavras) {
      mapa.set(`${p} energy`, id);
      mapa.set(`energia ${p}`, id);
      mapa.set(`energie ${p}`, id);
      mapa.set(`${p}-energie`, id);
      mapa.set(`${p} energia`, id);
    }
  }
  // Nomes completos mais comuns no Live/Limitless:
  mapa.set('basic grass energy', 'mee-001');
  mapa.set('basic fire energy', 'mee-002');
  mapa.set('basic water energy', 'mee-003');
  mapa.set('basic lightning energy', 'mee-004');
  mapa.set('basic psychic energy', 'mee-005');
  mapa.set('basic fighting energy', 'mee-006');
  mapa.set('basic darkness energy', 'mee-007');
  mapa.set('basic metal energy', 'mee-008');
  return mapa;
})();

// Índice de resolução a partir dos catálogos por língua:
// catalogos: { 'pt-BR': {id: carta}, en: {...}, ... }
export function indiceCatalogo(catalogos) {
  const porSetNumero = new Map(); // "sv08|123" -> id
  const porNome = new Map(); // nome normalizado -> Set de ids
  const porNomeNumero = new Map(); // "nome|123" -> Set de ids
  const cartas = {};
  for (const catalogo of Object.values(catalogos || {})) {
    for (const [id, carta] of Object.entries(catalogo || {})) {
      if (!cartas[id]) cartas[id] = carta;
      const numero = String(carta.localId ?? id.split('-').pop())
        .replace(/^0+(?=\d)/, '');
      const setId = carta.setId || id.slice(0, id.lastIndexOf('-'));
      porSetNumero.set(`${setId}|${numero}`, id);
      const nome = norm(carta.name);
      if (!nome) continue;
      if (!porNome.has(nome)) porNome.set(nome, new Set());
      porNome.get(nome).add(id);
      const chave = `${nome}|${numero}`;
      if (!porNomeNumero.has(chave)) porNomeNumero.set(chave, new Set());
      porNomeNumero.get(chave).add(id);
    }
  }
  return { porSetNumero, porNome, porNomeNumero, cartas };
}

function melhorReimpressao(ids, cartas) {
  // Entre reimpressões do mesmo nome: prefere Padrão, depois a
  // coleção mais nova pelo id (me06 > me05 > ... > sv05).
  const lista = [...ids];
  const peso = (id) => {
    const carta = cartas[id];
    const padrao = carta && cardFormats(carta).padrao ? 1000 : 0;
    const set = carta?.setId || '';
    const ordem = ['svp', 'mep', 'sv05', 'sv06', 'sv06.5', 'sv07', 'sv08',
      'sv08.5', 'sv09', 'sv10', 'sv10.5b', 'sv10.5w',
      'me01', 'me02', 'me02.5', '30th', '30th-c', 'me03', 'me04',
      'me05', 'me06'].indexOf(set);
    return padrao + ordem;
  };
  return lista.sort((a, b) => peso(b) - peso(a))[0] || null;
}

export function resolverCarta({ nome, codigo, numero }, indice) {
  const num = numero != null
    ? String(numero).replace(/^0+(?=\d)/, '') : null;
  const nomeNorm = norm(nome);
  // 1) Código + número exatos.
  if (codigo && num) {
    const setId = CODIGO_PARA_SET[String(codigo).toUpperCase()];
    if (setId) {
      const id = indice.porSetNumero.get(`${setId}|${num}`);
      if (id) return { id, via: 'codigo' };
    }
  }
  // Energia Básica pelo nome (código SVE/MEE ou sem código).
  const energia = ENERGIA_BASICA_POR_NOME.get(nomeNorm);
  if (energia) return { id: energia, via: 'energia' };
  // 2) Nome + número.
  if (nomeNorm && num) {
    const ids = indice.porNomeNumero.get(`${nomeNorm}|${num}`);
    if (ids?.size) {
      return { id: melhorReimpressao(ids, indice.cartas), via: 'nomeNumero' };
    }
  }
  // 3) Nome (único ou reimpressão equivalente). Com código+número
  // informados e sem casamento exato/nome+número, nome sozinho NÃO
  // resolve Pokémon: nome de Pokémon é espécie, não identidade da
  // carta — era assim que "Genesect SFA 40" (antes de a sv06.5
  // entrar no catálogo) virava o Genesect de outra coleção, carta
  // diferente, em 19 das 50 listas da biblioteca (auditoria
  // v0.12.1). Treinador/Energia pelo nome continua valendo: o nome
  // identifica a carta e a reimpressão é equivalente (ex.:
  // Pokégear 3.0 SVI 186 -> sv10.5b-084). Sem código+número (só o
  // nome digitado), a resolução pelo nome segue como era.
  if (nomeNorm) {
    const ids = indice.porNome.get(nomeNorm);
    if (ids?.size) {
      const id = melhorReimpressao(ids, indice.cartas);
      const categoria = norm(indice.cartas[id]?.category || '');
      if (codigo && num && categoria.startsWith('pok')) return null;
      return { id, via: 'nome' };
    }
  }
  return null;
}

const SECOES = [
  [/^(pok[eé]mon|pokemon)\b/i, 'pokemon'],
  [/^(treinador|trainer|entrenador|dresseur|trainerkarte|allenatore)\b/i,
    'treinador'],
  [/^(energia|energy|energie|energ[ií]a)\b/i, 'energia'],
];

// Parser tolerante de decklist em texto. Aceita:
//   Pokémon: 12   /   Trainer: 34   /   Energy: 14   (seções, com ou
//   sem contagem) e linhas "4 Nome COD 123", "4 Nome 123",
//   "4 Nome" e "Nome x4". Linhas vazias e comentários (#, //) são
//   ignorados; qualquer outra linha não entendida é relatada.
// -> { cartas: [{id, quantidade}], naoResolvidas: [{linha, texto,
//      quantidade, nome, codigo, numero}], totalDeclarado }
export function importarDecklistTexto(texto, catalogos) {
  const indice = indiceCatalogo(catalogos);
  const porId = new Map();
  const naoResolvidas = [];
  let totalDeclarado = 0;
  const linhas = String(texto ?? '').split(/\r?\n/);
  linhas.forEach((bruta, i) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('#') || linha.startsWith('//')) return;
    if (SECOES.some(([re]) => re.test(linha)) &&
        !/^\d+\s/.test(linha)) return; // cabeçalho de seção
    if (/^total\b/i.test(linha)) return;
    let m = linha.match(/^(\d+)\s*[x×]?\s+(.+)$/i) ||
      linha.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
    let quantidade;
    let resto;
    if (m && /^\d/.test(linha)) {
      quantidade = Number(m[1]); resto = m[2].trim();
    } else if (m) {
      resto = m[1].trim(); quantidade = Number(m[2]);
    } else {
      naoResolvidas.push({ linha: i + 1, texto: linha,
        quantidade: 0, nome: linha, codigo: null, numero: null });
      return;
    }
    totalDeclarado += quantidade;
    // "Nome COD 123" / "Nome 123" / "Nome"
    let nome = resto;
    let codigo = null;
    let numero = null;
    // Código de coleção vem em maiúsculas no Live/Limitless; exigir
    // isso evita ler o "ex" de "Dragapult ex 130" como código.
    // Código pode começar com dígito (30C/30TH/30THC — sem isso,
    // exportar e reimportar quebrava em 8 das 50 listas, auditoria
    // v0.12.1), mas precisa ter letra (senão "3.0" do Pokégear 3.0
    // viraria código) e pelo menos 3 caracteres (senão o "EX" de
    // "Genesect EX 4" viraria código); VMAX/VSTAR são sufixo do
    // nome, não código.
    const comCodigo = resto.match(
      /^(.+?)\s+(PR-(?:SV|ME)|(?!(?:VMAX|VSTAR)(?=\s))(?=[A-Z0-9.]*[A-Z])[A-Z0-9][A-Z0-9.]{2,5})\s+(\d{1,3}[a-z]?)$/);
    const soNumero = resto.match(/^(.+?)\s+(\d{1,3}[a-z]?)$/);
    if (comCodigo) {
      nome = comCodigo[1].trim();
      codigo = comCodigo[2].toUpperCase();
      numero = comCodigo[3];
    } else if (soNumero) {
      nome = soNumero[1].trim();
      numero = soNumero[2];
    }
    const resolvida = resolverCarta({ nome, codigo, numero }, indice);
    if (!resolvida) {
      naoResolvidas.push({ linha: i + 1, texto: linha,
        quantidade, nome, codigo, numero });
      return;
    }
    porId.set(resolvida.id,
      (porId.get(resolvida.id) || 0) + quantidade);
  });
  const cartas = [...porId.entries()]
    .map(([id, quantidade]) => ({ id, quantidade }))
    .sort((a, b) => a.id.localeCompare(b.id));
  return { cartas, naoResolvidas, totalDeclarado };
}

// Exporta no mesmo formato texto (seções + código/número), usando os
// nomes do catálogo da língua pedida (padrão inglês, como no Live).
export function exportarDecklistTexto(cartas, catalogos,
  { lingua = 'en', rotulos = null } = {}) {
  const catalogo = catalogos?.[lingua] || catalogos?.en || {};
  const secoes = { pokemon: [], treinador: [], energia: [] };
  for (const e of cartas || []) {
    const carta = catalogo[e.id] || catalogos?.en?.[e.id];
    if (!carta) continue;
    const categoria = String(carta.category || '').toLowerCase();
    const secao = categoria.startsWith('pok') ? 'pokemon'
      : categoria === 'energy' ? 'energia' : 'treinador';
    const setId = carta.setId || e.id.slice(0, e.id.lastIndexOf('-'));
    const codigo = SET_PARA_CODIGO[setId] || setId.toUpperCase();
    const numero = String(carta.localId ?? e.id.split('-').pop())
      .replace(/^0+(?=\d)/, '');
    secoes[secao].push({ quantidade: e.quantidade,
      texto: `${e.quantidade} ${carta.name} ${codigo} ${numero}`,
      nome: carta.name });
  }
  const rot = rotulos || { pokemon: 'Pokémon', treinador: 'Trainer',
    energia: 'Energy' };
  const partes = [];
  for (const secao of ['pokemon', 'treinador', 'energia']) {
    const itens = secoes[secao]
      .sort((a, b) => a.nome.localeCompare(b.nome));
    if (!itens.length) continue;
    const total = itens.reduce((s, i) => s + i.quantidade, 0);
    partes.push(`${rot[secao]}: ${total}`,
      ...itens.map((i) => i.texto), '');
  }
  return partes.join('\n').trim() + '\n';
}

// Uma lista da biblioteca só é jogável se: 60 cartas válidas pelas
// regras, todos os IDs no catálogo e nenhuma carta sem suporte no
// motor. `semSuporte(id)` é injetado p/ não acoplar ao effects.js.
export function avaliarListaCompetitiva(lista, { cardsById = {},
  semSuporte = () => false } = {}) {
  const cartas = lista?.cartas || [];
  const v = validateDeck(cartas, { cardsById });
  const desconhecidas = cartas
    .filter((e) => !cardsById[e.id] &&
      !String(e.id).startsWith('energia-basica-'))
    .map((e) => e.id);
  const semSuporteIds = cartas
    .filter((e) => cardsById[e.id] && semSuporte(e.id))
    .map((e) => e.id);
  const jogavel = v.valido && !desconhecidas.length &&
    !semSuporteIds.length;
  return { jogavel, valido: v.valido, selo: v.selo, total: v.total,
    erros: v.erros, desconhecidas, semSuporte: semSuporteIds };
}

// Quanto da lista ele já tem (v0.12.4, pedido dele): cópias
// possuídas até o necessário de cada carta, sobre o total da lista.
// Energia Básica é grátis e conta como possuída. Sem coleção
// (nenhuma carreira), só as Energias contam.
// -> { possuidas, necessarias, faltam, percentual }
export function posseListaCompetitiva(cartas, { cardsById = {},
  colecao = null } = {}) {
  const porId = new Map();
  for (const e of cartas || []) {
    if (!e?.id) continue;
    const qtd = Math.max(0, Math.floor(Number(e.quantidade) || 0));
    if (qtd) porId.set(e.id, (porId.get(e.id) || 0) + qtd);
  }
  let possuidas = 0;
  let necessarias = 0;
  for (const [id, noDeck] of porId) {
    necessarias += noDeck;
    possuidas += isBasicEnergyEntry(id, cardsById[id])
      ? noDeck
      : Math.min(noDeck, collectionCount(colecao, id));
  }
  return {
    possuidas, necessarias,
    faltam: necessarias - possuidas,
    percentual: necessarias
      ? Math.round((possuidas / necessarias) * 100) : 0,
  };
}

// Cartas principais do arquétipo (v0.13): frequência nas listas +
// cópias. NÚCLEO = carta presente na maioria das listas do
// arquétipo (mais da metade); AJUSTE = o resto (escolha de cada
// jogador). Cópias recomendadas = moda das quantidades nas listas
// em que ela aparece (empate: a maior). Ordenação: núcleo primeiro,
// depois frequência, cópias recomendadas e id — a mesma ordem na
// tela e no deck-base. Arquétipo de 1 lista: tudo é núcleo (a
// lista inteira é a referência que existe).
// -> [{ id, listasPresente, totalListas, frequencia,
//       copiasRecomendadas, copiasMedia, nucleo }]
export function cartasPrincipaisArquetipo(listas) {
  const doArquetipo = (listas || []).filter((l) => l?.cartas?.length);
  const totalListas = doArquetipo.length;
  const porId = new Map();
  for (const lista of doArquetipo) {
    const nesta = new Map();
    for (const e of lista.cartas) {
      if (!e?.id) continue;
      const qtd = Math.max(0, Math.floor(Number(e.quantidade) || 0));
      if (qtd) nesta.set(e.id, (nesta.get(e.id) || 0) + qtd);
    }
    for (const [id, qtd] of nesta) {
      const agg = porId.get(id) ||
        { id, listasPresente: 0, quantidades: [] };
      agg.listasPresente++;
      agg.quantidades.push(qtd);
      porId.set(id, agg);
    }
  }
  return [...porId.values()].map((agg) => {
    const contagem = new Map();
    for (const qtd of agg.quantidades) {
      contagem.set(qtd, (contagem.get(qtd) || 0) + 1);
    }
    const copiasRecomendadas = [...contagem.entries()]
      .sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    return {
      id: agg.id,
      listasPresente: agg.listasPresente,
      totalListas,
      frequencia: totalListas ? agg.listasPresente / totalListas : 0,
      copiasRecomendadas,
      copiasMedia: agg.quantidades.reduce((s, q) => s + q, 0) /
        agg.quantidades.length,
      nucleo: agg.listasPresente * 2 > totalListas,
    };
  }).sort((a, b) => Number(b.nucleo) - Number(a.nucleo) ||
    b.frequencia - a.frequencia ||
    b.copiasRecomendadas - a.copiasRecomendadas ||
    a.id.localeCompare(b.id));
}

// % só do núcleo (v0.13): posse das cópias recomendadas das cartas
// do núcleo, separada da % da lista inteira. Energia Básica conta
// como possuída (posseListaCompetitiva).
export function posseNucleoArquetipo(listas, { cardsById = {},
  colecao = null } = {}) {
  const nucleo = cartasPrincipaisArquetipo(listas)
    .filter((p) => p.nucleo)
    .map((p) => ({ id: p.id, quantidade: p.copiasRecomendadas }));
  return posseListaCompetitiva(nucleo, { cardsById, colecao });
}

// Deck-base a partir das principais que ele já tem (v0.13): núcleo
// nas cópias recomendadas, limitado ao que ele possui (Energia
// Básica é grátis, entra inteira), teto de 60 e de cópias por nome
// (ACE SPEC 1 no total). O que falta do núcleo NÃO entra — o deck
// nasce incompleto e marcado pelas regras vigentes (total < 60
// e/ou faltantes), editável p/ ele completar com ajustes.
// -> [{ id, quantidade }]
export function deckBaseDoNucleo(listas, { cardsById = {},
  colecao = null } = {}) {
  const principais = cartasPrincipaisArquetipo(listas)
    .filter((p) => p.nucleo);
  const cartas = [];
  const porNome = new Map();
  let total = 0;
  let aceSpec = 0;
  for (const p of principais) {
    if (total >= 60) break;
    const card = cardsById[p.id];
    const basica = isBasicEnergyEntry(p.id, card);
    let qtd = basica ? p.copiasRecomendadas
      : Math.min(p.copiasRecomendadas, collectionCount(colecao, p.id));
    if (!basica && card) {
      const nome = card.name || p.id;
      const limiteNome = /ace spec/i.test(card.rarity || '') ? 1 : 4;
      qtd = Math.min(qtd, Math.max(0, limiteNome - (porNome.get(nome) || 0)));
      if (/ace spec/i.test(card.rarity || '')) {
        qtd = Math.min(qtd, Math.max(0, 1 - aceSpec));
      }
      porNome.set(nome, (porNome.get(nome) || 0) + qtd);
      if (/ace spec/i.test(card.rarity || '')) aceSpec += qtd;
    }
    qtd = Math.min(qtd, 60 - total);
    if (qtd > 0) {
      cartas.push({ id: p.id, quantidade: qtd });
      total += qtd;
    }
  }
  return cartas;
}

// Agrupa a biblioteca por arquétipo, preservando a ordem do arquivo
// (mais relevante primeiro) e só com listas jogáveis quando pedido.
export function agruparPorArquetipo(listas) {
  const grupos = new Map();
  for (const lista of listas || []) {
    const chave = lista.arquetipoId || lista.arquetipo || lista.id;
    if (!grupos.has(chave)) {
      grupos.set(chave, { id: chave, nome: lista.arquetipo || chave,
        listas: [] });
    }
    grupos.get(chave).listas.push(lista);
  }
  return [...grupos.values()];
}

// Chave de deduplicação p/ o atualizador: mesmo torneio + jogador +
// colocação, ou mesma lista exata de cartas.
export function chaveListaCompetitiva(lista) {
  const cartas = [...(lista?.cartas || [])]
    .map((e) => `${e.id}x${e.quantidade}`).sort().join(',');
  return `${norm(lista?.torneio)}|${norm(lista?.jogador)}|` +
    `${lista?.colocacao ?? ''}|${cartas}`;
}

// Identidade estável de uma lista (v0.15.1, bug dos 16 decks
// repetidos ao resetar): a chave antiga dependia do NOME do
// torneio exatamente como veio da fonte. Se o organizador renomeia
// o torneio depois (ou a biblioteca embutida guardou o nome de um
// jeito e a API devolve de outro), o top 16 inteiro voltava como
// "novo" — 16 listas repetidas de uma vez. Agora a mesma lista é
// reconhecida por QUALQUER uma destas chaves, da mais forte p/ a
// mais fraca:
//   id gravado; torneio+jogador+colocação; jogador+colocação+data;
//   jogador+cartas exatas (mesmo jogador, mesmas 60 cartas, é a
//   mesma lista mesmo com torneio renomeado); colocação+cartas
//   exatas+data.
// Cartas exatas SOZINHAS não são chave: dois jogadores podem jogar
// as mesmas 60 cartas no mesmo torneio e são listas diferentes.
const normForte = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
function cartasChave(lista) {
  const porId = new Map();
  for (const e of lista?.cartas || []) {
    if (!e?.id) continue;
    const qtd = Math.max(0, Math.floor(Number(e.quantidade) || 0));
    if (qtd) porId.set(e.id, (porId.get(e.id) || 0) + qtd);
  }
  return [...porId.entries()].map(([id, q]) => `${id}x${q}`)
    .sort().join(',');
}
export function chavesListaCompetitiva(lista) {
  const chaves = [];
  const jogador = normForte(lista?.jogador);
  const torneio = normForte(lista?.torneio);
  const colocacao = lista?.colocacao ?? '';
  const data = String(lista?.data || '').slice(0, 10);
  const cartas = cartasChave(lista);
  if (lista?.id) chaves.push(`id:${lista.id}`);
  if (torneio && jogador && colocacao !== '') {
    chaves.push(`tjc:${torneio}|${jogador}|${colocacao}`);
  }
  if (jogador && colocacao !== '' && data) {
    chaves.push(`jcd:${jogador}|${colocacao}|${data}`);
  }
  if (jogador && cartas) chaves.push(`jcartas:${jogador}|${cartas}`);
  if (colocacao !== '' && data && cartas) {
    chaves.push(`cdcartas:${colocacao}|${data}|${cartas}`);
  }
  if (!chaves.length) chaves.push(`chave:${chaveListaCompetitiva(lista)}`);
  return chaves;
}

// Remove repetidas mantendo a primeira ocorrência (a embutida / a
// já guardada vence a cópia que chegou depois). Vale p/ leitura e
// gravação: arquivo já duplicado se limpa sozinho ao ser lido.
export function deduplicarListasCompetitivas(listas) {
  const vistas = new Set();
  const limpas = [];
  for (const lista of listas || []) {
    if (!lista) continue;
    const chaves = chavesListaCompetitiva(lista);
    if (chaves.some((c) => vistas.has(c))) continue;
    for (const c of chaves) vistas.add(c);
    limpas.push(lista);
  }
  return limpas;
}

// ---------- Atualização online (Limitless) ----------
// Converte uma decklist da API em cartas do catálogo. Formatos
// aceitos (tolerante): texto Live/Limitless; lista de itens
// {count|quantidade, set|colecao, number|numero, name|nome}; ou
// objeto com seções pokemon/trainer/energy de itens assim.
// Linha que não resolve vira naoResolvida — nunca substituto.
export function cartasDeDecklistLimitless(decklist, catalogos) {
  if (!decklist) return { cartas: [], naoResolvidas: [] };
  if (typeof decklist === 'string') {
    const r = importarDecklistTexto(decklist, catalogos);
    return { cartas: r.cartas,
      naoResolvidas: r.naoResolvidas.map((n) => n.texto || String(n)) };
  }
  const itens = [];
  const juntar = (arr) => { if (Array.isArray(arr)) itens.push(...arr); };
  if (Array.isArray(decklist)) juntar(decklist);
  else {
    juntar(decklist.pokemon); juntar(decklist.trainer);
    juntar(decklist.energy); juntar(decklist.cards);
    juntar(decklist.cartas);
  }
  const indice = indiceCatalogo(catalogos);
  const porId = new Map();
  const naoResolvidas = [];
  for (const item of itens) {
    if (!item || typeof item !== 'object') continue;
    const quantidade = Number(item.count ?? item.quantidade ??
      item.quantity ?? 1) || 1;
    const nome = item.name || item.nome || '';
    const codigo = item.set || item.colecao || item.setCode || '';
    const numero = item.number ?? item.numero ?? '';
    const id = resolverCarta({ nome, codigo, numero }, indice)?.id;
    if (!id) {
      naoResolvidas.push(
        `${quantidade} ${nome} ${codigo} ${numero}`.trim());
      continue;
    }
    porId.set(id, (porId.get(id) || 0) + quantidade);
  }
  return {
    cartas: [...porId.entries()].map(([id, quantidade]) =>
      ({ id, quantidade })),
    naoResolvidas,
  };
}

function hashCurto(texto) {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) {
    h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

// Standing da API + torneio -> lista do jogo (ou null sem decklist).
export function listaDeStandingLimitless(torneio, standing, catalogos) {
  if (!standing?.decklist) return null;
  const { cartas, naoResolvidas } =
    cartasDeDecklistLimitless(standing.decklist, catalogos);
  const total = cartas.reduce((s, c) => s + c.quantidade, 0) +
    naoResolvidas.reduce((s, l) => s + (parseInt(l, 10) || 0), 0);
  if (!cartas.length && !naoResolvidas.length) return null;
  const jogador = standing.name || standing.player?.name ||
    standing.player || '—';
  const nomeTorneio = torneio?.name || torneio?.nome || 'Limitless TCG';
  const data = String(torneio?.date || torneio?.data ||
    torneio?.startDate || '').slice(0, 10);
  const colocacao = standing.placing ?? standing.place ??
    standing.colocacao ?? null;
  const arquetipo = standing.deck?.name || standing.archetype ||
    standing.arquetipo || 'Outro';
  const lista = {
    id: '', arquetipo, jogador, torneio: nomeTorneio, data,
    colocacao, cartas, naoResolvidas,
    aguardando: naoResolvidas.length > 0 || total !== 60,
    fonte: 'Limitless TCG',
  };
  lista.id = `lim-${hashCurto(chaveListaCompetitiva(lista))}`;
  return lista;
}

// Mescla sem duplicar (qualquer chave estável igual = mesma
// lista; ver chavesListaCompetitiva). As existentes também são
// deduplicadas entre si (v0.15.1): antes elas entravam como
// estavam, então um arquivo já duplicado nunca se limpava e cada
// reset/atualização mantinha as cópias. Retorna as realmente
// novas p/ a tela mostrar o resultado da atualização.
export function mesclarListasCompetitivas(existentes, novas) {
  const base = deduplicarListasCompetitivas(existentes);
  const vistas = new Set(base.flatMap(chavesListaCompetitiva));
  const adicionadas = [];
  for (const lista of novas || []) {
    if (!lista) continue;
    const chaves = chavesListaCompetitiva(lista);
    if (chaves.some((c) => vistas.has(c))) continue;
    for (const c of chaves) vistas.add(c);
    adicionadas.push(lista);
  }
  return { listas: [...base, ...adicionadas], adicionadas };
}

// Erro de atualização classificado p/ a tela distinguir a causa
// sem jargão (v0.12.4): tipo 'rede' (não chegou na fonte), 'fonte'
// (a fonte respondeu erro, ex.: HTTP 429/500) ou 'resposta' (veio
// algo que não é a lista esperada). detalhe é o código/status cru,
// p/ ele poder me mandar o que apareceu.
export function erroAtualizacaoListas(tipo, detalhe = '') {
  const erro = new Error(`atualizar listas: ${tipo}` +
    (detalhe ? ` (${detalhe})` : ''));
  erro.tipoAtualizacao = tipo;
  erro.detalheAtualizacao = String(detalhe || '');
  return erro;
}

// Busca listas recentes: torneios Padrão mais recentes com
// decklists, top `top` de cada um. fetchFn(caminho) -> JSON
// (no jogo: platform.fetchLimitless; em teste: simulado).
export async function buscarListasLimitless(fetchFn, catalogos, {
  limiteTorneios = 50, maxTorneios = 12, top = 16,
} = {}) {
  const torneiosBrutos = await fetchFn(
    `/api/tournaments?game=PTCG&format=STANDARD&limit=${limiteTorneios}`);
  if (!Array.isArray(torneiosBrutos) &&
      !Array.isArray(torneiosBrutos?.tournaments)) {
    throw erroAtualizacaoListas('resposta', 'torneios');
  }
  const torneios = (Array.isArray(torneiosBrutos)
    ? torneiosBrutos : torneiosBrutos.tournaments)
    .filter((t) => t && (t.id ?? t._id) && (t.players ?? 999) >= 100)
    .sort((a, b) => String(b.date || b.startDate || '')
      .localeCompare(String(a.date || a.startDate || '')));
  const listas = [];
  const usados = [];
  let ultimoErro = null;
  for (const torneio of torneios) {
    if (usados.length >= maxTorneios) break;
    let standings;
    try {
      standings = await fetchFn(
        `/api/tournaments/${torneio.id ?? torneio._id}/standings`);
    } catch (e) { ultimoErro = e; continue; }
    if (!Array.isArray(standings) &&
        !Array.isArray(standings?.standings)) {
      ultimoErro = erroAtualizacaoListas('resposta', 'standings');
      continue;
    }
    const linhas = (Array.isArray(standings)
      ? standings : standings.standings)
      .filter((s) => s?.decklist)
      .sort((a, b) => (a.placing ?? a.place ?? 999) -
        (b.placing ?? b.place ?? 999))
      .slice(0, top);
    if (!linhas.length) continue;
    usados.push(torneio.name || torneio.nome || String(torneio.id));
    for (const standing of linhas) {
      const lista = listaDeStandingLimitless(torneio, standing, catalogos);
      if (lista) listas.push(lista);
    }
  }
  // Nenhum torneio rendeu lista e houve erro no caminho: é falha,
  // não "biblioteca atualizada" (antes o erro era engolido aqui).
  if (!usados.length && ultimoErro) throw ultimoErro;
  return { listas, torneios: usados };
}
