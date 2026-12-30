// Atualização do jogo nas Configurações (só executável com a
// rota 'atualizacao' do shell): rádio nunca/perguntar/automática
// gravado no perfil (save.js preservado; o shell traduz p/
// manual/avisar/automatico), botão manual, modal de
// confirmação e o contrato GET /api/atualizacao + POST
// check/start. Na web/PWA e em shell antigo o bloco nem
// aparece.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MODOS_ATUALIZACAO, normalizarModoAtualizacao,
  mostrarConfigAtualizacao, decisaoAtualizacao,
  MODO_ATUALIZACAO_SHELL, modoAtualizacaoShell,
  modoAtualizacaoDoShell, estadoAtualizacaoFinal,
  formatarVersaoAtualizacao,
} from '../jogo/js/core/plataforma-ui.js';
import {
  defaultProfile, normalizarPerfil,
} from '../jogo/js/core/save.js';
import { STRINGS, t } from '../jogo/js/core/strings.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('modos: nunca/perguntar/automática, padrão perguntar', () => {
  assert.deepEqual(MODOS_ATUALIZACAO,
    ['nunca', 'perguntar', 'automatica']);
  for (const modo of MODOS_ATUALIZACAO) {
    assert.equal(normalizarModoAtualizacao(modo), modo);
  }
  for (const lixo of [null, undefined, '', 'auto', 1, {}, []]) {
    assert.equal(normalizarModoAtualizacao(lixo), 'perguntar');
  }
});

test('mapeamento perfil <-> shell, estado final e versão', () => {
  // Perfil (save.js) nunca/perguntar/automatica; shell
  // manual/avisar/automatico. Ida e volta sem perder o modo.
  assert.deepEqual(MODO_ATUALIZACAO_SHELL, {
    nunca: 'manual', perguntar: 'avisar',
    automatica: 'automatico',
  });
  for (const modo of MODOS_ATUALIZACAO) {
    assert.equal(
      modoAtualizacaoDoShell(modoAtualizacaoShell(modo)), modo);
  }
  assert.equal(modoAtualizacaoShell('lixo'), 'avisar');
  assert.equal(modoAtualizacaoDoShell('lixo'), 'perguntar');
  // Só estes estados encerram a espera pelo GET.
  for (const estado of ['atualizado', 'disponivel', 'manual',
      'erro', 'atualizando']) {
    assert.equal(estadoAtualizacaoFinal(estado), true, estado);
  }
  for (const estado of ['desconhecido', 'verificando', null,
      undefined, '']) {
    assert.equal(estadoAtualizacaoFinal(estado), false,
      String(estado));
  }
  // Manifesto sem "v", modal com "v" (igual ao selo).
  assert.equal(formatarVersaoAtualizacao('0.18.0'), 'v0.18.0');
  assert.equal(formatarVersaoAtualizacao('v0.18.0'), 'v0.18.0');
  assert.equal(formatarVersaoAtualizacao(null), '');
  assert.equal(formatarVersaoAtualizacao(''), '');
});

test('bloco só no desktop com a rota atualizacao', () => {
  assert.equal(mostrarConfigAtualizacao('desktop', true), true);
  assert.equal(mostrarConfigAtualizacao('desktop', false), false);
  assert.equal(mostrarConfigAtualizacao('navegador', true), false);
  assert.equal(mostrarConfigAtualizacao('navegador', false), false);
  assert.equal(mostrarConfigAtualizacao(undefined, undefined), false);
});

test('decisão: manual em automática aplica sem perguntar', () => {
  const d = (modo, manual, disponivel) =>
    decisaoAtualizacao({ modo, manual, disponivel });
  // Sem versão nova, nada acontece em nenhum modo.
  for (const modo of MODOS_ATUALIZACAO) {
    assert.equal(d(modo, false, false), 'nada');
    assert.equal(d(modo, true, false), 'nada');
  }
  // Ao abrir: nunca ignora, perguntar abre o modal,
  // automática aplica direto.
  assert.equal(d('nunca', false, true), 'nada');
  assert.equal(d('perguntar', false, true), 'perguntar');
  assert.equal(d('automatica', false, true), 'aplicar');
  // Manual verifica em qualquer modo: em 'automatica'
  // aplica direto, sem perguntar; em 'nunca'/'perguntar'
  // confirma no modal antes de reiniciar no meio da sessão.
  assert.equal(d('automatica', true, true), 'aplicar');
  assert.equal(d('nunca', true, true), 'perguntar');
  assert.equal(d('perguntar', true, true), 'perguntar');
  // Modo gravado inválido cai p/ perguntar, nunca p/ aplicar.
  assert.equal(d('lixo', false, true), 'perguntar');
  assert.equal(d('lixo', true, true), 'perguntar');
  // Pelo estado do shell: só 'disponivel' decide; manual
  // pergunta mesmo em 'nunca', automatica aplica sem
  // perguntar (ao abrir e no manual), e 'atualizando' não
  // manda start de novo.
  const e = (modo, manual, estado) =>
    decisaoAtualizacao({ modo, manual, estado });
  assert.equal(e('nunca', true, 'disponivel'), 'perguntar');
  assert.equal(e('automatica', true, 'disponivel'), 'aplicar');
  assert.equal(e('automatica', false, 'disponivel'), 'aplicar');
  assert.equal(e('perguntar', false, 'disponivel'), 'perguntar');
  assert.equal(e('nunca', false, 'disponivel'), 'nada');
  for (const estado of ['atualizado', 'erro', 'atualizando',
      'verificando', 'desconhecido']) {
    assert.equal(e('automatica', false, estado), 'nada', estado);
    assert.equal(e('nunca', true, estado), 'nada', estado);
  }
  // 'manual' = versão nova exige executável novo: nunca
  // aplica sozinho (nem em automática), explica a etapa
  // manual; ao abrir em 'nunca' nem fica sabendo, mas o
  // botão manual explica em qualquer modo.
  assert.equal(e('automatica', false, 'manual'), 'manual');
  assert.equal(e('automatica', true, 'manual'), 'manual');
  assert.equal(e('perguntar', false, 'manual'), 'manual');
  assert.equal(e('nunca', false, 'manual'), 'nada');
  assert.equal(e('nunca', true, 'manual'), 'manual');
});

test('perfil: modo persiste e lixo volta p/ perguntar', () => {
  assert.equal(defaultProfile().configuracoes.atualizacao,
    'perguntar');
  for (const modo of MODOS_ATUALIZACAO) {
    const bruto = defaultProfile();
    bruto.configuracoes.atualizacao = modo;
    assert.equal(
      normalizarPerfil(bruto).configuracoes.atualizacao, modo);
  }
  const semCampo = defaultProfile();
  delete semCampo.configuracoes.atualizacao;
  assert.equal(normalizarPerfil(semCampo)
    .configuracoes.atualizacao, 'perguntar');
  const lixo = defaultProfile();
  lixo.configuracoes.atualizacao = { modo: 'automatica' };
  assert.equal(normalizarPerfil(lixo)
    .configuracoes.atualizacao, 'perguntar');
});

test('strings do bloco nas 6 línguas, com {versao} no modal', () => {
  const chaves = [
    'atualizacaoJogoTitulo', 'atualizacaoNunca',
    'atualizacaoPerguntar', 'atualizacaoAutomatica',
    'atualizacaoVerificarAgora', 'atualizacaoVerificando',
    'atualizacaoDisponivelTitulo',
    'atualizacaoDisponivelTexto', 'atualizacaoAtualizarAgora',
    'atualizacaoJaAtualizado', 'atualizacaoAplicando',
    'atualizacaoJogoFalhou', 'atualizacaoManualTexto',
    'atualizacaoBaixarManual',
  ];
  for (const lingua of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
    for (const chave of chaves) {
      assert.ok(STRINGS[lingua][chave]?.trim(),
        `${lingua}.${chave}`);
    }
    assert.ok(STRINGS[lingua].atualizacaoDisponivelTexto
      .includes('{versao}'), lingua);
    assert.ok(t(lingua, 'atualizacaoDisponivelTexto',
      { versao: 'v9.9.9' }).includes('v9.9.9'), lingua);
    // Etapa manual explica {versao} e manter o save/.
    assert.ok(STRINGS[lingua].atualizacaoManualTexto
      .includes('{versao}'), lingua);
    assert.ok(STRINGS[lingua].atualizacaoManualTexto
      .includes('save/'), lingua);
  }
});

test('platform: GET estado, POST check/start, boot só GET', () => {
  const platform = texto('../jogo/js/platform.js');
  assert.ok(platform.includes('export function shellTemRotaAtualizacao()'));
  assert.ok(platform.includes("shellInfo.rotas.includes('atualizacao')"));
  assert.ok(platform.includes(
    'export async function estadoAtualizacao(platform)'));
  assert.ok(platform.includes(
    'export async function aguardarAtualizacaoAoAbrir(platform)'));
  assert.ok(platform.includes(
    'export async function verificarAtualizacao(platform)'));
  assert.ok(platform.includes(
    'export async function aplicarAtualizacao(platform)'));
  // Contrato do shell: GET estado, POST check, POST start.
  assert.ok(platform.includes('`/api/atualizacao?${q()}`'));
  assert.ok(platform.includes('`/api/atualizacao/check?${q()}`'));
  assert.ok(platform.includes('`/api/atualizacao/start?${q()}`'));
  assert.equal(platform.split("method: 'POST'").length - 1 >= 2,
    true);
  // Contrato velho (POST na raiz com acao/versaoNova) não volta.
  assert.ok(!platform.includes("acao: 'aplicar'"));
  assert.ok(!platform.includes('versaoNova'));
  // Boot acompanha pelo GET sem disparar check: o aguardar não
  // chama o POST, só o verificar (botão manual) chama.
  const aguardar = platform.slice(
    platform.indexOf('aguardarAtualizacaoAoAbrir'),
    platform.indexOf('verificarAtualizacao(platform)'));
  assert.ok(!aguardar.includes('/check'));
  assert.ok(aguardar.includes('estadoAtualizacao(platform)'));
  // Espera pelo estado final consultando o GET.
  assert.ok(platform.includes('estadoAtualizacaoFinal'));
  // Fora do desktop/sem rota: estado null, aplicar lança.
  assert.ok(platform.includes(
    "platform === 'desktop' && shellTemRotaAtualizacao()"));
});

test('main: rádio, botão manual, modal e verificação ao abrir', () => {
  const main = texto('../jogo/js/main.js');
  assert.ok(main.includes('configAtualizacaoVisivel()'));
  assert.ok(main.includes('name="atualizacao-modo"'));
  assert.ok(main.includes('id="atualizacao-verificar"'));
  assert.ok(main.includes('${blocoAtualizacao}'));
  // Rádio grava sozinho no perfil, sem botão Salvar.
  assert.ok(main.includes(
    'cfg.atualizacao = normalizarModoAtualizacao(radio.value);'));
  assert.ok(main.includes('persistirPerfil().catch(() => {});'));
  // Manual e modal de confirmação (modal próprio do jogo).
  assert.ok(main.includes('verificarAtualizacaoJogo({ manual: true })'));
  assert.ok(main.includes('function perguntarAtualizacao(resultado)'));
  assert.ok(main.includes("titulo: tr('atualizacaoDisponivelTitulo')"));
  assert.ok(main.includes("botao: tr('atualizacaoAtualizarAgora')"));
  // Ao abrir, sem bloquear a primeira tela: acompanha o
  // estado do shell uma vez só (sem segundo check) e 'nunca'
  // nem acompanha.
  assert.ok(main.includes('void verificarAtualizacaoJogo();'));
  assert.ok(main.includes('atualizacaoBootAcompanhada'));
  assert.ok(main.includes(
    "if (atualizacaoBootAcompanhada || modo === 'nunca') return;"));
  assert.ok(main.includes(
    'await aguardarAtualizacaoAoAbrir(platform)'));
  // Manual dispara o check; aplicar é o POST start, sem versão.
  assert.ok(main.includes('await verificarAtualizacao(platform)'));
  assert.ok(main.includes('await aplicarAtualizacao(platform)'));
  assert.ok(!main.includes('versaoNova'));
  assert.ok(!main.includes('resultado?.disponivel'));
  // Decisão pelo estado do shell; modal com versaoDisponivel.
  assert.ok(main.includes('estado: resultado?.estado'));
  assert.ok(main.includes('resultado?.versaoDisponivel'));
  assert.ok(main.includes("resultado?.estado === 'atualizando'"));
  assert.ok(main.includes("resultado?.estado === 'erro'"));
  // Estado 'manual': modal da etapa manual com botão p/ a
  // release, sem mandar start; após o start, acompanha o
  // estado p/ avisar se der erro em vez de reiniciar.
  assert.ok(main.includes("decisao === 'manual'"));
  assert.ok(main.includes('function perguntarAtualizacaoManual'));
  assert.ok(main.includes("tr('atualizacaoManualTexto'"));
  assert.ok(main.includes("tr('atualizacaoBaixarManual')"));
  assert.ok(main.includes(
    'https://github.com/GuinSpace/PokeTCGuin/releases/latest'));
  assert.ok(main.includes('await estadoAtualizacao(platform)'));
});
