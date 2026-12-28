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
import {
  normalizarDesejadasManuais, normalizarVitrine,
} from './loja.js';
import { normalizarConfigJanela } from './plataforma-ui.js';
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
  const cfg = raw.configuracoes && typeof raw.configuracoes === 'object'
    ? raw.configuracoes : {};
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
    },
    decksLivres: Array.isArray(raw.decksLivres) ? raw.decksLivres : [],
    cartasPersonalizadas: Array.isArray(raw.cartasPersonalizadas)
      ? raw.cartasPersonalizadas : [],
    efeitosPersonalizados:
      raw.efeitosPersonalizados &&
        typeof raw.efeitosPersonalizados === 'object'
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

export function normalizarArquivoCarreira(raw) {
  if (!raw || typeof raw !== 'object' || raw.versao !== SCHEMA_VERSION ||
      raw.tipo !== 'carreira' || !raw.carreira ||
      typeof raw.carreira !== 'object') return null;
  const file = { ...raw, tipo: 'carreira', versao: SCHEMA_VERSION };
  file.nome = String(raw.nome || '').trim() || 'Carreira';
  delete file.jogador;
  file.criadaEm = raw.criadaEm || raw.carreira.criadaEm || new Date().toISOString();
  file.atualizadaEm = raw.atualizadaEm || file.criadaEm;
  file.colecao = normalizeCollection(
    raw.colecao && typeof raw.colecao === 'object' ? raw.colecao : {});
  file.decksCarreira = Array.isArray(raw.decksCarreira) ? raw.decksCarreira : [];
  // Campos do formato atual, normalizados na leitura.
  file.desejadasManuais = normalizarDesejadasManuais(raw.desejadasManuais);
  file.vitrineAvulsas = normalizarVitrine(raw.vitrineAvulsas);
  // Id inválido/ausente vira nenhum deck ativo (ele escolhe na
  // lista), nunca o primeiro em silêncio.
  file.deckSelecionado = file.decksCarreira.some((d) => d.id === raw.deckSelecionado)
    ? raw.deckSelecionado
    : null;
  // Histórico limitado às últimas 100 partidas: cada entrada guarda
  // o deck do oponente p/ revanche/cópia; o teto evita save pesado.
  file.historicoBatalhas = (Array.isArray(raw.historicoBatalhas)
    ? raw.historicoBatalhas : []).slice(-100);
  const c = file.carreira;
  c.moedas = typeof c.moedas === 'number' ? c.moedas : 0;
  c.pacotes = (Array.isArray(c.pacotes) ? c.pacotes : [])
    .filter((p) => p && p.colecao && p.quantidade > 0)
    .map((p) => ({ colecao: p.colecao, quantidade: p.quantidade, origem: p.origem || 'guardado' }));
  c.medalhas = Array.isArray(c.medalhas) ? c.medalhas : [];
  c.estatisticas = c.estatisticas || { vitorias: 0, derrotas: 0 };
  if (!c.estatisticasDificuldade || typeof c.estatisticasDificuldade !== 'object') {
    c.estatisticasDificuldade = {};
  }
  if (!c.primeirasVitorias || typeof c.primeirasVitorias !== 'object') {
    c.primeirasVitorias = {};
  }
  if (!c.ultimoArquetipo || typeof c.ultimoArquetipo !== 'object') {
    c.ultimoArquetipo = {};
  }
  if (typeof c.ultimoNomeIA !== 'string' || !c.ultimoNomeIA.trim()) {
    c.ultimoNomeIA = null;
  }
  if (c.rival) {
    if (typeof c.rival.pacotesCredito !== 'number') c.rival.pacotesCredito = 0;
    c.rival.inventario = normalizeCollection(c.rival.inventario || {});
    c.rival.excedentes = normalizeCollection(c.rival.excedentes || {});
    if (!Array.isArray(c.rival.historicoPacotes)) c.rival.historicoPacotes = [];
    if (!Array.isArray(c.rival.mudancasDeck)) c.rival.mudancasDeck = [];
    if (typeof c.rival.pacotesAbertos !== 'number') {
      c.rival.pacotesAbertos = c.rival.historicoPacotes.length;
    }
    c.rival.estatisticas = c.rival.estatisticas || { vitorias: 0, derrotas: 0 };
    if (!Array.isArray(c.rival.deck)) c.rival.deck = [];
  }
  return file;
}

export function validateCareerFile(file) {
  const errors = [];
  if (!file || typeof file !== 'object') return ['Carreira não é um objeto'];
  if (file.versao !== SCHEMA_VERSION) errors.push('Versão de save não suportada');
  if (file.tipo !== 'carreira') errors.push('Carreira com tipo inválido');
  const c = file.carreira;
  if (!c || typeof c !== 'object') {
    errors.push('Falta "carreira"');
    return errors;
  }
  if (!STARTER_TYPES.includes(c.tipoInicial)) errors.push('Carreira com tipoInicial inválido');
  if (typeof c.moedas !== 'number' || c.moedas < 0) errors.push('Carreira com moedas inválidas');
  if (!c.rival || c.rival.tipo !== rivalTypeFor(c.tipoInicial)) {
    errors.push('Rival não está com o tipo forte contra o tipo inicial');
  }
  return errors;
}

export function careerSummary(file, arquivo) {
  const c = file.carreira || {};
  return {
    arquivo,
    nome: file.nome || arquivo,
    tipoInicial: c.tipoInicial || null,
    moedas: c.moedas || 0,
    pacotes: (c.pacotes || []).reduce((s, p) => s + (p.quantidade || 0), 0),
    criadaEm: file.criadaEm || null,
    atualizadaEm: file.atualizadaEm || file.criadaEm || null,
    vitorias: c.estatisticas?.vitorias || 0,
    derrotas: c.estatisticas?.derrotas || 0,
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
  const recompensa = desistiu ? { moedas: 0, pacotes: 0 }
    : recompensaPronta ? { moedas: recompensaPronta.moedas || 0,
        pacotes: recompensaPronta.pacotes || 0 }
    : vitoria ? tabela.vitoria : tabela.derrota;
  const c = careerFile.carreira;
  // Save antigo/incompleto nunca pode derrubar o fim da partida.
  if (typeof c.moedas !== 'number') c.moedas = 0;
  if (!Array.isArray(c.pacotes)) c.pacotes = [];
  c.moedas += recompensa.moedas;
  // Pacote ganho em batalha: coleção aleatória do formato Padrão
  // (comprando é que o jogador escolhe a coleção; os iniciais são da
  // coleção mais nova). Hoje só há uma coleção importada.
  const opcoes = (colecoesPadrao && colecoesPadrao.length) ? colecoesPadrao : [colecaoPacotes];
  const colecaoDoPacote = opcoes[Math.min(opcoes.length - 1, Math.floor(rng() * opcoes.length))];
  // Coleção de cada pacote ganho (tema/especial já resolvidos na
  // recompensaPronta); sem lista, todos da mesma coleção sorteada.
  const colecoesDosPacotes = recompensa.pacotes > 0
    ? Array.from({ length: recompensa.pacotes }, (_, k) =>
        recompensaPronta?.colecoesPacotes?.[k] || colecaoDoPacote)
    : [];
  for (const colecao of colecoesDosPacotes) {
    const entrada = c.pacotes.find((p) => p.colecao === colecao && p.origem === 'batalha');
    if (entrada) entrada.quantidade += 1;
    else c.pacotes.push({ colecao, quantidade: 1, origem: 'batalha' });
  }
  if (recompensa.pacotes > 0 && c.rival) {
    // Espelho p/ o rival: mesmo número de pacotes; ao abrir cada um,
    // ele abre da mesma coleção (fluxo da tela de pacotes).
    c.rival.pacotesCredito = (c.rival.pacotesCredito || 0) + recompensa.pacotes;
  }
  // Bônus único de primeira vitória por dificuldade+tipo (v0.11).
  let bonusPrimeiraVitoria = 0;
  if (vitoria && !desistiu && chaveDificuldade) {
    c.primeirasVitorias = c.primeirasVitorias || {};
    if (!c.primeirasVitorias[chaveDificuldade]) {
      c.primeirasVitorias[chaveDificuldade] = true;
      bonusPrimeiraVitoria = BONUS_PRIMEIRA_VITORIA;
      c.moedas += bonusPrimeiraVitoria;
    }
  }
  if (dificuldade && !desistiu) {
    c.estatisticasDificuldade = c.estatisticasDificuldade || {};
    const ed = c.estatisticasDificuldade[dificuldade] ||
      (c.estatisticasDificuldade[dificuldade] = { vitorias: 0, derrotas: 0 });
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
  c.estatisticas = c.estatisticas || { vitorias: 0, derrotas: 0 };
  if (!c.estatisticasDificuldade || typeof c.estatisticasDificuldade !== 'object') {
    c.estatisticasDificuldade = {};
  }
  if (!c.primeirasVitorias || typeof c.primeirasVitorias !== 'object') {
    c.primeirasVitorias = {};
  }
  if (!c.ultimoArquetipo || typeof c.ultimoArquetipo !== 'object') {
    c.ultimoArquetipo = {};
  }
  if (vitoria) c.estatisticas.vitorias++; else c.estatisticas.derrotas++;
  if (tipoBatalha === 'rival' && c.rival) {
    c.rival.estatisticas = c.rival.estatisticas || { vitorias: 0, derrotas: 0 };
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
