// v0.11.4 — menu de topo da Carreira, nome do jogador = nome da
// carreira (fonte única), catálogo no layout do construtor sem a
// coluna da direita, coleção do rival e copiar deck do rival.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCareerFile, migrateCareerFile, defaultProfile, migrateProfile,
  syncPlayerName, careerSummary, nomeSignificativo, SCHEMA_VERSION,
} from '../jogo/js/core/save.js';
import { filtrarCartasEditor } from '../jogo/js/core/deckbuilder.js';
import { normalizeCollection, collectionCount } from '../jogo/js/core/packs.js';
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

// Save no formato exato do Guinsilva: carreira 'Guinsilva' criada
// com o perfil ainda no padrão 'Jogador'.
function saveGuinsilva() {
  const dados = createCareerFile({
    nome: 'Guinsilva', jogador: 'Jogador', nomeRival: 'Rival',
    tipo: 'grama', starterDecks: decks, colecaoPacotes: 'me06',
  });
  // Recria a divergência antiga p/ provar a migração/sincronização.
  dados.jogador = 'Jogador';
  const profile = migrateProfile({
    configuracoes: { lingua: 'pt-BR', nomeJogador: 'Jogador',
      nomeRival: 'Rival' },
  });
  return { dados, profile };
}

// ---------- Item 2: nome do jogador = nome da carreira ----------
test('item 2: save Guinsilva/Jogador exibe Guinsilva em tudo', () => {
  const { dados, profile } = saveGuinsilva();
  // Migração do arquivo já deriva jogador do nome da carreira.
  const migrado = migrateCareerFile(dados);
  assert.equal(migrado.nome, 'Guinsilva');
  assert.equal('jogador' in migrado, false);
  assert.equal(careerSummary(migrado, 'guinsilva.json').nome,
    'Guinsilva');
  // Sincronização na abertura: carreira manda, resíduo some.
  assert.equal(syncPlayerName(profile, dados), 'Guinsilva');
  assert.equal(dados.nome, 'Guinsilva');
  assert.equal('jogador' in dados, false);
  assert.equal('nomeJogador' in profile.configuracoes, false);
});

test('item 2: criar carreira já nasce só com o nome digitado', () => {
  const dados = createCareerFile({
    nome: 'Guinsilva', jogador: 'Jogador', nomeRival: 'Rival',
    tipo: 'fogo', starterDecks: decks, colecaoPacotes: 'me06',
  });
  assert.equal(dados.nome, 'Guinsilva');
  assert.equal('jogador' in dados, false);
});

test('item 2: renomear nas Configurações renomeia a carreira atual', () => {
  const { dados, profile } = saveGuinsilva();
  syncPlayerName(profile, dados);
  // Fluxo do campo (autosave): grava o novo nome na carreira e sincroniza.
  dados.nome = 'Gui';
  assert.equal(syncPlayerName(profile, dados), 'Gui');
  assert.equal(careerSummary(dados, 'guinsilva.json').nome, 'Gui');
  // Outra carreira mantém o nome dela (não é global).
  const outra = createCareerFile({
    nome: 'Outra', jogador: 'Jogador', nomeRival: 'Rival',
    tipo: 'agua', starterDecks: decks, colecaoPacotes: 'me06',
  });
  assert.equal(syncPlayerName(profile, outra), 'Outra');
  assert.equal('nomeJogador' in profile.configuracoes, false);
  // UI: campo mostra o nome vigente e digitar grava na carreira.
  assert.ok(mainJs.includes(
    'id="nome-jogador" value="${esc(nomeJogador())}"'));
  assert.ok(mainJs.includes('carreiraAtual.dados.nome = novoNome;'));
  assert.ok(!mainJs.includes('carreiraAtual.dados.jogador = novoNome;'));
  // Sem o loop antigo que propagava p/ todas as carreiras.
  assert.ok(!mainJs.includes('entrada.dados.jogador = cfg.nomeJogador'));
});

test('item 2: sem "Jogador: Jogador" no cabeçalho nem na lista', () => {
  const carregada = mainJs.slice(
    mainJs.indexOf('function telaCarreiraCarregada'),
    mainJs.indexOf('// ---------- Batalha contra IA'));
  assert.ok(carregada.includes('<h2>${esc(nomeJogador())}</h2>'));
  assert.ok(!carregada.includes("tr('player')"));
  assert.ok(!mainJs.includes(
    '<strong>${esc(r.nome)}</strong> — ${esc(r.jogador'));
  // Batalha usa o mesmo nome vigente.
  assert.ok(mainJs.includes('nomes: [nomeJogador(), nomeOponente]'));
  assert.equal(nomeSignificativo('Jogador'), '');
  assert.equal(nomeSignificativo('Guinsilva'), 'Guinsilva');
});

// ---------- Item 1: menu de topo = menus da Carreira ----------
test('item 1: topo enxuto; Espelho/Rival/Livre/IA vs IA em Batalhar (v0.11.5)', () => {
  const menuJs = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  const telas = [...menuJs.matchAll(/tela: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(telas, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  assert.ok(indexHtml.includes('id="botao-configuracoes"'));
  assert.ok(!indexHtml.includes('data-acao-menu'));
  for (const trecho of ["tela: 'batalhaIA', chave: 'batalhar'",
      "tela: 'historico'", "tela: 'rival'", "tela: 'pacotes'",
      "tela: 'decks'", "tela: 'colecao'"]) {
    assert.ok(mainJs.includes(trecho), trecho);
  }
  // Catálogo fora do menu (2026-12-26), página mantida no código
  // e coleção do rival continua usando a mesma tela.
  assert.ok(!menuJs.includes("tela: 'catalogo'"));
  assert.ok(mainJs.includes('async function telaCatalogo()'));
  assert.ok(mainJs.includes("catalogoModo = 'rival'"));
  // Só a inicialização do modo é 'geral'; nenhum menu/atalho
  // volta a apontar p/ o catálogo geral.
  assert.equal((mainJs.match(/catalogoModo = 'geral'/g) || []).length, 1);
  assert.equal((mainJs.match(/irPara\('catalogo'\)/g) || []).length, 1);
  assert.ok(!mainJs.includes("acao: 'espelho'"));
  assert.ok(!mainJs.includes("tela: 'livre'"));
  assert.ok(!mainJs.includes("tela: 'iaVsIa'"));
  // Sem carreira, item desabilitado; ativo marcado.
  assert.ok(mainJs.includes('item.carreira && !carreiraAtual'));
  assert.ok(css.includes('nav button:disabled'));
  // Tela da Carreira não repete os cards de navegação.
  assert.ok(!mainJs.includes('id="acoes-carreira"'));
  assert.ok(!mainJs.includes('grade-menu'));
  // Sair do editor pelo topo passa pelo modal (guarda em irPara).
  assert.ok(mainJs.includes('mostrarModalSairSemSalvar(tela)'));
  // Retornos de batalha/teste intactos.
  assert.ok(mainJs.includes("irPara(editorDeck ? 'editorDeck' : 'decks')"));
  // v0.11.6: sair do IA vs IA volta p/ Batalhar, modo selecionado.
  assert.ok(!mainJs.includes("irPara('iaVsIa')"));
  assert.ok(mainJs.includes("selecaoIA.modo = 'iaVsIa';\n    irPara('batalhaIA')"));
});

// ---------- Item 3: catálogo = layout do construtor, sem painel ----------
test('item 3: catálogo usa grade/filtros do construtor, sem coluna direita', () => {
  const catalogo = mainJs.slice(mainJs.indexOf('async function telaCatalogo'),
    mainJs.indexOf('// ---------- Configurações'));
  assert.ok(catalogo.includes('class="catalogo"'));
  assert.ok(catalogo.includes('construtor-principal'));
  assert.ok(catalogo.includes('construtor-filtros'));
  assert.ok(catalogo.includes('class="editor-grade" id="catalogo-grade"'));
  assert.ok(catalogo.includes('editor-tile catalogo-tile'));
  assert.ok(catalogo.includes('filtrarCartasEditor(todas, filtros)'));
  assert.ok(catalogo.includes('tiposPresentes(catalogs.en, f.formato)'));
  // Sem painel/lista de deck à direita e sem +/- de deck.
  assert.ok(!catalogo.includes('editor-painel'));
  assert.ok(!catalogo.includes('data-editor-mais'));
  assert.ok(!catalogo.includes('data-editor-menos'));
  // Leitura ao clicar, selo de quantidade possuída.
  assert.ok(catalogo.includes('data-catalogo-carta'));
  assert.ok(catalogo.includes('detalheCarta('));
  assert.ok(catalogo.includes('editor-selo-qtd'));
  // Largura toda, como o editor.
  assert.ok(css.includes('body.em-catalogo main'));
  assert.ok(css.includes('.catalogo {'));
  // v0.13: coleção e venda usa o mesmo layout (em-catalogo).
  assert.ok(mainJs.includes("tela === 'catalogo' || tela === 'colecao'"));
});

// ---------- Item 4: coleção do rival na mesma tela ----------
test('item 4: botão abaixo de Cartas novas recentes abre a coleção do rival', () => {
  const rival = mainJs.slice(mainJs.indexOf('function telaRival'),
    mainJs.indexOf('function telaColecao'));
  const posTitulo = rival.indexOf("tr('rivalCartasNovas')");
  const posBotao = rival.indexOf('id="ver-colecao-rival"');
  assert.ok(posTitulo >= 0 && posBotao > posTitulo);
  assert.ok(rival.includes("tr('visualizarColecaoRival')"));
  assert.ok(rival.includes("catalogoModo = 'rival'"));
  assert.equal(t('pt-BR', 'visualizarColecaoRival'),
    'Visualizar coleção do rival');
  // Mesma tela, só as cartas dele (inventário + excedentes), leitura.
  assert.ok(mainJs.includes('function colecaoDoRival()'));
  assert.ok(mainJs.includes("rival?.inventario"));
  assert.ok(mainJs.includes("rival?.excedentes"));
  assert.ok(mainJs.includes('soPossuidas: doRival || f.soPossuidas'));
  assert.ok(mainJs.includes('!doRival || c.possuidas > 0'));
  // Mescla de quantidades: inventário 4 + excedente 2 = 6 possuídas.
  const mesclada = {};
  for (const fonte of [{ 'me06-001': 4 }, { 'me06-001': { normal: 2 } }]) {
    const norm = normalizeCollection(fonte);
    for (const [id, e] of Object.entries(norm)) {
      const atual = mesclada[id] ||
        (mesclada[id] = { normal: 0, reverse: 0, foil: 0 });
      atual.normal += e.normal || 0;
    }
  }
  assert.equal(collectionCount(mesclada, 'me06-001'), 6);
  // Filtro do construtor respeita posse (base da coleção do rival).
  const entradas = Object.keys(cartas).slice(0, 50).map((id) => ({
    id, card: cartas[id], nome: cartas[id].name,
    possuidas: id === 'me06-001' ? 6 : 0, noDeck: 0,
  }));
  const filtradas = filtrarCartasEditor(entradas,
    { formato: 'todas', soPossuidas: true })
    .filter((c) => c.possuidas > 0);
  assert.deepEqual(filtradas.map((c) => c.id), ['me06-001']);
});

// ---------- Item 5: deck atual do rival sem (60/60) + copiar ----------
test('item 5: título sem (60/60) e botão Copiar deck ao lado', () => {
  const rival = mainJs.slice(mainJs.indexOf('function telaRival'),
    mainJs.indexOf('function telaColecao'));
  assert.ok(rival.includes(
    '<div class="titulo-com-botao"><h3>${esc(tr(\'rivalDeckAtual\'))}</h3>'));
  assert.ok(!rival.includes('deckTotal(c.rival.deck)}/60'));
  assert.ok(rival.includes('id="copiar-deck-rival"'));
  assert.ok(rival.includes("tr('copiarDeck')"));
  assert.ok(rival.includes('copiarDeckParaJogador(c.rival.deck,'));
  // Mesma cópia sempre ativa do histórico (incompleto não jogável).
  assert.ok(mainJs.includes('function copiarDeckParaJogador(cartas, nome, opcoes = {})'));
  assert.ok(mainJs.includes('energiasAuto: [],'));
  assert.ok(css.includes('.titulo-com-botao'));
});

// ---------- Versão e textos ----------
test('v0.11.5: versão, textos novos nas 6 línguas, save schema 5', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.5', lingua);
    for (const chave of ['visualizarColecaoRival', 'colecaoDoRival',
        'copiarDeck', 'navCatalog', 'batalhaContraIA', 'batalhar',
        'outrasBatalhas', 'abrirPacotesX', 'confirmarVendaTitulo']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  const contagens = LINGUAS.map((l) => Object.keys(STRINGS[l]).length);
  assert.ok(contagens.every((n) => n === contagens[0]),
    `chaves: ${contagens}`);
  assert.ok(indexHtml.includes('v0.16.5'));
});
