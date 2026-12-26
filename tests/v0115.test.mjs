// v0.11.5 — resíduo "Jogador" fora dos dados do save, Batalhar +
// Outras Batalhas, Abrir pacotes (x) e moedas no topo, confirmação
// de venda em modal próprio, filtro Categoria zera o Tipo e salvar
// deck permanece no editor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createCareerFile, migrateCareerFile, migrateProfile, defaultProfile,
  syncPlayerName, SCHEMA_VERSION,
} from '../jogo/js/core/save.js';
import {
  aplicarMudancaCategoriaFiltro, filtrarCartasEditor,
} from '../jogo/js/core/deckbuilder.js';
import {
  excessCopies, sellFromCollection, sellValue, normalizeCollection,
} from '../jogo/js/core/packs.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';

const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(
  new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(
  new URL('../jogo/index.html', import.meta.url), 'utf8');
const decks = JSON.parse(readFileSync(
  new URL('../jogo/data/decks-iniciais.json', import.meta.url), 'utf8'));
const cartas = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// ---------- Item 1: "Jogador" antigo removido dos dados ----------
test('item 1: save Guinsilva/Jogador regravado sem o resíduo', () => {
  // Formato exato dele: carreira Guinsilva, jogador e perfil no
  // padrão antigo 'Jogador'.
  const dadosBrutos = createCareerFile({
    nome: 'Guinsilva', nomeRival: 'Rival', tipo: 'grama',
    starterDecks: decks, colecaoPacotes: 'me06',
  });
  dadosBrutos.jogador = 'Jogador';
  const perfilBruto = {
    configuracoes: { lingua: 'pt-BR', nomeJogador: 'Jogador',
      nomeRival: 'Rival' },
  };
  // Abertura: migração + sincronização, como no iniciar().
  const dados = migrateCareerFile(dadosBrutos);
  const profile = migrateProfile(perfilBruto);
  assert.equal(syncPlayerName(profile, dados), 'Guinsilva');
  // Arquivo regravado (o que vai p/ save/): nenhum campo com o
  // padrão antigo, nem os campos duplicados.
  const carreiraRegravada = JSON.parse(JSON.stringify(dados));
  const perfilRegravado = JSON.parse(JSON.stringify(profile));
  assert.equal(carreiraRegravada.nome, 'Guinsilva');
  assert.equal('jogador' in carreiraRegravada, false);
  assert.equal('nomeJogador' in perfilRegravado.configuracoes, false);
  assert.ok(!JSON.stringify(carreiraRegravada).includes('"Jogador"'));
  assert.ok(!JSON.stringify(perfilRegravado).includes('"Jogador"'));
  // Perfil novo também nasce sem o campo.
  assert.equal('nomeJogador' in defaultProfile().configuracoes, false);
  // Abertura regrava limpo nos arquivos (detecção no bruto).
  assert.ok(mainJs.includes('arquivosComResiduo'));
  assert.ok(mainJs.includes('perfilComResiduo'));
  assert.ok(mainJs.includes(
    'await storeCareerFile(platform, entrada.arquivo, entrada.dados)'));
});

test('item 1: carreira chamada "Jogador" por escolha mantém o nome', () => {
  const dados = migrateCareerFile({
    ...createCareerFile({
      nome: 'Jogador', nomeRival: 'Rival', tipo: 'fogo',
      starterDecks: decks, colecaoPacotes: 'me06',
    }),
    jogador: 'Jogador',
  });
  assert.equal(dados.nome, 'Jogador');
  assert.equal('jogador' in dados, false);
  const profile = migrateProfile({
    configuracoes: { lingua: 'pt-BR', nomeJogador: 'Jogador' },
  });
  assert.equal(syncPlayerName(profile, dados), 'Jogador');
  assert.equal(dados.nome, 'Jogador');
  // Leitura de save antigo sem nome da carreira usa o jogador
  // significativo, sem quebrar.
  const semNome = migrateCareerFile({
    nome: '', jogador: 'Gui',
    carreira: dados.carreira, colecao: {}, decksCarreira: [],
  });
  assert.equal(semNome.nome, 'Gui');
  assert.equal('jogador' in semNome, false);
});

// ---------- Item 2: Batalhar + Outras Batalhas ----------
test('item 2: topo sem Espelho/Rival/Livre/IA vs IA; tela Batalhar', () => {
  // v0.15.0: abas montadas pelo JS (ITENS_MENU) com ícone; as
  // Configurações viraram a engrenagem da barra.
  const menuHtml = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  const telas = [...menuHtml.matchAll(/tela: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(telas, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  assert.ok(indexHtml.includes('id="botao-configuracoes"'));
  assert.ok(!indexHtml.includes('Batalha Espelho'));
  assert.ok(!indexHtml.includes('Modo Livre'));
  assert.ok(!indexHtml.includes('IA vs IA'));
  assert.equal(t('pt-BR', 'batalhar'), 'Batalhar');
  assert.equal(t('pt-BR', 'outrasBatalhas'), 'Outras Batalhas');
  const menu = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  assert.ok(menu.includes("{ tela: 'batalhaIA', chave: 'batalhar'"));
  assert.ok(!menu.includes('espelho'));
  assert.ok(!menu.includes("'livre'"));
  assert.ok(!menu.includes("'iaVsIa'"));
});

test('item 2: Outras Batalhas logo abaixo de Dificuldade (v0.11.6)', () => {
  const tela = mainJs.slice(mainJs.indexOf('function telaBatalhaIA'),
    mainJs.indexOf('// ---------- Histórico'));
  assert.ok(tela.includes("<h2>${esc(tr('batalhar'))}</h2>"));
  // Ordem pedida na v0.11.6: Dificuldade, Outras Batalhas, Tipo do
  // oponente, recompensa, Começar batalha.
  const posDificuldade = tela.indexOf("tr('escolherDificuldade')");
  const posOutras = tela.indexOf("tr('outrasBatalhas')");
  const posTipo = tela.indexOf("tr('tipoOponente')");
  const posComecar = tela.indexOf('comecar-batalha-ia');
  assert.ok(posDificuldade >= 0 && posDificuldade < posOutras);
  // v0.15.0: sem recompensa detalhada na tela.
  assert.ok(posOutras < posTipo && posTipo < posComecar);
  assert.ok(!tela.includes('recompensa-ia'));
  for (const id of ['outra-espelho', 'outra-rival', 'outra-livre',
      'outra-ia-vs-ia']) {
    assert.ok(tela.includes(`'${id}'`), id);
  }
  // Seleção, não início: clicar num modo só seleciona; quem começa é
  // o Começar batalha, despachando pelo modo (v0.11.6).
  assert.ok(tela.includes('data-modo-batalha'));
  assert.ok(tela.includes("iniciarBatalha('espelho')"));
  assert.ok(tela.includes("iniciarBatalha('rival')"));
  assert.ok(!tela.includes("irPara('livre')"));
  assert.ok(!tela.includes("irPara('iaVsIa')"));
  // Modal de alterações não salvas continua em todos os caminhos:
  // sair do editor p/ qualquer tela (incl. Batalhar/Livre/IA vs IA)
  // passa pela guarda central de irPara.
  const irPara = mainJs.slice(mainJs.indexOf('function irPara(tela)'),
    mainJs.indexOf('async function iniciar()'));
  assert.ok(irPara.includes('mostrarModalSairSemSalvar(tela)'));
  assert.ok(irPara.includes("telaAtual === 'editorDeck'"));
});

// ---------- Item 3: Abrir pacotes (x) ----------
test('item 3: menu de pacotes com contador, sem carreira sem número', () => {
  const chrome = mainJs.slice(mainJs.indexOf('function renderChrome'),
    mainJs.indexOf('async function persistirPerfil'));
  assert.ok(chrome.includes("tr('abrirPacotesX', { n: totalPacotesGuardados() })"));
  assert.ok(chrome.includes("item.tela === 'pacotes' && carreiraAtual"));
  assert.ok(mainJs.includes('const totalPacotesGuardados'));
  assert.equal(t('pt-BR', 'abrirPacotesX', { n: 7 }),
    'Loja (7)');
  // Sem carreira: item desabilitado e sem contador (padrão do topo).
  assert.ok(chrome.includes('item.carreira && !carreiraAtual'));
  assert.ok(chrome.includes(': tr(item.chave)'));
  // Atualiza ao ganhar/abrir/comprar: toda gravação da carreira
  // redesenha o topo (recompensa, abertura e compra persistem).
  const persistir = mainJs.slice(
    mainJs.indexOf('async function persistirCarreira'),
    mainJs.indexOf('async function carregarCatalogo'));
  assert.ok(persistir.includes('renderChrome();'));
  const pacotes = mainJs.slice(mainJs.indexOf('function telaPacotes'),
    mainJs.indexOf('// ---------- Rival'));
  assert.ok(pacotes.includes('await persistirCarreira();'));
  // Comprar já abre direto: não acumula pacote guardado.
  assert.ok(pacotes.includes('await abrirGuardado(colecao);'));
});

// ---------- Item 4: confirmação de venda em modal próprio ----------
test('item 4: vender pede confirmação em modal do jogo, sem confirm', () => {
  const colecao = mainJs.slice(mainJs.indexOf('function mostrarModalConfirmarVenda'),
    mainJs.indexOf('function telaDecks'));
  assert.ok(!colecao.includes('confirm('), 'sem confirm do navegador');
  assert.ok(!colecao.includes('alert('), 'sem alert do navegador');
  // Cancelar/Esc/clicar fora não vende; confirmar uma vez só.
  assert.ok(colecao.includes('data-venda="cancelar"'));
  assert.ok(colecao.includes("e.key === 'Escape'"));
  assert.ok(colecao.includes('if (e.target === modal) cancelar()'));
  assert.ok(colecao.includes('if (resolvido) return;'));
  assert.ok(colecao.includes('resolvido = true;'));
  // Individual mostra carta/quantidade/valor; repetidas, resumo.
  assert.ok(colecao.includes(
    "tr('confirmarVendaCarta', { nome, n: valor })"));
  assert.ok(colecao.includes('sellValue(catalogs.en[id], variante)'));
  assert.ok(colecao.includes(
    "tr('confirmarVendaRepetidas',\n        { quantidade, n: totalMoedas })"));
  assert.equal(t('pt-BR', 'confirmarVendaCarta',
    { nome: 'Pikachu', n: 80 }), 'Vender 1× Pikachu por 80 moedas?');
});

test('item 4: resumo das repetidas bate com a venda de verdade', () => {
  const id = Object.keys(cartas).find((k) =>
    cartas[k].category === 'Pokemon' && sellValue(cartas[k]) > 0);
  const colecao = normalizeCollection({ [id]: { normal: 7, foil: 1 } });
  const excessos = excessCopies(colecao, []);
  const quantidade = excessos.reduce((s, e) => s + e.quantidade, 0);
  const total = excessos.reduce((s, e) =>
    s + e.quantidade * sellValue(cartas[e.id], e.variante), 0);
  assert.equal(quantidade, 4); // 8 cópias, fica com 4
  // Vende primeiro as normais; foil fica.
  assert.deepEqual(excessos, [{ id, variante: 'normal', quantidade: 4 }]);
  let atual = colecao;
  let moedas = 0;
  for (const ex of excessos) {
    const r = sellFromCollection(atual, {
      id: ex.id, variante: ex.variante, quantidade: ex.quantidade,
      cardsById: cartas, protegidoAte: 4,
    });
    atual = r.colecao;
    moedas += r.moedas;
  }
  assert.equal(moedas, total);
  assert.equal(atual[id].normal, 3);
  assert.equal(atual[id].foil, 1);
});

// ---------- Item 5: moedas no topo ----------
test('item 5: moedas visíveis no topo, em tempo real, sem carreira vazias', () => {
  assert.ok(indexHtml.includes('id="moedas-topo"'));
  const chrome = mainJs.slice(mainJs.indexOf('function renderChrome'),
    mainJs.indexOf('async function persistirPerfil'));
  assert.ok(chrome.includes("document.getElementById('moedas-topo')"));
  assert.ok(chrome.includes(
    '`${tr(\'coins\')}: ${carreiraAtual.dados.carreira.moedas}`'));
  // Sem carreira não mostra valor errado: texto vazio (CSS esconde).
  assert.ok(chrome.includes("carreiraAtual\n      ?"));
  assert.ok(chrome.includes(": '';"));
  assert.ok(css.includes('.moedas-topo:empty'));
  // Recompensa/venda/compra persistem a carreira -> topo atualiza.
  const persistir = mainJs.slice(
    mainJs.indexOf('async function persistirCarreira'),
    mainJs.indexOf('async function carregarCatalogo'));
  assert.ok(persistir.includes('renderChrome();'));
});

// ---------- Item 6: categoria zera o tipo ----------
test('item 6: Treinador/Energia volta o Tipo p/ Todos; Pokémon não restaura', () => {
  const f = { categoria: 'Pokemon', tipo: 'Fire' };
  aplicarMudancaCategoriaFiltro(f, 'Trainer');
  assert.deepEqual(f, { categoria: 'Trainer', tipo: 'todos' });
  f.tipo = 'Water';
  aplicarMudancaCategoriaFiltro(f, 'Energy');
  assert.deepEqual(f, { categoria: 'Energy', tipo: 'todos' });
  aplicarMudancaCategoriaFiltro(f, 'Pokemon');
  assert.deepEqual(f, { categoria: 'Pokemon', tipo: 'todos' },
    'voltar p/ Pokémon não restaura o tipo anterior');
  // Com o tipo zerado, a grade de Treinadores não esvazia.
  const entradas = Object.keys(cartas).slice(0, 400).map((id) => ({
    id, card: cartas[id], nome: cartas[id].name, possuidas: 1, noDeck: 0,
  }));
  const treinadores = filtrarCartasEditor(entradas,
    { formato: 'todas', categoria: 'Trainer', tipo: 'todos' });
  assert.ok(treinadores.length > 0);
  assert.ok(treinadores.every((c) => c.card.category === 'Trainer'));
  // Construtor e catálogo (incl. coleção do rival) usam o helper.
  const editor = mainJs.slice(mainJs.indexOf('function telaEditorDeck'),
    mainJs.indexOf('\n// ---------- Batalha ----------'));
  const catalogo = mainJs.slice(mainJs.indexOf('async function telaCatalogo'),
    mainJs.indexOf('// ---------- Configurações'));
  assert.ok(editor.includes('aplicarMudancaCategoriaFiltro(f, e.target.value)'));
  assert.ok(catalogo.includes('aplicarMudancaCategoriaFiltro(f, e.target.value)'));
});

// ---------- Item 7 (corrigido): salvar permanece no editor ----------
test('item 7: salvar deck permanece na edição daquele deck', () => {
  const editor = mainJs.slice(mainJs.indexOf('function telaEditorDeck'),
    mainJs.indexOf('\n// ---------- Batalha ----------'));
  const handler = editor.slice(
    editor.indexOf('const salvarComTooltip'),
    editor.indexOf("document.getElementById('tirar-de-uso-editor')"));
  assert.ok(handler.includes('await salvar();'));
  assert.ok(handler.includes('telaEditorDeck();'),
    'depois de salvar, continua na tela de construção/edição');
  assert.ok(!handler.includes("irPara('decks')"),
    'salvar NÃO volta automaticamente p/ Meus Decks');
  // Botões do topo e do rodapé usam o mesmo comportamento
  // (v0.11.6: com tooltip "Deck salvo" acima do clicado).
  assert.ok(editor.includes("salvarComTooltip('rodape')"));
  assert.ok(editor.includes("salvarComTooltip('topo')"));
  // Sair pelos caminhos normais continua com o modal de alterações
  // não salvas, e Salvar e sair só navega porque ele pediu sair.
  assert.ok(mainJs.includes('mostrarModalSairSemSalvar(tela)'));
  assert.ok(mainJs.includes("tr('salvarESair')"));
  // Retorno da batalha de teste p/ o construtor mantido.
  assert.ok(mainJs.includes("irPara(editorDeck ? 'editorDeck' : 'decks')"));
  // Deck ativo inválido continua sem poder salvar (v0.11.3).
  const salvar = mainJs.slice(
    mainJs.indexOf('async function salvarEditorDeck'),
    mainJs.indexOf('function mostrarModalSairSemSalvar'));
  assert.ok(salvar.includes('return null;'));
  assert.ok(salvar.includes('dados.deckSelecionado === editorDeck.id'));
});

// ---------- Versão, textos e coroa ----------
test('v0.11.5: versão e textos novos nas 6 línguas, schema 5, coroa intacta', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.5', lingua);
    for (const chave of ['batalhar', 'outrasBatalhas', 'abrirPacotesX',
        'confirmarVendaTitulo', 'confirmarVendaCarta',
        'confirmarVendaRepetidas', 'confirmarVendaBotao']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  const contagens = LINGUAS.map((l) => Object.keys(STRINGS[l]).length);
  assert.ok(contagens.every((n) => n === contagens[0]),
    `chaves: ${contagens}`);
  assert.ok(indexHtml.includes('v0.16.5'));
  const coroa = readFileSync(
    new URL('../jogo/img/moeda-coroa.png', import.meta.url));
  assert.equal(createHash('md5').update(coroa).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});
