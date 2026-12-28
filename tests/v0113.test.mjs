// v0.11.3 — Magneton/IA, bloqueio de ataque nomeado, Energia auto,
// deck inválido, teste com deck menor e tipos dinâmicos (item 10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, useAbility, attack, attackBlockReason,
  beneficioAnexarEnergiaDescarte, autoNocauteValeAPena, premiosTomadosDe,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';
import {
  validateDeck, deckJogavelCarreira, cartasFaltantesDeck,
} from '../jogo/js/core/decks.js';
import {
  alternarEnergiaAuto, aplicarAutoEnergias, mudarQuantidadeDeck,
  normalizarAutoDeck, limparDeckEditor, deckImportadoEditor,
  premiosPorTamanhoDeck, podeTestarDeck, recortarDeckParaTamanho,
  podeAdicionarAoDeck, deckEditorSujo, totalCartasDeck,
} from '../jogo/js/core/deckbuilder.js';
import { tiposPresentes } from '../jogo/js/core/format.js';
import {
  gerarDeckEspecialista, tiposOponenteDisponiveis, TIPOS_OPONENTE,
} from '../jogo/js/core/especialista.js';
import { normalizarArquivoCarreira, SCHEMA_VERSION } from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const cartas = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));
const efeitos = JSON.parse(readFileSync(
  new URL('../jogo/data/efeitos.json', import.meta.url), 'utf8'));
const marcadores = JSON.parse(readFileSync(
  new URL('../jogo/data/marcadores.json', import.meta.url), 'utf8'));
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const gerador = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

let uidSeq = 0;
const mk = (id, energias = []) => ({
  uid: `t${++uidSeq}`, id, dano: 0,
  energias: energias.map((tipo) => ({ id: 'mee-004', tipo })),
  ferramenta: null, condicoes: {}, pilha: [], efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
  naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  habilidadeUsadaContagem: -1, curouContagem: -1, venenoContadores: 1,
});

// Campo controlado: jogador 0 com Magneton Ativo + Pikachu ex banco.
function cenarioMagneton({ ia = true, descarte = ['mee-004', 'mee-004', 'mee-004'],
  premiosOponente = 6, banco = true } = {}) {
  const deckA = [...Array(4).fill('sv08-059'), ...Array(4).fill('sv08-057'),
    ...Array(52).fill('mee-004')];
  const deckB = [...Array(4).fill('me06-001'), ...Array(56).fill('mee-001')];
  const state = createBattle({
    deckA, deckB, cards: cartas, effects: efeitos, markers: marcadores,
    seed: 3, iaA: ia, iaB: true,
  });
  state.fase = 'jogando';
  state.jogadorAtual = 0;
  state.turno = 2;
  state.contagemTurnos = 2;
  state.jogadores[0].ativo = mk('sv08-059');
  state.jogadores[0].banco = banco ? [mk('sv08-057')] : [];
  state.jogadores[0].descarte = [...descarte];
  state.jogadores[0].mao = [];
  state.jogadores[1].ativo = mk('me06-001');
  state.jogadores[1].premios = Array(premiosOponente).fill('mee-001');
  return state;
}
const acaoMagneton = efeitos['sv08-059'].habilidades[0].acoes[0];

// ---------- Item 1: Magneton ----------
test('item 1: IA usa Magneton e de fato liga as Energias no alvo certo', () => {
  const state = cenarioMagneton();
  const r = useAbility(state, 0, state.jogadores[0].ativo.uid, 0, {});
  assert.equal(r.ok, true);
  // Magneton nocauteado (oponente pegou 1 Prêmio), Pikachu promovido
  // com as 3 Energias do descarte — não nele mesmo.
  assert.equal(state.jogadores[0].ativo.id, 'sv08-057');
  assert.equal(state.jogadores[0].ativo.energias.length, 3);
  assert.ok(state.jogadores[0].ativo.energias
    .every((e) => e.tipo === 'Lightning'));
  assert.equal(state.jogadores[1].premios.length, 5);
  assert.equal(state.jogadores[0].descarte
    .filter((id) => id === 'mee-004').length, 0);
});

test('item 1: jogador usa Magneton escolhendo o alvo', () => {
  const state = cenarioMagneton({ ia: false });
  const alvo = state.jogadores[0].banco[0].uid;
  // v0.15.9: sem "quer usar?" antes de cada anexo — alvo opcional
  // direto (Pular expressa a recusa).
  const r1 = useAbility(state, 0, state.jogadores[0].ativo.uid, 0, {});
  assert.equal(r1.precisaEscolha.tipo, 'alvoPokemon');
  assert.equal(r1.precisaEscolha.opcional, true);
  const r = useAbility(state, 0, state.jogadores[0].ativo.uid, 0,
    { fila: [[alvo], [alvo], [alvo]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].banco[0].energias.length, 3);
  assert.equal(state.pendente?.tipo, 'promover');
});

test('item 1: IA não se nocauteia sem benefício real', () => {
  for (const descarte of [[], ['me06-001']]) {
    const state = cenarioMagneton({ descarte });
    assert.equal(beneficioAnexarEnergiaDescarte(
      state, 0, state.jogadores[0].ativo, acaoMagneton).uteis, 0);
    assert.equal(autoNocauteValeAPena(
      state, 0, state.jogadores[0].ativo, acaoMagneton), false);
    aiNextAction(state, 0, { dificuldade: 'dificil' });
    assert.equal(state.jogadores[0].ativo.id, 'sv08-059');
    assert.equal(state.jogadores[1].premios.length, 6);
  }
  // Sem alvo útil do tipo (banco de Grama) também não usa.
  const state = cenarioMagneton();
  state.jogadores[0].banco = [mk('me06-001')];
  assert.equal(autoNocauteValeAPena(
    state, 0, state.jogadores[0].ativo, acaoMagneton), false);
  // Sem substituto em campo, idem.
  const sozinho = cenarioMagneton({ banco: false });
  assert.equal(autoNocauteValeAPena(
    sozinho, 0, sozinho.jogadores[0].ativo, acaoMagneton), false);
});

test('item 1: IA não entrega o último Prêmio se nocautear', () => {
  const state = cenarioMagneton({ premiosOponente: 1 });
  assert.equal(autoNocauteValeAPena(
    state, 0, state.jogadores[0].ativo, acaoMagneton), false);
  aiNextAction(state, 0, { dificuldade: 'dificil' });
  assert.equal(state.jogadores[0].ativo.id, 'sv08-059');
  assert.equal(state.fase, 'jogando');
  assert.equal(state.jogadores[1].premios.length, 1);
});

test('item 1: auditoria — só Magneton tem nocauteiaSi no catálogo', () => {
  const comAutoKo = Object.entries(efeitos)
    .filter(([, def]) => JSON.stringify(def).includes('nocauteiaSi'))
    .map(([id]) => id);
  // + os dois prints promo do mesmo Magneton (v0.12).
  assert.deepEqual(comAutoKo, ['sv08-059', 'svp-153', 'svp-159']);
  assert.ok(gerador.includes('nocauteiaSi: true'));
});

// ---------- Item 2: ataque nomeado ----------
function cenarioAtaque(id, energias) {
  const deckA = [...Array(4).fill(id), ...Array(56).fill('mee-001')];
  const deckB = [...Array(4).fill('me06-001'), ...Array(56).fill('mee-001')];
  const state = createBattle({
    deckA, deckB, cards: cartas, effects: efeitos, markers: marcadores,
    seed: 5, iaA: false, iaB: true,
  });
  state.fase = 'jogando';
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.turno = 3;
  state.contagemTurnos = 4;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[0].ativo = mk(id, energias);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = mk('me06-001');
  state.jogadores[1].banco = [];
  return state;
}

test('item 2: Martelo do Ogro bloqueia só ele mesmo no próximo turno', () => {
  const state = cenarioAtaque('sv10-026', ['Grass', 'Grass', 'Grass']);
  const ogerpon = state.jogadores[0].ativo;
  assert.equal(attack(state, 0, 1, {}).ok, true);
  // Atacar encerrou o turno (contagem 5); turno seguinte do dono = 6:
  // Martelo travado, Kagura livre.
  state.contagemTurnos = 6;
  state.jogadorAtual = 0;
  state.fase = 'jogando';
  assert.equal(attackBlockReason(state, 0, ogerpon, 1), 'ataqueBloqueado');
  assert.equal(attackBlockReason(state, 0, ogerpon, 0), null);
  assert.equal(attack(state, 0, 1, {}).ok, false);
  // Depois libera.
  state.contagemTurnos += 2;
  assert.equal(attackBlockReason(state, 0, ogerpon, 1), null);
});

test('item 2: "não pode usar ataques" continua bloqueando todos', () => {
  const state = cenarioAtaque('me06-057', ['Darkness', 'Darkness', 'Darkness']);
  const nidoqueen = state.jogadores[0].ativo;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  state.contagemTurnos = 6;
  assert.equal(attackBlockReason(state, 0, nidoqueen, 0), 'ataqueBloqueado');
});

test('item 2: auditoria do padrão no efeitos.json e no gerador', () => {
  let nomeados = 0;
  let genericos = 0;
  for (const [id, def] of Object.entries(efeitos)) {
    if (!def || typeof def !== 'object') continue;
    for (const [idx, atk] of Object.entries(def.ataques || {})) {
      for (const acao of atk.acoes || []) {
        const texto = cartas[id]?.attacks?.[Number(idx)]?.effect || '';
        const nome = cartas[id]?.attacks?.[Number(idx)]?.name || '';
        if (nome && texto.includes(
          `During your next turn, this Pokémon can't use ${nome}`)) {
          assert.equal(acao.tipo, 'naoPodeUsarProximoTurno',
            `${id} ${nome}`);
          nomeados++;
        }
        if (acao.tipo === 'naoPodeAtacarProximoTurno') {
          assert.ok(/can't (use attacks|attack)/.test(texto),
            `${id} genérico de verdade: ${texto}`);
          genericos++;
        }
      }
    }
  }
  assert.ok(nomeados >= 36, `nomeados: ${nomeados}`);
  assert.ok(genericos > 0);
  assert.ok(gerador.includes(
    "can't use .+\\.?$/,\n        () => ({ tipo: 'naoPodeUsarProximoTurno' })"));
  // UI/IA respeitam por ataque (attackBlockReason por índice).
  assert.ok(mainJs.includes('attackBlockReason(state, 0, inst, atkIdx)'));
});

// ---------- Item 3: Energia auto ----------
const qtd = (deck, id) =>
  deck.cartas.find((e) => e.id === id)?.quantidade || 0;

test('item 3: auto completa até 60 e acompanha add/remove de carta', () => {
  const deck = normalizarAutoDeck({
    nome: 'x', cartas: [{ id: 'me06-001', quantidade: 4 }],
  });
  alternarEnergiaAuto(deck, 'mee-001', true);
  assert.equal(qtd(deck, 'mee-001'), 56);
  assert.equal(totalCartasDeck(deck), 60);
  mudarQuantidadeDeck(deck, 'me06-002', 1);
  assert.equal(qtd(deck, 'mee-001'), 55);
  mudarQuantidadeDeck(deck, 'me06-001', -1);
  assert.equal(qtd(deck, 'mee-001'), 56);
  assert.equal(totalCartasDeck(deck), 60);
});

test('item 3: 2+ autos dividem igual, resto p/ primeiras colocadas', () => {
  const deck = normalizarAutoDeck({
    nome: 'x',
    cartas: [{ id: 'me06-001', quantidade: 4 },
      { id: 'mee-002', quantidade: 10 }],
  });
  // mee-002 foi colocada antes (já estava no deck).
  alternarEnergiaAuto(deck, 'mee-002', true);
  alternarEnergiaAuto(deck, 'mee-001', true);
  // Restante 56: 28/28.
  assert.equal(qtd(deck, 'mee-002'), 28);
  assert.equal(qtd(deck, 'mee-001'), 28);
  mudarQuantidadeDeck(deck, 'me06-002', 1);
  // Restante 55: resto 1 vai p/ mee-002 (primeira colocada).
  assert.equal(qtd(deck, 'mee-002'), 28);
  assert.equal(qtd(deck, 'mee-001'), 27);
  // Terceira auto entra por último na ordem.
  alternarEnergiaAuto(deck, 'mee-003', true);
  assert.deepEqual(deck.ordemEnergiasBasicas,
    ['mee-002', 'mee-001', 'mee-003']);
  assert.equal(totalCartasDeck(deck), 60);
});

test('item 3: desligar auto mantém quantidades; +/- em auto transfere', () => {
  const deck = normalizarAutoDeck({
    nome: 'x', cartas: [{ id: 'me06-001', quantidade: 20 }],
  });
  alternarEnergiaAuto(deck, 'mee-001', true);
  alternarEnergiaAuto(deck, 'mee-002', true);
  assert.equal(qtd(deck, 'mee-001'), 20);
  assert.equal(qtd(deck, 'mee-002'), 20);
  mudarQuantidadeDeck(deck, 'mee-001', 1);
  assert.equal(qtd(deck, 'mee-001'), 21);
  assert.equal(qtd(deck, 'mee-002'), 19);
  assert.equal(totalCartasDeck(deck), 60);
  alternarEnergiaAuto(deck, 'mee-001', false);
  assert.equal(qtd(deck, 'mee-001'), 21);
  assert.equal(qtd(deck, 'mee-002'), 19);
  // Auto única: +/- nela não muda (é o preenchimento inteiro).
  const solo = normalizarAutoDeck({
    nome: 'y', cartas: [{ id: 'me06-001', quantidade: 20 }],
  });
  alternarEnergiaAuto(solo, 'mee-001', true);
  assert.equal(mudarQuantidadeDeck(solo, 'mee-001', 1), false);
  assert.equal(mudarQuantidadeDeck(solo, 'mee-001', -1), false);
  assert.equal(qtd(solo, 'mee-001'), 40);
});

test('item 3: deck >60 — auto vai a 0, nunca negativo', () => {
  const deck = normalizarAutoDeck({
    nome: 'x',
    cartas: [{ id: 'me06-001', quantidade: 4 },
      { id: 'mee-001', quantidade: 58 }],
  });
  alternarEnergiaAuto(deck, 'mee-002', true);
  assert.equal(qtd(deck, 'mee-002'), 0);
  assert.equal(totalCartasDeck(deck), 62);
  // Removendo carta até caber, o auto volta a completar.
  mudarQuantidadeDeck(deck, 'mee-001', -1);
  mudarQuantidadeDeck(deck, 'mee-001', -1);
  mudarQuantidadeDeck(deck, 'mee-001', -1);
  assert.equal(totalCartasDeck(deck), 60);
  assert.equal(qtd(deck, 'mee-002'), 1);
});

test('item 3: limpar, importar e salvar/recarregar preservam o auto', () => {
  const deck = normalizarAutoDeck({
    nome: 'x', cartas: [{ id: 'me06-001', quantidade: 4 }],
  });
  alternarEnergiaAuto(deck, 'mee-004', true);
  const salvo = JSON.parse(JSON.stringify(deck));
  const recarregado = normalizarAutoDeck(salvo);
  assert.deepEqual(recarregado.energiasAuto, ['mee-004']);
  assert.equal(qtd(recarregado, 'mee-004'), 56);
  mudarQuantidadeDeck(recarregado, 'me06-002', 1);
  assert.equal(qtd(recarregado, 'mee-004'), 55);
  // Save antigo sem os campos: auto desligado, ordem das cartas.
  const antigo = normalizarAutoDeck({
    nome: 'velho',
    cartas: [{ id: 'mee-002', quantidade: 10 },
      { id: 'me06-001', quantidade: 4 }],
  });
  assert.deepEqual(antigo.energiasAuto, []);
  assert.deepEqual(antigo.ordemEnergiasBasicas, ['mee-002']);
  // Limpar zera cartas e auto.
  limparDeckEditor(deck);
  assert.deepEqual(deck.cartas, []);
  assert.deepEqual(deck.energiasAuto, []);
  // Importar com auto vale; sem auto nasce desligado.
  const importado = deckImportadoEditor({
    nome: 'imp', cartas: [{ id: 'me06-001', quantidade: 4 }],
    energiasAuto: ['mee-003'], ordemEnergiasBasicas: ['mee-003'],
  });
  assert.equal(qtd(importado, 'mee-003'), 56);
  const semAuto = deckImportadoEditor({
    nome: 'imp2', cartas: [{ id: 'me06-001', quantidade: 4 },
      { id: 'mee-003', quantidade: 10 }],
  });
  assert.deepEqual(semAuto.energiasAuto, []);
  assert.equal(qtd(semAuto, 'mee-003'), 10);
  assert.equal(deckImportadoEditor({ cartas: 'nada' }), null);
});

test('item 3: podeAdicionar com auto e dirty-check do switch', () => {
  const base = {
    id: 'me06-001', card: cartas['me06-001'], possuidas: 4, noDeck: 0,
    copiasDoNome: 0, totalDeck: 60, permitirNaoPossuidas: true,
  };
  assert.equal(podeAdicionarAoDeck(base), false);
  assert.equal(podeAdicionarAoDeck({ ...base, totalAuto: 20 }), true);
  assert.equal(podeAdicionarAoDeck({
    ...base, id: 'mee-001', card: cartas['mee-001'],
    autoAtivo: true, outrasAuto: 0,
  }), false);
  assert.equal(podeAdicionarAoDeck({
    ...base, id: 'mee-001', card: cartas['mee-001'],
    autoAtivo: true, outrasAuto: 5,
  }), true);
  const deck = normalizarAutoDeck({
    nome: 'x', cartas: [{ id: 'me06-001', quantidade: 4 }],
  });
  const foto = JSON.parse(JSON.stringify(deck));
  alternarEnergiaAuto(deck, 'mee-001', true);
  assert.equal(deckEditorSujo(deck, foto), true);
  // Interface: switch na grade/painel/leitura.
  assert.ok(mainJs.includes('data-energia-auto'));
  assert.ok(mainJs.includes('switchAutoHtml(id)'));
  assert.ok(mainJs.includes("switchAutoHtml(e.id, 'editor-painel-auto')"));
});

// ---------- Itens 4 e 9: deck inválido / ativo ----------
const deckValidoCartas = [{ id: 'me06-001', quantidade: 4 },
  { id: 'mee-001', quantidade: 56 }];
const deckInvalidoCartas = [{ id: 'me06-001', quantidade: 4 },
  { id: 'mee-001', quantidade: 20 }];

test('item 4: inválido de regra é marcado e não entra no IA vs IA/Livre', () => {
  assert.equal(validateDeck(deckInvalidoCartas,
    { cardsById: cartas }).valido, false);
  assert.equal(validateDeck(deckValidoCartas,
    { cardsById: cartas }).valido, true);
  // decksParaIAvsIA (IA vs IA e Livre) só lista válido de regra.
  const trecho = mainJs.slice(mainJs.indexOf('function decksParaIAvsIA'),
    mainJs.indexOf('function telaIAvsIA'));
  assert.ok(trecho.includes('validateDeck(d.cartas, { cardsById: catalogs.en })'));
  assert.ok(trecho.includes('if (v.valido)'));
  // Selo claro no construtor e na lista de decks.
  assert.ok(mainJs.includes("tr('deckInvalidoRegras')"));
  // Selecionar p/ batalhas exige jogável; batalha da Carreira idem.
  assert.ok(mainJs.includes('deckJogavelCarreira(deck.cartas'));
  assert.ok(mainJs.includes('if (!atual?.jogavel)'));
});

test('item 4: incompleto só de posse continua no IA vs IA/teste', () => {
  const v = validateDeck(deckValidoCartas, { cardsById: cartas });
  assert.equal(v.valido, true);
  const faltantes = cartasFaltantesDeck(deckValidoCartas,
    { cardsById: cartas, colecao: {} });
  assert.ok(faltantes.length > 0);
  assert.equal(deckJogavelCarreira(deckValidoCartas,
    { cardsById: cartas, colecao: {} }).jogavel, false);
  assert.equal(podeTestarDeck(v.erros, v.total), true);
});

test('item 9: ativo inválido não salva (botão, modal e teste)', () => {
  const salvar = mainJs.slice(mainJs.indexOf('async function salvarEditorDeck'),
    mainJs.indexOf('// Modal próprio'));
  assert.ok(salvar.includes('dados.deckSelecionado === editorDeck.id'));
  assert.ok(salvar.includes('return null'));
  const modal = mainJs.slice(mainJs.indexOf('function mostrarModalSairSemSalvar'),
    mainJs.indexOf('const TELAS'));
  assert.ok(modal.includes('if (!id)'));
  // Tirar de uso existe no editor (ativo inválido); na lista de
  // decks saiu na v0.16.0 (deck ativo em cinza claro, sem botão).
  assert.ok(mainJs.includes('tirar-de-uso-editor'));
  assert.ok(!mainJs.includes('data-tirar-de-uso'));
  // Save antigo com ativo inválido: troca sem travar.
  assert.ok(mainJs.includes('garantirDeckAtivoValido'));
  assert.ok(mainJs.includes('primeiroDeckJogavel(dados)'));
  // Migração preserva decks/auto e schema continua 5.
  const migrado = normalizarArquivoCarreira({ versao: SCHEMA_VERSION,
    tipo: 'carreira', carreira: {}, colecao: {},
    decksCarreira: [{ id: 'a', nome: 'A', cartas: deckInvalidoCartas,
      energiasAuto: ['mee-001'], ordemEnergiasBasicas: ['mee-001'] }],
    deckSelecionado: 'a',
  });
  assert.equal(SCHEMA_VERSION, 5);
  assert.deepEqual(migrado.decksCarreira[0].energiasAuto, ['mee-001']);
});

// ---------- Itens 5 e 6: teste com deck menor ----------
test('item 5: Prêmios por faixa de tamanho do deck', () => {
  const esperado = [[1, 1], [19, 1], [20, 2], [29, 2], [30, 3], [39, 3],
    [40, 4], [49, 4], [50, 5], [59, 5], [60, 6]];
  for (const [n, premios] of esperado) {
    assert.equal(premiosPorTamanhoDeck(n), premios, `${n} cartas`);
  }
  assert.equal(podeTestarDeck(['total'], 30), true);
  assert.equal(podeTestarDeck(['total', 'semBasico'], 30), false);
  assert.equal(podeTestarDeck(['total'], 61), false);
  assert.equal(podeTestarDeck([], 60), true);
});

test('item 5: motor aceita Prêmios por jogador sem quebrar o normal', () => {
  const deck = expandDeck(deckValidoCartas);
  const normal = createBattle({
    deckA: deck, deckB: deck, cards: cartas, effects: efeitos,
    markers: marcadores, seed: 9,
  });
  assert.deepEqual(normal.premiosIniciais, [6, 6]);
  assert.equal(normal.jogadores[0].premios.length, 6);
  const teste = createBattle({
    deckA: deck.slice(0, 30), deckB: deck.slice(0, 30), cards: cartas,
    effects: efeitos, markers: marcadores, seed: 9, premios: [3, 3],
  });
  assert.deepEqual(teste.premiosIniciais, [3, 3]);
  assert.equal(teste.jogadores[0].premios.length, 3);
  assert.equal(teste.jogadores[1].premios.length, 3);
  assert.equal(premiosTomadosDe(teste, 0), 0);
  teste.jogadores[0].premios.pop();
  assert.equal(premiosTomadosDe(teste, 0), 1);
});

test('item 6: oponente do teste recortado p/ o mesmo tamanho', () => {
  const gerado = gerarDeckEspecialista({
    cardsById: cartas, efeitos, dificuldade: 'medio', tipo: 'Grass',
    formato: 'padrao', colecoes: ['me06'], rng: () => 0.42,
  });
  assert.equal(totalCartasDeck({ cartas: gerado.cartas }), 60);
  for (const tamanho of [15, 20, 30, 45, 59]) {
    const recorte = recortarDeckParaTamanho(gerado.cartas, tamanho,
      { cardsById: cartas });
    assert.equal(recorte.total, tamanho, `${tamanho}`);
    assert.equal(recorte.recortado, true);
    const basicos = recorte.cartas
      .filter((e) => cartas[e.id]?.stage === 'Basic')
      .reduce((s, e) => s + e.quantidade, 0);
    assert.ok(basicos >= 4, `básicos em ${tamanho}: ${basicos}`);
    const energias = recorte.cartas
      .filter((e) => e.id.startsWith('mee-'))
      .reduce((s, e) => s + e.quantidade, 0);
    assert.ok(energias >= Math.ceil(tamanho / 5),
      `energias em ${tamanho}: ${energias}`);
    // Linha não cresce p/ cima: evolução <= pré-estágio retido.
    const porNome = new Map();
    for (const e of recorte.cartas) {
      const nome = cartas[e.id]?.name;
      porNome.set(nome, (porNome.get(nome) || 0) + e.quantidade);
    }
    for (const e of recorte.cartas) {
      const pre = cartas[e.id]?.evolveFrom;
      if (pre) assert.ok((porNome.get(pre) || 0) >= e.quantidade,
        `${cartas[e.id].name} sem linha em ${tamanho}`);
    }
  }
  // Minúsculo demais: mantém 60 (documentado).
  const pequeno = recortarDeckParaTamanho(gerado.cartas, 10,
    { cardsById: cartas });
  assert.equal(pequeno.total, 60);
  assert.equal(pequeno.recortado, false);
  // 60 continua 60.
  assert.equal(recortarDeckParaTamanho(gerado.cartas, 60,
    { cardsById: cartas }).total, 60);
  // Ligação no main: recorte + Prêmios proporcionais só no teste.
  assert.ok(mainJs.includes('recortarDeckParaTamanho(deckOponente'));
  assert.ok(mainJs.includes('premiosPorTamanhoDeck(tamanhoJogador)'));
});

// ---------- Itens 7 e 8: voltar ao construtor / deck ativo intacto ----------
test('itens 7-8: teste volta ao construtor e nunca muda o deck ativo', () => {
  const testar = mainJs.slice(
    mainJs.indexOf("document.getElementById('testar-deck').onclick"),
    mainJs.indexOf("document.getElementById('exportar-deck').onclick"));
  assert.ok(!testar.includes('deckSelecionado ='),
    'testar não atribui deckSelecionado');
  assert.ok(testar.includes("iniciarBatalha('teste'"));
  assert.ok(mainJs.includes('id="voltar-construtor"'));
  assert.ok(mainJs.includes("irPara(editorDeck ? 'editorDeck' : 'decks')"));
  assert.ok(mainJs.includes('indoParaTeste'));
  // Teste sem recompensa/save/histórico continua.
  assert.ok(mainJs.includes(
    "semRecompensa: tipoBatalha === 'teste' || tipoBatalha === 'livre'"));
});

// ---------- Item 10: tipos dinâmicos / Fada ----------
test('item 10: filtro de tipos deriva das cartas do formato', () => {
  const padrao = tiposPresentes(cartas, 'padrao');
  const expandido = tiposPresentes(cartas, 'expandido');
  // Sem carta Fada no Padrão: Fada não é listada.
  assert.ok(!padrao.includes('Fairy'), `padrão: ${padrao}`);
  // No Expandido há M Gardevoir EX (30th-c): só aí ela aparece.
  const fadas = Object.values(cartas)
    .filter((c) => (c.types || []).includes('Fairy'));
  assert.ok(fadas.length >= 1);
  assert.ok(fadas.every((c) => !c.regulationMark));
  assert.ok(expandido.includes('Fairy'));
  // Catálogo sintético sem Fada: nenhum formato lista Fada.
  const semFada = {
    a: { id: 'a', category: 'Pokemon', types: ['Grass'],
      regulationMark: 'J', legal: { expanded: true } },
    b: { id: 'b', category: 'Pokemon', types: ['Fire'],
      legal: { expanded: true } },
  };
  assert.deepEqual(tiposPresentes(semFada, 'padrao'), ['Grass']);
  assert.deepEqual(tiposPresentes(semFada, 'expandido'), ['Fire', 'Grass']);
  assert.ok(!tiposPresentes(semFada, 'todas').includes('Fairy'));
  // Com Fada só no Expandido: aparece só lá.
  const comFada = { ...semFada,
    c: { id: 'c', category: 'Pokemon', types: ['Fairy'],
      legal: { expanded: true } } };
  assert.ok(!tiposPresentes(comFada, 'padrao').includes('Fairy'));
  assert.ok(tiposPresentes(comFada, 'expandido').includes('Fairy'));
});

test('item 10: seleção do oponente sem Fada e dinâmica por formato', () => {
  for (const formato of ['padrao', 'expandido']) {
    const tipos = tiposOponenteDisponiveis(cartas, formato);
    assert.ok(!tipos.includes('Fairy'), formato);
    assert.ok(!tipos.includes('Colorless'), formato);
    assert.deepEqual(tipos, TIPOS_OPONENTE, formato);
  }
  assert.ok(mainJs.includes('tiposOponenteDisponiveis(catalogs.en'));
  assert.ok(mainJs.includes('tiposPresentes(catalogs.en, f.formato)'));
  // Catálogo ganhou os filtros do construtor na v0.11.4, com tipo
  // dinâmico por formato (Fada só no Expandido); coleção segue só busca.
  const catalogo = mainJs.slice(mainJs.indexOf('async function telaCatalogo'),
    mainJs.indexOf('// ---------- Configurações'));
  assert.ok(catalogo.includes('tiposPresentes(catalogs.en, f.formato)'));
  const colecao = mainJs.slice(mainJs.indexOf('function telaColecao'),
    mainJs.indexOf('function telaDecks'));
  assert.ok(!colecao.includes('filtro-tipo'));
});

// ---------- Versão e textos ----------
test('v0.11.3: versão e textos novos nas 6 línguas', () => {
  for (const lingua of LINGUAS) {
    assert.equal(STRINGS[lingua].version, 'v0.16.8', lingua);
    for (const chave of ['energiaAuto', 'energiaAutoDesc',
      'deckInvalidoRegras', 'tirarDeckDeUso', 'salvarDeckAtivoInvalido',
      'testarIAIncompleto', 'testeDeckMenor', 'voltarConstrutor',
      'tipo_Fairy']) {
      assert.ok(STRINGS[lingua][chave], `${lingua}:${chave}`);
    }
  }
  // Mesmo número de chaves nas 6 línguas.
  const contagens = LINGUAS.map((l) => Object.keys(STRINGS[l]).length);
  assert.ok(contagens.every((n) => n === contagens[0]),
    `chaves: ${contagens}`);
});
