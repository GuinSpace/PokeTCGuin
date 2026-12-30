// Graves de save/PWA (relatório 01, itens 3 e 4 + robustez):
// 3) arquivo de carreira malformado não lança na normalização nem
//    derruba a abertura — o quebrado é ignorado sem apagar, a boa
//    abre, histórico/nomes da IA não quebram com entrada inválida;
// 4) APP_SHELL do service worker cobre todos os imports estáticos
//    reais (autodeck.js e plataforma-ui.js faltavam);
// + carregarCatalogo com erro diagnosticável em vez de
//    "Carregando…" eterno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  SCHEMA_VERSION, createCareerFile, normalizarArquivoCarreira,
  validateCareerFile, careerSummary,
} from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const swJs = texto('../jogo/sw.js');

// Carreira válida e rica (todos os campos do formato atual), p/
// provar que a normalização preserva save bom campo a campo.
function carreiraValida() {
  const dados = createCareerFile({
    nome: 'Guinsilva', nomeRival: 'Azul', tipo: 'fogo',
    starterDecks: {
      fogo: { nome: 'Fogo', cartas: [
        { id: 'sv05-001', quantidade: 4 },
        { id: 'energia-basica-fogo', quantidade: 10 }] },
      agua: { nome: 'Água', cartas: [
        { id: 'sv05-002', quantidade: 4 },
        { id: 'energia-basica-agua', quantidade: 10 }] },
    },
    colecaoPacotes: 'me06',
  });
  dados.carreira.moedas = 1234;
  dados.carreira.medalhas = ['primeira-vitoria'];
  dados.carreira.estatisticas = { vitorias: 3, derrotas: 1 };
  dados.carreira.estatisticasDificuldade =
    { facil: { vitorias: 2, derrotas: 0 } };
  dados.carreira.primeirasVitorias = { 'facil:fogo': true };
  dados.carreira.ultimoArquetipo = { 'facil:fogo': 'Charizard ex' };
  dados.carreira.ultimoNomeIA = 'Camila';
  dados.carreira.rival.pacotesCredito = 2;
  dados.carreira.rival.pacotesAbertos = 1;
  dados.carreira.rival.historicoPacotes = [{
    data: '2026-12-28T00:00:00.000Z', colecao: 'me06',
    cartas: ['sv05-002', 'sv05-002', 'sv05-003'],
    itens: [{ id: 'sv05-002', variante: 'reverse' }],
    novas: ['sv05-003'], relevantes: ['sv05-002'],
    descartadas: [{ id: 'sv05-002', variante: 'normal', quantidade: 1 }],
  }];
  dados.carreira.rival.historicoTrocas = [{
    data: '2026-12-28T00:00:00.000Z',
    enviada: { id: 'sv05-001' }, recebida: { id: 'sv05-002' } }];
  dados.carreira.rival.deckAnterior = [{ id: 'sv05-002', quantidade: 2 }];
  dados.carreira.rival.deckEscolhido =
    { tipo: 'favorito', arquetipo: null, listaId: null };
  dados.carreira.rival.reavaliacaoPendente = false;
  dados.carreira.rival.reavaliacaoGatilho = 'pacote';
  dados.decksCarreira[0].capa = 'sv05-001';
  dados.decksCarreira[0].energiasAuto = ['energia-basica-fogo'];
  dados.decksCarreira[0].ordemEnergiasBasicas = ['energia-basica-fogo'];
  dados.decksCarreira.push({
    id: 'deck-auto', nome: 'Auto', cartas: [{ id: 'sv05-001', quantidade: 4 }],
    autoDeck: { tipos: ['Fire'], formato: 'padrao' } });
  dados.desejadasManuais = ['sv05-010'];
  dados.vitrineAvulsas = ['sv05-011', null, null, null, null, null];
  dados.historicoBatalhas = [{
    data: '2026-12-28T00:00:00.000Z', tipo: 'aleatoria', vitoria: true,
    motivo: 'premios', dificuldade: 'facil', faixa: 'facil',
    tipoOponente: 'agua', tipoPedido: null, arquetipo: 'Blastoise ex',
    colecaoTema: null, nomeOponente: 'Camila', competitivoId: null,
    deckOponente: [{ id: 'sv05-002', quantidade: 4 }],
    recompensa: { moedas: 400, pacotes: 1, promoId: null,
      cartaOponenteId: null } }];
  return JSON.parse(JSON.stringify(dados));
}
const clone = (v) => JSON.parse(JSON.stringify(v));

test('save válido é preservado campo a campo e valida', () => {
  const valido = carreiraValida();
  const normalizado = normalizarArquivoCarreira(clone(valido));
  assert.deepEqual(normalizado, valido);
  assert.deepEqual(validateCareerFile(normalizado), []);
  assert.equal(normalizado.versao, SCHEMA_VERSION);
});

test('fora do schema atual continua null (sem compatibilidade antiga)', () => {
  const valido = carreiraValida();
  for (const bruto of [null, undefined, 5, 'texto', [], {},
    { ...valido, versao: SCHEMA_VERSION - 1 },
    { ...valido, versao: '5' },
    { ...valido, tipo: 'perfil' },
    { ...valido, carreira: null },
    { ...valido, carreira: 'texto' },
    { ...valido, carreira: [] }]) {
    assert.equal(normalizarArquivoCarreira(bruto), null);
  }
});

test('decksCarreira [null] e vizinhos não lançam; deck bom sobrevive', () => {
  const bruto = carreiraValida();
  bruto.decksCarreira = [null, 'texto', 5, [], {
    id: 'ok', nome: 'OK', cartas: [null, 'sv05-002',
      { id: 'sv05-001', quantidade: 2.9 },
      { id: 'sv05-001', quantidade: 1 },
      { quantidade: 3 }, { id: '', quantidade: 2 },
      { id: 'sv05-003', quantidade: -2 },
      { id: 'sv05-004', quantidade: Infinity }] }];
  bruto.deckSelecionado = 'ok';
  const dados = normalizarArquivoCarreira(bruto);
  assert.equal(dados.decksCarreira.length, 1);
  assert.deepEqual(dados.decksCarreira[0].cartas, [
    { id: 'sv05-002', quantidade: 1 },
    { id: 'sv05-001', quantidade: 3 }]);
  assert.equal(dados.deckSelecionado, 'ok');
  assert.deepEqual(validateCareerFile(dados), []);
});

test('deck sem id ou com id repetido ganha id único, sem perder o deck', () => {
  const bruto = carreiraValida();
  bruto.decksCarreira = [
    { nome: 'Sem id', cartas: [] },
    { id: 'deck-recuperado', nome: 'Dono do id', cartas: [] },
    { id: 'deck-recuperado', nome: 'Repetido', cartas: [] },
    { id: 5, nome: 7, cartas: 'não é lista',
      energiasAuto: 'x', capa: 9, autoDeck: 'x' }];
  bruto.deckSelecionado = 'deck-recuperado';
  const dados = normalizarArquivoCarreira(bruto);
  const ids = dados.decksCarreira.map((d) => d.id);
  assert.equal(new Set(ids).size, 4);
  assert.equal(dados.decksCarreira[1].id, 'deck-recuperado');
  assert.equal(dados.deckSelecionado, 'deck-recuperado');
  assert.deepEqual(dados.decksCarreira[3].cartas, []);
  assert.equal(dados.decksCarreira[3].nome, '');
  assert.deepEqual(dados.decksCarreira[3].energiasAuto, []);
  assert.equal(dados.decksCarreira[3].capa, null);
  assert.equal('autoDeck' in dados.decksCarreira[3], false);
});

test('rival texto/número/lista vira null e a validação rejeita', () => {
  for (const rival of ['texto', 5, [], true]) {
    const bruto = carreiraValida();
    bruto.carreira.rival = rival;
    const dados = normalizarArquivoCarreira(bruto);
    assert.equal(dados.carreira.rival, null);
    assert.ok(validateCareerFile(dados).length > 0);
  }
});

test('moedas e pacotes fracionários/negativos/não finitos saneiam', () => {
  const casos = [[100.9, 100], [-50, 0], [NaN, 0], [Infinity, 0],
    [-Infinity, 0], ['1000', 0], [null, 0], [0, 0]];
  for (const [moedas, esperado] of casos) {
    const bruto = carreiraValida();
    bruto.carreira.moedas = moedas;
    const dados = normalizarArquivoCarreira(bruto);
    assert.equal(dados.carreira.moedas, esperado, `moedas=${moedas}`);
    assert.deepEqual(validateCareerFile(dados), []);
  }
  const bruto = carreiraValida();
  bruto.carreira.pacotes = [null, 'x',
    { colecao: 'me06', quantidade: 2.5 },
    { colecao: 'sv05', quantidade: -1 },
    { colecao: 5, quantidade: 3 },
    { quantidade: 2 },
    { colecao: 'sv06', quantidade: Infinity },
    { colecao: 'sv07', quantidade: 3, origem: 9 }];
  const dados = normalizarArquivoCarreira(bruto);
  assert.deepEqual(dados.carreira.pacotes, [
    { colecao: 'me06', quantidade: 2, origem: 'guardado' },
    { colecao: 'sv07', quantidade: 3, origem: 'guardado' }]);
});

test('historicoBatalhas [null] não quebra histórico nem nomes da IA', () => {
  const bruto = carreiraValida();
  bruto.historicoBatalhas = [null, 5, 'texto', [], {
    tipo: 'aleatoria', nomeOponente: 'Camila', vitoria: 1,
    data: 'não é data', dificuldade: 5,
    deckOponente: [null, { id: 'sv05-002', quantidade: 1.5 }],
    recompensa: { moedas: -5, pacotes: 2.5, promoId: 7,
      cartaOponenteId: 'sv05-009' } },
  { tipo: 'rival', nomeOponente: 9, deckOponente: 'x',
    recompensa: 'x' }];
  const dados = normalizarArquivoCarreira(bruto);
  assert.equal(dados.historicoBatalhas.length, 2);
  const [primeira, segunda] = dados.historicoBatalhas;
  assert.equal(primeira.data, null);
  assert.equal(primeira.dificuldade, null);
  assert.equal(primeira.vitoria, true);
  assert.deepEqual(primeira.deckOponente,
    [{ id: 'sv05-002', quantidade: 1 }]);
  assert.deepEqual(primeira.recompensa, { moedas: 0, pacotes: 2,
    promoId: null, cartaOponenteId: 'sv05-009' });
  assert.equal(segunda.nomeOponente, null);
  assert.deepEqual(segunda.deckOponente, []);
  assert.equal(segunda.recompensa, null);
  // O que evitarNomesIA/telaHistorico leem, sem lançar:
  const ultima = [...dados.historicoBatalhas].reverse()
    .find((h) => h.tipo === 'aleatoria');
  assert.equal(ultima.nomeOponente, 'Camila');
  // Guarda em memória também presente no main:
  assert.ok(mainJs.includes("h?.tipo === 'aleatoria'"));
  assert.ok(mainJs.includes(".filter((h) => h && typeof h === 'object')"));
});

test('estruturas vizinhas malformadas saneiam sem lançar', () => {
  const bruto = carreiraValida();
  bruto.nome = { nome: 'objeto' };
  bruto.criadaEm = 123;
  bruto.atualizadaEm = 'lixo';
  bruto.colecao = ['não', 'é', 'objeto'];
  bruto.desejadasManuais = 'x';
  bruto.vitrineAvulsas = 5;
  bruto.deckSelecionado = { id: 'deck-inicial' };
  const c = bruto.carreira;
  c.medalhas = [null, 'ouro', 5, { id: 'prata' }];
  c.estatisticas = { vitorias: 2.7, derrotas: -1 };
  c.estatisticasDificuldade = { facil: null,
    normal: { vitorias: 1.9, derrotas: 'x' } };
  c.primeirasVitorias = { 'facil:fogo': 'sim', 'facil:agua': 0 };
  c.ultimoArquetipo = { a: 5, b: 'Charizard ex' };
  c.ultimoNomeIA = 5;
  c.rival.nome = '';
  c.rival.pacotesCredito = 3.9;
  c.rival.pacotesAbertos = 'x';
  c.rival.inventario = [];
  c.rival.excedentes = 'x';
  c.rival.historicoPacotes = [null,
    { colecao: 'me06', cartas: ['sv05-001', 5, null, 'sv05-001'],
      novas: ['sv05-001', 'sv05-001'], descartadas: [null,
        { id: 'sv05-002', variante: 'estranha', quantidade: 1.5 }] }];
  c.rival.mudancasDeck = 'x';
  c.rival.historicoTrocas = [null, { enviada: { id: 'a' } }];
  c.rival.deck = [null, { id: 'sv05-002', quantidade: 2.5 }];
  c.rival.deckAnterior = 'x';
  c.rival.deckEscolhido = 'favorito';
  c.rival.estatisticas = 'x';
  const dados = normalizarArquivoCarreira(bruto);
  assert.equal(dados.nome, 'Carreira');
  assert.ok(!Number.isNaN(Date.parse(dados.criadaEm)));
  assert.equal(dados.atualizadaEm, dados.criadaEm);
  assert.deepEqual(dados.colecao, {});
  assert.deepEqual(dados.desejadasManuais, []);
  assert.equal(dados.vitrineAvulsas, null);
  assert.equal(dados.deckSelecionado, null);
  assert.deepEqual(c.medalhas.length, 4, 'entrada não é mutada');
  assert.deepEqual(dados.carreira.medalhas, ['ouro', { id: 'prata' }]);
  assert.deepEqual(dados.carreira.estatisticas,
    { vitorias: 2, derrotas: 0 });
  assert.deepEqual(dados.carreira.estatisticasDificuldade, {
    facil: { vitorias: 0, derrotas: 0 },
    normal: { vitorias: 1, derrotas: 0 } });
  assert.deepEqual(dados.carreira.primeirasVitorias,
    { 'facil:fogo': true });
  assert.deepEqual(dados.carreira.ultimoArquetipo,
    { b: 'Charizard ex' });
  assert.equal(dados.carreira.ultimoNomeIA, null);
  const rival = dados.carreira.rival;
  assert.equal(rival.nome, 'Rival');
  assert.equal(rival.pacotesCredito, 3);
  assert.equal(rival.pacotesAbertos, 1, 'cai p/ o tamanho do histórico');
  assert.deepEqual(rival.inventario, {});
  assert.deepEqual(rival.excedentes, {});
  assert.deepEqual(rival.historicoPacotes[0].cartas,
    ['sv05-001', 'sv05-001'], 'cópias repetidas se preservam');
  assert.deepEqual(rival.historicoPacotes[0].novas, ['sv05-001']);
  assert.deepEqual(rival.historicoPacotes[0].descartadas,
    [{ id: 'sv05-002', variante: 'normal', quantidade: 1 }]);
  assert.deepEqual(rival.mudancasDeck, []);
  assert.equal(rival.historicoTrocas.length, 1);
  assert.deepEqual(rival.deck, [{ id: 'sv05-002', quantidade: 2 }]);
  assert.equal(rival.deckAnterior, null);
  assert.equal('deckEscolhido' in rival, false);
  assert.deepEqual(rival.estatisticas, { vitorias: 0, derrotas: 0 });
  assert.deepEqual(validateCareerFile(dados), []);
});

test('entrada congelada não lança nem é mutada', () => {
  const bruto = carreiraValida();
  bruto.decksCarreira = [null, ...bruto.decksCarreira];
  bruto.carreira.moedas = 10.5;
  const antes = JSON.stringify(bruto);
  const congelar = (v) => {
    if (v && typeof v === 'object') {
      Object.values(v).forEach(congelar);
      Object.freeze(v);
    }
    return v;
  };
  const dados = normalizarArquivoCarreira(congelar(bruto));
  assert.equal(dados.carreira.moedas, 10);
  assert.equal(dados.decksCarreira.length, 2);
  assert.equal(JSON.stringify(bruto), antes);
});

test('careerSummary tolera arquivo malformado', () => {
  assert.deepEqual(careerSummary(null, 'a.json'), {
    arquivo: 'a.json', nome: 'a.json', tipoInicial: null, moedas: 0,
    pacotes: 0, criadaEm: null, atualizadaEm: null, vitorias: 0,
    derrotas: 0 });
  const resumo = careerSummary({ nome: 'Gui', carreira: {
    moedas: 10.9, pacotes: [null, { quantidade: 2.5 }],
    estatisticas: 'x' } }, 'gui.json');
  assert.equal(resumo.moedas, 10);
  assert.equal(resumo.pacotes, 2);
});

test('boot: try/catch por arquivo, quebrada ignorada, boa abre, aviso', () => {
  const iniciar = mainJs.slice(mainJs.indexOf('async function iniciar()'));
  assert.ok(iniciar.includes(
    'for (const c of Array.isArray(carreirasBrutas) ? carreirasBrutas : [])'));
  assert.ok(iniciar.includes('try {'));
  assert.ok(iniciar.includes('} catch (e) {'));
  assert.ok(iniciar.includes('carreirasIgnoradas++'));
  assert.ok(iniciar.includes('carreiras.push({ arquivo: c.arquivo, dados })'));
  // Sem o map sem proteção de antes e sem apagar arquivo ignorado:
  assert.ok(!iniciar.includes('.map((c) => ({ arquivo: c.arquivo,'));
  assert.ok(!iniciar.includes('deleteCareerFile'));
  // Aviso seguro: toast existente + string existente, sem diálogo
  // nativo, depois de abrir a tela (a boa abre primeiro):
  const posTela = iniciar.indexOf("irPara('carreira');");
  const posAviso = iniciar.indexOf("mostrarFeedback(tr('saveInvalido'))");
  assert.ok(posTela >= 0 && posAviso > posTela);
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(iniciar));
});

test('carregarCatalogo: erro diagnosticável, sem cachear vazio', () => {
  const inicio = mainJs.indexOf('async function carregarCatalogo(code)');
  const funcao = mainJs.slice(inicio,
    mainJs.indexOf('async function garantirCatalogos()', inicio));
  assert.ok(funcao.includes('try {'));
  assert.ok(funcao.includes('if (!r.ok) throw new Error(`HTTP ${r.status}`);'));
  assert.ok(funcao.includes('console.error('));
  assert.ok(funcao.includes('mostrarFeedback(`data/cartas.${code}.json'));
  assert.ok(funcao.includes('return {};'));
  // O comportamento antigo (vazio cacheado p/ a sessão) sumiu:
  assert.ok(!funcao.includes('catalogs[code] = r.ok ?'));
});

// Imports estáticos reais a partir do main, seguindo a cadeia
// main -> platform/core -> core, resolvidos p/ caminho em jogo/.
function importsReais() {
  const vistos = new Set();
  const fila = ['js/main.js'];
  while (fila.length) {
    const atual = fila.pop();
    if (vistos.has(atual)) continue;
    vistos.add(atual);
    const fonte = texto(`../jogo/${atual}`);
    const dir = atual.split('/').slice(0, -1);
    for (const m of fonte.matchAll(
      /(?:from|import)\s+'(\.[^']+)'/g)) {
      const partes = [...dir];
      for (const parte of m[1].split('/')) {
        if (parte === '..') partes.pop();
        else if (parte !== '.') partes.push(parte);
      }
      fila.push(partes.join('/'));
    }
  }
  return vistos;
}

test('PWA: APP_SHELL cobre todos os imports estáticos reais', () => {
  const bloco = swJs.slice(swJs.indexOf('const APP_SHELL = ['),
    swJs.indexOf('];', swJs.indexOf('const APP_SHELL = [')));
  const shell = [...bloco.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const reais = importsReais();
  assert.ok(reais.has('js/core/autodeck.js'));
  assert.ok(reais.has('js/core/plataforma-ui.js'));
  for (const modulo of reais) {
    assert.ok(shell.includes(modulo),
      `${modulo} importado mas fora do APP_SHELL (offline quebra)`);
  }
  // E nada no shell aponta p/ arquivo que não existe:
  for (const entrada of shell) {
    if (entrada === './') continue;
    assert.ok(existsSync(new URL(`../jogo/${entrada}`, import.meta.url)),
      `APP_SHELL tem ${entrada}, que não existe em jogo/`);
  }
  // Decisão registrada no sw.js: arte de pacote/moeda fora do
  // precache (pesado), entra pelo cache de uso.
  assert.ok(!shell.some((e) => e.startsWith('img/pacotes/')));
  assert.ok(!shell.some((e) => e.startsWith('img/moeda-icones/')));
});
