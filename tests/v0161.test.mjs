// v0.16.1 — scroll, nomes no canto e modal no topo (relato do
// Guinsilva em 2026-12-25):
// 1) clicar em qualquer botão da tela Batalhar (modo/dificuldade)
//    ou favoritar/desejar dentro da lista de um deck competitivo
//    subia o scroll p/ o topo. Causa: cada tela trocava o HTML
//    inteiro do #app e o contêiner que rola nascia de novo com
//    scrollTop 0. Correção na causa: desenharApp preserva a
//    posição de todos os contêineres no redesenho da mesma tela;
//    troca de tela de verdade abre no topo.
// 2) nomes da batalha encostados no canto esquerdo, mantendo a
//    altura da v0.16.0 (jogador abaixo do marcador dele, oponente
//    acima do dele), sem cobrir Prêmios/mão/Banco/deck/descarte.
// 3) modal do pacote guardava a rolagem do pacote anterior (a
//    #modal-caixa é reutilizada e ninguém zerava o scrollTop):
//    cada abertura começa no topo; redesenho do mesmo modal e
//    voltar de uma leitura preservam a posição.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  SELETORES_SCROLL, chaveScroll, capturarScrolls, restaurarScrolls,
  zerarScrolls, devePreservarScroll,
} from '../jogo/js/core/scroll.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const sw = texto('../jogo/sw.js');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// DOM falso mínimo: elemento com id/classe/scroll e filhos que
// casam com os seletores de classe do core/scroll.js.
function el({ id = '', classe = '', top = 0, left = 0, filhos = [] } = {}) {
  return {
    id, className: classe, scrollTop: top, scrollLeft: left, filhos,
    querySelectorAll(seletores) {
      const classes = seletores.split(',').map((s) => s.trim().slice(1));
      const achados = [];
      const andar = (lista) => {
        for (const filho of lista) {
          if (filho.className.split(/\s+/)
            .some((c) => classes.includes(c))) achados.push(filho);
          andar(filho.filhos);
        }
      };
      andar(this.filhos);
      return achados;
    },
  };
}

test('scroll: capturar/restaurar painel, grade e painel do deck', () => {
  const antes = el({ id: 'app', filhos: [
    el({ classe: 'painel', top: 640 }),
    el({ id: 'editor-grade', classe: 'editor-grade', top: 1200 }),
    el({ id: 'editor-painel', classe: 'editor-painel aberto', top: 300 }),
    el({ classe: 'construtor-filtros filtros-abertos', top: 90 }),
  ] });
  const mapa = capturarScrolls(antes);
  assert.equal(mapa.get('.painel').top, 640);
  assert.equal(mapa.get('#editor-grade').top, 1200);
  assert.equal(mapa.get('#editor-painel').top, 300);
  // Classe de estado não muda a chave (filtros abertos/fechados).
  assert.equal(mapa.get('.construtor-filtros').top, 90);
  // Desenho novo: mesmos contêineres nascem no topo e voltam.
  const depois = el({ id: 'app', filhos: [
    el({ classe: 'painel' }),
    el({ id: 'editor-grade', classe: 'editor-grade' }),
    el({ id: 'editor-painel', classe: 'editor-painel' }),
    el({ classe: 'construtor-filtros' }),
    // Contêiner que não existia (escolha que acabou de abrir):
    // não está no mapa e nasce no topo, como deve.
    el({ classe: 'modal-escolha-caixa' }),
  ] });
  assert.equal(restaurarScrolls(depois, mapa), 5); // #app + 4
  assert.deepEqual(depois.filhos.map((f) => f.scrollTop),
    [640, 1200, 300, 90, 0]);
});

test('scroll: chave por id, primeira classe e ocorrência', () => {
  assert.equal(chaveScroll(el({ id: 'colecao-grade',
    classe: 'editor-grade' })), '#colecao-grade');
  assert.equal(chaveScroll(el({
    classe: 'modal-caixa caixa-pacote-aberto' })), '.modal-caixa');
  assert.equal(chaveScroll(el({ classe: 'painel' }), 1), '.painel[1]');
  const raiz = el({ id: 'app', filhos: [
    el({ classe: 'painel', top: 10 }), el({ classe: 'painel', top: 20 }),
  ] });
  const mapa = capturarScrolls(raiz);
  assert.equal(mapa.get('.painel').top, 10);
  assert.equal(mapa.get('.painel[1]').top, 20);
});

test('scroll: zerar a caixa reutilizada (segundo pacote no topo)', () => {
  // O defeito do item 3: a mesma #modal-caixa, rolada p/ baixo no
  // primeiro pacote, recebia o segundo já embaixo.
  const caixa = el({ id: 'modal-caixa',
    classe: 'modal-caixa caixa-pacote-aberto', top: 820,
    filhos: [el({ classe: 'detalhes', top: 240 })] });
  zerarScrolls(caixa);
  assert.equal(caixa.scrollTop, 0);
  assert.equal(caixa.filhos[0].scrollTop, 0);
  // E preservar/restaurar devolve a posição guardada (voltar de
  // ler uma carta do pacote/descarte).
  caixa.scrollTop = 500;
  const mapa = capturarScrolls(caixa);
  caixa.scrollTop = 0;
  restaurarScrolls(caixa, mapa);
  assert.equal(caixa.scrollTop, 500);
});

test('scroll: decisão preservar só no redesenho da mesma tela', () => {
  assert.equal(devePreservarScroll({ mesmaTela: true }), true);
  assert.equal(devePreservarScroll({ mesmaTela: false }), false);
  assert.equal(devePreservarScroll({}), false);
  // Subtela (abrir lista competitiva) força o topo mesmo na
  // mesma tela; voltar dela restaura o mapa guardado.
  assert.equal(devePreservarScroll(
    { mesmaTela: true, forcarTopo: true }), false);
  assert.equal(devePreservarScroll(
    { mesmaTela: true, temRestaurar: true }), false);
  // Seletores cobrem todos os contêineres com rolagem própria.
  for (const seletor of ['.painel', '.home-cartao', '.editor-grade',
    '.editor-painel', '.construtor-filtros', '.chat-mensagens',
    '.modal-escolha-caixa', '.detalhes', '.duplicar-deck-lista',
    '.moeda-grade', '.caixa-nome-capa', '.editor-preview-detalhes']) {
    assert.ok(SELETORES_SCROLL.includes(seletor), seletor);
    assert.ok(css.includes(seletor), `${seletor} existe no CSS`);
  }
});

test('main: desenharApp é o único desenho de tela (15 telas)', () => {
  // Nenhuma tela troca o HTML do #app por fora do desenharApp:
  // é isso que garante a auditoria inteira de uma vez. A 15ª é a
  // leitura somente-leitura do auto-deck (v0.16.3).
  assert.equal((mainJs.match(/desenharApp\(`/g) || []).length, 15);
  assert.equal((mainJs.match(/app\.innerHTML = /g) || []).length, 1);
  assert.ok(mainJs.includes('app.innerHTML = html;'));
  const desenhar = mainJs.slice(mainJs.indexOf('function desenharApp('),
    mainJs.indexOf('const esc ='));
  assert.ok(desenhar.includes('capturarScrolls(app)'));
  assert.ok(desenhar.includes('restaurarScrolls(app, mapa)'));
  assert.ok(desenhar.includes('devePreservarScroll({'));
  assert.ok(desenhar.includes('window.scrollTo?.(0, 0)'));
  assert.ok(desenhar.includes('telaDesenhada = telaAtual;'));
  // Troca de tela de verdade: irPara muda telaAtual antes de
  // desenhar, então a primeira desenho da tela nova vai ao topo.
  const irPara = mainJs.slice(mainJs.indexOf('function irPara(tela)'),
    mainJs.indexOf('// ---------- PWA'));
  assert.ok(irPara.includes('telaAtual = tela;'));
  assert.ok(irPara.includes('TELAS[tela]();'));
});

test('desenharApp executado: mesma tela preserva, troca vai ao topo', () => {
  // Executa o bloco real do main.js (desenharApp + guardas) com
  // DOM falso: o painel nasce de novo a cada desenho, como no
  // navegador, e a posição tem que sobreviver ao redesenho.
  const bloco = mainJs.slice(mainJs.indexOf('let telaDesenhada'),
    mainJs.indexOf('const esc ='));
  const app = {
    id: 'app', className: '', scrollTop: 0, scrollLeft: 0, filhos: [],
    set innerHTML(html) {
      this._html = html;
      this.filhos = html.includes('class="painel"')
        ? [el({ classe: 'painel' })] : [];
    },
    get innerHTML() { return this._html; },
    querySelectorAll(seletores) {
      const classes = seletores.split(',').map((x) => x.trim().slice(1));
      return this.filhos.filter((f) => classes.includes(f.className));
    },
  };
  const janela = { scrollX: 0, scrollY: 0, rolouPara: null,
    scrollTo(x, y) { this.rolouPara = [x, y]; } };
  const montar = new Function('app', 'window', 'capturarScrolls',
    'restaurarScrolls', 'devePreservarScroll',
    `let telaAtual = 'batalhaIA';\n${bloco}\n` +
    'return { desenharApp, forcarTopoProximoDesenho, ' +
    'restaurarScrollProximoDesenho, ' +
    'trocarTela: (t) => { telaAtual = t; } };');
  const ui = montar(app, janela, capturarScrolls, restaurarScrolls,
    devePreservarScroll);
  // Entra em Batalhar, rola p/ baixo e troca a dificuldade
  // (redesenho da mesma tela): a posição fica.
  ui.desenharApp('<div class="painel">batalhar</div>');
  app.filhos[0].scrollTop = 640;
  ui.desenharApp('<div class="painel">dificuldade trocada</div>');
  assert.equal(app.filhos[0].scrollTop, 640);
  // Troca de tela de verdade: abre no topo.
  ui.trocarTela('pacotes');
  ui.desenharApp('<div class="painel">loja</div>');
  assert.equal(app.filhos[0].scrollTop, 0);
  assert.deepEqual(janela.rolouPara, [0, 0]);
  // Subtela na mesma tela força o topo; voltar restaura.
  app.filhos[0].scrollTop = 480;
  const guardado = capturarScrolls(app);
  ui.forcarTopoProximoDesenho();
  ui.desenharApp('<div class="painel">lista aberta</div>');
  assert.equal(app.filhos[0].scrollTop, 0);
  app.filhos[0].scrollTop = 900; // rolou dentro da lista
  ui.restaurarScrollProximoDesenho(guardado);
  ui.desenharApp('<div class="painel">biblioteca</div>');
  assert.equal(app.filhos[0].scrollTop, 480);
});

test('auditoria: coração/cadeado e seleções redesenham a mesma tela', () => {
  // Coração/cadeado em todas as telas: o redesenho é da mesma
  // tela, então o desenharApp preserva painel/grade/painel.
  for (const tela of ['telaHistorico', 'telaCompetitivos',
    'telaPacotes', 'telaRival', 'telaColecao', 'telaEditorDeck',
    'telaCatalogo']) {
    assert.ok(mainJs.includes(`ligarCoracoes(() => ${tela}())`), tela);
  }
  for (const tela of ['telaCompetitivos', 'telaPacotes', 'telaRival',
    'telaColecao', 'telaEditorDeck', 'telaCatalogo']) {
    assert.ok(mainJs.includes(`ligarCadeados(() => ${tela}())`), tela);
  }
  // Batalhar: dificuldade, modo, tipo e deck redesenham a tela.
  const batalhar = mainJs.slice(mainJs.indexOf('function telaBatalhaIA()'),
    mainJs.indexOf('// ---------- Histórico'));
  for (const marca of ['data-dificuldade', 'data-modo-batalha',
    'data-tipo-oponente', 'deck-batalhas-select']) {
    assert.ok(batalhar.includes(marca), marca);
  }
  assert.ok((batalhar.match(/telaBatalhaIA\(\);/g) || []).length >= 4);
  // Filtros/busca das telas de grade e configurações idem, e o
  // foco devolvido à busca não rola a tela (preventScroll).
  assert.equal((mainJs.match(/focus\(\{ preventScroll: true \}\)/g)
    || []).length, 4);
  // Guarda manual antiga das grades saiu (o desenharApp cobre).
  assert.ok(!mainJs.includes('gradeScroll'));
  assert.ok(!mainJs.includes('painelScroll'));
  assert.ok(!mainJs.includes('scrollLojaAntesPacote'));
});

test('competitivos: abrir lista no topo, voltar na posição guardada', () => {
  assert.ok(mainJs.includes(
    'scrollBibliotecaCompetitivos = capturarScrolls(app);'));
  assert.ok(mainJs.includes('forcarTopoProximoDesenho();'));
  assert.ok(mainJs.includes(
    'restaurarScrollProximoDesenho(scrollBibliotecaCompetitivos);'));
  // Pelo menu do topo, competitivos é abertura nova (catálogo
  // saiu do menu em 2026-12-26, página mantida).
  const menu = mainJs.slice(mainJs.indexOf('menu.querySelectorAll'),
    mainJs.indexOf('ligarDeslizamentoMenu();'));
  assert.ok(!menu.includes("b.dataset.tela === 'catalogo'"));
  assert.ok(menu.includes("b.dataset.tela === 'competitivos'"));
  assert.ok(menu.includes('forcarTopoProximoDesenho();'));
});

test('modal: abertura no topo, mesmo modal preserva, volta restaura', () => {
  const abrir = mainJs.slice(mainJs.indexOf('function abrirModal('),
    mainJs.indexOf('// Grade do descarte'));
  assert.ok(abrir.includes('zerarScrolls(caixa)'));
  assert.ok(abrir.includes('opcoes.preservarScroll'));
  assert.ok(abrir.includes('opcoes.restaurarScroll'));
  assert.ok(abrir.includes('restaurarScrolls(caixa, mapa)'));
  // Pacote novo abre sem opções = topo; coração/cadeado dentro
  // dele preservam; ler carta guarda a volta.
  assert.ok(mainJs.includes('abrirModalPacoteAberto();'));
  assert.ok(mainJs.includes(
    'abrirModalPacoteAberto({ preservarScroll: true })'));
  assert.ok(mainJs.includes('scrollVolta: capturarScrolls(caixa)'));
  assert.ok(mainJs.includes(
    '{ restaurarScroll: contexto.scrollVolta || null }'));
  // Descarte: abrir no topo, voltar da leitura na posição.
  assert.ok(mainJs.includes('function abrirDescarte(dono, opcoes = {})'));
  assert.ok(mainJs.includes("'popup-descarte', null, opcoes"));
  // Leitura redesenhada (vender/desejar/proteger) preserva.
  assert.ok(mainJs.includes(
    'detalheCarta(id, inst, contexto, { preservarScroll: true })'));
  // Nome/capa: escolher capa preserva; abertura é elemento novo.
  assert.ok(mainJs.includes('desenhar(true);'));
  assert.ok(mainJs.includes("modal.querySelector('.caixa-nome-capa')"));
  // Leitura do construtor: +/-/coração/auto preservam (4 pontos).
  assert.equal((mainJs.match(
    /previewEditorFixado, \{ preservarScroll: true \}\)/g) || []).length, 4);
  // Venda/sair sem salvar: elemento novo a cada abertura (topo).
  assert.ok(mainJs.includes("document.getElementById('modal-venda')?.remove();"));
  assert.ok(mainJs.includes(
    "document.getElementById('modal-sair-editor')?.remove();"));
  // Importar/exportar/duplicar passam pelo abrirModal (topo).
  for (const classe of ["'competitivo-modal'", "'caixa-duplicar-deck'",
    "'popup-carta'"]) {
    assert.ok(mainJs.includes(classe), classe);
  }
});

test('escolha da batalha: ler mantém, ver a mesa guarda a posição', () => {
  // Ler carta sobre a escolha não redesenha a batalha: seleções
  // e posição da escolha ficam como estavam.
  assert.ok(mainJs.includes("contexto?.tipo === 'busca'"));
  assert.ok(mainJs.includes("modal.classList.add('sobre-escolha')"));
  // Ver a mesa minimiza guardando o scroll; voltar restaura.
  assert.ok(mainJs.includes('batalha.scrollEscolhaMinimizada'));
  assert.ok(mainJs.includes(
    "capturarScrolls(\n      app.querySelector('.modal-escolha-caixa'))"));
  assert.ok(mainJs.includes(
    'restaurarScrollProximoDesenho(batalha.scrollEscolhaMinimizada);'));
  // Registro continua acompanhando o fim (comportamento aprovado).
  assert.ok(mainJs.includes('chat.scrollTop = chat.scrollHeight;'));
});

test('nomes no canto esquerdo, mesma altura, sem cobrir nada', () => {
  // Alturas da v0.16.0 intactas (desktop e celular).
  for (const regra of [
    '.nome-oponente { top:calc(var(--divisa) - 74px); }',
    '.nome-jogador { top:calc(var(--divisa) + 51px); }',
    '.nome-oponente { top:calc(var(--divisa) - 69px); }',
    '.nome-jogador { top:calc(var(--divisa) + 43px); }',
    '.selo-turno.do-jogador { top:calc(var(--divisa) + 12px); }',
    '.selo-turno.do-oponente { top:calc(var(--divisa) - 44px); }',
  ]) assert.ok(css.includes(regra), regra);
  // Encostados no canto: desktop 12px, celular 46px (logo à
  // direita da coluna de Prêmios, que termina a ~42-45px).
  assert.ok(css.includes('.nome-lado { position:absolute; left:12px;'));
  assert.ok(css.includes('left:calc(10px + env(safe-area-inset-left))'));
  assert.ok(css.includes('text-overflow:ellipsis'));
  assert.ok(css.includes('pointer-events:none'));
  // Geometria modelada (mesmas telas do teste da v0.16.0).
  const telas = [
    { nome: '1366x768', campo: 1064, altura: 768, divisa: 340,
      hb: 86, maoVisivel: 104, mobile: false },
    { nome: '1920x1080', campo: 1548, altura: 1080, divisa: 480,
      hb: 121, maoVisivel: 146, mobile: false },
    { nome: '760x360', campo: 760, altura: 360, divisa: 151,
      hb: 45, maoVisivel: 59, mobile: true },
    { nome: '844x390', campo: 844, altura: 390, divisa: 164,
      hb: 49, maoVisivel: 64, mobile: true },
  ];
  const sobrepoe = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w &&
    a.y < b.y + b.h && b.y < a.y + a.h;
  for (const t of telas) {
    const nomeX = t.mobile ? 10 : 12;
    const nomeW = t.mobile ? 170 : 260;
    const nomeH = t.mobile ? 18 : 23;
    const nomeOpp = { x: nomeX, w: nomeW, h: nomeH,
      y: t.divisa - (t.mobile ? 69 : 74) };
    const nomeJog = { x: nomeX, w: nomeW, h: nomeH,
      y: t.divisa + (t.mobile ? 43 : 51) };
    const premiosW = Math.round(t.hb * 63 / 88);
    const premiosH = t.hb + (t.mobile ? 15 : 20);
    const premiosOpp = { x: t.mobile ? 10 : 12, w: premiosW,
      h: premiosH, y: t.mobile ? 18 : 76 };
    const premiosJog = { x: t.mobile ? 10 : 12, w: premiosW,
      h: premiosH,
      y: t.altura - (t.maoVisivel + (t.mobile ? 24 : 50)) - premiosH };
    for (const [rotulo, nome, premios] of [
      ['oponente', nomeOpp, premiosOpp],
      ['jogador', nomeJog, premiosJog]]) {
      assert.ok(!sobrepoe(nome, premios),
        `${t.nome}: nome do ${rotulo} cobre os Prêmios`);
    }
    const bancoW = 5 * premiosW + 4 * (t.mobile ? 8 : 12);
    const bancoX = (t.campo - bancoW) / 2;
    assert.ok(nomeX + nomeW < bancoX,
      `${t.nome}: nome encosta no Banco`);
    assert.ok(nomeJog.y + nomeJog.h < t.altura - t.maoVisivel,
      `${t.nome}: nome do jogador cobre a mão`);
    assert.ok(nomeX + nomeW < t.campo - 160,
      `${t.nome}: nome alcança deck/descarte`);
  }
});

test('aprovado não regrediu: barra, logo, nomes IA, mão, pop-ups', () => {
  // Barra do topo uma linha, deslizar segurando + rodinha.
  assert.ok(css.includes(
    'header.barra-jogo nav { flex:1; display:flex; gap:4px; padding:0;'));
  assert.ok(css.includes('flex-wrap:nowrap; overflow-x:auto;'));
  assert.ok(mainJs.includes('function ligarDeslizamentoMenu()'));
  assert.ok(mainJs.includes("menu.addEventListener('wheel'"));
  assert.ok(mainJs.includes("menu.addEventListener('pointermove'"));
  // Logo clicável abre a Carreira; sem item Carreira no menu.
  assert.ok(mainJs.includes("document.getElementById('logo-carreira').onclick"));
  assert.ok(!mainJs.includes("{ tela: 'carreira', chave: 'navCareer'"));
  // Nomes da IA do arquivo editável, sem entregar o tipo.
  assert.ok(mainJs.includes("fetch('nomes-ia.txt'"));
  assert.ok(texto('../jogo/nomes-ia.txt').startsWith('#'));
  // Mão em tamanho cheio usando a largura (v0.15.8).
  assert.ok(css.includes('.mao-jogador.mao-grande { width:calc(100% - 48px); }'));
  // Pop-up central com botões dentro; fim só com o resultado.
  assert.ok(mainJs.includes("'fimVitoria'"));
});

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.7', lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.7<'));
  assert.ok(sw.includes("const CACHE = 'poketcguin-v0.16.7';"));
  // Módulo novo entra no shell offline do PWA.
  assert.ok(sw.includes("'js/core/scroll.js',"));
  assert.equal(SCHEMA_VERSION, 5);
  const coroa = createHash('md5')
    .update(readFileSync(new URL('../jogo/img/moeda-coroa.png',
      import.meta.url))).digest('hex');
  assert.equal(coroa, '41af8cbc7d23f6423d273a972209da2a');
});

// ---------- Moeda antes do efeito (item novo da v0.16.1) ----------
// Causa: o motor aplicava a ação inteira e a tela desenhava o
// estado final junto com o giro. Agora moeda() guarda checkpoint
// do instante da moeda (antes do efeito) e a interface apresenta
// em etapas: checkpoint -> gira/revela -> efeito.
import {
  createBattle, setupChooseActive, startBattle, endTurn, attack,
  retreat, useAbility, playTrainer, flipCoin, moedasApresentacao,
  preverDanoAtaque,
} from '../jogo/js/core/battle.js';
import {
  separarMoedasApresentacao, planoEtapasMoeda,
} from '../jogo/js/core/apresentacao-moedas.js';
import { cardImageUrl, IMAGEM_MEW_RGB } from '../jogo/js/core/packs.js';

function cenarioMoeda(effects = {}, seed = 7) {
  const cartas = {
    b1: { id: 'b1', name: 'B1', category: 'Pokemon', stage: 'Basic',
      hp: 200, types: ['Grass'], retreat: 1,
      attacks: [{ name: 'Bater', cost: ['Colorless'], damage: 30 }],
      abilities: [{ name: 'Hab', type: 'Ability', effect: '' }] },
    b2: { id: 'b2', name: 'B2', category: 'Pokemon', stage: 'Basic',
      hp: 200, types: ['Fire'], retreat: 1,
      attacks: [{ name: 'Bater', cost: ['Colorless'], damage: 30 }] },
    t1: { id: 't1', name: 'T1', category: 'Trainer',
      trainerType: 'Item', effect: '' },
    e1: { id: 'e1', name: 'E1', category: 'Energy', types: ['Grass'] },
  };
  const deck = [...Array(4).fill('b1'), ...Array(4).fill('b2'),
    ...Array(52).fill('e1')];
  const state = createBattle({
    deckA: deck, deckB: deck, cards: cartas, effects, seed,
    nomes: ['Eu', 'IA'],
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => id === 'b1' || id === 'b2');
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.log = [];
  state.eventosAnimacao = [];
  state._apresentacaoMoedas = [];
  for (const p of state.jogadores) {
    p.ativo.id = 'b1';
    p.ativo.condicoes = {};
    p.ativo.dano = 0;
    p.ativo.energias = [{ id: 'e1', tipo: 'Grass' }];
  }
  return state;
}
function forcarMoeda(state, cara) {
  for (let k = 1; k < 10000; k++) {
    if (flipCoin({ rngState: k }) === cara) { state.rngState = k; return; }
  }
  throw new Error('sem seed p/ moeda');
}
const danoCheckpoint = (cp, dono) =>
  cp.estado.jogadores[dono].ativo?.dano;

test('moeda: ataque — checkpoint sem o dano, efeito só depois', () => {
  for (const dono of [0, 1]) {
    const effects = { b1: { ataques: { 0: { acoes: [
      { tipo: 'moedaDanoExtra', n: 50 }] } } } };
    const state = cenarioMoeda(effects);
    state.jogadorAtual = dono;
    forcarMoeda(state, true);
    assert.equal(attack(state, dono, 0, {}).ok, true);
    const cps = moedasApresentacao(state);
    assert.equal(cps.length, 1);
    assert.equal(cps[0].cara, true);
    assert.equal(cps[0].jogador, dono);
    // No checkpoint (durante o giro) o dano ainda não existe;
    // no estado final ele existe: 30 base + 50 da moeda.
    assert.equal(danoCheckpoint(cps[0], 1 - dono), 0);
    assert.equal(state.jogadores[1 - dono].ativo.dano, 80);
    assert.deepEqual(planoEtapasMoeda(cps).map((e) => e.tipo),
      ['moeda', 'efeito']);
  }
});

test('moeda: múltiplas em sequência, cada uma antes do efeito dela', () => {
  const effects = { b1: { ataques: { 0: { acoes: [
    { tipo: 'moedasDanoExtra', moedas: 3, n: 10, subtraiBase: true },
  ] } } } };
  const state = cenarioMoeda(effects);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  const cps = moedasApresentacao(state);
  assert.equal(cps.length, 3, 'nenhuma moeda descartada');
  // Checkpoint de cada moeda ainda sem dano nenhum (o dano total
  // só fecha depois da última); ordem moeda->efeito por moeda.
  for (const cp of cps) assert.equal(danoCheckpoint(cp, 1), 0);
  assert.deepEqual(planoEtapasMoeda(cps).map((e) => e.tipo),
    ['moeda', 'efeito', 'moeda', 'efeito', 'moeda', 'efeito']);
  const caras = cps.filter((c) => c.cara).length;
  assert.equal(state.jogadores[1].ativo.dano, caras * 10);
});

test('moeda: habilidade e Treinador — efeito fora do checkpoint', () => {
  // Habilidade: moeda descarta Energia do oponente se cara.
  {
    const effects = { b1: { habilidades: [{ tipo: 'ativada', acoes: [
      { tipo: 'moedaDescartarEnergiaOponente' }] }] } };
    const state = cenarioMoeda(effects);
    forcarMoeda(state, true);
    const r = useAbility(state, 0, state.jogadores[0].ativo.uid, 0, {});
    assert.equal(r.ok, true, JSON.stringify(r));
    const cps = moedasApresentacao(state);
    assert.equal(cps.length, 1);
    assert.equal(
      cps[0].estado.jogadores[1].ativo.energias.length, 1,
      'durante o giro a Energia ainda está lá');
    assert.equal(state.jogadores[1].ativo.energias.length, 0);
  }
  // Treinador: moeda compra 4 (cara) ou 2 (coroa).
  {
    const effects = { t1: { treinador: { acoes: [
      { tipo: 'moedaComprarCaraCoroa', caras: 4, coroas: 2 }] } } };
    const state = cenarioMoeda(effects);
    state.jogadores[0].mao = ['t1'];
    state.jogadores[0].deck = Array(10).fill('e1');
    forcarMoeda(state, true);
    assert.equal(playTrainer(state, 0, 0, {}).ok, true);
    const cps = moedasApresentacao(state);
    assert.equal(cps.length, 1);
    assert.equal(cps[0].estado.jogadores[0].mao.length, 0,
      'durante o giro nada foi comprado ainda');
    assert.equal(state.jogadores[0].mao.length, 4);
  }
});

test('moeda: confuso ao atacar — dano em si fora do checkpoint', () => {
  const state = cenarioMoeda();
  state.jogadores[0].ativo.condicoes = { confuso: true };
  forcarMoeda(state, false);
  assert.equal(attack(state, 0, 0, {}).ok, true);
  const cps = moedasApresentacao(state);
  assert.equal(cps.length, 1);
  assert.equal(cps[0].cara, false);
  assert.equal(danoCheckpoint(cps[0], 0), 0);
  assert.equal(state.jogadores[0].ativo.dano, 30);
  assert.equal(state.jogadores[1].ativo.dano, 0, 'ataque falhou');
});

test('moeda: queimado/adormecido no checkup, dos dois lados', () => {
  for (const dono of [0, 1]) {
    // Queimado: dano da queimadura vem ANTES da moeda (regra) e
    // já está no checkpoint; a recuperação, só depois do giro.
    {
      const state = cenarioMoeda();
      const ativo = state.jogadores[dono].ativo;
      ativo.condicoes = { queimado: true };
      ativo.queimadoContadores = 2;
      forcarMoeda(state, true);
      assert.equal(endTurn(state, 0).ok, true);
      const cps = moedasApresentacao(state);
      assert.equal(cps.length, 1);
      assert.equal(cps[0].jogador, dono);
      assert.equal(danoCheckpoint(cps[0], dono), 20);
      assert.equal(
        Boolean(cps[0].estado.jogadores[dono].ativo
          .condicoes.queimado), true, 'ainda queimado durante o giro');
      assert.equal(Boolean(ativo.condicoes.queimado), false);
    }
    // Adormecido: acordar só depois do giro.
    {
      const state = cenarioMoeda();
      const ativo = state.jogadores[dono].ativo;
      ativo.condicoes = { adormecido: true };
      forcarMoeda(state, true);
      assert.equal(endTurn(state, 0).ok, true);
      const cps = moedasApresentacao(state);
      assert.equal(cps.length, 1);
      assert.equal(
        Boolean(cps[0].estado.jogadores[dono].ativo
          .condicoes.adormecido), true);
      assert.equal(Boolean(ativo.condicoes.adormecido), false);
    }
  }
});

test('moeda: recuo com passiva do oponente gira nos dois resultados', () => {
  const effects = { b1: { habilidades: [{ tipo: 'passiva',
    passiva: 'recuoMoedaOponente', acoes: [] }] } };
  for (const cara of [true, false]) {
    const state = cenarioMoeda(effects);
    const p = state.jogadores[0];
    // Banco p/ recuar.
    p.banco = [{ ...p.ativo, uid: 'banco1', energias: [],
      condicoes: {}, efeitos: [], pilha: [] }];
    forcarMoeda(state, cara);
    const r = retreat(state, 0, 'banco1');
    const cps = moedasApresentacao(state);
    assert.equal(cps.length, 1, `cara ${cara}`);
    assert.equal(cps[0].cara, cara);
    if (cara) {
      assert.equal(r.ok, true);
      assert.equal(p.ativo.uid, 'banco1');
      assert.notEqual(cps[0].estado.jogadores[0].ativo.uid, 'banco1',
        'durante o giro ainda não recuou');
    } else {
      assert.equal(r.ok, false);
      assert.equal(p.recuoUsado, true);
      assert.equal(cps[0].estado.jogadores[0].recuoUsado, false);
    }
  }
});

test('moeda: escolha desfaz checkpoint; supressão não gira de novo', () => {
  // Moeda antes da escolha (Pegador): 1ª tentativa pede escolha,
  // checkpoint desfeito junto; moedasAntes leva o resultado.
  const effects = { t1: { treinador: { acoes: [
    { tipo: 'moedaTrocarBancoOponente' }] } } };
  const state = cenarioMoeda(effects);
  state.jogadores[0].mao = ['t1'];
  state.jogadores[1].banco = [{ ...state.jogadores[1].ativo,
    uid: 'bancoOpp', energias: [], condicoes: {}, efeitos: [],
    pilha: [] }];
  forcarMoeda(state, true);
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.ok, false);
  assert.ok(r1.precisaEscolha, JSON.stringify(r1));
  assert.deepEqual(r1.precisaEscolha.moedasAntes,
    [{ jogador: 0, cara: true }]);
  assert.equal(moedasApresentacao(state).length, 0,
    'checkpoint da tentativa desfeita não fica p/ trás');
  // Repetição com a escolha: checkpoint recriado, mas a moeda já
  // girou antes da escolha — a separação suprime o giro duplicado.
  const r2 = playTrainer(state, 0, 0, { fila: [['bancoOpp']] });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  const cps = moedasApresentacao(state);
  assert.equal(cps.length, 1);
  const sep = separarMoedasApresentacao(cps, [true]);
  assert.equal(sep.apresentar.length, 0);
  assert.deepEqual(sep.suprimidasRestantes, []);
  // Sem supressão correspondente, apresenta; a supressão
  // desencontrada é resíduo e é descartada (v0.16.3: guardá-la
  // fazia ela comer um giro futuro sem relação — Moeda
  // Energética pareceu ligar com uma cara só).
  const sep2 = separarMoedasApresentacao(cps, [false]);
  assert.equal(sep2.apresentar.length, 1);
  assert.deepEqual(sep2.suprimidasRestantes, []);
});

test('moeda: prévia de dano não gera checkpoint nem gira', () => {
  const effects = { b1: { ataques: { 0: { acoes: [
    { tipo: 'moedaDanoExtra', n: 50 }] } } } };
  const state = cenarioMoeda(effects);
  const faixa = preverDanoAtaque(state, 0, 0);
  assert.ok(faixa?.ativo, JSON.stringify(faixa));
  assert.equal(moedasApresentacao(state).length, 0);
  assert.equal(state.log.length, 0, 'prévia não suja o registro');
});

test('moeda: interface apresenta em etapas e nunca descarta da fila', () => {
  // Fila sem descarte (antes apagava moedas comuns enfileiradas).
  assert.ok(!mainJs.includes('filaMoedas.splice'));
  assert.ok(mainJs.includes('NENHUMA moeda é descartada da fila'));
  // telaBatalha não desenha o estado final com checkpoint novo.
  assert.ok(mainJs.includes('if (apresentarMoedasEmEtapas()) return;'));
  assert.ok(mainJs.includes('function desenharEtapaMoeda'));
  assert.ok(mainJs.includes('separarMoedasApresentacao(checkpoints'));
  // Tempo total reservado p/ promoção/fim/IA esperarem as etapas.
  assert.ok(mainJs.includes('apresentar.length * 1950 + 1150'));
  // Durante as etapas, animarMudancas não gira a moeda duplicada.
  assert.ok(mainJs.includes('if (batalha.apresentacaoMoedas) break;'));
  // Cara ou coroa inicial: banner neutro na preparação e, no
  // IA vs IA (já jogando), sem selo/pill entregando quem começa.
  assert.ok(mainJs.includes('moedaInicialPendente'));
  assert.ok(mainJs.includes("state.fase === 'preparacao' && !batalha.moedaInicialRevelada"));
  // Rejogar moedas limpa a supressão das descartadas.
  assert.ok(mainJs.includes("valor === 'revirar') {\n        batalha.moedasSuprimirLog = [];"));
  // Módulo novo no shell offline.
  assert.ok(sw.includes("'js/core/apresentacao-moedas.js',"));
  // Motor: nenhum flipCoin direto fora do moeda() central e do
  // cara ou coroa inicial.
  const battleJs = texto('../jogo/js/core/battle.js');
  const diretos = battleJs.split('\n')
    .filter((l) => l.includes('flipCoin(state)'));
  assert.equal(diretos.length, 3, diretos.join(' | ')); // definição + moeda() + inicial
});

// ---------- Mew RGB sem imagem (item novo da v0.16.1) ----------
// A TCGdex lista 30th-R/G/B com image .../me/30th/R (etc.), mas o
// arquivo não existe no CDN (404 low/high nas 6 línguas; as outras
// 158 da 30th respondem 200). Auditoria ao vivo em 2026-12-25:
// 30th+30th-c+svp+mep (414 cartas, en) só o trio quebrado; 30th
// nas outras 5 línguas (805 URLs) idem, só o trio.
test('imagem: nenhuma carta do catálogo sem imagem resolvível', () => {
  for (const lingua of LINGUAS) {
    const catalogo = JSON.parse(
      texto(`../jogo/data/cartas.${lingua}.json`));
    const semImagem = Object.values(catalogo)
      .filter((c) => !/^https:\/\//.test(cardImageUrl(c, 'low')) ||
        !/^https:\/\//.test(cardImageUrl(c, 'high')));
    assert.deepEqual(semImagem.map((c) => c.id), [], lingua);
    // Trio RGB: scan real do Pokellector nas 6 línguas.
    for (const id of ['30th-R', '30th-G', '30th-B']) {
      assert.equal(cardImageUrl(catalogo[id], 'low'),
        IMAGEM_MEW_RGB[id], `${lingua} ${id}`);
      assert.equal(cardImageUrl(catalogo[id], 'high'),
        IMAGEM_MEW_RGB[id], `${lingua} ${id} high`);
    }
  }
  // Importador grava o mesmo fallback p/ não voltar na reimportação.
  const importador = texto('../tools/importar-tcgdex.mjs');
  for (const url of Object.values(IMAGEM_MEW_RGB)) {
    assert.ok(importador.includes(url), url);
  }
});

// ---------- Salvar/Testar na gaveta mobile (print 2026-12-25) ----------
test('construtor mobile: Salvar e Testar meio a meio, uma linha', () => {
  assert.ok(css.includes(
    '.editor-painel-rodape .salvar-wrap.rodape { display:block;\n    flex:1 1 0; min-width:0; }'));
  assert.ok(css.includes(
    '.editor-painel-rodape .editor-testar { flex:1 1 0; min-width:0; }'));
  assert.ok(css.includes('min-height:48px; padding:10px 6px; font-size:15px;\n    white-space:nowrap;'));
  // Desktop: os dois empilhados em largura total (equilibrado,
  // sem mudança no aprovado).
  assert.ok(css.includes(
    '.editor-salvar, .editor-testar { width:100%; margin-top:14px; padding:13px;'));
});

// ---------- Poké Tablet / Caixa de Regras (item novo v0.16.1) ----------
// Texto exato (30th-126): "Procure no seu baralho por um Pokémon
// que não tiver uma Caixa de Regras..." — mas o filtro gerado era
// só { semCaixaRegras: true }, sem categoria, e Treinador/Energia
// não têm Caixa de Regras: dava p/ pegar qualquer carta do deck.
// Auditoria: 22 prints com "Caixa de Regras/rule box" no texto
// (Poké Tablet x4, Clarita x3, Batalha do Gladio x3, Bracelete
// Bravio x2, Espinhos Férreos ex x3, Ajuda da Vitória x3,
// Slowking, Shaymin x2, Zona de Neutralização); só o 30th-126
// tinha o filtro sem categoria. Definição: só Pokémon ex/EX/GX/
// V/VMAX/VSTAR/V-UNION/BREAK/Prism Star/Radiant têm Caixa de
// Regras; ACE SPEC (Treinador) e LEGEND/SP (pré-Black&White) não.
import { hasRuleBox, cartaCombina } from '../jogo/js/core/battle.js';

test('caixa de regras: definição e filtro só Pokémon sem caixa', () => {
  const cartas = {
    comum: { id: 'comum', name: 'Comum', category: 'Pokemon',
      stage: 'Basic', hp: 70, types: ['Grass'] },
    ex: { id: 'ex', name: 'Comum ex', category: 'Pokemon',
      stage: 'Basic', hp: 200, types: ['Grass'], suffix: 'ex' },
    mega: { id: 'mega', name: 'Mega Comum ex', category: 'Pokemon',
      stage: 'Basic', hp: 300, types: ['Grass'], suffix: 'ex' },
    gx: { id: 'gx', name: 'Comum GX', category: 'Pokemon',
      stage: 'Basic', hp: 200, types: ['Grass'], suffix: 'GX' },
    v: { id: 'v', name: 'Comum V', category: 'Pokemon',
      stage: 'Basic', hp: 200, types: ['Grass'], suffix: 'V' },
    // Sem suffix no catálogo (30th-c): estágio/nome denunciam.
    vmax: { id: 'vmax', name: 'Comum VMAX', category: 'Pokemon',
      stage: 'VMAX', hp: 300, types: ['Grass'] },
    vstar: { id: 'vstar', name: 'Comum VSTAR', category: 'Pokemon',
      stage: 'Basic', hp: 200, types: ['Grass'] },
    brk: { id: 'brk', name: 'Comum BREAK', category: 'Pokemon',
      stage: 'BREAK', hp: 150, types: ['Grass'] },
    radiant: { id: 'radiant', name: 'Radiant Comum',
      category: 'Pokemon', stage: 'Basic', hp: 90,
      types: ['Grass'] },
    legend: { id: 'legend', name: 'Um & Outro LEGEND',
      category: 'Pokemon', stage: 'Basic', hp: 140,
      types: ['Grass'], suffix: 'Legend' },
    sp: { id: 'sp', name: 'Comum G', category: 'Pokemon',
      stage: 'Basic', hp: 90, types: ['Grass'], suffix: 'SP' },
    treinador: { id: 'treinador', name: 'Item', category: 'Trainer',
      trainerType: 'Item' },
    ace: { id: 'ace', name: 'ACE', category: 'Trainer',
      trainerType: 'Item', rarity: 'ACE SPEC Rare' },
    energia: { id: 'energia', name: 'Energia', category: 'Energy',
      types: ['Grass'] },
  };
  const state = { cards: cartas, effects: {}, markers: {} };
  for (const id of ['ex', 'mega', 'gx', 'v', 'vmax', 'vstar', 'brk',
    'radiant']) {
    assert.equal(hasRuleBox(state, id), true, id);
  }
  for (const id of ['comum', 'legend', 'sp', 'treinador', 'ace',
    'energia']) {
    assert.equal(hasRuleBox(state, id), false, id);
  }
  // Filtro do Poké Tablet — e mesmo o filtro antigo sem categoria
  // não casa mais com Treinador/Energia/com caixa (causa no
  // cartaCombina, que a IA também usa).
  for (const filtro of [{ categoria: 'Pokemon', semCaixaRegras: true },
    { semCaixaRegras: true }]) {
    assert.equal(cartaCombina(state, 'comum', filtro), true);
    assert.equal(cartaCombina(state, 'legend', filtro), true);
    for (const id of ['ex', 'mega', 'vmax', 'vstar', 'brk',
      'treinador', 'ace', 'energia']) {
      assert.equal(cartaCombina(state, id, filtro), false,
        `${id} ${JSON.stringify(filtro)}`);
    }
  }
});

test('caixa de regras: auditoria dos prints e do gerador', () => {
  const catalogo = JSON.parse(texto('../jogo/data/cartas.en.json'));
  const efeitos = JSON.parse(texto('../jogo/data/efeitos.json'));
  const comTexto = Object.values(catalogo).filter((c) => {
    const txt = [c.effect, c.description,
      ...(c.attacks || []).map((a) => a.effect),
      ...(c.abilities || []).map((a) => a.effect)]
      .join(' ').toLowerCase();
    return txt.includes('rule box');
  });
  assert.equal(comTexto.length, 22);
  // Todo filtro semCaixaRegras gravado exige Pokémon.
  const filtros = [];
  const andar = (o) => {
    if (Array.isArray(o)) o.forEach(andar);
    else if (o && typeof o === 'object') {
      if (o.semCaixaRegras) filtros.push(o);
      Object.values(o).forEach(andar);
    }
  };
  andar(efeitos);
  assert.equal(filtros.length, 4, '4 prints do Poké Tablet');
  for (const f of filtros) assert.equal(f.categoria, 'Pokemon');
  // Gerador não volta a gerar filtro sem categoria.
  const gerador = texto('../tools/gerar-efeitos-auto.mjs');
  assert.ok(!gerador.includes('filtro: { semCaixaRegras: true }'));
  assert.equal(
    gerador.split("filtro: { categoria: 'Pokemon', semCaixaRegras: true }")
      .length - 1, 3);
  // Clássica: VMAX/VSTAR/BREAK têm caixa; LEGEND/SP não.
  const state = { cards: catalogo, effects: {}, markers: {} };
  assert.equal(hasRuleBox(state, '30th-c-026'), true, 'Mew VMAX');
  assert.equal(hasRuleBox(state, '30th-c-027'), true, 'Arceus VSTAR');
  assert.equal(hasRuleBox(state, '30th-c-009'), true, 'Greninja BREAK');
  assert.equal(hasRuleBox(state, '30th-c-019'), false, 'LEGEND');
  assert.equal(hasRuleBox(state, '30th-c-011'), false, 'Crobat G SP');
});
