// Núcleo de "retomar batalha interrompida" (relatório 09 do
// espaço de protótipos, vProto0.0.8): serializa o estado do
// motor (core/battle.js) num envelope JSON pequeno, separado do
// save da carreira (schema v5 intacto), e restaura reidratando
// catálogo/efeitos/marcadores já carregados na abertura.
//
// Decisões do Guilherme (2026-12-28):
// - r1: a oferta de retomar é a faixa na tela Batalhar
//   (faixaBatalhaSalvaHtml no main.js), sem pop-up.
// - r2: um slot por carreira — envelope gravado por arquivo de
//   carreira, p/ uma carreira não apagar a batalha da outra.
// - r3 escopo: Carreira (aleatoria)/Livre/Competitivo/Espelho/
//   Rival retomam; IA vs IA (espectador) e Teste do construtor
//   ficam fora.
// - r4: batalhaId no envelope E na entrada do histórico — fim
//   retomado cujo id já está no histórico nunca credita de novo.
// - r5: batalha salva de versão anterior é descartada ao
//   detectar: restaurarPartida devolve
//   { ok:false, erro:'versao-diferente' } (este núcleo não tem
//   acesso ao armazenamento e não apaga nada) e o main.js apaga
//   o envelope daquela carreira — sem faixa e sem tentar
//   retomar (o main nunca pede aceite de versão diferente).
// - r6: salvar a cada ação concluída (ponto estável, sem
//   escolhaUI aberta), não só no início do turno.
//
// O que NÃO vai no envelope, e por quê:
// - cards/effects/markers: referências aos dados já carregados
//   (~2,9 MB de JSON); restaurar religa as referências.
// - eventosAnimacao/_apresentacaoMoedas: filas de apresentação
//   (a de moedas guarda um snapshot por moeda não exibida); a
//   mesa retomada já está no estado final, sem replay.
// - _moedasAntesEscolha/_revelarAntesEscolha/
//   _profundidadeEscolha: transitórios de ação que pede
//   escolha; nesse instante o motor desfez a ação (snapshot) e
//   NÃO é ponto estável p/ salvar (playTrainer já registrou a
//   carta em cartasJogadasTurno/Ids antes do snapshot). Quem
//   salva (main.js) só grava sem escolhaUI aberta; o checkpoint
//   anterior é o que vale ao recarregar.
// - _atacanteAtual/_previneApoiadorPara/_registroDano/
//   _forcarMoeda*/_alvoForcadoUid/_semApresentacaoMoeda: só
//   existem durante uma ação/prévia de dano; _atacanteAtual é
//   referência a instância em campo (serializar duplicaria).
//
// O que VAI, além do óbvio (jogadores/turno/fase/pendente/log):
// - rngState: RNG determinístico no estado; retomar continua a
//   mesma sequência de moedas/embaralhamentos (recarregar não
//   re-sorteia a mesma ação).
// - uidSeq: contador de uid dos Pokémon, agora NO estado
//   (antes era global do módulo e colidia ao retomar em página
//   nova — cenário E3 do protótipo).
// - habilidadeNomeUsadaContagem/habilidadeJogoUsada/
//   legacyUsado/_powerglassFeitos*: marcas fora de `jogadores`
//   (a mesma classe que o snapshot interno já cobre).
// - _aiErroRecuo/_aiTopoConhecido: memos da IA do turno atual.
// - _aiTreinadorFalho: Set no estado vivo; JSON de Set vira
//   "{}" em silêncio, então vai como lista e volta como Set.

export const FORMATO_PARTIDA_SALVA = 1;

// r3: tipos que retomam. 'aleatoria' é a batalha da Carreira
// (especialista/Nivelado/revanche dela); 'iaVsIa' e 'teste'
// fora por decisão.
export const TIPOS_BATALHA_RETOMAVEIS = [
  'aleatoria', 'livre', 'competitivo', 'espelho', 'rival', 'lider',
];
export function ehTipoBatalhaRetomavel(tipoBatalha) {
  return TIPOS_BATALHA_RETOMAVEIS.includes(tipoBatalha);
}
// A batalha viva da tela entra no núcleo? Espectador (IA vs IA)
// nunca, mesmo se um dia o tipo mudar de nome.
export function batalhaRetomavel(batalha) {
  return Boolean(batalha) && !batalha.espectador &&
    ehTipoBatalhaRetomavel(batalha.tipoBatalha);
}

let batalhaIdSeq = 0;
// r4: id único da partida, gerado uma vez ao começar (e
// preservado ao retomar/revanche NÃO — revanche é partida nova,
// id novo). crypto.randomUUID quando existe; reserva com
// tempo+aleatório+sequência da sessão (a sequência sozinha
// colidiria entre recarregamentos no mesmo milissegundo).
export function gerarBatalhaId(agora = Date.now(),
    aleatorio = Math.random()) {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  batalhaIdSeq++;
  const parteAleatoria = Math.floor(
    Math.abs(Number(aleatorio) || 0) * 0xffffffff).toString(36);
  return `b${Number(agora).toString(36)}-${parteAleatoria}` +
    `-${batalhaIdSeq.toString(36)}`;
}

const CAMPOS_TRANSITORIOS = [
  'cards', 'effects', 'markers',
  'eventosAnimacao', '_apresentacaoMoedas',
  '_moedasAntesEscolha', '_revelarAntesEscolha',
  '_profundidadeEscolha',
  '_atacanteAtual', '_previneApoiadorPara', '_registroDano',
  '_forcarMoeda', '_forcarMoedaRestantes', '_alvoForcadoUid',
  '_semApresentacaoMoeda',
];

function maiorUidEmCampo(state) {
  let maior = 0;
  for (const p of state.jogadores || []) {
    for (const inst of [p?.ativo, ...(p?.banco || [])]) {
      const n = /^p(\d+)$/.exec(inst?.uid || '');
      if (n) maior = Math.max(maior, Number(n[1]));
    }
  }
  return maior;
}

const cloneJson = (v) => (v == null ? null
  : JSON.parse(JSON.stringify(v)));

// Monta o envelope salvável a partir da batalha viva da tela
// (objeto `batalha` do main.js: state + tipoBatalha + meta).
// Só campos simples: nada de função/timer/promise (escolhaUI.
// executar, finalizando, timerRevisao ficam de fora).
export function serializarPartida({
  state, tipoBatalha, meta = null, moedaFace = null,
  carreiraArquivo = null, batalhaId = null,
  recompensaAplicada = false, recompensa = null,
  versaoJogo = null, agora = new Date(),
}) {
  const estado = { ...state };
  for (const campo of CAMPOS_TRANSITORIOS) delete estado[campo];
  if (estado._aiTreinadorFalho instanceof Set) {
    estado._aiTreinadorFalho = [...estado._aiTreinadorFalho];
  }
  // uidSeq mora no estado; envelope antigo/hand-made sem ele
  // nasce acima de qualquer uid em campo (nunca colide).
  if (!Number.isInteger(estado.uidSeq) || estado.uidSeq < 1) {
    estado.uidSeq = maiorUidEmCampo(state) + 1;
  }
  // Cópia profunda só do que sobrou: envelope é JSON puro (sem
  // Set/Map/função/referência viva) já na serialização.
  const estadoJson = JSON.parse(JSON.stringify(estado));
  return {
    formato: FORMATO_PARTIDA_SALVA,
    tipo: 'batalha-em-andamento',
    salvoEm: agora.toISOString(),
    // Versão que gravou: é o que permite o r5 — ao carregar,
    // versão diferente da atual descarta o envelope daquela
    // carreira em vez de mostrar a faixa ou tentar retomar.
    versaoJogo: versaoJogo || null,
    batalhaId,
    carreiraArquivo,
    tipoBatalha,
    // meta carrega dificuldade/faixa/tipo/arquétipo/
    // deckOponente/nomeOponente/semRecompensa/competitivoId:
    // sem ela recompensa/histórico/revanche do fim retomado
    // sairiam errados.
    meta: cloneJson(meta),
    moedaFace: cloneJson(moedaFace),
    recompensaAplicada: Boolean(recompensaAplicada),
    // Recompensa já creditada (só no envelope de fim gravado
    // antes de apagar): retomar mostra o mesmo valor sem
    // recalcular nem creditar de novo (r4).
    recompensa: cloneJson(recompensa),
    uidSeqMinimo: maiorUidEmCampo(state) + 1,
    estado: estadoJson,
  };
}

const ehObjeto = (v) => Boolean(v) && typeof v === 'object' &&
  !Array.isArray(v);
const ehListaDeIds = (v) => Array.isArray(v) &&
  v.every((id) => typeof id === 'string' && id);
const textoNaoVazio = (v) => typeof v === 'string' && v.trim();

function validarEstado(estado, idsConhecidos) {
  if (!ehObjeto(estado)) return 'estado ausente';
  if (!['preparacao', 'jogando', 'fim'].includes(estado.fase)) {
    return `fase inválida: ${estado.fase}`;
  }
  if (!Array.isArray(estado.jogadores) ||
      estado.jogadores.length !== 2) {
    return 'jogadores inválidos';
  }
  if (!Number.isFinite(estado.rngState)) return 'rngState inválido';
  if (!Number.isInteger(estado.turno) || estado.turno < 0) {
    return 'turno inválido';
  }
  if (![0, 1].includes(estado.jogadorAtual)) {
    return 'jogadorAtual inválido';
  }
  if (!Array.isArray(estado.log)) return 'log inválido';
  const uids = new Set();
  const conferirId = (id) => {
    if (typeof id !== 'string' || !id) return `id inválido: ${id}`;
    if (idsConhecidos && !idsConhecidos.has(id)) {
      return `carta fora do catálogo atual: ${id}`;
    }
    return null;
  };
  for (const [i, p] of estado.jogadores.entries()) {
    if (!ehObjeto(p)) return `jogador ${i} inválido`;
    for (const zona of ['deck', 'mao', 'premios', 'descarte']) {
      if (!ehListaDeIds(p[zona])) {
        return `jogador ${i} zona ${zona} inválida`;
      }
      for (const id of p[zona]) {
        const erro = conferirId(id);
        if (erro) return erro;
      }
    }
    if (p.zonaPerdida !== undefined && !ehListaDeIds(p.zonaPerdida)) {
      return `jogador ${i} zonaPerdida inválida`;
    }
    for (const id of p.zonaPerdida || []) {
      const erro = conferirId(id);
      if (erro) return erro;
    }
    if (!Array.isArray(p.banco)) return `jogador ${i} banco inválido`;
    for (const inst of [p.ativo, ...p.banco]) {
      if (inst === null || inst === undefined) continue;
      if (!ehObjeto(inst) || typeof inst.uid !== 'string') {
        return `jogador ${i} Pokémon em campo inválido`;
      }
      if (uids.has(inst.uid)) {
        return `uid duplicado em campo: ${inst.uid}`;
      }
      uids.add(inst.uid);
      const erro = conferirId(inst.id);
      if (erro) return erro;
      // energias são objetos { id, tipo, quantidade, ... };
      // pilha é lista de ids dos estágios anteriores.
      if (!Array.isArray(inst.energias) ||
          !inst.energias.every((e) => ehObjeto(e) &&
            typeof e.id === 'string')) {
        return `jogador ${i} Pokémon ${inst.uid} com Energias inválidas`;
      }
      for (const e of inst.energias) {
        const erroEnergia = conferirId(e.id);
        if (erroEnergia) return erroEnergia;
      }
      if (!ehListaDeIds(inst.pilha || [])) {
        return `jogador ${i} Pokémon ${inst.uid} com pilha inválida`;
      }
      for (const id of inst.pilha || []) {
        const erroPilha = conferirId(id);
        if (erroPilha) return erroPilha;
      }
      for (const fid of [inst.ferramenta, inst.ferramenta2]) {
        if (fid) {
          const erroFerr = conferirId(fid);
          if (erroFerr) return erroFerr;
        }
      }
    }
  }
  if (estado.estadio) {
    const erro = conferirId(estado.estadio);
    if (erro) return erro;
  }
  if (estado.estadioCartas !== undefined) {
    if (!ehListaDeIds(estado.estadioCartas)) {
      return 'estadioCartas inválido';
    }
    for (const id of estado.estadioCartas) {
      const erro = conferirId(id);
      if (erro) return erro;
    }
  }
  for (const pend of [estado.pendente,
    ...(Array.isArray(estado.filaPendentes)
      ? estado.filaPendentes : [])]) {
    if (!pend) continue;
    if (!ehObjeto(pend) || typeof pend.tipo !== 'string' ||
        ![0, 1].includes(pend.jogador)) {
      return 'pendente inválido';
    }
  }
  return null;
}

// Restaura o envelope. Nunca lança: malformado, outro formato,
// tipo fora do escopo (r3), sem batalhaId (r4) ou carta que o
// catálogo atual não conhece devolve { ok:false, erro } e quem
// chamou segue o jogo normal sem derrubar a abertura (mesma
// filosofia do save malformado). idsConhecidos: Set com ids do
// catálogo + Energias Básicas internas; sem ele, pula a
// conferência de existência.
//
// Versão diferente (r5, descartar): se versaoAtual é informada
// e difere da gravada, devolve { ok:false,
// erro:'versao-diferente', versaoSalva, versaoAtual } e não
// retoma. Apagar o envelope daquela carreira é do main.js
// (apagarBatalhaSalva), que tem o armazenamento; este núcleo só
// sinaliza. aceitarVersaoDiferente é só a válvula explícita do
// núcleo — o main nunca a usa: diante do erro, ele descarta.
export function restaurarPartida(envelope, {
  cards, effects = {}, markers = {}, idsConhecidos = null,
  versaoAtual = null, aceitarVersaoDiferente = false,
} = {}) {
  try {
    if (!ehObjeto(envelope)) {
      return { ok: false, erro: 'envelope ausente' };
    }
    if (envelope.formato !== FORMATO_PARTIDA_SALVA ||
        envelope.tipo !== 'batalha-em-andamento') {
      return { ok: false, erro: 'formato não suportado' };
    }
    if (!ehTipoBatalhaRetomavel(envelope.tipoBatalha)) {
      return { ok: false,
        erro: `tipo fora do escopo: ${envelope.tipoBatalha}` };
    }
    if (!textoNaoVazio(envelope.batalhaId)) {
      return { ok: false, erro: 'batalhaId ausente' };
    }
    if (versaoAtual && envelope.versaoJogo &&
        envelope.versaoJogo !== versaoAtual &&
        !aceitarVersaoDiferente) {
      return { ok: false, erro: 'versao-diferente',
        versaoSalva: envelope.versaoJogo, versaoAtual };
    }
    const erro = validarEstado(envelope.estado, idsConhecidos);
    if (erro) return { ok: false, erro };
    const state = JSON.parse(JSON.stringify(envelope.estado));
    state.cards = cards;
    state.effects = effects;
    state.markers = markers?.cartas || markers || {};
    // Apresentação recomeça limpa: mesa já no estado final.
    state.eventosAnimacao = [];
    state._apresentacaoMoedas = [];
    if (Array.isArray(state._aiTreinadorFalho)) {
      state._aiTreinadorFalho = new Set(state._aiTreinadorFalho);
    }
    // Contador de uid nunca abaixo do que já está em campo,
    // mesmo se o envelope veio de fora/editado à mão.
    const minimo = Math.max(maiorUidEmCampo(state) + 1,
      Number.isInteger(envelope.uidSeqMinimo)
        ? envelope.uidSeqMinimo : 1);
    if (!Number.isInteger(state.uidSeq) || state.uidSeq < minimo) {
      state.uidSeq = minimo;
    }
    return {
      ok: true,
      state,
      tipoBatalha: envelope.tipoBatalha,
      meta: envelope.meta || null,
      moedaFace: envelope.moedaFace || null,
      carreiraArquivo: envelope.carreiraArquivo || null,
      batalhaId: envelope.batalhaId,
      recompensaAplicada: Boolean(envelope.recompensaAplicada),
      recompensa: envelope.recompensa || null,
      versaoJogo: envelope.versaoJogo || null,
      salvoEm: envelope.salvoEm || null,
    };
  } catch (e) {
    return { ok: false, erro: `exceção ao restaurar: ${e.message}` };
  }
}

// r4: esta batalha já entrou no histórico (recompensa já
// creditada e gravada)? Fim retomado com id presente só mostra
// o resultado e apaga o envelope — nunca credita de novo.
export function batalhaJaNoHistorico(dadosCarreira, batalhaId) {
  if (!textoNaoVazio(batalhaId)) return false;
  const historico = dadosCarreira?.historicoBatalhas;
  return Array.isArray(historico) &&
    historico.some((h) => h && h.batalhaId === batalhaId);
}
export function entradaHistoricoDaBatalha(dadosCarreira, batalhaId) {
  if (!textoNaoVazio(batalhaId)) return null;
  const historico = dadosCarreira?.historicoBatalhas;
  if (!Array.isArray(historico)) return null;
  return historico.find((h) => h && h.batalhaId === batalhaId) ||
    null;
}

// Resumo p/ oferecer a retomada sem abrir a partida: é o dado
// que a faixa da tela Batalhar mostra (r1).
export function resumoPartida(envelope) {
  const estado = envelope?.estado;
  if (!ehObjeto(estado) || !Array.isArray(estado.jogadores)) {
    return null;
  }
  const premios = estado.jogadores.map((p, i) => {
    const iniciais = estado.premiosIniciais?.[i] ??
      p.premiosIniciais ?? 6;
    return {
      restantes: p.premios?.length ?? 0,
      tomados: Math.max(0, iniciais - (p.premios?.length ?? 0)),
    };
  });
  return {
    batalhaId: envelope.batalhaId || null,
    tipoBatalha: envelope.tipoBatalha,
    fase: estado.fase,
    turno: estado.turno,
    nomes: estado.jogadores.map((p) => p.nome),
    nomeOponente: envelope.meta?.nomeOponente ||
      estado.jogadores[1]?.nome || null,
    premios,
    pendente: estado.pendente
      ? { tipo: estado.pendente.tipo,
          jogador: estado.pendente.jogador }
      : null,
    jogadorAtual: estado.jogadorAtual,
    versaoJogo: envelope.versaoJogo || null,
    salvoEm: envelope.salvoEm || null,
  };
}
