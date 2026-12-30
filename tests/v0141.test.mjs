// v0.14.3 — loja sem título geral ("Cartas avulsas" no topo,
// "Pacotes" acima dos pacotes, sem linha de moedas) e performance
// do rival no desenho do Guinsilva: ação só marca a reavaliação
// como pendente no save e responde na hora; ela só acontece ao
// entrar na aba do Rival (com indicador de carregamento) e ao
// apertar Começar batalha contra ele. Otimizações internas (cache
// de pontuação/características/índice de substitutos/assinatura)
// sem mudar a escolha de deck dos cenários da v0.14.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  inicializarRival, normalizarRival, montarTresDecksRival,
  reavaliarDecksRival, escolherDeckRival, registrarPacoteRival,
  aplicarTrocaRival, marcarReavaliacaoPendenteRival,
  rivalReavaliacaoPendente, deckDentroDoInventario, HISTERESE_RIVAL,
} from '../jogo/js/core/rival.js';
import { validateDeck } from '../jogo/js/core/decks.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const iniciais = read('../jogo/data/decks-iniciais.json');
const listas = read('../jogo/data/decks-competitivos.json').listas;
const mainJs = texto('../jogo/js/main.js');

const porNome = {};
for (const c of Object.values(cards)) (porNome[c.name] ||= []).push(c);
const carta = (nome) => porNome[nome][0];
function addInv(inv, id, q) {
  inv[id] = {
    normal: Math.min(4, (inv[id]?.normal || 0) + q),
    reverse: 0, foil: 0, favorito: false,
  };
}
function addLinha(inv, nomeEvolucao, copiasEvolucao = 3) {
  let c = carta(nomeEvolucao);
  addInv(inv, c.id, copiasEvolucao);
  while (c.evolveFrom) {
    c = carta(c.evolveFrom);
    addInv(inv, c.id, 4);
  }
}
function rivalDeFogoEnriquecido() {
  const rival = inicializarRival({
    nome: 'Rival', tipoJogador: 'grama', starterDecks: iniciais,
    cardsById: cards, efeitos,
  });
  for (const nome of ['Mega Venusaur ex', 'Decidueye ex', 'Leafeon ex',
    'Jolteon ex', 'Vikavolt', 'Luxray ex']) {
    addLinha(rival.inventario, nome);
  }
  addInv(rival.inventario, carta('Mega Heracross ex').id, 2);
  addInv(rival.inventario, carta('Mega Zeraora ex').id, 2);
  return rival;
}
function deckForte(tipo) {
  const pok = Object.values(cards)
    .filter((c) => c.category === 'Pokemon' && c.types?.includes(tipo));
  const dano = (c) => Math.max(0,
    ...(c.attacks || []).map((a) => parseInt(a.damage) || 0));
  const escolhidos = [];
  const nomes = new Set();
  const evolucoes = pok.filter((c) => c.stage !== 'Basic')
    .sort((a, b) => dano(b) - dano(a));
  for (const ev of evolucoes) {
    if (nomes.has(ev.name)) continue;
    const cadeia = [ev];
    let c = ev;
    let ok = true;
    while (c.evolveFrom) {
      const ant = porNome[c.evolveFrom]?.[0];
      if (!ant) { ok = false; break; }
      cadeia.unshift(ant);
      c = ant;
    }
    if (!ok) continue;
    for (const x of cadeia) {
      if (!nomes.has(x.name)) {
        nomes.add(x.name);
        escolhidos.push({ id: x.id, quantidade: x.stage === 'Basic' ? 4 : 3 });
      }
    }
    if (escolhidos.reduce((s, e) => s + e.quantidade, 0) >= 18) break;
  }
  for (const c of pok.filter((x) => x.stage === 'Basic' && / ex$/.test(x.name))
    .sort((a, b) => (b.hp || 0) - (a.hp || 0)).slice(0, 2)) {
    if (!nomes.has(c.name)) {
      nomes.add(c.name);
      escolhidos.push({ id: c.id, quantidade: 2 });
    }
  }
  const treinadores = iniciais.agua.cartas
    .filter((e) => cards[e.id]?.category === 'Trainer');
  const deck = [...escolhidos, ...treinadores];
  const energia = { Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003' }[tipo];
  deck.push({
    id: energia,
    quantidade: 60 - deck.reduce((s, e) => s + e.quantidade, 0),
  });
  return deck;
}
function conferirTresDecks(candidatos, inventario) {
  for (const tipo of ['favorito', 'modular', 'competitivo']) {
    const c = candidatos[tipo];
    if (!c) continue;
    assert.equal(c.total, 60, `${tipo}: 60 cartas`);
    const v = validateDeck(c.cartas,
      { cardsById: cards, colecao: inventario, exigirColecao: true });
    assert.equal(v.valido, true, `${tipo} válido: ${v.erros}`);
    const dentro = deckDentroDoInventario(c.cartas, inventario, cards);
    assert.equal(dentro.ok, true,
      `${tipo} fora do inventário: ${JSON.stringify(dentro.fora)}`);
  }
}

test('loja: Cartas avulsas no topo, Pacotes acima dos pacotes, sem moedas', () => {
  const esperado = {
    'pt-BR': ['Cartas avulsas', 'Pacotes'],
    en: ['Single cards', 'Packs'],
    es: ['Cartas sueltas', 'Sobres'],
    fr: ['Cartes à l’unité', 'Boosters'],
    de: ['Einzelkarten', 'Booster'],
    it: ['Carte singole', 'Bustine'],
  };
  for (const [lingua, [avulsas, pacotes]] of Object.entries(esperado)) {
    assert.equal(STRINGS[lingua].lojaAvulsasTitulo, avulsas, lingua);
    assert.equal(STRINGS[lingua].pacotesTitulo, pacotes, lingua);
    assert.equal(STRINGS[lingua].version, 'v0.17.2', lingua);
    assert.ok(STRINGS[lingua].rivalAtualizandoDeck.length > 3, lingua);
  }
  const tela = mainJs.slice(mainJs.indexOf('function telaPacotes()'),
    mainJs.indexOf('// ---------- Rival:'));
  const iAvulsas = tela.indexOf("<h2>${esc(tr('lojaAvulsasTitulo'))}</h2>");
  const iPacotes = tela.indexOf("<h2>${esc(tr('pacotesTitulo'))}</h2>");
  const iLista = tela.indexOf('<div class="loja-pacotes">');
  assert.ok(iAvulsas >= 0 && iPacotes > iAvulsas && iLista > iPacotes,
    'ordem: avulsas, título Pacotes, lista de pacotes');
  assert.ok(!tela.includes('<div class="painel"><h2>'),
    'nenhum título geral da página');
  assert.ok(!tela.includes("tr('coins')"),
    'sem linha de moedas na página (já ficam no topo)');
  assert.ok(texto('../jogo/index.html').includes('>v0.17.2<'));
});

test('pendência: ação marca sem reavaliar; reavaliar limpa', () => {
  let rival = rivalDeFogoEnriquecido();
  assert.equal(rival.reavaliacaoPendente, false, 'nasce reavaliado');
  // Contra Grama o Favorito se mantém (cenário v0.14.0).
  let r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: iniciais.grama.cartas,
    listasCompetitivas: listas, gatilho: 'aba-rival',
  });
  conferirTresDecks(r.candidatos, rival.inventario);
  assert.equal(r.escolhido.tipo, 'favorito');
  assert.equal(r.rival.reavaliacaoPendente, false);
  rival = r.rival;
  const deckAntes = rival.deck;
  // Guinsilva troca p/ Água forte: a ação só marca pendente, o deck
  // em uso continua o gravado (Favorito) até aba/batalha.
  rival = marcarReavaliacaoPendenteRival(rival, 'deck-ativo');
  assert.equal(rival.reavaliacaoPendente, true);
  assert.equal(rival.reavaliacaoGatilho, 'deck-ativo');
  assert.deepEqual(rival.deck, deckAntes, 'deck não muda na ação');
  assert.equal(rival.deckEscolhido.tipo, 'favorito');
  // Entrar na aba / Começar batalha reavalia: Modular assume.
  r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: deckForte('Water'),
    listasCompetitivas: listas, gatilho: 'batalha',
  });
  conferirTresDecks(r.candidatos, rival.inventario);
  assert.ok(['modular', 'competitivo'].includes(r.escolhido.tipo));
  assert.equal(r.rival.reavaliacaoPendente, false, 'limpa a pendência');
  assert.equal(r.rival.reavaliacaoGatilho, null);
});

test('pacote e troca adiando: inventário muda, deck não, fica pendente', () => {
  const rival = rivalDeFogoEnriquecido();
  const deckAntes = rival.deck;
  const rr = registrarPacoteRival(rival,
    { itens: [{ id: carta('Ultra Ball').id, variante: 'normal' }],
      colecao: 'me01' },
    { cardsById: cards, efeitos,
      contexto: { gatilho: 'pacote' }, adiarReavaliacao: true });
  assert.equal(rr.rival.reavaliacaoPendente, true);
  assert.equal(rr.rival.reavaliacaoGatilho, 'pacote');
  assert.deepEqual(rr.rival.deck, deckAntes, 'abrir pacote não remonta');
  assert.equal(rr.mudancasDeck, null);

  const comumRival = Object.values(cards).find(
    (c) => c.rarity === 'Common' && c.category === 'Pokemon');
  const comumJogador = Object.values(cards).find(
    (c) => c.rarity === 'Common' && c.category === 'Pokemon'
      && c.id !== comumRival.id);
  const troca = aplicarTrocaRival({
    rival: {
      ...rivalDeFogoEnriquecido(),
      excedentes: {
        [comumRival.id]: { normal: 1, reverse: 0, foil: 0, favorito: false },
      },
    },
    colecaoJogador: {
      [comumJogador.id]: { normal: 1, reverse: 0, foil: 0, favorito: false },
    },
    decksJogador: [],
    ofertaRival: { id: comumRival.id, variante: 'normal' },
    ofertaJogador: { id: comumJogador.id, variante: 'normal' },
    cardsById: cards, efeitos,
    contexto: { gatilho: 'troca' }, adiarReavaliacao: true,
  });
  assert.equal(troca.ok, true, JSON.stringify(troca.erros));
  assert.equal(troca.rival.reavaliacaoPendente, true);
  assert.equal(troca.rival.reavaliacaoGatilho, 'troca');
});

test('save antigo sem o campo nasce pendente; schema v5 aditivo', () => {
  assert.equal(SCHEMA_VERSION, 5);
  const antigo = normalizarRival({
    nome: 'Rival', tipo: 'fogo', inventario: {}, excedentes: {},
    deck: iniciais.fogo.cartas,
  }, { cardsById: cards });
  assert.equal(antigo.reavaliacaoPendente, true, 'nasce pendente');
  assert.equal(rivalReavaliacaoPendente(antigo), true);
  assert.equal(rivalReavaliacaoPendente({}), true, 'ausente = pendente');
  assert.equal(rivalReavaliacaoPendente(
    { reavaliacaoPendente: false }), false);
  const reavaliado = normalizarRival(
    { ...antigo, reavaliacaoPendente: false }, { cardsById: cards });
  assert.equal(reavaliado.reavaliacaoPendente, false,
    'false gravado continua false (não recalcula à toa)');
});

test('equivalência v0.14.0: lista inteira faz Competitivo assumir', () => {
  const lista = listas.find((l) => l.arquetipo === 'Hydrapple');
  const inventario = {};
  for (const e of lista.cartas) {
    if (!e.id.startsWith('mee-')) addInv(inventario, e.id, e.quantidade);
  }
  let rival = {
    nome: 'Rival', tipo: 'fogo', inventario, excedentes: {},
    deck: iniciais.fogo.cartas, deckAnterior: null,
    historicoPacotes: [], historicoTrocas: [], pacotesCredito: 0,
    estatisticas: {}, deckEscolhido: { tipo: 'favorito' },
    reavaliacaoPendente: true,
  };
  const r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: deckForte('Water'),
    listasCompetitivas: listas, gatilho: 'aba-rival',
  });
  conferirTresDecks(r.candidatos, inventario);
  assert.equal(r.candidatos.competitivo.arquetipo, 'Hydrapple');
  assert.equal(r.candidatos.competitivo.fidelidade, 1);
  assert.equal(r.escolhido.tipo, 'competitivo');
  assert.equal(r.rival.reavaliacaoPendente, false);
  // Empate/colado mantém o atual (histerese de sempre).
  const cand = (tipo, confronto) => ({
    tipo, confronto, total: 60, validacao: { valido: true },
  });
  const empate = escolherDeckRival({
    favorito: cand('favorito', 900),
    modular: cand('modular', 900 + HISTERESE_RIVAL),
    competitivo: null,
  }, 'favorito');
  assert.equal(empate.escolhido.tipo, 'favorito');
  assert.equal(empate.trocou, false);
});

test('fluxo no main.js: só aba do Rival e Começar batalha reavaliam', () => {
  // evoluirDeckRival só é chamado dentro do flush.
  assert.equal(mainJs.split('evoluirDeckRival(').length - 1, 1,
    'uma única chamada de reavaliação no main.js');
  const flush = mainJs.slice(
    mainJs.indexOf('function reavaliarRivalSePendente'),
    mainJs.indexOf('function deckAtualJogavel'));
  assert.ok(flush.includes('rivalReavaliacaoPendente'),
    'sem pendência não recalcula');
  assert.ok(flush.includes('evoluirDeckRival'));
  // Aba do Rival: indicador na parte do deck + reavalia ao entrar.
  const telaRival = mainJs.slice(mainJs.indexOf('function telaRival()'),
    mainJs.indexOf('function mostrarModalConfirmarVenda'));
  assert.ok(telaRival.includes('mostrarCarregandoDeck'));
  assert.ok(telaRival.includes("tr('rivalAtualizandoDeck')"));
  assert.ok(telaRival.includes('rival-spinner'));
  assert.ok(telaRival.includes("reavaliarRivalSePendente('aba-rival')"));
  assert.ok(telaRival.includes('setTimeout'));
  // Começar batalha contra o rival reavalia antes de montar a partida.
  const batalha = mainJs.slice(mainJs.indexOf("tipoBatalha === 'rival'"),
    mainJs.indexOf("tipoBatalha === 'rival'") + 700);
  assert.ok(batalha.indexOf("reavaliarRivalSePendente('batalha')") >= 0
    && batalha.indexOf("reavaliarRivalSePendente('batalha')")
      < batalha.indexOf('deckOponente = dados.carreira.rival.deck'),
  'reavalia antes de pegar o deck do rival');
});

test('performance: inventário grande + biblioteca completa', () => {
  // Cenário da medição: 726 ids distintos, 50 listas (antes da
  // v0.14.3 a reavaliação levava ~3,0 s nesta máquina; a ação
  // travava junto). Limites folgados p/ não oscilar.
  const rival = inicializarRival({
    nome: 'Rival', tipoJogador: 'grama', starterDecks: iniciais,
    cardsById: cards, efeitos,
  });
  const ids = Object.keys(cards).filter((id) => !id.startsWith('mee-')).sort();
  const passo = ids.length / 700;
  for (let i = 0; i < 700; i++) {
    addInv(rival.inventario, ids[Math.floor(i * passo)], 1 + (i % 4));
  }
  const hydra = listas.find((l) => l.arquetipo === 'Hydrapple');
  for (const e of hydra.cartas) {
    if (!e.id.startsWith('mee-')) addInv(rival.inventario, e.id, e.quantidade);
  }
  const deckJogador = listas.find((l) => l.arquetipo !== 'Hydrapple').cartas;
  const args = {
    cardsById: cards, efeitos, deckJogador,
    listasCompetitivas: listas, gatilho: 'aba-rival',
  };
  reavaliarDecksRival(rival, args); // aquece caches/JIT
  // Ação de marcar pendente: imediata.
  let t0 = performance.now();
  marcarReavaliacaoPendenteRival(rival, 'deck-ativo');
  assert.ok(performance.now() - t0 < 100, 'marcar pendente é imediato');
  // Reavaliação com mudança (carta nova no inventário).
  const mudado = { ...rival, inventario: { ...rival.inventario } };
  addInv(mudado.inventario, ids[123], 1);
  t0 = performance.now();
  const r = reavaliarDecksRival(mudado, args);
  const tempoMudanca = performance.now() - t0;
  assert.ok(tempoMudanca < 1500,
    `reavaliação com mudança: ${tempoMudanca.toFixed(0)} ms`);
  conferirTresDecks(r.candidatos, mudado.inventario);
  // Sem mudança: assinatura reutiliza os candidatos.
  t0 = performance.now();
  reavaliarDecksRival(mudado, args);
  assert.ok(performance.now() - t0 < 200, 'sem mudança não remonta');
  const c1 = montarTresDecksRival({
    inventario: mudado.inventario, tipo: mudado.tipo,
    cardsById: cards, efeitos, deckJogador,
    listasCompetitivas: listas,
  });
  const c2 = montarTresDecksRival({
    inventario: mudado.inventario, tipo: mudado.tipo,
    cardsById: cards, efeitos, deckJogador,
    listasCompetitivas: listas,
  });
  // Cache devolve clone (não a mesma referência): conteúdo igual.
  assert.deepEqual(c1, c2, 'mesma assinatura, mesmos candidatos');
});
