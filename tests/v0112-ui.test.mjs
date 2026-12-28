// v0.11.2 (frente interface/batalha) — itens 1–7, 11, 12 e o texto
// do item 9: textos nas 6 línguas, navegação sem home, Modo Livre
// dentro da Carreira, arrastar na preparação, Estádio como alvo,
// moeda sem revelar antes, nada no canto superior direito, zona de
// Treinador em uso e divisa no meio dos Ativos. O que é visual de
// verdade (arrastar com o mouse, geometria renderizada) só fecha no
// Windows do Guinsilva; aqui vai o testável sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { STRINGS, t } from '../jogo/js/core/strings.js';
import {
  createBattle, setupChooseActive, setupToggleBench, isBasicPokemon,
  expandDeck, startBattle, playTrainer, attack, useAbility, flipCoin,
  cardDef, limiteBanco, habilidadesDef, isBasicEnergyId, canEvolveOnto,
  trainerSupported, effectDef, temMarcador, isFirstPlayerFirstTurn,
  custoDescartarMaoTreinador, endTurn, retreat, evolve, resolvePending,
  treinadorSemAlvoEvolucao, treinadorSemAlvoDescarte, treinadorSemAlvoCura,
  treinadorSemAlvoGeral,
  hpMax, ferramentasDe, remainingHp,
} from '../jogo/js/core/battle.js';
import { rotacaoCondicao, estadoBarraVida } from '../jogo/js/core/coin.js';
import { validateDeck } from '../jogo/js/core/decks.js';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../jogo/index.html', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('item 1: recomendada é só o rótulo curto "(Recomendado)"', () => {
  const esperado = {
    'pt-BR': 'Recomendado', en: 'Recommended', es: 'Recomendado',
    fr: 'Recommandé', de: 'Empfohlen', it: 'Consigliato',
  };
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].dificuldadeRecomendada, esperado[lingua], lingua);
  }
  // v0.15.0: dificuldade só com o nome (mockup aprovado).
  assert.ok(!mainJs.includes("tr('dificuldadeRecomendada')"));
  assert.ok(!mainJs.includes('• ${esc(tr(\'dificuldadeRecomendada\'))}'));
});

test('item 2: tipo aleatório sem "(Surpresa)" nas 6 línguas', () => {
  const esperado = {
    'pt-BR': 'Aleatório', en: 'Random', es: 'Aleatorio',
    fr: 'Aléatoire', de: 'Zufällig', it: 'Casuale',
  };
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].tipoAleatorio, esperado[lingua], lingua);
    assert.ok(!/surpresa|surprise|sorpresa|überraschung/i
      .test(STRINGS[lingua].tipoAleatorio), lingua);
  }
});

test('item 3: preparação aceita Ativo e Banco (regressão do arrastar)', () => {
  const cartas = {
    b1: { id: 'b1', name: 'B1', category: 'Pokemon', stage: 'Basic', hp: 70, types: ['Grass'] },
    b2: { id: 'b2', name: 'B2', category: 'Pokemon', stage: 'Basic', hp: 60, types: ['Grass'] },
    e1: { id: 'e1', name: 'E1', category: 'Energy', types: ['Grass'] },
  };
  const deck = [...Array(4).fill('b1'), ...Array(4).fill('b2'),
    ...Array(52).fill('e1')];
  const state = createBattle({
    deckA: deck, deckB: deck, cards: cartas, effects: {}, seed: 7,
    nomes: ['Eu', 'IA'],
  });
  state.jogadores[0].ativo = null;
  state.jogadores[0].banco = [];
  state.jogadores[0].mao = ['b1', 'b2', 'e1'];
  assert.ok(isBasicPokemon(state, 'b1'));
  // v0.15.7: sem Ativo, o Banco é recusado (a primeira carta tem
  // que ser o Ativo; antes dava p/ travar a preparação assim).
  assert.equal(setupToggleBench(state, 0, 1).ok, false);
  assert.equal(state.jogadores[0].banco.length, 0);
  assert.equal(setupChooseActive(state, 0, 0).ok, true);
  assert.equal(state.jogadores[0].ativo.id, 'b1');
  // Era aqui que quebrava: setupToggleBench lançava ReferenceError
  // (limiteBanco(state, i) com `i` inexistente) ao soltar no Banco.
  // Com o Ativo escolhido, o Banco libera normalmente.
  assert.equal(setupToggleBench(state, 0, 0).ok, true);
  assert.equal(state.jogadores[0].banco.length, 1);
  assert.equal(state.jogadores[0].banco[0].id, 'b2');
  // Arrastar continua com o original em opacidade 0 (aprovado).
  assert.ok(css.includes('.arrastando-origem { opacity:0 !important; }'));
});

test('item 4: Estádio é alvo de soltar além da área do campo', () => {
  assert.ok(mainJs.includes("if (def.trainerType === 'Stadium') vazio.zonas.add('estadio');"));
  assert.ok(mainJs.includes('data-zona="estadio"'));
  assert.ok(css.includes('.estadio.zona-valida'));
  assert.ok(css.includes('.estadio.soltar-aqui'));
});

test('item 5: moeda só revela ao fim do giro', () => {
  // Texto do resultado entra depois do giro de 1.28s.
  assert.ok(css.includes('animation:moeda-resultado-entra .4s ease-out 1.30s forwards'));
  // Registro esconde a linha da moeda durante o giro.
  assert.ok(mainJs.includes('moedaLogOculta'));
  assert.ok(mainJs.includes("'logMoedaCara', 'logMoedaCoroa', 'logMoedaInicial'"));
  // Banner da preparação neutro até revelar.
  assert.ok(mainJs.includes("state.fase === 'preparacao' && !batalha.moedaInicialRevelada"));
  assert.ok(mainJs.includes('batalha.moedaInicialRevelada = true;'));
});

test('item 6: nenhum texto no canto superior direito', () => {
  assert.ok(!indexHtml.includes('status-save'));
  assert.ok(!mainJs.includes('statusEl'));
  assert.ok(!css.includes('.status {'));
});

test('item 7: sem home; topo enxuto, Livre/IA vs IA em Batalhar (v0.11.5)', () => {
  const menuJs = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  const botoes = [...menuJs.matchAll(/tela: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(botoes, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  assert.ok(indexHtml.includes('id="botao-configuracoes"'));
  assert.ok(!mainJs.includes('function telaInicio'));
  assert.ok(!mainJs.includes("irPara('inicio')"));
  assert.ok(mainJs.includes("irPara('carreira');"));
  assert.ok(mainJs.includes('if (carreirasIgnoradas) mostrarFeedback'));
  assert.ok(mainJs.trimEnd().endsWith('iniciar();'));
  // Modo Livre dentro de Batalhar > Outras Batalhas, deck de cada
  // lado na própria página (v0.11.6: sem página separada).
  assert.ok(!mainJs.includes("irPara('livre')"));
  assert.ok(mainJs.includes("selecaoIA.modo = 'livre'"));
  assert.ok(mainJs.includes("iniciarBatalha('livre'"));
  assert.ok(mainJs.includes('deck-livre-jogador'));
  assert.ok(mainJs.includes('deck-livre-ia'));
  assert.ok(mainJs.includes(
    "semRecompensa: tipoBatalha === 'teste' || tipoBatalha === 'livre'"));
  for (const lingua of LINGUAS) {
    // livreDesc (parágrafo do Modo Livre) saiu na v0.11.7.
    assert.equal(STRINGS[lingua].livreDesc, undefined, lingua);
    for (const chave of ['deckSeu', 'deckDaIA', 'comecarLivre']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
});

test('item 7: Modo Livre aceita deck incompleto de posse', () => {
  // decksParaIAvsIA valida só pelas regras (60/Básico/cópias), sem
  // exigir posse — é a mesma lista que o Modo Livre usa.
  const trecho = mainJs.slice(mainJs.indexOf('function decksParaIAvsIA'),
    mainJs.indexOf('function telaIAvsIA'));
  assert.ok(trecho.includes('validateDeck(d.cartas, { cardsById: catalogs.en })'));
  assert.ok(!trecho.includes('exigirColecao'));
  const cartas = JSON.parse(readFileSync(
    new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
  const deck = [{ id: 'me06-001', quantidade: 4 },
    { id: 'mee-001', quantidade: 56 }];
  assert.equal(validateDeck(deck, { cardsById: cartas }).valido, true);
  assert.equal(validateDeck(deck, {
    cardsById: cartas, colecao: {}, exigirColecao: true,
  }).valido, false);
});

test('item 9-texto: escolha diz a ação certa nas 6 línguas', () => {
  assert.equal(t('pt-BR', 'escolhaDescartar', { max: 3 }),
    'Escolha as cartas para descartar (máx. 3):');
  for (const lingua of LINGUAS) {
    for (const chave of ['escolhaDescartar', 'escolhaBusca',
      'escolhaComprar', 'escolhaTrocar', 'escolhaGenerica']) {
      assert.ok(STRINGS[lingua][chave]?.includes('{max}'), `${lingua}:${chave}`);
    }
  }
  // cartasMao (descartar da mão, ex.: Espírito de Luta da Iris) não
  // usa mais o texto de "pegar".
  assert.ok(mainJs.includes('function textoEscolhaModal(escolha)'));
  assert.ok(mainJs.includes("escolha?.tipo === 'cartasMao'"));
  assert.ok(mainJs.includes("? 'escolhaDescartar'"));
  assert.ok(!mainJs.includes("texto: tr('escolhaBusca', { max: maxBusca() })"));
});

test('item 11: zona de Treinador em uso sem demarcação', () => {
  assert.ok(mainJs.includes('function zonaTreinadorHtml(jogador)'));
  assert.ok(mainJs.includes('data-ancora="treinador-${lado}"'));
  assert.ok(mainJs.includes("tipo: 'treinadorZona'"));
  assert.ok(mainJs.includes('final._deZonaTreinador = true;'));
  assert.ok(mainJs.includes('batalha.treinadorPendente'));
  // Sem borda/fundo na zona: só a carta aparece.
  const zona = css.slice(css.indexOf('.zona-treinador {'));
  assert.ok(!/border|background/.test(zona.slice(0, zona.indexOf('}'))));
  assert.ok(css.includes('.zona-treinador-oponente'));
  assert.ok(css.includes('.zona-treinador-jogador'));
});

test('item 12: divisa medida no meio dos dois Ativos', () => {
  assert.ok(mainJs.includes('function ajustarDivisa()'));
  assert.ok(mainJs.includes('(rOpp.bottom + rJog.top) / 2'));
  assert.ok(mainJs.includes("setProperty('--divisa'"));
  assert.ok(css.includes('.metade-oponente { top:0; height:var(--divisa);'));
  assert.ok(css.includes('.metade-jogador { top:var(--divisa); bottom:0;'));
  assert.ok(css.includes('.linha-turno { position:absolute; left:0; right:0; top:var(--divisa);'));
});

import { renderCardText, cleanCardText } from '../jogo/js/core/text.js';

test('item 13: Talonflame ex (me06-088) sem "colorless" escrito', () => {
  for (const lingua of LINGUAS) {
    const cartas = JSON.parse(readFileSync(
      new URL(`../jogo/data/cartas.${lingua}.json`, import.meta.url), 'utf8'));
    const html = renderCardText(cartas['me06-088'].abilities[0].effect);
    assert.ok(html.includes('class="energia-texto"'), lingua);
    const visivel = html
      .replace(/<span class="energia-texto"[^>]*>[^<]*<\/span>/g, '§')
      .replace(/<[^>]+>/g, '');
    assert.ok(!/colorless/i.test(visivel), `${lingua}: ${visivel}`);
  }
});

test('item 13: varredura do catálogo sem palavra de Energia sobrando', () => {
  const TIPOS = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
    'Fighting', 'Darkness', 'Metal', 'Colorless', 'Dragon', 'Fairy',
    'Planta', 'Grama', 'Fogo', 'Água', 'Elétrico', 'Psíquico', 'Lutador',
    'Sombrio', 'Metálico', 'Incolor', 'Dragão', 'Fada', 'Fuego', 'Agua',
    'Rayo', 'Lucha', 'Oscura', 'Metálica', 'Incolora', 'Dragón', 'Hada',
    'Plante', 'Feu', 'Eau', 'Électrique', 'Psy', 'Combat', 'Obscurité',
    'Métallique', 'Incolore', 'Fée', 'Pflanze', 'Feuer', 'Wasser',
    'Elektro', 'Psycho', 'Kampf', 'Unlicht', 'Metall', 'Farblos',
    'Drache', 'Fee', 'Erba', 'Fuoco', 'Acqua', 'Lampo', 'Psico',
    'Lotta', 'Oscurità', 'Metallo', 'Drago'];
  const re = new RegExp(
    `(?<![A-Za-zÀ-ÿ])(${TIPOS.join('|')})(?![A-Za-zÀ-ÿ])`, 'gi');
  // Nomes de ataque/carta com palavra de tipo: não são Energia e
  // continuam escritos ("Dragon Strike" não muda).
  const NOMES = ['Ataque de Dragão', 'Dragon Strike', 'Golpe Dragón',
    'Estallido Fuego', 'Rayo Destellante', 'Frappe du Dragon',
    'Tyranitar Sombrio', 'Impulso Mais Sombrio'];
  for (const lingua of LINGUAS) {
    const cartas = JSON.parse(readFileSync(
      new URL(`../jogo/data/cartas.${lingua}.json`, import.meta.url), 'utf8'));
    for (const carta of Object.values(cartas)) {
      const textos = [carta.effect,
        ...(carta.attacks || []).map((a) => a.effect),
        ...(carta.abilities || []).map((a) => a.effect)].filter(Boolean);
      for (const texto of textos) {
        let visivel = renderCardText(texto)
          .replace(/<span class="energia-texto"[^>]*>[^<]*<\/span>/g, '§')
          .replace(/<[^>]+>/g, '');
        for (const nome of NOMES) visivel = visivel.split(nome).join('§');
        const sobras = [...visivel.matchAll(re)].map((m) => m[0]);
        assert.deepEqual(sobras, [],
          `${lingua} ${carta.id}: ${cleanCardText(texto)}`);
      }
    }
  }
  // Nome de ataque continua escrito, sem ícone.
  assert.ok(!renderCardText("this Pokémon can't use Dragon Strike.")
    .includes('energia-texto'));
});

// ---------- Integração v0.11.2: pendências do núcleo p/ a interface ----------
// 1. moedasAntes giram antes de a escolha abrir, sem duplicar no log.
// 2. textos voltarDeck/fundoDeck e simNao com n real; Confirmar por min.
// 3. carta de custo impagável apagada na mão (alvosValidos vazio).
// 4. gerador não desfaz comprarAte obrigatório nem o custo da Caixa
//    Secreta (regenerar em cópia isolada = efeitos.json atual).

const decksIniciais = JSON.parse(readFileSync(
  new URL('../jogo/data/decks-iniciais.json', import.meta.url), 'utf8'));
const cartasEn = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const efeitosJson = JSON.parse(readFileSync(
  new URL('../jogo/data/efeitos.json', import.meta.url), 'utf8'));
const ENERGIA_TESTE = 'mee-001';

function cenarioIntegracao(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decksIniciais.grama.cartas),
    deckB: expandDeck(decksIniciais.fogo.cartas),
    cards: cartasEn, effects: efeitosJson, seed,
    nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.jogadores[0].apoiadorUsado = false;
  state.eventosAnimacao = [];
  state.log = [];
  return state;
}
// Extrai uma função pura do main.js e executa de verdade (sem
// navegador): o fluxo testável da interface mora nessas funções.
function extrairFuncao(nome) {
  const inicio = mainJs.indexOf(`function ${nome}(`);
  assert.ok(inicio >= 0, nome);
  // Corpo começa depois dos parâmetros (que podem ter { } de
  // desestruturação, ex.: pokemonHtml).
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

test('integração 1: moedasAntes consumido pela UI antes da escolha', () => {
  // Estrutura: toda abertura de escolha passa por abrirEscolhaUI.
  assert.equal(
    mainJs.split('abrirEscolhaUI(r.precisaEscolha, executar);').length - 1, 4);
  assert.ok(!mainJs.includes('batalha.escolhaUI = { ...r.precisaEscolha'));
  assert.ok(mainJs.includes('const moedasAntes = precisaEscolha.moedasAntes || [];'));
  assert.ok(mainJs.includes('antesEscolha: true'));
  assert.ok(mainJs.includes('batalha.moedasAntesPendentes'));
  // Escolha não abre (modal/faixa/destaque) enquanto a moeda gira.
  assert.ok(mainJs.includes(
    'batalha.moedasAntesPendentes || batalha.revelarAntesPendentes) return \'\';'));
  assert.ok(mainJs.includes('obrigatoria && !batalha.moedasAntesPendentes'));
  assert.ok(mainJs.includes('!batalha.moedasAntesPendentes &&\n      !batalha.revelarAntesPendentes &&'));
  // Nenhuma moeda é descartada da fila do giro (v0.16.1: antes
  // só a de antes da escolha era protegida e as comuns
  // enfileiradas eram apagadas).
  assert.ok(!mainJs.includes('filaMoedas.splice'));
  assert.ok(mainJs.includes('NENHUMA moeda é descartada da fila'));
  assert.ok(mainJs.includes('item.aoTerminar?.();'));
  // Supressão do duplicado quando a moeda entra no registro final.
  assert.ok(mainJs.includes('while (fila.length && fila[0] !== cara) fila.shift();'));
  assert.ok(mainJs.includes('moedasNovasSemSupressao(novosLogs).length > 0'));
  assert.ok(mainJs.includes('descartarMoedasAntesPendentes();'));

  // Fluxo da supressão, executando a função real do main.js.
  const moedasNovas = new Function('batalha',
    `${extrairFuncao('moedasNovasSemSupressao')}\n` +
    'return moedasNovasSemSupressao;');
  const log = (...chaves) => chaves.map((chave) => ({ chave }));
  // Cara já mostrada + coroa nova depois da escolha: só a coroa gira.
  assert.deepEqual(
    moedasNovas({ moedasSuprimirLog: [true] })(
      log('logMoedaCara', 'logMoedaCoroa')), [false]);
  // Duas moedas antes, as duas no log: nenhuma gira de novo.
  assert.deepEqual(
    moedasNovas({ moedasSuprimirLog: [true, false] })(
      log('logMoedaCara', 'logMoedaCoroa')), []);
  // Sem moedasAntes, comportamento atual: toda moeda do log gira.
  assert.deepEqual(
    moedasNovas({ moedasSuprimirLog: [] })(log('logMoedaCara')), [true]);

  // O motor entrega a estrutura que a UI consome (Pegador, cara).
  const state = cenarioIntegracao();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  opp.banco = ['me06-001', 'me06-002'].map((id, k) => ({
    uid: `banco-${k}`, id, dano: 0, energias: [], ferramenta: null,
    condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
    pilha: [], efeitos: [], venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
    habilidadeUsadaContagem: -1, curouContagem: -1,
  }));
  p.mao = ['me03-082'];
  for (let k = 1; k < 10000; k++) {
    if (flipCoin({ rngState: k })) { state.rngState = k; break; }
  }
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'alvoPokemon');
  assert.deepEqual(r.precisaEscolha.moedasAntes, [{ jogador: 0, cara: true }]);
});

test('integração 2: textos voltarDeck/fundoDeck e simNao com n nas 6 línguas', () => {
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].escolhaVoltarDeck?.includes('{max}'), lingua);
    assert.ok(STRINGS[lingua].escolhaFundoDeck?.includes('{max}'), lingua);
    assert.ok(STRINGS[lingua].escolhaSimNao?.includes('{n}'), lingua);
    assert.ok(!STRINGS[lingua].escolhaSimNao.includes(' 6'), lingua);
    assert.ok(STRINGS[lingua].escolhaSimNaoGenerica, lingua);
    // n real (5), não o 6 fixo de antes.
    assert.ok(t(lingua, 'escolhaSimNao', { n: 5 }).includes('5'), lingua);
    assert.ok(!t(lingua, 'escolhaSimNao', { n: 5 }).includes('6'), lingua);
  }
  assert.equal(t('pt-BR', 'escolhaVoltarDeck', { max: 2 }),
    'Escolha as cartas para revelar e pôr no deck (máx. 2):');
  assert.equal(t('pt-BR', 'escolhaFundoDeck', { max: 1 }),
    'Escolha a carta para pôr no fundo do deck (máx. 1):');
  assert.equal(t('pt-BR', 'escolhaSimNao', { n: 5 }),
    'Comprar até ter 5 cartas na mão?');

  // Funções reais do main.js decidindo o texto pela semântica.
  const trPt = (chave, params) => t('pt-BR', chave, params);
  const textoModal = new Function('tr', 'maxBusca',
    `${extrairFuncao('textoEscolhaModal')}\nreturn textoEscolhaModal;`)(
    trPt, () => 2);
  assert.equal(textoModal({ tipo: 'cartasMao', acao: 'voltarDeck' }),
    'Escolha as cartas para revelar e pôr no deck (máx. 2):');
  assert.equal(textoModal({ tipo: 'cartasMao', acao: 'fundoDeck' }),
    'Escolha a carta para pôr no fundo do deck (máx. 2):');
  assert.equal(textoModal({ tipo: 'cartasMao', acao: 'descartar' }),
    'Escolha as cartas para descartar (máx. 2):');
  const textoSimNao = new Function('tr',
    `${extrairFuncao('textoSimNaoEscolha')}\nreturn textoSimNaoEscolha;`)(trPt);
  assert.equal(textoSimNao({ tipo: 'simNao', acao: 'comprar', n: 5 }),
    'Comprar até ter 5 cartas na mão?');
  // Outro sim/não (efeito opcional qualquer) não usa texto de comprar.
  assert.equal(textoSimNao({ tipo: 'simNao' }), 'Usar este efeito?');
  assert.equal(textoSimNao({ tipo: 'revirarMoedas' }),
    t('pt-BR', 'escolhaRevirarMoedas'));

  // Semântica real do motor: Perrin, Quaquaval e Deoxys (n = 5).
  {
    const state = cenarioIntegracao();
    const p = state.jogadores[0];
    p.mao = ['sv06-160', 'me06-001', 'me06-002', ENERGIA_TESTE];
    p.deck = ['me06-003', ENERGIA_TESTE, ENERGIA_TESTE];
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.precisaEscolha.acao, 'voltarDeck');
    assert.equal(r.precisaEscolha.min, 1); // Perrin: "up to 2" = 1..2
    assert.equal(r.precisaEscolha.max, 2);
  }
  {
    const state = cenarioIntegracao();
    const p = state.jogadores[0];
    p.ativo.id = 'sv08-052'; // Quaquaval
    p.mao = [ENERGIA_TESTE, ENERGIA_TESTE];
    p.deck = Array(10).fill(ENERGIA_TESTE);
    const r1 = useAbility(state, 0, p.ativo.uid, 0, {});
    assert.equal(r1.precisaEscolha.acao, 'fundoDeck');
    assert.equal(r1.precisaEscolha.min, 1);
    assert.equal(r1.precisaEscolha.max, 1);
    const r2 = useAbility(state, 0, p.ativo.uid, 0, { fila: [[0]] });
    assert.equal(r2.precisaEscolha.tipo, 'simNao');
    assert.equal(r2.precisaEscolha.acao, 'comprar');
    assert.equal(r2.precisaEscolha.n, 5);
  }
  {
    const state = cenarioIntegracao();
    const p = state.jogadores[0];
    p.ativo.id = 'me04-034'; // Deoxys: "you may draw until 5"
    p.ativo.energias = [{ id: 'mee-005', tipo: 'Psychic' }];
    p.mao = [ENERGIA_TESTE];
    p.deck = Array(10).fill(ENERGIA_TESTE);
    const r = attack(state, 0, 0, {});
    assert.equal(r.precisaEscolha.tipo, 'simNao');
    assert.equal(r.precisaEscolha.n, 5);
  }
});

test('integração 2: Confirmar respeita o mínimo da escolha', () => {
  const habilitado = new Function(
    `${extrairFuncao('confirmarEscolhaHabilitado')}\n` +
    'return confirmarEscolhaHabilitado;')();
  // Custo exato (Ultra Bola min = max = 2): não confirma com menos.
  assert.equal(habilitado({ min: 2, max: 2 }, 0), false);
  assert.equal(habilitado({ min: 2, max: 2 }, 1), false);
  assert.equal(habilitado({ min: 2, max: 2 }, 2), true);
  // Fundo do deck (min = max = 1) e opcional (min:0, Naveen/Perrin).
  assert.equal(habilitado({ min: 1, max: 1 }, 0), false);
  assert.equal(habilitado({ min: 0, max: 2 }, 0), true);
  assert.equal(habilitado({}, 0), true);
  // Ligado no botão (nasce e atualiza) e na guarda do clique.
  // v0.15.3: Confirmar dentro do modal central, como antes.
  assert.ok(mainJs.includes(
    'confirmarEscolhaHabilitado(escolha, selecionados.length) ? \'\' : \'disabled\''));
  assert.ok(mainJs.includes(
    '!confirmarEscolhaHabilitado(escolha, selecionados.length)'));
  assert.ok(mainJs.includes(
    'if (!confirmarEscolhaHabilitado(batalha.escolhaUI, selecao.length)) return;'));
});

test('integração 3: custo impagável, Tomo sem par e Naveen sem deck apagados', () => {
  // alvosValidos real do main.js, com o motor de verdade por baixo:
  // sem alvo/zona = carta apagada na mão e sem arrastar.
  const alvosDe = (state) => new Function(
    'batalha', 'escolhaObrigatoria', 'aguardandoAnimacao', 'cardDef',
    'isBasicPokemon', 'limiteBanco', 'habilidadesDef', 'isBasicEnergyId',
    'canEvolveOnto', 'trainerSupported', 'effectDef', 'temMarcador',
    'isFirstPlayerFirstTurn', 'custoDescartarMaoTreinador',
    'treinadorSemAlvoEvolucao', 'treinadorSemAlvoDescarte',
    'treinadorSemAlvoCura', 'treinadorSemAlvoGeral',
    `${extrairFuncao('alvosValidos')}\nreturn alvosValidos;`)(
    { state, espectador: false }, () => null, () => false, cardDef,
    isBasicPokemon, limiteBanco, habilidadesDef, isBasicEnergyId,
    canEvolveOnto, trainerSupported, effectDef, temMarcador,
    isFirstPlayerFirstTurn, custoDescartarMaoTreinador,
    treinadorSemAlvoEvolucao, treinadorSemAlvoDescarte, treinadorSemAlvoCura,
    treinadorSemAlvoGeral);
  const jogavel = (state, idx = 0) => {
    const a = alvosDe(state)(idx);
    return a.uids.size > 0 || a.zonas.size > 0;
  };

  // Ultra Bola (custo 2) e Caixa Secreta (custo 3) sem poder pagar.
  assert.equal(custoDescartarMaoTreinador(
    effectDef({ effects: efeitosJson }, 'me01-131')), 2);
  assert.equal(custoDescartarMaoTreinador(
    effectDef({ effects: efeitosJson }, 'sv06-163')), 3);
  for (const [id, maoCurta, maoOk] of [
    ['me01-131', ['me01-131', ENERGIA_TESTE],
      ['me01-131', ENERGIA_TESTE, ENERGIA_TESTE, ENERGIA_TESTE]],
    ['sv06-163', ['sv06-163', ENERGIA_TESTE, ENERGIA_TESTE],
      ['sv06-163', ENERGIA_TESTE, ENERGIA_TESTE, ENERGIA_TESTE]],
  ]) {
    const state = cenarioIntegracao();
    state.jogadores[0].mao = maoCurta;
    assert.equal(jogavel(state), false, `${id} apagada sem pagar`);
    state.jogadores[0].mao = maoOk;
    assert.equal(jogavel(state), true, `${id} acesa podendo pagar`);
  }
  // Tomo de Transformação: sem o par apaga, com o par acende.
  {
    const state = cenarioIntegracao();
    state.jogadores[0].mao = ['me04-083', ENERGIA_TESTE];
    assert.equal(jogavel(state), false);
    state.jogadores[0].mao = ['me04-083', 'me04-083'];
    assert.equal(jogavel(state), true);
  }
  // Naveen: sem deck apaga, com deck acende.
  {
    const state = cenarioIntegracao();
    state.jogadores[0].mao = ['me03-079', ENERGIA_TESTE];
    state.jogadores[0].deck = [];
    assert.equal(jogavel(state), false);
    state.jogadores[0].deck = [ENERGIA_TESTE];
    assert.equal(jogavel(state), true);
  }
  // Pop-up coerente: apagada não oferece botão Jogar.
  assert.ok(mainJs.includes("} else if (!alvos.zonas.has('campo')) {"));
});

test('integração 4: gerador não desfaz comprarAte nem Caixa Secreta', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gerar-efeitos-'));
  try {
    mkdirSync(join(dir, 'tools'), { recursive: true });
    mkdirSync(join(dir, 'jogo/data'), { recursive: true });
    const raiz = new URL('../', import.meta.url);
    copyFileSync(new URL('tools/gerar-efeitos-auto.mjs', raiz),
      join(dir, 'tools/gerar-efeitos-auto.mjs'));
    copyFileSync(new URL('jogo/data/cartas.en.json', raiz),
      join(dir, 'jogo/data/cartas.en.json'));
    copyFileSync(new URL('jogo/data/efeitos.json', raiz),
      join(dir, 'jogo/data/efeitos.json'));
    execFileSync(process.execPath,
      [join(dir, 'tools/gerar-efeitos-auto.mjs')], { encoding: 'utf8' });
    const regenerado = JSON.parse(
      readFileSync(join(dir, 'jogo/data/efeitos.json'), 'utf8'));
    // Regenerar inteiro não muda nada: sem diff não relacionado e
    // sem desfazer as correções da v0.11.2.
    assert.deepEqual(regenerado, efeitosJson);
    // Sem "you may" = obrigatório; com "you may" = opcional.
    assert.notEqual(
      regenerado['me02.5-190'].treinador.acoes[0].opcional, true); // Iris
    assert.notEqual(
      regenerado['30th-102'].ataques['0'].acoes[0].opcional, true); // Jirachi
    assert.notEqual(
      regenerado['me04-013'].habilidades[0].acoes[0].opcional, true); // Delphox
    assert.equal(
      regenerado['me01-090'].ataques['0'].acoes[0].opcional, true); // Thievul
    assert.equal(
      regenerado['sv08-052'].habilidades[0].acoes[0].opcional, true); // Quaquaval
    // Custo da Caixa Secreta preservado na ação, sem condicaoUso.
    assert.deepEqual(regenerado['sv06-163'].treinador, {
      acoes: [{ tipo: 'descartarMaoBuscarTiposTreinador', descartar: 3 }],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------- Item 14: queimado grudado + auditoria das condições ----------
// Causa: o checkup do Queimado estava na regra antiga (moeda decidia
// o dano e ele nunca se recuperava), então o marcador físico nunca
// saía; e o efeito breve reaplicado por pokemonHtml não expirava sem
// redesenho. Regra atual: 2 contadores, depois moeda, cara recupera.

function moedaForcada(state, cara) {
  for (let k = 1; k < 10000; k++) {
    if (flipCoin({ rngState: k }) === cara) { state.rngState = k; return; }
  }
  throw new Error('sem seed p/ moeda');
}
function bancoIntegracao(state, dono, ids) {
  state.jogadores[dono].banco = ids.map((id, k) => ({
    uid: `banco14-${dono}-${k}`, id, dano: 0, energias: [],
    ferramenta: null, condicoes: {}, entrouTurno: 0, evoluiuTurno: -1,
    naoPodeUsar: null, pilha: [], efeitos: [], venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
    habilidadeUsadaContagem: -1, curouContagem: -1,
  }));
  return state.jogadores[dono].banco;
}
// pokemonHtml real do main.js, com o motor por baixo (sem navegador).
function htmlPokemon(state, inst, animacoesAtivas = []) {
  const marcador = mainJs.slice(
    mainJs.indexOf('const MARCADOR_CONDICAO = {'),
    mainJs.indexOf('};', mainJs.indexOf('const MARCADOR_CONDICAO = {')) + 2);
  const escTeste = (s) => String(s ?? '');
  return new Function(
    'cardDef', 'cartaLocalizada', 'remainingHp', 'hpMaxMotor',
    'estadoBarraVida', 'imagemCarta', 'rotacaoCondicao', 'ferramentasDe',
    'nomeCarta', 'energySymbolHtml', 'batalha', 'esc', 'tr', 'iconeHtml',
    `${marcador}\n${extrairFuncao('efeitoStatusHtml')}\n` +
    `${extrairFuncao('pokemonHtml')}\nreturn pokemonHtml;`)(
    cardDef, () => null, remainingHp, hpMax, estadoBarraVida, () => '',
    rotacaoCondicao, ferramentasDe,
    (id) => cartasEn[id]?.name || id, () => '',
    { animacoesAtivas, destaqueUid: null }, escTeste,
    (chave, params) => t('pt-BR', chave, params),
    (nome) => `<i class="icone">${nome}</i>`)(state, inst,
    { ativo: true });
}

test('item 14: queimado toma dano e se recupera na cara, dos dois lados', () => {
  for (const dono of [0, 1]) {
    for (const cara of [true, false]) {
      const state = cenarioIntegracao();
      const ativo = state.jogadores[dono].ativo;
      ativo.condicoes = { queimado: true };
      ativo.dano = 0;
      moedaForcada(state, cara);
      assert.equal(endTurn(state, 0).ok, true);
      // Dano acontece sempre (2 contadores), mesmo recuperando.
      assert.equal(ativo.dano, 20, `dono ${dono} cara ${cara}`);
      assert.equal(Boolean(ativo.condicoes.queimado), !cara);
      assert.equal(state.log.some(
        (e) => e.chave === 'logRecuperouQueimadura'), cara);
      // Renderizado: marcador só enquanto queimado.
      const html = htmlPokemon(state, ativo);
      assert.equal(html.includes('marcador-queimadura'), !cara);
    }
  }
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].logRecuperouQueimadura?.includes('{carta}'),
      lingua);
  }
});

test('item 14: auditoria — veneno fica, dormindo acorda, paralisado sai, confuso fica', () => {
  // Envenenado: dano no checkup e continua (marcador fica).
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { envenenado: true };
    ativo.dano = 0;
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.dano, 10);
    assert.equal(ativo.condicoes.envenenado, true);
    assert.ok(htmlPokemon(state, ativo).includes('marcador-veneno'));
  }
  // Dormindo: cara acorda (rotação e selo somem), coroa continua.
  for (const cara of [true, false]) {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { adormecido: true };
    moedaForcada(state, cara);
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(Boolean(ativo.condicoes.adormecido), !cara);
    const html = htmlPokemon(state, ativo);
    assert.equal(html.includes('rotate(-90deg)'), !cara);
    assert.equal(html.includes('cond-adormecido'), !cara);
  }
  // Paralisado: sai no fim do turno do dono, não no do oponente.
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[1].ativo;
    ativo.condicoes = { paralisado: true };
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.condicoes.paralisado, true);
    assert.ok(htmlPokemon(state, ativo).includes('rotate(90deg)'));
    state.jogadorAtual = 1;
    assert.equal(endTurn(state, 1).ok, true);
    assert.equal(ativo.condicoes.paralisado, undefined);
    const html = htmlPokemon(state, ativo);
    assert.ok(!html.includes('rotate(90deg)'));
    assert.ok(!html.includes('cond-paralisado'));
  }
  // Confuso: checkup não remove (rotação 180° continua).
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { confuso: true };
    assert.equal(endTurn(state, 0).ok, true);
    assert.equal(ativo.condicoes.confuso, true);
    assert.ok(htmlPokemon(state, ativo).includes('rotate(180deg)'));
  }
});

test('item 14: cura, evolução, recuo e troca limpam marcador/rotação/efeito', () => {
  const todas = { queimado: true, envenenado: true, confuso: true };
  const semVisual = (state, inst) => {
    const html = htmlPokemon(state, inst, [{
      uid: inst.uid, dano: 0, condicao: 'queimado',
      condicaoDano: false, ate: Date.now() + 60000,
    }]);
    assert.ok(!html.includes('marcador-'), html);
    assert.ok(!html.includes('selo-condicao'), html);
    assert.ok(!html.includes('rotate('), html);
    assert.ok(!html.includes('efeito-status'), html);
  };
  // Cura (Pokémon Center Lady cura dano e condições).
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.dano = 30;
    ativo.condicoes = { ...todas };
    state.jogadores[0].mao = ['me01-123'];
    assert.equal(playTrainer(state, 0, 0, { fila: [[ativo.uid]] }).ok, true);
    assert.deepEqual(ativo.condicoes, {});
    semVisual(state, ativo);
  }
  // Evolução (Surskit -> Masquerain).
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.id = 'me06-002';
    ativo.entrouTurno = 0;
    ativo.condicoes = { ...todas, paralisado: true };
    state.jogadores[0].mao = ['me06-003'];
    assert.equal(evolve(state, 0, 0, ativo.uid, {}).ok, true);
    assert.deepEqual(ativo.condicoes, {});
    semVisual(state, ativo);
  }
  // Recuo para o Banco.
  {
    const state = cenarioIntegracao();
    bancoIntegracao(state, 0, ['me06-002']);
    const ativo = state.jogadores[0].ativo;
    ativo.id = 'me06-002';
    ativo.energias = [{ id: ENERGIA_TESTE, tipo: 'Grass' }];
    ativo.condicoes = { ...todas };
    assert.equal(retreat(state, 0, 'banco14-0-0').ok, true);
    assert.deepEqual(ativo.condicoes, {});
    semVisual(state, ativo);
  }
  // Troca de Ativo (efeito que troca sem recuar).
  {
    const state = cenarioIntegracao();
    bancoIntegracao(state, 0, ['me06-002']);
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = { ...todas, adormecido: true };
    state.pendente = { tipo: 'trocarAtivo', jogador: 0,
      opcoes: ['banco14-0-0'] };
    assert.equal(resolvePending(state, 'banco14-0-0').ok, true);
    assert.deepEqual(ativo.condicoes, {});
    semVisual(state, ativo);
  }
  // Dano da queimadura no checkup: efeito breve aparece pelo dano,
  // mas o marcador já saiu (recuperou na cara).
  {
    const state = cenarioIntegracao();
    const ativo = state.jogadores[0].ativo;
    ativo.condicoes = {};
    const html = htmlPokemon(state, ativo, [{
      uid: ativo.uid, dano: 20, condicao: 'queimado',
      condicaoDano: true, ate: Date.now() + 60000,
    }]);
    assert.ok(html.includes('efeito-queimado'));
    assert.ok(!html.includes('marcador-queimadura'));
  }
  // Limpeza ao expirar sem redesenho + limpeza na remoção.
  assert.ok(mainJs.includes('function agendarLimpezaAnimacaoAtiva(entrada)'));
  assert.ok(mainJs.includes("el.querySelectorAll('.efeito-status, .numero-dano')"));
  assert.ok(mainJs.includes('agendarLimpezaAnimacaoAtiva(entrada);'));
  assert.ok(mainJs.includes('removidas.includes(a.condicao)'));
  assert.ok(mainJs.includes('condicaoDano: Boolean(danoStatus.get(uid))'));
});
