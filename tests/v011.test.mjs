import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrateSave, validateSave, SCHEMA_VERSION } from '../jogo/js/core/save.js';
import { cleanCardText, renderCardText } from '../jogo/js/core/text.js';
import { canonicalEnergyType, energyCostHtml, energySymbolHtml } from '../jogo/js/core/energy.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import { LANGUAGES } from '../jogo/js/core/i18n.js';

const catalogoPt = JSON.parse(readFileSync(new URL('../jogo/data/cartas.pt-BR.json', import.meta.url)));

test('limpeza de tags: <p> some, <em> fica, script é removido', () => {
  assert.equal(cleanCardText('<p>Procure uma Energia.</p>'), 'Procure uma Energia.');
  assert.equal(
    cleanCardText('Dano. <em>(Não aplique Fraqueza.)</em>'),
    'Dano. <em>(Não aplique Fraqueza.)</em>',
  );
  assert.equal(cleanCardText('<script>alert(1)</script>Texto'), 'alert(1)Texto');
  assert.equal(cleanCardText('A &amp; B&nbsp;C'), 'A & B C');
});

test('span de energia da TCGdex vira token e símbolo na exibição', () => {
  const bruto = 'Energia <span class="energy-symbol Fire" title="Fogo">Fire</span> Básica';
  assert.equal(cleanCardText(bruto), 'Energia {Fire} Básica');
  const html = renderCardText(bruto);
  assert.ok(html.includes('class="energia-texto"')); // v0.7: ícone na cor do texto
  assert.ok(!html.includes('<span class="energy-symbol'));
  assert.ok(!html.includes('{Fire}'));
});

test('renderização nunca mostra tag literal', () => {
  const azurill = catalogoPt['me06-115'].attacks[0].effect; // v0.5: é ataque, não habilidade
  const html = renderCardText(azurill);
  assert.ok(!html.includes('<p>') && !html.includes('&lt;p&gt;'));
  const cacturne = catalogoPt['me06-005'].attacks[0].effect;
  const html2 = renderCardText(cacturne);
  assert.ok(html2.includes('<em>'));
  assert.ok(!html2.includes('&lt;em&gt;'));
  // Nenhum texto do catálogo importado guarda tag fora <em>.
  for (const card of Object.values(catalogoPt)) {
    const textos = [card.effect, card.description,
      ...(card.attacks || []).map((a) => a.effect),
      ...(card.abilities || []).map((a) => a.effect)].filter(Boolean);
    for (const texto of textos) {
      assert.ok(!/<(?!em>|\/em>)/.test(texto), `${card.id}: ${texto}`);
    }
  }
});

test('migração v1 -> v2: língua do jogo e nome do jogador', () => {
  const v1 = {
    versao: 1,
    configuracoes: { linguaCartas: 'en', nomeRival: 'Azul' },
    carreira: null, colecao: {}, decksLivres: [], decksCarreira: [],
    cartasPersonalizadas: [], efeitosPersonalizados: {},
  };
  const save = migrateSave(v1);
  assert.equal(save.versao, SCHEMA_VERSION);
  assert.equal(save.configuracoes.lingua, 'en');
  assert.equal(save.configuracoes.linguaCartas, undefined);
  assert.equal('nomeJogador' in save.configuracoes, false,
    'sem resíduo nomeJogador no perfil (v0.11.5)');
  assert.equal(save.configuracoes.nomeRival, 'Azul');
  assert.deepEqual(validateSave(save), []);
});

test('i18n: todas as chaves presentes nas 6 línguas', () => {
  const codes = LANGUAGES.map((l) => l.code);
  assert.deepEqual(Object.keys(STRINGS).sort(), [...codes].sort());
  const base = Object.keys(STRINGS['pt-BR']).sort();
  for (const code of codes) {
    assert.deepEqual(Object.keys(STRINGS[code]).sort(), base, code);
    for (const key of base) assert.ok(STRINGS[code][key].length > 0 || key.startsWith('status'), `${code}.${key}`); // v0.10: status sem texto
  }
  // Filtro de formato sem "Só" e selo Expandido em todas as línguas.
  assert.equal(t('pt-BR', 'formatExpanded'), 'Expandido');
  assert.equal(t('pt-BR', 'formatStandard'), 'Padrão');
  assert.equal(t('en', 'badgeExpanded'), 'Expanded');
  // Parâmetros e fallback.
  assert.equal(t('en', 'deckCards', { name: 'Deck', total: 60 }), 'Deck: 60 cards');
  assert.equal(t('xx', 'navHome'), STRINGS['pt-BR'].navHome);
});

test('energia: nomes localizados viram o glifo certo da fonte', () => {
  assert.equal(canonicalEnergyType('Planta'), 'Grass');
  assert.equal(canonicalEnergyType('Água'), 'Water');
  assert.equal(canonicalEnergyType('Incolor'), 'Colorless');
  assert.equal(canonicalEnergyType('Obscurité'), 'Darkness');
  assert.equal(canonicalEnergyType('G'), 'Grass');
  assert.equal(canonicalEnergyType('R'), 'Fire');
  assert.equal(canonicalEnergyType('Desconhecido'), null);
  assert.ok(energySymbolHtml('Fogo').includes('>R</span>'));
  const custo = energyCostHtml(['Planta', 'Planta', 'Incolor']);
  assert.equal((custo.match(/class="energia /g) || []).length, 3);
  assert.ok(energySymbolHtml('???').includes('energia-fallback'));
});
