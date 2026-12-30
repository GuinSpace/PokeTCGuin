// v0.16.0 — nomes junto ao marcador de turno + IA aleatória com
// nome de personagem (pedido do Guinsilva em 2026-12-24):
// 1) nome do oponente logo acima do marcador "Turno do oponente"
//    e nome do jogador logo abaixo do marcador "Seu turno",
//    desktop e celular, sem cobrir mão/Banco/Prêmios/deck/descarte;
// 2) IA aleatória/especialista/Nivelado NÃO se chama mais
//    "IA <tipo>" (vazava o tipo surpresa): sorteia nome de pessoa
//    da lista editável jogo/nomes-ia.txt, com reserva embutida,
//    sem repetir em partidas seguidas; revanche/histórico mantêm
//    o nome da partida original;
// 3) deck do oponente escolhido por ele (Livre, IA vs IA, lista
//    competitiva e revanche dela): nome = nome do deck/lista;
//    Rival = nome configurado; Espelho = nome dele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  NOMES_IA_PADRAO, analisarNomesIA, listaNomesIA, sortearNomeIA,
  nomeLegadoIA, nomeParaRevanche, nomeDoDeckEscolhido,
} from '../jogo/js/core/nomes-ia.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION, normalizarArquivoCarreira } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const sw = texto('../jogo/sw.js');
const nomesTxt = texto('../jogo/nomes-ia.txt');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// RNG determinístico p/ sorteios reproduzíveis.
function rng(semente) {
  let x = semente >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

test('lista embutida: generosa, única, sem tipo e sem personagem', () => {
  assert.ok(NOMES_IA_PADRAO.length >= 60,
    `só ${NOMES_IA_PADRAO.length} nomes`);
  const chaves = NOMES_IA_PADRAO.map((n) => n.toLocaleLowerCase('pt-BR'));
  assert.equal(new Set(chaves).size, NOMES_IA_PADRAO.length,
    'nome repetido na lista');
  // Nenhum nome de tipo/elemento nas 6 línguas do jogo.
  const tipos = ['grama', 'fogo', 'água', 'agua', 'raio', 'psíquico',
    'psiquico', 'luta', 'sombrio', 'metal', 'dragão', 'dragao',
    'fada', 'incolor', 'grass', 'fire', 'water', 'lightning',
    'psychic', 'fighting', 'darkness', 'dragon', 'fairy',
    'colorless', 'planta', 'rayo', 'psíquico', 'lucha', 'oscuro',
    'incoloro', 'plante', 'feu', 'eau', 'électrique', 'psy',
    'combat', 'obscurité', 'métal', 'fée', 'wasser', 'feuer',
    'pflanze', 'elektro', 'psycho', 'kampf', 'finsternis',
    'drache', 'fee', 'farblos', 'erba', 'fuoco', 'acqua', 'elettro',
    'psico', 'lotta', 'buio', 'metallo', 'drago', 'folletto'];
  for (const nome of NOMES_IA_PADRAO) {
    const baixo = nome.toLocaleLowerCase('pt-BR');
    for (const tipo of tipos) {
      assert.ok(!baixo.split(/\s+/).includes(tipo),
        `${nome} contém o tipo ${tipo}`);
    }
    assert.ok(!/^ia(\s|$)/i.test(nome), `${nome} começa com IA`);
  }
  // Nenhum personagem de jogo/série Pokémon (protagonistas,
  // rivais, líderes e campeões mais conhecidos).
  const personagens = ['Ash', 'Misty', 'Brock', 'Gary', 'May', 'Dawn',
    'Serena', 'Clemont', 'Bonnie', 'Iris', 'Cilan', 'Tracey', 'Max',
    'Paul', 'Barry', 'Bianca', 'Cheren', 'Hilbert', 'Hilda', 'Rosa',
    'Nate', 'Calem', 'Shauna', 'Tierno', 'Trevor', 'Elio', 'Selene',
    'Hau', 'Lillie', 'Gladion', 'Victor', 'Gloria', 'Hop', 'Marnie',
    'Bede', 'Leon', 'Florian', 'Juliana', 'Nemona', 'Arven', 'Penny',
    'Kieran', 'Carmine', 'Red', 'Blue', 'Green', 'Yellow', 'Gold',
    'Silver', 'Crystal', 'Lucas', 'Ethan', 'Lyra', 'Kris', 'Brendan',
    'Erika', 'Koga', 'Sabrina', 'Blaine', 'Giovanni', 'Falkner',
    'Bugsy', 'Whitney', 'Morty', 'Chuck', 'Jasmine', 'Pryce', 'Clair',
    'Roxanne', 'Brawly', 'Wattson', 'Flannery', 'Norman', 'Winona',
    'Tate', 'Liza', 'Wallace', 'Juan', 'Roark', 'Gardenia',
    'Maylene', 'Fantina', 'Byron', 'Candice', 'Volkner', 'Chili',
    'Cress', 'Lenora', 'Burgh', 'Elesa', 'Clay', 'Skyla', 'Brycen',
    'Drayden', 'Viola', 'Grant', 'Korrina', 'Ramos', 'Valerie',
    'Olympia', 'Wulfric', 'Milo', 'Nessa', 'Kabu', 'Bea', 'Allister',
    'Opal', 'Gordie', 'Melony', 'Piers', 'Raihan', 'Katy', 'Brassius',
    'Iono', 'Kofu', 'Larry', 'Ryme', 'Tulip', 'Grusha', 'Cynthia',
    'Steven', 'Lance', 'Alder', 'Diantha', 'Kukui', 'Geeta'];
  for (const personagem of personagens) {
    assert.ok(!NOMES_IA_PADRAO.includes(personagem),
      `${personagem} é personagem conhecido`);
  }
});

test('nomes-ia.txt entregue = lista embutida, com instruções', () => {
  assert.deepEqual(analisarNomesIA(nomesTxt), NOMES_IA_PADRAO);
  assert.ok(nomesTxt.startsWith('#'));
  assert.ok(nomesTxt.includes('Um nome por linha'));
});

test('arquivo editado vale; vazio/ausente/ilegível usa a reserva', () => {
  // Editado: só os nomes dele, comentários e vazias ignorados.
  assert.deepEqual(
    listaNomesIA('# meus nomes\nZé Gotinha\n\n  Maria   Clara \n# fim\n'),
    ['Zé Gotinha', 'Maria Clara']);
  // Um nome só também vale (ele pode deixar a lista enxuta).
  assert.deepEqual(listaNomesIA('Só Eu\n'), ['Só Eu']);
  // Vazio, só comentários, ausente ou não-texto: reserva embutida.
  for (const entrada of ['', '\n\n', '# só comentário\n# outro\n',
    null, undefined, 42, {}]) {
    assert.deepEqual(listaNomesIA(entrada), NOMES_IA_PADRAO,
      JSON.stringify(entrada));
  }
  // BOM + CRLF do Bloco de Notas e repetidos sem caixa.
  assert.deepEqual(
    analisarNomesIA('﻿Ana\r\nana\r\nBeto\r\n'),
    ['Ana', 'Beto']);
  // Lixo que não é nome (HTML/JSON) não entra.
  assert.deepEqual(
    analisarNomesIA('<html>\n{"a":1}\nNome Bom\n</html>\n'),
    ['Nome Bom']);
  // Nome gigante é cortado, lista gigante tem teto.
  const muitos = Array.from({ length: 600 }, (_, i) => `Nome ${i}`)
    .join('\n');
  assert.equal(analisarNomesIA(muitos).length, 500);
  assert.ok(analisarNomesIA('A'.repeat(80))[0].length <= 48);
});

test('sorteio sem repetir em partidas seguidas', () => {
  const aleatorio = rng(20261224);
  let anterior = null;
  const vistos = new Set();
  for (let i = 0; i < 300; i++) {
    const nome = sortearNomeIA(NOMES_IA_PADRAO,
      { evitar: anterior, aleatorio });
    assert.notEqual(nome, anterior, `repetiu ${nome} em sequência`);
    assert.ok(NOMES_IA_PADRAO.includes(nome));
    vistos.add(nome);
    anterior = nome;
  }
  assert.ok(vistos.size > 60, 'sorteio concentrado demais');
  // Evitar vários (anterior + jogador + rival) também funciona.
  for (let i = 0; i < 100; i++) {
    const nome = sortearNomeIA(['Ana', 'Beto', 'Cida', 'Duda'],
      { evitar: ['Ana', 'Beto', 'Cida'], aleatorio: rng(i + 1) });
    assert.equal(nome, 'Duda');
  }
  // Lista de um nome só: repete esse mesmo, sem travar.
  assert.equal(sortearNomeIA(['Único'], { evitar: 'Único' }), 'Único');
  // Lista vazia/ilegível: sorteia da reserva, nunca "IA <tipo>".
  for (const lista of [[], null, ['# nada'], ['<b>x</b>']]) {
    const nome = sortearNomeIA(lista, { aleatorio: rng(7) });
    assert.ok(NOMES_IA_PADRAO.includes(nome), nome);
    assert.ok(!nomeLegadoIA(nome), nome);
  }
});

test('revanche mantém o nome; legado IA<tipo> sorteia nome novo', () => {
  const base = { nomeJogador: 'Guinsilva', nomeRival: 'Rivaldo',
    nomes: NOMES_IA_PADRAO, aleatorio: rng(3) };
  // Aleatória: mesmo nome de pessoa da partida original.
  assert.equal(nomeParaRevanche(
    { tipo: 'aleatoria', nomeOponente: 'Camila' }, base), 'Camila');
  // Histórico antigo vazava o tipo: nome novo, sem tipo, sem
  // repetir o evitado.
  for (const legado of ['IA Água', 'IA Fogo', 'IA', 'IA 1 — Deck']) {
    const nome = nomeParaRevanche(
      { tipo: 'aleatoria', nomeOponente: legado },
      { ...base, evitar: 'Rafael' });
    assert.ok(NOMES_IA_PADRAO.includes(nome), `${legado} -> ${nome}`);
    assert.notEqual(nome, 'Rafael');
    assert.ok(!nomeLegadoIA(nome));
  }
  // Competitivo: nome da lista, como na partida original.
  assert.equal(nomeParaRevanche(
    { tipo: 'competitivo', nomeOponente: 'Dragapult — Fulano' }, base),
    'Dragapult — Fulano');
  // Espelho: nome dele (mesmo se o histórico antigo dizia "IA").
  assert.equal(nomeParaRevanche(
    { tipo: 'espelho', nomeOponente: 'IA' }, base), 'Guinsilva');
  // Rival: nome configurado agora.
  assert.equal(nomeParaRevanche(
    { tipo: 'rival', nomeOponente: 'Nome Antigo' }, base), 'Rivaldo');
  // Sem nome nenhum no histórico: sorteia pessoa.
  assert.ok(NOMES_IA_PADRAO.includes(
    nomeParaRevanche({ tipo: 'aleatoria' }, base)));
});

test('deck escolhido: nome é o do deck/lista', () => {
  assert.equal(nomeDoDeckEscolhido('Meu Deck de Fogo'), 'Meu Deck de Fogo');
  assert.equal(nomeDoDeckEscolhido('  Dragapult — Fulano  '),
    'Dragapult — Fulano');
  for (const vazio of ['', '   ', null, undefined]) {
    const nome = nomeDoDeckEscolhido(vazio, { aleatorio: rng(5) });
    assert.ok(NOMES_IA_PADRAO.includes(nome), nome);
  }
});

test('main: regra de nome em cada modo, sem vazar o tipo', () => {
  // Nada de "IA <tipo>" nem nome fixo "IA" em nenhum caminho.
  assert.ok(!mainJs.includes('IA ${rotuloTipo'), 'vazou IA<tipo>');
  assert.ok(!mainJs.includes("nomeOponente: 'IA'"));
  assert.ok(!mainJs.includes("let nomeOponente = 'IA'"));
  assert.ok(!mainJs.includes('`IA 1 —') && !mainJs.includes('`IA 2 —'));
  // Aleatória/especialista/Nivelado/teste: sorteio de pessoa.
  assert.ok(mainJs.includes('nomeOponente = sortearNomeOponenteIA();'));
  assert.ok(mainJs.includes("dificuldade: 'nivelado', tipo: 'aleatorio'"));
  // Espelho = nome dele; Rival = nome configurado.
  assert.ok(mainJs.includes('nomeOponente = nomeJogador();'));
  assert.ok(mainJs.includes(
    'nomeOponente = profile.configuracoes.nomeRival;'));
  // Livre e IA vs IA: nome do deck escolhido; competitivo: lista.
  assert.ok(mainJs.includes('nomeDoDeckEscolhido(b.nome'));
  assert.ok(mainJs.includes('nomeDoDeckEscolhido(deckA.nome'));
  assert.ok(mainJs.includes('nomeDoDeckEscolhido(deckB.nome'));
  assert.ok(mainJs.includes(
    'nomeOponente: `${lista.arquetipo} — ${lista.jogador}`'));
  // Revanche pela regra do core; histórico grava o nome da partida.
  assert.ok(mainJs.includes('nomeParaRevanche(entrada, {'));
  assert.ok(mainJs.includes('nomeOponente: meta.nomeOponente,'));
  assert.ok(mainJs.includes('nomes: [nomeJogador(), nomeOponente]'));
  // Registro usa o nome do jogador da partida (pessoa, sem tipo).
  assert.ok(mainJs.includes('esc(state.jogadores[dono].nome)'));
  // Tela Batalhar não mostra nome/tipo sorteado antes da partida:
  // não sorteia nome nem lê o tipo gerado (o nomeOponente que
  // aparece ali é só o do deck do Modo Livre, escolhido por ele).
  const telaBatalhar = mainJs.slice(mainJs.indexOf('function telaBatalhaIA()'),
    mainJs.indexOf('// ---------- Histórico'));
  assert.ok(!telaBatalhar.includes('sortearNomeOponenteIA'));
  assert.ok(!telaBatalhar.includes('gerado.tipo'));
  assert.ok(telaBatalhar.includes('nomeDoDeckEscolhido(b.nome'));
  // Arquivo editável lido sem cache na abertura e em Batalhar;
  // service worker não cacheia o arquivo editável.
  assert.ok(mainJs.includes("fetch('nomes-ia.txt', { cache: 'no-store' })"));
  assert.ok(mainJs.includes('carregarNomesIA(true),')); // boot paralelo: awaited via dadosPromise
  assert.ok(mainJs.includes('void carregarNomesIA();'));
  assert.ok(sw.includes("url.pathname.endsWith('/nomes-ia.txt')"));
  assert.ok(sw.includes("'js/core/nomes-ia.js'"));
  // Não repetir em sequência também entre sessões (save aditivo).
  assert.ok(mainJs.includes('dados.carreira.ultimoNomeIA = nomeOponente;'));
  assert.ok(mainJs.includes('dados?.carreira?.ultimoNomeIA'));
});

test('save: ultimoNomeIA normaliza, schema v5', () => {
  assert.equal(SCHEMA_VERSION, 5);
  const antiga = normalizarArquivoCarreira({ versao: SCHEMA_VERSION,
    tipo: 'carreira', nome: 'Guinsilva', carreira: { moedas: 10, rival: null },
    colecao: {}, decksCarreira: [], historicoBatalhas: [],
  });
  assert.equal(antiga.carreira.ultimoNomeIA, null);
  const comNome = normalizarArquivoCarreira({ versao: SCHEMA_VERSION,
    tipo: 'carreira', nome: 'Guinsilva',
    carreira: { moedas: 10, rival: null, ultimoNomeIA: 'Camila' },
    colecao: {}, decksCarreira: [], historicoBatalhas: [],
  });
  assert.equal(comNome.carreira.ultimoNomeIA, 'Camila');
});

test('CSS: nomes ancorados na divisa, junto ao marcador', () => {
  // Marcador como aprovado (não mexeu): oponente acima da divisa,
  // jogador abaixo.
  assert.ok(css.includes(
    '.selo-turno.do-jogador { top:calc(var(--divisa) + 12px); }'));
  assert.ok(css.includes(
    '.selo-turno.do-oponente { top:calc(var(--divisa) - 44px); }'));
  // Desktop: nome do oponente acima do marcador dele, nome do
  // jogador abaixo do marcador dele.
  assert.ok(css.includes(
    '.nome-oponente { top:calc(var(--divisa) - 74px); }'));
  assert.ok(css.includes(
    '.nome-jogador { top:calc(var(--divisa) + 51px); }'));
  // Celular: mesmos lados, respiro menor. v0.16.1: nomes
  // encostados no canto esquerdo (desktop 12px, celular 46px
  // logo à direita da coluna de Prêmios), altura da v0.16.0.
  assert.ok(css.includes(
    '.nome-oponente { top:calc(var(--divisa) - 69px); }'));
  assert.ok(css.includes(
    '.nome-jogador { top:calc(var(--divisa) + 43px); }'));
  assert.ok(css.includes(
    '.nome-lado { position:absolute; left:12px;'));
  assert.ok(css.includes(
    'left:calc(10px + env(safe-area-inset-left))'));
  assert.ok(!css.includes('left:calc(60px + env(safe-area-inset-left))'));
  // Cantos antigos sumiram; nome longo corta sem cobrir o campo.
  assert.ok(!css.includes('.nome-oponente { top:14px; }'));
  assert.ok(!css.includes('.nome-oponente { top:8px; }'));
  assert.ok(!css.includes('.nome-jogador { bottom:'));
  assert.ok(css.includes('max-width:min(260px,30%)'));
  assert.ok(css.includes('max-width:min(170px,34%)'));
  assert.ok(css.includes('text-overflow:ellipsis'));
  assert.ok(css.includes('pointer-events:none'));
  // Nome sempre desenhado (preparação/fim inclusive) com title.
  assert.ok(mainJs.includes("nomeLadoHtml(opp, 'oponente')"));
  assert.ok(mainJs.includes("nomeLadoHtml(eu, 'jogador')"));
  assert.ok(mainJs.includes('title="${esc(jogador.nome)}"'));
});

test('geometria: nome não cobre Prêmios/Banco/mão/pilhas', () => {
  // Retângulos modelados das fórmulas do CSS (divisa estimada
  // pela altura; hb = carta do Banco/Prêmios; mão visível =
  // 0,66 x carta da mão). Desktop 1366x768 e 1920x1080, celular
  // deitado 760x360 (print dele) e 844x390.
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
    const seloH = t.mobile ? 21 : 32;
    const seloOpp = { y: t.divisa - 44, h: seloH };
    const seloJog = { y: t.divisa + 12, h: seloH };
    const nomeOpp = { x: nomeX, w: nomeW, h: nomeH,
      y: t.divisa - (t.mobile ? 69 : 74) };
    const nomeJog = { x: nomeX, w: nomeW, h: nomeH,
      y: t.divisa + (t.mobile ? 43 : 51) };
    // Logo acima/abaixo do marcador, com respiro pequeno.
    assert.ok(nomeOpp.y + nomeOpp.h <= seloOpp.y - 3,
      `${t.nome}: nome do oponente encostou no marcador`);
    assert.ok(seloOpp.y - (nomeOpp.y + nomeOpp.h) <= 10,
      `${t.nome}: nome do oponente longe do marcador`);
    assert.ok(nomeJog.y >= seloJog.y + seloJog.h + 3,
      `${t.nome}: nome do jogador encostou no marcador`);
    assert.ok(nomeJog.y - (seloJog.y + seloJog.h) <= 10,
      `${t.nome}: nome do jogador longe do marcador`);
    // Prêmios à esquerda (desktop topo/base; celular no meio).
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
    // Banco centrado: nome termina antes da primeira carta.
    const bancoW = 5 * premiosW + 4 * (t.mobile ? 8 : 12);
    const bancoX = (t.campo - bancoW) / 2;
    assert.ok(nomeX + nomeW < bancoX,
      `${t.nome}: nome encosta no Banco (${nomeX + nomeW} >= ${bancoX})`);
    // Mão embaixo e deck/descarte à direita: fora do nome.
    assert.ok(nomeJog.y + nomeJog.h < t.altura - t.maoVisivel,
      `${t.nome}: nome do jogador cobre a mão`);
    assert.ok(nomeX + nomeW < t.campo - 160,
      `${t.nome}: nome alcança deck/descarte`);
  }
});

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.17.2', lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.2<'));
  assert.ok(sw.includes("const CACHE = 'poketcguin-v0.17.2';"));
  const coroa = createHash('md5')
    .update(readFileSync(new URL('../jogo/img/moeda-coroa.png',
      import.meta.url))).digest('hex');
  assert.equal(coroa, '41af8cbc7d23f6423d273a972209da2a');
});

// ---------- v0.16.0 (prints): construtor e lista de decks ----------
const decksTela = mainJs.slice(mainJs.indexOf('function telaDecks()'),
  mainJs.indexOf('const ENERGIAS_BASICAS ='));
const editorTela = mainJs.slice(mainJs.indexOf('function telaEditorDeck()'),
  mainJs.indexOf('// ---------- Batalha ----------'));

test('construtor: sem "Deck com 60 cartas", barra ao lado do contador', () => {
  assert.ok(!editorTela.includes("tr('deckCompleto')"));
  assert.ok(editorTela.includes('v.total === 60'));
  // Barra dentro da linha do contador, logo depois do 60/60.
  const contador = editorTela.slice(
    editorTela.indexOf('editor-contador'),
    editorTela.indexOf('ehDeckAtivo ?'));
  assert.ok(contador.indexOf('/60') < contador.indexOf('editor-barra-total'));
  assert.equal((editorTela.match(/editor-barra-total/g) || []).length, 1);
  assert.ok(css.includes('.editor-contador .editor-barra-total'));
  assert.ok(css.includes('flex:1 1 48px'));
});

test('construtor: faltantes embaixo, acima do Salvar; Testar Deck', () => {
  const posFaltantes = editorTela.indexOf('editor-faltantes');
  assert.ok(posFaltantes > editorTela.indexOf("secaoHtml('energia'"));
  assert.ok(posFaltantes < editorTela.indexOf('editor-painel-rodape'));
  assert.ok(posFaltantes < editorTela.indexOf('id="salvar-deck"'));
  assert.ok(!editorTela.includes("tr('deckNaoJogavel')"));
  assert.ok(editorTela.includes("esc(tr('testarIA'))"));
  assert.ok(!editorTela.includes('testarIAIncompleto'));
  assert.ok(!editorTela.includes('testarSemRecompensa'));
  const esperado = {
    'pt-BR': 'Testar Deck', en: 'Test Deck', es: 'Probar mazo',
    fr: 'Tester le deck', de: 'Deck testen', it: 'Prova mazzo',
  };
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].testarIA, esperado[lingua], lingua);
    assert.equal(STRINGS[lingua].testarIAIncompleto,
      esperado[lingua], lingua);
  }
});

test('status impeditivo vira só Deck inválido; Expandido só o E', () => {
  const esperado = {
    'pt-BR': 'Deck inválido', en: 'Invalid deck',
    es: 'Baraja no válida', fr: 'Deck invalide',
    de: 'Ungültiges Deck', it: 'Mazzo non valido',
  };
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].deckNaoJogavel, esperado[lingua], lingua);
    assert.equal(STRINGS[lingua].deckInvalidoRegras,
      esperado[lingua], lingua);
    assert.ok(STRINGS[lingua].duplicarQualDeck, lingua);
  }
  assert.ok(!mainJs.includes("tr('deckNaoJogavel')"));
  // Um selo só na lista e no editor; selo de formato inválido não
  // duplica, e o E do Expandido continua (seloHtml preservado).
  assert.ok(decksTela.includes("!v.jogavel || v.selo === 'invalido'"));
  assert.ok(decksTela.includes("v.selo === 'invalido' ? '' : seloHtml(v.selo)"));
  assert.ok(editorTela.includes(
    "seloFormato === 'invalido' ? '' : seloHtml(seloFormato)"));
  assert.ok(mainJs.includes('class="selo-expandido"'));
  assert.ok(css.includes('.selo-expandido'));
  assert.ok(css.includes('background:var(--azul); color:#fff'));
  // Faltantes continuam listadas na lista de decks.
  assert.ok(decksTela.includes('faltantes-lista'));
  assert.ok(decksTela.includes("tr('faltamCartasDeck'"));
});

test('Meus decks: Importar/Duplicar fora dos cards, sem Tirar de uso', () => {
  assert.ok(decksTela.includes('decks-cabecalho'));
  assert.ok(decksTela.includes('id="importar-deck-lista"'));
  assert.ok(decksTela.includes('id="duplicar-deck-lista"'));
  assert.ok(decksTela.includes("tr('duplicarQualDeck')"));
  assert.ok(decksTela.includes('data-duplicar-escolha'));
  // Importar gera deck novo (id novo + push), não sobrescreve.
  assert.ok(decksTela.includes('dados.decksCarreira.push(novo)'));
  assert.ok(decksTela.includes('dados.decksCarreira.push(copia)'));
  // Nada de Duplicar/Tirar de uso dentro de cada card.
  assert.ok(!decksTela.includes('data-duplicar-deck'));
  assert.ok(!decksTela.includes('data-tirar-de-uso'));
  assert.ok(!decksTela.includes("tr('tirarDeckDeUso')"));
  // Ativo em cinza claro + respiro entre decks.
  assert.ok(decksTela.includes("emUso ? ' em-uso' : ''"));
  assert.ok(css.includes('.deck-item.em-uso'));
  assert.ok(css.includes('background:#f1f3f6'));
  assert.ok(css.includes('.deck-item { margin-bottom:14px; }'));
});

test('gaveta mobile: coração/cadeado não vazam sobre as faixas', () => {
  assert.ok(css.includes('.editor-painel-linha .icones-carta { z-index:0; }'));
  assert.ok(css.includes(
    '.editor-painel-topo, .editor-painel-rodape { z-index:6; }'));
  // Ícones continuam na linha (static) e à direita na grade.
  assert.ok(css.includes('.editor-painel-linha .icones-carta { position:static;'));
});

test('logo: Poké azul, TCGuin vermelho; clique abre a Carreira', () => {
  const logo = texto('../jogo/img/logo-poketcguin.svg');
  assert.ok(logo.includes('<tspan fill="#1557D6">Poké</tspan>'));
  assert.ok(logo.includes('<tspan fill="#E3352B">TCGuin</tspan>'));
  assert.ok(!logo.includes('>Guin</tspan>'));
  // Sem Carreira no menu do topo; resto do menu intacto.
  const menu = mainJs.slice(mainJs.indexOf('const ITENS_MENU'),
    mainJs.indexOf('const totalPacotesGuardados'));
  const telas = [...menu.matchAll(/tela: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(telas, ['batalhaIA', 'decks', 'pacotes', 'competitivos',
    'historico', 'rival', 'colecao']);
  // Logo é botão acessível (teclado/toque) p/ a Carreira/home,
  // fora do #menu: deslizamento e rodinha preservados.
  assert.ok(mainJs.includes('id="logo-carreira"'));
  assert.ok(mainJs.includes("aria-label=\"${esc(tr('navCareer'))}\""));
  assert.ok(mainJs.includes("() => irPara('carreira')"));
  assert.ok(mainJs.includes('ligarDeslizamentoMenu'));
  assert.ok(texto('../jogo/index.html').includes('id="logo-carreira"'));
  assert.ok(css.includes('.logo-botao'));
  assert.ok(css.includes('.logo-botao:focus-visible'));
  for (const lingua of LINGUAS) {
    assert.ok(STRINGS[lingua].navCareer, lingua);
  }
});
