// v0.10 — Rival jogável, animação deck→mão, nome, textos removidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION, createCareerFile, applyBattleReward } from '../jogo/js/core/save.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../jogo/index.html', import.meta.url), 'utf8');
const decks = JSON.parse(readFileSync(new URL('../jogo/data/decks-iniciais.json', import.meta.url), 'utf8'));

test('animação deck→mão só começa após o redesenho e recalcula destino', () => {
  assert.match(mainJs, /animCartasAgendado/);
  assert.match(mainJs, /requestAnimationFrame\(\(\) => \{\s*if \(batalha\) batalha\.animCartasAgendado = false;/);
  assert.match(mainJs, /atualizarDestinosMao\(\)/);
  assert.match(mainJs, /ocorrencia: todos\.indexOf\(el\)/);
  assert.match(mainJs, /_atrasoGrupo/);
});

test('sem "Jogo pessoal" nem texto do executável', () => {
  assert.doesNotMatch(indexHtml, /Jogo Pessoal/);
  for (const lang of Object.keys(STRINGS)) {
    assert.equal(STRINGS[lang].appTitle, 'PokéTCGuin', lang); // v0.15.0
    assert.equal(STRINGS[lang].statusDesktop, '', lang);
    assert.equal(STRINGS[lang].version, 'v0.16.8', lang);
  }
});

test('rival: carreira nova, recompensa pela faixa (v0.11) / desistência 0', () => {
  assert.equal(SCHEMA_VERSION, 5);
  const mk = () => createCareerFile({
    nome: 'Gui', jogador: 'Gui', nomeRival: 'Azul', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  const f = mk();
  assert.equal(f.carreira.rival.tipo, 'fogo');
  assert.ok(Object.keys(f.carreira.rival.inventario).length > 0);
  const r = applyBattleReward(f, { vitoria: true, tipoBatalha: 'rival',
    colecaoPacotes: 'me06', colecoesPadrao: ['me06'], rng: () => 0,
    recompensaPronta: { moedas: 500, pacotes: 2, colecoesPacotes: ['me06', 'me05'] } });
  assert.deepEqual([r.moedas, r.pacotes], [500, 2]);
  assert.equal(f.carreira.rival.estatisticas.derrotas, 1);
  const f2 = mk();
  const r2 = applyBattleReward(f2, { vitoria: false, tipoBatalha: 'rival',
    colecaoPacotes: 'me06', colecoesPadrao: ['me06'], rng: () => 0,
    recompensaPronta: { moedas: 250, pacotes: 0, colecoesPacotes: [] } });
  assert.deepEqual([r2.moedas, r2.pacotes], [250, 0]);
  const f3 = mk();
  const r3 = applyBattleReward(f3, { vitoria: false, tipoBatalha: 'rival',
    colecaoPacotes: 'me06', desistiu: true });
  assert.deepEqual([r3.moedas, r3.pacotes], [0, 0]);
});

test('nome das Configurações renomeia a carreira atual (v0.11.5)', () => {
  assert.match(mainJs, /carreiraAtual\.dados\.nome = novoNome;/);
  assert.ok(!mainJs.includes('carreiraAtual.dados.jogador = novoNome;'),
    'sem campo jogador duplicado');
  assert.ok(!mainJs.includes('entrada.dados.jogador = cfg.nomeJogador'));
});

test('tela do rival e batalha contra rival ligadas', () => {
  assert.match(mainJs, /function telaRival\(\)/);
  assert.match(mainJs, /rival: telaRival/);
  assert.match(mainJs, /iniciarBatalha\('rival'\)/);
  assert.match(mainJs, /registrarPacoteRival/);
  assert.match(mainJs, /aplicarTrocaRival/);
});
