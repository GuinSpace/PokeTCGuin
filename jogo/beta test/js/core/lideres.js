// Líderes de ginásio (clone beta test — núcleo puro).
//
// Regras desta versão de teste:
// - Um líder por tipo especialista (os 9 de TIPOS_OPONENTE; sem
//   líder Incolor, igual ao especialista: Incolor é cobertura).
// - Desbloqueio: 5 vitórias contra aquele tipo em batalha
//   aleatória (contador persistente no save beta, em
//   carreira.lideres.vitoriasPorTipo). Revanche não conta (senão
//   dava para farmar as 5 no mesmo deck) e vitória contra líder/
//   rival/espelho/competitivo também não: só a aleatória nova,
//   com o tipo do oponente conhecido (Lendário/Nivelado-lendário
//   sorteia deck competitivo sem tipo gravado e não conta).
// - Dificuldades do líder em sequência facil -> medio -> dificil
//   -> experiente -> lendario: a primeira nasce liberada com o
//   líder e vencer uma libera a próxima. Dificuldade já vencida
//   pode ser rejogada.
// - Medalha na primeira vitória contra o líder (uma por tipo),
//   gravada em carreira.medalhas e no progresso do líder.
// - Recompensa escalando com a dificuldade: vitória no Fácil
//   1000 moedas + 3 pacotes + 1 carta do deck do líder; derrota
//   jogada até o fim 250 moedas no Fácil. Desistência paga 0,
//   igual ao resto da Carreira (anti-farm).
// - Deck do líder: gerador especialista existente com o tipo do
//   líder e a dificuldade escolhida (tema do tipo + apoio/
//   cobertura Incolor do próprio gerador). Lendário do líder NÃO
//   sorteia deck competitivo (isso é da batalha aleatória): usa
//   a receita lendario do gerador, p/ o deck continuar do tipo.
//
// Nada aqui muta a entrada, exceto as funções registrar*, que
// mutam de propósito o arquivo de carreira recebido (mesmo
// contrato de applyBattleReward em save.js) e nunca lançam por
// save malformado: saneiam o que encontram.

import {
  TIPOS_OPONENTE, gerarDeckEspecialista,
} from './especialista.js';
import { isAceSpec, isBasicEnergyEntry } from './decks.js';
import { cartaSemSuporte } from './effects.js';
import { cardFormats } from './format.js';
import { canonicalEnergyType } from './energy.js';

export const TIPOS_LIDER = [...TIPOS_OPONENTE];
export const VITORIAS_PARA_DESBLOQUEAR_LIDER = 5;
export const DIFICULDADES_LIDER = [
  'facil', 'medio', 'dificil', 'experiente', 'lendario',
];

// Vitória: moedas/pacotes + 1 carta do deck do líder (sempre).
// Derrota: só moedas. Escala razoável sobre a base aprovada
// (1000 + 3 pacotes / 250): moedas sobem ~25-67% por degrau e
// pacotes ganham +1 no Difícil e +1 no Lendário.
export const RECOMPENSAS_LIDER = {
  facil: { moedas: 1000, pacotes: 3, derrota: 250 },
  medio: { moedas: 1250, pacotes: 3, derrota: 300 },
  dificil: { moedas: 1500, pacotes: 4, derrota: 350 },
  experiente: { moedas: 2000, pacotes: 4, derrota: 450 },
  lendario: { moedas: 2500, pacotes: 5, derrota: 600 },
};

const ehObjeto = (v) => Boolean(v) && typeof v === 'object' &&
  !Array.isArray(v);
const inteiroNaoNegativo = (v) => (typeof v === 'number' &&
  Number.isFinite(v)
  ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(v)))
  : 0);
const dataValida = (v) => (typeof v === 'string' &&
  !Number.isNaN(Date.parse(v)) ? v : null);

export function estadoLideresVazio() {
  return { vitoriasPorTipo: {}, progresso: {} };
}

// Saneia carreira.lideres vindo do save (pode faltar, vir de
// save anterior ao beta ou editado à mão). Devolve objeto novo,
// só com tipos/dificuldades conhecidos. Vencida fora de ordem
// (ex.: medio sem facil, save editado) é preservada como
// vencida, mas a liberação continua sendo pela sequência: a
// próxima liberada é a primeira não vencida depois da maior
// vencida em sequência a partir do facil.
export function normalizarLideres(bruto) {
  const base = ehObjeto(bruto) ? bruto : {};
  const vitoriasPorTipo = {};
  for (const tipo of TIPOS_LIDER) {
    const n = inteiroNaoNegativo(base.vitoriasPorTipo?.[tipo]);
    if (n) vitoriasPorTipo[tipo] = n;
  }
  const progresso = {};
  for (const tipo of TIPOS_LIDER) {
    const p = base.progresso?.[tipo];
    if (!ehObjeto(p)) continue;
    const vencidas = DIFICULDADES_LIDER.filter(
      (d) => Array.isArray(p.vencidas) && p.vencidas.includes(d));
    progresso[tipo] = {
      vencidas,
      medalhaEm: dataValida(p.medalhaEm),
      vitorias: inteiroNaoNegativo(p.vitorias),
      derrotas: inteiroNaoNegativo(p.derrotas),
    };
  }
  return { vitoriasPorTipo, progresso };
}

function lideresDaCarreira(careerFile) {
  const carreira = ehObjeto(careerFile?.carreira)
    ? careerFile.carreira : (careerFile.carreira = {});
  carreira.lideres = normalizarLideres(carreira.lideres);
  return carreira.lideres;
}

export function vitoriasAleatoriasContraTipo(careerFile, tipo) {
  return inteiroNaoNegativo(
    normalizarLideres(careerFile?.carreira?.lideres)
      .vitoriasPorTipo[tipo]);
}

export function liderDesbloqueado(careerFile, tipo) {
  return TIPOS_LIDER.includes(tipo) &&
    vitoriasAleatoriasContraTipo(careerFile, tipo) >=
      VITORIAS_PARA_DESBLOQUEAR_LIDER;
}

// Resumo de um líder p/ a tela: contador, desbloqueio, medalha
// e o estado de cada dificuldade da sequência.
export function resumoLider(careerFile, tipo) {
  const lideres = normalizarLideres(careerFile?.carreira?.lideres);
  const vitoriasAleatorias =
    inteiroNaoNegativo(lideres.vitoriasPorTipo[tipo]);
  const desbloqueado = TIPOS_LIDER.includes(tipo) &&
    vitoriasAleatorias >= VITORIAS_PARA_DESBLOQUEAR_LIDER;
  const progresso = lideres.progresso[tipo] || {
    vencidas: [], medalhaEm: null, vitorias: 0, derrotas: 0,
  };
  // Sequência: facil liberada com o líder; cada uma libera a
  // seguinte ao ser vencida. Vencida sempre pode rejogar.
  let anteriorVencida = desbloqueado;
  const dificuldades = DIFICULDADES_LIDER.map((dificuldade) => {
    const vencida = progresso.vencidas.includes(dificuldade);
    const liberada = desbloqueado && (anteriorVencida || vencida);
    anteriorVencida = vencida;
    return { dificuldade, liberada, vencida };
  });
  return {
    tipo,
    vitoriasAleatorias,
    faltam: Math.max(0,
      VITORIAS_PARA_DESBLOQUEAR_LIDER - vitoriasAleatorias),
    desbloqueado,
    medalha: Boolean(progresso.medalhaEm),
    medalhaEm: progresso.medalhaEm,
    vitorias: progresso.vitorias,
    derrotas: progresso.derrotas,
    dificuldades,
    // Próxima da sequência ainda não vencida (null = zerou tudo
    // ou líder ainda bloqueado).
    proximaDificuldade: desbloqueado
      ? (dificuldades.find((d) => d.liberada && !d.vencida)
          ?.dificuldade || null)
      : null,
  };
}

export function dificuldadeLiderLiberada(careerFile, tipo,
    dificuldade) {
  return resumoLider(careerFile, tipo).dificuldades
    .some((d) => d.dificuldade === dificuldade && d.liberada);
}

// Vitória em batalha aleatória nova contra o tipo: +1 no
// contador. Devolve se ESTA vitória desbloqueou o líder.
export function registrarVitoriaAleatoriaLider(careerFile, {
  tipoOponente = null, tipoBatalha = 'aleatoria',
  vitoria = false, desistiu = false, revanche = false,
} = {}) {
  const resultado = { contou: false, desbloqueou: false,
    tipo: tipoOponente, vitorias: 0 };
  if (!careerFile || tipoBatalha !== 'aleatoria' || !vitoria ||
      desistiu || revanche || !TIPOS_LIDER.includes(tipoOponente)) {
    return resultado;
  }
  const lideres = lideresDaCarreira(careerFile);
  const antes = inteiroNaoNegativo(
    lideres.vitoriasPorTipo[tipoOponente]);
  lideres.vitoriasPorTipo[tipoOponente] = antes + 1;
  resultado.contou = true;
  resultado.vitorias = antes + 1;
  resultado.desbloqueou =
    antes < VITORIAS_PARA_DESBLOQUEAR_LIDER &&
    antes + 1 >= VITORIAS_PARA_DESBLOQUEAR_LIDER;
  return resultado;
}

// Resultado de uma batalha contra o líder: progresso, medalha
// da primeira vitória e próxima dificuldade liberada. Derrota
// (jogada até o fim) conta derrota; desistência não conta nada
// (nem vitória, nem derrota, nem medalha). Vitória fora da
// sequência liberada (revanche antiga, save editado) registra a
// vencida igual: quem venceu, venceu.
export function registrarResultadoLider(careerFile, {
  tipo = null, dificuldade = null, vitoria = false,
  desistiu = false, agora = new Date(),
} = {}) {
  const resultado = { registrou: false, medalhaNova: false,
    proximaDesbloqueada: null, tipo, dificuldade };
  if (!careerFile || !TIPOS_LIDER.includes(tipo) ||
      !DIFICULDADES_LIDER.includes(dificuldade) || desistiu) {
    return resultado;
  }
  const carreira = careerFile.carreira;
  const lideres = lideresDaCarreira(careerFile);
  const progresso = lideres.progresso[tipo] || (lideres.progresso[tipo] = {
    vencidas: [], medalhaEm: null, vitorias: 0, derrotas: 0,
  });
  resultado.registrou = true;
  if (!vitoria) {
    progresso.derrotas++;
    return resultado;
  }
  const liberadasAntes = new Set(resumoLider(careerFile, tipo)
    .dificuldades.filter((d) => d.liberada)
    .map((d) => d.dificuldade));
  progresso.vitorias++;
  if (!progresso.vencidas.includes(dificuldade)) {
    progresso.vencidas = DIFICULDADES_LIDER.filter(
      (d) => d === dificuldade || progresso.vencidas.includes(d));
  }
  if (!progresso.medalhaEm) {
    progresso.medalhaEm = agora.toISOString();
    resultado.medalhaNova = true;
    if (!Array.isArray(carreira.medalhas)) carreira.medalhas = [];
    const id = `lider-${tipo}`;
    if (!carreira.medalhas.some((m) => m?.id === id)) {
      carreira.medalhas.push({
        id, tipo: 'lider-ginasio', tipoPokemon: tipo,
        obtidaEm: progresso.medalhaEm,
      });
    }
  }
  resultado.proximaDesbloqueada = resumoLider(careerFile, tipo)
    .dificuldades.find((d) => d.liberada && !d.vencida &&
      !liberadasAntes.has(d.dificuldade))?.dificuldade || null;
  return resultado;
}

// Carta do deck do líder: 1 carta aleatória do deck dele,
// ponderada pelas cópias, sem Energia Básica (grátis). Ao
// contrário da carta do competitivo (chance por faixa), aqui é
// garantida na vitória.
export function sortearCartaDeckLider({
  deckOponente = [], cardsById = {}, rng = Math.random,
} = {}) {
  const pool = [];
  for (const e of deckOponente || []) {
    if (!e?.id || isBasicEnergyEntry(e.id, cardsById[e.id])) continue;
    const qtd = Math.max(0, Math.floor(Number(e.quantidade) || 0));
    for (let i = 0; i < qtd; i++) pool.push(e.id);
  }
  if (!pool.length) return null;
  const sorteio = Number(rng());
  const indice = Number.isFinite(sorteio)
    ? Math.max(0, Math.min(pool.length - 1,
        Math.floor(sorteio * pool.length)))
    : 0;
  return pool[indice];
}

// Recompensa pronta p/ applyBattleReward (save.js): moedas,
// pacotes (coleções já resolvidas: tema do deck do líder ou
// coleção padrão aleatória) e a carta do deck do líder em
// cartaOponenteId (creditada direto na coleção, como a do
// competitivo). Desistência zera tudo.
export function recompensaLider({
  dificuldade, vitoria, desistiu = false, deckOponente = [],
  cardsById = {}, colecaoTema = null, colecoesPadrao = [],
  rng = Math.random,
} = {}) {
  const base = RECOMPENSAS_LIDER[dificuldade];
  if (!base) throw new Error(`Dificuldade de líder desconhecida: ${dificuldade}`);
  if (desistiu) {
    return { moedas: 0, pacotes: 0, colecoesPacotes: [],
      cartaOponenteId: null };
  }
  if (!vitoria) {
    return { moedas: base.derrota, pacotes: 0,
      colecoesPacotes: [], cartaOponenteId: null };
  }
  const padrao = (colecoesPadrao || [])
    .map((c) => (typeof c === 'string' ? c : c?.id))
    .filter(Boolean);
  const colecoesPacotes = Array.from({ length: base.pacotes }, () => {
    if (colecaoTema) return colecaoTema;
    if (!padrao.length) return null;
    const sorteio = Number(rng());
    const indice = Number.isFinite(sorteio)
      ? Math.max(0, Math.min(padrao.length - 1,
          Math.floor(sorteio * padrao.length)))
      : 0;
    return padrao[indice];
  }).filter(Boolean);
  return {
    moedas: base.moedas,
    pacotes: colecoesPacotes.length,
    colecoesPacotes,
    cartaOponenteId: sortearCartaDeckLider({
      deckOponente, cardsById, rng }),
  };
}

// Cobertura Incolor de verdade: o gerador especialista só põe
// apoio Incolor se sobrar espaço depois das linhas do tipo
// (medido no catálogo real: deck com ≥2 cópias Incolor é raro,
// 0-9 em 30 gerações conforme tipo/faixa). Então, se o deck
// gerado veio sem cobertura, troca 2 cópias de um Treinador
// repetido (nunca ACE SPEC, nunca a única cópia) por 2 cópias
// de um Básico Incolor com ataque pagável pelas Energias do
// deck, sem suporte nunca entra e respeitando o teto da faixa
// (Fácil: sem ex, HP/dano limitados; cobertura nunca é ex/Mega).
// Sem candidato ou sem Treinador removível, vale o deck gerado.
function garantirCoberturaIncolor(gerado, {
  cardsById, efeitos, dificuldade, formato, rng,
}) {
  const cartas = gerado.cartas.map((e) => ({ ...e }));
  const nomesNoDeck = new Set(cartas
    .map((e) => cardsById[e.id]?.name).filter(Boolean));
  const tiposEnergia = gerado.energiasTipos || [];
  const dano = (a) => {
    const n = parseInt(String(a?.damage ?? ''), 10);
    return Number.isFinite(n) ? n : 0;
  };
  const pagavel = (card) => (card.attacks || []).some((a) =>
    dano(a) > 0 && (a.cost || []).every((custo) => {
      const t = canonicalEnergyType(custo);
      return t === 'Colorless' || tiposEnergia.includes(t);
    }));
  const candidatos = Object.values(cardsById || {})
    .filter((card) => card?.category === 'Pokemon' &&
      (card.types || []).includes('Colorless') &&
      String(card.stage || '').replace(/\s+/g, '').toLowerCase() === 'basic' &&
      !/^(ex|EX)$/.test(card.suffix || '') &&
      !/\s(ex|EX)$/.test(card.name || '') &&
      !nomesNoDeck.has(card.name) &&
      cardFormats(card)[formato === 'expandido' ? 'expandido' : 'padrao'] &&
      !(efeitos && cartaSemSuporte(card, efeitos)) &&
      pagavel(card) &&
      (dificuldade !== 'facil' ||
        ((Number(card.hp) || 0) <= 180 &&
          Math.max(0, ...(card.attacks || []).map(dano)) <= 170)))
    // Uma impressão por nome (a de maior HP/dano).
    .sort((a, b) => (Number(b.hp) || 0) - (Number(a.hp) || 0))
    .filter((card, i, lista) =>
      lista.findIndex((c) => c.name === card.name) === i)
    .sort((a, b) => Math.max(0, ...(b.attacks || []).map(dano)) -
      Math.max(0, ...(a.attacks || []).map(dano)) ||
      (Number(b.hp) || 0) - (Number(a.hp) || 0) ||
      a.name.localeCompare(b.name));
  if (!candidatos.length) return gerado;
  const pool = candidatos.slice(0, 8);
  const sorteio = Number(rng());
  const cobertura = pool[Number.isFinite(sorteio)
    ? Math.max(0, Math.min(pool.length - 1,
        Math.floor(sorteio * pool.length)))
    : 0];
  // Treinador removível: Item repetido primeiro, depois
  // Ferramenta/Estádio, Apoiador por último; maior quantidade.
  const ordemSubtipo = { Item: 0, Tool: 1, Stadium: 2, Supporter: 3 };
  const removivel = cartas
    .filter((e) => {
      const card = cardsById[e.id];
      return card?.category === 'Trainer' && e.quantidade >= 2 &&
        !isAceSpec(card);
    })
    .sort((a, b) =>
      (ordemSubtipo[cardsById[a.id].trainerType] ?? 4) -
        (ordemSubtipo[cardsById[b.id].trainerType] ?? 4) ||
      b.quantidade - a.quantidade)[0];
  if (!removivel) return gerado;
  removivel.quantidade -= 2;
  const cartasFinais = cartas.filter((e) => e.quantidade > 0);
  cartasFinais.push({ id: cobertura.id, quantidade: 2 });
  return { ...gerado, cartas: cartasFinais,
    coberturaIncolor: cobertura.id };
}

// Deck do líder pelo gerador especialista existente: tema do
// tipo + cobertura Incolor garantida (acima). Tenta algumas
// gerações e fica com a primeira já com Pokémon Incolor
// (≥2 cópias); sem nenhuma, garante a cobertura por troca na
// melhor tentativa.
export function gerarDeckLider({
  cardsById = {}, efeitos = null, tipo, dificuldade,
  formato = 'padrao', colecoes = [], rng = Math.random,
  tentativas = 6,
} = {}) {
  if (!TIPOS_LIDER.includes(tipo)) {
    throw new Error(`Tipo de líder inválido: ${tipo}`);
  }
  if (!DIFICULDADES_LIDER.includes(dificuldade)) {
    throw new Error(`Dificuldade de líder desconhecida: ${dificuldade}`);
  }
  const contar = (cartas, tipoPokemon) => (cartas || [])
    .reduce((soma, e) => {
      const card = cardsById[e.id];
      return soma + (card?.category === 'Pokemon' &&
        (card.types || []).includes(tipoPokemon)
        ? Math.max(0, Math.floor(Number(e.quantidade) || 0)) : 0);
    }, 0);
  let melhor = null;
  let melhorNota = null;
  const totalTentativas =
    Math.max(1, Math.floor(Number(tentativas) || 1));
  for (let i = 0; i < totalTentativas; i++) {
    const gerado = gerarDeckEspecialista({
      cardsById, efeitos, dificuldade, tipo, formato,
      colecoes, rng,
    });
    const incolor = contar(gerado.cartas, 'Colorless');
    const doTipo = contar(gerado.cartas, tipo);
    const nota = [incolor >= 2 ? 1 : 0, incolor, doTipo];
    if (!melhorNota || nota.some((n, k) => n !== melhorNota[k] &&
        n > melhorNota[k] &&
        nota.slice(0, k).every((m, j) => m === melhorNota[j]))) {
      melhor = { ...gerado, copiasIncolor: incolor,
        copiasDoTipo: doTipo };
      melhorNota = nota;
    }
    if (incolor >= 2) break;
  }
  if (melhor.copiasIncolor < 2) {
    melhor = garantirCoberturaIncolor(melhor, {
      cardsById, efeitos, dificuldade, formato, rng });
    melhor.copiasIncolor = contar(melhor.cartas, 'Colorless');
    melhor.copiasDoTipo = contar(melhor.cartas, tipo);
  }
  return melhor;
}
