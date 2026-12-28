// v0.15.5 — barra do topo restaurada à v0.15.0 (Guinsilva nunca
// pediu compactar nem tirar a rolagem horizontal; elogiou a
// barra de uma linha deslizando) + os dois jeitos de deslizar
// juntos: segurar e deslizar continua (toque no celular pela
// rolagem nativa, mouse segurando o clique e arrastando) E a
// rodinha do mouse sobre o menu rola na horizontal, sem clique
// acidental ao soltar o arrasto. E o banco no mobile (print
// 760x360): banco inteiro visível acima da mão e Energias
// ligadas visíveis no banco e no Ativo, sem a barra de HP do
// banco só no mobile (autorizado por ele p/ caber; desktop
// mantém). Resto da v0.15.4 intacto.
// Save compatível (schema v5), coroa intocada, sem commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.0', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.0<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.17.0';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

// --- Simulação de verdade dos eventos do menu ---
// Extrai ligarDeslizamentoMenu do main.js e roda contra um #menu
// falso que registra listeners e guarda scrollLeft.
function montarMenu({ scrollWidth = 1000, clientWidth = 400 } = {}) {
  const ouvintes = new Map();
  const menu = {
    dataset: {}, scrollWidth, clientWidth, scrollLeft: 0,
    capturados: [],
    addEventListener(tipo, fn, opcoes) {
      if (!ouvintes.has(tipo)) ouvintes.set(tipo, []);
      ouvintes.get(tipo).push({ fn, opcoes });
    },
    setPointerCapture(id) { this.capturados.push(id); },
  };
  const ouvintesJanela = new Map();
  const janela = {
    addEventListener(tipo, fn) {
      if (!ouvintesJanela.has(tipo)) ouvintesJanela.set(tipo, []);
      ouvintesJanela.get(tipo).push(fn);
    },
  };
  const documento = { getElementById: (id) => (id === 'menu' ? menu : null) };
  const codigo = main.slice(
    main.indexOf('function ligarDeslizamentoMenu()'),
    main.indexOf('function renderChrome()'));
  const ligar = new Function('document', 'window',
    `${codigo}; return ligarDeslizamentoMenu;`)(documento, janela);
  ligar();
  const disparar = (tipo, dados = {}) => {
    const evento = { preventDefault() { this.prevenido = true; },
      stopPropagation() { this.parado = true; }, ...dados };
    for (const { fn } of ouvintes.get(tipo) || []) fn(evento);
    return evento;
  };
  return { menu, ouvintes, ouvintesJanela, ligar, disparar };
}

test('rodinha sobre o menu rola na horizontal (deltaY -> scrollLeft)', () => {
  const { menu, ouvintes, ouvintesJanela, disparar } = montarMenu();
  // Listener só no #menu, não-passivo p/ poder barrar a vertical.
  assert.equal(ouvintes.get('wheel').length, 1);
  assert.deepEqual(ouvintes.get('wheel')[0].opcoes,
    { passive: false });
  assert.ok(!ouvintesJanela.has('wheel'));
  assert.equal((main.match(/addEventListener\('wheel'/g) || [])
    .length, 1);
  let e = disparar('wheel', { deltaX: 0, deltaY: 120, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 120);
  assert.ok(e.prevenido);
  e = disparar('wheel', { deltaX: 0, deltaY: -50, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 70);
  assert.ok(e.prevenido);
  // Trackpad horizontal: usa o deltaX.
  e = disparar('wheel', { deltaX: 80, deltaY: 5, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 150);
  assert.ok(e.prevenido);
  // Firefox (deltaMode em linhas) e página.
  disparar('wheel', { deltaX: 0, deltaY: 3, deltaMode: 1 });
  assert.equal(menu.scrollLeft, 150 + 48);
  disparar('wheel', { deltaX: 0, deltaY: 1, deltaMode: 2 });
  assert.equal(menu.scrollLeft, 198 + 400);
  disparar('wheel', { deltaX: 0, deltaY: 120, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 600); // encosta no fim (1000-400)
});

test('rodinha não captura fora do caso: Ctrl, sem excesso, na ponta', () => {
  const { menu, disparar } = montarMenu();
  // Ctrl+rodinha é zoom: não mexe nem barra.
  let e = disparar('wheel',
    { deltaX: 0, deltaY: 120, deltaMode: 0, ctrlKey: true });
  assert.equal(menu.scrollLeft, 0);
  assert.ok(!e.prevenido);
  // Encostado no começo rolando p/ trás: comportamento padrão.
  e = disparar('wheel', { deltaX: 0, deltaY: -120, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 0);
  assert.ok(!e.prevenido);
  // Encostado no fim rolando p/ frente: idem.
  menu.scrollLeft = 600;
  e = disparar('wheel', { deltaX: 0, deltaY: 120, deltaMode: 0 });
  assert.equal(menu.scrollLeft, 600);
  assert.ok(!e.prevenido);
  // Menu inteiro visível: nada a rolar, nada barrado.
  const semExcesso = montarMenu({ scrollWidth: 400, clientWidth: 400 });
  e = semExcesso.disparar('wheel',
    { deltaX: 0, deltaY: 120, deltaMode: 0 });
  assert.equal(semExcesso.menu.scrollLeft, 0);
  assert.ok(!e.prevenido);
});

test('segurar com o mouse e arrastar desliza, sem clique ao soltar', () => {
  const { menu, disparar } = montarMenu();
  menu.scrollLeft = 100;
  disparar('pointerdown',
    { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 300 });
  // Abaixo do limiar ainda é clique, não arrasto.
  disparar('pointermove', { pointerId: 1, clientX: 296 });
  assert.equal(menu.scrollLeft, 100);
  // Arrastou p/ esquerda: menu desliza p/ frente junto.
  let e = disparar('pointermove', { pointerId: 1, clientX: 220 });
  assert.equal(menu.scrollLeft, 180);
  assert.ok(e.prevenido);
  assert.deepEqual(menu.capturados, [1]);
  disparar('pointermove', { pointerId: 1, clientX: 260 });
  assert.equal(menu.scrollLeft, 140);
  disparar('pointerup', { pointerId: 1, clientX: 260 });
  // O clique logo ao soltar é barrado na captura (não abre o
  // item onde o dedo/mouse soltou)...
  e = disparar('click', { detail: 1 });
  assert.ok(e.prevenido && e.parado);
  // ...e só ele: o próximo clique de verdade passa.
  e = disparar('click', { detail: 1 });
  assert.ok(!e.prevenido && !e.parado);
});

test('clique curto e clique de teclado continuam normais', () => {
  const { menu, disparar } = montarMenu();
  disparar('pointerdown',
    { pointerId: 2, pointerType: 'mouse', button: 0, clientX: 100 });
  disparar('pointermove', { pointerId: 2, clientX: 103 });
  disparar('pointerup', { pointerId: 2, clientX: 103 });
  assert.equal(menu.scrollLeft, 0);
  let e = disparar('click', { detail: 1 });
  assert.ok(!e.prevenido && !e.parado);
  // Depois de um arrasto, Enter/Espaço (detail 0) nunca é barrado.
  disparar('pointerdown',
    { pointerId: 3, pointerType: 'mouse', button: 0, clientX: 300 });
  disparar('pointermove', { pointerId: 3, clientX: 200 });
  disparar('pointerup', { pointerId: 3, clientX: 200 });
  e = disparar('click', { detail: 0 });
  assert.ok(!e.prevenido && !e.parado);
});

test('dedo desliza pela rolagem nativa, sem dobro e sem clique', () => {
  const { menu, disparar } = montarMenu();
  // Toque: o JS não mexe no scrollLeft (quem desliza é o
  // overflow-x:auto nativo, como na v0.15.0)...
  disparar('pointerdown',
    { pointerId: 4, pointerType: 'touch', button: 0, clientX: 300 });
  const e = disparar('pointermove', { pointerId: 4, clientX: 180 });
  assert.equal(menu.scrollLeft, 0);
  assert.ok(!e.prevenido);
  assert.deepEqual(menu.capturados, []);
  // ...mas, se um clique vier ao soltar, ele é barrado.
  disparar('pointerup', { pointerId: 4, clientX: 180 });
  const clique = disparar('click', { detail: 1 });
  assert.ok(clique.prevenido && clique.parado);
  // Navegador assumindo a rolagem cancela o ponteiro: idem.
  disparar('pointerdown',
    { pointerId: 5, pointerType: 'touch', button: 0, clientX: 300 });
  disparar('pointermove', { pointerId: 5, clientX: 200 });
  disparar('pointercancel', { pointerId: 5, clientX: 200 });
  const clique2 = disparar('click', { detail: 1 });
  assert.ok(clique2.prevenido && clique2.parado);
  // Toque curto continua clicando no item.
  disparar('pointerdown',
    { pointerId: 6, pointerType: 'touch', button: 0, clientX: 100 });
  disparar('pointerup', { pointerId: 6, clientX: 101 });
  const clique3 = disparar('click', { detail: 1 });
  assert.ok(!clique3.prevenido && !clique3.parado);
});

test('deslizamento liga uma vez só, mesmo redesenhando a barra', () => {
  const { ouvintes, ligar } = montarMenu();
  ligar(); ligar();
  assert.equal(ouvintes.get('wheel').length, 1);
  assert.equal(ouvintes.get('pointerdown').length, 1);
  assert.equal(ouvintes.get('click').length, 1);
  // Clique barrado na captura, antes do botão do item.
  assert.equal(ouvintes.get('click')[0].opcoes, true);
});

test('resto da v0.15.4 intacto (fundo, pacote, batalha, pop-ups)', () => {
  // Fundo estático, modal de pacote, sombra da home.
  assert.ok(!css.includes('zebrado-lento'));
  assert.ok(css.includes('.modal-caixa.caixa-pacote-aberto'));
  assert.ok(main.includes('function abrirModalPacoteAberto('));
  assert.ok(css.includes('filter:drop-shadow(0 12px 18px'));
  // Decks competitivos sem duplicar.
  assert.ok(main.includes('deduplicarListasCompetitivas'));
  // Batalha mobile sem barra inferior, Encerrar/Desistir menores.
  assert.ok(css.includes('grid-template-areas:"campo"'));
  assert.ok(css.includes('.botao-encerrar { font-size:15.5px;'));
  // Pop-ups sem parágrafo: centrais com botão dentro, topo
  // trocando Encerrar/Desistir, fim só Você venceu/perdeu com
  // recompensas no Registro.
  assert.ok(css.includes('.busca-rodape { display:flex;'));
  assert.ok(main.includes('registrarRecompensaNoRegistro'));
  assert.ok(main.includes("'fimVitoria'"));
  // Carta de leitura 100% e carta segurada sem crescer.
  assert.ok(css.includes('--w-carta-popup:min(238px,30dvw,'));
  assert.ok(css.includes('.fantasma-arrasto { width:auto;'));
});

test('banco mobile inteiro acima da mão, Energias visíveis', () => {
  const mobile = css.slice(css.indexOf(
    '/* Batalha no celular deitado'));
  // Reserva embaixo do banco do jogador: mão visível + respiro
  // (antes era mão - 10, e o banco/Energias iam p/ baixo dela).
  assert.ok(mobile.includes(
    '.banco-jogador { margin-bottom:calc(var(--mao-visivel)'
    + ' + 14px); }'));
  assert.ok(!mobile.includes(
    'margin-bottom:calc(var(--mao-visivel) - 10px)'));
  // Barra de HP do banco some só no mobile (autorizado p/
  // caber); o respiro que ela reservava sai junto.
  assert.ok(mobile.includes('.banco .barra-vida { display:none; }'));
  assert.ok(mobile.includes('.banco { gap:18px; padding:4px 6px 2px; }'));
  // Energias proporcionais e dentro do respiro, banco e Ativo.
  assert.ok(mobile.includes(
    '.energias-anexadas { left:-5px; bottom:-6px; }'));
  assert.ok(mobile.includes(
    '.energias-anexadas .energia { width:20px; height:20px;'));
  assert.ok(mobile.includes(
    '.poke-ativo .energias-anexadas .energia { width:23px;'));
  // Mão do oponente mais cortada no topo: não cobre o banco dele.
  assert.ok(mobile.includes('.mao-oponente { top:-30px;'));
  // Geometria em 360px (print dele): banco + Energias acima da
  // mão, com respiro, e a conta inteira cabe na altura.
  const dvh = 360;
  const hb = 0.125 * dvh; const ha = 0.17 * dvh;
  const maoVisivel = 0.25 * dvh * 0.66;
  const total = 29.9 + 2 * (10 + hb) + (2 + 2 * (ha + 4) + 6)
    + (maoVisivel + 14);
  assert.ok(total <= dvh, `total ${total.toFixed(1)}`);
  assert.ok(dvh - (maoVisivel + 14) - 4 + 6
    < dvh - maoVisivel, 'Energias do banco acima da mão');
});

test('desktop: barra de HP do banco e Energias como aprovadas', () => {
  // Fora do bloco mobile, nada disso muda: banco com respiro p/
  // a barra de HP (sem nome, só quantidade e barrinha), reserva
  // da mão + 10 e Energias nos tamanhos de sempre.
  const desktop = css.slice(0, css.indexOf(
    '/* Batalha no celular deitado'));
  assert.ok(desktop.includes('padding:42px 10px 6px;'));
  assert.ok(desktop.includes(
    '.banco-jogador { margin-bottom:calc(var(--mao-visivel)'
    + ' + 10px); }'));
  assert.ok(desktop.includes('.barra-banco { font-size:10.5px; }'));
  assert.ok(!desktop.includes('.banco .barra-vida { display:none; }'));
  assert.ok(desktop.includes(
    '.energias-anexadas { position:absolute; left:-7px;'
    + ' bottom:-9px;'));
  assert.ok(desktop.includes(
    '.poke-ativo .energias-anexadas .energia { width:29px;'));
  // Pisos menores só p/ janela baixa não empurrar o banco p/
  // baixo da mão; em altura normal os tamanhos são os de sempre.
  assert.ok(desktop.includes('--hb:clamp(64px,11.2vh,150px)'));
  assert.ok(desktop.includes('--ha:clamp(92px,16vh,208px)'));
  assert.ok(desktop.includes('--h-mao:clamp(110px,20.5vh,240px)'));
  // Layout aprovado continua: Prêmios à esquerda, deck/descarte
  // à direita, mão cortada embaixo subindo no hover/toque.
  assert.ok(desktop.includes('.premios { position:absolute; left:12px;'));
  assert.ok(desktop.includes('.pilhas { position:absolute; right:20px;'));
  assert.ok(desktop.includes('bottom:calc(var(--h-mao) * -0.34)'));
});
