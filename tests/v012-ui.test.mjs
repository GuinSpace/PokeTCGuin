// v0.12 (interface) — biblioteca competitiva em menu próprio:
// arquétipos agrupados, lista aberta com faltantes marcadas,
// Enfrentar/Copiar, Atualizar listas, importar/exportar decklist
// em texto e versão. O visual de verdade só fecha no Windows do
// Guinsilva; aqui vai o testável sem navegador, executando as
// funções reais do main.js quando dá (padrão v0112-ui).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import {
  agruparPorArquetipo, importarDecklistTexto, exportarDecklistTexto,
  posseListaCompetitiva, cartasPrincipaisArquetipo,
  posseNucleoArquetipo, deckBaseDoNucleo,
  faltantesListaCompetitiva, cartasListaComArtesPossuidas,
} from '../jogo/js/core/competitivos.js';
import { collectionCount } from '../jogo/js/core/packs.js';
import {
  validateDeck, cartasFaltantesDeck,
} from '../jogo/js/core/decks.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../jogo/index.html', import.meta.url), 'utf8');
const cartasEn = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const biblioteca = JSON.parse(readFileSync(
  new URL('../jogo/data/decks-competitivos.json', import.meta.url), 'utf8')).listas;
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const trPt = (chave, params) => t('pt-BR', chave, params);

// Extrai uma função (async ou não) do main.js e executa de verdade.
function extrairFuncao(nome) {
  let inicio = mainJs.indexOf(`function ${nome}(`);
  assert.ok(inicio >= 0, nome);
  if (mainJs.slice(inicio - 6, inicio) === 'async ') inicio -= 6;
  let parenteses = 0;
  let corpo = inicio;
  for (let k = mainJs.indexOf('(', inicio); k < mainJs.length; k++) {
    if (mainJs[k] === '(') parenteses++;
    else if (mainJs[k] === ')' && !--parenteses) { corpo = k; break; }
  }
  let profundidade = 0;
  for (let k = mainJs.indexOf('{', corpo); k < mainJs.length; k++) {
    if (mainJs[k] === '{') profundidade++;
    else if (mainJs[k] === '}' && !--profundidade) {
      return mainJs.slice(inicio, k + 1);
    }
  }
  throw new Error(`função sem fechar: ${nome}`);
}
const trechoTela = () => mainJs.slice(
  mainJs.indexOf('// ---------- Biblioteca competitiva'),
  mainJs.indexOf('// ---------- Pacotes, coleção'));

test('menu próprio Decks Competitivos, sem exigir carreira, guarda do editor', () => {
  const menuJs = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  const botoes = [...menuJs.matchAll(/tela: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(botoes, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  assert.ok(indexHtml.includes('id="botao-configuracoes"'));
  const menu = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  // Sem `carreira: true`: ver a biblioteca não exige carreira.
  assert.ok(menu.includes(
    "{ tela: 'competitivos', chave: 'decksCompetitivos', icone: 'trofeu' }"));
  assert.ok(mainJs.includes('competitivos: telaCompetitivos,'));
  // Pelo topo abre na biblioteca, não numa lista aberta de antes.
  assert.ok(mainJs.includes(
    "if (b.dataset.tela === 'competitivos') {"));
  // Guarda do editor vale p/ ela como p/ qualquer tela (irPara).
  const irPara = mainJs.slice(mainJs.indexOf('function irPara(tela)'),
    mainJs.indexOf('async function iniciar()'));
  assert.ok(irPara.includes("telaAtual === 'editorDeck'"));
  assert.ok(irPara.includes('mostrarModalSairSemSalvar(tela)'));
  // Batalhar continua SEM botão competitivo novo (decisão dele).
  const batalhar = mainJs.slice(mainJs.indexOf('function telaBatalhaIA'),
    mainJs.indexOf('// ---------- Histórico'));
  assert.ok(!batalhar.includes("botaoModo('outra-competitivo'"));
  assert.ok(!batalhar.includes('data-modo-batalha="competitivo"'));
});

test('agrupamento por arquétipo, melhor colocação e ordenação', () => {
  const ordenar = new Function(
    `${extrairFuncao('melhorColocacaoArquetipo')}\n` +
    `${extrairFuncao('ordenarListasCompetitivas')}\n` +
    `${extrairFuncao('ordenarGruposCompetitivos')}\n` +
    'return { melhorColocacaoArquetipo, ordenarGruposCompetitivos };')();
  // Biblioteca real: nenhuma lista some, grupos = arquétipos únicos.
  const grupos = ordenar.ordenarGruposCompetitivos(
    agruparPorArquetipo(biblioteca));
  assert.equal(grupos.reduce((s, g) => s + g.listas.length, 0),
    biblioteca.length);
  assert.equal(grupos.length,
    new Set(biblioteca.map((l) => l.arquetipo)).size);
  for (let i = 1; i < grupos.length; i++) {
    assert.ok((grupos[i - 1].melhor ?? 9999) <=
      (grupos[i].melhor ?? 9999), 'arquétipos por melhor colocação');
  }
  for (const grupo of grupos) {
    assert.equal(grupo.melhor, Math.min(
      ...grupo.listas.map((l) => l.colocacao)));
    const colocacoes = grupo.listas.map((l) => l.colocacao);
    assert.deepEqual(colocacoes, [...colocacoes].sort((a, b) => a - b));
  }
  // Sintético: melhor colocação, empate por nome, aguardando fica.
  const sintetico = ordenar.ordenarGruposCompetitivos([
    { nome: 'Beta', listas: [
      { id: 'b1', colocacao: 8, data: '2026-12-01' },
      { id: 'b2', colocacao: 2, data: '2026-12-02', aguardando: true }] },
    { nome: 'Alfa', listas: [{ id: 'a1', colocacao: 2, data: '2026-12-03' }] },
    { nome: 'Gama', listas: [{ id: 'g1', colocacao: null, data: '' }] },
  ]);
  assert.deepEqual(sintetico.map((g) => g.nome), ['Alfa', 'Beta', 'Gama']);
  assert.equal(sintetico[1].melhor, 2);
  assert.equal(sintetico[1].listas[0].id, 'b2'); // aguardando não some
  assert.equal(ordenar.melhorColocacaoArquetipo([]), null);
  // Tela mostra nome, nº de listas e melhor colocação do arquétipo.
  const tela = trechoTela();
  assert.ok(tela.includes("tr('listasDoArquetipo'"));
  assert.ok(tela.includes("tr('melhorColocacao'"));
  assert.ok(tela.includes('lista.jogador') && tela.includes('lista.torneio'));
  assert.ok(tela.includes("tr('colocacao'"));
});

test('lista aguardando aparece marcada e sem Enfrentar, com motivo', () => {
  const tela = trechoTela();
  assert.ok(tela.includes("selo aguardando"));
  assert.ok(tela.includes("tr('aguardandoSuporte')"));
  assert.ok(tela.includes("tr('listaAguardando')"));
  // Motivo do Enfrentar desabilitado, nesta ordem de prioridade.
  assert.ok(tela.includes("!carreiraAtual\n      ? tr('precisaCarreiraCompetitivo')"));
  assert.ok(tela.includes(": !jogavel ? tr('listaAguardando')"));
  assert.ok(tela.includes(
    ": !atual?.jogavel ? tr('precisaDeckJogavelCompetitivo')"));
  assert.ok(tela.includes('${motivoEnfrentar ? \'disabled\' : \'\'}'));
  // Linhas não resolvidas da lista aguardando são listadas.
  assert.ok(tela.includes('aberta.naoResolvidas'));
});

test('faltantes marcadas na carta aberta; Energia Básica nunca falta', () => {
  const faltantesPorId = new Function(
    'faltantesListaCompetitiva', 'catalogs',
    `${extrairFuncao('faltantesPorIdCompetitivo')}\n` +
    'return faltantesPorIdCompetitivo;')(
    faltantesListaCompetitiva, { en: cartasEn });
  const lista = biblioteca[0];
  // Coleção vazia: falta tudo menos Energia Básica.
  const semNada = faltantesPorId(lista.cartas, {});
  for (const e of lista.cartas) {
    if (e.id.startsWith('mee-')) assert.ok(!semNada.has(e.id), e.id);
    else assert.equal(semNada.get(e.id)?.faltam, e.quantidade, e.id);
  }
  // Com cópias suficientes, nada falta; sem carreira, sem marcação.
  const colecaoCheia = Object.fromEntries(lista.cartas.map((e) =>
    [e.id, { normal: e.quantidade, reverse: 0, foil: 0 }]));
  assert.equal(faltantesPorId(lista.cartas, colecaoCheia).size, 0);
  assert.equal(faltantesPorId(lista.cartas, null).size, 0);
  // Marcação na própria carta: selo com cópias que faltam + possuidas/noDeck.
  const tela = trechoTela();
  assert.ok(tela.includes("tr('faltamCopias', { n: falta.faltam })"));
  assert.ok(tela.includes('${falta.possuidas}/${falta.noDeck}'));
  assert.ok(tela.includes("'carta-desejada'"));
  assert.ok(tela.includes('cartaTileHtml(e.id'));
  assert.ok(tela.includes('ligarTilesCarta();')); // leitura ao clicar
});

test('Enfrentar e Copiar ligados na lista aberta', () => {
  const tela = trechoTela();
  assert.ok(tela.includes('iniciarBatalhaCompetitivo(aberta)'));
  assert.ok(tela.includes('cartasListaComArtesPossuidas(')); // c15
  assert.ok(tela.includes('`${aberta.arquetipo} — ${aberta.jogador}`'));
  // v0.16.3: copiar competitivo sem toast — o botão some.
  assert.ok(tela.includes('competitivoCopiadoId = aberta.id;'));
  // Copiar exige carreira; exportar texto, não.
  assert.ok(tela.includes(
    'id="competitivo-copiar"\n          ${carreiraAtual ? \'\' : \'disabled\'}'));
  assert.ok(tela.includes('abrirModalExportarDecklist(aberta.cartas)'));
  // Sem alert/confirm do navegador na tela nova (modal próprio).
  assert.ok(!/\balert\(|\bconfirm\(/.test(tela));
  assert.ok(tela.includes('abrirModal(`'));
});

test('Atualizar listas: resultado, 0 novas e erro de rede (mock)', async () => {
  const resultado = new Function('tr',
    `${extrairFuncao('resultadoAtualizacaoCompetitiva')}\n` +
    'return resultadoAtualizacaoCompetitiva;')(trPt);
  assert.equal(resultado({
    adicionadas: [{ arquetipo: 'Dragapult' }, { arquetipo: 'Crustle' },
      { arquetipo: 'Dragapult' }],
    torneios: ['A', 'B', 'C'],
  }), '3 lista(s) nova(s) baixada(s). 3 torneio(s) consultado(s). ' +
    'Arquétipos novos/atualizados: Dragapult, Crustle');
  assert.equal(resultado({ adicionadas: [], torneios: ['A'] }),
    'Nenhuma lista nova: a biblioteca já está atualizada. ' +
    '1 torneio(s) consultado(s).');
  // Handler real com atualizarListasCompetitivas simulado.
  const montar = (atualizar) => {
    let redesenhos = 0;
    const caixa = new Function(
      'tr', 'atualizarListasCompetitivas', 'resultadoAtualizacaoCompetitiva',
      'telaCompetitivos', 'telaAtual',
      'let atualizandoCompetitivos = false;\n' +
      "let avisoCompetitivo = '';\n" +
      `${extrairFuncao('aoAtualizarListasCompetitivas')}\n` +
      'return { run: aoAtualizarListasCompetitivas,' +
      ' get aviso() { return avisoCompetitivo; },' +
      ' get atualizando() { return atualizandoCompetitivos; } };')(
      trPt, atualizar, resultado, () => { redesenhos++; }, 'competitivos');
    return { caixa, redesenhos: () => redesenhos };
  };
  const ok = montar(async () => ({
    adicionadas: [{ arquetipo: 'Dragapult' }], torneios: ['A', 'B'] }));
  await ok.caixa.run();
  assert.match(ok.caixa.aviso, /1 lista\(s\) nova\(s\)/);
  assert.equal(ok.caixa.atualizando, false);
  assert.ok(ok.redesenhos() >= 2); // carregando + resultado agrupado
  const erro = montar(async () => { throw new Error('sem rede'); });
  await erro.caixa.run();
  assert.equal(erro.caixa.aviso, t('pt-BR', 'atualizacaoFalhou'));
  assert.equal(erro.caixa.atualizando, false);
  // Botão mostra o estado de carregando e desabilita.
  const tela = trechoTela();
  assert.ok(tela.includes('${atualizandoCompetitivos ? \'disabled\' : \'\'}'));
  assert.ok(tela.includes(
    "atualizandoCompetitivos ? 'atualizandoListas' : 'atualizarListas'"));
});

test('importar decklist: linha inválida relatada e nada salvo', () => {
  const avaliar = new Function('validateDeck', 'catalogs',
    `${extrairFuncao('avaliarImportacaoDecklist')}\n` +
    'return avaliarImportacaoDecklist;')(validateDeck, { en: cartasEn });
  const lista = biblioteca[0];
  const texto = exportarDecklistTexto(lista.cartas, { en: cartasEn });
  // Ida e volta: texto exportado importa como deck válido de regra
  // (posse não entra na decisão: incompleto de posse salva).
  const volta = avaliar(importarDecklistTexto(texto, { en: cartasEn }));
  assert.equal(volta.ok, true);
  assert.equal(volta.cartas.reduce((s, c) => s + c.quantidade, 0), 60);
  // Linha inventada: relatada com o texto, importação recusada.
  const comErro = avaliar(importarDecklistTexto(
    `${texto}4 Carta Inventada XYZ 999\n`, { en: cartasEn }));
  assert.equal(comErro.ok, false);
  assert.equal(comErro.naoResolvidas.length, 1);
  assert.match(comErro.naoResolvidas[0].texto, /Carta Inventada/);
  // Modal próprio relata e só salva pelo caminho comum de copiar.
  const tela = trechoTela();
  assert.ok(tela.includes('importarDecklistTexto('));
  assert.ok(tela.includes("tr('importarNaoResolvidas')"));
  assert.ok(tela.includes('copiarDeckParaJogador(resultado.cartas, nome)'));
  assert.ok(tela.includes("tr('deckImportado')"));
  // Exportar texto da lista aberta + exportar do editor intacto.
  assert.ok(tela.includes('exportarDecklistTexto(cartas, catalogs'));
  assert.ok(tela.includes('navigator.clipboard.writeText'));
  assert.ok(mainJs.includes('id="exportar-deck"'));
});

test('Livre/IA vs IA incluem listas competitivas jogáveis', () => {
  const decksParaIAvsIA = new Function(
    'decksIniciais', 'carreiraAtual', 'validateDeck', 'catalogs',
    'listasCompetitivasJogaveis', 'rotuloListaCompetitiva',
    `${extrairFuncao('decksParaIAvsIA')}\nreturn decksParaIAvsIA;`)(
    null, null, validateDeck, { en: cartasEn },
    () => biblioteca.slice(0, 2),
    (l) => `${l.arquetipo} — ${l.jogador}`);
  const opcoes = decksParaIAvsIA();
  assert.deepEqual(opcoes.map((o) => o.valor),
    biblioteca.slice(0, 2).map((l) => `competitivo:${l.id}`));
  assert.equal(opcoes[0].cartas, biblioteca[0].cartas);
});

test('v0.12 nas 6 línguas, textos novos e coroa intocada', () => {
  assert.ok(indexHtml.includes('>v0.17.0<'));
  const chaves = ['decksCompetitivos', 'listasDoArquetipo',
    'melhorColocacao', 'faltamCopias', 'copiarParaMeusDecks',
    'precisaCarreiraCompetitivo', 'precisaDeckJogavelCompetitivo',
    'atualizacaoTorneios', 'deckImportadoNome',
    'voltarListasCompetitivas', 'atualizarListas', 'enfrentar',
    'aguardandoSuporte', 'listaAguardando'];
  const total = Object.keys(STRINGS['pt-BR']).length;
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.0', lingua);
    assert.equal(Object.keys(STRINGS[lingua]).length, total, lingua);
    for (const chave of chaves) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  assert.ok(css.includes('.arquetipo-grupo'));
  assert.ok(css.includes('.selo.aguardando'));
  // Nada da tela nova mexe na moeda/coroa aprovada.
  assert.ok(!trechoTela().includes('moeda-coroa'));
});

test('renderização da biblioteca e da lista aberta (HTML gerado)', async () => {
  // Executa telaCompetitivos de verdade com stubs mínimos de DOM:
  // pega erro de referência/template que teste estrutural não pega.
  const app = { innerHTML: '', querySelectorAll: () => [] };
  const elemento = () => ({ onclick: null, disabled: false });
  const montar = ({ carreira = null, aberto = null } = {}) =>
    new Function(
      'app', 'document', 'tr', 'esc', 'garantirCatalogos',
      'deckAtualJogavel', 'agruparPorArquetipo', 'listaCompetitivaJogavel',
      'avaliarDeck', 'cartaTileHtml', 'ligarTilesCarta', 'fmtData',
      'rotuloDificuldade', 'textoRecompensaFaixa',
      'iniciarBatalhaCompetitivo', 'copiarDeckParaJogador',
      'abrirModalExportarDecklist', 'abrirModalImportarDecklist',
      'aoAtualizarListasCompetitivas', 'cartasFaltantesDeck', 'catalogs',
      'posseListaCompetitiva', 'faltantesListaCompetitiva',
      'cartasListaComArtesPossuidas',
      // v0.13: barra, principais/núcleo, coração ♥
      'barraPosseHtml', 'desejadasAtual', 'coracaoHtml', 'ligarCoracoes',
      'iconesCartaHtml', 'ligarCadeados', 'iconeHtml',
      'cartasPrincipaisArquetipo', 'posseNucleoArquetipo',
      'deckBaseDoNucleo', 'collectionCount', 'ENERGIAS_BASICAS',
      'deckTotal', 'normalizarAutoDeck', 'irPara',
      'efeitos', 'carreiraAtual', 'decksCompetitivos', 'telaAtual',
      'desenharApp', 'capturarScrolls', 'forcarTopoProximoDesenho',
      'restaurarScrollProximoDesenho',
      'let competitivoAberto = ' + JSON.stringify(aberto) + ';\n' +
      "let avisoCompetitivo = '';\n" +
      'let atualizandoCompetitivos = false;\n' +
      'let ordenarCompetitivosPorPosse = false;\n' +
      'let competitivoPrincipaisAberto = null;\n' +
      'let scrollBibliotecaCompetitivos = null;\n' +
      'let competitivoCopiadoId = null;\n' +
      'let editorDeck = null; let editorDeckOriginal = null;\n' +
      "let avisoCompetitivoDeckBase = '';\n" +
      `${extrairFuncao('melhorColocacaoArquetipo')}\n` +
      `${extrairFuncao('ordenarListasCompetitivas')}\n` +
      `${extrairFuncao('ordenarGruposCompetitivos')}\n` +
      `${extrairFuncao('faltantesPorIdCompetitivo')}\n` +
      `${extrairFuncao('telaCompetitivos')}\n` +
      'return telaCompetitivos;')(
      app, { getElementById: elemento }, trPt,
      (s) => String(s ?? '').replace(/</g, '&lt;'),
      async () => {},
      () => (carreira
        ? { deck: { nome: 'Meu deck' }, jogavel: true } : null),
      agruparPorArquetipo, () => true,
      () => ({ faixa: 'lendario' }),
      (id, { classe = '', extra = '' } = {}) =>
        `<div class="carta ${classe}" data-carta-id="${id}">${extra}</div>`,
      () => {}, (iso) => iso || '',
      (d) => d, () => '900 moedas',
      () => {}, async () => {}, () => {}, () => {}, async () => {},
      cartasFaltantesDeck, { en: cartasEn }, posseListaCompetitiva,
      faltantesListaCompetitiva, cartasListaComArtesPossuidas,
      (pct) => `<span class="barra-posse">${pct}%</span>`,
      () => ({ manuais: new Set(), automaticas: new Map(),
        todas: new Set() }),
      () => '<button>coracao</button>', () => {},
      () => '<span class="icones-carta"></span>', () => {},
      (nome) => `<i class="icone">${nome}</i>`,
      cartasPrincipaisArquetipo, posseNucleoArquetipo, deckBaseDoNucleo,
      collectionCount,
      ['mee-001', 'mee-002', 'mee-003', 'mee-004', 'mee-005',
        'mee-006', 'mee-007', 'mee-008'],
      () => 0, (d) => d, () => {},
      {}, carreira,
      biblioteca, 'competitivos',
      (html) => { app.innerHTML = html; }, () => new Map(),
      () => {}, () => {});
  // Sem carreira: biblioteca agrupada, motivo escrito, importar off.
  await montar()();
  assert.match(app.innerHTML, /Decks Competitivos/);
  assert.match(app.innerHTML, /Melhor colocação:/);
  assert.match(app.innerHTML, /Carregue uma carreira/);
  assert.match(app.innerHTML, /id="importar-decklist"\s+disabled/);
  assert.equal((app.innerHTML.match(/data-competitivo-ver=/g) || []).length,
    biblioteca.length);
  // Lista aberta com carreira e coleção vazia: faltantes marcadas,
  // Enfrentar/Copiar habilitados, deck das batalhas nomeado.
  const lista = biblioteca[0];
  await montar({
    carreira: { dados: { colecao: {} } }, aberto: lista.id })();
  assert.match(app.innerHTML, new RegExp(lista.arquetipo));
  assert.match(app.innerHTML, /Faltam \d+/);
  assert.match(app.innerHTML, /Você tem \d+% das cartas/);
  assert.match(app.innerHTML, /carta-desejada/);
  assert.match(app.innerHTML, /id="competitivo-enfrentar"\s*>/);
  assert.match(app.innerHTML, /Deck das batalhas: Meu deck/);
  assert.equal((app.innerHTML.match(/data-carta-id=/g) || []).length,
    lista.cartas.length);
});
