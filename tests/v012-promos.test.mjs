// v0.12 — promos Black Star legais no Padrão (SVP H/I + MEP I/J):
// recorte por marca, 6 línguas com fallback em inglês, imagens reais,
// suporte total, sem pacote, códigos SVP/MEP e mecânicas únicas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attack, attackCost, endTurn, useAbility,
  abilityUsable, useStadium, retreatCost, dampEmJogo, temMarcador,
  hpMax,
} from '../jogo/js/core/battle.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { cardFormats } from '../jogo/js/core/format.js';
import { pickLocalized } from '../jogo/js/core/i18n.js';
import {
  NO_PACK_SETS, isPackSet, rarityKey, sellValue, cardImageUrl,
} from '../jogo/js/core/packs.js';
import {
  CODIGO_PARA_SET, SET_PARA_CODIGO, indiceCatalogo, resolverCarta,
  importarDecklistTexto, exportarDecklistTexto,
} from '../jogo/js/core/competitivos.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) =>
  [l, ler(`../jogo/data/cartas.${l}.json`)]));
const en = catalogos.en;
const efeitos = ler('../jogo/data/efeitos.json');
const colecoes = ler('../jogo/data/colecoes.json');
const marcadores = ler('../jogo/data/marcadores.json');
const decks = ler('../jogo/data/decks-iniciais.json');
const promos = Object.values(en)
  .filter((c) => ['svp', 'mep'].includes(c.setId));
const porMarca = (set, marca) => promos
  .filter((c) => c.setId === set && c.regulationMark === marca).length;

test('recorte H/I/J: SVP 105 (H79+I26), MEP 118 (I38+J80), nenhuma G', () => {
  assert.equal(porMarca('svp', 'H'), 79);
  assert.equal(porMarca('svp', 'I'), 26);
  assert.equal(porMarca('mep', 'I'), 38);
  assert.equal(porMarca('mep', 'J'), 80);
  assert.equal(promos.length, 223);
  assert.equal(promos.some((c) => c.regulationMark === 'G'), false);
  assert.equal(en['svp-500'], undefined);
  assert.equal(en['mep-Museum'], undefined);
  // A marca 'j' minúscula da fonte foi corrigida.
  assert.equal(en['mep-051'].name, 'Oshawott');
  assert.equal(en['mep-051'].regulationMark, 'J');
  assert.equal(en['mep-051'].legal.standard, true);
  // HP conferido na imagem real (TCGdex trazia 50).
  assert.equal(en['svp-190'].hp, 70);
  for (const lang of LINGUAS) {
    assert.equal(Object.keys(catalogos[lang]).length, 3471, lang);
    assert.deepEqual(Object.keys(catalogos[lang]).sort(),
      Object.keys(en).sort(), lang);
  }
});

test('colecoes.json: me06 continua primeiro; svp/mep com total do recorte', () => {
  assert.equal(colecoes[0].id, 'me06');
  assert.deepEqual(colecoes.map((c) => c.id), [
    'me06', '30th', '30th-c', 'me05', 'me04', 'me03', 'me02.5', 'me02',
    'me01', 'mep', 'sv10.5b', 'sv10.5w', 'sv10', 'sv09', 'sv08.5',
    'sv08', 'sv07', 'sv06.5', 'sv06', 'sv05', 'svp',
  ]);
  assert.equal(colecoes.find((c) => c.id === 'svp').totalCartas, 105);
  assert.equal(colecoes.find((c) => c.id === 'mep').totalCartas, 118);
});

test('formato Padrão e suporte total nas 6 línguas', () => {
  assert.ok(promos.every((c) => cardFormats(c).padrao));
  assert.ok(promos.every((c) => c.rarity === 'Promo'));
  for (const lang of LINGUAS) {
    const sem = Object.values(catalogos[lang])
      .filter((c) => cartaSemSuporte(c, efeitos));
    assert.deepEqual(sem.map((c) => c.id), [], lang);
  }
});

test('fallback em inglês gravado: mesmos ids, pickLocalized não quebra', () => {
  // Entrada idêntica à inglesa = carta ausente na língua na TCGdex.
  const esperado = {
    'pt-BR': 41, es: 27, fr: 7, de: 41, it: 43,
  };
  for (const [lang, n] of Object.entries(esperado)) {
    const identicas = promos.filter((c) =>
      JSON.stringify(catalogos[lang][c.id]) === JSON.stringify(c));
    assert.equal(identicas.length, n, lang);
  }
  for (const lang of LINGUAS) {
    for (const c of promos) {
      const picked = pickLocalized(catalogos, c.id, lang);
      assert.ok(picked?.card, `${lang} ${c.id}`);
      assert.equal(picked.card.id, c.id);
    }
  }
});

test('imagens reais em todas as promos e línguas', () => {
  for (const lang of LINGUAS) {
    for (const c of promos) {
      const localizada = catalogos[lang][c.id];
      assert.ok(localizada.image, `${lang} ${c.id} sem imagem`);
      assert.match(cardImageUrl(localizada), /^https:\/\//,
        `${lang} ${c.id}`);
    }
  }
  const host = (c) => new URL(c.image).hostname;
  const contar = (h) => promos.filter((c) => host(c) === h).length;
  assert.equal(contar('assets.tcgdex.net'), 79);
  assert.equal(contar('limitlesstcg.nyc3.cdn.digitaloceanspaces.com'), 137);
  assert.equal(contar('images.pokemontcg.io'), 1);
  assert.equal(contar('www.serebii.net'), 6);
  assert.equal(en['svp-085'].image,
    'https://images.pokemontcg.io/svp/85.png');
});

test('promo não tem pacote: fora de loja/sorteio/espelho; venda como rara', () => {
  assert.deepEqual(NO_PACK_SETS, ['svp', 'mep']);
  assert.equal(isPackSet('svp'), false);
  assert.equal(isPackSet('mep'), false);
  const comPacote = colecoes.filter((c) => isPackSet(c.id))
    .map((c) => c.id);
  assert.equal(comPacote.includes('svp'), false);
  assert.equal(comPacote.includes('mep'), false);
  assert.equal(rarityKey(en['mep-023']), 'rare');
  assert.ok(sellValue(en['mep-023']) > sellValue({ rarity: 'Common' }));
});

test('decklist: SVP/MEP e PR-SV/PR-ME resolvem; exportação usa SVP/MEP', () => {
  assert.equal(CODIGO_PARA_SET.SVP, 'svp');
  assert.equal(CODIGO_PARA_SET.MEP, 'mep');
  assert.equal(CODIGO_PARA_SET['PR-SV'], 'svp');
  assert.equal(CODIGO_PARA_SET['PR-ME'], 'mep');
  assert.equal(SET_PARA_CODIGO.svp, 'SVP');
  assert.equal(SET_PARA_CODIGO.mep, 'MEP');

  const indice = indiceCatalogo(catalogos);
  assert.equal(resolverCarta(
    { nome: 'Pecharunt', codigo: 'SVP', numero: '129' }, indice).id,
  'svp-129');
  assert.equal(resolverCarta(
    { nome: 'Mega Charizard X ex', codigo: 'MEP', numero: '23' },
    indice).id, 'mep-023');
  assert.equal(resolverCarta(
    { nome: 'Pecharunt', codigo: 'PR-SV', numero: '129' }, indice).id,
  'svp-129');
  assert.equal(resolverCarta(
    { nome: 'Psyduck', codigo: 'PR-ME', numero: '7' }, indice).id,
  'mep-007');

  const importada = importarDecklistTexto([
    'Pokémon: 5',
    '2 Pecharunt SVP 129',
    '1 Mega Charizard X ex MEP 23',
    '1 Psyduck PR-ME 7',
    '1 Paradise Resort PR-SV 150',
  ].join('\n'), catalogos);
  assert.deepEqual(importada.naoResolvidas, []);
  assert.deepEqual(importada.cartas, [
    { id: 'mep-007', quantidade: 1 },
    { id: 'mep-023', quantidade: 1 },
    { id: 'svp-129', quantidade: 2 },
    { id: 'svp-150', quantidade: 1 },
  ]);

  const texto = exportarDecklistTexto(importada.cartas, catalogos);
  assert.match(texto, /2 Pecharunt SVP 129/);
  assert.match(texto, /1 Mega Charizard X ex MEP 23/);
  assert.match(texto, /1 Psyduck MEP 7/);
  assert.match(texto, /1 Paradise Resort SVP 150/);
});

test('marcadores: SVP Ancient 6, Future 5, Tera 7; MEP nenhum', () => {
  const dasPromos = Object.entries(marcadores.cartas)
    .filter(([id]) => id.startsWith('svp-') || id.startsWith('mep-'));
  assert.equal(dasPromos.length, 18);
  assert.equal(dasPromos.filter(([id]) => id.startsWith('mep-')).length, 0);
  const contar = (m) => dasPromos
    .filter(([, lista]) => lista.includes(m)).length;
  assert.equal(contar('Ancient'), 6);
  assert.equal(contar('Future'), 5);
  assert.equal(contar('Tera'), 7);
  assert.deepEqual(marcadores.cartas['svp-175'], ['Tera']);
  assert.deepEqual(marcadores.cartas['svp-176'], ['Tera']);
});

// ---- Cenários de batalha (mesmo padrão de v091) ----
function cenario(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards: en, effects: efeitos, markers: marcadores, seed,
    nomes: ['A', 'B'], iaA: true, iaB: true,
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  state.estadio = null;
  state.estadioDono = null;
  return state;
}
let seq = 0;
function instDe(id, extra = {}) {
  return {
    uid: `promo-${id}-${seq++}`, id, dano: 0, pilha: [],
    energias: [], ferramenta: null, ferramenta2: null,
    condicoes: {}, efeitos: [], entrouTurno: 0,
    habilidadeUsadaContagem: -1, venenoContadores: 1,
    naoPodeAtacarAte: -1, naoPodeRecuarAte: -1, ...extra,
  };
}
const energia = (tipo) => ({
  id: {
    Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
    Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
    Darkness: 'mee-007', Metal: 'mee-008', Colorless: 'mee-001',
  }[tipo],
  tipo,
});
const energias = (...tipos) => tipos.map(energia);
const tanque = (extra = {}) => instDe('mep-025', extra); // 300 HP

test('Pecharunt: Checkup põe 1 + 5 contadores no Envenenado', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  p.ativo = instDe('svp-129');
  p.banco = [];
  opp.ativo = tanque({ condicoes: { envenenado: true } });
  opp.banco = [];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(opp.ativo.dano, 60);
});

test('Damp: Magneton promo não pode usar habilidade que o nocauteia', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  const magneton = instDe('svp-153');
  p.ativo = magneton;
  p.banco = [];
  opp.ativo = tanque();
  opp.banco = [];
  assert.equal(dampEmJogo(state), false);
  assert.equal(abilityUsable(state, 0, magneton, 0), true);

  opp.banco = [instDe('mep-007')]; // Psyduck com Damp
  assert.equal(dampEmJogo(state), true);
  assert.equal(abilityUsable(state, 0, magneton, 0), false);
});

test('Paradise Resort: só Psyduck recua por 1 a menos', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const psyduck = instDe('mep-007');
  const golduck = instDe('mep-008');
  p.ativo = psyduck;
  p.banco = [golduck];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  assert.equal(retreatCost(state, psyduck), 1);
  state.estadio = 'svp-150';
  assert.equal(retreatCost(state, psyduck), 0);
  assert.equal(retreatCost(state, golduck), 1);
});

test('Celebratory Fanfare: cura 10 de cada um e só encerra se curou', () => {
  const state = cenario();
  const p = state.jogadores[0];
  p.ativo = instDe('svp-190', { dano: 30 });
  p.banco = [instDe('mep-007', { dano: 20 })];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  state.estadio = 'mep-028';
  assert.equal(useStadium(state, 0).ok, true);
  assert.equal(p.ativo.dano, 20);
  assert.equal(p.banco[0].dano, 10);
  assert.equal(state.jogadorAtual, 1);

  const semDano = cenario();
  semDano.jogadores[0].ativo = instDe('svp-190');
  semDano.jogadores[0].banco = [];
  semDano.jogadores[1].ativo = tanque();
  semDano.jogadores[1].banco = [];
  semDano.estadio = 'mep-028';
  // Sem ninguém ferido, nem ativa (cura sem alvo não é usável).
  assert.equal(useStadium(semDano, 0).ok, false);
  assert.equal(semDano.jogadorAtual, 0);
});

test('Inferno X: descarta as {R} dos seus Pokémon, 90 por carta', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  p.ativo = instDe('mep-023', { energias: energias('Fire', 'Fire') });
  p.banco = [instDe('mep-096', { energias: energias('Fire') })];
  opp.ativo = instDe('mep-029');
  opp.banco = [];
  assert.equal(attack(state, 0, 0).ok, true);
  assert.equal(opp.ativo.dano, 270);
  assert.equal(p.ativo.energias.length, 0);
  assert.equal(p.banco[0].energias.length, 0);
});

test('Kommo-o: Beat Scales anexa Energias Básicas do topo só em Dragão', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const kommo = instDe('mep-114');
  const naoDragao = instDe('mep-096');
  p.ativo = kommo;
  p.banco = [naoDragao];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  const resto = p.deck.slice(10);
  p.deck = ['mee-001', 'mee-002', 'svp-114', 'mee-003',
    'svp-150', 'mep-028', ...resto];
  const tamanhoAntes = p.deck.length;
  assert.equal(useAbility(state, 0, kommo.uid, 0).ok, true);
  assert.equal(kommo.energias.length, 3);
  assert.equal(naoDragao.energias.length, 0);
  assert.equal(p.deck.length, tamanhoAntes - 3);
});

test('trio Flapping: Moltres só anexa com Articuno e Zapdos em jogo', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const moltres = instDe('mep-096');
  p.ativo = moltres;
  p.banco = [instDe('mep-097')];
  p.mao = ['mee-002'];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  assert.equal(abilityUsable(state, 0, moltres, 0), false);
  p.banco.push(instDe('mep-098'));
  assert.equal(abilityUsable(state, 0, moltres, 0), true);
  assert.equal(useAbility(state, 0, moltres.uid, 0).ok, true);
  assert.deepEqual(moltres.energias.map((e) => e.tipo), ['Fire']);
  assert.deepEqual(p.mao, []);
});

test('Enamorus: com os 4 Incarnate, custo perde os Incolores', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const enamorus = instDe('mep-113');
  p.ativo = enamorus;
  p.banco = [instDe('svp-210'), instDe('svp-209')];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  assert.deepEqual(attackCost(state, enamorus, 0),
    ['Psychic', 'Psychic', 'Colorless', 'Colorless']);
  p.banco.push(instDe('me03-041')); // Landorus
  assert.deepEqual(attackCost(state, enamorus, 0),
    ['Psychic', 'Psychic']);
});

test('Bastiodon: Ancient Bulwark previne dano de atacante com até 2 Energias', () => {
  const montar = (comBastiodon) => {
    const state = cenario();
    const p = state.jogadores[0];
    const opp = state.jogadores[1];
    p.ativo = instDe('svp-190');
    p.banco = comBastiodon ? [instDe('mep-085')] : [];
    opp.ativo = instDe('mep-082', {
      energias: energias('Lightning', 'Lightning'),
    });
    opp.banco = [];
    state.jogadorAtual = 1;
    return { state, p };
  };
  const protegido = montar(true);
  assert.equal(attack(protegido.state, 1, 0).ok, true);
  assert.equal(protegido.p.ativo.dano, 0);

  const semProtecao = montar(false);
  assert.equal(attack(semProtecao.state, 1, 0).ok, true);
  // 90 de dano nocauteia o Pikachu de 70 HP: sai do Ativo.
  assert.notEqual(semProtecao.p.ativo?.id, 'svp-190');
});

test('Slowpoke promo não pode ficar Confuso', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  p.ativo = instDe('mep-086');
  p.banco = [];
  opp.ativo = instDe('sv08-148', { energias: energias('Grass') });
  opp.banco = [];
  state.jogadorAtual = 1;
  assert.equal(attack(state, 1, 0).ok, true);
  assert.equal(p.ativo.dano, 10);
  assert.equal(Boolean(p.ativo.condicoes.confuso), false);
});

test('dano condicional: Weavile, Slowbro e Dhelmise', () => {
  const atacarTanque = (atacante, preparar = () => {}) => {
    const state = cenario();
    const p = state.jogadores[0];
    const opp = state.jogadores[1];
    p.ativo = atacante;
    p.banco = [];
    opp.ativo = tanque();
    opp.banco = [];
    preparar(state, p);
    assert.equal(attack(state, 0, 0).ok, true);
    return opp.ativo.dano;
  };
  // HP restante 50 (90 - 40): 20 + 170.
  assert.equal(atacarTanque(instDe('mep-021', {
    dano: 40, energias: energias('Darkness', 'Darkness'),
  })), 190);
  // Mão vazia: 50 + 160.
  assert.equal(atacarTanque(
    instDe('mep-083', { energias: energias('Psychic') }),
    (state, p) => { p.mao = []; },
  ), 210);
  // 4 Hide 'n' Sneak no descarte: 30 + 140.
  assert.equal(atacarTanque(
    instDe('mep-084', { energias: energias('Psychic') }),
    (state, p) => {
      p.descarte = ['me05-005', 'me05-006', 'me05-033', 'me05-034'];
    },
  ), 170);
});

test('Bug Out devolve qualquer Pokémon revelado e descarta o resto', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  p.ativo = instDe('mep-111', { energias: energias('Grass') });
  p.banco = [];
  opp.ativo = tanque();
  opp.banco = [];
  // Fundo do deck (últimas 7): 2 Bug Out, 1 Pokémon sem Bug Out,
  // 4 cartas que não são Pokémon.
  const fundo = ['mep-111', 'svp-190', 'mep-111',
    'mee-001', 'mee-002', 'svp-114', 'mep-028'];
  p.deck = [...p.deck.slice(0, 10), ...fundo];
  const tamanhoAntes = p.deck.length;
  assert.equal(attack(state, 0, 1).ok, true);
  assert.equal(opp.ativo.dano, 100); // 2 Pokémon com Bug Out
  assert.equal(p.deck.length, tamanhoAntes - 4);
  assert.ok(p.deck.includes('svp-190'));
  for (const id of ['mee-001', 'mee-002', 'svp-114', 'mep-028']) {
    assert.ok(p.descarte.includes(id), id);
  }
});

test('Photon Cord não dispara em nocaute que não veio de ataque', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const opp = state.jogadores[1];
  // Miraidon envenenado com 110 de dano: o Checkup o nocauteia.
  p.ativo = instDe('mep-082', {
    dano: 110,
    condicoes: { envenenado: true },
    energias: energias('Lightning', 'Lightning'),
  });
  const banco = instDe('svp-190');
  p.banco = [banco];
  opp.ativo = tanque();
  opp.banco = [];
  assert.equal(endTurn(state, 0).ok, true);
  assert.equal(banco.energias.length, 0);
});

test('marcadores em batalha: Espeon ex promo é Tera', () => {
  const state = cenario();
  assert.equal(temMarcador(state, 'svp-175', 'Tera'), true);
  assert.equal(temMarcador(state, 'svp-091', 'Ancient'), true);
  assert.equal(temMarcador(state, 'svp-092', 'Future'), true);
  assert.equal(temMarcador(state, 'mep-082', 'Future'), false);
});

test('Alolan Exeggutor: +250 HP com 6 Energias de Grama', () => {
  const state = cenario();
  const p = state.jogadores[0];
  const exeggutor = instDe('mep-094', {
    energias: energias('Grass', 'Grass', 'Grass', 'Grass', 'Grass'),
  });
  p.ativo = exeggutor;
  p.banco = [];
  state.jogadores[1].ativo = tanque();
  state.jogadores[1].banco = [];
  assert.equal(hpMax(state, exeggutor), 150);
  exeggutor.energias.push(energia('Grass'));
  assert.equal(hpMax(state, exeggutor), 400);
});
