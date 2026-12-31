// Cenários de batalha teste em meio de partida (clone beta test).
//
// Cada cenário nasce como um envelope do "continuar batalha"
// (serializarPartida/restaurarPartida de partida-salva.js), mas
// o envelope NUNCA é gravado: ele fica só em memória, congelado
// (snapshot imutável) e gerado de forma determinística (mesma
// semente = mesmo estado inicial, mesmo depois de recarregar a
// página). Entrar no cenário restaura uma CÓPIA do snapshot;
// sair, desistir, acabar ou reiniciar descarta a cópia e o
// estado inicial continua intacto p/ retestar quantas vezes
// quiser.
//
// Não consome recompensa nem save: quem entra (main.js) monta a
// batalha viva como tipo 'teste', sem batalhaId e sem arquivo de
// carreira — então nenhum checkpoint é gravado (a batalha salva
// de verdade da carreira fica intacta), a finalização cai no
// caminho semRecompensa (sem moedas/pacotes/histórico/medalha/
// progresso de líder) e a vitrine da loja nasce marcada como já
// trocada. O tipoBatalha do envelope ('lider'/'aleatoria') é só
// p/ restaurarPartida aceitar o envelope; ele nunca vira a
// batalha viva nem é persistido.
//
// Textos fixos em português de propósito, igual ao painel beta:
// é ferramenta interna de teste, não tela do jogo.

import {
  createBattle, expandDeck, setupChooseActive, startBattle,
  isBasicPokemon, BASIC_ENERGY,
} from './battle.js';
import {
  DIFICULDADES_LIDER, TIPOS_LIDER, gerarDeckLider,
} from './lideres.js';
import {
  serializarPartida, restaurarPartida,
} from './partida-salva.js';

const ROTULO_TIPO = {
  Grass: 'Grama', Fire: 'Fogo', Water: 'Água',
  Lightning: 'Elétrico', Psychic: 'Psíquico',
  Fighting: 'Lutador', Darkness: 'Escuridão', Metal: 'Metal',
  Dragon: 'Dragão',
};
const ROTULO_DIFICULDADE = {
  facil: 'Fácil', medio: 'Médio', dificil: 'Difícil',
  experiente: 'Experiente', lendario: 'Lendário',
};

const HO_OH = 'sv10-039';
const CARTAO_VERMELHO = 'me04-082';
const ENERGIA_FOGO = 'mee-002';
const ENERGIA_GRAMA = 'mee-001';
const ENERGIA_AGUA = 'mee-003';

// Lista de cenários do painel. Líderes: um por dificuldade da
// sequência, do tipo escolhido no painel (padrão Fogo). Cartas
// recentes: Ho-Oh ex do Ethan (ordem da escolha da habilidade)
// e Cartão Vermelho Especial liberado e bloqueado (condição de
// Prêmios do oponente). objetivo/preparacao são o texto que a
// tela mostra antes e durante a batalha.
export function cenariosBeta({ tipoLider = 'Fire' } = {}) {
  const tipo = TIPOS_LIDER.includes(tipoLider) ? tipoLider : 'Fire';
  const lideres = DIFICULDADES_LIDER.map((dificuldade) => ({
    id: `lider-${dificuldade}`,
    grupo: 'lider',
    tipoLider: tipo,
    dificuldade,
    titulo: `Líder de ${ROTULO_TIPO[tipo]} — ` +
      ROTULO_DIFICULDADE[dificuldade],
    objetivo: `Meio de partida contra o Líder de ` +
      `${ROTULO_TIPO[tipo]} no ${ROTULO_DIFICULDADE[dificuldade]}: ` +
      'conferir o deck e a IA dessa dificuldade (tema do tipo ' +
      'com cobertura Incolor) jogando até o fim ou saindo. ' +
      'Sem recompensa, medalha, desbloqueio ou save.',
    preparacao: 'Sua mesa: Heatran (me05-007) ativo com 40 de ' +
      'dano e 2 Energias de Fogo, Torkoal (me06-022) e ' +
      'Volcanion (me01-025) no Banco. Sua mão: Energia de ' +
      'Fogo, Switch (me01-130), Ultra Ball (me01-131) e ' +
      'Heatmor (me06-024). Prêmios restantes 4 x 4, turno 5, ' +
      'sua vez.',
  }));
  return [
    ...lideres,
    {
      id: 'ho-oh-ethan',
      grupo: 'carta',
      titulo: 'Ho-Oh ex do Ethan (sv10-039) — Chama Dourada',
      objetivo: 'Usar a habilidade Chama Dourada do Ho-Oh ex ' +
        'do Ethan: primeiro selecionar 1 ou 2 Energias de ' +
        'Fogo da mão, depois marcar UM único Pokémon do Ethan ' +
        'no Banco — as duas Energias vão p/ o mesmo alvo. ' +
        'O Ho-Oh ativo e o Torkoal (não é do Ethan) não podem ' +
        'ser alvo, e a habilidade é 1 vez por turno.',
      preparacao: 'Sua mesa: Ho-Oh ex do Ethan (sv10-039) ' +
        'ativo com 60 de dano e 2 Energias de Fogo; no Banco ' +
        'Cyndaquil do Ethan (sv10-032, 20 de dano), Slugma do ' +
        'Ethan (sv10-035), Pinsir do Ethan (sv10-001) e ' +
        'Torkoal (me06-022). Sua mão: 3 Energias de Fogo, ' +
        '1 Energia de Grama e Switch (me01-130). Prêmios ' +
        'restantes 5 x 5, turno 4, sua vez.',
    },
    {
      id: 'cartao-vermelho-liberado',
      grupo: 'carta',
      titulo: 'Cartão Vermelho Especial (me04-082) — liberado',
      objetivo: 'O oponente tem 3 Prêmios restantes, então o ' +
        'Cartão Vermelho Especial pode ser usado: jogar a ' +
        'carta e conferir que a mão do oponente (6 cartas) ' +
        'vai embaralhada p/ o fundo do baralho dele e ele ' +
        'compra 3 cartas.',
      preparacao: 'Sua mesa: Heatran (me05-007) ativo com 20 ' +
        'de dano e 2 Energias de Fogo, Torkoal (me06-022) e ' +
        'Volcanion (me01-025) no Banco. Sua mão: Cartão ' +
        'Vermelho Especial (me04-082), Energia de Fogo e ' +
        'Ultra Ball (me01-131). Prêmios restantes: você 5, ' +
        'oponente 3. Turno 6, sua vez.',
    },
    {
      id: 'cartao-vermelho-bloqueado',
      grupo: 'carta',
      titulo: 'Cartão Vermelho Especial (me04-082) — bloqueado',
      objetivo: 'O oponente tem 4 Prêmios restantes, então o ' +
        'Cartão Vermelho Especial NÃO pode ser usado (só com ' +
        '3 ou menos): conferir que a carta nasce apagada/não ' +
        'jogável na mão. Depois é só sair e retestar o ' +
        'cenário liberado.',
      preparacao: 'Mesma mesa e mão do cenário liberado, mas ' +
        'com o oponente a 4 Prêmios restantes (você a 5). ' +
        'Turno 6, sua vez.',
    },
  ];
}

// Semente determinística por cenário (+ tipo do líder): o mesmo
// cenário sempre gera o mesmo deck/embaralhamento, então o
// estado inicial é o mesmo em todo reteste, mesmo recarregando.
function sementeDe(texto) {
  let h = 2166136261;
  for (const ch of String(texto)) {
    h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  }
  return (h >>> 0) || 1;
}
function rngDe(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function congelarProfundo(valor) {
  if (valor && typeof valor === 'object' &&
      !Object.isFrozen(valor)) {
    for (const v of Object.values(valor)) congelarProfundo(v);
    Object.freeze(valor);
  }
  return valor;
}

// Instância de Pokémon em campo no mesmo formato do motor
// (makePokemon de battle.js, que não é exportado).
function instancia(state, { id, dano = 0, energias = [],
    pilha = [] }) {
  return {
    uid: `p${state.uidSeq++}`, id, dano, pilha: [...pilha],
    energias: energias.map((eid) => ({
      id: eid, tipo: BASIC_ENERGY[eid] || null, quantidade: 1,
    })),
    ferramenta: null, ferramenta2: null, condicoes: {},
    efeitos: [], entrouTurno: 0, evoluiuTurno: -1,
    naoPodeUsar: null, habilidadeUsadaContagem: -1,
    curouContagem: -1, venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  };
}

// Monta as zonas de um lado a partir do pool do deck (60
// cartas): as cartas especificadas (mesa/mão/descarte/Prêmios)
// saem do pool e o resto vira baralho. Carta especificada que
// não está no deck (ex.: Ho-Oh no deck inicial de Fogo) entra
// de fora e uma carta de enchimento do baralho (Energia Básica
// primeiro) sai, p/ o total continuar 60.
function montarLado(state, jogador, poolIds, {
  ativo, banco = [], mao = [], premios = 6, descarte = [],
}) {
  const p = state.jogadores[jogador];
  const necessarias = [
    ativo.id, ...(ativo.energias || []), ...(ativo.pilha || []),
    ...banco.flatMap((b) => [b.id, ...(b.energias || []),
      ...(b.pilha || [])]),
    ...mao, ...descarte,
    ...(Array.isArray(premios) ? premios : []),
  ];
  const restante = [...poolIds];
  let externas = 0;
  for (const id of necessarias) {
    const i = restante.indexOf(id);
    if (i >= 0) restante.splice(i, 1);
    else externas++;
  }
  for (let n = 0; n < externas && restante.length; n++) {
    let i = -1;
    for (let k = restante.length - 1; k >= 0; k--) {
      if (BASIC_ENERGY[restante[k]]) { i = k; break; }
    }
    restante.splice(i >= 0 ? i : restante.length - 1, 1);
  }
  p.premios = Array.isArray(premios)
    ? [...premios] : restante.splice(0, premios);
  p.premiosIniciais = 6;
  p.deck = restante;
  p.mao = [...mao];
  p.descarte = [...descarte];
  p.ativo = instancia(state, ativo);
  p.banco = banco.map((b) => instancia(state, b));
  p.apoiadorUsado = false;
  p.energiaAnexada = false;
  p.recuoUsado = false;
  p.turnosJogados = 3;
  p.koNoUltimoTurnoOponente = false;
  p.efeitosJogador = [];
  p.cartasJogadasTurno = [];
  p.cartasJogadasTurnoIds = [];
  p.ataquesUsadosTurno = [];
  p.ataquesUsadosTurnoAnterior = [];
}

// Partida já começada pelo motor (preparação + startBattle) e
// depois posicionada no meio do jogo: fase jogando, sua vez,
// turno avançado, sem pendente nem animação p/ apresentar.
function estadoMeioDePartida({
  cards, effects, markers, deckJogador, deckOponente, nomes,
  seed, turno,
}) {
  const state = createBattle({
    deckA: expandDeck(deckJogador),
    deckB: expandDeck(deckOponente),
    cards, effects, markers, seed, nomes, iaB: true,
  });
  const idxBasico = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  if (idxBasico < 0) return null;
  setupChooseActive(state, 0, idxBasico);
  if (!startBattle(state).ok) return null;
  const pools = state.jogadores.map((p) => [
    ...p.deck, ...p.mao, ...p.premios, ...p.descarte,
    ...(p.ativo ? [p.ativo.id,
      ...p.ativo.energias.map((e) => e.id), ...p.ativo.pilha]
      : []),
    ...p.banco.flatMap((b) => [b.id,
      ...b.energias.map((e) => e.id), ...b.pilha]),
  ]);
  state.fase = 'jogando';
  state.jogadorAtual = 0;
  state.turno = turno;
  state.contagemTurnos = turno * 2 - 1;
  state.vencedor = null;
  state.motivoVitoria = null;
  state.pendente = null;
  state.filaPendentes = [];
  state.estadio = null;
  state.estadioDono = null;
  state.estadioCartas = [];
  state.aguardandoFimTurno = false;
  state.eventosAnimacao = [];
  state._apresentacaoMoedas = [];
  state.log = [{ chave: 'logTurno',
    params: { jogador: 0, turno }, turno }];
  return { state, pools };
}

const MESA_JOGADOR_FOGO = {
  ativo: { id: 'me05-007', dano: 40,
    energias: [ENERGIA_FOGO, ENERGIA_FOGO] },
  banco: [
    { id: 'me06-022', dano: 20, energias: [ENERGIA_FOGO] },
    { id: 'me01-025' },
  ],
  mao: [ENERGIA_FOGO, 'me01-130', 'me01-131', 'me06-024'],
  premios: 4,
  descarte: ['me01-119', ENERGIA_FOGO],
};

const MESA_OPONENTE_AGUA = {
  ativo: { id: 'me06-026', dano: 30,
    energias: [ENERGIA_AGUA, ENERGIA_AGUA] },
  banco: [
    { id: 'me02-026', energias: [ENERGIA_AGUA] },
    { id: 'me03-017' },
  ],
  mao: [ENERGIA_AGUA, 'me01-130', 'me01-131', 'me02.5-198'],
  premios: 5,
  descarte: ['me01-119'],
};

// Mesa do líder a partir do deck gerado p/ a dificuldade:
// Ativo = Básico do tipo do líder de maior HP (a cobertura
// Incolor fica no Banco, quando entra), Banco = próximos 2
// Básicos de nomes diferentes, Energias Básicas do deck.
function mesaDoLider(cartasDeck, cards, tipo) {
  const basicos = [];
  const nomesVistos = new Set();
  for (const e of cartasDeck) {
    const card = cards[e.id];
    if (card?.category !== 'Pokemon' || card.stage !== 'Basic' ||
        nomesVistos.has(card.name)) continue;
    nomesVistos.add(card.name);
    basicos.push(card);
  }
  const doTipo = (card) => (card.types || []).includes(tipo);
  basicos.sort((a, b) => Number(doTipo(b)) - Number(doTipo(a)) ||
    (Number(b.hp) || 0) - (Number(a.hp) || 0) ||
    a.id.localeCompare(b.id));
  const energiaId = cartasDeck
    .find((e) => BASIC_ENERGY[e.id])?.id || ENERGIA_FOGO;
  const [ativo, ...banco] = basicos.slice(0, 3);
  const idsMesa = new Set([ativo, ...banco].map((c) => c.id));
  const dano = (card, n) => Math.min(n,
    Math.max(0, (Number(card.hp) || 10) - 10));
  const mao = [];
  for (const id of expandDeck(cartasDeck)) {
    if (mao.length >= 5) break;
    if (!idsMesa.has(id) && !mao.includes(id)) mao.push(id);
  }
  return {
    ativo: { id: ativo.id, dano: dano(ativo, 30),
      energias: [energiaId, energiaId] },
    banco: banco.map((card, i) => ({
      id: card.id, dano: i === 0 ? dano(card, 20) : 0,
      energias: i === 0 ? [energiaId] : [],
    })),
    mao,
    premios: 4,
    descarte: mao.length ? [mao[0]] : [],
  };
}

// Cria o snapshot imutável do cenário (envelope de continuar
// batalha congelado, nunca gravado). Devolve null se o cenário
// não existe ou falta deck inicial/catálogo p/ montar.
export function criarSnapshotCenarioBeta(cenarioId, {
  cards = {}, effects = {}, markers = {}, decksIniciais = null,
  colecoes = [], nomeJogador = 'Jogador', tipoLider = 'Fire',
  versaoJogo = null,
} = {}) {
  const def = cenariosBeta({ tipoLider })
    .find((c) => c.id === cenarioId);
  const deckFogo = decksIniciais?.fogo?.cartas;
  const deckAgua = decksIniciais?.agua?.cartas;
  if (!def || !deckFogo?.length || !deckAgua?.length) return null;
  const seed = sementeDe(
    `${cenarioId}:${def.tipoLider || ''}`);
  let deckOponente = deckAgua;
  let nomeOponente = 'IA de teste';
  let tipoEnvelope = 'aleatoria';
  let turno = 4;
  let mesaJogador;
  let mesaOponente = MESA_OPONENTE_AGUA;
  const meta = {
    dificuldade: 'facil', faixa: 'facil', tipoOponente: null,
    tipoPedido: null, arquetipo: null, colecaoTema: null,
    nomeOponente, semRecompensa: true, tipoBatalha: 'teste',
    liderTipo: null, liderDificuldade: null, revanche: false,
    cenarioBeta: {
      id: def.id, titulo: def.titulo, objetivo: def.objetivo,
      preparacao: def.preparacao,
    },
  };
  if (def.grupo === 'lider') {
    const gerado = gerarDeckLider({
      cardsById: cards, efeitos: effects, tipo: def.tipoLider,
      dificuldade: def.dificuldade, formato: 'padrao',
      colecoes, rng: rngDe(seed),
    });
    deckOponente = gerado.cartas;
    nomeOponente = `Líder de ${ROTULO_TIPO[def.tipoLider]}`;
    tipoEnvelope = 'lider';
    turno = 5;
    mesaJogador = MESA_JOGADOR_FOGO;
    mesaOponente = mesaDoLider(deckOponente, cards,
      def.tipoLider);
    Object.assign(meta, {
      dificuldade: def.dificuldade, faixa: def.dificuldade,
      tipoOponente: def.tipoLider, tipoPedido: def.tipoLider,
      arquetipo: gerado.arquetipo || null,
      colecaoTema: gerado.colecaoTema || null,
      liderTipo: def.tipoLider,
      liderDificuldade: def.dificuldade,
    });
  } else if (def.id === 'ho-oh-ethan') {
    turno = 4;
    mesaJogador = {
      ativo: { id: HO_OH, dano: 60,
        energias: [ENERGIA_FOGO, ENERGIA_FOGO] },
      banco: [
        { id: 'sv10-032', dano: 20 },
        { id: 'sv10-035' },
        { id: 'sv10-001' },
        { id: 'me06-022' },
      ],
      mao: [ENERGIA_FOGO, ENERGIA_FOGO, ENERGIA_FOGO,
        ENERGIA_GRAMA, 'me01-130'],
      premios: 5,
      descarte: ['me01-119'],
    };
  } else {
    // Cartão Vermelho Especial: só muda os Prêmios restantes
    // do oponente (3 = liberado, 4 = bloqueado).
    turno = 6;
    mesaJogador = {
      ...MESA_JOGADOR_FOGO,
      ativo: { ...MESA_JOGADOR_FOGO.ativo, dano: 20 },
      mao: [CARTAO_VERMELHO, ENERGIA_FOGO, 'me01-131'],
      premios: 5,
    };
    mesaOponente = {
      ...MESA_OPONENTE_AGUA,
      mao: [ENERGIA_AGUA, 'me01-130', 'me01-131', 'me02.5-198',
        'me03-072', 'me04-019'],
      premios: def.id === 'cartao-vermelho-liberado' ? 3 : 4,
    };
  }
  meta.nomeOponente = nomeOponente;
  meta.deckOponente = JSON.parse(JSON.stringify(deckOponente));
  const montado = estadoMeioDePartida({
    cards, effects, markers, deckJogador: deckFogo,
    deckOponente, nomes: [nomeJogador, nomeOponente], seed,
    turno,
  });
  if (!montado) return null;
  montarLado(montado.state, 0, montado.pools[0], mesaJogador);
  montarLado(montado.state, 1, montado.pools[1], mesaOponente);
  const envelope = serializarPartida({
    state: montado.state, tipoBatalha: tipoEnvelope, meta,
    carreiraArquivo: null,
    batalhaId: `cenario-beta-${cenarioId}` +
      (def.tipoLider ? `-${def.tipoLider}` : ''),
    recompensaAplicada: false, versaoJogo,
    agora: new Date('2026-12-31T00:00:00.000Z'),
  });
  return congelarProfundo(envelope);
}

// Restaura uma cópia jogável do snapshot (o snapshot congelado
// nunca é tocado: restaurarPartida clona o estado e aqui o
// meta/moedaFace também são clonados, p/ nada da partida viva
// apontar p/ dentro do snapshot).
export function restaurarSnapshotCenarioBeta(snapshot, {
  cards, effects = {}, markers = {}, idsConhecidos = null,
  versaoAtual = null,
} = {}) {
  const r = restaurarPartida(snapshot, {
    cards, effects, markers, idsConhecidos, versaoAtual,
  });
  if (r.ok) {
    r.meta = r.meta ? JSON.parse(JSON.stringify(r.meta)) : null;
    r.moedaFace = r.moedaFace
      ? JSON.parse(JSON.stringify(r.moedaFace)) : null;
  }
  return r;
}
