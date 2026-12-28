// Auditoria previneEfeitos × fonte do efeito (2026-12-28, frente
// aberta na rodada das condições): a função global misturava fontes
// p/ efeitos que NÃO são condição (~70 chamadores em
// runActionsInterna + contadores em aplicarDano). Achados:
//  F1 Passivas só-de-ataque (previneEfeitos Empoleon ex me02-070/
//     Skeledirge sv08-031/Cover Fossil sv07-129, previneDanoEfeitos
//     Banco/BancoSeus/BasicoNome) bloqueavam descarte de Energia,
//     contadores etc. vindos de Habilidade/Item/Apoiador/Estádio.
//  F2 Hide 'n' Sneak (ataques+Habilidades, me05-005) bloqueava
//     Item/Apoiador/Estádio.
//  F3 Passivas de Habilidade (Mega Clefable ex me03-031), Item/
//     Apoiador (Cetitan ex sv10-065/Fraxure sv06.5-045) e Apoiador
//     (Sail Fossil me03-069) NÃO bloqueavam efeito não-condição da
//     fonte certa (só condição e, morto, contadores em aplicarDano).
//  F4 Efeito temporário previneDanoEfeitos ("prevent all damage
//     from and effects of attacks", moeda) só prevenia o dano.
//  F5 Contadores de Habilidade fora de runActions (contra-ataque,
//     checkup Froslass/Tyranitar, gatilhos ao evoluir/mover/anexar)
//     ignoravam prevenção de Habilidade e/ou eram tratados como
//     ataque (ctx do ataque repassado ao contra-ataque).
// Regra: cada prevenção vale só p/ a fonte do texto e só contra
// efeito do oponente; Estádio/Ferramenta/Energia não são barrados
// por nenhuma dessas passivas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, useAbility, useStadium, attack,
  endTurn,
} from '../jogo/js/core/battle.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `p${seq++}`, id, dano: 0, pilha: [], energias: [],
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
const basico = Object.values(cards)
  .find((c) => c.category === 'Pokemon' && c.stage === 'Basic' &&
    !(c.abilities || []).length && (c.hp || 0) >= 200).id;
const energiaBasica = { id: 'mee-001', tipo: 'Grass', quantidade: 1 };

function sintetico(state, id, opts = {}) {
  state.cards[id] = {
    id, name: opts.name || id, category: 'Pokemon',
    types: opts.types || ['Colorless'], stage: opts.stage || 'Basic',
    hp: opts.hp || 300, weaknesses: [], resistances: [],
    abilities: opts.abilities || [],
    attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 0 }],
    retreat: 1,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}
const passivaEff = (passiva) => ({
  habilidades: [{ tipo: 'passiva', passiva, acoes: [] }],
});
// Defensor sintético com a passiva dada, 1 Energia Básica anexada.
function defensorCom(state, passiva, extra = {}) {
  sintetico(state, 'sint-def', {
    abilities: [{ name: 'Prev' }], eff: passivaEff(passiva), ...extra,
  });
  return inst('sint-def', { energias: [{ ...energiaBasica }] });
}
// Aplica 1 ação ao Defensor (jogador 1) vinda da fonte dada
// (jogador 0). Retorna o Defensor.
function aplicarFonte(state, fonte, acao, defensor, escolhas = {}) {
  sintetico(state, 'sint-fonte', {
    abilities: [{ name: 'Fonte' }],
    eff: {
      habilidades: [{ tipo: 'ativada', acoes: [acao] }],
      ataques: { 0: { acoes: [acao] } },
    },
  });
  const fonteInst = inst('sint-fonte',
    fonte === 'ataqueEspecial'
      ? { energias: [{ id: 'sv05-161', tipo: 'Colorless', quantidade: 1 }] }
      : {});
  state.jogadores[0].ativo = fonteInst;
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = defensor;
  if (fonte === 'habilidade') {
    const r = useAbility(state, 0, fonteInst.uid, 0, escolhas);
    assert.equal(r.ok, true, JSON.stringify(r));
  } else if (fonte === 'ataque' || fonte === 'ataqueEspecial') {
    assert.equal(attack(state, 0, 0, escolhas).ok, true);
  } else if (fonte === 'item' || fonte === 'apoiador') {
    state.cards['sint-treinador'] = {
      id: 'sint-treinador', name: 'Sint', category: 'Trainer',
      trainerType: fonte === 'item' ? 'Item' : 'Supporter',
    };
    state.effects['sint-treinador'] = { treinador: { acoes: [acao] } };
    state.jogadores[0].mao = ['sint-treinador'];
    const r = playTrainer(state, 0, 0, escolhas);
    assert.equal(r.ok, true, JSON.stringify(r));
  } else if (fonte === 'estadio') {
    state.cards['sint-estadio'] = {
      id: 'sint-estadio', name: 'Sint', category: 'Trainer',
      trainerType: 'Stadium',
    };
    state.effects['sint-estadio'] = { treinador: { ativavel: true, acoes: [acao] } };
    state.estadio = 'sint-estadio';
    assert.equal(useStadium(state, 0, {}).ok, true);
  }
  return defensor;
}
const DESCARTA = { tipo: 'descartarEnergiaDefensor' };
const CONTADORES = { tipo: 'contadoresAtivoOponente', n: 2 };
// true = efeito prevenido (Energia continua / sem contadores).
function prevenido(passiva, fonte, acao = DESCARTA) {
  const state = batalha();
  const def = defensorCom(state, passiva);
  aplicarFonte(state, fonte, acao, def);
  return acao === DESCARTA ? def.energias.length === 1 : def.dano === 0;
}

test('cobertura: toda passiva previne* dos dados tem fonte conhecida', () => {
  const conhecidas = new Set([
    'previneEfeitos', 'previneEfeitosAtaqueHabilidade',
    'previneEfeitosHabilidades', 'previneEfeitosItemApoiador',
    'previneEfeitosApoiador', 'previneEfeitosBasicoNome',
    'previneDanoEfeitosBanco', 'previneDanoEfeitosBancoSeus',
    'previneDanoEfeitosDeMarcador', 'previneDanoEfeitosDeComEnergiaEspecial',
    'ativoPrevineEfeitosApoiadorTodos',
  ]);
  for (const [id, eff] of Object.entries(effects)) {
    for (const h of eff?.habilidades || []) {
      const p = (h.passiva || '').split(':')[0];
      if (/previne.*[Ee]feitos/.test(p)) {
        assert.ok(conhecidas.has(p), `${id}: passiva sem fonte mapeada ${p}`);
      }
    }
  }
  // IDs reais de cada família (texto EN conferido na auditoria).
  const familia = {
    previneEfeitos: ['me02-070', 'sv08-031', 'sv07-129'],
    previneEfeitosAtaqueHabilidade: ['me05-005', 'me05-033'],
    previneEfeitosHabilidades: ['me03-031', 'mep-072'],
    previneEfeitosItemApoiador: ['sv10-065', 'sv06.5-045'],
    previneEfeitosApoiador: ['me03-069'],
    previneDanoEfeitosBancoSeus: ['sv05-024'],
  };
  for (const [p, ids] of Object.entries(familia)) {
    for (const id of ids) {
      assert.ok((effects[id]?.habilidades || [])
        .some((h) => h.passiva === p), `${id} sem ${p}`);
    }
  }
});

test('F1 só-ataque: barra ataque, não Habilidade/Item/Apoiador/Estádio', () => {
  for (const acao of [DESCARTA, CONTADORES]) {
    assert.equal(prevenido('previneEfeitos', 'ataque', acao), true);
    for (const fonte of ['habilidade', 'item', 'apoiador', 'estadio']) {
      assert.equal(prevenido('previneEfeitos', fonte, acao), false,
        `${fonte} não devia ser barrada`);
    }
  }
});

test('F2 Hide n Sneak: barra ataque+Habilidade, não Treinador/Estádio', () => {
  for (const acao of [DESCARTA, CONTADORES]) {
    assert.equal(prevenido('previneEfeitosAtaqueHabilidade', 'ataque', acao), true);
    assert.equal(prevenido('previneEfeitosAtaqueHabilidade', 'habilidade', acao), true);
    for (const fonte of ['item', 'apoiador', 'estadio']) {
      assert.equal(prevenido('previneEfeitosAtaqueHabilidade', fonte, acao), false);
    }
  }
});

test('F3 Habilidades/Item-Apoiador/Apoiador barram a própria fonte', () => {
  for (const acao of [DESCARTA, CONTADORES]) {
    assert.equal(prevenido('previneEfeitosHabilidades', 'habilidade', acao), true);
    assert.equal(prevenido('previneEfeitosHabilidades', 'ataque', acao), false);
    assert.equal(prevenido('previneEfeitosHabilidades', 'item', acao), false);
    assert.equal(prevenido('previneEfeitosItemApoiador', 'item', acao), true);
    assert.equal(prevenido('previneEfeitosItemApoiador', 'apoiador', acao), true);
    assert.equal(prevenido('previneEfeitosItemApoiador', 'habilidade', acao), false);
    assert.equal(prevenido('previneEfeitosItemApoiador', 'ataque', acao), false);
    assert.equal(prevenido('previneEfeitosApoiador', 'apoiador', acao), true);
    assert.equal(prevenido('previneEfeitosApoiador', 'item', acao), false);
    assert.equal(prevenido('previneEfeitosApoiador', 'habilidade', acao), false);
  }
});

test('F1 Banco/BancoSeus/BasicoNome/Marcador/EnergiaEspecial: só ataque', () => {
  // Alvo no Banco (Ativo sem Energia não é alvo do descarte).
  const alvoBanco = (passiva, fonte, holderPassiva = null, nomeAlvo) => {
    const state = batalha();
    sintetico(state, 'sint-alvo', {
      name: nomeAlvo || 'Alvo', abilities: [{ name: 'Prev' }],
      eff: passivaEff(passiva),
    });
    const alvo = inst('sint-alvo', { energias: [{ ...energiaBasica }] });
    state.jogadores[1].banco = [alvo];
    if (holderPassiva) {
      sintetico(state, 'sint-holder', {
        abilities: [{ name: 'Holder' }], eff: passivaEff(holderPassiva),
      });
      state.jogadores[1].banco.push(inst('sint-holder'));
    }
    const ativoSemEnergia = inst(basico);
    aplicarFonte(state, fonte,
      { tipo: 'descartarEnergiaPokemonOponente' }, ativoSemEnergia,
      { fila: [[alvo.uid], [0]] });
    return alvo.energias.length === 1;
  };
  assert.equal(alvoBanco('previneDanoEfeitosBanco', 'ataque'), true);
  assert.equal(alvoBanco('previneDanoEfeitosBanco', 'habilidade'), false);
  assert.equal(alvoBanco('previneDanoEfeitosBanco', 'item'), false);
  assert.equal(alvoBanco('semPassiva', 'ataque',
    'previneDanoEfeitosBancoSeus'), true);
  assert.equal(alvoBanco('semPassiva', 'habilidade',
    'previneDanoEfeitosBancoSeus'), false);
  assert.equal(alvoBanco('semPassiva', 'ataque',
    "previneEfeitosBasicoNome:Team Rocket's",
    "Team Rocket's Alvo"), true);
  assert.equal(alvoBanco('semPassiva', 'apoiador',
    "previneEfeitosBasicoNome:Team Rocket's",
    "Team Rocket's Alvo"), false);
  // Marcador Tera / Energia Especial no atacante: só ataque.
  const comMarcador = (fonte) => {
    const state = batalha();
    const def = defensorCom(state, 'previneDanoEfeitosDeMarcador:Tera');
    state.markers['sint-fonte'] = ['Tera'];
    aplicarFonte(state, fonte, DESCARTA, def);
    return def.energias.length === 1;
  };
  assert.equal(comMarcador('ataque'), true);
  assert.equal(comMarcador('habilidade'), false);
  assert.equal(prevenido('previneDanoEfeitosDeComEnergiaEspecial',
    'ataqueEspecial'), true);
  assert.equal(prevenido('previneDanoEfeitosDeComEnergiaEspecial',
    'ataque'), false);
  assert.equal(prevenido('previneDanoEfeitosDeComEnergiaEspecial',
    'habilidade'), false);
});

test('Mist Energy e efeito temporário: só efeitos de ataque', () => {
  for (const fonte of ['ataque', 'habilidade', 'item']) {
    const state = batalha();
    sintetico(state, 'sint-def', {});
    const def = inst('sint-def', {
      energias: [{ id: 'sv05-161', tipo: 'Colorless', quantidade: 1 }],
    });
    aplicarFonte(state, fonte, DESCARTA, def);
    assert.equal(def.energias.length === 1, fonte === 'ataque',
      `Mist × ${fonte}`);
  }
  for (const fonte of ['ataque', 'habilidade', 'item']) {
    const state = batalha();
    sintetico(state, 'sint-def', {});
    const def = inst('sint-def', {
      energias: [{ ...energiaBasica }],
      efeitos: [{ tipo: 'previneDanoEfeitos',
        expiraContagem: state.contagemTurnos + 1 }],
    });
    aplicarFonte(state, fonte, DESCARTA, def);
    assert.equal(def.energias.length === 1, fonte === 'ataque',
      `previneDanoEfeitos × ${fonte}`);
  }
});

test('ApoiadorTodos: barra Apoiador nos seus, não Item/Habilidade', () => {
  for (const fonte of ['apoiador', 'item', 'habilidade']) {
    const state = batalha();
    sintetico(state, 'sint-holder', {
      abilities: [{ name: 'Holder' }],
      eff: passivaEff('ativoPrevineEfeitosApoiadorTodos'),
    });
    sintetico(state, 'sint-alvo', {});
    const alvo = inst('sint-alvo', { energias: [{ ...energiaBasica }] });
    state.jogadores[1].banco = [alvo];
    const holder = inst('sint-holder', { energias: [{ ...energiaBasica }] });
    aplicarFonte(state, fonte,
      { tipo: 'descartarEnergiaPokemonOponente' }, holder,
      { fila: [[alvo.uid], [0]] });
    // Alvo é o Banco: protegido pela mesma regra (_previneApoiadorPara).
    assert.equal(alvo.energias.length === 1, fonte === 'apoiador', fonte);
  }
});

test('F5 contra-ataque é Habilidade: Empoleon toma, Hide/Clefable não', () => {
  const contra = (passivaAtacante) => {
    const state = batalha();
    sintetico(state, 'sint-atk', {
      abilities: [{ name: 'Prev' }], eff: passivaEff(passivaAtacante),
      attacks: [{ name: 'Hit', cost: [], damage: 40 }],
    });
    const atk = inst('sint-atk');
    state.jogadores[0].ativo = atk;
    state.jogadores[0].banco = [];
    state.jogadores[1].ativo = inst('me06-050'); // Sandslash contraAtaque3
    state.jogadores[1].banco = [];
    assert.equal(attack(state, 0, 0, {}).ok, true);
    return atk.dano;
  };
  assert.equal(contra('previneEfeitos'), 30);
  assert.equal(contra('previneEfeitosAtaqueHabilidade'), 0);
  assert.equal(contra('previneEfeitosHabilidades'), 0);
});

test('F5 checkup Froslass é Habilidade: Hide não toma, Empoleon toma', () => {
  const checkup = (defId) => {
    const state = batalha();
    state.jogadores[0].ativo = inst(defId);
    state.jogadores[0].banco = [];
    state.jogadores[1].ativo = inst(basico);
    state.jogadores[1].banco = [inst('sv06-053')]; // Froslass
    assert.equal(endTurn(state, 0).ok, true);
    return state.jogadores[0].ativo.dano;
  };
  assert.equal(checkup('me05-033'), 0); // Hide 'n' Sneak
  assert.equal(checkup('me03-031'), 0); // Mega Clefable ex
  assert.equal(checkup('me02-070'), 10); // Empoleon ex (só ataque)
});

test('dano direto de Habilidade/Item é efeito; dano de ataque não', () => {
  const DANO = { tipo: 'danoUmOponente', n: 50 };
  const dano = (passiva, fonte) => {
    const state = batalha();
    const def = defensorCom(state, passiva);
    aplicarFonte(state, fonte, DANO, def, { fila: [[def.uid]] });
    return def.dano;
  };
  assert.equal(dano('previneEfeitosHabilidades', 'habilidade'), 0);
  assert.equal(dano('previneEfeitosItemApoiador', 'item'), 0);
  assert.equal(dano('previneEfeitosApoiador', 'apoiador'), 0);
  assert.equal(dano('previneEfeitos', 'habilidade'), 50);
  assert.equal(dano('previneEfeitos', 'ataque'), 50);
});
