import { TIPOS_CONHECIDOS_MOTOR } from './tipos-conhecidos.js';

// Oficina de Efeitos: validação básica de um bloco de efeito.
// Um efeito é dado estruturado ligado ao ID da carta, nunca texto traduzido.
export const TRIGGERS = [
  'ativada', 'ao_jogar', 'ao_evoluir', 'inicio_do_turno', 'fim_do_turno',
  'ao_atacar', 'ao_ser_nocauteado', 'ao_receber_dano', 'continuo',
];
export const ACTIONS = [
  'comprar_cartas', 'buscar_no_deck', 'curar', 'dano', 'contadores_de_dano',
  'descartar_energia', 'anexar_energia', 'trocar_pokemon', 'condicao_especial',
  'descartar_carta', 'embaralhar', 'virar_moeda', 'pegar_premio',
];
export const TARGETS = [
  'si_mesmo', 'seu_ativo', 'seu_banco', 'seus_pokemon',
  'ativo_oponente', 'banco_oponente', 'pokemon_oponente', 'jogador', 'oponente',
];

// Retorna lista de erros (vazia = válido).
export function validateEffectBlock(def) {
  const errors = [];
  if (!def || typeof def !== 'object') return ['Efeito vazio ou não é um objeto'];
  if (!def.carta) errors.push('Falta o ID da carta (campo "carta")');
  const bloco = def.habilidade || def.ataque || def.treinador;
  if (!bloco) {
    errors.push('Falta um bloco: "habilidade", "ataque" ou "treinador"');
    return errors;
  }
  if (bloco.gatilho && !TRIGGERS.includes(bloco.gatilho)) {
    errors.push(`Gatilho desconhecido: ${bloco.gatilho}`);
  }
  if (!Array.isArray(bloco.acoes) || bloco.acoes.length === 0) {
    errors.push('O bloco precisa de pelo menos uma ação em "acoes"');
    return errors;
  }
  bloco.acoes.forEach((acao, i) => {
    if (!acao || !ACTIONS.includes(acao.tipo)) {
      errors.push(`Ação ${i + 1}: tipo desconhecido (${acao && acao.tipo})`);
    }
    if (acao && acao.alvo && !TARGETS.includes(acao.alvo)) {
      errors.push(`Ação ${i + 1}: alvo desconhecido (${acao.alvo})`);
    }
    if (acao && 'quantidade' in acao && !(Number.isFinite(acao.quantidade) && acao.quantidade > 0)) {
      errors.push(`Ação ${i + 1}: quantidade precisa ser número positivo`);
    }
  });
  return errors;
}

// Artes alternativas do mesmo Treinador compartilham texto e efeito.
// (efeitos.json já traz a definição em cada arte; este mapa é para os
// textos de Treinador exibidos na leitura.)
export const VARIANTES_MESMO_TEXTO = {
  'me06-125': 'me06-089', 'me06-139': 'me06-089',
  'me06-126': 'me06-090', 'me06-127': 'me06-091', 'me06-128': 'me06-092',
  'me06-130': 'me06-102', 'me06-131': 'me06-103', 'me06-140': 'me06-103',
  'me05-106': 'me05-075', 'me05-108': 'me05-077', 'me05-118': 'me05-077',
  'me05-109': 'me05-078', 'me05-119': 'me05-078', 'me05-111': 'me05-080',
  'me05-112': 'me05-081', 'me05-113': 'me05-082',
};
export function efeitoDaCarta(efeitos, id) {
  return efeitos?.[id] || efeitos?.[VARIANTES_MESMO_TEXTO[id]] || null;
}
// Carta com algo ainda não suportado pelo motor? (v0.4.1: aviso já no
// construtor/coleção/pacote, não só na batalha.) v0.5: me06 e me05 têm
// suporte completo — ataque com texto sem definição, habilidade sem
// definição, Treinador sem efeito estruturado ou Energia Especial sem
// definição continuam marcados (coleções futuras).
// Parâmetro que vazou frase do texto EN p/ dentro da codificação
// (fonte/condicao/custo): "{G} Pokémon", "opponent's Pokémon ex",
// "Cynthia's Pokémon. This attack's damage..." — nenhum nome real
// casa e o efeito morre em silêncio. Reconhecível pela forma, sem
// lista; exceções são nomes legítimos com ponto (Mr. Mime,
// Lt. Surge's Bargain). O validador do gerador
// (tools/gerar-efeitos-auto.mjs) falha a geração nesses casos; aqui é
// a rede de segurança p/ dado que chegue sem passar pelo gerador.
const NOMES_COM_PONTO = new Set(['Mr. Mime', "Lt. Surge's Bargain"]);
export function efeitoTemParametroVazado(eff) {
  let vazado = false;
  const andar = (no) => {
    if (vazado || !no || typeof no !== 'object') return;
    if (Array.isArray(no)) { no.forEach(andar); return; }
    for (const chave of ['fonte', 'condicao', 'custoDescartarCartaNome']) {
      const valor = no[chave];
      if (typeof valor !== 'string') continue;
      const param = valor.includes(':')
        ? valor.slice(valor.indexOf(':') + 1) : valor;
      if (/[{}]/.test(valor) || /opponent/.test(valor) ||
          / Pokémon(\s|$)/.test(valor) ||
          (/\. [A-Z]/.test(valor) && !NOMES_COM_PONTO.has(param)) ||
          /^(?:a|an|the) /.test(param) || / card\b/.test(param)) {
        vazado = true;
        return;
      }
    }
    if (no.reducaoNomeAmbos && /[{}]/.test(no.reducaoNomeAmbos.nome || '')) {
      vazado = true;
      return;
    }
    Object.values(no).forEach(andar);
  };
  andar(eff);
  return vazado;
}
// Tipo de ação/passiva que o motor não conhece (órfão): só dá p/
// reconhecer com o conjunto de conhecidos do motor. A lista canônica
// é o fonte de battle.js, escaneado pelo validador do gerador e pelo
// teste de dados — effects.js não pode importar battle.js (ciclo:
// battle.js importa effects.js) nem duplicar uma lista de 500+ tipos
// que apodrece: a lista gerada tipos-conhecidos.js traz só os
// tipos/bases usados em efeitos.json e validados contra o motor.
// Quem tiver outro conjunto passa em `conhecidos`.
export function efeitoTemOrfao(eff, conhecidos) {
  if (!eff || !conhecidos) return false;
  const conjunto = conhecidos instanceof Set
    ? conhecidos : new Set(conhecidos);
  let orfao = false;
  const andar = (no) => {
    if (orfao || !no || typeof no !== 'object') return;
    if (Array.isArray(no)) { no.forEach(andar); return; }
    if (typeof no.passiva === 'string' &&
        !conjunto.has(no.passiva.split(':')[0].replace(/\d+$/, ''))) {
      orfao = true;
      return;
    }
    for (const acao of no.acoes || []) {
      if (acao?.tipo && !conjunto.has(acao.tipo)) { orfao = true; return; }
    }
    Object.values(no).forEach(andar);
  };
  andar(eff);
  return orfao;
}
export function cartaSemSuporte(card, efeitos,
    conhecidos = TIPOS_CONHECIDOS_MOTOR) {
  if (!card) return false;
  const eff = efeitoDaCarta(efeitos, card.id);
  if (eff && (efeitoTemParametroVazado(eff) ||
      efeitoTemOrfao(eff, conhecidos))) return true;
  if (['Trainer', 'Treinador', 'Entrenador', 'Dresseur', 'Allenatore']
      .includes(card.category)) {
    return !(eff?.treinador || eff?.ferramenta || eff?.fossil);
  }
  if (['Energy', 'Energia', 'Energía', 'Énergie', 'Energie']
      .includes(card.category)) {
    // Energia Básica secreta (sv06.5-098/099) é Básica p/ todas as
    // regras: nome "Basic ... Energy" ou flag basicEnergy basta.
    return !(/^mee-00[1-8]$/.test(card.id) || eff?.energia ||
      card.basicEnergy || /^Basic \w+ Energy$/.test(card.name || ''));
  }
  if ((card.abilities || []).some((a, i) => !eff?.habilidades?.[i])) return true;
  return (card.attacks || []).some((atk, i) =>
    atk.effect && !eff?.ataques?.[String(i)]);
}
export function contarSemSuporte(cartas, cardsById, efeitos) {
  return (cartas || []).reduce((soma, e) =>
    soma + (cartaSemSuporte(cardsById?.[e.id], efeitos) ? e.quantidade : 0), 0);
}
