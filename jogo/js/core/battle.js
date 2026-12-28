// Motor de batalha puro e testável (sem interface). Regras oficiais atuais
// como referência: preparação com mulligan, prêmios, turnos, Energia
// 1x/turno, Apoiador 1x/turno, recuo, ataque com custo, Fraqueza/
// Resistência, condições especiais, nocaute e vitória.
//
// v0.5: suporte completo às cartas de Reinado Delta (me06) e Escuridão
// Absoluta (me05). Efeitos vêm de dados estruturados
// (jogo/data/efeitos.json, gerado por tools/gerar-efeitos.mjs), nunca do
// texto traduzido. Os blocos de ação são genéricos e reutilizáveis para
// as próximas coleções: dano condicional/por contagem, moedas, condições,
// busca/escolha (deck, mão, descarte, topo/fundo), descarte/mover/anexar
// Energia, cura, contadores, troca forçada (escolha do dono ou do
// atacante), efeitos defensivos temporários, habilidades (ativadas, ao
// jogar, ao evoluir, na mão, passivas, reativas), Estádio passivo e
// ativável (incl. lendários de duas metades), Ferramenta com efeito
// (inclusive ataque concedido), Energia Especial com tipo/efeito e
// fósseis jogados como Pokémon Básico.
// Ataque/Treinador com texto de efeito e sem definição estruturada é
// marcado como não suportado; o ataque libera só a parte possível
// (dano base), sem inventar o efeito.
import { canonicalEnergyType } from './energy.js';
import { efeitoDaCarta } from './effects.js';

// Energias Básicas são cartas reais do banco de dados (TCGdex, coleção
// Mega Evolution Energy): mee-001..mee-008. Os IDs internos antigos
// (energia-basica-*) continuam aceitos como apelido, para os saves e
// decks criados nas versões anteriores seguirem funcionando.
export const BASIC_ENERGY = {
  'mee-001': 'Grass',
  'mee-002': 'Fire',
  'mee-003': 'Water',
  'mee-004': 'Lightning',
  'mee-005': 'Psychic',
  'mee-006': 'Fighting',
  'mee-007': 'Darkness',
  'mee-008': 'Metal',
  // Energia Basica secreta de Fábulas Nebulosas (v0.12): carta real
  // colecionável, mas Energia Básica p/ todas as regras.
  'sv06.5-098': 'Darkness',
  'sv06.5-099': 'Metal',
  'energia-basica-grama': 'Grass',
  'energia-basica-fogo': 'Fire',
  'energia-basica-agua': 'Water',
  'energia-basica-eletrica': 'Lightning',
  'energia-basica-psiquica': 'Psychic',
  'energia-basica-lutador': 'Fighting',
  'energia-basica-sombria': 'Darkness',
  'energia-basica-metal': 'Metal',
  'energia-basica-incolor': 'Colorless',
};
// ID antigo -> carta real do catálogo (para nome/imagem).
export const BASIC_ENERGY_CATALOG_ID = {
  'energia-basica-grama': 'mee-001',
  'energia-basica-fogo': 'mee-002',
  'energia-basica-agua': 'mee-003',
  'energia-basica-eletrica': 'mee-004',
  'energia-basica-psiquica': 'mee-005',
  'energia-basica-lutador': 'mee-006',
  'energia-basica-sombria': 'mee-007',
  'energia-basica-metal': 'mee-008',
};

let uidSeq = 1;
const nextUid = () => `p${uidSeq++}`;

// RNG determinístico (mulberry32) com estado guardado na partida.
function rng(state) {
  state.rngState = (state.rngState + 0x6D2B79F5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function flipCoin(state) { return rng(state) < 0.5; } // true = cara
function moeda(state, i, ctx) {
  // Prévia de dano (v0.11.6): no clone de simulação, a moeda pode ser
  // forçada p/ medir os extremos da faixa. O teto de caras forçadas
  // encerra "jogue até sair coroa". Nunca vale na partida real (o
  // campo só existe no clone da prévia).
  let cara;
  if (state._forcarMoeda === 'coroa') cara = false;
  else if (state._forcarMoeda === 'cara' &&
      (state._forcarMoedaRestantes ?? 0) > 0) {
    state._forcarMoedaRestantes--;
    cara = true;
  } else if (state._forcarMoeda === 'cara') cara = false;
  else cara = flipCoin(state);
  if (ctx) { ctx.moedas = (ctx.moedas || 0) + 1; ctx.resultadosMoeda = [...(ctx.resultadosMoeda || []), cara]; }
  // v0.11.2: moeda jogada ANTES de uma escolha do humano (ex.: Pegador
  // de Pokémon: cara -> escolhe o Banco do oponente) precisa ser
  // mostrada antes da escolha. Como a escolha desfaz a ação inteira
  // (snapshot), o resultado viaja em precisaEscolha.moedasAntes
  // ([{ jogador, cara }], na ordem jogada) e a repetição com a escolha
  // na fila rejoga a mesma moeda (RNG restaurado) sem reportá-la de
  // novo. Fila transitória: fora do snapshot e do save.
  state._moedasAntesEscolha = [...(state._moedasAntesEscolha || []),
    { jogador: i, cara }];
  log(state, cara ? 'logMoedaCara' : 'logMoedaCoroa', { jogador: i });
  // Apresentação em etapas (v0.16.1): checkpoint do estado no
  // instante da moeda, ANTES do efeito dela. A interface desenha
  // o checkpoint, gira/revela a moeda e só então desenha o
  // checkpoint seguinte ou o estado final — nenhum efeito
  // dependente (dano, condição, compra, KO, escolha) aparece
  // antes do resultado. Vale p/ toda moeda do motor, dos dois
  // lados: ataque, habilidade, Treinador, Estádio, confuso,
  // checkup e recuo passam por aqui. Fora da prévia de dano
  // (clone de simulação) e fora do save (fila transitória).
  if (!state._semApresentacaoMoeda) {
    state._apresentacaoMoedas = [...(state._apresentacaoMoedas || []),
      { cara, jogador: i, estado: snapshot(state) }];
  }
  return cara;
}
// Consome as moedas jogadas desde a última escolha (ver moeda()).
function drenarMoedasAntes(state) {
  const moedas = state._moedasAntesEscolha || [];
  state._moedasAntesEscolha = [];
  return moedas;
}
// Checkpoints de apresentação das moedas ainda não mostradas
// (v0.16.1, ver moeda() e core/apresentacao-moedas.js).
export function moedasApresentacao(state) {
  return state._apresentacaoMoedas || [];
}
function shuffle(state, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // v0.8: embaralhar o deck de um jogador entra na fila de animações
  // (na preparação não anima; embaralhar resto solto também não).
  if (state.fase !== 'preparacao' && state.jogadores) {
    const dono = state.jogadores.findIndex((pl) => pl.deck === arr);
    if (dono >= 0) emitAnim(state, 'embaralhar', dono, []);
  }
  return arr;
}

// v0.8: fila de eventos de animação de cartas, na ordem real em que
// acontecem no motor. A interface consome e anima um por vez
// (comprar/embaralhar/descarte/voltar ao deck/Prêmio p/ mão).
// Snapshot/restaurar inclui a fila: escolha faltando desfaz os eventos.
export function emitAnim(state, tipo, jogador, ids, origem = null, uid = null,
    forcarPreparacao = false, extra = null) {
  if (!state.eventosAnimacao) state.eventosAnimacao = [];
  // Na preparação nada anima (mulligan, mão inicial) — exceção só
  // quem força: trocar o Ativo já posicionado, p/ o antigo voar
  // de volta p/ a mão como nos demais arrastos.
  if (state.fase === 'preparacao' && !forcarPreparacao) return;
  state.eventosAnimacao.push({
    tipo, jogador, ids: (Array.isArray(ids) ? ids : [ids]).filter(Boolean),
    origem, ...(uid ? { uid } : {}), ...(extra || {}),
  });
}
// Push numa zona (mao/descarte/deck) registrando o movimento p/ animar.
function pushAnim(state, jogadorObj, zona, ids, tipo = null, origem = null, uid = null, extra = null) {
  const lista = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
  jogadorObj[zona].push(...lista);
  const dono = state.jogadores ? state.jogadores.indexOf(jogadorObj) : -1;
  if (dono >= 0 && lista.length && tipo !== 'semAnim') {
    emitAnim(state, tipo || (zona === 'mao' ? 'mao'
      : zona === 'descarte' ? 'descarte' : 'voltarDeck'),
    dono, lista, origem, uid, false, extra);
  }
  // Passiva: descartado do deck no turno do oponente -> descarta topo dele.
  if (zona === 'descarte' && origem === 'deck' && dono >= 0 &&
      state.jogadorAtual !== undefined && dono !== state.jogadorAtual &&
      state.fase === 'jogando') {
    for (const id of lista) {
      const hab = (effectDef(state, id)?.habilidades || [])
        .find((h) => /^descartadoDoDeck\d+$/.test(h?.passiva || ''));
      if (hab) {
        const n = Number(hab.passiva.slice(16));
        const opp = state.jogadores[state.jogadorAtual];
        const topo = opp.deck.splice(0, n);
        if (topo.length) pushAnim(state, opp, 'descarte', topo, null, 'deck');
      }
    }
  }
  return lista.length;
}

// Busca que o texto manda revelar ("revele-a e coloque na mão"):
// filtro restrito = revela; busca de qualquer carta (filtro vazio:
// Talon Hunt, Cassiopeia, Hassel...) é secreta. Conferido contra o
// texto en do catálogo: 171 textos reveal->mão, todos com filtro;
// 26 buscas secretas, todas sem filtro. Banco/anexar é destino
// público, não precisa revelar; descarte também é público.
function buscaRevela(acao) {
  return Boolean(acao?.filtro && Object.keys(acao.filtro).length);
}
// Carta buscada entrando na mão: se o efeito manda revelar, o evento
// de animação leva revelar+fonte p/ a tela mostrar o pop-up das
// cartas pegas antes da viagem p/ a mão da IA (espectador ignora).
// Busca secreta nem o registro nomeia a carta.
function pegarBuscadaParaMao(state, p, i, id, revelar, ctx, extra = null) {
  pushAnim(state, p, 'mao', [id], null, null, null,
    revelar ? { revelar: true, fonte: ctx?.cartaId || null, ...(extra || {}) }
      : null);
  if (revelar) log(state, 'logBuscou', { jogador: i, carta: id });
  else log(state, 'logBuscouSecreto', { jogador: i });
}

// Revelação genérica (auditoria revelar 2026-12-27, grupos 1 e 2):
// carta(s) que o texto manda revelar (ou olhar, quando publico=false)
// viram evento p/ a tela mostrar no pop-up aprovado
// (mostrarCartasReveladas, grade clicável p/ ler) antes do próximo
// movimento da fila. jogador = dono das cartas; ator = quem causou
// a revelação; zona/tituloChave dizem o que é; publico=false é olhar
// privado (só quem olhou vê — a tela filtra). IA vs IA ignora e
// movimento reduzido mantém (informação, não animação), igual ao
// revelarMao/revelar das buscas.
//
// Parte 2 (ordem): revelação ANTES de uma escolha filtrada (mão
// inteira da Eri, topo 10 do Persian) tem que aparecer ANTES do
// modal da escolha, não depois de confirmar. Como a escolha desfaz
// a ação (snapshot), a revelação viaja em precisaEscolha.revelarAntes
// (mesmo mecanismo das moedasAntes): pedirEscolha drena esta fila
// transitória ao interromper p/ o humano; na repetição com a
// resposta, as revelações refeitas antes da escolha já foram vistas
// no pop-up pré-modal e ganham vistoAntesEscolha p/ a fila de
// animação não mostrar de novo. Escolha automática (IA/sem opções)
// NÃO drena: a revelação continua valendo p/ a próxima escolha
// humana da mesma ação ou p/ o pop-up da fila ao fechar a ação.
function revelarCartas(state, ator, dono, ids, ctx, extra = {}) {
  const lista = [...(ids || [])].filter(Boolean);
  if (!lista.length) return;
  const { forcarPreparacao, naoEnfileirarAntes, ...resto } = extra;
  if (state.fase === 'preparacao' && !forcarPreparacao) return;
  if (!state.eventosAnimacao) state.eventosAnimacao = [];
  const ev = {
    tipo: 'revelarCartas', jogador: dono, ids: lista, origem: null,
    ator, fonte: ctx?.cartaId || null,
    tituloChave: 'revelarCartasTitulo', zona: 'cartas', publico: true,
    ...resto,
  };
  state.eventosAnimacao.push(ev);
  if (!naoEnfileirarAntes) {
    state._revelarAntesEscolha =
      [...(state._revelarAntesEscolha || []), ev];
  }
}
// Consome as revelações desde a última escolha humana (ver acima).
function drenarRevelarAntes(state) {
  const revelacoes = state._revelarAntesEscolha || [];
  state._revelarAntesEscolha = [];
  return revelacoes;
}
// Pegar 1 Prêmio (KO, Umbreon, Barganha...): sai o de cima
// (premios[0]) e os índices dos Prêmios virados p/ cima acompanham
// — o virado que saiu some da lista, os demais descem 1. Sem isto
// o Prêmio virado renderizado apontava p/ a carta errada depois
// do primeiro Prêmio pego.
function pegarPremio(state, jogadorObj) {
  if (!jogadorObj.premios.length) return null;
  const estavaVirado = (jogadorObj.premiosVirados || []).includes(0);
  const id = jogadorObj.premios.shift();
  if (jogadorObj.premiosVirados?.length) {
    jogadorObj.premiosVirados = jogadorObj.premiosVirados
      .filter((k) => k > 0).map((k) => k - 1);
  }
  // Prêmio que estava virado p/ cima viaja de frente (já era
  // público na mesa), sem pop-up de revelação duplicado.
  pushAnim(state, jogadorObj, 'mao', [id], 'premio', 'premios', null,
    estavaVirado ? { frentePublica: true } : null);
  return id;
}
// Valor simples de uma carta no topo do deck p/ a IA reordenar
// (heurística do grupo 4): Apoiador e Pokémon com Caixa de Regras/
// Evolução valem mais p/ quem vai comprar; Energia Básica, menos.
// No próprio deck a IA põe o maior valor primeiro; no do oponente,
// o menor (enterra o que ele mais quer comprar).
function valorCartaTopo(state, id) {
  if (isBasicEnergyId(id)) return 1;
  const def = cardDefForaDeJogo(state, id);
  if (!def) return 2;
  if (def.category === 'Pokemon') {
    return 3 + (hasRuleBox(state, id) ? 3 : 0) +
      (def.stage && def.stage !== 'Basic' ? 2 : 0);
  }
  if (def.category === 'Energy') return 2;
  if (def.trainerType === 'Supporter') return 6;
  if (def.trainerType === 'Item') return 4;
  return 2;
}
function ordemTopoIA(state, ids, melhorPrimeiro) {
  return ids.map((id, idx) => ({ idx, valor: valorCartaTopo(state, id) }))
    .sort((a, b) => (melhorPrimeiro ? b.valor - a.valor
      : a.valor - b.valor) || a.idx - b.idx)
    .map(({ idx }) => idx);
}
// Mão inteira do oponente revelada (sem escolha ou antes da escolha
// filtrada, que só lista os candidatos).
function revelarMaoInteira(state, i, ctx) {
  const opp = state.jogadores[1 - i];
  revelarCartas(state, i, 1 - i, [...opp.mao], ctx,
    { zona: 'mao', tituloChave: 'revelarMaoTitulo' });
  log(state, 'logRevelouMaoOponente', { jogador: i, n: opp.mao.length });
}

function log(state, chave, params = {}) {
  state.log.push({ chave, params, turno: state.turno });
}

export function expandDeck(cartas) {
  const ids = [];
  for (const e of cartas) for (let i = 0; i < e.quantidade; i++) ids.push(e.id);
  return ids;
}

export function isBasicEnergyId(id) { return id in BASIC_ENERGY; }

function newPlayer(nome, deckIds, ia) {
  return {
    nome, ia: Boolean(ia),
    deck: [...deckIds], mao: [], premios: [], descarte: [],
    ativo: null, banco: [],
    apoiadorUsado: false, energiaAnexada: false, recuoUsado: false,
    turnosJogados: 0,
    // v0.5
    koNoUltimoTurnoOponente: false, // p/ Rust Syndicate Grunt
    efeitosJogador: [], // { tipo, n, expiraContagem } Gladion/Iron Defender
    estadioUsadoContagem: -1, // Estádio ativável 1x por turno
    cartasJogadasTurno: [], // nomes jogados neste turno (Emma etc.)
    cartasJogadasTurnoIds: [], // ids idem (v0.9.1: Ancient Supporter)
  };
}

function makePokemon(state, id) {
  return {
    uid: nextUid(), id, dano: 0, energias: [], ferramenta: null,
    condicoes: {}, entrouTurno: state.turno, evoluiuTurno: -1,
    naoPodeUsar: null, // { ataque: índice, ateContagem: n }
    // v0.5
    pilha: [], // estágios anteriores (cartas sob o Pokémon)
    efeitos: [], // efeitos temporários { tipo, n, expiraContagem, ... }
    habilidadeUsadaContagem: -1,
    curouContagem: -1,
    venenoContadores: 1,
    naoPodeAtacarAte: -1, // contagem de turnos
    naoPodeRecuarAte: -1,
  };
}

// Prêmios iniciais por jogador (v0.11.3): partida normal = 6/6; o
// teste com deck menor usa Prêmios proporcionais ao tamanho do deck
// (quem calcula é o construtor — premiosPorTamanhoDeck). Aceita
// premios: [nA, nB] ou premiosA/premiosB; qualquer valor fora de
// 1..6 volta para 6.
function normalizarPremios(premios, premiosA, premiosB) {
  const um = (n) => (Number.isInteger(n) && n >= 1 && n <= 6 ? n : 6);
  if (Array.isArray(premios)) return [um(premios[0]), um(premios[1])];
  return [um(premiosA), um(premiosB)];
}
// Quantos Prêmios o jogador i já pegou (iniciais − restantes dele).
export function premiosTomadosDe(state, i) {
  const p = state.jogadores[i];
  const iniciais = state.premiosIniciais?.[i] ?? p.premiosIniciais ?? 6;
  return Math.max(0, iniciais - p.premios.length);
}

export function createBattle({ deckA, deckB, cards, effects = {}, markers = {}, seed = 1, nomes = ['Jogador', 'IA'], iaB = true, iaA = false, premios = null, premiosA = null, premiosB = null }) {
  uidSeq = 1;
  const premiosIniciais = normalizarPremios(premios, premiosA, premiosB);
  const state = {
    cards, effects,
    // v0.9.1: marcadores Tera/Ancient/Future por id (data/marcadores.json;
    // aceita o arquivo inteiro ou só o mapa cartas). Imutável na partida.
    markers: markers?.cartas || markers || {},
    rngState: seed >>> 0 || 1,
    turno: 0,
    contagemTurnos: 0, // incrementa a cada turno de jogador (efeitos temporários)
    fase: 'preparacao', // preparacao -> jogando -> fim
    jogadorAtual: 0,
    primeiroJogador: 0,
    jogadores: [newPlayer(nomes[0], deckA, iaA), newPlayer(nomes[1], deckB, iaB)],
    premiosIniciais,
    vencedor: null, motivoVitoria: null,
    moedaInicial: null, // 'cara' = jogador 0 começa; 'coroa' = jogador 1
    pendente: null, // escolha obrigatória { tipo, jogador, opcoes }
    filaPendentes: [],
    estadio: null, estadioDono: null, estadioCartas: [],
    ultimoAtaque: null, // { jogador, nome, contagem } p/ Chaos Crawler
    aguardandoFimTurno: false,
    eventosAnimacao: [], // v0.8: fila p/ interface animar em ordem
    _apresentacaoMoedas: [], // v0.16.1: checkpoints das moedas
    log: [],
  };
  // Cara ou coroa: cara = jogador 0 (Guinsilva) começa; coroa = computador.
  state.moedaInicial = flipCoin(state) ? 'cara' : 'coroa';
  state.primeiroJogador = state.moedaInicial === 'cara' ? 0 : 1;
  state.jogadorAtual = state.primeiroJogador;
  for (const p of state.jogadores) shuffle(state, p.deck);
  // Mão inicial de 7 com mulligan até ter um Pokémon Básico (fóssil
  // conta). Deck de teste minúsculo (< 7 + Prêmios): a mão encolhe
  // para sobrarem os Prêmios, em vez de a partida nascer sem Prêmio.
  const mulligans = [0, 0];
  state.jogadores.forEach((p, i) => {
    p.premiosIniciais = premiosIniciais[i];
    const tamanhoMao = Math.max(1,
      Math.min(7, p.deck.length - premiosIniciais[i]));
    for (;;) {
      p.mao = p.deck.splice(0, tamanhoMao);
      if (p.mao.some((id) => isBasicPokemon(state, id))) break;
      mulligans[i]++;
      // Mulligan revela a mão sem Básico antes de embaralhar de
      // volta (regra oficial; grupo 5): pop-up p/ a mão da IA, a do
      // jogador ele já conhece e o espectador ignora — a tela
      // filtra igual às outras revelações de mão. Força na
      // preparação (emitAnim normal é suprimido nela) e fora da
      // fila revelarAntes (não é revelação de uma ação/escolha).
      revelarCartas(state, i, i, [...p.mao], null, {
        zona: 'mao', tituloChave: 'revelarMaoTitulo',
        forcarPreparacao: true, naoEnfileirarAntes: true,
      });
      log(state, 'logMulligan', { jogador: i, n: p.mao.length });
      pushAnim(state, p, 'deck', [...p.mao], null, 'mao'); p.mao = [];
      shuffle(state, p.deck);
      if (mulligans[i] > 20) break;
    }
  });
  // Quem não deu mulligan compra 1 carta extra por mulligan do oponente.
  state.jogadores.forEach((p, i) => {
    const extras = mulligans[1 - i];
    for (let k = 0; k < extras && p.deck.length > premiosIniciais[i]; k++) {
      pushAnim(state, p, 'mao', [p.deck.shift()]);
    }
  });
  state.jogadores.forEach((p, i) => {
    p.premios = p.deck.splice(0, premiosIniciais[i]);
  });
  // IA já posiciona ativo (melhor Básico) e banco; o jogador escolhe na tela.
  setupAiSide(state, 1);
  if (state.jogadores[0].ia) setupAiSide(state, 0);
  log(state, 'logMoedaInicial', { moeda: state.moedaInicial, primeiro: state.primeiroJogador });
  log(state, 'logInicio', { primeiro: state.primeiroJogador });
  return state;
}

export function effectDef(state, id) {
  const def = efeitoDaCarta(state.effects, id);
  if (def?.ferramenta && state.estadio && id !== state.estadio) {
    const est = efeitoDaCarta(state.effects, state.estadio)?.treinador;
    if (est?.passiva === 'ferramentasSemEfeito') {
      return { ...def, ferramenta: undefined };
    }
  }
  return def;
}
export function isFossil(state, id) { return Boolean(effectDef(state, id)?.fossil); }

export function cardDef(state, id) {
  if (isBasicEnergyId(id)) {
    const doCatalogo = state.cards[id] || state.cards[BASIC_ENERGY_CATALOG_ID[id]] || {};
    return {
      ...doCatalogo, id, category: 'Energy',
      energyType: BASIC_ENERGY[id], basicEnergy: true,
    };
  }
  const def = state.cards[id] || null;
  if (def && isFossil(state, id)) {
    // Fóssil: jogado como Pokémon Básico Incolor de 60 HP.
    return {
      ...def, category: 'Pokemon', stage: 'Basic', hp: def.hp || 60,
      types: ['Colorless'], retreat: 0, weaknesses: [], resistances: [],
      fossil: true,
    };
  }
  return def;
}
export function isBasicPokemon(state, id) {
  const c = cardDef(state, id);
  return Boolean(c && c.category === 'Pokemon' && c.stage === 'Basic');
}
// Fóssil fora de jogo é Item (v0.16.2, auditoria): cardDef converte
// p/ Pokémon Básico porque em campo (e ao baixar da mão/preparação)
// ele É um Básico — mas no deck/mão/descarte/Prêmios ele continua
// Treinador Item. Busca/recuperação/contagem fora de jogo usa a
// definição crua do catálogo: Buddy-Buddy Poffin não baixa fóssil,
// Poké Tablet/Night Stretcher/Lana's Aid não pegam fóssil como
// Pokémon, e busca de Item "Antique" (Fossil Quarry) continua
// achando. Em campo nada muda (isBasicPokemon/isPokemon acima).
export function cardDefForaDeJogo(state, id) {
  if (isBasicEnergyId(id)) return cardDef(state, id);
  return state.cards[id] || null;
}
export function ehPokemonForaDeJogo(state, id) {
  return cardDefForaDeJogo(state, id)?.category === 'Pokemon';
}
export function ehBasicoForaDeJogo(state, id) {
  const c = cardDefForaDeJogo(state, id);
  return Boolean(c && c.category === 'Pokemon' && c.stage === 'Basic');
}
// Caixa de Regras (v0.16.1, definição conferida): só Pokémon —
// ex/EX (incl. Mega ex), GX (incl. TAG TEAM), V/VMAX/VSTAR/
// V-UNION, BREAK, Prism Star e Radiant. Treinador/Energia nunca
// têm Caixa de Regras (ACE SPEC idem: a regra dele é de montagem
// do deck, não Caixa de Regras), e Pokémon de antes de Black &
// White também não (LEGEND e SP da Coleção Clássica ficam fora).
// O catálogo nem sempre traz suffix (Mew VMAX, Arceus VSTAR e
// Greninja BREAK da 30th-c vêm sem), então estágio/nome contam.
const SUFIXOS_CAIXA_REGRAS = new Set([
  'ex', 'EX', 'GX', 'V', 'VMAX', 'VSTAR', 'V-UNION', 'BREAK',
]);
export function hasRuleBox(state, id) {
  const def = cardDef(state, id);
  if (!def || def.category !== 'Pokemon') return false;
  if (SUFIXOS_CAIXA_REGRAS.has(def.suffix)) return true;
  if (['VMAX', 'BREAK'].includes(def.stage)) return true;
  return /(?:^|\s)(?:VMAX|VSTAR|V-UNION|BREAK)$/.test(def.name || '') ||
    /^Radiant\s/.test(def.name || '');
}
export function isEx(state, id) {
  const def = cardDef(state, id);
  return Boolean(def && String(def.suffix || '').toLowerCase() === 'ex');
}
export function isMegaEx(state, id) {
  const def = cardDef(state, id);
  return Boolean(isEx(state, id) && /^Mega /.test(def.name || ''));
}
// v0.9.1: marcador Tera/Ancient/Future é da carta específica (fonte
// externa empacotada em data/marcadores.json), nunca inferido do nome.
export function marcadoresDe(state, id) { return state.markers?.[id] || []; }
export function temMarcador(state, idOuInst, marcador) {
  const id = typeof idOuInst === 'string' ? idOuInst : idOuInst?.id;
  return Boolean(id) && marcadoresDe(state, id).includes(marcador);
}
function algumMarcadorEmJogo(state, i, marcador) {
  return allPokemon(state.jogadores[i])
    .some((x) => temMarcador(state, x, marcador));
}
// Area Zero Underdepths: Banco até 8 com Tera em jogo; senão 5.
export function limiteBanco(state, i) {
  const cfg = state.estadio &&
    effectDef(state, state.estadio)?.treinador?.bancoMaximoMarcador;
  return cfg && algumMarcadorEmJogo(state, i, cfg.marcador) ? cfg.max : 5;
}
function descartarDoBanco(state, dono, inst) {
  const p = state.jogadores[dono];
  pushAnim(state, p, 'descarte',
    [...inst.pilha, inst.id, ...inst.energias.map((e) => e.id),
      ...ferramentasDe(inst)], null, 'campo', inst.uid);
  p.banco = p.banco.filter((b) => b !== inst);
  log(state, 'logDescartouBanco', { jogador: dono, carta: inst.id });
}
// Banco acima do limite (perdeu o Tera ou o Area Zero saiu): descarta
// o excedente — IA descarta o pior, humano escolhe (pendente).
function verificarLimiteBanco(state, ordem = [0, 1]) {
  if (state.fase === 'fim') return;
  for (const dono of ordem) {
    const p = state.jogadores[dono];
    let excesso = p.banco.length - limiteBanco(state, dono);
    if (excesso <= 0) continue;
    if (p.ia) {
      while (excesso-- > 0 && p.banco.length) {
        const pior = [...p.banco].sort((a, b) =>
          (remainingHp(state, a) + a.energias.length * 30) -
          (remainingHp(state, b) + b.energias.length * 30))[0];
        descartarDoBanco(state, dono, pior);
      }
    } else if (![state.pendente, ...state.filaPendentes]
        .some((x) => x?.tipo === 'descartarBancoExcedente' &&
          x.jogador === dono)) {
      enfileirarPendente(state, {
        tipo: 'descartarBancoExcedente', jogador: dono,
        opcoes: p.banco.map((b) => b.uid), excesso,
      });
    }
  }
}
export function isEvolution(state, id) {
  const def = cardDef(state, id);
  return Boolean(def && def.category === 'Pokemon' && def.stage && def.stage !== 'Basic');
}
function estagioDe(state, id) {
  return String(cardDef(state, id)?.stage || '').replace(/\s+/g, '');
}
function tiposDe(state, inst) {
  const dualFerr = habilidadesDef(state, inst.id)
    .find((h) => /^tiposDuplosSeFerramenta:/.test(h?.passiva || ''));
  if (dualFerr && !habilidadesSuprimidas(state, inst)) {
    const partes = dualFerr.passiva.split(':');
    if (ferramentasDe(inst).some((fid) =>
        cardDef(state, fid)?.name === partes[1])) {
      return partes.slice(2);
    }
  }
  const dual = habilidadesDef(state, inst.id)
    .find((h) => /^tiposDuplos:/.test(h?.passiva || ''));
  if (dual && !habilidadesSuprimidas(state, inst)) {
    return dual.passiva.split(':').slice(1);
  }
  return (cardDef(state, inst.id)?.types || []).map((t) => canonicalEnergyType(t) || t);
}
export function ferramentasDe(inst) {
  return [inst.ferramenta, inst.ferramenta2].filter(Boolean);
}
export function hpMax(state, inst) {
  let hp = cardDef(state, inst.id)?.hp || 0;
  // Growing Grass Energy: +20 HP para Pokémon de Planta.
  if (tiposDe(state, inst).includes('Grass') &&
      inst.energias.some((e) => effectDef(state, e.id)?.energia?.hpExtra)) {
    hp += effectDef(state, inst.energias.find((e) =>
      effectDef(state, e.id)?.energia?.hpExtra).id).energia.hpExtra;
  }
  for (const fid of ferramentasDe(inst)) {
    const ferr = effectDef(state, fid)?.ferramenta;
    if (ferr?.hpExtra && (!ferr.nomePokemon ||
        (cardDef(state, inst.id)?.name || '').includes(ferr.nomePokemon)) &&
        (!ferr.marcadorPokemon ||
          temMarcador(state, inst, ferr.marcadorPokemon))) {
      hp += ferr.hpExtra;
    }
  }
  const hpEsp = habilidadesDef(state, inst.id)
    .find((h) => /^hpExtraSeEnergiaEspecial\d+$/.test(h?.passiva || ''));
  if (hpEsp && !habilidadesSuprimidas(state, inst) &&
      inst.energias.some((e) => !isBasicEnergyId(e.id))) {
    hp += Number(hpEsp.passiva.slice(23));
  }
  const hpEnergiaTipo = habilidadesDef(state, inst.id)
    .find((h) => /^hpExtraSeEnergiaTipo:/.test(h?.passiva || ''));
  if (hpEnergiaTipo && !habilidadesSuprimidas(state, inst)) {
    const [, tipo, n] = hpEnergiaTipo.passiva.split(':');
    if (inst.energias.some((e) => e.tipo === tipo)) hp += Number(n);
  }
  const hpPremio = habilidadesDef(state, inst.id)
    .find((h) => /^hpExtraPorPremioTomado\d+$/.test(h?.passiva || ''));
  if (hpPremio && !habilidadesSuprimidas(state, inst)) {
    const donoTmp = donoDe(state, inst);
    if (donoTmp >= 0) {
      hp += Number(hpPremio.passiva.slice(20)) *
        premiosTomadosDe(state, 1 - donoTmp);
    }
  }
  const hpEnergiaMin = habilidadesDef(state, inst.id)
    .find((h) => /^hpExtraSeEnergiaTipoMinimo:/.test(h?.passiva || ''));
  if (hpEnergiaMin && !habilidadesSuprimidas(state, inst)) {
    const [, tipo, minimo, n] = hpEnergiaMin.passiva.split(':');
    if (inst.energias.filter((e) => e.tipo === tipo).length >= Number(minimo)) {
      hp += Number(n);
    }
  }
  const hpPorEnergia = habilidadesDef(state, inst.id)
    .find((h) => /^hpExtraPorEnergiaTipo:/.test(h?.passiva || ''));
  if (hpPorEnergia && !habilidadesSuprimidas(state, inst)) {
    const [, tipo, n] = hpPorEnergia.passiva.split(':');
    hp += Number(n) * inst.energias.filter((e) => e.tipo === tipo).length;
  }
  const donoHp = donoDe(state, inst);
  if (donoHp >= 0) {
    for (const holder of allPokemon(state.jogadores[donoHp])) {
      const extra = habilidadesDef(state, holder.id)
        .find((h) => /^hpExtraTodosSeus\d+$/.test(h?.passiva || ''));
      if (extra && !habilidadesSuprimidas(state, holder)) {
        hp += Number(extra.passiva.slice(14));
        break;
      }
    }
  }
  const est = state.estadio && effectDef(state, state.estadio)?.treinador;
  if (est?.hpExtraNome && cardDef(state, inst.id)?.name === est.hpExtraNome.nome) {
    hp += est.hpExtraNome.n;
  }
  if (est?.hpExtraBasicoAmbos && isBasicPokemon(state, inst.id)) {
    hp += est.hpExtraBasicoAmbos;
  }
  if (est?.hpMenosEstagio2Ambos && estagioDe(state, inst.id) === 'Stage2') {
    hp = Math.max(10, hp - est.hpMenosEstagio2Ambos);
  }
  return hp;
}
export function remainingHp(state, inst) { return hpMax(state, inst) - inst.dano; }

function setupAiSide(state, i) {
  const p = state.jogadores[i];
  const basics = p.mao.filter((id) => isBasicPokemon(state, id));
  if (!basics.length) return;
  basics.sort((a, b) => (cardDef(state, b).hp || 0) - (cardDef(state, a).hp || 0));
  const ativoId = basics[0];
  p.mao.splice(p.mao.indexOf(ativoId), 1);
  p.ativo = makePokemon(state, ativoId);
  for (const id of basics.slice(1)) {
    if (p.banco.length >= limiteBanco(state, i)) break;
    p.mao.splice(p.mao.indexOf(id), 1);
    p.banco.push(makePokemon(state, id));
  }
}

// Jogador escolhe ativo/banco na preparação e confirma o início.
export function setupChooseActive(state, jogador, maoIndex) {
  const p = state.jogadores[jogador];
  const id = p.mao[maoIndex];
  const setupOk = isBasicPokemon(state, id) ||
    (effectDef(state, id)?.habilidades || []).some((h) => h.passiva === 'setupAtivo');
  if (state.fase !== 'preparacao' || !setupOk) return fail('setupInvalido');
  if (p.ativo) {
    // Ativo trocado na preparação volta p/ a mão voando do campo
    // (origem 'campo' + uid dele), cruzando com o novo que entra
    // do ponto da soltura; sem isto ele só aparecia na mão.
    const antigo = p.ativo;
    p.mao.push(antigo.id);
    emitAnim(state, 'mao', jogador, [antigo.id], 'campo', antigo.uid, true);
  }
  p.mao.splice(maoIndex, 1);
  p.ativo = makePokemon(state, id);
  return ok();
}
export function setupToggleBench(state, jogador, maoIndex) {
  const p = state.jogadores[jogador];
  const id = p.mao[maoIndex];
  // v0.15.7 (bug relatado): a primeira carta jogada na preparação
  // TEM que ser o Pokémon Ativo. Sem Ativo escolhido, o Banco fica
  // bloqueado — antes dava p/ baixar a primeira carta no Banco e,
  // sem outra p/ o Ativo, a partida nunca começava (só desistindo).
  // A IA já seguia a regra (setupAiSide posiciona o Ativo primeiro).
  if (state.fase === 'preparacao' && !p.ativo) return fail('semAtivo');
  if (state.fase !== 'preparacao' || !isBasicPokemon(state, id) || p.banco.length >= limiteBanco(state, jogador)) {
    return fail('setupInvalido');
  }
  p.mao.splice(maoIndex, 1);
  p.banco.push(makePokemon(state, id));
  return ok();
}
export function startBattle(state) {
  if (state.jogadores.some((p) => !p.ativo)) return fail('semAtivo');
  state.fase = 'jogando';
  state.turno = 1;
  beginTurn(state, state.jogadorAtual);
  return ok();
}

function ok(extra = {}) { return { ok: true, ...extra }; }
function fail(erro) { return { ok: false, erro }; }
function needChoice(tipo, jogador, opcoes, extra = {}) {
  return { ok: false, precisaEscolha: { tipo, jogador, opcoes, ...extra } };
}
// Escolha do humano no meio de um efeito: interrompe a execução, o
// chamador restaura o snapshot e devolve precisaEscolha; a interface
// coleta a escolha e chama de novo com choices.fila acumulado.
class EscolhaNecessaria extends Error {
  constructor(info) { super('escolha'); this.info = info; }
}
function snapshot(state) {
  return structuredClone({
    jogadores: state.jogadores, estadio: state.estadio,
    estadioDono: state.estadioDono, estadioCartas: state.estadioCartas,
    pendente: state.pendente, filaPendentes: state.filaPendentes,
    log: state.log, rngState: state.rngState, turno: state.turno,
    contagemTurnos: state.contagemTurnos, jogadorAtual: state.jogadorAtual,
    vencedor: state.vencedor, motivoVitoria: state.motivoVitoria,
    fase: state.fase, ultimoAtaque: state.ultimoAtaque,
    aguardandoFimTurno: state.aguardandoFimTurno, uidSeq,
    eventosAnimacao: state.eventosAnimacao || [],
    // v0.16.1: desfazer (escolha faltando/falha) também desfaz os
    // checkpoints das moedas da tentativa; a repetição rejoga a
    // mesma moeda e recria o checkpoint dela.
    apresentacaoMoedasLen: (state._apresentacaoMoedas || []).length,
  });
}
function restaurar(state, snap) {
  const clone = structuredClone(snap);
  // Preserva a identidade dos jogadores/Pokémon (a interface e os testes
  // podem guardar referências); só os valores voltam ao snapshot.
  clone.jogadores.forEach((jogadorClone, idx) => {
    const atual = state.jogadores[idx];
    const porUid = new Map(allPokemon(atual).map((inst) => [inst.uid, inst]));
    const reusar = (inst) => {
      if (!inst) return inst;
      const existente = porUid.get(inst.uid);
      return existente ? Object.assign(existente, inst) : inst;
    };
    jogadorClone.ativo = reusar(jogadorClone.ativo);
    jogadorClone.banco = jogadorClone.banco.map(reusar);
    Object.assign(atual, jogadorClone);
    clone.jogadores[idx] = atual;
  });
  const apresentacaoLen = clone.apresentacaoMoedasLen;
  delete clone.apresentacaoMoedasLen;
  Object.assign(state, clone);
  state._apresentacaoMoedas =
    (state._apresentacaoMoedas || []).slice(0, apresentacaoLen || 0);
  uidSeq = snap.uidSeq;
}
// Executa fn(); se faltar escolha do humano, desfaz tudo e devolve
// precisaEscolha (nada fica aplicado pela metade).
function comEscolhas(state, fn) {
  const snap = snapshot(state);
  // Revelação residual de fora de uma ação (pendente de KO etc.) não
  // pode vazar p/ o revelarAntes da próxima ação: a fila só vale
  // dentro da ação mais externa que a emitiu.
  if (!state._profundidadeEscolha) drenarRevelarAntes(state);
  // Profundidade: só a ação mais externa limpa as moedas pendentes de
  // exibição (moeda() aninhada continua valendo p/ a escolha seguinte).
  state._profundidadeEscolha = (state._profundidadeEscolha || 0) + 1;
  try {
    const r = fn();
    // Falha no meio (ex.: custo não pago por completo) também desfaz
    // tudo: carta jogada não some da mão sem o efeito acontecer.
    // r.manter: falha que consome algo de propósito (moeda do recuo
    // que falhou consome o recuo) não é desfeita.
    if (r && r.ok === false && !r.precisaEscolha && !r.manter) {
      restaurar(state, snap);
    }
    return r;
  } catch (e) {
    if (e instanceof EscolhaNecessaria) {
      restaurar(state, snap);
      return { ok: false, precisaEscolha: e.info };
    }
    throw e;
  } finally {
    state._profundidadeEscolha--;
    if (!state._profundidadeEscolha) {
      drenarMoedasAntes(state);
      drenarRevelarAntes(state);
    }
  }
}
// Pede uma escolha: consome choices.fila[ctx.escolhaIdx] se houver;
// IA escolhe sozinha via auto(); humano interrompe com EscolhaNecessaria.
// extra pode trazer a semântica da escolha p/ a interface exibir o
// texto certo: acao ('descartar' | 'pegar' | 'comprar' |
// 'voltarDeck' | 'fundoDeck'), min (mínimo a selecionar; = max quando a
// escolha é obrigatória) e opcional (pode selecionar 0/recusar).
// Moedas jogadas antes desta escolha vão em moedasAntes (ver moeda()).
// Valores que uma resposta pode trazer p/ estas opções (valor de
// escolhaOpcoes/simNao, índice de modal, uid de alvo, uid:ataque de
// copiarAtaque). candidatos, quando presente, restringe os índices.
function valoresValidosEscolha(opcoes, extra) {
  if (Array.isArray(extra?.candidatos)) return new Set(extra.candidatos);
  const valores = new Set();
  for (const o of opcoes || []) {
    if (o == null) continue;
    if (typeof o !== 'object') { valores.add(o); continue; }
    if (o.valor !== undefined) valores.add(o.valor);
    if (o.indice !== undefined) valores.add(o.indice);
    if (o.uid !== undefined) valores.add(o.uid);
    if (o.uid !== undefined && o.ataque !== undefined) {
      valores.add(`${o.uid}:${o.ataque}`);
    }
  }
  return valores;
}
// Resposta coletada só traz valores das opções, sem repetir?
// (auditoria seção 2: fila consumida sem validar, inválida caindo
// em opcoes[0]). Abaixo do mínimo/acima do máximo/grupo fora da
// regra continua o saneamento documentado de cada efeito (Rede
// falha, recuperação obrigatória completa, grupos saneiam) — a
// interface já bloqueia confirmar fora de min/max/grupos.
// 'pular'/[] só vale se opcional.
function respostaEscolhaValida(resposta, opcoes, extra) {
  const lista = Array.isArray(resposta) ? resposta : [resposta];
  if (extra?.opcional &&
      (lista.length === 0 || (lista.length === 1 && lista[0] === 'pular'))) {
    return true;
  }
  const validos = valoresValidosEscolha(opcoes, extra);
  if (lista.some((v) => !validos.has(v))) return false;
  if (new Set(lista).size !== lista.length) return false;
  return true;
}
// Auto da IA saneado: nunca devolve valor fora das opções nem abaixo
// do mínimo (auto velho/bugado não trava nem inventa alvo).
function sanearAutoEscolha(resposta, opcoes, extra, min, max) {
  const validos = valoresValidosEscolha(opcoes, extra);
  const lista = [...new Set(Array.isArray(resposta) ? resposta : [resposta])]
    .filter((v) => validos.has(v)).slice(0, max);
  for (const v of validos) {
    if (lista.length >= min) break;
    if (!lista.includes(v)) lista.push(v);
  }
  return lista;
}
// Melhor Condição p/ a IA aplicar: a mais forte que o alvo ainda não
// tem (Cradily não repete queimado, Celebi não repete envenenado).
function melhorCondicaoAuto(alvo, condicoes) {
  const preferencia = ['paralisado', 'confuso', 'adormecido',
    'queimado', 'envenenado'];
  return preferencia.find((c) => condicoes.includes(c) &&
    !alvo?.condicoes?.[c]) ||
    preferencia.find((c) => condicoes.includes(c)) || condicoes[0];
}
function pedirEscolha(state, i, choices, ctx, tipo, opcoes, extra, auto) {
  ctx.escolhaIdx = ctx.escolhaIdx || 0;
  const fila = choices.fila || [];
  // Defaults explícitos (auditoria seção 2): escolha de 1 entre
  // opções é obrigatória (min 1) salvo opcional; busca/modal sem min
  // é "até max" (min 0, recusar/falhar a busca é válido). max sem
  // marca é o nº de opções. A interface recebe min/max sempre.
  const opcoesLista = Array.isArray(opcoes) ? opcoes : [];
  const max = extra?.max ?? opcoesLista.length;
  const min = extra?.min ?? (extra?.opcional ? 0
    : ['simNao', 'escolhaOpcoes', 'alvoPokemon', 'copiarAtaque']
      .includes(tipo) ? Math.min(1, max) : 0);
  const extraNorm = { ...extra, min, max };
  // Sem opção nenhuma não há o que perguntar: modal vazio
  // confirmável vira efeito sem escolha (ex.: dano no Banco com o
  // Banco vazio), sem prender o jogador numa tela sem saída.
  if (!opcoesLista.length) {
    drenarMoedasAntes(state);
    ctx.escolhaIdx++;
    return [];
  }
  // fila é indexada pela posição da escolha na ação (escolhaIdx):
  // posição undefined = escolha automática da IA antes da do humano
  // (ex.: Tomila da IA escolhe o Pokémon, humano adivinha o HP) —
  // não consome a resposta do humano na escolha errada ao retomar.
  if (ctx.escolhaIdx < fila.length && fila[ctx.escolhaIdx] !== undefined) {
    const resposta = fila[ctx.escolhaIdx];
    if (respostaEscolhaValida(resposta, opcoesLista, extraNorm)) {
      // Escolha já coletada: as moedas anteriores já foram exibidas
      // na rodada em que a escolha foi pedida; não reportar de novo.
      // Idem revelações: o pop-up pré-modal (revelarAntes) já
      // mostrou as refeitas antes desta escolha — marca p/ a fila
      // de animação não repetir depois de confirmar.
      drenarMoedasAntes(state);
      for (const ev of drenarRevelarAntes(state)) {
        ev.vistoAntesEscolha = true;
      }
      ctx.escolhaIdx++;
      return resposta;
    }
    if (state.jogadores[i].ia) {
      // Pré-semeada da pilotagem ficou inválida: a IA resolve pelo
      // auto saneado, nunca pelo primeiro da lista às cegas.
      drenarMoedasAntes(state);
      ctx.escolhaIdx++;
      return sanearAutoEscolha(auto ? auto() : [], opcoesLista,
        extraNorm, min, max);
    }
    // Resposta humana com valor fora das opções: recusa e pergunta
    // de novo na mesma posição (a interface sobrescreve a fila),
    // em vez de completar com opcoes[0] sem o jogador escolher.
  } else if (state.jogadores[i].ia) {
    drenarMoedasAntes(state);
    ctx.escolhaIdx++;
    // Prévia de dano (v0.11.6): alvo forçado p/ medir quanto cada
    // Pokémon do Banco pode receber quando o ataque escolhe o alvo.
    // Só existe no clone da prévia.
    if (state._alvoForcadoUid &&
        (tipo === 'alvoPokemon' || tipo === 'alvoPokemonMulti') &&
        opcoesLista.some((o) => o.uid === state._alvoForcadoUid)) {
      return [state._alvoForcadoUid];
    }
    return sanearAutoEscolha(auto ? auto() : [], opcoesLista,
      extraNorm, min, max);
  }
  const moedasAntes = drenarMoedasAntes(state);
  // Revelações desde a última escolha humana vão junto: a tela
  // mostra o pop-up ANTES de abrir o modal/banner desta escolha
  // (mão inteira antes da filtrada, topo antes de copiar ataque).
  const revelarAntes = drenarRevelarAntes(state);
  throw new EscolhaNecessaria({ tipo, jogador: i, opcoes: opcoesLista,
    ...extraNorm,
    escolhaIdx: ctx.escolhaIdx,
    ...(ctx.cartaId ? { cartaId: ctx.cartaId } : {}),
    ...(moedasAntes.length ? { moedasAntes } : {}),
    ...(revelarAntes.length ? { revelarAntes } : {}) });
}
// Descarte automático da IA ao pagar custo: cartas menos úteis
// primeiro (Energia Básica e Treinador repetido/sem uso antes de
// Pokémon e Apoiador ainda jogável), nunca só as primeiras da mão.
function escolherDescarteAuto(state, p, candidatos, n) {
  const valor = (idx) => {
    const id = p.mao[idx];
    const def = cardDef(state, id);
    if (isBasicEnergyId(id)) return 0;
    if (def?.category === 'Trainer') {
      if (def.trainerType === 'Supporter') return p.apoiadorUsado ? 1 : 6;
      return 2;
    }
    if (def?.category === 'Energy') return 3;
    if (def?.category === 'Pokemon') return isBasicPokemon(state, id) ? 5 : 4;
    return 2;
  };
  return [...candidatos].sort((a, b) => valor(a) - valor(b)).slice(0, n);
}

function beginTurn(state, i) {
  const p = state.jogadores[i];
  state.contagemTurnos++;
  p.apoiadorUsado = false;
  p.energiaAnexada = false;
  p.recuoUsado = false;
  p.cartasJogadasTurno = [];
  p.cartasJogadasTurnoIds = [];
  p.turnosJogados++;
  // Limpa efeitos temporários vencidos.
  for (const pl of state.jogadores) {
    pl.efeitosJogador = (pl.efeitosJogador || []).filter((e) => e.expiraContagem >= state.contagemTurnos);
    for (const inst of allPokemon(pl)) {
      inst.efeitos = inst.efeitos.filter((e) => e.expiraContagem >= state.contagemTurnos);
    }
  }
  log(state, 'logTurno', { jogador: i, turno: state.turno });
  // Regra atual: quem começa TAMBÉM compra carta no primeiro turno
  // (só não pode atacar nem jogar Apoiador nesse turno).
  if (!p.deck.length) { endGame(state, 1 - i, 'deckVazio'); return; }
  pushAnim(state, p, 'mao', [p.deck.shift()], 'comprar', 'deck');
  log(state, 'logComprou', { jogador: i });
}

function endGame(state, vencedor, motivo) {
  state.fase = 'fim';
  state.vencedor = vencedor;
  state.motivoVitoria = motivo;
  log(state, 'logVitoria', { jogador: vencedor, motivo });
}

function checkTurn(state, i) {
  if (state.fase !== 'jogando') return fail('partidaEncerrada');
  if (state.pendente) return fail('escolhaPendente');
  if (state.jogadorAtual !== i) return fail('naoSeuTurno');
  return null;
}

// É o primeiro turno deste jogador na partida?
export function isOwnFirstTurn(state, i) {
  return state.jogadores[i].turnosJogados <= 1;
}
// Quem começa não ataca nem joga Apoiador no primeiro turno.
export function isFirstPlayerFirstTurn(state, i) {
  return i === state.primeiroJogador && state.jogadores[i].turnosJogados === 1;
}
// Esta carta da mão pode evoluir este Pokémon agora?
export function canEvolveOnto(state, i, maoId, alvo) {
  const def = cardDef(state, maoId);
  if (!def || def.category !== 'Pokemon' || !alvo || !def.evolveFrom) return false;
  // Rainbow DNA (Eevee ex): evolui p/ qualquer Pokémon ex que evolui
  // de Eevee, mesmo o alvo sendo Eevee ex (não Eevee).
  const rainbow = temPassiva(state, alvo, 'evoluiParaExDeEevee') &&
    def.evolveFrom === 'Eevee' && isEx(state, maoId);
  if (!rainbow && def.evolveFrom !== cardDef(state, alvo.id)?.name) return false;
  if (habilidadesDef(state, maoId).some((h) =>
      h.passiva === 'soEntraPorHabilidade')) return false;
  const cedoNome = habilidadesDef(state, alvo.id)
    .find((h) => /^evoluirCedoSeNomeEmJogo:/.test(h?.passiva || ''));
  const cedoEx = (cedoNome && !habilidadesSuprimidas(state, alvo) &&
    allPokemon(state.jogadores[i]).some((x) => x !== alvo &&
      cardDef(state, x.id)?.name ===
        cedoNome.passiva.split(':').slice(1).join(':'))) ||
    (temPassiva(state, alvo, 'evoluirCedoSeAtivoOponenteEx') &&
    state.jogadores[1 - i].ativo && isEx(state, state.jogadores[1 - i].ativo.id)) ||
    (temPassiva(state, alvo, 'ativoEvoluiCedo') &&
      state.jogadores[i].ativo === alvo);
  if (isOwnFirstTurn(state, i) && !cedoEx) return false;
  if ((alvo.entrouTurno === state.turno || alvo.evoluiuTurno === state.turno) && !cedoEx) {
    const est = state.estadio && effectDef(state, state.estadio)?.treinador;
    const tipo = est?.evoluirMesmoTurnoTipo;
    if (!tipo || !(def.types || []).includes(tipo) ||
        !tiposDe(state, alvo).includes(tipo)) return false;
  }
  return true;
}

// Doce Raro (v0.14.5): alvos válidos agora — Básico em campo que já
// pode evoluir (não é o primeiro turno do jogador, não entrou nem
// evoluiu neste turno, sem efeito "não evolui") E Estágio 2 na mão
// que evolui daquele Básico pulando o Estágio 1. Sem alvo, a carta
// não é jogável (antes jogava, não fazia nada e era descartada).
// Estágio normalizado: "Stage2" e "Stage 2" são o mesmo.
export function opcoesDoceRaro(state, i) {
  const p = state.jogadores[i];
  if (isOwnFirstTurn(state, i)) return [];
  if ((p.efeitosJogador || []).some((e) => e.tipo === 'naoEvolui' &&
      e.expiraContagem >= state.contagemTurnos)) return [];
  const bloqueiaHab = state.jogadores[1 - i].ativo &&
    temPassiva(state, state.jogadores[1 - i].ativo,
      "ativoBloqueiaHabilidadeMaoExcetoNome:Team Rocket's");
  const estagio2 = p.mao.map((id, idx) => ({ id, idx }))
    .filter(({ id }) => estagioDe(state, id) === 'Stage2' &&
      !habilidadesDef(state, id)
        .some((h) => h.passiva === 'soEntraPorHabilidade') &&
      !(bloqueiaHab && (cardDef(state, id)?.abilities || []).length &&
        !cardDef(state, id)?.name.includes("Team Rocket's")));
  if (!estagio2.length) return [];
  const basicoDoEstagio2 = (id) => {
    const meio = Object.values(state.cards)
      .find((c) => c.name === cardDef(state, id)?.evolveFrom);
    return meio?.evolveFrom || null;
  };
  return allPokemon(p)
    .filter((x) => isBasicPokemon(state, x.id) &&
      x.entrouTurno !== state.turno && x.evoluiuTurno !== state.turno)
    .map((alvo) => ({
      alvo,
      cartas: estagio2.filter(({ id }) =>
        basicoDoEstagio2(id) === cardDef(state, alvo.id)?.name),
    }))
    .filter((o) => o.cartas.length);
}
// Treinador de evolução sem nenhum alvo válido agora (Doce Raro,
// Salvatore, Strange Timepiece): não jogável p/ jogador nem IA —
// apagado na mão e bloqueado no motor, sem desperdiçar a carta.
export function treinadorSemAlvoEvolucao(state, i, eff) {
  const p = state.jogadores[i];
  for (const acao of eff?.treinador?.acoes || []) {
    if (acao.tipo === 'evoluirRaro' && !opcoesDoceRaro(state, i).length) {
      return true;
    }
    if (acao.tipo === 'buscarEvolucaoSemHabilidadeEvoluir' &&
        !allPokemon(p).some((alvo) => p.deck.some((id) => {
          const def = cardDef(state, id);
          return def?.category === 'Pokemon' && !def.abilities?.length &&
            def.evolveFrom === cardDef(state, alvo.id)?.name;
        }))) {
      return true;
    }
    if (acao.tipo === 'devolveProprioTipo' &&
        !allPokemon(p).some((x) => isEvolution(state, x.id) &&
          tiposDe(state, x).includes(acao.tipoPokemon) && x.pilha.length)) {
      return true;
    }
  }
  return false;
}

// Treinador cuja única ação é recuperar/embaralhar cartas do
// descarte (Rede Grande de Arrasto, Max Rod, Night Stretcher,
// Energy Retrieval/Recycler, Sacred Ash, Tarragon, Lana's Aid,
// Miracle Headset — v0.15.9): o descarte é público, então sem
// nenhum alvo válido a carta não é jogável (apagada na mão, IA não
// joga, motor bloqueia), em vez de abrir seleção vazia e ser
// descartada sem fazer nada. Busca no deck é diferente (deck é
// oculto, busca falhada é válida) e não entra aqui.
export function treinadorSemAlvoDescarte(state, i, eff) {
  const acoes = eff?.treinador?.acoes || [];
  const tipos = ['embaralharDescarte', 'embaralharDescarteEscolha',
    'recuperarDescarte', 'embaralharCombinacaoDescarteDeck'];
  if (!acoes.length || !acoes.every((a) => tipos.includes(a.tipo))) {
    return false;
  }
  const p = state.jogadores[i];
  const temAlvo = (filtro) => p.descarte.some((id) =>
    !naoRecuperaDescarte(state, id) &&
    cartaCombina(state, id, filtro || {}));
  return !acoes.some((acao) => {
    if (acao.tipo === 'embaralharDescarteEscolha') {
      return (acao.opcoes || []).some((o) => temAlvo(o.filtro));
    }
    if (acao.tipo === 'embaralharCombinacaoDescarteDeck') {
      return p.descarte.some((id) => !naoRecuperaDescarte(state, id) &&
        (ehPokemonForaDeJogo(state, id) || isBasicEnergyId(id)));
    }
    return temAlvo(acao.filtro);
  });
}

// Cura sem alvo elegível com dano (Superpoção sv09-158 e afins):
// carta/efeito cuja única ação é curar não é jogável/ativável com
// todos os alvos possíveis de HP cheio — apagada na mão, IA não usa
// e o motor bloqueia, em vez de descartar a carta sem curar nada
// (o Rival gastou 2 Superpoções no 1º turno sem ninguém ferido).
// Efeito misto (trocar de Ativo, anexar Energia, comprar junto) não
// entra: o outro benefício pode justificar o uso. Remover Condição
// Especial conta como benefício (Crepe de Lumiose, Dama do Centro).
const ACOES_SO_CURA = new Set([
  'curarSiMesmo', 'curarTodos', 'curarAtivoPorDescarte', 'curarUmSeu',
  'curarUmSeuDescartarEnergia', 'curarUmTipo', 'curarCondicaoAtivo',
  'curarAtivoRecuperarCondicao', 'curarCadaSeu', 'curarCadaBancoSeu',
  'curarCadaSeuTerminaTurnoSeCurou', 'curarAtivo', 'curarAtivoSeNome',
  'curarAtivoSeEnergiaMinima', 'curarBanco', 'curarBancoTipo',
  'curarTudoUmSeu', 'curarTudoUmSeuHpMax', 'curarTudoMegaExEnergiaMao',
  'curarTudoEvolucoesDescartarEnergias', 'curarBancoPorEnergiaTipoSi',
  'curarSiNaoRecuaProximoTurno',
]);
const temCondicao = (inst) =>
  Object.values(inst?.condicoes || {}).some(Boolean);
// Há alvo que de fato se beneficia desta ação de cura agora?
export function acaoCuraTemAlvo(state, i, acao, origem = null) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  const ferido = (x) => x && x.dano > 0;
  switch (acao.tipo) {
    case 'curarSiMesmo':
    case 'curarSiNaoRecuaProximoTurno':
      return ferido(origem);
    case 'curarTodos':
      return [...allPokemon(p), ...allPokemon(opp)].some(ferido);
    case 'curarAtivo':
    case 'curarAtivoPorDescarte':
    case 'curarAtivoSeNome':
      return ferido(p.ativo);
    case 'curarAtivoSeEnergiaMinima':
      return ferido(p.ativo) &&
        p.ativo.energias.length >= (acao.minimo || 0);
    case 'curarCondicaoAtivo':
    case 'curarAtivoRecuperarCondicao':
      return ferido(p.ativo) || temCondicao(p.ativo);
    case 'curarUmSeu':
    case 'curarUmSeuDescartarEnergia':
      return allPokemon(p).some(ferido);
    case 'curarTudoUmSeu':
      return (acao.somenteBanco ? p.banco : allPokemon(p)).some(ferido);
    case 'curarUmTipo':
      return allPokemon(p).some((x) =>
        (!acao.tipoPokemon ||
          tiposDe(state, x).includes(acao.tipoPokemon)) &&
        (ferido(x) || (acao.condicoes && temCondicao(x))));
    case 'curarCadaSeu':
    case 'curarCadaSeuTerminaTurnoSeCurou':
      return allPokemon(p).some((x) => ferido(x) &&
        (!acao.basico || isBasicPokemon(state, x.id)) &&
        (!acao.tipoPokemon ||
          tiposDe(state, x).includes(acao.tipoPokemon)) &&
        (!acao.marcador || temMarcador(state, x, acao.marcador)));
    case 'curarCadaBancoSeu':
      return p.banco.some(ferido);
    case 'curarBanco':
      return p.banco.some((x) => ferido(x) &&
        (!acao.marcadorBanco || temMarcador(state, x, acao.marcadorBanco)));
    case 'curarBancoTipo':
      return p.banco.some((x) => ferido(x) &&
        tiposDe(state, x).includes(acao.tipoPokemon));
    case 'curarTudoUmSeuHpMax':
      return allPokemon(p).some((x) => ferido(x) &&
        remainingHp(state, x) <= acao.hp);
    case 'curarTudoMegaExEnergiaMao':
      return allPokemon(p).some((x) => ferido(x) && isMegaEx(state, x.id));
    case 'curarTudoEvolucoesDescartarEnergias':
      return allPokemon(p).some((x) =>
        ferido(x) && isEvolution(state, x.id));
    case 'curarBancoPorEnergiaTipoSi':
      return Boolean(origem?.energias
        .some((e) => e.tipo === acao.tipoEnergia)) &&
        p.banco.some(ferido);
    default:
      return true; // ação fora da lista: não é só cura
  }
}
// Treinador só de cura sem nenhum alvo ferido/elegível agora.
// Estádio ativável não entra aqui (colocar o Estádio em campo pode
// valer por si); a ativação é travada em stadiumUsable.
export function treinadorSemAlvoCura(state, i, eff) {
  const acoes = eff?.treinador?.acoes || [];
  if (!acoes.length || eff.treinador.ativavel ||
      !acoes.every((a) => ACOES_SO_CURA.has(a.tipo))) {
    return false;
  }
  return !acoes.some((a) => acaoCuraTemAlvo(state, i, a));
}
// Habilidade ativada/Estádio ativável só de cura, idem.
export function efeitoSemAlvoCura(state, i, acoes, origem = null) {
  if (!acoes?.length ||
      !acoes.every((a) => ACOES_SO_CURA.has(a.tipo))) {
    return false;
  }
  return !acoes.some((a) => acaoCuraTemAlvo(state, i, a, origem));
}

export function findPokemon(p, uid) {
  const inst = (p.ativo && p.ativo.uid === uid)
    ? p.ativo : p.banco.find((b) => b.uid === uid) || null;
  return inst ? normalizarInst(inst) : null;
}
export function allPokemon(p) {
  // Guarda (v0.11): instância fora de jogo (pseudo da IA avaliando
  // carta da mão) não tem dono; donoDe retorna -1 e jogadores[-1] é
  // undefined — nunca quebrar a partida por isso.
  if (!p) return [];
  return [p.ativo, ...(p.banco || [])].filter(Boolean).map(normalizarInst);
}
// Instâncias criadas à mão (testes) podem não ter os campos novos.
function normalizarInst(inst) {
  inst.efeitos ??= [];
  inst.pilha ??= [];
  inst.condicoes ??= {};
  inst.energias ??= [];
  inst.venenoContadores ??= 1;
  inst.naoPodeAtacarAte ??= -1;
  inst.naoPodeRecuarAte ??= -1;
  inst.habilidadeUsadaContagem ??= -1;
  inst.curouContagem ??= -1;
  return inst;
}
function donoDe(state, inst) {
  return state.jogadores.findIndex((p) => allPokemon(p).includes(inst));
}

// Habilidades definidas da carta (efeitos.json), por índice.
export function habilidadesDef(state, id) {
  return effectDef(state, id)?.habilidades || [];
}
// Legendary Pyroduct: Pokémon Evolução em jogo não têm Habilidades.
export function habilidadesSuprimidas(state, inst) {
  const donoSup = donoDe(state, inst);
  if (donoSup >= 0 && state.jogadores[donoSup].banco.includes(inst) &&
      estagioDe(state, inst.id) === 'Stage2') {
    for (let d = 0; d < 2; d++) {
      for (const holder of state.jogadores[d].banco) {
        if (holder !== inst && habilidadesDef(state, holder.id)
            .some((h) => h.passiva === 'bancoEstagio2SemHabilidades')) return true;
      }
    }
  }
  for (let d = 0; d < 2; d++) {
    if (allPokemon(state.jogadores[d]).some((holder) =>
        holder !== inst && habilidadesDef(state, holder.id)
          .some((h) => h.passiva === 'perdeHabilidadeKOsi')) &&
        habilidadesDef(state, inst.id).some((h) =>
          (h.acoes || []).some((a) => a.nocauteiaSi))) return true;
  }
  // Initialization (Iron Thorns ex): Ativo com a passiva apaga as
  // Habilidades de quem tem Caixa de Regras, exceto o marcador citado.
  if (hasRuleBox(state, inst.id)) {
    for (let d = 0; d < 2; d++) {
      const ativo = state.jogadores[d].ativo;
      if (!ativo || ativo === inst) continue;
      const sup = habilidadesDef(state, ativo.id).find((h) =>
        /^ativoSemHabilidadesCaixaRegrasExcetoMarcador:/.test(h?.passiva || ''));
      if (sup && !temMarcador(state, inst,
          sup.passiva.split(':')[1])) return true;
    }
  }
  if (donoSup >= 0 && state.jogadores[donoSup].ativo === inst) {
    const holderOpp = state.jogadores[1 - donoSup].ativo;
    const sup = holderOpp && habilidadesDef(state, holderOpp.id)
      .find((h) => /^ativoOponenteSemHabilidadesExceto:/.test(h?.passiva || ''));
    if (sup) {
      const exceto = sup.passiva.split(':').slice(1).join(':');
      const nomes = (cardDef(state, inst.id)?.abilities || [])
        .map((a) => a.name);
      if (!nomes.includes(exceto)) return true;
    }
  }
  if (!state.estadio) return false;
  const eff = effectDef(state, state.estadio)?.treinador;
  if (eff?.passiva === 'evolucoesSemHabilidades' && isEvolution(state, inst.id)) return true;
  const m = /^semHabilidadesTipo:(.+)$/.exec(eff?.passiva || '');
  if (m && tiposDe(state, inst).includes(m[1])) return true;
  return false;
}
// Damp (Psyduck/Golduck promo): Pokémon em jogo perdem as
// Habilidades que exigem que eles sejam nocauteados. A supressão é
// por habilidade (não apaga as outras do mesmo Pokémon): vale p/
// as passivas de nocaute abaixo e p/ os sítios que leem a passiva
// direto (contraAoNocaute, premioMenosSeNomeEmJogo, Flygon).
const PASSIVAS_EXIGEM_NOCAUTE = [
  'contraAoNocauteAtivo', 'semPremioSeNocauteadoPorEx',
  'buscarAoNocauteDanoAtaque', 'moedaNocauteiaAtacanteAoNocaute',
  'voltaParaMaoAoNocaute', 'cordaFoton', 'premioMenosSeNomeEmJogo',
];
export function dampEmJogo(state) {
  for (let d = 0; d < 2; d++) {
    if (allPokemon(state.jogadores[d]).some((holder) =>
        habilidadesDef(state, holder.id)
          .some((h) => h.passiva === 'perdeHabilidadesQueExigemNocaute'))) {
      return true;
    }
  }
  return false;
}
export function temPassiva(state, inst, chave) {
  if (habilidadesSuprimidas(state, inst)) return false;
  if (PASSIVAS_EXIGEM_NOCAUTE.some((p) => chave.startsWith(p)) &&
      dampEmJogo(state)) return false;
  return habilidadesDef(state, inst.id).some((h) => h.passiva === chave);
}
function algumComPassiva(state, i, chave) {
  return allPokemon(state.jogadores[i]).filter((inst) => temPassiva(state, inst, chave));
}

// Custo de recuo com modificadores (habilidades dos dois lados).
export function retreatCost(state, inst) {
  const dono = donoDe(state, inst);
  if (isFossil(state, inst.id)) return Infinity; // fóssil não recua
  let custo = cardDef(state, inst.id)?.retreat ?? 0;
  if (temPassiva(state, inst, 'semRecuoSi')) custo = 0;
  if (dono >= 0 && state.jogadores[dono].ativo === inst) {
    for (const holder of state.jogadores[dono].banco) {
      const menos = habilidadesDef(state, holder.id)
        .find((h) => /^recuoAtivoMenosSeBanco\d+$/.test(h?.passiva || ''));
      if (menos && !habilidadesSuprimidas(state, holder)) {
        custo = Math.max(0, custo - Number(menos.passiva.slice(20)));
      }
    }
  }
  if (dono >= 0) {
    for (const holder of allPokemon(state.jogadores[dono])) {
      const semRecuoTipo = habilidadesDef(state, holder.id)
        .find((h) => /^semRecuoSeEnergiaTipo:/.test(h?.passiva || ''));
      if (semRecuoTipo && !habilidadesSuprimidas(state, holder) &&
          inst.energias.some((e) =>
            e.tipo === semRecuoTipo.passiva.split(':')[1])) custo = 0;
    }
  }
  if (dono >= 0 && state.jogadores[dono].ativo === inst) {
    for (let d = 0; d < 2; d++) {
      const ativo = state.jogadores[d].ativo;
      if (ativo && ferramentasDe(ativo).some((fid) =>
          effectDef(state, fid)?.ferramenta?.recuoAtivosMais)) custo += 1;
    }
  }
  if ((inst.efeitos || []).some((e) => e.tipo === 'recuoMais' &&
      e.expiraContagem >= state.contagemTurnos)) custo += 1;
  if (dono >= 0 && state.jogadores[dono].ativo === inst &&
      isEvolution(state, inst.id) &&
      algumComPassiva(state, 1 - dono, 'recuoEvolucaoOponenteMais1').length) {
    custo += 1;
  }
  for (const fid of ferramentasDe(inst)) {
    const ferr = effectDef(state, fid)?.ferramenta;
    if (ferr?.recuoZeroSeHpMax && remainingHp(state, inst) <= ferr.recuoZeroSeHpMax) {
      custo = 0;
    }
  }
  if (temPassiva(state, inst, 'semRecuoSemEnergia') && inst.energias.length === 0) custo = 0;
  if (temPassiva(state, inst, 'semRecuoSeExOponente') && dono >= 0 &&
      allPokemon(state.jogadores[1 - dono]).some((x) => isEx(state, x.id))) custo = 0;
  if (dono >= 0 && isBasicPokemon(state, inst.id) &&
      algumComPassiva(state, dono, 'semRecuoBasicos').length) custo = 0;
  // Binding Flame: Ativo do oponente do dono da habilidade custa +1.
  if (dono >= 0 && state.jogadores[dono].ativo === inst &&
      algumComPassiva(state, 1 - dono, 'recuoOponenteMais1').length) custo += 1;
  if (inst.energias.some((e) => {
    const eff = effectDef(state, e.id)?.energia;
    return eff?.recuoZero && tiposDe(state, inst).includes(eff.tipo);
  })) custo = 0;
  for (const fid of ferramentasDe(inst)) {
    const ferr = effectDef(state, fid)?.ferramenta;
    if (ferr?.marcadorPokemon &&
        !temMarcador(state, inst, ferr.marcadorPokemon)) continue;
    if (ferr?.recuoZero) custo = 0;
    if (ferr?.recuoMenos) custo = Math.max(0, custo - ferr.recuoMenos);
  }
  const estRecuo = state.estadio &&
    effectDef(state, state.estadio)?.treinador?.semRecuoNome;
  if (estRecuo && (cardDef(state, inst.id)?.name || '').includes(estRecuo)) {
    custo = 0;
  }
  // Paradise Resort (promo): recuo de cada Psyduck custa {C} a menos.
  const estRecuoMenos = state.estadio &&
    effectDef(state, state.estadio)?.treinador?.recuoMenosNome;
  if (estRecuoMenos &&
      cardDef(state, inst.id)?.name === estRecuoMenos.nome) {
    custo = Math.max(0, custo - (estRecuoMenos.n || 1));
  }
  if (dono >= 0 && state.jogadores[dono].ativo === inst) {
    for (const holder of state.jogadores[dono].banco) {
      const menos = habilidadesDef(state, holder.id)
        .find((h) => /^recuoAtivoMenosBanco\d+$/.test(h?.passiva || ''));
      if (menos && !habilidadesSuprimidas(state, holder)) {
        custo = Math.max(0, custo - Number(menos.passiva.slice(20)));
        break;
      }
    }
  }
  return custo;
}

function verificarEstadioBaixar(state, dono, inst) {
  const est = state.estadio && effectDef(state, state.estadio)?.treinador;
  if (!est?.contadoresAoBaixarBasicoNaoTipo) return;
  const { n, tipo } = est.contadoresAoBaixarBasicoNaoTipo;
  if (isBasicPokemon(state, inst.id) && !tiposDe(state, inst).includes(tipo)) {
    inst.dano += n * 10;
    log(state, 'logContadoresEstadio', { jogador: dono, carta: inst.id, n });
  }
}
export function playBasic(state, i, maoIndex, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const id = p.mao[maoIndex];
  if (!isBasicPokemon(state, id)) return fail('naoBasico');
  const bloqueiaHab = state.jogadores[1 - i].ativo &&
    temPassiva(state, state.jogadores[1 - i].ativo,
      'ativoBloqueiaHabilidadeMaoExcetoNome:Team Rocket\'s');
  if (bloqueiaHab && (cardDef(state, id)?.abilities || []).length &&
      !(cardDef(state, id)?.name || '').includes("Team Rocket's")) {
    return fail('condicaoUso');
  }
  if (p.banco.length >= limiteBanco(state, i)) return fail('bancoCheio');
  p.mao.splice(maoIndex, 1);
  const inst = makePokemon(state, id);
  p.banco.push(inst);
  verificarEstadioBaixar(state, i, inst);
  log(state, 'logBaixou', { jogador: i, carta: id });
  return gatilhoAoJogar(state, i, inst, 'aoJogarBanco', choices);
}

export function evolve(state, i, maoIndex, alvoUid, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const id = p.mao[maoIndex];
  const def = cardDef(state, id);
  const alvo = findPokemon(p, alvoUid);
  if (!def || def.category !== 'Pokemon' || !alvo) return fail('evolucaoInvalida');
  const alvoDef = cardDef(state, alvo.id);
  const rainbowEvo = temPassiva(state, alvo, 'evoluiParaExDeEevee') &&
    def.evolveFrom === 'Eevee' && isEx(state, id);
  if (!def.evolveFrom || (!rainbowEvo && def.evolveFrom !== alvoDef.name)) {
    return fail('evolucaoInvalida');
  }
  if (habilidadesDef(state, id).some((h) => h.passiva === 'soEntraPorHabilidade')) {
    return fail('evolucaoInvalida');
  }
  if (!canEvolveOnto(state, i, id, alvo)) return fail('evolucaoCedo');
  if ((p.efeitosJogador || []).some((e) => e.tipo === 'naoEvolui' &&
      e.expiraContagem >= state.contagemTurnos)) return fail('condicaoUso');
  const bloqueiaHab = state.jogadores[1 - i].ativo &&
    temPassiva(state, state.jogadores[1 - i].ativo,
      "ativoBloqueiaHabilidadeMaoExcetoNome:Team Rocket's");
  if (bloqueiaHab && (def.abilities || []).length &&
      !def.name.includes("Team Rocket's")) return fail('condicaoUso');
  p.mao.splice(maoIndex, 1);
  return aplicarEvolucao(state, i, alvo, id, choices);
}

// Evolução em si (carta já fora da mão/deck): pilha, dano mantido,
// condições especiais saem (exceto Confuso com Dizzying Valley),
// Energias especiais recalculam, gatilhos "ao evoluir" disparam.
// Usada pela evolução normal e pelo Doce Raro (v0.14.5).
function aplicarEvolucao(state, i, alvo, id, choices = {}) {
  alvo.pilha.push(alvo.id);
  alvo.id = id;
  alvo.evoluiuTurno = state.turno;
  const confusoEstadio = alvo.condicoes.confuso && state.estadio &&
    effectDef(state, state.estadio)?.treinador?.passiva === 'confusoNaoRecuperaEvoluir';
  alvo.condicoes = confusoEstadio ? { confuso: true } : {};
  alvo.venenoContadores = 1;
  for (const e of alvo.energias) {
    const effQ = effectDef(state, e.id)?.energia;
    if (effQ?.quantidadeSeEvolucao) e.quantidade = effQ.quantidadeSeEvolucao;
    if (effQ?.quantidadeSeEstagio2 && estagioDe(state, alvo.id) === 'Stage2') {
      e.quantidade = effQ.quantidadeSeEstagio2;
      if (effQ.tiposFlexiveisSeEstagio2) {
        e.tiposFlexiveis = effQ.tiposFlexiveisSeEstagio2;
      }
    }
    if (effQ?.tiposFlexiveisSeBasico && !isBasicPokemon(state, alvo.id)) {
      delete e.tiposFlexiveis;
    }
  }
  log(state, 'logEvoluiu', { jogador: i, carta: id });
  for (const holder of allPokemon(state.jogadores[1 - i])) {
    const contra = habilidadesDef(state, holder.id)
      .find((h) => /^aoEvoluirOponenteContadores\d+$/.test(h?.passiva || ''));
    if (contra && !habilidadesSuprimidas(state, holder)) {
      alvo.dano += Number(contra.passiva.slice(25)) * 10;
      break;
    }
  }
  const rEvo = gatilhoAoJogar(state, i, alvo, 'aoEvoluir', choices);
  verificarLimiteBanco(state, [i, 1 - i]);
  return rEvo;
}

// Habilidade "quando mover do Banco para o Ativo" no próprio turno.
function gatilhoAoMoverAtivo(state, i, inst) {
  if (!inst) return;
  if (state.jogadores[i].ativo !== inst) inst.naoPodeUsarAteSairAtivo = null;
  inst.moveuParaAtivoContagem = state.contagemTurnos;
  if (state.jogadorAtual !== i || state.fase !== 'jogando') return;
  const holder = state.jogadores[1 - i].ativo;
  if (holder && temPassiva(state, holder, 'confundeNovoAtivoOponente')) {
    aplicarCondicao(state, i, inst, 'confuso', 1 - i);
  }
  if (habilidadesSuprimidas(state, inst)) return;
  const habIndex = habilidadesDef(state, inst.id)
    .findIndex((h) => h.tipo === 'aoMoverAtivo');
  if (habIndex < 0) return;
  if (inst.habilidadeUsadaContagem === state.contagemTurnos) return;
  if (state.jogadores[i].ia) {
    usarHabilidadeInterna(state, i, inst, habIndex, {});
  } else if (!state.pendente) {
    state.pendente = { tipo: 'gatilhoHabilidade', jogador: i,
      uid: inst.uid, habIndex, carta: inst.id, opcoes: ['usar', 'pular'] };
  } else {
    state.filaPendentes.push({ tipo: 'gatilhoHabilidade', jogador: i,
      uid: inst.uid, habIndex, carta: inst.id, opcoes: ['usar', 'pular'] });
  }
}

// Habilidade "quando mover do Ativo para o Banco" no próprio turno.
function gatilhoAoMoverBanco(state, i, inst) {
  if (!inst) return;
  inst.naoPodeUsarAteSairAtivo = null;
  for (const holder of allPokemon(state.jogadores[1 - i])) {
    const contra = habilidadesDef(state, holder.id)
      .find((h) => /^contadoresAoAtivoOponenteMoverBanco\d+$/.test(h?.passiva || ''));
    if (contra && !habilidadesSuprimidas(state, holder) &&
        state.jogadorAtual === i) {
      inst.dano += Number(contra.passiva.slice(33)) * 10;
      break;
    }
  }
  if (algumComPassiva(state, 1 - i, 'novoAtivoOponenteQueimadoAoMoverBanco').length &&
      state.jogadores[i].ativo && state.jogadorAtual === i) {
    aplicarCondicao(state, i, state.jogadores[i].ativo, 'queimado', 1 - i);
  }
  if (state.jogadorAtual !== i || state.fase !== 'jogando') return;
  if (habilidadesSuprimidas(state, inst)) return;
  const habIndex = habilidadesDef(state, inst.id)
    .findIndex((h) => h.tipo === 'aoMoverBanco');
  if (habIndex < 0) return;
  if (inst.habilidadeUsadaContagem === state.contagemTurnos) return;
  if (state.jogadores[i].ia) {
    usarHabilidadeInterna(state, i, inst, habIndex, {});
  } else if (!state.pendente) {
    state.pendente = { tipo: 'gatilhoHabilidade', jogador: i,
      uid: inst.uid, habIndex, carta: inst.id, opcoes: ['usar', 'pular'] };
  } else {
    state.filaPendentes.push({ tipo: 'gatilhoHabilidade', jogador: i,
      uid: inst.uid, habIndex, carta: inst.id, opcoes: ['usar', 'pular'] });
  }
}

// Habilidade opcional "quando jogar/evoluir": humano decide (pendente),
// IA usa se for útil (sempre, nestas coleções é benefício).
function gatilhoAoJogar(state, i, inst, tipo, choices) {
  const idx = habilidadesDef(state, inst.id).findIndex((h) => h.tipo === tipo);
  if (idx < 0 || habilidadesSuprimidas(state, inst)) return ok();
  // Jewel Seeker: só pergunta/usa se a condição de marcador valer.
  const condGatilho = /^marcadorEmJogo:(.+)$/
    .exec(habilidadesDef(state, inst.id)[idx].condicaoUso || '');
  if (condGatilho && !algumMarcadorEmJogo(state, i, condGatilho[1])) {
    return ok();
  }
  if (state.jogadores[i].ia || choices.usarHabilidade) {
    return usarHabilidadeInterna(state, i, inst, idx, choices);
  }
  state.pendente = {
    tipo: 'gatilhoHabilidade', jogador: i, uid: inst.uid, habIndex: idx,
    carta: inst.id, opcoes: ['usar', 'pular'],
  };
  return ok();
}

export function attachEnergy(state, i, maoIndex, alvoUid, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const id = p.mao[maoIndex];
  if (!isBasicEnergyId(id) && cardDef(state, id)?.category !== 'Energy') return fail('naoEnergia');
  if (p.energiaAnexada) return fail('energiaJaAnexada');
  const alvo = findPokemon(p, alvoUid);
  if (!alvo) return fail('alvoInvalido');
  if ((alvo.efeitos || []).some((e) => e.tipo === 'semAnexarEnergiaMao' &&
      e.expiraContagem >= state.contagemTurnos)) return fail('condicaoUso');
  const effEnergia = effectDef(state, id)?.energia;
  if (effEnergia?.somenteNomeContem &&
      !(cardDef(state, alvo.id)?.name || '').includes(effEnergia.somenteNomeContem)) {
    return fail('condicaoUso');
  }
  return comEscolhas(state, () => {
    p.mao.splice(maoIndex, 1);
    anexarEnergia(state, i, alvo, id);
    p.energiaAnexada = true;
    log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
    const holderCurar = p.ativo && habilidadesDef(state, p.ativo.id)
      .find((h) => /^curarAoAnexarEnergiaMao\d+$/.test(h?.passiva || ''));
    if (holderCurar && !habilidadesSuprimidas(state, p.ativo)) {
      curar(state, i, p.ativo === alvo ? alvo : alvo,
        Number(holderCurar.passiva.slice(23)));
    }
    for (const holder of allPokemon(state.jogadores[1 - i])) {
      const contra = habilidadesDef(state, holder.id)
        .find((h) => /^contadoresAoOponenteAnexarEnergiaMao\d+$/.test(h?.passiva || ''));
      if (contra && !habilidadesSuprimidas(state, holder)) {
        alvo.dano += Number(contra.passiva.slice(35)) * 10;
        const fimContra = afterAction(state, i, {});
        if (state.fase === 'fim' || state.pendente) return fimContra;
        break;
      }
    }
    const contadoresAnexar = (alvo.efeitos || []).find((e) =>
      e.tipo === 'contadoresAoAnexarEnergia' &&
      e.expiraContagem >= state.contagemTurnos);
    if (contadoresAnexar) {
      aplicarDano(state, {
        atacante: alvo, atacanteDono: 1 - i, defensor: alvo, defensorDono: i,
        dano: contadoresAnexar.n * 10, contadores: true,
        ctx: { danoBase: 0, danoExtra: 0, escolhaIdx: 0, choices },
      });
      const fim = afterAction(state, i, {});
      if (state.fase === 'fim' || state.pendente) return fim;
    }
    const passivaAnexar = habilidadesDef(state, alvo.id)
      .find((h) => /^aoAnexarNomeEnergiaTrocarBanco:/.test(h?.passiva || ''));
    if (passivaAnexar && !habilidadesSuprimidas(state, alvo) &&
        cardDef(state, id)?.name ===
          passivaAnexar.passiva.split(':').slice(1).join(':')) {
      const ctxTroca = { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0, choices };
      const rTroca = runActions(state, i, alvo,
        [{ tipo: 'trocarBancoOponente' }], choices, ctxTroca);
      if (!rTroca.ok) return rTroca;
      const fimTroca = afterAction(state, i, ctxTroca);
      if (state.fase === 'fim' || state.pendente) return fimTroca;
    }
    const eff = effectDef(state, id)?.energia;
    if (eff?.aoAnexarMao && (eff.aoAnexarSemRestricaoTipo ||
        tiposDe(state, alvo).includes(eff.tipo))) {
      const ctx = { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0, choices };
      const r = runActions(state, i, alvo, eff.aoAnexarMao.acoes,
        choices, ctx);
      if (!r.ok) return r;
      const fimAnexar = afterAction(state, i, ctx);
      if (state.fase === 'fim' || state.pendente) return fimAnexar;
    }
    // Daydream (Hypno): anexou Energia da mão ao Defensor no turno
    // seguinte ao ataque -> o turno termina na hora.
    const daydream = (alvo.efeitos || []).find((e) =>
      e.tipo === 'anexarEnergiaMaoTerminaTurno' &&
      e.expiraContagem === state.contagemTurnos);
    if (daydream) {
      alvo.efeitos = alvo.efeitos.filter((e) => e !== daydream);
      log(state, 'logTurnoTerminouEfeito', { jogador: i });
      return finishTurn(state, i);
    }
    return ok();
  });
}
function anexarEnergia(state, i, alvo, id) {
  const effQ = effectDef(state, id)?.energia;
  const ehEstagio2 = estagioDe(state, alvo.id) === 'Stage2';
  const ehBasico = isBasicPokemon(state, alvo.id);
  const quantidade = effQ?.quantidadeSeEstagio2 && ehEstagio2
    ? effQ.quantidadeSeEstagio2
    : effQ?.quantidadeSeEvolucao && isEvolution(state, alvo.id)
      ? effQ.quantidadeSeEvolucao : (effQ?.quantidade || 1);
  const flex = effQ?.tiposFlexiveisSeEstagio2 && ehEstagio2
    ? effQ.tiposFlexiveisSeEstagio2
    : effQ?.tiposFlexiveisSeBasico && ehBasico
      ? effQ.tiposFlexiveisSeBasico : effQ?.tiposFlexiveis;
  alvo.energias.push({ id, tipo: energyTypeOf(state, id), quantidade,
    ...(flex ? { tiposFlexiveis: flex } : {}) });
  // Bubbly Water Energy: Pokémon de Água se recupera de condições.
  const eff = effectDef(state, id)?.energia;
  if (eff?.imuneCondicoes && tiposDe(state, alvo).includes(eff.tipo)) {
    alvo.condicoes = {};
    alvo.venenoContadores = 1;
  }
  if (state.estadio &&
      effectDef(state, state.estadio)?.treinador?.passiva === 'energiaImuneCondicoes') {
    alvo.condicoes = {};
    alvo.venenoContadores = 1;
  }
}

export function energyTypeOf(state, id) {
  if (isBasicEnergyId(id)) return BASIC_ENERGY[id];
  const eff = effectDef(state, id)?.energia;
  if (eff?.tipo) return eff.tipo;
  const def = cardDef(state, id);
  return canonicalEnergyType(def?.energyType) || (def?.types || [])[0] || 'Colorless';
}

// Custo pode ser pago com as Energias anexadas? (Incolor = qualquer uma.)
export function canPayCost(energias, custo) {
  // Cada unidade: lista de tipos que ela pode pagar (Energia flexível).
  const pool = energias.flatMap((e) =>
    Array(e.quantidade || 1).fill(e.tiposFlexiveis || [e.tipo]));
  const especificos = custo.filter((c) => c !== 'Colorless');
  for (const c of especificos) {
    // Prefere unidade exata; depois flexível que inclua o tipo.
    let idx = pool.findIndex((op) => op.length === 1 && op[0] === c);
    if (idx < 0) idx = pool.findIndex((op) => op.includes(c));
    if (idx < 0) return false;
    pool.splice(idx, 1);
  }
  return pool.length >= custo.length - especificos.length;
}

export function canPayCostInst(state, inst, custo) {
  const dono = donoDe(state, inst);
  let energias = inst.energias.map((e) => {
    const eff = effectDef(state, e.id)?.energia;
    if (eff?.tiposFlexiveisSeSemOutraEspecial &&
        inst.energias.some((x) => x !== e && !isBasicEnergyId(x.id))) {
      return { ...e, tiposFlexiveis: ['Colorless'] };
    }
    return e;
  });
  if (dono >= 0) {
    const dobro = allPokemon(state.jogadores[dono])
      .flatMap((x) => habilidadesDef(state, x.id))
      .find((h) => /^energiaBasicaTipoValeDobro:/.test(h?.passiva || ''));
    if (dobro) {
      const tipo = dobro.passiva.split(':')[1];
      energias = energias.map((e) => isBasicEnergyId(e.id) &&
        e.tipo === tipo ? { ...e, quantidade: (e.quantidade || 1) * 2 } : e);
    }
  }
  return canPayCost(energias, custo);
}
export function attackCost(state, inst, ataqueIndex) {
  const atk = ataqueDef(state, inst, ataqueIndex);
  if (!atk) return null;
  let custo = (atk.cost || []).map((c) => canonicalEnergyType(c) || 'Colorless');
  // Incarnate Solidarity: com os 4 em jogo, ignora Incolores do custo.
  if (temPassiva(state, inst, 'ignorarIncolorIncarnate')) {
    const dono = donoDe(state, inst);
    // Fora de jogo (dono -1, pseudo da IA): os 4 não estão em jogo,
    // custo normal. Era o bug que quebrava a IA com Thundurus/Landorus.
    const nomes = dono >= 0
      ? allPokemon(state.jogadores[dono]).map((x) => cardDef(state, x.id)?.name)
      : [];
    if (['Tornadus', 'Thundurus', 'Landorus', 'Enamorus'].every((n) => nomes.includes(n))) {
      custo = custo.filter((c) => c !== 'Colorless');
    }
  }
  if (temPassiva(state, inst, 'custoZeroSeMaoIgual')) {
    const dono = donoDe(state, inst);
    if (dono >= 0 && state.jogadores[dono].mao.length ===
        state.jogadores[1 - dono].mao.length) return [];
  }
  for (const fid of ferramentasDe(inst)) {
    const ferr = effectDef(state, fid)?.ferramenta;
    if (ferr?.custoMenosSeMaisPremios) {
      const dono = donoDe(state, inst);
      if (dono >= 0 && state.jogadores[dono].premios.length >
          state.jogadores[1 - dono].premios.length) {
        let remover = ferr.custoMenosSeMaisPremios;
        custo = custo.filter((c) => {
          if (remover > 0 && c === 'Colorless') { remover--; return false; }
          return true;
        });
      }
    }
    if (ferr?.custoMenos && (!ferr.nomePokemon ||
        (cardDef(state, inst.id)?.name || '').includes(ferr.nomePokemon)) &&
        (!ferr.marcadorPokemon ||
          temMarcador(state, inst, ferr.marcadorPokemon))) {
      // Sparkling Crystal: 1 a menos de qualquer tipo (Incolor primeiro).
      let remover = ferr.custoMenos;
      custo = custo.filter((c) => {
        if (remover > 0 && c === 'Colorless') { remover--; return false; }
        return true;
      });
      while (remover > 0 && ferr.custoMenosQualquerTipo && custo.length) {
        custo = custo.slice(0, -1); remover--;
      }
    }
  }
  const custoDescarte = habilidadesDef(state, inst.id)
    .find((h) => /^custoMenosPorCartaDescarte:/.test(h?.passiva || ''));
  if (temPassiva(state, inst, 'custoMenosPorBancoOponente')) {
    const donoTmp = donoDe(state, inst);
    if (donoTmp >= 0) {
      let remover = state.jogadores[1 - donoTmp].banco.length;
      custo = custo.filter((c) => {
        if (remover > 0 && c === 'Colorless') { remover--; return false; }
        return true;
      });
    }
  }
  if (custoDescarte && !habilidadesSuprimidas(state, inst)) {
    const dono = donoDe(state, inst);
    const nome = custoDescarte.passiva.split(':').slice(1).join(':');
    let remover = dono >= 0 ? state.jogadores[dono].descarte
      .filter((id) => cardDef(state, id)?.name === nome).length : 0;
    custo = custo.filter((c) => {
      if (remover > 0 && c === 'Colorless') { remover--; return false; }
      return true;
    });
  }
  {
    const dono = donoDe(state, inst);
    if (dono >= 0 && isBasicPokemon(state, inst.id) &&
        state.jogadores[1 - dono].ativo &&
        temPassiva(state, state.jogadores[1 - dono].ativo,
          'ativoCustoBasicoOponenteMais1')) custo = [...custo, 'Colorless'];
  }
  const custoPremio = habilidadesDef(state, inst.id)
    .find((h) => /^custoMenosAtaquePorPremioTomado:/.test(h?.passiva || ''));
  if (custoPremio && !habilidadesSuprimidas(state, inst) &&
      atk.name === custoPremio.passiva.split(':').slice(1).join(':')) {
    const dono = donoDe(state, inst);
    let remover = dono >= 0 ? premiosTomadosDe(state, 1 - dono) : 0;
    custo = custo.filter((c) => {
      if (remover > 0 && c === 'Colorless') { remover--; return false; }
      return true;
    });
  }
  if ((temPassiva(state, inst, 'custoZeroSeCondicaoEspecial') ||
      (acoesAtaque(state, inst, ataqueIndex) || [])
        .some((a) => a.tipo === 'custoZeroSeCondicaoEspecial')) &&
      Object.keys(inst.condicoes || {}).length) return [];
  if ((inst.efeitos || []).some((e) => e.tipo === 'custoAtaqueMais' &&
      e.expiraContagem >= state.contagemTurnos)) custo = [...custo, 'Colorless'];
  // Glistening Bubbles: custo alternativo se tiver o marcador em jogo.
  const custoAlt = habilidadesDef(state, inst.id)
    .find((h) => /^custoAlternativoSeMarcador:/.test(h?.passiva || ''));
  if (custoAlt && !habilidadesSuprimidas(state, inst)) {
    const [, marcadorAlt, tipoAlt, ...nomeAlt] = custoAlt.passiva.split(':');
    const donoAlt = donoDe(state, inst);
    if (donoAlt >= 0 && atk.name === nomeAlt.join(':') &&
        algumMarcadorEmJogo(state, donoAlt, marcadorAlt)) {
      custo = [tipoAlt];
    }
  }
  // Nighttime Mine: ataques de quem tem o marcador custam {C} a mais.
  const estCusto = state.estadio &&
    effectDef(state, state.estadio)?.treinador?.custoMaisMarcador;
  if (estCusto && temMarcador(state, inst, estCusto.marcador)) {
    custo = [...custo, ...Array(estCusto.n || 1).fill('Colorless')];
  }
  const custoDescarteOpp = habilidadesDef(state, inst.id)
    .find((h) => /^custoAlternativoSeDescarteOponenteNomeContem:/.test(h?.passiva || ''));
  if (custoDescarteOpp && !habilidadesSuprimidas(state, inst)) {
    const partes = custoDescarteOpp.passiva.split(':');
    const tipoAlt = partes.pop();
    const trecho = partes.pop();
    const nomeAtaque = partes.slice(1).join(':');
    const donoAlt = donoDe(state, inst);
    if (donoAlt >= 0 && atk.name === nomeAtaque &&
        state.jogadores[1 - donoAlt].descarte.some((id) =>
          (cardDef(state, id)?.name || '').includes(trecho))) {
      custo = [tipoAlt];
    }
  }
  const custoDanoTipo = effectDef(state, inst.id)?.custoSeDano;
  if (custoDanoTipo && inst.dano > 0) return [custoDanoTipo];
  const ignora = habilidadesDef(state, inst.id)
    .find((h) => /^ignorarIncolorMaoOponente\d+$/.test(h?.passiva || ''));
  if (ignora && !habilidadesSuprimidas(state, inst)) {
    const dono = donoDe(state, inst);
    if (dono >= 0 && state.jogadores[1 - dono].mao.length ===
        Number(ignora.passiva.slice(24))) {
      custo = custo.filter((c) => c !== 'Colorless');
    }
  }
  return custo;
}
// Ataque da carta ou concedido pela Ferramenta (índice -1: Mega Rayquaza Cap).
export function ataqueDef(state, inst, ataqueIndex) {
  if (ataqueIndex === -1) {
    const fid = ferramentasDe(inst).find((f) =>
      effectDef(state, f)?.ferramenta?.ataque);
    if (!fid) return null;
    const nome = effectDef(state, fid)?.ferramenta?.nomePokemon;
    if (nome && !(cardDef(state, inst.id)?.name || '').includes(nome)) return null;
    return cardDef(state, fid)?.attacks?.[0] || null;
  }
  const proprios = cardDef(state, inst.id)?.attacks || [];
  if (ataqueIndex < proprios.length) return proprios[ataqueIndex] || null;
  if (temPassiva(state, inst, 'usaAtaquesEvolucoesAnteriores')) {
    let resto = ataqueIndex - proprios.length;
    for (const pid of [...(inst.pilha || [])].reverse()) {
      const atks = cardDef(state, pid)?.attacks || [];
      if (resto < atks.length) return atks[resto];
      resto -= atks.length;
    }
  }
  if (temPassiva(state, inst, 'usaAtaquesBanco')) {
    const dono = donoDe(state, inst);
    if (dono >= 0) {
      let resto = ataqueIndex - proprios.length;
      for (const banco of state.jogadores[dono].banco) {
        const atks = cardDef(state, banco.id)?.attacks || [];
        if (resto < atks.length) return atks[resto];
        resto -= atks.length;
      }
    }
  }
  return null;
}
export function ataquesDisponiveis(state, inst) {
  const lista = (cardDef(state, inst.id)?.attacks || [])
    .map((atk, atkIdx) => ({ atk, atkIdx, cartaId: inst.id, indiceCarta: atkIdx }));
  if (temPassiva(state, inst, 'usaAtaquesEvolucoesAnteriores')) {
    let idx = lista.length;
    for (const pid of [...(inst.pilha || [])].reverse()) {
      for (let k = 0; k < (cardDef(state, pid)?.attacks || []).length; k++) {
        lista.push({ atk: cardDef(state, pid).attacks[k],
          atkIdx: idx++, cartaId: pid, indiceCarta: k });
      }
    }
  }
  if (temPassiva(state, inst, 'usaAtaquesBanco')) {
    const dono = donoDe(state, inst);
    if (dono >= 0) {
      let idx = lista.length;
      for (const banco of state.jogadores[dono].banco) {
        for (let k = 0; k < (cardDef(state, banco.id)?.attacks || []).length; k++) {
          lista.push({ atk: cardDef(state, banco.id).attacks[k],
            atkIdx: idx++, cartaId: banco.id, indiceCarta: k });
        }
      }
    }
  }
  return lista;
}
function acoesAtaque(state, inst, ataqueIndex) {
  if (ataqueIndex === -1) {
    const fid = ferramentasDe(inst).find((f) =>
      effectDef(state, f)?.ferramenta?.ataque);
    return fid ? effectDef(state, fid).ferramenta.ataque.acoes || [] : [];
  }
  const proprios = cardDef(state, inst.id)?.attacks || [];
  if (ataqueIndex < proprios.length) {
    return effectDef(state, inst.id)?.ataques?.[String(ataqueIndex)]?.acoes || null;
  }
  if (temPassiva(state, inst, 'usaAtaquesEvolucoesAnteriores')) {
    let resto = ataqueIndex - proprios.length;
    for (const pid of [...(inst.pilha || [])].reverse()) {
      const atks = cardDef(state, pid)?.attacks || [];
      if (resto < atks.length) {
        return effectDef(state, pid)?.ataques?.[String(resto)]?.acoes || null;
      }
      resto -= atks.length;
    }
  }
  if (temPassiva(state, inst, 'usaAtaquesBanco')) {
    const dono = donoDe(state, inst);
    if (dono >= 0) {
      let resto = ataqueIndex - proprios.length;
      for (const banco of state.jogadores[dono].banco) {
        const atks = cardDef(state, banco.id)?.attacks || [];
        if (resto < atks.length) {
          return effectDef(state, banco.id)?.ataques?.[String(resto)]?.acoes || null;
        }
        resto -= atks.length;
      }
    }
  }
  return null;
}

// Ataque/Treinador suportado? Sem texto de efeito = só dano, suportado.
// Com texto e sem definição estruturada = efeito não suportado (marcado
// com aviso), mas o ataque NÃO fica totalmente bloqueado (v0.4.2):
// libera a parte possível — o dano base — sem inventar o efeito.
export function attackSupported(state, inst, ataqueIndex) {
  const atk = ataqueDef(state, inst, ataqueIndex);
  if (!atk) return false;
  if (!atk.effect) return true;
  return Boolean(acoesAtaque(state, inst, ataqueIndex));
}
export function attackPartialInfo(state, inst, ataqueIndex) {
  if (attackSupported(state, inst, ataqueIndex)) return null;
  const atk = ataqueDef(state, inst, ataqueIndex);
  const dano = String(atk?.damage ?? '');
  const m = dano.match(/^(\d+)(\+)?$/);
  return { danoBase: m ? parseInt(m[1], 10) : 0, semDano: !m };
}
export function trainerSupported(state, id) {
  const def = cardDef(state, id);
  if (!def) return false;
  if (isFossil(state, id)) return true;
  if (state.cards[id]?.category !== 'Trainer') return false;
  const eff = effectDef(state, id);
  return Boolean(eff?.treinador || eff?.ferramenta);
}

// ---------- Dano, cura, condições ----------
// Hide 'n' Sneak: previne efeitos (não dano) de ataques/habilidades do
// oponente feitos a este Pokémon.
function previneEfeitos(state, inst) {
  // Sparkling Scales: sem dano nem efeitos de ataque de Tera oponente
  // (o atacante atual é marcado em executarAtaque).
  const atacanteAtual = state._atacanteAtual;
  if (atacanteAtual && atacanteAtual !== inst &&
      donoDe(state, atacanteAtual) >= 0 &&
      donoDe(state, atacanteAtual) !== donoDe(state, inst)) {
    const prevMarc = habilidadesDef(state, inst.id)
      .find((h) => /^previneDanoEfeitosDeMarcador:/.test(h?.passiva || ''));
    if (prevMarc && !habilidadesSuprimidas(state, inst) &&
        temMarcador(state, atacanteAtual, prevMarc.passiva.split(':')[1])) {
      return true;
    }
  }
  if (state._previneApoiadorPara !== undefined &&
      donoDe(state, inst) === state._previneApoiadorPara) return true;
  if (temPassiva(state, inst, 'previneEfeitos')) return true;
  if (atacanteAtual && atacanteAtual !== inst &&
      donoDe(state, atacanteAtual) >= 0 &&
      donoDe(state, atacanteAtual) !== donoDe(state, inst) &&
      temPassiva(state, inst, 'previneDanoEfeitosDeComEnergiaEspecial') &&
      atacanteAtual.energias.some((e) => !isBasicEnergyId(e.id))) {
    return true;
  }
  const donoPrev = donoDe(state, inst);
  if (donoPrev >= 0 && isBasicPokemon(state, inst.id)) {
    for (const holder of allPokemon(state.jogadores[donoPrev])) {
      const prev = habilidadesDef(state, holder.id)
        .find((h) => /^previneEfeitosBasicoNome:/.test(h?.passiva || ''));
      if (prev && !habilidadesSuprimidas(state, holder) &&
          (cardDef(state, inst.id)?.name || '')
            .includes(prev.passiva.split(':').slice(1).join(':'))) return true;
    }
  }
  const dono = donoDe(state, inst);
  if (dono >= 0 && state.jogadores[dono].banco.includes(inst) &&
      temPassiva(state, inst, 'previneDanoEfeitosBanco')) return true;
  if (dono >= 0 && state.jogadores[dono].banco.includes(inst) &&
      algumComPassiva(state, dono, 'previneDanoEfeitosBancoSeus').length) {
    return true;
  }
  return inst.energias.some((e) => {
    const eff = effectDef(state, e.id)?.energia;
    return eff?.previneEfeitos &&
      (eff.semRestricaoTipo || tiposDe(state, inst).includes(eff.tipo));
  });
}
function aplicarCondicao(state, donoAlvo, alvo, condicao, origemDono, contadoresVeneno, contadoresQueimado, contadoresConfuso) {
  const aplicada = aplicarCondicaoInterna(state, donoAlvo, alvo, condicao,
    origemDono, contadoresVeneno, contadoresQueimado, contadoresConfuso);
  // v0.13 (bug Onix me01-070): moeda cara e condição que não entra
  // por imunidade/prevenção (Festival Grounds, Bubbly Water Energy,
  // Ancient Booster, habilidade etc.) era silêncio total — parecia
  // que o efeito não funcionou. Agora o registro explica.
  if (!aplicada && alvo && condicao) {
    log(state, 'logCondicaoPrevenida',
      { jogador: donoAlvo, carta: alvo.id, condicao });
  }
  return aplicada;
}
function aplicarCondicaoInterna(state, donoAlvo, alvo, condicao, origemDono, contadoresVeneno, contadoresQueimado, contadoresConfuso) {
  if (!alvo) return false;
  if (temPassiva(state, alvo, 'imuneCondicoes')) return false;
  if (condicao === 'adormecido' &&
      temPassiva(state, alvo, 'naoPodeAdormecer')) return false;
  if (condicao === 'confuso' &&
      temPassiva(state, alvo, 'naoPodeConfundir')) return false;
  if (state.estadio && alvo.energias.length &&
      effectDef(state, state.estadio)?.treinador?.passiva === 'energiaImuneCondicoes') {
    return false;
  }
  if (isFossil(state, alvo.id)) return false; // fóssil não é afetado
  // Bubbly Water Energy: Pokémon de Água não pode ser afetado.
  const imune = alvo.energias.some((e) => {
    const eff = effectDef(state, e.id)?.energia;
    return eff?.imuneCondicoes && tiposDe(state, alvo).includes(eff.tipo);
  });
  if (imune) return false;
  // Ancient Booster Energy Capsule: imune a condições especiais.
  if (ferramentasDe(alvo).some((fid) => {
    const ferr = effectDef(state, fid)?.ferramenta;
    return ferr?.imuneCondicoes && (!ferr.marcadorPokemon ||
      temMarcador(state, alvo, ferr.marcadorPokemon));
  })) return false;
  if (origemDono !== donoAlvo && previneEfeitos(state, alvo)) return false;
  // Dormindo/Paralisado/Confuso se substituem; Envenenado/Queimado coexistem.
  if (['adormecido', 'paralisado', 'confuso'].includes(condicao)) {
    delete alvo.condicoes.adormecido;
    delete alvo.condicoes.paralisado;
    delete alvo.condicoes.confuso;
  }
  alvo.condicoes[condicao] = true;
  if (condicao === 'envenenado') alvo.venenoContadores = contadoresVeneno || 1;
  if (condicao === 'queimado') alvo.queimadoContadores = contadoresQueimado || 2;
  if (condicao === 'confuso') alvo.confusoContadores = contadoresConfuso || 3;
  log(state, 'logCondicao', { jogador: donoAlvo, carta: alvo.id, condicao });
  return true;
}
function curar(state, dono, alvo, n) {
  if (!alvo || alvo.dano <= 0) return 0;
  const donoCurar = donoDe(state, alvo);
  if (donoCurar >= 0 && state.jogadores[donoCurar].ativo === alvo &&
      algumComPassiva(state, 1 - donoCurar, 'ativoOponenteNaoCura').length) {
    return 0;
  }
  let valor = n;
  // Legendary Trench: cura dobrada.
  if (state.estadio &&
      effectDef(state, state.estadio)?.treinador?.passiva === 'curaDobrada') valor *= 2;
  const curado = Math.min(alvo.dano, valor);
  alvo.dano -= curado;
  if (curado > 0) alvo.curouContagem = state.contagemTurnos;
  log(state, 'logCurou', { jogador: dono, carta: alvo.id, n: curado });
  return curado;
}
function comprarCartas(state, i, n) {
  const p = state.jogadores[i];
  const qtd = Math.min(Math.max(0, n), p.deck.length);
  for (let k = 0; k < qtd; k++) pushAnim(state, p, 'mao', [p.deck.shift()], 'comprar', 'deck');
  if (qtd) log(state, 'logComprouN', { jogador: i, n: qtd });
  return qtd;
}
// Descarta Energia de um Pokémon; Nitro Fire Energy volta para a mão se
// descartada por efeito de ataque do Pokémon de Fogo ao qual estava ligada.
function descartarEnergiaDe(state, dono, inst, indice, ctx) {
  const [removida] = inst.energias.splice(indice, 1);
  if (!removida) return null;
  const eff = effectDef(state, removida.id)?.energia;
  if (ctx?.atacante === inst && eff?.voltaAnexarAposAtaque) {
    pushAnim(state, state.jogadores[dono], 'descarte', [removida.id], null, 'campo', inst.uid);
    ctx.devolverAnexar = [...(ctx.devolverAnexar || []),
      { jogador: dono, id: removida.id, uid: inst.uid }];
  } else if (ctx?.atacante === inst && eff?.voltaParaMaoAoDescartarNoAtaque &&
      tiposDe(state, inst).includes(eff.tipo)) {
    ctx.devolverParaMao = [...(ctx.devolverParaMao || []), { jogador: dono, id: removida.id, uid: inst.uid }];
  } else {
    pushAnim(state, state.jogadores[dono], 'descarte', [removida.id], null, 'campo', inst.uid);
  }
  return removida;
}

// Prévia de dano (v0.11.6): no clone de simulação, cada dano que o
// motor aplica fica registrado por alvo/posição, p/ a interface
// mostrar quanto o Ativo e cada Pokémon do Banco receberiam — com
// Fraqueza, Resistência, prevenção e redução já calculados pelo
// próprio motor. Na partida real o campo não existe e nada muda.
function registrarDanoPrevia(state, defensor, defensorDono, total,
  principal, contadores) {
  if (!Array.isArray(state._registroDano)) return;
  state._registroDano.push({
    uid: defensor.uid, carta: defensor.id, dono: defensorDono,
    total, principal: Boolean(principal), contadores: Boolean(contadores),
    eraAtivo: state.jogadores[defensorDono].ativo === defensor,
    noBanco: state.jogadores[defensorDono].banco.includes(defensor),
  });
}

// Aplica dano de ataque (com Fraqueza/Resistência se principal, prevenção
// e redução) ou contadores de dano (efeito, sem Fraqueza/Resistência).
// Retorna o dano efetivamente aplicado.
function aplicarDano(state, { atacante, atacanteDono, defensor, defensorDono, dano,
  contadores = false, principal = false, ignorarEfeitos = false,
  ignorarFraqueza = false, ignorarResistencia = false, ctx = null }) {
  if (!defensor || dano <= 0) return 0;
  normalizarInst(defensor); if (atacante) normalizarInst(atacante);
  if (contadores) {
    if (atacanteDono !== defensorDono && previneEfeitos(state, defensor)) {
      log(state, 'logEfeitoPrevenido', { jogador: defensorDono, carta: defensor.id });
      registrarDanoPrevia(state, defensor, defensorDono, 0, principal, true);
      return 0;
    }
    defensor.dano += dano;
    log(state, 'logContadores', { jogador: atacanteDono, carta: defensor.id, n: dano / 10 });
    registrarDanoPrevia(state, defensor, defensorDono, dano, principal, true);
    return dano;
  }
  let total = dano;
  const defAtacante = atacante ? cardDef(state, atacante.id) : null;
  const defDefensor = cardDef(state, defensor.id);
  // Modificadores antes de Fraqueza/Resistência (só dano ao Ativo).
  if (principal && atacante && atacanteDono !== defensorDono) {
    // Voltaic Lightning Energy: +20.
    for (const e of atacante.energias) {
      const eff = effectDef(state, e.id)?.energia;
      if (eff?.danoExtraAtivo && tiposDe(state, atacante).includes(eff.tipo)) total += eff.danoExtraAtivo;
    }
    // Brave Bangle: +30 contra ex se o portador não tem Caixa de Regras.
    for (const fid of ferramentasDe(atacante)) {
      const ferramenta = effectDef(state, fid)?.ferramenta;
      if (ferramenta?.danoExtraContraEx && !hasRuleBox(state, atacante.id) &&
          isEx(state, defensor.id)) total += ferramenta.danoExtraContraEx;
      if (ferramenta?.danoExtra && (!ferramenta.nomePokemon ||
          (cardDef(state, atacante.id)?.name || '').includes(ferramenta.nomePokemon)) &&
          (!ferramenta.marcadorPokemon ||
            temMarcador(state, atacante, ferramenta.marcadorPokemon))) {
        total += ferramenta.danoExtra;
      }
    }
    // Gladion's Final Battle: +80 sem Caixa de Regras.
    for (const e of state.jogadores[atacanteDono].efeitosJogador || []) {
      if (e.tipo === 'danoExtraSemCaixaRegras' && !hasRuleBox(state, atacante.id) &&
          e.expiraContagem >= state.contagemTurnos) total += e.n;
      if (e.tipo === 'danoExtraTipo' &&
          tiposDe(state, atacante).includes(e.tipoPokemon) &&
          e.expiraContagem >= state.contagemTurnos) total += e.n;
    }
    const maoIgual = habilidadesDef(state, atacante.id)
      .find((h) => /^danoExtraMaoIgual\d+$/.test(h?.passiva || ''));
    if (maoIgual && !habilidadesSuprimidas(state, atacante) &&
        state.jogadores[atacanteDono].mao.length ===
        state.jogadores[defensorDono].mao.length) {
      total += Number(maoIgual.passiva.slice(16));
    }
    for (const e of state.jogadores[atacanteDono].efeitosJogador || []) {
      if (e.tipo === 'danoExtraContraExV' &&
          e.expiraContagem >= state.contagemTurnos &&
          (isEx(state, defensor.id) ||
            /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, defensor.id)?.name || ''))) {
        total += e.n;
      }
      if (e.tipo === 'danoExtraContraEx' &&
          e.expiraContagem >= state.contagemTurnos && isEx(state, defensor.id)) {
        total += e.n;
      }
    }
    const estDano = state.estadio &&
      effectDef(state, state.estadio)?.treinador?.danoExtraNomeAmbos;
    if (estDano && (cardDef(state, atacante.id)?.name || '').includes(estDano.nome)) {
      total += estDano.n;
    }
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraNome = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraNomeSeus:/.test(h?.passiva || ''));
      if (extraNome && !habilidadesSuprimidas(state, holder)) {
        const partes = extraNome.passiva.split(':');
        const n = Number(partes.pop());
        const nome = partes.slice(1).join(':');
        if ((cardDef(state, atacante.id)?.name || '').includes(nome)) total += n;
        break;
      }
    }
    const contadoresExtra = habilidadesDef(state, atacante.id)
      .find((h) => /^danoExtraSeContadoresSiMinimo:/.test(h?.passiva || ''));
    if (contadoresExtra && !habilidadesSuprimidas(state, atacante)) {
      const [, minimo, n] = contadoresExtra.passiva.split(':');
      if (Math.floor(atacante.dano / 10) >= Number(minimo)) total += Number(n);
    }
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraTipo = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraTipoSeus:/.test(h?.passiva || ''));
      if (extraTipo && !habilidadesSuprimidas(state, holder)) {
        const [, tipo, n] = extraTipo.passiva.split(':');
        if (tiposDe(state, atacante).includes(tipo)) total += Number(n);
        break;
      }
    }
    // Cobalt Command: +N dos seus com o marcador, exceto quem tem o
    // mesmo nome do dono da habilidade; empilha por dono em jogo.
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraMarc = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraMarcadorSeus:/.test(h?.passiva || ''));
      if (extraMarc && !habilidadesSuprimidas(state, holder)) {
        const [, marcadorExtra, nExtra] = extraMarc.passiva.split(':');
        if (temMarcador(state, atacante, marcadorExtra) &&
            cardDef(state, atacante.id)?.name !==
              cardDef(state, holder.id)?.name) total += Number(nExtra);
      }
    }
    const megaExtra = habilidadesDef(state, atacante.id)
      .find((h) => /^danoExtraSeMegaExTipo:/.test(h?.passiva || ''));
    if (megaExtra && !habilidadesSuprimidas(state, atacante)) {
      const [, tipo, n] = megaExtra.passiva.split(':');
      if (allPokemon(state.jogadores[atacanteDono]).some((x) =>
          isMegaEx(state, x.id) && tiposDe(state, x).includes(tipo))) {
        total += Number(n);
      }
    }
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraEvo = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraContraEvolucao\d+$/.test(h?.passiva || ''));
      if (extraEvo && !habilidadesSuprimidas(state, holder) &&
          isEvolution(state, defensor.id)) {
        total += Number(extraEvo.passiva.slice(23));
        break;
      }
    }
    const danoEnergiaTipo = habilidadesDef(state, atacante.id)
      .find((h) => /^danoExtraSeEnergiaTipo:/.test(h?.passiva || ''));
    if (danoEnergiaTipo && !habilidadesSuprimidas(state, atacante)) {
      const [, tipo, n] = danoEnergiaTipo.passiva.split(':');
      if (atacante.energias.some((e) => e.tipo === tipo)) total += Number(n);
    }
    // Adrena-poder (Okidogi): HP extra E dano extra com Energia do
    // tipo ligada — passiva combinada hpExtraSeEnergiaTipo:Tipo:HP:Dano
    // (v0.12.4; antes só o HP funcionava, dano ficava 70 em vez de 170).
    const hpDanoEnergiaTipo = habilidadesDef(state, atacante.id)
      .find((h) => /^hpExtraSeEnergiaTipo:[^:]+:\d+:\d+$/
        .test(h?.passiva || ''));
    if (hpDanoEnergiaTipo && !habilidadesSuprimidas(state, atacante)) {
      const [, tipo, , n] = hpDanoEnergiaTipo.passiva.split(':');
      if (atacante.energias.some((e) => e.tipo === tipo)) total += Number(n);
    }
    // Victory Cheer (Victini) / Sunny Day (Lilligant): dano extra
    // dos seus de tipo(s)/evolução — antes danoExtraNomeSeus com
    // "Evolution {R}"/"{G} Pokémon and {R}" nunca casava (v0.12.4).
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraEvoTipo = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraEvolucaoTipoSeus:/.test(h?.passiva || ''));
      if (extraEvoTipo && !habilidadesSuprimidas(state, holder)) {
        const [, tipo, n] = extraEvoTipo.passiva.split(':');
        if (isEvolution(state, atacante.id) &&
            tiposDe(state, atacante).includes(tipo)) total += Number(n);
        break;
      }
    }
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraTipos = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraTiposSeus:/.test(h?.passiva || ''));
      if (extraTipos && !habilidadesSuprimidas(state, holder)) {
        const [, tipos, n] = extraTipos.passiva.split(':');
        if (tipos.split(',').some((tipo) =>
            tiposDe(state, atacante).includes(tipo))) total += Number(n);
        break;
      }
    }
    const extraComHab = habilidadesDef(state, atacante.id)
      .find((h) => /^danoExtraContraComHabilidade\d+$/.test(h?.passiva || ''));
    if (extraComHab && !habilidadesSuprimidas(state, atacante) &&
        (cardDef(state, defensor.id)?.abilities || []).length) {
      total += Number(extraComHab.passiva.slice(28));
    }
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const extraTodos = habilidadesDef(state, holder.id)
        .find((h) => /^danoExtraSeusTodos\d+$/.test(h?.passiva || ''));
      if (extraTodos && !habilidadesSuprimidas(state, holder)) {
        total += Number(extraTodos.passiva.slice(18));
      }
    }
    for (const fid of ferramentasDe(atacante)) {
      const ferr = effectDef(state, fid)?.ferramenta;
      if (ferr?.danoExtraSeEnvenenado && atacante.condicoes.envenenado) {
        total += ferr.danoExtraSeEnvenenado;
      }
    }
    const ativoMenos = habilidadesDef(state, defensor.id)
      .find((h) => /^ativoAtaquesOponenteMenos\d+$/.test(h?.passiva || ''));
    if (ativoMenos && !habilidadesSuprimidas(state, defensor) &&
        state.jogadores[defensorDono].ativo === defensor &&
        state.jogadores[atacanteDono].ativo === atacante) {
      total = Math.max(0, total - Number(ativoMenos.passiva.slice(25)));
    }
    const ferramentaMenos = algumComPassiva(state, defensorDono,
      'ataquesOponenteComFerramentaMenos20');
    if (ferramentaMenos.length && atacante.ferramenta &&
        state.jogadores[atacanteDono].ativo === atacante) {
      total = Math.max(0, total - 20);
    }
    // Rowdy Hammer: +150 no turno seguinte.
    for (const e of atacante.efeitos) {
      if (e.tipo === 'danoExtraProximoTurno' && e.expiraContagem >= state.contagemTurnos) total += e.n;
      if (e.tipo === 'ataquesMenos' && e.expiraContagem >= state.contagemTurnos) {
        total = Math.max(0, total - e.n);
      }
    }
  }
  if (principal && defAtacante) {
    const tiposAtacante = tiposDe(state, atacante);
    let fraqueza = (defDefensor.weaknesses || [])
      .some((w) => tiposAtacante.includes(canonicalEnergyType(w.type)));
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const override = habilidadesDef(state, holder.id)
        .find((h) => /^fraquezaOponenteTipo:/.test(h?.passiva || ''));
      if (override && !habilidadesSuprimidas(state, holder)) {
        const [, tipoDef, tipoFraq] = override.passiva.split(':');
        if (tiposDe(state, defensor).includes(tipoDef)) {
          fraqueza = tiposAtacante.includes(tipoFraq);
        }
        break;
      }
    }
    if (principal) {
      const efNomeTurno = (state.jogadores[atacanteDono].efeitosJogador || [])
        .find((e) => e.tipo === 'danoExtraNomeTurno' &&
          e.expiraContagem >= state.contagemTurnos &&
          (cardDef(state, atacante.id)?.name || '').toLowerCase()
            .includes(e.nome.toLowerCase()));
      if (efNomeTurno) total += efNomeTurno.n;
      const danoPremio = habilidadesDef(state, atacante.id)
        .find((h) => /^danoExtraPorPremioTomado\d+$/.test(h?.passiva || ''));
      if (danoPremio && !habilidadesSuprimidas(state, atacante)) {
        total += Number(danoPremio.passiva.slice(22)) *
          premiosTomadosDe(state, defensorDono);
      }
      for (const fid of ferramentasDe(atacante)) {
        const ferr = effectDef(state, fid)?.ferramenta;
        if (ferr?.danoExtraNomeContraEx && isEx(state, defensor.id) &&
            (cardDef(state, atacante.id)?.name || '')
              .includes(ferr.danoExtraNomeContraEx.nome)) {
          total += ferr.danoExtraNomeContraEx.n;
        }
      }
      const efTurno = (atacante.efeitos || []).find((e) =>
        e.tipo === 'danoExtraTurnoSi' &&
        e.expiraContagem >= state.contagemTurnos);
      if (efTurno) total += efTurno.n;
      const efNome = (atacante.efeitos || []).find((e) =>
        e.tipo === 'danoExtraAtaqueNomeProximoTurno' &&
        e.nome === ctx?.ataqueNome &&
        e.expiraContagem === state.contagemTurnos);
      if (efNome) total += efNome.n;
    }
    const fraqEfeito = (defensor.efeitos || []).find((e) =>
      e.tipo === 'fraquezaOverride' && e.expiraContagem >= state.contagemTurnos);
    if (fraqEfeito) fraqueza = tiposAtacante.includes(fraqEfeito.tipoFraqueza);
    if ((defensor.efeitos || []).some((e) => e.tipo === 'semFraqueza' &&
        e.expiraContagem >= state.contagemTurnos)) fraqueza = false;
    const resistencia = (defDefensor.resistances || [])
      .some((w) => tiposAtacante.includes(canonicalEnergyType(w.type)));
    if (fraqueza && !ignorarFraqueza) {
      let mult = 2;
      for (let d = 0; d < 2; d++) {
        for (const holder of allPokemon(state.jogadores[d])) {
          const fx3 = habilidadesDef(state, holder.id)
            .find((h) => /^fraquezaX3SeNomeEmJogo:/.test(h?.passiva || ''));
          if (fx3 && !habilidadesSuprimidas(state, holder) &&
              allPokemon(state.jogadores[d]).some((x) =>
                cardDef(state, x.id)?.name ===
                  fx3.passiva.split(':').slice(1).join(':'))) mult = 3;
        }
      }
      total *= mult;
    }
    if (resistencia && !ignorarResistencia) total = Math.max(0, total - 30);
  }
  if (!ignorarEfeitos && atacanteDono !== defensorDono) {
    let prevenido = false;
    for (const e of defensor.efeitos) {
      if (e.expiraContagem < state.contagemTurnos) continue;
      if (e.tipo === 'previneDanoEfeitos') prevenido = true;
      if (e.tipo === 'previneDano' && !e.de) prevenido = true;
      if (e.tipo === 'previneDano' && e.de === 'basico' && isBasicPokemon(state, atacante.id)) prevenido = true;
      if (e.tipo === 'previneDano' && e.de === 'evolucao' && isEvolution(state, atacante.id)) prevenido = true;
      if (e.tipo === 'previneDano' && e.de === 'queimado' && atacante.condicoes.queimado) prevenido = true;
      if (e.tipo === 'reduzDano') total = Math.max(0, total - e.n);
      if (e.tipo === 'reduzDanoDeEvolucao' && isEvolution(state, atacante.id)) {
        total = Math.max(0, total - e.n);
      }
      if (e.tipo === 'danoExtraRecebido' &&
          (!e.soContagem || e.soContagem === state.contagemTurnos)) total += e.n;
    }
    if (prevenido) total = 0;
    if (total > 0 && isEx(state, atacante.id) &&
        (defensor.efeitos || []).some((e) => e.tipo === 'previneDeEx' &&
          e.expiraContagem >= state.contagemTurnos &&
          // C.O.D.E. Protect acaba se a origem sair do Ativo.
          (!e.origemUid ||
            state.jogadores[defensorDono].ativo?.uid === e.origemUid))) {
      total = 0;
    }
    // Sparkling Scales: previne o dano de ataque de Tera oponente.
    const prevMarcDano = habilidadesDef(state, defensor.id)
      .find((h) => /^previneDanoEfeitosDeMarcador:/.test(h?.passiva || ''));
    if (total > 0 && prevMarcDano &&
        !habilidadesSuprimidas(state, defensor) &&
        temMarcador(state, atacante, prevMarcDano.passiva.split(':')[1])) {
      total = 0;
    }
    if (total > 0 && isEx(state, atacante.id) &&
        temPassiva(state, defensor, 'previneDanoDeEx')) total = 0;
    if (total > 0 &&
        temPassiva(state, defensor, 'previneDanoEfeitosDeComEnergiaEspecial') &&
        atacante.energias.some((e) => !isBasicEnergyId(e.id))) total = 0;
    if (total > 0 && state.estadio &&
        effectDef(state, state.estadio)?.treinador?.passiva ===
          'previneDanoSemCaixaDeExV' &&
        !hasRuleBox(state, defensor.id) &&
        (isEx(state, atacante.id) ||
          /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, atacante.id)?.name || ''))) {
      total = 0;
    }
    for (const holder of allPokemon(state.jogadores[defensorDono])) {
      const redTodos = habilidadesDef(state, holder.id)
        .find((h) => /^reduzDanoTodosSeus\d+$/.test(h?.passiva || ''));
      if (total > 0 && redTodos && !habilidadesSuprimidas(state, holder)) {
        total = Math.max(0, total - Number(redTodos.passiva.slice(18)));
      }
    }
    if (total > 0 && (cardDef(state, atacante.id)?.abilities || []).length &&
        temPassiva(state, defensor, 'previneDanoDeComHabilidade')) total = 0;
    if (total > 0 && isBasicPokemon(state, atacante.id) &&
        isEx(state, atacante.id) &&
        temPassiva(state, defensor, 'previneDanoBasicoEx')) total = 0;
    if (total > 0 && state.jogadores[defensorDono].banco.includes(defensor) &&
        algumComPassiva(state, defensorDono, 'previneDanoEfeitosBancoSeus').length) {
      total = 0;
    }
    for (const fid of ferramentasDe(defensor)) {
      const ferr = effectDef(state, fid)?.ferramenta;
      if (total > 0 && ferr?.reducaoTipoContraTipos &&
          tiposDe(state, defensor).includes(ferr.reducaoTipoContraTipos.tipo) &&
          tiposDe(state, atacante).some((t) =>
            ferr.reducaoTipoContraTipos.tipos.includes(t))) {
        total = Math.max(0, total - ferr.reducaoTipoContraTipos.n);
      }
    }
    const previneEnergiaMoeda = habilidadesDef(state, defensor.id)
      .find((h) => /^previneDanoMoedaSeEnergiaTipo:/.test(h?.passiva || ''));
    if (total > 0 && previneEnergiaMoeda &&
        !habilidadesSuprimidas(state, defensor) &&
        defensor.energias.some((e) =>
          e.tipo === previneEnergiaMoeda.passiva.split(':')[1]) &&
        moeda(state, defensorDono, ctx)) total = 0;
    if (total > 0 && state.jogadores[defensorDono].banco.includes(defensor) &&
        !hasRuleBox(state, defensor.id) &&
        algumComPassiva(state, defensorDono, 'previneDanoBancoSemCaixaRegras').length) {
      total = 0;
    }
    if (total > 0 && state.jogadores[defensorDono].banco.includes(defensor) &&
        (temPassiva(state, defensor, 'previneDanoEfeitosBanco') ||
         temPassiva(state, defensor, 'previneDanoBanco'))) total = 0;
    if (total > 0 && temPassiva(state, defensor, 'previneDanoMoeda') &&
        moeda(state, defensorDono, ctx)) {
      total = 0;
      log(state, 'logDanoPrevenido', { jogador: defensorDono, carta: defensor.id });
    }
    // Passivas de redução/prevenção.
    const redPassiva = habilidadesDef(state, defensor.id)
      .find((h) => /^reduzDano\d+$/.test(h?.passiva || ''));
    if (total > 0 && redPassiva && !habilidadesSuprimidas(state, defensor)) {
      total = Math.max(0, total - Number(redPassiva.passiva.slice(9)));
    }
    if (total > 0 && temPassiva(state, defensor, 'armaduraDensidade') && defensor.dano === 0) {
      total = Math.max(0, total - 60);
    }
    if (total > 0 && state.jogadores[defensorDono].ativo &&
        temPassiva(state, state.jogadores[defensorDono].ativo, 'armaduraProtetora')) {
      total = Math.max(0, total - 10);
    }
    if (total > 0 && algumComPassiva(state, defensorDono, 'baluarteAntigo')
        .some((x) => state.jogadores[defensorDono].banco.includes(x)) &&
        atacante.energias.length <= 2) {
      total = 0;
    }
    // Shadowy Darkness Energy: no Banco, previne todo o dano.
    if (total > 0 && state.jogadores[defensorDono].banco.includes(defensor) &&
        defensor.energias.some((e) => {
          const eff = effectDef(state, e.id)?.energia;
          return eff?.previneDanoNoBanco && tiposDe(state, defensor).includes(eff.tipo);
        })) {
      total = 0;
    }
    // Custom Vest: -60 de Mega ex se o portador não for Mega ex.
    for (const fid of ferramentasDe(defensor)) {
      const red = effectDef(state, fid)?.ferramenta?.reducaoDano;
      if (total > 0 && red && (!red.contraMegaEx || isMegaEx(state, atacante.id)) &&
          (!red.seNaoForMegaEx || !isMegaEx(state, defensor.id)) &&
          (!red.deTipo || tiposDe(state, atacante).includes(red.deTipo)) &&
          (!red.deComHabilidade ||
            (cardDef(state, atacante.id)?.abilities || []).length)) {
        total = Math.max(0, total - red.n);
        if (red.descartar) {
          pushAnim(state, state.jogadores[defensorDono], 'descarte',
            [fid], null, 'campo', defensor.uid);
          if (defensor.ferramenta === fid) defensor.ferramenta = null;
          if (defensor.ferramenta2 === fid) defensor.ferramenta2 = null;
        }
      }
    }
    for (const holder of state.jogadores[defensorDono].banco) {
      const redNome = habilidadesDef(state, holder.id)
        .find((h) => /^reducaoNomeBanco:/.test(h?.passiva || ''));
      if (redNome && !habilidadesSuprimidas(state, holder)) {
        const partes = redNome.passiva.split(':');
        const n = Number(partes.pop());
        const nome = partes.slice(1).join(':');
        if ((cardDef(state, defensor.id)?.name || '').includes(nome)) {
          total = Math.max(0, total - n);
        }
        break;
      }
    }
    const estRed = state.estadio &&
      effectDef(state, state.estadio)?.treinador?.reducaoNomeAmbos;
    if (estRed && (cardDef(state, defensor.id)?.name || '').includes(estRed.nome)) {
      total = Math.max(0, total - estRed.n);
    }
    const reduzEnergia = habilidadesDef(state, defensor.id)
      .find((h) => /^reduzDanoSeEnergia\d+$/.test(h?.passiva || ''));
    if (reduzEnergia && defensor.energias.length &&
        !habilidadesSuprimidas(state, defensor)) {
      total = Math.max(0, total - Number(reduzEnergia.passiva.slice(17)));
    }
    // Parede: quem tem Energia do tipo recebe N a menos (após Fraqueza).
    for (const donoPassiva of [defensorDono]) {
      for (const holder of allPokemon(state.jogadores[donoPassiva])) {
        const parede = habilidadesDef(state, holder.id)
          .find((h) => /^paredeEnergiaTipo:/.test(h?.passiva || ''));
        if (parede && !habilidadesSuprimidas(state, holder)) {
          const [, tipo, n] = parede.passiva.split(':');
          if (defensor.energias.some((e) => e.tipo === tipo)) {
            total = Math.max(0, total - Number(n));
          }
          break;
        }
      }
    }
    for (const e of state.jogadores[defensorDono].efeitosJogador || []) {
      if (total > 0 && e.tipo === 'reduzDanoTodos' &&
          e.expiraContagem >= state.contagemTurnos) {
        total = Math.max(0, total - e.n);
      }
    }
    // Iron Defender: Pokémon de Metal recebem 30 a menos.
    for (const e of state.jogadores[defensorDono].efeitosJogador || []) {
      if (total > 0 && e.tipo === 'reduzDanoTipo' &&
          e.expiraContagem >= state.contagemTurnos &&
          tiposDe(state, defensor).includes(e.tipoPokemon)) {
        total = Math.max(0, total - e.n);
      }
    }
  }
  if (contadores && atacanteDono !== defensorDono &&
      state.jogadores[defensorDono].banco.includes(defensor) &&
      state.estadio &&
      effectDef(state, state.estadio)?.treinador?.passiva === 'previneContadoresBanco') {
    total = 0;
  }
  if (contadores && ctx?.deHabilidade &&
      temPassiva(state, defensor, 'previneEfeitosHabilidades')) total = 0;
  if (ctx?.deApoiador && atacanteDono !== defensorDono &&
      state.jogadores[defensorDono].ativo &&
      temPassiva(state, state.jogadores[defensorDono].ativo,
        'ativoPrevineEfeitosApoiadorTodos')) total = 0;
  if (contadores && ctx?.deApoiador &&
      temPassiva(state, defensor, 'previneEfeitosApoiador')) total = 0;
  if (contadores && (ctx?.deApoiador || ctx?.deItem) &&
      temPassiva(state, defensor, 'previneEfeitosItemApoiador')) total = 0;
  const previne200 = habilidadesDef(state, defensor.id)
    .find((h) => /^previneDanoSeMinimo\d+$/.test(h?.passiva || ''));
  if (previne200 && !habilidadesSuprimidas(state, defensor) &&
      total >= Number(previne200.passiva.slice(18))) total = 0;
  for (const holder of allPokemon(state.jogadores[defensorDono])) {
    const parede = habilidadesDef(state, holder.id)
      .find((h) => /^reduzDanoBasicoTipoSeOutroNome:/.test(h?.passiva || ''));
    if (parede && !habilidadesSuprimidas(state, holder)) {
      const partes = parede.passiva.split(':');
      const n = Number(partes.pop());
      const tipo = partes.pop();
      const nome = partes.slice(1).join(':');
      const outro = allPokemon(state.jogadores[defensorDono])
        .some((x) => x !== holder && cardDef(state, x.id)?.name === nome);
      if (outro && isBasicPokemon(state, defensor.id) &&
          tiposDe(state, defensor).includes(tipo)) {
        total = Math.max(0, total - n);
      }
      break;
    }
  }
  if (total <= 0) {
    log(state, 'logDanoPrevenido', { jogador: defensorDono, carta: defensor.id });
    registrarDanoPrevia(state, defensor, defensorDono, 0, principal, contadores);
    return 0;
  }
  // HP cheio e seria nocauteado: sobra com 10 HP (passiva).
  const ferrSobrevive = ferramentasDe(defensor).find((fid) =>
    effectDef(state, fid)?.ferramenta?.sobreviveHpCheio);
  if (atacanteDono !== defensorDono && defensor.dano === 0 &&
      total >= hpMax(state, defensor) && ferrSobrevive) {
    defensor.dano = hpMax(state, defensor) - 10;
    pushAnim(state, state.jogadores[defensorDono], 'descarte',
      [ferrSobrevive], null, 'campo', defensor.uid);
    if (defensor.ferramenta === ferrSobrevive) defensor.ferramenta = null;
    if (defensor.ferramenta2 === ferrSobrevive) defensor.ferramenta2 = null;
    log(state, 'logSobreviveu', { jogador: defensorDono, carta: defensor.id });
    registrarDanoPrevia(state, defensor, defensorDono, total, principal, contadores);
    reagirAoDano(state, atacante, atacanteDono, defensor, defensorDono, total, ctx);
    return total;
  }
  if (atacanteDono !== defensorDono && defensor.dano === 0 &&
      total >= hpMax(state, defensor) &&
      temPassiva(state, defensor, 'sobreviveHpCheio')) {
    defensor.dano = hpMax(state, defensor) - 10;
    log(state, 'logSobreviveu', { jogador: defensorDono, carta: defensor.id });
    registrarDanoPrevia(state, defensor, defensorDono, total, principal, contadores);
    reagirAoDano(state, atacante, atacanteDono, defensor, defensorDono, total, ctx);
    return total;
  }
  // Durable Body: moeda para não ser nocauteado por dano de ataque.
  if (atacanteDono !== defensorDono && temPassiva(state, defensor, 'corpoDuravel') &&
      defensor.dano + total >= hpMax(state, defensor)) {
    const cara = moeda(state, defensorDono, ctx);
    if (cara) {
      defensor.dano = hpMax(state, defensor) - 10;
      log(state, 'logSobreviveu', { jogador: defensorDono, carta: defensor.id });
      registrarDanoPrevia(state, defensor, defensorDono, total, principal, contadores);
      reagirAoDano(state, atacante, atacanteDono, defensor, defensorDono, total, ctx);
      return total;
    }
  }
  defensor.dano += total;
  if (principal && ctx) ctx.danoCausadoAtivo = total;
  if (atacanteDono !== defensorDono && !contadores) {
    if (defensor.danoRecebidoContagem !== state.contagemTurnos) {
      defensor.danoRecebidoContagem = state.contagemTurnos;
      defensor.danoRecebidoTotal = 0;
    }
    defensor.danoRecebidoTotal = (defensor.danoRecebidoTotal || 0) + total;
  }
  registrarDanoPrevia(state, defensor, defensorDono, total, principal, contadores);
  log(state, principal ? 'logDano' : 'logDanoBanco',
    { jogador: atacanteDono, carta: defensor.id, n: total });
  if (atacanteDono !== defensorDono) {
    reagirAoDano(state, atacante, atacanteDono, defensor, defensorDono, total, ctx);
  }
  return total;
}
// Reações a dano de ataque no Ativo (mesmo se nocauteado).
function reagirAoDano(state, atacante, atacanteDono, defensor, defensorDono, dano, ctx) {
  if (!atacante) return;
  if (state.jogadores[defensorDono].ativo !== defensor) {
    const contraQualquer = habilidadesDef(state, defensor.id)
      .find((h) => /^contraAtaquePorEnergiaQualquerPosicao:/.test(h?.passiva || ''));
    if (contraQualquer && !habilidadesSuprimidas(state, defensor)) {
      const [, tipo, n] = contraQualquer.passiva.split(':');
      const contadores = defensor.energias.filter((e) => e.tipo === tipo).length *
        Number(n) * 10;
      if (contadores > 0) aplicarDano(state, {
        atacante: defensor, atacanteDono: defensorDono,
        defensor: atacante, defensorDono: atacanteDono,
        dano: contadores, contadores: true, ctx,
      });
    }
    return;
  }
  let contadores = 0;
  const contra = habilidadesDef(state, defensor.id)
    .find((h) => /^contraAtaque\d+$/.test(h?.passiva || ''));
  if (contra && !habilidadesSuprimidas(state, defensor)) {
    contadores += Number(contra.passiva.slice(12)) * 10;
  }
  for (const e of defensor.efeitos) {
    if (e.tipo === 'contraContadores' && e.expiraContagem >= state.contagemTurnos) {
      contadores += e.n * 10;
    }
    if (e.tipo === 'contraDano' && e.expiraContagem >= state.contagemTurnos) contadores += e.n;
    if (e.tipo === 'contraDanoIgual' && e.expiraContagem >= state.contagemTurnos) {
      contadores += dano;
    }
  }
  const contraBusca = habilidadesDef(state, defensor.id)
    .find((h) => /^contraBuscarNomeBanco:/.test(h?.passiva || ''));
  if (contraBusca && !habilidadesSuprimidas(state, defensor) &&
      state.jogadores[defensorDono].ativo === defensor) {
    const partes = contraBusca.passiva.split(':');
    const max = Number(partes.pop());
    const nome = partes.slice(1).join(':');
    const pl = state.jogadores[defensorDono];
    for (let k = 0; k < max && pl.banco.length < limiteBanco(state, defensorDono); k++) {
      const idx = pl.deck.findIndex((id) =>
        (cardDef(state, id)?.name || '').includes(nome) &&
        ehPokemonForaDeJogo(state, id));
      if (idx < 0) break;
      const [id] = pl.deck.splice(idx, 1);
      pl.banco.push(makePokemon(state, id));
      log(state, 'logBaixou', { jogador: defensorDono, carta: id });
    }
    shuffle(state, pl.deck);
  }
  // Tremendous Bomb: 240+ de Mega ex, portador não-Mega ex no Ativo.
  const bomba = defensor.ferramenta &&
    effectDef(state, defensor.ferramenta)?.ferramenta;
  if (bomba?.contraDanoSeDanoMinimo && dano >= bomba.contraDanoSeDanoMinimo.minimo &&
      isMegaEx(state, atacante.id) && !isMegaEx(state, defensor.id)) {
    contadores += bomba.contraDanoSeDanoMinimo.contadores * 10;
    pushAnim(state, state.jogadores[defensorDono], 'descarte', [defensor.ferramenta], null, 'campo', defensor.uid);
    defensor.ferramenta = null;
  }
  const contraEnergia = habilidadesDef(state, defensor.id)
    .find((h) => /^contraAtaquePorEnergia:/.test(h?.passiva || ''));
  if (contraEnergia && !habilidadesSuprimidas(state, defensor)) {
    const [, tipo, n] = contraEnergia.passiva.split(':');
    contadores += defensor.energias.filter((e) => e.tipo === tipo).length *
      Number(n) * 10;
  }
  for (const holder of allPokemon(state.jogadores[defensorDono])) {
    const contraNome = habilidadesDef(state, holder.id)
      .find((h) => /^contraSeAtivoNome:/.test(h?.passiva || ''));
    if (contraNome && !habilidadesSuprimidas(state, holder)) {
      const partes = contraNome.passiva.split(':');
      const n = Number(partes.pop());
      const nomes = partes.slice(1).join(':').split('|');
      if (nomes.some((nome) =>
          (cardDef(state, defensor.id)?.name || '').includes(nome))) {
        contadores += n * 10;
      }
      break;
    }
  }
  for (const fid of ferramentasDe(defensor)) {
    const ferr = effectDef(state, fid)?.ferramenta;
    if (ferr?.contraCondicaoSeNome &&
        (cardDef(state, defensor.id)?.name || '')
          .includes(ferr.contraCondicaoSeNome.nome)) {
      aplicarCondicao(state, atacanteDono, atacante,
        ferr.contraCondicaoSeNome.condicao, defensorDono);
    }
  }
  if (temPassiva(state, defensor, 'contraDescartarEnergiaAtacante') &&
      atacante.energias.length) {
    descartarEnergiasEscolhidas(state, atacanteDono, atacante,
      escolherEnergiasAnexadas(state, defensorDono, ctx?.choices || {},
        ctx || { escolhaIdx: 0 }, atacante, 1,
        { modo: 'descartarOponente' }), ctx);
  }
  for (const holder of allPokemon(state.jogadores[defensorDono])) {
    const contraTipo = habilidadesDef(state, holder.id)
      .find((h) => /^contraSeAtivoTipo:/.test(h?.passiva || ''));
    if (contraTipo && !habilidadesSuprimidas(state, holder)) {
      const [, tipo, n] = contraTipo.passiva.split(':');
      if (state.jogadores[defensorDono].ativo === defensor &&
          tiposDe(state, defensor).includes(tipo)) contadores += Number(n) * 10;
      break;
    }
  }
  const contraCond = habilidadesDef(state, defensor.id)
    .find((h) => /^contraCondicao:/.test(h?.passiva || ''));
  if (contraCond && !habilidadesSuprimidas(state, defensor)) {
    aplicarCondicao(state, atacanteDono, atacante,
      contraCond.passiva.split(':')[1], defensorDono);
  }
  for (const e of defensor.energias) {
    const effE = effectDef(state, e.id)?.energia;
    if (effE?.contraAtaque &&
        state.jogadores[defensorDono].ativo === defensor) {
      contadores += effE.contraAtaque * 10;
    }
  }
  for (const fid of ferramentasDe(defensor)) {
    const fc = effectDef(state, fid)?.ferramenta;
    if (fc?.contraAtaque && (!fc.tipoPokemon ||
        tiposDe(state, defensor).includes(fc.tipoPokemon))) {
      contadores += fc.contraAtaque * 10;
      if (fc.contraDescartar) {
        pushAnim(state, state.jogadores[defensorDono], 'descarte',
          [fid], null, 'campo', defensor.uid);
        if (defensor.ferramenta === fid) defensor.ferramenta = null;
        if (defensor.ferramenta2 === fid) defensor.ferramenta2 = null;
      }
    }
  }
  for (const fid of ferramentasDe(defensor)) {
    const fc = effectDef(state, fid)?.ferramenta;
    if (fc?.contraComprar) comprarCartas(state, defensorDono, fc.contraComprar);
    if (fc?.contraMoverEnergiaAtacanteBanco && atacante.energias.length &&
        state.jogadores[atacanteDono].banco.length) {
      const destino = state.jogadores[atacanteDono].banco[0];
      const [idx] = escolherEnergiasAnexadas(state, defensorDono,
        ctx?.choices || {}, ctx || { escolhaIdx: 0 }, atacante, 1,
        { modo: 'moverOponente', destino,
          textoChave: 'escolhaEnergiaMover' });
      const [movida] = atacante.energias.splice(idx, 1);
      anexarEnergia(state, atacanteDono, destino, movida.id);
      log(state, 'logMoveuEnergia', { jogador: atacanteDono, carta: atacante.id });
    }
  }
  const ferrContra = defensor.ferramenta &&
    effectDef(state, defensor.ferramenta)?.ferramenta;
  if (ferrContra?.comprarSeFraquezaAoAtacante) {
    let fraqueza = (cardDef(state, defensor.id)?.weaknesses || [])
      .some((w) => canonicalEnergyType(w.type) === tiposDe(state, atacante)[0]);
    for (const holder of allPokemon(state.jogadores[atacanteDono])) {
      const override = habilidadesDef(state, holder.id)
        .find((h) => /^fraquezaOponenteTipo:/.test(h?.passiva || ''));
      if (override && !habilidadesSuprimidas(state, holder)) {
        const [, tipoDef, tipoFraq] = override.passiva.split(':');
        if (tiposDe(state, defensor).includes(tipoDef)) {
          fraqueza = tiposDe(state, atacante)[0] === tipoFraq;
        }
        break;
      }
    }
    if (fraqueza) comprarCartas(state, defensorDono, ferrContra.comprarSeFraquezaAoAtacante);
  }
  if (contadores > 0) {
    aplicarDano(state, {
      atacante: defensor, atacanteDono: defensorDono,
      defensor: atacante, defensorDono: atacanteDono,
      dano: contadores, contadores: true, ctx,
    });
  }
}

// ---------- Busca e filtros ----------
// Filtro de carta -> combina? Usado em deck/mão/descarte/topo.
// filtro.alternativas = [filtro, ...] é OU de verdade ("in any
// combination of X and Y", "Silcoon or Cascoon", Fighting Gong) —
// v0.14.5: antes o gerador gravava o descritor como nome de carta
// ("Basic Pokémon or 1 Evolution") e a busca não achava nada.
export function cartaCombina(state, id, filtro = {}, origemId = null,
    origemInst = null) {
  // Fora de jogo (deck/mão/descarte/topo): definição crua — fóssil
  // é Item aqui, não Pokémon Básico (v0.16.2). A IA usa o mesmo
  // filtro, então ela também para de buscar fóssil como Pokémon.
  const def = cardDefForaDeJogo(state, id);
  if (!def) return false;
  if (filtro.alternativas &&
      !filtro.alternativas.some((f) =>
        cartaCombina(state, id, f, origemId, origemInst))) return false;
  // Alcremie: Pokémon do mesmo tipo de alguma Energia Básica
  // anexada ao Pokémon de origem do efeito.
  if (filtro.tipoEnergiaAnexadaOrigem) {
    const tipos = new Set((origemInst?.energias || [])
      .map((e) => BASIC_ENERGY[e.id]).filter(Boolean));
    if (!(def.types || []).some((t) => tipos.has(canonicalEnergyType(t) || t))) {
      return false;
    }
  }
  if (filtro.nomeIgualOrigem && id !== origemId) return false;
  if (filtro.nome && def.name !== filtro.nome) return false;
  if (filtro.nomeContem && !def.name.includes(filtro.nomeContem)) return false;
  if (filtro.categoria && def.category !== filtro.categoria) return false;
  if (filtro.trainerTypes && !filtro.trainerTypes.includes(def.trainerType)) return false;
  if (filtro.energiaBasica && !isBasicEnergyId(id)) return false;
  if (filtro.energia && def.category !== 'Energy') return false;
  if (filtro.energiaBasicaTipos &&
      !filtro.energiaBasicaTipos.includes(BASIC_ENERGY[id])) return false;
  if (filtro.basico && !ehBasicoForaDeJogo(state, id)) return false;
  if (filtro.evolucao && !isEvolution(state, id)) return false;
  // "Pokémon sem Caixa de Regras" implica Pokémon (v0.16.1): sem
  // isto, filtro só com semCaixaRegras (Poké Tablet 30th-126,
  // gerado sem categoria) deixava pegar Treinador/Energia, que
  // não têm Caixa de Regras. A IA usa o mesmo cartaCombina.
  if (filtro.semCaixaRegras &&
      !(def.category === 'Pokemon' && !hasRuleBox(state, id))) {
    return false;
  }
  if (filtro.comHabilidade && !(def.abilities || []).length) return false;
  if (filtro.hpMax && (def.hp || 0) > filtro.hpMax) return false;
  if (filtro.tipoPokemon && !(def.types || []).includes(filtro.tipoPokemon) &&
      !(filtro.ouEnergiaBasicaTipo && BASIC_ENERGY[id] === filtro.tipoPokemon)) return false;
  // Estágio vem "Stage1" numa coleção e "Stage 1" noutra: compara
  // sem espaço (Hyper Aroma não achava metade dos Estágio 1).
  if (filtro.estagio &&
      String(def.stage || '').replace(/\s+/g, '') !==
        String(filtro.estagio).replace(/\s+/g, '')) return false;
  if (filtro.megaEx && !isMegaEx(state, id)) return false;
  if (filtro.ex && !isEx(state, id)) return false;
  // Night Stretcher (v0.12): Pokémon OU Energia Básica — sem isto
  // o filtro vazio deixava recuperar o próprio Item do descarte e
  // a IA entrava em loop jogando/recuperando a mesma carta.
  if (filtro.pokemonOuEnergiaBasica &&
      !(def.category === 'Pokemon' || isBasicEnergyId(id))) return false;
  if (filtro.combinacaoSemCaixaEnergiaBasica &&
      !((def.category === 'Pokemon' && !hasRuleBox(state, id)) ||
        isBasicEnergyId(id))) return false;
  if (filtro.combinacaoTipoEnergiaBasicaTipo &&
      !((def.category === 'Pokemon' &&
          (def.types || []).includes(filtro.combinacaoTipoEnergiaBasicaTipo)) ||
        BASIC_ENERGY[id] === filtro.combinacaoTipoEnergiaBasicaTipo)) return false;
  if (filtro.nomeContemQualquer &&
      !filtro.nomeContemQualquer.some((n) => def.name.includes(n))) return false;
  if (filtro.marcador && !temMarcador(state, id, filtro.marcador)) return false;
  if (filtro.resistenciaTipo && !(def.resistances || [])
      .some((r) => canonicalEnergyType(r.type) === filtro.resistenciaTipo)) return false;
  return true;
}
export function searchCandidates(state, i, filtro, origemId, origemInst = null) {
  const p = state.jogadores[i];
  const out = [];
  p.deck.forEach((id, idx) => {
    if (cartaCombina(state, id, filtro, origemId, origemInst)) out.push(idx);
  });
  return out;
}
// Candidatos de uma busca com alternativas de quantidade (Brock:
// até 2 Básicos OU 1 Evolução). Devolve os grupos p/ a escolha
// validar a combinação e a união p/ exibir no modal aprovado.
export function candidatosAlternativas(state, i, acao, origemId = null) {
  const grupos = (acao.alternativas || []).map((alt) => ({
    max: alt.max ?? 1,
    filtro: alt.filtro || {},
    indices: searchCandidates(state, i, alt.filtro || {}, origemId),
  }));
  const uniao = [...new Set(grupos.flatMap((g) => g.indices))]
    .sort((a, b) => a - b);
  return { grupos, uniao };
}
// Seleção válida p/ os grupos? (tudo dentro de um grupo só, sem
// passar do máximo dele). A UI usa a mesma regra p/ bloquear.
export function selecaoValidaAlternativas(grupos, selecionados) {
  return grupos.some((g) => selecionados.length <= g.max &&
    selecionados.every((idx) => g.indices.includes(idx)));
}
// Grupos com limites INDEPENDENTES (v0.15.9, pedido do Guinsilva na
// Rede Grande de Arrasto): seleção única mostrando todos os grupos
// ao mesmo tempo — até 3 Pokémon E até 3 Energias Básicas, um
// limite não interfere no outro (só o grupo cheio bloqueia). É o
// contrário das alternativas do Brock (um grupo OU outro) e da
// combinação compartilhada ("any combination", um limite só p/
// tudo). Vale p/ qualquer efeito com grupos: Rede (descarte),
// Drayton (1 Pokémon + 1 Treinador do topo) e buscas consecutivas
// p/ a mão (Dawn, Colress, Hilda, Larry, Caixa Secreta). Uma carta
// que caiba em dois grupos conta p/ um só: a validade é existir
// atribuição de cada selecionada a um grupo com vaga (matching).
export function selecaoValidaGruposIndependentes(grupos, selecionados) {
  const vagas = grupos.map((g) => g.max);
  const ordem = [...selecionados].sort((a, b) =>
    grupos.filter((g) => g.indices.includes(a)).length -
    grupos.filter((g) => g.indices.includes(b)).length);
  const tenta = (k) => {
    if (k >= ordem.length) return true;
    for (let g = 0; g < grupos.length; g++) {
      if (!vagas[g] || !grupos[g].indices.includes(ordem[k])) continue;
      vagas[g]--;
      if (tenta(k + 1)) return true;
      vagas[g]++;
    }
    return false;
  };
  return tenta(0);
}
// Saneia seleção fora da regra mantendo, na ordem escolhida, o
// máximo que continua válido (motor nunca passa do limite de um
// grupo nem mistura o que não pode).
export function sanearSelecaoGruposIndependentes(grupos, selecionados) {
  const mantidos = [];
  for (const idx of [...new Set(selecionados)]) {
    if (selecaoValidaGruposIndependentes(grupos, [...mantidos, idx])) {
      mantidos.push(idx);
    }
  }
  return mantidos;
}
// Rótulo curto do grupo p/ o contador da tela, derivado do filtro
// (a interface traduz a chave nas 6 línguas).
export function rotuloGrupoFiltro(filtro = {}) {
  if (filtro.basico) return 'grupoBasico';
  if (filtro.evolucao) return 'grupoEvolucao';
  const estagio = String(filtro.estagio || '').replace(/\s+/g, '');
  if (estagio === 'Stage1') return 'grupoEstagio1';
  if (estagio === 'Stage2') return 'grupoEstagio2';
  if (filtro.trainerTypes?.length === 1) {
    return { Item: 'grupoItem', Tool: 'grupoFerramenta',
      Supporter: 'grupoApoiador', Stadium: 'grupoEstadio',
    }[filtro.trainerTypes[0]] || 'grupoTreinador';
  }
  if (filtro.energiaBasica || filtro.energiaBasicaTipos) {
    return 'grupoEnergiaBasica';
  }
  if (filtro.energia) return 'grupoEnergia';
  if (filtro.categoria === 'Trainer') return 'grupoTreinador';
  return 'grupoPokemon';
}
// Candidatos do descarte p/ um filtro (sem os que não voltam).
function candidatosDescarte(state, i, filtro, origemId = null) {
  const p = state.jogadores[i];
  return p.descarte.map((id, idx) => ({ id, idx }))
    .filter(({ id }) => !naoRecuperaDescarte(state, id) &&
      cartaCombina(state, id, filtro || {}, origemId))
    .map(({ idx }) => idx);
}
// IA na busca com alternativas: Evolução se tem o Básico dela em
// campo (evolui já), senão os Básicos (preferindo quem tem evolução
// na mão/deck); sem Básico, a melhor Evolução mesmo assim.
function autoAlternativasPick(state, i, grupos) {
  const p = state.jogadores[i];
  const hp = (idx) => cardDef(state, p.deck[idx])?.hp || 0;
  const emCampo = new Set(allPokemon(p)
    .map((x) => cardDef(state, x.id)?.name).filter(Boolean));
  const grupoEvolucao = grupos.find((g) => g.filtro.evolucao);
  const grupoBasico = grupos.find((g) => g.filtro.basico);
  if (grupoEvolucao) {
    const prontas = grupoEvolucao.indices.filter((idx) =>
      emCampo.has(cardDef(state, p.deck[idx])?.evolveFrom));
    if (prontas.length) {
      return [...prontas].sort((a, b) => hp(b) - hp(a))
        .slice(0, grupoEvolucao.max);
    }
  }
  if (grupoBasico?.indices.length) {
    const evolucoesAcessiveis = new Set([...p.mao, ...p.deck]
      .map((id) => cardDef(state, id)?.evolveFrom).filter(Boolean));
    const valor = (idx) =>
      (evolucoesAcessiveis.has(cardDef(state, p.deck[idx])?.name) ? 1000 : 0) +
      hp(idx);
    return [...grupoBasico.indices].sort((a, b) => valor(b) - valor(a))
      .slice(0, grupoBasico.max);
  }
  const grupo = grupos.find((g) => g.indices.length);
  return grupo
    ? [...grupo.indices].sort((a, b) => hp(b) - hp(a)).slice(0, grupo.max)
    : [];
}
function autoSearchPick(state, i, acao, candidatos) {
  const p = state.jogadores[i];
  if (acao.filtro?.umDeCada) {
    const vistos = new Set(); const picks = [];
    for (const idx of candidatos) {
      const t = BASIC_ENERGY[p.deck[idx]];
      if (!vistos.has(t)) { vistos.add(t); picks.push(idx); }
      if (picks.length >= acao.max) break;
    }
    return picks;
  }
  // IA prefere Pokémon de maior HP / cartas de maior raridade simples.
  const ordenados = [...candidatos].sort((a, b) =>
    (cardDef(state, p.deck[b])?.hp || 0) - (cardDef(state, p.deck[a])?.hp || 0));
  return ordenados.slice(0, acao.max);
}
// Escolha de alvo em campo (1 Pokémon). opcoes: [{uid, carta, dono}]
function escolherAlvo(state, i, choices, ctx, opcoes, auto) {
  if (!opcoes.length) return null;
  const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemon', opcoes, { max: 1 },
    () => [auto(opcoes).uid]);
  const uid = Array.isArray(sel) ? sel[0] : sel;
  return opcoes.find((o) => o.uid === uid) || null;
}
// Alvo opcional em campo (v0.15.9): em vez de perguntar "quer usar
// este efeito?" antes da escolha de alvo (informação pública),
// abre direto a escolha com botão Pular — não escolher alvo já
// expressa a recusa. Seleção vazia/'pular'/inválida = recusou.
function escolherAlvoOpcional(state, i, choices, ctx, opcoes, auto) {
  if (!opcoes.length) return null;
  const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemon', opcoes,
    { max: 1, min: 0, opcional: true }, () => [auto(opcoes).uid]);
  const uid = Array.isArray(sel) ? sel[0] : sel;
  return opcoes.find((o) => o.uid === uid) || null;
}
function opcoesDe(instancias, dono) {
  return instancias.map((inst) => ({ uid: inst.uid, carta: inst.id, dono }));
}

// ---- Qual Energia (auditoria 1.7) ----
// "Discard/move/attach an Energy" é escolha de quem resolve o
// efeito quando as Energias candidatas são distintas (tipo,
// Especial vs. Básica): reusando o modal de Energias
// ('descartarEnergiaSi', carta a carta). Candidatas idênticas
// (mesma Básica do mesmo tipo; mesma Especial) não geram pergunta
// desnecessária, nem quando todas as candidatas são tomadas.
// IA resolve sozinha por uma ordem sensata (modo): descartar a
// própria poupa Especial/dupla e o tipo do Pokémon; descartar/
// tirar do oponente mira Especial/dupla e o tipo dele; mover/
// anexar prefere o tipo que destrava o destino.
function identidadeEnergiaCarta(id) {
  return isBasicEnergyId(id) ? `basica:${BASIC_ENERGY[id]}`
    : `especial:${id}`;
}
function identidadeEnergiaAnexada(e) {
  return isBasicEnergyId(e.id) ? `basica:${e.tipo}`
    : `especial:${e.id}:${e.tipo}:${e.quantidade || 1}:` +
      `${(e.tiposFlexiveis || []).join('/')}`;
}
function pontosEnergiaAuto(state, cand, { modo, inst, destino }) {
  const tipo = cand.energia?.tipo || energyTypeOf(state, cand.carta);
  const basica = isBasicEnergyId(cand.carta);
  const quantidade = cand.energia?.quantidade || 1;
  const tiposInst = inst ? tiposDe(state, inst) : [];
  const tiposDestino = destino ? tiposDe(state, destino) : [];
  let pontos = 0;
  if (modo === 'descartarPropria' || modo === 'recuo') {
    if (basica) pontos += 30;
    if (!tiposInst.includes(tipo)) pontos += 20;
    if (quantidade > 1) pontos -= 25;
    pontos += Math.min(cand.repetidas || 0, 3) * 4;
  } else if (modo === 'descartarOponente' || modo === 'paraMaoOponente') {
    if (!basica) pontos += 30;
    if (tiposInst.includes(tipo)) pontos += 20;
    if (quantidade > 1) pontos += 25;
  } else if (modo === 'moverOponente') {
    if (tiposInst.includes(tipo)) pontos += 20;
    if (!tiposDestino.includes(tipo)) pontos += 20;
    if (!basica) pontos += 10;
  } else if (modo === 'paraMaoPropria') {
    if (!basica) pontos += 20;
    if (tiposInst.includes(tipo)) pontos += 10;
    if (quantidade > 1) pontos += 15;
  } else if (modo === 'anexarOponente') {
    if (!tiposDestino.includes(tipo)) pontos += 20;
    if (basica) pontos += 10;
  } else { // moverPropria / anexar: serve ao destino
    if (destino) {
      const atuais = destino.energias
        .flatMap((e) => Array(e.quantidade || 1).fill(e.tipo));
      const antes = menorFaltaAtaque(state, destino, atuais);
      if (antes && antes !== Infinity) {
        const depois = menorFaltaAtaque(state, destino,
          [...atuais, ...Array(quantidade).fill(tipo)]);
        pontos += Math.max(0, antes - depois) * 40;
      }
    }
    if (tiposDestino.includes(tipo)) pontos += 20;
    if (!basica) pontos += 5;
    if (quantidade > 1) pontos += 10;
  }
  return pontos;
}
// candidatos: [{ indice, carta, identidade, energia?, repetidas? }]
// Retorna os índices escolhidos (n deles, ou menos se não houver).
function escolherEnergias(state, jogador, choices, ctx, candidatos, n,
  { textoChave = 'escolhaEnergiaDescartar', modo = 'descartarPropria',
    inst = null, destino = null } = {}) {
  const total = Math.min(n, candidatos.length);
  if (total <= 0) return [];
  const ordenados = [...candidatos].sort((a, b) =>
    pontosEnergiaAuto(state, b, { modo, inst, destino }) -
    pontosEnergiaAuto(state, a, { modo, inst, destino }) ||
    a.indice - b.indice);
  const auto = ordenados.slice(0, total).map((c) => c.indice);
  // Todas tomadas ou todas idênticas: não há o que perguntar.
  if (total >= candidatos.length ||
      new Set(candidatos.map((c) => c.identidade)).size === 1) {
    return auto;
  }
  // 1 Energia: cópias idênticas aparecem uma vez só no modal.
  let opcoes = candidatos;
  if (total === 1) {
    const vistos = new Set();
    opcoes = candidatos.filter((c) => {
      if (vistos.has(c.identidade)) return false;
      vistos.add(c.identidade);
      return true;
    });
  }
  const sel = pedirEscolha(state, jogador, choices, ctx,
    'descartarEnergiaSi',
    opcoes.map((c) => ({ indice: c.indice, carta: c.carta })),
    { max: total, min: total, textoChave }, () => auto);
  const validos = new Set(candidatos.map((c) => c.indice));
  const escolhidos = [...new Set(Array.isArray(sel) ? sel : [sel])]
    .filter((idx) => validos.has(idx)).slice(0, total);
  for (const idx of auto) {
    if (escolhidos.length >= total) break;
    if (!escolhidos.includes(idx)) escolhidos.push(idx);
  }
  return escolhidos;
}
function candidatosEnergiasAnexadas(inst, filtro = () => true) {
  const contagem = {};
  for (const e of inst.energias) {
    const idt = identidadeEnergiaAnexada(e);
    contagem[idt] = (contagem[idt] || 0) + 1;
  }
  return inst.energias.map((e, idx) => ({ e, idx }))
    .filter(({ e }) => filtro(e))
    .map(({ e, idx }) => ({
      indice: idx, carta: e.id, energia: e,
      identidade: identidadeEnergiaAnexada(e),
      repetidas: contagem[identidadeEnergiaAnexada(e)] - 1,
    }));
}
// Índices das Energias anexadas em inst que o jogador escolhe.
function escolherEnergiasAnexadas(state, jogador, choices, ctx, inst, n,
  opts = {}) {
  const { filtro, ...resto } = opts;
  return escolherEnergias(state, jogador, choices, ctx,
    candidatosEnergiasAnexadas(inst, filtro), n,
    { inst, ...resto });
}
function descartarEnergiasEscolhidas(state, dono, inst, indices, ctx) {
  let descartadas = 0;
  for (const idx of [...indices].sort((a, b) => b - a)) {
    if (descartarEnergiaDe(state, dono, inst, idx, ctx)) descartadas++;
  }
  return descartadas;
}
// Índices numa lista de cartas (mão/descarte/deck) que combinam.
function escolherEnergiasCartas(state, jogador, choices, ctx, lista, n,
  { filtro = () => true, ...opts } = {}) {
  const candidatos = lista.map((id, idx) => ({ id, idx }))
    .filter(({ id }) => filtro(id))
    .map(({ id, idx }) => ({
      indice: idx, carta: id, identidade: identidadeEnergiaCarta(id),
    }));
  return escolherEnergias(state, jogador, choices, ctx, candidatos, n,
    { textoChave: 'escolhaEnergiaAnexar', modo: 'anexar', ...opts });
}
// Auto da IA p/ opções "uid:indice" (descartar de vários seus).
function autoOpcoesEnergiaUid(state, p, opcoes, maximo) {
  return [...opcoes].sort((a, b) => {
    const pontos = (o) => {
      const [uid, idx] = String(o.indice).split(':');
      const inst = findPokemon(p, uid);
      return pontosEnergiaAuto(state,
        { carta: o.carta, energia: inst?.energias[Number(idx)] },
        { modo: 'descartarPropria', inst });
    };
    return pontos(b) - pontos(a);
  }).slice(0, maximo).map((o) => o.indice);
}
function escolherEnergiaCarta(state, jogador, choices, ctx, lista, opts) {
  const [idx] = escolherEnergiasCartas(state, jogador, choices, ctx,
    lista, 1, opts);
  return idx ?? -1;
}
function instPorUid(state, uid) {
  for (let d = 0; d < 2; d++) {
    const inst = findPokemon(state.jogadores[d], uid);
    if (inst) return { inst, dono: d };
  }
  return null;
}

// ---------- Condições de dano extra / contagem ----------
function contarHideSneakDescarte(state, i) {
  return state.jogadores[i].descarte.filter((id) =>
    habilidadesDef(state, id).some((h) => h.passiva === 'previneEfeitos')).length;
}
function condicaoVerdadeira(state, i, origem, condicao) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  switch (condicao) {
    case 'ativoOponenteEvolucao': return Boolean(opp.ativo && isEvolution(state, opp.ativo.id));
    case 'ativoOponenteComDano': return Boolean(opp.ativo && opp.ativo.dano > 0);
    case 'ativoOponenteEx': return Boolean(opp.ativo && isEx(state, opp.ativo.id));
    case 'ativoOponenteMetal': return Boolean(opp.ativo && tiposDe(state, opp.ativo).includes('Metal'));
    case 'ativoOponenteConfuso': return Boolean(opp.ativo?.condicoes.confuso);
    case 'ativoOponenteConfusoInvertido': return !opp.ativo?.condicoes.confuso;
    case 'ativoOponenteCondicao': return Boolean(opp.ativo &&
      Object.keys(opp.ativo.condicoes).length);
    case 'premiosOponenteAte4': return opp.premios.length <= 4;
    case 'premiosOponenteAte3': return opp.premios.length <= 3;
    case 'premiosOponenteAte2': return opp.premios.length <= 2;
    case 'premiosOponenteAte1': return opp.premios.length <= 1;
    case 'premiosOponenteExatamente1': return opp.premios.length === 1;
    case 'estadioLendario': return Boolean(state.estadio &&
      /legendary|lenda/i.test(cardDef(state, state.estadio)?.name || ''));
    case 'evoluiuNesteTurno': return Boolean(origem && origem.evoluiuTurno === state.turno);
    case 'curouNesteTurno': return Boolean(origem && origem.curouContagem === state.contagemTurnos);
    case 'maoVazia': return p.mao.length === 0;
    case 'bancoComDano': return p.banco.some((b) => b.dano > 0);
    case 'todosBancoComDano':
      return p.banco.length > 0 && p.banco.every((b) => b.dano > 0);
    case 'ativoOponenteEx': return Boolean(opp.ativo && isEx(state, opp.ativo.id));
    case 'siQueimadoOuEnvenenado':
      return Boolean(origem?.condicoes?.queimado || origem?.condicoes?.envenenado);
    case 'ativoOponenteNaoQueimado':
      return !opp.ativo?.condicoes?.queimado;
    case 'energiaEmJogoMinimo3':
      return allPokemon(p).reduce((acc, x) => acc + x.energias.length, 0) >= 3;
    case 'bancoComEnergiaSombriaEspecial': return p.banco.some((b) =>
      b.energias.some((e) => e.id === 'me05-083'));
    case 'doisContadoresOuMais': return Boolean(origem && origem.dano >= 20);
    case 'siComDano': return Boolean(origem && origem.dano > 0);
    case 'defensorComDano': return Boolean(opp.ativo && opp.ativo.dano > 0);
    case 'energiaExtra2': return Boolean(origem && origem.energias.length >= 5);
    case 'hideSneakDescarte4': return contarHideSneakDescarte(state, i) >= 4;
    case 'hideSneakDescarte6': return contarHideSneakDescarte(state, i) >= 6;
    case 'hideSneakDescarte13': return contarHideSneakDescarte(state, i) >= 13;
    // v0.9: condições genéricas p/ coleções me01-me04/sv05-sv10
    case 'siSemDano': return Boolean(origem && origem.dano === 0);
    case 'ativoOponenteBasico': return Boolean(opp.ativo && isBasicPokemon(state, opp.ativo.id));
    case 'ativoOponenteEstagio1': return Boolean(opp.ativo && estagioDe(state, opp.ativo.id) === 'Stage1');
    case 'ativoOponenteEstagio2': return Boolean(opp.ativo && estagioDe(state, opp.ativo.id) === 'Stage2');
    case 'ativoOponenteExOuV': return Boolean(opp.ativo &&
      (isEx(state, opp.ativo.id) || /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, opp.ativo.id)?.name || '')));
    case 'siComFerramenta': return Boolean(origem?.ferramenta);
    case 'siComEnergiaEspecial': return Boolean(origem?.energias.some((e) => !isBasicEnergyId(e.id)));
    case 'siSemEnergia': return Boolean(origem && origem.energias.length === 0);
    case 'estadioEmJogo': return Boolean(state.estadio);
    case 'semEstadio': return !state.estadio;
    case 'koUltimoTurnoOponente': return Boolean(p.koNoUltimoTurnoOponente);
    case 'ativoOponenteSemRecuo': return Boolean(opp.ativo && retreatCost(state, opp.ativo) === 0);
    case 'maoIgualOponente': return p.mao.length === opp.mao.length;
    case 'maisPremiosQueOponente': return p.premios.length > opp.premios.length;
    case 'menosPremiosQueOponente': return p.premios.length < opp.premios.length;
    default: {
      let m = condicao.match(/^hpRestanteSiAte:(\d+)$/);
      if (m) return Boolean(origem &&
        remainingHp(state, origem) <= Number(m[1]));
      m = condicao.match(/^hideSneakDescarte(\d+)$/);
      if (m) return contarHideSneakDescarte(state, i) >= Number(m[1]);
      m = condicao.match(/^ativoOponenteCondicao:(.+)$/);
      if (m) return Boolean(opp.ativo?.condicoes[m[1]]);
      m = condicao.match(/^premiosPropiosAte(\d+)$/);
      if (m) return p.premios.length <= Number(m[1]);
      m = condicao.match(/^premiosOponenteExatamente(\d+)$/);
      if (m) return opp.premios.length === Number(m[1]);
      m = condicao.match(/^bancoProprio(\d+)OuMais$/);
      if (m) return p.banco.length >= Number(m[1]);
      m = condicao.match(/^maoExatamente(\d+)$/);
      if (m) return p.mao.length === Number(m[1]);
      m = condicao.match(/^maoDiferenteDe(\d+)$/);
      if (m) return p.mao.length !== Number(m[1]);
      m = condicao.match(/^cartaNoDescarte:(.+)$/);
      if (m) return p.descarte.some((id) => cardDef(state, id)?.name === m[1]);
      if (condicao === 'bancoComDano') return p.banco.some((b) => b.dano > 0);
      if (condicao === 'moveuBancoAtivoEsteTurno') {
        return origem?.moveuParaAtivoContagem === state.contagemTurnos;
      }
      m = condicao.match(/^premiosPropriosExatamente(\d+)$/);
      if (m) return p.premios.length === Number(m[1]);
      if (condicao === 'estadioSeu') return Boolean(state.estadio) &&
        state.estadioDono === i;
      m = condicao.match(/^evoluiuDeNomeEsteTurno:(.+)$/);
      if (m) return Boolean(origem && origem.evoluiuTurno === state.turno &&
        origem.pilha.length &&
        cardDef(state, origem.pilha[origem.pilha.length - 1])?.name === m[1]);
      m = condicao.match(/^ativoOponenteTipo:(.+)$/);
      if (m) return Boolean(opp.ativo && tiposDe(state, opp.ativo).includes(m[1]));
      m = condicao.match(/^koNomeUltimoTurno:(.+)$/);
      if (m) return (p.koNomesUltimoTurnoOponente || [])
        .some((nome) => nome.includes(m[1]));
      m = condicao.match(/^siComEnergiaNome:(.+)$/);
      if (m) return Boolean(origem?.energias.some((e) =>
        cardDef(state, e.id)?.name === m[1]));
      m = condicao.match(/^siEnergiaTipoMinimo:(.+):(\d+)$/);
      if (m) return Boolean(origem && origem.energias
        .filter((e) => e.tipo === m[1]).length >= Number(m[2]));
      m = condicao.match(/^oponenteTipoEmJogo:(.+)$/);
      if (m) return allPokemon(opp).some((x) => tiposDe(state, x).includes(m[1]));
      m = condicao.match(/^nomeBanco:(.+)$/);
      if (m) return p.banco.some((b) =>
        (cardDef(state, b.id)?.name || '').includes(m[1]));
      if (condicao === 'mesmaEnergiaAtivos') {
        return Boolean(p.ativo && opp.ativo &&
          p.ativo.energias.length === opp.ativo.energias.length);
      }
      m = condicao.match(/^nomesBanco:(.+)$/);
      if (m) return m[1].split('+').every((nome) =>
        p.banco.some((b) => cardDef(state, b.id)?.name === nome));
      m = condicao.match(/^usouAtaqueUltimoTurno:(.+)$/);
      if (m) return state.ultimoAtaque?.jogador === i &&
        state.ultimoAtaque?.nome === m[1] &&
        state.ultimoAtaque?.contagem === state.contagemTurnos - 2;
      m = condicao.match(/^premiosOponenteNaoEntre:(\d+):(\d+)$/);
      if (m) return !(opp.premios.length >= Number(m[1]) &&
        opp.premios.length <= Number(m[2]));
      m = condicao.match(/^nomeNaoBanco:(.+)$/);
      if (m) return !p.banco.some((b) => cardDef(state, b.id)?.name === m[1]);
      m = condicao.match(/^estagio2TipoBanco:(.+)$/);
      if (m) return p.banco.some((b) =>
        estagioDe(state, b.id) === 'Stage2' &&
        tiposDe(state, b).includes(m[1]));
      m = condicao.match(/^premiosOponenteAte(\d+)$/);
      if (m) return opp.premios.length <= Number(m[1]);
      m = condicao.match(/^jogouCartaTurno:(.+)$/);
      if (m) return (p.cartasJogadasTurno || []).includes(m[1]);
      if (condicao === 'mesmoTipoEmJogo') {
        const tiposSeus = new Set(allPokemon(p).flatMap((x) => tiposDe(state, x)));
        return allPokemon(opp).some((x) =>
          tiposDe(state, x).some((t) => tiposSeus.has(t)));
      }
      if (condicao === 'ativoOponenteFerramenta') {
        return Boolean(opp.ativo && ferramentasDe(opp.ativo).length);
      }
      if (condicao === 'maoDiferenteOponente') return p.mao.length !== opp.mao.length;
      m = condicao.match(/^maoOponenteAte(\d+)$/);
      if (m) return opp.mao.length <= Number(m[1]);
      m = condicao.match(/^bancoNomeComDano:(.+)$/);
      if (m) return p.banco.some((b) =>
        cardDef(state, b.id)?.name === m[1] && b.dano > 0);
      if (condicao === 'maisEnergiaQueAtivoOponente') {
        return Boolean(origem && opp.ativo &&
          origem.energias.length > opp.ativo.energias.length);
      }
      m = condicao.match(/^recuoAtivoOponenteMinimo(\d+)$/);
      if (m) return Boolean(opp.ativo &&
        (cardDef(state, opp.ativo.id)?.retreat || 0) >= Number(m[1]));
      if (condicao === 'deckAte3') return p.deck.length <= 3;
      m = condicao.match(/^deckAte(\d+)$/);
      if (m) return p.deck.length <= Number(m[1]);
      m = condicao.match(/^bancoOponenteMinimo(\d+)$/);
      if (m) return opp.banco.length >= Number(m[1]);
      m = condicao.match(/^tipoBancoSeu:(.+)$/);
      if (m) return p.banco.some((b) => tiposDe(state, b).includes(m[1]));
      m = condicao.match(/^marcadorBancoSeu:(.+)$/);
      if (m) return p.banco.some((b) => temMarcador(state, b, m[1]));
      m = condicao.match(/^marcadorEmJogoSeu:(.+)$/);
      if (m) return algumMarcadorEmJogo(state, i, m[1]);
      m = condicao.match(/^outroMarcadorAtacouUltimoTurno:(.+)$/);
      if (m) return state.ultimoAtaque?.jogador === i &&
        state.ultimoAtaque?.contagem === state.contagemTurnos - 2 &&
        state.ultimoAtaque?.uid !== origem?.uid &&
        temMarcador(state, state.ultimoAtaque?.cartaId, m[1]);
      m = condicao.match(/^energiaTipoEmJogo(\d+):(.+)$/);
      if (m) return allPokemon(p).reduce((soma, x) =>
        soma + x.energias.filter((e) => e.tipo === m[2]).length, 0) >= Number(m[1]);
      m = condicao.match(/^marcadorOponenteEmJogo:(.+)$/);
      if (m) return algumMarcadorEmJogo(state, 1 - i, m[1]);
      m = condicao.match(/^ativoOponenteMarcador:(.+)$/);
      if (m) return Boolean(opp.ativo && temMarcador(state, opp.ativo, m[1]));
      if (condicao === 'siEnvenenado') {
        return Boolean(origem?.condicoes?.envenenado);
      }
      m = condicao.match(/^bancoProprioAte(\d+)$/);
      if (m) return p.banco.length <= Number(m[1]);
      if (condicao === 'ativoOponenteSemDano') {
        return Boolean(opp.ativo && opp.ativo.dano === 0);
      }
      if (condicao === 'ativoOponenteNaoEx') {
        return Boolean(opp.ativo && !isEx(state, opp.ativo.id));
      }
      m = condicao.match(/^ativoOponenteResistenciaTipo:(.+)$/);
      if (m) return Boolean(opp.ativo &&
        (cardDef(state, opp.ativo.id)?.resistances || [])
          .some((r) => canonicalEnergyType(r.type) === m[1]));
      m = condicao.match(/^naoJogouCartaTurno:(.+)$/);
      if (m) return !(p.cartasJogadasTurno || []).includes(m[1]);
      m = condicao.match(/^energiaBasicaTipoDescarteMinimo:(.+):(\d+)$/);
      if (m) return p.descarte.filter((id) =>
        BASIC_ENERGY[id] === m[1]).length >= Number(m[2]);
      if (condicao === 'ativoOponenteComEnergiaEspecial') {
        return Boolean(opp.ativo && opp.ativo.energias
          .some((e) => !isBasicEnergyId(e.id)));
      }
      return false;
    }
  }
}
function contagemDano(state, i, origem, fonte) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (fonte?.startsWith('energiaTipoSi:')) {
    const tipo = fonte.slice('energiaTipoSi:'.length);
    return origem ? origem.energias.filter((e) => e.tipo === tipo).length : 0;
  }
  if (fonte?.startsWith('energiaTipoTodosSeus:')) {
    const tipo = fonte.slice('energiaTipoTodosSeus:'.length);
    return allPokemon(p).reduce((s, x) =>
      s + x.energias.filter((e) => e.tipo === tipo).length, 0);
  }
  if (fonte?.startsWith('pokemonNomeSeus:')) {
    const nome = fonte.slice('pokemonNomeSeus:'.length);
    return allPokemon(p).filter((x) =>
      (cardDef(state, x.id)?.name || '').includes(nome)).length;
  }
  switch (fonte) {
    case 'energiaOponenteAtivo': return opp.ativo ? opp.ativo.energias.length : 0;
    case 'oponenteComHabilidade':
      return allPokemon(opp).filter((x) => (cardDef(state, x.id)?.abilities || []).length &&
        !habilidadesSuprimidas(state, x)).length;
    case 'energiaOponenteTotal':
      return allPokemon(opp).reduce((s, x) => s + x.energias.length, 0);
    case 'cartasMaoOponente': return opp.mao.length;
    case 'seusPokemon': return allPokemon(p).length;
    case 'bancoOponente': return opp.banco.length;
    case 'bancosAmbos': return p.banco.length + opp.banco.length;
    case 'contadoresSi': return origem ? Math.floor(origem.dano / 10) : 0;
    case 'contadoresAtivoOponente': return opp.ativo ? Math.floor(opp.ativo.dano / 10) : 0;
    case 'energiaFogoEletricoSeus':
      return allPokemon(p).reduce((s, x) =>
        s + x.energias.filter((e) => ['Fire', 'Lightning'].includes(e.tipo)).length, 0);
    case 'bancoComEnergiaFogo':
      return p.banco.filter((b) => b.energias.some((e) => e.tipo === 'Fire')).length;
    case 'bancoAntique':
      return p.banco.filter((b) => /Antique/.test(cardDef(state, b.id)?.name || '')).length;
    case 'recuoAtivoOponente':
      return opp.ativo ? Math.min(retreatCost(state, opp.ativo), 10) : 0;
    case 'energiaEletricaSi':
      return origem ? origem.energias.filter((e) => e.tipo === 'Lightning').length : 0;
    case 'energiaAguaSi':
      return origem ? origem.energias.filter((e) => e.tipo === 'Water').length : 0;
    // v0.9: fontes genéricas
    case 'energiaSi': return origem ? origem.energias.length : 0;
    case 'energiaTodos': return [...allPokemon(p), ...allPokemon(opp)]
      .reduce((s, x) => s + x.energias.length, 0);
    case 'premiosTomados': return premiosTomadosDe(state, i);
    case 'premiosRestantesProprios': return p.premios.length;
    case 'ferramentasSeus': return allPokemon(p)
      .reduce((soma, x) => soma + ferramentasDe(x).length, 0);
    case 'ferramentasTodos': return [...allPokemon(p), ...allPokemon(opp)]
      .reduce((soma, x) => soma + ferramentasDe(x).length, 0);
    case 'contadoresTodosOponente': return allPokemon(opp)
      .reduce((s, x) => s + Math.floor(x.dano / 10), 0);
    case 'contadoresTodosSeus': return allPokemon(p)
      .reduce((s, x) => s + Math.floor(x.dano / 10), 0);
    case 'bancoSeuComDano': return p.banco.filter((b) => b.dano > 0).length;
    case 'bancoSeu': return p.banco.length;
    case 'cartasMaoPropria': return p.mao.length;
    case 'pokemonOponente': return allPokemon(opp).length;
    case 'energiaAtivoOponente': return opp.ativo?.energias.length || 0;
    case 'energiaAtivosAmbos': return (p.ativo?.energias.length || 0) +
      (opp.ativo?.energias.length || 0);
    default: {
      let mm = fonte.match(/^contadoresBancoNome:(.+)$/);
      if (mm) return p.banco.filter((b) =>
        cardDef(state, b.id)?.name === mm[1])
        .reduce((soma, b) => soma + Math.floor(b.dano / 10), 0);
      if (fonte === 'estagio2Banco') {
        return p.banco.filter((b) =>
          estagioDe(state, b.id) === 'Stage2').length;
      }
      if (fonte === 'energiaBasicaDescarteOponente') {
        return opp.descarte.filter((id) => isBasicEnergyId(id)).length;
      }
      if (fonte === 'recuoAtivoOponenteImpresso') {
        return opp.ativo ? (cardDef(state, opp.ativo.id)?.retreat || 0) : 0;
      }
      mm = fonte.match(/^energiaTipoNomeSeus:(.+):(.+)$/);
      if (mm) return allPokemon(p)
        .filter((x) => (cardDef(state, x.id)?.name || '').includes(mm[2]))
        .reduce((soma, x) => soma + x.energias
          .filter((e) => e.tipo === mm[1]).length, 0);
      mm = fonte.match(/^cartasNomeDescarte:(.+)$/);
      if (mm) return p.descarte.filter((id) =>
        cardDef(state, id)?.name === mm[1]).length;
      mm = fonte.match(/^apoiadorNomeDescarte:(.+)$/);
      if (mm) return p.descarte.filter((id) =>
        cardDef(state, id)?.trainerType === 'Supporter' &&
        (cardDef(state, id)?.name || '').includes(mm[1])).length;
      mm = fonte.match(/^pokemonNomeAmbos:(.+)$/);
      if (mm) {
        const nomes = mm[1].split('|');
        return [...allPokemon(p), ...allPokemon(opp)].filter((x) =>
          nomes.some((nome) => (cardDef(state, x.id)?.name || '').includes(nome))).length;
      }
      if (fonte === 'condicoesAtivoOponente') {
        return opp.ativo ? Object.keys(opp.ativo.condicoes).length : 0;
      }
      mm = fonte.match(/^pokemonComAtaqueNome:(.+)$/);
      if (mm) return allPokemon(p).filter((x) =>
        (cardDef(state, x.id)?.attacks || []).some((a) => a.name === mm[1])).length;
      mm = fonte.match(/^pokemonNomeComDano:(.+)$/);
      if (mm) return allPokemon(p).filter((x) =>
        (cardDef(state, x.id)?.name || '').includes(mm[1]) && x.dano > 0).length;
      mm = fonte.match(/^energiaTipoTodosOponente:(.+)$/);
      if (mm) return allPokemon(opp).reduce((soma, x) =>
        soma + x.energias.filter((e) => e.tipo === mm[1]).length, 0);
      if (fonte === 'seusComDano') {
        return allPokemon(p).filter((x) => x.dano > 0).length;
      }
      if (fonte === 'energiaEspecialSi') {
        return origem ? origem.energias.filter((e) => !isBasicEnergyId(e.id)).length : 0;
      }
      mm = fonte.match(/^bancoNome:(.+)$/);
      if (mm) return p.banco.filter((x) =>
        (cardDef(state, x.id)?.name || '').includes(mm[1])).length;
      mm = fonte.match(/^pokemonNomesSeus:(.+)$/);
      if (mm) {
        const nomes = mm[1].split('|');
        return allPokemon(p).filter((x) =>
          nomes.includes(cardDef(state, x.id)?.name)).length;
      }
      if (fonte === 'energiaEspecialTodosOponente') {
        return allPokemon(opp).reduce((soma, x) =>
          soma + x.energias.filter((e) => !isBasicEnergyId(e.id)).length, 0);
      }
      if (fonte === 'premiosOponenteTomados') return premiosTomadosDe(state, 1 - i);
      if (fonte === 'premiosRestantesSeus') return p.premios.length;
      if (fonte === 'energiaDefensor') return opp.ativo?.energias.length || 0;
      mm = fonte.match(/^energiaTipoTodosSeus:(.+)$/);
      if (mm) return allPokemon(p).reduce((soma, x) =>
        soma + x.energias.filter((e) => e.tipo === mm[1]).length, 0);
      if (fonte === 'tiposEnergiaBasicaTodosSeus') {
        const tipos = new Set();
        for (const x of allPokemon(p)) {
          for (const e of x.energias) {
            if (isBasicEnergyId(e.id)) tipos.add(e.tipo);
          }
        }
        return tipos.size;
      }
      if (fonte === 'bancoHpMax30') {
        return p.banco.filter((b) => hpMax(state, b) === 30).length;
      }
      if (fonte === 'premiosTomadosUltimoTurno') {
        return opp.premiosTomadosUltimoTurnoCompleto || 0;
      }
      if (fonte === 'energiaBasicaSi') {
        return origem ? origem.energias.filter((e) => isBasicEnergyId(e.id)).length : 0;
      }
      if (fonte === 'energiaTodosOponente') {
        return allPokemon(opp).reduce((soma, x) => soma + x.energias.length, 0);
      }
      mm = fonte.match(/^energiaTipoSi:(.+)$/);
      if (mm) return origem ? origem.energias
        .filter((e) => e.tipo === mm[1]).length : 0;
      mm = fonte.match(/^pokemonDescarteComAtaqueNome:(.+)$/);
      if (mm) return p.descarte.filter((id) =>
        ehPokemonForaDeJogo(state, id) &&
        (cardDef(state, id)?.attacks || [])
          .some((a) => a.name === mm[1])).length;
      if (fonte === 'itensDescarteOponente') {
        return opp.descarte.filter((id) =>
          cardDef(state, id)?.trainerType === 'Item').length;
      }
      if (fonte === 'evolucoesSeus') {
        return allPokemon(p).filter((x) => isEvolution(state, x.id)).length;
      }
      if (fonte === 'treinadoresMaoOponente') {
        return opp.mao.filter((id) =>
          cardDefForaDeJogo(state, id)?.category === 'Trainer').length;
      }
      return 0;
    }
  }
}

// ---------- Anexar Energia do descarte (Magneton e afins, v0.11.3) --
// Quantas Energias ainda faltam p/ pagar um custo (tipo específico
// importa; Incolor aceita qualquer uma).
function faltamParaCustoTipos(tiposAnexados, custo) {
  const pool = [...tiposAnexados];
  let faltam = 0;
  for (const c of custo || []) {
    if (c === 'Colorless') continue;
    const idx = pool.indexOf(c);
    if (idx >= 0) pool.splice(idx, 1);
    else faltam++;
  }
  const incolores = (custo || []).filter((c) => c === 'Colorless').length;
  return faltam + Math.max(0, incolores - pool.length);
}
// Menor falta entre os ataques do Pokémon com os tipos dados.
function menorFaltaAtaque(state, inst, tipos) {
  let menor = Infinity;
  for (const { atkIdx } of ataquesDisponiveis(state, inst)) {
    const custo = attackCost(state, inst, atkIdx);
    if (!custo) continue;
    menor = Math.min(menor, faltamParaCustoTipos(tipos, custo));
  }
  return menor;
}
// Alvos e Energias de 'anexarEnergiaDescarteTipoSeus'. Com
// nocauteiaSi, o próprio Pokémon NÃO é alvo útil: a Energia iria
// para o descarte junto com ele no nocaute (era o bug do Magneton
// da IA: anexava nele mesmo e não ganhava nada).
function alvosAnexarDescarte(state, i, origem, acao) {
  const p = state.jogadores[i];
  return allPokemon(p).filter((x) =>
    (!acao.tipoPokemon || tiposDe(state, x).includes(acao.tipoPokemon)) &&
    !(acao.nocauteiaSi && x === origem));
}
function energiasDescarteAnexaveis(state, i, acao) {
  return state.jogadores[i].descarte.filter((id) =>
    acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
      : isBasicEnergyId(id));
}
// Benefício real de anexar do descarte: simula a melhor distribuição
// (cada Energia no alvo em que ela reduz a falta p/ algum ataque) e
// conta quantas Energias de fato destravam/aproximam um ataque.
// -> { uteis, energias, alvos }
export function beneficioAnexarEnergiaDescarte(state, i, origem, acao) {
  const energias = energiasDescarteAnexaveis(state, i, acao);
  const alvos = alvosAnexarDescarte(state, i, origem, acao);
  const tiposPorAlvo = new Map(alvos.map((x) =>
    [x, x.energias.flatMap((e) => Array(e.quantidade || 1).fill(e.tipo))]));
  const pool = energias.map((id) => energyTypeOf(state, id));
  let uteis = 0;
  for (let k = 0; k < (acao.max || 1) && pool.length; k++) {
    let melhor = null;
    for (const alvo of alvos) {
      const antes = menorFaltaAtaque(state, alvo, tiposPorAlvo.get(alvo));
      if (!antes || antes === Infinity) continue;
      pool.forEach((tipo, idx) => {
        const depois = menorFaltaAtaque(state, alvo,
          [...tiposPorAlvo.get(alvo), tipo]);
        if (depois < antes && (!melhor || depois < melhor.depois)) {
          melhor = { alvo, idx, tipo, depois };
        }
      });
    }
    if (!melhor) break;
    tiposPorAlvo.get(melhor.alvo).push(melhor.tipo);
    pool.splice(melhor.idx, 1);
    uteis++;
  }
  return { uteis, energias: energias.length, alvos: alvos.length };
}
// Auto-nocaute vale a pena p/ a IA? (Magneton sv08-059 e qualquer
// ação futura com nocauteiaSi.) Não vale sem benefício real, sem
// substituto em campo (perde na hora) ou entregando ao oponente o
// último Prêmio de que ele precisa p/ vencer.
export function autoNocauteValeAPena(state, i, origem, acao) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (!origem) return false;
  if (allPokemon(p).length < 2) return false;
  if (opp.premios.length <= prizeValue(state, origem)) return false;
  if (acao.tipo === 'anexarEnergiaDescarteTipoSeus') {
    return beneficioAnexarEnergiaDescarte(state, i, origem, acao).uteis > 0;
  }
  return true;
}

// v0.12: Neutralization Zone / Poké Vital A não voltam do descarte
// para a mão nem para o deck (flag na definição do Treinador).
function naoRecuperaDescarte(state, id) {
  return Boolean(effectDef(state, id)?.treinador?.naoRecuperaDescarte);
}

// ---------- Execução de ações de efeito ----------
// ctx: { danoBase, danoExtra, ataqueIndex, atacante, precisaPromover,
//        semDanoPrincipal, ignorarEfeitosDefensor, ignorarFraqueza,
//        ignorarResistencia, moedas, devolverParaMao, escolhaIdx }
function buscarBancoAcao() {
  return { tipo: 'buscarNoDeck', max: 1,
    filtro: { categoria: 'Pokemon' }, destino: 'banco', bancoQualquer: true };
}
// Buscas consecutivas p/ a mão com grupos independentes (Dawn:
// Básico + Estágio 1 + Estágio 2; Colress: Estádio + Energia;
// Hilda: Evolução + Energia; Larry: Pokémon + Apoiador + Energia
// Básica; Caixa Secreta: Item + Ferramenta + Apoiador + Estádio):
// seleção ÚNICA com o limite de cada grupo, em vez de um modal
// atrás do outro (v0.15.9). Embaralha uma vez só, como uma busca.
function buscaGruposIndependentes(state, i, origem, grupoAcoes, choices, ctx) {
  const p = state.jogadores[i];
  const grupos = grupoAcoes.map((a) => ({
    max: a.max,
    indices: searchCandidates(state, i, a.filtro || {}, origem?.id, origem),
    rotuloChave: rotuloGrupoFiltro(a.filtro || {}),
  }));
  const uniao = [...new Set(grupos.flatMap((g) => g.indices))]
    .sort((a, b) => a - b);
  let escolhidos = [];
  if (uniao.length) {
    const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
      uniao.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
      { max: grupos.reduce((soma, g) => soma + g.max, 0), min: 0,
        acao: 'pegar', modoGrupos: 'independentes', grupos },
      () => {
        const pegos = [];
        grupoAcoes.forEach((a, g) => {
          const livres = grupos[g].indices
            .filter((idx) => !pegos.includes(idx));
          pegos.push(...autoSearchPick(state, i, a, livres)
            .slice(0, a.max));
        });
        return pegos;
      });
    escolhidos = sanearSelecaoGruposIndependentes(grupos,
      (Array.isArray(sel) ? sel : [sel])
        .filter((idx) => uniao.includes(idx)));
  }
  const cartas = [...escolhidos].sort((a, b) => b - a)
    .map((idx) => p.deck.splice(idx, 1)[0]);
  for (const id of cartas.reverse()) {
    pegarBuscadaParaMao(state, p, i, id, true, ctx);
  }
  shuffle(state, p.deck);
}
function buscaAgrupavel(acao) {
  return acao.tipo === 'buscarNoDeck' &&
    (acao.destino === 'mao' || acao.destino === undefined) &&
    acao.max != null && !acao.filtro?.umDeCada &&
    Object.keys(acao).every((k) =>
      ['tipo', 'max', 'filtro', 'destino'].includes(k));
}
function runActions(state, i, origem, acoes, choices, ctx) {
  if (!ctx.cartaId && origem?.id) ctx.cartaId = origem.id;
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  for (let ai = 0; ai < acoes.length; ai++) {
    const acao = acoes[ai];
    // Duas ou mais buscas seguidas p/ a mão viram seleção única
    // com limites independentes por grupo (v0.15.9).
    if (buscaAgrupavel(acao) && ai + 1 < acoes.length &&
        buscaAgrupavel(acoes[ai + 1])) {
      const grupo = [acao];
      while (ai + 1 < acoes.length && buscaAgrupavel(acoes[ai + 1])) {
        grupo.push(acoes[++ai]);
      }
      buscaGruposIndependentes(state, i, origem, grupo, choices, ctx);
      continue;
    }
    switch (acao.tipo) {
      case 'comprar': comprarCartas(state, i, acao.n); break;
      case 'comprarAte': {
        // "Compre até ter X" sem "pode" é obrigatório (Iris, Jirachi ex,
        // Pikachu Tropical Vibes, Delphox): sem pergunta. Só pergunta
        // quando o texto diz "você pode comprar até ter X" (opcional).
        const falta = Math.max(0, acao.n - p.mao.length);
        if (falta) {
          if (!p.ia && acao.opcional) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, acao: 'comprar', n: acao.n, opcional: true },
              () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          comprarCartas(state, i, falta);
        }
        break;
      }
      case 'comprarSePremiosOponenteAte':
        if (opp.premios.length <= acao.maxPremios) comprarCartas(state, i, acao.n);
        break;
      case 'comprarPorMegaExOponente':
        comprarCartas(state, i,
          allPokemon(opp).filter((x) => isMegaEx(state, x.id)).length);
        break;
      case 'buscarAlternativas': {
        // Busca com alternativas de quantidade (Busca do Brock:
        // até 2 Básicos OU 1 Evolução). Um modal só, com os grupos
        // p/ a UI bloquear mistura/além do máximo; o motor valida
        // de novo na confirmação (nunca mistura, nunca passa).
        const { grupos, uniao } =
          candidatosAlternativas(state, i, acao, origem?.id);
        let escolhidos = [];
        if (uniao.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            uniao.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: Math.max(...grupos.map((g) => g.max)), min: 0,
              acao: 'pegar',
              grupos: grupos.map((g) => ({ max: g.max, indices: g.indices })),
              ...(acao.textoEscolha ? { textoChave: acao.textoEscolha } : {}) },
            () => autoAlternativasPick(state, i, grupos));
          escolhidos = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => uniao.includes(idx));
          if (!selecaoValidaAlternativas(grupos, escolhidos)) {
            // Saneia p/ a melhor combinação válida contida na
            // seleção (mais cartas; empate = grupo de máximo menor,
            // ex.: Básico+Evolução fica com a Evolução).
            let melhor = [];
            for (const g of [...grupos].sort((a, b) => a.max - b.max)) {
              const dentro = escolhidos
                .filter((idx) => g.indices.includes(idx)).slice(0, g.max);
              if (dentro.length > melhor.length) melhor = dentro;
            }
            escolhidos = melhor;
          }
        }
        const cartasAlt = [...escolhidos].sort((a, b) => b - a)
          .map((idx) => p.deck.splice(idx, 1)[0]);
        for (const id of cartasAlt) {
          if (acao.destino === 'banco' &&
              (isBasicPokemon(state, id) || acao.bancoQualquer) &&
              p.banco.length < limiteBanco(state, i)) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          } else {
            // Alternativas sempre têm filtro (Brock: revela p/ a
            // mão); destino público (Banco) que falhou e caiu na
            // mão também revela + nomeia, em vez de entrar secreta
            // (grupo 5).
            pegarBuscadaParaMao(state, p, i, id, true, ctx);
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'buscarNoDeck': {
        const candidatos = searchCandidates(state, i, acao.filtro || {},
          origem?.id, origem);
        let escolhidos = [];
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: acao.max ?? candidatos.length, min: 0,
              acao: 'pegar' },
            () => autoSearchPick(state, i, acao, candidatos));
          escolhidos = (Array.isArray(sel) ? sel : [sel])
            .filter((idx) => candidatos.includes(idx));
        }
        escolhidos = [...new Set(escolhidos)].sort((a, b) => b - a)
          .slice(0, acao.max ?? escolhidos.length);
        if (acao.filtro?.umDeCada) {
          const vistos = new Set();
          escolhidos = escolhidos.filter((idx) => {
            const t = BASIC_ENERGY[p.deck[idx]];
            if (vistos.has(t)) return false;
            vistos.add(t); return true;
          });
        }
        const cartas = escolhidos.map((idx) => p.deck.splice(idx, 1)[0]);
        // Destino "anexarEscolhido": 1 alvo para todas (Misty's Vitality).
        let alvoAnexar = null;
        if (acao.destino === 'anexarEscolhido' && cartas.length) {
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(allPokemon(p), i),
            (ops) => ops[0]);
          alvoAnexar = op && findPokemon(p, op.uid);
        }
        for (const id of cartas) {
          if (acao.destino === 'anexarBancoTipo') {
            const bancoTipo = p.banco.filter((b) =>
              tiposDe(state, b).includes(acao.tipoPokemon));
            if (bancoTipo.length) {
              const op = escolherAlvo(state, i, choices, ctx, opcoesDe(bancoTipo, i),
                (ops) => ops[0]);
              const alvo = op && findPokemon(p, op.uid);
              if (alvo) {
                anexarEnergia(state, i, alvo, id);
                log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
                if (acao.contadoresNoAlvo) aplicarDano(state, {
                  atacante: origem, atacanteDono: i, defensor: alvo,
                  defensorDono: i, dano: acao.contadoresNoAlvo * 10,
                  contadores: true, ctx,
                });
              } else pegarBuscadaParaMao(state, p, i, id, true, ctx);
            } else pegarBuscadaParaMao(state, p, i, id, true, ctx);
          } else if (acao.destino === 'anexarBancoEscolhido' && p.banco.length) {
            const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
              (ops) => ops[0]);
            const alvo = op && findPokemon(p, op.uid);
            if (alvo) {
              anexarEnergia(state, i, alvo, id);
              log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
            } else pegarBuscadaParaMao(state, p, i, id, true, ctx);
          } else if (acao.destino === 'banco' && (isBasicPokemon(state, id) || acao.bancoQualquer) && p.banco.length < limiteBanco(state, i)) {
            const inst = makePokemon(state, id);
            p.banco.push(inst);
            log(state, 'logBaixou', { jogador: i, carta: id });
          } else if (acao.destino === 'anexarSi' && origem) {
            anexarEnergia(state, i, origem, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
          } else if (acao.destino === 'anexarEscolhido' && alvoAnexar) {
            anexarEnergia(state, i, alvoAnexar, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: alvoAnexar.id, energia: energyTypeOf(state, id) });
          } else {
            // Sem alvo/Banco cheio p/ destino público: cai na mão
            // revelada + log (grupo 5); destino mão, regra normal.
            pegarBuscadaParaMao(state, p, i, id,
              acao.destino === 'mao' || acao.destino === undefined
                ? buscaRevela(acao) : true, ctx);
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'buscarEvoluirSi': {
        if (!origem) break;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.evolveFrom === cardDef(state, origem.id)?.name)
          .map(({ idx }) => idx);
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = (Array.isArray(sel) ? sel[0] : sel);
          if (candidatos.includes(idx)) {
            const [id] = p.deck.splice(idx, 1);
            origem.pilha.push(origem.id);
            origem.id = id;
            origem.evoluiuTurno = state.turno;
            origem.condicoes = {};
            log(state, 'logEvoluiu', { jogador: i, carta: id });
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'olharTopo': {
        // Olha o topo do próprio deck; pega as que combinam (escolha),
        // resto volta embaralhado ou vai para o fundo.
        const topo = p.deck.slice(0, acao.n);
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cartaCombina(state, id, acao.filtro || {}, origem?.id))
          .map(({ idx }) => idx);
        let escolhidos = [];
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: acao.max ?? candidatos.length, candidatos },
            () => candidatos.slice(0, acao.max ?? candidatos.length));
          escolhidos = (Array.isArray(sel) ? sel : [sel])
            .filter((idx) => candidatos.includes(idx))
            .slice(0, acao.max ?? candidatos.length);
        }
        const resto = [];
        topo.forEach((id, idx) => {
          if (!escolhidos.includes(idx)) { resto.push(id); return; }
          if (acao.destino === 'banco' && (isBasicPokemon(state, id) || acao.bancoQualquer) && p.banco.length < limiteBanco(state, i)) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          } else if (acao.destino === 'anexarSi' && origem) {
            anexarEnergia(state, i, origem, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
          } else if (acao.destino === 'anexarDragao') {
            const dragoes = allPokemon(p).filter((x) => tiposDe(state, x).includes('Dragon'));
            const op = dragoes.length
              ? escolherAlvo(state, i, choices, ctx, opcoesDe(dragoes, i), (ops) => ops[0])
              : null;
            const alvo = op && findPokemon(p, op.uid);
            if (alvo) {
              anexarEnergia(state, i, alvo, id);
              log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
            } else pegarBuscadaParaMao(state, p, i, id, true, ctx);
          } else {
            pegarBuscadaParaMao(state, p, i, id,
              acao.destino === 'mao' || acao.destino === undefined
                ? buscaRevela(acao) : true, ctx);
          }
        });
        p.deck.splice(0, topo.length);
        if (acao.resto === 'fundo') {
          shuffle(state, resto);
          pushAnim(state, p, 'deck', [...resto], 'semAnim');
        } else {
          pushAnim(state, p, 'deck', [...resto], 'semAnim');
          shuffle(state, p.deck);
        }
        break;
      }
      case 'revelarTopoOponenteBanco': {
        // Sableye Lure Out: básicos do topo do deck do oponente p/ banco dele.
        // Revela o topo inteiro: jogador usando vê no modal da
        // escolha (vistoNaEscolha); IA usando, o jogador vê no
        // pop-up antes de embaralhar o resto de volta.
        const topo = opp.deck.slice(0, acao.n);
        revelarCartas(state, i, 1 - i, topo, ctx,
          { zona: 'topoDeck', tituloChave: 'revelarTopoDeckTitulo',
            vistoNaEscolha: Boolean(!p.ia &&
              topo.some((id) => ehBasicoForaDeJogo(state, id)) &&
              limiteBanco(state, 1 - i) - opp.banco.length > 0) });
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehBasicoForaDeJogo(state, id)).map(({ idx }) => idx);
        let escolhidos = [];
        const vagas = limiteBanco(state, 1 - i) - opp.banco.length;
        if (candidatos.length && vagas > 0) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: Math.min(vagas, candidatos.length), candidatos },
            () => candidatos.slice(0, vagas));
          escolhidos = (Array.isArray(sel) ? sel : [sel])
            .filter((idx) => candidatos.includes(idx)).slice(0, vagas);
        }
        const resto = [];
        topo.forEach((id, idx) => {
          if (escolhidos.includes(idx)) {
            opp.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: 1 - i, carta: id });
          } else resto.push(id);
        });
        opp.deck.splice(0, topo.length);
        pushAnim(state, opp, 'deck', [...resto], 'semAnim');
        shuffle(state, opp.deck);
        break;
      }
      case 'revelarFundoDano': {
        const reveladas = p.deck.splice(Math.max(0, p.deck.length - acao.cartas), acao.cartas);
        revelarCartas(state, i, i, reveladas, ctx,
          { zona: 'fundoDeck', tituloChave: 'revelarFundoDeckTitulo' });
        let achados = 0;
        const voltar = [];
        for (const id of reveladas) {
          const def = cardDef(state, id);
          const temAtaque = def?.attacks?.some((a) => a.name === acao.nomeAtaque);
          // Texto: embaralha de volta QUALQUER Pokémon revelado;
          // só as outras cartas são descartadas.
          if (ehPokemonForaDeJogo(state, id)) {
            if (temAtaque) achados++;
            voltar.push(id);
          } else pushAnim(state, p, 'descarte', [id], null, 'deck');
        }
        pushAnim(state, p, 'deck', [...voltar], 'semAnim');
        shuffle(state, p.deck);
        ctx.danoExtra += achados * acao.por - ctx.danoBase;
        log(state, 'logRevelouFundo', { jogador: i, n: achados });
        break;
      }
      case 'danoExtraSe':
        if (condicaoVerdadeira(state, i, origem, acao.condicao)) ctx.danoExtra += acao.n;
        break;
      case 'danoExtraPor':
        ctx.danoExtra += contagemDano(state, i, origem, acao.fonte) * acao.n -
          (acao.subtraiBase ? ctx.danoBase : 0);
        break;
      case 'danoPorContador':
        if (origem) ctx.danoExtra += Math.floor(origem.dano / 10) * acao.n -
          (acao.subtraiBase ? ctx.danoBase : 0);
        break;
      case 'moedasAteCoroa': {
        // Flip a coin until you get tails: N por cara (teto de segurança).
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - (acao.subtraiBase ? ctx.danoBase : 0);
        break;
      }
      case 'moedaDanoExtra':
        if (moeda(state, i, ctx)) ctx.danoExtra += acao.n;
        break;
      case 'moedasDanoExtra': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        if (acao.ambasCaras) { if (caras === acao.moedas) ctx.danoExtra += acao.n; }
        else ctx.danoExtra += caras * acao.n - (acao.subtraiBase ? ctx.danoBase : 0);
        break;
      }
      case 'moedaSemEfeito':
        // Coroa: o ataque não faz nada (dano e efeitos seguintes).
        if (!moeda(state, i, ctx)) { ctx.semDanoPrincipal = true; ctx.danoExtra = 0; return ok(); }
        break;
      case 'moedaCondicao':
        if (moeda(state, i, ctx)) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i, acao.contadoresVeneno);
        }
        break;
      case 'condicaoOponente':
        aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i,
          acao.contadoresVeneno, acao.contadoresQueimado, acao.contadoresConfuso);
        break;
      case 'condicoesOponente':
        for (const c of acao.condicoes) aplicarCondicao(state, 1 - i, opp.ativo, c, i);
        break;
      case 'condicaoSi':
        if (origem) aplicarCondicao(state, i, origem, acao.condicao, i);
        break;
      case 'condicaoAmbosAtivosSeNaoTipo':
        for (let d = 0; d < 2; d++) {
          const ativo = state.jogadores[d].ativo;
          if (ativo && !tiposDe(state, ativo).includes(acao.tipoPokemon)) {
            aplicarCondicao(state, d, ativo, acao.condicao, i);
          }
        }
        break;
      case 'curarSiMesmo': if (origem) curar(state, i, origem, acao.n); break;
      case 'curarTodos':
        for (let d = 0; d < 2; d++) {
          for (const inst of allPokemon(state.jogadores[d])) curar(state, d, inst, acao.n);
        }
        break;
      case 'curarAtivoPorDescarte': {
        const extras = p.descarte.filter((id) => id === acao.cartaId).length;
        if (p.ativo) curar(state, i, p.ativo, acao.n + extras * acao.n);
        break;
      }
      case 'curarUmSeu': {
        const feridos = allPokemon(p).filter((x) => x.dano > 0);
        if (feridos.length) {
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(feridos, i),
            (ops) => ops.sort((a, b) =>
              findPokemon(p, b.uid).dano - findPokemon(p, a.uid).dano)[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (alvo) curar(state, i, alvo, acao.tudo ? alvo.dano : acao.n);
        }
        break;
      }
      case 'danoSiMesmo':
        if (origem) {
          origem.dano += acao.n;
          log(state, 'logDanoSiMesmo', { jogador: i, carta: origem.id, n: acao.n });
        }
        break;
      case 'danoBanco': {
        const alvos = opp.banco.filter((b) => !acao.comDano || b.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(opp, a.uid)) -
            remainingHp(state, findPokemon(opp, b.uid)))[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo, defensorDono: 1 - i,
          dano: acao.n, ctx,
        });
        break;
      }
      case 'danoBancoProprio': {
        if (!p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(p, b.uid)) -
            remainingHp(state, findPokemon(p, a.uid)))[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo, defensorDono: i,
          dano: acao.n, ctx,
        });
        break;
      }
      case 'danoUmOponente': {
        let alvos = allPokemon(opp);
        if (acao.comEnergiaEspecial) {
          alvos = alvos.filter((x) => x.energias.some((e) => !isBasicEnergyId(e.id)));
        }
        if (!alvos.length) { ctx.semDanoPrincipal = true; break; }
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(opp, a.uid)) -
            remainingHp(state, findPokemon(opp, b.uid)))[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) {
          const dano = acao.porContadorSi
            ? Math.floor((origem?.dano || 0) / 10) * acao.n
            : acao.porEnergiaTipo
              ? contagemDano(state, i, origem, acao.porEnergiaTipo) * acao.n
              : acao.n;
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo, defensorDono: 1 - i,
            dano, principal: alvo === opp.ativo, ctx,
            ignorarEfeitos: Boolean(acao.ignorarEfeitos),
            ignorarFraqueza: Boolean(acao.ignorarFraquezaResistencia),
            ignorarResistencia: Boolean(acao.ignorarFraquezaResistencia),
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'danoBancoSeEstadioLendario':
        if (condicaoVerdadeira(state, i, origem, 'estadioLendario')) {
          for (const b of [...opp.banco]) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: b, defensorDono: 1 - i,
            dano: acao.n, ctx,
          });
          log(state, 'logDanoBancoTodos', { jogador: i, n: acao.n });
        }
        break;
      case 'contadoresUmOponente': {
        const alvos = acao.banco ? opp.banco : allPokemon(opp);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(opp, a.uid)) -
            remainingHp(state, findPokemon(opp, b.uid)))[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo, defensorDono: 1 - i,
          dano: acao.n * 10, contadores: true, ctx,
        });
        break;
      }
      case 'contadoresAtivoOponente':
        if (opp.ativo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: opp.ativo, defensorDono: 1 - i,
          dano: acao.n * 10, contadores: true, ctx,
        });
        break;
      case 'contadoresTodosOponenteSe':
        if (condicaoVerdadeira(state, i, origem, acao.condicao)) {
          for (const alvo of [...allPokemon(opp)]) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo, defensorDono: 1 - i,
            dano: acao.n * 10, contadores: true, ctx,
          });
        }
        break;
      case 'quadruplicarContadoresSe': {
        if (!condicaoVerdadeira(state, i, origem, acao.condicao)) break;
        const alvos = allPokemon(opp);
        const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemonMulti',
          opcoesDe(alvos, 1 - i),
          { max: Math.min(2, alvos.length), min: 0,
            textoChave: 'escolhaAlvosContadores' },
          () => [...alvos].sort((a, b) => b.dano - a.dano).slice(0, 2).map((x) => x.uid));
        for (const uid of (Array.isArray(sel) ? sel : [sel])) {
          const alvo = findPokemon(opp, uid);
          if (alvo && !previneEfeitos(state, alvo)) {
            const antes = alvo.dano;
            alvo.dano *= 4;
            registrarDanoPrevia(state, alvo, 1 - i, alvo.dano - antes,
              false, true);
            log(state, 'logContadores', { jogador: i, carta: alvo.id, n: alvo.dano / 10 });
          }
        }
        break;
      }
      case 'descartarEnergiaSi': {
        if (!origem) break;
        let qtd = acao.todos ? origem.energias.length : (acao.n || 1);
        if (acao.escolherQtd) {
          const basicas = candidatosEnergiasAnexadas(origem, (e) =>
            (acao.qualquerEnergia || isBasicEnergyId(e.id)) &&
            (!acao.tipoEnergia || e.tipo === acao.tipoEnergia));
          const maximo = Math.min(basicas.length, acao.max ?? basicas.length);
          const sel = pedirEscolha(state, i, choices, ctx, 'descartarEnergiaSi',
            basicas.map(({ indice, carta }) => ({ indice, carta })),
            { max: maximo, textoChave: 'escolhaEnergiaDescartar' },
            () => [...basicas].sort((a, b) =>
              pontosEnergiaAuto(state, b,
                { modo: 'descartarPropria', inst: origem }) -
              pontosEnergiaAuto(state, a,
                { modo: 'descartarPropria', inst: origem }))
              .slice(0, maximo).map(({ indice }) => indice));
          const indices = (Array.isArray(sel) ? sel : [sel])
            .filter((idx) => basicas.some((b) => b.indice === idx))
            .sort((a, b) => b - a).slice(0, maximo);
          for (const idx of indices) descartarEnergiaDe(state, i, origem, idx, ctx);
          ctx.danoExtra += indices.length * (acao.danoPor || 0) - ctx.danoBase;
          log(state, 'logDescartouEnergiaSi', { jogador: i, carta: origem.id, n: indices.length });
          break;
        }
        qtd = Math.min(qtd, origem.energias.length);
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, qtd);
        descartarEnergiasEscolhidas(state, i, origem, indices, ctx);
        if (indices.length) log(state, 'logDescartouEnergiaSi',
          { jogador: i, carta: origem.id, n: indices.length });
        break;
      }
      case 'descartarEnergiaDefensor':
        if (opp.ativo?.energias.length && !previneEfeitos(state, opp.ativo)) {
          descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
            escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
              { modo: 'descartarOponente' }), ctx);
          log(state, 'logDescartouEnergiaOponente', { jogador: i, carta: opp.ativo.id });
        }
        break;
      case 'moedaDescartarEnergiaOponente':
        if (moeda(state, i, ctx) && opp.ativo?.energias.length &&
            !previneEfeitos(state, opp.ativo)) {
          descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
            escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
              { modo: 'descartarOponente' }), ctx);
          log(state, 'logDescartouEnergiaOponente', { jogador: i, carta: opp.ativo.id });
        }
        break;
      case 'descartarEnergiaPokemonOponente': {
        const alvos = allPokemon(opp).filter((x) => x.energias.length);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo && !previneEfeitos(state, alvo)) {
          descartarEnergiasEscolhidas(state, 1 - i, alvo,
            escolherEnergiasAnexadas(state, i, choices, ctx, alvo, 1,
              { modo: 'descartarOponente' }), ctx);
          log(state, 'logDescartouEnergiaOponente', { jogador: i, carta: alvo.id });
        }
        break;
      }
      case 'moedaDescartarEnergiaPokemonOponente':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem,
            [{ tipo: 'descartarEnergiaPokemonOponente' }], choices, ctx);
        }
        break;
      case 'moverEnergiaBasica': {
        // Energy Switch: mover 1 Energia Básica entre os seus Pokémon.
        const fontes = allPokemon(p).filter((x) =>
          x.energias.some((e) => isBasicEnergyId(e.id)));
        if (!fontes.length || allPokemon(p).length < 2) break;
        const opF = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
          (ops) => ops[0]);
        const fonte = opF && findPokemon(p, opF.uid);
        if (!fonte) break;
        const destinos = allPokemon(p).filter((x) => x !== fonte);
        const opD = escolherAlvo(state, i, choices, ctx, opcoesDe(destinos, i),
          (ops) => ops[0]);
        const destino = opD && findPokemon(p, opD.uid);
        if (!destino) break;
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          fonte, 1, { filtro: (e) => isBasicEnergyId(e.id),
            modo: 'moverPropria', destino,
            textoChave: 'escolhaEnergiaMover' });
        const [movida] = fonte.energias.splice(idx, 1);
        anexarEnergia(state, i, destino, movida.id);
        log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
        break;
      }
      case 'anexarEnergiaMao': {
        // Magmortar Buddy Boost: Fogo/Elétrico básicos da mão p/ Electivire
        // e Magmortar, como quiser.
        for (const tipo of acao.tipos) {
          const idx = p.mao.findIndex((id) => BASIC_ENERGY[id] === tipo);
          if (idx < 0) continue;
          const alvos = allPokemon(p).filter((x) =>
            acao.nomes.includes(cardDef(state, x.id)?.name));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: tipo });
        }
        break;
      }
      case 'anexarEnergiaDescarte': {
        const idx = p.descarte.findIndex((id) => BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(allPokemon(p), i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        break;
      }
      case 'trocarAtivoOponente':
        // O dono escolhe o novo Ativo.
        if (opp.banco.length && opp.ativo) {
          if (opp.ia) promoteBest(state, 1 - i, true);
          else enfileirarPendente(state, {
            tipo: 'trocarAtivo', jogador: 1 - i,
            opcoes: opp.banco.map((b) => b.uid),
          });
          log(state, 'logTrocouAtivoOponente', { jogador: i });
        }
        break;
      case 'moedaTrocarBancoOponente':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem, [{ tipo: 'trocarBancoOponente' }], choices, ctx);
        }
        break;
      case 'trocarBancoOponente': {
        // Atacante escolhe quem entra (gust).
        if (!opp.banco.length || !opp.ativo) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(opp.banco, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(opp, a.uid)) -
            remainingHp(state, findPokemon(opp, b.uid)))[0]);
        const novo = op && findPokemon(opp, op.uid);
        if (novo) {
          opp.banco = opp.banco.filter((b) => b !== novo);
          opp.ativo.condicoes = {};
          opp.banco.push(opp.ativo);
          opp.ativo = novo;
          log(state, 'logTrocouAtivoOponente', { jogador: i });
        }
        break;
      }
      case 'trocarSiBanco': {
        if (!origem || p.ativo !== origem || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (novo) {
          p.banco = p.banco.filter((b) => b !== novo);
          origem.condicoes = {};
          p.banco.push(origem);
          p.ativo = novo;
          log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
          gatilhoAoMoverBanco(state, i, origem);
          gatilhoAoMoverAtivo(state, i, novo);
        }
        break;
      }
      case 'trocarAtivoProprioMoverEnergia': {
        // Zinnia's Trust.
        if (!p.ativo || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        const antigo = p.ativo;
        p.banco = p.banco.filter((b) => b !== novo);
        antigo.condicoes = {};
        p.banco.push(antigo);
        p.ativo = novo;
        if (antigo.energias.length) {
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            antigo, 1, { modo: 'moverPropria', destino: novo,
              textoChave: 'escolhaEnergiaMover' });
          const [movida] = antigo.energias.splice(idx, 1);
          anexarEnergia(state, i, novo, movida.id);
        }
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        gatilhoAoMoverAtivo(state, i, novo);
        break;
      }
      case 'voltarParaMao':
        if (origem && p.ativo === origem) {
          pushAnim(state, p, 'mao', [...origem.pilha, origem.id,
            ...origem.energias.map((e) => e.id)], null, 'campo', origem.uid);
          if (origem.ferramenta) pushAnim(state, p, 'mao', [origem.ferramenta], null, 'campo', origem.uid);
          p.ativo = null;
          ctx.precisaPromover = i;
          log(state, 'logVoltouParaMao', { jogador: i, carta: origem.id });
        }
        break;
      case 'embaralharSiNoDeck':
        if (origem && p.ativo === origem) {
          pushAnim(state, p, 'deck', [...origem.pilha, origem.id,
            ...origem.energias.map((e) => e.id)], null, 'campo', origem.uid);
          if (origem.ferramenta) pushAnim(state, p, 'deck', [origem.ferramenta], null, 'campo', origem.uid);
          shuffle(state, p.deck);
          p.ativo = null;
          ctx.precisaPromover = i;
          log(state, 'logEmbaralhouSi', { jogador: i, carta: origem.id });
        }
        break;
      case 'naoPodeUsarProximoTurno':
        // "Não poderá usar <nome do ataque> no próximo turno"
        // (v0.11.3): bloqueia SÓ esse ataque, por nome (e índice) —
        // os outros ataques do mesmo Pokémon continuam livres.
        if (origem) origem.naoPodeUsar = {
          ataque: ctx.ataqueIndex,
          nome: ataqueDef(state, origem, ctx.ataqueIndex)?.name || null,
          ateContagem: state.contagemTurnos + 2,
        };
        break;
      case 'naoPodeAtacarProximoTurno':
        if (origem) origem.naoPodeAtacarAte = state.contagemTurnos + 2;
        break;
      case 'moedaNaoPodeAtacarProximoTurno':
        if (!moeda(state, i, ctx) && origem) {
          origem.naoPodeAtacarAte = state.contagemTurnos + 2;
        }
        break;
      case 'impedirAtaqueDefensor':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.naoPodeAtacarAte = state.contagemTurnos + 1;
        }
        break;
      case 'impedirRecuoDefensor':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.naoPodeRecuarAte = state.contagemTurnos + 1;
        }
        break;
      case 'efeitoDefensivoSi':
        if (acao.seMoeda && !moeda(state, i, ctx)) break;
        if (origem) origem.efeitos.push({
          tipo: acao.efeito, n: acao.n, de: acao.de,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'moedaEfeitoDefensivoSi':
        if (moeda(state, i, ctx) && origem) origem.efeitos.push({
          tipo: acao.efeito, n: acao.n, de: acao.de,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'danoExtraRecebidoDefensor':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) opp.ativo.efeitos.push({
          tipo: 'danoExtraRecebido', n: acao.n,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'efeitoJogador':
        p.efeitosJogador.push({
          tipo: acao.efeito, n: acao.n, tipoPokemon: acao.tipoPokemon,
          expiraContagem: state.contagemTurnos + (acao.duracao === 'proximoTurnoOponente' ? 1 : 0),
        });
        break;
      case 'danoExtraProximoTurnoSi':
        if (origem) origem.efeitos.push({
          tipo: 'danoExtraProximoTurno', n: acao.n,
          expiraContagem: state.contagemTurnos + 2,
        });
        break;
      case 'descartarTopoOponente': {
        const n = Math.min(acao.n, opp.deck.length);
        for (let k = 0; k < n; k++) pushAnim(state, opp, 'descarte', [opp.deck.shift()], null, 'deck');
        if (n) log(state, 'logDescartouTopo', { jogador: i, n });
        break;
      }
      case 'descartarCartaAleatoriaMaoOponente':
        if (opp.mao.length) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'descarte', [id]);
          log(state, 'logDescartouMaoOponente', { jogador: i, carta: id });
        }
        break;
      case 'descartarMaoPropria': {
        if (!p.mao.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          p.mao.map((id, idx) => ({ indice: idx, carta: id })),
          { max: p.mao.length, min: 0, acao: 'descartar',
            opcional: true }, () => p.mao.map((_, idx) => idx));
        const indices = (Array.isArray(sel) ? sel : [sel])
          .filter((idx) => idx >= 0 && idx < p.mao.length)
          .sort((a, b) => b - a);
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        if (indices.length) log(state, 'logDescartouMao', { jogador: i, n: indices.length });
        break;
      }
      case 'descartarMaoComprarPor': {
        // Gwynn: até 2 Pokémon sem Caixa de Regras, compra 3 por carta.
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id) && !hasRuleBox(state, id))
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: Math.min(acao.max, candidatos.length), min: 0,
            acao: 'descartar', opcional: true },
          () => candidatos.slice(0, acao.max));
        const indices = (Array.isArray(sel) ? sel : [sel])
          .filter((idx) => candidatos.includes(idx))
          .slice(0, acao.max).sort((a, b) => b - a);
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        comprarCartas(state, i, indices.length * acao.por);
        break;
      }
      case 'descartarEnergiaMaoDano': {
        // Skarmory: até 2 Energias Básicas de Metal da mão, 40 por carta.
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx);
        if (!candidatos.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: Math.min(acao.max, candidatos.length), min: 0,
            acao: 'descartar', opcional: true },
          () => candidatos.slice(0, acao.max));
        const indices = (Array.isArray(sel) ? sel : [sel])
          .filter((idx) => candidatos.includes(idx))
          .slice(0, acao.max).sort((a, b) => b - a);
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        ctx.danoExtra += indices.length * acao.danoPor - ctx.danoBase;
        break;
      }
      case 'embaralharMaoComprarCada':
        for (const pl of state.jogadores) {
          pushAnim(state, pl, 'deck', [...pl.mao], null, 'mao'); pl.mao = [];
          shuffle(state, pl.deck);
          const n = Math.min(acao.n, pl.deck.length);
          for (let k = 0; k < n; k++) pushAnim(state, pl, 'mao', [pl.deck.shift()], 'comprar', 'deck');
        }
        log(state, 'logEmbaralhouMaoCada', { jogador: i, n: acao.n });
        break;
      case 'embaralharMaoComprarSi': {
        const n = (acao.nPremios6 && p.premios.length === 6)
          ? acao.nPremios6 : acao.n;
        pushAnim(state, p, 'deck', [...p.mao], null, 'mao'); p.mao = [];
        shuffle(state, p.deck);
        comprarCartas(state, i, n);
        break;
      }
      case 'colocarCartaMaoFundoDeck': {
        // Jellicent: depois de comprar, pode pôr 1 carta da mão no fundo.
        if (!p.mao.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          p.mao.map((id, idx) => ({ indice: idx, carta: id })),
          { max: 1 }, () => []);
        const idx = (Array.isArray(sel) ? sel[0] : sel);
        if (idx >= 0 && idx < p.mao.length) {
          pushAnim(state, p, 'deck', [p.mao.splice(idx, 1)[0]], null, 'mao');
          log(state, 'logCartaFundoDeck', { jogador: i });
        }
        break;
      }
      case 'revelarMaoTiposDano': {
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        if (!candidatos.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: candidatos.length }, () => candidatos);
        const tipos = new Set();
        const reveladasTipos = [];
        for (const idx of (Array.isArray(sel) ? sel : [sel])) {
          if (!candidatos.includes(idx)) continue;
          reveladasTipos.push(p.mao[idx]);
          for (const t of cardDef(state, p.mao[idx])?.types || []) tipos.add(t);
        }
        revelarCartas(state, i, i, reveladasTipos, ctx,
          { zona: 'mao', tituloChave: 'revelarMaoTitulo' });
        ctx.danoExtra += tipos.size * acao.n - ctx.danoBase;
        log(state, 'logRevelouMao', { jogador: i, n: tipos.size });
        break;
      }
      case 'descartarEstadio':
        if (state.estadio) {
          const donoEstadio = state.estadioDono ?? i;
          pushAnim(state, state.jogadores[donoEstadio], 'descarte', [...state.estadioCartas], null, 'estadio');
          log(state, 'logDescartouEstadio', { jogador: i, carta: state.estadio });
          state.estadio = null; state.estadioDono = null; state.estadioCartas = [];
          verificarLimiteBanco(state, [donoEstadio, 1 - donoEstadio]);
        }
        break;
      case 'nocauteSeCondicao':
        if (opp.ativo && Object.keys(opp.ativo.condicoes).length &&
            !previneEfeitos(state, opp.ativo)) {
          opp.ativo.dano = hpMax(state, opp.ativo);
          log(state, 'logNocauteEfeito', { jogador: i, carta: opp.ativo.id });
        }
        break;
      case 'descartarDefensorAtrasado':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) opp.ativo.efeitos.push({
          tipo: 'descartarAtrasado', expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'anexarEnergiaCap': {
        // Mega Rayquaza Cap: p/ cada Pokémon seu com o Cap, busca Energia
        // Básica e anexa àquele Pokémon.
        const comCap = allPokemon(p).filter((x) => x.ferramenta === acao.ferramentaId);
        for (const alvo of comCap) {
          const candidatos = searchCandidates(state, i, { energiaBasica: true }, null);
          if (!candidatos.length) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = (Array.isArray(sel) ? sel[0] : sel);
          if (!candidatos.includes(idx)) continue;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'trocarAtivoOponenteMoeda':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem, [{ tipo: 'trocarBancoOponente' }], choices, ctx);
        }
        break;
      case 'danoPorEnergiaDescarte': {
        // Heat Rotom ex: 30 por Energia Básica de Fogo no descarte,
        // depois embaralha essas cartas no deck.
        const indices = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx).sort((a, b) => b - a);
        ctx.danoExtra += indices.length * acao.n - ctx.danoBase;
        for (const idx of indices) pushAnim(state, p, 'deck', [p.descarte.splice(idx, 1)[0]], null, 'descarte');
        shuffle(state, p.deck);
        break;
      }
      case 'danoExtraRecebidoDefensorSi':
        // Mabosstiff: ele mesmo recebe 100 a mais no próximo turno.
        if (origem) origem.efeitos.push({
          tipo: 'danoExtraRecebido', n: acao.n,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'moedaSemEfeitoOuDefensivo':
        // Trumbeak Fly: coroa nada; cara previne dano/efeitos.
        if (!moeda(state, i, ctx)) {
          ctx.semDanoPrincipal = true; ctx.danoExtra = 0; return ok();
        }
        if (origem) origem.efeitos.push({
          tipo: 'previneDanoEfeitos', expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'moedasBuscarBanco': {
        // Bombirdier: 2 caras busca Pokémon p/ o Banco.
        let caras = 0;
        for (let k = 0; k < 2; k++) if (moeda(state, i, ctx)) caras++;
        if (caras === 2) {
          runActions(state, i, origem,
            [buscarBancoAcao()], choices, ctx);
        }
        break;
      }
      case 'ignorarEfeitosDefensor': ctx.ignorarEfeitosDefensor = true; break;
      case 'ignorarResistencia': ctx.ignorarResistencia = true; break;
      case 'ignorarFraqueza':
      case 'ignorarFraquezaResistencia': break; // lido em executarAtaqueInterna
      case 'restricaoUsouAtaqueUltimoTurno': break; // attackBlockReason
      case 'descartarEnergiaEspecialCadaOponente':
        // Giacomo: 1 Energia Especial de cada Pokémon do oponente.
        for (const alvo of allPokemon(opp)) {
          if (previneEfeitos(state, alvo)) continue;
          descartarEnergiasEscolhidas(state, 1 - i, alvo,
            escolherEnergiasAnexadas(state, i, choices, ctx, alvo, 1,
              { filtro: (e) => !isBasicEnergyId(e.id),
                modo: 'descartarOponente' }), ctx);
        }
        break;
      case 'embaralharDescarte': {
        const candidatos = candidatosDescarte(state, i, acao.filtro,
          origem?.id);
        if (!candidatos.length) break;
        const deTreinador = Boolean(ctx.deItem || ctx.deApoiador);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: acao.max || candidatos.length,
            min: deTreinador ? 1 : 0,
            textoChave: 'escolhaEmbaralharDescarte' },
          () => candidatos.slice(0, acao.max || candidatos.length));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max || candidatos.length);
        if (deTreinador && !indices.length) return fail('condicaoUso');
        for (const idx of indices) pushAnim(state, p, 'deck', [p.descarte.splice(idx, 1)[0]], null, 'descarte');
        shuffle(state, p.deck);
        break;
      }
      case 'descartarTopoSi': {
        const n = Math.min(acao.n, p.deck.length);
        for (let k = 0; k < n; k++) pushAnim(state, p, 'descarte', [p.deck.shift()], null, 'deck');
        break;
      }
      case 'anexarEnergiaDescarteBanco': {
        const jaEscolhidos = new Set();
        for (let k = 0; k < (acao.max || 1); k++) {
          const temEnergia = p.descarte.some((id) =>
            acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
              : isBasicEnergyId(id));
          if (!temEnergia || !p.banco.length) break;
          let alvos = acao.tipoPokemon
            ? p.banco.filter((x) => tiposDe(state, x).includes(acao.tipoPokemon))
            : p.banco;
          // Glass Trumpet: até 2 Pokémon distintos, 1 Energia cada.
          if (acao.distintos) {
            alvos = alvos.filter((x) => !jaEscolhidos.has(x.uid));
          }
          if (!alvos.length) break;
          // Glass Trumpet (distintos): o 2º anexo é opcional —
          // alvo opcional com Pular, sem "quer usar?" antes.
          const op = (acao.distintos && k > 0)
            ? escolherAlvoOpcional(state, i, choices, ctx,
                opcoesDe(alvos, i), (ops) => ops[0])
            : escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
                (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          jaEscolhidos.add(alvo.uid);
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            p.descarte, { destino: alvo, filtro: (id) =>
              acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
                : isBasicEnergyId(id) });
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'curarUmTipo': {
        const feridos = allPokemon(p).filter((x) =>
          (x.dano > 0 || (acao.condicoes && temCondicao(x))) &&
          (!acao.tipoPokemon || tiposDe(state, x).includes(acao.tipoPokemon)));
        if (feridos.length) {
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(feridos, i),
            (ops) => ops.sort((a, b) =>
              findPokemon(p, b.uid).dano - findPokemon(p, a.uid).dano)[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (alvo) {
            curar(state, i, alvo, acao.n);
            if (acao.condicoes) alvo.condicoes = {};
          }
        }
        break;
      }
      case 'descartarCartaAleatoriaMaoOponente2':
        if (opp.mao.length) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'descarte', [id]);
          // Descarte é público: Registro nomeia (grupo 5).
          log(state, 'logDescartouMaoOponente', { jogador: i, carta: id });
        }
        break;
      case 'descartarFerramentaDefensor':
        if (opp.ativo?.ferramenta && !previneEfeitos(state, opp.ativo)) {
          pushAnim(state, opp, 'descarte', [opp.ativo.ferramenta], null, 'campo', opp.ativo.uid);
          opp.ativo.ferramenta = null;
        }
        break;
      case 'moverEnergiaSiBanco': {
        if (!origem?.energias.length || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const destino = op && findPokemon(p, op.uid);
        if (destino) {
          const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
            origem, acao.n || 1,
            { filtro: (e) => !acao.basica || isBasicEnergyId(e.id),
              modo: 'moverPropria', destino,
              textoChave: 'escolhaEnergiaMover' });
          for (const idxE of indices.sort((a, b) => b - a)) {
            const [movida] = origem.energias.splice(idxE, 1);
            anexarEnergia(state, i, destino, movida.id);
          }
          log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
        }
        break;
      }
      // ---- v0.6: ações genéricas p/ coleções novas ----
      case 'trocarAtivoProprio': {
        if (!p.ativo || !p.banco.length) break;
        if (acao.tipoPokemon &&
            !tiposDe(state, p.ativo).includes(acao.tipoPokemon)) break;
        const bancoOk = acao.tipoPokemon
          ? p.banco.filter((b) => tiposDe(state, b).includes(acao.tipoPokemon))
          : p.banco;
        if (!bancoOk.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(bancoOk, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (novo) {
          p.banco = p.banco.filter((b) => b !== novo);
          p.ativo.condicoes = {};
          p.banco.push(p.ativo);
          p.ativo = novo;
          log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
          gatilhoAoMoverAtivo(state, i, novo);
        }
        break;
      }
      case 'descartarMaoBuscar': {
        // Ultra Ball: descarta N cartas da mão, busca conforme filtro.
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ idx }) => idx !== ctx.cartaMaoIdx).map(({ idx }) => idx);
        if (candidatos.length < acao.descartar) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: acao.descartar, min: acao.descartar,
            acao: 'descartar' },
          () => escolherDescarteAuto(state, p, candidatos, acao.descartar));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.descartar);
        if (indices.length < acao.descartar) break;
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        runActions(state, i, origem, [{
          tipo: 'buscarNoDeck', max: acao.max || 1, filtro: acao.filtro || {},
          destino: acao.destino || 'mao',
        }], choices, ctx);
        break;
      }
      case 'recuperarDescarte': {
        const candidatos = candidatosDescarte(state, i, acao.filtro,
          origem?.id);
        if (!candidatos.length) break;
        const deTreinador = Boolean(ctx.deItem || ctx.deApoiador);
        // Texto obrigatório sem "up to" (Audino/Phione/Dedenne/
        // Slowpoke/Poltchageist): min 1 também em ataque (v0.16.2);
        // "up to N" continua podendo escolher 0.
        const minRecuperar = Math.max(deTreinador ? 1 : 0, acao.min || 0);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: acao.max || 1, min: minRecuperar, acao: 'pegar' },
          () => candidatos.slice(0, acao.max || 1));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max || 1);
        if (deTreinador && !indices.length) return fail('condicaoUso');
        // Ataque já executando não volta atrás: seleção abaixo do
        // mínimo obrigatório completa com os primeiros candidatos.
        for (const idx of candidatos) {
          if (indices.length >= minRecuperar) break;
          if (!indices.includes(idx)) indices.push(idx);
        }
        indices.sort((a, b) => b - a);
        for (const idx of indices) {
          const [id] = p.descarte.splice(idx, 1);
          pushAnim(state, p, 'mao', [id], null, 'descarte');
          // Zona certa no Registro: recuperou do descarte, não
          // pegou do deck (grupo 5).
          log(state, 'logRecuperouDescarte', { jogador: i, carta: id });
        }
        break;
      }
      case 'evoluirRaro': {
        // Doce Raro: escolha do Básico válido e do Estágio 2 da mão,
        // evolução completa pulando o Estágio 1. Sem alvo o
        // playTrainer já bloqueou (treinadorSemAlvoEvolucao).
        const opcoes = opcoesDoceRaro(state, i);
        if (!opcoes.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(opcoes.map((o) => o.alvo), i), (ops) => ops[0]);
        const escolhida = op && opcoes.find((o) => o.alvo.uid === op.uid);
        if (!escolhida) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          escolhida.cartas.map(({ id, idx }) => ({ indice: idx, carta: id })),
          { max: 1 }, () => [escolhida.cartas[0].idx]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        const carta = escolhida.cartas.find((c) => c.idx === idx);
        if (!carta) break;
        p.mao.splice(idx, 1);
        aplicarEvolucao(state, i, escolhida.alvo, carta.id, {});
        break;
      }
      case 'moedaBuscar': {
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem, [{
            tipo: 'buscarNoDeck', max: acao.max || 1,
            filtro: acao.filtro || {}, destino: acao.destino || 'mao',
          }], choices, ctx);
        }
        break;
      }
      case 'curarCondicaoAtivo': {
        if (p.ativo) {
          p.ativo.condicoes = {};
          if (acao.n) curar(state, i, p.ativo, acao.n);
        }
        break;
      }
      case 'danoBancoTodosOponente': {
        for (const b of [...opp.banco]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: b, defensorDono: 1 - i,
          dano: acao.n, ctx,
        });
        log(state, 'logDanoBancoTodos', { jogador: i, n: acao.n });
        break;
      }
      case 'danoTodosOponente': {
        for (const alvo of [...allPokemon(opp)]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n,
          principal: alvo === opp.ativo, ctx,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'efeitoJogadorDanoExtra': {
        // Premium Power Pro etc.: ataques do tipo X causam +N neste turno.
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({
          tipo: 'danoExtraTipo', tipoPokemon: acao.tipoPokemon, n: acao.n,
          expiraContagem: state.contagemTurnos,
        });
        log(state, 'logEfeitoJogador', { jogador: i });
        break;
      }
      // ---- v0.9: ações genéricas p/ suporte das outras coleções ----
      case 'moedaComprarCaraCoroa':
        comprarCartas(state, i,
          moeda(state, i, ctx) ? acao.caras : acao.coroas);
        break;
      case 'buscarCartasPorBanco':
        if (p.banco.length) {
          runActions(state, i, origem, [{ tipo: 'buscarNoDeck',
            max: p.banco.length, filtro: {}, destino: 'mao' }],
            choices, ctx);
        }
        break;
      case 'curarCadaSeuTerminaTurnoSeCurou': {
        // Celebratory Fanfare: cura N de cada um dos seus; se curou
        // algum dano, o turno termina (useStadium lê a marca).
        let curou = false;
        for (const inst of allPokemon(p)) {
          if (inst.dano > 0 && curar(state, i, inst, acao.n) > 0) {
            curou = true;
          }
        }
        if (curou) state.aguardandoFimTurno = true;
        break;
      }
      case 'curarCadaSeu':
        for (const inst of allPokemon(p)) {
          if ((!acao.basico || isBasicPokemon(state, inst.id)) &&
              (!acao.tipoPokemon || tiposDe(state, inst).includes(acao.tipoPokemon)) &&
              (!acao.marcador || temMarcador(state, inst, acao.marcador))) {
            curar(state, i, inst, acao.n);
          }
        }
        break;
      case 'curarCadaBancoSeu':
        for (const inst of p.banco) curar(state, i, inst, acao.n);
        break;
      case 'energiaParaMaoSi': {
        if (!origem?.energias.length) break;
        if (acao.tipoEnergia && !origem.energias
            .some((e) => e.tipo === acao.tipoEnergia)) break;
        if (acao.opcional && !p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, 1,
          { filtro: (e) => !acao.tipoEnergia || e.tipo === acao.tipoEnergia,
            modo: 'paraMaoPropria', textoChave: 'escolhaEnergiaParaMao' });
        const [movida] = origem.energias.splice(idx, 1);
        pushAnim(state, p, 'mao', [movida.id], null, 'campo', origem.uid);
        if (acao.danoExtra) ctx.danoExtra += acao.danoExtra;
        log(state, 'logEnergiaVoltouMao', { jogador: i, carta: movida.id });
        break;
      }
      case 'revelarMaoOponente':
        // Quem mandou revelar vê a mão: evento p/ pop-up quando é o
        // jogador humano revelando a mão da IA (IA revelando a mão
        // do humano não precisa pop-up, ele já conhece a própria).
        emitAnim(state, 'revelarMao', i, [...opp.mao], null, null, false,
          { fonte: ctx.cartaId || null });
        log(state, 'logRevelouMaoOponente', { jogador: i, n: opp.mao.length });
        break;
      case 'anexarEnergiaDescarteSi': {
        if (!origem) break;
        const indices = escolherEnergiasCartas(state, i, choices, ctx,
          p.descarte, acao.max || 1, { destino: origem, filtro: (id) =>
            acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
              : isBasicEnergyId(id) });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'descartarEnergiaSiTipo': {
        if (!origem) break;
        const qtd = acao.todos ? origem.energias.length : (acao.n || 1);
        descartarEnergiasEscolhidas(state, i, origem,
          escolherEnergiasAnexadas(state, i, choices, ctx, origem, qtd,
            { filtro: (e) => !acao.tipoEnergia ||
                e.tipo === acao.tipoEnergia }), ctx);
        break;
      }
      case 'opcionalDescartarEnergiaDanoExtra': {
        if (!origem) break;
        const disponiveis = origem.energias.filter((e) =>
          !acao.tipoEnergia || e.tipo === acao.tipoEnergia).length;
        if (disponiveis < acao.n) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        runActions(state, i, origem, [{
          tipo: 'descartarEnergiaSiTipo', n: acao.n,
          tipoEnergia: acao.tipoEnergia,
        }], choices, ctx);
        ctx.danoExtra += acao.danoExtra;
        break;
      }
      case 'defensorAtaquesMenos':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) opp.ativo.efeitos.push({
          tipo: 'ataquesMenos', n: acao.n,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'contraDanoProximoTurno':
        if (origem) origem.efeitos.push({
          tipo: 'contraDano', n: acao.n * 10,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'danoBancoProprioTodos':
        for (const b of [...p.banco]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: b, defensorDono: i,
          dano: acao.n, ctx,
        });
        break;
      case 'danoDoisOponente': {
        // N dano em até K Pokémon do oponente (escolha de alvos).
        const alvos = allPokemon(opp);
        if (!alvos.length) { ctx.semDanoPrincipal = true; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemonMulti',
          opcoesDe(alvos, 1 - i),
          { max: Math.min(acao.quantidade || 2, alvos.length), min: 0,
            textoChave: 'escolhaAlvosDano' },
          () => [...alvos].sort((a, b) =>
            remainingHp(state, a) - remainingHp(state, b))
            .slice(0, acao.quantidade || 2).map((x) => x.uid));
        for (const uid of (Array.isArray(sel) ? sel : [sel])) {
          const alvo = findPokemon(opp, uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n,
            principal: alvo === opp.ativo, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'contadoresBancoOponenteDistribuir': {
        // N contadores no Banco do oponente, distribuídos como quiser:
        // uma escolha por contador (IA concentra no mais fraco).
        for (let k = 0; k < acao.n && opp.banco.length; k++) {
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(opp.banco, 1 - i),
            (ops) => [...ops].sort((a, b) =>
              remainingHp(state, findPokemon(opp, a.uid)) -
              remainingHp(state, findPokemon(opp, b.uid)))[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: 10, contadores: true, ctx,
          });
        }
        break;
      }
      case 'descartarMaoComprar': {
        if (p.mao.length) pushAnim(state, p, 'descarte', [...p.mao]);
        p.mao = [];
        comprarCartas(state, i, acao.n);
        break;
      }
      case 'moverEnergiaOponenteAtivoBanco': {
        if (!opp.ativo?.energias.length || !opp.banco.length) break;
        const op = acao.opcional
          ? escolherAlvoOpcional(state, i, choices, ctx,
              opcoesDe(opp.banco, 1 - i), (ops) => ops[0])
          : escolherAlvo(state, i, choices, ctx,
              opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
        const destino = op && findPokemon(opp, op.uid);
        if (destino) {
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            opp.ativo, 1, { modo: 'moverOponente', destino,
              textoChave: 'escolhaEnergiaMover' });
          const [movida] = opp.ativo.energias.splice(idx, 1);
          anexarEnergia(state, 1 - i, destino, movida.id);
          log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
        }
        break;
      }
      case 'moedasPorEnergiaSi': {
        let caras = 0;
        const total = origem ? origem.energias.length : 0;
        for (let k = 0; k < total; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - (acao.subtraiBase ? ctx.danoBase : 0);
        break;
      }
      case 'anexarEnergiaMaoNome': {
        // Anexa Energia Básica do tipo da mão a 1 dos seus Pokémon com
        // o nome indicado (ex.: Iono's/Ethan's), até max vezes.
        for (let k = 0; k < (acao.max || 1); k++) {
          const idx = p.mao.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0) break;
          let alvos = allPokemon(p).filter((x) =>
            !acao.nomeContem ||
            (cardDef(state, x.id)?.name || '').includes(acao.nomeContem));
          if (acao.banco) alvos = alvos.filter((x) => p.banco.includes(x));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
            (ops) => [...ops].sort((a, b) =>
              findPokemon(p, b.uid).energias.length -
              findPokemon(p, a.uid).energias.length)[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        }
        break;
      }
      case 'anexarEnergiaMaoSiComprar': {
        const idx = p.mao.findIndex((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx >= 0 && origem) {
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
          comprarCartas(state, i, acao.comprar || 1);
        }
        break;
      }
      case 'anexarEnergiaMaoQualquer': {
        // Qualquer quantidade de Energia Básica da mão, como quiser:
        // uma escolha de alvo por Energia (humano pode parar via
        // escolha vazia; IA anexa todas no Ativo/banco mais carregado).
        for (;;) {
          const temEnergia = p.mao.some((id) => isBasicEnergyId(id) &&
            (!acao.tipoEnergia || BASIC_ENERGY[id] === acao.tipoEnergia));
          if (!temEnergia || !allPokemon(p).length) break;
          // Alvo opcional (Pular para parar), sem "quer usar?".
          const op = escolherAlvoOpcional(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx, p.mao,
            { destino: alvo, filtro: (id) => isBasicEnergyId(id) &&
              (!acao.tipoEnergia || BASIC_ENERGY[id] === acao.tipoEnergia) });
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'embaralharCartaAleatoriaMaoOponente':
        if (opp.mao.length) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          const [id] = opp.mao.splice(idx, 1);
          revelarCartas(state, i, 1 - i, [id], ctx,
            { zona: 'maoAleatoria' });
          log(state, 'logRevelouCartaMaoOponente', { jogador: i, n: 1 });
          pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
          shuffle(state, opp.deck);
        }
        break;
      case 'moedaCadaOponenteDano':
        for (const alvo of [...allPokemon(opp)]) {
          if (moeda(state, i, ctx)) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n,
            principal: alvo === opp.ativo, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      case 'moedasDescartarEnergiaDefensor':
        for (let k = 0; k < acao.moedas; k++) {
          if (moeda(state, i, ctx) && opp.ativo?.energias.length &&
              !previneEfeitos(state, opp.ativo)) {
            descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
              escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
                { modo: 'descartarOponente' }), ctx);
          }
        }
        break;
      case 'danoExtraEnergiaExtra': {
        const custo = origem && ctx.ataqueIndex >= 0
          ? attackCost(state, origem, ctx.ataqueIndex).length : 0;
        if (origem && origem.energias.length >= custo + acao.extra) {
          ctx.danoExtra += acao.n;
        }
        break;
      }
      case 'descartarFerramentasEnergiasEspeciaisOponente':
        for (const alvo of allPokemon(opp)) {
          if (previneEfeitos(state, alvo)) continue;
          if (alvo.ferramenta) {
            pushAnim(state, opp, 'descarte', [alvo.ferramenta], null, 'campo', alvo.uid);
            alvo.ferramenta = null;
          }
          for (let k = alvo.energias.length - 1; k >= 0; k--) {
            if (!isBasicEnergyId(alvo.energias[k].id)) {
              descartarEnergiaDe(state, 1 - i, alvo, k, ctx);
            }
          }
        }
        break;
      case 'trocarAtivoProprioCurarEx': {
        if (!p.ativo || !p.banco.length) break;
        const antigo = p.ativo;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        p.banco = p.banco.filter((b) => b !== novo);
        antigo.condicoes = {};
        p.banco.push(antigo);
        p.ativo = novo;
        if (isEx(state, antigo.id)) curar(state, i, antigo, acao.n);
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        gatilhoAoMoverAtivo(state, i, novo);
        break;
      }
      case 'efeitoJogadorOponente':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: acao.efeito,
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'devolveAtivoOponente':
        if (opp.ativo && isEvolution(state, opp.ativo.id) &&
            opp.ativo.pilha.length && !previneEfeitos(state, opp.ativo)) {
          const topo = opp.ativo.id;
          opp.ativo.id = opp.ativo.pilha.pop();
          pushAnim(state, opp, 'mao', [topo], null, 'campo', opp.ativo.uid);
          log(state, 'logVoltouParaMao', { jogador: 1 - i, carta: topo });
        }
        break;
      case 'buscarCartaTopoDeck': {
        if (!p.deck.length) break;
        const candidatos = p.deck.map((id, idx) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        shuffle(state, p.deck);
        p.deck.unshift(id);
        log(state, 'logBuscouSecreto', { jogador: i });
        break;
      }
      case 'moverContadoresBancoParaAtivoOponente': {
        const bloqueado = [0, 1].some((d) =>
          algumComPassiva(state, d, 'contadoresNaoMoviveis').length);
        if (bloqueado || !opp.ativo) break;
        const alvos = p.banco.filter((b) => b.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => [...ops].sort((a, b) =>
            findPokemon(p, b.uid).dano - findPokemon(p, a.uid).dano)[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo && !previneEfeitos(state, opp.ativo)) {
          const contadores = Math.floor(alvo.dano / 10);
          alvo.dano = 0;
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: contadores * 10,
            contadores: true, ctx,
          });
        }
        break;
      }
      case 'recuperarBasicosDescarteBanco': {
        for (let k = 0; k < (acao.max || 1) && p.banco.length < limiteBanco(state, i); k++) {
          const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => ehBasicoForaDeJogo(state, id)).map(({ idx }) => idx);
          if (!candidatos.length) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = p.descarte.splice(idx, 1);
          p.banco.push(makePokemon(state, id));
          log(state, 'logBaixou', { jogador: i, carta: id });
        }
        break;
      }
      case 'revelarMaoComprarPorPokemon': {
        const n = opp.mao.filter((id) =>
          ehPokemonForaDeJogo(state, id)).length;
        revelarMaoInteira(state, i, ctx);
        comprarCartas(state, i, n);
        break;
      }
      case 'descartarMaoNComprar': {
        // Torre Prisma (Estádio ativado): descartar exatamente N é o
        // custo. Ataque "Descarte 1. Se fizer isso, compre" (Klefki/
        // Tropius) é opcional: pode selecionar 0 e não comprar.
        const candidatos = p.mao.map((id, idx) => idx)
          .filter((idx) => idx !== ctx.cartaMaoIdx);
        if (candidatos.length < acao.descartar) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: acao.descartar,
            min: ctx.deEstadio ? acao.descartar : 0,
            acao: 'descartar',
            ...(ctx.deEstadio ? {} : { opcional: true }) },
          () => escolherDescarteAuto(state, p, candidatos, acao.descartar));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.descartar);
        if (indices.length < acao.descartar) break;
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        comprarCartas(state, i, acao.comprar);
        break;
      }
      case 'embaralharMaoOponenteFundoComprar': {
        const mao = [...opp.mao];
        opp.mao = [];
        shuffle(state, mao);
        pushAnim(state, opp, 'deck', mao, 'semAnim');
        if (mao.length) comprarCartas(state, 1 - i, acao.n);
        break;
      }
      case 'descartarTopoDanoPorEnergiaBasicaTipo': {
        const topo = p.deck.splice(0, acao.n);
        const achados = topo.filter((id) => acao.tipoEnergia
          ? BASIC_ENERGY[id] === acao.tipoEnergia
          : cardDef(state, id)?.category === 'Energy').length;
        if (topo.length) pushAnim(state, p, 'descarte', topo, null, 'deck');
        ctx.danoExtra += achados * acao.danoPor - ctx.danoBase;
        break;
      }
      case 'danoBancoSeEnergiaExtra': {
        const custo = origem && ctx.ataqueIndex >= 0
          ? attackCost(state, origem, ctx.ataqueIndex).length : 0;
        if (origem && origem.energias.length >= custo + acao.extra) {
          runActions(state, i, origem, [{ tipo: 'danoBanco', n: acao.n }],
            choices, ctx);
        }
        break;
      }
      case 'curarAtivoSeEnergiaMinima':
        if (p.ativo && p.ativo.energias.length >= acao.minimo) {
          curar(state, i, p.ativo, acao.n);
        }
        break;
      case 'descartarFerramentasEscolhidas': {
        for (let k = 0; k < (acao.max || 2); k++) {
          const alvos = [...allPokemon(p), ...allPokemon(opp)]
            .filter((x) => x.ferramenta);
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx,
            alvos.map((x) => ({ uid: x.uid, carta: x.ferramenta,
              dono: donoDe(state, x) })),
            (ops) => ops.find((o) => o.dono !== i) || ops[0]);
          const alvo = op && instPorUid(state, op.uid)?.inst;
          if (!alvo?.ferramenta) break;
          pushAnim(state, state.jogadores[donoDe(state, alvo)], 'descarte',
            [alvo.ferramenta], null, 'campo', alvo.uid);
          alvo.ferramenta = null;
        }
        break;
      }
      case 'defensorMoedasAtacar':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) opp.ativo.efeitos.push({
          tipo: 'moedasParaAtacar', moedas: acao.moedas,
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'semAnexarEnergiaDefensor':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) opp.ativo.efeitos.push({
          tipo: 'semAnexarEnergiaMao',
          expiraContagem: state.contagemTurnos + 1,
        });
        break;
      case 'previneSeNocaute':
        break; // tratado em executarAtaque após o dano
      case 'evoluirSiDaMao': {
        if (!origem) break;
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.evolveFrom ===
            cardDef(state, origem.id)?.name).map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.mao.splice(idx, 1);
        origem.pilha.push(origem.id);
        origem.id = id;
        origem.evoluiuTurno = state.turno;
        origem.condicoes = {};
        if (acao.contadores) origem.dano += acao.contadores * 10;
        log(state, 'logEvoluiu', { jogador: i, carta: id });
        break;
      }
      case 'moverEnergiaTipoParaSi': {
        if (!origem) break;
        for (const outro of allPokemon(p)) {
          if (outro === origem) continue;
          for (let k = outro.energias.length - 1; k >= 0; k--) {
            if (outro.energias[k].tipo === acao.tipoEnergia) {
              const [movida] = outro.energias.splice(k, 1);
              anexarEnergia(state, i, origem, movida.id);
            }
          }
        }
        log(state, 'logMoveuEnergia', { jogador: i, carta: origem.id });
        break;
      }
      case 'moedasPorNomeDanoUmOponente': {
        const alvos = allPokemon(opp);
        if (!alvos.length) { ctx.semDanoPrincipal = true; break; }
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            remainingHp(state, findPokemon(opp, a.uid)) -
            remainingHp(state, findPokemon(opp, b.uid)))[0]);
        const alvo = op && findPokemon(opp, op.uid);
        const moedas = allPokemon(p).filter((x) =>
          (cardDef(state, x.id)?.name || '').includes(acao.nome)).length;
        let caras = 0;
        for (let k = 0; k < moedas; k++) if (moeda(state, i, ctx)) caras++;
        if (alvo && caras) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: caras * acao.n,
          principal: alvo === opp.ativo, ctx,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'moedasRevelarEmbaralharMaoOponente': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        if (!caras) break;
        log(state, 'logRevelouMaoOponente', { jogador: i, n: opp.mao.length });
        for (let k = 0; k < caras && opp.mao.length; k++) {
          const candidatos = opp.mao.map((id, idx) => idx);
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        }
        shuffle(state, opp.deck);
        break;
      }
      case 'cadaJogadorAnexarEnergiaMao': {
        for (const d of [1 - i, i]) {
          const pl = state.jogadores[d];
          for (let k = 0; k < acao.max; k++) {
            if (!pl.mao.some((id) => isBasicEnergyId(id)) ||
                !allPokemon(pl).length) break;
            const op = escolherAlvoOpcional(state, d, choices, ctx,
              opcoesDe(allPokemon(pl), d), (ops) => ops[0]);
            const alvo = op && findPokemon(pl, op.uid);
            if (!alvo) break;
            const idx = escolherEnergiaCarta(state, d, choices, ctx,
              pl.mao, { destino: alvo,
                filtro: (id) => isBasicEnergyId(id) });
            const [id] = pl.mao.splice(idx, 1);
            anexarEnergia(state, d, alvo, id);
            log(state, 'logAnexouEnergia', { jogador: d, carta: alvo.id, energia: energyTypeOf(state, id) });
          }
        }
        break;
      }
      case 'descartarEnergiaMaoComprarAteTipo': {
        // Jardim Misterioso: o custo é descartar 1 Energia da mão —
        // quem joga escolhe qual (não a primeira da mão).
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.category === 'Energy')
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1, min: 1, acao: 'descartar' },
          () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        const alvo = allPokemon(p).filter((x) =>
          tiposDe(state, x).includes(acao.tipoPokemon)).length;
        while (p.mao.length < alvo && p.deck.length) comprarCartas(state, i, 1);
        break;
      }
      case 'embaralharDescarteEscolha': {
        // "Escolha 1 ou ambas" (Rede Grande de Arrasto me04-078,
        // v0.15.9, pedido literal do Guinsilva): SEM pop-up "quer
        // usar este efeito?" por opção — abre direto UMA seleção
        // com Pokémon {W} e Energias Básicas {W} do descarte ao
        // mesmo tempo, limites independentes (até 3 de cada, um
        // não interfere no outro; só o grupo cheio bloqueia).
        // Confirmar exige pelo menos 1 carta no total; sem nenhum
        // alvo o Treinador nem é jogável (treinadorSemAlvoDescarte).
        const grupos = (acao.opcoes || []).map((opcao) => ({
          max: opcao.max,
          indices: candidatosDescarte(state, i, opcao.filtro,
            origem?.id),
          rotuloChave: rotuloGrupoFiltro(opcao.filtro || {}),
        }));
        const uniao = [...new Set(grupos.flatMap((g) => g.indices))];
        if (!uniao.length) break;
        // Pokémon primeiro, Energias depois (ordem dos grupos).
        const ordem = grupos.flatMap((g) => g.indices)
          .filter((idx, k, todos) => todos.indexOf(idx) === k);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          ordem.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: grupos.reduce((soma, g) => soma + g.max, 0), min: 1,
            modoGrupos: 'independentes', grupos,
            textoChave: 'escolhaEmbaralharDescarte' },
          // IA: até o limite de cada grupo (pelo menos 1, pois há
          // alvo), sem travar e sem jogar sem alvo.
          () => grupos.flatMap((g) => g.indices.slice(0, g.max)));
        const indices = sanearSelecaoGruposIndependentes(grupos,
          (Array.isArray(sel) ? sel : [sel])
            .filter((idx) => uniao.includes(idx)));
        if (!indices.length) return fail('condicaoUso');
        for (const idx of [...indices].sort((a, b) => b - a)) {
          pushAnim(state, p, 'deck', [p.descarte.splice(idx, 1)[0]],
            null, 'descarte');
        }
        shuffle(state, p.deck);
        break;
      }
      case 'trocarBasicoDescarte': {
        // Transformation Tome: exige 2 cópias na mão (a jogada + outra);
        // troca Básico em jogo por Básico do descarte mantendo tudo.
        const outraIdx = p.mao.findIndex((id) =>
          cardDef(state, id)?.name === acao.nomeCarta);
        if (outraIdx < 0) return fail('condicaoUso');
        const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehBasicoForaDeJogo(state, id)).map(({ idx }) => idx);
        const alvos = allPokemon(p).filter((x) => isBasicPokemon(state, x.id));
        if (!candidatos.length || !alvos.length) return fail('condicaoUso');
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) return fail('condicaoUso');
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) return fail('condicaoUso');
        pushAnim(state, p, 'descarte', [p.mao.splice(outraIdx, 1)[0]]);
        const [novoId] = p.descarte.splice(idx, 1);
        pushAnim(state, p, 'descarte', [alvo.id], null, 'campo', alvo.uid);
        alvo.id = novoId;
        alvo.pilha = [];
        log(state, 'logTrocouAtivo', { jogador: i, carta: novoId });
        break;
      }
      case 'descartarEnergiaMaoDano': {
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.category === 'Energy')
          .map(({ idx }) => idx);
        const maximo = Math.min(candidatos.length, acao.max);
        if (!maximo) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: maximo, min: 0, acao: 'descartar',
            opcional: true }, () => candidatos.slice(0, maximo));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, maximo);
        for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        ctx.danoExtra += indices.length * acao.porCarta -
          (acao.mais ? 0 : ctx.danoBase);
        break;
      }
      case 'moedaDescartarAleatoriaMaoOponente':
        if (moeda(state, i, ctx) && opp.mao.length) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'descarte', [id], null, 'mao');
          log(state, 'logDescartouMaoOponente', { jogador: i, carta: id });
        }
        break;
      case 'anexarEnergiaDescarteEstagio': {
        const alvos = allPokemon(p).filter((x) =>
          cardDef(state, x.id)?.stage === acao.estagio);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const indices = escolherEnergiasCartas(state, i, choices, ctx,
          p.descarte, acao.max, { destino: alvo,
            filtro: (id) => isBasicEnergyId(id) });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'anexarDescarteAteEnergiaOponente': {
        const limite = allPokemon(opp)
          .reduce((soma, x) => soma + x.energias.length, 0);
        for (let k = 0; k < limite; k++) {
          const idx = p.descarte.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0) break;
          const alvos = allPokemon(p).filter((x) =>
            tiposDe(state, x).includes(acao.tipoPokemon));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        }
        break;
      }
      case 'nocauteiaHpRestanteAte':
        for (const alvo of [...allPokemon(opp)]) {
          const restante = remainingHp(state, alvo);
          if (restante > 0 && restante <= acao.n &&
              !previneEfeitos(state, alvo)) {
            aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: alvo,
              defensorDono: 1 - i, dano: restante, contadores: true, ctx,
            });
          }
        }
        break;
      case 'embaralharEnergiasSiDanoUmOponente': {
        if (origem) {
          const energias = origem.energias.map((e) => e.id);
          origem.energias = [];
          pushAnim(state, p, 'deck', energias, 'voltarDeck', 'campo', origem.uid);
          shuffle(state, p.deck);
        }
        runActions(state, i, origem,
          [{ tipo: 'danoUmOponente', n: acao.n }], choices, ctx);
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarEnergiasSiDanoUmOponente': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        runActions(state, i, origem,
          [{ tipo: 'danoUmOponente', n: acao.n }], choices, ctx);
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'revelarNomesMaoDano': {
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => acao.nomes.includes(cardDef(state, id)?.name))
          .map(({ idx }) => idx);
        if (!candidatos.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: candidatos.length }, () => candidatos);
        const indicesRevelados = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx));
        revelarCartas(state, i, i,
          indicesRevelados.map((idx) => p.mao[idx]), ctx,
          { zona: 'mao', tituloChave: 'revelarMaoTitulo' });
        log(state, 'logRevelouCartasMao',
          { jogador: i, n: indicesRevelados.length });
        ctx.danoExtra += indicesRevelados.length * acao.n - ctx.danoBase;
        break;
      }
      case 'descartarQualquerComprarAte': {
        const candidatos = p.mao.map((id, idx) => idx)
          .filter((idx) => idx !== ctx.cartaMaoIdx);
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
            { max: candidatos.length, min: 0, acao: 'descartar',
              opcional: true }, () => []);
          const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx)).sort((a, b) => b - a);
          for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        while (p.mao.length < acao.n && p.deck.length) comprarCartas(state, i, 1);
        break;
      }
      case 'moverEnergiaBancoAtivoTipo': {
        if (!p.ativo) break;
        const fontes = p.banco.filter((b) =>
          b.energias.some((e) => e.tipo === acao.tipoEnergia));
        if (!fontes.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
          (ops) => ops[0]);
        const fonte = op && findPokemon(p, op.uid);
        if (!fonte) break;
        const [k] = escolherEnergiasAnexadas(state, i, choices, ctx,
          fonte, 1, { filtro: (e) => e.tipo === acao.tipoEnergia,
            modo: 'moverPropria', destino: p.ativo,
            textoChave: 'escolhaEnergiaMover' });
        const [movida] = fonte.energias.splice(k, 1);
        anexarEnergia(state, i, p.ativo, movida.id);
        log(state, 'logMoveuEnergia', { jogador: i, carta: p.ativo.id });
        break;
      }
      case 'anexarEnergiaMaoTipo': {
        const idx = p.mao.findIndex((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0) break;
        const alvos = allPokemon(p).filter((x) =>
          tiposDe(state, x).includes(acao.tipoPokemon));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        break;
      }
      case 'moedasAteCoroaDescartarTopoOponente': {
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        const topo = opp.deck.splice(0, caras);
        if (topo.length) pushAnim(state, opp, 'descarte', topo, null, 'deck');
        break;
      }
      case 'moedasPorEnergiaTipoSi': {
        let caras = 0;
        const total = origem ? origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length : 0;
        for (let k = 0; k < total; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - ctx.danoBase;
        break;
      }
      case 'acaoSeJogouCarta':
        if ((p.cartasJogadasTurno || []).includes(acao.nome)) {
          runActions(state, i, origem, acao.acoes, choices, ctx);
        }
        break;
      case 'acaoSeJogouMarcador':
        if ((p.cartasJogadasTurnoIds || []).some((id) =>
            temMarcador(state, id, acao.marcador) &&
            (!acao.trainerType ||
              cardDef(state, id)?.trainerType === acao.trainerType))) {
          runActions(state, i, origem, acao.acoes, choices, ctx);
        }
        break;
      case 'defensorNaoUsaAtaqueEscolhido': {
        if (!opp.ativo) break;
        const ataques = cardDef(state, opp.ativo.id)?.attacks || [];
        if (!ataques.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'copiarAtaque',
          ataques.map((a, idx) => ({ indice: idx, carta: opp.ativo.id,
            nome: a.name })),
          { max: 1, min: 1, textoChave: 'escolhaBloquearAtaque' },
          () => [0]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (idx >= 0 && idx < ataques.length) {
          opp.ativo.naoPodeUsar = { ataque: idx, nome: ataques[idx].name,
            ateContagem: state.contagemTurnos + 1 };
        }
        break;
      }
      case 'moedasAteCoroaBuscarEnergiaAnexarSi': {
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        if (caras && origem) {
          runActions(state, i, origem, [{ tipo: 'buscarNoDeck', max: caras,
            filtro: { energiaBasica: true }, destino: 'anexarSi' }],
            choices, ctx);
        }
        break;
      }
      case 'descartarAleatoriasMaoOponenteAte':
        while (opp.mao.length > acao.n) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'descarte', [id], null, 'mao');
          log(state, 'logDescartouMaoOponente', { jogador: i, carta: id });
        }
        break;
      case 'escolherCartaMaoOponenteFundo': {
        revelarMaoInteira(state, i, ctx);
        const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cartaCombina(state, id, acao.filtro || {}))
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = opp.mao.splice(idx, 1);
        pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        if (acao.oponenteCompraSePos) {
          let quer = true;
          if (!opp.ia) {
            const sel2 = pedirEscolha(state, 1 - i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            quer = (Array.isArray(sel2) ? sel2[0] : sel2) === 'sim';
          }
          if (quer) comprarCartas(state, 1 - i, 1);
        }
        break;
      }
      case 'descartarEnergiaTodosSeusDano': {
        const opcoes = [];
        for (const x of allPokemon(p)) {
          x.energias.forEach((e, idx) => {
            if (acao.qualquerEnergia || (acao.tipoEnergia
                ? e.tipo === acao.tipoEnergia : isBasicEnergyId(e.id))) {
              opcoes.push({ indice: `${x.uid}:${idx}`, carta: e.id });
            }
          });
        }
        if (!opcoes.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const maximoDesc = Math.min(opcoes.length, acao.max ?? opcoes.length);
        const sel = pedirEscolha(state, i, choices, ctx, 'descartarEnergiaSi',
          opcoes, { max: maximoDesc, textoChave: 'escolhaEnergiaDescartar' },
          () => autoOpcoesEnergiaUid(state, p, opcoes, maximoDesc));
        const escolhidas = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((v) => opcoes.some((o) => o.indice === v))
          .slice(0, maximoDesc);
        // Descarta de trás para frente por Pokémon para não deslocar índices.
        const porUid = {};
        for (const v of escolhidas) {
          const [uid, idx] = String(v).split(':');
          (porUid[uid] ||= []).push(Number(idx));
        }
        let descartadas = 0;
        for (const [uid, indices] of Object.entries(porUid)) {
          const alvo = findPokemon(p, uid);
          if (!alvo) continue;
          for (const idx of indices.sort((a, b) => b - a)) {
            if (acao.qualquerEnergia || (acao.tipoEnergia
                ? alvo.energias[idx]?.tipo === acao.tipoEnergia
                : isBasicEnergyId(alvo.energias[idx]?.id))) {
              descartarEnergiaDe(state, i, alvo, idx, ctx);
              descartadas++;
            }
          }
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'danoExtraDanoRecebidoUltimoTurno':
        if (origem?.danoRecebidoContagem === state.contagemTurnos - 1) {
          ctx.danoExtra += origem.danoRecebidoTotal || 0;
        }
        break;
      case 'anexarEnergiaMaoBancoTipo': {
        const idx = p.mao.findIndex((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0) break;
        const alvos = p.banco.filter((b) =>
          tiposDe(state, b).includes(acao.tipoPokemon));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        break;
      }
      case 'descartarEnergiaSiDanoDoisOponente': {
        if (origem) {
          descartarEnergiasEscolhidas(state, i, origem,
            escolherEnergiasAnexadas(state, i, choices, ctx, origem,
              acao.descartar), ctx);
        }
        runActions(state, i, origem, [{ tipo: 'danoDoisOponente',
          n: acao.n, quantidade: acao.quantidade || 2 }], choices, ctx);
        break;
      }
      case 'descartarFerramentaOuEnergiaEspecialOuEstadio': {
        // Modal carta a carta (auditoria 1.5): cada opção tem valor
        // único (uid:tipo:slot/índice) — o mesmo Pokémon pode ter
        // Ferramenta E Energia Especial, e o Estádio não é um
        // Pokémon clicável na mesa. nome = Pokémon dono da carta,
        // p/ o rótulo do modal distinguir cópias iguais.
        const opcoes = [];
        for (const x of allPokemon(opp)) {
          for (const slot of ['ferramenta', 'ferramenta2']) {
            if (x[slot]) {
              opcoes.push({ valor: `${x.uid}:ferramenta:${slot}`,
                uid: x.uid, carta: x[slot], dono: 1 - i,
                tipo: 'ferramenta', slot, nome: cardDef(state, x.id)?.name });
            }
          }
          x.energias.forEach((e, idx) => {
            if (!isBasicEnergyId(e.id)) {
              opcoes.push({ valor: `${x.uid}:energia:${idx}`,
                uid: x.uid, carta: e.id, dono: 1 - i,
                tipo: 'energia', indice: idx,
                nome: cardDef(state, x.id)?.name });
            }
          });
        }
        if (state.estadio) {
          opcoes.push({ valor: 'estadio', uid: 'estadio',
            carta: state.estadio, dono: 1 - i, tipo: 'estadio' });
        }
        if (!opcoes.length) break;
        const sel = pedirEscolha(state, i, choices, ctx,
          'descartarCartaEmJogo', opcoes,
          { max: 1, min: 1, textoChave: 'escolhaDescartarEmJogo' },
          () => [opcoes[0].valor]);
        const escolhido = opcoes.find((o) => o.valor ===
          (Array.isArray(sel) ? sel[0] : sel)) || opcoes[0];
        if (escolhido.tipo === 'estadio') {
          pushAnim(state, state.jogadores[state.estadioDono ?? i], 'descarte', [state.estadio]);
          state.estadio = null;
        } else {
          const alvo = findPokemon(opp, escolhido.uid);
          if (alvo && escolhido.tipo === 'ferramenta') {
            pushAnim(state, opp, 'descarte', [escolhido.carta], null, 'campo', alvo.uid);
            if (escolhido.slot && alvo[escolhido.slot] === escolhido.carta) {
              alvo[escolhido.slot] = null;
            } else if (alvo.ferramenta === escolhido.carta) alvo.ferramenta = null;
            else if (alvo.ferramenta2 === escolhido.carta) alvo.ferramenta2 = null;
          } else if (alvo) {
            descartarEnergiaDe(state, 1 - i, alvo, escolhido.indice, ctx);
          }
        }
        break;
      }
      case 'olharTopoBancoTipoFundo': {
        const topo = p.deck.splice(0, acao.n);
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id) &&
            (cardDef(state, id)?.types || []).includes(acao.tipoPokemon))
          .map(({ idx }) => idx);
        let escolhido = -1;
        if (topo.length) {
          // Topo inteiro no modal (grupo 4): quem olha vê todas;
          // só os candidatos do tipo são clicáveis, o resto fica
          // bloqueado — inclusive sem candidato/vaga (max 0, só
          // olhar e confirmar).
          const podeBaixar = candidatos.length &&
            p.banco.length < limiteBanco(state, i);
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: podeBaixar ? 1 : 0, candidatos,
              textoChave: 'escolhaBaixarTopoBanco' },
            () => podeBaixar ? [candidatos[0]] : []);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (podeBaixar && candidatos.includes(idx)) escolhido = idx;
        }
        const resto = [];
        topo.forEach((id, idx) => {
          if (idx === escolhido) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          } else resto.push(id);
        });
        shuffle(state, resto);
        pushAnim(state, p, 'deck', resto, 'semAnim');
        break;
      }
      case 'danoBancoAmbosTodos':
        for (const d of [0, 1]) {
          for (const b of [...state.jogadores[d].banco]) {
            aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: b,
              defensorDono: d, dano: acao.n, ctx,
            });
          }
        }
        break;
      case 'danoUmOponentePorEnergiaTipoSi': {
        const qtd = origem ? origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length : 0;
        if (qtd) runActions(state, i, origem,
          [{ tipo: 'danoUmOponente', n: qtd * acao.n }], choices, ctx);
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarEnergiaBasicaMaoExataOuNada': {
        const indices = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx);
        if (indices.length < acao.n) {
          ctx.semDanoPrincipal = true;
          log(state, 'logAtaqueSemEfeito', { jogador: i, carta: origem?.id });
          break;
        }
        for (const idx of indices.slice(0, acao.n).sort((a, b) => b - a)) {
          pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        break;
      }
      case 'opcionalDanoSiCondicao': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        if (origem) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: origem,
          defensorDono: i, dano: acao.n, ctx,
        });
        if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        break;
      }
      case 'curarBancoTipo': {
        const alvos = p.banco.filter((b) =>
          tiposDe(state, b).includes(acao.tipoPokemon) && b.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) curar(state, i, alvo, acao.n);
        break;
      }
      case 'descartarEnergiaSiDanoUmOponente': {
        if (origem) {
          descartarEnergiasEscolhidas(state, i, origem,
            escolherEnergiasAnexadas(state, i, choices, ctx, origem,
              acao.descartar), ctx);
        }
        runActions(state, i, origem,
          [{ tipo: 'danoUmOponente', n: acao.n }], choices, ctx);
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'moedasAnexarEnergiaDescarteBanco': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        for (let k = 0; k < caras; k++) {
          const temEnergia = p.descarte.some((id) => acao.tipoEnergia
            ? BASIC_ENERGY[id] === acao.tipoEnergia
            : isBasicEnergyId(id));
          if (!temEnergia || !p.banco.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            p.descarte, { destino: alvo, filtro: (id) =>
              acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
                : isBasicEnergyId(id) });
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'trocarSiAtivo': {
        if (!origem || !p.banco.includes(origem) || !p.ativo) break;
        p.banco = p.banco.filter((b) => b !== origem);
        p.ativo.condicoes = {};
        p.banco.push(p.ativo);
        p.ativo = origem;
        log(state, 'logTrocouAtivo', { jogador: i, carta: origem.id });
        break;
      }
      case 'buscarEnergiaCadaBanco':
        for (const b of [...p.banco]) {
          const idx = p.deck.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, b, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: b.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        break;
      case 'nocauteiaSeContadoresExatos': {
        const alvosEx = (acao.qualquer ? allPokemon(opp) : [opp.ativo])
          .filter((x) => x && Math.floor(x.dano / 10) === acao.n &&
            !previneEfeitos(state, x));
        if (!alvosEx.length) break;
        const opEx = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvosEx, 1 - i), (ops) => ops[0]);
        const alvoEx = opEx && findPokemon(opp, opEx.uid);
        if (alvoEx) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvoEx,
          defensorDono: 1 - i, dano: remainingHp(state, alvoEx),
          contadores: true, ctx,
        });
        break;
      }
      case 'revelarDescartarCartaMaoOponente': {
        log(state, 'logRevelouMaoOponente', { jogador: i, n: opp.mao.length });
        if (!opp.mao.length) break;
        const candidatos = opp.mao.map((id, idx) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (candidatos.includes(idx)) {
          pushAnim(state, opp, 'descarte', [opp.mao.splice(idx, 1)[0]], null, 'mao');
        }
        break;
      }
      case 'previneDeExUmSeu': {
        const alvos = allPokemon(p);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) alvo.efeitos.push({ tipo: 'previneDeEx',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      }
      case 'perguntarPremioOuComprar': {
        let resposta = 'nao';
        if (opp.ia) {
          resposta = opp.premios.length === 1 && p.premios.length > 1
            ? 'sim' : 'nao';
        } else {
          // escolhaOpcoes (auditoria 1.4): são dois desfechos, não
          // sim/não — os botões dizem o que cada um faz.
          const sel = pedirEscolha(state, 1 - i, choices, ctx, 'escolhaOpcoes',
            [{ valor: 'premio', rotuloChave: 'escolhaBarganhaPremio' },
              { valor: 'comprar', rotuloChave: 'escolhaBarganhaComprar',
                n: acao.n }],
            { max: 1, textoChave: 'escolhaOpcoesTitulo' },
            () => ['comprar']);
          resposta = Array.isArray(sel) ? sel[0] : sel;
        }
        if (resposta === 'premio' || resposta === 'sim') {
          for (const d of [i, 1 - i]) {
            const pl = state.jogadores[d];
            if (pl.premios.length) {
              pegarPremio(state, pl);
            }
          }
        } else comprarCartas(state, i, acao.n);
        break;
      }
      case 'curarTudoMegaExEnergiaMao': {
        const alvos = allPokemon(p).filter((x) => isMegaEx(state, x.id) && x.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => [...ops].sort((a, b) =>
            findPokemon(p, b.uid).dano - findPokemon(p, a.uid).dano)[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const curou = alvo.dano > 0;
        curar(state, i, alvo, 9999);
        if (curou && alvo.energias.length) {
          const energias = alvo.energias.map((e) => e.id);
          alvo.energias = [];
          pushAnim(state, p, 'mao', energias, null, 'campo', alvo.uid);
        }
        break;
      }
      case 'anexarEnergiaMaoSiAte': {
        if (!origem) break;
        const indices = escolherEnergiasCartas(state, i, choices, ctx,
          p.mao, acao.max, { destino: origem, filtro: (id) =>
            acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
              : isBasicEnergyId(id) });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'nocauteiaMenorHpRestante': {
        const alvos = [...allPokemon(p), ...allPokemon(opp)]
          .filter((x) => x !== origem);
        if (!alvos.length) break;
        const menor = Math.min(...alvos.map((x) => remainingHp(state, x)));
        const candidatos = alvos.filter((x) => remainingHp(state, x) === menor);
        const op = escolherAlvo(state, i, choices, ctx,
          candidatos.map((x) => ({ uid: x.uid, carta: x.id, dono: donoDe(state, x) })),
          (ops) => ops.find((o) => o.dono !== i) || ops[0]);
        const alvo = op && instPorUid(state, op.uid)?.inst;
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: donoDe(state, alvo), dano: remainingHp(state, alvo),
          contadores: true, ctx,
        });
        break;
      }
      case 'opcionalDescartarEnergiasDanoExtra': {
        if (!origem?.energias.length) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        if (acao.embaralhar) {
          const energias = origem.energias.map((e) => e.id);
          origem.energias = [];
          pushAnim(state, p, 'deck', energias, 'voltarDeck', 'campo', origem.uid);
          shuffle(state, p.deck);
        } else {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        ctx.danoExtra += acao.n;
        break;
      }
      case 'moedasAteCoroaEmbaralharAleatoriasMaoOponente': {
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        const reveladas = [];
        for (let k = 0; k < caras && opp.mao.length; k++) {
          const idx = Math.floor(rng(state) * opp.mao.length);
          reveladas.push(opp.mao.splice(idx, 1)[0]);
        }
        revelarCartas(state, i, 1 - i, reveladas, ctx,
          { zona: 'maoAleatoria' });
        if (reveladas.length) {
          log(state, 'logRevelouCartaMaoOponente',
            { jogador: i, n: reveladas.length });
        }
        for (const id of reveladas) {
          pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        }
        shuffle(state, opp.deck);
        break;
      }
      case 'danoBaseSeContadoresDefensor':
        if (opp.ativo?.dano > 0) ctx.danoExtra += acao.n - ctx.danoBase;
        break;
      case 'trocarCartaMaoTopoDeck': {
        if (!p.mao.length || !p.deck.length) break;
        const candidatos = p.mao.map((id, idx) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const topo = p.deck.shift();
        p.deck.unshift(p.mao[idx]);
        p.mao[idx] = topo;
        break;
      }
      case 'moedaEmbaralharPokemonOponenteDeck': {
        if (!moeda(state, i, ctx)) break;
        const alvos = allPokemon(opp);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        pushAnim(state, opp, 'deck',
          [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id)],
          'voltarDeck', 'campo', alvo.uid);
        if (alvo.ferramenta) pushAnim(state, opp, 'deck', [alvo.ferramenta], 'voltarDeck', 'campo', alvo.uid);
        if (alvo.ferramenta2) pushAnim(state, opp, 'deck', [alvo.ferramenta2], 'voltarDeck', 'campo', alvo.uid);
        if (opp.ativo === alvo) { opp.ativo = null; ctx.precisaPromover = 1 - i; }
        opp.banco = opp.banco.filter((b) => b !== alvo);
        shuffle(state, opp.deck);
        break;
      }
      case 'descartarTopoSeApoiadorUsarEfeito': {
        if (!p.deck.length) break;
        const [id] = p.deck.splice(0, 1);
        pushAnim(state, p, 'descarte', [id], null, 'deck');
        const eff = effectDef(state, id)?.treinador;
        if (cardDef(state, id)?.trainerType === 'Supporter' && eff?.acoes) {
          runActions(state, i, origem, eff.acoes, choices, ctx);
        }
        break;
      }
      case 'energiaTipoParaMaoSi': {
        if (!origem) break;
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, acao.n,
          { filtro: (e) => e.tipo === acao.tipoEnergia,
            modo: 'paraMaoPropria', textoChave: 'escolhaEnergiaParaMao' });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [movida] = origem.energias.splice(idx, 1);
          pushAnim(state, p, 'mao', [movida.id], null, 'campo', origem.uid);
        }
        break;
      }
      case 'descartarEstadioOponenteBloquear':
        if (state.estadio && state.estadioDono === 1 - i) {
          pushAnim(state, opp, 'descarte', [...state.estadioCartas], null, 'estadio');
          state.estadio = null; state.estadioDono = null; state.estadioCartas = [];
          opp.efeitosJogador = opp.efeitosJogador || [];
          opp.efeitosJogador.push({ tipo: 'naoJogaEstadio',
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'danoPorEnergiaBasicaTipoDescarteEmbaralhar': {
        const achadas = p.descarte.filter((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        ctx.danoExtra += achadas.length * acao.n - ctx.danoBase;
        p.descarte = p.descarte.filter((id) =>
          BASIC_ENERGY[id] !== acao.tipoEnergia);
        pushAnim(state, p, 'deck', achadas, 'voltarDeck', 'descarte');
        shuffle(state, p.deck);
        break;
      }
      case 'defensorAnexarEnergiaContadores':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'contadoresAoAnexarEnergia',
            n: acao.n, expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'contadoresAtivoOponentePorCartaMao':
        if (opp.ativo && p.mao.length) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: opp.ativo,
          defensorDono: 1 - i, dano: p.mao.length * acao.n * 10,
          contadores: true, ctx,
        });
        break;
      case 'olharTopoAnexarEnergias': {
        const topo = p.deck.splice(0, acao.n);
        const resto = [];
        const alvosTopo = acao.tipoPokemonAlvo
          ? allPokemon(p).filter((x) =>
              tiposDe(state, x).includes(acao.tipoPokemonAlvo))
          : allPokemon(p);
        // Topo inteiro no modal (grupo 4): Energias Básicas são os
        // candidatos clicáveis; o resto aparece bloqueado. Seleção
        // única de quantas anexar, alvo um a um depois.
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => isBasicEnergyId(id)).map(({ idx }) => idx);
        let anexar = [];
        if (topo.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: alvosTopo.length ? candidatos.length : 0,
              candidatos, textoChave: 'escolhaAnexarEnergiasTopo' },
            () => alvosTopo.length ? candidatos : []);
          anexar = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx));
        }
        for (const [idx, id] of topo.entries()) {
          if (anexar.includes(idx) && alvosTopo.length) {
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(alvosTopo, i), (ops) => ops[0]);
            const alvo = op && findPokemon(p, op.uid);
            if (alvo) {
              anexarEnergia(state, i, alvo, id);
              log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
              continue;
            }
          }
          resto.push(id);
        }
        shuffle(state, resto);
        pushAnim(state, p, 'deck', resto, 'semAnim');
        break;
      }
      case 'moedaEscolherCondicao': {
        if (!moeda(state, i, ctx) || !opp.ativo) break;
        const condicoes = ['envenenado', 'queimado', 'adormecido', 'paralisado', 'confuso'];
        const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
          condicoes.map((c) => ({ valor: c, rotuloChave: `cond_${c}` })),
          { max: 1, textoChave: 'escolhaCondicaoTitulo' },
          () => [melhorCondicaoAuto(opp.ativo, condicoes)]);
        const condicao = Array.isArray(sel) ? sel[0] : sel;
        if (condicoes.includes(condicao)) {
          aplicarCondicao(state, 1 - i, opp.ativo, condicao, i);
        }
        break;
      }
      case 'moedasAteCoroaBuscarCartas': {
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        if (caras) runActions(state, i, origem, [{ tipo: 'buscarNoDeck',
          max: caras, filtro: {}, destino: 'mao' }], choices, ctx);
        break;
      }
      case 'moverEnergiaBancoAtivoQualquer': {
        if (!p.ativo) break;
        for (const b of p.banco) {
          while (b.energias.length) {
            const movida = b.energias.shift();
            anexarEnergia(state, i, p.ativo, movida.id);
          }
        }
        log(state, 'logMoveuEnergia', { jogador: i, carta: p.ativo.id });
        break;
      }
      case 'moedasAmbas': {
        const caras = [moeda(state, i, ctx), moeda(state, i, ctx)]
          .filter(Boolean).length;
        if (caras === 2) runActions(state, i, origem, acao.acoes, choices, ctx);
        break;
      }
      case 'curarTudoUmSeu': {
        const alvos = (acao.somenteBanco ? p.banco : allPokemon(p))
          .filter((x) => x.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) curar(state, i, alvo, 9999);
        break;
      }
      case 'devolveProprioTipo': {
        const alvos = allPokemon(p).filter((x) =>
          isEvolution(state, x.id) && tiposDe(state, x).includes(acao.tipoPokemon));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo || !alvo.pilha.length) break;
        const evolucoes = [...alvo.pilha.slice(1), alvo.id];
        alvo.id = alvo.pilha[0];
        alvo.pilha = [];
        alvo.evoluiuTurno = state.turno;
        pushAnim(state, p, 'mao', evolucoes, null, 'campo', alvo.uid);
        break;
      }
      case 'descartarEnergiaBancoDanoExtra': {
        const opcoes = [];
        for (const b of p.banco) {
          b.energias.forEach((e, idx) => {
            if (!acao.basica || isBasicEnergyId(e.id)) opcoes.push({
              indice: `${b.uid}:${idx}`, carta: e.id });
          });
        }
        const maximo = Math.min(opcoes.length, acao.max);
        if (!maximo) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'descartarEnergiaSi',
          opcoes, { max: maximo, textoChave: 'escolhaEnergiaDescartar' },
          () => autoOpcoesEnergiaUid(state, p, opcoes, maximo));
        const escolhidas = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((v) => opcoes.some((o) => o.indice === v)).slice(0, maximo);
        const porUid = {};
        for (const v of escolhidas) {
          const [uid, idx] = String(v).split(':');
          (porUid[uid] ||= []).push(Number(idx));
        }
        let descartadas = 0;
        for (const [uid, indices] of Object.entries(porUid)) {
          const alvo = findPokemon(p, uid);
          if (!alvo) continue;
          for (const idx of indices.sort((a, b) => b - a)) {
            if (alvo.energias[idx]) {
              descartarEnergiaDe(state, i, alvo, idx, ctx);
              descartadas++;
            }
          }
        }
        ctx.danoExtra += descartadas * acao.porCarta;
        break;
      }
      case 'contadoresMultiOponente': {
        for (let k = 0; k < acao.alvos; k++) {
          const alvos = allPokemon(opp);
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
            (ops) => [...ops].sort((a, b) =>
              remainingHp(state, findPokemon(opp, a.uid)) -
              remainingHp(state, findPokemon(opp, b.uid)))[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.contadores * 10,
            contadores: true, ctx,
          });
        }
        break;
      }
      case 'moverEnergiaSiBanco': {
        if (!origem || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, acao.n, { modo: 'moverPropria', destino: alvo,
            textoChave: 'escolhaEnergiaMover' });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [movida] = origem.energias.splice(idx, 1);
          anexarEnergia(state, i, alvo, movida.id);
        }
        log(state, 'logMoveuEnergia', { jogador: i, carta: alvo.id });
        break;
      }
      case 'descartarEnergiaNomeSiDescartarAtivoOponente': {
        if (!origem) break;
        const k = origem.energias.findIndex((e) =>
          cardDef(state, e.id)?.name === acao.nomeEnergia);
        if (k < 0) { ctx.semDanoPrincipal = true; break; }
        descartarEnergiaDe(state, i, origem, k, ctx);
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          const alvo = opp.ativo;
          pushAnim(state, opp, 'descarte',
            [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id)],
            null, 'campo', alvo.uid);
          if (alvo.ferramenta) pushAnim(state, opp, 'descarte', [alvo.ferramenta], null, 'campo', alvo.uid);
          if (alvo.ferramenta2) pushAnim(state, opp, 'descarte', [alvo.ferramenta2], null, 'campo', alvo.uid);
          opp.ativo = null;
          ctx.precisaPromover = 1 - i;
          log(state, 'logDescartadoEfeito', { jogador: 1 - i, carta: alvo.id });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'comprarAteSeTodosNome': {
        const todos = allPokemon(p).length > 0 && allPokemon(p).every((x) =>
          (cardDef(state, x.id)?.name || '').includes(acao.nome));
        const alvo = todos ? acao.n2 : acao.n;
        while (p.mao.length < alvo && p.deck.length) comprarCartas(state, i, 1);
        break;
      }
      case 'trocarAtivoNomeAmbos': {
        if (!p.ativo || !(cardDef(state, p.ativo.id)?.name || '').includes(acao.nome)) break;
        const bancoNome = p.banco.filter((b) =>
          (cardDef(state, b.id)?.name || '').includes(acao.nome));
        if (!bancoNome.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(bancoNome, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        p.banco = p.banco.filter((b) => b !== novo);
        p.ativo.condicoes = {};
        p.banco.push(p.ativo);
        p.ativo = novo;
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        gatilhoAoMoverAtivo(state, i, novo);
        if (opp.banco.length) {
          runActions(state, i, origem, [{ tipo: 'trocarBancoOponente' }],
            choices, ctx);
        }
        break;
      }
      case 'descartarEnergiaBasicaMaoExataNocauteia': {
        const indices = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx);
        if (indices.length < acao.n) {
          ctx.semDanoPrincipal = true;
          log(state, 'logAtaqueSemEfeito', { jogador: i, carta: origem?.id });
          break;
        }
        for (const idx of indices.slice(0, acao.n).sort((a, b) => b - a)) {
          pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: remainingHp(state, opp.ativo),
            contadores: true, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'anexarEnergiaBasicaDescarteSi': {
        if (!origem) break;
        const idx = escolherEnergiaCarta(state, i, choices, ctx,
          p.descarte, { destino: origem,
            filtro: (id) => isBasicEnergyId(id) });
        if (idx < 0) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, origem, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        break;
      }
      case 'escolherOponenteVezesDano': {
        for (let k = 0; k < acao.vezes; k++) {
          const alvos = allPokemon(opp);
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
            (ops) => [...ops].sort((a, b) =>
              remainingHp(state, findPokemon(opp, a.uid)) -
              remainingHp(state, findPokemon(opp, b.uid)))[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n,
            principal: alvo === opp.ativo, ignorarFraqueza: true,
            ignorarResistencia: true, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'recuperaCondicoesSi':
        if (origem) { origem.condicoes = {}; origem.venenoContadores = 1; }
        break;
      case 'descartarFundoDeckSiTopo': {
        if (!origem || !p.deck.length) break;
        pushAnim(state, p, 'descarte', [p.deck.pop()], null, 'deck');
        const posicao = p.banco.includes(origem) ? 'banco'
          : p.ativo === origem ? 'ativo' : null;
        if (!posicao) break;
        pushAnim(state, p, 'descarte',
          [...origem.pilha, ...origem.energias.map((e) => e.id)],
          null, 'campo', origem.uid);
        if (origem.ferramenta) pushAnim(state, p, 'descarte', [origem.ferramenta], null, 'campo', origem.uid);
        if (origem.ferramenta2) pushAnim(state, p, 'descarte', [origem.ferramenta2], null, 'campo', origem.uid);
        if (posicao === 'ativo') { p.ativo = null; ctx.precisaPromover = i; }
        p.banco = p.banco.filter((b) => b !== origem);
        p.deck.unshift(origem.id);
        break;
      }
      case 'opcionalDescartarEstadioDanoExtra': {
        if (!state.estadio) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        pushAnim(state, state.jogadores[state.estadioDono ?? i], 'descarte',
          [...state.estadioCartas], null, 'estadio');
        state.estadio = null; state.estadioDono = null; state.estadioCartas = [];
        ctx.danoExtra += acao.n;
        break;
      }
      case 'opcionalDanoExtraDanoSi': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        ctx.danoExtra += acao.extra;
        if (origem) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: origem,
          defensorDono: i, dano: acao.si, ctx,
        });
        break;
      }
      case 'moverContadorNomeOutro': {
        const fontes = allPokemon(p).filter((x) =>
          (cardDef(state, x.id)?.name || '').includes(acao.nome) && x.dano >= 10);
        if (!fontes.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
          (ops) => ops[0]);
        const fonte = op && findPokemon(p, op.uid);
        if (!fonte) break;
        const destinos = allPokemon(p).filter((x) => x !== fonte);
        if (!destinos.length) break;
        const op2 = escolherAlvo(state, i, choices, ctx, opcoesDe(destinos, i),
          (ops) => ops[0]);
        const destino = op2 && findPokemon(p, op2.uid);
        if (!destino) break;
        fonte.dano -= 10;
        destino.dano += 10;
        break;
      }
      case 'contraDanoIgualProximoTurno':
        if (origem) origem.efeitos.push({ tipo: 'contraDanoIgual',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'moedasAmbasCoroaDanoSi': {
        const caras = [moeda(state, i, ctx), moeda(state, i, ctx)]
          .filter(Boolean).length;
        if (caras === 0 && origem) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: origem,
          defensorDono: i, dano: acao.n, ctx,
        });
        break;
      }
      case 'recuperarNomeDescarte': {
        // Com filtro (Ho-Oh: Básicos; Salamence ex: {Dragon}) a
        // escolha é do jogador no modal aprovado; por nome exato
        // continua automático (cópias do mesmo nome são iguais).
        // v0.14.5: antes o descritor vinha como "nome" ("Basic
        // Pokémon") e nunca achava nada no descarte.
        if (acao.filtro) {
          const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => cartaCombina(state, id, acao.filtro, origem?.id) &&
              !naoRecuperaDescarte(state, id))
            .map(({ idx }) => idx);
          const vagas = acao.destino === 'banco'
            ? limiteBanco(state, i) - p.banco.length : acao.max;
          const max = Math.max(0, Math.min(acao.max, vagas));
          let escolhidos = [];
          if (candidatos.length && max > 0) {
            const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
              candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
              { max, min: 0, acao: 'pegar' },
              () => [...candidatos].sort((a, b) =>
                (cardDef(state, p.descarte[b])?.hp || 0) -
                (cardDef(state, p.descarte[a])?.hp || 0)).slice(0, max));
            escolhidos = [...new Set(Array.isArray(sel) ? sel : [sel])]
              .filter((idx) => candidatos.includes(idx)).slice(0, max);
          }
          const cartasRec = [...escolhidos].sort((a, b) => b - a)
            .map((idx) => p.descarte.splice(idx, 1)[0]);
          for (const idRec of cartasRec) {
            if (acao.destino === 'banco') {
              p.banco.push(makePokemon(state, idRec));
              log(state, 'logBaixou', { jogador: i, carta: idRec });
            } else {
              pushAnim(state, p, 'mao', [idRec], null, 'descarte');
              log(state, 'logRecuperouDescarte',
                { jogador: i, carta: idRec });
            }
          }
          break;
        }
        for (let k = 0; k < acao.max; k++) {
          if (acao.destino === 'banco' &&
              p.banco.length >= limiteBanco(state, i)) break;
          const idx = p.descarte.findIndex((id) =>
            cardDef(state, id)?.name === acao.nome &&
            !naoRecuperaDescarte(state, id));
          if (idx < 0) break;
          const [idRec] = p.descarte.splice(idx, 1);
          if (acao.destino === 'banco') {
            p.banco.push(makePokemon(state, idRec));
            log(state, 'logBaixou', { jogador: i, carta: idRec });
          } else {
            pushAnim(state, p, 'mao', [idRec], null, 'descarte');
            log(state, 'logRecuperouDescarte',
              { jogador: i, carta: idRec });
          }
        }
        break;
      }
      case 'comprarSePremiosOponente':
        comprarCartas(state, i, acao.n +
          (opp.premios.length <= acao.limite ? acao.extra : 0));
        break;
      case 'embaralharMaoCadaComprar': {
        for (const [d, n] of [[i, acao.eu], [1 - i, acao.opp]]) {
          const pl = state.jogadores[d];
          pushAnim(state, pl, 'deck', [...pl.mao], 'semAnim');
          pl.mao = [];
          shuffle(state, pl.deck);
          comprarCartas(state, d, n);
        }
        break;
      }
      case 'olharPremioOponente':
        // Olhar privado: só quem olhou vê (pop-up); o Registro não
        // nomeia o Prêmio — IA olhando não entrega o Prêmio do
        // jogador, jogador olhando vê a carta de verdade.
        if (opp.premios.length) {
          revelarCartas(state, i, 1 - i, [opp.premios[0]], ctx,
            { zona: 'premioOponente', tituloChave: 'olharPremioTitulo',
              publico: false });
          log(state, 'logOlhouPremio', { jogador: i });
        }
        break;
      case 'comprarFundoDeck':
        for (let k = 0; k < acao.n && p.deck.length; k++) {
          pushAnim(state, p, 'mao', [p.deck.pop()], 'comprar', 'deck');
        }
        break;
      case 'descartarTopoDanoPorNome': {
        const topo = p.deck.splice(0, acao.n);
        const achados = topo.filter((id) =>
          (cardDef(state, id)?.name || '').includes(acao.nomeContem)).length;
        if (topo.length) pushAnim(state, p, 'descarte', topo, null, 'deck');
        ctx.danoExtra += achados * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'danoBancoProprioUm': {
        if (!p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: i, dano: acao.n, ctx,
        });
        break;
      }
      case 'descartarEnergiasDanoBancoExOponente': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        const alvos = opp.banco.filter((b) => isEx(state, b.id));
        if (!alvos.length) { ctx.semDanoPrincipal = true; break; }
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n, ctx,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'moedasBancoOponenteDanoAtivo': {
        let coroas = 0;
        for (let k = 0; k < opp.banco.length; k++) {
          if (!moeda(state, i, ctx)) coroas++;
        }
        ctx.danoExtra += coroas * acao.n - ctx.danoBase;
        break;
      }
      case 'moverContadoresBancoNomeParaAtivoOponente': {
        const bloqueado = [0, 1].some((d) =>
          algumComPassiva(state, d, 'contadoresNaoMoviveis').length);
        if (bloqueado || !opp.ativo) break;
        const alvos = p.banco.filter((b) =>
          (cardDef(state, b.id)?.name || '').includes(acao.nome) && b.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo && !previneEfeitos(state, opp.ativo)) {
          const contadores = Math.floor(alvo.dano / 10);
          alvo.dano = 0;
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: contadores * 10,
            contadores: true, ctx,
          });
        }
        break;
      }
      case 'olharTopoOponenteReordenar': {
        const topo = opp.deck.splice(0, acao.n);
        if (!topo.length) break;
        if (p.ia) {
          // IA reordena de verdade (grupo 4): heurística simples
          // enterra o que o oponente mais quer comprar (Apoiador/
          // ex/Evolução no fundo do topo, Energia Básica primeiro).
          const ordemIA = ordemTopoIA(state, topo, false);
          opp.deck.unshift(...ordemIA.map((idx) => topo[idx]));
          log(state, 'logReordenouTopoOponente', { jogador: i });
          break;
        }
        const ordem = [];
        const restantes = topo.map((id, idx) => ({ id, idx }));
        while (restantes.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            restantes.map(({ id, idx }) => ({ indice: idx, carta: id })),
            { max: 1, min: 1, textoChave: 'escolhaReordenarTopoOponente',
              posicao: ordem.length + 1, total: topo.length },
            () => [restantes[0].idx]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          const pos = restantes.findIndex((r) => r.idx === idx);
          if (pos < 0) break;
          ordem.push(restantes.splice(pos, 1)[0].id);
        }
        opp.deck.unshift(...ordem, ...restantes.map((r) => r.id));
        log(state, 'logReordenouTopoOponente', { jogador: i });
        break;
      }
      case 'danoBancoComDanoAmbos':
        for (const d of [0, 1]) {
          for (const b of [...state.jogadores[d].banco]) {
            if (b.dano > 0) aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: b,
              defensorDono: d, dano: acao.n, ctx,
            });
          }
        }
        break;
      case 'evoluirEscolhidosTipo': {
        const alvos = allPokemon(p).filter((x) =>
          tiposDe(state, x).includes(acao.tipoPokemon));
        let feitos = 0;
        for (const alvo of alvos) {
          if (feitos >= acao.max) break;
          const evolucoes = p.deck.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => cardDef(state, id)?.evolveFrom ===
              cardDef(state, alvo.id)?.name).map(({ idx }) => idx);
          if (!evolucoes.length) continue;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, textoChave: 'escolhaEvoluirCarta',
                objetoCarta: alvo.id }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') continue;
          }
          let idx = evolucoes[0];
          if (!p.ia && evolucoes.length > 1) {
            const selEvo = pedirEscolha(state, i, choices, ctx,
              'buscarNoDeck',
              evolucoes.map((k) => ({ indice: k, carta: p.deck[k] })),
              { max: 1, min: 1, textoChave: 'escolhaEvolucaoCarta',
                objetoCarta: alvo.id }, () => [evolucoes[0]]);
            idx = Array.isArray(selEvo) ? selEvo[0] : selEvo;
            if (!evolucoes.includes(idx)) continue;
          }
          const [id] = p.deck.splice(idx, 1);
          alvo.pilha.push(alvo.id);
          alvo.id = id;
          alvo.evoluiuTurno = state.turno;
          alvo.condicoes = {};
          log(state, 'logEvoluiu', { jogador: i, carta: id });
          feitos++;
        }
        shuffle(state, p.deck);
        break;
      }
      case 'defensorDescartarAtrasado':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'descartarAtrasado',
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'buscarEnergiaAnexarNome': {
        for (let k = 0; k < acao.max; k++) {
          const idx = p.deck.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0) break;
          const alvos = allPokemon(p).filter((x) =>
            (cardDef(state, x.id)?.name || '').includes(acao.nomeContem));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'moverEnergiaTipoQualquer': {
        const alvos = allPokemon(p);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const destino = op && findPokemon(p, op.uid);
        if (!destino) break;
        for (const outro of alvos) {
          if (outro === destino) continue;
          for (let k = outro.energias.length - 1; k >= 0; k--) {
            if (outro.energias[k].tipo === acao.tipoEnergia) {
              const [movida] = outro.energias.splice(k, 1);
              anexarEnergia(state, i, destino, movida.id);
            }
          }
        }
        log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
        break;
      }
      case 'curarSiNaoRecuaProximoTurno':
        if (origem) {
          curar(state, i, origem, acao.n);
          origem.naoPodeRecuarAte = state.contagemTurnos + 2;
        }
        break;
      case 'buscarEnergiaDoisTiposAnexar': {
        for (const tipo of acao.tipos) {
          const idx = p.deck.findIndex((id) => BASIC_ENERGY[id] === tipo);
          if (idx < 0) continue;
          const alvos = allPokemon(p).filter((x) =>
            acao.tipos.some((t) => tiposDe(state, x).includes(t)));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: tipo });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'descartarMaoOponenteDescarta': {
        // "Descarte 1 da mão. Se fizer isso, o oponente descarta 1":
        // o seu é opcional, o do oponente é obrigatório.
        const candidatos = p.mao.map((id, idx) => idx)
          .filter((idx) => idx !== ctx.cartaMaoIdx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1, min: 0, acao: 'descartar', opcional: true },
          () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        if (opp.mao.length) {
          const idxOpp = opp.ia
            ? Math.floor(rng(state) * opp.mao.length)
            : (() => {
                const sel2 = pedirEscolha(state, 1 - i, choices, ctx, 'cartasMao',
                  opp.mao.map((id, j) => ({ indice: j, carta: id })),
                  { max: 1, min: 1, acao: 'descartar' }, () => [0]);
                return Array.isArray(sel2) ? sel2[0] : sel2;
              })();
          if (opp.mao[idxOpp]) {
            pushAnim(state, opp, 'descarte', [opp.mao.splice(idxOpp, 1)[0]], null, 'mao');
          }
        }
        break;
      }
      case 'curarAtivoSeNome':
        if (p.ativo) {
          const nome = (cardDef(state, p.ativo.id)?.name || '').includes(acao.nome);
          curar(state, i, p.ativo, nome ? acao.n2 : acao.n);
        }
        break;
      case 'premioVirarTrocarMao': {
        if (!opp.premios.length || !opp.mao.length) break;
        opp.premiosVirados = opp.premiosVirados || [];
        if (!opp.premiosVirados.includes(0)) opp.premiosVirados.push(0);
        const idx = Math.floor(rng(state) * opp.mao.length);
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }],
            { max: 1, textoChave: 'escolhaPremioTrocarMao',
              objetoCarta: opp.mao[idx], objetoPremio: opp.premios[0] },
            () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        // As duas cartas da troca são reveladas (a da mão e o
        // Prêmio virado): IA usando, o jogador vê qual carta saiu
        // da mão dele e qual entrou; jogador usando já viu no modal.
        revelarCartas(state, i, 1 - i, [opp.mao[idx], opp.premios[0]], ctx,
          { zona: 'trocaPremio', tituloChave: 'revelarTrocaPremioTitulo',
            vistoNaEscolha: !p.ia });
        log(state, 'logTrocouPremioMao', { jogador: i });
        const premio = opp.premios[0];
        opp.premios[0] = opp.mao[idx];
        opp.mao[idx] = premio;
        break;
      }
      case 'moedaBuscarEvolucaoOuBasicoNome': {
        const cara = moeda(state, i, ctx);
        runActions(state, i, origem, [{ tipo: 'buscarNoDeck', max: 1,
          filtro: { nomeContem: acao.nome, categoria: 'Pokemon',
            ...(cara ? { evolucao: true } : { basico: true }) },
          destino: 'mao' }], choices, ctx);
        break;
      }
      case 'moedaContadoresUmOuAtivoSi':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem,
            [{ tipo: 'contadoresUmOponente', n: acao.n }], choices, ctx);
        } else if (p.ativo) {
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: p.ativo,
            defensorDono: i, dano: acao.n * 10, contadores: true, ctx,
          });
        }
        break;
      case 'recuperarEnergiaBasicaTipoDescarteMao': {
        for (let k = 0; k < acao.max; k++) {
          const idx = p.descarte.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0) break;
          const [idRec] = p.descarte.splice(idx, 1);
          pushAnim(state, p, 'mao', [idRec], null, 'descarte');
          log(state, 'logRecuperouDescarte', { jogador: i, carta: idRec });
        }
        break;
      }
      case 'anexarEnergiaMaoQualquerSiDanoPor': {
        if (origem) {
          for (;;) {
            const idx = p.mao.findIndex((id) =>
              BASIC_ENERGY[id] === acao.tipoEnergia);
            if (idx < 0) break;
            if (!p.ia) {
              const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
                [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
              if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            }
            const [id] = p.mao.splice(idx, 1);
            anexarEnergia(state, i, origem, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
          }
          const qtd = origem.energias
            .filter((e) => e.tipo === acao.tipoEnergia).length;
          ctx.danoExtra += qtd * acao.n - ctx.danoBase;
        }
        break;
      }
      case 'danoBancoPorContadoresAlvo': {
        if (!opp.banco.length) { ctx.semDanoPrincipal = true; break; }
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(opp.banco, 1 - i),
          (ops) => [...ops].sort((a, b) =>
            findPokemon(opp, b.uid).dano - findPokemon(opp, a.uid).dano)[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i,
          dano: Math.floor(alvo.dano / 10) * acao.n, ctx,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'danoBancoOponenteTodos':
        for (const b of [...opp.banco]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: b,
          defensorDono: 1 - i, dano: acao.n, ctx,
        });
        break;
      case 'efeitoJogadorDanoExtraContraEx':
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({ tipo: 'danoExtraContraEx', n: acao.n,
          expiraContagem: state.contagemTurnos });
        break;
      case 'revelarMaoOponenteBaixarBasicos': {
        revelarMaoInteira(state, i, ctx);
        let baixados = 0;
        for (;;) {
          if (opp.banco.length >= limiteBanco(state, 1 - i)) break;
          if (acao.max && baixados >= acao.max) break;
          const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => ehBasicoForaDeJogo(state, id) &&
              (!acao.hpMax || (cardDef(state, id)?.hp || 0) <= acao.hpMax))
            .map(({ idx }) => idx);
          if (!candidatos.length) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = opp.mao.splice(idx, 1);
          opp.banco.push(makePokemon(state, id));
          baixados++;
          log(state, 'logBaixou', { jogador: 1 - i, carta: id });
          const restam = opp.mao.some((id) =>
            ehBasicoForaDeJogo(state, id) &&
            (!acao.hpMax || (cardDef(state, id)?.hp || 0) <= acao.hpMax));
          if (!restam || opp.banco.length >= limiteBanco(state, 1 - i) ||
              (acao.max && baixados >= acao.max)) break;
          if (!p.ia) {
            const sel2 = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, textoChave: 'escolhaContinuarBaixar' },
              () => ['sim']);
            if ((Array.isArray(sel2) ? sel2[0] : sel2) !== 'sim') break;
          }
        }
        break;
      }
      case 'anexarEnergiaNomeDescarteSi': {
        if (!origem) break;
        for (let k = 0; k < acao.max; k++) {
          const idx = p.descarte.findIndex((id) =>
            cardDef(state, id)?.name === acao.nome);
          if (idx < 0) break;
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'descartarFerramentaEEnergiaEspecialUmOponente': {
        const alvos = allPokemon(opp).filter((x) =>
          ferramentasDe(x).length &&
          x.energias.some((e) => !isBasicEnergyId(e.id)));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        const fid = ferramentasDe(alvo)[0];
        pushAnim(state, opp, 'descarte', [fid], null, 'campo', alvo.uid);
        if (alvo.ferramenta === fid) alvo.ferramenta = null;
        if (alvo.ferramenta2 === fid) alvo.ferramenta2 = null;
        descartarEnergiasEscolhidas(state, 1 - i, alvo,
          escolherEnergiasAnexadas(state, i, choices, ctx, alvo, 1,
            { filtro: (e) => !isBasicEnergyId(e.id),
              modo: 'descartarOponente' }), ctx);
        break;
      }
      case 'moedasDanoCondicaoSeMinimo': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - ctx.danoBase;
        if (caras >= acao.minimo && opp.ativo) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        }
        break;
      }
      case 'curarIgualDanoCausado':
        ctx.curarIgualDano = true;
        break;
      case 'moedaDanoExtraCurar':
        if (moeda(state, i, ctx)) {
          ctx.danoExtra += acao.n;
          if (origem) curar(state, i, origem, acao.curar);
        }
        break;
      case 'anexarEnergiaBasicaDescarteUmSeu': {
        if (!p.descarte.some((id) => isBasicEnergyId(id)) ||
            !allPokemon(p).length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(allPokemon(p), i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const idx = escolherEnergiaCarta(state, i, choices, ctx,
          p.descarte, { destino: alvo,
            filtro: (id) => isBasicEnergyId(id) });
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        break;
      }
      case 'descartarEnergiasDanoBancoOponente': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        if (opp.banco.length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
          });
        }
        break;
      }
      case 'energiaDefensorParaMao': {
        if (!opp.ativo?.energias.length) break;
        if (!p.ia && !acao.n) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        if (previneEfeitos(state, opp.ativo)) break;
        const qtd = Math.min(acao.n || 1, opp.ativo.energias.length);
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          opp.ativo, qtd, { modo: 'paraMaoOponente',
            textoChave: 'escolhaEnergiaParaMao' });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [movida] = opp.ativo.energias.splice(idx, 1);
          pushAnim(state, opp, 'mao', [movida.id], null, 'campo', opp.ativo.uid);
        }
        break;
      }
      case 'opcionalDescartarMaoDanoExtra': {
        if (!p.mao.length) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        pushAnim(state, p, 'descarte', [...p.mao]);
        p.mao = [];
        ctx.danoExtra += acao.n;
        break;
      }
      case 'danoSiMoedaNocauteiaDefensor': {
        if (origem) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: origem,
          defensorDono: i, dano: acao.si, ctx,
        });
        if (moeda(state, i, ctx) && opp.ativo &&
            !previneEfeitos(state, opp.ativo)) {
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: remainingHp(state, opp.ativo),
            contadores: true, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarFerramentasDefensorSeParalisa': {
        if (!opp.ativo || previneEfeitos(state, opp.ativo)) break;
        const ferramentas = ferramentasDe(opp.ativo);
        for (const fid of ferramentas) {
          pushAnim(state, opp, 'descarte', [fid], null, 'campo', opp.ativo.uid);
        }
        opp.ativo.ferramenta = null;
        opp.ativo.ferramenta2 = null;
        if (ferramentas.length) {
          aplicarCondicao(state, 1 - i, opp.ativo, 'paralisado', i);
        }
        break;
      }
      case 'embaralharMaoComprarPorMaoOponente': {
        const n = opp.mao.length;
        pushAnim(state, p, 'deck', [...p.mao], 'semAnim');
        p.mao = [];
        shuffle(state, p.deck);
        comprarCartas(state, i, n);
        break;
      }
      case 'oponenteEmbaralhaCartasMao': {
        const qtd = Math.min(acao.n, opp.mao.length);
        if (!qtd) break;
        let indices;
        if (opp.ia) {
          indices = opp.mao.map((id, idx) => idx).slice(0, qtd);
        } else {
          const sel = pedirEscolha(state, 1 - i, choices, ctx, 'cartasMao',
            opp.mao.map((id, idx) => ({ indice: idx, carta: id })),
            { max: qtd }, () => opp.mao.map((id, idx) => idx).slice(0, qtd));
          indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => opp.mao[idx]).slice(0, qtd);
        }
        const cartas = indices.sort((a, b) => b - a)
          .map((idx) => opp.mao.splice(idx, 1)[0]);
        pushAnim(state, opp, 'deck', cartas, 'voltarDeck', 'mao');
        shuffle(state, opp.deck);
        break;
      }
      case 'vencerSePremiosExatamente':
        if (p.premios.length === acao.n) endGame(state, i, 'premios');
        ctx.semDanoPrincipal = true;
        break;
      case 'buscarBasicoNomeBancoQualquer': {
        // "Any number": modal único com as cartas reais (auditoria
        // 1.8), não fila cega de sim/não baixando o primeiro.
        const vagas = limiteBanco(state, i) - p.banco.length;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehBasicoForaDeJogo(state, id) &&
            (cardDef(state, id)?.name || '').includes(acao.nome))
          .map(({ idx }) => idx);
        if (vagas > 0 && candidatos.length) {
          const maximo = Math.min(vagas, candidatos.length);
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: maximo, min: 0, textoChave: 'escolhaBaixarBasicosBanco' },
            () => candidatos.slice(0, maximo));
          const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx)).slice(0, maximo);
          const cartas = indices.sort((a, b) => b - a)
            .map((idx) => p.deck.splice(idx, 1)[0]).reverse();
          for (const id of cartas) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'olharTopoDescartarOpcional': {
        if (!p.deck.length) break;
        log(state, 'logOlhouTopoDeck', { jogador: i });
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }],
            { max: 1, textoChave: 'escolhaDescartarCartaTopo',
              objetoCarta: p.deck[0] }, () => ['nao']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        } else break;
        pushAnim(state, p, 'descarte', [p.deck.shift()], null, 'deck');
        break;
      }
      case 'revelarEscolherCartaMaoOponenteFundo': {
        log(state, 'logRevelouMaoOponente', { jogador: i, n: opp.mao.length });
        if (!opp.mao.length) break;
        const candidatos = opp.mao.map((id, idx) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = opp.mao.splice(idx, 1);
        pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        break;
      }
      case 'anexarEnergiaDescarteTipoParaTipo': {
        const idx = p.descarte.findIndex((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0) break;
        const alvos = allPokemon(p).filter((x) =>
          tiposDe(state, x).includes(acao.tipoPokemon));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        break;
      }
      case 'ambosAtivosCondicao':
        if (p.ativo) aplicarCondicao(state, i, p.ativo, acao.condicao, i);
        if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        break;
      case 'moedaImpedirAtaqueDefensor':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem,
            [{ tipo: 'impedirAtaqueDefensor' }], choices, ctx);
        }
        break;
      case 'comprarSeMaoMinimo':
        comprarCartas(state, i, acao.n);
        if (p.mao.length >= acao.minimo) comprarCartas(state, i, acao.extra);
        break;
      case 'anexarEnergiaBasicaDescarteBancoNome': {
        if (!p.descarte.some((id) => isBasicEnergyId(id))) break;
        const alvos = p.banco.filter((b) =>
          (cardDef(state, b.id)?.name || '').includes(acao.nome));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const idx = escolherEnergiaCarta(state, i, choices, ctx,
          p.descarte, { destino: alvo,
            filtro: (id) => isBasicEnergyId(id) });
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        break;
      }
      case 'trocarPremiosTopoDeck': {
        const n = p.premios.length;
        pushAnim(state, p, 'deck', [...p.premios], 'semAnim');
        p.premios = [];
        shuffle(state, p.deck);
        p.premios = p.deck.splice(0, n);
        p.premiosVirados = []; // Prêmios novos nascem virados p/ baixo
        break;
      }
      case 'curarUmSeuDescartarEnergia': {
        const alvos = allPokemon(p).filter((x) => x.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const curou = curar(state, i, alvo, acao.n);
        if (curou > 0 && alvo.energias.length) {
          descartarEnergiasEscolhidas(state, i, alvo,
            escolherEnergiasAnexadas(state, i, choices, ctx, alvo, 1), ctx);
        }
        break;
      }

      // ---- v0.9 sv08 ----
      case 'contadoresTodosOponente':
        for (const alvo of [...allPokemon(opp)]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n * 10, contadores: true, ctx,
        });
        break;
      case 'contadoresComHabilidadeAmbos':
        for (let d = 0; d < 2; d++) {
          for (const alvo of [...allPokemon(state.jogadores[d])]) {
            if ((cardDef(state, alvo.id)?.abilities || []).length) {
              aplicarDano(state, {
                atacante: origem, atacanteDono: i, defensor: alvo,
                defensorDono: d, dano: acao.n * 10, contadores: true, ctx,
              });
            }
          }
        }
        break;
      case 'moedaNocauteiaBasicoAtivoOuBanco': {
        ctx.semDanoPrincipal = true;
        if (moeda(state, i, ctx)) {
          const alvo = opp.ativo && isBasicPokemon(state, opp.ativo.id)
            ? opp.ativo : null;
          if (alvo && !previneEfeitos(state, alvo)) {
            alvo.dano = hpMax(state, alvo);
            log(state, 'logNocauteEfeito', { jogador: i, carta: alvo.id });
          }
        } else {
          const alvos = opp.banco.filter((b) => isBasicPokemon(state, b.id));
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
            (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo && !previneEfeitos(state, alvo)) {
            alvo.dano = hpMax(state, alvo);
            log(state, 'logNocauteEfeito', { jogador: i, carta: alvo.id });
          }
        }
        break;
      }
      case 'descartarTopoOponenteUm':
        runActions(state, i, origem, [{ tipo: 'descartarTopoOponente', n: 1 }], choices, ctx);
        break;
      case 'semFraquezaProximoTurnoSi':
        if (origem) origem.efeitos.push({ tipo: 'semFraqueza',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'anexarEnergiaDescarteTipoSeus': {
        // Magneton/Morpeko/Archaludon (v0.11.3): a Energia vai p/
        // Pokémon do tipo certo de fato. IA distribui onde destrava
        // ataque (nunca nela mesma quando se nocauteia — a Energia
        // se perderia no nocaute); humano escolhe o alvo e a Energia
        // do descarte é a que melhor serve àquele alvo.
        const indicesEnergia = () => p.descarte
          .map((id, idx) => ({ id, idx }))
          .filter(({ id }) => acao.tipoEnergia
            ? BASIC_ENERGY[id] === acao.tipoEnergia : isBasicEnergyId(id));
        const tiposDeInst = (x) => x.energias
          .flatMap((e) => Array(e.quantidade || 1).fill(e.tipo));
        const ganhoNoAlvo = (alvo, idEnergia) => {
          const antes = menorFaltaAtaque(state, alvo, tiposDeInst(alvo));
          if (!antes || antes === Infinity) return 0;
          const depois = menorFaltaAtaque(state, alvo,
            [...tiposDeInst(alvo), energyTypeOf(state, idEnergia)]);
          return antes - depois;
        };
        for (let k = 0; k < (acao.max || 1); k++) {
          const energias = indicesEnergia();
          if (!energias.length) break;
          if (p.ia) {
            const alvos = alvosAnexarDescarte(state, i, origem, acao);
            if (!alvos.length) break;
            let melhor = null;
            for (const alvo of alvos) {
              for (const { id, idx } of energias) {
                const ganho = ganhoNoAlvo(alvo, id);
                const pontos = ganho * 100 +
                  (alvo === p.ativo ? 10 : 0) +
                  (tiposDe(state, alvo).includes(energyTypeOf(state, id))
                    ? 5 : 0) - alvo.energias.length;
                if (!melhor || pontos > melhor.pontos) {
                  melhor = { alvo, idx, pontos };
                }
              }
            }
            const [id] = p.descarte.splice(melhor.idx, 1);
            anexarEnergia(state, i, melhor.alvo, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: melhor.alvo.id, energia: energyTypeOf(state, id) });
            continue;
          }
          const alvos = acao.tipoPokemon
            ? allPokemon(p).filter((x) => tiposDe(state, x).includes(acao.tipoPokemon))
            : allPokemon(p);
          if (!alvos.length) break;
          const op = acao.opcional !== false
            ? escolherAlvoOpcional(state, i, choices, ctx,
                opcoesDe(alvos, i), (ops) => ops[0])
            : escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
                (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            p.descarte, { destino: alvo, filtro: (id) =>
              acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
                : isBasicEnergyId(id) });
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        if (acao.nocauteiaSi && origem) origem.dano = hpMax(state, origem);
        break;
      }
      case 'olharTopoPokemonETreinador': {
        // Drayton: 1 Pokémon E 1 Treinador do topo — grupos com
        // limites independentes numa seleção só (v0.15.9; antes
        // dois modais seguidos). "Você pode": confirmar com zero
        // expressa a recusa, sem pergunta antes.
        const topo = p.deck.slice(0, acao.n);
        const grupos = [{ categoria: 'Pokemon' }, { categoria: 'Trainer' }]
          .map((filtro) => ({
            max: 1,
            indices: topo.map((id, idx) => ({ id, idx }))
              .filter(({ id }) =>
                cartaCombina(state, id, filtro, origem?.id))
              .map(({ idx }) => idx),
            rotuloChave: rotuloGrupoFiltro(filtro),
          }));
        const candidatos = [...new Set(grupos.flatMap((g) => g.indices))];
        let pegos = new Set();
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: 2, min: 0, candidatos, acao: 'pegar',
              modoGrupos: 'independentes', grupos },
            () => grupos.flatMap((g) => g.indices.slice(0, 1)));
          pegos = new Set(sanearSelecaoGruposIndependentes(grupos,
            (Array.isArray(sel) ? sel : [sel])
              .filter((idx) => candidatos.includes(idx))));
        }
        const resto = [];
        topo.forEach((id, idx) => {
          if (pegos.has(idx)) {
            pegarBuscadaParaMao(state, p, i, id, true, ctx);
          } else resto.push(id);
        });
        p.deck.splice(0, topo.length);
        pushAnim(state, p, 'deck', [...resto], 'semAnim');
        shuffle(state, p.deck);
        break;
      }
      case 'efeitoJogadorReduzDanoTodos':
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({ tipo: 'reduzDanoTodos', n: acao.n,
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'trocarBancoBasicoOponenteCondicao': {
        const alvos = opp.banco.filter((b) => isBasicPokemon(state, b.id));
        if (!alvos.length || !opp.ativo) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const novo = op && findPokemon(opp, op.uid);
        if (!novo) break;
        opp.banco = opp.banco.filter((b) => b !== novo);
        opp.ativo.condicoes = {};
        opp.banco.push(opp.ativo);
        opp.ativo = novo;
        log(state, 'logTrocouAtivoOponente', { jogador: i });
        aplicarCondicao(state, 1 - i, novo, acao.condicao, i);
        break;
      }
      case 'evoluirBancoDoDeckCada': {
        for (const alvo of [...p.banco]) {
          const candidatos = p.deck.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => cardDef(state, id)?.evolveFrom ===
              cardDef(state, alvo.id)?.name).map(({ idx }) => idx);
          if (!candidatos.length) continue;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, textoChave: 'escolhaEvoluirCarta',
                objetoCarta: alvo.id }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') continue;
          }
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) continue;
          const [id] = p.deck.splice(idx, 1);
          alvo.pilha.push(alvo.id);
          alvo.id = id;
          alvo.evoluiuTurno = state.turno;
          alvo.condicoes = {};
          log(state, 'logEvoluiu', { jogador: i, carta: id });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'moverEnergiasSiParaBanco': {
        if (!origem?.energias.length || !p.banco.length) break;
        if (acao.distribuir) {
          while (origem.energias.length) {
            const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
              (ops) => ops[0]);
            const destino = op && findPokemon(p, op.uid);
            if (!destino) break;
            const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
              origem, 1, { modo: 'moverPropria', destino,
                textoChave: 'escolhaEnergiaMover' });
            const [movida] = origem.energias.splice(idx, 1);
            anexarEnergia(state, i, destino, movida.id);
          }
        } else {
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
            (ops) => ops[0]);
          const destino = op && findPokemon(p, op.uid);
          if (!destino) break;
          for (const movida of origem.energias.splice(0)) {
            anexarEnergia(state, i, destino, movida.id);
          }
        }
        log(state, 'logMoveuEnergia', { jogador: i, carta: origem.id });
        break;
      }
      case 'descartarEnergiasEspeciaisOponenteTodos':
        for (const alvo of allPokemon(opp)) {
          if (previneEfeitos(state, alvo)) continue;
          for (let k = alvo.energias.length - 1; k >= 0; k--) {
            if (!isBasicEnergyId(alvo.energias[k].id)) {
              descartarEnergiaDe(state, 1 - i, alvo, k, ctx);
            }
          }
        }
        break;
      case 'condicaoOponenteSeTipo':
        if (opp.ativo && tiposDe(state, opp.ativo).includes(acao.tipoPokemon)) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        }
        break;
      case 'moedaCondicaoDescartarEnergiaDefensor':
        if (moeda(state, i, ctx) && opp.ativo) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
          if (opp.ativo.energias.length && !previneEfeitos(state, opp.ativo)) {
            descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
              escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
                { modo: 'descartarOponente' }), ctx);
          }
        }
        break;
      case 'anexarEnergiaMaoTipoSeus': {
        for (let k = 0; k < (acao.max || 1); k++) {
          const temEnergia = p.mao.some((id) =>
            acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
              : isBasicEnergyId(id));
          if (!temEnergia) break;
          const alvos = acao.tipoPokemon
            ? allPokemon(p).filter((x) => tiposDe(state, x).includes(acao.tipoPokemon))
            : allPokemon(p);
          if (!alvos.length) break;
          const op = !acao.obrigatorio
            ? escolherAlvoOpcional(state, i, choices, ctx,
                opcoesDe(alvos, i), (ops) => ops[0])
            : escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
                (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx, p.mao,
            { destino: alvo, filtro: (id) =>
              acao.tipoEnergia ? BASIC_ENERGY[id] === acao.tipoEnergia
                : isBasicEnergyId(id) });
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'contadoresBancoOponenteAteHp':
        for (const alvo of [...opp.banco]) {
          const falta = remainingHp(state, alvo) - acao.hp;
          if (falta > 0) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: Math.ceil(falta / 10) * 10,
            contadores: true, ctx,
          });
        }
        break;
      case 'defensorTomaMaisDanoProximoTurno':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'danoExtraRecebido', n: acao.n,
            expiraContagem: state.contagemTurnos + 2,
            soContagem: state.contagemTurnos + 2 });
        }
        break;
      case 'danoCadaOponente': {
        for (const alvo of [...allPokemon(opp)]) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n, ctx,
          principal: alvo === opp.ativo,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'danoCadaOponenteExV':
        for (const alvo of [...allPokemon(opp)]) {
          if (isEx(state, alvo.id) ||
              /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, alvo.id)?.name || '')) {
            aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: alvo,
              defensorDono: 1 - i, dano: acao.n,
              principal: alvo === opp.ativo,
              ignorarFraqueza: true, ignorarResistencia: true, ctx,
            });
          }
        }
        ctx.semDanoPrincipal = true;
        break;
      case 'olharTopoBaixarPokemonQualquer': {
        const topo = p.deck.slice(0, acao.n);
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        let escolhidos = [];
        const vagas = Math.max(0, 5 - p.banco.length);
        if (candidatos.length && vagas) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: Math.min(vagas, candidatos.length), candidatos },
            () => candidatos.slice(0, vagas));
          escolhidos = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx)).slice(0, vagas);
        }
        const resto = [];
        topo.forEach((id, idx) => {
          if (escolhidos.includes(idx)) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          } else resto.push(id);
        });
        p.deck.splice(0, topo.length);
        pushAnim(state, p, 'deck', [...resto], 'semAnim');
        shuffle(state, p.deck);
        break;
      }
      case 'opcionalComprar': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        comprarCartas(state, i, acao.n);
        break;
      }
      case 'embaralharMaoMoedaComprar': {
        pushAnim(state, p, 'deck', [...p.mao], null, 'mao');
        p.mao = [];
        shuffle(state, p.deck);
        comprarCartas(state, i, moeda(state, i, ctx) ? acao.caras : acao.coroas);
        break;
      }
      case 'trocarAtivoComprarAte': {
        runActions(state, i, origem, [{ tipo: 'trocarAtivoProprio' }], choices, ctx);
        const falta = Math.max(0, acao.n - p.mao.length);
        if (falta) comprarCartas(state, i, falta);
        break;
      }
      case 'moedasEnergiaAmbosAtivosDano': {
        const totalEnergia = (p.ativo?.energias.length || 0) +
          (opp.ativo?.energias.length || 0);
        let caras = 0;
        for (let k = 0; k < totalEnergia; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - ctx.danoBase;
        break;
      }
      case 'opcionalEnergiasSiParaMaoDanoExtra': {
        if (!origem?.energias.length) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        for (const movida of origem.energias.splice(0)) {
          pushAnim(state, p, 'mao', [movida.id], null, 'campo', origem.uid);
        }
        ctx.danoExtra += acao.n;
        break;
      }
      case 'danoBancoOponenteDoisSe': {
        if (!condicaoVerdadeira(state, i, origem, acao.condicao)) break;
        const alvos = [...opp.banco];
        const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemonMulti',
          opcoesDe(alvos, 1 - i),
          { max: Math.min(2, alvos.length), min: 0,
            textoChave: 'escolhaAlvosDano' },
          () => alvos.slice(0, 2).map((x) => x.uid));
        for (const uid of [...new Set(Array.isArray(sel) ? sel : [sel])].slice(0, 2)) {
          const alvo = findPokemon(opp, uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
          });
        }
        break;
      }
      case 'descartarEnergiaTipoSiDanoBanco': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            if (origem.energias[k].tipo === acao.tipoEnergia) {
              descartarEnergiaDe(state, i, origem, k, ctx);
            }
          }
        }
        runActions(state, i, origem, [{ tipo: 'danoBanco', n: acao.n }], choices, ctx);
        break;
      }
      case 'energiasDefensorEstagioParaMao': {
        if (!opp.ativo || estagioDe(state, opp.ativo.id) !== acao.estagio) break;
        if (previneEfeitos(state, opp.ativo)) break;
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          opp.ativo, acao.n, { modo: 'paraMaoOponente',
            textoChave: 'escolhaEnergiaParaMao' });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [movida] = opp.ativo.energias.splice(idx, 1);
          pushAnim(state, opp, 'mao', [movida.id], null, 'campo', opp.ativo.uid);
        }
        break;
      }
      case 'efeitoJogadorOponenteEnergiaMaximaNaoAtaca':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: 'energiaMaximaNaoAtaca', n: acao.max,
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'descartarEstadioOpcional': {
        if (!state.estadio) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        runActions(state, i, origem, [{ tipo: 'descartarEstadio' }], choices, ctx);
        break;
      }
      case 'revelarMaoDescartarItensFerramentas': {
        revelarMaoInteira(state, i, ctx);
        const indices = opp.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ['Item', 'Tool'].includes(state.cards[id]?.trainerType))
          .map(({ idx }) => idx).sort((a, b) => b - a);
        for (const idx of indices) {
          pushAnim(state, opp, 'descarte', [opp.mao.splice(idx, 1)[0]]);
        }
        break;
      }
      case 'trocarSiBancoAnexarEnergiaMaoTipo': {
        const antes = origem;
        runActions(state, i, origem, [{ tipo: 'trocarSiBanco' }], choices, ctx);
        if (antes) {
          for (let k = 0; k < (acao.max || 1); k++) {
            const idx = p.mao.findIndex((id) => BASIC_ENERGY[id] === acao.tipoEnergia);
            if (idx < 0) break;
            if (!p.ia) {
              const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
                [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
              if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            }
            const [id] = p.mao.splice(idx, 1);
            anexarEnergia(state, i, antes, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: antes.id, energia: acao.tipoEnergia });
          }
        }
        break;
      }
      case 'embaralharBancoOponenteDois': {
        const alvos = [...opp.banco];
        if (!alvos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'alvoPokemonMulti',
          opcoesDe(alvos, 1 - i),
          { max: Math.min(2, alvos.length), min: 0,
            textoChave: 'escolhaAlvosEmbaralhar' },
          () => alvos.slice(0, 2).map((x) => x.uid));
        for (const uid of [...new Set(Array.isArray(sel) ? sel : [sel])].slice(0, 2)) {
          const alvo = findPokemon(opp, uid);
          if (!alvo || previneEfeitos(state, alvo)) continue;
          pushAnim(state, opp, 'deck',
            [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id),
              ...ferramentasDe(alvo)], 'voltarDeck', 'campo', alvo.uid);
          opp.banco = opp.banco.filter((b) => b !== alvo);
        }
        shuffle(state, opp.deck);
        break;
      }
      case 'curarAtivoRecuperarCondicao':
        if (p.ativo) {
          curar(state, i, p.ativo, acao.n);
          p.ativo.condicoes = {};
          p.ativo.venenoContadores = 1;
        }
        break;
      case 'desevoluirOponente': {
        const alvos = allPokemon(opp).filter((x) => x.pilha.length);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        const topo = alvo.id;
        alvo.id = alvo.pilha.pop();
        alvo.condicoes = {};
        alvo.venenoContadores = 1;
        pushAnim(state, opp, 'mao', [topo], null, 'campo', alvo.uid);
        log(state, 'logVoltouParaMao', { jogador: 1 - i, carta: topo });
        break;
      }
      case 'ambosAtivosNocauteados':
        ctx.semDanoPrincipal = true;
        if (p.ativo) p.ativo.dano = hpMax(state, p.ativo);
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.dano = hpMax(state, opp.ativo);
        }
        break;
      case 'impedirAtaqueSeBasicoDefensor':
        if (opp.ativo && isBasicPokemon(state, opp.ativo.id) &&
            !previneEfeitos(state, opp.ativo)) {
          opp.ativo.naoPodeAtacarAte = state.contagemTurnos + 1;
        }
        break;
      case 'anexarEnergiaQualquerDescarteSi': {
        if (!origem) break;
        const idx = escolherEnergiaCarta(state, i, choices, ctx,
          p.descarte, { destino: origem, filtro: (id) =>
            cardDef(state, id)?.category === 'Energy' });
        if (idx < 0) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, origem, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        break;
      }
      case 'condicaoDefensorSemAnexarEnergiaMao':
        aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'semAnexarEnergiaMao',
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'anexarEnergiaDescarteOponenteParaEle': {
        for (let k = 0; k < (acao.max || 1); k++) {
          const temEnergia = opp.descarte.some((id) =>
            cardDef(state, id)?.category === 'Energy');
          if (!temEnergia || !allPokemon(opp).length) break;
          const op = escolherAlvoOpcional(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            opp.descarte, { destino: alvo, modo: 'anexarOponente',
              filtro: (id) => cardDef(state, id)?.category === 'Energy' });
          const [id] = opp.descarte.splice(idx, 1);
          anexarEnergia(state, 1 - i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: 1 - i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'embaralharSiDeckOpcional': {
        if (!origem || p.ativo !== origem) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        runActions(state, i, origem, [{ tipo: 'embaralharSiNoDeck' }], choices, ctx);
        break;
      }
      case 'anexarEnergiaDeckSeus': {
        const tiposAnexados = new Set();
        for (let k = 0; k < (acao.max || 1); k++) {
          const alvosDeck = acao.marcadorAlvo
            ? allPokemon(p).filter((x) =>
                temMarcador(state, x, acao.marcadorAlvo))
            : allPokemon(p);
          if (!alvosDeck.length) break;
          const candidatos = searchCandidates(state, i,
            { energiaBasica: true }, origem?.id)
            .filter((idx) => !acao.tiposDiferentes ||
              !tiposAnexados.has(BASIC_ENERGY[p.deck[idx]]));
          if (!candidatos.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: k ? 'escolhaContinuarEfeito' : 'escolhaSimNaoGenerica' }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = p.deck.splice(idx, 1);
          tiposAnexados.add(BASIC_ENERGY[id]);
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(alvosDeck, i),
            (ops) => [...ops].sort((a, b) =>
              findPokemon(p, a.uid).energias.length -
              findPokemon(p, b.uid).energias.length)[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) { pushAnim(state, p, 'mao', [id]); break; }
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'buscarCartasTopoOrdenar': {
        const candidatos = p.deck.map((id, idx) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: Math.min(acao.n, candidatos.length), min: 0,
            ordem: true, textoChave: 'escolhaOrdenarBuscaTopo' },
          () => candidatos.slice(0, acao.n));
        // Ordem de clique preservada (auditoria 1.6): a 1ª escolhida
        // fica no topo — nada de reconstruir a ordem do deck.
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx)).slice(0, acao.n);
        const cartas = indices.map((idx) => p.deck[idx]);
        for (const idx of [...indices].sort((a, b) => b - a)) {
          p.deck.splice(idx, 1);
        }
        shuffle(state, p.deck);
        p.deck.unshift(...cartas);
        break;
      }
      case 'descartarEnergiaDefensorEx':
        if (opp.ativo && isEx(state, opp.ativo.id) &&
            opp.ativo.energias.length && !previneEfeitos(state, opp.ativo)) {
          descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
            escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
              { modo: 'descartarOponente' }), ctx);
        }
        break;
      case 'descartarEstadioSeNaoNada':
        if (!state.estadio) ctx.semDanoPrincipal = true;
        else runActions(state, i, origem, [{ tipo: 'descartarEstadio' }], choices, ctx);
        break;
      case 'moedasDanoExtraEscala': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        if (caras > 0) ctx.danoExtra += acao.valores[caras - 1] || 0;
        break;
      }
      case 'contraContadoresProximoTurnoSi':
        if (origem) origem.efeitos.push({ tipo: 'contraContadores',
          n: acao.contadores, expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'fraquezaDefensorAteFimProximoTurno':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'fraquezaOverride',
            tipoFraqueza: acao.tipoFraqueza,
            expiraContagem: state.contagemTurnos + 2 });
        }
        break;
      case 'buscarDescartarDoDeck': {
        const candidatos = p.deck.map((id, idx) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: Math.min(acao.max, candidatos.length) },
          () => candidatos.slice(0, acao.max));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max);
        for (const idx of indices) {
          pushAnim(state, p, 'descarte', [p.deck.splice(idx, 1)[0]], null, 'deck');
        }
        shuffle(state, p.deck);
        break;
      }
      case 'energiaOponenteParaMao': {
        const alvos = allPokemon(opp).filter((x) => x.energias.length);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          alvo, 1, { modo: 'paraMaoOponente',
            textoChave: 'escolhaEnergiaParaMao' });
        const [movida] = alvo.energias.splice(idx, 1);
        pushAnim(state, opp, 'mao', [movida.id], null, 'campo', alvo.uid);
        break;
      }
      case 'olharTopoReordenarOuFundo': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        if (!topo.length) break;
        let ordem = topo.map((id, idx) => idx);
        let fundo = false;
        if (p.ia) ordem = ordemTopoIA(state, topo, true);
        if (!p.ia) {
          // escolhaOpcoes (auditoria 1.4): reordenar o topo OU
          // embaralhar p/ o fundo — botões com o desfecho real,
          // nunca Sim/Não cego.
          const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
            [{ valor: 'reordenar', rotuloChave: 'escolhaKitReordenar',
                n: acao.n },
              { valor: 'fundo', rotuloChave: 'escolhaKitFundo', n: acao.n }],
            { max: 1, textoChave: 'escolhaOpcoesTitulo' },
            () => ['reordenar']);
          fundo = (Array.isArray(sel) ? sel[0] : sel) === 'fundo';
          if (!fundo) {
            const sel2 = pedirEscolha(state, i, choices, ctx, 'olharTopo',
              topo.map((id, idx) => ({ indice: idx, carta: id })),
              { max: topo.length, min: topo.length, ordem: true,
                textoChave: 'escolhaReordenarTopo',
                candidatos: ordem }, () => ordem);
            const escolhida = [...new Set(Array.isArray(sel2) ? sel2 : [sel2])]
              .filter((idx) => ordem.includes(idx));
            if (escolhida.length === topo.length) ordem = escolhida;
          }
        }
        if (fundo) {
          shuffle(state, topo);
          pushAnim(state, p, 'deck', [...topo], 'semAnim');
          log(state, 'logReordenouTopoFundo', { jogador: i });
        } else {
          p.deck.unshift(...ordem.map((idx) => topo[idx]));
          log(state, 'logReordenouTopo', { jogador: i });
        }
        break;
      }
      case 'olharFundoRevelarPokemonMao': {
        const fundo = p.deck.slice(Math.max(0, p.deck.length - acao.n));
        const candidatos = fundo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        let escolhido = null;
        if (candidatos.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            fundo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: 1, candidatos }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (candidatos.includes(idx)) escolhido = idx;
        }
        const resto = [];
        fundo.forEach((id, idx) => {
          if (idx === escolhido) {
            pegarBuscadaParaMao(state, p, i, id, true, ctx);
          } else resto.push(id);
        });
        p.deck.splice(Math.max(0, p.deck.length - fundo.length), fundo.length);
        pushAnim(state, p, 'deck', [...resto], 'semAnim');
        shuffle(state, p.deck);
        break;
      }
      case 'buscarEnergiaBasicaTiposDiferentesMao': {
        const candidatos = searchCandidates(state, i, { energiaBasica: true }, origem?.id);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: candidatos.length },
          () => {
            const vistos = new Set(); const picks = [];
            for (const idx of candidatos) {
              const t = BASIC_ENERGY[p.deck[idx]];
              if (!vistos.has(t)) { vistos.add(t); picks.push(idx); }
            }
            return picks;
          });
        const vistos = new Set();
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .filter((idx) => {
            const t = BASIC_ENERGY[p.deck[idx]];
            if (vistos.has(t)) return false;
            vistos.add(t); return true;
          }).slice(0, acao.max ?? 99).sort((a, b) => b - a);
        for (const idx of indices) {
          const [id] = p.deck.splice(idx, 1);
          pegarBuscadaParaMao(state, p, i, id, true, ctx);
        }
        shuffle(state, p.deck);
        break;
      }
      case 'oponenteMaoFundoComprarMesmo': {
        const n = opp.mao.length;
        const cartas = [...opp.mao];
        opp.mao = [];
        shuffle(state, cartas);
        pushAnim(state, opp, 'deck', cartas, 'voltarDeck', 'mao');
        comprarCartas(state, 1 - i, n);
        break;
      }
      case 'descartarFerramentasEnergiasEspeciaisOponenteEstadio':
        runActions(state, i, origem,
          [{ tipo: 'descartarFerramentasEnergiasEspeciaisOponente' }],
          choices, ctx);
        runActions(state, i, origem, [{ tipo: 'descartarEstadio' }], choices, ctx);
        break;
      case 'buscarBasicoQualquerBancoQualquer': {
        // "Any number": modal único com as cartas reais (auditoria
        // 1.8), não fila cega de sim/não baixando o primeiro.
        const vagas = limiteBanco(state, i) - p.banco.length;
        const candidatos = searchCandidates(state, i, { basico: true }, origem?.id);
        if (vagas > 0 && candidatos.length) {
          const maximo = Math.min(vagas, candidatos.length);
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: maximo, min: 0, textoChave: 'escolhaBaixarBasicosBanco' },
            () => candidatos.slice(0, maximo));
          const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx)).slice(0, maximo);
          const cartas = indices.sort((a, b) => b - a)
            .map((idx) => p.deck.splice(idx, 1)[0]).reverse();
          for (const id of cartas) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'trocarAtivoMoverEnergiaNovoAtivo': {
        if (!p.ativo || !p.banco.length) break;
        const antigo = p.ativo;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        p.banco = p.banco.filter((b) => b !== novo);
        antigo.condicoes = {};
        p.banco.push(antigo);
        p.ativo = novo;
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        while (antigo.energias.length) {
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, textoChave: 'escolhaContinuarMoverEnergia',
                objetoCarta: novo.id }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            antigo, 1, { modo: 'moverPropria', destino: novo,
              textoChave: 'escolhaEnergiaMover' });
          const [movida] = antigo.energias.splice(idx, 1);
          anexarEnergia(state, i, novo, movida.id);
        }
        gatilhoAoMoverAtivo(state, i, novo);
        break;
      }
      case 'adivinharHpPokemonMao': {
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const id = p.mao[idx];
        const nome = cardDef(state, id)?.name;
        const hpReal = cardDef(state, id)?.hp || 0;
        const hps = [...new Set(Object.values(state.cards)
          .filter((c) => c.name === nome && c.hp).map((c) => c.hp))];
        let palpite;
        if (opp.ia) {
          const contagem = {};
          for (const c of Object.values(state.cards)) {
            if (c.name === nome && c.hp) contagem[c.hp] = (contagem[c.hp] || 0) + 1;
          }
          palpite = Number(Object.entries(contagem)
            .sort((a, b) => b[1] - a[1])[0]?.[0] ?? hpReal);
        } else {
          const sel2 = pedirEscolha(state, 1 - i, choices, ctx, 'escolhaOpcoes',
            hps.map((hp) => ({ valor: String(hp), rotulo: `${hp} HP` })),
            { max: 1, textoChave: 'escolhaHpTitulo', nome },
            () => [String(hps[0] ?? hpReal)]);
          palpite = Number(Array.isArray(sel2) ? sel2[0] : sel2);
        }
        revelarCartas(state, i, i, [id], ctx,
          { zona: 'mao', tituloChave: 'revelarMaoTitulo' });
        log(state, 'logRevelouCartaMao', { jogador: i, carta: id });
        if (palpite === hpReal) comprarCartas(state, 1 - i, acao.n);
        else comprarCartas(state, i, acao.n);
        break;
      }
      case 'trocarComAtivoSeBanco':
        if (origem && p.banco.includes(origem) && p.ativo) {
          const antigo = p.ativo;
          p.banco = p.banco.filter((b) => b !== origem);
          antigo.condicoes = {};
          p.banco.push(antigo);
          p.ativo = origem;
          log(state, 'logTrocouAtivo', { jogador: i, carta: origem.id });
          gatilhoAoMoverAtivo(state, i, origem);
        }
        break;

      // ---- v0.9 sv07 ----
      case 'condicaoOponenteSe':
        if (condicaoVerdadeira(state, i, origem, acao.condicaoUso)) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        }
        break;
      case 'anexarEnergiaMaoTipoCurar': {
        const idx = p.mao.findIndex((id) => BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0 || !allPokemon(p).length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(allPokemon(p), i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        curar(state, i, alvo, acao.curar);
        break;
      }
      case 'curarTudoEvolucoesDescartarEnergias': {
        const evolucoes = allPokemon(p).filter((x) => isEvolution(state, x.id));
        let curou = false;
        for (const alvo of evolucoes) {
          if (alvo.dano > 0) { curar(state, i, alvo, alvo.dano); curou = true; }
        }
        if (curou) {
          for (const alvo of evolucoes) {
            for (let k = alvo.energias.length - 1; k >= 0; k--) {
              descartarEnergiaDe(state, i, alvo, k, ctx);
            }
          }
        }
        break;
      }
      case 'embaralharMaoComprarSePremiosOponente': {
        const n = opp.premios.length <= acao.maxPremios ? acao.n2 : acao.n;
        pushAnim(state, p, 'deck', [...p.mao], null, 'mao');
        p.mao = [];
        shuffle(state, p.deck);
        comprarCartas(state, i, n);
        break;
      }
      case 'trocarBancoOponenteHpMax': {
        const alvos = opp.banco.filter((b) => remainingHp(state, b) <= acao.hp);
        if (!alvos.length || !opp.ativo) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const novo = op && findPokemon(opp, op.uid);
        if (!novo) break;
        opp.banco = opp.banco.filter((b) => b !== novo);
        opp.ativo.condicoes = {};
        opp.banco.push(opp.ativo);
        opp.ativo = novo;
        log(state, 'logTrocouAtivoOponente', { jogador: i });
        break;
      }
      case 'olharTopoAnexarEnergiasQualquer': {
        const topo = p.deck.slice(0, acao.n);
        const resto = [];
        // Topo inteiro no modal (grupo 4): qualquer Energia é
        // candidata; não-Energia aparece bloqueada.
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.category === 'Energy')
          .map(({ idx }) => idx);
        let anexar = [];
        if (topo.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: allPokemon(p).length ? candidatos.length : 0,
              candidatos, textoChave: 'escolhaAnexarEnergiasTopo' },
            () => allPokemon(p).length ? candidatos : []);
          anexar = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx));
        }
        for (const [idx, id] of topo.entries()) {
          if (!anexar.includes(idx) || !allPokemon(p).length) {
            resto.push(id); continue;
          }
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) { resto.push(id); continue; }
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        p.deck.splice(0, topo.length);
        pushAnim(state, p, 'deck', [...resto], 'semAnim');
        shuffle(state, p.deck);
        break;
      }
      case 'buscarEnergiaDoisTiposAnexarSeus': {
        for (const tipo of acao.tipos) {
          for (let k = 0; k < (acao.maxCada || 1); k++) {
            const idx = p.deck.findIndex((id) => BASIC_ENERGY[id] === tipo);
            if (idx < 0 || !allPokemon(p).length) break;
            if (!p.ia) {
              const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
                [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: 'escolhaAnexarEnergiaTipo', objetoTipo: tipo }, () => ['sim']);
              if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            }
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(allPokemon(p), i), (ops) => ops[0]);
            const alvo = op && findPokemon(p, op.uid);
            if (!alvo) break;
            const [id] = p.deck.splice(idx, 1);
            anexarEnergia(state, i, alvo, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: tipo });
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'contadoresAtivoOponenteAteHp': {
        if (!opp.ativo) break;
        const falta = remainingHp(state, opp.ativo) - acao.hp;
        if (falta > 0) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: opp.ativo,
          defensorDono: 1 - i, dano: Math.ceil(falta / 10) * 10,
          contadores: true, ctx,
        });
        break;
      }
      case 'buscarEnergiaTiposDiferentesMaoEAnexar': {
        const candidatos = searchCandidates(state, i, { energiaBasica: true }, origem?.id);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: Math.min(acao.max, candidatos.length) },
          () => {
            const vistos = new Set(); const picks = [];
            for (const idx of candidatos) {
              const t = BASIC_ENERGY[p.deck[idx]];
              if (!vistos.has(t)) { vistos.add(t); picks.push(idx); }
              if (picks.length >= acao.max) break;
            }
            return picks;
          });
        const vistos = new Set();
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .filter((idx) => {
            const t = BASIC_ENERGY[p.deck[idx]];
            if (vistos.has(t)) return false;
            vistos.add(t); return true;
          }).slice(0, acao.max).sort((a, b) => b - a);
        const cartas = indices.map((idx) => p.deck.splice(idx, 1)[0]).reverse();
        shuffle(state, p.deck);
        if (cartas.length) {
          pegarBuscadaParaMao(state, p, i, cartas[0], true, ctx,
            cartas.length > 1 && allPokemon(p).length
              ? { revelarTambem: [cartas[1]] } : null);
        }
        if (cartas.length > 1 && allPokemon(p).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (alvo) {
            anexarEnergia(state, i, alvo, cartas[1]);
            log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, cartas[1]) });
          } else pegarBuscadaParaMao(state, p, i, cartas[1], true, ctx);
        }
        break;
      }
      case 'colocarCartasMaoFundoComprar': {
        const candidatos = p.mao.map((id, idx) => idx);
        if (candidatos.length < acao.n) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: acao.n }, () => candidatos.slice(0, acao.n));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx)).slice(0, acao.n);
        if (indices.length < acao.n) break;
        const cartas = indices.sort((a, b) => b - a)
          .map((idx) => p.mao.splice(idx, 1)[0]).reverse();
        pushAnim(state, p, 'deck', cartas, 'voltarDeck', 'mao');
        comprarCartas(state, i, acao.comprar);
        break;
      }
      case 'moedaEscolherCondicaoEntre':
        if (moeda(state, i, ctx) && opp.ativo) {
          const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
            acao.condicoes.map((c) => ({ valor: c, rotuloChave: `cond_${c}` })),
            { max: 1, textoChave: 'escolhaCondicaoTitulo' },
            () => [melhorCondicaoAuto(opp.ativo, acao.condicoes)]);
          const condicao = Array.isArray(sel) ? sel[0] : sel;
          if (acao.condicoes.includes(condicao)) {
            aplicarCondicao(state, 1 - i, opp.ativo, condicao, i);
          }
        }
        break;
      case 'descartarFerramentasEnergiasEspeciaisAtivoOponente': {
        if (!opp.ativo || previneEfeitos(state, opp.ativo)) break;
        for (const fid of ferramentasDe(opp.ativo)) {
          pushAnim(state, opp, 'descarte', [fid], null, 'campo', opp.ativo.uid);
        }
        opp.ativo.ferramenta = null;
        opp.ativo.ferramenta2 = null;
        for (let k = opp.ativo.energias.length - 1; k >= 0; k--) {
          if (!isBasicEnergyId(opp.ativo.energias[k].id)) {
            descartarEnergiaDe(state, 1 - i, opp.ativo, k, ctx);
          }
        }
        break;
      }
      case 'embaralharSiDeckBuscarCartas': {
        if (!origem || p.ativo !== origem) break;
        pushAnim(state, p, 'deck',
          [...origem.pilha, origem.id, ...origem.energias.map((e) => e.id),
            ...ferramentasDe(origem)], 'voltarDeck', 'campo', origem.uid);
        p.ativo = null;
        ctx.precisaPromover = i;
        shuffle(state, p.deck);
        runActions(state, i, null, [{
          tipo: 'buscarNoDeck', max: acao.max, filtro: {}, destino: 'mao',
        }], choices, ctx);
        break;
      }
      case 'oponenteDescartaMao': {
        let n = acao.n;
        if (acao.extraSeEvoluiuDeNome && origem &&
            origem.evoluiuTurno === state.turno && origem.pilha.length &&
            cardDef(state, origem.pilha[origem.pilha.length - 1])?.name ===
              acao.extraSeEvoluiuDeNome) n += acao.extra || 0;
        for (let k = 0; k < n && opp.mao.length; k++) {
          let idx;
          if (opp.ia) idx = Math.floor(rng(state) * opp.mao.length);
          else {
            const sel = pedirEscolha(state, 1 - i, choices, ctx, 'cartasMao',
              opp.mao.map((id, j) => ({ indice: j, carta: id })),
              { max: 1 }, () => [0]);
            idx = Array.isArray(sel) ? sel[0] : sel;
            if (!(idx >= 0 && idx < opp.mao.length)) idx = 0;
          }
          pushAnim(state, opp, 'descarte', [opp.mao.splice(idx, 1)[0]]);
        }
        break;
      }
      case 'descartarEnergiaBasicaTipoMaoDano': {
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx);
        if (!candidatos.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: Math.min(acao.max, candidatos.length), min: 0,
            acao: 'descartar', opcional: true },
          () => candidatos.slice(0, acao.max));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max);
        for (const idx of indices) {
          pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        ctx.danoExtra += indices.length * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'efeitoJogadorOponenteNaoAtaca':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: 'naoAtaca',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'danoNomesSeus':
        for (const alvo of [...allPokemon(p)]) {
          if (acao.nomes.includes(cardDef(state, alvo.id)?.name)) {
            aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: alvo,
              defensorDono: i, dano: acao.n, ctx,
            });
          }
        }
        break;
      case 'cadaJogadorComprar':
        comprarCartas(state, i, acao.n);
        comprarCartas(state, 1 - i, acao.n);
        break;
      case 'trocarAtivoOponenteBancoDanoPrincipal': {
        // Oponente escolhe novo Ativo; dano principal acerta o novo.
        if (!opp.banco.length || !opp.ativo) break;
        if (opp.ia) promoteBest(state, 1 - i, true);
        else {
          const sel = pedirEscolha(state, 1 - i, choices, ctx, 'alvoPokemon',
            opcoesDe(opp.banco, 1 - i), { max: 1 },
            () => [opp.banco[0].uid]);
          const uid = Array.isArray(sel) ? sel[0] : sel;
          const novo = findPokemon(opp, uid) || opp.banco[0];
          opp.banco = opp.banco.filter((b) => b !== novo);
          opp.ativo.condicoes = {};
          opp.banco.push(opp.ativo);
          opp.ativo = novo;
        }
        log(state, 'logTrocouAtivoOponente', { jogador: i });
        break;
      }
      case 'descartarFerramentasSiSeNaoNada': {
        if (!origem || !ferramentasDe(origem).length) {
          ctx.semDanoPrincipal = true;
          break;
        }
        for (const fid of ferramentasDe(origem)) {
          pushAnim(state, p, 'descarte', [fid], null, 'campo', origem.uid);
        }
        origem.ferramenta = null;
        origem.ferramenta2 = null;
        break;
      }
      case 'danoUmOponentePorEnergiaSi':
        runActions(state, i, origem, [{
          tipo: 'danoUmOponente', n: acao.n, porEnergiaTipo: 'energiaSi',
        }], choices, ctx);
        break;
      case 'evoluirEstadioDoisPassos': {
        // Área Zero / estádio: evolui Básico -> Estágio 1 -> Estágio 2 do deck.
        if (isOwnFirstTurn(state, i)) break;
        const basicos = allPokemon(p).filter((x) =>
          isBasicPokemon(state, x.id) && x.entrouTurno !== state.turno);
        if (!basicos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(basicos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        for (let passo = 0; passo < 2; passo++) {
          const candidatos = p.deck.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => cardDef(state, id)?.evolveFrom ===
              cardDef(state, alvo.id)?.name).map(({ idx }) => idx);
          if (!candidatos.length) break;
          if (passo === 1 && !p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = p.deck.splice(idx, 1);
          alvo.pilha.push(alvo.id);
          alvo.id = id;
          alvo.evoluiuTurno = state.turno;
          alvo.condicoes = {};
          log(state, 'logEvoluiu', { jogador: i, carta: id });
        }
        shuffle(state, p.deck);
        break;
      }

      // ---- v0.9 sv06 ----
      // ---- v0.9 sv05 ----
      // ---- v0.9 me02.5 ----
      // ---- v0.9 30th ----
      // ---- v0.9 30th-c ----
      case 'descartarEnergiasSi':
        if (origem) {
          descartarEnergiasEscolhidas(state, i, origem,
            escolherEnergiasAnexadas(state, i, choices, ctx, origem,
              acao.n), ctx);
        }
        break;
      case 'transformarEnergiasSiTipo':
        if (origem) {
          for (const e of origem.energias) e.tipo = acao.tipoEnergia;
          origem.energiasTransformadasAte = state.contagemTurnos;
        }
        break;
      case 'opcionalDescartarEnergiasSeusDanoExtra': {
        let descartadas = 0;
        for (;;) {
          const fontes = allPokemon(p).filter((x) => x.energias.length);
          if (!fontes.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(fontes, i), (ops) => ops[0]);
            const fonte = op && findPokemon(p, op.uid);
            if (!fonte?.energias.length) break;
            descartarEnergiasEscolhidas(state, i, fonte,
              escolherEnergiasAnexadas(state, i, choices, ctx, fonte, 1),
              ctx);
            descartadas++;
          } else break;
        }
        ctx.danoExtra += descartadas * acao.porCarta;
        break;
      }
      case 'efeitoJogadorDanoExtraNomeTurno':
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({ tipo: 'danoExtraNomeTurno',
          nome: acao.nome, n: acao.n,
          expiraContagem: state.contagemTurnos });
        break;
      case 'moedasDanoPorCara':
        {
          let caras = 0;
          for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
          ctx.danoExtra += caras * acao.porCarta - ctx.danoBase;
        }
        break;
      case 'moedasPorPokemonEmJogoDano': {
        let caras = 0;
        for (let k = 0; k < allPokemon(p).length; k++) {
          if (moeda(state, i, ctx)) caras++;
        }
        ctx.danoExtra += caras * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'buscarEnergiaTipoAnexarUmSeu': {
        const alvos = allPokemon(p);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const indices = escolherEnergiasCartas(state, i, choices, ctx,
          p.deck, acao.max, { destino: alvo, filtro: (id) =>
            energyTypeOf(state, id) === acao.tipoEnergia &&
            (isBasicEnergyId(id) ||
              cardDef(state, id)?.category === 'Energy') });
        for (const idx of indices.sort((a, b) => b - a)) {
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'danoBancoSeEnergiaTipoExtra': {
        if (!origem) break;
        const atkDef = ataqueDef(state, origem, ctx.ataqueIndex);
        const custoTipo = (atkDef?.cost || [])
          .filter((c) => canonicalEnergyType(c) === acao.tipoEnergia).length;
        const temTipo = origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length;
        if (temTipo >= custoTipo + acao.minimoExtra && opp.banco.length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
          });
        }
        break;
      }
      case 'porSiFundoDeck': {
        if (!origem || !allPokemon(p).includes(origem)) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        const cartas = [...origem.pilha, origem.id,
          ...origem.energias.map((e) => e.id), ...ferramentasDe(origem)];
        if (p.ativo === origem) p.ativo = null;
        p.banco = p.banco.filter((b) => b !== origem);
        pushAnim(state, p, 'deck', cartas, 'semAnim');
        break;
      }
      case 'condicaoOponenteContadoresVeneno':
        if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo,
          'envenenado', i, acao.n);
        break;
      case 'naoPodeAtacarProximoTurnoSi':
        if (origem) origem.naoPodeAtacarAte = state.contagemTurnos + 2;
        break;
      case 'moedaCoroaDanoSi':
        if (!moeda(state, i, ctx) && origem) origem.dano += acao.n;
        break;
      case 'cadaRemoverContadorCadaComDano':
        for (let d = 0; d < 2; d++) {
          for (const alvo of allPokemon(state.jogadores[d])) {
            if (alvo.dano > 0) alvo.dano = Math.max(0, alvo.dano - 10);
          }
        }
        break;
      case 'danoSeDefensorSemDano':
        ctx.danoExtra += ((opp.ativo?.dano || 0) === 0 ? acao.sem : acao.com) -
          ctx.danoBase;
        break;
      case 'descartarTopoAnexarEnergiasSi': {
        if (!origem) break;
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        for (const id of topo) {
          if (isBasicEnergyId(id) || cardDef(state, id)?.category === 'Energy') {
            anexarEnergia(state, i, origem, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
          } else pushAnim(state, p, 'descarte', [id]);
        }
        break;
      }
      case 'descartarBasicasTipoOuTipoDano': {
        if (!origem) break;
        const contarTipo = (t) => origem.energias.filter((e) =>
          isBasicEnergyId(e.id) && e.tipo === t).length;
        let tipo = contarTipo(acao.tipos[1]) > contarTipo(acao.tipos[0])
          ? acao.tipos[1] : acao.tipos[0];
        const tiposPresentes = acao.tipos.filter((t) => contarTipo(t) > 0);
        if (!p.ia && tiposPresentes.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
            tiposPresentes.map((t) => ({ valor: t, rotuloChave: `tipo_${t}` })),
            { max: 1, textoChave: 'escolhaTipoEnergiaTitulo' },
            () => [tipo]);
          const escolhido = Array.isArray(sel) ? sel[0] : sel;
          if (acao.tipos.includes(escolhido)) tipo = escolhido;
        }
        let descartadas = 0;
        for (let k = origem.energias.length - 1; k >= 0; k--) {
          if (isBasicEnergyId(origem.energias[k].id) &&
              origem.energias[k].tipo === tipo) {
            descartarEnergiaDe(state, i, origem, k, ctx);
            descartadas++;
          }
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'buscarEnergiaDeckAnexarSeus': {
        for (let k = 0; k < acao.max; k++) {
          const temEnergia = p.deck.some((id) =>
            isBasicEnergyId(id) || cardDef(state, id)?.category === 'Energy');
          if (!temEnergia || !allPokemon(p).length) break;
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx, p.deck,
            { destino: alvo, filtro: (id) => isBasicEnergyId(id) ||
              cardDef(state, id)?.category === 'Energy' });
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'olharMaoOponentePokemonZonaPerdida': {
        revelarMaoInteira(state, i, ctx);
        const limite = origem ? origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length : 0;
        for (let k = 0; k < limite; k++) {
          const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
          if (!candidatos.length) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = opp.mao.splice(idx, 1);
          opp.zonaPerdida = [...(opp.zonaPerdida || []), id];
          // Zona Perdida é pública: Registro nomeia (grupo 3).
          log(state, 'logZonaPerdida', { jogador: 1 - i, carta: id });
        }
        break;
      }
      case 'energiasSiZonaPerdidaKoZonaPerdida': {
        if (origem) {
          const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
            origem, acao.n);
          for (const idx of indices.sort((a, b) => b - a)) {
            const [movida] = origem.energias.splice(idx, 1);
            p.zonaPerdida = [...(p.zonaPerdida || []), movida.id];
            log(state, 'logZonaPerdida', { jogador: i, carta: movida.id });
          }
        }
        ctx.koZonaPerdida = true;
        break;
      }
      case 'cadaEmbaralharMaoComprarPremios':
        for (let d = 0; d < 2; d++) {
          const jogador = state.jogadores[d];
          const qtd = jogador.premios.length;
          pushAnim(state, jogador, 'deck', [...jogador.mao], 'semAnim');
          jogador.mao = [];
          shuffle(state, jogador.deck);
          comprarCartas(state, d, qtd);
        }
        break;
      case 'moverTodasEnergiasSiBanco': {
        if (!origem || !p.banco.length) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        while (origem.energias.length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(p.banco, i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            origem, 1, { modo: 'moverPropria', destino: alvo,
              textoChave: 'escolhaEnergiaMover' });
          alvo.energias.push(origem.energias.splice(idx, 1)[0]);
          log(state, 'logMoveuEnergia', { jogador: i, carta: alvo.id });
        }
        break;
      }
      case 'curarBancoPorEnergiaTipoSi': {
        if (!origem) break;
        const qtd = origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length;
        const alvos = p.banco.filter((b) => b.dano > 0);
        if (!qtd || !alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) curar(state, i, alvo, qtd * 10);
        break;
      }
      case 'moedasEnergiaDefensorEscolherCondicao': {
        let caras = 0;
        for (let k = 0; k < (opp.ativo?.energias.length || 0); k++) {
          if (moeda(state, i, ctx)) caras++;
        }
        if (caras > 0 && opp.ativo) {
          // escolhaOpcoes (auditoria 1.1): o tipo antigo 'condicao'
          // não tinha tela na interface — escolha órfã. Mesmo molde
          // de moedaEscolherCondicaoEntre.
          const opcoes = ['adormecido', 'confuso', 'envenenado']
            .map((valor) => ({ valor, rotuloChave: `cond_${valor}` }));
          const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
            opcoes, { max: 1, textoChave: 'escolhaCondicaoTitulo' },
            () => [melhorCondicaoAuto(opp.ativo,
              opcoes.map((o) => o.valor))]);
          const condicao = Array.isArray(sel) ? sel[0] : sel;
          if (opcoes.some((o) => o.valor === condicao)) {
            aplicarCondicao(state, 1 - i, opp.ativo, condicao, i);
          }
        }
        break;
      }
      case 'reduzDanoProximoTurnoSi':
        if (origem) origem.efeitos.push({ tipo: 'reduzDano', n: acao.n,
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'buscarEnergiaBasicaAnexarV': {
        const alvos = allPokemon(p).filter((x) =>
          /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, x.id)?.name || ''));
        for (let k = 0; k < acao.max && alvos.length; k++) {
          if (!p.deck.some((id) => isBasicEnergyId(id))) break;
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(alvos, i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx, p.deck,
            { destino: alvo, filtro: (id) => isBasicEnergyId(id) });
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'olharTopoAnexarEnergiaTipoSiRestoMao': {
        if (!origem) break;
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        // Topo inteiro no modal (grupo 4): Energias do tipo são
        // candidatas a anexar nele; o resto bloqueado vai p/ a mão.
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => energyTypeOf(state, id) === acao.tipoEnergia &&
            (isBasicEnergyId(id) ||
              cardDef(state, id)?.category === 'Energy'))
          .map(({ idx }) => idx);
        let anexar = candidatos;
        if (topo.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: candidatos.length, candidatos,
              textoChave: 'escolhaAnexarEnergiasTopo' },
            () => candidatos);
          anexar = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx));
        }
        for (const [idx, id] of topo.entries()) {
          if (anexar.includes(idx)) {
            anexarEnergia(state, i, origem, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
          } else pushAnim(state, p, 'mao', [id]);
        }
        break;
      }
      case 'danoCadaExOponente': {
        for (const alvo of [...allPokemon(opp)]) {
          if (!isEx(state, alvo.id)) continue;
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
            principal: alvo === opp.ativo,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'danoUmOponentePorContadorNele': {
        if (!allPokemon(opp).length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i,
          dano: Math.floor(alvo.dano / 10) * acao.porContador, ctx,
          principal: alvo === opp.ativo,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarTopoPegarUm': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        if (!topo.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
          topo.map((id, idx) => ({ indice: idx, carta: id })),
          { max: 1 }, () => [0]);
        const escolhido = Array.isArray(sel) ? sel[0] : sel;
        topo.forEach((id, idx) => {
          if (idx === escolhido) pushAnim(state, p, 'mao', [id]);
          else pushAnim(state, p, 'descarte', [id]);
        });
        break;
      }
      case 'descartarEnergiaTipoSi': {
        if (!origem) break;
        descartarEnergiasEscolhidas(state, i, origem,
          escolherEnergiasAnexadas(state, i, choices, ctx, origem, acao.n,
            { filtro: (e) => e.tipo === acao.tipoEnergia }), ctx);
        break;
      }
      case 'oponenteEmbaralharMaoComprar':
        pushAnim(state, opp, 'deck', [...opp.mao], 'semAnim');
        opp.mao = [];
        shuffle(state, opp.deck);
        comprarCartas(state, 1 - i, acao.n);
        break;
      case 'danoPorCartasMao':
        ctx.danoExtra += p.mao.length * acao.porCarta - ctx.danoBase;
        break;
      case 'premiosSeMaoExataEmbaralhar': {
        if (p.mao.length === acao.mao) {
          for (let k = 0; k < Math.min(acao.premios, p.premios.length); k++) {
            pegarPremio(state, p);
          }
          pushAnim(state, p, 'deck', [...p.mao], 'semAnim');
          p.mao = [];
          shuffle(state, p.deck);
        }
        break;
      }
      case 'recuperarTipoDescarteBanco': {
        // Kingdra ex: até 3 {W} do descarte p/ o Banco — seleção
        // única limitada às vagas do Banco (v0.15.9; antes uma por
        // modal com "quer usar?" entre elas).
        const vagas = Math.min(acao.max,
          limiteBanco(state, i) - p.banco.length);
        if (vagas <= 0) break;
        const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id) &&
            (acao.qualquerEstagio || ehBasicoForaDeJogo(state, id)) &&
            (cardDef(state, id)?.types || [])
              .some((t) => canonicalEnergyType(t) === acao.tipoEnergia))
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        let indices = candidatos.slice(0, vagas);
        if (acao.qualquerEstagio) {
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((j) => ({ indice: j, carta: p.descarte[j] })),
            { max: Math.min(vagas, candidatos.length), min: 0,
              acao: 'pegar' },
            () => candidatos.slice(0, vagas));
          indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx))
            .sort((a, b) => b - a).slice(0, vagas);
        }
        for (const idx of indices) {
          const [id] = p.descarte.splice(idx, 1);
          p.banco.push(makePokemon(state, id));
          log(state, 'logBaixou', { jogador: i, carta: id });
        }
        break;
      }
      case 'moedasNomeDescartarTopoOponente': {
        const qtd = allPokemon(p).filter((x) =>
          (cardDef(state, x.id)?.name || '').includes(acao.nome)).length;
        for (let k = 0; k < qtd; k++) {
          if (moeda(state, i, ctx)) {
            for (let j = 0; j < acao.n && opp.deck.length; j++) {
              pushAnim(state, opp, 'descarte', [opp.deck.shift()]);
            }
          }
        }
        break;
      }
      case 'descartarTodasEnergiasSiCurarBanco': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        const alvos = p.banco.filter((b) => b.dano > 0);
        if (alvos.length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(alvos, i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (alvo) curar(state, i, alvo, alvo.dano);
        }
        break;
      }
      case 'moedasAteCoroaBuscarEnergiaBasicaTipoSi': {
        if (!origem) break;
        let caras = 0;
        while (moeda(state, i, ctx)) caras++;
        for (let k = 0; k < caras; k++) {
          const idx = p.deck.findIndex((id) =>
            isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
          if (idx < 0) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'descartarEnergiaTipoSiDanoUmOponente': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            if (origem.energias[k].tipo === acao.tipoEnergia) {
              descartarEnergiaDe(state, i, origem, k, ctx);
            }
          }
        }
        if (allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
            principal: alvo === opp.ativo,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'anexarEnergiaBasicaDescarteUmSeu': {
        for (let k = 0; k < acao.max; k++) {
          if (!p.descarte.some((id) => isBasicEnergyId(id)) ||
              !allPokemon(p).length) break;
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            p.descarte, { destino: alvo,
              filtro: (id) => isBasicEnergyId(id) });
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        break;
      }
      case 'desevoluirTodosOponente': {
        for (const alvo of allPokemon(opp)) {
          if (!alvo.pilha.length || previneEfeitos(state, alvo)) continue;
          const topo = alvo.id;
          alvo.id = alvo.pilha.pop();
          if (acao.destino === 'deck') {
            pushAnim(state, opp, 'deck', [topo], 'voltarDeck', 'campo', alvo.uid);
          } else {
            pushAnim(state, opp, 'mao', [topo], null, 'campo', alvo.uid);
          }
          alvo.condicoes = {};
          alvo.venenoContadores = 1;
        }
        if (acao.destino === 'deck') shuffle(state, opp.deck);
        break;
      }
      case 'premioExtraSeKoEsteAtaque':
        ctx.premioExtraSeKo = (ctx.premioExtraSeKo || 0) + acao.n;
        break;
      case 'curarBanco': {
        const alvos = p.banco.filter((b) => b.dano > 0 &&
          (!acao.marcadorBanco || temMarcador(state, b, acao.marcadorBanco)));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => [...ops].sort((a, b) =>
            findPokemon(p, b.uid).dano - findPokemon(p, a.uid).dano)[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) curar(state, i, alvo, acao.n);
        break;
      }
      case 'moedaBuscarCartaMao':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem, [{
            tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao',
          }], choices, ctx);
        }
        break;
      case 'efeitoJogadorOponenteMoedaTreinador':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: 'moedaParaTreinador',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'moedaDefensorNaoRecua':
        if (moeda(state, i, ctx) && opp.ativo &&
            !previneEfeitos(state, opp.ativo)) {
          opp.ativo.naoPodeRecuarAte = state.contagemTurnos + 1;
        }
        break;
      case 'embaralharCombinacaoDescarteDeck': {
        // "Até N em qualquer combinação de Pokémon e Energia
        // Básica" (Max Rod p/ a mão, Dialga p/ o deck): limite
        // COMPARTILHADO, seleção única (v0.15.9 — antes era uma
        // carta por modal com "quer usar?" entre elas, e o tipo
        // 'cartasDescarte' nem abria modal na interface).
        const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => !naoRecuperaDescarte(state, id) &&
            (ehPokemonForaDeJogo(state, id) || isBasicEnergyId(id)))
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const deTreinador = Boolean(ctx.deItem || ctx.deApoiador);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: Math.min(acao.max, candidatos.length),
            min: deTreinador ? 1 : 0,
            ...(acao.destino === 'mao'
              ? { acao: 'pegar' }
              : { textoChave: 'escolhaEmbaralharDescarte' }) },
          () => candidatos.slice(0, acao.max));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max);
        if (deTreinador && !indices.length) return fail('condicaoUso');
        for (const idx of indices) {
          const [id] = p.descarte.splice(idx, 1);
          if (acao.destino === 'mao') {
            pushAnim(state, p, 'mao', [id], null, 'descarte');
            log(state, 'logRecuperouDescarte', { jogador: i, carta: id });
          } else pushAnim(state, p, 'deck', [id], null, 'descarte');
        }
        if (acao.destino !== 'mao') shuffle(state, p.deck);
        break;
      }
      case 'moedaTrocarSiPokemonDeck': {
        if (!origem || !moeda(state, i, ctx)) break;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        const antiga = origem.id;
        origem.pilha = [];
        origem.id = id;
        pushAnim(state, p, 'deck', [antiga], 'semAnim');
        shuffle(state, p.deck);
        break;
      }
      case 'revelarMaoItemFundoDeckOponente': {
        revelarMaoInteira(state, i, ctx);
        const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.trainerType === 'Item')
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = opp.mao.splice(idx, 1);
        pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        break;
      }
      case 'descartarEnergiasTiposSi': {
        if (!origem) break;
        for (const tipo of acao.tipos) {
          descartarEnergiasEscolhidas(state, i, origem,
            escolherEnergiasAnexadas(state, i, choices, ctx, origem, 1,
              { filtro: (e) => e.tipo === tipo }), ctx);
        }
        break;
      }
      case 'contadoresDefensorAteHpRestante': {
        if (!opp.ativo || previneEfeitos(state, opp.ativo)) break;
        const restante = remainingHp(state, opp.ativo);
        if (restante > acao.hp) opp.ativo.dano += restante - acao.hp;
        break;
      }
      case 'anexarEnergiaBasicaNomeMaoSi': {
        if (!origem) break;
        const idx = p.mao.findIndex((id) =>
          isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
        if (idx < 0) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, origem, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
        break;
      }
      case 'danoDoisOponente': {
        const alvos = allPokemon(opp);
        if (!alvos.length) break;
        const escolhidos = [];
        for (let k = 0; k < Math.min(acao.alvos || 2, alvos.length); k++) {
          const restantes = alvos.filter((x) => !escolhidos.includes(x));
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(restantes, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo) break;
          escolhidos.push(alvo);
        }
        for (const alvo of escolhidos) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n, ctx,
          principal: alvo === opp.ativo,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'opcionalDescartarEnergiaTipoSiCondicao': {
        if (!origem) break;
        const disponiveis = origem.energias
          .filter((e) => e.tipo === acao.tipoEnergia).length;
        if (disponiveis < acao.n) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        descartarEnergiasEscolhidas(state, i, origem,
          escolherEnergiasAnexadas(state, i, choices, ctx, origem, acao.n,
            { filtro: (e) => e.tipo === acao.tipoEnergia }), ctx);
        if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo,
          acao.condicao, i);
        break;
      }
      case 'revelarMaoDanoPorEnergia': {
        revelarMaoInteira(state, i, ctx);
        const qtd = opp.mao.filter((id) => isBasicEnergyId(id) ||
          cardDef(state, id)?.category === 'Energy').length;
        ctx.danoExtra += qtd * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'moedaEnergiaDefensorParaMao':
        if (moeda(state, i, ctx) && opp.ativo?.energias.length &&
            !previneEfeitos(state, opp.ativo)) {
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            opp.ativo, 1, { modo: 'paraMaoOponente',
              textoChave: 'escolhaEnergiaParaMao' });
          const [movida] = opp.ativo.energias.splice(idx, 1);
          pushAnim(state, opp, 'mao', [movida.id], null, 'campo', opp.ativo.uid);
        }
        break;
      case 'anexarEnergiaBasicaTipoDeckSi': {
        if (!origem) break;
        for (let k = 0; k < acao.max; k++) {
          const idx = p.deck.findIndex((id) =>
            isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
          if (idx < 0) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'descartarEnergiasSiDanoBanco': {
        if (!origem || origem.energias.length < acao.descartar) break;
        descartarEnergiasEscolhidas(state, i, origem,
          escolherEnergiasAnexadas(state, i, choices, ctx, origem,
            acao.descartar), ctx);
        if (opp.banco.length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
          });
        }
        break;
      }
      case 'moedasBuscarEnergiaBasicaAnexarSeus': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        for (let k = 0; k < caras * acao.maxPorCara; k++) {
          if (!p.deck.some((id) => isBasicEnergyId(id)) ||
              !allPokemon(p).length) break;
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          const idx = escolherEnergiaCarta(state, i, choices, ctx, p.deck,
            { destino: alvo, filtro: (id) => isBasicEnergyId(id) });
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        shuffle(state, p.deck);
        break;
      }
      case 'efeitoJogadorPremioExtraKoAtivoNome':
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({ tipo: 'premioExtraKoAtivoNome',
          nome: acao.nome, marcador: acao.marcador, n: acao.n,
          expiraContagem: state.contagemTurnos });
        break;
      case 'descartarEnergiasSiCondicao': {
        if (!origem) break;
        descartarEnergiasEscolhidas(state, i, origem,
          escolherEnergiasAnexadas(state, i, choices, ctx, origem,
            acao.n), ctx);
        if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo,
          acao.condicao, i);
        break;
      }
      case 'dobrarContadoresOponente':
        for (const alvo of allPokemon(opp)) alvo.dano *= 2;
        break;
      case 'moverEnergiaTipoSiBanco': {
        if (!origem || !p.banco.length) break;
        if (!origem.energias.some((e) => e.tipo === acao.tipoEnergia)) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(p.banco, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, 1, { filtro: (e) => e.tipo === acao.tipoEnergia,
            modo: 'moverPropria', destino: alvo,
            textoChave: 'escolhaEnergiaMover' });
        alvo.energias.push(origem.energias.splice(idx, 1)[0]);
        log(state, 'logMoveuEnergia', { jogador: i, carta: alvo.id });
        break;
      }
      case 'anexarEnergiaDescarteTipoBanco': {
        const idx = p.descarte.findIndex((id) =>
          isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
        if (idx < 0 || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(p.banco, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        break;
      }
      case 'moedasTodasCarasNocauteiaUmOponente': {
        let todas = true;
        for (let k = 0; k < acao.moedas; k++) {
          if (!moeda(state, i, ctx)) todas = false;
        }
        if (todas && allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo && !previneEfeitos(state, alvo)) {
            alvo.dano = hpMax(state, alvo);
          }
        }
        break;
      }
      case 'moverEnergiaOutroSi': {
        if (!origem) break;
        const fontes = allPokemon(p).filter((x) =>
          x !== origem && x.energias.length);
        if (!fontes.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(fontes, i), (ops) => ops[0]);
        const fonte = op && findPokemon(p, op.uid);
        if (!fonte?.energias.length) break;
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          fonte, 1, { modo: 'moverPropria', destino: origem,
            textoChave: 'escolhaEnergiaMover' });
        origem.energias.push(fonte.energias.splice(idx, 1)[0]);
        log(state, 'logMoveuEnergia', { jogador: i, carta: origem.id });
        break;
      }
      case 'contadoresBancoOponenteSeCondicaoAtivo': {
        const temCondicao = opp.ativo &&
          Object.keys(opp.ativo.condicoes || {}).length > 0;
        if (!temCondicao || !opp.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo && !previneEfeitos(state, alvo)) alvo.dano += acao.n * 10;
        break;
      }
      case 'buscarNomeContemBanco': {
        // "Any number": modal único com as cartas reais (auditoria
        // 1.8), não fila cega de sim/não baixando o primeiro.
        const vagas = limiteBanco(state, i) - p.banco.length;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) =>
            (cardDef(state, id)?.name || '').includes(acao.nome) &&
            ehBasicoForaDeJogo(state, id))
          .map(({ idx }) => idx);
        if (vagas > 0 && candidatos.length) {
          const maximo = Math.min(vagas, candidatos.length);
          const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
            candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
            { max: maximo, min: 0, textoChave: 'escolhaBaixarBasicosBanco' },
            () => candidatos.slice(0, maximo));
          const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx)).slice(0, maximo);
          const cartas = indices.sort((a, b) => b - a)
            .map((idx) => p.deck.splice(idx, 1)[0]).reverse();
          for (const id of cartas) {
            p.banco.push(makePokemon(state, id));
            log(state, 'logBaixou', { jogador: i, carta: id });
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'descartarTodasEnergiasSiContadoresUmOponente': {
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        if (allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo && !previneEfeitos(state, alvo)) alvo.dano += acao.n * 10;
        }
        break;
      }
      case 'danoUmOponenteSeEnergiaDescarteMinimo': {
        const qtd = p.descarte.filter((id) =>
          isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia)
          .length;
        if (qtd < acao.minimo) { ctx.semDanoPrincipal = true; break; }
        if (allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
            principal: alvo === opp.ativo,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarApoiadorNomeMaoDano': {
        let descartadas = 0;
        for (;;) {
          const candidatos = p.mao.map((id, idx) => ({ id, idx }))
            .filter(({ id }) =>
              cardDef(state, id)?.trainerType === 'Supporter' &&
              (cardDef(state, id)?.name || '').includes(acao.nome))
            .map(({ idx }) => idx);
          if (!candidatos.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = p.mao.splice(idx, 1);
          pushAnim(state, p, 'descarte', [id]);
          descartadas++;
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'anexarEnergiaMaoAtivoNome': {
        if (!p.ativo ||
            !(cardDef(state, p.ativo.id)?.name || '').includes(acao.nome)) break;
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => isBasicEnergyId(id) ||
            cardDef(state, id)?.category === 'Energy')
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, p.ativo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: p.ativo.id, energia: energyTypeOf(state, id) });
        break;
      }
      case 'olharTopoAnexarEnergiaBasicaSeus': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        let resto = [...topo];
        // Topo inteiro no modal (grupo 4): só Energia Básica é
        // candidata (máx. 1); o resto aparece bloqueado.
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => isBasicEnergyId(id)).map(({ idx }) => idx);
        let idxEscolhido = -1;
        if (topo.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: allPokemon(p).length && candidatos.length ? 1 : 0,
              candidatos, textoChave: 'escolhaAnexarEnergiasTopo' },
            () => candidatos.slice(0, 1));
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (candidatos.includes(idx)) idxEscolhido = idx;
        }
        if (idxEscolhido >= 0 && allPokemon(p).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(p), i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (alvo) {
            const [id] = resto.splice(idxEscolhido, 1);
            anexarEnergia(state, i, alvo, id);
            log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
          }
        }
        shuffle(state, resto);
        p.deck.push(...resto);
        break;
      }
      case 'trocarSiAtivoMoverEnergiasOutros': {
        if (!origem || p.ativo === origem || !p.banco.includes(origem)) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        const antigo = p.ativo;
        p.banco = p.banco.filter((b) => b !== origem);
        if (antigo) { antigo.condicoes = {}; antigo.venenoContadores = 1; p.banco.push(antigo); }
        p.ativo = origem;
        log(state, 'logTrocouAtivo', { jogador: i, carta: origem.id });
        gatilhoAoMoverAtivo(state, i, origem);
        for (;;) {
          const fontes = p.banco.filter((b) => b.energias.length);
          if (!fontes.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: 'escolhaContinuarEfeito' }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(fontes, i), (ops) => ops[0]);
            const fonte = op && findPokemon(p, op.uid);
            if (!fonte?.energias.length) break;
            const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
              fonte, 1, { modo: 'moverPropria', destino: origem,
                textoChave: 'escolhaEnergiaMover' });
            origem.energias.push(fonte.energias.splice(idx, 1)[0]);
          } else {
            for (const fonte of fontes) {
              while (fonte.energias.length) {
                origem.energias.push(fonte.energias.shift());
              }
            }
            break;
          }
        }
        break;
      }
      case 'naoPodeUsarAteSairAtivo':
        if (origem) origem.naoPodeUsarAteSairAtivo = acao.nome;
        break;
      case 'danoDoisOponenteIgnora': {
        const alvos = allPokemon(opp);
        if (!alvos.length) break;
        const escolhidos = [];
        for (let k = 0; k < Math.min(acao.alvos || 2, alvos.length); k++) {
          const restantes = alvos.filter((x) => !escolhidos.includes(x));
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(restantes, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo) break;
          escolhidos.push(alvo);
        }
        for (const alvo of escolhidos) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n, ctx,
          ignorarEfeitos: true, ignorarFraqueza: true,
          ignorarResistencia: true,
        });
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarEnergiaBasicaSeusDano': {
        let descartadas = 0;
        for (;;) {
          const fontes = allPokemon(p).filter((x) =>
            x.energias.some((e) => isBasicEnergyId(e.id)));
          if (!fontes.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(fontes, i), (ops) => ops[0]);
            const fonte = op && findPokemon(p, op.uid);
            if (!fonte) break;
            if (!fonte.energias.some((e) => isBasicEnergyId(e.id))) break;
            descartarEnergiasEscolhidas(state, i, fonte,
              escolherEnergiasAnexadas(state, i, choices, ctx, fonte, 1,
                { filtro: (e) => isBasicEnergyId(e.id) }), ctx);
            descartadas++;
          } else {
            for (const fonte of fontes) {
              for (let k = fonte.energias.length - 1; k >= 0; k--) {
                if (isBasicEnergyId(fonte.energias[k].id)) {
                  descartarEnergiaDe(state, i, fonte, k, ctx);
                  descartadas++;
                }
              }
            }
            break;
          }
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'curarTudoUmSeuHpMax': {
        const alvos = allPokemon(p).filter((x) =>
          remainingHp(state, x) <= acao.hp && x.dano > 0);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (alvo) curar(state, i, alvo, alvo.dano);
        break;
      }
      case 'revelarMaoDescartarItens': {
        revelarMaoInteira(state, i, ctx);
        for (let k = 0; k < (acao.max || 2); k++) {
          const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => cardDef(state, id)?.trainerType === 'Item')
            .map(({ idx }) => idx);
          if (!candidatos.length) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = opp.mao.splice(idx, 1);
          pushAnim(state, opp, 'descarte', [id]);
        }
        break;
      }
      case 'comprarPorBancoOponente':
        comprarCartas(state, i, opp.banco.length);
        break;
      case 'comprarPorMarcadorSeu':
        comprarCartas(state, i, allPokemon(p)
          .filter((x) => temMarcador(state, x, acao.marcador)).length);
        break;
      case 'anexarEnergiaDescarteCadaMarcador': {
        // Reboot Pod: 1 Energia Básica do descarte para cada um seu
        // com o marcador (Ativo incluído). Professor Sada's Vitality
        // (v0.12): até N escolhidos; se anexou alguma, compra.
        let restantes = allPokemon(p)
          .filter((x) => temMarcador(state, x, acao.marcador));
        let anexou = 0;
        const limiteAlvos = acao.max ?? restantes.length;
        for (let k = 0; k < limiteAlvos && restantes.length; k++) {
          if (!p.descarte.some((id) => isBasicEnergyId(id))) break;
          let alvo = restantes[0];
          if (acao.max) {
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(restantes, i), (ops) => ops[0]);
            alvo = op && findPokemon(p, op.uid);
            if (!alvo) break;
          }
          restantes = restantes.filter((x) => x !== alvo);
          const idx = escolherEnergiaCarta(state, i, choices, ctx,
            p.descarte, { destino: alvo,
              filtro: (id) => isBasicEnergyId(id) });
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          anexou++;
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: energyTypeOf(state, id) });
        }
        if (anexou && acao.comprarSeAnexou) {
          comprarCartas(state, i, acao.comprarSeAnexou);
        }
        break;
      }
      case 'revelarTopoDanoDescartarMarcador': {
        // Destructo-Press: revela o topo, descarta as do marcador,
        // embaralha o resto de volta; dano por carta achada.
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        revelarCartas(state, i, i, topo, ctx,
          { zona: 'topoDeck', tituloChave: 'revelarTopoDeckTitulo' });
        const achadas = topo.filter((id) =>
          temMarcador(state, id, acao.marcador));
        const resto = topo.filter((id) =>
          !temMarcador(state, id, acao.marcador));
        if (achadas.length) {
          pushAnim(state, p, 'descarte', achadas, null, 'deck');
        }
        if (resto.length) {
          pushAnim(state, p, 'deck', resto, 'semAnim');
          shuffle(state, p.deck);
        }
        ctx.danoExtra += achadas.length * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'previneDanoMarcadorDeEx':
        // C.O.D.E. Protect: previne dano de ex aos seus com o
        // marcador no próximo turno; acaba se a origem sair do Ativo.
        for (const alvo of allPokemon(p)
            .filter((x) => temMarcador(state, x, acao.marcador))) {
          alvo.efeitos.push({ tipo: 'previneDeEx',
            expiraContagem: state.contagemTurnos + 1,
            origemUid: origem?.uid });
        }
        break;
      case 'buscarEvolucaoSemHabilidadeEvoluir': {
        const alvos = allPokemon(p).filter((alvo) => p.deck.some((id) => {
          const def = cardDef(state, id);
          return def?.category === 'Pokemon' && !def.abilities?.length &&
            def.evolveFrom === cardDef(state, alvo.id)?.name;
        }));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => {
            const def = cardDef(state, id);
            return def?.category === 'Pokemon' && !def.abilities?.length &&
              def.evolveFrom === cardDef(state, alvo.id)?.name;
          }).map(({ idx }) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        alvo.pilha.push(alvo.id);
        alvo.id = id;
        alvo.evoluiuTurno = state.turno;
        alvo.condicoes = {};
        alvo.venenoContadores = 1;
        shuffle(state, p.deck);
        log(state, 'logEvoluiu', { jogador: i, carta: id });
        break;
      }
      case 'escolherBancoOponenteEmbaralharResto': {
        if (!opp.banco.length) break;
        const manter = [];
        const total = Math.min(acao.n, opp.banco.length);
        for (let k = 0; k < total; k++) {
          const restantes = opp.banco.filter((b) => !manter.includes(b));
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(restantes, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo) break;
          manter.push(alvo);
        }
        const sair = opp.banco.filter((b) => !manter.includes(b));
        opp.banco = manter;
        for (const inst of sair) {
          pushAnim(state, opp, 'deck',
            [...inst.pilha, inst.id, ...inst.energias.map((e) => e.id),
              ...ferramentasDe(inst)], 'semAnim');
        }
        shuffle(state, opp.deck);
        break;
      }
      case 'descartarEnergiaMaoDanoUmOponente': {
        let descartadas = 0;
        for (let k = 0; k < acao.max; k++) {
          const candidatos = p.mao.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => isBasicEnergyId(id) ||
              cardDef(state, id)?.category === 'Energy')
            .map(({ idx }) => idx);
          if (!candidatos.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
            candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
            { max: 1 }, () => [candidatos[0]]);
          const idx = Array.isArray(sel) ? sel[0] : sel;
          if (!candidatos.includes(idx)) break;
          const [id] = p.mao.splice(idx, 1);
          pushAnim(state, p, 'descarte', [id]);
          descartadas++;
        }
        const danoTotal = descartadas * acao.porCarta;
        if (danoTotal > 0 && allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: danoTotal, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'anexarEnergiaDescarteTipoCadaBanco': {
        for (const alvo of [...p.banco]) {
          const idx = p.descarte.findIndex((id) =>
            isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
          if (idx < 0) break;
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        }
        break;
      }
      case 'danoExtraAtaqueNomeProximoTurno':
        if (origem) origem.efeitos.push({
          tipo: 'danoExtraAtaqueNomeProximoTurno', nome: acao.nome,
          n: acao.n, expiraContagem: state.contagemTurnos + 2 });
        break;
      case 'descartarFerramentasOponenteMax': {
        for (let k = 0; k < acao.max; k++) {
          const alvos = allPokemon(opp).filter((x) => ferramentasDe(x).length);
          if (!alvos.length) break;
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(alvos, 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo || previneEfeitos(state, alvo)) break;
          const fid = ferramentasDe(alvo)[0];
          pushAnim(state, opp, 'descarte', [fid], null, 'campo', alvo.uid);
          if (alvo.ferramenta === fid) alvo.ferramenta = null;
          if (alvo.ferramenta2 === fid) alvo.ferramenta2 = null;
        }
        break;
      }
      case 'olharTopoPegarDescartarResto': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        if (!topo.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
          topo.map((id, idx) => ({ indice: idx, carta: id })),
          { max: Math.min(acao.max, topo.length) },
          () => topo.map((_, idx) => idx).slice(0, acao.max));
        const escolhidos = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => idx >= 0 && idx < topo.length)
          .slice(0, acao.max);
        topo.forEach((id, idx) => {
          if (escolhidos.includes(idx)) pushAnim(state, p, 'mao', [id]);
          else pushAnim(state, p, 'descarte', [id]);
        });
        break;
      }
      case 'danoBancoExV': {
        const alvos = opp.banco.filter((b) => isEx(state, b.id) ||
          /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, b.id)?.name || ''));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, 1 - i), (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (alvo) aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: alvo,
          defensorDono: 1 - i, dano: acao.n, ctx,
        });
        break;
      }
      case 'curarTudoAtivoTipoDescartarEnergias': {
        if (!p.ativo || !tiposDe(state, p.ativo).includes(acao.tipoEnergia)) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        if (p.ativo.dano > 0) {
          curar(state, i, p.ativo, p.ativo.dano);
          for (let k = p.ativo.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, p.ativo, k, ctx);
          }
        }
        break;
      }
      case 'moedasCoroaDescartarEnergiaSi': {
        for (let k = 0; k < acao.moedas; k++) {
          if (!moeda(state, i, ctx) && origem?.energias.length) {
            descartarEnergiasEscolhidas(state, i, origem,
              escolherEnergiasAnexadas(state, i, choices, ctx, origem, 1),
              ctx);
          }
        }
        break;
      }
      case 'contadoresSiDanoExtraTurno':
        if (origem) {
          origem.dano += acao.contadores * 10;
          origem.efeitos.push({ tipo: 'danoExtraTurnoSi', n: acao.n,
            expiraContagem: state.contagemTurnos });
        }
        break;
      case 'moedasDescartarAleatoriaMaoOponente': {
        for (let k = 0; k < acao.moedas; k++) {
          if (moeda(state, i, ctx) && opp.mao.length) {
            const idx = Math.floor(rng(state) * opp.mao.length);
            const [id] = opp.mao.splice(idx, 1);
            pushAnim(state, opp, 'descarte', [id]);
            log(state, 'logDescartouMaoOponente', { jogador: i, carta: id });
          }
        }
        break;
      }
      case 'danoSiPorContadorSi':
        if (origem) origem.dano += Math.floor(origem.dano / 10) * acao.n;
        break;
      case 'danoCadaComDanoExcetoSi': {
        for (let d = 0; d < 2; d++) {
          for (const alvo of [...allPokemon(state.jogadores[d])]) {
            if (alvo === origem || alvo.dano <= 0) continue;
            aplicarDano(state, {
              atacante: origem, atacanteDono: i, defensor: alvo,
              defensorDono: d, dano: acao.n, ctx,
            });
          }
        }
        break;
      }
      case 'usarApoiadorMaoOponente': {
        revelarMaoInteira(state, i, ctx);
        const candidatos = opp.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.trainerType === 'Supporter' &&
            effectDef(state, id)?.treinador)
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: opp.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const def = effectDef(state, opp.mao[idx])?.treinador;
        if (def?.acoes) {
          const ctxApoiador = { ...ctx, deApoiador: true };
          runActions(state, i, origem, def.acoes, choices, ctxApoiador);
        }
        break;
      }
      case 'efeitoJogadorOponenteNaoEvolui':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: 'naoEvolui',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'premioExtraSeDefensorNocauteProximoTurno':
        if (opp.ativo) opp.ativo.efeitos.push({
          tipo: 'premioExtraSeNocauteProximoTurno', n: acao.n,
          expiraContagem: state.contagemTurnos + 2 });
        break;
      case 'olharTopoReordenar': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        if (!topo.length) break;
        // IA: melhor carta primeiro (heurística simples, grupo 4).
        let ordem = p.ia ? ordemTopoIA(state, topo, true)
          : topo.map((id, idx) => idx);
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: topo.length, min: topo.length, ordem: true,
              textoChave: 'escolhaReordenarTopo',
              candidatos: ordem }, () => ordem);
          const escolhida = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => ordem.includes(idx));
          if (escolhida.length === topo.length) ordem = escolhida;
        }
        p.deck.unshift(...ordem.map((idx) => topo[idx]));
        log(state, 'logReordenouTopo', { jogador: i });
        break;
      }
      case 'buscarEnergiaBasicaTipoDescartar': {
        for (let k = 0; k < acao.max; k++) {
          const idx = p.deck.findIndex((id) =>
            isBasicEnergyId(id) && energyTypeOf(state, id) === acao.tipoEnergia);
          if (idx < 0) break;
          const [id] = p.deck.splice(idx, 1);
          pushAnim(state, p, 'descarte', [id]);
        }
        shuffle(state, p.deck);
        break;
      }
      case 'moverContadoresBancoOponenteAtivo': {
        for (;;) {
          const fontes = opp.banco.filter((b) => b.dano > 0);
          if (!fontes.length || !opp.ativo) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: 'escolhaContinuarEfeito' }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(fontes, 1 - i), (ops) => ops[0]);
            const fonte = op && findPokemon(opp, op.uid);
            if (!fonte?.dano) break;
            fonte.dano -= 10;
            opp.ativo.dano += 10;
          } else {
            for (const fonte of fontes) {
              opp.ativo.dano += fonte.dano;
              fonte.dano = 0;
            }
            break;
          }
        }
        break;
      }
      case 'olharTopoAnexarEnergiaBasicaTipoFundo': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        const resto = [];
        // Topo inteiro no modal (grupo 4): Básica do tipo é
        // candidata; o resto bloqueado vai p/ o fundo embaralhado.
        const candidatos = topo.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => isBasicEnergyId(id) &&
            energyTypeOf(state, id) === acao.tipoEnergia)
          .map(({ idx }) => idx);
        let anexar = [];
        if (topo.length) {
          const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            topo.map((id, idx) => ({ indice: idx, carta: id })),
            { max: allPokemon(p).length ? candidatos.length : 0,
              candidatos, textoChave: 'escolhaAnexarEnergiasTopo' },
            () => allPokemon(p).length ? candidatos : []);
          anexar = [...new Set(Array.isArray(sel) ? sel : [sel])]
            .filter((idx) => candidatos.includes(idx));
        }
        for (const [idx, id] of topo.entries()) {
          if (anexar.includes(idx) && allPokemon(p).length) {
            const op = escolherAlvo(state, i, choices, ctx,
              opcoesDe(allPokemon(p), i), (ops) => ops[0]);
            const alvo = op && findPokemon(p, op.uid);
            if (alvo) {
              anexarEnergia(state, i, alvo, id);
              log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
              continue;
            }
          }
          resto.push(id);
        }
        shuffle(state, resto);
        p.deck.push(...resto);
        break;
      }
      case 'opcionalBuscarCartas': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        runActions(state, i, origem, [{
          tipo: 'buscarNoDeck', max: acao.max, filtro: {}, destino: 'mao',
        }], choices, ctx);
        break;
      }
      case 'comprarEmbaralharSi':
        comprarCartas(state, i, acao.n);
        if (origem && allPokemon(p).includes(origem)) {
          runActions(state, i, origem, [{ tipo: 'embaralharSiNoDeck' }],
            choices, ctx);
        }
        break;
      case 'moverEnergiasSeusQualquer': {
        for (;;) {
          const fontes = allPokemon(p).filter((x) => x.energias.length);
          if (!fontes.length || allPokemon(p).length < 2) break;
          if (!p.ia) {
            const opF = escolherAlvoOpcional(state, i, choices, ctx,
              opcoesDe(fontes, i), (ops) => ops[0]);
            const fonte = opF && findPokemon(p, opF.uid);
            if (!fonte?.energias.length) break;
            const destinos = allPokemon(p).filter((x) => x !== fonte);
            const opD = escolherAlvo(state, i, choices, ctx,
              opcoesDe(destinos, i), (ops) => ops[0]);
            const destino = opD && findPokemon(p, opD.uid);
            if (!destino) break;
            const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
              fonte, 1, { modo: 'moverPropria', destino,
                textoChave: 'escolhaEnergiaMover' });
            destino.energias.push(fonte.energias.splice(idx, 1)[0]);
            log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
          } else break;
        }
        break;
      }
      case 'buscarEvolucaoNomeSi': {
        if (!origem) break;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => acao.nomes.includes(cardDef(state, id)?.name) &&
            cardDef(state, id)?.evolveFrom === cardDef(state, origem.id)?.name)
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        origem.pilha.push(origem.id);
        origem.id = id;
        origem.evoluiuTurno = state.turno;
        origem.condicoes = {};
        origem.venenoContadores = 1;
        shuffle(state, p.deck);
        log(state, 'logEvoluiu', { jogador: i, carta: id });
        break;
      }
      case 'cadaDescartarMaoAte': {
        for (const idxJogador of [1 - i, i]) {
          const jogador = state.jogadores[idxJogador];
          while (jogador.mao.length > acao.n) {
            const candidatos = jogador.mao.map((id, idx) => idx);
            let idx = candidatos[0];
            if (!jogador.ia) {
              const sel = pedirEscolha(state, idxJogador, choices, ctx,
                'cartasMao',
                candidatos.map((k) => ({ indice: k, carta: jogador.mao[k] })),
                { max: 1 }, () => [candidatos[0]]);
              idx = Array.isArray(sel) ? sel[0] : sel;
              if (!candidatos.includes(idx)) idx = candidatos[0];
            }
            const [id] = jogador.mao.splice(idx, 1);
            pushAnim(state, jogador, 'descarte', [id]);
          }
        }
        break;
      }
      case 'moedasDanoSeAmbasCoroaCondicao': {
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.n - ctx.danoBase;
        if (caras === 0) {
          aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        }
        break;
      }
      case 'danoBancoOponenteTodosSeEstadioDescartar':
        if (state.estadio) {
          for (const alvo of [...opp.banco]) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n, ctx,
          });
          runActions(state, i, origem, [{ tipo: 'descartarEstadio' }],
            choices, ctx);
        }
        break;
      case 'contadoresUmOponentePorEnergiaDescarte': {
        const indices = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => BASIC_ENERGY[id] === acao.tipoEnergia)
          .map(({ idx }) => idx);
        const total = indices.length * acao.contadores;
        if (total > 0 && allPokemon(opp).length) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (alvo) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: total * 10, contadores: true, ctx,
          });
        }
        for (const idx of indices.sort((a, b) => b - a)) {
          pushAnim(state, p, 'deck', [p.descarte.splice(idx, 1)[0]], null, 'descarte');
        }
        shuffle(state, p.deck);
        break;
      }
      case 'condicionalDescartarEnergiasSi':
        if (condicaoVerdadeira(state, i, origem, acao.condicao) && origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        break;
      case 'opcionalEmbaralharEnergiasSiDanoBanco': {
        if (!origem || origem.energias.length < acao.n) break;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
          origem, acao.n, { textoChave: 'escolhaEnergiaVoltarDeck' });
        const movidas = indices.sort((a, b) => b - a)
          .map((idx) => origem.energias.splice(idx, 1)[0]);
        pushAnim(state, p, 'deck', movidas.map((e) => e.id),
          'voltarDeck', 'campo', origem.uid);
        shuffle(state, p.deck);
        runActions(state, i, origem, [{ tipo: 'danoBanco', n: acao.dano }],
          choices, ctx);
        break;
      }
      case 'opcionalBuscarCarta': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        runActions(state, i, origem, [{
          tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao',
        }], choices, ctx);
        break;
      }
      case 'escolhaTrocarOuDanoExtraExV': {
        const oppExV = opp.ativo && (isEx(state, opp.ativo.id) ||
          /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, opp.ativo.id)?.name || ''));
        const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
          [...(p.banco.length
            ? [{ valor: 'trocar', rotuloChave: 'escolhaTrocarAtivo' }] : []),
            { valor: 'dano', rotuloChave: 'escolhaDanoExtraExV', n: acao.n }],
          { max: 1, textoChave: 'escolhaOpcoesTitulo', topicosNosBotoes: true },
          () => [oppExV || !p.banco.length ? 'dano' : 'trocar']);
        const escolha = Array.isArray(sel) ? sel[0] : sel;
        if (escolha === 'trocar') {
          runActions(state, i, origem, [{ tipo: 'trocarAtivoProprio' }],
            choices, ctx);
        } else {
          p.efeitosJogador = p.efeitosJogador || [];
          p.efeitosJogador.push({ tipo: 'danoExtraContraExV', n: acao.n,
            expiraContagem: state.contagemTurnos });
        }
        break;
      }
      case 'revelarPokemonMaoDeckBuscar': {
        // Perrin: revelar e pôr no deck (não é descarte), até 2.
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehPokemonForaDeJogo(state, id)).map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: Math.min(acao.max, candidatos.length), min: 0,
            acao: 'voltarDeck', opcional: true },
          () => candidatos.slice(0, acao.max));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.max);
        if (!indices.length) break;
        const cartas = indices.map((idx) => p.mao.splice(idx, 1)[0]);
        revelarCartas(state, i, i, cartas, ctx,
          { zona: 'mao', tituloChave: 'revelarMaoTitulo' });
        log(state, 'logRevelouCartasMao', { jogador: i, n: cartas.length });
        pushAnim(state, p, 'deck', cartas, 'voltarDeck', 'mao');
        runActions(state, i, origem, [{
          tipo: 'buscarNoDeck', max: indices.length,
          filtro: { categoria: 'Pokemon' }, destino: 'mao',
        }], choices, ctx);
        break;
      }
      case 'descartarEnergiasSiDefensorNocauteAtrasado':
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'nocauteAtrasado',
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'descartarTopoCadaDanoExtraPorEnergia': {
        let energias = 0;
        for (let d = 0; d < 2; d++) {
          const pl = state.jogadores[d];
          if (!pl.deck.length) continue;
          const id = pl.deck.shift();
          if (cardDef(state, id)?.category === 'Energy') energias++;
          pushAnim(state, pl, 'descarte', [id], null, 'deck');
        }
        ctx.danoExtra += energias * acao.n;
        break;
      }
      case 'anexarEnergiaMaoTiposOpcionais': {
        const alvosTipos = acao.nomesAlvo
          ? allPokemon(p).filter((x) =>
              acao.nomesAlvo.includes(cardDef(state, x.id)?.name))
          : allPokemon(p);
        for (const tipo of acao.tipos) {
          const idx = p.mao.findIndex((id) => BASIC_ENERGY[id] === tipo);
          if (idx < 0 || !alvosTipos.length) continue;
          const op = escolherAlvoOpcional(state, i, choices, ctx,
            opcoesDe(alvosTipos, i), (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) continue;
          const [id] = p.mao.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: tipo });
        }
        break;
      }
      case 'trocarSiPorNomeDeck': {
        if (!origem) break;
        const idx = p.deck.findIndex((id) =>
          cardDef(state, id)?.name === acao.nome);
        if (idx < 0) break;
        const [novoId] = p.deck.splice(idx, 1);
        const antigoId = origem.id;
        origem.id = novoId;
        pushAnim(state, p, 'deck', [antigoId], 'voltarDeck', 'campo', origem.uid);
        shuffle(state, p.deck);
        log(state, 'logEvoluiu', { jogador: i, carta: novoId });
        break;
      }
      case 'embaralharBancoProprioDeck': {
        if (!p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        pushAnim(state, p, 'deck',
          [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id),
            ...ferramentasDe(alvo)], 'voltarDeck', 'campo', alvo.uid);
        p.banco = p.banco.filter((b) => b !== alvo);
        shuffle(state, p.deck);
        break;
      }
      case 'efeitoJogadorOponenteNaoJogaApoiador':
        opp.efeitosJogador = opp.efeitosJogador || [];
        opp.efeitosJogador.push({ tipo: 'naoJogaApoiador',
          expiraContagem: state.contagemTurnos + 1 });
        break;
      case 'embaralharBancoOponenteUm': {
        if (!opp.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(opp.banco, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        pushAnim(state, opp, 'deck',
          [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id),
            ...ferramentasDe(alvo)], 'voltarDeck', 'campo', alvo.uid);
        opp.banco = opp.banco.filter((b) => b !== alvo);
        shuffle(state, opp.deck);
        break;
      }
      case 'anexarEnergiaMaoBancoCurarTudo': {
        const idx = p.mao.findIndex((id) => BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0 || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(p.banco, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        if (alvo.dano > 0) curar(state, i, alvo, alvo.dano);
        break;
      }
      case 'defensorCustoRecuoMais':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'custoAtaqueMais',
            expiraContagem: state.contagemTurnos + 1 });
          opp.ativo.efeitos.push({ tipo: 'recuoMais',
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'contadoresOponenteDistribuir': {
        for (let k = 0; k < acao.total && allPokemon(opp).length; k++) {
          const op = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i),
            (ops) => [...ops].sort((a, b) =>
              remainingHp(state, findPokemon(opp, a.uid)) -
              remainingHp(state, findPokemon(opp, b.uid)))[0]);
          const alvo = op && findPokemon(opp, op.uid);
          if (!alvo) break;
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: 10, contadores: true, ctx,
          });
        }
        break;
      }
      case 'descartarEnergiaTipoSeusDano': {
        let descartadas = 0;
        const ehDoTipo = (e) => e.tipo === acao.tipoEnergia ||
          (e.tiposFlexiveis || []).includes(acao.tipoEnergia);
        for (let k = 0; k < acao.max; k++) {
          const fontes = allPokemon(p).filter((x) =>
            x.energias.some(ehDoTipo));
          if (!fontes.length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const op = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
            (ops) => ops[0]);
          const fonte = op && findPokemon(p, op.uid);
          if (!fonte) break;
          descartarEnergiasEscolhidas(state, i, fonte,
            escolherEnergiasAnexadas(state, i, choices, ctx, fonte, 1,
              { filtro: ehDoTipo }), ctx);
          descartadas++;
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'opcionalDanoExtraEmbaralharSi': {
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
        }
        ctx.danoExtra += acao.n;
        ctx.embaralharSiAposAtaque = true;
        break;
      }
      case 'buscarBasicoBancoMoverEnergia': {
        const antes = p.banco.length;
        runActions(state, i, origem, [{
          tipo: 'buscarNoDeck', max: 1, filtro: { basico: true },
          destino: 'banco',
        }], choices, ctx);
        if (p.banco.length > antes && origem?.energias.length) {
          const novo = p.banco[p.banco.length - 1];
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            origem, 1, { modo: 'moverPropria', destino: novo,
              textoChave: 'escolhaEnergiaMover' });
          const [movida] = origem.energias.splice(idx, 1);
          anexarEnergia(state, i, novo, movida.id);
          log(state, 'logMoveuEnergia', { jogador: i, carta: novo.id });
        }
        break;
      }
      case 'moedasDescartarTopoOponente': {
        for (let k = 0; k < acao.moedas; k++) {
          if (moeda(state, i, ctx) && opp.deck.length) {
            pushAnim(state, opp, 'descarte', [opp.deck.shift()], null, 'deck');
          }
        }
        break;
      }
      case 'contadoresAtrasadoDefensor':
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({ tipo: 'contadoresAtrasado', n: acao.n,
            expiraContagem: state.contagemTurnos + 1 });
        }
        break;
      case 'opcionalContadoresSiDano': {
        if (!origem) break;
        let colocados = 0;
        if (p.ia) {
          // Sem se nocautear: teto pelo HP restante; e só o
          // necessário p/ nocautear o Defensor, se isso couber.
          const seguro = Math.max(0,
            Math.floor((remainingHp(state, origem) - 1) / 10));
          const necessario = opp.ativo && acao.porCarta
            ? Math.ceil(remainingHp(state, opp.ativo) / acao.porCarta)
            : acao.max;
          colocados = Math.min(acao.max, seguro,
            necessario <= seguro ? necessario : seguro);
        }
        else {
          const opcoes = Array.from({ length: acao.max + 1 },
            (_, n) => ({ valor: String(n), rotulo: String(n) }));
          const sel = pedirEscolha(state, i, choices, ctx, 'escolhaOpcoes',
            opcoes, { max: 1, textoChave: 'escolhaContadoresTitulo' },
            () => [String(acao.max)]);
          colocados = Math.min(acao.max,
            Math.max(0, Number(Array.isArray(sel) ? sel[0] : sel) || 0));
        }
        origem.dano += colocados * 10;
        ctx.danoExtra += colocados * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'moedaTrocarBancoOponenteCondicao':
        if (moeda(state, i, ctx)) {
          runActions(state, i, origem,
            [{ tipo: 'trocarBancoOponente' }], choices, ctx);
          if (opp.ativo) aplicarCondicao(state, 1 - i, opp.ativo, acao.condicao, i);
        }
        break;
      case 'moverContadoresSeuParaOponente': {
        for (let k = 0; k < acao.max; k++) {
          const fontes = allPokemon(p).filter((x) => x.dano >= 10);
          if (!fontes.length || !allPokemon(opp).length) break;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: 'escolhaContinuarEfeito' }, () => ['sim']);
            if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          }
          const opF = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
            (ops) => ops[0]);
          const fonte = opF && findPokemon(p, opF.uid);
          if (!fonte) break;
          const opA = escolherAlvo(state, i, choices, ctx,
            opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
          const alvo = opA && findPokemon(opp, opA.uid);
          if (!alvo || previneEfeitos(state, alvo)) break;
          fonte.dano -= 10;
          alvo.dano += 10;
        }
        break;
      }
      case 'moedaCondicoesOponente':
        if (moeda(state, i, ctx)) {
          for (const c of acao.condicoes) {
            aplicarCondicao(state, 1 - i, opp.ativo, c, i);
          }
        }
        break;
      case 'danoBancoProprioTodosSeEstadioDescartar':
        if (state.estadio) {
          for (const alvo of [...p.banco]) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: i, dano: acao.n, ctx,
          });
          runActions(state, i, origem, [{ tipo: 'descartarEstadio' }],
            choices, ctx);
        }
        break;
      case 'descartarEnergiaSiTipoDanoPor': {
        if (!origem) break;
        let descartadas = 0;
        for (let k = origem.energias.length - 1; k >= 0; k--) {
          if (origem.energias[k].tipo === acao.tipoEnergia) {
            descartarEnergiaDe(state, i, origem, k, ctx);
            descartadas++;
          }
        }
        ctx.danoExtra += descartadas * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'anexarEnergiaMaoSiCurar': {
        if (!origem) break;
        const idx = escolherEnergiaCarta(state, i, choices, ctx, p.mao,
          { destino: origem, filtro: (id) =>
            cardDef(state, id)?.category === 'Energy' });
        if (idx < 0) break;
        const [id] = p.mao.splice(idx, 1);
        anexarEnergia(state, i, origem, id);
        log(state, 'logAnexouEnergia', { jogador: i, carta: origem.id, energia: energyTypeOf(state, id) });
        curar(state, i, origem, acao.curar);
        break;
      }
      case 'olharTopoPegarUmFundoOutro': {
        const topo = p.deck.slice(0, acao.n);
        if (!topo.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
          topo.map((id, idx) => ({ indice: idx, carta: id })),
          { max: 1, candidatos: topo.map((id, idx) => idx) },
          () => [0]);
        const escolhido = Array.isArray(sel) ? sel[0] : sel;
        const resto = [];
        topo.forEach((id, idx) => {
          if (idx === escolhido) {
            pegarBuscadaParaMao(state, p, i, id, false, ctx);
          } else resto.push(id);
        });
        p.deck.splice(0, topo.length);
        pushAnim(state, p, 'deck', [...resto], 'semAnim');
        break;
      }
      case 'buscarFerramentaAnexarSi': {
        if (!origem || ferramentasDe(origem).length) break;
        const candidatos = searchCandidates(state, i,
          { categoria: 'Trainer', trainerTypes: ['Tool'] }, origem.id);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        origem.ferramenta = id;
        origem.ferramentaTurno = state.contagemTurnos;
        log(state, 'logEquipou', { jogador: i });
        shuffle(state, p.deck);
        break;
      }
      case 'moedasEmbaralharAleatoriasMaoOponente': {
        const reveladas = [];
        for (let k = 0; k < acao.moedas; k++) {
          if (moeda(state, i, ctx) && opp.mao.length) {
            const idx = Math.floor(rng(state) * opp.mao.length);
            reveladas.push(opp.mao.splice(idx, 1)[0]);
          }
        }
        revelarCartas(state, i, 1 - i, reveladas, ctx,
          { zona: 'maoAleatoria' });
        if (reveladas.length) {
          log(state, 'logRevelouCartaMaoOponente',
            { jogador: i, n: reveladas.length });
        }
        for (const id of reveladas) {
          pushAnim(state, opp, 'deck', [id], 'voltarDeck', 'mao');
        }
        shuffle(state, opp.deck);
        break;
      }
      case 'curarAtivo':
        if (p.ativo) curar(state, i, p.ativo, acao.n);
        break;
      case 'buscarMesmoNomeOponenteMao': {
        const nomes = new Set(allPokemon(opp)
          .map((x) => cardDef(state, x.id)?.name));
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => nomes.has(cardDef(state, id)?.name))
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        pegarBuscadaParaMao(state, p, i, id, true, ctx);
        shuffle(state, p.deck);
        break;
      }
      case 'trocarNomeDescarteComEmJogo': {
        const alvos = allPokemon(p).filter((x) =>
          isEx(state, x.id) &&
          (cardDef(state, x.id)?.name || '').includes(acao.nome));
        const idxDescarte = p.descarte.findIndex((id) =>
          isEx(state, id) &&
          (cardDef(state, id)?.name || '').includes(acao.nome));
        if (!alvos.length || idxDescarte < 0) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [novoId] = p.descarte.splice(idxDescarte, 1);
        pushAnim(state, p, 'descarte', [alvo.id], null, 'campo', alvo.uid);
        alvo.id = novoId;
        alvo.pilha = [];
        log(state, 'logTrocouAtivo', { jogador: i, carta: novoId });
        break;
      }
      case 'olharTopoDescartarQualquerReordenar': {
        const topo = p.deck.splice(0, Math.min(acao.n, p.deck.length));
        if (!topo.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'olharTopo',
          topo.map((id, idx) => ({ indice: idx, carta: id })),
          { max: topo.length, min: 0,
            textoChave: 'escolhaDescartarTopo',
            candidatos: topo.map((id, idx) => idx) },
          () => []);
        const descartar = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => idx >= 0 && idx < topo.length);
        const resto = [];
        topo.forEach((id, idx) => {
          if (descartar.includes(idx)) {
            pushAnim(state, p, 'descarte', [id], null, 'deck');
          } else resto.push(id);
        });
        let ordem = p.ia ? ordemTopoIA(state, resto, true)
          : resto.map((id, idx) => idx);
        if (!p.ia && resto.length > 1) {
          const sel2 = pedirEscolha(state, i, choices, ctx, 'olharTopo',
            resto.map((id, idx) => ({ indice: idx, carta: id })),
            { max: resto.length, min: resto.length, ordem: true,
              textoChave: 'escolhaReordenarTopo',
              candidatos: ordem }, () => ordem);
          const escolhida = [...new Set(Array.isArray(sel2) ? sel2 : [sel2])]
            .filter((idx) => ordem.includes(idx));
          if (escolhida.length === resto.length) ordem = escolhida;
        }
        p.deck.unshift(...ordem.map((idx) => resto[idx]));
        log(state, 'logReordenouTopo', { jogador: i });
        break;
      }
      case 'voltarPokemonSeuMao': {
        const alvosVoltar = acao.soBanco ? p.banco : allPokemon(p);
        if (!alvosVoltar.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvosVoltar, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        // Professor Turo's Scenario: Pokémon volta, anexos descartam.
        const anexos = [...alvo.energias.map((e) => e.id),
          ...ferramentasDe(alvo)];
        pushAnim(state, p, 'mao', [...alvo.pilha, alvo.id],
          null, 'campo', alvo.uid);
        if (anexos.length) {
          pushAnim(state, p, acao.descartarAnexos ? 'descarte' : 'mao',
            anexos, null, 'campo', alvo.uid);
        }
        if (p.ativo === alvo) p.ativo = null;
        p.banco = p.banco.filter((b) => b !== alvo);
        log(state, 'logVoltouParaMao', { jogador: i, carta: alvo.id });
        break;
      }
      case 'descartarMaoBuscarTiposTreinador': {
        const candidatos = p.mao.map((id, idx) => idx);
        if (candidatos.length < acao.descartar) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: acao.descartar, min: acao.descartar,
            acao: 'descartar' },
          () => escolherDescarteAuto(state, p, candidatos, acao.descartar));
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a).slice(0, acao.descartar);
        if (indices.length < acao.descartar) break;
        for (const idx of indices) {
          pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        // Item + Ferramenta + Apoiador + Estádio: runActions junta
        // as buscas consecutivas numa seleção única com limites
        // independentes por grupo (v0.15.9).
        runActions(state, i, origem,
          ['Item', 'Tool', 'Supporter', 'Stadium'].map((tipo) => ({
            tipo: 'buscarNoDeck', max: 1,
            filtro: { categoria: 'Trainer', trainerTypes: [tipo] },
            destino: 'mao',
          })), choices, ctx);
        break;
      }
      case 'cadaEmbaralharMaoComprarDiferente': {
        for (let d = 0; d < 2; d++) {
          const pl = state.jogadores[d];
          pushAnim(state, pl, 'deck', [...pl.mao], null, 'mao');
          pl.mao = [];
          shuffle(state, pl.deck);
        }
        comprarCartas(state, i, acao.n);
        comprarCartas(state, 1 - i, acao.oppN);
        break;
      }
      case 'cadaMaoFundoMoedaComprar': {
        for (let d = 0; d < 2; d++) {
          const pl = state.jogadores[d];
          const cartas = [...pl.mao];
          pl.mao = [];
          shuffle(state, cartas);
          pushAnim(state, pl, 'deck', cartas, 'voltarDeck', 'mao');
        }
        for (let d = 0; d < 2; d++) {
          comprarCartas(state, d,
            moeda(state, d, ctx) ? acao.caras : acao.coroas);
        }
        break;
      }
      case 'descartarEnergiaEspecialUmOponente': {
        const alvos = allPokemon(opp).filter((x) =>
          x.energias.some((e) => !isBasicEnergyId(e.id)));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, 1 - i),
          (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        descartarEnergiasEscolhidas(state, 1 - i, alvo,
          escolherEnergiasAnexadas(state, i, choices, ctx, alvo, 1,
            { filtro: (e) => !isBasicEnergyId(e.id),
              modo: 'descartarOponente' }), ctx);
        break;
      }
      case 'moverContadoresOponenteQualquer': {
        if (p.ia) break;
        for (;;) {
          const fontes = allPokemon(opp).filter((x) => x.dano >= 10);
          if (!fontes.length || allPokemon(opp).length < 2) break;
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1, textoChave: 'escolhaContinuarEfeito' }, () => ['nao']);
          if ((Array.isArray(sel) ? sel[0] : sel) !== 'sim') break;
          const opF = escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, 1 - i),
            (ops) => ops[0]);
          const fonte = opF && findPokemon(opp, opF.uid);
          if (!fonte) break;
          const destinos = allPokemon(opp).filter((x) => x !== fonte);
          const opA = escolherAlvo(state, i, choices, ctx,
            opcoesDe(destinos, 1 - i), (ops) => ops[0]);
          const alvo = opA && findPokemon(opp, opA.uid);
          if (!alvo || previneEfeitos(state, alvo)) break;
          fonte.dano -= 10;
          alvo.dano += 10;
        }
        break;
      }

      // ---- v0.12: coleções especiais do Padrão (SFA/PRE/BLK/WHT) ----
      case 'descartarSiMesmo': {
        // Revavroom ex Shattering Speed: descarta este Pokémon e
        // todos os anexos. Não é nocaute: sem Prêmio.
        if (!origem || !allPokemon(p).includes(origem)) break;
        pushAnim(state, p, 'descarte',
          [...origem.pilha, origem.id,
            ...origem.energias.map((e) => e.id), ...ferramentasDe(origem)],
          null, 'campo', origem.uid);
        if (p.ativo === origem) { p.ativo = null; ctx.precisaPromover = i; }
        p.banco = p.banco.filter((b) => b !== origem);
        log(state, 'logDescartadoEfeito', { jogador: i, carta: origem.id });
        break;
      }
      case 'contadoresCadaOponenteComDano':
        for (const alvo of [...allPokemon(opp)]) {
          if (alvo.dano > 0) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: alvo,
            defensorDono: 1 - i, dano: acao.n * 10,
            contadores: true, ctx,
          });
        }
        break;
      case 'virarPremioDanoExtra': {
        // Cresselia Crescent Purge: pode virar 1 Prêmio seu p/ cima;
        // se virar, +N. Prêmio virado continua virado (premiosVirados
        // guarda os índices restantes já virados).
        p.premiosVirados = p.premiosVirados || [];
        const virados = p.premiosVirados.filter((k) => k < p.premios.length);
        if (virados.length >= p.premios.length) break;
        let quer = true;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          quer = (Array.isArray(sel) ? sel[0] : sel) === 'sim';
        }
        if (!quer) break;
        let k = 0;
        while (p.premiosVirados.includes(k)) k++;
        p.premiosVirados.push(k);
        ctx.danoExtra += acao.n;
        log(state, 'logVirouPremio', { jogador: i });
        break;
      }
      case 'opcionalDanoExtraNaoAtacaProximoTurno': {
        let quer = true;
        if (!p.ia) {
          const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
            [{ valor: 'sim' }, { valor: 'nao' }], { max: 1 }, () => ['sim']);
          quer = (Array.isArray(sel) ? sel[0] : sel) === 'sim';
        }
        if (quer && origem) {
          ctx.danoExtra += acao.extra;
          origem.naoPodeAtacarAte = state.contagemTurnos + 2;
        }
        break;
      }
      case 'nocauteiaAtivoSeCondicao':
        if (opp.ativo && condicaoVerdadeira(state, i, origem, acao.condicao) &&
            !previneEfeitos(state, opp.ativo)) {
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: remainingHp(state, opp.ativo),
            contadores: true, ctx,
          });
        }
        break;
      case 'descartarMaoOponenteAteEscolha': {
        // Xerosic's Machinations: o OPONENTE escolhe o que descartar
        // até ficar com N (IA descarta o menos útil).
        while (opp.mao.length > acao.n) {
          const candidatos = opp.mao.map((id, idx) => idx);
          let idx;
          if (opp.ia) {
            idx = escolherDescarteAuto(state, opp, candidatos, 1)[0];
          } else {
            const sel = pedirEscolha(state, 1 - i, choices, ctx, 'cartasMao',
              candidatos.map((j) => ({ indice: j, carta: opp.mao[j] })),
              { max: 1, min: 1, acao: 'descartar' }, () => [candidatos[0]]);
            idx = Array.isArray(sel) ? sel[0] : sel;
            if (!candidatos.includes(idx)) idx = candidatos[0];
          }
          pushAnim(state, opp, 'descarte', [opp.mao.splice(idx, 1)[0]],
            null, 'mao');
        }
        break;
      }
      case 'janineEnergia': {
        // Janine's Secret Art: até 2 Pokémon {D} seus; p/ cada um,
        // busca Energia Básica {D} e anexa; se anexou no Ativo,
        // ele fica Envenenado.
        const escolhidos = [];
        for (let k = 0; k < (acao.max || 2); k++) {
          const alvos = allPokemon(p).filter((x) =>
            tiposDe(state, x).includes(acao.tipoPokemon) &&
            !escolhidos.includes(x));
          if (!alvos.length) break;
          if (!p.deck.some((id) => BASIC_ENERGY[id] === acao.tipoEnergia)) break;
          const op = k > 0
            ? escolherAlvoOpcional(state, i, choices, ctx,
                opcoesDe(alvos, i), (ops) => ops[0])
            : escolherAlvo(state, i, choices, ctx, opcoesDe(alvos, i),
                (ops) => ops[0]);
          const alvo = op && findPokemon(p, op.uid);
          if (!alvo) break;
          escolhidos.push(alvo);
          const idx = p.deck.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, alvo, id);
          log(state, 'logAnexouEnergia',
            { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
          if (alvo === p.ativo) {
            aplicarCondicao(state, i, alvo, 'envenenado', i);
          }
        }
        shuffle(state, p.deck);
        break;
      }
      case 'buscarEnergiaAnexarSiEnvenena': {
        // Okidogi ex Poisonous Musculature.
        let anexou = 0;
        for (let k = 0; k < (acao.max || 2); k++) {
          const idx = p.deck.findIndex((id) =>
            BASIC_ENERGY[id] === acao.tipoEnergia);
          if (idx < 0 || !origem) break;
          const [id] = p.deck.splice(idx, 1);
          anexarEnergia(state, i, origem, id);
          anexou++;
          log(state, 'logAnexouEnergia',
            { jogador: i, carta: origem.id, energia: acao.tipoEnergia });
        }
        shuffle(state, p.deck);
        if (anexou && origem) {
          aplicarCondicao(state, i, origem, 'envenenado', i);
        }
        break;
      }
      case 'trocarBancoTipoEnvenena': {
        // Pecharunt ex Subjugating Chains.
        if (!p.ativo) break;
        const alvos = p.banco.filter((b) =>
          tiposDe(state, b).includes(acao.tipoPokemon) &&
          cardDef(state, b.id)?.name !== acao.excetoNome);
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        p.banco = p.banco.filter((b) => b !== novo);
        p.ativo.condicoes = {};
        p.banco.push(p.ativo);
        p.ativo = novo;
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        gatilhoAoMoverAtivo(state, i, novo);
        aplicarCondicao(state, i, novo, 'envenenado', i);
        break;
      }
      case 'contadoresUmOponenteNocauteiaSi': {
        // Dusclops/Dusknoir Cursed Blast.
        runActions(state, i, origem,
          [{ tipo: 'contadoresUmOponente', n: acao.n }], choices, ctx);
        if (origem) origem.dano = hpMax(state, origem);
        break;
      }
      case 'olharTopoOponenteEmbaralharOpcional': {
        // Inkay Mischievous Tentacles: olha o topo do deck do
        // oponente; pode fazer ele embaralhar o deck. Quem olha vê
        // a carta no pop-up clicável ANTES de decidir (grupo 4;
        // revelarAntes) — olhar privado, Registro sem nomear.
        if (opp.deck.length) {
          revelarCartas(state, i, 1 - i, [opp.deck[0]], ctx, {
            zona: 'topoDeck', tituloChave: 'revelarTopoDeckTitulo',
            publico: false,
          });
          log(state, 'logOlhouTopoOponente', { jogador: i });
          let quer = false;
          if (!p.ia) {
            const sel = pedirEscolha(state, i, choices, ctx, 'simNao',
              [{ valor: 'sim' }, { valor: 'nao' }],
              { max: 1, textoChave: 'escolhaEmbaralharDeckOponente',
                objetoCarta: opp.deck[0] },
              () => ['nao']);
            quer = (Array.isArray(sel) ? sel[0] : sel) === 'sim';
          } else {
            // IA: embaralha se o topo é carta forte p/ o oponente
            // (Apoiador/ex/Evolução), mantém se é fraca.
            quer = valorCartaTopo(state, opp.deck[0]) >= 5;
          }
          if (quer) {
            shuffle(state, opp.deck);
            log(state, 'logEmbaralhouDeckOponente', { jogador: i });
          }
        }
        break;
      }
      case 'moedaEmbaralharBancoOponenteDeck': {
        // Sylveon Mystical Return: só Banco.
        if (!moeda(state, i, ctx) || !opp.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(opp.banco, 1 - i), (ops) => ops[0]);
        const alvo = op && findPokemon(opp, op.uid);
        if (!alvo || previneEfeitos(state, alvo)) break;
        pushAnim(state, opp, 'deck',
          [...alvo.pilha, alvo.id, ...alvo.energias.map((e) => e.id),
            ...ferramentasDe(alvo)], 'voltarDeck', 'campo', alvo.uid);
        opp.banco = opp.banco.filter((b) => b !== alvo);
        shuffle(state, opp.deck);
        break;
      }
      case 'trocarBancoOponenteOuSemDano':
        // Malamar Colluding Tentacles: sem Banco p/ trocar, o dano
        // principal não acerta o Ativo atual.
        if (!opp.banco.length || !opp.ativo) {
          ctx.semDanoPrincipal = true;
          break;
        }
        runActions(state, i, origem, [{ tipo: 'trocarBancoOponente' }],
          choices, ctx);
        break;
      case 'efeitoDefensorAnexarEnergiaTerminaTurno':
        // Hypno Daydream (checagem em attachEnergy).
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          opp.ativo.efeitos.push({
            tipo: 'anexarEnergiaMaoTerminaTurno',
            expiraContagem: state.contagemTurnos + 1,
          });
        }
        break;
      case 'colocarCartaMaoTopoDeck': {
        // Academy at Night (Estádio ativável).
        if (!p.mao.length) break;
        const candidatos = p.mao.map((id, idx) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.mao.splice(idx, 1);
        p.deck.unshift(id);
        log(state, 'logCartaTopoDeck', { jogador: i });
        break;
      }
      case 'amarysComprarDescartarFimTurno':
        comprarCartas(state, i, acao.comprar);
        p.efeitosJogador = p.efeitosJogador || [];
        p.efeitosJogador.push({
          tipo: 'descartarMaoFimTurnoSeMinimo', minimo: acao.minimo,
          expiraContagem: state.contagemTurnos,
        });
        break;
      case 'brassiusEmbaralharComprar':
        // Brassius: conta a mão, embaralha essas cartas e compra
        // esse número + 1. (A própria carta já saiu da mão.)
        {
          const n = p.mao.length;
          pushAnim(state, p, 'deck', [...p.mao], 'semAnim');
          p.mao = [];
          shuffle(state, p.deck);
          comprarCartas(state, i, n + 1);
        }
        break;
      case 'melaAnexarComprarAte': {
        // Mela: anexa Energia Básica {R} do descarte a 1 dos seus;
        // se anexou, compra até ter N na mão.
        const idx = p.descarte.findIndex((id) =>
          BASIC_ENERGY[id] === acao.tipoEnergia);
        if (idx < 0 || !allPokemon(p).length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(allPokemon(p), i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const [id] = p.descarte.splice(idx, 1);
        anexarEnergia(state, i, alvo, id);
        log(state, 'logAnexouEnergia',
          { jogador: i, carta: alvo.id, energia: acao.tipoEnergia });
        while (p.mao.length < acao.ate && p.deck.length) {
          comprarCartas(state, i, 1);
        }
        break;
      }
      case 'nocauteiaAtivoOponenteDanoSi': {
        // Roaring Moon ex Frenzied Gouging: só causa dano em si se
        // o Ativo do oponente foi nocauteado desta forma.
        if (opp.ativo && !previneEfeitos(state, opp.ativo)) {
          aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: opp.ativo,
            defensorDono: 1 - i, dano: remainingHp(state, opp.ativo),
            contadores: true, ctx,
          });
          if (origem) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: origem,
            defensorDono: i, dano: acao.si, ctx,
          });
        }
        ctx.semDanoPrincipal = true;
        break;
      }
      case 'descartarEnergiasSiPegarPremio':
        // Umbreon ex Onyx.
        if (origem) {
          for (let k = origem.energias.length - 1; k >= 0; k--) {
            descartarEnergiaDe(state, i, origem, k, ctx);
          }
        }
        if (p.premios.length) {
          pegarPremio(state, p);
          log(state, 'logPremio', { jogador: i, n: 1 });
        }
        ctx.semDanoPrincipal = true;
        break;
      case 'comprarSeAtivoExtra':
        // Gholdengo ex Coin Bonus.
        comprarCartas(state, i, acao.n +
          (origem && p.ativo === origem ? (acao.extraAtivo || 0) : 0));
        break;
      case 'moedaCondicoesOuCondicao':
        // Lilligant Bemusing Aroma.
        if (moeda(state, i, ctx)) {
          for (const c of acao.caras) {
            aplicarCondicao(state, 1 - i, opp.ativo, c, i);
          }
        } else {
          for (const c of acao.coroas) {
            aplicarCondicao(state, 1 - i, opp.ativo, c, i);
          }
        }
        break;
      case 'danoBancoOponenteCadaPorPremioOponente': {
        // Kyurem ex Blizzard Burst (além do dano principal).
        const tomados = premiosTomadosDe(state, 1 - i);
        if (tomados > 0) {
          for (const b of [...opp.banco]) aplicarDano(state, {
            atacante: origem, atacanteDono: i, defensor: b,
            defensorDono: 1 - i, dano: tomados * acao.por, ctx,
          });
        }
        break;
      }
      case 'condicaoSiCurarSi':
        // Munna Rest: fica Adormecido e cura N de si.
        if (origem) {
          aplicarCondicao(state, i, origem, acao.condicao, i);
          curar(state, i, origem, acao.curar);
        }
        break;
      case 'evoluirUmSeuDoDeck': {
        // Duosion Cellular Evolution: busca carta que evolui de 1
        // dos seus Pokémon e põe sobre ele.
        const alvos = allPokemon(p).filter((alvo) => p.deck.some((id) =>
          ehPokemonForaDeJogo(state, id) &&
          cardDef(state, id)?.evolveFrom ===
            cardDef(state, alvo.id)?.name));
        if (!alvos.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(alvos, i), (ops) => ops[0]);
        const alvo = op && findPokemon(p, op.uid);
        if (!alvo) break;
        const candidatos = p.deck.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => cardDef(state, id)?.evolveFrom ===
            cardDef(state, alvo.id)?.name).map(({ idx }) => idx);
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.deck[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.deck.splice(idx, 1);
        alvo.pilha.push(alvo.id);
        alvo.id = id;
        alvo.evoluiuTurno = state.turno;
        alvo.condicoes = {};
        alvo.venenoContadores = 1;
        shuffle(state, p.deck);
        log(state, 'logEvoluiu', { jogador: i, carta: id });
        break;
      }
      case 'moverEnergiaOponenteParaOutro': {
        // Elgyem Slight Shift.
        const fontes = allPokemon(opp).filter((x) => x.energias.length);
        if (!fontes.length || allPokemon(opp).length < 2) break;
        const opF = escolherAlvo(state, i, choices, ctx,
          opcoesDe(fontes, 1 - i), (ops) => ops[0]);
        const fonte = opF && findPokemon(opp, opF.uid);
        if (!fonte || previneEfeitos(state, fonte)) break;
        const destinos = allPokemon(opp).filter((x) => x !== fonte);
        const opD = escolherAlvo(state, i, choices, ctx,
          opcoesDe(destinos, 1 - i), (ops) => ops[0]);
        const destino = opD && findPokemon(opp, opD.uid);
        if (!destino) break;
        const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
          fonte, 1, { modo: 'moverOponente', destino,
            textoChave: 'escolhaEnergiaMover' });
        const [movida] = fonte.energias.splice(idx, 1);
        anexarEnergia(state, 1 - i, destino, movida.id);
        log(state, 'logMoveuEnergia', { jogador: i, carta: destino.id });
        break;
      }
      case 'moverEnergiaBancoAtivoAte': {
        // N's Plan: até N Energias do Banco p/ o Ativo.
        if (!p.ativo) break;
        for (let k = 0; k < (acao.max || 2); k++) {
          const fontes = p.banco.filter((b) => b.energias.length);
          if (!fontes.length) break;
          const op = k > 0
            ? escolherAlvoOpcional(state, i, choices, ctx,
                opcoesDe(fontes, i), (ops) => ops[0])
            : escolherAlvo(state, i, choices, ctx, opcoesDe(fontes, i),
                (ops) => ops[0]);
          const fonte = op && findPokemon(p, op.uid);
          if (!fonte?.energias.length) break;
          const [idx] = escolherEnergiasAnexadas(state, i, choices, ctx,
            fonte, 1, { modo: 'moverPropria', destino: p.ativo,
              textoChave: 'escolhaEnergiaMover' });
          const [movida] = fonte.energias.splice(idx, 1);
          anexarEnergia(state, i, p.ativo, movida.id);
          log(state, 'logMoveuEnergia', { jogador: i, carta: p.ativo.id });
        }
        break;
      }
      case 'trocarAtivoProprioEOponente': {
        // Samurott Torrential Whirlpool.
        if (!p.ativo || !p.banco.length) break;
        const op = escolherAlvo(state, i, choices, ctx,
          opcoesDe(p.banco, i), (ops) => ops[0]);
        const novo = op && findPokemon(p, op.uid);
        if (!novo) break;
        p.banco = p.banco.filter((b) => b !== novo);
        p.ativo.condicoes = {};
        p.banco.push(p.ativo);
        p.ativo = novo;
        log(state, 'logTrocouAtivo', { jogador: i, carta: novo.id });
        gatilhoAoMoverAtivo(state, i, novo);
        runActions(state, i, origem, [{ tipo: 'trocarAtivoOponente' }],
          choices, ctx);
        break;
      }
      case 'descartarEnergiaTipoDefensor': {
        // Ducklett Firefighting: descarta Energia {R} do Ativo dele.
        if (!opp.ativo || previneEfeitos(state, opp.ativo)) break;
        if (opp.ativo.energias.some((e) => e.tipo === acao.tipoEnergia)) {
          descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
            escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo, 1,
              { filtro: (e) => e.tipo === acao.tipoEnergia,
                modo: 'descartarOponente' }), ctx);
          log(state, 'logDescartouEnergiaOponente',
            { jogador: i, carta: opp.ativo.id });
        }
        break;
      }
      case 'moverContadoresBancoSeuParaOponente': {
        // Cofagrigus Extended Damagriiigus.
        const fontes = p.banco.filter((b) => b.dano > 0);
        if (!fontes.length || !allPokemon(opp).length) break;
        const opF = escolherAlvo(state, i, choices, ctx,
          opcoesDe(fontes, i), (ops) => ops[0]);
        const fonte = opF && findPokemon(p, opF.uid);
        if (!fonte) break;
        const opD = escolherAlvo(state, i, choices, ctx,
          opcoesDe(allPokemon(opp), 1 - i), (ops) => ops[0]);
        const destino = opD && findPokemon(opp, opD.uid);
        if (!destino || previneEfeitos(state, destino)) break;
        const contadores = Math.floor(fonte.dano / 10);
        fonte.dano = 0;
        aplicarDano(state, {
          atacante: origem, atacanteDono: i, defensor: destino,
          defensorDono: 1 - i, dano: contadores * 10,
          contadores: true, ctx,
        });
        break;
      }
      case 'moedasPorTipoSeuDano': {
        // Scrafty Ruffians Attack.
        let caras = 0;
        const total = allPokemon(p).filter((x) =>
          tiposDe(state, x).includes(acao.tipoPokemon)).length;
        for (let k = 0; k < total; k++) if (moeda(state, i, ctx)) caras++;
        ctx.danoExtra += caras * acao.porCarta - ctx.danoBase;
        break;
      }
      case 'danoBaseAtaqueNomeProximoTurno':
        // Watchog Focus Energy: no próximo turno seu, o dano base
        // do ataque nomeado é N.
        if (origem) origem.efeitos.push({
          tipo: 'danoBaseAtaqueNome', nome: acao.nome, n: acao.n,
          expiraContagem: state.contagemTurnos + 2,
        });
        break;
      case 'moedasRecuperarDescarteMao': {
        // Stoutland Odor Sleuth.
        let caras = 0;
        for (let k = 0; k < acao.moedas; k++) {
          if (moeda(state, i, ctx)) caras++;
        }
        // Seleção única de até o nº de caras (v0.15.9 — antes uma
        // carta por modal com "quer usar?" entre elas).
        if (caras) {
          const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
            .filter(({ id }) => !naoRecuperaDescarte(state, id))
            .map(({ idx }) => idx);
          if (candidatos.length) {
            const sel = pedirEscolha(state, i, choices, ctx,
              'buscarNoDeck',
              candidatos.map((idx) =>
                ({ indice: idx, carta: p.descarte[idx] })),
              { max: Math.min(caras, candidatos.length), min: 0,
                acao: 'pegar' },
              () => candidatos.slice(0, caras));
            const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
              .filter((idx) => candidatos.includes(idx))
              .sort((a, b) => b - a).slice(0, caras);
            for (const idx of indices) {
              pushAnim(state, p, 'mao', [p.descarte.splice(idx, 1)[0]],
                null, 'descarte');
            }
          }
        }
        break;
      }
      case 'moedasAteCoroaDescartarEnergiaDefensor': {
        // Lugia ex Hyper Whirlpool.
        let caras = 0;
        while (caras < 20 && moeda(state, i, ctx)) caras++;
        if (caras && opp.ativo?.energias.length &&
            !previneEfeitos(state, opp.ativo)) {
          descartarEnergiasEscolhidas(state, 1 - i, opp.ativo,
            escolherEnergiasAnexadas(state, i, choices, ctx, opp.ativo,
              caras, { modo: 'descartarOponente' }), ctx);
        }
        if (caras) {
          log(state, 'logDescartouEnergiaOponente',
            { jogador: i, carta: opp.ativo?.id });
        }
        break;
      }
      case 'recuperarBasicoHpDescarteBanco': {
        // Alomomola Gentle Fin.
        if (p.banco.length >= limiteBanco(state, i)) break;
        const candidatos = p.descarte.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => ehBasicoForaDeJogo(state, id) &&
            (cardDef(state, id)?.hp || 0) <= acao.hpMax)
          .map(({ idx }) => idx);
        if (!candidatos.length) break;
        const sel = pedirEscolha(state, i, choices, ctx, 'buscarNoDeck',
          candidatos.map((idx) => ({ indice: idx, carta: p.descarte[idx] })),
          { max: 1 }, () => [candidatos[0]]);
        const idx = Array.isArray(sel) ? sel[0] : sel;
        if (!candidatos.includes(idx)) break;
        const [id] = p.descarte.splice(idx, 1);
        p.banco.push(makePokemon(state, id));
        log(state, 'logBaixou', { jogador: i, carta: id });
        break;
      }
      case 'harlequinEmbaralharMoedaComprar': {
        // Harlequin: cada um embaralha a mão; moeda decide 5/3.
        for (const pl of state.jogadores) {
          pushAnim(state, pl, 'deck', [...pl.mao], 'semAnim');
          pl.mao = [];
          shuffle(state, pl.deck);
        }
        const cara = moeda(state, i, ctx);
        comprarCartas(state, i, cara ? acao.caras : acao.coroas);
        comprarCartas(state, 1 - i, cara ? acao.coroas : acao.caras);
        break;
      }
      case 'descartarEnergiaBasicaMaoQualquerDano': {
        // Gholdengo ex Make It Rain: qualquer número de Energias
        // Básicas da mão, N por carta.
        const candidatos = p.mao.map((id, idx) => ({ id, idx }))
          .filter(({ id }) => isBasicEnergyId(id)).map(({ idx }) => idx);
        if (!candidatos.length) { ctx.danoExtra -= ctx.danoBase; break; }
        const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
          candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
          { max: candidatos.length, min: 0, acao: 'descartar',
            opcional: true }, () => candidatos);
        const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
          .filter((idx) => candidatos.includes(idx))
          .sort((a, b) => b - a);
        for (const idx of indices) {
          pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
        }
        ctx.danoExtra += indices.length * acao.porCarta - ctx.danoBase;
        break;
      }
      default:
        return fail('efeitoNaoSuportado');
    }
  }
  return ok();
}

// ---------- Treinadores, Estádio, Ferramenta, fóssil ----------
// Custo de descarte da mão p/ jogar o Treinador ("Você só pode usar
// esta carta se descartar outras N cartas da sua mão"): Ultra Bola
// (2), Iris/Canari/Morty (1), Misty 30th-c (2) via condicaoUso; Caixa
// Secreta (3) traz o custo codificado na própria ação. Sem poder
// pagar, a carta não é jogável (validação em playTrainer e na IA);
// pagando, o descarte acontece ANTES do efeito. Retorna 0 sem custo.
export function custoDescartarMaoTreinador(eff) {
  const condicaoUso = eff?.treinador?.condicaoUso || '';
  if (condicaoUso === 'descartarOutraCarta') return 1;
  const m = /^descartarOutras(\d+)$/.exec(condicaoUso);
  if (m) return Number(m[1]);
  const acao = (eff?.treinador?.acoes || []).find((a) =>
    a.tipo === 'descartarMaoBuscarTiposTreinador' ||
    a.tipo === 'descartarMaoBuscar');
  return acao?.descartar || 0;
}
export function playTrainer(state, i, maoIndex, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const id = p.mao[maoIndex];
  const def = state.cards[id];
  if (!def || def.category !== 'Trainer') return fail('naoTreinador');
  if (isFossil(state, id)) return playBasic(state, i, maoIndex, choices);
  if (!trainerSupported(state, id)) return fail('efeitoNaoSuportado');
  const eff = effectDef(state, id);
  if (def.trainerType === 'Supporter') {
    if ((p.efeitosJogador || []).some((e) => e.tipo === 'naoJogaApoiador' &&
        e.expiraContagem >= state.contagemTurnos)) return fail('condicaoUso');
    if (p.apoiadorUsado) return fail('apoiadorJaUsado');
    if (isFirstPlayerFirstTurn(state, i) &&
        !eff.treinador?.liberaPrimeiroTurno) return fail('apoiadorPrimeiroTurno');
  }
  // Condições de uso (Gladion: última carta; Rust: KO no turno anterior).
  const condicaoUso = eff.treinador?.condicaoUso;
  if (condicaoUso === 'ultimaCartaMao' && p.mao.length !== 1) return fail('condicaoUso');
  if (condicaoUso === 'koUltimoTurnoOponente' && !p.koNoUltimoTurnoOponente) {
    return fail('condicaoUso');
  }
  if (condicaoUso === 'ativoOponenteEnvenenado' &&
      !state.jogadores[1 - i].ativo?.condicoes?.envenenado) {
    return fail('condicaoUso');
  }
  const mPremios = /^premiosOponenteAte(\d+)$/.exec(condicaoUso || '');
  if (mPremios && state.jogadores[1 - i].premios.length > Number(mPremios[1])) {
    return fail('condicaoUso');
  }
  if (condicaoUso === 'maisPremiosQueOponente' &&
      p.premios.length <= state.jogadores[1 - i].premios.length) {
    return fail('condicaoUso');
  }
  if (condicaoUso === 'naoPrimeiroTurno' && isOwnFirstTurn(state, i)) {
    return fail('condicaoUso');
  }
  const mMaoMinima = /^maoMinima(\d+)$/.exec(condicaoUso || '');
  if (mMaoMinima && p.mao.length < Number(mMaoMinima[1])) {
    return fail('condicaoUso');
  }
  const mPremiosExatos = /^premiosOponenteExatamente(\d+)$/.exec(condicaoUso || '');
  if (mPremiosExatos &&
      state.jogadores[1 - i].premios.length !== Number(mPremiosExatos[1])) {
    return fail('condicaoUso');
  }
  if (condicaoUso === 'segundoPrimeiroTurno' &&
      !(state.primeiroJogador !== i && isOwnFirstTurn(state, i))) {
    return fail('condicaoUso');
  }
  const mMarcadorJogo = /^marcadorEmJogo:(.+)$/.exec(condicaoUso || '');
  if (mMarcadorJogo && !algumMarcadorEmJogo(state, i, mMarcadorJogo[1])) {
    return fail('condicaoUso');
  }
  const mNomesJogo = /^nomesEmJogo:(.+)$/.exec(condicaoUso || '');
  if (mNomesJogo && !mNomesJogo[1].split('|').every((nome) =>
      allPokemon(p).some((x) => cardDef(state, x.id)?.name === nome))) {
    return fail('condicaoUso');
  }
  const mKoNome = /^nomeNocauteadoUltimoTurno:(.+)$/.exec(condicaoUso || '');
  if (mKoNome && !(p.koNomesUltimoTurnoOponente || [])
      .some((nome) => nome.includes(mKoNome[1]))) return fail('condicaoUso');
  const mDescEnergia = /^descartarEnergiaBasicaTipoMao:(.+)$/.exec(condicaoUso || '');
  if (mDescEnergia && !p.mao.some((x, idx) => idx !== maoIndex &&
      BASIC_ENERGY[x] === mDescEnergia[1])) return fail('condicaoUso');
  // Custo de descarte: sem outras N cartas na mão, não pode usar
  // (Ultra Bola com menos de 2 outras cartas fica bloqueada aqui,
  // p/ jogador e IA, antes de qualquer escolha ou efeito).
  const custoDescartar = custoDescartarMaoTreinador(eff);
  if (custoDescartar && p.mao.length - 1 < custoDescartar) {
    return fail('condicaoUso');
  }
  // Tomo de Transformação: joga 2 cópias de uma vez; sem a outra
  // cópia (ou sem Básico no descarte/em jogo) não pode usar.
  const acaoTomo = (eff.treinador?.acoes || [])
    .find((a) => a.tipo === 'trocarBasicoDescarte');
  if (acaoTomo && (!p.mao.some((x, idx) => idx !== maoIndex &&
        cardDef(state, x)?.name === acaoTomo.nomeCarta) ||
      !p.descarte.some((x) => ehBasicoForaDeJogo(state, x)) ||
      !allPokemon(p).some((x) => isBasicPokemon(state, x.id)))) {
    return fail('condicaoUso');
  }
  // Naveen: "(Se você não puder comprar carta alguma desta forma,
  // você não poderá usar esta carta.)" — sem deck, não compra nada.
  if ((eff.treinador?.acoes || [])
      .some((a) => a.tipo === 'descartarQualquerComprarAte') &&
      !p.deck.length) {
    return fail('condicaoUso');
  }
  // Doce Raro/Salvatore/Strange Timepiece sem alvo válido agora:
  // não joga (v0.14.5 — antes o Doce era descartado sem evoluir).
  if (treinadorSemAlvoEvolucao(state, i, eff)) {
    return fail('condicaoUso');
  }
  // Recuperação do descarte sem nenhum alvo (descarte público):
  // não joga (v0.15.9 — Rede Grande de Arrasto sem Pokémon {W} nem
  // Energia Básica {W} no descarte, Max Rod/Night Stretcher etc.).
  if (treinadorSemAlvoDescarte(state, i, eff)) {
    return fail('condicaoUso');
  }
  // Cura sem alvo ferido/elegível (Superpoção e afins): não joga.
  if (treinadorSemAlvoCura(state, i, eff)) {
    return fail('condicaoUso');
  }
  if (eff.treinador?.requerEstadioNome &&
      cardDef(state, state.estadio)?.name !== eff.treinador.requerEstadioNome) {
    return fail('condicaoUso');
  }
  if (def.trainerType === 'Stadium' && (p.efeitosJogador || []).some((e) =>
      e.tipo === 'naoJogaEstadio' && e.expiraContagem >= state.contagemTurnos)) {
    return fail('condicaoUso');
  }
  if (def.trainerType === 'Item' && state.jogadores[1 - i].ativo &&
      temPassiva(state, state.jogadores[1 - i].ativo, 'ativoBloqueiaItemOponente')) {
    return fail('condicaoUso');
  }
  // v0.12: Genesect ACE Nullifier / Copperajah Massive Body /
  // Jellicent ex Oceanic Curse.
  if (/ace spec|as tactico|high-tech|ass-klasse|asso tattico/i
        .test(def.rarity || '') &&
      algumComPassiva(state, 1 - i, 'bloqueiaAceSpecSeFerramenta')
        .some((x) => ferramentasDe(x).length)) {
    return fail('condicaoUso');
  }
  if (def.trainerType === 'Stadium' && state.jogadores[1 - i].ativo &&
      temPassiva(state, state.jogadores[1 - i].ativo,
        'ativoBloqueiaEstadioOponente')) {
    return fail('condicaoUso');
  }
  // Regra oficial (v0.13.3): não pode jogar Estádio de mesmo nome
  // do que já está em campo, nem jogador nem IA.
  if (def.trainerType === 'Stadium' && state.estadio &&
      cardDef(state, state.estadio)?.name === def.name) {
    return fail('condicaoUso');
  }
  if ((def.trainerType === 'Item' || def.trainerType === 'Tool') &&
      state.jogadores[1 - i].ativo &&
      temPassiva(state, state.jogadores[1 - i].ativo,
        'ativoBloqueiaItemFerramentaOponente')) {
    return fail('condicaoUso');
  }
  if (def.trainerType === 'Item' && (p.efeitosJogador || []).some((e) =>
      e.tipo === 'naoJogaItem' && e.expiraContagem >= state.contagemTurnos)) {
    return fail('condicaoUso');
  }
  if ((p.efeitosJogador || []).some((e) =>
      e.tipo === 'moedaParaTreinador' &&
      e.expiraContagem >= state.contagemTurnos) && !moeda(state, i, null)) {
    // Coroa: descarta o Treinador em vez de usá-lo (moeda já no log).
    drenarMoedasAntes(state);
    p.mao.splice(maoIndex, 1);
    pushAnim(state, p, 'descarte', [id]);
    return ok();
  }
  p.cartasJogadasTurno = [...(p.cartasJogadasTurno || []), def.name];
  p.cartasJogadasTurnoIds = [...(p.cartasJogadasTurnoIds || []), id];
  if (def.trainerType === 'Tool' || eff.ferramenta || def.trainerType === 'Stadium') {
    // Sem escolha nestes ramos: moeda anterior não vaza p/ a próxima.
    drenarMoedasAntes(state);
  }
  if (def.trainerType === 'Tool' || eff.ferramenta) {
    const alvo = choices.alvo ? findPokemon(p, choices.alvo) : p.ativo;
    if (!alvo) return fail('alvoInvalido');
    // Ancient/Future Booster e Sparkling Crystal: só no marcador certo.
    if (eff.ferramenta?.marcadorPokemon &&
        !temMarcador(state, alvo, eff.ferramenta.marcadorPokemon)) {
      return fail('condicaoUso');
    }
    const equipar = () => {
      if (eff.ferramenta?.imuneCondicoes) {
        alvo.condicoes = {};
        alvo.venenoContadores = 1;
      }
    };
    if (alvo.ferramenta) {
      const podeSegunda = !alvo.ferramenta2 &&
        (cardDef(state, alvo.id)?.name || '').includes('Rotom') &&
        algumComPassiva(state, i, 'rotomDuasFerramentas').length;
      if (!podeSegunda) return fail('jaTemFerramenta');
      p.mao.splice(maoIndex, 1);
      alvo.ferramenta2 = id;
      alvo.ferramenta2Turno = state.contagemTurnos;
      equipar();
      log(state, 'logEquipou', { jogador: i });
      return ok();
    }
    p.mao.splice(maoIndex, 1);
    alvo.ferramenta = id;
    alvo.ferramentaTurno = state.contagemTurnos;
    equipar();
    log(state, 'logFerramenta', { jogador: i, carta: id, alvo: alvo.id });
    return ok();
  }
  if (def.trainerType === 'Stadium') {
    // Estádio lendário: precisa combinar as 2 metades diferentes da mão.
    const par = eff.treinador?.metadePar;
    let cartas = [id];
    if (par) {
      const idxPar = p.mao.findIndex((x, idx) => x === par && idx !== maoIndex);
      if (idxPar < 0) return fail('estadioPrecisaPar');
      cartas = [id, par];
      p.mao.splice(Math.max(maoIndex, idxPar), 1);
      p.mao.splice(Math.min(maoIndex, idxPar), 1);
    } else {
      p.mao.splice(maoIndex, 1);
    }
    const donoEstadioAnterior = state.estadioDono ?? i;
    if (state.estadio) {
      pushAnim(state, state.jogadores[donoEstadioAnterior], 'descarte', [...state.estadioCartas], null, 'estadio');
    }
    state.estadio = id;
    state.estadioDono = i;
    state.estadioCartas = cartas;
    log(state, 'logEstadio', { jogador: i, carta: id });
    verificarLimiteBanco(state,
      [donoEstadioAnterior, 1 - donoEstadioAnterior]);
    if (eff.treinador?.passiva === 'energiaImuneCondicoes') {
      for (let d = 0; d < 2; d++) {
        for (const inst of allPokemon(state.jogadores[d])) {
          if (inst.energias.length) {
            inst.condicoes = {};
            inst.venenoContadores = 1;
          }
        }
      }
    }
    return ok();
  }
  // Item/Apoiador com ações (com snapshot: escolha faltando desfaz tudo).
  return comEscolhas(state, () => {
    const ctx = { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0,
      choices, cartaId: id,
      deApoiador: def.trainerType === 'Supporter',
      deItem: def.trainerType === 'Item' };
    const maoAntes = p.mao.length;
    p.mao.splice(maoIndex, 1);
    if (mDescEnergia) {
      const idx = p.mao.findIndex((x) => BASIC_ENERGY[x] === mDescEnergia[1]);
      if (idx >= 0) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
    }
    // Custo primeiro: descartar exatamente N OUTRAS cartas (a carta
    // jogada já saiu da mão) e só depois rodar o efeito. Caixa
    // Secreta paga dentro da própria ação, também antes da busca.
    const custoCondicao = condicaoUso === 'descartarOutraCarta' ? 1
      : Number(/^descartarOutras(\d+)$/.exec(condicaoUso || '')?.[1] || 0);
    if (custoCondicao) {
      const candidatos = p.mao.map((x, idx) => idx);
      const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
        candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
        { max: custoCondicao, min: custoCondicao,
          acao: 'descartar' },
        () => escolherDescarteAuto(state, p, candidatos, custoCondicao));
      const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
        .filter((idx) => candidatos.includes(idx))
        .sort((a, b) => b - a).slice(0, custoCondicao);
      if (indices.length < custoCondicao) return fail('condicaoUso');
      for (const idx of indices) {
        pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
      }
    }
    if (def.trainerType === 'Supporter') p.apoiadorUsado = true;
    log(state, 'logTreinador', { jogador: i, carta: id });
    let r;
    const holderApoiador = def.trainerType === 'Supporter' &&
      state.jogadores[1 - i].ativo &&
      temPassiva(state, state.jogadores[1 - i].ativo,
        'ativoPrevineEfeitosApoiadorTodos');
    if (holderApoiador) state._previneApoiadorPara = 1 - i;
    try {
      r = runActions(state, i, p.ativo, eff.treinador.acoes, choices, ctx);
    } finally {
      delete state._previneApoiadorPara;
    }
    if (!r.ok) return r;
    // Tate & Liza: se comprou e há Estádio lendário, volta p/ a mão.
    const volta = eff.treinador.voltaParaMaoSeEstadioLendario &&
      condicaoVerdadeira(state, i, null, 'estadioLendario') &&
      p.mao.length > maoAntes - 1;
    if (volta) pushAnim(state, p, 'mao', [id], null, 'mao');
    else if (eff.treinador.voltaParaDeckSeEstadioNome &&
        cardDef(state, state.estadio)?.name ===
          eff.treinador.voltaParaDeckSeEstadioNome &&
        p.mao.length > maoAntes - 1) {
      pushAnim(state, p, 'deck', [id], 'voltarDeck', 'mao');
      shuffle(state, p.deck);
    } else pushAnim(state, p, 'descarte', [id]);
    const fim = afterAction(state, i, ctx);
    if (eff.treinador.terminaTurno && state.fase !== 'fim' && !state.pendente) {
      return finishTurn(state, i);
    }
    if (eff.treinador.terminaTurno) state.aguardandoFimTurno = true;
    return fim;
  });
}

// Estádio ativável (Fossil Quarry): 1x por turno de cada jogador.
export function stadiumUsable(state, i) {
  const effEst = state.estadio && effectDef(state, state.estadio)?.treinador;
  if (effEst?.ativavelCondicaoApoiadorNome &&
      !(state.jogadores[i].cartasJogadasTurno || [])
        .some((nome) => nome.includes(effEst.ativavelCondicaoApoiadorNome))) {
    return false;
  }
  if (effEst?.ativavelCondicaoJogouApoiador &&
      !state.jogadores[i].apoiadorUsado) return false;
  if (!state.estadio || state.jogadorAtual !== i || state.pendente) return false;
  const eff = effectDef(state, state.estadio)?.treinador;
  if (!eff?.ativavel ||
      state.jogadores[i].estadioUsadoContagem === state.contagemTurnos) {
    return false;
  }
  // Custo de descarte do Estádio ativável: sem poder pagar, não ativa
  // (e não consome o uso do turno). Torre Prisma: descartar 2 da mão;
  // Jardim Misterioso: descartar 1 Energia da mão.
  const p = state.jogadores[i];
  // Estádio ativável só de cura sem ninguém ferido: não ativa
  // (Centro Comunitário, Celebratory Fanfare).
  if (efeitoSemAlvoCura(state, i, eff.acoes || [], p.ativo)) {
    return false;
  }
  for (const acao of eff.acoes || []) {
    if (acao.tipo === 'descartarMaoNComprar' &&
        p.mao.length < acao.descartar) return false;
    if (acao.tipo === 'descartarEnergiaMaoComprarAteTipo' &&
        !p.mao.some((id) => cardDef(state, id)?.category === 'Energy')) {
      return false;
    }
    // Grand Tree sem Básico que possa evoluir do deck: não ativa
    // (não consome o uso do turno à toa, v0.14.5).
    if (acao.tipo === 'evoluirEstadioDoisPassos' &&
        (isOwnFirstTurn(state, i) ||
          !allPokemon(p).some((x) => isBasicPokemon(state, x.id) &&
            x.entrouTurno !== state.turno &&
            p.deck.some((id) => cardDef(state, id)?.evolveFrom ===
              cardDef(state, x.id)?.name)))) {
      return false;
    }
  }
  return true;
}
export function useStadium(state, i, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  if (!stadiumUsable(state, i)) return fail('estadioIndisponivel');
  const eff = effectDef(state, state.estadio).treinador;
  return comEscolhas(state, () => {
    state.jogadores[i].estadioUsadoContagem = state.contagemTurnos;
    log(state, 'logUsouEstadio', { jogador: i, carta: state.estadio });
    const ctx = { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0,
      choices, cartaId: state.estadio, deEstadio: true };
    const r = runActions(state, i, state.jogadores[i].ativo, eff.acoes, choices, ctx);
    if (!r.ok) return r;
    const fim = afterAction(state, i, ctx);
    if ((eff.terminaTurno || state.aguardandoFimTurno) &&
        state.fase !== 'fim' && !state.pendente) {
      state.aguardandoFimTurno = false;
      return finishTurn(state, i);
    }
    return fim;
  });
}

// Descartar fóssil do jogo a qualquer momento do seu turno.
export function discardFossil(state, i, uid) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const inst = findPokemon(p, uid);
  if (!inst || !isFossil(state, inst.id)) return fail('alvoInvalido');
  pushAnim(state, p, 'descarte', [...inst.pilha, inst.id, ...inst.energias.map((e) => e.id)], null, 'campo', inst.uid);
  if (inst.ferramenta) pushAnim(state, p, 'descarte', [inst.ferramenta], null, 'campo', inst.uid);
  if (p.ativo === inst) p.ativo = null;
  p.banco = p.banco.filter((b) => b !== inst);
  log(state, 'logDescartouFossil', { jogador: i, carta: inst.id });
  return afterAction(state, i, {});
}

// ---------- Habilidades ----------
export function abilityUsable(state, i, inst, habIndex) {
  if (!inst || state.fase !== 'jogando' || state.jogadorAtual !== i || state.pendente) {
    return false;
  }
  const hab = habilidadesDef(state, inst.id)[habIndex];
  if (!hab || hab.tipo !== 'ativada') return false;
  if (habilidadesSuprimidas(state, inst)) return false;
  // Damp: habilidade que exige o próprio nocaute não pode ser usada.
  if (dampEmJogo(state) &&
      (hab.acoes || []).some((a) => a.nocauteiaSi)) return false;
  if (!hab.semLimite && inst.habilidadeUsadaContagem === state.contagemTurnos) return false;
  const p = state.jogadores[i];
  if (hab.custoDescartarMao && p.mao.length < hab.custoDescartarMao) return false;
  if (hab.custoDescartarEnergiaBasicaTipo &&
      !p.mao.some((id) => BASIC_ENERGY[id] === hab.custoDescartarEnergiaBasicaTipo)) {
    return false;
  }
  if (hab.custoDescartarEnergiaBasicaTipoSi &&
      !inst.energias.some((e) => BASIC_ENERGY[e.id] ===
        hab.custoDescartarEnergiaBasicaTipoSi)) return false;
  if (hab.custoCartaFundoDeck && !p.mao.length) return false;
  if (hab.custoDescartarCartaNome &&
      !p.mao.some((id) => cardDef(state, id)?.name === hab.custoDescartarCartaNome)) {
    return false;
  }
  if (hab.condicao === 'ativo' && p.ativo !== inst) return false;
  if (hab.condicao === 'maoVazia' && p.mao.length) return false;
  if (hab.condicao === 'bancoOponente' && !state.jogadores[1 - i].banco.length) return false;
  if (hab.condicao === 'naoPrimeiroTurno' && isOwnFirstTurn(state, i)) return false;
  if (hab.condicao === 'primeiroTurnoProprio' && !isOwnFirstTurn(state, i)) return false;
  if (hab.condicaoAtivoHabilidadeNome &&
      !(p.ativo && (cardDef(state, p.ativo.id)?.abilities || [])
        .some((a) => a.name === hab.condicaoAtivoHabilidadeNome))) return false;
  if (hab.condicaoMegaTipo && !allPokemon(p).some((x) =>
      isMegaEx(state, x.id) && tiposDe(state, x).includes(hab.condicaoMegaTipo))) {
    return false;
  }
  if (hab.condicaoSiEnergiaTipo &&
      !inst.energias.some((e) => e.tipo === hab.condicaoSiEnergiaTipo)) return false;
  if (hab.condicaoHpRestanteMax &&
      remainingHp(state, inst) > hab.condicaoHpRestanteMax) return false;
  if (hab.condicaoNomesEmJogo && !hab.condicaoNomesEmJogo.every((nome) =>
      allPokemon(p).some((x) => cardDef(state, x.id)?.name === nome))) {
    return false;
  }
  if (hab.condicaoJogouCartaTurno &&
      !(p.cartasJogadasTurno || []).includes(hab.condicaoJogouCartaTurno)) {
    return false;
  }
  if (hab.condicaoKoUltimoTurno && !p.koNoUltimoTurnoOponente) return false;
  if (hab.condicaoPremiosOponenteAte != null &&
      state.jogadores[1 - i].premios.length >
        hab.condicaoPremiosOponenteAte) return false;
  if (hab.condicaoSiEnergiaQualquer && !inst.energias.length) return false;
  if (hab.umaVezNome &&
      state.habilidadeNomeUsadaContagem?.[hab.umaVezNome] ===
        state.contagemTurnos) return false;
  if (hab.umaVezJogoNome &&
      state.habilidadeJogoUsada?.[hab.umaVezJogoNome]) return false;
  if (hab.condicaoNomeEmJogo && !allPokemon(p).some((x) =>
      cardDef(state, x.id)?.name === hab.condicaoNomeEmJogo)) return false;
  if (hab.condicao === 'banco' && !p.banco.includes(inst)) return false;
  if (hab.condicao === 'bancoEMegaEx' &&
      !(p.banco.includes(inst) && allPokemon(p).some((x) => isMegaEx(state, x.id)))) {
    return false;
  }
  // Habilidade só de cura sem alvo ferido/elegível: não ativa.
  if (efeitoSemAlvoCura(state, i, hab.acoes || [], inst)) return false;
  return true;
}
export function useAbility(state, i, uid, habIndex, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const inst = findPokemon(state.jogadores[i], uid);
  if (!abilityUsable(state, i, inst, habIndex)) return fail('habilidadeIndisponivel');
  return usarHabilidadeInterna(state, i, inst, habIndex, choices);
}
function usarHabilidadeInterna(state, i, inst, habIndex, choices) {
  const hab = habilidadesDef(state, inst.id)[habIndex];
  return comEscolhas(state, () => {
    const ctx = { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0, atacante: inst, choices };
    const p = state.jogadores[i];
    if (hab.custoDescartarEnergiaBasicaTipoSi) {
      const k = inst.energias.findIndex((e) =>
        BASIC_ENERGY[e.id] === hab.custoDescartarEnergiaBasicaTipoSi);
      if (k < 0) return fail('habilidadeIndisponivel');
      descartarEnergiaDe(state, i, inst, k, ctx);
    }
    if (hab.custoDescartarEnergiaBasicaTipo) {
      const idx = p.mao.findIndex((id) =>
        BASIC_ENERGY[id] === hab.custoDescartarEnergiaBasicaTipo);
      if (idx < 0) return fail('habilidadeIndisponivel');
      pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
    }
    if (hab.custoCartaFundoDeck) {
      const candidatos = p.mao.map((id, idx) => idx);
      const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
        candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
        { max: 1, min: 1, acao: 'fundoDeck' },
        () => [candidatos[0]]);
      const idx = Array.isArray(sel) ? sel[0] : sel;
      if (!candidatos.includes(idx)) return fail('habilidadeIndisponivel');
      pushAnim(state, p, 'deck', [p.mao.splice(idx, 1)[0]], 'voltarDeck', 'mao');
    }
    if (hab.custoDescartarCartaNome) {
      const idx = p.mao.findIndex((id) =>
        cardDef(state, id)?.name === hab.custoDescartarCartaNome);
      if (idx < 0) return fail('habilidadeIndisponivel');
      pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
    }
    if (hab.custoDescartarMao) {
      const candidatos = p.mao.map((id, idx) => idx);
      const sel = pedirEscolha(state, i, choices, ctx, 'cartasMao',
        candidatos.map((idx) => ({ indice: idx, carta: p.mao[idx] })),
        { max: hab.custoDescartarMao, min: hab.custoDescartarMao,
          acao: 'descartar' },
        () => escolherDescarteAuto(state, p, candidatos, hab.custoDescartarMao));
      const indices = [...new Set(Array.isArray(sel) ? sel : [sel])]
        .filter((idx) => candidatos.includes(idx))
        .sort((a, b) => b - a).slice(0, hab.custoDescartarMao);
      if (indices.length < hab.custoDescartarMao) return fail('habilidadeIndisponivel');
      for (const idx of indices) pushAnim(state, p, 'descarte', [p.mao.splice(idx, 1)[0]]);
    }
    inst.habilidadeUsadaContagem = state.contagemTurnos;
    if (hab.umaVezNome) {
      state.habilidadeNomeUsadaContagem =
        state.habilidadeNomeUsadaContagem || {};
      state.habilidadeNomeUsadaContagem[hab.umaVezNome] =
        state.contagemTurnos;
    }
    if (hab.umaVezJogoNome) {
      state.habilidadeJogoUsada = state.habilidadeJogoUsada || {};
      state.habilidadeJogoUsada[hab.umaVezJogoNome] = true;
    }
    ctx.deHabilidade = true;
    log(state, 'logHabilidade', { jogador: i, carta: inst.id, habilidade: habIndex });
    const r = runActions(state, i, inst, hab.acoes || [], choices, ctx);
    if (!r.ok) return r;
    const fimHab = afterAction(state, i, ctx);
    if (hab.terminaTurno && state.fase !== 'fim' && !state.pendente) {
      return finishTurn(state, i);
    }
    if (hab.terminaTurno) state.aguardandoFimTurno = true;
    return fimHab;
  });
}
// Habilidade na mão (Talonflame ex Excited Dive).
export function useAbilityFromHand(state, i, maoIndex, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const id = p.mao[maoIndex];
  const hab = habilidadesDef(state, id).find((h) => h.tipo === 'naMao');
  if (!hab) return fail('habilidadeIndisponivel');
  if (hab.condicao === 'oponenteEstagio2EmJogo' &&
      !allPokemon(state.jogadores[1 - i]).some((x) =>
        estagioDe(state, x.id) === 'Stage2')) {
    return fail('habilidadeIndisponivel');
  }
  if (hab.condicao === 'megaExIncolorEmJogo' &&
      !allPokemon(p).some((x) => isMegaEx(state, x.id) &&
        tiposDe(state, x).includes('Colorless'))) {
    return fail('habilidadeIndisponivel');
  }
  if (p.banco.length >= limiteBanco(state, i)) return fail('bancoCheio');
  p.mao.splice(maoIndex, 1);
  const inst = makePokemon(state, id);
  inst.habilidadeUsadaContagem = state.contagemTurnos;
  p.banco.push(inst);
  log(state, 'logHabilidade', { jogador: i, carta: id, habilidade: 0 });
  log(state, 'logBaixou', { jogador: i, carta: id });
  return ok();
}

export function retreat(state, i, bancoUid, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  if (!p.ativo || p.recuoUsado) return fail('recuoInvalido');
  if (p.ativo.condicoes.adormecido || p.ativo.condicoes.paralisado) return fail('recuoInvalido');
  if (p.ativo.naoPodeRecuarAte >= state.contagemTurnos) return fail('recuoBloqueado');
  if (p.ativo.condicoes.envenenado && (p.efeitosJogador || []).some((e) =>
      e.tipo === 'envenenadosNaoRecuam' &&
      e.expiraContagem >= state.contagemTurnos)) return fail('recuoBloqueado');
  const custo = retreatCost(state, p.ativo);
  if (!Number.isFinite(custo) || p.ativo.energias.length < custo) {
    return fail('semEnergiaRecuo');
  }
  if (!p.banco.some((b) => b.uid === bancoUid)) return fail('alvoInvalido');
  return comEscolhas(state, () => {
    const ctx = { danoBase: 0, danoExtra: 0, ataqueIndex: -1,
      escolhaIdx: 0, choices };
    // Moeda do recuo (passiva do oponente) pelo moeda() central
    // (v0.16.1): cara também gira/registra, e o checkpoint segura
    // o resultado do recuo até a moeda revelar. Coroa consome o
    // recuo (manter: a falha não é desfeita pelo snapshot).
    if (algumComPassiva(state, 1 - i, 'recuoMoedaOponente').length &&
        !moeda(state, i, ctx)) {
      p.recuoUsado = true;
      return { ...fail('recuoMoeda'), manter: true };
    }
    // Quais Energias pagam o custo é escolha de quem recua
    // (auditoria 1.7); idênticas não perguntam.
    const indices = escolherEnergiasAnexadas(state, i, choices, ctx,
      p.ativo, custo, { modo: 'recuo',
        textoChave: 'escolhaEnergiaRecuo' });
    for (const idxE of indices.sort((a, b) => b - a)) {
      pushAnim(state, p, 'descarte',
        [p.ativo.energias.splice(idxE, 1)[0].id],
        null, 'campo', p.ativo.uid);
    }
    p.ativo.condicoes = {};
    p.ativo.venenoContadores = 1;
    const idx = p.banco.findIndex((b) => b.uid === bancoUid);
    const [novo] = p.banco.splice(idx, 1);
    p.banco.push(p.ativo);
    p.ativo = novo;
    p.recuoUsado = true;
    log(state, 'logRecuou', { jogador: i, carta: novo.id });
    gatilhoAoMoverBanco(state, i, p.banco[p.banco.length - 1]);
    gatilhoAoMoverAtivo(state, i, novo);
    return ok();
  });
}

function parseDamage(damage) {
  if (typeof damage === 'number') return damage;
  const m = String(damage ?? '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
export function prizeValue(state, inst) {
  if (isMegaEx(state, inst.id)) return 3;
  if (isEx(state, inst.id)) return 2;
  return 1;
}
// Restrições de ataque além de custo/condição (Golurk, Giratina, etc.).
export function attackBlockReason(state, i, inst, ataqueIndex) {
  const atk = ataqueDef(state, inst, ataqueIndex);
  if (!atk) return 'ataqueInvalido';
  const acoes = acoesAtaque(state, inst, ataqueIndex) || [];
  if (temPassiva(state, inst, 'naoAtacaSem10Cartas') &&
      state.jogadores[i].mao.length < 10) return 'maoInsuficiente';
  const semNome = habilidadesDef(state, inst.id)
    .find((h) => /^naoAtacaSemNomeEmJogo:/.test(h?.passiva || ''));
  if (semNome && !habilidadesSuprimidas(state, inst)) {
    const partes = semNome.passiva.split(':');
    const minimo = Number(partes.pop());
    const nome = partes.slice(1).join(':');
    const qtd = allPokemon(state.jogadores[i]).filter((x) =>
      (cardDef(state, x.id)?.name || '').includes(nome)).length;
    if (qtd < minimo) return 'ataqueBloqueado';
  }
  if (acoes.some((a) => a.tipo === 'restricaoSegundoPrimeiroTurno') &&
      state.primeiroJogador !== i && isOwnFirstTurn(state, i)) {
    return 'ataqueBloqueado';
  }
  if ((state.jogadores[i].efeitosJogador || []).some((e) =>
      e.tipo === 'naoAtaca' && e.expiraContagem >= state.contagemTurnos)) {
    return 'ataqueBloqueado';
  }
  if (temPassiva(state, inst, 'naoAtacaSemExVOponente') &&
      !allPokemon(state.jogadores[1 - i]).some((x) => isEx(state, x.id) ||
        /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, x.id)?.name || ''))) {
    return 'ataqueBloqueado';
  }
  if ((state.jogadores[i].efeitosJogador || []).some((e) =>
      e.tipo === 'energiaMaximaNaoAtaca' &&
      e.expiraContagem >= state.contagemTurnos &&
      inst.energias.length <= e.n)) return 'ataqueBloqueado';
  if (inst.naoPodeAtacarAte >= state.contagemTurnos) return 'ataqueBloqueado';
  if (inst.naoPodeUsarAteSairAtivo && atk.name === inst.naoPodeUsarAteSairAtivo) {
    return 'ataqueBloqueado';
  }
  // Bloqueio de um ataque nomeado (v0.11.3): com nome guardado, só
  // o ataque daquele nome trava (evoluir troca o nome e libera);
  // sem nome (estado antigo), vale o índice.
  if (inst.naoPodeUsar &&
      state.contagemTurnos <= inst.naoPodeUsar.ateContagem &&
      (inst.naoPodeUsar.nome
        ? atk.name === inst.naoPodeUsar.nome
        : inst.naoPodeUsar.ataque === ataqueIndex)) return 'ataqueBloqueado';
  const restricaoUsou = acoes.find((a) =>
    a.tipo === 'restricaoUsouAtaqueUltimoTurno');
  if (restricaoUsou && !(state.ultimoAtaque?.jogador === i &&
      state.ultimoAtaque?.nome === restricaoUsou.nome &&
      state.ultimoAtaque?.uid === inst.uid &&
      state.ultimoAtaque?.contagem === state.contagemTurnos - 2)) {
    return 'ataqueBloqueado';
  }
  // Chaos Crawler: se 1 dos seus usou no turno anterior, não pode usar.
  if (acoes.some((a) => a.tipo === 'restricaoUltimoTurno') &&
      state.ultimoAtaque?.jogador === i &&
      state.ultimoAtaque?.nome === atk.name &&
      state.ultimoAtaque?.contagem === state.contagemTurnos - 2) {
    return 'ataqueBloqueado';
  }
  return null;
}
// Dano estimado (sem moedas) p/ IA decidir: base + condicionais/contagem.
export function estimarDanoAtaque(state, i, inst, ataqueIndex) {
  const atk = ataqueDef(state, inst, ataqueIndex);
  if (!atk) return 0;
  const parcial = attackPartialInfo(state, inst, ataqueIndex);
  if (parcial) return parcial.danoBase;
  let dano = parseDamage(atk.damage);
  for (const acao of acoesAtaque(state, inst, ataqueIndex) || []) {
    if (acao.tipo === 'danoExtraSe' &&
        condicaoVerdadeira(state, i, inst, acao.condicao)) dano += acao.n;
    if (acao.tipo === 'danoExtraPor') {
      dano += contagemDano(state, i, inst, acao.fonte) * acao.n -
        (acao.subtraiBase ? parseDamage(atk.damage) : 0);
    }
    if (acao.tipo === 'danoPorContador') {
      dano += Math.floor(inst.dano / 10) * acao.n -
        (acao.subtraiBase ? parseDamage(atk.damage) : 0);
    }
    if (acao.tipo === 'moedasAteCoroa') dano += acao.n; // média: 1 cara
    if (acao.tipo === 'moedaDanoExtra') dano += acao.n / 2;
    if (acao.tipo === 'moedasDanoExtra') {
      dano += acao.ambasCaras ? acao.n / 4 : acao.moedas * acao.n / 2;
    }
    if (acao.tipo === 'danoUmOponente') dano = Math.max(dano, acao.n);
  }
  return dano;
}

// Prévia de dano do ataque (v0.11.6): simula o ataque de verdade num
// clone do estado — Fraqueza, Resistência, prevenção, redução, dano
// variável por Energia/contadores e dano no Banco saem do próprio
// motor, sem conta paralela que possa divergir. Moeda e sorteio
// viram faixa (mín–máx): cenários com moeda forçada cara/coroa e,
// quando o efeito sorteia/revela, sementes variadas. Ataque que
// escolhe o alvo é simulado com cada Pokémon do Banco como alvo,
// p/ mostrar quanto cada um pode receber. Ataque que copia outro
// ataque depende da escolha futura: sem número inventado.
// Retorna { ativo:{min,max}, banco:[{uid,carta,min,max}], variavel }
// ou { dependeEscolha:true, ativo:null, banco:[] } ou null.
export function preverDanoAtaque(state, i, ataqueIndex) {
  const atacante = state.jogadores[i]?.ativo;
  const opp = state.jogadores[1 - i];
  if (!atacante || !opp?.ativo) return null;
  const atk = ataqueDef(state, atacante, ataqueIndex);
  if (!atk) return null;
  const acoes = acoesAtaque(state, atacante, ataqueIndex) || [];
  if (acoes.some((a) => /copiarAtaque/.test(a.tipo || ''))) {
    return { dependeEscolha: true, ativo: null, banco: [], variavel: true };
  }
  const bancoOriginal = opp.banco.map((b) => ({ uid: b.uid, carta: b.id }));
  const sorteia = /moeda|revelar|embaralhar|aleatori|topo|fundo/i
    .test(acoes.map((a) => a.tipo || '').join(' ')) ||
    /[×x]/.test(String(atk.damage ?? ''));
  const simular = ({ forcarMoeda = null, seed = null, alvoForcado = null } = {}) => {
    const clone = {
      ...state,
      jogadores: structuredClone(state.jogadores),
      pendente: null, filaPendentes: [], log: [], eventosAnimacao: [],
      estadioCartas: structuredClone(state.estadioCartas || []),
      ultimoAtaque: structuredClone(state.ultimoAtaque),
      _moedasAntesEscolha: [], _registroDano: [], _atacanteAtual: null,
      _apresentacaoMoedas: [], _semApresentacaoMoeda: true,
    };
    // Escolhas automáticas na simulação (a prévia não pede nada).
    clone.jogadores.forEach((p) => { p.ia = true; });
    clone.jogadorAtual = i;
    clone.fase = 'jogando';
    if (seed != null) clone.rngState = (seed >>> 0) || 1;
    if (forcarMoeda) {
      clone._forcarMoeda = forcarMoeda;
      clone._forcarMoedaRestantes = 24;
    }
    if (alvoForcado) clone._alvoForcadoUid = alvoForcado;
    const uidAntes = uidSeq;
    try { attack(clone, i, ataqueIndex, {}); } catch { /* prévia nunca quebra a tela */ }
    uidSeq = uidAntes;
    return clone._registroDano;
  };
  const somar = (registros, filtro) => registros
    .filter((r) => r.dono === 1 - i && filtro(r))
    .reduce((s, r) => s + r.total, 0);
  const sementes = sorteia
    ? Array.from({ length: 12 }, (_, k) => ({
        seed: (state.rngState + (k + 1) * 2654435761) >>> 0,
      }))
    : [];
  const cenarios = [{}, { forcarMoeda: 'cara' }, { forcarMoeda: 'coroa' },
    ...sementes];
  const faixa = (valores) => ({
    min: Math.min(...valores), max: Math.max(...valores),
  });
  // Ativo: dano em quem estiver Ativo ao receber (troca de Ativo do
  // oponente no meio do efeito conta p/ o novo Ativo), mais o cenário
  // com o Ativo atual como alvo escolhido (ataque que escolhe 1).
  const ativoValores = cenarios.map((c) =>
    somar(simular(c), (r) => r.eraAtivo));
  for (const c of [{ alvoForcado: opp.ativo.uid },
    { alvoForcado: opp.ativo.uid, forcarMoeda: 'cara' },
    { alvoForcado: opp.ativo.uid, forcarMoeda: 'coroa' }]) {
    ativoValores.push(somar(simular(c), (r) => r.eraAtivo));
  }
  const ativo = faixa(ativoValores);
  // Banco: cada um como alvo forçado (potencial se for o escolhido;
  // dano em todos do Banco aparece igual). Dano no Banco não aplica
  // Fraqueza/Resistência, como no motor e nas regras.
  const banco = bancoOriginal.map(({ uid, carta }) => {
    const cenariosBanco = [{ alvoForcado: uid },
      { alvoForcado: uid, forcarMoeda: 'cara' },
      { alvoForcado: uid, forcarMoeda: 'coroa' },
      ...(sorteia ? sementes.slice(0, 4)
        .map((s) => ({ ...s, alvoForcado: uid })) : [])];
    const valores = cenariosBanco.map((c) =>
      somar(simular(c), (r) => r.uid === uid && r.noBanco));
    return { uid, carta, ...faixa(valores) };
  }).filter((b) => b.max > 0);
  return {
    ativo, banco,
    variavel: ativo.min !== ativo.max ||
      banco.some((b) => b.min !== b.max),
  };
}

export function attack(state, i, ataqueIndex, choices = {}) {
  const erro = checkTurn(state, i); if (erro) return erro;
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  const atacante = p.ativo;
  if (!atacante || !opp.ativo) return fail('semAtivo');
  const acoes = acoesAtaque(state, atacante, ataqueIndex) || [];
  const primeiroTurnoLiberado = acoes.some((a) => a.tipo === 'liberaPrimeiroTurno') ||
    temPassiva(state, atacante, 'primeiroTurnoAtaca');
  if (isFirstPlayerFirstTurn(state, i) && !primeiroTurnoLiberado) {
    return fail('semAtaquePrimeiroTurno');
  }
  if (atacante.condicoes.adormecido || atacante.condicoes.paralisado) {
    return fail('naoPodeAtacar');
  }
  const bloqueio = attackBlockReason(state, i, atacante, ataqueIndex);
  if (bloqueio) return fail(bloqueio);
  const atk = ataqueDef(state, atacante, ataqueIndex);
  if (!atk) return fail('ataqueInvalido');
  const parcial = attackPartialInfo(state, atacante, ataqueIndex);
  const custo = attackCost(state, atacante, ataqueIndex);
  if (!canPayCostInst(state, atacante, custo)) return fail('semEnergiaAtaque');

  // Skill Thief: copia ataque de Pokémon do oponente (mão vazia).
  if (acoes.some((a) => a.tipo === 'copiarAtaqueOponente')) {
    if (p.mao.length) return fail('condicaoUso');
    return comEscolhas(state, () => {
      const opcoes = [];
      for (const inst of allPokemon(opp)) {
        (cardDef(state, inst.id)?.attacks || []).forEach((a, idx) => {
          opcoes.push({ uid: inst.uid, carta: inst.id, ataque: idx, nome: a.name });
        });
      }
      if (!opcoes.length) return finishTurn(state, i);
      const sel = pedirEscolha(state, i, choices, { escolhaIdx: 0 },
        'copiarAtaque', opcoes,
        { max: 1, min: 1, textoChave: 'escolhaCopiarAtaque' }, () => [opcoes[0].uid + ':' + opcoes[0].ataque]);
      const valor = Array.isArray(sel) ? sel[0] : sel;
      const [uid, idxStr] = String(valor).split(':');
      const fonte = findPokemon(opp, uid);
      const idx = Number(idxStr);
      if (!fonte || !cardDef(state, fonte.id)?.attacks?.[idx]) return fail('alvoInvalido');
      log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
      log(state, 'logCopiouAtaque', { jogador: i, carta: fonte.id, ataque: idx });
      return executarAtaque(state, i, atacante, fonte, idx, choices, true);
    });
  }
  if (acoes.some((a) => a.tipo === 'copiarAtaqueTopoDeckSiSemCaixa')) {
    return comEscolhas(state, () => {
      log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
      if (!p.deck.length) return finishTurn(state, i);
      const topoId = p.deck.shift();
      pushAnim(state, p, 'descarte', [topoId], null, 'deck');
      const defTopo = cardDef(state, topoId);
      if (!defTopo || !ehPokemonForaDeJogo(state, topoId) ||
          hasRuleBox(state, topoId) || !(defTopo.attacks || []).length) {
        return finishTurn(state, i);
      }
      const opcoes = defTopo.attacks.map((a, idx) => ({
        uid: topoId, carta: topoId, ataque: idx, nome: a.name,
      }));
      const sel = pedirEscolha(state, i, choices, { escolhaIdx: 0 },
        'copiarAtaque', opcoes,
        { max: 1, min: 1, textoChave: 'escolhaCopiarAtaque' },
        () => [opcoes[0].uid + ':' + opcoes[0].ataque]);
      const valor = Array.isArray(sel) ? sel[0] : sel;
      const idx = Number(String(valor).split(':').pop());
      if (!defTopo.attacks[idx]) return fail('alvoInvalido');
      log(state, 'logCopiouAtaque', { jogador: i, carta: topoId, ataque: idx });
      return executarAtaque(state, i, atacante,
        { id: topoId, energias: [], efeitos: [] }, idx, choices, true);
    });
  }
  const copiarAtivo = acoes.find((a) =>
    a.tipo === 'copiarAtaqueAtivoOponente');
  if (copiarAtivo) {
    return comEscolhas(state, () => {
      log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
      if (!opp.ativo) return finishTurn(state, i);
      // Gemstone Mimicry: só copia de Ativo com o marcador (Tera).
      if (copiarAtivo.marcadorAtivoOponente &&
          !temMarcador(state, opp.ativo,
            copiarAtivo.marcadorAtivoOponente)) {
        log(state, 'logAtaqueSemEfeito', { jogador: i, carta: atacante.id });
        return finishTurn(state, i);
      }
      const fonte = opp.ativo;
      const opcoes = (cardDef(state, fonte.id)?.attacks || [])
        .map((a, idx) => ({ uid: fonte.uid, carta: fonte.id, ataque: idx, nome: a.name }));
      if (!opcoes.length) return finishTurn(state, i);
      const sel = pedirEscolha(state, i, choices, { escolhaIdx: 0 },
        'copiarAtaque', opcoes,
        { max: 1, min: 1, textoChave: 'escolhaCopiarAtaque' },
        () => [opcoes[0].uid + ':' + opcoes[0].ataque]);
      const valor = Array.isArray(sel) ? sel[0] : sel;
      const idx = Number(String(valor).split(':').pop());
      if (!cardDef(state, fonte.id)?.attacks?.[idx]) return fail('alvoInvalido');
      log(state, 'logCopiouAtaque', { jogador: i, carta: fonte.id, ataque: idx });
      return executarAtaque(state, i, atacante, fonte, idx, choices, true);
    });
  }
  const copiarBanco = acoes.find((a) => a.tipo === 'copiarAtaqueBancoNome');
  const copiarTopo = acoes.find((a) => a.tipo === 'copiarAtaqueTopoDeckOponente');
  const copiarMoeda = acoes.find((a) => a.tipo === 'moedaCopiarAtaqueAtivoOponente');
  if (copiarBanco || copiarTopo || copiarMoeda) {
    return comEscolhas(state, () => {
      const ctxMoeda = { escolhaIdx: 0, moedas: 0, resultadosMoeda: [] };
      if (copiarMoeda && !moeda(state, i, ctxMoeda)) {
        log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
        return finishTurn(state, i);
      }
      const opcoes = [];
      if (copiarBanco) {
        for (const inst of p.banco.filter((b) =>
            (cardDef(state, b.id)?.name || '').includes(copiarBanco.nome))) {
          (cardDef(state, inst.id)?.attacks || []).forEach((a, idx) => {
            opcoes.push({ uid: inst.uid, carta: inst.id, ataque: idx, nome: a.name });
          });
        }
      } else if (copiarTopo) {
        const topo = opp.deck.slice(0, copiarTopo.n);
        // Revela o topo inteiro antes de embaralhar de volta —
        // mesmo sem Pokémon p/ copiar, os dois veem as cartas.
        revelarCartas(state, i, 1 - i, topo,
          { cartaId: atacante.id },
          { zona: 'topoDeck', tituloChave: 'revelarTopoDeckTitulo' });
        topo.forEach((id) => {
          (cardDef(state, id)?.attacks || []).forEach((a, idx) => {
            opcoes.push({ uid: id, carta: id, ataque: idx, nome: a.name });
          });
        });
        shuffle(state, opp.deck);
      } else if (opp.ativo) {
        (cardDef(state, opp.ativo.id)?.attacks || []).forEach((a, idx) => {
          opcoes.push({ uid: opp.ativo.uid, carta: opp.ativo.id, ataque: idx, nome: a.name });
        });
      }
      if (!opcoes.length) {
        log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
        return finishTurn(state, i);
      }
      const sel = pedirEscolha(state, i, choices, { escolhaIdx: 0 },
        'copiarAtaque', opcoes,
        { max: 1, min: 1, textoChave: 'escolhaCopiarAtaque' },
        () => [opcoes[0].uid + ':' + opcoes[0].ataque]);
      const valor = Array.isArray(sel) ? sel[0] : sel;
      const sep = String(valor).lastIndexOf(':');
      const uid = String(valor).slice(0, sep);
      const idx = Number(String(valor).slice(sep + 1));
      const fonte = copiarTopo ? { id: uid, energias: [], efeitos: [] }
        : (findPokemon(p, uid) || findPokemon(opp, uid));
      if (!fonte || !cardDef(state, fonte.id)?.attacks?.[idx]) {
        return fail('alvoInvalido');
      }
      log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
      // Topo do deck do oponente: o Registro não nomeia a carta de
      // onde o ataque foi copiado (quem viu, viu no pop-up).
      if (copiarTopo) log(state, 'logCopiouAtaqueTopo', { jogador: i });
      else log(state, 'logCopiouAtaque', { jogador: i, carta: fonte.id, ataque: idx });
      return executarAtaque(state, i, atacante, fonte, idx, choices, true);
    });
  }
  if (choices.reflip === 'revirar' && choices.avancarMoedas) {
    for (let k = 0; k < choices.avancarMoedas; k++) rng(state);
  }
  return executarAtaque(state, i, atacante, atacante, ataqueIndex,
    choices, false, parcial);
}

// Executa o ataque (fonte pode ser outro Pokémon, no Skill Thief).
function executarAtaque(state, i, atacante, fonte, ataqueIndex, choices, copiado, parcialArg) {
  state._profundidadeEscolha = (state._profundidadeEscolha || 0) + 1;
  try {
    return executarAtaqueInterna(state, i, atacante, fonte, ataqueIndex,
      choices, copiado, parcialArg);
  } finally {
    state._profundidadeEscolha--;
    if (!state._profundidadeEscolha) {
      drenarMoedasAntes(state);
      drenarRevelarAntes(state);
    }
  }
}
function executarAtaqueInterna(state, i, atacante, fonte, ataqueIndex, choices, copiado, parcialArg) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  const atk = ataqueDef(state, fonte, ataqueIndex);
  const parcial = copiado ? attackPartialInfo(state, fonte, ataqueIndex) : parcialArg;
  const acoes = (acoesAtaque(state, fonte, ataqueIndex) || [])
    .filter((a) => !['liberaPrimeiroTurno', 'restricaoUltimoTurno',
      'restricaoSegundoPrimeiroTurno', 'copiarAtaqueOponente',
      'copiarAtaqueTopoDeckSiSemCaixa', 'copiarAtaqueAtivoOponente'].includes(a.tipo));
  const snap = snapshot(state);
  const efDanoBase = (atacante.efeitos || []).find((e) =>
    e.tipo === 'danoBaseAtaqueNome' && e.nome === atk.name &&
    e.expiraContagem === state.contagemTurnos);
  const ctx = {
    danoBase: parcial ? parcial.danoBase
      : (efDanoBase ? efDanoBase.n : parseDamage(atk.damage)),
    danoExtra: 0, ataqueIndex, atacante, escolhaIdx: 0, moedas: 0, choices,
    ataqueNome: atk.name,
  };
  try {
    // Confusão: moeda antes de atacar; coroa = 30 em si e o ataque falha.
    if (atacante.condicoes.confuso) {
      const cara = moeda(state, i, ctx);
      if (!cara) {
        atacante.dano += (atacante.confusoContadores || 3) * 10;
        log(state, 'logConfusao', { jogador: i, carta: atacante.id });
        return aposAtaque(state, i, ctx);
      }
    }
    if (!copiado) log(state, 'logAtaque', { jogador: i, carta: atacante.id, ataque: ataqueIndex });
    if (parcial) log(state, 'logAtaqueParcial', { jogador: i, carta: atacante.id });
    state._atacanteAtual = atacante;
    // Restrições que fazem o ataque não fazer nada.
    for (const acao of acoes) {
      if (acao.tipo === 'semEfeitoSe' &&
          condicaoVerdadeira(state, i, atacante, acao.condicao)) {
        ctx.semDanoPrincipal = true;
        log(state, 'logAtaqueSemEfeito', { jogador: i, carta: atacante.id });
        return aposAtaque(state, i, ctx);
      }
      if (acao.tipo === 'semEfeitoSemEnergia' &&
          !atacante.energias.some((e) => e.id === acao.energiaId)) {
        ctx.semDanoPrincipal = true;
        log(state, 'logAtaqueSemEfeito', { jogador: i, carta: atacante.id });
        return aposAtaque(state, i, ctx);
      }
    }
    const moedasAtacar = (atacante.efeitos || []).find((e) =>
      e.tipo === 'moedasParaAtacar' && e.expiraContagem >= state.contagemTurnos);
    if (moedasAtacar) {
      let falhou = false;
      for (let k = 0; k < moedasAtacar.moedas; k++) {
        if (!moeda(state, i, ctx)) falhou = true;
      }
      if (falhou) {
        log(state, 'logAtaqueSemEfeito', { jogador: i, carta: atacante.id });
        return aposAtaque(state, i, ctx);
      }
    }
    const defensor = opp.ativo;
    const oppAntes = allPokemon(opp).map((x) => x.uid);
    const r = runActions(state, i, atacante,
      acoes.filter((a) => !['semEfeitoSe', 'semEfeitoSemEnergia'].includes(a.tipo)),
      choices, ctx);
    if (!r.ok) { restaurar(state, snap); return r; }
    // Dano principal ao Ativo atual do oponente (pode ter trocado).
    const alvo = opp.ativo;
    let dano = Math.max(0, ctx.danoBase + ctx.danoExtra);
    if (!ctx.semDanoPrincipal && dano > 0 && alvo) {
      aplicarDano(state, {
        atacante, atacanteDono: i, defensor: alvo, defensorDono: 1 - i,
        dano, principal: true,
        ignorarEfeitos: acoes.some((a) => a.tipo === 'ignorarEfeitosDefensor') ||
          temPassiva(state, atacante, 'danoIgnoraEfeitosAtivoOponente'),
        ignorarFraqueza: acoes.some((a) =>
          ['ignorarFraqueza', 'ignorarFraquezaResistencia'].includes(a.tipo)),
        ignorarResistencia: acoes.some((a) =>
          ['ignorarResistencia', 'ignorarFraquezaResistencia'].includes(a.tipo)),
        ctx,
      });
    }
    if (ctx.curarIgualDano && ctx.danoCausadoAtivo) {
      curar(state, i, atacante, ctx.danoCausadoAtivo);
    }
    if (acoes.some((a) => a.tipo === 'previneSeNocaute') &&
        oppAntes.some((uid) => {
          const inst = findPokemon(opp, uid);
          return !inst || remainingHp(state, inst) <= 0;
        })) {
      atacante.efeitos.push({ tipo: 'previneDanoEfeitos',
        expiraContagem: state.contagemTurnos + 1 });
    }
    // Backtrack Badge: pode ignorar as moedas do ataque e jogar de novo.
    const badge = atacante.ferramenta &&
      effectDef(state, atacante.ferramenta)?.ferramenta?.revirarMoedas &&
      tiposDe(state, atacante).includes('Colorless');
    if (badge && ctx.moedas > 0 && choices.reflip === undefined) {
      if (!p.ia) {
        const moedasAntes = drenarMoedasAntes(state);
        restaurar(state, snap);
        return needChoice('revirarMoedas', i,
          [{ valor: 'revirar' }, { valor: 'manter' }],
          { max: 1, moedas: ctx.moedas,
            ...(moedasAntes.length ? { moedasAntes } : {}) });
      }
      if (ctx.resultadosMoeda.every((c) => !c)) {
        // IA: rejoga se todas foram coroa.
        restaurar(state, snap);
        for (let k = 0; k < ctx.moedas; k++) rng(state);
        return executarAtaque(state, i, p.ativo, fonte, ataqueIndex,
          { ...choices, reflip: true }, copiado, parcialArg);
      }
    }
    if (badge && choices.reflip === 'revirar') {
      // Já refez com RNG avançado pelo chamador (ver attack wrapper na UI);
      // aqui só registra.
      log(state, 'logRevirarMoedas', { jogador: i });
    }
    // Registra depois das ações: condições como a do Koraidon sv08
    // ("outro Ancient atacou no turno passado") leem o ataque anterior.
    state.ultimoAtaque = { jogador: i, nome: atk.name,
      contagem: state.contagemTurnos, uid: atacante.uid,
      cartaId: atacante.id };
    const rApos = aposAtaque(state, i, ctx);
    delete state._atacanteAtual;
    return rApos;
  } catch (e) {
    delete state._atacanteAtual;
    if (e instanceof EscolhaNecessaria) {
      restaurar(state, snap);
      return { ok: false, precisaEscolha: e.info };
    }
    throw e;
  }
}
function aposAtaque(state, i, ctx) {
  delete state._atacanteAtual;
  for (const dev of ctx.devolverParaMao || []) {
    pushAnim(state, state.jogadores[dev.jogador], 'mao', [dev.id], null, 'campo', dev.uid);
    log(state, 'logEnergiaVoltouMao', { jogador: dev.jogador, carta: dev.id });
  }
  for (const dev of ctx.devolverAnexar || []) {
    const alvo = findPokemon(state.jogadores[dev.jogador], dev.uid);
    const idx = state.jogadores[dev.jogador].descarte.indexOf(dev.id);
    if (alvo && idx >= 0) {
      state.jogadores[dev.jogador].descarte.splice(idx, 1);
      anexarEnergia(state, dev.jogador, alvo, dev.id);
      log(state, 'logAnexouEnergia', { jogador: dev.jogador, carta: alvo.id, energia: energyTypeOf(state, dev.id) });
    }
  }
  const fim = afterAction(state, i, ctx);
  if (state.pendente) { state.aguardandoFimTurno = true; return fim; }
  if (state.fase === 'fim') return fim;
  if (ctx.embaralharSiAposAtaque && ctx.atacante &&
      state.jogadores[i].ativo === ctx.atacante) {
    const origem = ctx.atacante;
    pushAnim(state, state.jogadores[i], 'deck',
      [...origem.pilha, origem.id, ...origem.energias.map((e) => e.id),
        ...ferramentasDe(origem)], 'voltarDeck', 'campo', origem.uid);
    shuffle(state, state.jogadores[i].deck);
    state.jogadores[i].ativo = null;
    const fim2 = afterAction(state, i, ctx);
    if (state.pendente) { state.aguardandoFimTurno = true; return fim2; }
    if (state.fase === 'fim') return fim2;
    return finishTurn(state, i);
  }
  const atacante = ctx.atacante;
  const festival = atacante && state.jogadores[i].ativo === atacante &&
    atacante.festivalUsadoContagem !== state.contagemTurnos &&
    habilidadesDef(state, atacante.id).some((h) =>
      /^ataqueDuasVezesSeEstadio:/.test(h?.passiva || '') &&
      cardDef(state, state.estadio)?.name ===
        h.passiva.split(':').slice(1).join(':')) &&
    !habilidadesSuprimidas(state, atacante);
  if (festival) {
    atacante.festivalUsadoContagem = state.contagemTurnos;
    log(state, 'logAtaqueExtra', { jogador: i, carta: atacante.id });
    return ok();
  }
  return finishTurn(state, i);
}

// ---------- Nocaute, prêmios, promoção, pendentes ----------
function enfileirarPendente(state, pendente) {
  if (state.pendente) state.filaPendentes.push(pendente);
  else state.pendente = pendente;
}
// Avança a fila de pendentes; sem pendente e com fim de turno
// aguardando, retoma o finishTurn pausado (Powerglass/KO).
function avancarPendente(state) {
  state.pendente = state.filaPendentes.shift() || null;
  if (!state.pendente && state.aguardandoFimTurno) {
    state.aguardandoFimTurno = false;
    return finishTurn(state, state.jogadorAtual);
  }
  return ok();
}
function marcarPowerglassFeito(state) {
  const feitos = state._powerglassFeitosContagem === state.contagemTurnos
    ? (state._powerglassFeitos || 0) : 0;
  state._powerglassFeitos = feitos + 1;
  state._powerglassFeitosContagem = state.contagemTurnos;
}
// Busca ao ser nocauteado (auditoria 1.9): humano escolhe no modal
// via pendente — nunca engolir a EscolhaNecessaria num catch.
function enfileirarBuscaAoNocaute(state, dono, carta, max) {
  const p = state.jogadores[dono];
  if (!p.deck.length) return;
  enfileirarPendente(state, { tipo: 'buscarAoNocaute', jogador: dono,
    carta, max, opcoes: p.deck.map((id, idx) => ({ indice: idx, carta: id })) });
}
// Resolve nocautes/prêmios/promoções depois de uma ação.
function afterAction(state, i, ctx = {}) {
  const knocked = [];
  state.jogadores.forEach((p, idx) => {
    for (const inst of allPokemon(p)) {
      if (remainingHp(state, inst) <= 0) knocked.push({ dono: idx, inst });
    }
  });
  for (const { dono, inst } of knocked) {
    const p = state.jogadores[dono];
    const outro = state.jogadores[1 - dono];
    const eraAtivo = p.ativo === inst;
    log(state, 'logNocaute', { jogador: dono, carta: inst.id });
    if (eraAtivo) {
      const habIdx = habilidadesDef(state, inst.id)
        .findIndex((h) => h.tipo === 'aoEvoluirOuNocaute');
      if (habIdx >= 0 && !habilidadesSuprimidas(state, inst) &&
          !dampEmJogo(state)) {
        try {
          runActions(state, dono, inst,
            habilidadesDef(state, inst.id)[habIdx].acoes, {},
            { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0 });
        } catch (e) { /* escolha humana aqui: ignora a parte opcional */ }
      }
    }
    if (dono !== i) {
      p.koNoUltimoTurnoOponente = true;
      p.koNomesUltimoTurnoOponente = [...(p.koNomesUltimoTurnoOponente || []),
        cardDef(state, inst.id)?.name || ''];
    }
    // Photon Cord: mover até 2 Energias Básicas Elétricas p/ 1 do Banco.
    let energiasRestantes = inst.energias;
    if (eraAtivo && dono !== i && ctx.atacante &&
        temPassiva(state, inst, 'cordaFoton') && p.banco.length) {
      const eletricas = inst.energias.filter((e) => BASIC_ENERGY[e.id] === 'Lightning');
      if (eletricas.length) {
        if (p.ia) {
          const alvo = [...p.banco].sort((a, b) => b.energias.length - a.energias.length)[0];
          for (const e of eletricas.slice(0, 2)) anexarEnergia(state, dono, alvo, e.id);
          energiasRestantes = inst.energias.filter((e) => !eletricas.slice(0, 2).includes(e));
          log(state, 'logMoveuEnergia', { jogador: dono, carta: alvo.id });
        } else {
          enfileirarPendente(state, {
            tipo: 'moverEnergiaKO', jogador: dono, carta: inst.id,
            destinoUnico: true,
            energias: eletricas.slice(0, 2).map((e) => e.id),
            opcoes: p.banco.map((b) => b.uid),
          });
          energiasRestantes = inst.energias.filter((e) => !eletricas.slice(0, 2).includes(e));
        }
      }
    }
    // Heavy Baton: até 3 Energias Básicas p/ o Banco como quiser
    // (auditoria 1.9). Calculado ANTES do descarte e excluído de
    // energiasRestantes por identidade — antes as mesmas Energias
    // iam p/ o descarte E p/ o Banco (duplicadas), e o filtro por
    // id ainda removia cópias além do limite.
    if (eraAtivo && dono !== i && ctx.atacante && p.banco.length) {
      for (const fid of ferramentasDe(inst)) {
        const ferr = effectDef(state, fid)?.ferramenta;
        if (!ferr?.moverEnergiaBasicaBancoAoNocauteSeRecuo ||
            cardDef(state, inst.id)?.retreat !==
              ferr.moverEnergiaBasicaBancoAoNocauteSeRecuo) continue;
        const basicas = energiasRestantes
          .filter((e) => isBasicEnergyId(e.id));
        if (!basicas.length) break;
        const maxEnergias = ferr.maxEnergias || 3;
        energiasRestantes = energiasRestantes
          .filter((e) => !basicas.includes(e));
        if (p.ia) {
          // IA: até o máximo, preferindo o tipo de quem está no Banco.
          const tiposBanco = p.banco.flatMap((b) => tiposDe(state, b));
          const escolhidas = [...basicas].sort((a, b) =>
            (tiposBanco.includes(b.tipo) ? 1 : 0) -
            (tiposBanco.includes(a.tipo) ? 1 : 0))
            .slice(0, maxEnergias);
          for (const e of basicas) {
            if (!escolhidas.includes(e)) {
              pushAnim(state, p, 'descarte', [e.id]);
            }
          }
          for (const e of escolhidas) {
            anexarEnergia(state, dono, p.banco[0], e.id);
          }
          log(state, 'logMoveuEnergia', { jogador: dono, carta: p.banco[0].id });
        } else if (new Set(basicas.map((e) =>
            identidadeEnergiaAnexada(e))).size > 1) {
          // Distintas: o dono escolhe quais (até o máximo) e a
          // ordem; depois distribui uma a uma (auditoria 1.7).
          enfileirarPendente(state, { tipo: 'moverEnergiaKOEscolha',
            jogador: dono, carta: fid, max: maxEnergias,
            energias: basicas.map((e) => e.id),
            opcoes: basicas.map((e, idx) => ({ indice: idx, carta: e.id })),
            opcoesBanco: p.banco.map((b) => b.uid) });
        } else {
          enfileirarPendente(state, { tipo: 'moverEnergiaKO',
            jogador: dono, carta: fid, destinoUnico: false,
            energias: basicas.slice(0, maxEnergias).map((e) => e.id),
            opcoes: p.banco.map((b) => b.uid) });
          const resto = basicas.slice(maxEnergias);
          if (resto.length) {
            pushAnim(state, p, 'descarte', resto.map((e) => e.id));
          }
        }
        break;
      }
    }
    if (ctx.koZonaPerdida && dono !== i) {
      const perdidas = [...inst.pilha, inst.id,
        ...energiasRestantes.map((e) => e.id), ...ferramentasDe(inst)];
      p.zonaPerdida = [...(p.zonaPerdida || []), ...perdidas];
      for (const id of perdidas) {
        log(state, 'logZonaPerdida', { jogador: dono, carta: id });
      }
      inst.ferramenta = null;
      inst.ferramenta2 = null;
    } else if (temPassiva(state, inst, 'voltaParaMaoAoNocaute')) {
      pushAnim(state, p, 'mao', [inst.id], null, 'campo', inst.uid);
      pushAnim(state, p, 'descarte', [...inst.pilha, ...energiasRestantes.map((e) => e.id)], null, 'campo', inst.uid);
    } else if (algumComPassiva(state, dono, 'energiaTipoVoltaMaoAoNocaute:Water')
        .some((x) => x !== inst || !dampEmJogo(state)) &&
        tiposDe(state, inst).includes('Water')) {
      const voltam = energiasRestantes.filter((e) => BASIC_ENERGY[e.id] === 'Water');
      const ficam = energiasRestantes.filter((e) => BASIC_ENERGY[e.id] !== 'Water');
      pushAnim(state, p, 'descarte', [...inst.pilha, inst.id, ...ficam.map((e) => e.id)], null, 'campo', inst.uid);
      if (voltam.length) pushAnim(state, p, 'mao', voltam.map((e) => e.id), null, 'campo', inst.uid);
    } else {
      pushAnim(state, p, 'descarte', [...inst.pilha, inst.id, ...energiasRestantes.map((e) => e.id)], null, 'campo', inst.uid);
    }
    if (inst.ferramenta) pushAnim(state, p, 'descarte', [inst.ferramenta], null, 'campo', inst.uid);
    if (inst.ferramenta2) pushAnim(state, p, 'descarte', [inst.ferramenta2], null, 'campo', inst.uid);
    if (eraAtivo) p.ativo = null;
    p.banco = p.banco.filter((b) => b !== inst);
    let valor = prizeValue(state, inst);
    // Legendary Summit: Pokémon Incolor nocauteado por dano de ataque
    // rende 1 Prêmio a menos.
    if (state.estadio &&
        effectDef(state, state.estadio)?.treinador?.passiva === 'premioMenosIncolor' &&
        tiposDe(state, inst).includes('Colorless')) {
      valor = Math.max(0, valor - 1);
    }
    const contraKO = habilidadesDef(state, inst.id)
      .find((h) => /^contraAoNocauteAtivo\d+$/.test(h?.passiva || ''));
    if (eraAtivo && contraKO && ctx.atacante &&
        !habilidadesSuprimidas(state, inst) && !dampEmJogo(state)) {
      ctx.atacante.dano += Number(contraKO.passiva.slice(20)) * 10;
    }
    for (const fid of ferramentasDe(inst)) {
      const ferr = effectDef(state, fid)?.ferramenta;
      if (ferr?.premioMenosNome &&
          (cardDef(state, inst.id)?.name || '').includes(ferr.premioMenosNome)) {
        valor = Math.max(0, valor - 1);
      }
    }
    if (temPassiva(state, inst, 'semPremioSeNocauteadoPorEx') &&
        ctx.atacante && isEx(state, ctx.atacante.id)) valor = 0;
    const premioMenos = [0, 1].some((d) =>
      algumComPassiva(state, dono, 'premioMenosTipoPorEx:Darkness').length);
    if (premioMenos && tiposDe(state, inst).includes('Darkness') &&
        ctx.atacante && isEx(state, ctx.atacante.id)) {
      valor = Math.max(0, valor - 1);
    }
    if (eraAtivo && dono !== i && ctx.atacante) {
      const holderPremio = allPokemon(outro).find((x) =>
        temPassiva(state, x, 'premioExtraMoedaAoNocauteAtivoOponente'));
      if (holderPremio && moeda(state, 1 - dono, ctx)) valor += 1;
    }
    for (const fid of ferramentasDe(inst)) {
      const ferr = effectDef(state, fid)?.ferramenta;
      if (ferr?.buscarAoNocaute && dono !== i && ctx.atacante) {
        if (p.ia) {
          runActions(state, dono, inst, [{
            tipo: 'buscarNoDeck', max: ferr.buscarAoNocaute,
            filtro: {}, destino: 'mao',
          }], {}, { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0 });
        } else {
          enfileirarBuscaAoNocaute(state, dono, fid, ferr.buscarAoNocaute);
        }
      }
    }
    if (dono !== i && ctx.atacante &&
        inst.energias.some((e) =>
          effectDef(state, e.id)?.energia?.premioMenosUmaVezJogo)) {
      state.legacyUsado = state.legacyUsado || [false, false];
      if (!state.legacyUsado[dono]) {
        state.legacyUsado[dono] = true;
        valor = Math.max(0, valor - 1);
      }
    }
    if (ctx.premioExtraSeKo && dono !== i) valor += ctx.premioExtraSeKo;
    const premioNomeEf = (state.jogadores[1 - dono].efeitosJogador || [])
      .find((e) => e.tipo === 'premioExtraKoAtivoNome' &&
        e.expiraContagem >= state.contagemTurnos);
    if (premioNomeEf && eraAtivo && dono !== i && ctx.atacante &&
        (premioNomeEf.marcador
          ? temMarcador(state, ctx.atacante, premioNomeEf.marcador)
          : (cardDef(state, ctx.atacante.id)?.name || '')
              .includes(premioNomeEf.nome))) valor += premioNomeEf.n;
    if (temPassiva(state, inst, 'moedaNocauteiaAtacanteAoNocaute') &&
        dono !== i && ctx.atacante && moeda(state, dono, ctx)) {
      ctx.atacante.dano = hpMax(state, ctx.atacante);
    }
    if (temPassiva(state, inst, 'buscarAoNocauteDanoAtaque') &&
        dono !== i && ctx.atacante) {
      if (p.ia) {
        runActions(state, dono, inst, [{
          tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao',
        }], {}, { danoBase: 0, danoExtra: 0, ataqueIndex: -1, escolhaIdx: 0 });
      } else {
        enfileirarBuscaAoNocaute(state, dono, inst.id, 1);
      }
    }
    const premioExtraEf = (inst.efeitos || []).find((e) =>
      e.tipo === 'premioExtraSeNocauteProximoTurno' &&
      e.expiraContagem === state.contagemTurnos);
    if (premioExtraEf && dono !== i) valor += premioExtraEf.n;
    // v0.12: Munkidori ex (1 Prêmio a menos se Pecharunt ex em
    // jogo) e Hydreigon ex (1 a mais ao nocautear Básico atacando).
    if (ctx.atacante && ctx.ataqueIndex >= 0 && dono !== i) {
      const menosNome = habilidadesDef(state, inst.id)
        .find((h) => /^premioMenosSeNomeEmJogo:/.test(h?.passiva || ''));
      if (menosNome && !habilidadesSuprimidas(state, inst) &&
          !dampEmJogo(state) &&
          allPokemon(p).some((x) => cardDef(state, x.id)?.name ===
            menosNome.passiva.split(':').slice(1).join(':'))) {
        valor = Math.max(0, valor - 1);
      }
      if (isBasicPokemon(state, inst.id) &&
          temPassiva(state, ctx.atacante, 'premioExtraSeKoBasicoAtaque')) {
        valor += 1;
      }
    }
    valor = Math.min(valor, outro.premios.length);
    outro.premiosTomadosNesteTurno =
      (outro.premiosTomadosNesteTurno || 0) + valor;
    for (let k = 0; k < valor; k++) pegarPremio(state, outro);
    if (valor) log(state, 'logPremio', { jogador: 1 - dono, n: valor });
  }
  const limparPendentesFim = () => {
    for (const pend of [state.pendente, ...state.filaPendentes]) {
      if (pend?.tipo === 'moverEnergiaKO' && pend.energias?.length) {
        pushAnim(state, state.jogadores[pend.jogador], 'descarte',
          [...pend.energias]);
      }
    }
    state.pendente = null;
    state.filaPendentes = [];
  };
  const semPremios = state.jogadores.map((p) => p.premios.length === 0);
  const semPokemon = state.jogadores.map((p) => !p.ativo && !p.banco.length);
  if (semPremios[0] && semPremios[1]) { limparPendentesFim(); endGame(state, i, 'premios'); return ok(); }
  if (semPremios[0]) { limparPendentesFim(); endGame(state, 0, 'premios'); return ok(); }
  if (semPremios[1]) { limparPendentesFim(); endGame(state, 1, 'premios'); return ok(); }
  if (semPokemon[0] && semPokemon[1]) { limparPendentesFim(); endGame(state, i, 'semPokemon'); return ok(); }
  if (semPokemon[0]) { limparPendentesFim(); endGame(state, 1, 'semPokemon'); return ok(); }
  if (semPokemon[1]) { limparPendentesFim(); endGame(state, 0, 'semPokemon'); return ok(); }
  // Promoção de novo ativo quando necessário.
  for (let idx = 0; idx < 2; idx++) {
    const p = state.jogadores[idx];
    if (!p.ativo && p.banco.length) {
      if (p.ia) promoteBest(state, idx, false);
      else enfileirarPendente(state, {
        tipo: 'promover', jogador: idx, opcoes: p.banco.map((b) => b.uid),
      });
    }
  }
  verificarLimiteBanco(state, [i, 1 - i]);
  return ok();
}

function promoteBest(state, i, trocar) {
  const p = state.jogadores[i];
  if (!p.banco.length) return;
  const ordenado = [...p.banco].sort((a, b) =>
    (remainingHp(state, b) + b.energias.length * 30) -
    (remainingHp(state, a) + a.energias.length * 30));
  const novo = ordenado[0];
  p.banco = p.banco.filter((b) => b !== novo);
  if (p.ativo) { p.ativo.condicoes = {}; p.ativo.venenoContadores = 1; p.banco.push(p.ativo); }
  p.ativo = novo;
  log(state, trocar ? 'logTrocouAtivo' : 'logPromoveu', { jogador: i, carta: novo.id });
}

// Resolve escolha pendente do humano (promover/trocar/gatilho/energia KO).
export function resolvePending(state, valor, choices = {}) {
  const pend = state.pendente;
  if (!pend) return fail('semEscolha');
  const p = state.jogadores[pend.jogador];
  if (pend.tipo === 'gatilhoHabilidade') {
    state.pendente = state.filaPendentes.shift() || null;
    if (valor === 'usar') {
      const inst = findPokemon(p, pend.uid);
      if (inst) {
        const r = usarHabilidadeInterna(state, pend.jogador, inst, pend.habIndex, choices);
        if (r.precisaEscolha) {
          // Mantém o gatilho pendente até a escolha terminar.
          state.pendente = pend;
          return r;
        }
        return r;
      }
    }
    return ok();
  }
  if (pend.tipo === 'moverEnergiaKOEscolha') {
    const indices = [...new Set(Array.isArray(valor) ? valor : [valor])]
      .filter((idx) => pend.opcoes?.some((o) => o.indice === idx))
      .slice(0, pend.max || 1);
    const escolhidas = indices.map((idx) => pend.energias[idx]);
    const resto = pend.energias.filter((_, idx) => !indices.includes(idx));
    if (resto.length) pushAnim(state, p, 'descarte', resto);
    if (!escolhidas.length) return avancarPendente(state);
    state.pendente = { tipo: 'moverEnergiaKO', jogador: pend.jogador,
      carta: pend.carta, destinoUnico: false, energias: escolhidas,
      opcoes: pend.opcoesBanco || p.banco.map((b) => b.uid) };
    return ok();
  }
  if (pend.tipo === 'moverEnergiaKO') {
    // Uma Energia por clique (auditoria 1.9): quantidade (parar
    // quando quiser), distribuição (Banco a cada Energia; Photon
    // Cord trava no 1º destino) e recusa (Pular descarta o resto).
    if (valor === 'pular') {
      if (pend.energias?.length) {
        pushAnim(state, p, 'descarte', [...pend.energias]);
      }
      return avancarPendente(state);
    }
    if (pend.opcoes && !pend.opcoes.includes(valor)) return fail('alvoInvalido');
    const alvo = p.banco.find((b) => b.uid === valor);
    if (!alvo || !pend.energias?.length) return fail('alvoInvalido');
    anexarEnergia(state, pend.jogador, alvo, pend.energias.shift());
    log(state, 'logMoveuEnergia', { jogador: pend.jogador, carta: alvo.id });
    if (pend.destinoUnico) pend.opcoes = [valor];
    if (pend.energias.length) return ok(); // pendente continua
    return avancarPendente(state);
  }
  if (pend.tipo === 'buscarAoNocaute') {
    const indices = [...new Set(Array.isArray(valor) ? valor : [valor])]
      .filter((idx) => pend.opcoes?.some((o) => o.indice === idx))
      .slice(0, pend.max || 1);
    const cartas = [];
    for (const idx of indices) {
      const id = pend.opcoes.find((o) => o.indice === idx)?.carta;
      const pos = p.deck.indexOf(id);
      if (pos >= 0) cartas.push(p.deck.splice(pos, 1)[0]);
    }
    for (const id of cartas) {
      pegarBuscadaParaMao(state, p, pend.jogador, id, false,
        { cartaId: pend.carta });
    }
    shuffle(state, p.deck);
    return avancarPendente(state);
  }
  if (pend.tipo === 'powerglass') {
    if (valor === 'pular') {
      marcarPowerglassFeito(state);
      return avancarPendente(state);
    }
    if (valor !== 'usar') return fail('alvoInvalido');
    state.pendente = { tipo: 'powerglassEnergia', jogador: pend.jogador,
      carta: pend.carta, max: 1,
      opcoes: p.descarte.map((id, idx) => ({ indice: idx, carta: id }))
        .filter((o) => isBasicEnergyId(o.carta)) };
    return ok();
  }
  if (pend.tipo === 'powerglassEnergia') {
    const idx = Array.isArray(valor) ? valor[0] : valor;
    if (idx !== undefined && idx !== null &&
        pend.opcoes?.some((o) => o.indice === idx) &&
        isBasicEnergyId(p.descarte[idx]) && p.ativo) {
      const [id] = p.descarte.splice(idx, 1);
      anexarEnergia(state, pend.jogador, p.ativo, id);
      log(state, 'logAnexouEnergia',
        { jogador: pend.jogador, carta: p.ativo.id,
          energia: energyTypeOf(state, id) });
    }
    marcarPowerglassFeito(state);
    return avancarPendente(state);
  }
  if (pend.tipo === 'descartarBancoExcedente') {
    const inst = p.banco.find((b) => b.uid === valor);
    if (!inst) return fail('alvoInvalido');
    descartarDoBanco(state, pend.jogador, inst);
    state.pendente = state.filaPendentes.shift() || null;
    // Ainda acima do limite? Pede o próximo descarte.
    verificarLimiteBanco(state, [pend.jogador, 1 - pend.jogador]);
    if (!state.pendente && state.aguardandoFimTurno) {
      state.aguardandoFimTurno = false;
      return finishTurn(state, state.jogadorAtual);
    }
    return ok();
  }
  // promover / trocarAtivo
  if (pend.opcoes && !pend.opcoes.includes(valor)) return fail('alvoInvalido');
  const idx = p.banco.findIndex((b) => b.uid === valor);
  if (idx < 0) return fail('alvoInvalido');
  const [novo] = p.banco.splice(idx, 1);
  if (p.ativo) { p.ativo.condicoes = {}; p.ativo.venenoContadores = 1; p.banco.push(p.ativo); }
  p.ativo = novo;
  state.pendente = state.filaPendentes.shift() || null;
  log(state, 'logPromoveu', { jogador: pend.jogador, carta: novo.id });
  gatilhoAoMoverAtivo(state, pend.jogador, novo);
  if (!state.pendente && state.aguardandoFimTurno) {
    state.aguardandoFimTurno = false;
    return finishTurn(state, state.jogadorAtual);
  }
  return ok();
}

export function endTurn(state, i) {
  const erro = checkTurn(state, i); if (erro) return erro;
  return finishTurn(state, i);
}

function finishTurn(state, i) {
  if (state.pendente) { state.aguardandoFimTurno = true; return ok(); }
  // Powerglass (auditoria 1.9): "você poderá" é escolha — humano
  // decide usar/pular e qual Energia Básica do descarte anexar,
  // via pendente que pausa o fim do turno (aguardandoFimTurno) e
  // retoma finishTurn ao resolver. IA anexa sozinha (prefere o
  // tipo do Ativo), uma por Ferramenta.
  {
    const p = state.jogadores[i];
    const ativo = p.ativo;
    const powerglasses = ativo ? ferramentasDe(ativo).filter((fid) =>
      effectDef(state, fid)?.ferramenta?.powerglass) : [];
    const feitos = state._powerglassFeitosContagem === state.contagemTurnos
      ? (state._powerglassFeitos || 0) : 0;
    if (feitos < powerglasses.length &&
        p.descarte.some((id) => isBasicEnergyId(id))) {
      if (p.ia) {
        for (let k = feitos; k < powerglasses.length; k++) {
          let idx = p.descarte.findIndex((id) => isBasicEnergyId(id) &&
            tiposDe(state, ativo).includes(BASIC_ENERGY[id]));
          if (idx < 0) idx = p.descarte.findIndex((id) => isBasicEnergyId(id));
          if (idx < 0) break;
          const [id] = p.descarte.splice(idx, 1);
          anexarEnergia(state, i, ativo, id);
          log(state, 'logAnexouEnergia',
            { jogador: i, carta: ativo.id, energia: energyTypeOf(state, id) });
        }
        state._powerglassFeitos = powerglasses.length;
        state._powerglassFeitosContagem = state.contagemTurnos;
      } else {
        enfileirarPendente(state, { tipo: 'powerglass', jogador: i,
          carta: powerglasses[feitos] });
        state.aguardandoFimTurno = true;
        return ok();
      }
    }
    // v0.12 Amarys: no fim deste turno, mão com 5+ é descartada.
    const efAmarys = (p.efeitosJogador || []).find((e) =>
      e.tipo === 'descartarMaoFimTurnoSeMinimo' &&
      e.expiraContagem === state.contagemTurnos);
    if (efAmarys && p.mao.length >= efAmarys.minimo) {
      pushAnim(state, p, 'descarte', [...p.mao]);
      p.mao = [];
      log(state, 'logDescartouMao', { jogador: i, n: efAmarys.minimo });
    }
  }
  for (const inst of allPokemon(state.jogadores[i])) {
    if (inst.energiasTransformadasAte === state.contagemTurnos) {
      for (const e of inst.energias) e.tipo = energyTypeOf(state, e.id);
      inst.energiasTransformadasAte = null;
    }
  }
  // Energia que se descarta no fim do turno do dono (Ignition Energy).
  {
    const p = state.jogadores[i];
    for (const inst of allPokemon(p)) {
      for (let k = inst.energias.length - 1; k >= 0; k--) {
        if (effectDef(state, inst.energias[k].id)?.energia?.descartaFimTurno) {
          pushAnim(state, p, 'descarte', [inst.energias[k].id], null, 'campo', inst.uid);
          inst.energias.splice(k, 1);
        }
      }
    }
  }
  {
    const p = state.jogadores[i];
    for (const inst of allPokemon(p)) {
      for (const campo of ['ferramenta', 'ferramenta2']) {
        const fid = inst[campo];
        if (fid && effectDef(state, fid)?.ferramenta?.descartaFimTurno &&
            inst[campo + 'Turno'] === state.contagemTurnos) {
          pushAnim(state, p, 'descarte', [fid], null, 'campo', inst.uid);
          inst[campo] = null;
        }
      }
    }
  }
  // Efeito atrasado (Jynx Intense Kiss): no fim do turno do oponente,
  // descarta o Defensor e anexos (não é nocaute, sem Prêmios).
  for (let idx = 0; idx < 2; idx++) {
    const p = state.jogadores[idx];
    for (const inst of [...allPokemon(p)]) {
      const atrasado = inst.efeitos.some((e) =>
        e.tipo === 'descartarAtrasado' && e.expiraContagem === state.contagemTurnos);
      if (!atrasado) continue;
      pushAnim(state, p, 'descarte', [...inst.pilha, inst.id, ...inst.energias.map((e) => e.id)], null, 'campo', inst.uid);
      if (inst.ferramenta) pushAnim(state, p, 'descarte', [inst.ferramenta], null, 'campo', inst.uid);
      if (p.ativo === inst) p.ativo = null;
      p.banco = p.banco.filter((b) => b !== inst);
      log(state, 'logDescartadoEfeito', { jogador: idx, carta: inst.id });
    }
  }
  for (let idx = 0; idx < 2; idx++) {
    for (const inst of allPokemon(state.jogadores[idx])) {
      for (const e of inst.efeitos || []) {
        if (e.expiraContagem !== state.contagemTurnos) continue;
        if (e.tipo === 'nocauteAtrasado') inst.dano = hpMax(state, inst);
        if (e.tipo === 'contadoresAtrasado') inst.dano += e.n * 10;
      }
    }
  }
  // Entre turnos: condições especiais dos dois ativos.
  for (let idx = 0; idx < 2; idx++) {
    const ativo = state.jogadores[idx].ativo;
    if (!ativo) continue;
    if (ativo.condicoes.envenenado) {
      ativo.dano += 10 * (ativo.venenoContadores || 1);
      log(state, 'logVeneno', { jogador: idx, carta: ativo.id, n: ativo.venenoContadores || 1 });
    }
    if (ativo.condicoes.queimado) {
      // Regra atual (v0.11.2): primeiro os contadores de dano da
      // queimadura (2, mais extras de habilidade), depois a moeda —
      // cara remove o Queimado (e o marcador sai da carta), coroa
      // mantém. Antes a moeda decidia o dano e o Queimado nunca
      // saía no checkup, então o marcador ficava para sempre.
      let contadores = ativo.queimadoContadores || 2;
      for (const holder of allPokemon(state.jogadores[1 - idx])) {
        const extra = habilidadesDef(state, holder.id)
          .find((h) => /^checkupQueimadoExtra\d+$/.test(h?.passiva || ''));
        if (extra && !habilidadesSuprimidas(state, holder)) {
          contadores += Number(extra.passiva.slice(20));
          break;
        }
      }
      ativo.dano += contadores * 10;
      log(state, 'logQueimadura', { jogador: idx, carta: ativo.id });
      // Pelo moeda() central (v0.16.1): o checkpoint já traz o
      // dano da queimadura (que vem antes da moeda na regra) e
      // segura a recuperação até o giro revelar.
      const cara = moeda(state, idx);
      if (cara) {
        delete ativo.condicoes.queimado;
        log(state, 'logRecuperouQueimadura',
          { jogador: idx, carta: ativo.id });
      }
    }
    if (ativo.condicoes.adormecido) {
      // Checkup do Adormecido (v0.14.3): UMA moeda, visível no
      // registro (é o logMoedaCara/Coroa que faz a moeda girar na
      // tela). Cara acorda e a rotação some; coroa continua
      // dormindo. Antes a moeda era jogada com flipCoin direto,
      // sem registro — o Guinsilva nunca via a moeda girar e, na
      // coroa, nada era registrado. A passiva do Snorlax 30th-119
      // (Good Sleep: se continuar dormindo no checkup, cura todo o
      // dano) usa ESTA moeda; antes ela jogava uma segunda moeda
      // escondida p/ acordar quando a primeira dava cara.
      // Pelo moeda() central (v0.16.1): acordar/continuar
      // dormindo (e a cura do Snorlax) só aparece depois do giro.
      const cara = moeda(state, idx);
      if (cara) {
        delete ativo.condicoes.adormecido;
        log(state, 'logAcordou', { jogador: idx, carta: ativo.id });
      } else {
        log(state, 'logContinuaAdormecido',
          { jogador: idx, carta: ativo.id });
        if (temPassiva(state, ativo, 'dormindoCheckupCuraTudo')) {
          ativo.dano = 0;
        }
      }
    }
    if (idx === i && ativo.condicoes.paralisado) delete ativo.condicoes.paralisado;
  }
  for (let idx = 0; idx < 2; idx++) {
    const ativo = state.jogadores[idx].ativo;
    if (!ativo) continue;
    const checkup = habilidadesDef(state, ativo.id)
      .find((h) => /^checkupContadoresBasicosOponente\d+$/.test(h?.passiva || ''));
    if (checkup && !habilidadesSuprimidas(state, ativo)) {
      const n = Number(checkup.passiva.slice(32));
      for (const alvo of allPokemon(state.jogadores[1 - idx])) {
        if (isBasicPokemon(state, alvo.id)) alvo.dano += n * 10;
      }
    }
  }
  for (let idx = 0; idx < 2; idx++) {
    for (const holder of allPokemon(state.jogadores[idx])) {
      const checkupHab = habilidadesDef(state, holder.id)
        .find((h) => /^checkupContadoresHabilidadeExceto:/.test(h?.passiva || ''));
      if (checkupHab && !habilidadesSuprimidas(state, holder)) {
        const partes = checkupHab.passiva.split(':');
        const n = Number(partes.pop());
        const exceto = partes.slice(1).join(':');
        for (let d = 0; d < 2; d++) {
          for (const alvo of allPokemon(state.jogadores[d])) {
            if ((cardDef(state, alvo.id)?.abilities || []).length &&
                cardDef(state, alvo.id)?.name !== exceto) alvo.dano += n * 10;
          }
        }
        break;
      }
    }
  }
  // Toxic Subjugation (Pecharunt promo): Ativo com a passiva põe
  // contadores extras nos Envenenados do oponente no Checkup.
  for (let idx = 0; idx < 2; idx++) {
    const ativo = state.jogadores[idx].ativo;
    if (!ativo) continue;
    const extra = habilidadesDef(state, ativo.id)
      .find((h) => /^checkupVenenoExtraAtivo\d+$/.test(h?.passiva || ''));
    if (extra && !habilidadesSuprimidas(state, ativo)) {
      const n = Number(extra.passiva.slice(23));
      for (const alvo of allPokemon(state.jogadores[1 - idx])) {
        if (alvo.condicoes.envenenado) {
          alvo.dano += n * 10;
          log(state, 'logVeneno', { jogador: 1 - idx, carta: alvo.id, n });
        }
      }
    }
  }
  {
    const estVeneno = state.estadio &&
      effectDef(state, state.estadio)?.treinador?.passiva;
    const mVeneno = /^checkupVenenoExtraNaoTipo:(.+):(\d+)$/.exec(estVeneno || '');
    if (mVeneno) {
      for (let idx = 0; idx < 2; idx++) {
        for (const alvo of allPokemon(state.jogadores[idx])) {
          if (alvo.condicoes.envenenado &&
              !tiposDe(state, alvo).includes(mVeneno[1])) {
            alvo.dano += Number(mVeneno[2]) * 10;
          }
        }
      }
    }
  }
  const r = afterAction(state, i, {});
  if (state.fase === 'fim') return r;
  if (state.pendente) { state.aguardandoFimTurno = true; return ok(); }
  // KO no turno anterior do oponente: vale só durante este turno.
  state.jogadores[i].koNoUltimoTurnoOponente = false;
  state.jogadores[i].koNomesUltimoTurnoOponente = [];
  state.jogadores[i].premiosTomadosUltimoTurnoCompleto =
    state.jogadores[i].premiosTomadosNesteTurno || 0;
  state.jogadores[i].premiosTomadosNesteTurno = 0;
  state.jogadorAtual = 1 - i;
  if (state.jogadorAtual === state.primeiroJogador) state.turno++;
  beginTurn(state, state.jogadorAtual);
  return ok();
}

export function concede(state, i) {
  if (state.fase === 'fim') return fail('partidaEncerrada');
  endGame(state, 1 - i, 'desistencia');
  return ok();
}
