// Seleção 2 do Guilherme (2026-12-28): r1 oferta na faixa da
// tela Batalhar, r2 um slot (envelope) por carreira e r5
// batalha salva de versão anterior é DESCARTADA ao detectar —
// apaga o envelope daquela carreira, sem faixa, sem aviso de
// versão e sem tentar retomar. r3/r4/r6 (escopo, batalhaId,
// salvar a cada ação) seguem como estavam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  serializarPartida, restaurarPartida,
} from '../jogo/js/core/partida-salva.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const partidaSalva = texto('../jogo/js/core/partida-salva.js');
const stringsJs = texto('../jogo/js/core/strings.js');
const appCss = texto('../jogo/css/app.css');

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio);
  assert.ok(i >= 0, `não achei: ${inicio}`);
  const j = fonte.indexOf(fim, i);
  assert.ok(j > i, `não achei fim após ${inicio}: ${fim}`);
  return fonte.slice(i, j);
}
function ramoVersaoDiferente(fonte, fechamento) {
  const m = fonte.match(new RegExp(
    "versao-diferente'\\) \\{([\\s\\S]*?)\\n" + fechamento));
  assert.ok(m, 'ramo versao-diferente não encontrado');
  return m[1];
}

function estadoMinimo() {
  const jogador = (nome) => ({
    nome, deck: [], mao: [], premios: [], descarte: [],
    banco: [], ativo: null,
  });
  return {
    fase: 'preparacao', turno: 0, jogadorAtual: 0,
    rngState: 123, log: [],
    jogadores: [jogador('Guinsilva'), jogador('Marina')],
  };
}
function envelope(versaoJogo, carreiraArquivo = 'a.json') {
  return serializarPartida({
    state: estadoMinimo(), tipoBatalha: 'aleatoria',
    batalhaId: 'teste-r5', carreiraArquivo, versaoJogo,
  });
}
const restaurar = (env, extra = {}) => restaurarPartida(
  JSON.parse(JSON.stringify(env)), {
    cards: {}, effects: {}, markers: {},
    idsConhecidos: new Set(), versaoAtual: 'v0.17.0', ...extra,
  });

test('r5 núcleo: versão anterior não retoma', () => {
  const anterior = envelope('v0.16.7');
  const r = restaurar(anterior);
  assert.equal(r.ok, false);
  assert.equal(r.erro, 'versao-diferente');
  assert.equal(r.versaoSalva, 'v0.16.7');
  assert.equal(r.versaoAtual, 'v0.17.0');
  // O main nunca pede aceite de versão diferente: diante do
  // erro ele descarta (r5), não tenta retomar.
  assert.doesNotMatch(main, /aceitarVersaoDiferente/);
  // Mesma versão retoma; sem versão gravada não inventa bloqueio.
  assert.equal(restaurar(envelope('v0.17.0')).ok, true);
  assert.equal(restaurar(envelope(null)).ok, true);
});

test('r5 main: ao carregar, versão diferente apaga sem faixa', () => {
  // Estado/aviso de versão diferente não existem mais.
  assert.doesNotMatch(main, /batalhaSalvaVersaoDiferente/);
  const carregar = trecho(main, 'function carregarBatalhaSalva()',
    'function faixaBatalhaSalvaHtml()');
  const ramo = ramoVersaoDiferente(carregar, '      \\} else \\{');
  // Apaga o envelope DESTA carreira pela fila ordenada...
  assert.match(ramo, /await apagarBatalhaSalva\(arquivo\);/);
  // ...sem guardar o envelope p/ a faixa e sem aviso na tela.
  assert.doesNotMatch(ramo, /batalhaSalvaEnvelope = envelope/);
  assert.doesNotMatch(ramo, /mostrarFeedback|batalhaSalvaInvalida/);
  // Envelope em memória nasce null e só o válido o preenche:
  // descartado, a faixa não tem o que mostrar.
  assert.match(carregar, /batalhaSalvaEnvelope = null;/);
  assert.match(carregar,
    /if \(r\.ok\) \{\s+batalhaSalvaEnvelope = envelope;/);
  // Rede de segurança no Continuar: mesmo descarte, sem retomar
  // e sem tratar como inválida.
  const continuar = trecho(main, 'function continuarBatalhaSalva()',
    "window.addEventListener('pagehide'");
  const ramoContinuar = ramoVersaoDiferente(continuar,
    '    \\} else \\{');
  assert.match(ramoContinuar, /apagarBatalhaSalva\(arquivo\);/);
  assert.doesNotMatch(ramoContinuar,
    /mostrarFeedback|batalhaSalvaInvalida/);
  // apagarBatalhaSalva: limpa a memória só daquela carreira e
  // apaga o envelope dela pela fila (PUT/DELETE em ordem).
  const apagar = trecho(main, 'function apagarBatalhaSalva(arquivo)',
    'function apagarBatalhaSalvaDoAlvo');
  assert.match(apagar,
    /if \(batalhaSalvaArquivo === arquivo\) \{\s+batalhaSalvaEnvelope = null;/);
  assert.match(apagar, /enfileirarBatalhaSalva\(\(\) =>\s+deleteSavedBattle\(platform, arquivo\)\)/);
});

test('r1: faixa só na Batalhar, Continuar sempre habilitado', () => {
  // Uma única inserção da faixa, na tela Batalhar.
  assert.equal(main.split('${faixaBatalhaSalvaHtml()}').length - 1, 1);
  const tela = trecho(main, 'function telaBatalhaIA()',
    'function telaHistorico()');
  assert.match(tela, /\$\{faixaBatalhaSalvaHtml\(\)\}/);
  assert.match(tela, /ligarFaixaBatalhaSalva\(\);/);
  const faixa = trecho(main, 'function faixaBatalhaSalvaHtml()',
    'function ligarFaixaBatalhaSalva()');
  // Sem envelope válido da carreira atual, faixa vazia.
  assert.match(faixa,
    /if \(!batalhaSalvaEnvelope \|\|\s+batalhaSalvaArquivo !== carreiraAtual\?\.arquivo\) return '';/);
  assert.match(faixa, /id="continuar-batalha-salva"/);
  assert.match(faixa, /id="descartar-batalha-salva"/);
  // Nada de Continuar desabilitado por versão (r5 descartou
  // antes) nem linha de aviso de versão na faixa.
  assert.doesNotMatch(faixa, /disabled|versao/i);
  assert.match(appCss, /\.batalha-salva \{/);
});

test('r2: slot por carreira — apagar uma não toca a outra', async () => {
  // Fiação: carregar/salvar/apagar sempre pelo arquivo da
  // carreira, e envelope de outra carreira nunca é ofertado.
  assert.match(main, /loadSavedBattle\(platform, arquivo\)/);
  assert.match(main,
    /storeSavedBattle\(platform, alvo\.carreiraArquivo,/);
  const carregar = trecho(main, 'function carregarBatalhaSalva()',
    'function faixaBatalhaSalvaHtml()');
  assert.match(carregar, /const arquivo = carreiraAtual\?\.arquivo;/);
  assert.match(carregar,
    /envelope\.carreiraArquivo !== arquivo/);
  // Comportamento web: chave própria por carreira; o descarte
  // r5 de uma carreira deixa o envelope da outra intacto.
  const mapa = new Map();
  globalThis.localStorage = {
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
  try {
    const platform = await import('../jogo/js/platform.js');
    await platform.storeSavedBattle('navegador', 'a.json',
      envelope('v0.16.7', 'a.json'));
    await platform.storeSavedBattle('navegador', 'b.json',
      envelope('v0.17.0', 'b.json'));
    assert.ok(mapa.has('pokemon-tcg-batalha-v1:a.json'));
    assert.ok(mapa.has('pokemon-tcg-batalha-v1:b.json'));
    // O que o r5 faz com a de versão anterior:
    const lidoA = await platform.loadSavedBattle('navegador', 'a.json');
    assert.equal(restaurar(lidoA).erro, 'versao-diferente');
    await platform.deleteSavedBattle('navegador', 'a.json');
    assert.equal(await platform.loadSavedBattle(
      'navegador', 'a.json'), null);
    const lidoB = await platform.loadSavedBattle('navegador', 'b.json');
    assert.equal(restaurar(lidoB).ok, true);
  } finally {
    delete globalThis.localStorage;
  }
});

test('r6 segue: salvar a cada ação e ao fechar/esconder', () => {
  assert.match(main, /agendarSalvarBatalha\(batalha\); \/\/ r6/);
  assert.match(main, /addEventListener\('pagehide'/);
  assert.match(main, /visibilitychange/);
});

test('strings/comentários: sem aviso de versão, decisões fechadas', () => {
  const linguas = Object.entries(STRINGS);
  assert.equal(linguas.length, 6);
  const chavesFaixa = ['batalhaEmAndamento', 'batalhaSalvaDetalhe',
    'batalhaSalvaPreparacao', 'batalhaSalvaFim',
    'continuarBatalha', 'descartarBatalhaSalva',
    'confirmarDescartarBatalhaTexto', 'comecarOutraBatalha',
    'batalhaSalvaInvalida'];
  for (const [lingua, strings] of linguas) {
    // Órfã removida nas 6 línguas (descarte r5 é silencioso).
    assert.equal(strings.batalhaSalvaVersaoDiferente, undefined,
      `${lingua} ainda tem batalhaSalvaVersaoDiferente`);
    for (const chave of chavesFaixa) {
      assert.ok(strings[chave], `${lingua} sem ${chave}`);
    }
  }
  for (const fonte of [main, partidaSalva, stringsJs]) {
    assert.doesNotMatch(fonte,
      /decisões pendentes|decisão pendente|Pendentes dele/);
  }
  assert.match(partidaSalva, /r1: a oferta de retomar é a faixa/);
  assert.match(partidaSalva, /r2: um slot por carreira/);
  assert.match(partidaSalva,
    /r5: batalha salva de versão anterior é descartada/);
});
