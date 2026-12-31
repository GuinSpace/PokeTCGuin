// v0.14.0 — rival com três decks (Favorito/Modular/Competitivo):
// reavaliação no confronto com o deck ativo, histerese, regra dura
// do inventário, molde competitivo com substitutos e gatilhos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  inicializarRival, normalizarRival, montarTresDecksRival,
  reavaliarDecksRival, escolherDeckRival, registrarPacoteRival,
  aplicarTrocaRival, resumoProgressoRival, perfilConfrontoDeck,
  avaliarConfrontoRival, deckDentroDoInventario, HISTERESE_RIVAL,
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
// Linha evolutiva completa no inventário (básico -> ... -> evolução).
function addLinha(inv, nomeEvolucao, copiasEvolucao = 3) {
  let c = carta(nomeEvolucao);
  addInv(inv, c.id, copiasEvolucao);
  while (c.evolveFrom) {
    c = carta(c.evolveFrom);
    addInv(inv, c.id, 4);
  }
}

// Rival de Fogo que foi abrindo pacotes: deck inicial de Fogo +
// linhas fortes de Grama/Elétrico e ex/Mega desses tipos.
function rivalDeFogoEnriquecido() {
  const rival = inicializarRival({
    nome: 'Rival', tipoJogador: 'grama', starterDecks: iniciais,
    cardsById: cards, efeitos,
  });
  assert.equal(rival.tipo, 'fogo');
  for (const nome of ['Mega Venusaur ex', 'Decidueye ex', 'Leafeon ex',
    'Jolteon ex', 'Vikavolt', 'Luxray ex']) {
    addLinha(rival.inventario, nome);
  }
  addInv(rival.inventario, carta('Mega Heracross ex').id, 2);
  addInv(rival.inventario, carta('Mega Zeraora ex').id, 2);
  return rival;
}

// Deck forte de um tipo montado do catálogo (linhas/ex + Treinadores
// do inicial de Água + Energia do tipo): o deck ativo do Guinsilva
// depois da migração.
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
  assert.equal(deck.reduce((s, e) => s + e.quantidade, 0), 60);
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
    // Regra dura: nada fora do inventário dele (+ Energia Básica).
    const dentro = deckDentroDoInventario(c.cartas, inventario, cards);
    assert.equal(dentro.ok, true,
      `${tipo} fora do inventário: ${JSON.stringify(dentro.fora)}`);
  }
}

test('simulação de progressão: Favorito se mantém, Modular assume contra Água forte', () => {
  let rival = rivalDeFogoEnriquecido();
  // Guinsilva de Grama (deck inicial): o Favorito de Fogo já bate na
  // Fraqueza; Modular empata/colado e a histerese mantém o Favorito.
  let r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: iniciais.grama.cartas,
    listasCompetitivas: listas, gatilho: 'deck-ativo',
  });
  conferirTresDecks(r.candidatos, rival.inventario);
  assert.equal(r.escolhido.tipo, 'favorito');
  assert.equal(r.trocou, false);
  assert.ok(r.candidatos.favorito.avaliacao.vantagem > 50,
    'Favorito de Fogo tem vantagem de Fraqueza contra Grama');
  // Modular não passa o Favorito além da histerese contra Grama
  // (por isso o Favorito se mantém; a distância exata mudou com
  // o bônus de linha completa do d1).
  assert.ok(r.candidatos.modular.confronto
    - r.candidatos.favorito.confronto <= HISTERESE_RIVAL,
  'Modular não assume contra Grama');
  // d5: molde que ele mal tem nem concorre (null) ou perde sozinho.
  assert.ok(!r.candidatos.competitivo ||
    r.candidatos.competitivo.confronto
      < r.candidatos.favorito.confronto,
  'molde competitivo que ele mal tem perde sozinho');
  rival = r.rival;
  assert.equal(rival.deckEscolhido.tipo, 'favorito');

  // Guinsilva migra p/ deck de Água forte: o Favorito de Fogo passa
  // a ser fraco p/ o tipo dele e o Modular (Elétrico/Grama do
  // inventário) assume com folga.
  const deckAgua = deckForte('Water');
  r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: deckAgua,
    listasCompetitivas: listas, gatilho: 'deck-ativo',
  });
  conferirTresDecks(r.candidatos, rival.inventario);
  assert.ok(['modular', 'competitivo'].includes(r.escolhido.tipo),
    `modular/competitivo assume, veio ${r.escolhido.tipo}`);
  assert.equal(r.trocou, true);
  assert.ok(r.candidatos.modular.confronto
    > r.candidatos.favorito.confronto + HISTERESE_RIVAL);
  assert.ok(r.candidatos.favorito.avaliacao.desvantagem > 25,
    'Favorito de Fogo é fraco p/ Água');
  assert.ok(r.candidatos.modular.avaliacao.coberturaFraqueza > 0.8,
    'Modular bate na Fraqueza das principais de Água');
  assert.equal(r.rival.deckEscolhido.tipo, r.escolhido.tipo);
  assert.deepEqual(r.rival.deck, r.escolhido.cartas);
  // Mudanças recentes continuam registradas p/ a tela do Rival.
  assert.ok(r.rival.deckAnterior?.length);
  const resumo = resumoProgressoRival(r.rival,
    { cardsById: cards, efeitos });
  assert.equal(resumo.deckEscolhido.tipo, r.escolhido.tipo);
  assert.ok(resumo.mudancasDeck.entraram.length
    + resumo.mudancasDeck.sairam.length > 0);
});

test('Modular: Energia coerente e linhas evolutivas completas', () => {
  const rival = rivalDeFogoEnriquecido();
  const candidatos = montarTresDecksRival({
    inventario: rival.inventario, tipo: rival.tipo, cardsById: cards,
    efeitos, deckJogador: deckForte('Water'), listasCompetitivas: listas,
  });
  const modular = candidatos.modular;
  assert.ok(modular.tiposEnergia.every(
    (t) => ['Grass', 'Lightning'].includes(t)),
  `tipos de Energia do Modular: ${modular.tiposEnergia}`);
  const energiaDoTipo = { Grass: 'mee-001', Lightning: 'mee-004' };
  for (const e of modular.cartas) {
    if (e.id.startsWith('mee-')) {
      assert.ok(Object.values(energiaDoTipo).includes(e.id),
        `Energia Básica coerente: ${e.id}`);
    }
  }
  // Evolução nunca acima do estágio anterior no deck.
  const porNomeDeck = new Map(modular.cartas.map(
    (e) => [cards[e.id]?.name, e.quantidade]));
  for (const e of modular.cartas) {
    const c = cards[e.id];
    if (c?.evolveFrom) {
      assert.ok((porNomeDeck.get(c.evolveFrom) || 0) >= e.quantidade,
        `${c.name} x${e.quantidade} sem linha completa`);
    }
  }
});

test('histerese: empate/colado mantém o atual, só troca com folga', () => {
  const cand = (tipo, confronto) => ({
    tipo, confronto, total: 60, validacao: { valido: true },
  });
  // Empate exato: mantém.
  let r = escolherDeckRival({
    favorito: cand('favorito', 900), modular: cand('modular', 900),
    competitivo: null,
  }, 'favorito');
  assert.equal(r.escolhido.tipo, 'favorito');
  assert.equal(r.trocou, false);
  // Colado (dentro da histerese): mantém.
  r = escolherDeckRival({
    favorito: cand('favorito', 900),
    modular: cand('modular', 900 + HISTERESE_RIVAL),
    competitivo: null,
  }, 'favorito');
  assert.equal(r.escolhido.tipo, 'favorito');
  assert.equal(r.motivo, 'histerese');
  // Passou da histerese: troca.
  r = escolherDeckRival({
    favorito: cand('favorito', 900),
    modular: cand('modular', 901 + HISTERESE_RIVAL),
    competitivo: null,
  }, 'favorito');
  assert.equal(r.escolhido.tipo, 'modular');
  assert.equal(r.trocou, true);
  // Atual indisponível/inválido: vai o melhor válido.
  r = escolherDeckRival({
    favorito: cand('favorito', 900), modular: cand('modular', 800),
    competitivo: null,
  }, 'competitivo');
  assert.equal(r.escolhido.tipo, 'favorito');
});

test('Competitivo com a lista inteira: segue o molde e assume', () => {
  const lista = listas.find((l) => l.arquetipo === 'Hydrapple');
  const inventario = {};
  for (const e of lista.cartas) {
    if (!e.id.startsWith('mee-')) addInv(inventario, e.id, e.quantidade);
  }
  const rival = {
    nome: 'Rival', tipo: 'fogo', inventario, excedentes: {},
    deck: iniciais.fogo.cartas, deckAnterior: null,
    historicoPacotes: [], historicoTrocas: [], pacotesCredito: 0,
    estatisticas: {}, deckEscolhido: { tipo: 'favorito' },
  };
  const r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador: deckForte('Water'),
    listasCompetitivas: listas, gatilho: 'pacote',
  });
  conferirTresDecks(r.candidatos, inventario);
  assert.equal(r.candidatos.competitivo.arquetipo, 'Hydrapple');
  assert.equal(r.candidatos.competitivo.fidelidade, 1);
  assert.equal(r.candidatos.competitivo.posse.percentual, 100);
  assert.equal(r.escolhido.tipo, 'competitivo');
  assert.equal(r.rival.deckEscolhido.arquetipo, 'Hydrapple');
});

test('Competitivo completa falta com parecido em função, só do inventário', () => {
  const lista = listas.find((l) => l.arquetipo === 'Hydrapple');
  const inventario = {};
  for (const e of lista.cartas) {
    if (!e.id.startsWith('mee-')) addInv(inventario, e.id, e.quantidade);
  }
  // Tira um Treinador inteiro do molde do inventário dele e dá
  // outros Treinadores p/ substituir.
  const treinadorDoMolde = lista.cartas.find(
    (e) => cards[e.id]?.category === 'Trainer' && e.quantidade >= 3);
  delete inventario[treinadorDoMolde.id];
  for (const nome of ["Boss's Orders", 'Ultra Ball', 'Switch']) {
    if (porNome[nome]) addInv(inventario, carta(nome).id, 4);
  }
  const candidatos = montarTresDecksRival({
    inventario, tipo: 'fogo', cardsById: cards, efeitos,
    deckJogador: deckForte('Water'), listasCompetitivas: [lista],
  });
  conferirTresDecks(candidatos, inventario);
  const comp = candidatos.competitivo;
  assert.ok(comp.fidelidade < 1 && comp.fidelidade > 0.7,
    `fidelidade ${comp.fidelidade}`);
  assert.ok(comp.substituicoes.length > 0, 'houve substituto');
  assert.ok(!comp.cartas.some((e) => e.id === treinadorDoMolde.id),
    'carta que ele não tem não entra');
});

test('lista baixada depois entra nos moldes na próxima reavaliação', () => {
  const lista = listas.find((l) => l.arquetipo === 'Hydrapple');
  const inventario = {};
  for (const e of lista.cartas) {
    if (!e.id.startsWith('mee-')) addInv(inventario, e.id, e.quantidade);
  }
  const rival = {
    nome: 'Rival', tipo: 'fogo', inventario, excedentes: {},
    deck: iniciais.fogo.cartas, deckAnterior: null,
    historicoPacotes: [], historicoTrocas: [], pacotesCredito: 0,
    estatisticas: {}, deckEscolhido: { tipo: 'favorito' },
  };
  const deckJogador = deckForte('Water');
  // Sem biblioteca: Competitivo não concorre.
  const semBiblioteca = montarTresDecksRival({
    inventario, tipo: 'fogo', cardsById: cards, efeitos,
    deckJogador, listasCompetitivas: [],
  });
  assert.equal(semBiblioteca.competitivo, null);
  // Baixou uma lista nova (arquétipo que não estava na biblioteca):
  // entra automaticamente como molde, sem nenhum cadastro extra.
  const baixada = {
    ...lista, id: 'baixada-teste', arquetipo: 'Baixado Teste',
    jogador: 'Alguém', colocacao: 1,
  };
  const r = reavaliarDecksRival(rival, {
    cardsById: cards, efeitos, deckJogador,
    listasCompetitivas: [baixada], gatilho: 'listas-baixadas',
  });
  assert.equal(r.candidatos.competitivo.arquetipo, 'Baixado Teste');
  assert.equal(r.candidatos.competitivo.fidelidade, 1);
  assert.equal(r.escolhido.tipo, 'competitivo');
  assert.equal(r.rival.deckEscolhido.arquetipo, 'Baixado Teste');
  assert.equal(r.rival.deckEscolhido.gatilho, 'listas-baixadas');
  // Biblioteca vazia depois não derruba o Competitivo em uso.
  const r2 = reavaliarDecksRival(r.rival, {
    cardsById: cards, efeitos, deckJogador,
    listasCompetitivas: [], gatilho: 'pacote',
  });
  assert.equal(r2.rival.deckEscolhido.tipo, 'competitivo');
  assert.equal(r2.motivo, 'competitivo-sem-biblioteca');
});

test('gatilhos do núcleo: pacote e troca reavaliam com contexto', () => {
  const rival = rivalDeFogoEnriquecido();
  const contexto = {
    deckJogador: deckForte('Water'), listasCompetitivas: listas,
    gatilho: 'pacote',
  };
  const rr = registrarPacoteRival(rival,
    { itens: [{ id: carta('Ultra Ball').id, variante: 'normal' }],
      colecao: 'me01' },
    { cardsById: cards, efeitos, contexto });
  assert.equal(rr.rival.deckEscolhido.gatilho, 'pacote');
  assert.equal(rr.rival.deck.reduce((s, e) => s + e.quantidade, 0), 60);
  assert.ok(['modular', 'competitivo']
    .includes(rr.rival.deckEscolhido.tipo));

  // Troca: excedente comum dele por carta comum do jogador.
  const comumRival = Object.values(cards).find(
    (c) => c.rarity === 'Common' && c.category === 'Pokemon');
  const comumJogador = Object.values(cards).find(
    (c) => c.rarity === 'Common' && c.category === 'Pokemon'
      && c.id !== comumRival.id);
  const rival2 = {
    ...rivalDeFogoEnriquecido(),
    excedentes: {
      [comumRival.id]: { normal: 1, reverse: 0, foil: 0, favorito: false },
    },
  };
  const troca = aplicarTrocaRival({
    rival: rival2,
    colecaoJogador: {
      [comumJogador.id]: { normal: 1, reverse: 0, foil: 0, favorito: false },
    },
    decksJogador: [],
    ofertaRival: { id: comumRival.id, variante: 'normal' },
    ofertaJogador: { id: comumJogador.id, variante: 'normal' },
    cardsById: cards, efeitos,
    contexto: { ...contexto, gatilho: 'troca' },
  });
  assert.equal(troca.ok, true, JSON.stringify(troca.erros));
  assert.equal(troca.rival.deckEscolhido.gatilho, 'troca');
  assert.equal(troca.rival.deck.reduce((s, e) => s + e.quantidade, 0), 60);
});

test('gatilhos ligados no main.js, sem aviso e rótulo só na aba do Rival', () => {
  // v0.14.3 (desenho do Guinsilva): ação só marca pendente; a
  // reavaliação acontece na aba do Rival e no Começar batalha.
  for (const gatilho of ['pacote', 'avulsa', 'deck-ativo',
    'editar-deck-ativo', 'troca', 'listas-baixadas', 'batalha',
    'aba-rival']) {
    assert.ok(mainJs.includes(`'${gatilho}'`), `gatilho ${gatilho}`);
  }
  assert.ok(mainJs.includes("contexto: contextoRival('pacote')"));
  assert.ok(mainJs.includes("contexto: contextoRival('troca')"));
  assert.ok(mainJs.includes("marcarRivalPendente('avulsa')"));
  assert.ok(mainJs.includes("marcarRivalPendente('listas-baixadas')"));
  assert.ok(mainJs.includes("marcarRivalPendente('editar-deck-ativo')"));
  assert.ok(mainJs.includes("marcarRivalPendente('deck-ativo')"));
  assert.equal(mainJs.split('adiarReavaliacao: true').length - 1, 2,
    'pacote e troca adiam a reavaliação');
  assert.ok(mainJs.includes("reavaliarRivalSePendente('aba-rival')"));
  assert.ok(mainJs.includes("reavaliarRivalSePendente('batalha')"));
  // Nenhum aviso/toast de troca: os helpers não mexem em aviso.
  const helper = mainJs.slice(mainJs.indexOf('function marcarRivalPendente'),
    mainJs.indexOf('function deckAtualJogavel'));
  assert.ok(!/aviso|toast|alert/.test(helper), 'sem aviso de troca');
  // Marcar pendente não reavalia: evoluir só dentro do flush.
  const marcar = mainJs.slice(mainJs.indexOf('function marcarRivalPendente'),
    mainJs.indexOf('function reavaliarRivalSePendente'));
  assert.ok(!marcar.includes('evoluirDeckRival'),
    'marcar pendente não remonta deck');
  // v0.16.3: tópico "Deck em uso" removido da página do Rival,
  // sem substituto; o deck atual continua visível.
  assert.ok(!mainJs.includes('rivalDeckEmUso'));
  const telaRival = mainJs.slice(mainJs.indexOf('function telaRival()'),
    mainJs.indexOf('function mostrarModalConfirmarVenda'));
  assert.ok(telaRival.includes("tr('rivalDeckAtual')"));
});

test('perfil de confronto: ex/Mega e atacante pesam mais que apoio', () => {
  const perfil = perfilConfrontoDeck(deckForte('Water'),
    { cardsById: cards });
  assert.ok(perfil.fraquezaPorTipo.Grass > 0.5
    || perfil.fraquezaPorTipo.Lightning > 0.5);
  const pesos = perfil.principais.map((p) => p.peso);
  assert.ok(Math.max(...pesos) > Math.min(...pesos) * 2);
  // Mesmo deck de Fogo: vantagem contra Grama, desvantagem contra Água.
  const deckFogo = iniciais.fogo.cartas;
  const vsGrama = avaliarConfrontoRival(deckFogo, {
    deckJogador: iniciais.grama.cartas, cardsById: cards, efeitos,
  });
  const vsAgua = avaliarConfrontoRival(deckFogo, {
    deckJogador: deckForte('Water'), cardsById: cards, efeitos,
  });
  assert.ok(vsGrama.vantagem > vsAgua.vantagem);
  assert.ok(vsAgua.desvantagem > vsGrama.desvantagem);
  assert.ok(vsGrama.confronto > vsAgua.confronto);
});

test('save compatível: schema v5, campo aditivo nasce Favorito', () => {
  assert.equal(SCHEMA_VERSION, 5);
  const antigo = normalizarRival({
    nome: 'Rival', tipo: 'fogo', inventario: {}, excedentes: {},
    deck: iniciais.fogo.cartas,
  }, { cardsById: cards });
  assert.equal(antigo.deckEscolhido.tipo, 'favorito');
  assert.equal(antigo.deckEscolhido.arquetipo, null);
});

test('sem textos do deck em uso nas 6 línguas e versão v0.16.3', () => {
  for (const lingua of Object.keys(STRINGS)) {
    assert.equal(STRINGS[lingua].version, 'v0.17.3', lingua);
    assert.equal(STRINGS[lingua].rivalDeckEmUso, undefined, lingua);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.3<'));
});
