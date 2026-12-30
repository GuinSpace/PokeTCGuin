// Retomar batalha interrompida (relatório 09, vProto0.0.8):
// r3 escopo Carreira/Livre/Competitivo/Espelho/Rival (fora IA vs
// IA e Teste), r4 batalhaId no envelope E no histórico (nunca
// creditar recompensa duas vezes), r6 salvar a cada ação
// concluída. (r1 faixa na Batalhar, r2 slot por carreira e r5
// descartar de versão anterior foram decididos depois e
// aplicados sobre esta base.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive,
  setupToggleBench, isBasicPokemon, BASIC_ENERGY,
} from '../jogo/js/core/battle.js';
import { aiNextAction, aiResolvePending } from '../jogo/js/core/ai.js';
import {
  serializarPartida, restaurarPartida, resumoPartida,
  gerarBatalhaId, ehTipoBatalhaRetomavel, batalhaRetomavel,
  batalhaJaNoHistorico, entradaHistoricoDaBatalha,
  TIPOS_BATALHA_RETOMAVEIS,
} from '../jogo/js/core/partida-salva.js';
import { registrarHistoricoBatalha } from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const lerJson = (p) => JSON.parse(texto(p));
const decks = lerJson('../jogo/data/decks-iniciais.json');
const cards = lerJson('../jogo/data/cartas.en.json');
const effects = lerJson('../jogo/data/efeitos.json');
const markers = lerJson('../jogo/data/marcadores.json');
const idsConhecidos = new Set([
  ...Object.keys(cards), ...Object.keys(BASIC_ENERGY),
]);
const META = {
  dificuldade: 'dificil', faixa: 'dificil', tipoOponente: 'Fire',
  arquetipo: null, nomeOponente: 'Marina', semRecompensa: false,
  deckOponente: decks.fogo.cartas,
};
function envelopeDe(state, extra = {}) {
  return serializarPartida({
    state, tipoBatalha: 'aleatoria', meta: META,
    moedaFace: { id: 'exemplo' }, carreiraArquivo: 'guinsilva.json',
    batalhaId: 'teste-1', versaoJogo: 'v0.17.1', ...extra,
  });
}
function restaurar(envelope, extra = {}) {
  // Passa pelo JSON de verdade (arquivo/localStorage).
  const lido = envelope === undefined ? undefined
    : JSON.parse(JSON.stringify(envelope));
  return restaurarPartida(lido, {
    cards, effects, markers, idsConhecidos,
    versaoAtual: 'v0.17.1', ...extra,
  });
}
function rngSemeado(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function novaPartida(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, markers, seed,
    nomes: ['Guinsilva', 'Marina'], iaA: true, iaB: true,
  });
  assert.equal(startBattle(state).ok, true);
  return state;
}
function passo(state, rng) {
  if (state.fase !== 'jogando') return false;
  if (state.pendente) { aiResolvePending(state); return true; }
  const acao = aiNextAction(state, state.jogadorAtual,
    { dificuldade: 'dificil', rng });
  return acao?.tipo !== 'precisaEscolha';
}
function jogarAte(state, criterio, seedRng = 7, max = 600) {
  const rng = rngSemeado(seedRng);
  let passos = 0;
  while (state.fase === 'jogando' && passos < max) {
    if (criterio(state)) return true;
    if (!passo(state, rng)) break;
    passos++;
  }
  return criterio(state);
}
const semUids = (v) =>
  JSON.stringify(v).replace(/"p\d+"/g, '"pN"');

test('r3: escopo retomável, IA vs IA e Teste fora', () => {
  assert.deepEqual([...TIPOS_BATALHA_RETOMAVEIS].sort(),
    ['aleatoria', 'competitivo', 'espelho', 'livre', 'rival']);
  for (const tipo of TIPOS_BATALHA_RETOMAVEIS) {
    assert.equal(ehTipoBatalhaRetomavel(tipo), true, tipo);
    assert.equal(batalhaRetomavel({ tipoBatalha: tipo }), true, tipo);
  }
  for (const tipo of ['iaVsIa', 'teste', null, undefined, 'outro']) {
    assert.equal(ehTipoBatalhaRetomavel(tipo), false, String(tipo));
    assert.equal(batalhaRetomavel({ tipoBatalha: tipo }), false);
  }
  // Espectador nunca, mesmo com tipo retomável.
  assert.equal(batalhaRetomavel(
    { tipoBatalha: 'aleatoria', espectador: true }), false);
  assert.equal(batalhaRetomavel(null), false);
});

test('bifurcação no meio: restaurada termina idêntica', () => {
  const original = novaPartida();
  assert.equal(jogarAte(original, (s) => s.turno >= 4), true);
  const envelope = envelopeDe(original);
  // Envelope pequeno: sem catálogo/efeitos dentro.
  const bytes = JSON.stringify(envelope).length;
  assert.ok(bytes < 60000, `envelope ${bytes} B`);
  assert.equal(envelope.estado.cards, undefined);
  assert.equal(envelope.estado.effects, undefined);
  assert.equal(envelope.estado.eventosAnimacao, undefined);
  const r = restaurar(envelope);
  assert.equal(r.ok, true, r.erro);
  assert.equal(r.batalhaId, 'teste-1');
  assert.deepEqual(r.meta, META);
  assert.equal(r.state.cards, cards);
  // Os dois lados com a mesma pilotagem até o fim.
  assert.equal(jogarAte(original, (s) => s.fase === 'fim', 99), true);
  assert.equal(jogarAte(r.state, (s) => s.fase === 'fim', 99), true);
  assert.equal(r.state.vencedor, original.vencedor);
  assert.equal(r.state.motivoVitoria, original.motivoVitoria);
  assert.equal(r.state.turno, original.turno);
  assert.equal(r.state.rngState, original.rngState);
  assert.equal(semUids(r.state.log), semUids(original.log));
  assert.deepEqual(r.state.jogadores.map((p) => p.premios.length),
    original.jogadores.map((p) => p.premios.length));
});

test('preparação: Ativo/Banco escolhidos sobrevivem e uid não colide', () => {
  // Acha semente com 2+ Básicos na mão do jogador.
  let state = null;
  for (let seed = 1; seed < 200 && !state; seed++) {
    const candidato = createBattle({
      deckA: expandDeck(decks.grama.cartas),
      deckB: expandDeck(decks.fogo.cartas),
      cards, effects, markers, seed,
      nomes: ['Guinsilva', 'Marina'], iaB: true,
    });
    const basicos = candidato.jogadores[0].mao
      .filter((id) => isBasicPokemon(candidato, id)).length;
    if (basicos >= 2) state = candidato;
  }
  assert.ok(state, 'semente com 2 Básicos');
  const idxAtivo = state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(state, id));
  assert.equal(setupChooseActive(state, 0, idxAtivo).ok, true);
  const r = restaurar(envelopeDe(state));
  assert.equal(r.ok, true, r.erro);
  assert.equal(r.state.fase, 'preparacao');
  assert.equal(r.state.jogadores[0].ativo.id,
    state.jogadores[0].ativo.id);
  // Baixar outro Básico depois de retomar (página nova): uid novo
  // não pode reusar o de quem já está em campo (cenário E3).
  const idxBanco = r.state.jogadores[0].mao
    .findIndex((id) => isBasicPokemon(r.state, id));
  assert.ok(idxBanco >= 0);
  assert.equal(setupToggleBench(r.state, 0, idxBanco).ok, true);
  const uids = [r.state.jogadores[0].ativo,
    ...r.state.jogadores[0].banco].map((p) => p.uid);
  assert.equal(new Set(uids).size, uids.length, uids.join(','));
});

test('pendente do motor e Set da IA sobrevivem ao JSON', () => {
  const state = novaPartida();
  jogarAte(state, (s) => s.turno >= 3);
  const uidBanco = state.jogadores[0].banco[0]?.uid || 'p1';
  state.pendente = { tipo: 'promover', jogador: 0, opcoes: [uidBanco] };
  state._aiTreinadorFalho = new Set(['sv01-001']);
  const r = restaurar(envelopeDe(state));
  assert.equal(r.ok, true, r.erro);
  assert.deepEqual(r.state.pendente, state.pendente);
  assert.ok(r.state._aiTreinadorFalho instanceof Set);
  assert.deepEqual([...r.state._aiTreinadorFalho], ['sv01-001']);
  const resumo = resumoPartida(envelopeDe(state));
  assert.equal(resumo.nomeOponente, 'Marina');
  assert.equal(resumo.pendente.tipo, 'promover');
  assert.equal(resumo.batalhaId, 'teste-1');
});

test('malformado/fora do escopo/sem id: {ok:false}, nunca lança', () => {
  const state = novaPartida();
  const bom = envelopeDe(state);
  const casos = [
    null, undefined, 42, 'texto', [],
    { ...bom, formato: 99 },
    { ...bom, tipo: 'outro' },
    { ...bom, tipoBatalha: 'iaVsIa' },
    { ...bom, tipoBatalha: 'teste' },
    { ...bom, batalhaId: null },
    { ...bom, batalhaId: '' },
    { ...bom, estado: null },
    { ...bom, estado: { ...bom.estado, fase: 'estranha' } },
    { ...bom, estado: { ...bom.estado, jogadores: [] } },
  ];
  const cartaFora = JSON.parse(JSON.stringify(bom));
  cartaFora.estado.jogadores[0].mao = ['carta-que-nao-existe'];
  casos.push(cartaFora);
  const uidDup = JSON.parse(JSON.stringify(bom));
  if (uidDup.estado.jogadores[0].banco[0] &&
      uidDup.estado.jogadores[0].ativo) {
    uidDup.estado.jogadores[0].banco[0].uid =
      uidDup.estado.jogadores[0].ativo.uid;
    casos.push(uidDup);
  }
  for (const caso of casos) {
    const r = restaurar(caso);
    assert.equal(r.ok, false, JSON.stringify(caso)?.slice(0, 80));
    assert.ok(r.erro);
  }
});

test('versão diferente: núcleo não retoma (r5 descarta na tela)', () => {
  const envelope = envelopeDe(novaPartida(),
    { versaoJogo: 'v0.16.7' });
  const r = restaurar(envelope);
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'versao-diferente');
  assert.equal(r.versaoSalva, 'v0.16.7');
  assert.equal(r.versaoAtual, 'v0.17.1');
  // Aceite explícito (decisão futura dele) retoma o mesmo envelope.
  assert.equal(restaurar(envelope,
    { aceitarVersaoDiferente: true }).ok, true);
  // Sem versão gravada/atual informada, não inventa bloqueio.
  assert.equal(restaurar(envelopeDe(novaPartida(),
    { versaoJogo: null })).ok, true);
});

test('r4: batalhaId no histórico barra crédito duplo', () => {
  const ids = new Set(Array.from({ length: 200 },
    () => gerarBatalhaId()));
  assert.equal(ids.size, 200);
  const dados = { historicoBatalhas: [] };
  assert.equal(batalhaJaNoHistorico(dados, 'teste-1'), false);
  registrarHistoricoBatalha(dados, {
    batalhaId: 'teste-1', tipo: 'aleatoria', vitoria: true,
    recompensa: { moedas: 500, pacotes: 1 },
  });
  assert.equal(batalhaJaNoHistorico(dados, 'teste-1'), true);
  assert.equal(batalhaJaNoHistorico(dados, 'outra'), false);
  assert.equal(batalhaJaNoHistorico(dados, null), false);
  assert.equal(batalhaJaNoHistorico(null, 'teste-1'), false);
  assert.equal(entradaHistoricoDaBatalha(dados, 'teste-1')
    .recompensa.moedas, 500);
  assert.equal(entradaHistoricoDaBatalha(dados, 'outra'), null);
  // Envelope de fim com recompensa já aplicada carrega o valor.
  const fim = envelopeDe(novaPartida(), {
    recompensaAplicada: true,
    recompensa: { moedas: 500, pacotes: 1, promoId: null },
  });
  const r = restaurar(fim);
  assert.equal(r.recompensaAplicada, true);
  assert.equal(r.recompensa.moedas, 500);
});

test('platform web: envelope por carreira, separado das carreiras', async () => {
  const mapa = new Map();
  globalThis.localStorage = {
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
  try {
    const platform = await import('../jogo/js/platform.js');
    const envelope = { formato: 1, batalhaId: 'x' };
    assert.equal(await platform.loadSavedBattle(
      'navegador', 'a.json'), null);
    await platform.storeSavedBattle('navegador', 'a.json', envelope);
    await platform.storeSavedBattle('navegador', 'b.json',
      { formato: 1, batalhaId: 'y' });
    assert.deepEqual(await platform.loadSavedBattle(
      'navegador', 'a.json'), envelope);
    // Chave própria por carreira, fora da chave das carreiras.
    assert.ok(mapa.has('pokemon-tcg-batalha-v1:a.json'));
    assert.equal(mapa.has('pokemon-tcg-carreiras-v3'), false);
    await platform.deleteSavedBattle('navegador', 'a.json');
    assert.equal(await platform.loadSavedBattle(
      'navegador', 'a.json'), null);
    assert.equal((await platform.loadSavedBattle(
      'navegador', 'b.json')).batalhaId, 'y');
  } finally {
    delete globalThis.localStorage;
  }
});

test('fiação: main salva por ação, faixa, confirmação e r4', () => {
  const main = texto('../jogo/js/main.js');
  // r6: checkpoint inicial, preparação, cada ação dele e da IA,
  // envelope fim antes de creditar, flush ao fechar/esconder.
  assert.match(main, /void salvarBatalhaAgora\(batalha\);/);
  assert.match(main, /agendarSalvarBatalha\(batalha\); \/\/ r6/);
  assert.match(main,
    /if \(state\.fase === 'fim'\) await salvarBatalhaAgora\(alvo\);\s+else agendarSalvarBatalha\(alvo\);\s+await finalizarBatalhaSeFim\(alvo\);/);
  assert.match(main, /agendarSalvarBatalha\(alvo\);/);
  assert.match(main, /addEventListener\('pagehide'/);
  assert.match(main, /visibilitychange/);
  // Só ponto estável: escolhaUI aberta não salva.
  assert.match(main, /!alvo\.escolhaUI/);
  // r3: id só p/ retomável; Teste/IA vs IA não apagam guardada.
  assert.match(main, /batalhaId: ehTipoBatalhaRetomavel\(tipoBatalha\)/);
  assert.match(main, /function apagarBatalhaSalvaDoAlvo/);
  // Começar outra com uma em andamento confirma antes.
  assert.match(main, /confirmarDescartarBatalhaTexto/);
  assert.match(main, /mostrarModalConfirmar\(\{\s+titulo: tr\('confirmarDescartarBatalhaTitulo'\)/);
  // Faixa na tela Batalhar com Continuar/Descartar.
  assert.match(main, /\$\{faixaBatalhaSalvaHtml\(\)\}/);
  assert.match(main, /id="continuar-batalha-salva"/);
  assert.match(main, /id="descartar-batalha-salva"/);
  assert.match(main, /function continuarBatalhaSalva/);
  assert.match(main, /moedaInicialRevelada: true/);
  // r4: histórico leva batalhaId; id já no histórico só mostra
  // o fim e apaga; envelope apaga após gravar a carreira.
  assert.match(main, /batalhaId: alvo\.batalhaId \|\| null/);
  assert.match(main, /entradaHistoricoDaBatalha\(\s+dados, alvo\.batalhaId\)/);
  assert.match(main,
    /if \(alvo\.recompensaSalva\) \{[^}]*apagarBatalhaSalvaDoAlvo\(alvo\)/s);
  // r5: versão anterior descarta ao detectar (sem faixa).
  assert.match(main, /r5: salva de versão anterior descarta/);
  // Excluir carreira apaga o envelope dela.
  assert.match(main, /deleteSavedBattle\(platform, b\.dataset\.excluir\)/);
});

test('fiação: platform/shell/sw/strings', () => {
  const platform = texto('../jogo/js/platform.js');
  assert.match(platform, /shellTemRotaBatalha/);
  assert.match(platform, /pokemon-tcg-batalha-v1:/);
  assert.match(platform, /\/api\/batalha\?arquivo=/);
  const shell = texto('../shell/Jogo.cpp');
  // Ping anuncia 'batalha' sempre; 'atualizacao' só com
  // update.exe ao lado (atualizacaoDesbloqueada).
  assert.ok(shell.includes('batalha'));
  assert.ok(shell.includes('atualizacaoDesbloqueada()'));
  const rota = shell.slice(shell.indexOf('path == "/api/batalha"'),
    shell.indexOf('path == "/api/limitless"'));
  assert.match(rota, /safeCareerFilename\(arquivo\)/);
  assert.match(rota, /writeFileAtomic\(saveDir \+ L"\\\\batalha\\\\"/);
  // Sem rotação de backup na rota da batalha (snapshot a cada ação).
  assert.doesNotMatch(rota, /rotateBackups|writeSaveFile/);
  assert.match(rota, /method == "DELETE"/);
  const sw = texto('../jogo/sw.js');
  assert.match(sw, /'js\/core\/partida-salva\.js'/);
  const chaves = ['batalhaEmAndamento', 'batalhaSalvaDetalhe',
    'batalhaSalvaPreparacao', 'batalhaSalvaFim',
    'continuarBatalha', 'descartarBatalhaSalva',
    'confirmarDescartarBatalhaTexto', 'comecarOutraBatalha',
    'batalhaSalvaInvalida'];
  for (const [lingua, strings] of Object.entries(STRINGS)) {
    for (const chave of chaves) {
      assert.ok(strings[chave], `${lingua} sem ${chave}`);
    }
  }
});
