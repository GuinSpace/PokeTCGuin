// Auditoria de escolhas 2026-12-27, itens 1.6/1.9/1.10/1.11:
// ordem da seleção preservada + título/numeração no reordenar,
// busca ao KO do humano, moverEnergiaKO quantidade/distribuição/
// recusa, Powerglass opcional com escolha, fragmento de tópico
// es/fr/it fora dos botões e rótulos genéricos (alvo/copiarAtaque/
// multi/modo-alvo/gatilho). Pop-up Kiran preservado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, attack, resolvePending, endTurn, hpMax,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');

function batalha(seed = 7) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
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
const distintos = Object.values(cards)
  .filter((c) => c.category === 'Pokemon').slice(0, 12).map((c) => c.id);
function campo(state) {
  state.jogadores[0].ativo = inst(basico);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(basico);
  state.jogadores[1].banco = [];
}
// IA nocauteia o Ativo humano (Celebi me01-012, 30 de dano).
function iaNocauteia(state) {
  state.jogadorAtual = 1;
  state.jogadores[1].ativo = inst('me01-012', {
    energias: [{ id: 'mee-001', tipo: 'Grass' }],
  });
  state.jogadores[0].ativo.dano = hpMax(state, state.jogadores[0].ativo) - 10;
  const r = attack(state, 1, 1, {});
  assert.equal(r.ok, true);
  return r;
}

// ---------- 1.6 ordem ----------
test('1.6 buscarCartasTopoOrdenar: 1ª clicada fica no topo', () => {
  const state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].deck = [...distintos];
  state.jogadores[0].mao = ['sv05-145'];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha?.tipo, 'buscarNoDeck');
  assert.equal(r.precisaEscolha.ordem, true);
  assert.equal(r.precisaEscolha.textoChave, 'escolhaOrdenarBuscaTopo');
  // Ciphermaniac: "Search your deck for 2 cards" é obrigatório
  // (auditoria Apoiadores/Itens 2026-12-28: min era 0).
  assert.equal(r.precisaEscolha.min, 2);
  const r2 = playTrainer(state, 0, 0, { fila: [[5, 2]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(state.jogadores[0].deck.slice(0, 2),
    [distintos[5], distintos[2]]);
});

test('1.6 reordenar: título de ordem, min = total (Kit/Valentia/Moira)', () => {
  // Kit de Investigação, ramo reordenar.
  let state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].mao = ['sv08-171'];
  const r = playTrainer(state, 0, 0, { fila: [['reordenar']] });
  assert.equal(r.precisaEscolha?.tipo, 'olharTopo');
  assert.equal(r.precisaEscolha.ordem, true);
  assert.equal(r.precisaEscolha.textoChave, 'escolhaReordenarTopo');
  assert.equal(r.precisaEscolha.min, 3);
  assert.equal(r.precisaEscolha.max, 3);

  // Valentia Férrea sv05-080 (Cálculo, topo 4).
  state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].ativo = inst('sv05-080', {
    energias: [{ id: 'mee-005', tipo: 'Psychic' }],
  });
  state.jogadores[0].deck = [...distintos];
  const r2 = attack(state, 0, 0, {});
  assert.equal(r2.precisaEscolha?.tipo, 'olharTopo');
  assert.equal(r2.precisaEscolha.min, 4);
  assert.equal(r2.precisaEscolha.ordem, true);
  assert.equal(attack(state, 0, 0, { fila: [[3, 2, 1, 0]] }).ok, true);
  assert.deepEqual(state.jogadores[0].deck.slice(0, 4),
    distintos.slice(0, 4).reverse());

  // Moira sv06-161: descartar qualquer número, depois reordenar.
  state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].deck = [...distintos];
  state.jogadores[0].mao = ['sv06-161'];
  const r3 = playTrainer(state, 0, 0);
  assert.equal(r3.precisaEscolha.textoChave, 'escolhaDescartarTopo');
  assert.equal(r3.precisaEscolha.min, 0);
  const r4 = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r4.precisaEscolha.textoChave, 'escolhaReordenarTopo');
  assert.equal(r4.precisaEscolha.min, 4);
  assert.equal(r4.precisaEscolha.ordem, true);
  assert.equal(playTrainer(state, 0, 0,
    { fila: [[0], [3, 2, 1, 0]] }).ok, true);
  assert.deepEqual(state.jogadores[0].deck.slice(0, 4),
    distintos.slice(1, 5).reverse());
  assert.ok(state.jogadores[0].descarte.includes(distintos[0]));

  // UI: selo numerado na ordem clicada (modal + atualização).
  assert.match(main, /escolha\.ordem \? posicao : iconeHtml\('check'\)/);
  assert.match(main, /escolha\.ordem\n\s*\? String\(selecionados\.findIndex/);
});

// ---------- 1.9 busca ao KO ----------
test('1.9 Amuleto da Esperança: busca do humano via pendente', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst(basico, { ferramenta: 'sv08-162' });
  state.jogadores[0].banco = [inst(basico)];
  state.jogadores[0].deck = [...distintos];
  state.jogadores[0].mao = [];
  iaNocauteia(state);
  assert.equal(state.pendente?.tipo, 'buscarAoNocaute');
  assert.equal(state.pendente.jogador, 0);
  assert.equal(state.pendente.carta, 'sv08-162');
  assert.equal(state.pendente.max, 3);
  assert.equal(state.pendente.opcoes.length, distintos.length);
  assert.equal(resolvePending(state, [2, 0]).ok, true);
  assert.deepEqual([...state.jogadores[0].mao].sort(),
    [distintos[0], distintos[2]].sort());
  assert.equal(state.jogadores[0].deck.length, distintos.length - 2);
  // Depois da busca, a promoção continua na fila.
  assert.equal(state.pendente?.tipo, 'promover');
  assert.equal(resolvePending(state,
    state.jogadores[0].banco[0].uid).ok, true);
  assert.equal(state.pendente, null);

  // Recusar (0 cartas) também resolve e promove.
  const state2 = batalha();
  campo(state2);
  state2.jogadores[0].ativo = inst(basico, { ferramenta: 'sv08-162' });
  state2.jogadores[0].banco = [inst(basico)];
  state2.jogadores[0].mao = [];
  iaNocauteia(state2);
  assert.equal(state2.pendente?.tipo, 'buscarAoNocaute');
  assert.equal(resolvePending(state2, []).ok, true);
  assert.deepEqual(state2.jogadores[0].mao, []);
  assert.equal(state2.pendente?.tipo, 'promover');
});

test('1.9 Pecharunt: busca de 1 carta do humano via pendente', () => {
  const state = batalha();
  campo(state);
  state.jogadores[0].ativo = inst('me02.5-143');
  state.jogadores[0].banco = [inst(basico)];
  state.jogadores[0].deck = [...distintos];
  state.jogadores[0].mao = [];
  iaNocauteia(state);
  assert.equal(state.pendente?.tipo, 'buscarAoNocaute');
  assert.equal(state.pendente.carta, 'me02.5-143');
  assert.equal(state.pendente.max, 1);
  assert.equal(resolvePending(state, [1]).ok, true);
  assert.deepEqual(state.jogadores[0].mao, [distintos[1]]);
  assert.equal(state.pendente?.tipo, 'promover');
  // Nenhum catch engolindo a busca continua no motor.
  assert.doesNotMatch(battleSrc, /busca opcional ignorada/);
});

// ---------- 1.9 moverEnergiaKO ----------
test('1.9 Photon Cord: 1 a 1, destino único, pular descarta o resto', () => {
  const montar = () => {
    const state = batalha();
    campo(state);
    state.jogadores[0].ativo = inst('me05-028', {
      energias: [{ id: 'mee-004', tipo: 'Lightning' },
        { id: 'mee-004', tipo: 'Lightning' },
        { id: 'mee-001', tipo: 'Grass' }],
    });
    state.jogadores[0].banco = [inst(basico), inst(basico)];
    iaNocauteia(state);
    return state;
  };
  let state = montar();
  assert.equal(state.pendente?.tipo, 'moverEnergiaKO');
  assert.equal(state.pendente.carta, 'me05-028');
  assert.equal(state.pendente.destinoUnico, true);
  assert.deepEqual(state.pendente.energias, ['mee-004', 'mee-004']);
  const [b1, b2] = state.jogadores[0].banco;
  assert.equal(resolvePending(state, b1.uid).ok, true);
  assert.equal(b1.energias.length, 1);
  assert.equal(state.pendente?.tipo, 'moverEnergiaKO'); // continua
  assert.deepEqual(state.pendente.opcoes, [b1.uid]); // destino único
  assert.equal(resolvePending(state, b2.uid).ok, false);
  assert.equal(resolvePending(state, 'pular').ok, true);
  assert.equal(b2.energias.length, 0);
  // 1 Lightning pulada + Grass + Miraidon no descarte, sem duplicar.
  assert.equal(state.jogadores[0].descarte
    .filter((id) => id === 'mee-004').length, 1);
  assert.equal(state.pendente?.tipo, 'promover');

  // Recusa total: as 2 Lightning vão p/ o descarte.
  state = montar();
  assert.equal(resolvePending(state, 'pular').ok, true);
  assert.equal(state.jogadores[0].descarte
    .filter((id) => id === 'mee-004').length, 2);
  assert.equal(state.jogadores[0].banco[0].energias.length, 0);
});

test('1.9 Heavy Baton: distribuição livre, sem duplicar Energia', () => {
  const state = batalha();
  campo(state);
  // Arcanine me06-019: custo de Recuo 4.
  state.jogadores[0].ativo = inst('me06-019', {
    ferramenta: 'sv05-151',
    energias: [{ id: 'mee-002', tipo: 'Fire' },
      { id: 'mee-003', tipo: 'Water' },
      { id: 'mee-001', tipo: 'Grass' },
      { id: 'mee-002', tipo: 'Fire' }],
  });
  state.jogadores[0].banco = [inst(basico), inst(basico)];
  iaNocauteia(state);
  // 1.7: Energias distintas — primeiro escolhe quais (até 3) e a
  // ordem no modal; a 4ª (Fire) não é mais cortada pela primeira.
  assert.equal(state.pendente?.tipo, 'moverEnergiaKOEscolha');
  assert.equal(state.pendente.carta, 'sv05-151');
  assert.equal(state.pendente.max, 3);
  assert.deepEqual(state.pendente.energias,
    ['mee-002', 'mee-003', 'mee-001', 'mee-002']);
  assert.equal(resolvePending(state, [0, 1, 2]).ok, true);
  assert.equal(state.pendente?.tipo, 'moverEnergiaKO');
  assert.equal(state.pendente.destinoUnico, false);
  assert.deepEqual(state.pendente.energias,
    ['mee-002', 'mee-003', 'mee-001']);
  const [b1, b2] = state.jogadores[0].banco;
  assert.equal(resolvePending(state, b1.uid).ok, true); // Fire -> b1
  assert.equal(resolvePending(state, b2.uid).ok, true); // Water -> b2
  assert.equal(resolvePending(state, 'pular').ok, true); // Grass descarta
  assert.deepEqual(b1.energias.map((e) => e.id), ['mee-002']);
  assert.deepEqual(b2.energias.map((e) => e.id), ['mee-003']);
  const desc = state.jogadores[0].descarte;
  assert.equal(desc.filter((id) => id === 'mee-002').length, 1);
  assert.equal(desc.filter((id) => id === 'mee-001').length, 1);
  assert.equal(desc.filter((id) => id === 'mee-003').length, 0);
  assert.equal(state.pendente?.tipo, 'promover');
});

// ---------- 1.9 Powerglass ----------
test('1.9 Powerglass: opcional, escolha da Energia, turno retoma', () => {
  const montar = () => {
    const state = batalha();
    state.jogadorAtual = 0;
    campo(state);
    state.jogadores[0].ativo = inst(basico, { ferramenta: 'sv06.5-063' });
    state.jogadores[0].descarte = ['mee-002', 'mee-001'];
    return state;
  };
  // Usar e escolher a 2ª Energia do descarte (Grass).
  let state = montar();
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente?.tipo, 'powerglass');
  assert.equal(state.pendente.carta, 'sv06.5-063');
  assert.equal(state.jogadorAtual, 0); // turno pausado na escolha
  assert.equal(state.jogadores[0].ativo.energias.length, 0);
  assert.equal(resolvePending(state, 'usar').ok, true);
  assert.equal(state.pendente?.tipo, 'powerglassEnergia');
  assert.deepEqual(state.pendente.opcoes.map((o) => o.carta),
    ['mee-002', 'mee-001']);
  assert.equal(resolvePending(state, [1]).ok, true);
  assert.deepEqual(state.jogadores[0].ativo.energias.map((e) => e.id),
    ['mee-001']);
  assert.deepEqual(state.jogadores[0].descarte, ['mee-002']);
  assert.equal(state.pendente, null);
  assert.equal(state.jogadorAtual, 1); // fim do turno retomou

  // Pular na pergunta: nada anexa, turno passa.
  state = montar();
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(resolvePending(state, 'pular').ok, true);
  assert.equal(state.jogadores[0].ativo.energias.length, 0);
  assert.equal(state.jogadorAtual, 1);

  // Usar mas confirmar 0 no modal: recusa, turno passa.
  state = montar();
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(resolvePending(state, 'usar').ok, true);
  assert.equal(resolvePending(state, []).ok, true);
  assert.equal(state.jogadores[0].ativo.energias.length, 0);
  assert.equal(state.jogadorAtual, 1);

  // Sem Energia Básica no descarte: nem pergunta.
  state = montar();
  state.jogadores[0].descarte = [basico];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(state.jogadorAtual, 1);

  // IA anexa sozinha, sem pendente.
  state = batalha();
  state.jogadorAtual = 1;
  campo(state);
  state.jogadores[1].ativo = inst(basico, { ferramenta: 'sv06.5-063' });
  state.jogadores[1].descarte = ['mee-002'];
  assert.equal(endTurn(state, 1).ok, true);
  assert.equal(state.pendente, null);
  assert.equal(state.jogadores[1].ativo.energias.length, 1);
  assert.equal(state.jogadorAtual, 0);
});

// ---------- 1.10 tópicos Kiran ----------
test('1.10 fragmento de tópico es/fr/it não sobra fora dos botões', () => {
  const trecho = main.match(
    /function textoForaDosTopicos[\s\S]*?\n\}/)[0];
  const textoForaDosTopicos = new Function(
    `${trecho}; return textoForaDosTopicos;`)();
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    const dados = read(`../jogo/data/cartas.${lang}.json`);
    for (const cid of ['sv06-154', 'sv06-206', 'sv06-218',
      'sv08.5-113', 'sv08.5-174']) {
      const efeito = dados[cid].effect;
      const fora = textoForaDosTopicos(efeito);
      if (efeito.includes('•')) {
        // Só a intro fica fora; nenhuma continuação do 2º tópico.
        assert.ok(!fora.includes('•'), `${lang} ${cid}`);
        assert.doesNotMatch(fora,
          /Debilidad|avant application|prima di aver|antes de aplicar|before applying|bevor Schwäche/,
          `${lang} ${cid}: ${fora}`);
        assert.ok(fora.split('\n').length <= 1, `${lang} ${cid}: ${fora}`);
      } else {
        // Alemão sem tópicos: texto inteiro, escondido pelo
        // fallback de linha única (pop-up aprovado intacto).
        assert.equal(fora, efeito.trim());
      }
    }
  }
  // Pop-up Kiran preservado: tópicos inteiros nos botões.
  assert.match(battleSrc, /topicosNosBotoes: true/);
  assert.match(main, /topico-popup/);
  assert.match(main, /rotuloOpcaoEscolha\(o, idx\)/);
  // Sem bullet (alemão, mesmo com quebra futura): texto suprimido.
  assert.match(main, /const semTopicos = escolha\.topicosNosBotoes/);
});

// ---------- 1.11 rótulos ----------
test('1.11 alvo/copiarAtaque/multi/modo-alvo/gatilho com rótulo real', () => {
  // Título do alvo pelo lado/posição, nunca "Banco" fixo.
  assert.match(main, /texto: textoAlvoPokemon\(escolha\)/);
  assert.doesNotMatch(main, /texto: tr\('escolhaAlvoBanco'\)/);
  for (const chave of ['escolhaAlvoBancoSeu', 'escolhaAlvoBancoOponente',
    'escolhaAlvoAtivoSeu', 'escolhaAlvoAtivoOponente',
    'escolhaAlvoSeu', 'escolhaAlvoOponente']) {
    assert.match(main, new RegExp(chave));
  }
  // copiarAtaque/multi: título por tipo e por emissão; opção sem
  // carta não renderiza "undefined".
  assert.match(main, /escolha\?\.tipo === 'copiarAtaque' \? 'escolhaCopiarAtaque'/);
  assert.match(main, /escolha\?\.tipo === 'alvoPokemonMulti' \? 'escolhaAlvosMulti'/);
  assert.match(main, /o\.carta \? `\$\{nomeCarta\(o\.carta\)\} — \$\{o\.nome\}` : o\.nome/);
  assert.equal((battleSrc.match(/textoChave: 'escolhaCopiarAtaque'/g) || [])
    .length, 4);
  assert.match(battleSrc, /textoChave: 'escolhaBloquearAtaque'/);
  assert.match(battleSrc, /textoChave: 'escolhaAlvosDano'/);
  assert.match(battleSrc, /textoChave: 'escolhaAlvosEmbaralhar'/);
  assert.match(battleSrc, /textoChave: 'escolhaAlvosContadores'/);
  // Modo-alvo: faixa mostra a ação (usar {carta} / recuar).
  assert.match(main, /titulo: tr\('escolhaAlvoCarta'/);
  assert.match(main, /titulo: tr\('escolhaRecuar'\)/);
  // Gatilho ao mover identifica carta/habilidade.
  assert.equal((battleSrc.match(
    /carta: inst\.id, opcoes: \['usar', 'pular'\]/g) || []).length, 5);
  assert.match(main, /escolhaUsarHabilidadeNome/);

  // Motor: bloquear ataque traz carta+nome e título próprio.
  let state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].ativo = inst('me03-059', {
    energias: [{ id: 'mee-008', tipo: 'Metal' }],
  });
  const r = attack(state, 0, 0, {});
  assert.equal(r.precisaEscolha?.tipo, 'copiarAtaque');
  assert.equal(r.precisaEscolha.textoChave, 'escolhaBloquearAtaque');
  assert.equal(r.precisaEscolha.min, 1);
  assert.ok(r.precisaEscolha.opcoes.every(
    (o) => o.carta === basico && o.nome));

  // Motor: dano em até 2 traz título de dano, não "cartas".
  state = batalha();
  state.jogadorAtual = 0;
  campo(state);
  state.jogadores[0].ativo = inst('sv06-106', {
    energias: [{ id: 'mee-003', tipo: 'Water' },
      { id: 'mee-001', tipo: 'Grass' }, { id: 'mee-002', tipo: 'Fire' }],
  });
  state.jogadores[1].banco = [inst(basico)];
  // 1.7: antes dos alvos, escolhe quais 2 Energias descarta.
  const rEnergia = attack(state, 0, 1, {});
  assert.equal(rEnergia.precisaEscolha?.tipo, 'descartarEnergiaSi');
  assert.equal(rEnergia.precisaEscolha.max, 2);
  const r2 = attack(state, 0, 1, { fila: [[1, 2]] });
  assert.equal(r2.precisaEscolha?.tipo, 'alvoPokemonMulti');
  assert.equal(r2.precisaEscolha.textoChave, 'escolhaAlvosDano');
});

test('rótulos novos nas 6 línguas', () => {
  const chaves = ['escolhaReordenarTopo', 'escolhaOrdenarBuscaTopo',
    'escolhaDescartarTopo', 'escolhaReordenarTopoOponente',
    'escolhaAlvo', 'escolhaAlvoSeu', 'escolhaAlvoOponente',
    'escolhaAlvoBancoSeu', 'escolhaAlvoBancoOponente',
    'escolhaAlvoAtivoSeu', 'escolhaAlvoAtivoOponente',
    'escolhaCopiarAtaque', 'escolhaBloquearAtaque', 'escolhaAlvosMulti',
    'escolhaAlvosDano', 'escolhaAlvosEmbaralhar',
    'escolhaAlvosContadores', 'escolhaMoverEnergiaKO',
    'escolhaMoverEnergiaKOGen', 'escolhaBuscarAoNocaute',
    'escolhaPowerglass', 'escolhaPowerglassEnergia',
    'escolhaUsarHabilidadeNome'];
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of chaves) {
      assert.ok(STRINGS[lang][chave], `${lang} ${chave}`);
    }
  }
  // UI dos pendentes novos ligada (modal + faixa com Pular).
  assert.match(main, /'buscarAoNocaute', 'powerglassEnergia'/);
  assert.match(main, /data-pendente-valor="pular"/);
  assert.match(main, /data-pendente-valor="usar"/);
  assert.match(main, /resolvePending\(state, selecao\)/);
});
