// v0.9.1 — marcadores Tera/Ancient/Future (pokemontcg.io, empacotados
// em jogo/data/marcadores.json) e suporte total: 0 cartas sem selo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, attack, attackCost, playTrainer, playBasic, evolve,
  hpMax, retreatCost, limiteBanco, temMarcador, resolvePending,
  habilidadesSuprimidas,
} from '../jogo/js/core/battle.js';
import { aiNextAction } from '../jogo/js/core/ai.js';
import { cartaSemSuporte } from '../jogo/js/core/effects.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const markers = read('../jogo/data/marcadores.json');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// IDs usados (conferidos no catálogo + marcadores):
const TERA = 'sv07-128'; // Terapagos ex (Tera)
const MIMIKYU = 'sv10-087'; // Team Rocket's Mimikyu (sem marcador)
const FUTURE_EX = 'sv05-081'; // Iron Crown ex (Future)
const ANCIENT_EX = 'sv05-120'; // Koraidon ex (Ancient)
const COMUM = 'sv05-096'; // Great Tusk (Ancient, na verdade)
const SEM_MARCADOR = 'sv08-042'; // Milotic ex (sem marcador)

function cenario(seed = 42, { humano = false } = {}) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed, nomes: ['A', 'B'],
    iaA: !humano, iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  return state;
}
let seq = 0;
function instDe(id, extra = {}) {
  return {
    uid: `teste-${id}-${seq++}`, id, dano: 0, pilha: [],
    energias: [], ferramenta: null, ferramenta2: null,
    condicoes: {}, efeitos: [], entrouTurno: 0, ...extra,
  };
}
const energia = (tipo) => ({
  id: { Grass: 'mee-001', Fire: 'mee-002', Water: 'mee-003',
    Lightning: 'mee-004', Psychic: 'mee-005', Fighting: 'mee-006',
    Darkness: 'mee-007', Metal: 'mee-008',
    Colorless: 'mee-001' }[tipo],
  tipo,
});
const energias = (...tipos) => tipos.map(energia);

test('marcadores: fonte, contagens e amostras por tipo/coleção', () => {
  assert.match(markers._fonte, /pokemontcg\.io/);
  assert.equal(markers._consultadoEm, '2026-12-23'); // v0.12 re-consultou
  const entradas = Object.entries(markers.cartas);
  assert.equal(entradas.length, 205); // 187 + 18 promos SVP da v0.12
  const porTipo = { Tera: 0, Ancient: 0, Future: 0 };
  for (const [id, lista] of entradas) {
    assert.ok(cards[id], `${id} existe no catálogo`);
    for (const m of lista) porTipo[m]++;
  }
  assert.deepEqual(porTipo, { Tera: 105, Ancient: 52, Future: 48 });
  // Amostras conferidas carta a carta na fonte:
  assert.deepEqual(markers.cartas['sv05-081'], ['Future']); // Iron Crown ex
  assert.deepEqual(markers.cartas['sv05-077'], ['Ancient']); // Scream Tail
  assert.deepEqual(markers.cartas['sv06-077'], ['Future']); // Iron Thorns ex
  assert.deepEqual(markers.cartas['sv07-128'], ['Tera']); // Terapagos ex
  assert.deepEqual(markers.cartas['sv05-147'], ['Ancient']); // Explorer's Guidance
  assert.deepEqual(markers.cartas['sv05-145'], ['Future']); // Ciphermaniac's
  assert.deepEqual(markers.cartas['me02.5-277'], ['Tera']); // Pikachu ex Tera
  // Sem marcador (só referenciam ou variante sem):
  for (const id of ['me02.5-178', 'me02.5-276', 'sv08-042', 'sv10-087',
    'me02.5-097', 'sv07-115', 'sv08-019']) {
    assert.equal(markers.cartas[id], undefined, `${id} sem marcador`);
  }
});

test('cobertura final: 0 cartas sem suporte em todas as coleções', () => {
  const porColecao = {};
  for (const card of Object.values(cards)) {
    porColecao[card.setId] = porColecao[card.setId] || { n: 0, sem: [] };
    porColecao[card.setId].n++;
    if (cartaSemSuporte(card, effects)) porColecao[card.setId].sem.push(card.id);
  }
  for (const [setId, c] of Object.entries(porColecao)) {
    assert.deepEqual(c.sem, [], `${setId} ${c.n}/${c.n} completa`);
  }
});

test('Gemstone Mimicry copia ataque do Ativo Tera; sem Tera, nada', () => {
  const state = cenario(1);
  const p = state.jogadores[0]; const opp = state.jogadores[1];
  p.ativo = instDe(MIMIKYU, { energias: energias('Psychic', 'Grass') });
  opp.ativo = instDe(TERA);
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(opp.ativo.dano > 0, 'copiou Unified Beatdown do Terapagos ex');

  const state2 = cenario(2);
  state2.jogadores[0].ativo = instDe(MIMIKYU,
    { energias: energias('Psychic', 'Grass') });
  state2.jogadores[1].ativo = instDe(SEM_MARCADOR);
  const r2 = attack(state2, 0, 0, {});
  assert.equal(r2.ok, true);
  assert.equal(state2.jogadores[1].ativo.dano, 0, 'Ativo não-Tera: sem cópia');
  assert.equal(state2.jogadorAtual, 1, 'turno encerrou');
});

test('Prism Charge: até 3 Energias de tipos diferentes só nos Tera', () => {
  const state = cenario(3);
  const p = state.jogadores[0];
  p.ativo = instDe('me02.5-178', { energias: energias('Grass') }); // não-Tera
  const teraBanco = instDe(TERA);
  p.banco = [teraBanco, instDe(SEM_MARCADOR)];
  p.deck = ['mee-001', 'mee-001', 'mee-002', 'mee-003', ...p.deck];
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(teraBanco.energias.length, 3);
  assert.equal(new Set(teraBanco.energias.map((e) => e.tipo)).size, 3,
    'tipos diferentes');
  assert.equal(p.ativo.energias.length, 1, 'ativo não-Tera não recebe');
  assert.equal(p.banco[1].energias.length, 0);
});

test('Peak Acceleration anexa só nos Future (e dá o dano)', () => {
  const state = cenario(4);
  const p = state.jogadores[0];
  p.ativo = instDe('sv05-121', { energias: energias('Grass') }); // Miraidon Future
  const futureBanco = instDe('sv05-062'); // Iron Thorns (Future, sem Cobalt)
  p.banco = [futureBanco, instDe(SEM_MARCADOR)];
  p.deck = ['mee-004', 'mee-004', ...p.deck];
  state.jogadores[1].ativo = instDe(COMUM);
  const antes = p.ativo.energias.length + futureBanco.energias.length;
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(p.ativo.energias.length + futureBanco.energias.length,
    antes + 2);
  assert.equal(p.banco[1].energias.length, 0, 'sem marcador não recebe');
  assert.equal(state.jogadores[1].ativo.dano, 40);
});

test('Glass Trumpet: exige Tera em jogo e anexa em até 2 {C} distintos', () => {
  const state = cenario(5);
  const p = state.jogadores[0];
  const c1 = instDe('sv07-114'); const c2 = instDe('sv07-114');
  p.banco = [c1, c2];
  p.descarte = ['mee-001', 'mee-002'];
  p.mao = ['sv07-135'];
  assert.equal(playTrainer(state, 0, 0, {}).ok, false, 'sem Tera não usa');
  p.banco.push(instDe(TERA));
  const r = playTrainer(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(c1.energias.length, 1);
  assert.equal(c2.energias.length, 1, 'distintos: 1 para cada');
});

test('Nighttime Mine: ataque de Tera custa {C} a mais', () => {
  const state = cenario(6);
  const tera = instDe(TERA);
  const comum = instDe(SEM_MARCADOR);
  state.jogadores[0].ativo = tera;
  const custoAntes = attackCost(state, tera, 1).length;
  const comumAntes = attackCost(state, comum, 0).length;
  state.estadio = 'me02.5-197'; state.estadioDono = 1;
  assert.equal(attackCost(state, tera, 1).length, custoAntes + 1);
  assert.equal(attackCost(state, comum, 0).length, comumAntes);
});

test('Destructo-Press: 70 por carta Future no topo, resto embaralha', () => {
  const state = cenario(7);
  const p = state.jogadores[0];
  p.ativo = instDe('sv05-062',
    { energias: energias('Lightning', 'Grass') }); // Iron Thorns
  const alvoDestructo = instDe(COMUM);
  state.jogadores[1].ativo = alvoDestructo;
  p.deck = ['sv05-149', 'mee-001', 'sv05-158', 'mee-002', 'mee-003',
    ...p.deck];
  const deckAntes = p.deck.length;
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(alvoDestructo.dano, 140, '2 Future × 70');
  assert.ok(p.descarte.includes('sv05-149') && p.descarte.includes('sv05-158'));
  assert.equal(p.deck.length, deckAntes - 2, 'só as Future saíram do deck');
});

test('Supportive Singing cura só Ancient do Banco', () => {
  const state = cenario(8);
  const p = state.jogadores[0];
  p.ativo = instDe('sv05-077', { energias: energias('Grass') }); // Scream Tail
  const ancient = instDe(ANCIENT_EX, { dano: 150 });
  const outro = instDe(SEM_MARCADOR, { dano: 50 });
  p.banco = [ancient, outro];
  const r = attack(state, 0, 0, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ancient.dano, 50, 'curou 100');
  assert.equal(outro.dano, 50, 'sem marcador não curou');
});

test('Cobalt Command: +20 dos Future, exceto Iron Crown ex', () => {
  const state = cenario(9);
  const p = state.jogadores[0];
  p.ativo = instDe('sv05-121',
    { energias: energias('Lightning', 'Lightning', 'Psychic') });
  p.banco = [instDe(FUTURE_EX)];
  const alvoCobalt = instDe(COMUM);
  state.jogadores[1].ativo = alvoCobalt;
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.equal(alvoCobalt.dano, 180, '160 + 20 do Cobalt');

  const state2 = cenario(10);
  state2.jogadores[0].ativo = instDe(FUTURE_EX,
    { energias: energias('Psychic', 'Grass', 'Grass') });
  state2.jogadores[0].banco = [instDe('sv05-191')]; // outro Iron Crown ex
  state2.jogadores[1].ativo = instDe(COMUM);
  state2.jogadores[1].banco = [instDe(SEM_MARCADOR)];
  assert.equal(attack(state2, 0, 0, {}).ok, true);
  assert.equal(state2.jogadores[1].ativo.dano, 50,
    'Iron Crown ex não recebe o próprio bônus');
});

test('Land Collapse: +3 se jogou Ancient Supporter no turno', () => {
  const state = cenario(11);
  const p = state.jogadores[0]; const opp = state.jogadores[1];
  p.ativo = instDe('sv05-097', { energias: energias('Grass', 'Grass') });
  const deckAntes = opp.deck.length;
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(opp.deck.length, deckAntes - 2, 'sem Apoiador: 1 + compra do turno');

  const state2 = cenario(12);
  state2.jogadores[0].ativo = instDe('sv05-097',
    { energias: energias('Grass', 'Grass') });
  state2.jogadores[0].cartasJogadasTurnoIds = ['sv05-147']; // Explorer's Guidance
  const deck2 = state2.jogadores[1].deck.length;
  assert.equal(attack(state2, 0, 0, {}).ok, true);
  assert.equal(state2.jogadores[1].deck.length, deck2 - 5, '1 + 3 + compra');

  const state3 = cenario(13);
  state3.jogadores[0].ativo = instDe('sv05-097',
    { energias: energias('Grass', 'Grass') });
  state3.jogadores[0].cartasJogadasTurnoIds = ['sv05-145']; // Future Supporter
  const deck3 = state3.jogadores[1].deck.length;
  assert.equal(attack(state3, 0, 0, {}).ok, true);
  assert.equal(state3.jogadores[1].deck.length, deck3 - 2,
    'Future Supporter não conta');
});

test('Awakening Drum e Reboot Pod', () => {
  const state = cenario(14);
  const p = state.jogadores[0];
  p.ativo = instDe('sv05-077'); // Ancient
  p.banco = [instDe(ANCIENT_EX), instDe(SEM_MARCADOR)];
  p.mao = ['sv05-141'];
  const maoAntes = p.mao.length;
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  assert.equal(p.mao.length, maoAntes - 1 + 2, 'comprou por Ancient em jogo');

  const state2 = cenario(15);
  const p2 = state2.jogadores[0];
  p2.ativo = instDe('sv05-121'); // Future
  const futureBanco = instDe(FUTURE_EX);
  p2.banco = [futureBanco, instDe(SEM_MARCADOR)];
  p2.descarte = ['mee-001', 'mee-002', 'mee-003'];
  p2.mao = ['sv05-158'];
  assert.equal(playTrainer(state2, 0, 0, {}).ok, true);
  assert.equal(p2.ativo.energias.length, 1, 'Ativo Future recebe');
  assert.equal(futureBanco.energias.length, 1);
  assert.equal(p2.banco[1].energias.length, 0);
});

test('Ferramentas de marcador: Ancient/Future Booster e Sparkling Crystal', () => {
  const state = cenario(16);
  const p = state.jogadores[0];
  const ancient = instDe(ANCIENT_EX, { condicoes: { envenenado: true } });
  p.ativo = ancient;
  p.mao = ['sv05-140'];
  const hpAntes = hpMax(state, ancient);
  assert.equal(playTrainer(state, 0, 0, { alvo: ancient.uid }).ok, true);
  assert.equal(hpMax(state, ancient), hpAntes + 60);
  assert.deepEqual(ancient.condicoes, {}, 'recuperou das condições');

  const state2 = cenario(17);
  state2.jogadores[0].ativo = instDe(SEM_MARCADOR);
  state2.jogadores[0].mao = ['sv05-140'];
  assert.equal(playTrainer(state2, 0, 0,
    { alvo: state2.jogadores[0].ativo.uid }).ok, true,
    'Ancient Booster equipa em qualquer um, efeito só no Ancient');

  const state3 = cenario(18);
  const future = instDe('sv05-121',
    { energias: energias('Lightning', 'Lightning', 'Psychic') });
  state3.jogadores[0].ativo = future;
  state3.jogadores[0].mao = ['sv05-149'];
  assert.ok(retreatCost(state3, future) > 0);
  assert.equal(playTrainer(state3, 0, 0, { alvo: future.uid }).ok, true);
  assert.equal(retreatCost(state3, future), 0, 'Future Booster: recuo grátis');
  const alvoFerr = instDe(COMUM);
  state3.jogadores[1].ativo = alvoFerr;
  assert.equal(attack(state3, 0, 1, {}).ok, true);
  assert.equal(alvoFerr.dano, 180, '160 + 20 da Ferramenta');

  const state4 = cenario(19);
  const tera = instDe(TERA);
  state4.jogadores[0].ativo = tera;
  state4.jogadores[0].mao = ['sv07-142'];
  assert.equal(attackCost(state4, tera, 1).length, 3);
  assert.equal(playTrainer(state4, 0, 0, { alvo: tera.uid }).ok, true);
  assert.equal(attackCost(state4, tera, 1).length, 2,
    'Sparkling Crystal: 1 a menos de qualquer tipo');
});

test('Initialization apaga Caixa de Regras exceto Future', () => {
  const state = cenario(20);
  state.jogadores[0].ativo = instDe('sv06-077'); // Iron Thorns ex
  const teraEx = instDe(TERA);
  const futureEx = instDe(FUTURE_EX);
  const semCaixa = instDe('sv05-077');
  state.jogadores[1].ativo = teraEx;
  state.jogadores[1].banco = [futureEx, semCaixa];
  assert.equal(habilidadesSuprimidas(state, teraEx), true);
  assert.equal(habilidadesSuprimidas(state, futureEx), false,
    'Future é exceção');
  assert.equal(habilidadesSuprimidas(state, semCaixa), false,
    'sem Caixa de Regras não é afetado');
});

test('Jewel Seeker: ao evoluir com Tera em jogo busca 2 Treinadores', () => {
  const state = cenario(21);
  const p = state.jogadores[0];
  const hoothoot = instDe('sv07-114');
  p.banco = [hoothoot, instDe(TERA)];
  p.mao = ['sv07-115'];
  p.deck = ['sv07-135', 'sv07-132', ...p.deck];
  const maoAntes = p.mao.length;
  assert.equal(evolve(state, 0, 0, hoothoot.uid).ok, true);
  assert.equal(p.mao.length, maoAntes - 1 + 2);

  const state2 = cenario(22);
  const p2 = state2.jogadores[0];
  const hoothoot2 = instDe('sv07-114');
  p2.banco = [hoothoot2];
  p2.mao = ['sv07-115'];
  p2.deck = ['sv07-135', 'sv07-132', ...p2.deck];
  assert.equal(evolve(state2, 0, 0, hoothoot2.uid).ok, true);
  assert.equal(p2.mao.length, 0, 'sem Tera em jogo não busca');
});

test('Area Zero: Banco até 8 com Tera; ao sair, descarta o excedente', () => {
  const state = cenario(23, { humano: true });
  const p = state.jogadores[0];
  state.estadio = 'sv07-131'; state.estadioDono = 0;
  p.banco = [instDe(TERA)];
  assert.equal(limiteBanco(state, 0), 8);
  assert.equal(limiteBanco(state, 1), 5, 'oponente sem Tera fica em 5');
  p.mao = Array(7).fill('sv07-114');
  for (let k = 0; k < 7; k++) {
    assert.equal(playBasic(state, 0, 0).ok, true, `baixou ${k + 2}º`);
  }
  assert.equal(p.banco.length, 8);
  p.mao = ['me02.5-197']; // Nighttime Mine substitui o Area Zero
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  assert.equal(state.pendente?.tipo, 'descartarBancoExcedente');
  for (let k = 0; k < 3; k++) {
    const uid = state.jogadores[0].banco[0].uid;
    assert.equal(resolvePending(state, uid).ok, true);
  }
  assert.equal(p.banco.length, 5);
  assert.equal(state.pendente, null);
});

test('Briar: +1 Prêmio no KO por Tera, só com 2 Prêmios do oponente', () => {
  const state = cenario(24);
  const p = state.jogadores[0]; const opp = state.jogadores[1];
  p.ativo = instDe(TERA, { energias: energias('Grass', 'Water', 'Lightning') });
  opp.ativo = instDe(COMUM); // 140 HP, Crown Opal 180 nocauteia
  opp.premios = opp.premios.slice(0, 2);
  p.mao = ['sv07-132'];
  assert.equal(playTrainer(state, 0, 0, {}).ok, true);
  const premiosAntes = p.premios.length;
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.equal(p.premios.length, premiosAntes - 2, '1 do KO + 1 da Briar');

  const state2 = cenario(25);
  state2.jogadores[0].ativo = instDe(TERA);
  state2.jogadores[0].mao = ['sv07-132'];
  assert.equal(playTrainer(state2, 0, 0, {}).ok, false,
    'oponente com 6 Prêmios: Briar não pode ser usada');
});

test('Ho-Oh, Azumarill e Koraidon: condições de marcador', () => {
  const state = cenario(26);
  const p = state.jogadores[0];
  p.ativo = instDe('sv08-019',
    { energias: energias('Fire', 'Fire', 'Grass') });
  p.banco = [instDe(TERA)];
  const alvoHoOh = instDe(COMUM);
  state.jogadores[1].ativo = alvoHoOh;
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.equal(alvoHoOh.dano, 200, '100 + 100 com Tera no Banco');

  const state2 = cenario(27);
  state2.jogadores[0].ativo = instDe('sv08-019',
    { energias: energias('Fire', 'Fire', 'Grass') });
  state2.jogadores[1].ativo = instDe(COMUM);
  assert.equal(attack(state2, 0, 1, {}).ok, true);
  assert.equal(state2.jogadores[1].ativo.dano, 100, 'sem Tera no Banco');

  const state3 = cenario(28);
  const azumarill = instDe('sv08-074');
  state3.jogadores[0].ativo = azumarill;
  assert.equal(attackCost(state3, azumarill, 0).length, 4);
  state3.jogadores[0].banco = [instDe(TERA)];
  assert.deepEqual(attackCost(state3, azumarill, 0), ['Psychic'],
    'Glistening Bubbles: Double-Edge por {P} com Tera em jogo');

  const state4 = cenario(29);
  const koraidon = instDe('sv08-116',
    { energias: energias('Grass', 'Grass') });
  state4.jogadores[0].ativo = koraidon;
  const alvoKoraidon = instDe(COMUM);
  state4.jogadores[1].ativo = alvoKoraidon;
  state4.ultimoAtaque = { jogador: 0, nome: 'X',
    contagem: state4.contagemTurnos - 2, uid: 'outro', cartaId: ANCIENT_EX };
  assert.equal(attack(state4, 0, 0, {}).ok, true);
  assert.equal(alvoKoraidon.dano, 180, '30 + 150');

  const state5 = cenario(30);
  const koraidon5 = instDe('sv08-116',
    { energias: energias('Grass', 'Grass') });
  state5.jogadores[0].ativo = koraidon5;
  state5.jogadores[1].ativo = instDe(COMUM);
  state5.ultimoAtaque = { jogador: 0, nome: 'X',
    contagem: state5.contagemTurnos - 2, uid: koraidon5.uid,
    cartaId: 'sv08-116' };
  assert.equal(attack(state5, 0, 0, {}).ok, true);
  assert.equal(state5.jogadores[1].ativo.dano, 30,
    'ele mesmo atacou: não conta como "outro Ancient"');
});

test('Sparkling Scales previne dano e efeitos de Tera', () => {
  const state = cenario(31);
  state.jogadores[0].ativo = instDe(TERA,
    { energias: energias('Grass', 'Water', 'Lightning') });
  state.jogadores[1].ativo = instDe(SEM_MARCADOR);
  state.jogadorAtual = 0;
  assert.equal(attack(state, 0, 1, {}).ok, true);
  assert.equal(state.jogadores[1].ativo.dano, 0, 'Crown Opal prevenido');
});

test('C.O.D.E. Protect previne dano de ex nos Future; acaba ao sair', () => {
  const state = cenario(32);
  const p = state.jogadores[0]; const opp = state.jogadores[1];
  const miraidon = instDe('sv08-069',
    { energias: energias('Lightning', 'Grass') });
  p.ativo = miraidon;
  p.banco = [instDe(FUTURE_EX)];
  opp.ativo = instDe('sv05-122',
    { energias: energias('Lightning', 'Psychic') }); // Miraidon ex
  assert.equal(attack(state, 0, 0, {}).ok, true);
  assert.equal(state.jogadorAtual, 1);
  const danoAntes = miraidon.dano;
  assert.equal(attack(state, 1, 0, {}).ok, true);
  assert.equal(miraidon.dano, danoAntes, 'dano de ex prevenido no Future');

  const state2 = cenario(33);
  const p2 = state2.jogadores[0]; const opp2 = state2.jogadores[1];
  const miraidon2 = instDe('sv08-069',
    { energias: energias('Lightning', 'Grass') });
  const bancoFuture = instDe(FUTURE_EX);
  p2.ativo = miraidon2;
  p2.banco = [bancoFuture];
  opp2.ativo = instDe('sv05-122',
    { energias: energias('Lightning', 'Psychic') });
  assert.equal(attack(state2, 0, 0, {}).ok, true);
  // Miraidon sai do Ativo: a proteção acaba.
  p2.ativo = bancoFuture; p2.banco = [miraidon2];
  assert.equal(attack(state2, 1, 0, {}).ok, true);
  assert.ok(bancoFuture.dano > 0, 'sem o Miraidon no Ativo, dano entra');
});

test('TM Fluorite: descarta Energias, cura tudo dos Tera, sai no fim', () => {
  const state = cenario(34);
  const p = state.jogadores[0];
  const ativo = instDe(SEM_MARCADOR, {
    energias: energias('Grass', 'Water', 'Psychic'),
    ferramenta: 'sv08-188',
  });
  ativo.ferramentaTurno = state.contagemTurnos;
  p.ativo = ativo;
  const teraBanco = instDe(TERA, { dano: 100 });
  const comumBanco = instDe('sv07-114', { dano: 50 });
  p.banco = [teraBanco, comumBanco];
  const r = attack(state, 0, -1, {});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(ativo.energias.length, 0, 'descartou todas as Energias');
  assert.equal(teraBanco.dano, 0, 'curou tudo do Tera');
  assert.equal(comumBanco.dano, 50, 'sem marcador não curou');
  assert.equal(ativo.ferramenta, null, 'TM descartada no fim do turno');
});

test('IA usa Gemstone Mimicry contra Ativo Tera', () => {
  const state = cenario(35);
  const p = state.jogadores[0];
  p.ativo = instDe(MIMIKYU, { energias: energias('Psychic', 'Grass') });
  p.banco = [instDe('sv07-114'), instDe('sv07-114')];
  p.mao = [];
  p.energiaAnexada = true;
  state.jogadores[1].ativo = instDe(TERA);
  const acao = aiNextAction(state, 0);
  assert.equal(acao?.tipo, 'ataque');
  assert.ok(state.jogadores[1].ativo.dano > 0);
});

test('versão v0.9.1 nas 6 línguas, mesmo número de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.17.0', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, n, lang);
    assert.ok(STRINGS[lang].escolhaDescartarBanco, lang);
    assert.ok(STRINGS[lang].logDescartouBanco, lang);
  }
});
