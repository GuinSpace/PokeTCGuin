// Ferramentas de teste do clone beta test (núcleo puro).
//
// Este módulo SÓ existe na cópia "beta test" do jogo: o jogo
// principal não o importa, não tem a tela e nunca vê estas
// funções. Tudo aqui mexe apenas no arquivo de carreira beta
// recebido (mesmo contrato mutante de applyBattleReward em
// save.js) ou devolve listas p/ a plataforma apagar — e a
// plataforma do beta só grava em chaves localStorage com o
// prefixo beta-test (nunca a pasta save/ nem as chaves do jogo
// oficial). Save manipulado aqui é descartável por desenho:
// o reset apaga só as chaves beta-test e o jogo recomeça do
// zero, sem tocar em nada do principal.
//
// Nada aqui lança por entrada malformada: valor inválido vira
// "não fez nada" com o motivo no retorno, p/ a tela avisar.

import { addToCollection, normalizeCollection } from './packs.js';
import {
  TIPOS_LIDER, DIFICULDADES_LIDER,
  VITORIAS_PARA_DESBLOQUEAR_LIDER, normalizarLideres,
} from './lideres.js';

// Prefixo de TODAS as chaves do beta no localStorage (perfil,
// carreiras, competitivos, batalha salva e a marca de reload do
// service worker). O reset só apaga chaves com este prefixo.
export const PREFIXO_CHAVES_BETA = 'beta-test-';

// Tetos p/ um clique errado não gerar saldo absurdo que o save
// depois normaliza p/ MAX_SAFE_INTEGER (moedas/pacotes que não
// decrementam). Folgados p/ qualquer teste real.
export const MAX_MOEDAS_BETA = 100000000;
export const MAX_PACOTES_BETA = 9999;
export const MAX_COPIAS_CARTA_BETA = 999;

const ehObjeto = (v) => Boolean(v) && typeof v === 'object' &&
  !Array.isArray(v);

// Quantidade pedida na tela: inteiro positivo dentro do teto,
// senão null (a tela avisa e nada muda). Aceita texto do input.
export function quantidadeBeta(valor, teto) {
  const n = typeof valor === 'string'
    ? Number(valor.trim().replace(/\./g, '').replace(',', '.'))
    : Number(valor);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(teto, Math.floor(n));
}

function carreiraDe(dados) {
  if (!ehObjeto(dados)) return null;
  if (!ehObjeto(dados.carreira)) dados.carreira = {};
  return dados.carreira;
}

// Chaves que o reset pode apagar: só as do beta. A chave do
// jogo oficial (pokemon-tcg-...) nunca entra, mesmo se a lista
// vier com tudo que existe no localStorage da origem.
export function chavesBetaParaResetar(chaves) {
  return (Array.isArray(chaves) ? chaves : [])
    .filter((c) => typeof c === 'string' &&
      c.startsWith(PREFIXO_CHAVES_BETA));
}

// Dar moedas à carreira beta. Devolve { moedas } com o saldo
// novo, ou null se a quantidade é inválida.
export function darMoedasBeta(dados, valor) {
  const carreira = carreiraDe(dados);
  const qtd = quantidadeBeta(valor, MAX_MOEDAS_BETA);
  if (!carreira || !qtd) return null;
  const atual = Number.isFinite(carreira.moedas)
    ? Math.max(0, Math.floor(carreira.moedas)) : 0;
  carreira.moedas = Math.min(
    Number.MAX_SAFE_INTEGER, atual + qtd);
  return { moedas: carreira.moedas, adicionadas: qtd };
}

// Dar pacotes guardados de uma coleção escolhida (origem
// 'beta-test', p/ dar p/ ver no save de onde vieram; abrir
// funciona igual aos outros). Mescla na entrada beta da mesma
// coleção em vez de empilhar entradas repetidas.
export function darPacotesBeta(dados, colecao, valor) {
  const carreira = carreiraDe(dados);
  const qtd = quantidadeBeta(valor, MAX_PACOTES_BETA);
  if (!carreira || !qtd || typeof colecao !== 'string' ||
      !colecao.trim()) {
    return null;
  }
  if (!Array.isArray(carreira.pacotes)) carreira.pacotes = [];
  const entrada = carreira.pacotes.find((p) =>
    p && p.colecao === colecao && p.origem === 'beta-test');
  if (entrada) {
    const atual = Number.isFinite(entrada.quantidade)
      ? Math.max(0, Math.floor(entrada.quantidade)) : 0;
    entrada.quantidade = Math.min(MAX_PACOTES_BETA, atual + qtd);
  } else {
    carreira.pacotes.push(
      { colecao, quantidade: qtd, origem: 'beta-test' });
  }
  const total = carreira.pacotes
    .filter((p) => p && p.colecao === colecao)
    .reduce((soma, p) => soma +
      (Number.isFinite(p.quantidade)
        ? Math.max(0, Math.floor(p.quantidade)) : 0), 0);
  return { colecao, adicionados: qtd, totalColecao: total };
}

// Adicionar cópias de cartas específicas à coleção beta.
// itens: [{ id, quantidade }] — id fora do catálogo NÃO entra
// (carta fantasma no save quebraria deck/coleção) e volta em
// desconhecidas p/ a tela avisar. Variante normal, igual a
// carta comprada/aberta sem foil.
export function adicionarCartasBeta(dados, itens, cardsById = {}) {
  if (!ehObjeto(dados)) return null;
  const validos = [];
  const desconhecidas = [];
  for (const item of Array.isArray(itens) ? itens : []) {
    const id = typeof item === 'string' ? item : item?.id;
    const qtd = quantidadeBeta(
      typeof item === 'string' ? 1 : item?.quantidade ?? 1,
      MAX_COPIAS_CARTA_BETA);
    if (typeof id !== 'string' || !id.trim() || !qtd) continue;
    if (!cardsById[id]) {
      if (!desconhecidas.includes(id)) desconhecidas.push(id);
      continue;
    }
    validos.push({ id, quantidade: qtd, variante: 'normal' });
  }
  if (validos.length) {
    dados.colecao = addToCollection(
      normalizeCollection(dados.colecao), validos).colecao;
  }
  return {
    adicionadas: validos,
    totalCopias: validos.reduce((s, i) => s + i.quantidade, 0),
    desconhecidas,
  };
}

const normalizarBusca = (s) => String(s ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().trim();

// Busca p/ adicionar carta: id exato primeiro, depois id
// começando pelo termo, depois nome contendo o termo (sem
// acento/caixa, igual às outras buscas do jogo). Limite p/ a
// lista da tela não virar o catálogo inteiro.
export function buscarCartasBeta(cardsById = {}, termo, limite = 20) {
  const q = normalizarBusca(termo);
  if (!q) return [];
  const teto = Math.max(1, Math.floor(Number(limite) || 20));
  const exato = [];
  const prefixoId = [];
  const nome = [];
  for (const card of Object.values(cardsById || {})) {
    if (!card?.id) continue;
    const id = normalizarBusca(card.id);
    if (id === q) exato.push(card);
    else if (id.startsWith(q)) prefixoId.push(card);
    else if (normalizarBusca(card.name).includes(q)) nome.push(card);
  }
  const porNome = (a, b) =>
    String(a.name || '').localeCompare(String(b.name || '')) ||
    String(a.id).localeCompare(String(b.id));
  return [...exato, ...prefixoId.sort(porNome), ...nome.sort(porNome)]
    .slice(0, teto);
}

// Desbloquear líder(es) e dificuldade(s) no save beta.
// - tipo: um de TIPOS_LIDER ou 'todos'/null p/ todos.
// - ateDificuldade: libera a sequência ATÉ ela (inclusive).
//   Liberar além do Fácil marca as dificuldades anteriores
//   como vencidas — é assim que a sequência de lideres.js
//   libera a próxima — mas NÃO dá medalha nem conta vitória:
//   medalha continua sendo só da primeira vitória de verdade,
//   p/ dar p/ testar esse fluxo também. Sem ateDificuldade,
//   só desbloqueia o líder (Fácil liberado).
// O contador de vitórias aleatórias sobe p/ o mínimo do
// desbloqueio (nunca desce: quem já tinha mais, mantém).
export function desbloquearLideresBeta(dados, {
  tipo = null, ateDificuldade = null,
} = {}) {
  const carreira = carreiraDe(dados);
  if (!carreira) return null;
  const tipos = (!tipo || tipo === 'todos')
    ? [...TIPOS_LIDER]
    : (TIPOS_LIDER.includes(tipo) ? [tipo] : []);
  if (!tipos.length) return null;
  const indiceAlvo = ateDificuldade
    ? DIFICULDADES_LIDER.indexOf(ateDificuldade) : -1;
  if (ateDificuldade && indiceAlvo < 0) return null;
  const lideres = normalizarLideres(carreira.lideres);
  for (const t of tipos) {
    lideres.vitoriasPorTipo[t] = Math.max(
      lideres.vitoriasPorTipo[t] || 0,
      VITORIAS_PARA_DESBLOQUEAR_LIDER);
    if (indiceAlvo > 0) {
      const progresso = lideres.progresso[t] ||
        (lideres.progresso[t] = {
          vencidas: [], medalhaEm: null, vitorias: 0, derrotas: 0,
        });
      // Anteriores ao alvo vencidas; o alvo em si fica liberado
      // e não vencido (é a dificuldade que se quer testar).
      for (const d of DIFICULDADES_LIDER.slice(0, indiceAlvo)) {
        if (!progresso.vencidas.includes(d)) {
          progresso.vencidas.push(d);
        }
      }
      progresso.vencidas = DIFICULDADES_LIDER.filter(
        (d) => progresso.vencidas.includes(d));
    }
  }
  carreira.lideres = lideres;
  return { tipos, ateDificuldade: ateDificuldade || 'facil' };
}

// Lista de ids digitada na tela (mão preparada / adicionar em
// lote): separada por vírgula, ponto e vírgula, espaço ou
// linha; repetição = cópias; aceita "id x4" e "4x id".
// Teto de 60 ids (tamanho de um deck) p/ colagem errada não
// travar nada.
export function interpretarIdsBeta(texto) {
  const ids = [];
  const tokens = String(texto ?? '')
    .split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  let multiplicadorPendente = 1;
  let ultimoId = null;
  for (const token of tokens) {
    // "id x3": o xN depois do id multiplica o id anterior.
    const multiplicadorDoAnterior = token.match(/^(?:x|×)(\d+)$/i);
    if (multiplicadorDoAnterior && ultimoId) {
      const vezes = Math.max(1,
        Math.min(60, Number(multiplicadorDoAnterior[1]) || 1));
      for (let i = 1; i < vezes && ids.length < 60; i++) {
        ids.push(ultimoId);
      }
      ultimoId = null;
      continue;
    }
    // "3x id": o Nx antes do id multiplica o próximo.
    const multiplicadorDoProximo = token.match(/^(\d+)(?:x|×)$/i);
    if (multiplicadorDoProximo) {
      multiplicadorPendente = Math.max(1,
        Math.min(60, Number(multiplicadorDoProximo[1]) || 1));
      ultimoId = null;
      continue;
    }
    const comMultiplicador = token.match(/^(.+?)(?:x|×)(\d+)$/i);
    const id = comMultiplicador ? comMultiplicador[1] : token;
    const vezes = comMultiplicador
      ? Math.max(1, Math.min(60, Number(comMultiplicador[2]) || 1))
      : multiplicadorPendente;
    multiplicadorPendente = 1;
    ultimoId = id;
    for (let i = 0; i < vezes && ids.length < 60; i++) ids.push(id);
    if (ids.length >= 60) break;
  }
  return ids;
}

// Preparar a mão inicial da batalha de teste com cartas certas:
// troca cartas do baralho/Prêmios do jogador p/ a mão, sem
// mudar o tamanho da mão nem o total de cartas (o que sai da
// mão volta p/ o baralho). Carta pedida que já está na mão
// conta como atendida; a que não está no deck volta em
// naoEncontradas (a tela avisa — p/ entrar, ela precisa estar
// no deck ativo). Se a mão preparada ficar sem Pokémon Básico,
// um Básico do baralho/Prêmios entra no lugar da última carta
// não pedida (sem Básico a preparação travaria); se TODAS são
// pedidas e nenhuma é Básica, a última pedida sai — e isso
// volta em basicoForcado p/ a tela avisar.
// ehBasico(id) é injetado (isBasicPokemon do motor) p/ este
// núcleo não importar o motor inteiro.
export function prepararMaoBeta(state, idsPedidos, ehBasico) {
  const jogador = state?.jogadores?.[0];
  const pedidos = (Array.isArray(idsPedidos) ? idsPedidos : [])
    .filter((id) => typeof id === 'string' && id);
  const resultado = {
    naMao: [], naoEncontradas: [], basicoForcado: null,
  };
  if (!jogador || !Array.isArray(jogador.mao) || !pedidos.length) {
    resultado.naoEncontradas = [...pedidos];
    return resultado;
  }
  if (!Array.isArray(jogador.deck)) jogador.deck = [];
  if (!Array.isArray(jogador.premios)) jogador.premios = [];
  const protegidas = new Set(); // índices da mão que são pedidos
  for (const id of pedidos) {
    const naMao = jogador.mao.findIndex(
      (c, i) => c === id && !protegidas.has(i));
    if (naMao >= 0) {
      protegidas.add(naMao);
      resultado.naMao.push(id);
      continue;
    }
    // Procura no baralho e depois nos Prêmios.
    let origem = jogador.deck;
    let indice = origem.indexOf(id);
    if (indice < 0) {
      origem = jogador.premios;
      indice = origem.indexOf(id);
    }
    // Carta que sai da mão: a última não pedida. Sem nenhuma
    // (mão inteira pedida), não há onde encaixar mais uma.
    let sai = -1;
    for (let i = jogador.mao.length - 1; i >= 0; i--) {
      if (!protegidas.has(i)) { sai = i; break; }
    }
    if (indice < 0 || sai < 0) {
      resultado.naoEncontradas.push(id);
      continue;
    }
    const [carta] = origem.splice(indice, 1);
    jogador.deck.push(jogador.mao[sai]);
    jogador.mao[sai] = carta;
    protegidas.add(sai);
    resultado.naMao.push(id);
  }
  // Mão sem Básico trava a preparação: garante um, se o deck
  // tiver algum fora da mão.
  const temBasico = typeof ehBasico === 'function' &&
    jogador.mao.some((id) => ehBasico(id));
  if (typeof ehBasico === 'function' && !temBasico) {
    let origem = jogador.deck;
    let indice = origem.findIndex((id) => ehBasico(id));
    if (indice < 0) {
      origem = jogador.premios;
      indice = origem.findIndex((id) => ehBasico(id));
    }
    if (indice >= 0 && jogador.mao.length) {
      let sai = -1;
      for (let i = jogador.mao.length - 1; i >= 0; i--) {
        if (!protegidas.has(i)) { sai = i; break; }
      }
      if (sai < 0) sai = jogador.mao.length - 1;
      const [basico] = origem.splice(indice, 1);
      resultado.basicoForcado = {
        entrou: basico, saiu: jogador.mao[sai],
      };
      jogador.deck.push(jogador.mao[sai]);
      jogador.mao[sai] = basico;
    }
  }
  return resultado;
}

// Dar a mesma quantidade de pacotes guardados de TODAS as
// coleções de uma vez (além dos pacotes de uma coleção só):
// colecoesIds é a lista de coleções com pacote da tela, sem
// repetição. Quantidade inválida ou lista vazia = null, nada
// muda. O teto por coleção é o mesmo de darPacotesBeta.
export function darPacotesTodasColecoesBeta(dados, colecoesIds, valor) {
  const qtd = quantidadeBeta(valor, MAX_PACOTES_BETA);
  const ids = [...new Set((Array.isArray(colecoesIds)
    ? colecoesIds : [])
    .filter((id) => typeof id === 'string' && id.trim()))];
  if (!ehObjeto(dados) || !qtd || !ids.length) return null;
  let adicionados = 0;
  for (const id of ids) {
    const r = darPacotesBeta(dados, id, qtd);
    if (r) adicionados += r.adicionados;
  }
  if (!adicionados) return null;
  return { colecoes: ids.length, porColecao: qtd, adicionados };
}

// Preparar a coleção beta p/ testar o auto-deck Recomendado:
// entra quase um deck competitivo inteiro (a primeira lista da
// biblioteca com todas as cartas no catálogo, 1 cópia a menos
// de cada carta que pede 2+) mais Treinadores de outras listas
// como substitutos viáveis — o Recomendado tem que reconhecer o
// arquétipo, mostrar a posse parcial e completar o que falta
// com essas cartas. Só adiciona à coleção beta (nunca remove);
// rodar de novo só completa o que faltar p/ esse estado.
export function prepararColecaoRecomendadoBeta(
  dados, listas, cardsById = {}) {
  if (!ehObjeto(dados) || !Array.isArray(listas)) return null;
  const ehBasica = (id) => /^mee-00[1-8]$/.test(id);
  const lista = listas.find((l) => Array.isArray(l?.cartas)
    && l.cartas.reduce((soma, e) => soma + (e.quantidade || 0), 0) === 60
    && l.cartas.every((e) => ehBasica(e.id) || cardsById[e.id]));
  if (!lista) return null;
  const itens = [];
  const naLista = new Set();
  for (const e of lista.cartas) {
    if (ehBasica(e.id)) continue;
    naLista.add(e.id);
    itens.push({
      id: e.id,
      quantidade: Math.max(1, (e.quantidade || 1) - 1),
    });
  }
  // Substitutos: Treinadores das outras listas (2 cópias, até 40
  // nomes, ordem da biblioteca) que não estão na lista escolhida.
  const substitutos = new Set();
  for (const outra of listas) {
    if (outra === lista || substitutos.size >= 40) continue;
    for (const e of outra?.cartas || []) {
      if (substitutos.size >= 40) break;
      const card = cardsById[e.id];
      if (card?.category !== 'Trainer' || naLista.has(e.id)
        || substitutos.has(e.id)) continue;
      substitutos.add(e.id);
      itens.push({ id: e.id, quantidade: 2 });
    }
  }
  const r = adicionarCartasBeta(dados, itens, cardsById);
  if (!r?.totalCopias) return null;
  return {
    arquetipo: lista.arquetipo || lista.id || 'competitivo',
    totalCopias: r.totalCopias,
    substitutos: substitutos.size,
  };
}
