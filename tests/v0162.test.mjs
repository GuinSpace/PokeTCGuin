// v0.16.2 — auditoria da v0.16.1 + ampliações (2026-12-25):
// fóssil fora de jogo é Item (não entra em busca de Pokémon),
// moeda inicial revela antes de qualquer ação/turno (IA vs IA,
// Começar, pausa), Lampent/Grimsley conforme o texto, scroll da
// grade da moeda, modal decklist rolável, fallback de imagem
// entre línguas, tooltip "Deck salvo" inteiro, feedback visível
// ao copiar/importar/duplicar/exportar e recuperação obrigatória
// do descarte sem escolher 0. Save schema v5, coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  isBasicPokemon, ehPokemonForaDeJogo, ehBasicoForaDeJogo,
  cardDef, cardDefForaDeJogo, cartaCombina, searchCandidates,
  playTrainer, playBasic, attack, canEvolveOnto, useStadium,
} from '../jogo/js/core/battle.js';
import {
  cardImageUrl, proximaImagemFallback, IMAGEM_MEW_RGB,
} from '../jogo/js/core/packs.js';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const FOSSIL = 'me05-072'; // Antique Armor Fossil
const FOSSEIS = Object.keys(cards).filter((id) => efeitos[id]?.fossil);

function batalha(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects: efeitos, seed, nomes: ['Guinsilva', 'IA'],
    iaB: true,
  });
  const idx = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  startBattle(state);
  state.jogadorAtual = 0;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[0].apoiadorUsado = false;
  return state;
}

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.16.8', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
    assert.ok(STRINGS[l].deckDuplicado, l);
    assert.ok(STRINGS[l].arquivoExportado, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.8<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.16.8';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('fóssil fora de jogo é Item; em campo, Básico jogável', () => {
  const state = batalha();
  assert.equal(FOSSEIS.length, 8);
  for (const id of FOSSEIS) {
    assert.equal(ehPokemonForaDeJogo(state, id), false, id);
    assert.equal(ehBasicoForaDeJogo(state, id), false, id);
    assert.equal(cardDefForaDeJogo(state, id).category, 'Trainer', id);
    assert.equal(cardDefForaDeJogo(state, id).trainerType, 'Item', id);
    // Em campo/preparação continua Básico Incolor de 60 HP.
    assert.equal(isBasicPokemon(state, id), true, id);
    assert.equal(cardDef(state, id).category, 'Pokemon', id);
    assert.equal(cardDef(state, id).hp, 60, id);
  }
  // Baixar da mão p/ o Banco continua funcionando.
  const eu = state.jogadores[0];
  eu.mao = [FOSSIL];
  eu.banco = [];
  assert.equal(playBasic(state, 0, 0).ok, true);
  assert.equal(eu.banco[0].id, FOSSIL);
  // E evolui p/ quem evolveFrom é o fóssil (Tyrunt <- Jaw Fossil).
  eu.banco = [{ uid: 999, id: 'me03-068', dano: 0, energias: [],
    ferramentas: [], condicoes: {}, turnoBaixado: 0 }];
  assert.equal(canEvolveOnto(state, 0, 'me03-044', eu.banco[0]), true);
});

test('nenhum filtro de Pokémon/Básico/tipo aceita fóssil', () => {
  const state = batalha();
  const filtrosPokemon = [
    { categoria: 'Pokemon' }, { basico: true },
    { categoria: 'Pokemon', basico: true },
    { semCaixaRegras: true }, { tipoPokemon: 'Colorless' },
    { categoria: 'Pokemon', hpMax: 70 },
    { trainerTypes: ['Supporter'] }, { trainerTypes: ['Stadium'] },
  ];
  for (const filtro of filtrosPokemon) {
    for (const id of FOSSEIS) {
      assert.equal(cartaCombina(state, id, filtro), false,
        `${id} ${JSON.stringify(filtro)}`);
    }
  }
  // Busca de Item/Treinador/qualquer carta continua achando.
  for (const filtro of [{ categoria: 'Trainer' },
    { categoria: 'Trainer', trainerTypes: ['Item'] }, {}]) {
    assert.equal(cartaCombina(state, FOSSIL, filtro), true,
      JSON.stringify(filtro));
  }
});

test('Buddy-Buddy Poffin não baixa fóssil p/ o Banco', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.banco = [];
  eu.deck = [FOSSIL, 'me01-001', ...eu.deck];
  eu.mao = ['me01-167']; // Buddy-Buddy Poffin
  const candidatos = searchCandidates(state, 0,
    { basico: true, hpMax: 70 }, 'me01-167');
  assert.ok(!candidatos.includes(0)); // índice do fóssil fora
  // Nem forçando o índice do fóssil ele entra.
  const r2 = playTrainer(state, 0, 0, { fila: [[0]] });
  assert.equal(r2.ok, true);
  assert.ok(!eu.banco.some((b) => b.id === FOSSIL));
});

test('Night Stretcher/Lana/Sacred Ash não pegam fóssil como Pokémon', () => {
  for (const treinador of ['me01-173', 'sv06-155', 'me03-115']) {
    const state = batalha();
    const eu = state.jogadores[0];
    eu.descarte = [FOSSIL];
    eu.mao = [treinador];
    const r = playTrainer(state, 0, 0, {});
    assert.equal(r.ok, false, treinador);
    assert.equal(r.erro, 'condicaoUso', treinador);
    assert.deepEqual(eu.descarte, [FOSSIL], treinador);
  }
});

test('Fossil Quarry busca Item Antique e põe no Banco', () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.banco = [];
  eu.deck = [FOSSIL, 'me03-069', ...eu.deck];
  state.estadio = 'me05-076';
  const r1 = useStadium(state, 0, {});
  assert.equal(r1.precisaEscolha?.tipo, 'buscarNoDeck');
  const r2 = useStadium(state, 0, { fila: [[0, 1]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(eu.banco.map((b) => b.id).sort(), [FOSSIL, 'me03-069'].sort());
  assert.ok(!eu.mao.includes(FOSSIL));
});

test('Lampent busca Lampent p/ o Banco, não p/ a mão', () => {
  assert.equal(efeitos['me05-037'].ataques[0].acoes[0].destino, 'banco');
  assert.equal(efeitos['me05-037'].ataques[0].acoes[0].bancoQualquer, true);
  const state = batalha();
  const eu = state.jogadores[0];
  eu.banco = [];
  eu.deck = ['me05-037', 'me05-037', ...eu.deck];
  eu.ativo = { uid: 998, id: 'me05-037', dano: 0,
    energias: ['energia-basica-fogo'], ferramentas: [],
    condicoes: {}, turnoBaixado: 0 };
  const custo = cards['me05-037'].attacks[0].cost;
  eu.ativo.energias = custo.map((tipo) => ({ id: 'energia-basica-psiquica', tipo }));
  const maoAntes = eu.mao.length;
  const r1 = attack(state, 0, 0, {});
  assert.equal(r1.precisaEscolha?.tipo, 'buscarNoDeck');
  const r2 = attack(state, 0, 0, { fila: [[0, 1]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(eu.banco.map((b) => b.id), ['me05-037', 'me05-037']);
  assert.equal(eu.mao.length, maoAntes);
});

test("Grimsley's Move aceita Evolução Darkness do topo, não fóssil", () => {
  const state = batalha();
  const eu = state.jogadores[0];
  eu.banco = [];
  // Evolução {D} qualquer do catálogo + fóssil no topo 7.
  const evolucaoD = Object.values(cards).find((c) =>
    c.category === 'Pokemon' && c.stage !== 'Basic' &&
    (c.types || []).includes('Darkness'));
  assert.ok(evolucaoD);
  eu.deck = [FOSSIL, evolucaoD.id, ...eu.deck];
  eu.mao = ['me02-090'];
  const r1 = playTrainer(state, 0, 0, {});
  assert.equal(r1.precisaEscolha?.tipo, 'olharTopo');
  const ids = r1.precisaEscolha.opcoes.map((o) => eu.deck[o.indice]);
  assert.ok(ids.includes(evolucaoD.id));
  // Topo inteiro no modal (grupo 4): o fóssil aparece, mas
  // bloqueado — fora dos candidatos clicáveis.
  assert.ok(ids.includes(FOSSIL));
  const candidatos = r1.precisaEscolha.candidatos
    .map((idx) => eu.deck[idx]);
  assert.ok(candidatos.includes(evolucaoD.id));
  assert.ok(!candidatos.includes(FOSSIL));
  const indice = r1.precisaEscolha.opcoes
    .find((o) => eu.deck[o.indice] === evolucaoD.id).indice;
  const r2 = playTrainer(state, 0, 0, { fila: [[indice]] });
  assert.equal(r2.ok, true);
  assert.deepEqual(eu.banco.map((b) => b.id), [evolucaoD.id]);
});

test('recuperação obrigatória do descarte exige 1; "up to" aceita 0', () => {
  const obrigatorias = ['sv06-021', 'sv06-055', 'sv07-057',
    'sv08-087', 'sv09-124', 'me01-173'];
  for (const id of obrigatorias) {
    const acoes = JSON.stringify(efeitos[id]);
    assert.ok(acoes.includes('"min":1'), id);
  }
  // Slowpoke: descarte só com Pokémon -> escolha com min 1 e
  // confirmar vazio não resolve (motor completa a obrigatória).
  const state = batalha();
  const eu = state.jogadores[0];
  eu.descarte = ['me01-001'];
  eu.ativo = { uid: 997, id: 'sv07-057', dano: 0,
    energias: (cards['sv07-057'].attacks[0].cost || [])
      .map(() => 'energia-basica-agua'),
    ferramentas: [], condicoes: {}, turnoBaixado: 0 };
  const r1 = attack(state, 0, 0, {});
  assert.equal(r1.precisaEscolha?.min, 1);
  const r2 = attack(state, 0, 0, { fila: [[]] });
  assert.equal(r2.ok, true);
  assert.ok(eu.mao.includes('me01-001'));
  assert.ok(!eu.descarte.includes('me01-001'));
});

test('moeda inicial: Começar bloqueado e IA espera a revelação', () => {
  assert.ok(mainJs.includes(
    "eu.ativo && batalha.moedaInicialRevelada ? '' : 'disabled'"));
  assert.ok(mainJs.includes(
    'if (!batalha.moedaInicialRevelada) return;'));
  // IA vs IA espera revelar antes da primeira ação e de cada ação.
  assert.ok(mainJs.includes('await esperarMoedas(geracao);'));
  const loop = mainJs.slice(mainJs.indexOf('Moeda inicial gira e revela ANTES'));
  assert.ok(loop.indexOf('moedaInicialRevelada') <
    loop.indexOf('aiNextAction'));
  // Turno IA normal e pós-ação também esperam a fila revelar.
  assert.ok((mainJs.match(/await esperarMoedas\(geracao\)/g) || [])
    .length >= 4);
  // aguardandoAnimacao inclui moeda pendente (promoção/fim/ações).
  assert.ok(mainJs.includes('moedaPendente() ||'));
  // Chat não vaza quem começa durante o giro.
  assert.ok(mainJs.includes("e.chave !== 'logInicio'"));
  assert.ok(mainJs.includes('!batalha?.moedaInicialRevelada'));
});

test('pausar IA vs IA congela o giro; fila não vaza p/ outra partida', () => {
  assert.ok(mainJs.includes('batalhaDona: batalha'));
  assert.ok(mainJs.includes('item.batalhaDona !== batalha'));
  assert.ok(mainJs.includes("el.classList.toggle('moeda-pausada', pausado)"));
  assert.ok(css.includes(
    '.moeda-overlay.moeda-pausada .moeda-giro'));
  assert.ok(css.includes('animation-play-state:paused'));
  // Tempo do giro só acumula despausado (tique de 50 ms).
  assert.ok(mainJs.includes('if (!pausado) decorrido += agora - ultimo;'));
});

test('scroll da grade da moeda e do painel preservado ao Salvar', () => {
  assert.ok(mainJs.includes('scrollGradeAntes'));
  assert.ok(mainJs.includes('scrollPainelAntes'));
  assert.ok(mainJs.includes('jaNasConfiguracoes'));
  assert.ok(mainJs.includes('const scrollGrade = gradeMoeda.scrollTop;'));
  assert.ok(mainJs.includes('gradeMoeda.scrollTop = scrollGradeAntes;'));
});

test('modal Importar/Exportar rolável, botões sticky e 44px', () => {
  const bloco = css.slice(css.indexOf('v0.16.2 — auditoria'));
  assert.ok(bloco.includes('.modal-caixa.competitivo-modal'));
  assert.ok(bloco.includes('overflow-y:auto'));
  assert.ok(bloco.includes('max-height:calc(100dvh - 20px)'));
  assert.ok(bloco.includes(
    '.competitivo-modal .competitivos-acoes { position:sticky;'));
  assert.ok(bloco.includes('min-height:44px'));
  // Modais irmãos da mesma classe também rolam.
  for (const classe of ['caixa-venda', 'caixa-sair-editor',
    'caixa-duplicar-deck']) {
    assert.ok(bloco.includes(classe), classe);
  }
});

test('fallback de imagem: língua ausente e 404 caem p/ inglês/verso', () => {
  const catalogos = {
    en: { 'x-001': { id: 'x-001', image: 'https://assets.tcgdex.net/en/me/x/001' } },
    'pt-BR': { 'x-001': { id: 'x-001', image: '' } },
  };
  assert.equal(cardImageUrl(catalogos['pt-BR']['x-001'], 'low', catalogos),
    'https://assets.tcgdex.net/en/me/x/001/low.webp');
  assert.equal(proximaImagemFallback(
    'https://assets.tcgdex.net/pt/me/30th/R/low.webp'),
    'https://assets.tcgdex.net/en/me/30th/R/low.webp');
  assert.equal(proximaImagemFallback(
    'https://assets.tcgdex.net/en/me/30th/R/low.webp'),
    'img/verso-carta.jpg');
  assert.equal(proximaImagemFallback('img/verso-carta.jpg'), null);
  assert.equal(proximaImagemFallback(''), null);
  // Mew RGB continua no scan real; handler global ligado.
  assert.ok(IMAGEM_MEW_RGB['30th-R'].includes('pokellector'));
  assert.ok(mainJs.includes("document.addEventListener('error'"));
  assert.ok(mainJs.includes('proximaImagemFallback(src)'));
  assert.ok(mainJs.includes(
    'return cardImageUrl(card, tamanho, catalogs);'));
});

test('tooltip Deck salvo do topo aparece embaixo, inteiro', () => {
  const bloco = css.slice(css.indexOf('v0.16.2 — auditoria'));
  assert.ok(bloco.includes('.construtor-cabecalho .tooltip-deck-salvo'));
  assert.ok(bloco.includes('top:calc(100% + 9px)'));
  assert.ok(bloco.includes('tooltip-salvo-abaixo'));
  // Único tooltip customizado do jogo (resto é title nativo).
  assert.equal((mainJs.match(/tooltip-deck-salvo/g) || []).length, 3);
});

test('feedback visível: copiar/importar/duplicar/exportar/salvar', () => {
  assert.ok(mainJs.includes('function mostrarFeedback(texto)'));
  for (const trecho of [
    "mostrarFeedback(tr('deckCopiado'))",
    "mostrarFeedback(tr('deckImportado')",
    "mostrarFeedback(tr('deckDuplicado'))",
    "mostrarFeedback(tr('arquivoExportado'))",
    "mostrarFeedback(tr('textoCopiado'))",
    "mostrarFeedback(tr('deckBaseCriado'",
  ]) assert.ok(mainJs.includes(trecho), trecho);
  // Copiar histórico/rival: toast mantido (competitivo saiu na
  // v0.16.3 — o botão some em vez de avisar).
  assert.equal((mainJs.match(/mostrarFeedback\(tr\('deckCopiado'\)\)/g) || [])
    .length, 2);
  const bloco = css.slice(css.indexOf('v0.16.2 — auditoria'));
  assert.ok(bloco.includes('.feedback-toast'));
  assert.ok(bloco.includes('top:calc(72px'));
  assert.ok(bloco.includes('pointer-events:none'));
});

test('auditoria de filtros: fóssil só casa em filtro legítimo', () => {
  const state = batalha();
  let filtros = 0;
  let ilegitimos = [];
  const andar = (o, id) => {
    if (Array.isArray(o)) return o.forEach((v) => andar(v, id));
    if (!o || typeof o !== 'object') return;
    if (o.filtro && typeof o.filtro === 'object') {
      filtros++;
      const f = o.filtro;
      const legitimo = !Object.keys(f).length ||
        f.categoria === 'Trainer' || f.nomeContem === 'Antique';
      if (!legitimo && FOSSEIS.some((fid) =>
        cartaCombina(state, fid, f, id))) ilegitimos.push([id, f]);
    }
    Object.values(o).forEach((v) => andar(v, id));
  };
  for (const [id, e] of Object.entries(efeitos)) {
    if (e && typeof e === 'object') andar(e, id);
  }
  assert.ok(filtros >= 300, `filtros ${filtros}`);
  assert.deepEqual(ilegitimos, []);
});

test('auditoria destino Banco: nenhum entrega não-Básico na mão', () => {
  let banco = 0;
  const problemas = [];
  const andar = (o, id) => {
    if (Array.isArray(o)) return o.forEach((v) => andar(v, id));
    if (!o || typeof o !== 'object') return;
    if (o.destino === 'banco' &&
        ['buscarNoDeck', 'olharTopo', 'buscarAlternativas']
          .includes(o.tipo)) {
      banco++;
      const filtros = o.filtro ? [o.filtro]
        : (o.alternativas || []).map((a) => a.filtro);
      const state = batalha();
      const cand = Object.keys(cards).filter((cid) =>
        filtros.some((f) => cartaCombina(state, cid, f, id)));
      if (cand.some((cid) => !ehBasicoForaDeJogo(state, cid)) &&
          !o.bancoQualquer) problemas.push(id);
    }
    Object.values(o).forEach((v) => andar(v, id));
  };
  for (const [id, e] of Object.entries(efeitos)) {
    if (e && typeof e === 'object') andar(e, id);
  }
  assert.ok(banco >= 50, `banco ${banco}`);
  assert.deepEqual(problemas, []);
});
