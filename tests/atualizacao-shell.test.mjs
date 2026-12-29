// Atualização pelo GitHub (shell + update.exe + manifesto):
// rotas /api/atualizacao*, modo do perfil, verificação uma
// vez ao abrir e as travas de segurança do atualizador
// (lista fechada de caminhos, SHA-256, backup/rollback,
// espera o jogo fechar, reabre, save/ intocado).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const shell = texto('../shell/Jogo.cpp');
const updater = texto('../shell/Update.cpp');
const comum = texto('../shell/atualizacao_comum.h');
const gerador = texto('../tools/gerar-manifest-atualizacao.mjs');

test('shell anuncia e serve as rotas de atualização', () => {
  assert.ok(shell.includes('atualizacao\\"]}'),
    'ping anuncia a rota atualizacao');
  assert.ok(shell.includes('path == "/api/atualizacao" && method == "GET"'));
  // Check/start só por POST (GET é só o estado).
  assert.ok(shell.includes(
    'path == "/api/atualizacao/check" &&'));
  assert.ok(shell.includes('method == "POST") {\n        // Verificar agora'));
  assert.ok(shell.includes(
    'path == "/api/atualizacao/start" && method == "POST"'));
  // Todas atrás do token, como o resto da API local.
  const bloco = shell.slice(shell.indexOf('path == "/api/atualizacao"'));
  assert.ok(bloco.slice(0, 2600).includes('tokenOk(query)'));
});

test('modo vem de save/perfil.json, padrão avisar', () => {
  assert.ok(shell.includes('lerModoAtualizacao'));
  assert.ok(shell.includes('save\\\\perfil.json'));
  assert.ok(shell.includes('"atualizacao"'));
  for (const modo of ['manual', 'avisar', 'automatico']) {
    assert.ok(shell.includes(`"${modo}"`), `modo ${modo}`);
  }
  // O perfil grava os nomes da interface (save.js preservado)
  // e o shell traduz: nunca->manual, perguntar->avisar,
  // automatica->automatico.
  assert.ok(shell.includes(
    'valor == "manual" || valor == "nunca"'));
  assert.ok(shell.includes(
    'valor == "avisar" || valor == "perguntar"'));
  assert.ok(shell.includes(
    'valor == "automatico" || valor == "automatica"'));
  // Perfil ausente/ilegível/sem campo cai no padrão.
  assert.ok(shell.includes('return "avisar";'));
});

test('verifica uma vez ao abrir, respeitando o modo', () => {
  assert.ok(shell.includes('threadVerificacaoInicial'));
  const inicial = shell.slice(
    shell.indexOf('threadVerificacaoInicial(LPVOID) {'));
  assert.ok(inicial.slice(0, 500).includes(
    'lerModoAtualizacao() == "manual") return'));
  // Uma vez por abertura: se o botão manual já verificou,
  // o boot não verifica de novo.
  assert.ok(inicial.slice(0, 500).includes(
    'estado != "desconhecido") return'));
  // Check manual reivindica atomicamente e já responde
  // "verificando"; manual em automatico aplica sem
  // perguntar (terceiro parâmetro), sem o limite da abertura.
  assert.ok(shell.includes(
    'InterlockedExchange(&g_verificandoAtualizacao, 1) == 0'));
  assert.ok(shell.includes(
    'executarVerificacaoAtualizacao(true, true, true)'));
  assert.ok(!shell.includes(
    'executarVerificacaoAtualizacao(false, true)'));
  // Automático ao abrir só aplica logo na abertura; o manual
  // em automatico aplica a qualquer hora (manual || limite).
  assert.ok(shell.includes('GetTickCount64() - g_inicioProcesso < 120000'));
  assert.ok(shell.includes('(manual ||'));
  assert.ok(shell.includes('lerModoAtualizacao() == "automatico"'));
  // Uma verificação por vez, mesmo com clique repetido.
  assert.ok(shell.includes('g_verificandoAtualizacao'));
});

test('start chama o update.exe e fecha o jogo', () => {
  assert.ok(shell.includes('update.exe'));
  assert.ok(shell.includes('--pasta'));
  assert.ok(shell.includes('--pid'));
  assert.ok(shell.includes('GetCurrentProcessId()'));
  assert.ok(shell.includes('PostMessageW(g_hwnd, WM_CLOSE'));
  assert.ok(shell.includes('\\"estado\\":\\"atualizando\\"'));
});

test('manifesto vem do raw do repositório, host fixo', () => {
  assert.ok(comum.includes('raw.githubusercontent.com'));
  assert.ok(comum.includes('/GuinSpace/PokeTCGuin/main/'));
  assert.ok(comum.includes('atualizacao.json?t='),
    'quebra de cache p/ enxergar a publicação nova');
  assert.ok(comum.includes('WINHTTP_FLAG_SECURE'));
});

test('lista fechada: só jogo/**, Jogo.exe e update.exe', () => {
  assert.ok(comum.includes('caminhoPermitido'));
  assert.ok(comum.includes('caminho == "Jogo.exe"'));
  assert.ok(comum.includes('caminho == "update.exe"'));
  assert.ok(comum.includes('caminho.rfind("jogo/", 0)'));
  assert.ok(comum.includes('segmento == ".."'));
  // Manifesto incompleto/adulterado não aplica nada.
  assert.ok(comum.includes('temIndex') && comum.includes('temJogo') &&
    comum.includes('temUpdate'));
  assert.ok(comum.includes('manifesto incompleto'));
  // save/ não aparece como caminho atualizável em nenhum fonte.
  for (const fonte of [updater, comum]) {
    assert.ok(!fonte.includes('"save/') && !fonte.includes('L"save'),
      'atualizador nunca aponta p/ save/');
  }
});

test('jogo/beta test/** é ignorado por completo', () => {
  // Manifesto: entrada da pasta de teste é pulada, sem
  // invalidar o resto nem baixar nada dela.
  assert.ok(comum.includes('caminhoIgnorado'));
  assert.ok(comum.includes('"jogo/beta test/"'));
  assert.ok(comum.includes('if (caminhoIgnorado(arq.caminho))'));
  // Local: nunca entra na lista de removidos do atualizador.
  assert.ok(updater.includes('!caminhoIgnorado(rel)'));
  // Gerador: nem lista nem hasheia a pasta.
  assert.ok(gerador.includes("rel === 'jogo/beta test'"));
  assert.ok(gerador.includes("startsWith('jogo/beta test/')"));
});

test('SHA-256 confere download e resultado aplicado', () => {
  assert.ok(comum.includes('BCRYPT_SHA256_ALGORITHM'));
  assert.ok(comum.includes('sha256Arquivo'));
  assert.ok(comum.includes('compararComLocal'));
  // Baixado confere tamanho + hash antes de aplicar...
  assert.ok(updater.includes('sha256Hex(r.dados.data()'));
  assert.ok(updater.includes('hex != arq.sha256'));
  // ...e o que ficou no disco confere de novo, senão desfaz.
  const aplicado = updater.slice(updater.indexOf('Confere o que ficou'));
  assert.ok(aplicado.slice(0, 500).includes('aplicarFalhou'));
});

test('backup antes de trocar e rollback em qualquer falha', () => {
  assert.ok(updater.includes('.atualizacao'));
  assert.ok(updater.includes('pastaBackup'));
  assert.ok(updater.includes('CopyFileW(destino.c_str(), backup'));
  assert.ok(updater.includes('desfazer(aplicados, pastaBackup)'));
  // Removidos do jogo também vão p/ o backup, não somem.
  assert.ok(updater.includes('removidos'));
  assert.ok(updater.includes('listarLocaisJogo'));
});

test('espera o jogo fechar e reabre no fim', () => {
  assert.ok(updater.includes('esperarJogoFechar'));
  assert.ok(updater.includes('WaitForSingleObject(processo, 120000)'));
  assert.ok(updater.includes('PokemonTCGJogoPessoalMutex'),
    'uso direto detecta o jogo aberto pelo mutex do shell');
  assert.ok(updater.includes('Feche o jogo para concluir'));
  assert.ok(updater.includes('reabrirJogo()'));
  // Download acontece antes da espera: troca leva segundos.
  assert.ok(updater.indexOf('Baixando v') <
    updater.indexOf('esperarJogoFechar(estavaAberto)'));
});

test('uso direto confere, baixa e abre; sem rebaixar versão', () => {
  assert.ok(updater.includes('Você já está na versão mais recente'));
  assert.ok(updater.includes('compararVersoes(manifest.versao'));
  assert.ok(updater.includes('--forcar'));
  // O próprio update.exe se copia p/ %TEMP% p/ poder ser trocado.
  assert.ok(updater.includes('relancarDoTemporario'));
  assert.ok(updater.includes('GetTempPathW'));
  assert.ok(updater.includes('--temporario'));
});

test('gerador: escopo fechado e --check', () => {
  assert.ok(gerador.includes("startsWith('jogo/')"));
  assert.ok(gerador.includes("'Jogo.exe', 'update.exe'"));
  assert.ok(gerador.includes('--check'));
  assert.ok(!gerador.includes("join(raiz, 'save')"),
    'save/ nunca entra no manifesto');
});

test('gerador produz manifesto válido numa pasta de teste', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'poketcguin-manifest-'));
  mkdirSync(join(raiz, 'jogo', 'js'), { recursive: true });
  mkdirSync(join(raiz, 'jogo', 'beta test', 'rascunho'),
    { recursive: true });
  mkdirSync(join(raiz, 'save'), { recursive: true });
  writeFileSync(join(raiz, 'jogo', 'index.html'),
    '<span class="versao">v0.17.0</span>');
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), 'export {};');
  writeFileSync(join(raiz, 'jogo', 'beta test', 'rascunho', 'x.js'),
    'teste');
  writeFileSync(join(raiz, 'save', 'perfil.json'), '{}');
  writeFileSync(join(raiz, 'Jogo.exe'), 'exe-jogo');
  writeFileSync(join(raiz, 'update.exe'), 'exe-update');
  const geradorPath = new URL(
    '../tools/gerar-manifest-atualizacao.mjs', import.meta.url).pathname;
  execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz], { encoding: 'utf8' });
  const manifest = JSON.parse(
    readFileSync(join(raiz, 'atualizacao.json'), 'utf8'));
  assert.equal(manifest.versao, '0.17.0');
  const caminhos = manifest.arquivos.map((a) => a.caminho);
  assert.deepEqual(caminhos, [
    'Jogo.exe', 'jogo/index.html', 'jogo/js/main.js', 'update.exe']);
  assert.ok(!caminhos.some((c) => c.startsWith('save/')));
  assert.ok(!caminhos.some((c) => c.startsWith('jogo/beta test/')),
    'pasta de teste fora do manifesto');
  for (const a of manifest.arquivos) {
    const dados = readFileSync(join(raiz, a.caminho));
    assert.equal(a.tamanho, dados.length);
    assert.equal(a.sha256,
      createHash('sha256').update(dados).digest('hex'));
  }
  // --check passa com tudo igual e falha se algo mudar.
  execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--check'], { encoding: 'utf8' });
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), 'mudou');
  assert.throws(() => execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--check'], { encoding: 'utf8' }));
});

test('atualizacao.json atual cobre jogo/ e os dois .exe', () => {
  const manifest = JSON.parse(texto('../atualizacao.json'));
  assert.match(manifest.versao, /^\d+\.\d+\.\d+$/);
  const caminhos = new Set(manifest.arquivos.map((a) => a.caminho));
  assert.ok(caminhos.has('Jogo.exe'));
  assert.ok(caminhos.has('update.exe'));
  assert.ok(caminhos.has('jogo/index.html'));
  for (const a of manifest.arquivos) {
    assert.ok(a.caminho === 'Jogo.exe' || a.caminho === 'update.exe' ||
      a.caminho.startsWith('jogo/'), a.caminho);
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    assert.ok(a.tamanho > 0);
  }
  // Todo arquivo de jogo/ está listado (nada fica p/ trás).
  const raizJogo = new URL('../jogo/', import.meta.url).pathname;
  const listar = (pasta, prefixo = 'jogo') => {
    for (const nome of readdirSync(pasta)) {
      if (`${prefixo}/${nome}` === 'jogo/beta test') continue;
      const caminho = join(pasta, nome);
      if (statSync(caminho).isDirectory()) {
        listar(caminho, `${prefixo}/${nome}`);
      } else {
        assert.ok(caminhos.has(`${prefixo}/${nome}`),
          `falta no manifesto: ${prefixo}/${nome}`);
      }
    }
  };
  listar(raizJogo);
  assert.ok(existsSync(new URL('../update.exe', import.meta.url)));
});
