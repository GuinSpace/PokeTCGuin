// v0.15.9 — Rede Grande de Arrasto (me04-078) em seleção única com
// limites independentes por grupo, sem "quer usar este efeito?"
// antes da seleção (pedido literal do Guinsilva), + auditoria das
// cartas parecidas: grupos independentes (Drayton, Dawn, Colress,
// Hilda, Larry, Caixa Secreta), seleção única onde era uma carta
// por modal com sim/não entre elas (Max Rod, Dialga, Stoutland,
// Kingdra ex), alvo opcional com Pular nos anexos de Energia
// (Glass Trumpet etc.), tipos de escolha que não abriam modal
// (cartasDescarte/buscarDeck) e Treinador de recuperação do
// descarte sem alvo não jogável (apagado/IA/motor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, attack, isBasicPokemon, cardDef,
  selecaoValidaGruposIndependentes, treinadorSemAlvoDescarte,
  effectDef,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const mainJs = texto('../jogo/js/main.js');
const battleJs = texto('../jogo/js/core/battle.js');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

const REDE = 'me04-078';
const AGUA_POKE = 'sv07-148'; // Squirtle {W}
const AGUA_POKE2 = 'me05-013'; // Goldeen {W}
const GRAMA_POKE = 'me01-001'; // Bulbasaur {G}
const ENERGIA_AGUA = 'mee-003';
const ENERGIA_FOGO = 'mee-002';

function batalha({ humano = true } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: !humano, iaB: true,
  });
  for (const i of [0, 1]) {
    const idx = state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id));
    setupChooseActive(state, i, idx);
  }
  startBattle(state);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.jogadores[0].apoiadorUsado = false;
  state.eventosAnimacao = [];
  return state;
}
let seq = 0;
const instDe = (id, extra = {}) => ({
  uid: `t159-${id}-${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, ...extra,
});
const energia = (tipo, id) => ({ id, tipo });

// ---------- Rede Grande de Arrasto ----------

function comRede(descarte) {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.mao = [REDE];
  eu.descarte = [...descarte];
  eu.deck = [GRAMA_POKE, GRAMA_POKE, GRAMA_POKE];
  return state;
}

test('Rede: abre direto a seleção única (sem sim/não), grupos 3+3', () => {
  const state = comRede([AGUA_POKE, ENERGIA_AGUA, GRAMA_POKE,
    ENERGIA_FOGO, AGUA_POKE2]);
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, false);
  const esc = r.precisaEscolha;
  assert.equal(esc.tipo, 'buscarNoDeck', 'seleção, não simNao');
  assert.equal(esc.modoGrupos, 'independentes');
  assert.equal(esc.min, 1, 'pelo menos 1 carta no total');
  assert.equal(esc.max, 6);
  assert.equal(esc.grupos.length, 2);
  assert.equal(esc.grupos[0].max, 3);
  assert.equal(esc.grupos[0].rotuloChave, 'grupoPokemon');
  assert.equal(esc.grupos[1].max, 3);
  assert.equal(esc.grupos[1].rotuloChave, 'grupoEnergiaBasica');
  const cartas = esc.opcoes.map((o) => o.carta);
  assert.deepEqual(cartas, [AGUA_POKE, AGUA_POKE2, ENERGIA_AGUA],
    'só Pokémon {W} e Energia Básica {W}, Pokémon primeiro');
});

test('Rede: 3 Pokémon E 3 Energias ao mesmo tempo embaralham no deck', () => {
  const descarte = [AGUA_POKE, AGUA_POKE, AGUA_POKE, AGUA_POKE,
    ENERGIA_AGUA, ENERGIA_AGUA, ENERGIA_AGUA, ENERGIA_AGUA];
  const state = comRede(descarte);
  const eu = state.jogadores[0];
  const r1 = playTrainer(state, 0, 0, {});
  const indices = r1.precisaEscolha.opcoes.map((o) => o.indice);
  // Seleciona 3 de cada grupo (índices 0,1,2 e 4,5,6 do descarte).
  const sel = indices.filter((idx) => idx !== 3 && idx !== 7);
  assert.equal(sel.length, 6);
  const r2 = playTrainer(state, 0, 0, { fila: [sel] });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.deepEqual(eu.descarte, [AGUA_POKE, ENERGIA_AGUA, REDE]);
  assert.equal(eu.deck.length, 3 + 6);
  assert.equal(eu.deck.filter((id) => id === AGUA_POKE).length, 3);
  assert.equal(eu.deck.filter((id) => id === ENERGIA_AGUA).length, 3);
});

test('Rede: limite de um grupo não bloqueia o outro; 4 do mesmo não passa', () => {
  const grupos = [
    { max: 3, indices: [0, 1, 2, 3] },
    { max: 3, indices: [4, 5, 6, 7] },
  ];
  assert.equal(selecaoValidaGruposIndependentes(grupos,
    [0, 1, 2, 4, 5, 6]), true, '3+3 válido');
  assert.equal(selecaoValidaGruposIndependentes(grupos,
    [0, 1, 2, 3]), false, '4 Pokémon não');
  assert.equal(selecaoValidaGruposIndependentes(grupos,
    [0, 1, 2, 7]), true, 'grupo cheio não bloqueia o outro');
  // Motor saneia seleção fora da regra (nunca 4 do mesmo grupo).
  const state = comRede([AGUA_POKE, AGUA_POKE, AGUA_POKE, AGUA_POKE,
    ENERGIA_AGUA]);
  const eu = state.jogadores[0];
  const r = playTrainer(state, 0, 0, { fila: [[0, 1, 2, 3, 4]] });
  assert.equal(r.ok, true);
  assert.equal(eu.deck.filter((id) => id === AGUA_POKE).length, 3);
  assert.equal(eu.deck.filter((id) => id === ENERGIA_AGUA).length, 1);
});

test('Rede: confirmar com zero não confirma (carta fica na mão)', () => {
  const state = comRede([AGUA_POKE]);
  const eu = state.jogadores[0];
  const r = playTrainer(state, 0, 0, { fila: [[]] });
  assert.equal(r.ok, false);
  assert.deepEqual(eu.mao, [REDE]);
  assert.deepEqual(eu.descarte, [AGUA_POKE]);
});

test('Rede: só Pokémon ou só Energia no descarte também joga', () => {
  for (const descarte of [[AGUA_POKE], [ENERGIA_AGUA, ENERGIA_AGUA]]) {
    const state = comRede(descarte);
    const eu = state.jogadores[0];
    const r1 = playTrainer(state, 0, 0, {});
    assert.equal(r1.precisaEscolha.tipo, 'buscarNoDeck');
    const sel = r1.precisaEscolha.opcoes.map((o) => o.indice);
    assert.equal(playTrainer(state, 0, 0, { fila: [sel] }).ok, true);
    assert.equal(eu.deck.length, 3 + descarte.length);
  }
});

test('Rede: sem Pokémon {W} nem Energia Básica {W} não é jogável', () => {
  for (const descarte of [[], [GRAMA_POKE, ENERGIA_FOGO]]) {
    const state = comRede(descarte);
    const eu = state.jogadores[0];
    assert.equal(treinadorSemAlvoDescarte(state, 0,
      effectDef(state, REDE)), true);
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, false);
    assert.equal(r.precisaEscolha, undefined, 'nem abre seleção');
    assert.deepEqual(eu.mao, [REDE], 'carta não é desperdiçada');
  }
  // Interface apaga na mão pela mesma regra.
  assert.match(mainJs, /treinadorSemAlvoDescarte\(state, 0/);
});

test('Rede: IA escolhe dos dois grupos, pelo menos 1, sem travar', () => {
  const state = batalha({ humano: false });
  const ia = state.jogadores[0];
  ia.mao = [REDE];
  ia.descarte = [AGUA_POKE, AGUA_POKE, AGUA_POKE, AGUA_POKE,
    ENERGIA_AGUA, ENERGIA_AGUA, ENERGIA_AGUA, ENERGIA_AGUA];
  ia.deck = [GRAMA_POKE, GRAMA_POKE];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ia.deck.filter((id) => id === AGUA_POKE).length, 3);
  assert.equal(ia.deck.filter((id) => id === ENERGIA_AGUA).length, 3);
  assert.deepEqual(ia.descarte, [AGUA_POKE, ENERGIA_AGUA, REDE]);
});

test('Rede: IA não joga sem alvo (nem pelo aiNextAction)', () => {
  const state = batalha({ humano: false });
  const ia = state.jogadores[0];
  ia.mao = [REDE];
  ia.descarte = [GRAMA_POKE, ENERGIA_FOGO];
  // Direto no motor e pela decisão da IA: a carta fica na mão.
  assert.equal(playTrainer(state, 0, 0, {}).ok, false);
  for (let k = 0; k < 6 && state.jogadorAtual === 0; k++) {
    aiNextAction(state, 0, 'dificil');
  }
  assert.ok(ia.mao.includes(REDE), 'IA não desperdiçou a Rede');
});

// ---------- Auditoria: grupos independentes ----------

test('Drayton: 1 Pokémon + 1 Treinador numa seleção só', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.mao = ['sv08-174'];
  eu.deck = [AGUA_POKE, REDE, ENERGIA_AGUA, GRAMA_POKE,
    ENERGIA_FOGO, AGUA_POKE2, 'me03-108', GRAMA_POKE];
  const r1 = playTrainer(state, 0, 0, {});
  const esc = r1.precisaEscolha;
  assert.equal(esc.tipo, 'olharTopo');
  assert.equal(esc.modoGrupos, 'independentes');
  assert.equal(esc.min, 0, '"você pode": zero expressa a recusa');
  assert.deepEqual(esc.grupos.map((g) => g.max), [1, 1]);
  const r2 = playTrainer(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r2.ok, true);
  assert.deepEqual([...eu.mao].sort(), [AGUA_POKE, REDE].sort());
  // 2 Pokémon não passa: motor saneia p/ 1.
  const state2 = batalha();
  const eu2 = state2.jogadores[0];
  eu2.mao = ['sv08-174'];
  eu2.deck = [AGUA_POKE, GRAMA_POKE, ENERGIA_AGUA, ENERGIA_FOGO,
    ENERGIA_AGUA, ENERGIA_FOGO, ENERGIA_AGUA, GRAMA_POKE];
  assert.equal(playTrainer(state2, 0, 0, { fila: [[0, 1]] }).ok, true);
  assert.equal(eu2.mao.length, 1);
});

test('Dawn/Colress/Hilda/Larry: buscas consecutivas numa seleção só', () => {
  const casos = [
    // Dawn: Básico + Estágio 1 + Estágio 2
    ['me02-087', ['me01-001', 'me01-002', 'me01-003', ENERGIA_AGUA],
      [1, 1, 1]],
    // Colress: Estádio + Energia
    ['sv06.5-057', null, [1, 1]],
    // Hilda: Evolução + Energia
    ['sv10.5w-084', ['me01-002', ENERGIA_AGUA, GRAMA_POKE], [1, 1]],
    // Larry: Pokémon + Apoiador + Energia Básica
    ['sv08.5-115', [GRAMA_POKE, 'sv08-174', ENERGIA_AGUA], [1, 1, 1]],
  ];
  for (const [carta, deck, maximos] of casos) {
    const state = batalha();
    const eu = state.jogadores[0];
    eu.mao = [carta];
    if (deck) eu.deck = [...deck, ...eu.deck];
    else {
      // Colress: acha um Estádio real do catálogo p/ o deck.
      const estadio = Object.values(cards).find((c) =>
        c.trainerType === 'Stadium')?.id;
      eu.deck = [estadio, ENERGIA_AGUA, ...eu.deck];
    }
    const r1 = playTrainer(state, 0, 0, {});
    const esc = r1.precisaEscolha;
    assert.ok(esc, `${carta} abre escolha`);
    assert.equal(esc.modoGrupos, 'independentes', carta);
    assert.deepEqual(esc.grupos.map((g) => g.max), maximos, carta);
    const sel = esc.grupos.map((g) => g.indices[0])
      .filter((idx) => idx !== undefined);
    const r2 = playTrainer(state, 0, 0, { fila: [sel] });
    assert.equal(r2.ok, true, `${carta}: ${JSON.stringify(r2)}`);
    assert.equal(eu.mao.length, sel.length, carta);
  }
});

test('Caixa Secreta: Item+Ferramenta+Apoiador+Estádio numa seleção', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  const porTipo = (tipo) => Object.values(cards)
    .find((c) => c.trainerType === tipo)?.id;
  eu.deck = [porTipo('Item'), porTipo('Tool'), porTipo('Supporter'),
    porTipo('Stadium'), ...eu.deck];
  eu.mao = ['sv06-163', GRAMA_POKE, GRAMA_POKE, GRAMA_POKE];
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.precisaEscolha.tipo, 'cartasMao', 'custo primeiro');
  const r2 = playTrainer(state, 0, 0, { fila: [[0, 1, 2]] });
  const esc = r2.precisaEscolha;
  assert.equal(esc.tipo, 'buscarNoDeck');
  assert.equal(esc.modoGrupos, 'independentes');
  assert.deepEqual(esc.grupos.map((g) => g.rotuloChave),
    ['grupoItem', 'grupoFerramenta', 'grupoApoiador', 'grupoEstadio']);
  const sel = esc.grupos.map((g) => g.indices[0]);
  const r3 = playTrainer(state, 0, 0, { fila: [[0, 1, 2], sel] });
  assert.equal(r3.ok, true, JSON.stringify(r3));
  assert.equal(eu.mao.length, 4);
});

// ---------- Auditoria: seleção única sem sim/não entre cartas ----------

test('Max Rod: até 5 numa seleção só, mínimo 1, sem alvo não joga', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.mao = ['sv08.5-116'];
  eu.descarte = [AGUA_POKE, ENERGIA_AGUA, GRAMA_POKE, REDE];
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.precisaEscolha.tipo, 'buscarNoDeck');
  assert.equal(r1.precisaEscolha.max, 3, 'só Pokémon/Energia Básica');
  assert.equal(r1.precisaEscolha.min, 1);
  const r2 = playTrainer(state, 0, 0, { fila: [[0, 1, 2]] });
  assert.equal(r2.ok, true);
  assert.equal(eu.mao.length, 3);
  const semAlvo = batalha();
  semAlvo.jogadores[0].mao = ['sv08.5-116'];
  semAlvo.jogadores[0].descarte = [REDE];
  assert.equal(playTrainer(semAlvo, 0, 0, {}).ok, false);
  assert.deepEqual(semAlvo.jogadores[0].mao, ['sv08.5-116']);
});

test('Night Stretcher/Energy Recycler sem alvo: não jogável', () => {
  for (const carta of ['me01-173', 'me03-108', 'me03-115',
    'me04-108', 'me03-085', 'sv06-155', 'sv08-183']) {
    const state = batalha();
    const eu = state.jogadores[0];
    eu.mao = [carta];
    eu.descarte = [];
    assert.equal(playTrainer(state, 0, 0, {}).ok, false, carta);
    assert.deepEqual(eu.mao, [carta], carta);
  }
});

test('Dialga/Stoutland/Kingdra: ataque em seleção única, zero válido', () => {
  // Dialga Reversed Clock: até 3 do descarte p/ o deck.
  let state = batalha();
  let eu = state.jogadores[0];
  eu.ativo = instDe('30th-103', {
    energias: [energia('Metal', 'mee-008'), energia('Metal', 'mee-008')],
  });
  eu.descarte = [AGUA_POKE, ENERGIA_AGUA, GRAMA_POKE, ENERGIA_FOGO];
  let r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  assert.equal(r.precisaEscolha.max, 3);
  assert.equal(r.precisaEscolha.min, 0);
  r = attack(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(eu.descarte.length, 2);

  // Kingdra ex King's Order: até 3 {W} do descarte p/ o Banco.
  state = batalha();
  eu = state.jogadores[0];
  eu.ativo = instDe('sv06.5-012', {
    energias: [energia('Water', ENERGIA_AGUA)],
  });
  eu.banco = [];
  eu.descarte = [AGUA_POKE, AGUA_POKE2, GRAMA_POKE];
  r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
  assert.equal(r.precisaEscolha.max, 2, 'só {W}');
  r = attack(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(eu.banco.length, 2);
});

// ---------- Auditoria: alvo opcional com Pular ----------

test('Glass Trumpet: 2º anexo é alvo opcional (Pular), sem sim/não', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  const c1 = instDe('sv07-114'); const c2 = instDe('sv07-114');
  eu.banco = [c1, c2, instDe('sv07-128')]; // + Tera em jogo
  eu.descarte = ['mee-001', 'mee-002'];
  eu.mao = ['sv07-135'];
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.precisaEscolha.tipo, 'alvoPokemon');
  assert.ok(!r1.precisaEscolha.opcional, '1º anexo obrigatório');
  // 1.7: entre alvo e alvo, escolhe qual Energia Básica anexar.
  const rE = playTrainer(state, 0, 0, { fila: [[c1.uid]] });
  assert.equal(rE.precisaEscolha.tipo, 'descartarEnergiaSi');
  const r2 = playTrainer(state, 0, 0, { fila: [[c1.uid], [0]] });
  assert.equal(r2.precisaEscolha.tipo, 'alvoPokemon');
  assert.equal(r2.precisaEscolha.opcional, true, '2º com Pular');
  const r3 = playTrainer(state, 0, 0,
    { fila: [[c1.uid], [0], ['pular']] });
  assert.equal(r3.ok, true, JSON.stringify(r3));
  assert.equal(c1.energias.length, 1);
  assert.equal(c2.energias.length, 0, 'pulou o 2º');
});

// ---------- Interface/textos/versão ----------

test('interface: contadores por grupo, Pular, tipos de modal', () => {
  assert.match(mainJs, /contadorEscolhaTexto/);
  assert.match(mainJs, /contadoresGrupos/);
  assert.match(mainJs, /modoGrupos === 'independentes'/);
  assert.match(mainJs, /data-escolha-valor="pular"/);
  assert.match(mainJs, /'cartasDescarte', 'buscarDeck'/);
  // Leitura sobre o pop-up e Ver a mesa preservando seleções:
  // mesmo modal de sempre (busca-ler/ver-mesa/minimizada).
  assert.match(mainJs, /data-busca-ler/);
  assert.match(mainJs, /id="ver-mesa"/);
  assert.match(mainJs, /escolha\.minimizada/);
  // Sem parágrafo novo no pop-up central.
  assert.doesNotMatch(battleJs,
    /embaralharDescarteEscolha[\s\S]{0,400}'simNao'/);
});

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.2', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
    for (const chave of ['escolhaGruposTitulo',
      'escolhaEmbaralharDescarte', 'contadorGrupo', 'grupoPokemon',
      'grupoEnergiaBasica']) {
      assert.ok(STRINGS[l][chave], `${l}:${chave}`);
    }
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.2<'));
  assert.ok(texto('../jogo/sw.js')
    .includes("const CACHE = 'poketcguin-v0.17.2';"));
  const coroa = readFileSync(
    new URL('../jogo/img/moeda-coroa.png', import.meta.url));
  assert.equal(createHash('md5').update(coroa).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});
