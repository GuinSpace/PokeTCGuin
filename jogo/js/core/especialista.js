// IA especialista das batalhas aleatórias (núcleo puro, v0.11).
//
// Desenho aprovado pelo Guinsilva: decks básicos da IA de cada tipo
// (mais de um arquétipo por tipo quando possível) em cinco
// dificuldades — Fácil, Médio, Difícil, Experiente e Lendário — com
// recompensa gradualmente maior, seleção de dificuldade e do tipo do
// oponente (tipo aleatório é o padrão) e um nível extra "Nivelado",
// em que a IA monta deck do mesmo nível de força do deck do jogador
// usando qualquer carta do banco de dados (respeitando o formato).
// Dragão é tipo duplo: Pokémon principal Dragão e o restante nos
// tipos das Energias que ele usa. Incolor não é especialista (sem
// deck Normal): entra só como apoio em qualquer deck, junto de carta
// de outro tipo com habilidade interessante ou ataque só Incolor.
// Parte dos decks é focada numa coleção (tema), completada com
// cartas de outras; o pacote normal da recompensa é dessa coleção.
//
// Este módulo é só o núcleo: gerar/avaliar deck e calcular
// recompensa. Pilotagem por dificuldade é do ai.js; telas e save são
// do main.js/save.js. Nada aqui muta a entrada; o rng é injetável
// para os testes serem determinísticos com semente.
//
// Gerador por receita de linhas (não pool amplo): escolhe uma linha
// principal (o arquétipo), uma secundária e apoios, sempre com a
// linha evolutiva completa em quantidades não crescentes para cima,
// ataques principais pagáveis com as Energias do deck e Treinadores
// coerentes (nada de busca de Energia/Pokémon de outro tipo, item de
// Mega sem Mega, dono específico ausente etc.). Carta sem suporte no
// motor (cartaSemSuporte) e carta proibida nunca entram.

import { cardFormats, tiposPresentes } from './format.js';
import { isAceSpec, isBasicEnergyEntry } from './decks.js';
import { cartaSemSuporte } from './effects.js';
import { canonicalEnergyType } from './energy.js';
import { CARTAS_PROIBIDAS_IA } from './ia-proibidas.js';

export { CARTAS_PROIBIDAS_IA };

export const DIFICULDADES = [
  'facil', 'medio', 'dificil', 'experiente', 'lendario', 'nivelado',
];

// 9 tipos jogáveis do especialista: os 8 com Energia Básica própria
// + Dragão (tipo duplo). Sem 'Colorless': não há deck Normal.
export const TIPOS_OPONENTE = [
  'Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
  'Fighting', 'Darkness', 'Metal', 'Dragon',
];

// Tipos de oponente disponíveis num formato (v0.11.3, item 10):
// dos tipos especialistas, só os que existem nas cartas daquele
// formato. Fada não é tipo especialista (sem Energia Básica própria
// no jogo) e não aparece enquanto não houver cartas/Energia dela;
// tipo especialista sem carta no formato também sai da seleção.
export function tiposOponenteDisponiveis(cardsById = {}, formato = 'padrao') {
  const presentes = new Set(tiposPresentes(cardsById, formato));
  const disponiveis = TIPOS_OPONENTE.filter((t) => presentes.has(t));
  return disponiveis.length ? disponiveis : [...TIPOS_OPONENTE];
}

// chancePromo (v0.12.2, pedido dele): chance de ganhar 1 carta promo
// aleatória (svp/mep) ao VENCER, em qualquer batalha da Carreira —
// baixa no Fácil, 100% no Lendário. Valores ajustáveis.
export const RECOMPENSAS_DIFICULDADE = {
  facil: { moedas: 300, pacotes: 1, chanceEspecial: 0, chancePromo: 0.05 },
  medio: { moedas: 400, pacotes: 1, chanceEspecial: 0.05, chancePromo: 0.15 },
  dificil: { moedas: 500, pacotes: 2, chanceEspecial: 0.10, chancePromo: 0.30 },
  experiente: { moedas: 650, pacotes: 2, chanceEspecial: 0.15, chancePromo: 0.60 },
  lendario: { moedas: 900, pacotes: 3, chanceEspecial: 0.25, chancePromo: 1 },
};

// Rival: chance de promo um pouco maior — +10 pontos percentuais
// sobre a faixa, teto 100% (15/25/40/70/100).
export const BONUS_CHANCE_PROMO_RIVAL = 0.10;
export function chancePromoFaixa(faixa, { rival = false } = {}) {
  const base = RECOMPENSAS_DIFICULDADE[faixa];
  if (!base) return 0;
  return Math.min(1, Math.round((base.chancePromo +
    (rival ? BONUS_CHANCE_PROMO_RIVAL : 0)) * 100) / 100);
}

// Pool da promo de recompensa: só promos (svp/mep) legais no
// formato Padrão — promo só do Expandido nunca entra, mesmo se o
// catálogo ganhar uma no futuro (decisão do Guinsilva em
// 2026-12-26; repetição é permitida, sorteio puro sem excluir as
// que ele já tem). Ids ordenados p/ sorteio determinístico com rng.
export function promosDoCatalogo(cardsById = {}) {
  return Object.values(cardsById || {})
    .filter((c) => c?.id && ['svp', 'mep'].includes(c.setId) &&
      cardFormats(c).padrao)
    .map((c) => c.id).sort();
}

// Sorteio da promo (v0.12.2): só na vitória jogada até o fim;
// derrota/desistência nunca. promos = ids (ou objetos com id).
export function sortearPromoRecompensa({
  faixa, vitoria, desistiu = false, rival = false,
  promos = [], rng = Math.random,
} = {}) {
  const chancePromo = chancePromoFaixa(faixa, { rival });
  const ids = (promos || []).map((x) => (typeof x === 'string' ? x : x?.id))
    .filter(Boolean);
  if (!vitoria || desistiu || !ids.length || rng() >= chancePromo) {
    return { chancePromo, promoId: null };
  }
  return { chancePromo, promoId: sortearUm(ids, rng) };
}

// Carta do deck do oponente (v0.12.4, pedido dele): disputar
// contra deck competitivo paga, em vez da promo, 1 carta aleatória
// DO DECK DO OPONENTE com a mesma chance por faixa da tabela.
// Sorteio ponderado pelas cópias no deck (carta com 4 cópias tem 4x
// a chance de uma com 1), excluindo Energias Básicas (grátis, como
// na recompensa de líder planejada). Energia Especial entra.
export function sortearCartaDoDeckOponente({
  faixa, vitoria, desistiu = false, deckOponente = [],
  cardsById = {}, rng = Math.random,
} = {}) {
  const chance = chancePromoFaixa(faixa);
  const pool = [];
  for (const e of deckOponente || []) {
    if (!e?.id || isBasicEnergyEntry(e.id, cardsById[e.id])) continue;
    const qtd = Math.max(0, Math.floor(Number(e.quantidade) || 0));
    for (let i = 0; i < qtd; i++) pool.push(e.id);
  }
  if (!vitoria || desistiu || !pool.length || rng() >= chance) {
    return { chance, cartaOponenteId: null };
  }
  return { chance, cartaOponenteId: sortearUm(pool, rng) };
}

// Rival (v0.11.7): moedas 25% a mais que uma batalha normal contra
// IA na faixa avaliada do deck do rival. Vitória =
// round(base × 1,25) (.5 p/ cima: 650 → 813); derrota = 50% da
// vitória já com os 25%, com o mesmo floor da derrota normal
// (375 → 187). Pacotes e chance de especial seguem a faixa, sem
// bônus. Tabela final: Fácil 375/187, Médio 500/250, Difícil
// 625/312, Experiente 813/406, Lendário 1125/562 (vitória/derrota).
export const BONUS_MOEDAS_RIVAL = 0.25;
export function recompensaRivalFaixa(faixa) {
  const base = RECOMPENSAS_DIFICULDADE[faixa];
  if (!base) return null;
  const moedas = Math.round(base.moedas * (1 + BONUS_MOEDAS_RIVAL));
  return {
    moedas, derrota: Math.floor(moedas / 2),
    pacotes: base.pacotes, chanceEspecial: base.chanceEspecial,
    chancePromo: chancePromoFaixa(faixa, { rival: true }),
  };
}

// Cartas que a IA nunca pode usar: lista oculta única em
// ia-proibidas.js (gerador e rival leem a mesma). Hoje vazia: o
// Incarnate foi corrigido no motor e o Dewgong me03-019 (Wash Out
// sem limite, que fazia a IA repetir a habilidade) foi corrigido
// na pilotagem (ai.js não usa mover-Energia sem limite).

const ENERGIA_BASICA = {
  Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
  Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
  Darkness: 'mee-007', Metal: 'mee-008',
};
const SIMBOLO = {
  Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P',
  Fighting: 'F', Darkness: 'D', Metal: 'M', Colorless: 'C',
  Dragon: 'N', Fairy: 'Y',
};
const TIPO_DO_SIMBOLO = Object.fromEntries(
  Object.entries(SIMBOLO).map(([tipo, simbolo]) => [simbolo, tipo]));

// ---------- utilidades ----------

const ehEx = (card) => /^(ex|EX)$/.test(card?.suffix || '')
  || /\s(ex|EX)$/.test(card?.name || '');
const ehMega = (card) => ehEx(card) && /^Mega\s/i.test(card?.name || '');
const danoAtaque = (ataque) => {
  const dano = parseInt(String(ataque?.damage ?? ''), 10);
  return Number.isFinite(dano) ? dano : 0;
};
const danoMax = (card) => Math.max(0, ...(card?.attacks || []).map(danoAtaque));

function estagio(card) {
  if (!card || card.category !== 'Pokemon') return null;
  const s = String(card.stage || '').replace(/\s+/g, '').toLowerCase();
  if (s === 'basic') return 0;
  if (s === 'stage1') return 1;
  if (s === 'stage2') return 2;
  return card.evolveFrom ? 1 : 0;
}

function entradasDe(cartas) {
  const lista = Array.isArray(cartas) ? cartas : cartas?.cartas;
  const porId = new Map();
  for (const e of lista || []) {
    const id = typeof e === 'string' ? e : e?.id;
    const quantidade = typeof e === 'string'
      ? 1 : Math.max(0, Math.floor(Number(e?.quantidade) || 0));
    if (id && quantidade) porId.set(id, (porId.get(id) || 0) + quantidade);
  }
  return [...porId.entries()].map(([id, quantidade]) => ({ id, quantidade }));
}

function idsDeColecoes(colecoes) {
  return (colecoes || [])
    .map((c) => (typeof c === 'string' ? c : c?.id))
    .filter(Boolean);
}

// Sorteio ponderado determinístico pelo rng injetado: itens com
// peso <= 0 nunca saem. Devolve null se ninguém tem peso.
function sortearPonderado(itens, pesoDe, rng) {
  let total = 0;
  const pesos = itens.map((item) => {
    const peso = Math.max(0, pesoDe(item) || 0);
    total += peso;
    return peso;
  });
  if (!total) return null;
  let alvo = rng() * total;
  for (let i = 0; i < itens.length; i++) {
    alvo -= pesos[i];
    if (alvo < 0) return itens[i];
  }
  return itens[itens.length - 1];
}

const sortearUm = (itens, rng) => (itens.length
  ? itens[Math.min(itens.length - 1, Math.floor(rng() * itens.length))]
  : null);

// ---------- pontuação de força (avaliarDeck) ----------
//
// Simples e explicável, a partir do protótipo offline com dois
// ajustes: o dano é descontado pelo custo do ataque (o Reshiram do
// deck inicial de Fogo, 240 por 4 Energias, não vale o mesmo que 240
// por 2) e Treinador com texto de compra/busca vale mais que um
// genérico. Pokémon: HP/10 + melhor ataque (dano/10 descontado pelo
// custo, +2 se tem efeito) + 4/habilidade + 4 se ex + 2 se Mega
// (líquido: ex entrega 2 Prêmios, Mega 3). Carta "de passagem"
// (evolui para outra do deck) conta metade. Treinador: Apoiador 11,
// Item 9, Ferramenta/Estádio 7, ACE SPEC +7, + até 3 pelo texto.
// Energia Especial 7, Básica 0. Não enxerga sinergia nem Fraqueza;
// desde o ajuste de consistência (pedido do Guinsilva ao ver um
// auto-deck com duas linhas 1/1/1), a força bruta é descontada por
// linha evolutiva frágil (peça única pode estar nos Prêmios e leva
// dois turnos p/ montar), muitas linhas diferentes, singleton
// demais, busca/compra/Doce Raro abaixo do que as evoluções pedem
// e Energia em excesso. Ordena faixas, não promete equilíbrio —
// quem calibra é a simulação IA vs IA.

const FATOR_CUSTO = [1, 1, 0.92, 0.82, 0.72, 0.62];
function valorAtaque(ataque) {
  const custo = (ataque?.cost || []).length;
  const fator = FATOR_CUSTO[Math.min(custo, FATOR_CUSTO.length - 1)];
  return (danoAtaque(ataque) / 8) * fator + (ataque?.effect ? 2 : 0);
}

function bonusTextoTreinador(texto) {
  if (!texto) return 0;
  let bonus = 0;
  if (/draw \d+ cards?|shuffle your hand .*draw/i.test(texto)) bonus += 2;
  if (/search your deck/i.test(texto)) bonus += 2;
  if (/switch (in )?1 of your opponent|attach .*energy|put .*onto your bench/i
    .test(texto)) bonus += 1;
  // Doce Raro: acelera a linha de Estágio 2 (consistência real,
  // mesmo sem comprar/buscar no texto).
  if (/skipping the Stage 1|evolve .*Stage 2/i.test(texto)) bonus += 2;
  return Math.min(4, bonus);
}

function pontuarCartaForca(card, passagem) {
  if (!card || isBasicEnergyEntry(card.id, card)) return 0;
  if (card.category === 'Pokemon') {
    let pontos = (Number(card.hp) || 0) / 8
      + Math.max(0, ...(card.attacks || []).map(valorAtaque))
      + 5 * (card.abilities || []).length
      + (ehEx(card) ? 16 : 0) + (ehMega(card) ? 12 : 0);
    if (passagem?.has(card.name)) pontos *= 0.5;
    return pontos;
  }
  if (card.category === 'Trainer') {
    if (passagem?.has(card.name)) return 5; // fóssil pré-estágio
    const base = { Supporter: 8, Item: 6.5, Tool: 5, Stadium: 5 }[card.trainerType] ?? 6;
    return base + bonusTextoTreinador(card.effect) + (isAceSpec(card) ? 10 : 0);
  }
  return 8; // Energia Especial
}

// Limiares calibrados com os decks iniciais (facil) e com os decks
// gerados/simulações de cada faixa — ver relatório da v0.11.
const LIMIARES_FAIXA = [
  ['lendario', 990],
  ['experiente', 940],
  ['dificil', 855],
  ['medio', 770],
  ['facil', 0],
];

// Consistência estrutural do deck (não sinergia): quantas linhas
// evolutivas ele tenta montar, quão frágil é cada uma (menor
// quantidade da cadeia: 1 = peça única, risco de Prêmio), quantos
// singleton e quanta busca/compra/Doce Raro sustenta isso.
// penalidade entra descontada em avaliarDeck (teto 110).
export function analisarConsistenciaDeck(cartas, { cardsById = {} } = {}) {
  const entradas = entradasDe(cartas);
  const porNome = new Map();
  for (const e of entradas) {
    const card = cardsById[e.id];
    if (!card?.name) continue;
    const atual = porNome.get(card.name) || { card, quantidade: 0 };
    atual.quantidade += e.quantidade;
    // Arte de estágio maior representa o nome (mesmo nome, estágios
    // diferentes não pode esconder a evolução).
    if ((estagio(card) ?? -1) > (estagio(atual.card) ?? -1)) atual.card = card;
    porNome.set(card.name, atual);
  }
  const cadeiaDe = (nome) => {
    const cadeia = [];
    let atual = nome;
    const vistos = new Set();
    while (atual && porNome.has(atual) && !vistos.has(atual)) {
      vistos.add(atual);
      cadeia.push(atual);
      atual = porNome.get(atual).card.evolveFrom;
    }
    return cadeia;
  };
  const raizes = new Map(); // raiz -> { estagioMax, minimo, topo }
  let singletonPokemon = 0;
  let singletonTreinador = 0;
  let buscaCompra = 0;
  let doceRaro = 0;
  let energias = 0;
  let evolucoes = 0;
  for (const { card, quantidade } of porNome.values()) {
    if (isBasicEnergyEntry(card.id, card)) { energias += quantidade; continue; }
    if (card.category === 'Pokemon') {
      if (quantidade === 1) singletonPokemon++;
      const st = estagio(card) ?? 0;
      if (st >= 1) evolucoes += quantidade;
      const cadeia = cadeiaDe(card.name);
      const raiz = cadeia[cadeia.length - 1];
      const info = raizes.get(raiz) || { estagioMax: 0, minimo: Infinity };
      info.estagioMax = Math.max(info.estagioMax, st);
      raizes.set(raiz, info);
    } else if (card.category === 'Trainer') {
      if (quantidade === 1 && !isAceSpec(card)) singletonTreinador++;
      const texto = card.effect || '';
      if (/rare candy|doce raro/i.test(card.name || '')
        || /evolve .*stage 2|evolua .*est[aá]gio 2/i.test(texto)) {
        doceRaro += quantidade;
        buscaCompra += quantidade;
      } else if (/search your deck|draw \d+ cards?|shuffle your hand .*draw|procure no seu baralho|compre \d+ cartas?/i
        .test(texto)) {
        buscaCompra += quantidade;
      }
    } else {
      energias += quantidade;
    }
  }
  // Mínimo da cadeia de cada linha evolutiva (topo presente).
  let linhasEvolucao = 0;
  let linhasEstagio2 = 0;
  let linhas111 = 0;
  let penalidade = 0;
  for (const [raiz, info] of raizes) {
    if (info.estagioMax < 1) continue;
    linhasEvolucao++;
    // Nomes da linha: raiz + quem evolui dela direta/indiretamente.
    const nomesLinha = [...porNome.keys()]
      .filter((nome) => cadeiaDe(nome).at(-1) === raiz);
    const quantidades = nomesLinha
      .map((nome) => porNome.get(nome).quantidade);
    const minimo = Math.min(...quantidades);
    info.minimo = minimo;
    if (info.estagioMax >= 2) {
      linhasEstagio2++;
      if (quantidades.every((q) => q <= 1)) {
        linhas111++; penalidade += 34; // 1/1/1 de verdade
      } else if (minimo <= 1) penalidade += 16; // ex.: 2/2/1
      else if (minimo === 2) penalidade += 12;
    } else if (minimo <= 1) {
      penalidade += 15;
    }
  }
  penalidade += Math.max(0, linhasEvolucao - 2) * 12;
  penalidade += Math.max(0, linhasEstagio2 - 1) * 18;
  penalidade += Math.min(24, Math.max(0, singletonPokemon - 6) * 3);
  penalidade += Math.min(20, Math.max(0, singletonTreinador - 8) * 2);
  const buscaDesejada = evolucoes
    ? 6 + linhasEvolucao * 2 + linhasEstagio2 * 3 : 6;
  penalidade += Math.min(40,
    Math.max(0, buscaDesejada - buscaCompra) * 4);
  penalidade += Math.min(18, Math.max(0, energias - 16) * 3);
  return {
    linhasEvolucao, linhasEstagio2, linhas111,
    singletonPokemon, singletonTreinador,
    buscaCompra, doceRaro, energias, evolucoes,
    penalidade: Math.min(110, Math.round(penalidade)),
  };
}

export function avaliarDeck(cartas, { cardsById = {}, efeitos = null } = {}) {
  const entradas = entradasDe(cartas);
  const nomes = new Set(entradas.map((e) => cardsById[e.id]?.name).filter(Boolean));
  const passagem = new Set(entradas
    .map((e) => cardsById[e.id]?.evolveFrom)
    .filter((nome) => nome && nomes.has(nome)));
  const detalhes = {
    total: 0, pokemon: 0, basicos: 0, ex: 0, mega: 0,
    treinadores: 0, aceSpec: 0, energias: 0, energiasEspeciais: 0,
    pontosPokemon: 0, pontosTreinadores: 0, pontosEnergia: 0,
    semSuporte: 0,
  };
  let pontos = 0;
  for (const e of entradas) {
    const card = cardsById[e.id];
    detalhes.total += e.quantidade;
    if (!card) continue;
    if (efeitos && cartaSemSuporte(card, efeitos)) {
      detalhes.semSuporte += e.quantidade;
    }
    const valor = pontuarCartaForca(card, passagem) * e.quantidade;
    pontos += valor;
    if (isBasicEnergyEntry(e.id, card)) {
      detalhes.energias += e.quantidade;
    } else if (card.category === 'Pokemon') {
      detalhes.pokemon += e.quantidade;
      detalhes.pontosPokemon += valor;
      if (estagio(card) === 0) detalhes.basicos += e.quantidade;
      if (ehEx(card)) detalhes.ex += e.quantidade;
      if (ehMega(card)) detalhes.mega += e.quantidade;
    } else if (card.category === 'Trainer') {
      detalhes.treinadores += e.quantidade;
      detalhes.pontosTreinadores += valor;
      if (isAceSpec(card)) detalhes.aceSpec += e.quantidade;
    } else {
      detalhes.energias += e.quantidade;
      detalhes.energiasEspeciais += e.quantidade;
      detalhes.pontosEnergia += valor;
      if (isAceSpec(card)) detalhes.aceSpec += e.quantidade;
    }
  }
  const consistencia = analisarConsistenciaDeck(entradas, { cardsById });
  detalhes.consistencia = consistencia;
  detalhes.penalidadeConsistencia = consistencia.penalidade;
  pontos = Math.max(0, Math.round(pontos) - consistencia.penalidade);
  for (const chave of ['pontosPokemon', 'pontosTreinadores', 'pontosEnergia']) {
    detalhes[chave] = Math.round(detalhes[chave]);
  }
  const faixa = LIMIARES_FAIXA.find(([, minimo]) => pontos >= minimo)[0];
  return { pontos, faixa, detalhes };
}

// ---------- recompensa ----------

// faixa: faixa de força do deck enfrentado (no Nivelado, a faixa do
// deck do jogador; no Rival, a do deck do rival). Vitória:
// moedas/pacotes da faixa; um dos pacotes pode virar especial com a
// chance da faixa (Fácil 0%), substituindo UM pacote por coleção
// especial aleatória. Pacote normal é da colecaoTema quando o deck
// tinha tema; sem tema, coleção aleatória do Padrão. Derrota: 50%
// das moedas, 0 pacotes. Desistência: 0. rival=true (v0.11.7):
// moedas +25% (ver recompensaRivalFaixa), pacotes/chance iguais.
export function recompensaEspecialista({
  faixa, vitoria, desistiu = false, colecaoTema = null,
  colecoesPadrao = [], colecoesEspeciais = [], rng = Math.random,
  rival = false, promos = [],
  // v0.12.4: competitivo paga carta do deck do oponente no lugar
  // da promo (mesma chance por faixa).
  competitivo = false, deckOponente = [], cardsById = {},
} = {}) {
  const base = RECOMPENSAS_DIFICULDADE[faixa];
  if (!base) throw new Error(`Faixa desconhecida: ${faixa}`);
  const moedasVitoria = rival
    ? recompensaRivalFaixa(faixa).moedas : base.moedas;
  const chancePromo = chancePromoFaixa(faixa, { rival });
  if (desistiu) {
    return { moedas: 0, pacotes: 0, colecoesPacotes: [], especial: false,
      chancePromo, promoId: null, cartaOponenteId: null };
  }
  if (!vitoria) {
    return {
      moedas: Math.floor(moedasVitoria / 2), pacotes: 0,
      colecoesPacotes: [], especial: false, chancePromo, promoId: null,
      cartaOponenteId: null,
    };
  }
  const padrao = idsDeColecoes(colecoesPadrao);
  const especiais = idsDeColecoes(colecoesEspeciais);
  const colecoesPacotes = Array.from({ length: base.pacotes }, () => (
    colecaoTema || sortearUm(padrao, rng) || null
  ));
  let especial = false;
  if (base.chanceEspecial > 0 && especiais.length && colecoesPacotes.length
    && rng() < base.chanceEspecial) {
    colecoesPacotes[colecoesPacotes.length - 1] = sortearUm(especiais, rng);
    especial = true;
  }
  const { promoId, cartaOponenteId } = competitivo
    ? { promoId: null, cartaOponenteId: sortearCartaDoDeckOponente({
        faixa, vitoria, deckOponente, cardsById, rng,
      }).cartaOponenteId }
    : { ...sortearPromoRecompensa({ faixa, vitoria, rival, promos, rng }),
        cartaOponenteId: null };
  return {
    moedas: moedasVitoria, pacotes: base.pacotes, colecoesPacotes, especial,
    chancePromo, promoId, cartaOponenteId,
  };
}

// ---------- índice do catálogo ----------
//
// Uma impressão representativa por nome (a mais forte na pontuação
// interna, com suporte no motor), por formato. As outras impressões
// ficam guardadas para o tema de coleção poder trocar a arte pela da
// coleção focada sem mudar a linha. Cache por identidade dos objetos
// (cardsById + efeitos): gerar dezenas de decks não reindexa.

const cacheIndice = new WeakMap();
const SEM_EFEITOS = {};

function indiceCatalogo(cardsById, efeitos) {
  let porEfeitos = cacheIndice.get(cardsById);
  if (!porEfeitos) {
    porEfeitos = new WeakMap();
    cacheIndice.set(cardsById, porEfeitos);
  }
  const chave = efeitos && typeof efeitos === 'object' ? efeitos : SEM_EFEITOS;
  let indice = porEfeitos.get(chave);
  if (indice) return indice;

  indice = { padrao: new Map(), expandido: new Map() };
  for (const card of Object.values(cardsById || {})) {
    if (!card?.id || !card.name || isBasicEnergyEntry(card.id, card)) continue;
    if (CARTAS_PROIBIDAS_IA.has(card.id)) continue;
    if (efeitos && cartaSemSuporte(card, efeitos)) continue;
    const formatos = cardFormats(card);
    for (const formato of ['padrao', 'expandido']) {
      if (!formatos[formato]) continue;
      const mapa = indice[formato];
      if (!mapa.has(card.name)) mapa.set(card.name, []);
      mapa.get(card.name).push(card);
    }
  }
  for (const formato of ['padrao', 'expandido']) {
    for (const [nome, impressoes] of indice[formato]) {
      impressoes.sort((a, b) => pontuarCartaInterna(b) - pontuarCartaInterna(a)
        || a.id.localeCompare(b.id));
      indice[formato].set(nome, { nome, impressoes, rep: impressoes[0] });
    }
  }
  porEfeitos.set(chave, indice);
  return indice;
}

// Pontuação interna de seleção (não é a força do deck): ordena
// linhas e Treinadores candidatos dentro da receita.
function pontuarCartaInterna(card) {
  if (!card) return 0;
  if (card.category === 'Pokemon') {
    const melhorAtaque = Math.max(0, ...(card.attacks || []).map((a) => (
      danoAtaque(a) / 5 * FATOR_CUSTO[Math.min((a.cost || []).length, 5)]
      + (a.effect ? 4 : 0)
    )));
    return (Number(card.hp) || 0) / 8 + melhorAtaque
      + 7 * (card.abilities || []).length
      + (ehEx(card) ? 10 : 0) + (ehMega(card) ? 6 : 0)
      - (Number(card.retreat) || 0) * 1.5
      + (estagio(card) || 0) * 3;
  }
  if (card.category === 'Trainer') {
    return pontuarTreinador(card);
  }
  return 20; // Energia Especial
}

function pontuarTreinador(card) {
  const texto = card.effect || '';
  let pontos = { Supporter: 34, Item: 30, Tool: 22, Stadium: 20 }[card.trainerType] ?? 24;
  const regras = [
    [/draw (\d+) cards?/i, (m) => 6 + 3 * Number(m[1])],
    [/shuffle your hand .*draw/i, () => 14],
    [/search your deck for .*pokémon/i, () => 13],
    [/search your deck/i, () => 10],
    [/put .*basic pokémon .*onto your bench/i, () => 12],
    [/switch in 1 of your opponent/i, () => 13],
    [/attach .*energy .*from your (hand|discard)/i, () => 10],
    [/search your deck for .*energy/i, () => 8],
    [/switch your active/i, () => 7],
    [/heal \d+ damage/i, () => 6],
    [/from your discard pile into your hand/i, () => 8],
    [/discard .*from your opponent's hand/i, () => 7],
    [/look at the top/i, () => 5],
    // Doce Raro (auditoria deckbuilding 2026-12-28): sem bônus ele
    // ficava fora do pool e NENHUM deck do especialista com linha
    // de Estágio 2 levava Doce Raro. treinadorCoerente só deixa
    // entrar com Estágio 2 no deck, então o bônus é seguro.
    [/skipping the Stage 1/i, () => 18],
    [/flip a coin/i, () => -6],
    [/only if/i, () => -5],
    [/during your first turn/i, () => -4],
  ];
  for (const [padrao, valor] of regras) {
    const m = texto.match(padrao);
    if (m) pontos += valor(m);
  }
  if (isAceSpec(card)) pontos += 16;
  return pontos;
}

// ---------- linhas evolutivas ----------

// Cadeia completa de um topo: [Básico, ..., topo] ou null se algum
// ancestral falta no formato (inclui fóssil pré-estágio: fora, o
// especialista não monta linha de fóssil).
function cadeiaDe(nomeTopo, mapa) {
  const cadeia = [];
  const vistos = new Set();
  let nome = nomeTopo;
  while (nome) {
    if (vistos.has(nome)) return null;
    vistos.add(nome);
    const entrada = mapa.get(nome);
    if (!entrada || entrada.rep.category !== 'Pokemon') return null;
    cadeia.unshift(entrada);
    nome = entrada.rep.evolveFrom || null;
  }
  return cadeia;
}

function tiposDoCusto(ataque) {
  return [...new Set((ataque?.cost || [])
    .map((custo) => canonicalEnergyType(custo))
    .filter((tipo) => tipo && tipo !== 'Colorless'))];
}

// Ataque pagável com as Energias do deck (tiposEnergia + Incolor).
function ataquePagavel(ataque, tiposEnergia) {
  return (ataque?.cost || []).every((custo) => {
    const tipo = canonicalEnergyType(custo);
    return tipo === 'Colorless' || tiposEnergia.includes(tipo);
  });
}

function temAtaquePagavel(card, tiposEnergia) {
  return (card.attacks || []).some((a) => ataquePagavel(a, tiposEnergia));
}

// Habilidade útil SEM atacar, com os recursos deste deck (v0.14.4).
// Antes bastava TER habilidade: o Solgaleo entrou num deck de Água
// porque a habilidade dele busca Energia Metal Básica — que o deck
// não tem — e o ataque de 220 também pedia Metal. Habilidade que
// cita Energia de tipo fora do deck, depende de outro Pokémon
// nomeado, só restringe a carta ou só libera o próprio ataque não
// é apoio: é peso morto.
export function habilidadeUtilSemAtacar(card, tiposEnergia = []) {
  const permitidos = new Set(tiposEnergia);
  return (card?.abilities || []).some((habilidade) => {
    const texto = habilidade?.effect || '';
    if (!texto) return false;
    if (/put this pokémon into play only|can(?:not|'t) be put into play|can use the .* attack/i
      .test(texto)) return false;
    // Habilidade que só melhora o próprio ataque (ex.: Annihilape
    // +120) não funciona sem atacar.
    if (/attacks used by this pokémon do .* more damage/i.test(texto)
      && !/draw|search|heal|switch|prevent|attach|damage counter/i.test(texto)) {
      return false;
    }
    // Energia de tipo que o deck não fornece ("Basic Metal Energy",
    // "provides {M}" etc.).
    for (const m of texto.matchAll(
      /\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Fairy)\s+Energy\b/g)) {
      if (!permitidos.has(m[1])) return false;
    }
    for (const m of texto.matchAll(/\{([A-Z])\}/g)) {
      const tipo = TIPO_DO_SIMBOLO[m[1]];
      if (tipo && tipo !== 'Colorless' && !permitidos.has(tipo)) return false;
    }
    // Depende de outro Pokémon nomeado em campo (ex.: Latios só
    // funciona quando o Mega Latias ex sobe p/ o Ativo).
    if (/when your (?!active|benched)[A-Z][\w' -]+ (?:moves|attacks|is knocked out)/.test(texto)
      || /if you have (?!any|a |an |no )[^.]+ in play/i.test(texto)) return false;
    // Precisa fazer alguma coisa útil por si só.
    return /draw|search|heal|switch|prevent|takes .* less|attach|move .*energy|damage counter|knocked out|retreat|look at the top|put .* (?:hand|bench|deck)|discard .*opponent|more damage|recover|shuffle|can't attack|can(?:not|'t) play/i
      .test(texto);
  });
}

// Utilizável no deck (v0.14.4, regra aprovada): Pokémon de outro
// tipo — e qualquer topo de linha — só entra com ataque pagável
// pelas Energias do deck OU como apoio de habilidade útil sem
// atacar. Atacante de verdade (ex/Mega ou dano 100+) nunca entra
// só pela habilidade: sem ataque pagável ele é um alvo de Prêmios
// que não bate (Pikachu ex pedindo Grama+Metal num deck Elétrico,
// Mega Dragonite ex sem Água/Elétrico no par do Dragão, Steelix/
// Goodra de 150-160 sem a Energia do ataque). Quem sobra pela
// habilidade é apoio de verdade, de dano baixo (Drakloak,
// Tatsugiri, Dragonair...).
export function pokemonUtilizavelNoDeck(card, tiposEnergia = []) {
  if (!card) return false;
  if (temAtaquePagavel(card, tiposEnergia)) return true;
  if (ehEx(card) || danoMax(card) >= 100) return false;
  return habilidadeUtilSemAtacar(card, tiposEnergia);
}

function utilizavel(card, tiposEnergia) {
  return pokemonUtilizavelNoDeck(card, tiposEnergia);
}

// Nota da linha: topo manda, ancestrais pesam pouco, montar linha
// longa custa consistência. Ataque principal impagável derruba a
// nota (a linha pode até entrar pelo ataque menor/habilidade, mas
// não como principal forte).
function notaLinha(cadeia, tiposEnergia) {
  const topo = cadeia[cadeia.length - 1].rep;
  let nota = pontuarCartaInterna(topo);
  for (const entrada of cadeia.slice(0, -1)) {
    nota += pontuarCartaInterna(entrada.rep) * 0.15;
  }
  nota -= (cadeia.length - 1) * 5;
  const ataques = topo.attacks || [];
  if (ataques.length) {
    const principal = ataques.reduce(
      (melhor, a) => (danoAtaque(a) > danoAtaque(melhor) ? a : melhor), ataques[0]);
    if (tiposEnergia && !ataquePagavel(principal, tiposEnergia)) nota -= 35;
  }
  return nota;
}

// ---------- receita por faixa ----------

const RECEITAS = {
  facil: {
    // 16 Energias como as outras faixas (auditoria 2026-12-28):
    // 18-20 Energias travava a mão; o handicap do Fácil já é
    // sem ex/Mega/ACE SPEC e teto de HP/dano.
    pokemon: 20, treinadores: 24, energias: 16,
    exMaxCopias: 0, exMinCopias: 0, mega: 'nao', aceSpec: false, energiasEspeciais: 0,
    hpMax: 180, danoMax: 170, copiasMaxTreinador: 3,
    apoiadoresMax: 9, tau: 7, pularTopo: 1,
  },
  medio: {
    // tau 4 (era 6) e exMax 6 (era 4): avaliava ~740, abaixo do
    // limiar da própria faixa (770) e colado no Fácil; agora ~791.
    pokemon: 20, treinadores: 24, energias: 16,
    exMaxCopias: 6, exMinCopias: 2, mega: 'nao', aceSpec: false, energiasEspeciais: 2,
    hpMax: 999, danoMax: 999, copiasMaxTreinador: 4,
    apoiadoresMax: 11, tau: 4, pularTopo: 0,
  },
  dificil: {
    pokemon: 19, treinadores: 25, energias: 16,
    exMaxCopias: 9, exMinCopias: 6, mega: 'nao', aceSpec: true, energiasEspeciais: 3,
    hpMax: 999, danoMax: 999, copiasMaxTreinador: 4,
    apoiadoresMax: 11, tau: 4, pularTopo: 0,
  },
  experiente: {
    pokemon: 18, treinadores: 26, energias: 16,
    exMaxCopias: 10, exMinCopias: 6, mega: 'principal', aceSpec: true, energiasEspeciais: 3,
    hpMax: 999, danoMax: 999, copiasMaxTreinador: 4,
    apoiadoresMax: 12, tau: 4, pularTopo: 0,
  },
  lendario: {
    pokemon: 18, treinadores: 26, energias: 16,
    exMaxCopias: 12, exMinCopias: 8, mega: 'opcional', aceSpec: true, energiasEspeciais: 4,
    hpMax: 999, danoMax: 999, copiasMaxTreinador: 4,
    apoiadoresMax: 12, tau: 1.5, pularTopo: 0,
  },
};

// Quantidades por posição na cadeia (Básico -> topo), não crescentes
// para cima. papel: 'principal' | 'secundaria' | 'apoio'.
function quantidadesLinha(cadeia, papel, faixa) {
  const topo = cadeia[cadeia.length - 1].rep;
  const forte = faixa === 'lendario' || faixa === 'experiente';
  if (cadeia.length >= 3) {
    if (papel === 'principal') return forte ? [4, 4, 3] : [4, 3, 3];
    if (papel === 'secundaria') return [3, 2, 2];
    // Apoio de Estágio 2 em 2/2/2, não 2/2/1: topo único pode
    // estar nos Prêmios e a linha inteira vira peso morto.
    return [2, 2, 2];
  }
  if (cadeia.length === 2) {
    if (papel === 'principal') {
      if (ehMega(topo)) return forte ? [4, 3] : [3, 2];
      return ehEx(topo) ? [3, 3] : [4, 3];
    }
    if (papel === 'secundaria') return [3, 2];
    return [2, 2];
  }
  // Básico avulso.
  if (papel === 'principal') return [ehEx(topo) ? 3 : 4];
  if (papel === 'secundaria') return [ehEx(topo) ? 2 : 3];
  return [2];
}

// Pokémon pode entrar nesta faixa? (ex/Mega/teto do Fácil)
function pokemonNaFaixa(card, receita) {
  if (ehMega(card) && receita.mega === 'nao') return false;
  if (ehEx(card) && receita.exMaxCopias === 0) return false;
  if ((Number(card.hp) || 0) > receita.hpMax) return false;
  if (danoMax(card) > receita.danoMax) return false;
  return true;
}

// ---------- Treinador coerente ----------

// Donos de Pokémon do catálogo ("N", "Team Rocket", "Ethan"...):
// prefixo dos nomes "Dono's Pokémon". Cache por mapa do índice.
const cacheDonos = new WeakMap();
function donosConhecidos(mapa) {
  if (!mapa || typeof mapa !== 'object') return [];
  let donos = cacheDonos.get(mapa);
  if (!donos) {
    donos = [...new Set([...mapa.keys()]
      .map((nome) => nome.match(/^(.+?)'s /)?.[1]).filter(Boolean))];
    cacheDonos.set(mapa, donos);
  }
  return donos;
}

// Treinador útil neste deck concreto? Fora: símbolo {X} de tipo que
// o deck não usa, fóssil, referência a Tera/Ancient/Future (sem
// marcadores aqui, não dá para garantir alvo), dono específico
// ausente (Team Rocket's, Ethan's...), subconjunto nomeado que o
// deck não tem, item de Mega sem Mega, Bola Amor (só no espelho),
// busca por estágio/ex que o deck não tem e nome citado ausente.
function treinadorCoerente(card, contexto) {
  const texto = card.effect || '';
  if (/play this card as if it were/i.test(texto)) return false;
  if (/fossil|antique/i.test(card.name) || /"Antique"/.test(texto)) return false;
  if (/\b(Tera|Ancient|Future)\b/.test(texto)) return false;
  if (/same name as 1 of your opponent/i.test(texto)) return false;
  const simbolos = [...texto.matchAll(/\{([A-Z])\}/g)].map((m) => m[1]);
  const permitidos = new Set([
    ...contexto.tiposEnergia.map((t) => SIMBOLO[t]), 'C',
  ]);
  if (!simbolos.every((s) => permitidos.has(s))) return false;
  // Tipo escrito por extenso: "Basic Fire Energy", "Darkness Pokémon".
  for (const m of texto.matchAll(
    /\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\s+(Energy|Pokémon)/g)) {
    const tipo = m[1];
    if (m[2] === 'Energy' && tipo !== 'Colorless'
      && !contexto.tiposEnergia.includes(tipo)) return false;
    if (m[2] === 'Pokémon' && tipo !== 'Colorless'
      && !contexto.tiposPokemon.includes(tipo)) return false;
  }
  // Dono específico: "Team Rocket's Pokémon", "Ethan's Pokémon"...
  // O dono sai dos nomes de Pokémon do catálogo (prefixo antes de
  // "'s "): a regex genérica capturava "Benched N" / "Basic Team
  // Rocket" e excluía o Treinador mesmo com o dono no deck.
  for (const dono of donosConhecidos(contexto.mapa)) {
    if (texto.includes(`${dono}'s Pokémon`)
      && !contexto.nomesPokemon.some(
        (nome) => nome.startsWith(`${dono}'s `))) return false;
  }
  // Subconjunto nomeado: has "MT" in its name etc.
  for (const m of texto.matchAll(/has "([^"]+)" in its name|have "([^"]+)" in their name/g)) {
    const trecho = m[1] || m[2];
    if (!contexto.nomesPokemon.some((nome) => nome.includes(trecho))) return false;
  }
  // Nome citado entre aspas que é Pokémon fora do deck.
  for (const m of texto.matchAll(/"([^"]+)"/g)) {
    if (contexto.mapa.has(m[1]) && !contexto.nomesPokemon.includes(m[1])) {
      return false;
    }
  }
  // Mega/ex próprios: menção ao ex do oponente, negação ("isn't a
  // Mega", Poké Pad buscando quem NÃO tem Rule Box) e uso parcial
  // (AZ/Kieran) não são requisito.
  if (!contexto.temMega
    && /your Mega Evolution Pokémon ex|for a Mega Evolution Pokémon ex/
      .test(texto)) return false;
  if (!contexto.temEx
    && /Search your deck for [^.]*Pokémon ex/.test(texto)) return false;
  // Estágio 2: Doce Raro fala "Stage 2 card" (não "Stage 2
  // Pokémon") e escapava do filtro; Dawn busca Básico/Estágio 1/
  // Estágio 2 e continua útil sem Estágio 2 (uso parcial).
  if (!contexto.estagios.has(2)
    && (/skipping the Stage 1/.test(texto)
      || (/Stage 2 Pokémon/.test(texto)
        && !/Basic Pokémon/.test(texto)))) return false;
  if (/Stage 1 Pokémon/.test(texto) && !contexto.estagios.has(1)
    && !/Basic Pokémon/.test(texto)) return false;
  if (/Evolution Pokémon/.test(texto) && contexto.estagios.size <= 1) return false;
  return true;
}

// Energia Especial fornece tipo que o deck usa (ou todo tipo)?
function energiaEspecialUtil(card, tiposEnergia) {
  if (/Team Rocket/.test(card.name)) return false;
  const texto = card.effect || '';
  if (/provides every type/i.test(texto)) return true;
  const simbolos = [...texto.matchAll(/provides \{([A-Z])\}/g)].map((m) => m[1]);
  const tipos = new Set([
    ...(card.types || []).map((t) => canonicalEnergyType(t)).filter(Boolean),
    ...simbolos.map((s) => TIPO_DO_SIMBOLO[s]).filter(Boolean),
  ]);
  if (!tipos.size) return false;
  return [...tipos].some((t) => tiposEnergia.includes(t));
}

// ---------- geração ----------

export function gerarDeckEspecialista({
  cardsById = {}, efeitos = null, dificuldade, tipo = 'aleatorio',
  formato = 'padrao', rng = Math.random, evitarArquetipo = null,
  deckJogador = null, colecoes = [],
} = {}) {
  if (!DIFICULDADES.includes(dificuldade)) {
    throw new Error(`Dificuldade desconhecida: ${dificuldade}`);
  }
  const tipoSolicitado = tipo;
  const tiposDisponiveis = tiposOponenteDisponiveis(cardsById,
    formato === 'expandido' ? 'expandido' : 'padrao');
  let tipoEscolhido;
  if (!tipo || tipo === 'aleatorio') {
    tipoEscolhido = sortearUm(tiposDisponiveis, rng);
  } else {
    tipoEscolhido = canonicalEnergyType(tipo);
    if (!tiposDisponiveis.includes(tipoEscolhido)) {
      throw new Error(`Tipo de oponente inválido (sem deck Incolor): ${tipo}`);
    }
  }

  // Nivelado: faixa = força medida do deck do jogador, gerando nessa
  // faixa com qualquer carta do banco no formato do jogador.
  let faixa = dificuldade;
  let formatoEfetivo = formato === 'expandido' ? 'expandido' : 'padrao';
  if (dificuldade === 'nivelado') {
    if (!deckJogador) {
      throw new Error('Nivelado precisa do deckJogador para medir a faixa');
    }
    faixa = avaliarDeck(deckJogador, { cardsById, efeitos }).faixa;
    const foraDoPadrao = entradasDe(deckJogador).some((e) => {
      const card = cardsById[e.id];
      return card && !isBasicEnergyEntry(e.id, card)
        && !cardFormats(card).padrao && cardFormats(card).expandido;
    });
    if (foraDoPadrao) formatoEfetivo = 'expandido';
  }
  // Nivelado monta otimizado dentro da faixa (qualquer carta do
  // banco, sem os handicaps do Fácil de farmar): é o que deixa o
  // confronto perto de 50% mesmo na faixa facil.
  const receita = dificuldade === 'nivelado'
    ? {
      ...RECEITAS[faixa], pularTopo: 0,
      tau: Math.max(1.2, RECEITAS[faixa].tau - 2.8),
      exMinCopias: Math.min(RECEITAS[faixa].exMaxCopias,
        RECEITAS[faixa].exMinCopias + 2),
      copiasMaxTreinador: 4,
      apoiadoresMax: RECEITAS[faixa].apoiadoresMax + 2,
    }
    : RECEITAS[faixa];
  const indice = indiceCatalogo(cardsById, efeitos);
  const mapa = indice[formatoEfetivo];
  const dragao = tipoEscolhido === 'Dragon';

  // Tema de coleção (~35%): coleção com Pokémon do tipo suficiente
  // no formato. O viés entra na escolha das linhas e das impressões;
  // colecaoTema só é preenchido se a maioria dos Pokémon sair dela.
  let tema = null;
  const colecoesTema = idsDeColecoes(colecoes).filter((id) => id !== 'mee');
  if (colecoesTema.length && rng() < 0.6) {
    const viaveis = colecoesTema.filter((id) => {
      let nomes = 0;
      for (const entrada of mapa.values()) {
        const rep = entrada.rep;
        if (rep.category === 'Pokemon' && (rep.types || []).includes(tipoEscolhido)
          && entrada.impressoes.some((c) => c.setId === id)) nomes++;
      }
      return nomes >= 5;
    });
    tema = sortearUm(viaveis, rng);
  }
  const temTema = (entrada) => tema
    && entrada.impressoes.some((c) => c.setId === tema);

  // Candidatas a linha principal/secundária: topos do tipo que não
  // são ancestral de outro Pokémon do tipo na faixa (o topo da linha
  // é quem ataca; ancestral entra pela cadeia).
  const doTipo = [...mapa.values()].filter((entrada) => {
    const rep = entrada.rep;
    return rep.category === 'Pokemon'
      && (rep.types || []).includes(tipoEscolhido)
      && pokemonNaFaixa(rep, receita);
  });
  const ancestraisDoTipo = new Set(doTipo
    .map((entrada) => entrada.rep.evolveFrom).filter(Boolean));
  let linhas = [];
  for (const entrada of doTipo) {
    if (ancestraisDoTipo.has(entrada.nome)) continue;
    const cadeia = cadeiaDe(entrada.nome, mapa);
    if (!cadeia) continue;
    if (!cadeia.every((e) => pokemonNaFaixa(e.rep, receita))) continue;
    linhas.push({ cadeia, topo: entrada.rep, nome: entrada.nome });
  }
  // Dragão: a linha precisa de um ataque pagável com no máximo 2
  // tipos de Energia (o par do deck); os outros tipos pagam só com
  // a Energia própria + Incolor.
  if (dragao) {
    // Secundária/apoio de Dragão é retestada depois com o par real
    // do deck; aqui só sai quem nem com o par ideal funcionaria.
    linhas = linhas.filter((linha) => (linha.topo.attacks || []).some(
      (a) => tiposDoCusto(a).length <= 2)
      || habilidadeUtilSemAtacar(linha.topo,
        [...new Set((linha.topo.attacks || []).flatMap(tiposDoCusto))]));
  } else {
    linhas = linhas.filter((linha) => utilizavel(linha.topo, [tipoEscolhido]));
  }
  if (!linhas.length) {
    throw new Error(`Sem linhas de ${tipoEscolhido} na faixa ${faixa}`);
  }

  // Par de Energias do Dragão sai dos custos da linha principal;
  // para os demais tipos é só a Energia do tipo.
  const parDragao = (linha) => {
    const pedidos = new Map();
    for (const entrada of linha.cadeia) {
      for (const ataque of entrada.rep.attacks || []) {
        for (const tipoCusto of tiposDoCusto(ataque)) {
          pedidos.set(tipoCusto, (pedidos.get(tipoCusto) || 0)
            + 1 + danoAtaque(ataque) / 100);
        }
      }
    }
    const ordenados = [...pedidos.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([t]) => t);
    // O par nasce do ataque principal do topo (o mais forte pagável
    // com até 2 tipos): ancestral/outro ataque não rouba o lugar da
    // Energia que o arquétipo precisa p/ bater (v0.14.4).
    const ataquePrincipal = (linha.topo.attacks || [])
      .filter((a) => tiposDoCusto(a).length <= 2)
      .sort((a, b) => danoAtaque(b) - danoAtaque(a))[0];
    const par = ataquePrincipal ? tiposDoCusto(ataquePrincipal) : [];
    for (const t of ordenados) {
      if (par.length >= 2) break;
      if (!par.includes(t)) par.push(t);
    }
    // Linha de um tipo só (ou só Incolor): completa o par com o tipo
    // que abre mais linhas de Dragão/apoio pagáveis.
    while (par.length < 2) {
      const candidatos = TIPOS_OPONENTE.filter(
        (t) => t !== 'Dragon' && !par.includes(t));
      const nota = (t) => linhas.filter((linha2) => temAtaquePagavel(
        linha2.topo, [...par, t])).length;
      const melhor = Math.max(...candidatos.map(nota));
      par.push(sortearUm(candidatos.filter((t) => nota(t) === melhor), rng));
    }
    return par;
  };

  const notaComTema = (linha, tiposEnergia) => notaLinha(linha.cadeia, tiposEnergia)
    + (temTema(linha.cadeia[linha.cadeia.length - 1]) ? 18 : 0);

  // Principal: Mega nas faixas altas, ex no Difícil (e de preferência
  // no Médio), qualquer linha no Fácil. Peso decai com a posição no
  // ranking (tau menor = mais otimizado), com viés de tema.
  const escolherPrincipal = () => {
    // Principal é o atacante do arquétipo: precisa bater com as
    // Energias do deck (Dragão: com um par de até 2 tipos). Apoio de
    // habilidade sem ataque pagável nunca vira principal.
    let candidatas = linhas.filter((l) => (dragao
      ? (l.topo.attacks || []).some((a) => tiposDoCusto(a).length <= 2)
      : temAtaquePagavel(l.topo, [tipoEscolhido])));
    if (!candidatas.length) candidatas = linhas;
    if (receita.mega === 'principal') {
      const megas = candidatas.filter((l) => ehMega(l.topo));
      if (megas.length) candidatas = megas;
    } else if (faixa === 'dificil' || faixa === 'lendario') {
      // Lendário: arquétipo forte otimizado — principal ex (Mega ou
      // não; forçar Mega principal enfraqueceu nas simulações).
      const exs = candidatas.filter((l) => ehEx(l.topo));
      if (exs.length) candidatas = exs;
    } else if (faixa === 'medio' && rng() < 0.75) {
      const exs = candidatas.filter((l) => ehEx(l.topo));
      if (exs.length) candidatas = exs;
    }
    if (evitarArquetipo) {
      const semRepetir = candidatas.filter((l) => l.nome !== evitarArquetipo);
      if (semRepetir.length) candidatas = semRepetir;
    }
    if (tema) {
      const doTema = candidatas.filter(
        (l) => temTema(l.cadeia[l.cadeia.length - 1]));
      if (doTema.length) candidatas = doTema;
    }
    const tiposRef = dragao ? null : [tipoEscolhido];
    const ordenadas = [...candidatas]
      .sort((a, b) => notaComTema(b, tiposRef) - notaComTema(a, tiposRef)
        || a.nome.localeCompare(b.nome));
    const pool = ordenadas.slice(receita.pularTopo, receita.pularTopo + 14);
    const escolhida = sortearPonderado(
      pool.length ? pool : ordenadas,
      (linha) => Math.exp(-(pool.length ? pool : ordenadas).indexOf(linha) / receita.tau),
      rng);
    return escolhida;
  };

  const principal = escolherPrincipal();
  const tiposEnergia = dragao ? parDragao(principal) : [tipoEscolhido];
  const arquetipo = principal.nome;

  // Montagem dos Pokémon: principal, secundária, apoios do tipo,
  // Incolor/outro tipo com habilidade ou ataque só Incolor (Dragão:
  // apoio dos tipos das Energias). Tetos: ex por faixa, apoio fora
  // do tipo limitado, Dragão continua sendo o principal.
  const alvoPokemon = receita.pokemon - (dragao ? 2 : 0);
  const escolhidos = new Map(); // nome -> { entrada, quantidade }
  let totalPokemon = 0;
  let copiasEx = 0;
  let copiasForaDoTipo = 0;
  const tetoForaDoTipo = dragao ? Math.floor((alvoPokemon - 1) / 2) : 4;

  const tentarAdicionarLinha = (linha, papel) => {
    const quantidades = quantidadesLinha(linha.cadeia, papel, faixa);
    // Ajusta ao espaço restante sem quebrar a linha nem crescer
    // para cima: corta do topo para baixo mantendo não-crescente.
    let qtds = [...quantidades];
    const soma = () => qtds.reduce((s, n) => s + n, 0);
    while (soma() > alvoPokemon - totalPokemon && soma() > linha.cadeia.length) {
      for (let i = qtds.length - 1; i >= 0; i--) {
        if (qtds[i] > 1 && (i === 0 || qtds[i] <= qtds[i - 1])) {
          qtds[i]--;
          break;
        }
      }
      // Garante não-crescente depois do corte.
      for (let i = 1; i < qtds.length; i++) {
        qtds[i] = Math.min(qtds[i], qtds[i - 1]);
      }
    }
    if (soma() > alvoPokemon - totalPokemon) return false;
    const exDaLinha = linha.cadeia.reduce(
      (s, entrada, i) => s + (ehEx(entrada.rep) ? qtds[i] : 0), 0);
    if (copiasEx + exDaLinha > receita.exMaxCopias && papel !== 'principal') {
      return false;
    }
    const foraDaLinha = linha.cadeia.reduce((s, entrada, i) => s
      + ((entrada.rep.types || []).includes(tipoEscolhido) ? 0 : qtds[i]), 0);
    // Ancestral de outro tipo (Eevee -> Jolteon) não conta como
    // apoio fora do tipo: é parte da linha do tipo.
    const topoDoTipo = (linha.topo.types || []).includes(tipoEscolhido);
    if (!topoDoTipo && copiasForaDoTipo + foraDaLinha > tetoForaDoTipo) {
      return false;
    }
    linha.cadeia.forEach((entrada, i) => {
      const atual = escolhidos.get(entrada.nome);
      const quantidade = Math.max(atual?.quantidade || 0, qtds[i]);
      const diferenca = quantidade - (atual?.quantidade || 0);
      escolhidos.set(entrada.nome, { entrada, quantidade });
      totalPokemon += diferenca;
      if (ehEx(entrada.rep)) copiasEx += diferenca;
      if (!topoDoTipo && !(entrada.rep.types || []).includes(tipoEscolhido)) {
        copiasForaDoTipo += diferenca;
      }
    });
    return true;
  };

  tentarAdicionarLinha(principal, 'principal');

  // Secundária e apoios: ordem sorteada ponderada pela nota.
  const linhasRestantes = linhas
    .filter((linha) => linha.nome !== principal.nome
      && utilizavel(linha.topo, tiposEnergia))
    .map((linha) => ({ linha, nota: notaComTema(linha, tiposEnergia) }))
    .sort((a, b) => b.nota - a.nota || a.linha.nome.localeCompare(b.linha.nome));
  if (tema) {
    linhasRestantes.sort((a, b) => Number(temTema(b.linha.cadeia[b.linha.cadeia.length - 1]))
      - Number(temTema(a.linha.cadeia[a.linha.cadeia.length - 1])));
  }
  if (copiasEx < receita.exMinCopias) {
    linhasRestantes.sort((a, b) => Number(ehEx(b.linha.topo)) - Number(ehEx(a.linha.topo)));
  }
  const ordemSorteada = (itens, tau = receita.tau + 3) => {
    const restantes = [...itens];
    const ordem = [];
    while (restantes.length) {
      const escolhido = sortearPonderado(restantes,
        (item) => Math.exp(-restantes.indexOf(item) / tau), rng);
      ordem.push(escolhido);
      restantes.splice(restantes.indexOf(escolhido), 1);
    }
    return ordem;
  };
  let papel = 'secundaria';
  for (const { linha } of ordemSorteada(linhasRestantes.slice(0, 18))) {
    if (totalPokemon >= alvoPokemon) break;
    if (tentarAdicionarLinha(linha, papel)) papel = 'apoio';
  }

  // Apoio Incolor / outro tipo (Dragão: tipos das Energias): Básico
  // ou linha curta com habilidade ou ataque pagável, na faixa.
  if (totalPokemon < alvoPokemon) {
    const tiposApoio = dragao ? tiposEnergia : ['Colorless'];
    const apoios = [...mapa.values()]
      .filter((entrada) => {
        const rep = entrada.rep;
        if (rep.category !== 'Pokemon' || escolhidos.has(entrada.nome)) return false;
        if (!pokemonNaFaixa(rep, receita)) return false;
        const tipos = rep.types || [];
        const doApoio = tipos.some((t) => tiposApoio.includes(t));
        const outroTipoUtil = !dragao && !tipos.includes(tipoEscolhido)
          && (habilidadeUtilSemAtacar(rep, tiposEnergia)
            || (rep.attacks || []).some((a) => tiposDoCusto(a).length === 0
              && danoAtaque(a) >= 60));
        if (!doApoio && !outroTipoUtil) return false;
        if (ehEx(rep) && copiasEx >= receita.exMaxCopias) return false;
        return utilizavel(rep, tiposEnergia);
      })
      .map((entrada) => ({ entrada, nota: pontuarCartaInterna(entrada.rep)
        + (temTema(entrada) ? 18 : 0) }))
      .sort((a, b) => b.nota - a.nota || a.entrada.nome.localeCompare(b.entrada.nome));
    if (tema) {
      apoios.sort((a, b) => Number(temTema(b.entrada)) - Number(temTema(a.entrada)));
    }
    for (const { entrada } of ordemSorteada(apoios.slice(0, 16))) {
      if (totalPokemon >= alvoPokemon) break;
      const cadeia = cadeiaDe(entrada.nome, mapa);
      if (!cadeia || !cadeia.every((e) => pokemonNaFaixa(e.rep, receita))) continue;
      if (cadeia.some((e) => escolhidos.has(e.nome))) continue;
      tentarAdicionarLinha(
        { cadeia, topo: entrada.rep, nome: entrada.nome }, 'apoio');
    }
  }

  // Completa os Pokémon subindo cópias de Básicos já no deck (até 4,
  // sem passar da quantidade do estágio anterior nas evoluções).
  if (totalPokemon < alvoPokemon) {
    const basicos = [...escolhidos.values()]
      .filter(({ entrada }) => estagio(entrada.rep) === 0)
      .sort((a, b) => Number((b.entrada.rep.types || []).includes(tipoEscolhido))
        - Number((a.entrada.rep.types || []).includes(tipoEscolhido))
        || pontuarCartaInterna(b.entrada.rep)
        - pontuarCartaInterna(a.entrada.rep));
    for (const item of basicos) {
      while (totalPokemon < alvoPokemon && item.quantidade < 4) {
        item.quantidade++;
        totalPokemon++;
        if (ehEx(item.entrada.rep)) copiasEx++;
      }
      if (totalPokemon >= alvoPokemon) break;
    }
  }

  // Garantia prática de Básicos (>= 8 p/ não dar mulligan toda
  // hora): sobe cópia de Básico já no deck; a Energia Básica absorve
  // a diferença no fechamento dos 60.
  let basicosNoDeck = [...escolhidos.values()].reduce(
    (soma, { entrada, quantidade }) => soma
      + (estagio(entrada.rep) === 0 ? quantidade : 0), 0);
  if (basicosNoDeck < 8) {
    const basicos = [...escolhidos.values()]
      .filter(({ entrada }) => estagio(entrada.rep) === 0)
      .sort((a, b) => Number((b.entrada.rep.types || []).includes(tipoEscolhido))
        - Number((a.entrada.rep.types || []).includes(tipoEscolhido))
        || pontuarCartaInterna(b.entrada.rep)
        - pontuarCartaInterna(a.entrada.rep));
    for (const item of basicos) {
      while (basicosNoDeck < 8 && item.quantidade < 4
        && !(ehEx(item.entrada.rep) && copiasEx >= receita.exMaxCopias)) {
        item.quantidade++;
        totalPokemon++;
        basicosNoDeck++;
        if (ehEx(item.entrada.rep)) copiasEx++;
      }
      if (basicosNoDeck >= 8) break;
    }
  }

  // Impressão de cada carta: a do tema quando existe e continua
  // equivalente (mesmo estágio/tipo/ex, pagável, na faixa); senão a
  // representativa. Mesmo nome pode ter impressão de outro tipo/
  // ataque (Ariados Escuridão x Grama, fuzz 2026-12-28): a troca
  // não pode mudar tipos nem evolveFrom, nem perder o ataque
  // pagável que a representativa tinha (utilizavel aceita só
  // habilidade, e o principal precisa bater). Treinador mantém
  // subtipo/ACE SPEC; Energia Especial, os tipos que fornece.
  const escolherImpressao = (entrada) => {
    if (tema) {
      const rep = entrada.rep;
      const mesmosTipos = (c) => JSON.stringify(
        [...(c.types || [])].sort())
        === JSON.stringify([...(rep.types || [])].sort());
      const doTema = entrada.impressoes.find((c) => c.setId === tema
        && c.category === rep.category
        && estagio(c) === estagio(rep)
        && (c.evolveFrom || null) === (rep.evolveFrom || null)
        && mesmosTipos(c)
        && ehEx(c) === ehEx(rep) && ehMega(c) === ehMega(rep)
        && pokemonNaFaixa(c, receita)
        && (c.category !== 'Trainer'
          || (c.trainerType === rep.trainerType
            && isAceSpec(c) === isAceSpec(rep)))
        && (c.category !== 'Pokemon'
          || (utilizavel(c, tiposEnergia)
            && (!temAtaquePagavel(rep, tiposEnergia)
              || temAtaquePagavel(c, tiposEnergia)))));
      if (doTema) return doTema;
    }
    return entrada.rep;
  };

  const cartasPokemon = [...escolhidos.values()].map(({ entrada, quantidade }) => ({
    id: escolherImpressao(entrada).id, quantidade, entrada,
  }));
  const nomesPokemon = cartasPokemon.map(({ entrada }) => entrada.nome);
  const contexto = {
    tiposEnergia,
    tiposPokemon: [...new Set(cartasPokemon.flatMap(
      ({ entrada }) => entrada.rep.types || []))],
    nomesPokemon,
    temMega: cartasPokemon.some(({ entrada }) => ehMega(entrada.rep)),
    temEx: cartasPokemon.some(({ entrada }) => ehEx(entrada.rep)),
    estagios: new Set(cartasPokemon.map(({ entrada }) => estagio(entrada.rep))),
    mapa,
  };

  // Treinadores + Energias Especiais + ACE SPEC.
  const alvoTreinadores = receita.treinadores;
  const treinadoresEscolhidos = new Map(); // nome -> { entrada, quantidade }
  let totalTreinadores = 0;
  let apoiadores = 0;
  const energiasEspeciais = [];

  const candidatosTreinador = [...mapa.values()]
    .filter((entrada) => entrada.rep.category === 'Trainer'
      && treinadorCoerente(entrada.rep, contexto))
    .map((entrada) => ({ entrada, nota: pontuarTreinador(entrada.rep) }))
    .sort((a, b) => b.nota - a.nota || a.entrada.nome.localeCompare(b.entrada.nome));

  // ACE SPEC: o melhor coerente (Treinador ou Energia Especial).
  if (receita.aceSpec) {
    const acesTreinador = candidatosTreinador.filter(
      ({ entrada }) => isAceSpec(entrada.rep));
    const acesEnergia = [...mapa.values()]
      .filter((entrada) => entrada.rep.category === 'Energy'
        && isAceSpec(entrada.rep)
        && energiaEspecialUtil(entrada.rep, tiposEnergia))
      .map((entrada) => ({ entrada, nota: 46 }));
    const aces = [...acesTreinador, ...acesEnergia]
      .sort((a, b) => b.nota - a.nota);
    const ace = sortearPonderado(aces.slice(0, 6),
      (item) => Math.exp(-aces.indexOf(item) / 3), rng);
    if (ace) {
      if (ace.entrada.rep.category === 'Energy') {
        energiasEspeciais.push({ entrada: ace.entrada, quantidade: 1 });
      } else {
        treinadoresEscolhidos.set(ace.entrada.nome,
          { entrada: ace.entrada, quantidade: 1 });
        totalTreinadores++;
      }
    }
  }

  // Energias Especiais do tipo (contam no total de Energias).
  if (receita.energiasEspeciais > 0) {
    const especiais = [...mapa.values()]
      .filter((entrada) => entrada.rep.category === 'Energy'
        && !isAceSpec(entrada.rep)
        && energiaEspecialUtil(entrada.rep, tiposEnergia))
      .sort((a, b) => pontuarCartaInterna(b.rep) - pontuarCartaInterna(a.rep));
    let restantes = receita.energiasEspeciais
      - energiasEspeciais.reduce((s, e) => s + e.quantidade, 0);
    for (const entrada of especiais) {
      if (restantes <= 0) break;
      const quantidade = Math.min(2, restantes);
      energiasEspeciais.push({ entrada, quantidade });
      restantes -= quantidade;
    }
  }

  // Treinadores por subtipo, ponderado pela nota; Fácil pula os
  // melhores e limita cópias/apoiadores (deck de farmar).
  const quotas = {
    Supporter: receita.apoiadoresMax,
    Item: alvoTreinadores,
    Tool: 3,
    Stadium: 2,
  };
  const porSubtipo = { Supporter: 0, Item: 0, Tool: 0, Stadium: 0 };
  const poolTreinador = candidatosTreinador.filter(
    ({ entrada }) => !isAceSpec(entrada.rep));
  const inicioPool = faixa === 'facil' && dificuldade !== 'nivelado' ? 4 : 0;
  const ordemTreinador = ordemSorteada(poolTreinador.slice(inicioPool, inicioPool + 40), receita.tau);
  for (const { entrada, nota } of ordemTreinador) {
    if (totalTreinadores >= alvoTreinadores) break;
    const subtipo = entrada.rep.trainerType;
    if ((porSubtipo[subtipo] ?? 0) >= (quotas[subtipo] ?? 2)) continue;
    let copias = nota >= 52 ? 4 : nota >= 44 ? 3 : 2;
    copias = Math.min(copias, receita.copiasMaxTreinador,
      alvoTreinadores - totalTreinadores);
    if (subtipo === 'Supporter') {
      copias = Math.min(copias, receita.apoiadoresMax - apoiadores);
    }
    if (copias <= 0) continue;
    treinadoresEscolhidos.set(entrada.nome, { entrada, quantidade: copias });
    totalTreinadores += copias;
    porSubtipo[subtipo] = (porSubtipo[subtipo] || 0) + copias;
    if (subtipo === 'Supporter') apoiadores += copias;
  }
  // Se faltar Treinador (pool curto), sobe cópias até 4 dos já
  // escolhidos respeitando apoiadores; o resto vira Energia Básica.
  if (totalTreinadores < alvoTreinadores) {
    for (const item of treinadoresEscolhidos.values()) {
      while (totalTreinadores < alvoTreinadores && item.quantidade < 4
        && !isAceSpec(item.entrada.rep)) {
        if (item.entrada.rep.trainerType === 'Supporter'
          && apoiadores >= receita.apoiadoresMax) break;
        item.quantidade++;
        totalTreinadores++;
        if (item.entrada.rep.trainerType === 'Supporter') apoiadores++;
      }
      if (totalTreinadores >= alvoTreinadores) break;
    }
  }

  // Acerto do Doce Raro (auditoria deckbuilding 2026-12-28):
  // deck com linha de Estágio 2 leva Doce Raro de verdade (até 3,
  // teto da faixa), trocando pelo Treinador mais fraco que não é
  // busca/compra. Só a nota não bastava: ele perdia o pool p/
  // Apoiador de compra em toda faixa acima do Fácil.
  if (contexto.estagios.has(2)) {
    const doce = candidatosTreinador.find(({ entrada }) =>
      /skipping the Stage 1/.test(entrada.rep.effect || ''));
    if (doce) {
      const querer = Math.min(3, receita.copiasMaxTreinador);
      let atual = treinadoresEscolhidos.get(doce.entrada.nome);
      while ((atual?.quantidade || 0) < querer) {
        if (totalTreinadores >= alvoTreinadores) {
          const removivel = [...treinadoresEscolhidos.values()]
            .filter((item) => item.quantidade > 0
              && item.entrada.nome !== doce.entrada.nome
              && !isAceSpec(item.entrada.rep))
            .sort((a, b) => {
              const busca = (item) => /search your deck|draw \d+ cards?|shuffle your hand .*draw/i
                .test(item.entrada.rep.effect || '') ? 1 : 0;
              return busca(a) - busca(b)
                || pontuarTreinador(a.entrada.rep)
                - pontuarTreinador(b.entrada.rep);
            })[0];
          if (!removivel) break;
          removivel.quantidade--;
          totalTreinadores--;
          if (!removivel.quantidade) {
            treinadoresEscolhidos.delete(removivel.entrada.nome);
          }
        }
        if (!atual) {
          atual = { entrada: doce.entrada, quantidade: 0 };
          treinadoresEscolhidos.set(doce.entrada.nome, atual);
        }
        atual.quantidade++;
        totalTreinadores++;
      }
    }
  }

  // Energias Básicas completam os 60; Dragão reparte proporcional
  // aos custos dos Pokémon do deck, com mínimo dos dois tipos.
  const totalEspeciais = energiasEspeciais.reduce((s, e) => s + e.quantidade, 0);
  const basicasTotal = 60 - totalPokemon - totalTreinadores - totalEspeciais;
  const cartasEnergia = energiasEspeciais.map(({ entrada, quantidade }) => ({
    id: escolherImpressao(entrada).id, quantidade,
  }));
  if (dragao) {
    const pedidos = new Map(tiposEnergia.map((t) => [t, 0]));
    for (const { entrada, quantidade } of cartasPokemon) {
      const ataques = (entrada.rep.attacks || [])
        .filter((a) => ataquePagavel(a, tiposEnergia));
      const principalAtaque = ataques.sort(
        (a, b) => danoAtaque(b) - danoAtaque(a))[0];
      for (const tipoCusto of principalAtaque?.cost || []) {
        const tipo = canonicalEnergyType(tipoCusto);
        if (pedidos.has(tipo)) pedidos.set(tipo, pedidos.get(tipo) + quantidade);
      }
    }
    const somaPedidos = [...pedidos.values()].reduce((s, n) => s + n, 0) || 1;
    let alocadas = 0;
    tiposEnergia.forEach((tipo, i) => {
      const quantidade = i === tiposEnergia.length - 1
        ? basicasTotal - alocadas
        : Math.min(basicasTotal - 3, Math.max(3,
          Math.round(basicasTotal * pedidos.get(tipo) / somaPedidos)));
      alocadas += quantidade;
      if (quantidade > 0) {
        cartasEnergia.push({ id: ENERGIA_BASICA[tipo], quantidade });
      }
    });
  } else if (basicasTotal > 0) {
    cartasEnergia.push({ id: ENERGIA_BASICA[tipoEscolhido], quantidade: basicasTotal });
  }

  const cartas = [
    ...cartasPokemon.map(({ id, quantidade }) => ({ id, quantidade })),
    ...[...treinadoresEscolhidos.values()].map(({ entrada, quantidade }) => ({
      id: escolherImpressao(entrada).id, quantidade,
    })),
    ...cartasEnergia,
  ].filter((e) => e.quantidade > 0);

  // Tema só conta se a maioria dos Pokémon (em cópias) é da coleção.
  let colecaoTema = null;
  if (tema && totalPokemon > 0) {
    const doTema = cartasPokemon.reduce((s, { id, quantidade }) => s
      + (cardsById[id]?.setId === tema ? quantidade : 0), 0);
    if (doTema / totalPokemon >= 0.5) colecaoTema = tema;
  }

  const avaliacao = avaliarDeck(cartas, { cardsById, efeitos });
  return {
    cartas,
    tipo: tipoEscolhido,
    tipoSolicitado,
    dificuldade,
    faixa,
    arquetipo,
    colecaoTema,
    energiasTipos: [...tiposEnergia],
    pontos: avaliacao.pontos,
    formato: formatoEfetivo,
  };
}
