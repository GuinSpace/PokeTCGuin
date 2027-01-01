// Save atual (schema v5): saves múltiplos de Carreira.
// Só o formato vigente é suportado; saves de versões antigas não
// são migrados.
//
// O que é GLOBAL (save/perfil.json):
//   configurações (língua do jogo inteiro, nome do rival; o nome do
//   jogador NÃO fica no perfil — é o nome da carreira, campo único
//   no arquivo dela; ver syncPlayerName),
//   decks do Modo Livre, cartas personalizadas e efeitos personalizados.
// O que é POR CARREIRA (save/carreira/<arquivo>.json, um arquivo por carreira):
//   progresso da Carreira (moedas, pacotes, medalhas, rival), coleção,
//   decks da Carreira e histórico de batalhas.
// Assim dá para ter quantas carreiras quiser, escolhendo qual arquivo
// carregar, sem apagar nada.
import { DEFAULT_LANGUAGE, isSupportedLanguage } from './i18n.js';
import { rivalTypeFor, STARTER_TYPES } from './rival.js';
import { normalizeCollection, addToCollection } from './packs.js';
import { normalizarLideres, estadoLideresVazio } from './lideres.js';
import {
  normalizarDesejadasManuais, normalizarVitrine,
} from './loja.js';
import {
  normalizarConfigJanela, normalizarModoAtualizacao,
} from './plataforma-ui.js';
import {
  normalizarSelecaoMoedas, normalizarMoedasPersonalizadas,
} from './coin.js';

export const SCHEMA_VERSION = 5;

// ---------- Perfil global ----------
export function defaultProfile() {
  return {
    versao: SCHEMA_VERSION,
    tipo: 'perfil',
    criadoEm: new Date().toISOString(),
    configuracoes: {
      lingua: DEFAULT_LANGUAGE,
      // O nome do jogador é o nome da carreira, guardado só nela.
      nomeRival: 'Rival',
      // Cara da moeda: chaves marcadas nos checkboxes (vazia =
      // aleatório entre todas) + imagens próprias adicionadas
      // (data URL aparada, vale no executável e na web/PWA).
      moedasSelecionadas: [],
      moedasPersonalizadas: [],
      // Janela do executável Windows (v0.16.3): tamanho e como
      // abre. Só o shell lê/aplica (save/janela.json espelha);
      // na web/PWA o bloco nem aparece nas Configurações.
      janela: normalizarConfigJanela(null),
      // Atualização do jogo no executável: 'nunca' |
      // 'perguntar' | 'automatica' (ver plataforma-ui.js).
      // Na web/PWA o bloco nem aparece nas Configurações.
      atualizacao: normalizarModoAtualizacao(null),
    },
    decksLivres: [],
    cartasPersonalizadas: [],
    efeitosPersonalizados: {},
    ultimaCarreira: null,
  };
}

export function normalizarPerfil(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object' || raw.versao !== SCHEMA_VERSION ||
      raw.tipo !== 'perfil') return base;
  const cfg = raw.configuracoes && typeof raw.configuracoes === 'object' &&
      !Array.isArray(raw.configuracoes) ? raw.configuracoes : {};
  return {
    versao: SCHEMA_VERSION,
    tipo: 'perfil',
    criadoEm: typeof raw.criadoEm === 'string' ? raw.criadoEm : base.criadoEm,
    configuracoes: {
      lingua: isSupportedLanguage(cfg.lingua)
        ? cfg.lingua : DEFAULT_LANGUAGE,
      nomeRival: typeof cfg.nomeRival === 'string' && cfg.nomeRival.trim()
        ? cfg.nomeRival : 'Rival',
      moedasSelecionadas: normalizarSelecaoMoedas(cfg.moedasSelecionadas),
      moedasPersonalizadas:
        normalizarMoedasPersonalizadas(cfg.moedasPersonalizadas),
      janela: normalizarConfigJanela(cfg.janela),
      atualizacao: normalizarModoAtualizacao(cfg.atualizacao),
    },
    // Só objetos: null/texto solto numa lista do perfil parcial
    // derrubaria quem lê deck/carta personalizada no boot.
    decksLivres: Array.isArray(raw.decksLivres)
      ? raw.decksLivres.filter((d) => d && typeof d === 'object' &&
          !Array.isArray(d)) : [],
    cartasPersonalizadas: Array.isArray(raw.cartasPersonalizadas)
      ? raw.cartasPersonalizadas.filter((d) => d &&
          typeof d === 'object' && !Array.isArray(d)) : [],
    efeitosPersonalizados:
      raw.efeitosPersonalizados &&
        typeof raw.efeitosPersonalizados === 'object' &&
        !Array.isArray(raw.efeitosPersonalizados)
        ? raw.efeitosPersonalizados : {},
    ultimaCarreira: typeof raw.ultimaCarreira === 'string'
      ? raw.ultimaCarreira : null,
  };
}

export function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') return ['Perfil não é um objeto'];
  if (profile.versao !== SCHEMA_VERSION) errors.push('Versão de save não suportada');
  if (profile.tipo !== 'perfil') errors.push('Perfil com tipo inválido');
  if (!profile.configuracoes || typeof profile.configuracoes !== 'object') {
    errors.push('Falta "configuracoes"');
  } else if (!isSupportedLanguage(profile.configuracoes.lingua)) {
    errors.push(`Língua não suportada: ${profile.configuracoes.lingua}`);
  }
  return errors;
}

// ---------- Arquivo de carreira ----------
export function slugify(text) {
  const slug = String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'carreira';
}

export function uniqueCareerFilename(nome, existentes = []) {
  const taken = new Set(existentes);
  const base = slugify(nome);
  let arquivo = `${base}.json`;
  for (let i = 2; taken.has(arquivo); i++) arquivo = `${base}-${i}.json`;
  return arquivo;
}

export function isSafeCareerFilename(arquivo) {
  return typeof arquivo === 'string' && /^[a-z0-9][a-z0-9-]*\.json$/.test(arquivo);
}

export function createCareerFile({ nome, nomeRival, tipo, starterDecks, colecaoPacotes }) {
  if (!STARTER_TYPES.includes(tipo)) throw new Error(`Tipo inicial inválido: ${tipo}`);
  const rivalTipo = rivalTypeFor(tipo);
  const deckJogador = starterDecks[tipo];
  const deckRival = starterDecks[rivalTipo];
  if (!deckJogador || !deckRival) throw new Error('Decks iniciais não carregados');
  const agora = new Date().toISOString();
  const colecaoBruta = {};
  for (const e of deckJogador.cartas) {
    if (String(e.id).startsWith('energia-basica-') || /^mee-00[1-8]$/.test(e.id)) continue;
    colecaoBruta[e.id] = Math.max(colecaoBruta[e.id] || 0, e.quantidade);
  }
  const colecao = normalizeCollection(colecaoBruta);
  const nomeFinal = String(nome || '').trim() || 'Carreira';
  return {
    versao: SCHEMA_VERSION,
    tipo: 'carreira',
    nome: nomeFinal,
    criadaEm: agora,
    atualizadaEm: agora,
    carreira: {
      criadaEm: agora,
      tipoInicial: tipo,
      moedas: 1000,
      pacotes: [{ colecao: colecaoPacotes, quantidade: 5, origem: 'inicial' }],
      medalhas: [],
      // Beta test: líderes de ginásio (contador de vitórias
      // aleatórias por tipo + progresso/medalha por líder).
      lideres: estadoLideresVazio(),
      estatisticas: { vitorias: 0, derrotas: 0 },
      // v0.11 (aditivo, schema v5): V/D por dificuldade, bônus único
      // de primeira vitória por dificuldade+tipo e último arquétipo
      // sorteado por tipo/dificuldade (não repetir em sequência).
      estatisticasDificuldade: {},
      primeirasVitorias: {},
      ultimoArquetipo: {},
      // v0.16.0 (aditivo, schema v5): último nome de personagem
      // sorteado p/ a IA aleatória, p/ não repetir em sequência.
      ultimoNomeIA: null,
      rival: {
        nome: nomeRival || 'Rival',
        tipo: rivalTipo,
        // Inventário inicial = cartas do deck inicial dele (sem
        // Energias Básicas, que são grátis); o deck evolui daí.
        inventario: normalizeCollection(Object.fromEntries(
          deckRival.cartas
            .filter((e) => !String(e.id).startsWith('energia-basica-') &&
              !/^mee-00[1-8]$/.test(e.id))
            .map((e) => [e.id, e.quantidade]))),
        excedentes: {},
        pacotesCredito: 0,
        pacotesAbertos: 0,
        historicoPacotes: [],
        mudancasDeck: [],
        estatisticas: { vitorias: 0, derrotas: 0 },
        deck: deckRival.cartas,
      },
    },
    colecao,
    // v0.13 (aditivo, schema v5): desejadas manuais (coração) e
    // vitrine da loja de avulsas (null = ainda não sorteada; a
    // primeira sorteia ao abrir a loja).
    desejadasManuais: [],
    vitrineAvulsas: null,
    decksCarreira: [
      { id: 'deck-inicial', nome: deckJogador.nome, cartas: deckJogador.cartas },
    ],
    deckSelecionado: 'deck-inicial',
    historicoBatalhas: [],
  };
}

// ---------- Normalização defensiva do arquivo de carreira ----------
// O save viaja entre versões/máquinas e pode vir truncado ou editado
// à mão: normalizarArquivoCarreira NUNCA lança. Entrada que não é do
// schema atual devolve null (sem reintroduzir compatibilidade com
// saves antigos); dentro do schema atual, campo malformado é
// saneado/descartado e o resto da carreira é preservado — um deck
// null ou um rival texto não podem derrubar a abertura do jogo nem
// as outras carreiras. Nada aqui muta a entrada (cópias novas), p/
// objeto congelado também não lançar.
const ehObjeto = (v) => Boolean(v) && typeof v === 'object' &&
  !Array.isArray(v);
const textoValido = (v) => (typeof v === 'string' && v.trim() ? v : null);
// Moedas/pacotes/contadores: inteiro >= 0 e finito. Fracionário
// arredonda p/ baixo (2,5 pacotes = 2), negativo/NaN/Infinity/texto
// viram o padrão — nunca fração nem saldo negativo no save.
function inteiroNaoNegativo(valor, padrao = 0) {
  // Teto seguro: 1e21 pacotes não decrementava ao abrir (1e21 - 1
  // === 1e21, pacote infinito) e 1e308 moedas somava p/ Infinity,
  // que o JSON grava null e a leitura seguinte zera o saldo.
  return typeof valor === 'number' && Number.isFinite(valor)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(valor)))
    : padrao;
}
const dataValida = (v) => (typeof v === 'string' &&
  !Number.isNaN(Date.parse(v)) ? v : null);
const listaIds = (v) => (Array.isArray(v)
  ? [...new Set(v.filter((id) => textoValido(id)))] : []);

// Entradas de deck [{ id, quantidade }] mescladas por id, sem zeros
// nem entradas inválidas (null, texto solto vira 1 cópia daquele id,
// quantidade fracionária/negativa/não finita cai fora ou arredonda).
function normalizarEntradasCartas(cartas) {
  const porId = new Map();
  for (const e of Array.isArray(cartas) ? cartas : []) {
    const id = typeof e === 'string' ? e : (ehObjeto(e) ? e.id : null);
    const quantidade = typeof e === 'string'
      ? 1 : inteiroNaoNegativo(ehObjeto(e) ? e.quantidade : null);
    if (!textoValido(id) || !quantidade) continue;
    const anterior = porId.get(id);
    if (anterior) anterior.quantidade += quantidade;
    else porId.set(id, { ...(ehObjeto(e) ? e : {}), id, quantidade });
  }
  return [...porId.values()];
}

function normalizarEstatisticas(valor) {
  const base = ehObjeto(valor) ? valor : {};
  return {
    ...base,
    vitorias: inteiroNaoNegativo(base.vitorias),
    derrotas: inteiroNaoNegativo(base.derrotas),
  };
}

// Decks da carreira: só objetos; id ausente/inválido/repetido ganha
// id novo determinístico (o deck e as cartas se preservam, a
// seleção continua apontando p/ o primeiro com aquele id). Campos
// aditivos ausentes continuam ausentes (capa/energiasAuto/autoDeck);
// presentes e malformados são saneados.
function normalizarDecksCarreira(decks) {
  const objetos = (Array.isArray(decks) ? decks : []).filter(ehObjeto);
  const idsUsados = new Set(objetos
    .map((d) => d.id).filter((id) => textoValido(id)));
  const idsVistos = new Set();
  let recuperados = 0;
  return objetos.map((deck) => {
    const saida = { ...deck };
    if (!textoValido(saida.id) || idsVistos.has(saida.id)) {
      do {
        recuperados++;
        saida.id = recuperados === 1
          ? 'deck-recuperado' : `deck-recuperado-${recuperados}`;
      } while (idsUsados.has(saida.id));
      idsUsados.add(saida.id);
    }
    idsVistos.add(saida.id);
    saida.nome = typeof deck.nome === 'string' ? deck.nome : '';
    saida.cartas = normalizarEntradasCartas(deck.cartas);
    if ('energiasAuto' in saida) saida.energiasAuto = listaIds(deck.energiasAuto);
    if ('ordemEnergiasBasicas' in saida) {
      saida.ordemEnergiasBasicas = listaIds(deck.ordemEnergiasBasicas);
    }
    if ('capa' in saida) saida.capa = textoValido(deck.capa);
    if ('autoDeck' in saida) {
      if (ehObjeto(deck.autoDeck)) {
        saida.autoDeck = { ...deck.autoDeck,
          tipos: listaIds(deck.autoDeck.tipos) };
        if (!['padrao', 'expandido'].includes(saida.autoDeck.formato)) {
          delete saida.autoDeck.formato;
        }
        // Recomendado (beta): só o true vale; qualquer outra
        // coisa volta a ser auto-deck de elementos.
        if (saida.autoDeck.recomendado !== true) {
          delete saida.autoDeck.recomendado;
        }
      } else delete saida.autoDeck;
    }
    return saida;
  });
}

// Histórico de batalhas: só entradas objeto, com os campos que a
// tela de Histórico/revanche/nomes da IA leem saneados (deck do
// oponente, recompensa, data) — entrada null não quebra mais nada.
function normalizarHistoricoBatalhas(historico) {
  const entradas = (Array.isArray(historico) ? historico : [])
    .filter(ehObjeto)
    .map((h) => {
      const saida = { ...h, vitoria: Boolean(h.vitoria),
        data: dataValida(h.data),
        nomeOponente: textoValido(h.nomeOponente),
        deckOponente: normalizarEntradasCartas(h.deckOponente) };
      for (const campo of ['tipo', 'motivo', 'dificuldade', 'faixa',
        'tipoOponente', 'tipoPedido', 'arquetipo', 'colecaoTema',
        'competitivoId', 'liderTipo', 'liderDificuldade']) {
        if (campo in saida) saida[campo] = textoValido(h[campo]);
      }
      if ('recompensa' in saida) {
        saida.recompensa = ehObjeto(h.recompensa) ? {
          ...h.recompensa,
          moedas: inteiroNaoNegativo(h.recompensa.moedas),
          pacotes: inteiroNaoNegativo(h.recompensa.pacotes),
          promoId: textoValido(h.recompensa.promoId),
          cartaOponenteId: textoValido(h.recompensa.cartaOponenteId),
        } : null;
      }
      return saida;
    });
  // Limitado às últimas 100 partidas: cada entrada guarda o deck do
  // oponente p/ revanche/cópia; o teto evita save pesado.
  return entradas.slice(-100);
}

function normalizarRivalSalvo(rival) {
  // Rival que não é objeto (texto, número, lista) não tem conserto
  // seguro: vira null e validateCareerFile rejeita a carreira, que
  // o boot ignora sem apagar o arquivo.
  if (!ehObjeto(rival)) return null;
  const historicoPacotes = (Array.isArray(rival.historicoPacotes)
    ? rival.historicoPacotes : []).filter(ehObjeto).map((p) => {
    const saida = { ...p };
    // cartas guarda uma entrada por cópia (repetição é o formato);
    // novas/relevantes são ids únicos; descartadas são objetos
    // { id, variante, quantidade } (rivalReceivePack, packs.js).
    if ('cartas' in saida) {
      saida.cartas = (Array.isArray(p.cartas) ? p.cartas : [])
        .filter((id) => textoValido(id));
    }
    for (const campo of ['novas', 'relevantes']) {
      if (campo in saida) saida[campo] = listaIds(p[campo]);
    }
    if ('descartadas' in saida) {
      saida.descartadas = (Array.isArray(p.descartadas)
        ? p.descartadas : [])
        .filter((d) => ehObjeto(d) && textoValido(d.id) &&
          inteiroNaoNegativo(d.quantidade) > 0)
        .map((d) => ({ ...d,
          variante: ['normal', 'reverse', 'foil'].includes(d.variante)
            ? d.variante : 'normal',
          quantidade: inteiroNaoNegativo(d.quantidade) }));
    }
    if ('itens' in saida) {
      saida.itens = (Array.isArray(p.itens) ? p.itens : [])
        .filter((i) => ehObjeto(i) && textoValido(i.id))
        .map((i) => ({ ...i,
          variante: ['normal', 'reverse', 'foil'].includes(i.variante)
            ? i.variante : 'normal' }));
    }
    return saida;
  });
  const estatisticas = normalizarEstatisticas(rival.estatisticas);
  for (const campo of ['pacotesAbertos', 'cartasRecebidas',
    'cartasNovas', 'excedentesGerados', 'trocas']) {
    if (campo in estatisticas) {
      estatisticas[campo] = inteiroNaoNegativo(estatisticas[campo]);
    }
  }
  const saida = {
    ...rival,
    nome: textoValido(rival.nome) || 'Rival',
    inventario: normalizeCollection(
      ehObjeto(rival.inventario) ? rival.inventario : {}),
    excedentes: normalizeCollection(
      ehObjeto(rival.excedentes) ? rival.excedentes : {}),
    historicoPacotes,
    mudancasDeck: (Array.isArray(rival.mudancasDeck)
      ? rival.mudancasDeck : []).filter(ehObjeto).map((m) => ({ ...m })),
    pacotesCredito: inteiroNaoNegativo(rival.pacotesCredito),
    pacotesAbertos: inteiroNaoNegativo(rival.pacotesAbertos,
      historicoPacotes.length),
    estatisticas,
    deck: normalizarEntradasCartas(rival.deck),
  };
  if ('historicoTrocas' in saida) {
    saida.historicoTrocas = (Array.isArray(rival.historicoTrocas)
      ? rival.historicoTrocas : []).filter(ehObjeto).map((t) => ({ ...t }));
  }
  if ('deckAnterior' in saida) {
    saida.deckAnterior = Array.isArray(rival.deckAnterior)
      ? normalizarEntradasCartas(rival.deckAnterior) : null;
  }
  if ('deckEscolhido' in saida && !ehObjeto(rival.deckEscolhido)) {
    delete saida.deckEscolhido;
  } else if (ehObjeto(rival.deckEscolhido)) {
    saida.deckEscolhido = { ...rival.deckEscolhido };
  }
  if ('reavaliacaoPendente' in saida) {
    saida.reavaliacaoPendente = rival.reavaliacaoPendente !== false;
  }
  if ('reavaliacaoGatilho' in saida) {
    saida.reavaliacaoGatilho = textoValido(rival.reavaliacaoGatilho);
  }
  return saida;
}

export function normalizarArquivoCarreira(raw) {
  if (!ehObjeto(raw) || raw.versao !== SCHEMA_VERSION ||
      raw.tipo !== 'carreira' || !ehObjeto(raw.carreira)) return null;
  const bruto = raw.carreira;
  const criadaEm = dataValida(raw.criadaEm) || dataValida(bruto.criadaEm) ||
    new Date().toISOString();
  const decksCarreira = normalizarDecksCarreira(raw.decksCarreira);
  const carreira = {
    ...bruto,
    moedas: inteiroNaoNegativo(bruto.moedas),
    pacotes: (Array.isArray(bruto.pacotes) ? bruto.pacotes : [])
      .filter((p) => ehObjeto(p) && textoValido(p.colecao) &&
        inteiroNaoNegativo(p.quantidade) > 0)
      .map((p) => ({ ...p, colecao: p.colecao,
        quantidade: inteiroNaoNegativo(p.quantidade),
        origem: textoValido(p.origem) || 'guardado' })),
    medalhas: (Array.isArray(bruto.medalhas) ? bruto.medalhas : [])
      .filter((m) => textoValido(m) || ehObjeto(m))
      .map((m) => (ehObjeto(m) ? { ...m } : m)),
    estatisticas: normalizarEstatisticas(bruto.estatisticas),
    estatisticasDificuldade: Object.fromEntries(
      Object.entries(ehObjeto(bruto.estatisticasDificuldade)
        ? bruto.estatisticasDificuldade : {})
        .map(([chave, valor]) => [chave, normalizarEstatisticas(valor)])),
    primeirasVitorias: Object.fromEntries(
      Object.entries(ehObjeto(bruto.primeirasVitorias)
        ? bruto.primeirasVitorias : {})
        .filter(([, valor]) => Boolean(valor))
        .map(([chave]) => [chave, true])),
    ultimoArquetipo: Object.fromEntries(
      Object.entries(ehObjeto(bruto.ultimoArquetipo)
        ? bruto.ultimoArquetipo : {})
        .filter(([, valor]) => textoValido(valor))),
    ultimoNomeIA: textoValido(bruto.ultimoNomeIA),
    lideres: normalizarLideres(bruto.lideres),
    rival: normalizarRivalSalvo(bruto.rival),
  };
  if ('criadaEm' in carreira) {
    carreira.criadaEm = dataValida(bruto.criadaEm) || criadaEm;
  }
  const file = {
    ...raw,
    tipo: 'carreira',
    versao: SCHEMA_VERSION,
    nome: textoValido(raw.nome)?.trim() || 'Carreira',
    criadaEm,
    atualizadaEm: dataValida(raw.atualizadaEm) || criadaEm,
    carreira,
    colecao: normalizeCollection(ehObjeto(raw.colecao) ? raw.colecao : {}),
    // Campos do formato atual, normalizados na leitura.
    desejadasManuais: normalizarDesejadasManuais(raw.desejadasManuais),
    vitrineAvulsas: normalizarVitrine(raw.vitrineAvulsas),
    decksCarreira,
    // Id inválido/ausente vira nenhum deck ativo (ele escolhe na
    // lista), nunca o primeiro em silêncio.
    deckSelecionado: decksCarreira.some((d) => d.id === raw.deckSelecionado)
      ? raw.deckSelecionado
      : null,
    historicoBatalhas: normalizarHistoricoBatalhas(raw.historicoBatalhas),
  };
  delete file.jogador;
  return file;
}

export function validateCareerFile(file) {
  const errors = [];
  if (!file || typeof file !== 'object') return ['Carreira não é um objeto'];
  if (file.versao !== SCHEMA_VERSION) errors.push('Versão de save não suportada');
  if (file.tipo !== 'carreira') errors.push('Carreira com tipo inválido');
  const c = file.carreira;
  if (!ehObjeto(c)) {
    errors.push('Falta "carreira"');
    return errors;
  }
  if (!STARTER_TYPES.includes(c.tipoInicial)) errors.push('Carreira com tipoInicial inválido');
  if (!Number.isInteger(c.moedas) || c.moedas < 0) errors.push('Carreira com moedas inválidas');
  if (!ehObjeto(c.rival) || c.rival.tipo !== rivalTypeFor(c.tipoInicial)) {
    errors.push('Rival não está com o tipo forte contra o tipo inicial');
  }
  return errors;
}

export function careerSummary(file, arquivo) {
  const c = ehObjeto(file?.carreira) ? file.carreira : {};
  const estatisticas = ehObjeto(c.estatisticas) ? c.estatisticas : {};
  return {
    arquivo,
    nome: textoValido(file?.nome) || arquivo,
    tipoInicial: c.tipoInicial || null,
    moedas: inteiroNaoNegativo(c.moedas),
    pacotes: (Array.isArray(c.pacotes) ? c.pacotes : [])
      .reduce((s, p) => s + inteiroNaoNegativo(p?.quantidade), 0),
    criadaEm: file?.criadaEm || null,
    atualizadaEm: file?.atualizadaEm || file?.criadaEm || null,
    vitorias: inteiroNaoNegativo(estatisticas.vitorias),
    derrotas: inteiroNaoNegativo(estatisticas.derrotas),
  };
}

// ---------- Recompensas de batalha (sem punição por perder) ----------
export const BATTLE_REWARDS = {
  aleatoria: { vitoria: { moedas: 400, pacotes: 1 }, derrota: { moedas: 250, pacotes: 0 } },
  espelho: { vitoria: { moedas: 400, pacotes: 1 }, derrota: { moedas: 250, pacotes: 0 } },
  rival: { vitoria: { moedas: 600, pacotes: 2 }, derrota: { moedas: 250, pacotes: 0 } },
  lider: { vitoria: { moedas: 1000, pacotes: 3 }, derrota: { moedas: 250, pacotes: 0 } },
};

// Aplica a recompensa na carreira carregada e espelha os pacotes para o
// rival (ele não tem dinheiro). Pacotes ficam guardados como crédito até
// a abertura de pacotes existir.
// Fonte única de verdade do nome do jogador: o nome da carreira,
// guardado só no campo nome do arquivo dela.
export function syncPlayerName(profile, careerFile) {
  if (profile?.configuracoes) delete profile.configuracoes.nomeJogador;
  if (!careerFile) return '';
  careerFile.nome = String(careerFile.nome || '').trim() || 'Carreira';
  delete careerFile.jogador;
  return careerFile.nome;
}

export const BONUS_PRIMEIRA_VITORIA = 200;

export function applyBattleReward(careerFile, {
  vitoria, tipoBatalha = 'aleatoria', colecaoPacotes, colecoesPadrao = null,
  desistiu = false, rng = Math.random,
  // v0.11: recompensa já calculada pela dificuldade/faixa
  // (especialista.js): { moedas, pacotes, colecoesPacotes: [ids] }.
  // Sem ela, vale a tabela antiga (Espelho/Líder).
  recompensaPronta = null,
  // v0.11: chave dificuldade+tipo p/ bônus único e V/D por dificuldade.
  chaveDificuldade = null, dificuldade = null,
  // v0.12.2: carta promo sorteada na vitória (especialista.js);
  // entra direto na coleção dele. Sem espelho p/ o rival (só os
  // pacotes espelham, como sempre).
  promoId = null,
  // v0.12.4: carta do deck do oponente (competitivo, no lugar da
  // promo); mesmo crédito direto na coleção.
  cartaOponenteId = null,
}) {
  const tabela = BATTLE_REWARDS[tipoBatalha] || BATTLE_REWARDS.aleatoria;
  // Desistir/abandonar: recompensa ZERO (sem moedas, sem pacote, sem
  // espelhar pacote para o rival) — senão dá para farmar entrando e
  // desistindo. Derrota jogada até o fim continua pagando.
  // Saneada: recompensa negativa/fracionária/NaN nunca negativa o
  // saldo, gera pacote fracionário nem crédito fracionário do rival.
  const bruta = desistiu ? { moedas: 0, pacotes: 0 }
    : recompensaPronta ? recompensaPronta
    : vitoria ? tabela.vitoria : tabela.derrota;
  const recompensa = {
    moedas: inteiroNaoNegativo(bruta.moedas),
    pacotes: inteiroNaoNegativo(bruta.pacotes),
  };
  const c = careerFile.carreira;
  // Save antigo/incompleto nunca pode derrubar o fim da partida:
  // saldo NaN/Infinity/texto/negativo volta a inteiro >= 0 (NaN
  // gravava null no JSON e apagava as moedas na leitura seguinte).
  c.moedas = inteiroNaoNegativo(c.moedas);
  if (!Array.isArray(c.pacotes)) c.pacotes = [];
  c.moedas = Math.min(Number.MAX_SAFE_INTEGER,
    c.moedas + recompensa.moedas);
  // Pacote ganho em batalha: coleção aleatória do formato Padrão
  // (comprando é que o jogador escolhe a coleção; os iniciais são da
  // coleção mais nova). Hoje só há uma coleção importada.
  const opcoes = (Array.isArray(colecoesPadrao) ? colecoesPadrao : [])
    .filter((id) => textoValido(id));
  if (!opcoes.length && textoValido(colecaoPacotes)) {
    opcoes.push(colecaoPacotes);
  }
  const sorteio = Number(rng());
  const indice = Number.isFinite(sorteio)
    ? Math.max(0, Math.min(opcoes.length - 1,
        Math.floor(sorteio * opcoes.length))) : 0;
  const colecaoDoPacote = opcoes[indice] || null;
  // Coleção de cada pacote ganho (tema/especial já resolvidos na
  // recompensaPronta); sem lista, todos da mesma coleção sorteada.
  // Pacote sem coleção resolvível não é creditado (a entrada sem
  // colecao sumia na normalização e o jogador perdia o pacote em
  // silêncio, com o rival espelhado mesmo assim).
  const colecoesDosPacotes = recompensa.pacotes > 0
    ? Array.from({ length: recompensa.pacotes }, (_, k) =>
        textoValido(recompensaPronta?.colecoesPacotes?.[k]) ||
        colecaoDoPacote)
        .filter((id) => textoValido(id))
    : [];
  recompensa.pacotes = colecoesDosPacotes.length;
  for (const colecao of colecoesDosPacotes) {
    const entrada = c.pacotes.find((p) => p && p.colecao === colecao && p.origem === 'batalha');
    if (entrada) {
      entrada.quantidade = Math.min(Number.MAX_SAFE_INTEGER,
        inteiroNaoNegativo(entrada.quantidade) + 1);
    } else c.pacotes.push({ colecao, quantidade: 1, origem: 'batalha' });
  }
  if (c.rival && typeof c.rival === 'object') {
    // Espelho p/ o rival: mesmo número de pacotes; ao abrir cada um,
    // ele abre da mesma coleção (fluxo da tela de pacotes). Crédito
    // texto/NaN saneado sempre (antes '2' + 1 virava '21').
    c.rival.pacotesCredito = Math.min(Number.MAX_SAFE_INTEGER,
      inteiroNaoNegativo(c.rival.pacotesCredito) + recompensa.pacotes);
  }
  // Bônus único de primeira vitória por dificuldade+tipo (v0.11).
  let bonusPrimeiraVitoria = 0;
  if (vitoria && !desistiu && chaveDificuldade) {
    if (!ehObjeto(c.primeirasVitorias)) c.primeirasVitorias = {};
    if (!c.primeirasVitorias[chaveDificuldade]) {
      c.primeirasVitorias[chaveDificuldade] = true;
      bonusPrimeiraVitoria = BONUS_PRIMEIRA_VITORIA;
      c.moedas = Math.min(Number.MAX_SAFE_INTEGER,
        c.moedas + bonusPrimeiraVitoria);
    }
  }
  if (dificuldade && !desistiu) {
    if (!ehObjeto(c.estatisticasDificuldade)) {
      c.estatisticasDificuldade = {};
    }
    const ed = ehObjeto(c.estatisticasDificuldade[dificuldade])
      ? c.estatisticasDificuldade[dificuldade]
      : (c.estatisticasDificuldade[dificuldade] =
          { vitorias: 0, derrotas: 0 });
    ed.vitorias = inteiroNaoNegativo(ed.vitorias);
    ed.derrotas = inteiroNaoNegativo(ed.derrotas);
    if (vitoria) ed.vitorias++; else ed.derrotas++;
  }
  // Promo de recompensa (v0.12.2): só vitória jogada até o fim;
  // derrota/desistência nunca creditam, mesmo se vier promoId.
  const promoCreditada = (vitoria && !desistiu && promoId) ? promoId : null;
  if (promoCreditada) {
    careerFile.colecao = addToCollection(careerFile.colecao,
      [{ id: promoCreditada, variante: 'normal', quantidade: 1 }]).colecao;
  }
  const cartaOponenteCreditada = (vitoria && !desistiu && cartaOponenteId)
    ? cartaOponenteId : null;
  if (cartaOponenteCreditada) {
    careerFile.colecao = addToCollection(careerFile.colecao,
      [{ id: cartaOponenteCreditada, variante: 'normal',
        quantidade: 1 }]).colecao;
  }
  if (!ehObjeto(c.estatisticas)) {
    c.estatisticas = { vitorias: 0, derrotas: 0 };
  }
  c.estatisticas.vitorias = inteiroNaoNegativo(c.estatisticas.vitorias);
  c.estatisticas.derrotas = inteiroNaoNegativo(c.estatisticas.derrotas);
  if (!ehObjeto(c.estatisticasDificuldade)) {
    c.estatisticasDificuldade = {};
  }
  if (!ehObjeto(c.primeirasVitorias)) c.primeirasVitorias = {};
  if (!ehObjeto(c.ultimoArquetipo)) c.ultimoArquetipo = {};
  if (vitoria) c.estatisticas.vitorias++; else c.estatisticas.derrotas++;
  if (tipoBatalha === 'rival' && c.rival) {
    if (!ehObjeto(c.rival.estatisticas)) {
      c.rival.estatisticas = { vitorias: 0, derrotas: 0 };
    }
    c.rival.estatisticas.vitorias =
      inteiroNaoNegativo(c.rival.estatisticas.vitorias);
    c.rival.estatisticas.derrotas =
      inteiroNaoNegativo(c.rival.estatisticas.derrotas);
    if (vitoria) c.rival.estatisticas.derrotas++;
    else if (!desistiu) c.rival.estatisticas.vitorias++;
  }
  careerFile.atualizadaEm = new Date().toISOString();
  return { ...recompensa, moedas: recompensa.moedas + bonusPrimeiraVitoria,
    bonusPrimeiraVitoria, promoId: promoCreditada,
    cartaOponenteId: cartaOponenteCreditada,
    colecoesPacotes: colecoesDosPacotes,
    colecaoPacote: colecoesDosPacotes[0] || null };
}


// Registra a partida no histórico (v0.11), limitado às últimas 100:
// apaga as mais antigas sozinho. A entrada guarda o deck do oponente
// para revanche, ver deck e copiar deck pelo histórico.
export const HISTORICO_MAX = 100;
export function registrarHistoricoBatalha(careerFile, entrada) {
  if (!Array.isArray(careerFile.historicoBatalhas)) {
    careerFile.historicoBatalhas = [];
  }
  careerFile.historicoBatalhas.push(entrada);
  if (careerFile.historicoBatalhas.length > HISTORICO_MAX) {
    careerFile.historicoBatalhas =
      careerFile.historicoBatalhas.slice(-HISTORICO_MAX);
  }
  return careerFile.historicoBatalhas;
}
