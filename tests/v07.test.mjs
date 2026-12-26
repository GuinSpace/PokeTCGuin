// v0.7 — pedidos do Guilherme (2026-12-22):
// 1) pacote da Coleção Clássica de 30 Anos (30th-c) fora da loja e dos
//    ganháveis, sem quebrar saves com cartas dela;
// 2) foto real do pacote na língua do jogo quando existe (só 30th
//    pt-BR não tem foto avulsa: usa a inglesa);
// 3) menção a Energia no texto vira ícone na cor do texto, sem fundo;
// 4) selo de quantidade do construtor sem corte/scroll horizontal;
// 5) todas as regulares do Padrão (sv05–sv10 + era Mega Evolution);
// 6) sair do editor com alteração não salva pede modal próprio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  isPackSet, packPrice, packArtUrl, PACK_ART_LANGS, openPack,
  rarityKey, SPECIAL_SETS,
} from '../jogo/js/core/packs.js';
import { renderCardText } from '../jogo/js/core/text.js';
import { validateDeck, isAceSpec } from '../jogo/js/core/decks.js';
import {
  podeAdicionarAoDeck, deckEditorSujo,
} from '../jogo/js/core/deckbuilder.js';
import { STANDARD_MARKS, cardFormats } from '../jogo/js/core/format.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = read('../jogo/data/cartas.en.json');
const colecoes = read('../jogo/data/colecoes.json');
const main = readText('../jogo/js/main.js');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('1) 30th-c: sem pacote na loja/ganhável, cartas seguem no catálogo', () => {
  assert.equal(isPackSet('30th-c'), false);
  assert.equal(isPackSet('30th'), true);
  assert.ok(!SPECIAL_SETS.includes('30th-c'));
  // Cartas continuam: save/deck com carta dela não quebra.
  assert.ok(Object.keys(en).some((id) => id.startsWith('30th-c-')));
  assert.ok(colecoes.some((c) => c.id === '30th-c'));
  // Pacote já guardado no save continua abrindo 10 cartas.
  const itens = openPack({ cardsById: en, setId: '30th-c', rng: () => 0.5 });
  assert.equal(itens.length, 10);
  // Loja e recompensa só listam coleções com pacote (v0.12.1: a
  // tela soma tile só-Abrir p/ pacote guardado fora da loja, sem
  // botão de comprar — colecoesDaTela).
  assert.ok(main.includes('...colecoesComPacote(),'));
  assert.ok(main.includes('colecoesDaTela.map((col)'));
  assert.ok(main.includes('colecoesComPacote().map((c) => c.id)'));
  // v0.8: sem seleção de pacote na loja (abrir/comprar por pacote).
  assert.ok(!main.includes('data-loja-pacote'));
});

test('2) arte do pacote na língua do jogo (v0.12.3: todas localizadas)', () => {
  assert.equal(packArtUrl('me06', 'pt-BR'), 'img/pacotes/me06.pt-BR.jpg');
  assert.equal(packArtUrl('sv10', 'de'), 'img/pacotes/sv10.de.jpg');
  assert.equal(packArtUrl('me06', 'en'), 'img/pacotes/me06.jpg');
  // v0.12.3: 30th pt-BR oficial do press; inglês só p/ língua en.
  assert.equal(packArtUrl('30th', 'pt-BR'), 'img/pacotes/30th.pt-BR.jpg');
  assert.equal(packArtUrl('30th', 'es'), 'img/pacotes/30th.es.jpg');
  for (const [set, langs] of Object.entries(PACK_ART_LANGS)) {
    for (const lang of langs) {
      assert.ok(existsSync(new URL(
        `../jogo/img/pacotes/${set}.${lang}.jpg`, import.meta.url)),
      `${set}.${lang}`);
    }
  }
  for (const col of colecoes.filter((c) => isPackSet(c.id))) {
    assert.ok(existsSync(new URL(
      `../jogo/img/pacotes/${col.id}.jpg`, import.meta.url)), col.id);
  }
  assert.ok(main.includes('packArtUrl(col.id, lang())'));
});

test('3) Energia no texto vira ícone na cor do texto, sem fundo', () => {
  const casos = [
    ['Procure 1 Energia Fire Básica no seu deck.', 'Fire'],
    ['Anexe 2 Energias Colorless a este Pokémon.', 'Colorless'],
    ['Search your deck for a Basic Grass Energy card.', 'Grass'],
    ['Busca 1 carta de Energía Fire Básica.', 'Fire'],
    ['Cherchez 1 carte Énergie Fire de base.', 'Fire'],
    ['Durchsuche dein Deck nach 1 Basis-Fire-Energiekarte.', 'Fire'],
    ['Cerca 1 carta Energia base Fire nel mazzo.', 'Fire'],
    ['{Water} Energia anexada.', 'Water'],
  ];
  for (const [texto, tipo] of casos) {
    const html = renderCardText(texto);
    assert.ok(html.includes('class="energia-texto"'), texto);
    assert.ok(!html.replace(/<[^>]*>/g, '').includes(tipo),
      `${texto} -> ${html}`); // nome só no title/aria do ícone
    assert.ok(!/background|style=/.test(html), html);
  }
  // Sem contexto de Energia, o nome do tipo fica (nome de ataque etc.).
  assert.ok(renderCardText('Dragon Strike').includes('Dragon'));
  assert.ok(renderCardText('Ataque de Dragão').includes('Dragão'));
  // CSS: mesma cor do texto, sem fundo colorido.
  const regra = css.match(/\.energia-texto \{[^}]*\}/)[0];
  assert.ok(regra.includes('color:inherit'), regra);
  assert.ok(regra.includes('background:none'), regra);
});

test('4) construtor: selo cabe inteiro, sem scroll horizontal', () => {
  const grade = css.match(/\.editor-grade \{[^}]*\}/)[0];
  assert.ok(grade.includes('overflow-x:hidden'), grade);
  const pad = grade.match(/padding:(\d+)px (\d+)px/);
  assert.ok(+pad[1] >= 10 && +pad[2] >= 6, grade);
});

test('5) regulares do Padrão: sv05–sv10 importadas, 3471 cartas/língua', () => {
  assert.deepEqual(STANDARD_MARKS, ['H', 'I', 'J']);
  const esperadas = { sv05: 218, sv06: 226, sv07: 175, sv08: 252,
    sv09: 190, sv10: 244 };
  for (const lang of LINGUAS) {
    const cat = read(`../jogo/data/cartas.${lang}.json`);
    assert.equal(Object.keys(cat).length, 3471, lang);
    for (const [set, n] of Object.entries(esperadas)) {
      assert.equal(Object.keys(cat)
        .filter((id) => id.startsWith(`${set}-`)).length, n, `${lang} ${set}`);
    }
  }
  for (const set of Object.keys(esperadas)) {
    assert.ok(colecoes.some((c) => c.id === set), set);
    assert.equal(packPrice(set), 1000, set);
    const itens = openPack({ cardsById: en, setId: set, rng: () => 0.42 });
    assert.equal(itens.length, 10, set);
    assert.ok(itens.every((i) => i.id.startsWith(`${set}-`)), set);
  }
  assert.equal(packPrice('me02.5'), 2000);
  assert.equal(packPrice('30th'), 2000);
  // Carta SV marca H entra no Padrão; reimpressão marca G, não.
  const svH = Object.values(en).find((c) =>
    c.id.startsWith('sv05-') && c.regulationMark === 'H');
  assert.equal(cardFormats(svH).padrao, true);
  const svG = Object.values(en).find((c) =>
    c.id.startsWith('sv') && c.regulationMark === 'G');
  if (svG) assert.equal(cardFormats(svG).padrao, false);
});

test('5b) ACE SPEC: raridade localizada, 1 por deck', () => {
  for (const r of ['ACE SPEC Rare', 'ACE SPEC Raro', 'Rara AS TÁCTICO',
    'HIGH-TECH rare', 'ASS-KLASSE', 'rara ASSO TATTICO']) {
    assert.equal(rarityKey(r), 'ultraRare', r);
    assert.equal(isAceSpec({ rarity: r }), true, r);
  }
  const ace = Object.values(en).find((c) => isAceSpec(c) &&
    c.category === 'Trainer');
  const basico = Object.values(en).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic');
  const deck = [
    { id: ace.id, quantidade: 2 },
    { id: basico.id, quantidade: 4 },
    { id: 'mee-001', quantidade: 54 },
  ];
  const v = validateDeck(deck, { cardsById: en });
  assert.ok(v.erros.includes('aceSpec'), JSON.stringify(v.erros));
  assert.equal(v.valido, false);
  assert.equal(podeAdicionarAoDeck({
    id: ace.id, card: ace, possuidas: 4, noDeck: 0, copiasDoNome: 0,
    aceSpecNoDeck: 1, totalDeck: 30,
  }), false);
});

test('6) editor: alteração não salva detectada; sem alteração, limpo', () => {
  const original = { id: 'd1', nome: 'Meu deck',
    cartas: [{ id: 'me06-001', quantidade: 4 }] };
  assert.equal(deckEditorSujo(original, original), false);
  // Ordem e espaços no nome não contam.
  assert.equal(deckEditorSujo(
    { ...original, nome: '  Meu deck ' }, original), false);
  assert.equal(deckEditorSujo(
    { ...original, nome: 'Outro' }, original), true);
  assert.equal(deckEditorSujo(
    { ...original, cartas: [{ id: 'me06-001', quantidade: 3 }] },
    original), true);
  // Desfazer a alteração volta a ficar limpo.
  assert.equal(deckEditorSujo(
    { ...original, cartas: [...original.cartas] }, original), false);
  // Deck novo vazio sem mexer: limpo. Duplicado não salvo: sujo.
  assert.equal(deckEditorSujo(
    { id: null, nome: '', cartas: [] },
    { id: null, nome: '', cartas: [] }), false);
  assert.equal(deckEditorSujo(original, null), true);
});

test('6b) modal próprio com as 3 opções, guarda central em irPara', () => {
  assert.equal(STRINGS['pt-BR'].continuarEditando, 'Continuar editando');
  assert.equal(STRINGS['pt-BR'].salvarESair, 'Salvar e sair');
  assert.equal(STRINGS['pt-BR'].sairSemSalvar, 'Sair sem salvar');
  const modal = main.slice(main.indexOf('function mostrarModalSairSemSalvar'),
    main.indexOf('const TELAS = {'));
  assert.ok(!modal.includes('confirm(') && !modal.includes('alert('));
  for (const chave of ['continuarEditando', 'salvarESair', 'sairSemSalvar']) {
    assert.ok(modal.includes(`tr('${chave}')`), chave);
  }
  // Salvar e sair salva de verdade antes de navegar (tela ou ação
  // do menu de topo, v0.11.4).
  assert.ok(modal.indexOf('await salvarEditorDeck()') <
    modal.indexOf('seguirDestino(destinoFinal)',
      modal.indexOf('await salvarEditorDeck()')));
  // Todo caminho de saída passa por irPara (menu, Voltar, Meus decks).
  const irPara = main.slice(main.indexOf('function irPara(tela)'),
    main.indexOf('async function iniciar()'));
  assert.ok(irPara.includes('deckEditorSujo(editorDeck, editorDeckOriginal)'));
  assert.ok(irPara.includes('mostrarModalSairSemSalvar(tela)'));
});

test('strings v0.7 nas 6 línguas, mesmo número de chaves', () => {
  const base = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.16.5', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, base, lang);
  }
});
