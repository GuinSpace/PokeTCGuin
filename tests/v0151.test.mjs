// v0.15.1 — correções dos prints dele: fundo zebrado estático
// sem emenda, decks competitivos
// sem duplicar ao resetar e batalha mobile sem a faixa inferior
// não aprovada. Save compatível (schema v5), coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  mesclarListasCompetitivas, deduplicarListasCompetitivas,
  chavesListaCompetitiva,
} from '../jogo/js/core/competitivos.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const indexHtml = texto('../jogo/index.html');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.3', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(indexHtml.includes('>v0.17.3<'));
  const sw = texto('../jogo/sw.js');
  assert.ok(sw.includes("const CACHE = 'poketcguin-v0.17.3';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('fundo zebrado estático, sem animação e sem emenda de tile', () => {
  assert.ok(!css.includes('zebrado-lento'));
  assert.ok(!css.includes('background-size:200%'));
  const inicioCorpo = css.indexOf('body { display:flex');
  const corpo = css.slice(inicioCorpo,
    css.indexOf('@media (prefers-reduced-motion', inicioCorpo));
  assert.ok(corpo.includes('repeating-linear-gradient(45deg'));
  assert.ok(!corpo.includes('animation'));
  assert.ok(!corpo.includes('background-size'));
  assert.ok(!corpo.includes('background-position'));
});

test('barra do topo: restaurada à v0.15.0, deslizando (v0.15.5)', () => {
  // Ele nunca pediu compactar, quebrar em linhas nem tirar a
  // rolagem: uma linha, menu com deslizamento horizontal como na
  // v0.15.0 (overflow-x:auto, sem barra de rolagem visível).
  assert.ok(css.includes(
    'header.barra-jogo nav { flex:1; display:flex; gap:4px;'
    + ' padding:0;\n  flex-wrap:nowrap; overflow-x:auto;'
    + ' scrollbar-width:none; }'));
  assert.ok(css.includes(
    'header.barra-jogo nav::-webkit-scrollbar { display:none; }'));
  // Sem compactação por faixa de largura nem ajuste fino em JS.
  assert.ok(!css.includes('--barra-escala'));
  assert.ok(!css.includes('--b-fonte'));
  assert.ok(!main.includes('ajustarBarraTopo'));
  assert.ok(!css.includes('header.barra-jogo nav { order:3'));
  // Rodinha sobre o menu + segurar e deslizar, sem clique
  // acidental ao soltar (comportamento testado na v0.15.5).
  assert.ok(main.includes("menu.addEventListener('wheel'"));
  assert.ok(main.includes("menu.addEventListener('pointerdown'"));
  // Loja/home sem corte em tela estreita.
  assert.ok(css.includes('minmax(min(170px,100%),1fr)'));
  assert.ok(css.includes('minmax(min(180px,100%),1fr)'));
});

// --- Decks competitivos: os 16 repetidos ao resetar ---
const lista = (i, extra = {}) => ({
  id: `lim-emb${i}`, arquetipo: `Arquétipo ${i}`,
  jogador: `Jogador ${i}`, torneio: 'Regional Exemplo',
  data: '2026-12-20', colocacao: i + 1,
  cartas: [{ id: `me01-00${(i % 9) + 1}`, quantidade: 4 },
    { id: 'mee-003', quantidade: 56 }],
  ...extra,
});

test('reset: top 16 com torneio renomeado não volta como novo', () => {
  const embutidas = Array.from({ length: 16 }, (_, i) => lista(i));
  // Resetou (save limpo) e atualizou: a fonte devolve o mesmo
  // top 16, mas o torneio foi renomeado e os ids mudaram.
  const daFonte = embutidas.map((l, i) => ({
    ...l, id: `lim-novo${i}`,
    torneio: 'Regional Exemplo — edição especial!',
  }));
  const { listas, adicionadas } =
    mesclarListasCompetitivas(embutidas, daFonte);
  assert.equal(adicionadas.length, 0);
  assert.equal(listas.length, 16);
  // Atualizar de novo continua 0 (nada se acumula).
  const outra = mesclarListasCompetitivas(listas, daFonte);
  assert.equal(outra.adicionadas.length, 0);
  assert.equal(outra.listas.length, 16);
});

test('reset: arquivo já duplicado se limpa na leitura/gravação', () => {
  const embutidas = Array.from({ length: 16 }, (_, i) => lista(i));
  // save/decks-competitivos.json com cópias das embutidas +
  // repetidas entre si (estado de quem já sofreu o bug).
  const guardadas = [...embutidas.map((l) => ({ ...l })),
    ...embutidas.map((l, i) => ({ ...l, id: `lim-copia${i}` }))];
  assert.equal(deduplicarListasCompetitivas(guardadas).length, 16);
  // Leitura do jogo: baixadas limpas = só o que não é embutida.
  const baixadasLimpas =
    mesclarListasCompetitivas(embutidas, guardadas).adicionadas;
  assert.equal(baixadasLimpas.length, 0);
  // Gravação: existentes duplicadas não sobrevivem à mescla.
  const gravadas = mesclarListasCompetitivas(guardadas, []).listas;
  assert.equal(gravadas.length, 16);
  // O main regrava limpo quando o arquivo tinha repetidas.
  assert.ok(main.includes('baixadasLimpas'));
  assert.ok(main.includes('deduplicarListasCompetitivas'));
});

test('dedup não apaga lista de verdade diferente', () => {
  const a = lista(0);
  // Outro jogador, mesmas 60 cartas, mesmo torneio: lista própria.
  const b = lista(1, { jogador: 'Outra Pessoa', colocacao: 2,
    cartas: a.cartas });
  // Mesmo jogador em outro torneio/data com deck diferente.
  const c = lista(2, { jogador: a.jogador, torneio: 'Outro Regional',
    data: '2026-12-27', colocacao: 1,
    cartas: [{ id: 'me01-002', quantidade: 4 },
      { id: 'mee-002', quantidade: 56 }] });
  const { listas, adicionadas } =
    mesclarListasCompetitivas([a], [b, c]);
  assert.equal(adicionadas.length, 2);
  assert.equal(listas.length, 3);
  assert.ok(chavesListaCompetitiva(a).length >= 3);
  // Biblioteca embutida real: nenhuma repetida nela mesma.
  const biblioteca = JSON.parse(texto(
    '../jogo/data/decks-competitivos.json')).listas;
  assert.equal(
    deduplicarListasCompetitivas(biblioteca).length,
    biblioteca.length);
});

test('batalha mobile: sem faixa inferior, ações flutuando à direita', () => {
  const mobile = css.slice(css.indexOf(
    '/* Batalha no celular deitado'));
  // Campo na tela inteira, uma linha só (sem linha de ações).
  assert.ok(mobile.includes('grid-template-areas:"campo"'));
  assert.ok(mobile.includes('height:100dvh'));
  assert.ok(mobile.includes('width:100dvw'));
  assert.ok(mobile.includes('env(safe-area-inset-right)'));
  assert.ok(mobile.includes('env(safe-area-inset-bottom)'));
  // Ações fora do fluxo, à direita e no meio da altura — nada de
  // faixa branca embaixo (border-top/background da faixa antiga
  // não valem mais neste bloco).
  const acoes = mobile.slice(mobile.indexOf('.batalha-acoes {'),
    mobile.indexOf('.batalha-tela.registro-aberto'));
  assert.ok(acoes.includes('position:fixed'));
  assert.ok(acoes.includes('background:transparent'));
  assert.ok(acoes.includes('border:none'));
  assert.ok(!acoes.includes('border-top'));
  // Registro discreto só com ícone, alvo de dedo; Encerrar/
  // Desistir com altura mínima de toque.
  assert.ok(mobile.includes('.botao-registro {'));
  assert.ok(mobile.includes('width:44px; height:44px'));
  assert.ok(mobile.includes('font-size:0'));
  assert.ok(mobile.includes('min-height:46px'));
  assert.ok(mobile.includes('min-height:44px'));
  assert.ok(main.includes('aria-label="${esc(tr(registroAberto'));
  // Registro continua retrátil por botão, coluna à direita.
  assert.ok(css.includes(
    '.batalha-tela.registro-aberto .coluna-log'));
  assert.ok(mobile.includes('width:min(340px,82dvw)'));
});

test('batalha mobile: cartas cabem sem sobrepor nem duplicar pilhas', () => {
  const mobile = css.slice(css.indexOf(
    '/* Batalha no celular deitado'));
  // Tamanhos pela altura real (v0.15.5, print 760x360: banco
  // cortado embaixo da mão, Energias escondidas).
  assert.ok(mobile.includes('--hb:clamp(36px,12.5dvh,84px)'));
  assert.ok(mobile.includes('--ha:clamp(50px,17dvh,128px)'));
  assert.ok(mobile.includes('--h-mao-cheia:clamp(76px,25dvh,170px)'));
  // Banner não empurra o campo nem joga as pilhas do oponente
  // sobre as do jogador (causa do Deck/Descarte duplicado).
  assert.ok(mobile.includes('.campo.com-banner { padding-top:16px;'));
  assert.ok(mobile.includes(
    '.campo.com-banner .pilhas-oponente { top:26px; }'));
  assert.ok(!mobile.includes('top:156px'));
  // Mão na largura inteira da parte de baixo (v0.15.8, pedido
  // dele: antes reservava os cantos com 100% - 310px e as cartas
  // encolhiam a partir de 7); deck/descarte sobem 8px e o nome
  // sai de baixo da mão.
  assert.ok(mobile.includes('.mao-jogador { left:calc(8px'));
  assert.ok(mobile.includes('width:auto; transform:none; }'));
  assert.ok(mobile.includes(
    '.pilhas-jogador { bottom:calc(var(--mao-visivel) + 16px); }'));
  // Conta de altura (v0.15.5): topo + banco + arena + banco +
  // reserva da mão (parte visível + 14) cabe de 320 a 430px, e
  // o pé do banco + Energias (6px abaixo) fica acima da mão.
  for (const dvh of [320, 360, 375, 412, 430]) {
    const hb = Math.max(36, Math.min(84, 0.125 * dvh));
    const ha = Math.max(50, Math.min(128, 0.17 * dvh));
    const hMao = Math.max(76, Math.min(170, 0.25 * dvh));
    const maoVisivel = hMao * 0.66;
    const topo = Math.max(20, Math.min(30, 0.083 * dvh));
    const banco = 2 + 4 + hb + 2 + 2; // bordas + respiros + carta
    const arena = 2 + 2 * (ha + 4) + 6;
    const total = topo + banco + arena + banco
      + (maoVisivel + 14);
    assert.ok(total <= dvh,
      `${dvh}px: total ${total.toFixed(1)} > ${dvh}`);
    const energiaAbaixo = dvh - (maoVisivel + 14) - 4 + 6;
    assert.ok(energiaAbaixo <= dvh - maoVisivel - 10,
      `${dvh}px: Energias do banco embaixo da mão`);
  }
  // Vire seu celular e tela cheia deitado mantidos.
  assert.ok(indexHtml.includes('id="vire-celular"'));
  assert.ok(main.includes("screen.orientation?.lock?.('landscape')"));
  assert.ok(css.includes('.vire-celular'));
});

test('pacote abre em modal próprio e fechar volta à loja como estava', () => {
  const loja = main.slice(main.indexOf('function telaPacotes()'),
    main.indexOf('// Modal do pacote aberto'));
  // Nada de painel do pacote dentro/em cima da loja.
  assert.ok(!loja.includes('id="pacote-aberto"'));
  assert.ok(!loja.includes('scrollIntoView'));
  assert.ok(loja.includes('abrirModalPacoteAberto()'));
  // Scroll da loja preservado atrás do modal e ao fechar: desde
  // a v0.16.1 quem guarda é o desenharApp (mesma tela), sem o
  // guarda manual scrollLojaAntesPacote.
  assert.ok(loja.includes('desenharApp(`<div class="painel">'));
  assert.ok(!main.includes('scrollLojaAntesPacote'));
  const modal = main.slice(main.indexOf('function abrirModalPacoteAberto('),
    main.indexOf('// ---------- Rival'));
  assert.ok(modal.includes("tr('pacoteAbertoTitulo'"));
  assert.ok(modal.includes('id="fechar-pacote"'));
  assert.ok(modal.includes('id="fechar-pacote-x"'));
  assert.ok(modal.includes("tr('close')"));
  // Cartas com nova/repetida, variante e coração/cadeado mantidos.
  assert.ok(modal.includes('variante: item.variante'));
  assert.ok(modal.includes('iconesCartaHtml(item.id, desejadas, { cadeado: true })'));
  assert.ok(modal.includes("item.nova ? 'carta-nova' : ''"));
  assert.ok(modal.includes("'cartaNova' : 'cartaRepetida'"));
  // Coração/cadeado redesenham o modal preservando a posição dele.
  assert.ok(modal.includes(
    'ligarCoracoes(() => abrirModalPacoteAberto({ preservarScroll: true })'));
  assert.ok(modal.includes(
    'ligarCadeados(() => abrirModalPacoteAberto({ preservarScroll: true })'));
  // Fechar (botão/X/Esc/fora) limpa e volta à loja no mesmo scroll.
  assert.ok(modal.includes("'caixa-pacote-aberto', fecharPacote, opcoes"));
  assert.ok(modal.includes('ultimoPacote = null'));
  assert.ok(main.includes('aoFecharModalAtual'));
  // Ler uma carta do pacote volta ao modal do pacote.
  assert.ok(modal.includes('voltarPacote: true'));
  assert.ok(main.includes('contexto?.voltarPacote && ultimoPacote'));
  // CSS desktop + mobile do modal.
  assert.ok(css.includes('.modal-caixa.caixa-pacote-aberto'));
  assert.ok(css.includes('max-height:92dvh'));
  assert.ok(css.includes('.grade-pacote-aberto'));
});

test('sombra das cartas flutuantes da home sem corte nas bordas', () => {
  const bloco = css.slice(css.indexOf(
    '/* v0.15.1 (print dele): sombra das cartas flutuantes'));
  assert.ok(bloco.includes('filter:drop-shadow(0 12px 18px'));
  assert.ok(bloco.includes('box-shadow:none'));
  // Cartas afastadas das bordas p/ sombra+flutuação caberem.
  assert.ok(bloco.includes('.home-carta-flutuante.f0 { left:6%; top:11%; }'));
  assert.ok(bloco.includes('.home-carta-flutuante.f1 { right:11%; top:7%; }'));
  assert.ok(bloco.includes('.home-carta-flutuante.f2 { left:29%; bottom:10%; }'));
});
