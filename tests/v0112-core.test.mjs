// v0.11.2 (núcleo de efeitos) — itens 8, 9-regra e 10:
// 8. Custo de descarte primeiro: Ultra Bola descartando outras 2
//    cartas; sem poder pagar, a carta não é jogável (jogador e IA).
//    Mesma regra p/ Caixa Secreta (3), Iris/Canari/Morty (1),
//    Maçarico (Energia de Fogo), Tomo de Transformação (2 cópias) e
//    Estádios ativáveis com custo (Torre Prisma, Jardim Misterioso).
// 9. Espírito de Luta da Iris: escolha é DESCARTAR; depois, comprar
//    até ter 6 é obrigatório, sem pergunta. "Compre até ter X" sem
//    "pode" é obrigatório (Iris, Jirachi ex, Pikachu, Delphox); com
//    "você pode" continua opcional, com semântica na escolha.
// 10. Pegador de Pokémon: moeda primeiro; coroa = nenhuma escolha,
//     cara = escolha do Banco do oponente, com o resultado da moeda
//     em precisaEscolha.moedasAntes p/ a interface mostrar antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  playTrainer, attack, useAbility, useStadium, stadiumUsable,
  isBasicPokemon, flipCoin, custoDescartarMaoTreinador, effectDef,
} from '../jogo/js/core/battle.js';
import { aiTakeTurn } from '../jogo/js/core/ai.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');

const ULTRA = 'me01-131';
const IRIS = 'me02.5-190';
const PEGADOR = 'me03-082';
const ENERGIA = 'mee-001';

function cenario(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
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
function bancoCom(state, dono, ids) {
  const p = state.jogadores[dono];
  p.banco = ids.map((id, k) => ({
    uid: `b${dono}-${k}`, id, dano: 0, energias: [], ferramenta: null,
    condicoes: {}, entrouTurno: 0, evoluiuTurno: -1, naoPodeUsar: null,
    pilha: [], efeitos: [], venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
    habilidadeUsadaContagem: -1, curouContagem: -1,
  }));
  return p.banco;
}
// Força o resultado da próxima moeda (RNG determinístico da partida).
function prepararMoeda(state, cara) {
  for (let k = 1; k < 10000; k++) {
    if (flipCoin({ rngState: k }) === cara) { state.rngState = k; return; }
  }
  throw new Error('sem seed p/ moeda');
}
function porId(state, dono, id, energias = []) {
  const alvo = state.jogadores[dono].ativo;
  alvo.id = id;
  alvo.dano = 0;
  alvo.condicoes = {};
  alvo.ferramenta = null;
  alvo.efeitos = [];
  alvo.pilha = [];
  alvo.energias = energias.map((tipo) => ({
    id: { Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
      Colorless: 'mee-001' }[tipo],
    tipo,
  }));
  return alvo;
}

// ---------- Item 8: Ultra Bola e custos semelhantes ----------

test('Ultra Bola bloqueada com menos de 2 outras cartas na mão', () => {
  for (const mao of [[ULTRA], [ULTRA, ENERGIA]]) {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = [...mao];
    p.deck = ['me06-001', ENERGIA];
    p.descarte = [];
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, false);
    assert.equal(r.erro, 'condicaoUso');
    assert.equal(r.precisaEscolha, undefined);
    assert.deepEqual(p.mao, mao); // nada saiu da mão
    assert.deepEqual(p.descarte, []);
  }
  // Todas as artes da Ultra Bola têm custo 2.
  for (const id of ['me01-131', 'me02.5-213', 'me02.5-264', '30th-128']) {
    assert.equal(custoDescartarMaoTreinador(effectDef({ effects }, id)), 2, id);
  }
});

test('Ultra Bola: custo descartado antes da busca, busca só Pokémon', () => {
  const state = cenario();
  const p = state.jogadores[0];
  p.mao = [ULTRA, 'mee-001', 'mee-002', 'mee-003'];
  p.deck = [PEGADOR, 'me06-001', ENERGIA, 'me06-002'];
  p.descarte = [];
  // 1ª escolha: descartar exatamente 2 outras cartas.
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.ok, false);
  assert.equal(r1.precisaEscolha.tipo, 'cartasMao');
  assert.equal(r1.precisaEscolha.acao, 'descartar');
  assert.equal(r1.precisaEscolha.min, 2);
  assert.equal(r1.precisaEscolha.max, 2);
  assert.deepEqual(r1.precisaEscolha.opcoes.map((o) => o.carta),
    ['mee-001', 'mee-002', 'mee-003']);
  // Snapshot: enquanto falta escolha, nada foi aplicado.
  assert.equal(p.mao.length, 4);
  assert.deepEqual(p.descarte, []);
  // 2ª escolha: buscar Pokémon no deck (só Pokémon nas opções).
  const r2 = playTrainer(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r2.ok, false);
  assert.equal(r2.precisaEscolha.tipo, 'buscarNoDeck');
  assert.equal(r2.precisaEscolha.acao, 'pegar');
  assert.ok(r2.precisaEscolha.opcoes.length >= 2);
  assert.ok(r2.precisaEscolha.opcoes.every((o) =>
    cards[o.carta].category === 'Pokemon'));
  const idxPokemon = r2.precisaEscolha.opcoes
    .find((o) => o.carta === 'me06-001').indice;
  const r3 = playTrainer(state, 0, 0, { fila: [[0, 1], [idxPokemon]] });
  assert.equal(r3.ok, true);
  assert.deepEqual([...p.mao].sort(), ['me06-001', 'mee-003']);
  assert.deepEqual([...p.descarte].sort(), [ULTRA, 'mee-001', 'mee-002']);
  assert.ok(!p.deck.includes('me06-001'));
  // Ordem dos eventos: descarte do custo antes da carta buscada p/ mão.
  const eventos = state.eventosAnimacao;
  const iDescarte = eventos.findIndex((e) => e.tipo === 'descarte' &&
    e.ids.includes('mee-001'));
  const iMao = eventos.findIndex((e) => e.tipo === 'mao' &&
    e.ids.includes('me06-001'));
  assert.ok(iDescarte >= 0 && iMao > iDescarte);
});

test('IA não joga Ultra Bola sem poder pagar o custo', () => {
  const state = cenario();
  const ia = state.jogadores[1];
  ia.mao = [ULTRA, ENERGIA]; // só 1 outra carta
  ia.deck = ['me06-001', ENERGIA, ENERGIA, ENERGIA];
  ia.descarte = [];
  ia.banco = [];
  state.jogadorAtual = 1;
  // Validação direta também bloqueia p/ a IA.
  assert.equal(playTrainer(state, 1, 0, {}).erro, 'condicaoUso');
  aiTakeTurn(state, 1);
  assert.ok(ia.mao.includes(ULTRA), 'Ultra Bola continua na mão da IA');
  assert.ok(!ia.descarte.includes(ULTRA));
});

test('custos semelhantes: Caixa Secreta (3), Canari (1), Maçarico, Tomo', () => {
  // Caixa Secreta sv06-163: descartar outras 3.
  {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['sv06-163', ENERGIA, ENERGIA]; // só 2 outras
    p.descarte = [];
    assert.equal(playTrainer(state, 0, 0, {}).erro, 'condicaoUso');
    assert.equal(p.mao.length, 3);
    p.mao = ['sv06-163', ENERGIA, ENERGIA, ENERGIA];
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.precisaEscolha.tipo, 'cartasMao');
    assert.equal(r.precisaEscolha.acao, 'descartar');
    assert.equal(r.precisaEscolha.min, 3);
    assert.equal(r.precisaEscolha.max, 3);
  }
  // Canari me02.5-185: descartar outra carta (já bloqueava; segue).
  {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['me02.5-185'];
    assert.equal(playTrainer(state, 0, 0, {}).erro, 'condicaoUso');
    p.mao = ['me02.5-185', ENERGIA];
    p.deck = [ENERGIA, ENERGIA];
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.precisaEscolha.acao, 'descartar');
    assert.equal(r.precisaEscolha.min, 1);
  }
  // Maçarico me02-086: sem Energia de Fogo Básica na mão, bloqueado;
  // com ela, o custo é descartado antes do efeito.
  {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['me02-086', ENERGIA];
    p.descarte = [];
    assert.equal(playTrainer(state, 0, 0, {}).erro, 'condicaoUso');
    p.mao = ['me02-086', 'mee-002'];
    const r = playTrainer(state, 0, 0, {});
    // Sem alvo (sem Estádio/Ferramenta/Energia Especial), Treinador sem
    // efeito conhecido não pode ser jogado: bloqueado, custo não pago.
    assert.equal(r.ok, false);
    assert.deepEqual(p.descarte, []);
    assert.equal(p.mao.length, 2);
  }
  // Tomo de Transformação me04-083: exige a outra cópia na mão.
  {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['me04-083', ENERGIA];
    p.descarte = ['me06-001'];
    assert.equal(playTrainer(state, 0, 0, {}).erro, 'condicaoUso');
    assert.equal(p.mao.length, 2); // carta não some da mão
  }
});

test('Estádio ativável com custo: Torre Prisma e Jardim Misterioso', () => {
  const state = cenario();
  const p = state.jogadores[0];
  state.estadio = 'me04-080'; // Torre Prisma: descartar 2, comprar 1
  state.estadioDono = 0;
  state.estadioCartas = ['me04-080'];
  p.mao = [ENERGIA];
  p.deck = [ENERGIA, ENERGIA];
  assert.equal(stadiumUsable(state, 0), false);
  assert.equal(useStadium(state, 0, {}).ok, false);
  assert.notEqual(p.estadioUsadoContagem, state.contagemTurnos);
  p.mao = [ENERGIA, 'mee-002'];
  assert.equal(stadiumUsable(state, 0), true);
  const r = useStadium(state, 0, {});
  assert.equal(r.precisaEscolha.tipo, 'cartasMao');
  assert.equal(r.precisaEscolha.acao, 'descartar');
  assert.equal(r.precisaEscolha.min, 2);
  assert.equal(r.precisaEscolha.max, 2);
  assert.equal(useStadium(state, 0, { fila: [[0, 1]] }).ok, true);
  assert.equal(p.mao.length, 1); // descartou 2, comprou 1

  const state2 = cenario();
  const p2 = state2.jogadores[0];
  state2.estadio = 'me01-122'; // Jardim Misterioso: descartar 1 Energia
  state2.estadioDono = 0;
  state2.estadioCartas = ['me01-122'];
  p2.mao = [PEGADOR];
  assert.equal(stadiumUsable(state2, 0), false);
  p2.mao = ['mee-001', 'mee-002'];
  p2.descarte = [];
  const r2 = useStadium(state2, 0, {});
  assert.equal(r2.precisaEscolha.acao, 'descartar');
  assert.equal(r2.precisaEscolha.min, 1);
  assert.deepEqual(r2.precisaEscolha.opcoes.map((o) => o.carta),
    ['mee-001', 'mee-002']); // escolhe qual Energia descartar
  assert.equal(useStadium(state2, 0, { fila: [[1]] }).ok, true);
  assert.deepEqual(p2.descarte, ['mee-002']);
});

// ---------- Item 9: Iris e obrigatório vs opcional ----------

test('Iris: descarta 1 e compra até 6 obrigatoriamente, sem pergunta', () => {
  const state = cenario();
  const p = state.jogadores[0];
  p.mao = [IRIS, 'mee-001', 'mee-002'];
  p.deck = Array(10).fill(ENERGIA);
  p.descarte = [];
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.ok, false);
  assert.equal(r1.precisaEscolha.tipo, 'cartasMao');
  assert.equal(r1.precisaEscolha.acao, 'descartar');
  assert.equal(r1.precisaEscolha.min, 1);
  assert.equal(r1.precisaEscolha.max, 1);
  // Depois do descarte não há sim/não: compra direto até ter 6.
  const r2 = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r2.ok, true);
  assert.equal(r2.precisaEscolha, undefined);
  assert.equal(p.mao.length, 6);
  assert.deepEqual([...p.descarte].sort(), [IRIS, 'mee-001']);
  assert.equal(p.apoiadorUsado, true);
  // Sem outra carta p/ descartar, Iris também não é jogável.
  const state2 = cenario();
  state2.jogadores[0].mao = [IRIS];
  assert.equal(playTrainer(state2, 0, 0, {}).erro, 'condicaoUso');
});

test('comprar até X: sem "pode" é obrigatório, com "pode" é opcional', () => {
  // Dados: Iris (4 artes), Jirachi ex, Pikachu e Delphox sem opcional;
  // Tornadus ("You may draw...") continua opcional.
  const semOpcional = [
    ['me02.5-190', effects['me02.5-190'].treinador.acoes[0]],
    ['me02.5-292', effects['me02.5-292'].treinador.acoes[0]],
    ['sv09-149', effects['sv09-149'].treinador.acoes[0]],
    ['sv09-180', effects['sv09-180'].treinador.acoes[0]],
    ['30th-102', effects['30th-102'].ataques['0'].acoes[0]],
    ['30th-155', effects['30th-155'].ataques['0'].acoes[0]],
    ['30th-043', effects['30th-043'].ataques['0'].acoes[1]],
    ['me04-013', effects['me04-013'].habilidades[0].acoes[0]],
  ];
  for (const [id, acao] of semOpcional) {
    assert.equal(acao.tipo, 'comprarAte', id);
    assert.notEqual(acao.opcional, true, id);
  }
  assert.equal(effects['me06-085'].ataques['0'].acoes[0].opcional, true);

  // Jirachi ex Wish Granter: compra até 7 sem pergunta.
  {
    const state = cenario();
    const p = state.jogadores[0];
    porId(state, 0, '30th-102', ['Colorless']);
    p.mao = [ENERGIA, ENERGIA];
    p.deck = Array(10).fill(ENERGIA);
    const r = attack(state, 0, 0, {});
    assert.equal(r.ok, true);
    assert.equal(r.precisaEscolha, undefined);
    assert.equal(p.mao.length, 7);
  }
  // Delphox Flaring Magic: paga o custo e compra até 7 sem pergunta.
  {
    const state = cenario();
    const p = state.jogadores[0];
    const delphox = porId(state, 0, 'me04-013');
    p.mao = ['mee-002', ENERGIA]; // Energia de Fogo é o custo
    p.deck = Array(10).fill(ENERGIA);
    p.descarte = [];
    const r = useAbility(state, 0, delphox.uid, 0, {});
    assert.equal(r.ok, true);
    assert.equal(r.precisaEscolha, undefined);
    assert.equal(p.mao.length, 7);
    assert.deepEqual(p.descarte, ['mee-002']);
  }
  // Thievul Greedy Hunt ("You may draw until 6"): pergunta, com
  // semântica comprarAte + n p/ a interface; recusar não compra.
  {
    const state = cenario();
    const p = state.jogadores[0];
    porId(state, 0, 'me01-090', ['Colorless']);
    p.mao = [ENERGIA, ENERGIA];
    p.deck = Array(10).fill(ENERGIA);
    const r1 = attack(state, 0, 0, {});
    assert.equal(r1.ok, false);
    assert.equal(r1.precisaEscolha.tipo, 'simNao');
    assert.equal(r1.precisaEscolha.acao, 'comprar');
    assert.equal(r1.precisaEscolha.n, 6);
    assert.equal(r1.precisaEscolha.opcional, true);
    const r2 = attack(state, 0, 0, { fila: [['nao']] });
    assert.equal(r2.ok, true);
    assert.equal(p.mao.length, 2);
  }
});

test('Naveen: descarte opcional, compra obrigatória, sem deck não usa', () => {
  const state = cenario();
  const p = state.jogadores[0];
  p.mao = ['me03-079', ENERGIA, ENERGIA];
  p.deck = Array(10).fill(ENERGIA);
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.precisaEscolha.tipo, 'cartasMao');
  assert.equal(r1.precisaEscolha.acao, 'descartar');
  assert.equal(r1.precisaEscolha.min, 0);
  assert.equal(r1.precisaEscolha.opcional, true);
  // Não descartar nada: compra até ter 5 mesmo assim.
  assert.equal(playTrainer(state, 0, 0, { fila: [[]] }).ok, true);
  assert.equal(p.mao.length, 5);

  const state2 = cenario();
  state2.jogadores[0].mao = ['me03-079', ENERGIA];
  state2.jogadores[0].deck = [];
  assert.equal(playTrainer(state2, 0, 0, {}).erro, 'condicaoUso');
});

// ---------- Item 10: moeda antes da escolha ----------

test('Pegador: coroa = nenhuma escolha; cara = escolha do Banco', () => {
  // Coroa: joga a moeda, nada acontece, nenhuma escolha pedida.
  {
    const state = cenario();
    const p = state.jogadores[0];
    const opp = state.jogadores[1];
    const ativoAntes = opp.ativo;
    bancoCom(state, 1, ['me06-001', 'me06-002']);
    p.mao = [PEGADOR];
    p.descarte = [];
    prepararMoeda(state, false);
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, true);
    assert.equal(r.precisaEscolha, undefined);
    assert.equal(opp.ativo, ativoAntes);
    assert.deepEqual(p.descarte, [PEGADOR]);
    assert.ok(state.log.some((e) => e.chave === 'logMoedaCoroa'));
  }
  // Cara: a escolha vem depois da moeda, com o resultado em
  // moedasAntes; opções são só o Banco do oponente.
  {
    const state = cenario();
    const p = state.jogadores[0];
    const opp = state.jogadores[1];
    const ativoAntes = opp.ativo;
    const banco = bancoCom(state, 1, ['me06-001', 'me06-002']);
    p.mao = [PEGADOR];
    p.descarte = [];
    prepararMoeda(state, true);
    const r1 = playTrainer(state, 0, 0, {});
    assert.equal(r1.ok, false);
    assert.equal(r1.precisaEscolha.tipo, 'alvoPokemon');
    assert.deepEqual(r1.precisaEscolha.moedasAntes,
      [{ jogador: 0, cara: true }]);
    assert.deepEqual(r1.precisaEscolha.opcoes.map((o) => o.uid),
      banco.map((b) => b.uid));
    assert.ok(r1.precisaEscolha.opcoes.every((o) => o.dono === 1));
    // Snapshot: carta ainda na mão, Ativo ainda o mesmo, moeda ainda
    // não entrou no log (a interface mostra moedasAntes primeiro).
    assert.deepEqual(p.mao, [PEGADOR]);
    assert.equal(opp.ativo, ativoAntes);
    assert.ok(!state.log.some((e) => e.chave === 'logMoedaCara'));
    const r2 = playTrainer(state, 0, 0, { fila: [[banco[1].uid]] });
    assert.equal(r2.ok, true);
    assert.equal(opp.ativo.uid, banco[1].uid);
    assert.ok(opp.banco.includes(ativoAntes));
    assert.deepEqual(p.descarte, [PEGADOR]);
    assert.equal(state.log.filter((e) => e.chave === 'logMoedaCara').length, 1);
  }
});

test('moeda+escolha semelhantes: Poké Bola, Martelo, Grande Bola Rocket', () => {
  // Poké Bola me03-080: coroa sem escolha; cara busca com moedasAntes.
  {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['me03-080'];
    p.deck = ['me06-001', ENERGIA];
    p.descarte = [];
    prepararMoeda(state, false);
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, true);
    assert.equal(r.precisaEscolha, undefined);
    assert.deepEqual(p.mao, []);

    const state2 = cenario();
    const p2 = state2.jogadores[0];
    p2.mao = ['me03-080'];
    p2.deck = ['me06-001', ENERGIA];
    prepararMoeda(state2, true);
    const r2 = playTrainer(state2, 0, 0, {});
    assert.equal(r2.precisaEscolha.tipo, 'buscarNoDeck');
    assert.deepEqual(r2.precisaEscolha.moedasAntes,
      [{ jogador: 0, cara: true }]);
  }
  // Martelo Esmagador me03-071: cara escolhe o alvo depois da moeda.
  {
    const state = cenario();
    const p = state.jogadores[0];
    porId(state, 1, 'me06-001', ['Grass']);
    p.mao = ['me03-071'];
    prepararMoeda(state, false);
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, true);
    assert.equal(r.precisaEscolha, undefined);
    assert.equal(state.jogadores[1].ativo.energias.length, 1);

    const state2 = cenario();
    const p2 = state2.jogadores[0];
    porId(state2, 1, 'me06-001', ['Grass']);
    p2.mao = ['me03-071'];
    prepararMoeda(state2, true);
    const r2 = playTrainer(state2, 0, 0, {});
    assert.equal(r2.precisaEscolha.tipo, 'alvoPokemon');
    assert.deepEqual(r2.precisaEscolha.moedasAntes,
      [{ jogador: 0, cara: true }]);
  }
  // Grande Bola da Equipe Rocket me02.5-205: a moeda decide o filtro
  // (cara = Evolução, coroa = Básico) antes da escolha da busca.
  for (const [cara, esperado] of [[true, 'me02.5-019'], [false, 'me02.5-018']]) {
    const state = cenario();
    const p = state.jogadores[0];
    p.mao = ['me02.5-205'];
    p.deck = ['me02.5-018', 'me02.5-019', ENERGIA];
    prepararMoeda(state, cara);
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.precisaEscolha.tipo, 'buscarNoDeck');
    assert.deepEqual(r.precisaEscolha.moedasAntes, [{ jogador: 0, cara }]);
    assert.deepEqual(r.precisaEscolha.opcoes.map((o) => o.carta), [esperado]);
  }
});
