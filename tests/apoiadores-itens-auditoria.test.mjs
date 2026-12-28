// Auditoria Apoiadores + Itens do catálogo Padrão (2026-12-28):
// 364 cartas (226 Apoiadores + 138 Itens, 173 textos únicos)
// confrontadas com texto EN, codificação e motor. Achados travados:
//  A1 Boxed Order morta: ação terminaTurno sem case no motor
//     (validador só procurava o nome como substring).
//  A2 Dragon Elixir curava Banco Dragão (texto: só o Ativo).
//  A3 Philippe não anexava no Ativo Metal ("1 of your" inclui).
//  A4 Rosa não enxergava 128 cartas stage "Stage 2" (com espaço).
//  A5 Prime Catcher trocava só o seu sem Banco do oponente
//     ("If you do"); Surfer comprava sem trocar; Lucian comprava
//     com as duas mãos vazias.
//  A6 Tool Scrapper ignorava 2º slot e obrigava descartar a 2ª;
//     Eri obrigava descartar 2 Itens ("up to 2" = 1..2).
//  A7 Ruffian exigia Ferramenta E Energia Especial juntas.
//  A8 Ogre's Mask pegava o 1º Ogerpon ex sem escolha; Bother-Bot
//     revirava sempre o Prêmio [0] e não virava com mão vazia.
//  A9 Mínimos de escolha: "up to X" em Treinador é 1..X (Perrin,
//     Gwynn, Hassel, Cassiopeia, Crispin, Brilliant Blender);
//     obrigatório sem "up to" também (Ciphermaniac, Explorer,
//     Waitress, Grimsley, Tyme, Hand Trimmer).
//  A10 Treinador sem efeito público conhecido era jogável e
//     descartado sem fazer nada (regra: não pode jogar).
//  A11 Trocar p/ o Banco não limpava efeitos de ataque
//     ("can't attack" etc. voltavam com o Pokémon).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, treinadorSemAlvoGeral,
} from '../jogo/js/core/battle.js';
import {
  cartaSemSuporte, efeitoTemOrfao, efeitoTemParametroVazado,
} from '../jogo/js/core/effects.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `a${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  naoPodeUsar: null, ...extra,
});
function batalha() {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed: 7, nomes: ['Guinsilva', 'IA'],
    iaA: false, iaB: true,
  });
  for (const i of [0, 1]) {
    setupChooseActive(state, i, state.jogadores[i].mao
      .findIndex((id) => isBasicPokemon(state, id)));
  }
  startBattle(state);
  state.cards = { ...cards };
  state.effects = { ...effects };
  state.markers = { ...(markers.cartas || markers) };
  state.jogadorAtual = 0;
  state.primeiroJogador = 0;
  for (const p of state.jogadores) p.turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
function sintetico(state, id, opts = {}) {
  state.cards[id] = {
    id, name: opts.name || id, category: 'Pokemon',
    types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
    hp: opts.hp || 300, weaknesses: [], resistances: [],
    abilities: [], attacks: [{ name: 'Hit', cost: [], damage: 40 }],
    retreat: 1, suffix: opts.suffix,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}
const energiaBasica = (tipo) => Object.keys(cards)
  .find((id) => cards[id].name === `${tipo} Energy`);
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return state;
}
function jogar(state, id, choices) {
  state.jogadores[0].mao = [id, ...state.jogadores[0].mao
    .filter((x) => x !== id)];
  return playTrainer(state, 0, 0, choices);
}

// ---------- Cobertura da família ----------
test('cobertura: 364 cartas Padrão codificadas, sem órfão, ação com case', () => {
  const familia = Object.entries(cards).filter(([, c]) =>
    c.category === 'Trainer' && c.legal?.standard &&
    ['Supporter', 'Item'].includes(c.trainerType));
  assert.equal(familia.length, 364);
  for (const [id, c] of familia) {
    const eff = effects[id];
    assert.ok(eff?.treinador || eff?.fossil, `${id} ${c.name} sem código`);
    assert.equal(cartaSemSuporte(eff), false, `${id} ${c.name}`);
    assert.equal(efeitoTemOrfao(eff), false, `${id} ${c.name}`);
    assert.equal(efeitoTemParametroVazado(eff), false, `${id} ${c.name}`);
    const coletar = (no) => {
      if (Array.isArray(no)) return no.forEach(coletar);
      if (!no || typeof no !== 'object') return;
      if (no.tipo) {
        assert.ok(battleSrc.includes(`case '${no.tipo}':`),
          `${id} ${c.name}: ação ${no.tipo} sem case no motor`);
      }
      Object.values(no).forEach(coletar);
    };
    coletar(eff.treinador?.acoes);
  }
});

test('A1 Boxed Order busca 2 Itens e encerra o turno', () => {
  const state = batalha();
  sintetico(state, 'x-atk'); sintetico(state, 'x-def');
  campo(state, 'x-atk', 'x-def');
  state.jogadores[0].deck = ['me01-131', 'me01-130', 'x-atk'];
  const r = jogar(state, 'sv05-143', { fila: [[0, 1]] });
  assert.equal(r.ok, true);
  assert.ok(state.jogadores[0].mao.includes('me01-131'));
  assert.ok(state.jogadores[0].mao.includes('me01-130'));
  assert.notEqual(state.jogadorAtual, 0, 'turno encerrou');
});

test('A2 Dragon Elixir só cura o Ativo Dragão', () => {
  const state = batalha();
  sintetico(state, 'x-dragao', { types: ['Dragon'] });
  sintetico(state, 'x-def');
  campo(state, 'x-def', 'x-def');
  state.jogadores[0].banco = [inst('x-dragao', { dano: 50 })];
  // Só Banco Dragão ferido: sem alvo, bloqueia.
  assert.equal(jogar(state, 'sv08-172').ok, false);
  // Ativo Dragão ferido: cura ele, não o Banco.
  state.jogadores[0].ativo = inst('x-dragao', { dano: 80 });
  const r = jogar(state, 'sv08-172', { fila: [[state.jogadores[0].ativo.uid]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.dano, 20);
  assert.equal(state.jogadores[0].banco[0].dano, 50);
});

test('A3 Philippe anexa no Ativo Metal e pode parar em 1', () => {
  const state = batalha();
  sintetico(state, 'x-metal', { types: ['Metal'] });
  sintetico(state, 'x-def');
  campo(state, 'x-metal', 'x-def');
  const metal = energiaBasica('Metal');
  state.jogadores[0].descarte = [metal, metal];
  const uid = state.jogadores[0].ativo.uid;
  const r1 = jogar(state, 'me04-079', { fila: [[uid]] });
  assert.equal(r1.precisaEscolha?.min, 0, '2ª Energia é opcional');
  const r = jogar(state, 'me04-079', { fila: [[uid], []] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.energias.length, 1);
});

test('A4 Rosa enxerga Stage 2 com espaço e para em 1 Energia', () => {
  const state = batalha();
  sintetico(state, 'x-s2', { stage: 'Stage 2' });
  sintetico(state, 'x-def');
  campo(state, 'x-s2', 'x-def');
  const fogo = energiaBasica('Fire');
  state.jogadores[0].descarte = [fogo, fogo, fogo];
  state.jogadores[0].premios = ['x-def', 'x-def', 'x-def', 'x-def'];
  state.jogadores[1].premios = ['x-def', 'x-def'];
  const uid = state.jogadores[0].ativo.uid;
  const r = jogar(state, 'me03-084', { fila: [[uid], [0]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.energias.length, 1);
});

test('A5 Prime Catcher: sem Banco do oponente não troca o seu', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-b'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  state.jogadores[0].banco = [inst('x-b')];
  assert.equal(jogar(state, 'sv05-157').ok, false,
    'sem Banco do oponente é sem efeito');
  assert.equal(state.jogadores[0].ativo.id, 'x-a');
  // Com Banco dos dois lados: troca os dois.
  state.jogadores[1].banco = [inst('x-b')];
  const r = jogar(state, 'sv05-157', { fila: [
    [state.jogadores[1].banco[0].uid],
    [state.jogadores[0].banco[0].uid],
  ] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.id, 'x-b');
  assert.equal(state.jogadores[1].ativo.id, 'x-b');
});

test('A5 Surfer sem Banco não compra; Lucian mãos vazias não compra', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  state.jogadores[0].mao = ['sv08-187'];
  assert.equal(playTrainer(state, 0, 0).ok, false);
  assert.deepEqual(state.jogadores[0].mao, ['sv08-187']);
  state.jogadores[0].mao = ['sv06-157'];
  state.jogadores[1].mao = [];
  assert.equal(playTrainer(state, 0, 0).ok, false);
});

test('A6 Tool Scrapper alcança 2º slot e para em 1; Eri para em 1', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  const alvo = state.jogadores[1].ativo;
  alvo.ferramenta = 'me01-131'; alvo.ferramenta2 = 'me01-130';
  const r1 = jogar(state, 'me04-115', { fila: [[`${alvo.uid}:ferramenta2`]] });
  assert.equal(r1.precisaEscolha?.min, 0, '2ª Ferramenta opcional');
  const r = jogar(state, 'me04-115',
    { fila: [[`${alvo.uid}:ferramenta2`], []] });
  assert.equal(r.ok, true);
  assert.equal(alvo.ferramenta2, null);
  assert.equal(alvo.ferramenta, 'me01-131');
  // Eri: 2 Itens na mão do oponente, descarta só 1.
  state.jogadores[1].mao = ['me01-131', 'me01-130'];
  const r2 = jogar(state, 'sv05-146', { fila: [[0]] });
  assert.equal(r2.precisaEscolha?.min, 0, '2º Item opcional');
  const r3 = jogar(state, 'sv05-146', { fila: [[0], []] });
  assert.equal(r3.ok, true);
  assert.equal(state.jogadores[1].mao.length, 1);
});

test('A7 Ruffian descarta só Ferramenta ou só Energia Especial', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  const alvo = state.jogadores[1].ativo;
  alvo.ferramenta = 'me01-131';
  let r = jogar(state, 'sv09-157', { fila: [[alvo.uid]] });
  assert.equal(r.ok, true);
  assert.equal(alvo.ferramenta, null);
  // Só Energia Especial (sem Ferramenta).
  const especial = Object.keys(cards).find((id) =>
    cards[id].category === 'Energy' &&
    !cards[id].name.startsWith('Basic '));
  alvo.energias = [{ id: especial }];
  state.jogadores[0].apoiadorUsado = false;
  r = jogar(state, 'sv09-157', { fila: [[alvo.uid], [0]] });
  assert.equal(r.ok, true);
  assert.equal(alvo.energias.length, 0);
});

test('A8 Ogre\'s Mask escolhe o Ogerpon ex; Bother-Bot vira o próximo', () => {
  const state = batalha();
  campo(state, 'sv06-025', 'sv06-025');
  state.jogadores[0].descarte = ['sv06-025', 'sv06-064'];
  const r1 = jogar(state, 'sv06-159');
  assert.equal(r1.precisaEscolha?.opcoes?.length, 2,
    'escolha do Ogerpon ex do descarte');
  const r = jogar(state, 'sv06-159',
    { fila: [[1], [state.jogadores[0].ativo.uid]] });
  assert.equal(r.ok, true);
  assert.equal(state.jogadores[0].ativo.id, 'sv06-064');
  // Bother-Bot: 2ª cópia vira outro Prêmio; mão vazia ainda vira.
  const s2 = batalha();
  sintetico(s2, 'x-a'); sintetico(s2, 'x-def');
  campo(s2, 'x-a', 'x-def');
  s2.jogadores[1].premios = ['x-a', 'x-a', 'x-a'];
  s2.jogadores[1].premiosVirados = [0];
  s2.jogadores[1].mao = [];
  const r2 = jogar(s2, 'sv10-172');
  assert.equal(r2.ok, true);
  assert.deepEqual([...s2.jogadores[1].premiosVirados].sort(), [0, 1]);
});

test('A9 mínimos: up to/obrigatório exigem pelo menos 1', () => {
  const casos = [];
  const novo = (fn) => { const s = batalha(); fn(s); return s; };
  // Perrin: revelar até 2 da mão = 1..2
  casos.push(['Perrin', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].mao = ['sv06-160', 'x-a', 'x-a'];
    s.jogadores[0].deck = ['x-a'];
  }), 'sv06-160', 1]);
  // Gwynn: descartar até 2 = 1..2
  casos.push(['Gwynn', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].mao = ['me05-078', 'x-a', 'x-a'];
  }), 'me05-078', 1]);
  // Ciphermaniac: buscar 2 = exatamente 2
  casos.push(['Ciphermaniac', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].deck = ['x-a', 'x-a', 'x-a'];
  }), 'sv05-145', 2]);
  // Explorer: pegar 2 do topo = exatamente 2
  casos.push(['Explorer', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].deck = ['x-a', 'x-a', 'x-a', 'x-a', 'x-a', 'x-a'];
  }), 'sv05-147', 2]);
  // Hassel: até 3 sem "may" = 1..3
  casos.push(['Hassel', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].deck = ['x-a', 'x-a', 'x-a', 'x-a', 'x-a', 'x-a',
      'x-a', 'x-a'];
    s.jogadores[0].koNoUltimoTurnoOponente = true;
  }), 'sv06-151', 1]);
  // Cassiopeia: buscar qualquer carta até 2 = 1..2 (última carta)
  casos.push(['Cassiopeia', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].mao = ['sv06.5-056'];
    s.jogadores[0].deck = ['x-a', 'x-a'];
  }), 'sv06.5-056', 1]);
  // Crispin: até 2 tipos diferentes = 1..2
  casos.push(['Crispin', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].deck = [energiaBasica('Fire'), energiaBasica('Water')];
  }), 'sv07-133', 1]);
  // Brilliant Blender: até 5 = 1..5
  casos.push(['Blender', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].deck = ['x-a', 'x-a'];
  }), 'sv08-164', 1]);
  // Tyme: escolher Pokémon da mão é obrigatório
  casos.push(['Tyme', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[0].mao = ['sv08-190', 'x-a'];
  }), 'sv08-190', 1]);
  // Hand Trimmer: descartar até 5 é obrigatório
  casos.push(['Hand Trimmer', novo((s) => {
    sintetico(s, 'x-a'); sintetico(s, 'x-def'); campo(s, 'x-a', 'x-def');
    s.jogadores[1].mao = ['x-a', 'x-a', 'x-a', 'x-a', 'x-a', 'x-a'];
  }), 'sv05-150', 1]);
  for (const [nome, state, id, min] of casos) {
    const r = jogar(state, id);
    assert.equal(r.precisaEscolha?.min, min, nome);
  }
});

test('A10 sem alvo/efeito público bloqueia; oculto/falhável joga', () => {
  const semEfeito = [
    ['Switch sem Banco', 'me01-130', () => {}],
    ['Boss sem Banco do oponente', 'me01-114', () => {}],
    ['Enhanced Hammer sem Especial', 'sv06-148', () => {}],
    ['Tool Scrapper sem Ferramenta', 'me04-115', () => {}],
    ['Energy Switch 1 Pokémon', 'me01-115', (s) => {
      s.jogadores[0].ativo.energias = [{ id: energiaBasica('Fire') }];
    }],
    ['Cheren deck vazio', 'me02.5-258', (s) => {
      s.jogadores[0].deck = [];
    }],
    ['Judge tudo vazio', 'me03-076', (s) => {
      s.jogadores[0].deck = []; s.jogadores[1].deck = [];
      s.jogadores[1].mao = [];
    }],
    ['Poffin Banco cheio', 'me01-167', (s) => {
      sintetico(s, 'x-b');
      s.jogadores[0].banco = Array.from({ length: 5 },
        () => inst('x-b'));
    }],
    ['Hand Trimmer mãos pequenas', 'sv05-150', (s) => {
      s.jogadores[1].mao = ['x-a'];
    }],
    ['Ogre sem Ogerpon no descarte', 'sv06-159', () => {}],
  ];
  for (const [nome, id, prepara] of semEfeito) {
    const state = batalha();
    sintetico(state, 'x-a'); sintetico(state, 'x-def');
    campo(state, 'x-a', 'x-def');
    state.jogadores[0].mao = [id];
    prepara(state);
    assert.equal(playTrainer(state, 0, 0).ok, false, nome);
    assert.ok(state.jogadores[0].mao.includes(id),
      `${nome}: carta continua na mão`);
  }
  // Eri: mão do oponente é oculta — jogável mesmo sem Item lá.
  const s1 = batalha();
  sintetico(s1, 'x-a'); sintetico(s1, 'x-def'); campo(s1, 'x-a', 'x-def');
  s1.jogadores[1].mao = ['x-a'];
  assert.equal(jogar(s1, 'sv05-146', { fila: [] }).ok, true, 'Eri oculta');
  // Ultra Ball: busca especificada pode falhar — jogável.
  const s2 = batalha();
  sintetico(s2, 'x-a'); sintetico(s2, 'x-def'); campo(s2, 'x-a', 'x-def');
  s2.jogadores[0].mao = ['me01-131', 'x-a', 'x-a'];
  s2.jogadores[0].deck = [energiaBasica('Fire')];
  assert.equal(playTrainer(s2, 0, 0, { fila: [[0, 1], []] }).ok, true,
    'busca que falha');
  // Premium Power Pro sem {F} em jogo: modificador de turno jogável.
  const s3 = batalha();
  sintetico(s3, 'x-a'); sintetico(s3, 'x-def'); campo(s3, 'x-a', 'x-def');
  assert.equal(jogar(s3, 'me01-124').ok, true, 'Premium Power');
  // Night Stretcher só com Poké Vital A no descarte: bloqueia.
  const s4 = batalha();
  sintetico(s4, 'x-a'); sintetico(s4, 'x-def'); campo(s4, 'x-a', 'x-def');
  s4.jogadores[0].descarte = ['sv06.5-062'];
  assert.equal(jogar(s4, 'me01-173').ok, false, 'Poké Vital A');
  assert.equal(treinadorSemAlvoGeral(s4, 0, effects['me01-173']), true);
});

test('A11 Switch limpa efeito de ataque ao ir p/ o Banco', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-b'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  const ativo = state.jogadores[0].ativo;
  ativo.condicoes = { queimado: true };
  ativo.naoPodeAtacarAte = 99;
  ativo.naoPodeRecuarAte = 99;
  ativo.efeitos = [{ tipo: 'previneDeEx' }, { tipo: 'semDano' }];
  state.jogadores[0].banco = [inst('x-b')];
  const r = jogar(state, 'me01-130',
    { fila: [[state.jogadores[0].banco[0].uid]] });
  assert.equal(r.ok, true);
  const noBanco = state.jogadores[0].banco[0];
  assert.deepEqual(noBanco.condicoes, {});
  assert.equal(noBanco.naoPodeAtacarAte, -1);
  assert.equal(noBanco.naoPodeRecuarAte, -1);
  assert.deepEqual(noBanco.efeitos, [{ tipo: 'previneDeEx' }],
    'efeito de Apoiador (Acerola) preservado');
});

test('1 Apoiador/turno e proibição no 1º turno de quem começa', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  state.jogadores[0].mao = ['me02.5-258', 'me02.5-258'];
  assert.equal(playTrainer(state, 0, 0).ok, true);
  assert.equal(playTrainer(state, 0, 0).ok, false, '2º Apoiador');
  // 1º turno de quem começa: Apoiador proibido, Carmine libera.
  const s2 = batalha();
  sintetico(s2, 'x-a'); sintetico(s2, 'x-def'); campo(s2, 'x-a', 'x-def');
  s2.jogadores[0].turnosJogados = 1;
  s2.jogadores[0].mao = ['me02.5-258'];
  assert.equal(playTrainer(s2, 0, 0).ok, false, 'Cheren no 1º turno');
  s2.jogadores[0].mao = ['sv06-145', 'x-a'];
  assert.equal(playTrainer(s2, 0, 0).ok, true, 'Carmine libera');
});

test('Blowtorch: custo escolhe qual Energia Básica {R} descartar', () => {
  const state = batalha();
  sintetico(state, 'x-a'); sintetico(state, 'x-def');
  campo(state, 'x-a', 'x-def');
  state.jogadores[1].ativo.ferramenta = 'me01-131';
  const fogo = energiaBasica('Fire');
  const outra = Object.keys(cards).find((id) =>
    id !== fogo && cards[id].name === 'Basic Fire Energy') || fogo;
  state.jogadores[0].mao = ['me02-086', fogo, outra];
  const r = playTrainer(state, 0, 0);
  assert.equal(r.precisaEscolha?.min, 1, 'escolha do custo');
});
