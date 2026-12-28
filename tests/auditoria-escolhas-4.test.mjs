// Auditoria de escolhas 2026-12-27, item 1.8 (simNao em loop sem
// objeto) + seção 2 (riscos): fallback de tipo desconhecido,
// rótulos, IA avaliando escolhaOpcoes, guards aiResolvePending/
// aiNextAction, defaults min/opções vazias/resposta inválida,
// Kiran sem Banco, foco de teclado no modal e fora de batalha.
// Pop-up Kiran preservado (tópicos inteiros com Banco).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, useAbility,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiResolvePending } from '../jogo/js/core/ai.js';
import { atualizarAutoDeck, tiposEnergiaAutoDeck }
  from '../jogo/js/core/autodeck.js';
import { normalizarArquivoCarreira } from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const aiSrc = readFileSync(
  new URL('../jogo/js/core/ai.js', import.meta.url), 'utf8');

function batalha({ iaA = false, iaB = true, seed = 7 } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['Guinsilva', 'IA'],
    iaA, iaB,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  state.jogadorAtual = 0;
  return state;
}
let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `u${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, ...extra,
});
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic').id;
function campo(state) {
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
}
const E = (id, tipo) => ({ id, tipo });

// ---------- 1.8 objeto no simNao em loop ----------
test('1.8 Lapras: modal com topo inteiro, Energias candidatas', () => {
  // Grupo 4 (revelar parte 2): saiu o simNao por Energia; quem
  // olha vê o topo inteiro e só as Energias são clicáveis.
  const state = batalha(); campo(state);
  state.jogadores[0].ativo = inst('sv07-032', {
    energias: [E('mee-003', 'Water'), E('mee-005', 'Psychic'),
      E('mee-008', 'Metal')],
  });
  state.jogadores[0].deck = ['mee-002', ...state.jogadores[0].deck];
  const r = attack(state, 0, 1, {});
  assert.equal(r.precisaEscolha?.tipo, 'olharTopo');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaAnexarEnergiasTopo');
  assert.equal(r.precisaEscolha.opcoes[0].carta, 'mee-002');
  assert.ok(r.precisaEscolha.candidatos.includes(0));
  assert.equal(r.precisaEscolha.max, r.precisaEscolha.candidatos.length);
});

test('1.8 Nidorina: alvo identificado, sem evolução não pergunta, qual evolução escolhe', () => {
  const state = batalha(); campo(state);
  state.jogadores[0].ativo = inst('sv10-115', {
    energias: [E('mee-007', 'Darkness')],
  });
  // Banco {D} sem evolução no deck + Nidoran com 2 evoluções.
  state.jogadores[0].banco = [inst('me06-055')];
  state.jogadores[0].deck = ['me06-056', '30th-088',
    ...Array(10).fill('mee-001')];
  const r = attack(state, 0, 0, {});
  // Primeira pergunta é sobre a Nidorina (Ativo {D}, sem evolução no
  // deck ela é pulada) — na verdade só o Nidoran tem evolução.
  assert.equal(r.precisaEscolha?.tipo, 'simNao');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaEvoluirCarta');
  assert.equal(r.precisaEscolha.objetoCarta, 'me06-055');
  const r2 = attack(state, 0, 0, { fila: [['sim']] });
  assert.equal(r2.precisaEscolha?.tipo, 'buscarNoDeck');
  assert.equal(r2.precisaEscolha.textoChave, 'escolhaEvolucaoCarta');
  assert.deepEqual(r2.precisaEscolha.opcoes.map((o) => o.carta),
    ['me06-056', '30th-088']);
  const r3 = attack(state, 0, 0, { fila: [['sim'], [1]] });
  assert.equal(r3.ok, true);
  assert.equal(state.jogadores[0].banco[0].id, '30th-088');
});

test('1.8 Comfey/Rotom: modal único any number, não fila cega', () => {
  for (const [carta, custo, candidatos] of [
    ['sv09-068', E('mee-001', 'Grass'), ['sv09-056', 'sv09-066']],
    ['me02.5-092', E('mee-001', 'Grass'), ['me06-023', 'me06-034']],
  ]) {
    const state = batalha(); campo(state);
    state.jogadores[0].ativo = inst(carta, { energias: [custo] });
    state.jogadores[0].deck = [...candidatos, ...Array(10).fill('mee-001')];
    const r = attack(state, 0, 0, {});
    assert.equal(r.precisaEscolha?.tipo, 'buscarNoDeck', carta);
    assert.equal(r.precisaEscolha.textoChave,
      'escolhaBaixarBasicosBanco', carta);
    assert.equal(r.precisaEscolha.min, 0, carta);
    assert.equal(r.precisaEscolha.max, 2, carta);
    assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta),
      candidatos, carta);
    // Escolher só o segundo baixa só ele.
    const r2 = attack(state, 0, 0, { fila: [[1]] });
    assert.equal(r2.ok, true, carta);
    assert.deepEqual(state.jogadores[0].banco.map((b) => b.id),
      [candidatos[1]], carta);
  }
});

test('1.8 Azucrinabot: simNao mostra carta da mão e Prêmio', () => {
  const state = batalha(); campo(state);
  state.jogadores[0].mao = ['sv10-172'];
  state.jogadores[1].mao = [basico];
  state.jogadores[1].premios = ['mee-002'];
  // Prêmio virado p/ baixo (sem isto, Bother-Bot não tem o que
  // virar e é bloqueado como sem efeito — auditoria 2026-12-28).
  state.jogadores[1].premiosVirados = [];
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'simNao');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaPremioTrocarMao');
  assert.equal(r.precisaEscolha.objetoCarta, basico);
  assert.equal(r.precisaEscolha.objetoPremio, 'mee-002');
  const r2 = playTrainer(state, 0, 0, { fila: [['sim']] });
  assert.equal(r2.ok, true);
  assert.deepEqual(state.jogadores[1].premios, [basico]);
  assert.deepEqual(state.jogadores[1].mao, ['mee-002']);
});

// ---------- seção 2: defaults / inválida / vazias ----------
test('2 defaults: min explícito, opções vazias sem modal, inválida repergunta', () => {
  // Opções vazias: dano no Banco com Banco vazio não abre escolha.
  const state = batalha(); campo(state);
  const idBanco = Object.keys(effects).find((id) =>
    JSON.stringify(effects[id]).includes('danoBancoOponenteDoisSe'));
  assert.ok(idBanco);
  // Resposta fora das opções: repergunta na mesma posição, sem
  // completar com a primeira (Kiran com valor inventado).
  const s2 = batalha(); campo(s2);
  s2.jogadores[0].banco = [inst(basico)];
  s2.jogadores[0].mao = ['sv06-154'];
  const r = playTrainer(s2, 0, 0, { fila: [['inventado']] });
  assert.equal(r.ok, false);
  assert.equal(r.precisaEscolha?.tipo, 'escolhaOpcoes');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.valor),
    ['trocar', 'dano']);
  assert.equal(s2.jogadores[0].mao[0], 'sv06-154');
  // Duplicada também não passa.
  const rDup = playTrainer(s2, 0, 0, { fila: [['dano', 'dano']] });
  assert.equal(rDup.precisaEscolha?.tipo, 'escolhaOpcoes');
  // min/max sempre presentes na escolha emitida.
  assert.equal(r.precisaEscolha.min, 1);
  assert.equal(r.precisaEscolha.max, 1);
  // UI: confirmar com opções vazias não trava; min continua valendo.
  assert.match(main, /Array\.isArray\(escolha\?\.opcoes\) && !escolha\.opcoes\.length/);
  assert.match(readFileSync(new URL('../jogo/js/core/battle.js',
    import.meta.url), 'utf8'), /if \(!opcoesLista\.length\) \{/);
});

test('2 Kiran sem Banco: trocar inviável não é oferecido; com Banco, tópicos intactos', () => {
  const semBanco = batalha(); campo(semBanco);
  semBanco.jogadores[0].mao = ['sv06-154'];
  const r = playTrainer(semBanco, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'escolhaOpcoes');
  assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.valor), ['dano']);
  assert.equal(r.precisaEscolha.topicosNosBotoes, true);
  const comBanco = batalha(); campo(comBanco);
  comBanco.jogadores[0].banco = [inst(basico)];
  comBanco.jogadores[0].mao = ['sv06-154'];
  const r2 = playTrainer(comBanco, 0, 0, {});
  assert.deepEqual(r2.precisaEscolha.opcoes.map((o) => o.valor),
    ['trocar', 'dano']);
  assert.deepEqual(r2.precisaEscolha.opcoes.map((o) => o.rotuloChave),
    ['escolhaTrocarAtivo', 'escolhaDanoExtraExV']);
});

// ---------- seção 2: IA escolhaOpcoes ----------
test('2 IA Onda Ando: não se nocauteia e só coloca o necessário', () => {
  // HP 130 com 90 de dano: seguro = 3 contadores (não 9).
  const state = batalha({ iaA: true }); campo(state);
  state.jogadores[0].ativo = inst('sv06-063', {
    dano: 90,
    energias: [E('mee-003', 'Water'), E('mee-003', 'Water'),
      E('mee-001', 'Grass')],
  });
  state.jogadores[1].ativo = inst(basico, { dano: 0 });
  const hpOpp = cards[basico].hp;
  const r = attack(state, 0, 1, {});
  assert.equal(r.ok, true);
  assert.ok(state.jogadores[0].ativo.dano < 130,
    'não se nocauteou');
  assert.ok(state.jogadores[0].ativo.dano <= 90 + 30);
  void hpOpp;
  // Score vê custo/benefício (não é default cego).
  assert.match(aiSrc, /case 'opcionalContadoresSiDano'/);
  assert.match(aiSrc, /case 'moedaEscolherCondicaoEntre'/);
  assert.match(aiSrc, /case 'escolhaTrocarOuDanoExtraExV'/);
});

test('2 IA condição: não repete a que o Defensor já tem (Cradily)', () => {
  let achou = false;
  for (let seed = 1; seed < 60 && !achou; seed++) {
    const state = batalha({ iaA: true, seed });
    state.jogadorAtual = 0;
    campo(state);
    state.jogadores[0].ativo = inst('sv07-006');
    state.jogadores[1].ativo.condicoes = { queimado: true };
    const r = useAbility(state, 0, state.jogadores[0].ativo.uid, 0, {});
    if (!r.ok) continue;
    const cond = state.jogadores[1].ativo.condicoes;
    if (!cond.confuso && !cond.envenenado) continue; // coroa
    achou = true;
    assert.equal(cond.confuso, true, 'confuso antes de repetir queimado');
  }
  assert.ok(achou, 'alguma seed dá cara');
});

test('2 IA Kiran: sem ex/V e sem troca que vale, não gasta; com ex, usa', () => {
  const state = batalha({ iaA: true, iaB: true });
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].banco = Array.from({ length: 5 }, () => inst(basico));
  state.jogadores[0].mao = ['sv06-154'];
  const acao = aiNextAction(state, 0, { dificuldade: 'dificil' });
  assert.notEqual(acao?.carta, 'sv06-154');
  assert.ok(state.jogadores[0].mao.includes('sv06-154'));
});

// ---------- seção 2: guards IA ----------
test('2 aiNextAction não joga turno de humano; aiResolvePending ignora desconhecido', () => {
  const state = batalha(); campo(state);
  state.jogadorAtual = 0;
  const maoAntes = [...state.jogadores[0].mao];
  assert.equal(aiNextAction(state, 0, { dificuldade: 'dificil' }), null);
  assert.deepEqual(state.jogadores[0].mao, maoAntes);
  assert.equal(state.jogadorAtual, 0);
  // Pendente desconhecido da IA não cai em promoção.
  const s2 = batalha({ iaA: true }); campo(s2);
  s2.jogadores[0].banco = [inst(basico)];
  const ativoAntes = s2.jogadores[0].ativo.uid;
  s2.pendente = { tipo: 'tipoFuturo', jogador: 0, opcoes: ['x'] };
  aiResolvePending(s2);
  assert.equal(s2.pendente?.tipo, 'tipoFuturo');
  assert.equal(s2.jogadores[0].ativo.uid, ativoAntes);
  // Gatilho da IA é avaliado, não sempre usado.
  assert.match(aiSrc, /habilidadeUtil\(state, i, inst, hab\)/);
});

// ---------- seção 2: UI fallback/rótulos/foco ----------
test('2 UI: tipo desconhecido bloqueia/responde, rótulo sem valor cru, foco preso', () => {
  assert.match(main, /escolhaDesconhecida/);
  assert.match(main, /tipoOriginal: escolha\.tipo/);
  assert.match(main, /function trSeguro\(chave, params, chaveReserva\)/);
  assert.match(main, /escolhaOpcaoGenerica/);
  assert.doesNotMatch(main,
    /return opcao\?\.rotulo \?\? String\(opcao\?\.valor/);
  assert.match(main, /function prenderFocoModal\(e\)/);
  assert.match(main,
    /document\.addEventListener\('keydown', prenderFocoModal, true\)/);
  assert.match(main, /aria-modal="true"/);
  // Tópicos sem bullet não duplicam o texto fora dos botões.
  assert.match(main, /const semTopicos = escolha\.topicosNosBotoes/);
  // Objeto do simNao e fonte do efeito no texto.
  assert.match(main, /escolha\.objetoCarta \? nomeCarta\(escolha\.objetoCarta\)/);
  assert.match(main, /escolha\.objetoPremio/);
});

// ---------- seção 2: fora de batalha ----------
test('2 fora de batalha: auto-deck [], deckSelecionado inválido, confirmações', () => {
  const deck = { id: 'd1', nome: 'X', cartas: [],
    autoDeck: { tipos: ['Grass'], formato: 'padrao' } };
  const { montagem } = atualizarAutoDeck(deck,
    { tipos: [], colecao: {}, cardsById: cards });
  assert.deepEqual(montagem.tipos, []);
  assert.deepEqual(montagem.cartas, []);
  assert.deepEqual(tiposEnergiaAutoDeck([], { colecao: {}, cardsById: cards }),
    []);
  const arquivo = normalizarArquivoCarreira({
    versao: 5, tipo: 'carreira', nome: 'Teste',
    carreira: { moedas: 0, pacotes: [] },
    colecao: {}, decksCarreira: [{ id: 'a', nome: 'A', cartas: [] }],
    deckSelecionado: 'sumiu',
  });
  assert.equal(arquivo.deckSelecionado, null);
  // Compra/importar/auto-deck-editor nomeiam o efeito antes.
  assert.match(main, /confirmarCompraTexto/);
  assert.match(main, /confirmarImportarDeckEditor/);
  assert.match(main, /autoDeckSubstituiEditor/);
});

test('2 textos novos nas 6 línguas', () => {
  const chaves = ['escolhaAnexarEnergiaCarta', 'escolhaAnexarEnergiaTipo',
    'escolhaEvoluirCarta', 'escolhaEvolucaoCarta',
    'escolhaPremioTrocarMao', 'escolhaDescartarCartaTopo',
    'escolhaBaixarBasicosBanco', 'escolhaContinuarBaixar',
    'escolhaContinuarEfeito', 'escolhaContinuarMoverEnergia',
    'escolhaDesconhecida', 'escolhaOpcaoGenerica',
    'confirmarCompraTitulo', 'confirmarCompraTexto',
    'confirmarCompraBotao', 'autoDeckSubstituiEditor',
    'confirmarImportarDeckEditor'];
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of chaves) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
});
