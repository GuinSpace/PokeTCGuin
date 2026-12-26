// v0.4: construtor de decks novo, barra de vida/animações, condições
// especiais (marcadores/rotação) e moeda com sprite real do Champions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import {
  escolherPokemonMoeda, iconeMoedaUrl, estadoBarraVida, rotacaoCondicao,
} from '../jogo/js/core/coin.js';
import {
  filtrarCartasEditor, podeAdicionarAoDeck, secaoDaCarta,
} from '../jogo/js/core/deckbuilder.js';
import { defaultProfile, migrateProfile } from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = read('../jogo/data/cartas.en.json');
const moeda = read('../jogo/data/moeda-pokemon.json');
const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

test('moeda: 381 ícones do Champions empacotados e aparados', () => {
  assert.equal(moeda.length, 381);
  const dir = new URL('../jogo/img/moeda-icones/', import.meta.url);
  assert.equal(readdirSync(dir).filter((f) => f.endsWith('.png')).length, 381);
  assert.ok(moeda.some((p) => p.id === 25 && p.nome === 'Pikachu'));
  assert.equal(iconeMoedaUrl(25), 'img/moeda-icones/25.png');
  assert.ok(existsSync(new URL('../jogo/img/moeda-coroa.png', import.meta.url)),
    'coroa aprovada empacotada');
});

test('moeda: escolha fixa vale; aleatório sorteia da lista', () => {
  assert.equal(escolherPokemonMoeda(moeda, 25), 25);
  assert.equal(escolherPokemonMoeda(moeda, 'aleatorio', () => 0), moeda[0].id);
  assert.equal(escolherPokemonMoeda(moeda, 'aleatorio', () => 0.999999),
    moeda[moeda.length - 1].id);
  assert.equal(escolherPokemonMoeda(moeda, 999999, () => 0), moeda[0].id,
    'id fora da lista cai para o sorteio');
  assert.equal(escolherPokemonMoeda([], 'aleatorio'), null);
});

test('save: escolha única da moeda migra p/ seleção por checkbox', () => {
  assert.deepEqual(defaultProfile().configuracoes.moedasSelecionadas, []);
  const antigo = migrateProfile({ configuracoes: { lingua: 'pt-BR' } });
  assert.deepEqual(antigo.configuracoes.moedasSelecionadas, []);
  const fixo = migrateProfile({ configuracoes: { pokemonMoeda: 94 } });
  assert.deepEqual(fixo.configuracoes.moedasSelecionadas, ['94']);
  assert.equal('pokemonMoeda' in fixo.configuracoes, false);
  const invalido = migrateProfile({ configuracoes: { pokemonMoeda: 'x' } });
  assert.deepEqual(invalido.configuracoes.moedasSelecionadas, []);
});

test('barra de vida: faixas verde/amarela/vermelha nos limiares', () => {
  assert.equal(estadoBarraVida(120, 120).faixa, 'verde');
  assert.equal(estadoBarraVida(61, 120).faixa, 'verde');
  assert.equal(estadoBarraVida(60, 120).faixa, 'amarela');
  assert.equal(estadoBarraVida(31, 120).faixa, 'amarela');
  assert.equal(estadoBarraVida(30, 120).faixa, 'vermelha');
  assert.equal(estadoBarraVida(0, 120).percentual, 0);
  assert.equal(estadoBarraVida(999, 120).percentual, 100);
});

test('rotações oficiais das condições especiais', () => {
  assert.equal(rotacaoCondicao({ adormecido: true }), -90);
  assert.equal(rotacaoCondicao({ paralisado: true }), 90);
  assert.equal(rotacaoCondicao({ confuso: true }), 180);
  assert.equal(rotacaoCondicao({ envenenado: true, queimado: true }), 0);
  assert.equal(rotacaoCondicao({}), 0);
});

const item = (id, possuidas, noDeck = 0) => ({
  id, card: cards[id], nome: cards[id].name, possuidas, noDeck,
});

test('construtor: filtros de formato/possuídas/tipo/busca e ordenação', () => {
  const cartas = [item('me06-001', 2), item('me06-089', 0), item('mee-001', Infinity)];
  const soMinhas = filtrarCartasEditor(cartas,
    { formato: 'padrao', soPossuidas: true });
  assert.deepEqual(soMinhas.map((c) => c.id).sort(), ['me06-001', 'mee-001'],
    'Energia Básica aparece mesmo sem estar na coleção');
  const busca = filtrarCartasEditor(cartas, { busca: 'heracross' });
  assert.deepEqual(busca.map((c) => c.id), ['me06-001']);
  const grama = filtrarCartasEditor(cartas, { tipo: 'Grass' });
  assert.deepEqual(grama.map((c) => c.id).sort(), ['me06-001', 'mee-001']);
  const porHp = filtrarCartasEditor(cartas, { ordem: 'hp' });
  assert.equal(porHp[0].id, 'me06-001');
});

test('construtor: limites de adicionar (coleção, 4 por nome, 60, Energia ∞)', () => {
  const base = { id: 'me06-001', card: cards['me06-001'], possuidas: 2,
    noDeck: 1, copiasDoNome: 1, totalDeck: 40 };
  assert.equal(podeAdicionarAoDeck(base), true);
  assert.equal(podeAdicionarAoDeck({ ...base, noDeck: 2 }), false, 'esgotada');
  assert.equal(podeAdicionarAoDeck({ ...base, possuidas: 0, noDeck: 0 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, possuidas: 9, copiasDoNome: 4 }), false);
  assert.equal(podeAdicionarAoDeck({ ...base, totalDeck: 60 }), false);
  assert.equal(podeAdicionarAoDeck({ id: 'mee-001', card: cards['mee-001'],
    possuidas: Infinity, noDeck: 30, copiasDoNome: 30, totalDeck: 59 }), true,
    'Energia Básica ilimitada');
});

test('construtor: seções do painel', () => {
  assert.equal(secaoDaCarta(cards['me06-001']), 'pokemon');
  assert.equal(secaoDaCarta(cards['me06-089']), 'treinadores');
  assert.equal(secaoDaCarta(cards['mee-001']), 'energia');
});

test('UI v0.4 presente: grade, painel, preview, barra, moeda, config', () => {
  for (const trecho of ['editarDeckTitulo', 'editor-grade', 'editor-painel', // v0.15.0 título Editar deck
    'mostrarPreviewEditor', 'barra-vida-preenchimento', 'marcador-veneno',
    'rotacaoCondicao', 'moeda-giro', 'moeda-coroa.png', 'pokemonMoedaTitulo',
    'animarMudancasBatalha', 'fantasma-nocaute']) {
    assert.ok(mainJs.includes(trecho), `main.js tem ${trecho}`);
  }
  for (const trecho of ['.editor-preview {', 'padding:28px',
    '@keyframes moeda-giro-cara', 'rotateX(1800deg)', 'rotateX(1980deg)',
    '.barra-vida-preenchimento.vermelha', '@keyframes nocaute-cai']) {
    assert.ok(css.includes(trecho), `app.css tem ${trecho}`);
  }
  // O Pokémon da moeda é sorteado uma vez por partida (iniciarBatalha).
  assert.match(mainJs, /moedaFace: sortearMoedaPartida\(\)/);
});

test('strings v0.4 nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.entries(STRINGS);
  assert.equal(linguas.length, 6);
  const total = Object.keys(linguas[0][1]).length;
  for (const [lingua, strings] of linguas) {
    assert.equal(Object.keys(strings).length, total, lingua);
    assert.equal(strings.version, 'v0.16.5', lingua);
    assert.ok(strings.construtorTitulo && strings.pokemonMoedaTitulo, lingua);
  }
});
