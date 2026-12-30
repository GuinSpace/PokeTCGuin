// v0.15.0 — PokéTCGuin: visual aprovado (mockups rodadas 1-4),
// capa do deck, um botão por pacote, "E" de Expandido, PWA,
// tela de virar o celular e registro retrátil. Save compatível
// com a v0.14.5 (schema v5, capa é campo aditivo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  capaDoDeck, normalizarAutoDeck, deckEditorSujo, deckImportadoEditor,
  limparDeckEditor,
} from '../jogo/js/core/deckbuilder.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION, normalizarArquivoCarreira, validateCareerFile,
  createCareerFile } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const indexHtml = texto('../jogo/index.html');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const fatia = (inicio, fim) => main.slice(main.indexOf(inicio),
  main.indexOf(fim, main.indexOf(inicio)));

test('nome PokéTCGuin e versão v0.15.0 nas 6 línguas, schema 5', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].appTitle, 'PokéTCGuin', l);
    assert.equal(STRINGS[l].version, 'v0.17.2', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(indexHtml.includes('<title>PokéTCGuin</title>'));
  assert.ok(indexHtml.includes('>v0.17.2<'));
  assert.ok(indexHtml.includes('img/logo-poketcguin.svg'));
});

test('textos novos da v0.15 nas 6 línguas', () => {
  for (const chave of ['cartasNaColecao',
    'atalhoHistoricoSub', 'atalhoDecksSub', 'atalhoColecaoSub',
    'atalhoLojaSub', 'atalhoCompetitivosSub', 'atalhoRivalSub',
    'meuDeck', 'editarDeckTitulo', 'nomeDoBaralho', 'cartaDeCapa',
    'salvar', 'jogarComoAplicativo', 'instalar', 'vireCelular',
    'telaCheia', 'abrirRegistro', 'fecharRegistro']) {
    for (const l of LINGUAS) assert.ok(STRINGS[l][chave], `${l}:${chave}`);
  }
  assert.equal(t('pt-BR', 'jogarComoAplicativo'),
    'Jogar como aplicativo');
  assert.equal(t('pt-BR', 'instalar'), 'Instalar');
  assert.equal(t('pt-BR', 'vireCelular'), 'Vire seu celular');
});

test('coroa da moeda intocada (MD5)', () => {
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('capa do deck: escolhida vale, fora da lista troca sozinha', () => {
  const deck = { nome: 'Água', capa: 'me01-002', cartas: [
    { id: 'mee-003', quantidade: 12 },
    { id: 'me01-001', quantidade: 4 },
    { id: 'me01-002', quantidade: 2 },
  ] };
  assert.equal(capaDoDeck(deck), 'me01-002');
  // Capa saiu da lista: primeira carta que não é Energia Básica.
  deck.cartas = deck.cartas.filter((e) => e.id !== 'me01-002');
  assert.equal(capaDoDeck(deck), 'me01-001');
  // Só Energias: a primeira; deck vazio: null.
  assert.equal(capaDoDeck({ cartas: [{ id: 'mee-003', quantidade: 3 }] }),
    'mee-003');
  assert.equal(capaDoDeck({ cartas: [] }), null);
  // Save antigo sem capa: normalizar preenche sem quebrar nada.
  const antigo = { nome: 'Velho', cartas: [{ id: 'me01-001', quantidade: 4 }] };
  normalizarAutoDeck(antigo);
  assert.equal(antigo.capa, 'me01-001');
  // Trocar a capa conta como edição não salva.
  const foto = JSON.parse(JSON.stringify(antigo));
  antigo.capa = 'me01-001';
  assert.equal(deckEditorSujo(antigo, foto), false);
  const outro = { ...foto, cartas: [...foto.cartas,
    { id: 'me01-002', quantidade: 1 }], capa: 'me01-002' };
  assert.equal(deckEditorSujo(outro, foto), true);
  // Importar/exportar e limpar carregam a capa.
  const importado = deckImportadoEditor({ nome: 'X', capa: 'me01-002',
    cartas: [{ id: 'me01-001', quantidade: 4 },
      { id: 'me01-002', quantidade: 2 }] });
  assert.equal(importado.capa, 'me01-002');
  limparDeckEditor(importado);
  assert.equal(importado.capa, null);
});

test('save da v0.14.5 (sem capa) migra e valida igual', () => {
  const decksIniciais = JSON.parse(texto(
    '../jogo/data/decks-iniciais.json'));
  const saveAntigo = createCareerFile({ nome: 'Guinsilva',
    nomeRival: 'Azul', tipo: 'agua', starterDecks: decksIniciais,
    colecaoPacotes: 'me06' });
  delete saveAntigo.decksCarreira[0].capa; // como era na v0.14.5
  const migrado = normalizarArquivoCarreira(saveAntigo);
  assert.deepEqual(validateCareerFile(migrado), []);
  assert.equal(migrado.decksCarreira[0].capa, undefined);
  assert.equal(migrado.nome, 'Guinsilva');
});

test('barra do jogo: logo, abas com ícone, moedas e engrenagem', () => {
  assert.ok(indexHtml.includes('class="barra-jogo"'));
  assert.ok(indexHtml.includes('id="moedas-topo"'));
  assert.ok(indexHtml.includes('id="botao-configuracoes"'));
  const menu = fatia('const ITENS_MENU', 'const totalPacotesGuardados');
  for (const tela of ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']) {
    assert.ok(menu.includes(`tela: '${tela}'`), tela);
  }
  assert.ok(menu.includes('icone:'));
  assert.ok(main.includes("iconeHtml('engrenagem')"));
  assert.ok(main.includes('moeda-pilula'));
  // Subset Font Awesome ampliado (engrenagem/lápis) com licença.
  const fonte = readFileSync(new URL(
    '../jogo/fonts/fa-solid-900-subset.woff2', import.meta.url));
  assert.ok(fonte.length > 2000);
  assert.ok(existsSync(new URL('../jogo/fonts/LICENSE-fontawesome.txt',
    import.meta.url)));
  assert.ok(main.includes("engrenagem: '\\uf013'"));
  assert.ok(main.includes("lapis: '\\uf303'"));
});

test('home-ponte: só Batalhar, sem tabela/pacotes esperando', () => {
  const home = fatia('function telaCarreiraCarregada()',
    '// ---------- Batalhar');
  assert.ok(home.includes("tr('cartasNaColecao'"));
  assert.ok(home.includes('home-carta-flutuante'));
  assert.ok(home.includes("data-ir=\"batalhaIA\""));
  assert.ok(!home.includes('packsStored'));
  assert.ok(!home.includes('estatisticas'));
  assert.ok(!home.includes('abrirPacotesX'));
  // Atalhos p/ os menus (Rival/Histórico/Coleção continuam lá).
  for (const tela of ['historico', 'decks', 'colecao', 'pacotes',
    'competitivos', 'rival']) {
    assert.ok(home.includes(`'${tela}'`), tela);
  }
});

test('Batalhar: sem recompensa na tela, Expandido só com "E"', () => {
  const tela = fatia('function telaBatalhaIA()', '// ---------- Histórico');
  assert.ok(!tela.includes('recompensa-ia'));
  assert.ok(!tela.includes('chancePromo'));
  assert.ok(!tela.includes('textoRecompensaFaixa'));
  assert.ok(tela.includes('capaDoDeck(atual.deck)'));
  assert.ok(tela.includes('deck-capa-mini'));
  const selo = fatia('function seloHtml(selo)', 'function seloDaCarta');
  assert.ok(selo.includes('selo-expandido'));
  assert.ok(selo.includes("if (selo === 'padrao') return '';"));
  assert.ok(css.includes('.selo-expandido'));
  assert.ok(!main.includes("tr('badgeStandard')"));
});

test('Loja: avulsas no topo, Pacotes, um botão por pacote', () => {
  const tela = fatia('function telaPacotes()', 'function telaRival()');
  assert.ok(tela.indexOf("tr('lojaAvulsasTitulo')")
    < tela.indexOf("tr('pacotesTitulo')"));
  assert.ok(tela.includes('${guardados > 0'));
  assert.ok(tela.includes('loja-abrir'));
  // Um único bloco de ações com Abrir OU Comprar.
  assert.equal(tela.split('data-abrir-pacote-colecao="${').length - 1, 1);
  assert.equal(tela.split('data-comprar-pacote-colecao="${').length - 1, 1);
  assert.ok(css.includes('.loja-pacote img'));
  assert.ok(css.includes('height:300px'));
});

test('Construtor: lápis, pop-up nome/capa, Auto embaixo da qtd', () => {
  assert.ok(main.includes('id="editar-nome-capa"'));
  assert.ok(main.includes("iconeHtml('lapis')"));
  assert.ok(main.includes('function abrirModalNomeCapaDeck()'));
  assert.ok(main.includes("tr('nomeDoBaralho')"));
  assert.ok(main.includes("tr('cartaDeCapa')"));
  assert.ok(main.includes('data-capa='));
  const editor = fatia('function telaEditorDeck()',
    '// ---------- Batalha ----------');
  assert.ok(editor.includes('editor-energia-controles'));
  assert.ok(editor.includes('autoAtivo ? \'\''));
  assert.ok(editor.includes("tr('testarIA')")
    || editor.includes('testar-deck'));
  for (const secao of ['secaoPokemon', 'secaoTreinadores',
    'secaoEnergia']) {
    assert.ok(editor.includes(secao), secao);
  }
  assert.ok(css.includes('.editor-grade'));
  assert.ok(css.includes('overflow-y:auto'));
  // Capa aparece na seleção de decks.
  const decks = fatia('function telaDecks()', 'const ENERGIAS_BASICAS');
  assert.ok(decks.includes('capaDoDeck(deck)'));
  assert.ok(decks.includes('deck-capa'));
});

test('Batalha: sem Prêmios restantes, mão sem contador, registro', () => {
  const nome = fatia('function nomeLadoHtml', '// v0.9: carta entrando');
  assert.ok(!nome.includes('premiosRestantes'));
  assert.ok(!main.includes('mao-oponente-contador'));
  assert.ok(main.includes('id="alternar-registro"'));
  assert.ok(main.includes('registro-aberto'));
  assert.ok(css.includes('.batalha-tela.registro-aberto .coluna-log'));
  assert.ok(css.includes('translateX(105%)'));
  // Desistir/encerrar fora da coluna retrátil (sempre à mão).
  assert.ok(main.includes('class="batalha-acoes"'));
  assert.ok(main.includes('id="desistir"'));
  assert.ok(main.includes('id="encerrar"'));
});

test('PWA: manifest, ícones, service worker e botão Instalar', () => {
  const manifest = JSON.parse(texto('../jogo/manifest.webmanifest'));
  assert.equal(manifest.name, 'PokéTCGuin');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'landscape');
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512'));
  for (const icone of manifest.icons) {
    assert.ok(existsSync(new URL(`../jogo/${icone.src}`,
      import.meta.url)), icone.src);
  }
  assert.ok(indexHtml.includes('rel="manifest"'));
  const sw = texto('../jogo/sw.js');
  assert.ok(sw.includes("addEventListener('install'"));
  assert.ok(sw.includes("addEventListener('fetch'"));
  assert.ok(sw.includes('/api/'));
  assert.ok(sw.includes('data/cartas.pt-BR.json'));
  assert.ok(main.includes('beforeinstallprompt'));
  assert.ok(main.includes(
    "container.register('sw.js', { updateViaCache: 'none' })"));
  const config = fatia('function telaConfiguracoes()',
    '// Salva o deck em edição');
  assert.ok(config.includes("tr('jogarComoAplicativo')"));
  assert.ok(config.includes("tr('instalar')"));
  assert.ok(config.includes('id="instalar-app"'));
});

test('Vire seu celular: só título e botão, tela cheia + girar', () => {
  assert.ok(indexHtml.includes('id="vire-celular"'));
  assert.ok(indexHtml.includes('id="vire-celular-botao"'));
  assert.ok(!indexHtml.includes('é jogado'));
  assert.ok(main.includes('requestFullscreen'));
  assert.ok(main.includes("screen.orientation?.lock?.('landscape')"));
  assert.ok(main.includes('atualizarVireCelular'));
  assert.ok(css.includes('.vire-celular'));
  assert.ok(css.includes('100dvh'));
  assert.ok(css.includes('env(safe-area-inset-left)'));
});

test('visual: zebrado, sem rolagem de página, cores do tema', () => {
  assert.ok(css.includes('repeating-linear-gradient(45deg'));
  assert.ok(css.includes('--vermelho:#e3352b'));
  assert.ok(css.includes('--azul:#1557d6'));
  assert.ok(css.includes('overflow:hidden'));
  assert.ok(css.includes('main > .painel'));
  assert.ok(css.includes('.home-batalhar'));
});
