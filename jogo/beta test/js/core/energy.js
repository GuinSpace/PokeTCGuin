// Símbolos de Energia com a fonte ptcg-font (Limitless TCG), empacotada
// localmente em jogo/fonts/ para funcionar offline.
// Mapeamento de glifos da fonte (letra maiúscula = símbolo do tipo):
// G Grama, R Fogo, W Água, L Elétrico, P Psíquico, F Lutador,
// D Sombrio, M Metal, C Incolor, N Dragão, Y Fada.
export const ENERGY_GLYPHS = {
  Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P',
  Fighting: 'F', Darkness: 'D', Metal: 'M', Colorless: 'C',
  Dragon: 'N', Fairy: 'Y',
};

// Nomes dos tipos nas línguas ocidentais (como vêm da TCGdex) -> tipo canônico.
const TYPE_NAMES = {
  grass: 'Grass', planta: 'Grass', plante: 'Grass', pflanze: 'Grass', erba: 'Grass', grama: 'Grass',
  fire: 'Fire', fogo: 'Fire', fuego: 'Fire', feu: 'Fire', feuer: 'Fire', fuoco: 'Fire',
  water: 'Water', agua: 'Water', eau: 'Water', wasser: 'Water', acqua: 'Water',
  lightning: 'Lightning', eletrico: 'Lightning', rayo: 'Lightning', electrique: 'Lightning',
  elektro: 'Lightning', lampo: 'Lightning',
  psychic: 'Psychic', psiquico: 'Psychic', psy: 'Psychic', psycho: 'Psychic', psico: 'Psychic',
  fighting: 'Fighting', lutador: 'Fighting', lucha: 'Fighting', combat: 'Fighting',
  kampf: 'Fighting', lotta: 'Fighting',
  darkness: 'Darkness', sombrio: 'Darkness', escuridao: 'Darkness', oscura: 'Darkness',
  obscurite: 'Darkness', unlicht: 'Darkness', oscurita: 'Darkness',
  metal: 'Metal', metalico: 'Metal', metalica: 'Metal', metall: 'Metal', metallo: 'Metal',
  colorless: 'Colorless', incolor: 'Colorless', incolora: 'Colorless',
  incolore: 'Colorless', farblos: 'Colorless',
  dragon: 'Dragon', dragao: 'Dragon', drache: 'Dragon', drago: 'Dragon',
  fairy: 'Fairy', fada: 'Fairy', hada: 'Fairy', fee: 'Fairy', folletto: 'Fairy',
};

function normalize(name) {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

// Aceita nome localizado ("Planta"), nome canônico ("Grass") ou a letra
// do símbolo ("G"). Retorna o tipo canônico ou null.
export function canonicalEnergyType(name) {
  if (!name) return null;
  const raw = String(name).trim();
  if (ENERGY_GLYPHS[raw]) return raw;
  if (/^[A-Z]$/.test(raw)) {
    const found = Object.entries(ENERGY_GLYPHS).find(([, glyph]) => glyph === raw);
    if (found) return found[0];
  }
  return TYPE_NAMES[normalize(raw)] || null;
}

const escAttr = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// HTML de um símbolo de Energia. Sem glifo conhecido, mostra o nome
// original como texto legível (fallback).
export function energySymbolHtml(name) {
  const type = canonicalEnergyType(name);
  if (!type) return `<span class="energia-fallback">${escAttr(name)}</span>`;
  return `<span class="energia energia-${type.toLowerCase()}" title="${escAttr(name)}" aria-label="${escAttr(name)}">${ENERGY_GLYPHS[type]}</span>`;
}

// Energias anexadas agrupadas (v0.16.3, simulação aprovada):
// no Banco, até 3 Energias no total ficam individuais (mesmo
// iguais); da 4ª em diante, um símbolo por tipo com o número
// dentro, no máximo 6 ícones em 2 linhas × 3 colunas. No Ativo,
// individuais até 6 símbolos (cabem no espaço atual sem invadir
// a barra de HP) e agrupadas acima disso. Energia Básica agrupa
// pelo tipo; Energia Especial só agrupa com a MESMA carta
// (identidade preservada no título), nunca mistura com a Básica
// do mesmo tipo nem com outra especial. O número é a quantidade
// de Energia que o grupo fornece (soma de `quantidade`).
export const LIMIAR_AGRUPAR_ATIVO = 6;
export const LIMIAR_AGRUPAR_BANCO = 3;

export function agruparEnergiasAnexadas(energias, {
  ativo = false, ehBasica = () => false, nomeCarta = () => '',
} = {}) {
  const lista = Array.isArray(energias) ? energias : [];
  if (ativo && lista.length <= LIMIAR_AGRUPAR_ATIVO) return null;
  if (!ativo && lista.length <= LIMIAR_AGRUPAR_BANCO) return null;
  const grupos = [];
  const porChave = new Map();
  for (const e of lista) {
    const tipo = canonicalEnergyType(e?.tipo) || e?.tipo || 'Colorless';
    const basica = !!e?.id && ehBasica(e.id);
    const flex = (e?.tiposFlexiveis || []).join('/');
    const chave = basica ? `basica:${tipo}`
      : `especial:${e?.id || tipo}:${flex}`;
    let grupo = porChave.get(chave);
    if (!grupo) {
      grupo = {
        tipo, total: 0, especial: !basica, id: e?.id || null,
        nome: e?.id ? nomeCarta(e.id) : '',
      };
      porChave.set(chave, grupo);
      grupos.push(grupo);
    }
    grupo.total += Math.max(1, e?.quantidade || 1);
  }
  return grupos;
}

// Símbolo agrupado: glifo apagado atrás, número centralizado
// dentro do círculo (branco nos fundos escuros, preto nos claros,
// como na simulação com Escuridão e Incolor).
const TIPOS_FUNDO_ESCURO = new Set([
  'Grass', 'Fire', 'Water', 'Psychic', 'Fighting', 'Darkness',
]);

export function energiaAgrupadaHtml(grupo) {
  const type = canonicalEnergyType(grupo?.tipo);
  const total = Math.max(1, grupo?.total || 1);
  const rotulo = `${grupo?.nome || grupo?.tipo || ''} × ${total}`;
  if (!type) {
    return `<span class="energia-fallback" title="${escAttr(rotulo)}">${escAttr(rotulo)}</span>`;
  }
  const clara = TIPOS_FUNDO_ESCURO.has(type) ? ' energia-agrupada-clara' : '';
  return `<span class="energia energia-${type.toLowerCase()} energia-agrupada${clara}" title="${escAttr(rotulo)}" aria-label="${escAttr(rotulo)}"><span class="energia-glifo" aria-hidden="true">${ENERGY_GLYPHS[type]}</span><span class="energia-numero">${total}</span></span>`;
}

function energiaMaisHtml(gruposOcultos) {
  const rotulo = gruposOcultos
    .map((g) => `${g.nome || g.tipo} × ${g.total}`).join(', ');
  return `<span class="energia energia-mais" title="${escAttr(rotulo)}" aria-label="${escAttr(rotulo)}">+</span>`;
}

function linhaEnergiasHtml(icones) {
  return `<span class="energias-linha">${icones.join('')}</span>`;
}

// HTML das Energias anexadas de um Pokémon em campo (Ativo ou
// Banco, os dois lados). A leitura/pop-up continua individual.
// No Banco agrupado são no máximo 6 ícones em 2 linhas × 3
// colunas, alinhados para baixo: até 3 tipos ficam só na linha
// de baixo; com mais de 6 tipos aparecem os 5 primeiros e um
// "+" na última coluna da segunda linha (embaixo, à direita),
// com os tipos escondidos no título. O Ativo mantém a fileira
// única de sempre.
export function energiasAnexadasHtml(energias, opcoes = {}) {
  const grupos = agruparEnergiasAnexadas(energias, opcoes);
  if (!grupos) {
    return linhaEnergiasHtml(
      (energias || []).map((e) => energySymbolHtml(e.tipo)));
  }
  if (opcoes.ativo) {
    return linhaEnergiasHtml(grupos.map(energiaAgrupadaHtml));
  }
  const icones = grupos.length > 6
    ? [...grupos.slice(0, 5).map(energiaAgrupadaHtml),
      energiaMaisHtml(grupos.slice(5))]
    : grupos.map(energiaAgrupadaHtml);
  if (icones.length <= 3) return linhaEnergiasHtml(icones);
  return linhaEnergiasHtml(icones.slice(0, 3)) +
    linhaEnergiasHtml(icones.slice(3));
}

// Custo de um ataque: lista de nomes localizados -> símbolos em sequência.
export function energyCostHtml(cost) {
  if (!Array.isArray(cost) || !cost.length) return '';
  return `<span class="custo-energia">${cost.map(energySymbolHtml).join('')}</span>`;
}

// Ícone de Energia DENTRO do texto da carta (v0.7): mesma fonte de
// símbolos, mas na cor do texto ao redor (branco no pop-up) e sem o
// fundo colorido do círculo usado nos custos.
export function energyTextSymbolHtml(name) {
  const type = canonicalEnergyType(name);
  if (!type) return `<span class="energia-fallback">${escAttr(name)}</span>`;
  return `<span class="energia-texto" title="${escAttr(name)}" aria-label="${escAttr(name)}">${ENERGY_GLYPHS[type]}</span>`;
}
