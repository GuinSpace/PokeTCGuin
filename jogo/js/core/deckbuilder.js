// Construtor de decks (v0.4): filtro/ordenação da grade e limites de
// adicionar/remover, em funções puras testáveis. A tela fica no main.js.
import { cardFormats, normalizarFiltroFormato } from './format.js';
import { isBasicEnergyEntry, isAceSpec } from './decks.js';

// Ordenação padrão do construtor (v0.4.1): primeiro Pokémon, depois
// Treinadores, depois Energias Especiais e por último Energias
// Básicas. Dentro dos Pokémon, ordem de Pokédex mantendo as linhas
// evolutivas juntas: a linha é ordenada pelo número de Pokédex do
// básico dela e as evoluções vêm logo depois dele (ex.: todas as
// Eeveelutions após o Eevee, mesmo com número distante), seguindo a
// cadeia evolveFrom. cartas: [{ id, card, nome, ... }] (card = EN).
export function comparadorOrdemPadrao(cartas) {
  const porNomeEn = new Map();
  for (const { card } of cartas) {
    if (card?.category !== 'Pokemon') continue;
    const atual = porNomeEn.get(card.name);
    // Representante da espécie: prefere quem tem dexId e estágio menor.
    const peso = (c) => (c.dexId ? 0 : 10) +
      ({ Basic: 0, Stage1: 1, 'Stage 1': 1, Stage2: 2, 'Stage 2': 2 }[c.stage] ?? 3);
    if (!atual || peso(card) < peso(atual)) porNomeEn.set(card.name, card);
  }
  // Caminho evolutivo [básico, ..., esta carta] como lista de
  // [dexId, nome]; comparar caminhos mantém cada linha junta.
  const caminho = (card) => {
    const passos = [];
    const vistos = new Set();
    let atual = card;
    while (atual && !vistos.has(atual.name)) {
      vistos.add(atual.name);
      passos.unshift([atual.dexId || 99999, atual.name]);
      atual = atual.evolveFrom ? porNomeEn.get(atual.evolveFrom) : null;
      if (!atual && passos.length && card.evolveFrom && passos.length === 1) {
        // Ancestral fora do catálogo: a linha começa nele mesmo assim.
        passos.unshift([card.dexId || 99999, card.evolveFrom]);
      }
    }
    return passos;
  };
  const categoria = ({ id, card }) => {
    if (card?.category === 'Pokemon') return 0;
    if (card?.category === 'Trainer') return 1;
    if (card?.category === 'Energy') {
      return isBasicEnergyEntry(id, card) ? 3 : 2;
    }
    return 1;
  };
  const caminhos = new Map();
  const caminhoDe = (entrada) => {
    if (!caminhos.has(entrada.id)) {
      caminhos.set(entrada.id, caminho(entrada.card));
    }
    return caminhos.get(entrada.id);
  };
  return (a, b) => {
    const ca = categoria(a);
    const cb = categoria(b);
    if (ca !== cb) return ca - cb;
    if (ca === 0) {
      const pa = caminhoDe(a);
      const pb = caminhoDe(b);
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if (!pa[i]) return -1;
        if (!pb[i]) return 1;
        if (pa[i][0] !== pb[i][0]) return pa[i][0] - pb[i][0];
        const nome = pa[i][1].localeCompare(pb[i][1]);
        if (nome) return nome;
      }
    }
    if (ca === 3) return a.id.localeCompare(b.id); // básicas: ordem dos tipos
    return a.nome.localeCompare(b.nome) || a.id.localeCompare(b.id);
  };
}

// Ordena as entradas de um deck ({ id, quantidade }) na ordem
// padrão do editor: Pokémon por Pokédex com linhas evolutivas
// juntas, depois Treinadores, Energias Especiais e Básicas — o
// mesmo comparador do painel do construtor, com as cadeias
// calculadas sobre o catálogo inteiro (ancestral fora do deck não
// quebra a linha). Usado na leitura do auto-deck, que gravava a
// ordem da montagem. Não altera a lista original.
export function ordenarEntradasDeckPadrao(cartas, cardsById = {},
  nomeDe = (id) => cardsById[id]?.name || id) {
  const catalogo = Object.keys(cardsById).map((id) => ({
    id, card: cardsById[id], nome: nomeDe(id),
  }));
  const comparar = comparadorOrdemPadrao(catalogo);
  return [...(cartas || [])].sort((a, b) => comparar(
    { id: a.id, card: cardsById[a.id], nome: nomeDe(a.id) },
    { id: b.id, card: cardsById[b.id], nome: nomeDe(b.id) }));
}

// Busca por nome sem exigir acento nem caixa (pedido dele): os
// dois lados são normalizados — "determinacao", "Determinação" e
// "DETERMINAÇÃO" encontram a mesma carta. Vale p/ construtor,
// catálogo, coleção e venda, coleção do rival (mesmo filtro) e
// busca de Pokémon da moeda (main.js importa daqui).
//
// Índice de nome normalizado (proposta 4 do relatório back-end):
// normalizar é função pura do texto, então o resultado fica em
// cache por texto bruto — cada nome/id da língua em uso é
// normalizado 1x e reusado a cada tecla, em vez de renormalizar
// as 3.471 cartas por tecla. Trocar de língua/catálogo invalida
// (limparCacheTextoBusca, chamado no main.js); o teto abaixo só
// protege contra textos digitados sem fim, nunca muda resultado.
const LIMITE_CACHE_TEXTO_BUSCA = 32768;
const cacheTextoBusca = new Map();
export function limparCacheTextoBusca() {
  cacheTextoBusca.clear();
}
export function normalizarTextoBusca(valor) {
  const bruto = String(valor || '');
  let normalizado = cacheTextoBusca.get(bruto);
  if (normalizado === undefined) {
    if (cacheTextoBusca.size >= LIMITE_CACHE_TEXTO_BUSCA) {
      cacheTextoBusca.clear();
    }
    normalizado = bruto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss').replace(/ẞ/g, 'ss')
      .replace(/æ/g, 'ae').replace(/Æ/g, 'ae')
      .replace(/œ/g, 'oe').replace(/Œ/g, 'oe')
      .replace(/ø/g, 'o').replace(/Ø/g, 'o')
      .replace(/đ/g, 'd').replace(/Đ/g, 'd')
      .replace(/ł/g, 'l').replace(/Ł/g, 'l')
      .replace(/þ/g, 'th').replace(/Þ/g, 'th')
      .trim().toLowerCase();
    cacheTextoBusca.set(bruto, normalizado);
  }
  return normalizado;
}

// Mudança de categoria nos filtros estilo construtor (v0.11.5,
// item 6): Treinador/Energia não têm o tipo de Pokémon filtrado,
// então o filtro Tipo volta p/ "Todos" automaticamente — senão a
// grade esvaziava sem explicação. Voltar p/ Pokémon não restaura
// o tipo anterior. Vale p/ construtor, catálogo e coleção do
// rival (mesma tela/filtros).
export function aplicarMudancaCategoriaFiltro(filtros, categoria) {
  filtros.categoria = categoria;
  if (categoria === 'Trainer' || categoria === 'Energy') {
    filtros.tipo = 'todos';
  }
  return filtros;
}

// Espelho da regra acima (v0.14.2, pedido do Guinsilva): escolher
// um tipo de Pokémon (qualquer um diferente de "Todos") muda a
// categoria p/ "Pokémon" automaticamente — tipo só existe em carta
// de Pokémon, então manter Treinador/Energia/Todas esvaziava ou
// confundia a grade. Voltar o tipo p/ "Todos" não força categoria
// nenhuma (fica a que estava). Sem loop: cada helper só mexe no
// objeto de filtros e a tela redesenha os selects já com o valor
// novo, sem disparar o change do outro filtro. Vale p/ construtor,
// catálogo, coleção e venda e coleção do rival (mesmo layout).
export function aplicarMudancaTipoFiltro(filtros, tipo) {
  filtros.tipo = tipo;
  if (tipo && tipo !== 'todos') {
    filtros.categoria = 'Pokemon';
  }
  return filtros;
}

// cartas: [{ id, card, nome, possuidas, noDeck }]
// filtros: { busca, formato, soPossuidas, colecao, tipo, categoria,
//            raridade, ordem }
export function filtrarCartasEditor(cartas, filtros = {}) {
  const q = normalizarTextoBusca(filtros.busca);
  // Formato (v0.11.7): só Padrão/Expandido; 'todas' antigo vira
  // Expandido (mostrava tudo). Sem formato informado, não filtra.
  const formato = filtros.formato
    ? normalizarFiltroFormato(filtros.formato) : null;
  const saida = cartas.filter(({ id, card, nome, possuidas }) => {
    if (filtros.soPossuidas && !isBasicEnergyEntry(id, card) && !(possuidas > 0)) {
      return false;
    }
    if (formato) {
      const f = cardFormats(card);
      if (formato === 'padrao' && !f.padrao) return false;
      if (formato === 'expandido' && !f.expandido) return false;
    }
    if (filtros.colecao && filtros.colecao !== 'todas' &&
        card.setId !== filtros.colecao) return false;
    if (filtros.tipo && filtros.tipo !== 'todos' &&
        !(card.types || []).includes(filtros.tipo)) return false;
    if (filtros.categoria && filtros.categoria !== 'todas' &&
        card.category !== filtros.categoria) return false;
    if (filtros.raridade && filtros.raridade !== 'todas' &&
        card.rarity !== filtros.raridade) return false;
    if (q && !normalizarTextoBusca(nome).includes(q) &&
        !normalizarTextoBusca(id).includes(q)) {
      return false;
    }
    return true;
  });
  const ordem = filtros.ordem || 'padrao';
  const porNome = (a, b) => a.nome.localeCompare(b.nome) || a.id.localeCompare(b.id);
  if (ordem === 'padrao') {
    // Cadeias evolutivas calculadas sobre o catálogo inteiro, não só
    // sobre o resultado do filtro.
    saida.sort(comparadorOrdemPadrao(cartas));
  } else if (ordem === 'colecao') {
    saida.sort((a, b) => a.id.localeCompare(b.id));
  } else if (ordem === 'hp') {
    saida.sort((a, b) => (b.card.hp || 0) - (a.card.hp || 0) || porNome(a, b));
  } else if (ordem === 'raridade') {
    saida.sort((a, b) => String(a.card.rarity || '').localeCompare(b.card.rarity || '')
      || porNome(a, b));
  } else if (ordem === 'possuidas') {
    saida.sort((a, b) => (b.possuidas || 0) - (a.possuidas || 0) || porNome(a, b));
  } else {
    saida.sort(porNome);
  }
  return saida;
}

// Dá para adicionar mais uma cópia desta carta ao deck em edição?
// Limites: 60 cartas no deck, cópias possuídas na coleção e 4 por nome
// (Energia Básica é grátis/ilimitada nos dois últimos). v0.11: vendo
// as cartas não possuídas, dá para adicionar cópias que ainda não tem
// (permitirNaoPossuidas) — o deck fica marcado não utilizável na
// Carreira até ter as cartas, mas pode ser testado e usado no IA vs IA.
export function podeAdicionarAoDeck({ id, card, possuidas, noDeck,
  copiasDoNome, totalDeck, aceSpecNoDeck = 0, permitirNaoPossuidas = false,
  totalAuto = 0, autoAtivo = false, outrasAuto = 0 }) {
  // Contadores malformados (NaN) contam como 0, nunca liberam
  // além dos tetos por comparação falsa.
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  // v0.11.3 (Energia auto): deck cheio de auto ainda aceita carta
  // comum — o auto encolhe. Energia auto só "adiciona" transferindo
  // de outra auto. Sem auto, o teto continua 60.
  if (autoAtivo) return num(outrasAuto) > 0;
  if (num(totalDeck) - num(totalAuto) >= 60) return false;
  if (isBasicEnergyEntry(id, card)) return true;
  if (!permitirNaoPossuidas &&
      (!(possuidas > 0) || num(noDeck) >= possuidas)) return false;
  if (num(copiasDoNome) >= 4) return false;
  if (isAceSpec(card) && num(aceSpecNoDeck) >= 1) return false;
  return true;
}

// Seção do painel do deck: 'pokemon' | 'treinadores' | 'energia'.
export function secaoDaCarta(card) {
  if (!card) return 'treinadores';
  if (card.category === 'Pokemon') return 'pokemon';
  if (card.category === 'Energy') return 'energia';
  return 'treinadores';
}

// Alterações não salvas no editor (v0.7): compara o deck em edição com
// a foto tirada ao abrir o editor (ou ao salvar). Nome só com espaços
// nas pontas e ordem das cartas não contam como alteração; desfazer a
// alteração volta a ficar limpo. original null = deck novo ainda não
// salvo (ex.: duplicado no editor): qualquer conteúdo conta como sujo,
// e deck vazio sem nome também, porque sair descartaria o deck novo.
export function normalizarDeckEditor(deck) {
  if (!deck) return null;
  const cartas = (deck.cartas || [])
    .filter((e) => e && e.quantidade > 0)
    .map((e) => `${e.id}x${e.quantidade}`)
    .sort();
  // v0.11.3: switch auto e ordem das Básicas também são edição.
  return JSON.stringify({
    nome: String(deck.nome || '').trim(), cartas,
    energiasAuto: [...(deck.energiasAuto || [])].sort(),
    // v0.15.0: trocar a capa também é edição não salva.
    capa: capaDoDeck(deck),
    // Sem o campo (save antigo), a ordem é a das Básicas nas cartas.
    ordemEnergiasBasicas: deck.ordemEnergiasBasicas ||
      (deck.cartas || []).map((e) => e.id)
        .filter((id) => /^mee-00[1-8]$/.test(id) ||
          /^energia-basica-/.test(id)),
  });
}
export function deckEditorSujo(atual, original) {
  if (!atual) return false;
  if (!original) return true;
  return normalizarDeckEditor(atual) !== normalizarDeckEditor(original);
}

// ---------- v0.11.3: Energia Básica "auto", Prêmios do teste e
// recorte do deck do oponente do teste ----------

// Energia Básica de verdade (mee-001..008 e apelido antigo); outra
// carta mee-* não existe no catálogo e não vira auto.
export function ehEnergiaBasicaAuto(id) {
  return /^mee-00[1-8]$/.test(String(id ?? '')) ||
    /^energia-basica-/.test(String(id ?? ''));
}

const qtdEntrada = (deck, id) =>
  (deck.cartas || []).find((e) => e.id === id)?.quantidade || 0;
export const totalCartasDeck = (deck) => (deck?.cartas || [])
  .reduce((soma, e) => soma + Math.max(0, e.quantidade || 0), 0);

// Garante os campos aditivos do deck (schema 5, save antigo sem eles
// continua valendo): energiasAuto = ids com switch ligado;
// ordemEnergiasBasicas = ordem em que cada Energia Básica foi
// colocada no deck (desempate do resto da divisão). Deck antigo/
// importado/copiado sem os campos: auto desligado e ordem = ordem
// das Energias Básicas nas cartas.
export function normalizarAutoDeck(deck) {
  if (!deck) return deck;
  // Save/importação malformados não derrubam o editor: campo que
  // não é lista vira lista vazia, quantidade não finita/negativa
  // cai fora e duplicatas do mesmo id mesclam (como no save) —
  // sem mesclar, o painel mostrava só a 1ª entrada e o +/- mexia
  // nela, com o total do id diferente do exibido.
  const mescladas = new Map();
  for (const e of Array.isArray(deck.cartas) ? deck.cartas : []) {
    if (!e || typeof e.id !== 'string' || !e.id) continue;
    const qtd = Number(e.quantidade);
    if (!Number.isFinite(qtd) || qtd < 1) continue;
    const anterior = mescladas.get(e.id);
    const soma = Math.min(Number.MAX_SAFE_INTEGER,
      (anterior?.quantidade || 0) + Math.floor(qtd));
    if (anterior) anterior.quantidade = soma;
    else mescladas.set(e.id, { id: e.id, quantidade: soma });
  }
  deck.cartas = [...mescladas.values()];
  const ordem = [];
  const ordemSalva = Array.isArray(deck.ordemEnergiasBasicas)
    ? deck.ordemEnergiasBasicas : [];
  for (const id of [...ordemSalva, ...deck.cartas.map((e) => e.id)]) {
    if (ehEnergiaBasicaAuto(id) && !ordem.includes(id)) ordem.push(id);
  }
  deck.ordemEnergiasBasicas = ordem;
  deck.energiasAuto = [...new Set(
    Array.isArray(deck.energiasAuto) ? deck.energiasAuto : [])]
    .filter(ehEnergiaBasicaAuto);
  for (const id of deck.energiasAuto) {
    if (!deck.ordemEnergiasBasicas.includes(id)) {
      deck.ordemEnergiasBasicas.push(id);
    }
  }
  // v0.15.0: carta de capa (campo aditivo `capa`, schema 5): id de
  // uma carta da lista. Save antigo sem capa continua valendo; se a
  // capa sair da lista, troca sozinha p/ outra carta dela (a
  // primeira que não seja Energia Básica, senão a primeira).
  deck.capa = capaDoDeck(deck);
  return deck;
}

// Carta de capa válida do deck: a escolhida se ainda estiver na
// lista; senão a primeira carta da lista que não seja Energia
// Básica (capa de Energia não diz nada do deck), ou a primeira
// carta, ou null p/ deck vazio. Função pura p/ teste.
export function capaDoDeck(deck) {
  const cartas = (deck?.cartas || []).filter((e) => e && e.id && e.quantidade > 0);
  if (!cartas.length) return null;
  if (deck.capa && cartas.some((e) => e.id === deck.capa)) return deck.capa;
  const naoBasica = cartas.find((e) => !ehEnergiaBasicaAuto(e.id));
  return (naoBasica || cartas[0]).id;
}

// Capa ao copiar um deck pronto (v0.16.3, pedido dele): tentar o
// Pokémon principal/ás do deck — ex.: deck Mega Venusaur nasce com
// capa Mega Venusaur ex, não com a primeira carta da lista. A
// escolha cruza, nesta ordem de peso: nome do arquétipo/deck
// (frase inteira, mais cedo = mais principal), frequência nas
// listas do mesmo arquétipo, cópias nesta lista e "porte" da carta
// (Mega/ex/GX/V, estágio e HP). Só Pokémon entra; sem Pokémon
// conhecido devolve null e quem chama mantém o fallback atual
// (capaDoDeck). Função pura p/ teste; cardsById = catálogo EN.
const normCapa = (s) => String(s ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[’‘]/g, "'")
  .replace(/[^a-z0-9']+/g, ' ').trim();
export function capaPrincipalCopiada(cartas, cardsById = {},
  { arquetipo = '', listasArquetipo = [] } = {}) {
  const copias = new Map();
  for (const e of cartas || []) {
    const qtd = Math.max(0, Math.floor(Number(e?.quantidade) || 0));
    if (e?.id && qtd) copias.set(e.id, (copias.get(e.id) || 0) + qtd);
  }
  if (!copias.size) return null;
  // Frequência no arquétipo: em quantas listas a carta aparece e
  // com quantas cópias em média (núcleo > ajuste de uma lista só).
  const listas = (listasArquetipo || []).filter((l) => l?.cartas?.length);
  const frequencia = new Map();
  for (const lista of listas) {
    const nesta = new Map();
    for (const e of lista.cartas) {
      const qtd = Math.max(0, Math.floor(Number(e?.quantidade) || 0));
      if (e?.id && qtd) nesta.set(e.id, (nesta.get(e.id) || 0) + qtd);
    }
    for (const [id, qtd] of nesta) {
      const f = frequencia.get(id) || { listas: 0, copias: 0 };
      f.listas++; f.copias += qtd;
      frequencia.set(id, f);
    }
  }
  const dica = ` ${normCapa(arquetipo)} `;
  let melhor = null;
  for (const [id, qtd] of copias) {
    const card = cardsById?.[id];
    if (!card || !/^pok/i.test(normCapa(card.category))) continue;
    const nome = normCapa(card.name);
    // Variantes do nome p/ casar com o arquétipo: sem sufixo
    // (ex/GX/V...), sem "mega" e sem dono ("N's", "Rocket's").
    const semSufixo = nome.replace(/\s+(ex|gx|v|vmax|vstar)$/, '');
    const variantes = [...new Set([
      semSufixo,
      semSufixo.replace(/^mega /, ''),
      semSufixo.replace(/^[a-z]+'s /, ''),
      semSufixo.replace(/^mega /, '').replace(/^[a-z]+'s /, ''),
    ])].filter(Boolean);
    let pontos = 0;
    // Nome no arquétipo manda: frase mais longa e mais cedo vale
    // mais ("Mega Venusaur" > "Venusaur"; 1º nome de "Alakazam
    // Dudunsparce" é o principal). Token solto é só desempate.
    let casouFrase = false;
    for (const v of variantes) {
      const pos = dica.indexOf(` ${v} `);
      if (pos < 0) continue;
      casouFrase = true;
      pontos = Math.max(pontos,
        10000 - pos * 100 + v.length * 10);
    }
    if (!casouFrase && dica.trim()) {
      const tokensDica = new Set(dica.trim().split(' '));
      for (const t of semSufixo.split(' ')) {
        if (t.length > 2 && tokensDica.has(t)) pontos += 250;
      }
    }
    const f = frequencia.get(id);
    if (f && listas.length) {
      pontos += (f.listas / listas.length) * 600 +
        (f.copias / f.listas) * 40;
    }
    pontos += qtd * 120;
    // Porte: Mega > ex/EX > GX/V/VMAX/VSTAR > comum; estágio e HP
    // desempatam linha evolutiva (topo da linha é a cara do deck).
    if (/^mega /.test(nome)) pontos += 900;
    const sufixo = normCapa(card.suffix || '');
    if (sufixo === 'ex') pontos += 700;
    else if (['gx', 'v', 'vmax', 'vstar'].includes(sufixo)) pontos += 600;
    const estagio = normCapa(card.stage || '');
    pontos += estagio.includes('2') ? 300
      : estagio.includes('1') ? 200 : 0;
    pontos += Math.min(400, Number(card.hp) || 0) / 10;
    // Mesma carta em artes diferentes: cópias já decidiram; no
    // empate prefere a arte regular (Double rare) à ilustração.
    if (/double rare/i.test(card.rarity || '')) pontos += 5;
    if (!melhor || pontos > melhor.pontos ||
        (pontos === melhor.pontos && id.localeCompare(melhor.id) < 0)) {
      melhor = { id, pontos };
    }
  }
  return melhor?.id || null;
}
// Autos na ordem de colocação no deck (resto vai p/ as primeiras).
export function energiasAutoOrdenadas(deck) {
  normalizarAutoDeck(deck);
  return [...deck.energiasAuto].sort((a, b) =>
    deck.ordemEnergiasBasicas.indexOf(a) -
    deck.ordemEnergiasBasicas.indexOf(b));
}
export const totalAutoDeck = (deck) => energiasAutoOrdenadas(deck)
  .reduce((soma, id) => soma + qtdEntrada(deck, id), 0);

function definirQtd(deck, id, quantidade) {
  const entrada = deck.cartas.find((e) => e.id === id);
  if (quantidade > 0) {
    if (entrada) entrada.quantidade = quantidade;
    else deck.cartas.push({ id, quantidade });
  } else if (entrada) {
    deck.cartas = deck.cartas.filter((e) => e.id !== id);
  }
  if (ehEnergiaBasicaAuto(id) && quantidade > 0 &&
      !deck.ordemEnergiasBasicas.includes(id)) {
    deck.ordemEnergiasBasicas.push(id);
  }
}

// Completa o deck até 60 com as Energias auto: o restante é dividido
// igualmente entre elas e o resto vai p/ as primeiras na ordem de
// colocação. Não-auto já com 60+ => autos vão a 0 (nunca negativo) e
// o deck fica como está (>60 continua inválido). Sem auto, nada muda.
export function aplicarAutoEnergias(deck) {
  normalizarAutoDeck(deck);
  const autos = energiasAutoOrdenadas(deck);
  if (!autos.length) return deck;
  const totalNaoAuto = totalCartasDeck(deck) - totalAutoDeck(deck);
  const restante = Math.max(0, 60 - totalNaoAuto);
  const base = Math.floor(restante / autos.length);
  const resto = restante % autos.length;
  autos.forEach((id, k) => definirQtd(deck, id, base + (k < resto ? 1 : 0)));
  return deck;
}

// Liga/desliga o switch auto de uma Energia Básica. Ligar completa
// até 60 na hora (mesmo se a Energia ainda não estava no deck);
// desligar mantém as quantidades atuais de todas as cartas.
export function alternarEnergiaAuto(deck, id, ligar) {
  normalizarAutoDeck(deck);
  if (!ehEnergiaBasicaAuto(id)) return deck;
  if (ligar) {
    if (!deck.ordemEnergiasBasicas.includes(id)) {
      deck.ordemEnergiasBasicas.push(id);
    }
    if (!deck.energiasAuto.includes(id)) deck.energiasAuto.push(id);
    aplicarAutoEnergias(deck);
  } else {
    deck.energiasAuto = deck.energiasAuto.filter((x) => x !== id);
  }
  return deck;
}

// +/- manual no construtor, já com auto coerente:
// - carta comum (ou Energia Básica sem auto): muda a quantidade e o
//   auto completa/encolhe p/ voltar a 60;
// - Energia auto: transfere 1 cópia de/para as outras autos (total
//   continua 60); com uma auto só, +/- não muda nada (ela já é o
//   preenchimento inteiro — desligar o switch p/ mexer na mão).
// Retorna true se algo mudou.
export function mudarQuantidadeDeck(deck, id, delta) {
  normalizarAutoDeck(deck);
  if (!delta) return false;
  const autos = energiasAutoOrdenadas(deck);
  if (autos.includes(id)) {
    if (autos.length < 2) return false;
    if (delta > 0) {
      const doadora = [...autos].reverse()
        .find((x) => x !== id && qtdEntrada(deck, x) > 0);
      if (!doadora) return false;
      definirQtd(deck, doadora, qtdEntrada(deck, doadora) - 1);
      definirQtd(deck, id, qtdEntrada(deck, id) + 1);
      return true;
    }
    if (!qtdEntrada(deck, id)) return false;
    const receptora = autos.find((x) => x !== id);
    definirQtd(deck, id, qtdEntrada(deck, id) - 1);
    definirQtd(deck, receptora, qtdEntrada(deck, receptora) + 1);
    return true;
  }
  const atual = qtdEntrada(deck, id);
  const nova = Math.max(0, atual + delta);
  if (nova === atual) return false;
  definirQtd(deck, id, nova);
  aplicarAutoEnergias(deck);
  return true;
}

// Limpar o deck limpa também o auto (senão o deck "limpo" nasceria
// com 60 Energias). Importar/copiar: o estado auto vem do deck de
// origem (ou desligado), nunca do deck que estava em edição.
export function limparDeckEditor(deck) {
  deck.cartas = [];
  deck.energiasAuto = [];
  deck.ordemEnergiasBasicas = [];
  deck.capa = null;
  return deck;
}
export function deckImportadoEditor(raw) {
  const cartas = Array.isArray(raw) ? raw : raw?.cartas;
  if (!Array.isArray(cartas) ||
      !cartas.every((c) => c && typeof c.id === 'string')) return null;
  const deck = {
    // Nome não-texto (objeto/número) vira '' em vez de quebrar o
    // .trim() de quem importa.
    nome: (!Array.isArray(raw) && typeof raw?.nome === 'string')
      ? raw.nome : '',
    cartas: cartas
      .map((c) => ({ id: c.id,
        quantidade: Math.max(0, Math.floor(c.quantidade) || 0) }))
      .filter((c) => c.quantidade > 0),
    energiasAuto: (!Array.isArray(raw) && raw?.energiasAuto) || [],
    ordemEnergiasBasicas:
      (!Array.isArray(raw) && raw?.ordemEnergiasBasicas) || [],
    capa: (!Array.isArray(raw) && raw?.capa) || null,
  };
  normalizarAutoDeck(deck);
  aplicarAutoEnergias(deck);
  return deck;
}

// Prêmios proporcionais ao tamanho do deck no teste (v0.11.3):
// até 19 = 1, 20-29 = 2, 30-39 = 3, 40-49 = 4, 50-59 = 5, 60 = 6.
export function premiosPorTamanhoDeck(total) {
  const n = Math.max(0, Math.floor(Number(total) || 0));
  if (n >= 60) return 6;
  if (n >= 50) return 5;
  if (n >= 40) return 4;
  if (n >= 30) return 3;
  if (n >= 20) return 2;
  return 1;
}

// Teste contra IA (v0.11.3): deck <60 pode, desde que tenha Pokémon
// Básico; >60 ou sem Básico bloqueia. Carta desconhecida também
// bloqueia (o motor não sabe o que ela é). Posse/cópias/ACE SPEC
// não bloqueiam o teste. erros = códigos de validateDeck.
export function podeTestarDeck(erros, total) {
  const lista = erros || [];
  return total <= 60 && !lista.includes('semBasico') &&
    !lista.includes('cartaDesconhecida');
}

// Recorta o deck do oponente do teste p/ o mesmo tamanho do deck do
// jogador (v0.11.3), mantendo o deck funcional: Básicos suficientes,
// linhas evolutivas não crescentes p/ cima (evolução nunca passa a
// quantidade do pré-estágio retido) e Energias proporcionais.
// Abaixo de 15 cartas não dá p/ montar mão+Prêmios+deck funcionais:
// devolve o deck de 60 como está (recortado:false) — decisão
// documentada no relatório da v0.11.3.
export const TAMANHO_MINIMO_RECORTE_TESTE = 15;
export function recortarDeckParaTamanho(cartas, tamanho, { cardsById = {} } = {}) {
  const entradas = (cartas || [])
    .filter((e) => e && e.id && e.quantidade > 0)
    .map((e) => ({ id: e.id, quantidade: Math.floor(e.quantidade) }));
  const totalOriginal = entradas.reduce((s, e) => s + e.quantidade, 0);
  const alvo = Math.floor(Number(tamanho) || 0);
  if (alvo >= totalOriginal) {
    return { cartas: entradas, total: totalOriginal, recortado: false };
  }
  if (alvo < TAMANHO_MINIMO_RECORTE_TESTE) {
    return { cartas: entradas, total: totalOriginal, recortado: false,
      motivo: 'pequenoDemais' };
  }
  const card = (id) => cardsById[id];
  const ehBasico = (e) => card(e.id)?.category === 'Pokemon' &&
    String(card(e.id)?.stage || '').replace(/\s+/g, '') === 'Basic';
  const ehEnergia = (e) => isBasicEnergyEntry(e.id, card(e.id)) ||
    card(e.id)?.category === 'Energy';
  const selecionado = new Map();
  const qtdSel = (id) => selecionado.get(id) || 0;
  const totalSel = () => [...selecionado.values()].reduce((s, n) => s + n, 0);
  const nomeSel = (nome) => entradas
    .filter((e) => card(e.id)?.name === nome)
    .reduce((s, e) => s + qtdSel(e.id), 0);
  // Evolução só entra se o pré-estágio retido cobre a cópia nova.
  const podeEntrar = (e) => {
    if (qtdSel(e.id) >= e.quantidade) return false;
    const evolveFrom = card(e.id)?.evolveFrom;
    if (evolveFrom && nomeSel(evolveFrom) <=
        entradas.filter((x) => card(x.id)?.name === card(e.id)?.name)
          .reduce((s, x) => s + qtdSel(x.id), 0)) return false;
    return true;
  };
  const adicionar = (e) => selecionado.set(e.id, qtdSel(e.id) + 1);
  // 1) Básicos suficientes p/ não travar no mulligan.
  const basicosAlvo = Math.min(
    entradas.filter(ehBasico).reduce((s, e) => s + e.quantidade, 0),
    Math.max(4, Math.round(alvo / 6)));
  const basicosOrdenados = entradas.filter(ehBasico)
    .sort((a, b) => b.quantidade - a.quantidade);
  let basicos = 0;
  while (basicos < basicosAlvo && totalSel() < alvo) {
    const e = basicosOrdenados.find((x) => qtdSel(x.id) < x.quantidade &&
      // rodada: prefere espalhar entre os Básicos antes de empilhar
      qtdSel(x.id) === Math.min(...basicosOrdenados
        .filter((y) => qtdSel(y.id) < y.quantidade)
        .map((y) => qtdSel(y.id))));
    if (!e) break;
    adicionar(e); basicos++;
  }
  // 2) Energias proporcionais (pelo menos ~1/5 do deck recortado).
  const energiasOriginal = entradas.filter(ehEnergia)
    .reduce((s, e) => s + e.quantidade, 0);
  const energiasAlvo = Math.min(energiasOriginal,
    Math.max(Math.ceil(alvo / 5),
      Math.round(energiasOriginal * alvo / totalOriginal)));
  // 3) Resto por maior déficit proporcional (quantidade x alvo/total),
  //    respeitando linhas; Energia entra quando o espaço aperta.
  while (totalSel() < alvo) {
    const energiasSel = entradas.filter(ehEnergia)
      .reduce((s, e) => s + qtdSel(e.id), 0);
    const faltamEnergias = energiasAlvo - energiasSel;
    const vagas = alvo - totalSel();
    const candidatos = entradas.filter(podeEntrar)
      .filter((e) => faltamEnergias >= vagas ? ehEnergia(e) : true);
    if (!candidatos.length) break;
    candidatos.sort((a, b) => {
      const deficit = (e) =>
        e.quantidade * alvo / totalOriginal - qtdSel(e.id);
      return deficit(b) - deficit(a) || b.quantidade - a.quantidade;
    });
    adicionar(candidatos[0]);
  }
  // Se alguma linha ficou sem pré-estágio (não deveria), troca a
  // evolução órfã por Energia/Básico disponível p/ fechar o tamanho.
  for (const e of entradas) {
    while (card(e.id)?.evolveFrom && qtdSel(e.id) > 0 &&
        nomeSel(card(e.id).evolveFrom) === 0) {
      selecionado.set(e.id, qtdSel(e.id) - 1);
      const reposicao = entradas.find((x) =>
        (ehEnergia(x) || ehBasico(x)) && qtdSel(x.id) < x.quantidade);
      if (reposicao) adicionar(reposicao);
    }
  }
  const saida = entradas
    .map((e) => ({ id: e.id, quantidade: qtdSel(e.id) }))
    .filter((e) => e.quantidade > 0);
  return { cartas: saida, total: totalSel(), recortado: true };
}
