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

import {
  validateDeck, isBasicEnergyEntry, isAceSpec,
} from './decks.js';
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

// ---------- Saneamento de dados malformados ----------
// Listas guardadas (save/) e respostas da rede podem vir com tipos
// errados, NaN/Infinity, listas gigantes ou IDs desconhecidos:
// nada disso pode derrubar a tela nem virar número absurdo na
// posse/núcleo. Quantidade legítima de decklist é <= 60; o teto
// generoso só corta o absurdo (1e308 somava p/ Infinity e a %
// virava NaN).
const QTD_MAX = 9999;
const ehObjeto = (v) => Boolean(v) && typeof v === 'object' &&
  !Array.isArray(v);
const textoSeguro = (v) => (typeof v === 'string' ? v
  : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
function quantidadeSegura(v) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, QTD_MAX) : 0;
}
// Entradas [{id, quantidade}] saneadas e mescladas por id; entrada
// inválida (não-objeto, sem id, quantidade <= 0/não-numérica) é
// contada em `invalidas` p/ quem precisa reprovar a lista inteira
// (avaliarListaCompetitiva) em vez de fingir que ela não existia.
function entradasSeguras(cartas) {
  const porId = new Map();
  let invalidas = 0;
  for (const e of Array.isArray(cartas) ? cartas : []) {
    const id = ehObjeto(e) ? textoSeguro(e.id).trim() : '';
    const qtd = ehObjeto(e) ? quantidadeSegura(e.quantidade) : 0;
    if (!id || !qtd) { invalidas++; continue; }
    porId.set(id, Math.min(QTD_MAX, (porId.get(id) || 0) + qtd));
  }
  return {
    cartas: [...porId.entries()]
      .map(([id, quantidade]) => ({ id, quantidade })),
    invalidas,
  };
}
// collectionCount lança se a coleção for primitiva (save editado);
// aqui coleção não-objeto conta 0 e o resultado é saneado.
function contagemColecao(colecao, id) {
  if (!colecao || (typeof colecao !== 'object' &&
      typeof colecao !== 'function')) return 0;
  try {
    return quantidadeSegura(collectionCount(colecao, id));
  } catch { return 0; }
}
// Energia Básica grátis só a de verdade: carta conhecida básica ou
// o apelido antigo energia-basica-*. mee-* desconhecida (mee-999)
// é carta desconhecida e também falta — igual a
// cartasFaltantesDeck (antes a posse contava mee-999 como 100%).
const ehBasicaConhecida = (id, card) =>
  Boolean(card || String(id).startsWith('energia-basica-')) &&
  isBasicEnergyEntry(id, card);
const numeroNorm = (v) => textoSeguro(v).trim()
  .replace(/^0+(?=\d)/, '').toUpperCase();
// Quantidade declarada numa linha não resolvida ("4 Nome COD 123"
// ou "Nome x4"), p/ o total da lista aguardando fechar.
function quantidadeDaLinha(linha) {
  const texto = textoSeguro(linha).trim();
  const m = texto.match(/^(\d+)\b/) || texto.match(/[x×]\s*(\d+)$/i);
  return m ? Math.min(Number(m[1]), QTD_MAX) : 0;
}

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
// Cache por identidade dos catálogos: a atualização online resolve
// até 192 standings e reconstruía o índice das 6 línguas a cada um
// (~74 ms x 192). A assinatura guarda as referências de cada
// catálogo, então língua carregada depois (main adiciona em
// `catalogs`) invalida o cache.
const cacheIndice = new WeakMap();
export function indiceCatalogo(catalogos) {
  if (ehObjeto(catalogos)) {
    const assinatura = Object.entries(catalogos);
    const guardado = cacheIndice.get(catalogos);
    if (guardado && guardado.assinatura.length === assinatura.length &&
        guardado.assinatura.every(([lingua, catalogo], i) =>
          assinatura[i][0] === lingua && assinatura[i][1] === catalogo)) {
      return guardado.indice;
    }
    const indice = montarIndiceCatalogo(catalogos);
    cacheIndice.set(catalogos, { assinatura, indice });
    return indice;
  }
  return montarIndiceCatalogo(catalogos);
}

function montarIndiceCatalogo(catalogos) {
  const porSetNumero = new Map(); // "sv08|123" -> id
  const porNome = new Map(); // nome normalizado -> Set de ids
  const porNomeNumero = new Map(); // "nome|123" -> Set de ids
  const cartas = {};
  // Catálogo malformado (carta null, catálogo texto/lista) não
  // derruba a importação: entrada inválida é pulada e a linha que
  // dependia dela cai em naoResolvidas, relatada.
  for (const catalogo of ehObjeto(catalogos)
    ? Object.values(catalogos) : []) {
    const entradas = Array.isArray(catalogo)
      ? catalogo.map((carta) => [textoSeguro(carta?.id), carta])
      : ehObjeto(catalogo) ? Object.entries(catalogo) : [];
    for (const [idBruto, carta] of entradas) {
      const id = textoSeguro(idBruto).trim();
      if (!id || !ehObjeto(carta)) continue;
      if (!cartas[id]) cartas[id] = carta;
      const numero = numeroNorm(carta.localId ?? id.split('-').pop());
      const setId = textoSeguro(carta.setId) ||
        (id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : '');
      // Primeiro vence: o mesmo id repete nas 6 línguas; se dois
      // ids disputarem set+número, o resultado não depende da
      // ordem em que os catálogos foram carregados.
      if (setId && numero && !porSetNumero.has(`${setId}|${numero}`)) {
        porSetNumero.set(`${setId}|${numero}`, id);
      }
      const nome = norm(textoSeguro(carta.name));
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
    // Coleção fora da lista (futura, ex.: me07) é a mais nova, não
    // a mais velha: sem isso a reimpressão nova perdia p/ a antiga.
    return padrao + (ordem < 0 ? 50 : ordem);
  };
  return lista.sort((a, b) => peso(b) - peso(a))[0] || null;
}

export function resolverCarta(entrada, indice) {
  if (!ehObjeto(indice) || !(indice.porNome instanceof Map)) return null;
  const { nome, codigo, numero } = ehObjeto(entrada) ? entrada : {};
  const num = numeroNorm(numero) || null;
  const nomeNorm = norm(textoSeguro(nome));
  const codigoNorm = textoSeguro(codigo).trim().toUpperCase();
  // 1) Código + número exatos. Mas se o nome informado é o nome
  // exato de OUTRA carta conhecida, nome e código se contradizem
  // ("Grass Energy SVE 2" virava Fire Energy em silêncio): linha
  // contraditória é relatada, não trocada. Nome desconhecido
  // (typo/abreviação) com código+número certos segue resolvendo.
  if (codigoNorm && num) {
    const setId = CODIGO_PARA_SET[codigoNorm];
    if (setId) {
      const id = indice.porSetNumero.get(`${setId}|${num}`);
      if (id) {
        const idsDoNome = nomeNorm
          ? indice.porNome.get(nomeNorm) : null;
        if (idsDoNome?.size && !idsDoNome.has(id)) return null;
        return { id, via: 'codigo' };
      }
    }
  }
  // Energia Básica pelo nome (código SVE/MEE ou sem código).
  const energia = ENERGIA_BASICA_POR_NOME.get(nomeNorm);
  if (energia) return { id: energia, via: 'energia' };
  // 2) Nome + número. Com código informado de outra coleção,
  // Pokémon não resolve por nome+número de coleção diferente:
  // espécie+número coincidente em outra coleção é outra carta
  // (mesma razão da trava do nome sozinho abaixo). Treinador/
  // Energia pelo nome+número continua valendo (reimpressão
  // equivalente). Sem código, nome+número resolve como era.
  if (nomeNorm && num) {
    const ids = indice.porNomeNumero.get(`${nomeNorm}|${num}`);
    if (ids?.size) {
      const id = melhorReimpressao(ids, indice.cartas);
      if (codigoNorm) {
        const setId = CODIGO_PARA_SET[codigoNorm];
        const carta = indice.cartas[id];
        const setDaCarta = textoSeguro(carta?.setId) ||
          id.slice(0, id.lastIndexOf('-'));
        if (setId !== setDaCarta &&
            norm(textoSeguro(carta?.category)).startsWith('pok')) {
          return null;
        }
      }
      return { id, via: 'nomeNumero' };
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
      const categoria = norm(textoSeguro(indice.cartas[id]?.category));
      if (codigoNorm && num && categoria.startsWith('pok')) return null;
      return { id, via: 'nome' };
    }
  }
  return null;
}

// Cabeçalho de seção é a linha INTEIRA (palavra da seção, "cards"
// opcional, contagem opcional): sem ancorar, "Energy Switch x4" e
// "Pokémon Center Lady x2" eram engolidos como cabeçalho e a
// carta sumia sem relato.
const RE_SECAO = new RegExp(
  '^(pok[eé]mon|pokemon|treinador(?:es)?|trainer|entrenador(?:es)?' +
  '|dresseur|trainerkarte|allenatore|energia|energy|energie' +
  '|energ[ií]a)(\\s+(cards?|cartas?))?\\s*[:\\-]?\\s*\\(?\\d*\\)?$', 'i');
const RE_TOTAL = /^total(\s+(cards?|cartas?))?\s*[:\-]?\s*\(?\d*\)?$/i;

// Parser tolerante de decklist em texto. Aceita:
//   Pokémon: 12   /   Trainer: 34   /   Energy: 14   (seções, com ou
//   sem contagem) e linhas "4 Nome COD 123", "4 Nome 123",
//   "4 Nome", "Nome x4", "4x Nome", "x4 Nome" e bullet "- 4 Nome".
//   Linhas vazias e comentários (#, //) são ignorados; qualquer
//   outra linha não entendida — inclusive quantidade 0 ou absurda
//   (> 999) — é relatada, nunca descartada nem virando carta 0.
// -> { cartas: [{id, quantidade}], naoResolvidas: [{linha, texto,
//      quantidade, nome, codigo, numero}], totalDeclarado }
export function importarDecklistTexto(texto, catalogos) {
  const indice = indiceCatalogo(catalogos);
  const porId = new Map();
  const naoResolvidas = [];
  let totalDeclarado = 0;
  const linhas = (typeof texto === 'string' ? texto : '')
    .split(/\r?\n/);
  linhas.forEach((bruta, i) => {
    const linha = bruta.trim().replace(/^[-*•]\s+(?=\d|[x×]\d)/, '');
    if (!linha || linha.startsWith('#') || linha.startsWith('//')) return;
    if (RE_SECAO.test(linha) || RE_TOTAL.test(linha)) return;
    const m = linha.match(/^(\d+)\s*[x×]?\s*(.+)$/i) ||
      linha.match(/^[x×]\s*(\d+)\s+(.+)$/i) ||
      linha.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
    let quantidade;
    let resto;
    if (m && /^(\d|[x×]\d)/i.test(linha)) {
      quantidade = Number(m[1]); resto = m[2].trim();
    } else if (m) {
      resto = m[1].trim(); quantidade = Number(m[2]);
    } else {
      naoResolvidas.push({ linha: i + 1, texto: linha,
        quantidade: 0, nome: linha, codigo: null, numero: null });
      return;
    }
    totalDeclarado += Math.min(quantidade, QTD_MAX);
    if (!(quantidade >= 1 && quantidade <= 999)) {
      naoResolvidas.push({ linha: i + 1, texto: linha,
        quantidade: 0, nome: resto, codigo: null, numero: null });
      return;
    }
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
    // nome, não código. Código em minúsculas só vale se for código
    // conhecido ("twm" sim; a última palavra do nome, não).
    // Número pode ser letra única (Mew 30TH B/G/R — exportar e
    // reimportar quebrava nessas 3 cartas do catálogo).
    const comCodigo = resto.match(
      /^(.+?)\s+(PR-(?:SV|ME)|(?!(?:VMAX|VSTAR)(?=\s))(?=[A-Z0-9.]*[A-Z])[A-Z0-9][A-Z0-9.]{2,5})\s+(\d{1,3}[a-zA-Z]?|[A-Z])$/);
    const comCodigoMinusculo = !comCodigo && resto.match(
      /^(.+?)\s+([A-Za-z0-9][A-Za-z0-9.-]{2,6})\s+(\d{1,3}[a-zA-Z]?|[A-Za-z])$/);
    const soNumero = resto.match(/^(.+?)\s+(\d{1,3}[a-zA-Z]?)$/);
    if (comCodigo) {
      nome = comCodigo[1].trim();
      codigo = comCodigo[2].toUpperCase();
      numero = comCodigo[3];
    } else if (comCodigoMinusculo &&
        CODIGO_PARA_SET[comCodigoMinusculo[2].toUpperCase()]) {
      nome = comCodigoMinusculo[1].trim();
      codigo = comCodigoMinusculo[2].toUpperCase();
      numero = comCodigoMinusculo[3];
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

// Apelido antigo de Energia Básica -> carta real, p/ exportar o
// nome/código de verdade em vez de sumir com a carta.
const ALIAS_ENERGIA_BASICA = {
  'energia-basica-grama': 'mee-001', 'energia-basica-fogo': 'mee-002',
  'energia-basica-agua': 'mee-003', 'energia-basica-eletrica': 'mee-004',
  'energia-basica-psiquica': 'mee-005',
  'energia-basica-lutador': 'mee-006',
  'energia-basica-sombria': 'mee-007', 'energia-basica-metal': 'mee-008',
};

// Exporta no mesmo formato texto (seções + código/número), usando os
// nomes do catálogo da língua pedida (padrão inglês, como no Live).
// Carta fora do catálogo NÃO some em silêncio: sai como linha com o
// próprio id, que ao reimportar cai em naoResolvidas, relatada.
// Entrada malformada (null, quantidade NaN/negativa) é saneada;
// duplicatas do mesmo id somam numa linha só.
export function exportarDecklistTexto(cartas, catalogos,
  { lingua = 'en', rotulos = null } = {}) {
  const catalogo = (ehObjeto(catalogos) &&
    (ehObjeto(catalogos[lingua]) ? catalogos[lingua]
      : ehObjeto(catalogos.en) ? catalogos.en : null)) || {};
  const catalogoEn = ehObjeto(catalogos) && ehObjeto(catalogos.en)
    ? catalogos.en : {};
  const secoes = { pokemon: [], treinador: [], energia: [] };
  for (const e of entradasSeguras(cartas).cartas) {
    const id = ALIAS_ENERGIA_BASICA[e.id] || e.id;
    const carta = ehObjeto(catalogo[id]) ? catalogo[id]
      : ehObjeto(catalogoEn[id]) ? catalogoEn[id] : null;
    if (!carta) {
      secoes.treinador.push({ quantidade: e.quantidade,
        texto: `${e.quantidade} ${e.id}`, nome: e.id });
      continue;
    }
    // Categoria localizada: Pokémon/Pokemon, Energia/Energía/
    // Énergie/Energie/Energy — normalizada, energia começa "energ"
    // em todas (antes, fora do inglês, Energia caía em Trainer).
    const categoria = norm(textoSeguro(carta.category));
    const secao = categoria.startsWith('pok') ? 'pokemon'
      : categoria.startsWith('energ') ? 'energia' : 'treinador';
    const setId = textoSeguro(carta.setId) ||
      (id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : '');
    const codigo = SET_PARA_CODIGO[setId] || setId.toUpperCase();
    const numero = numeroNorm(carta.localId ?? id.split('-').pop());
    const nome = textoSeguro(carta.name) || id;
    secoes[secao].push({ quantidade: e.quantidade,
      texto: `${e.quantidade} ${nome} ${codigo} ${numero}`.trim(),
      nome });
  }
  const padrao = { pokemon: 'Pokémon', treinador: 'Trainer',
    energia: 'Energy' };
  const rot = Object.fromEntries(Object.entries(padrao).map(
    ([secao, rotulo]) => [secao,
      textoSeguro(rotulos?.[secao]) || rotulo]));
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
// regras, todos os IDs no catálogo, nenhuma carta sem suporte no
// motor e nenhuma linha aguardando resolução. `semSuporte(id)` é
// injetado p/ não acoplar ao effects.js. Lista malformada (cartas
// não-lista, entrada null, quantidade absurda) reprova sem lançar.
export function avaliarListaCompetitiva(lista, { cardsById = {},
  semSuporte = () => false } = {}) {
  const catalogo = ehObjeto(cardsById) ? cardsById : {};
  const { cartas, invalidas } = entradasSeguras(
    ehObjeto(lista) ? lista.cartas : null);
  const v = validateDeck(cartas, { cardsById: catalogo });
  const desconhecidas = cartas
    .filter((e) => !catalogo[e.id] &&
      !e.id.startsWith('energia-basica-'))
    .map((e) => e.id);
  const semSuporteIds = cartas
    .filter((e) => {
      if (!catalogo[e.id]) return false;
      try { return Boolean(semSuporte(e.id)); } catch { return true; }
    })
    .map((e) => e.id);
  const aguardando = Boolean(ehObjeto(lista) &&
    (lista.aguardando === true ||
      (Array.isArray(lista.naoResolvidas) &&
        lista.naoResolvidas.length > 0)));
  const jogavel = v.valido && !invalidas && !aguardando &&
    !desconhecidas.length && !semSuporteIds.length;
  return { jogavel, valido: v.valido, selo: v.selo, total: v.total,
    erros: v.erros, desconhecidas, semSuporte: semSuporteIds,
    aguardando };
}

// ---------- Posse por nome (c15) ----------
// Outra arte/reimpressão da MESMA carta conta como possuída nos
// faltantes/%/núcleo, em vez de só o id exato da lista. A base é o
// agrupamento que o jogo já usa no rival (inventarioPorNome em
// rival.js): nome normalizado + estágio p/ Pokémon, nome p/
// Treinador/Energia. Mas posse não é molde p/ substituto: contar
// qualquer Pikachu Básico como o Pikachu da lista inflaria a % e
// esconderia faltante de verdade (427 dos 958 grupos nome+estágio
// do catálogo têm ataques/efeito diferentes — ex.: os dois
// Heracross Básicos). Por isso, sobre a base do rival, a cópia só
// conta se a assinatura funcional bater onde o catálogo informa:
// categoria, estágio (grafias "Stage 1"/"Stage1" e línguas
// igualadas como no rival), tipo de Treinador, HP, tipos,
// evolveFrom, sufixo, recuo, Fraqueza/Resistência, Habilidades,
// ataques (nome/custo/dano/efeito) e texto de efeito. Arte,
// coleção, raridade, marca de regulação e ilustrador NÃO entram:
// é exatamente a outra impressão que tem que contar.
// Campo ausente numa das impressões (ex.: Ultra Ball 30th-128 sem
// `effect` no catálogo, Energia Especial nova sem texto mas com
// tipo) é curinga só naquele campo — sem isso a reimpressão nova
// nunca contaria. A alocação é direta necessidade<->cópia, sem
// encadear por curinga: cópia sem efeito não faz duas cartas de
// efeitos diferentes virarem a mesma. Energia Básica continua
// grátis/ilimitada e fora do pool (não substitui Especial nem o
// contrário); id fora do catálogo só conta pelo id exato, como
// antes (mee-999 possuída conta p/ mee-999, não p/ outra).
const categoriaClassePosse = (card) => {
  const c = norm(textoSeguro(card?.category));
  return c.startsWith('pok') ? 'pokemon'
    : c.startsWith('energ') ? 'energia' : 'treinador';
};
// Mesmo mapa de estágios do rival (caracteristicasCarta), cópia
// local p/ não acoplar competitivos.js ao rival.js.
function estagioClassePosse(card) {
  const e = norm(textoSeguro(card?.stage)).replace(/\s+/g, '');
  if (['basic', 'basico', 'basis', 'base'].includes(e)) return 0;
  if (['stage1', 'estagio1', 'rang1', 'niveau1', 'fase1'].includes(e)) {
    return 1;
  }
  if (['stage2', 'estagio2', 'rang2', 'niveau2', 'fase2',
    'break', 'turbo', 'vmax'].includes(e)) return 2;
  return card?.evolveFrom ? 1 : 0;
}
function tipoTreinadorClassePosse(card) {
  const tt = norm(textoSeguro(card?.trainerType));
  if (!tt) return null; // ausente = curinga, não "outro tipo"
  if (['supporter', 'apoiador', 'partidario', 'soutien',
    'unterstutzerkarte', 'aiuto'].includes(tt)) return 'apoiador';
  if (['item', 'objeto', 'objet', 'oggetto', 'gegenstand']
    .includes(tt)) return 'item';
  if (['tool', 'ferramenta', 'herramienta', 'outil', 'werkzeug',
    'strumento'].includes(tt)) return 'ferramenta';
  if (['stadium', 'estadio', 'stade', 'stadion'].includes(tt)) {
    return 'estadio';
  }
  return tt;
}
const numeroAssinatura = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : norm(textoSeguro(v));
};
const listaAssinatura = (v, item) => (Array.isArray(v) && v.length
  ? v.map(item).sort().join(';') : null);
// Fraqueza/Resistência: lista vazia é informação (sem Fraqueza),
// diferente de campo ausente.
const fraquezaAssinatura = (v) => (Array.isArray(v)
  ? v.map((f) => `${norm(textoSeguro(f?.type))}:` +
    `${norm(textoSeguro(f?.value))}`).sort().join(';') : null);
const cacheAssinaturaPosse = new WeakMap();
function assinaturaPosse(card) {
  let a = cacheAssinaturaPosse.get(card);
  if (a) return a;
  a = {
    nome: norm(textoSeguro(card.name)),
    categoria: categoriaClassePosse(card),
    estagio: estagioClassePosse(card),
    tipoTreinador: tipoTreinadorClassePosse(card),
    hp: numeroAssinatura(card.hp),
    tipos: listaAssinatura(card.types, (t) => norm(textoSeguro(t))),
    evolveFrom: norm(textoSeguro(card.evolveFrom)) || null,
    sufixo: norm(textoSeguro(card.suffix)) || null,
    recuo: numeroAssinatura(card.retreat),
    fraquezas: fraquezaAssinatura(card.weaknesses),
    resistencias: fraquezaAssinatura(card.resistances),
    habilidades: listaAssinatura(card.abilities, (h) =>
      `${norm(textoSeguro(h?.type))}|${norm(textoSeguro(h?.name))}|` +
      norm(textoSeguro(h?.effect))),
    ataques: listaAssinatura(card.attacks, (atk) =>
      `${norm(textoSeguro(atk?.name))}|` +
      `${(Array.isArray(atk?.cost) ? atk.cost : [])
        .map((c) => norm(textoSeguro(c))).sort().join(',')}|` +
      `${numeroAssinatura(atk?.damage) ?? ''}|` +
      norm(textoSeguro(atk?.effect))),
    efeito: norm(textoSeguro(card.effect)) || null,
  };
  cacheAssinaturaPosse.set(card, a);
  return a;
}
const CAMPOS_ASSINATURA_POSSE = ['hp', 'tipos', 'evolveFrom',
  'sufixo', 'recuo', 'fraquezas', 'resistencias', 'habilidades',
  'ataques', 'efeito'];
// A cópia possuída é a mesma carta da necessidade? (ver bloco c15)
function compativelPosse(cardNecessaria, cardPossuida) {
  if (!ehObjeto(cardNecessaria) || !ehObjeto(cardPossuida)) {
    return false;
  }
  const a = assinaturaPosse(cardNecessaria);
  const b = assinaturaPosse(cardPossuida);
  if (!a.nome || a.nome !== b.nome || a.categoria !== b.categoria) {
    return false;
  }
  if (a.categoria === 'pokemon' && a.estagio !== b.estagio) {
    return false;
  }
  if (a.categoria === 'treinador' && a.tipoTreinador &&
      b.tipoTreinador && a.tipoTreinador !== b.tipoTreinador) {
    return false;
  }
  return CAMPOS_ASSINATURA_POSSE.every((campo) =>
    a[campo] == null || b[campo] == null || a[campo] === b[campo]);
}

// Pool das cópias possuídas (sem Energia Básica, que é grátis):
// por id p/ alocação exata e por nome p/ outra arte. Coleção
// malformada (texto/lista/null) = pool vazio, sem lançar.
function criarPoolPosse(catalogo, colecao) {
  const porId = new Map();
  const porNome = new Map();
  if (ehObjeto(colecao)) {
    for (const id of Object.keys(colecao)) {
      const quantidade = contagemColecao(colecao, id);
      const card = ehObjeto(catalogo[id]) ? catalogo[id] : null;
      if (!quantidade || ehBasicaConhecida(id, card)) continue;
      const entrada = { id, card, restante: quantidade };
      porId.set(id, entrada);
      if (card) {
        const nome = assinaturaPosse(card).nome;
        if (nome) {
          if (!porNome.has(nome)) porNome.set(nome, []);
          porNome.get(nome).push(entrada);
        }
      }
    }
    for (const entradas of porNome.values()) {
      entradas.sort((a, b) => a.id.localeCompare(b.id));
    }
  }
  return { porId, porNome };
}
const tirarDoPool = (entrada, quantidade) => {
  const tiradas = Math.min(quantidade, entrada?.restante || 0);
  if (tiradas > 0) entrada.restante -= tiradas;
  return tiradas;
};
// Aloca cópias p/ uma necessidade: id exato primeiro, depois outra
// arte compatível (ordem de id; `evitarIds` — ids exatos de outras
// necessidades — por último, p/ curinga não roubar a cópia exata
// de quem vem depois no deck-base).
function alocarDoPoolPosse(pool, catalogo, id, quantidade,
  { evitarIds = null, soExato = false } = {}) {
  const alocacoes = [];
  let falta = quantidade;
  const exatas = tirarDoPool(pool.porId.get(id), falta);
  if (exatas) {
    alocacoes.push({ id, quantidade: exatas });
    falta -= exatas;
  }
  const card = ehObjeto(catalogo[id]) ? catalogo[id] : null;
  if (falta > 0 && card && !soExato) {
    const candidatas = (pool.porNome.get(assinaturaPosse(card).nome)
      || []).filter((e) => e.id !== id && e.restante > 0 &&
        compativelPosse(card, e.card));
    candidatas.sort((a, b) =>
      Number(evitarIds?.has(a.id) || false) -
        Number(evitarIds?.has(b.id) || false) ||
      a.id.localeCompare(b.id));
    for (const candidata of candidatas) {
      if (!falta) break;
      const tiradas = tirarDoPool(candidata, falta);
      if (tiradas) {
        alocacoes.push({ id: candidata.id, quantidade: tiradas });
        falta -= tiradas;
      }
    }
  }
  return alocacoes;
}
// Necessidades [{id, quantidade}] -> alocação de posse de cada
// uma, com o pool consumido uma vez só (duas artes da mesma carta
// na lista não contam a mesma cópia duas vezes). Duas passadas:
// exato de todas primeiro, outra arte depois — cópia curinga não
// rouba o lugar da cópia exata de outra entrada.
// -> [{ id, quantidade, possuidas, basica, alocacoes }]
function alocarPosse(cartas, { cardsById = {}, colecao = null } = {}) {
  const catalogo = ehObjeto(cardsById) ? cardsById : {};
  const pool = criarPoolPosse(catalogo, colecao);
  const necessidades = entradasSeguras(cartas).cartas.map((e) => ({
    id: e.id, quantidade: e.quantidade, possuidas: 0,
    basica: ehBasicaConhecida(e.id, catalogo[e.id]), alocacoes: [],
  }));
  for (const soExato of [true, false]) {
    for (const n of necessidades) {
      if (n.basica || n.possuidas >= n.quantidade) continue;
      const alocacoes = alocarDoPoolPosse(pool, catalogo, n.id,
        n.quantidade - n.possuidas, { soExato });
      n.alocacoes.push(...alocacoes);
      n.possuidas += alocacoes
        .reduce((soma, a) => soma + a.quantidade, 0);
    }
  }
  for (const n of necessidades) {
    if (n.basica) n.possuidas = n.quantidade;
  }
  return necessidades;
}

// Quanto da lista ele já tem (v0.12.4, pedido dele; c15: outra
// arte/reimpressão da mesma carta conta): cópias possuídas até o
// necessário de cada carta, sobre o total da lista. Energia Básica
// é grátis e conta como possuída. Sem coleção (nenhuma carreira),
// só as Energias contam.
// -> { possuidas, necessarias, faltam, percentual }
export function posseListaCompetitiva(cartas, { cardsById = {},
  colecao = null } = {}) {
  const alocacao = alocarPosse(cartas, { cardsById, colecao });
  const necessarias = alocacao
    .reduce((soma, n) => soma + n.quantidade, 0);
  const possuidas = alocacao
    .reduce((soma, n) => soma + n.possuidas, 0);
  return {
    possuidas, necessarias,
    faltam: necessarias - possuidas,
    percentual: necessarias
      ? Math.round((possuidas / necessarias) * 100) : 0,
  };
}

// Faltantes da lista com a posse por nome (c15), no mesmo formato
// de cartasFaltantesDeck (decks.js, que segue por id exato p/ os
// decks dele): só quem falta, Energia Básica nunca falta, outra
// arte da mesma carta abate do faltante.
// -> [{ id, noDeck, possuidas, faltam }]
export function faltantesListaCompetitiva(cartas, { cardsById = {},
  colecao = null } = {}) {
  return alocarPosse(cartas, { cardsById, colecao })
    .filter((n) => !n.basica && n.possuidas < n.quantidade)
    .map((n) => ({ id: n.id, noDeck: n.quantidade,
      possuidas: n.possuidas, faltam: n.quantidade - n.possuidas }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

// Lista p/ copiar p/ os decks dele (c15): cópia possuída em outra
// arte entra com o id da arte que ele tem (senão a posse mostra
// 100% mas o deck copiado nasce faltante/não jogável, porque
// decks.js conta por id exato); cópia que falta mantém o id da
// lista. Total e quantidades por carta preservados, ids iguais
// mesclados. -> [{ id, quantidade }]
export function cartasListaComArtesPossuidas(cartas,
  { cardsById = {}, colecao = null } = {}) {
  const porId = new Map();
  const somar = (id, quantidade) => {
    if (quantidade > 0) {
      porId.set(id, (porId.get(id) || 0) + quantidade);
    }
  };
  for (const n of alocarPosse(cartas, { cardsById, colecao })) {
    if (n.basica) { somar(n.id, n.quantidade); continue; }
    for (const a of n.alocacoes) somar(a.id, a.quantidade);
    somar(n.id, n.quantidade - n.possuidas);
  }
  return [...porId.entries()]
    .map(([id, quantidade]) => ({ id, quantidade }));
}

// Cartas principais do arquétipo (v0.13): frequência nas listas +
// cópias. NÚCLEO = carta presente na maioria das listas do
// arquétipo (mais da metade); AJUSTE = o resto (escolha de cada
// jogador). Cópias recomendadas = moda das quantidades nas listas
// em que ela aparece (empate: a maior). Ordenação: núcleo primeiro,
// depois frequência, cópias recomendadas e id — a mesma ordem na
// tela e no deck-base. Arquétipo de 1 lista: tudo é núcleo (a
// lista inteira é a referência que existe).
// Com `cardsById` (c15), artes/reimpressões da mesma carta nas
// listas são UMA principal só: presença e cópias somam por lista
// (Switch arte A em 2 listas + arte B em 2 = núcleo de 4 listas,
// não dois ajustes), e o id exibido é o da arte mais presente
// (empate: mais cópias, depois id). Carta de mesmo nome mas outra
// carta (efeito/estágio diferente) continua principal separada.
// Sem catálogo, o agrupamento é por id exato, como sempre foi.
// -> [{ id, listasPresente, totalListas, frequencia,
//       copiasRecomendadas, copiasMedia, nucleo }]
export function cartasPrincipaisArquetipo(listas,
  { cardsById = null } = {}) {
  // Só lista com pelo menos uma carta válida conta no total:
  // lista malformada (cartas texto, só entradas inválidas) diluía
  // a frequência e tirava carta do núcleo.
  const catalogo = ehObjeto(cardsById) ? cardsById : null;
  const doArquetipo = (Array.isArray(listas) ? listas : [])
    .map((l) => entradasSeguras(ehObjeto(l) ? l.cartas : null).cartas)
    .filter((cartas) => cartas.length);
  const totalListas = doArquetipo.length;
  const grupos = [];
  const gruposPorChave = new Map(); // nome normalizado (ou id) -> grupos
  const grupoDe = (e) => {
    const card = catalogo && ehObjeto(catalogo[e.id])
      ? catalogo[e.id] : null;
    const chave = card ? assinaturaPosse(card).nome : `id:${e.id}`;
    const candidatos = gruposPorChave.get(chave) || [];
    // Compatível com a carta representativa do grupo (a primeira
    // arte vista): curinga não encadeia dois efeitos diferentes
    // no mesmo grupo.
    let grupo = candidatos.find((g) => card
      ? compativelPosse(g.card, card) : g.idExato === e.id);
    if (!grupo) {
      grupo = { card, idExato: card ? null : e.id,
        ids: new Map(), quantidades: [] };
      candidatos.push(grupo);
      gruposPorChave.set(chave, candidatos);
      grupos.push(grupo);
    }
    return grupo;
  };
  for (const cartas of doArquetipo) {
    const nestaLista = new Map(); // grupo -> cópias nesta lista
    for (const e of cartas) {
      const grupo = grupoDe(e);
      nestaLista.set(grupo, (nestaLista.get(grupo) || 0) +
        e.quantidade);
      const doId = grupo.ids.get(e.id) || { listas: 0, copias: 0 };
      doId.listas++;
      doId.copias += e.quantidade;
      grupo.ids.set(e.id, doId);
    }
    for (const [grupo, quantidade] of nestaLista) {
      grupo.quantidades.push(quantidade);
    }
  }
  return grupos.map((grupo) => {
    const contagem = new Map();
    for (const qtd of grupo.quantidades) {
      contagem.set(qtd, (contagem.get(qtd) || 0) + 1);
    }
    const copiasRecomendadas = [...contagem.entries()]
      .sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    const id = [...grupo.ids.entries()]
      .sort((a, b) => b[1].listas - a[1].listas ||
        b[1].copias - a[1].copias || a[0].localeCompare(b[0]))[0][0];
    const listasPresente = grupo.quantidades.length;
    return {
      id,
      listasPresente,
      totalListas,
      frequencia: totalListas ? listasPresente / totalListas : 0,
      copiasRecomendadas,
      copiasMedia: grupo.quantidades.reduce((s, q) => s + q, 0) /
        grupo.quantidades.length,
      nucleo: listasPresente * 2 > totalListas,
    };
  }).sort((a, b) => Number(b.nucleo) - Number(a.nucleo) ||
    b.frequencia - a.frequencia ||
    b.copiasRecomendadas - a.copiasRecomendadas ||
    a.id.localeCompare(b.id));
}

// % só do núcleo (v0.13): posse das cópias recomendadas das cartas
// do núcleo, separada da % da lista inteira. Energia Básica conta
// como possuída (posseListaCompetitiva). Com catálogo, o núcleo
// agrupa artes da mesma carta e a posse conta outra arte (c15).
export function posseNucleoArquetipo(listas, { cardsById = {},
  colecao = null } = {}) {
  const nucleo = cartasPrincipaisArquetipo(listas, { cardsById })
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
// Posse por nome (c15): outra arte da mesma carta entra no lugar,
// e o deck-base sai com o id da arte que ele TEM (2 de uma arte +
// 2 de outra = 4), não com o id da lista que ele não tem — senão
// o deck nasceria faltante na Carreira tendo as cópias.
// -> [{ id, quantidade }]
export function deckBaseDoNucleo(listas, { cardsById = {},
  colecao = null } = {}) {
  const catalogo = ehObjeto(cardsById) ? cardsById : {};
  const principais = cartasPrincipaisArquetipo(listas,
    { cardsById: catalogo }).filter((p) => p.nucleo);
  const pool = criarPoolPosse(catalogo, colecao);
  const idsPrincipais = new Set(principais.map((p) => p.id));
  const porId = new Map(); // id emitido -> quantidade (ordem de entrada)
  const porNome = new Map();
  let total = 0;
  let aceSpec = 0;
  for (const p of principais) {
    if (total >= 60) break;
    const card = ehObjeto(catalogo[p.id]) ? catalogo[p.id] : null;
    // Carta fora do catálogo (inclusive mee-* desconhecida) não
    // entra no deck-base: antes entrava se a coleção tivesse o id
    // ou de graça como "Energia Básica", e o deck nascia com carta
    // desconhecida sem teto de nome.
    if (!card) continue;
    const basica = ehBasicaConhecida(p.id, card);
    let limite = Math.min(p.copiasRecomendadas, 60 - total);
    let ace = false;
    let nome = null;
    if (!basica) {
      nome = textoSeguro(card.name) || p.id;
      // isAceSpec é a mesma regra multilíngue da validação de
      // deck: o regex só-inglês daqui deixava 2 ACE SPEC entrarem
      // com catálogo em es/fr/de/it.
      ace = isAceSpec(card);
      const limiteNome = ace ? 1 : 4;
      limite = Math.min(limite,
        Math.max(0, limiteNome - (porNome.get(nome) || 0)));
      if (ace) limite = Math.min(limite, Math.max(0, 1 - aceSpec));
    }
    if (limite <= 0) continue;
    const alocacoes = basica
      ? [{ id: p.id, quantidade: limite }]
      : alocarDoPoolPosse(pool, catalogo, p.id, limite,
        { evitarIds: idsPrincipais });
    const qtd = alocacoes
      .reduce((soma, a) => soma + a.quantidade, 0);
    if (!qtd) continue;
    for (const a of alocacoes) {
      porId.set(a.id, (porId.get(a.id) || 0) + a.quantidade);
    }
    total += qtd;
    if (!basica) {
      porNome.set(nome, (porNome.get(nome) || 0) + qtd);
      if (ace) aceSpec += qtd;
    }
  }
  return [...porId.entries()]
    .map(([id, quantidade]) => ({ id, quantidade }));
}

// Agrupa a biblioteca por arquétipo, preservando a ordem do arquivo
// (mais relevante primeiro) e só com listas jogáveis quando pedido.
export function agruparPorArquetipo(listas) {
  const grupos = new Map();
  for (const lista of Array.isArray(listas) ? listas : []) {
    if (!ehObjeto(lista)) continue;
    const chave = textoSeguro(lista.arquetipoId) ||
      textoSeguro(lista.arquetipo) || textoSeguro(lista.id) || 'Outro';
    if (!grupos.has(chave)) {
      grupos.set(chave, { id: chave,
        nome: textoSeguro(lista.arquetipo) || chave, listas: [] });
    }
    grupos.get(chave).listas.push(lista);
  }
  return [...grupos.values()];
}

// Chave de deduplicação p/ o atualizador: mesmo torneio + jogador +
// colocação, ou mesma lista exata de cartas.
export function chaveListaCompetitiva(lista) {
  const l = ehObjeto(lista) ? lista : {};
  return `${norm(textoSeguro(l.torneio))}|` +
    `${norm(textoSeguro(l.jogador))}|` +
    `${textoSeguro(l.colocacao)}|${cartasChave(l)}`;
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
//   jogador+cartas exatas (c16: mesmo jogador, mesmas 60 cartas,
//   em OUTRO torneio/data/colocação é a mesma lista — não entra
//   repetida na biblioteca); colocação+cartas exatas+data.
// Cartas exatas SOZINHAS não são chave: dois jogadores podem jogar
// as mesmas 60 cartas no mesmo torneio e são listas diferentes.
// Da repetida sobrevive a ocorrência mais recente (data maior;
// empate: a favorita, depois a primeira — a embutida/já guardada,
// como era), com os selos/metadados das outras ocorrências
// preservados nela: favorito, fonteUrl/arquetipoId e demais campos
// que a sobrevivente não tem (ou tem só no padrão 'Outro'/'—'/sem
// colocação) vêm da ocorrência mais recente que os tem, e uma
// ocorrência completa das mesmas cartas não deixa a sobrevivente
// cair p/ o selo aguardando por linha não resolvida da cópia nova
// (ver agruparListasDuplicadas). O selo de colocação continua o da
// ocorrência sobrevivente, coerente com torneio/data dela.
const normForte = (s) => norm(textoSeguro(s))
  .replace(/[^a-z0-9]+/g, ' ').trim();
// Cartas exatas p/ identidade, com o apelido antigo de Energia
// Básica valendo pela carta real: 'energia-basica-grama' x56 e
// 'mee-001' x56 são as mesmas 60 cartas, não duas listas (c16).
// Reimpressão de outro id NÃO canoniza: identidade de lista é
// pelas 60 cartas exatas (c16) — diferente da posse (c15), onde
// outra arte da mesma carta conta como possuída.
function cartasChave(lista) {
  const porId = new Map();
  for (const e of entradasSeguras(
    ehObjeto(lista) ? lista.cartas : null).cartas) {
    const id = ALIAS_ENERGIA_BASICA[e.id] || e.id;
    porId.set(id, (porId.get(id) || 0) + e.quantidade);
  }
  return [...porId.entries()]
    .map(([id, quantidade]) => `${id}x${quantidade}`).sort().join(',');
}
export function chavesListaCompetitiva(lista) {
  const l = ehObjeto(lista) ? lista : {};
  const chaves = [];
  const jogador = normForte(l.jogador);
  const torneio = normForte(l.torneio);
  const colocacao = textoSeguro(l.colocacao);
  const data = textoSeguro(l.data).slice(0, 10);
  const cartas = cartasChave(l);
  const id = textoSeguro(l.id).trim();
  if (id) chaves.push(`id:${id}`);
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
  if (!chaves.length) chaves.push(`chave:${chaveListaCompetitiva(l)}`);
  return chaves;
}

// Lista guardada/baixada saneada campo a campo (save editado ou
// resposta estranha da rede): tipos errados viram o padrão da
// fonte, cartas mesclam por id com quantidade saneada,
// naoResolvidas viram textos, aguardando é recalculado dos dados
// (linha não resolvida ou total != 60) e id ausente é gerado da
// chave — sem id, posse/abrir lista colidiam em `undefined`.
// Campos extras (fonteUrl etc.) são preservados. Não-objeto = null.
export function normalizarListaCompetitiva(lista) {
  if (!ehObjeto(lista)) return null;
  const cartas = entradasSeguras(lista.cartas).cartas;
  const naoResolvidas = (Array.isArray(lista.naoResolvidas)
    ? lista.naoResolvidas : [])
    .map((n) => textoSeguro(ehObjeto(n) ? n.texto : n).trim())
    .filter(Boolean)
    .slice(0, 200);
  const total = cartas.reduce((soma, e) => soma + e.quantidade, 0) +
    naoResolvidas.reduce((soma, l) => soma + quantidadeDaLinha(l), 0);
  const colocacao = Math.floor(Number(lista.colocacao));
  const limpa = {
    ...lista,
    id: textoSeguro(lista.id).trim(),
    arquetipo: textoSeguro(lista.arquetipo).trim() || 'Outro',
    jogador: textoSeguro(lista.jogador).trim() || '—',
    torneio: textoSeguro(lista.torneio).trim() || '—',
    data: textoSeguro(lista.data).slice(0, 10),
    colocacao: Number.isFinite(colocacao) && colocacao > 0
      ? colocacao : null,
    cartas,
    naoResolvidas,
    aguardando: naoResolvidas.length > 0 || total !== 60,
    fonte: textoSeguro(lista.fonte).trim() || 'Limitless TCG',
  };
  if (typeof limpa.fonteUrl !== 'string') delete limpa.fonteUrl;
  if (typeof limpa.arquetipoId !== 'string') delete limpa.arquetipoId;
  // Favorito (quando o campo existe) sai booleano num nome só,
  // p/ a deduplicação preservar sem depender da grafia guardada.
  if ('favorito' in limpa || 'favorita' in limpa) {
    limpa.favorito = Boolean(lista.favorito || lista.favorita);
    delete limpa.favorita;
  }
  if (!limpa.id) {
    limpa.id = `lim-${hashCurto(chaveListaCompetitiva(limpa))}`;
  }
  return limpa;
}

// Agrupa ocorrências da mesma lista (qualquer chave estável em
// comum, transitivamente: A=id de B e B=jogador+cartas de C são
// uma lista só). Itens: { lista (normalizada), origem } na ordem
// de chegada. Sobrevivente de cada grupo: a mais recente (data
// maior); empate de data, a favorita; empate de novo, a primeira
// (a embutida/já guardada vence a cópia igual que chegou depois,
// como era). Selos/metadados das outras ocorrências são
// preservados na sobrevivente (c16): favorito de qualquer uma;
// campo que ela não tem (fonteUrl, arquetipoId, campo extra) ou
// tem só no padrão de normalização ('Outro', '—', data vazia,
// colocação null, fonte padrão) vem da ocorrência mais recente
// que o tem; e se outra ocorrência das MESMAS cartas está
// completa, a sobrevivente não ganha o selo aguardando só porque
// a cópia mais recente veio com linha não resolvida a mais.
// A posição do grupo é a da primeira ocorrência, p/ a ordem da
// biblioteca não pular quando a cópia nova vence.
function agruparListasDuplicadas(itens) {
  const pai = itens.map((_, i) => i);
  const raiz = (i) => (pai[i] === i ? i : (pai[i] = raiz(pai[i])));
  const porChave = new Map();
  itens.forEach((item, i) => {
    for (const chave of chavesListaCompetitiva(item.lista)) {
      const outro = porChave.get(chave);
      if (outro === undefined) porChave.set(chave, i);
      else pai[raiz(i)] = raiz(outro);
    }
  });
  const grupos = new Map();
  itens.forEach((item, i) => {
    const r = raiz(i);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r).push(item);
  });
  const dataValida = (lista) =>
    (/^\d{4}-\d{2}-\d{2}$/.test(lista.data) ? lista.data : '');
  return [...grupos.values()].map((grupo) => {
    let vencedora = grupo[0];
    for (const item of grupo.slice(1)) {
      const dataItem = dataValida(item.lista);
      const dataVencedora = dataValida(vencedora.lista);
      if (dataItem > dataVencedora ||
          (dataItem === dataVencedora && item.lista.favorito &&
            !vencedora.lista.favorito)) {
        vencedora = item;
      }
    }
    // Ocorrências da mais recente p/ a mais antiga (empate: ordem
    // de chegada), p/ preencher metadado que falta na vencedora.
    const porRecencia = grupo
      .map((item, i) => ({ item, i }))
      .sort((a, b) =>
        dataValida(b.item.lista).localeCompare(
          dataValida(a.item.lista)) || a.i - b.i)
      .map(({ item }) => item.lista);
    const lista = { ...vencedora.lista };
    // Padrão de normalização não é metadado: vale o valor real de
    // outra ocorrência, se houver.
    const padroes = { arquetipo: 'Outro', jogador: '—',
      torneio: '—', data: '', colocacao: null,
      fonte: 'Limitless TCG' };
    for (const outra of porRecencia) {
      for (const [campo, valor] of Object.entries(outra)) {
        if (campo === 'id' || campo === 'cartas' ||
            campo === 'naoResolvidas' || campo === 'aguardando' ||
            campo === 'favorito' || campo === 'favorita') continue;
        const atual = lista[campo];
        const falta = atual === undefined || atual === null ||
          atual === '' || atual === padroes[campo];
        if (falta && valor !== undefined && valor !== null &&
            valor !== '' && valor !== padroes[campo]) {
          lista[campo] = valor;
        }
      }
    }
    if (grupo.some((item) => item.lista.favorito)) {
      lista.favorito = true;
    }
    // Mesmas cartas completas em outra ocorrência: o selo
    // aguardando da cópia com linha sobrando não derruba a lista
    // jogável que a biblioteca já tinha.
    if (lista.aguardando && porRecencia.some((outra) =>
      !outra.aguardando &&
      cartasChave(outra) === cartasChave(lista))) {
      lista.naoResolvidas = [];
      lista.aguardando = false;
    }
    return { grupo, vencedora, lista };
  });
}

const itensNormalizados = (listas, origem) =>
  (Array.isArray(listas) ? listas : [])
    .map((bruta) => normalizarListaCompetitiva(bruta))
    .filter(Boolean)
    .map((lista) => ({ lista, origem }));

// Remove repetidas (mesmo jogador + mesmas 60 cartas em outro
// torneio é a mesma lista — c16), sobrevivendo a mais recente
// com o favorito preservado. Vale p/ leitura e gravação: arquivo
// já duplicado se limpa sozinho ao ser lido. Entrada não-objeto
// (arquivo guardado malformado) é descartada e as demais saem
// normalizadas — a tela nunca recebe lixo tipado.
export function deduplicarListasCompetitivas(listas) {
  return agruparListasDuplicadas(itensNormalizados(listas, 0))
    .map(({ lista }) => lista);
}

// ---------- Atualização online (Limitless) ----------
// Converte uma decklist da API em cartas do catálogo. Formatos
// aceitos (tolerante): texto Live/Limitless; lista de itens
// {count|quantidade, set|colecao, number|numero, name|nome}; ou
// objeto com seções pokemon/trainer/energy de itens assim.
// Linha/item que não resolve — inclusive count 0, negativo,
// fracionário ou absurdo, e item que nem objeto é — vira
// naoResolvida relatada, nunca substituto nem descarte silencioso.
export function cartasDeDecklistLimitless(decklist, catalogos) {
  if (decklist == null || decklist === '') {
    return { cartas: [], naoResolvidas: [] };
  }
  if (typeof decklist === 'string') {
    const r = importarDecklistTexto(decklist, catalogos);
    return { cartas: r.cartas,
      naoResolvidas: r.naoResolvidas.map((n) => n.texto) };
  }
  const itens = [];
  const naoResolvidas = [];
  const juntar = (arr, secao) => {
    if (arr == null) return;
    if (Array.isArray(arr)) itens.push(...arr.slice(0, 500));
    else naoResolvidas.push(`seção ${secao} inválida`);
  };
  if (Array.isArray(decklist)) juntar(decklist, 'decklist');
  else if (ehObjeto(decklist)) {
    juntar(decklist.pokemon, 'pokemon'); juntar(decklist.trainer, 'trainer');
    juntar(decklist.energy, 'energy'); juntar(decklist.cards, 'cards');
    juntar(decklist.cartas, 'cartas');
  } else {
    return { cartas: [], naoResolvidas: [String(decklist)] };
  }
  const indice = indiceCatalogo(catalogos);
  const porId = new Map();
  for (const item of itens) {
    if (typeof item === 'string') {
      const r = importarDecklistTexto(item, catalogos);
      for (const e of r.cartas) {
        porId.set(e.id, Math.min(QTD_MAX,
          (porId.get(e.id) || 0) + e.quantidade));
      }
      naoResolvidas.push(...r.naoResolvidas.map((n) => n.texto));
      continue;
    }
    if (!ehObjeto(item)) {
      naoResolvidas.push(String(item));
      continue;
    }
    const nome = textoSeguro(item.name ?? item.nome).trim();
    const codigo = textoSeguro(
      item.set ?? item.colecao ?? item.setCode).trim();
    const numero = textoSeguro(item.number ?? item.numero).trim();
    const bruto = item.count ?? item.quantidade ?? item.quantity;
    const quantidade = bruto == null ? 1 : Number(bruto);
    const rotulo = `${bruto ?? 1} ${nome} ${codigo} ${numero}`
      .replace(/\s+/g, ' ').trim();
    if (!Number.isInteger(quantidade) ||
        quantidade < 1 || quantidade > 999) {
      naoResolvidas.push(rotulo);
      continue;
    }
    const id = resolverCarta({ nome, codigo, numero }, indice)?.id;
    if (!id) {
      naoResolvidas.push(rotulo);
      continue;
    }
    porId.set(id, Math.min(QTD_MAX,
      (porId.get(id) || 0) + quantidade));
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
// Campos de texto/colocação saneados: objeto vindo da rede não
// vira "[object Object]" na tela nem na chave de identidade.
export function listaDeStandingLimitless(torneio, standing, catalogos) {
  if (!ehObjeto(standing) || !standing.decklist) return null;
  const { cartas, naoResolvidas } =
    cartasDeDecklistLimitless(standing.decklist, catalogos);
  if (!cartas.length && !naoResolvidas.length) return null;
  const t = ehObjeto(torneio) ? torneio : {};
  const jogador = textoSeguro(standing.name).trim() ||
    textoSeguro(ehObjeto(standing.player)
      ? standing.player.name : standing.player).trim() || '—';
  const colocacaoBruta = Math.floor(Number(
    standing.placing ?? standing.place ?? standing.colocacao));
  const lista = {
    id: '',
    arquetipo: textoSeguro(ehObjeto(standing.deck)
      ? standing.deck.name
      : standing.archetype ?? standing.arquetipo).trim() || 'Outro',
    jogador,
    torneio: textoSeguro(t.name ?? t.nome).trim() || 'Limitless TCG',
    data: textoSeguro(t.date ?? t.data ?? t.startDate).slice(0, 10),
    colocacao: Number.isFinite(colocacaoBruta) && colocacaoBruta > 0
      ? colocacaoBruta : null,
    cartas, naoResolvidas, aguardando: false, fonte: 'Limitless TCG',
  };
  const total = cartas.reduce((soma, c) => soma + c.quantidade, 0) +
    naoResolvidas.reduce((soma, l) => soma + quantidadeDaLinha(l), 0);
  lista.aguardando = naoResolvidas.length > 0 || total !== 60;
  lista.id = `lim-${hashCurto(chaveListaCompetitiva(lista))}`;
  return lista;
}

// Mescla sem duplicar (qualquer chave estável igual = mesma
// lista; ver chavesListaCompetitiva — c16: mesmo jogador +
// mesmas 60 cartas em outro torneio não entra de novo). As
// existentes também são deduplicadas entre si (v0.15.1): antes
// elas entravam como estavam, então um arquivo já duplicado
// nunca se limpava e cada reset/atualização mantinha as cópias.
// Existentes e novas saem normalizadas. Retorna as realmente
// novas (adicionadas, p/ a tela mostrar o resultado da
// atualização) e as atualizadas: repetida que chegou mais
// recente (ou favorita) e substituiu a ocorrência guardada, ou
// que só trouxe selo/metadado preservado na sobrevivente
// (favorito, fonteUrl etc. — c16) — quem grava precisa guardar
// a sobrevivente, senão a ocorrência/metadado mais recente se
// perde na próxima abertura.
export function mesclarListasCompetitivas(existentes, novas) {
  const grupos = agruparListasDuplicadas([
    ...itensNormalizados(existentes, 0),
    ...itensNormalizados(novas, 1),
  ]);
  const listas = [];
  const adicionadas = [];
  const atualizadas = [];
  for (const { grupo, vencedora, lista } of grupos) {
    listas.push(lista);
    const temExistente = grupo.some((item) => item.origem === 0);
    if (!temExistente) { adicionadas.push(lista); continue; }
    // Sobrevivente diferente de qualquer ocorrência já guardada
    // (venceu a nova, ou metadado/selo dela foi preservado na
    // antiga) precisa ser gravada; cópia igual não atualiza nada.
    const mudouGuardada = grupo.some((item) => item.origem === 1) &&
      !grupo.some((item) => item.origem === 0 &&
        JSON.stringify(item.lista) === JSON.stringify(lista));
    if (vencedora.origem === 1 || mudouGuardada) {
      atualizadas.push(lista);
    }
  }
  return { listas, adicionadas, atualizadas };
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
  erro.detalheAtualizacao = textoSeguro(detalhe);
  return erro;
}

const inteiroLimitado = (v, padrao, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};

// Busca listas recentes: torneios Padrão mais recentes com
// decklists, top `top` de cada um. fetchFn(caminho) -> JSON
// (no jogo: platform.fetchLimitless; em teste: simulado).
export async function buscarListasLimitless(fetchFn, catalogos, {
  limiteTorneios = 50, maxTorneios = 12, top = 16,
} = {}) {
  const limite = inteiroLimitado(limiteTorneios, 50, 1, 200);
  const maximo = inteiroLimitado(maxTorneios, 12, 1, 50);
  const topo = inteiroLimitado(top, 16, 1, 64);
  const torneiosBrutos = await fetchFn(
    `/api/tournaments?game=PTCG&format=STANDARD&limit=${limite}`);
  if (!Array.isArray(torneiosBrutos) &&
      !Array.isArray(torneiosBrutos?.tournaments)) {
    throw erroAtualizacaoListas('resposta', 'torneios');
  }
  const torneios = (Array.isArray(torneiosBrutos)
    ? torneiosBrutos : torneiosBrutos.tournaments)
    .slice(0, 1000)
    .filter((t) => ehObjeto(t) && textoSeguro(t.id ?? t._id) &&
      (t.players == null || t.players === '' ||
        !Number.isFinite(Number(t.players))
        ? 999 : Number(t.players)) >= 100)
    .sort((a, b) => textoSeguro(b.date ?? b.startDate)
      .localeCompare(textoSeguro(a.date ?? a.startDate)));
  const listas = [];
  const usados = [];
  let ultimoErro = null;
  for (const torneio of torneios) {
    if (usados.length >= maximo) break;
    let standings;
    try {
      standings = await fetchFn('/api/tournaments/' +
        `${encodeURIComponent(textoSeguro(torneio.id ?? torneio._id))}` +
        '/standings');
    } catch (e) { ultimoErro = e; continue; }
    if (!Array.isArray(standings) &&
        !Array.isArray(standings?.standings)) {
      ultimoErro = erroAtualizacaoListas('resposta', 'standings');
      continue;
    }
    const colocacao = (s) => {
      const n = Number(s?.placing ?? s?.place ?? s?.colocacao);
      return Number.isFinite(n) && n > 0 ? n : 999;
    };
    const linhas = (Array.isArray(standings)
      ? standings : standings.standings)
      .slice(0, 1000)
      .filter((s) => ehObjeto(s) && s.decklist)
      .sort((a, b) => colocacao(a) - colocacao(b))
      .slice(0, topo);
    if (!linhas.length) continue;
    usados.push(textoSeguro(torneio.name ?? torneio.nome) ||
      textoSeguro(torneio.id ?? torneio._id));
    for (const standing of linhas) {
      const lista = listaDeStandingLimitless(torneio, standing, catalogos);
      if (lista) listas.push(lista);
    }
  }
  // Nenhuma lista rendeu e houve erro no caminho: é falha, não
  // "biblioteca atualizada" — inclusive quando um torneio respondeu
  // standings com decklists vazias e os demais falharam (antes o
  // erro era engolido porque o torneio contava como usado).
  if (!listas.length && ultimoErro) throw ultimoErro;
  return { listas, torneios: usados };
}

// Lendário (decisão 2026-12-30): deck competitivo real sorteado
// entre TODAS as listas jogáveis, qualquer arquétipo, forte ou
// fraco contra o deck do jogador — sorte de campeonato. O nome do
// oponente é o nome real do dono da lista.
export function sortearListaCompetitivaLendario(listas, rng = Math.random) {
  const validas = (Array.isArray(listas) ? listas : [])
    .filter((l) => l && Array.isArray(l.cartas) && l.cartas.length);
  if (!validas.length) return null;
  const i = Math.min(validas.length - 1,
    Math.max(0, Math.floor(rng() * validas.length)));
  return validas[i];
}
