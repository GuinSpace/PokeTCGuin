// Auditoria de validação/regras de construção de deck (equipe,
// 2026-12-28): 60 cartas, 4 por nome (Energia Básica exceção),
// Básico, ACE SPEC (único limite especial do catálogo — sem
// Radiant/Prism Star nem limite no texto), Padrão × Expandido,
// deck inválido fora do ativo/batalha e importação/save
// malformados sem derrubar nem furar regra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateDeck, deckJogavelCarreira, decksJogaveisCarreira,
  trocarDeckDasBatalhas, cartasFaltantesDeck, isAceSpec,
} from '../jogo/js/core/decks.js';
import {
  podeAdicionarAoDeck, normalizarAutoDeck, deckImportadoEditor,
  mudarQuantidadeDeck, totalCartasDeck, podeTestarDeck,
} from '../jogo/js/core/deckbuilder.js';
import { cardFormats, deckBadge, STANDARD_MARKS } from '../jogo/js/core/format.js';
import { importarDecklistTexto } from '../jogo/js/core/competitivos.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const en = read('../jogo/data/cartas.en.json');
const catalogo = Array.isArray(en) ? Object.fromEntries(en.map((c) => [c.id, c])) : en;
const lista = Object.values(catalogo);

const basico = { id: 'b1', name: 'Basico', category: 'Pokemon', stage: 'Basic', regulationMark: 'I' };
const basico2 = { id: 'b2', name: 'Basico', category: 'Pokemon', stage: 'Basic', regulationMark: 'H' };
const treinador = { id: 't1', name: 'Treinador', category: 'Trainer', regulationMark: 'I' };
const ace1 = { id: 'a1', name: 'Ace Um', category: 'Trainer', rarity: 'ACE SPEC Rare', regulationMark: 'H' };
const ace2 = { id: 'a2', name: 'Ace Dois', category: 'Trainer', rarity: 'ACE SPEC Rare', regulationMark: 'H' };
const energiaEsp = { id: 'e1', name: 'Energia Especial', category: 'Energy', energyType: 'Special', regulationMark: 'I' };
const velha = { id: 'v1', name: 'Velha', category: 'Pokemon', stage: 'Basic', regulationMark: 'G', legal: { standard: false, expanded: true } };
const CAT = { b1: basico, b2: basico2, t1: treinador, a1: ace1, a2: ace2, e1: energiaEsp, v1: velha,
  'mee-001': { id: 'mee-001', name: 'Grass Energy', category: 'Energy', energyType: 'Basic', basicEnergy: true } };
const deck60 = (extra = []) => [
  { id: 'b1', quantidade: 4 }, { id: 't1', quantidade: 4 },
  { id: 'mee-001', quantidade: 52 - extra.reduce((s, e) => s + e.quantidade, 0) },
  ...extra,
];

test('regras base: 60, 4 por nome somando artes, Básico, Energia Básica livre', () => {
  assert.equal(validateDeck(deck60(), { cardsById: CAT }).valido, true);
  // 59 e 61
  assert.ok(validateDeck(deck60().map((e) => e.id === 'mee-001' ? { ...e, quantidade: 51 } : e),
    { cardsById: CAT }).erros.includes('total'));
  // 5 do mesmo nome em duas artes (3+2) fura; duplicata do mesmo id soma
  const cinco = [{ id: 'b1', quantidade: 3 }, { id: 'b2', quantidade: 2 },
    { id: 'mee-001', quantidade: 55 }];
  assert.ok(validateDeck(cinco, { cardsById: CAT }).erros.includes('copias'));
  const dup = [{ id: 'b1', quantidade: 3 }, { id: 'b1', quantidade: 3 },
    { id: 'mee-001', quantidade: 54 }];
  assert.ok(validateDeck(dup, { cardsById: CAT }).erros.includes('copias'));
  // sem Básico; 60 Energias Básicas de tipos/nomes repetidos não é cópia
  const semBasico = [{ id: 't1', quantidade: 4 }, { id: 'mee-001', quantidade: 56 }];
  const v = validateDeck(semBasico, { cardsById: CAT });
  assert.deepEqual(v.erros, ['semBasico']);
  // Energia Especial conta p/ 4 por nome
  const esp = deck60([{ id: 'e1', quantidade: 5 }]);
  assert.ok(validateDeck(esp, { cardsById: CAT }).erros.includes('copias'));
});

test('ACE SPEC: 1 no total, mesmo de nomes diferentes; catálogo sem outro limite especial', () => {
  assert.equal(validateDeck(deck60([{ id: 'a1', quantidade: 1 }]),
    { cardsById: CAT }).valido, true);
  assert.ok(validateDeck(deck60([{ id: 'a1', quantidade: 1 }, { id: 'a2', quantidade: 1 }]),
    { cardsById: CAT }).erros.includes('aceSpec'));
  assert.ok(validateDeck(deck60([{ id: 'a1', quantidade: 2 }]),
    { cardsById: CAT }).erros.includes('aceSpec'));
  // Catálogo real: ACE SPEC existe; Radiant/Prism Star/limite no
  // texto não existem (Prism Energy/Tower são nomes comuns).
  assert.ok(lista.filter(isAceSpec).length > 0);
  assert.equal(lista.filter((c) => /radiant/i.test(c.name) ||
    /prism star/i.test(c.name + (c.rarity || ''))).length, 0);
  assert.equal(lista.filter((c) =>
    /can.t have more|more than \d+ cop/i.test(JSON.stringify(c))).length, 0);
});

test('Padrão × Expandido: marca de regulamentação e Energia Básica', () => {
  assert.deepEqual(cardFormats(basico), { padrao: true, expandido: true });
  assert.deepEqual(cardFormats(velha), { padrao: false, expandido: true });
  assert.deepEqual(cardFormats(CAT['mee-001']), { padrao: true, expandido: true });
  assert.equal(validateDeck(deck60(), { cardsById: CAT }).selo, 'padrao');
  const expandido = [{ id: 'v1', quantidade: 4 }, { id: 'mee-001', quantidade: 56 }];
  assert.equal(validateDeck(expandido, { cardsById: CAT }).selo, 'expandido');
  // Catálogo real coerente: marca no Padrão <=> legal.standard,
  // fora Energia Básica sem marca.
  for (const c of lista) {
    const f = cardFormats(c);
    if (c.regulationMark) {
      assert.equal(f.padrao, STANDARD_MARKS.includes(c.regulationMark), c.id);
    }
    assert.equal(f.expandido, c.legal?.expanded !== false, c.id);
  }
});

test('deck inválido/incompleto não vira ativo nem entra na lista jogável', () => {
  const bom = { id: 'bom', cartas: deck60() };
  const invalido = { id: 'inv', cartas: [{ id: 't1', quantidade: 60 }] };
  const colecao = { b1: { normal: 4 }, t1: { normal: 4 } };
  assert.deepEqual(decksJogaveisCarreira([bom, invalido],
    { cardsById: CAT, colecao }).map((d) => d.id), ['bom']);
  const dados = { decksCarreira: [bom, invalido], deckSelecionado: 'bom', colecao };
  assert.equal(trocarDeckDasBatalhas(dados, 'inv', { cardsById: CAT }), null);
  assert.equal(dados.deckSelecionado, 'bom');
  assert.equal(trocarDeckDasBatalhas(dados, 'inexistente', { cardsById: CAT }), null);
  // Sem as cartas na coleção: válido de regra, não jogável.
  const semCartas = deckJogavelCarreira(deck60(), { cardsById: CAT, colecao: {} });
  assert.equal(semCartas.jogavel, false);
  assert.ok(semCartas.erros.includes('colecao'));
  // Teste também bloqueia desconhecida/sem Básico/>60.
  assert.equal(podeTestarDeck(['cartaDesconhecida'], 60), false);
  assert.equal(podeTestarDeck(['semBasico'], 30), false);
  assert.equal(podeTestarDeck([], 61), false);
});

test('podeAdicionarAoDeck: tetos de 60, nome, ACE SPEC, posse e NaN', () => {
  const base = { id: 't1', card: treinador, possuidas: 4, noDeck: 0,
    copiasDoNome: 0, totalDeck: 10, aceSpecNoDeck: 0 };
  assert.equal(podeAdicionarAoDeck(base), true);
  assert.equal(podeAdicionarAoDeck({ ...base, totalDeck: 60 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, copiasDoNome: 4 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, noDeck: 4 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, id: 'a1', card: ace1, aceSpecNoDeck: 1 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, id: 'mee-001', card: CAT['mee-001'],
    possuidas: 0, copiasDoNome: 99 }), true);
  // Entrada malformada não libera além do teto.
  assert.equal(podeAdicionarAoDeck({ ...base, copiasDoNome: NaN, noDeck: 4,
    permitirNaoPossuidas: true, copiasDoNome: 4 }), false);
});

test('validateDeck/deckBadge não derrubam com entrada malformada', () => {
  for (const lixo of ['abc', {}, 42, null, undefined]) {
    const v = validateDeck(lixo, { cardsById: CAT });
    assert.equal(v.valido, false);
    assert.equal(v.total, 0);
  }
  const v = validateDeck([null, undefined, 42, { id: 'b1', quantidade: -3 },
    { id: 'b1', quantidade: NaN }, { id: 'b1', quantidade: '4' },
    { id: 'zzz', quantidade: 1e9 }], { cardsById: CAT });
  assert.equal(v.valido, false);
  assert.ok(v.erros.includes('cartaDesconhecida'));
  assert.ok(v.erros.includes('total'));
  assert.equal(deckBadge([null, { id: 'b1', quantidade: NaN }], CAT).selo, 'invalido');
  assert.equal(deckBadge('abc', CAT).selo, 'invalido');
});

test('importar JSON malformado: sanea, mescla duplicatas, não lança', () => {
  const d = deckImportadoEditor({ nome: { x: 1 },
    cartas: [{ id: 'b1', quantidade: 2 }, { id: 'b1', quantidade: 2 },
      { id: 'mee-001', quantidade: 10 }, { id: 'mee-001', quantidade: 10 },
      { id: 't1', quantidade: -5 }, { id: 'a1', quantidade: Infinity },
      { id: 'e1', quantidade: 2.9 }],
    energiasAuto: {}, ordemEnergiasBasicas: 'mee-001', capa: 42 });
  assert.equal(d.nome, '');
  assert.deepEqual(d.cartas, [{ id: 'b1', quantidade: 4 },
    { id: 'mee-001', quantidade: 20 }, { id: 'e1', quantidade: 2 }]);
  assert.equal(totalCartasDeck(d), 26);
  // +/- depois da mescla mexe na entrada única.
  mudarQuantidadeDeck(d, 'b1', -1);
  assert.equal(d.cartas.find((e) => e.id === 'b1').quantidade, 3);
  // normalizarAutoDeck direto com lixo nos campos.
  const n = normalizarAutoDeck({ cartas: 'abc', energiasAuto: {},
    ordemEnergiasBasicas: 7 });
  assert.deepEqual(n.cartas, []);
  assert.deepEqual(n.energiasAuto, []);
  // Quantidade enorme finita preserva (deck inválido, sem travar).
  const enorme = deckImportadoEditor([{ id: 'b1', quantidade: 1e9 }]);
  assert.equal(validateDeck(enorme.cartas, { cardsById: CAT }).valido, false);
});

test('decklist texto malformada não fura validação', () => {
  const catalogos = { en: catalogo };
  const algumBasico = lista.find((c) => c.category === 'Pokemon' && c.stage === 'Basic');
  const r = importarDecklistTexto([
    `999999999 ${algumBasico.name} ${algumBasico.localId}`,
    '-4 Carta Negativa', '0 Carta Zero', 'linha sem quantidade',
  ].join('\n'), catalogos);
  assert.equal(validateDeck(r.cartas, { cardsById: catalogo }).valido, false);
  assert.ok(r.naoResolvidas.length >= 2);
  // Duplicatas somam e estouram o limite de nome na validação.
  const dup = importarDecklistTexto(
    `3 ${algumBasico.name} ${algumBasico.localId}\n3 ${algumBasico.name} ${algumBasico.localId}`,
    catalogos);
  const v = validateDeck([...dup.cartas, { id: 'mee-001', quantidade: 54 }],
    { cardsById: catalogo });
  assert.ok(v.erros.includes('copias'));
});

test('carta desconhecida mee-* não some das faltantes', () => {
  const faltantes = cartasFaltantesDeck(
    [{ id: 'mee-999', quantidade: 4 }, { id: 'mee-001', quantidade: 10 }],
    { cardsById: CAT, colecao: {} });
  assert.deepEqual(faltantes.map((f) => f.id), ['mee-999']);
});
