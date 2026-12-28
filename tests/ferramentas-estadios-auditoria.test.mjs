// Auditoria Ferramentas Pokémon (Tools) + Estádios do catálogo
// Padrão (2026-12-28): codificação em efeitos.json confrontada com o
// texto EN das 110 cartas (53 Tools + 57 Estádios, 71 textos únicos)
// e com o motor (battle.js). Achados travados aqui:
//  F1 Maximum Belt: +50 só contra Ativo ex (regex genérica do
//     gerador engolia o "ex" e virava danoExtra contra qualquer um).
//  F2 Battle Cage: checagem de contadores no Banco era código morto
//     (ramo contadores de aplicarDano retorna antes).
//  F3 Risky Ruins: só contava baixar da mão (playBasic); busca/
//     recuperação p/ o Banco no próprio turno não colocava contadores.
//  F4 Legendary Summit / Lillie's Pearl: 1 Prêmio a menos valia em
//     qualquer nocaute (veneno no checkup, habilidade), não só dano
//     de ataque do oponente.
//  F5 Regra de 1 Estádio por turno não existia (a exceção do Ange
//     Floette no texto dela prova a regra).
//  F6 Ferramenta no 2º slot (Rotom 2 Tools) ignorada por Tremendous
//     Bomb, Adversity Policy, Backtrack Badge e Mega Rayquaza Cap.
//  F7 Handheld Fan: Energia movida sempre p/ o 1º do Banco, sem a
//     escolha do dono ("to 1 of your opponent's Benched Pokémon").
//  F8 Dizzying Valley: evoluir por efeito de carta limpava o Confuso;
//     devolver mantinha todas as condições (veneno inclusive).
//  F9 Ferramenta/Estádio de "dano de ataque" disparava/reduzia dano
//     de Habilidade/Treinador (Lucky Helmet, berries, Neutralization
//     Zone, Survival Brace): o motor não distinguia a fonte do dano.
// Fora do Padrão, achado no caminho: Bravery Charm (Expandido) tinha
// nomePokemon 'Basic' e o +50 HP nunca valia (nome não casa estágio).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, playTrainer, playBasic, attack, endTurn,
  useAbility, hpMax,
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
const geradorAuto = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');

let seq = 0;
const inst = (id, extra = {}) => ({
  uid: `f${seq++}`, id, dano: 0, pilha: [], energias: [],
  ferramenta: null, ferramenta2: null, condicoes: {}, efeitos: [],
  entrouTurno: 0, evoluiuTurno: -1, habilidadeUsadaContagem: -1,
  venenoContadores: 1, naoPodeAtacarAte: -1, naoPodeRecuarAte: -1,
  ...extra,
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
    hp: opts.hp || 300, weaknesses: opts.weaknesses || [],
    resistances: [], abilities: opts.abilities || [],
    attacks: opts.attacks || [{ name: 'Hit', cost: [], damage: 40 }],
    retreat: opts.retreat ?? 1, suffix: opts.suffix,
    evolveFrom: opts.evolveFrom,
  };
  if (opts.eff) state.effects[id] = opts.eff;
  return id;
}
function itemSintetico(state, id, acoes) {
  state.cards[id] = {
    id, name: id, category: 'Trainer', trainerType: 'Item',
  };
  state.effects[id] = { treinador: { acoes } };
  return id;
}
function campo(state, atkId, defId, { atk = {}, def = {} } = {}) {
  state.jogadores[0].ativo = inst(atkId, atk);
  state.jogadores[0].banco = [];
  state.jogadores[1].ativo = inst(defId, def);
  state.jogadores[1].banco = [];
  return state;
}
const energiaBasica = (state, tipo) => Object.keys(state.cards)
  .find((id) => state.cards[id].name === `Basic ${tipo} Energy`) ||
  'mee-001';

// ---------- Cobertura da família ----------
test('cobertura: 110 cartas Padrão, codificação presente e sem órfão',
  () => {
    const sel = Object.values(cards).filter((c) => c.legal?.standard &&
      (c.trainerType === 'Tool' || c.trainerType === 'Stadium'));
    assert.equal(sel.length, 110);
    assert.equal(sel.filter((c) => c.trainerType === 'Tool').length, 53);
    assert.equal(
      sel.filter((c) => c.trainerType === 'Stadium').length, 57);
    const unicos = new Set(sel.map((c) =>
      `${c.trainerType}|${c.name}|${c.effect || ''}`));
    assert.equal(unicos.size, 71);
    for (const c of sel) {
      const def = effects[c.id];
      assert.ok(def?.ferramenta || def?.treinador,
        `${c.id} ${c.name} sem codificação`);
      assert.equal(cartaSemSuporte(c, effects), false,
        `${c.id} ${c.name} com selo sem suporte`);
      assert.equal(efeitoTemParametroVazado(def), false,
        `${c.id} parâmetro vazado`);
      // Chave de ferramenta/treinador que o motor não lê é efeito
      // morto com selo de suportado (validador do gerador também).
      for (const bloco of ['ferramenta', 'treinador']) {
        for (const chave of Object.keys(def[bloco] || {})) {
          assert.ok(battleSrc.includes(chave),
            `${c.id}: chave órfã ${bloco}.${chave}`);
        }
      }
    }
    // Validador do gerador cobre a família (não só acoes/passiva).
    assert.match(geradorAuto, /chave órfã de ferramenta\/estádio/);
    assert.match(geradorAuto, /Active Pokémon ex/);
  });

// ---------- F1 Maximum Belt ----------
test('F1: Maximum Belt +50 só contra Ativo ex', () => {
  for (const id of ['sv05-154', 'sv08.5-117']) {
    assert.deepEqual(effects[id].ferramenta,
      { danoExtra: 50, contraEx: true }, id);
  }
  const s = batalha();
  sintetico(s, 'atk');
  sintetico(s, 'def');
  sintetico(s, 'defex', { name: 'Def ex', suffix: 'ex' });
  campo(s, 'atk', 'def', { atk: { ferramenta: 'sv05-154' } });
  assert.ok(attack(s, 0, 0, {}).ok);
  assert.equal(s.jogadores[1].ativo.dano, 40, 'sem ex: sem bônus');
  const s2 = batalha();
  sintetico(s2, 'atk');
  sintetico(s2, 'defex', { name: 'Def ex', suffix: 'ex' });
  campo(s2, 'atk', 'defex', { atk: { ferramenta: 'sv05-154' } });
  assert.ok(attack(s2, 0, 0, {}).ok);
  assert.equal(s2.jogadores[1].ativo.dano, 90, 'contra ex: +50');
  // Portador ex também ganha (Maximum Belt não exige sem Caixa de
  // Regras; quem exige é o Brave Bangle).
  const s3 = batalha();
  sintetico(s3, 'atkex', { name: 'Atk ex', suffix: 'ex' });
  sintetico(s3, 'defex', { name: 'Def ex', suffix: 'ex' });
  campo(s3, 'atkex', 'defex', { atk: { ferramenta: 'sv05-154' } });
  assert.ok(attack(s3, 0, 0, {}).ok);
  assert.equal(s3.jogadores[1].ativo.dano, 90);
});

// ---------- F2 Battle Cage ----------
test('F2: Battle Cage previne contadores no Banco (ataque/habilidade)',
  () => {
    const s = batalha();
    sintetico(s, 'atk', {
      attacks: [{ name: 'Spread', cost: [], effect: 'x' }],
      eff: { ataques: { 0: { acoes: [
        { tipo: 'contadoresTodosOponente', n: 3 }] } } },
    });
    sintetico(s, 'def');
    sintetico(s, 'bench');
    campo(s, 'atk', 'def');
    s.jogadores[1].banco = [inst('bench')];
    s.estadio = 'me02-085'; s.estadioDono = 1;
    s.estadioCartas = ['me02-085'];
    assert.ok(attack(s, 0, 0, {}).ok);
    assert.equal(s.jogadores[1].ativo.dano, 30, 'Ativo recebe');
    assert.equal(s.jogadores[1].banco[0].dano, 0, 'Banco prevenido');
    // Contadores de Treinador não são de ataque/Habilidade: entram.
    const s2 = batalha();
    sintetico(s2, 'atk');
    sintetico(s2, 'def');
    sintetico(s2, 'bench');
    campo(s2, 'atk', 'def');
    s2.jogadores[1].banco = [inst('bench')];
    s2.estadio = 'me02-085'; s2.estadioDono = 1;
    s2.estadioCartas = ['me02-085'];
    itemSintetico(s2, 'itemcont', [
      { tipo: 'contadoresMultiOponente', alvos: 1, contadores: 2 }]);
    s2.jogadores[0].mao = ['itemcont'];
    const alvo = s2.jogadores[1].banco[0].uid;
    assert.ok(playTrainer(s2, 0, 0, { fila: [[alvo]] }).ok);
    assert.equal(s2.jogadores[1].banco[0].dano, 20,
      'contador de Item não é prevenido');
  });

// ---------- F3 Risky Ruins ----------
test('F3: Risky Ruins conta busca p/ Banco no próprio turno', () => {
  const s = batalha();
  sintetico(s, 'atk');
  sintetico(s, 'def');
  campo(s, 'atk', 'def');
  s.estadio = 'me01-127'; s.estadioDono = 1;
  s.estadioCartas = ['me01-127'];
  itemSintetico(s, 'busca', [{ tipo: 'buscarNoDeck', max: 1,
    filtro: { basico: true, categoria: 'Pokemon' }, destino: 'banco' }]);
  const naoDark = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic' &&
    !(c.types || []).includes('Darkness')).id;
  s.jogadores[0].deck = [naoDark, ...s.jogadores[0].deck];
  s.jogadores[0].mao = ['busca'];
  assert.ok(playTrainer(s, 0, 0, { fila: [[0]] }).ok);
  assert.equal(s.jogadores[0].banco[0].dano, 20);
  // Básico {D} da mão: sem contadores. Não-{D} da mão: com (já valia).
  const dark = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage === 'Basic' &&
    (c.types || []).includes('Darkness')).id;
  s.jogadores[0].mao = [dark, naoDark];
  assert.ok(playBasic(s, 0, 0, {}).ok);
  assert.equal(s.jogadores[0].banco.at(-1).dano, 0, 'Dark isento');
  assert.ok(playBasic(s, 0, 0, {}).ok);
  assert.equal(s.jogadores[0].banco.at(-1).dano, 20, 'não-Dark da mão');
});

// ---------- F4 Prêmio a menos ----------
test('F4: Summit/Lillie só em nocaute por dano de ataque', () => {
  // Veneno no checkup: Prêmio normal.
  const s = batalha();
  sintetico(s, 'atk');
  sintetico(s, 'def', { name: "Lillie's Def", hp: 60 });
  campo(s, 'atk', 'def', { def: {
    dano: 50, condicoes: { envenenado: true }, ferramenta: 'sv09-151',
  } });
  s.estadio = 'me06-096'; s.estadioDono = 0;
  s.estadioCartas = ['me06-096', 'me06-097'];
  const antes = s.jogadores[0].premios.length;
  assert.ok(endTurn(s, 0).ok);
  assert.equal(antes - s.jogadores[0].premios.length, 1);
  // Dano de ataque: Summit tira 1 (Incolor 1 -> 0).
  const s2 = batalha();
  sintetico(s2, 'atk', {
    attacks: [{ name: 'Big', cost: [], damage: 100 }] });
  sintetico(s2, 'def', { hp: 60 });
  campo(s2, 'atk', 'def');
  s2.estadio = 'me06-096'; s2.estadioDono = 1;
  s2.estadioCartas = ['me06-096', 'me06-097'];
  const antes2 = s2.jogadores[0].premios.length;
  assert.ok(attack(s2, 0, 0, {}).ok);
  assert.equal(antes2 - s2.jogadores[0].premios.length, 0);
  // Dano de Habilidade com Lillie's Pearl: Prêmio normal.
  const s3 = batalha();
  sintetico(s3, 'atk', {
    abilities: [{ name: 'Zap' }],
    eff: { habilidades: [{ tipo: 'ativada', acoes: [
      { tipo: 'danoUmOponente', n: 100 }] }] },
  });
  sintetico(s3, 'def', { name: "Lillie's Def", hp: 60 });
  campo(s3, 'atk', 'def', { def: { ferramenta: 'sv09-151' } });
  const antes3 = s3.jogadores[0].premios.length;
  assert.ok(useAbility(s3, 0, s3.jogadores[0].ativo.uid, 0,
    { fila: [[s3.jogadores[1].ativo.uid]] }).ok);
  assert.equal(antes3 - s3.jogadores[0].premios.length, 1);
});

// ---------- F5 1 Estádio por turno ----------
test('F5: só 1 Estádio por turno (Ange Floette é a exceção)', () => {
  const s = batalha();
  sintetico(s, 'atk');
  sintetico(s, 'def');
  campo(s, 'atk', 'def');
  s.jogadores[0].mao = ['sv08-180', 'sv08-177', 'me04-080'];
  assert.ok(playTrainer(s, 0, 0, {}).ok);
  assert.equal(playTrainer(s, 0, 0, {}).ok, false,
    'segundo Estádio no turno bloqueado');
  assert.equal(s.estadio, 'sv08-180');
  // Prism Tower num turno, Ange Floette no mesmo turno: permitido.
  const s2 = batalha();
  sintetico(s2, 'atk');
  sintetico(s2, 'def');
  campo(s2, 'atk', 'def');
  s2.jogadores[0].mao = ['me04-080', 'me04-075'];
  assert.ok(playTrainer(s2, 0, 0, {}).ok);
  assert.ok(playTrainer(s2, 0, 0, {}).ok, 'Ange após Prism no turno');
  assert.equal(s2.estadio, 'me04-075');
  assert.ok(s2.jogadores[0].descarte.includes('me04-080'));
  // Turno seguinte do mesmo jogador: pode jogar outro.
  const s3 = batalha();
  sintetico(s3, 'atk');
  sintetico(s3, 'def');
  campo(s3, 'atk', 'def');
  s3.jogadores[0].mao = ['sv08-180', 'sv08-177'];
  assert.ok(playTrainer(s3, 0, 0, {}).ok);
  assert.ok(endTurn(s3, 0).ok);
  assert.ok(endTurn(s3, 1).ok);
  assert.ok(playTrainer(s3, 0, 0, {}).ok);
  assert.equal(s3.estadio, 'sv08-177');
});

// ---------- F6 segundo slot de ferramenta ----------
test('F6: ferramenta no 2º slot funciona (Bomb/Adversity/Badge/Cap)',
  () => {
    // Tremendous Bomb no slot 2.
    const s = batalha();
    sintetico(s, 'mega', { name: 'Mega X ex', suffix: 'ex',
      stage: 'Stage 1',
      attacks: [{ name: 'Big', cost: [], damage: 240 }] });
    sintetico(s, 'def', { hp: 500 });
    campo(s, 'mega', 'def', { def: { ferramenta2: 'me05-082' } });
    assert.ok(attack(s, 0, 0, {}).ok);
    assert.equal(s.jogadores[0].ativo.dano, 120);
    assert.equal(s.jogadores[1].ativo.ferramenta2, null);
    assert.ok(s.jogadores[1].descarte.includes('me05-082'));
    // Adversity Policy no slot 2 (Fraqueza ao tipo do Ativo oponente).
    const s2 = batalha();
    sintetico(s2, 'atk', { types: ['Fire'] });
    sintetico(s2, 'def', { weaknesses: [{ type: 'Fire', value: '×2' }] });
    campo(s2, 'atk', 'def', { def: { ferramenta2: 'me04-074' } });
    const maoAntes = s2.jogadores[1].mao.length;
    assert.ok(attack(s2, 0, 0, {}).ok);
    // 3 do Adversity + 1 da compra do turno que começa.
    assert.equal(s2.jogadores[1].mao.length - maoAntes, 4);
    // Backtrack Badge no slot 2: oferece rejogar as moedas.
    const s3 = batalha();
    sintetico(s3, 'atk', {
      attacks: [{ name: 'Flip', cost: [], damage: 40, effect: 'x' }],
      eff: { ataques: { 0: { acoes: [
        { tipo: 'moedaDanoExtra', n: 10 }] } } },
    });
    sintetico(s3, 'def');
    campo(s3, 'atk', 'def', { atk: { ferramenta2: 'me05-074' } });
    const r3 = attack(s3, 0, 0, {});
    assert.equal(r3.precisaEscolha?.tipo, 'revirarMoedas');
    // Mega Rayquaza Cap no slot 2 de um Pokémon do Banco conta.
    const s4 = batalha();
    sintetico(s4, 'atk');
    sintetico(s4, 'bench');
    sintetico(s4, 'def');
    campo(s4, 'atk', 'def', { atk: { ferramenta: 'me06-100' } });
    s4.jogadores[0].banco = [inst('bench', { ferramenta2: 'me06-100' })];
    const basica = energiaBasica(s4, 'Grass');
    s4.jogadores[0].ativo.energias = [
      { id: basica, tipo: 'Grass', quantidade: 1 }];
    s4.jogadores[0].deck = [basica, basica, ...s4.jogadores[0].deck];
    const r4 = attack(s4, 0, -1, { fila: [[0], [0]] });
    assert.ok(r4.ok, JSON.stringify(r4));
    assert.equal(s4.jogadores[0].ativo.energias.length, 2);
    assert.equal(s4.jogadores[0].banco[0].energias.length, 1);
  });

// ---------- F7 Handheld Fan ----------
test('F7: Handheld Fan move Energia p/ o Banco escolhido pelo dono',
  () => {
    const s = batalha();
    sintetico(s, 'atk');
    sintetico(s, 'def');
    sintetico(s, 'b1');
    sintetico(s, 'b2');
    campo(s, 'atk', 'def', { def: { ferramenta: 'sv06-150' } });
    const basica = energiaBasica(s, 'Grass');
    s.jogadores[0].ativo.energias = [
      { id: basica, tipo: 'Grass', quantidade: 1 }];
    s.jogadores[0].banco = [inst('b1'), inst('b2')];
    const destino = s.jogadores[0].banco[1].uid;
    assert.ok(attack(s, 0, 0, { fila: [[destino]] }).ok);
    assert.equal(s.jogadores[0].ativo.energias.length, 0);
    assert.equal(s.jogadores[0].banco[0].energias.length, 0);
    assert.equal(s.jogadores[0].banco[1].energias.length, 1);
  });

// ---------- F8 Dizzying Valley ----------
test('F8: Dizzying mantém Confuso ao evoluir/devolver, tira o resto',
  () => {
    const s = batalha();
    sintetico(s, 'base', { name: 'Base' });
    sintetico(s, 'evo', { name: 'Evo', stage: 'Stage 1',
      evolveFrom: 'Base' });
    sintetico(s, 'def');
    campo(s, 'base', 'def', { atk: {
      condicoes: { confuso: true, envenenado: true } } });
    s.jogadores[0].deck = ['evo', ...s.jogadores[0].deck];
    s.estadio = 'me02-088'; s.estadioDono = 0;
    s.estadioCartas = ['me02-088'];
    itemSintetico(s, 'buscaevo', [{ tipo: 'buscarEvoluirSi' }]);
    s.jogadores[0].mao = ['buscaevo'];
    assert.ok(playTrainer(s, 0, 0, { fila: [[0]] }).ok);
    assert.equal(s.jogadores[0].ativo.id, 'evo');
    assert.deepEqual(s.jogadores[0].ativo.condicoes, { confuso: true });
    // Devolver o Ativo do oponente: Confuso fica, veneno sai.
    const s2 = batalha();
    sintetico(s2, 'atk');
    sintetico(s2, 'base', { name: 'Base' });
    sintetico(s2, 'evo', { name: 'Evo', stage: 'Stage 1',
      evolveFrom: 'Base' });
    campo(s2, 'atk', 'evo', { def: {
      pilha: ['base'],
      condicoes: { confuso: true, envenenado: true } } });
    s2.estadio = 'me02-088'; s2.estadioDono = 0;
    s2.estadioCartas = ['me02-088'];
    itemSintetico(s2, 'devolve', [{ tipo: 'devolveAtivoOponente' }]);
    s2.jogadores[0].mao = ['devolve'];
    assert.ok(playTrainer(s2, 0, 0, {}).ok);
    assert.equal(s2.jogadores[1].ativo.id, 'base');
    assert.deepEqual(s2.jogadores[1].ativo.condicoes, { confuso: true });
  });

// ---------- F9 fonte do dano ----------
test('F9: dano de Habilidade não dispara ferramenta de ataque', () => {
  const habDano = (tipo) => ({
    abilities: [{ name: 'Zap' }],
    eff: { habilidades: [{ tipo: 'ativada', acoes: [
      { tipo: 'danoUmOponente', n: 60 }] }] },
    types: [tipo],
  });
  // Lucky Helmet: sem compra em dano de Habilidade; com compra no ataque.
  const s = batalha();
  sintetico(s, 'atk', habDano('Colorless'));
  sintetico(s, 'def');
  campo(s, 'atk', 'def', { def: { ferramenta: 'sv06-158' } });
  const maoAntes = s.jogadores[1].mao.length;
  assert.ok(useAbility(s, 0, s.jogadores[0].ativo.uid, 0,
    { fila: [[s.jogadores[1].ativo.uid]] }).ok);
  assert.equal(s.jogadores[1].ativo.dano, 60);
  assert.equal(s.jogadores[1].mao.length, maoAntes);
  // Occa Berry: Habilidade {R} não reduz nem descarta a berry.
  const s2 = batalha();
  sintetico(s2, 'atk', habDano('Fire'));
  sintetico(s2, 'def');
  campo(s2, 'atk', 'def', { def: { ferramenta: 'sv07-140' } });
  assert.ok(useAbility(s2, 0, s2.jogadores[0].ativo.uid, 0,
    { fila: [[s2.jogadores[1].ativo.uid]] }).ok);
  assert.equal(s2.jogadores[1].ativo.dano, 60);
  assert.equal(s2.jogadores[1].ativo.ferramenta, 'sv07-140');
  // Ataque {R} de 60: berry reduz a 0 e é descartada.
  const s3 = batalha();
  sintetico(s3, 'atk', { types: ['Fire'],
    attacks: [{ name: 'Hit', cost: [], damage: 60 }] });
  sintetico(s3, 'def');
  campo(s3, 'atk', 'def', { def: { ferramenta: 'sv07-140' } });
  assert.ok(attack(s3, 0, 0, {}).ok);
  assert.equal(s3.jogadores[1].ativo.dano, 0);
  assert.equal(s3.jogadores[1].ativo.ferramenta, null);
  // Neutralization Zone: Habilidade de ex não é prevenida.
  const s4 = batalha();
  sintetico(s4, 'atk', { ...habDano('Colorless'),
    name: 'Atk ex', suffix: 'ex' });
  sintetico(s4, 'def');
  campo(s4, 'atk', 'def');
  s4.estadio = 'sv06.5-060'; s4.estadioDono = 1;
  s4.estadioCartas = ['sv06.5-060'];
  assert.ok(useAbility(s4, 0, s4.jogadores[0].ativo.uid, 0,
    { fila: [[s4.jogadores[1].ativo.uid]] }).ok);
  assert.equal(s4.jogadores[1].ativo.dano, 60);
  // Survival Brace: Habilidade nocauteia mesmo com HP cheio.
  const s5 = batalha();
  sintetico(s5, 'atk', habDano('Colorless'));
  sintetico(s5, 'def', { hp: 50 });
  campo(s5, 'atk', 'def', { def: { ferramenta: 'sv06-164' } });
  s5.jogadores[1].banco = [inst('def')];
  assert.ok(useAbility(s5, 0, s5.jogadores[0].ativo.uid, 0,
    { fila: [[s5.jogadores[1].ativo.uid]] }).ok);
  assert.equal(s5.jogadores[1].descarte.includes('sv06-164'), true);
  assert.notEqual(s5.jogadores[1].ativo?.dano, 40,
    'não sobrou com 10 HP');
});

// ---------- Bravery Charm (Expandido, fora do Padrão) ----------
test('Bravery Charm: +50 HP só em Básico (nomePokemon Basic)', () => {
  const s = batalha();
  sintetico(s, 'bas', { hp: 100 });
  sintetico(s, 'evo', { hp: 100, stage: 'Stage 1' });
  sintetico(s, 'def');
  campo(s, 'bas', 'def', { atk: { ferramenta: 'sv07-175' } });
  assert.equal(hpMax(s, s.jogadores[0].ativo), 150);
  s.jogadores[0].ativo = inst('evo', { ferramenta: 'sv07-175' });
  assert.equal(hpMax(s, s.jogadores[0].ativo), 100);
});
