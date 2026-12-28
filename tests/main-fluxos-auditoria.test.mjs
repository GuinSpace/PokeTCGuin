// Auditoria de fluxos não-visuais do main.js (2026-12-28):
// importar arquivo, redesenho async após navegar, troca de
// língua e clique duplo em resposta de escolha. Só comportamento,
// nenhum layout/texto de tela muda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const bloco = (inicio, fim) => {
  const i = main.indexOf(inicio);
  assert.ok(i >= 0, `não achei: ${inicio}`);
  const j = main.indexOf(fim, i);
  assert.ok(j > i, `não achei fim de: ${inicio}`);
  return main.slice(i, j);
};

test('importar: mesmo arquivo de novo dispara e gigante é barrado', () => {
  assert.ok(main.includes(
    'const LIMITE_IMPORTACAO_BYTES = 20 * 1024 * 1024;'));
  // Os três inputs de importação (deck na lista, deck no editor,
  // carreira nas configurações) zeram o valor ANTES de ler: sem
  // isso, reescolher o mesmo arquivo não dispara change e a
  // importação morre em silêncio (ex.: corrigiu o inválido e
  // tentou de novo com o mesmo nome).
  for (const id of ['importar-deck-lista', 'importar-deck',
    'importar']) {
    const trecho = bloco(`getElementById('${id}').onchange`,
      'importJsonFile(file)');
    assert.ok(trecho.includes("e.target.value = '';"), id);
    assert.ok(trecho.includes(
      'arquivoImportacaoGrandeDemais(file)'), id);
  }
});

test('importar que falha ao gravar não fica em memória', () => {
  // Sem rollback, a carreira/deck "importado" existia só até
  // fechar o jogo e tentar de novo duplicava a entrada.
  assert.ok(main.includes('carreiraAtual = carreiraAnterior;'));
  assert.ok(main.includes(
    'carreiras = carreiras.filter((c) => c.arquivo !== arquivo);'));
  assert.ok(main.includes(
    'dados.decksCarreira = dados.decksCarreira'));
});

test('redesenho async não atropela a tela para onde ele navegou', () => {
  // Língua: catálogo demorando + sair das Configurações não pode
  // redesenhar Configurações por cima da tela nova deixando
  // telaAtual desencontrada do conteúdo.
  const lingua = bloco("getElementById('lingua')",
    'timerNomeJogador');
  assert.ok(lingua.includes(
    "if (telaAtual === 'configuracoes') telaConfiguracoes();"));
  // Gravar o perfil falhar não deixa a língua trocada em memória
  // com a tela na língua velha.
  assert.ok(lingua.includes(
    'await persistirPerfil().catch(() => {});'));
  // Decks: duplicar/importar/selecionar/excluir gravam antes de
  // redesenhar; navegar durante a gravação vence.
  assert.ok(main.includes(
    "if (telaAtual === 'decks') telaDecks();"));
  assert.ok(!/await persistirCarreira\(\);\n\s+telaDecks\(\);/
    .test(main));
  assert.ok(main.includes(
    "if (telaAtual === 'editorDeck') telaEditorDeck();"));
});

test('clique duplo em escolha não responde a próxima nem quebra', () => {
  assert.ok(main.includes('let escolhaRespondendo = false;'));
  // Confirmar busca, opções sim/não/tópicos, pendente de faixa e
  // gatilho de habilidade: uma resposta por desenho.
  const travas = main.match(/travarRespostaEscolha\(\)/g) || [];
  assert.ok(travas.length >= 5, `travas: ${travas.length}`);
  // Confirmar sem escolha vigente (botão velho) é no-op, não erro.
  const confirmar = bloco(
    "getElementById('confirmar-busca')?.addEventListener",
    'data-escolha-valor');
  assert.ok(confirmar.includes('if (!escolhaAtual) return;'));
  const opcoes = bloco("querySelectorAll('[data-escolha-valor]')",
    'data-pendente-valor');
  assert.ok(opcoes.includes('if (!batalha.escolhaUI'));
});

test('registro: busca secreta continua sem nomear a carta', () => {
  // O main só traduz o que o motor registrou; logBuscouSecreto
  // não carrega carta e logTexto não inventa nome nenhum.
  const logTexto = bloco('function logTexto', 'function chatLogHtml');
  assert.ok(!logTexto.includes('logBuscouSecreto'));
  const battle = readFileSync(
    new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');
  for (const m of battle.matchAll(/log\(state, 'logBuscouSecreto', \{([^}]*)\}\)/g)) {
    assert.ok(!m[1].includes('carta'), m[0]);
  }
});
