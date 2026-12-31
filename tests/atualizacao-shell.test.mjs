// Atualização pelo GitHub com papéis separados e isolados:
// o Jogo.exe só verifica (rotas /api/atualizacao*, modo do
// perfil, verificação uma vez ao abrir) e chama o
// update.exe básico ao lado, fechando; quem baixa/aplica é
// só o update.exe (shell/Update.cpp), que no fim reabre o
// jogo. Ele baixa os executáveis novos (Jogo.exe e
// update.exe) p/ a pasta de espera, confere tamanho +
// SHA-256, troca o Jogo.exe com o jogo fechado
// (backup/rollback) e deixa o update novo na espera: quem
// move p/ a raiz ao abrir é o Jogo — o update nunca troca
// a si mesmo rodando. Bootstrap v0.17.4: o update da
// v0.17.2 rejeita "update.exe" no manifesto, então o
// manifesto desta versão lista só o Jogo.exe e o update
// novo vai embutido como recurso no Jogo.exe novo; ao
// abrir, espera vazia + update antigo na raiz = grava o
// recurso na espera e troca. Travas: dados só de jogo/**,
// executáveis só Jogo.exe/update.exe da lista
// "executaveis" (antes de "arquivos"), manifesto
// de host fixo com SHA-256, sem cópia p/ %TEMP%, save/
// intocado e etapa manual quando a versão exige um
// atualizador novo.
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
const update = texto('../shell/Update.cpp');
const comum = texto('../shell/atualizacao_comum.h');
const gerador = texto('../tools/gerar-manifest-atualizacao.mjs');
const workflow = texto(
  '../.github/workflows/atualizar-arquivos.yml');

test('update.exe separado, básico e isolado', () => {
  assert.equal(existsSync(new URL('../update.exe', import.meta.url)),
    true, 'update.exe no pacote');
  assert.equal(existsSync(new URL('../shell/Update.cpp',
    import.meta.url)), true, 'Update.cpp existe');
  // Nenhum dos dois se copia p/ %TEMP% (o padrão que o
  // Defender barrou no update.exe antigo).
  for (const fonte of [shell, comum, update]) {
    assert.ok(!fonte.includes('GetTempPathW'));
    assert.ok(!fonte.includes('relancarDoTemporario'));
    assert.ok(!fonte.includes('--temporario'));
  }
  // Papéis: o jogo chama o update.exe pelo nome compartilhado
  // e espera ele aplicar; o update abre o Jogo.exe no fim.
  assert.ok(comum.includes('kNomeUpdateExe = L"update.exe"'));
  assert.ok(comum.includes('kNomeJogoExe = L"Jogo.exe"'));
  assert.ok(shell.includes('atualizacao::kNomeUpdateExe'));
  assert.ok(update.includes('atualizacao::kNomeJogoExe'));
  // Básico por enquanto: sem launcher WebView2/HTML no
  // update.exe, só a janela simples de progresso.
  assert.ok(!update.includes('webview2_min.h'));
  assert.ok(!update.includes('NavigateToString'));
  assert.ok(update.includes('PokeTCGuinAtualizacao'));
  // O zip da release leva os dois executáveis (duas cópias do
  // script embutidas no workflow).
  assert.equal(
    (workflow.match(/arquivos = \[exe, update\]/g) || []).length, 2);
  assert.equal(
    (workflow.match(/update\.exe não encontrado/g) || []).length, 2);
});

test('shell anuncia e serve as rotas de atualização', () => {
  // Rota só é anunciada com update.exe ao lado (trava abaixo).
  assert.ok(shell.includes('atualizacaoDesbloqueada()')
    && shell.includes(',\\"atualizacao\\"]}'),
    'ping anuncia a rota atualizacao só desbloqueado');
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

test('start só chama o update.exe; quem aplica é ele', () => {
  // O Jogo.exe não baixa nem aplica arquivo do jogo.
  assert.ok(!shell.includes('atualizacao::aplicarAtualizacao'));
  assert.ok(!shell.includes('threadAplicarAtualizacao'));
  assert.ok(!shell.includes('reiniciarJogo'));
  assert.ok(!shell.includes('L"--atualizar"'),
    'uso direto é clicar no update.exe');
  // Start chama o update.exe ao lado, passando o próprio pid
  // p/ ele esperar o jogo fechar, e fecha o jogo em seguida.
  assert.ok(shell.includes('iniciarAtualizacao()'));
  assert.ok(shell.includes('--aguardar-pid'));
  assert.ok(shell.includes('threadFecharParaAtualizar'));
  assert.ok(shell.includes('\\"estado\\":\\"atualizando\\"'));
  // update.exe ausente vira erro com a etapa manual, sem
  // fechar o jogo à toa.
  assert.ok(shell.includes('nao achei o update.exe'));
  // Quem verifica de novo, baixa e aplica é o update.exe,
  // com progresso e sem aplicar com o jogo aberto.
  assert.ok(update.includes('atualizacao::baixarManifest'));
  assert.ok(update.includes(
    'atualizacao::aplicarAtualizacao(g_exeDir, manifest'));
  assert.ok(update.includes('progressoDownload'));
  assert.ok(update.includes('atualizacao::kMutexJogo'));
  assert.ok(update.includes('atualizacao::kMutexAtualizacao'));
  assert.ok(update.includes('--aguardar-pid'));
  assert.ok(update.includes('WaitForSingleObject(anterior, 30000)'));
  // Ao fim abre o Jogo.exe (sucesso/já atualizado sozinho;
  // erro/manual pelo botão).
  assert.ok(update.includes('abrirJogo()'));
  assert.ok(update.includes('abrirSozinho'));
});

test('manifesto vem do raw do repositório, host fixo', () => {
  assert.ok(comum.includes('raw.githubusercontent.com'));
  assert.ok(comum.includes('/GuinSpace/PokeTCGuin/main/'));
  assert.ok(comum.includes('atualizacao.json?t='),
    'quebra de cache p/ enxergar a publicação nova');
  assert.ok(comum.includes('WINHTTP_FLAG_SECURE'));
  // Mesmo com host fixo, só manifesto e jogo/** permitido
  // são pedidos (validação antes da requisição).
  assert.ok(comum.includes('base != "atualizacao.json"'));
  assert.ok(comum.includes('r.etapa = "validacao"'));
});

test('lista fechada: dados de jogo/** + Jogo.exe/update.exe', () => {
  assert.ok(comum.includes('caminhoPermitido'));
  assert.ok(comum.includes('caminho.rfind("jogo/", 0)'));
  assert.ok(comum.includes('segmento == ".."'));
  assert.ok(comum.includes('extensaoPermitida'));
  for (const ext of ['.html', '.css', '.js', '.json', '.png',
      '.jpg', '.svg', '.ttf', '.woff2', '.txt', '.webmanifest']) {
    assert.ok(comum.includes(`"${ext}"`), ext);
  }
  // DLL/script do sistema não estão na lista de extensões e
  // dados continuam só de jogo/** (Jogo.exe não é caminho de
  // dados: ele vai na lista separada "executaveis").
  for (const proibida of ['".dll"', '".bat"',
      '".ps1"', '".vbs"', '".msi"']) {
    assert.ok(!comum.includes(proibida), proibida);
  }
  // "executaveis": no máximo Jogo.exe e update.exe, cada um
  // uma vez; qualquer outro executável invalida tudo.
  assert.ok(comum.includes('arq.caminho != "Jogo.exe"'));
  assert.ok(comum.includes('arq.caminho != "update.exe"'));
  assert.ok(comum.includes('executavel nao permitido'));
  assert.ok(comum.includes('repetido no manifesto'));
  assert.ok(comum.includes('out.temUpdateExe'));
  assert.ok(comum.includes('executaveis depois de arquivos'));
  // Download: só manifesto, dados permitidos e os dois
  // executáveis da raiz.
  assert.ok(comum.includes('base != "Jogo.exe"'));
  assert.ok(comum.includes('base != "update.exe"'));
  // Manifesto incompleto/adulterado não aplica nada.
  assert.ok(comum.includes('temIndex') && comum.includes('temMain'));
  assert.ok(comum.includes('manifesto incompleto'));
  assert.ok(comum.includes('manifesto sem shellVersao valida'));
  // Manifesto antigo sem shellVersao é compatível (não exige campo).
  assert.ok(comum.includes('shellVersaoDeclarada'));
  assert.ok(comum.includes('out.shellVersao = "0.0.0"'));
  assert.ok(comum.includes('manifestoLegadoJaInstalado'));
  // save/ não aparece como caminho atualizável em nenhum fonte.
  for (const fonte of [shell, comum, update]) {
    const blocoAtualizacao = fonte === shell
      ? fonte.slice(fonte.indexOf('iniciarAtualizacao() {'),
          fonte.indexOf('threadVerificacaoManual'))
      : fonte;
    assert.ok(!blocoAtualizacao.includes('"save/') &&
      !blocoAtualizacao.includes('L"save'),
      'atualização nunca aponta p/ save/');
  }
});

test('atualizador novo é etapa manual; Jogo.exe troca pelo update', () => {
  // shellVersao do manifesto x kVersaoShell compilada.
  assert.ok(comum.includes('kVersaoShell'));
  assert.ok(comum.includes('shellCompativel'));
  assert.ok(comum.includes('ShellNovoNecessario'));
  // Verificação marca estado "manual"; automático não aplica
  // (só "disponivel" dispara iniciarAtualizacao).
  assert.ok(shell.includes('e.estado = "manual"'));
  assert.ok(shell.includes(
    'automatica && e.estado == "disponivel"'));
  // Start no estado manual nem começa.
  assert.ok(shell.includes(
    'lerEstadoAtualizacao().estado == "manual"'));
  // O update.exe também recusa e explica a etapa manual
  // (ele não troca a si mesmo).
  assert.ok(update.includes('ShellNovoNecessario'));
  assert.ok(update.includes('precisa de um atualizador novo'));
  // Gerador lê a shellVersao mínima da fonte única (o
  // header): bootstrap v0.17.4 mínimo 2.1.0 (o update da
  // v0.17.2 aplica; o 2.0.0 não pula o bootstrap) e
  // manifesto com update.exe mínimo 2.2.0.
  assert.ok(gerador.includes('kVersaoShellMinimaManifesto'));
  assert.ok(gerador.includes(
    'kVersaoShellMinimaComUpdateExe'));
  assert.ok(gerador.includes('shellVersao'));
  assert.ok(comum.includes('kVersaoShell = "2.2.0"'));
  assert.ok(comum.includes(
    'kVersaoShellMinimaManifesto = "2.1.0"'));
  assert.ok(comum.includes(
    'kVersaoShellMinimaComUpdateExe = "2.2.0"'));
});

test('jogo/beta test/** é ignorado por completo', () => {
  // Manifesto: entrada da pasta de teste é pulada, sem
  // invalidar o resto nem baixar nada dela.
  assert.ok(comum.includes('caminhoIgnorado'));
  assert.ok(comum.includes('"jogo/beta test/"'));
  assert.ok(comum.includes('if (caminhoIgnorado(arq.caminho))'));
  // Local: nunca entra na lista de removidos.
  assert.ok(comum.includes('!caminhoIgnorado(rel)'));
  // Gerador: nem lista nem hasheia a pasta.
  assert.ok(gerador.includes("rel === 'jogo/beta test'"));
  assert.ok(gerador.includes("startsWith('jogo/beta test/')"));
});

test('SHA-256 confere download e resultado aplicado', () => {
  assert.ok(comum.includes('BCRYPT_SHA256_ALGORITHM'));
  assert.ok(comum.includes('sha256Arquivo'));
  assert.ok(comum.includes('compararComLocal'));
  // Baixado confere tamanho + hash antes de aplicar...
  assert.ok(comum.includes('sha256Hex(r.dados.data()'));
  assert.ok(comum.includes('hex != arq.sha256'));
  // ...e o que ficou no disco confere de novo, senão desfaz.
  const aplicado = comum.slice(comum.indexOf('Confere o que ficou'));
  assert.ok(aplicado.slice(0, 900).includes('aplicarFalhou'));
});

test('backup antes de trocar e rollback em qualquer falha', () => {
  assert.ok(comum.includes('.atualizacao'));
  assert.ok(comum.includes('pastaBackup'));
  assert.ok(comum.includes('CopyFileW(destino.c_str(), backup'));
  assert.ok(comum.includes('desfazer()'));
  // Removidos do jogo também vão p/ o backup, não somem.
  assert.ok(comum.includes('removidos'));
  assert.ok(comum.includes('listarLocaisJogo'));
  // Sem rebaixar versão.
  assert.ok(comum.includes('VersaoMaisAntiga'));
  assert.ok(comum.includes(
    'compararVersoes(manifest.versao, versaoInstalada) < 0'));
});

test('metadados, ícone e manifesto asInvoker nos dois exe', () => {
  const index = texto('../jogo/index.html');
  const versao = index.match(/class="versao">v?(\d+\.\d+\.\d+)</)[1];
  const utf16 = (t) => Buffer.from(t, 'utf16le');
  for (const [nome, rcNome, manifestNome, exeNome, descricao,
      icoNome] of [
      ['Jogo', 'Jogo.rc', 'Jogo.manifest', 'Jogo.exe',
       'jogo de Pokémon TCG', 'Jogo.ico'],
      ['update', 'Update.rc', 'Update.manifest', 'update.exe',
       'atualizador do jogo', 'Update.ico']]) {
    const rc = texto(`../shell/${rcNome}`);
    assert.ok(rc.includes(`1 ICON "${icoNome}"`), nome);
    assert.ok(rc.includes(`1 24 "${manifestNome}"`), nome);
    assert.ok(rc.includes('VERSIONINFO'), nome);
    for (const campo of ['CompanyName', 'FileDescription',
        'FileVersion', 'InternalName', 'LegalCopyright',
        'OriginalFilename', 'ProductName', 'ProductVersion']) {
      assert.ok(rc.includes(`"${campo}"`), `${nome}.${campo}`);
    }
    assert.ok(rc.includes('"Guinsilva"'), nome);
    assert.ok(rc.includes('"PokéTCGuin"'), nome);
    assert.ok(rc.includes(`"${exeNome}"`), nome);
    assert.ok(rc.includes(descricao), nome);
    // Versão dos metadados = versão do selo do jogo.
    assert.ok(rc.includes(`"${versao}"`),
      `ProductVersion ${versao} no ${rcNome}`);
    assert.ok(rc.includes(
      `FILEVERSION ${versao.replaceAll('.', ',')},0`), nome);
    const manifest = texto(`../shell/${manifestNome}`);
    assert.ok(manifest.includes('level="asInvoker"'), nome);
    assert.ok(manifest.includes('uiAccess="false"'), nome);
    assert.ok(!manifest.includes('requireAdministrator'), nome);
    // O PE compilado carrega metadados e manifesto de verdade.
    const exe = readFileSync(new URL(`../${exeNome}`,
      import.meta.url));
    for (const txt of ['Guinsilva', 'PokéTCGuin', 'CompanyName',
        'ProductName', versao, exeNome]) {
      assert.ok(exe.includes(utf16(txt)), `${txt} no ${exeNome}`);
    }
    assert.ok(exe.includes(Buffer.from('asInvoker')), nome);
    assert.ok(!exe.includes(Buffer.from('GetTempPathW')), nome);
    assert.ok(!exe.includes(Buffer.from('--temporario')), nome);
  }
  // O Jogo.exe conhece o update.exe pelo nome (p/ chamar) e
  // o update.exe conhece o Jogo.exe (p/ reabrir no fim).
  const jogoExe = readFileSync(new URL('../Jogo.exe',
    import.meta.url));
  const updateExe = readFileSync(new URL('../update.exe',
    import.meta.url));
  assert.ok(jogoExe.includes(utf16('update.exe')));
  assert.ok(updateExe.includes(utf16('Jogo.exe')));
});

test('gerador: escopo fechado e --check', () => {
  assert.ok(gerador.includes("startsWith('jogo/')"));
  // executaveis: Jogo.exe sempre, update.exe só com
  // --incluir-update-exe (bootstrap v0.17.4 gera sem),
  // antes de arquivos no JSON.
  assert.ok(gerador.includes('executaveis'));
  assert.ok(gerador.includes('--incluir-update-exe'));
  assert.ok(gerador.includes("executaveis[0].caminho !== 'Jogo.exe'"));
  assert.ok(gerador.includes('EXTENSOES'));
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
    '<span class="versao">v0.17.1</span>');
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), 'export {};');
  writeFileSync(join(raiz, 'jogo', 'beta test', 'rascunho', 'x.js'),
    'teste');
  writeFileSync(join(raiz, 'jogo', 'NOTAS.md'), 'documentação');
  writeFileSync(join(raiz, 'save', 'perfil.json'), '{}');
  // Na raiz: Jogo.exe entra em "executaveis"; update.exe
  // só entra com --incluir-update-exe (bootstrap gera sem).
  writeFileSync(join(raiz, 'Jogo.exe'), 'exe-jogo');
  writeFileSync(join(raiz, 'update.exe'), 'exe-update');
  const geradorPath = new URL(
    '../tools/gerar-manifest-atualizacao.mjs', import.meta.url).pathname;
  execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.0.0'],
    { encoding: 'utf8' });
  const manifest = JSON.parse(
    readFileSync(join(raiz, 'atualizacao.json'), 'utf8'));
  assert.equal(manifest.versao, '0.17.1');
  assert.equal(manifest.shellVersao, '2.0.0');
  const caminhos = manifest.arquivos.map((a) => a.caminho);
  assert.deepEqual(caminhos, [
    'jogo/index.html', 'jogo/js/main.js']);
  // executaveis: só o Jogo.exe, com hash/tamanho certos, e
  // ANTES de arquivos no JSON bruto (update antigo ignora).
  assert.equal(manifest.executaveis.length, 1);
  assert.equal(manifest.executaveis[0].caminho, 'Jogo.exe');
  assert.equal(manifest.executaveis[0].tamanho, 8);
  assert.equal(manifest.executaveis[0].sha256,
    createHash('sha256').update('exe-jogo').digest('hex'));
  const bruto = readFileSync(join(raiz, 'atualizacao.json'), 'utf8');
  assert.ok(bruto.indexOf('"executaveis"') >= 0 &&
    bruto.indexOf('"executaveis"') < bruto.indexOf('"arquivos"'),
    'executaveis antes de arquivos');
  // Depois de "arquivos" não há caminho de executável: é só
  // isso que o parser do update antigo enxerga.
  assert.ok(!bruto.slice(bruto.indexOf('"arquivos"'))
    .includes('"Jogo.exe"'));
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
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.0.0',
     '--check'], { encoding: 'utf8' });
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), 'mudou');
  assert.throws(() => execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.0.0',
     '--check'], { encoding: 'utf8' }));
  // Futuro permanente: --incluir-update-exe lista os dois
  // executáveis (Jogo + update) com hash/tamanho, e o
  // --check reconhece o manifesto com update mesmo sem a
  // flag.
  writeFileSync(join(raiz, 'jogo', 'js', 'main.js'), 'export {};');
  execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.2.0',
     '--incluir-update-exe'], { encoding: 'utf8' });
  const manifestFuturo = JSON.parse(
    readFileSync(join(raiz, 'atualizacao.json'), 'utf8'));
  assert.equal(manifestFuturo.shellVersao, '2.2.0');
  assert.deepEqual(
    manifestFuturo.executaveis.map((a) => a.caminho),
    ['Jogo.exe', 'update.exe']);
  assert.equal(manifestFuturo.executaveis[1].tamanho, 10);
  assert.equal(manifestFuturo.executaveis[1].sha256,
    createHash('sha256').update('exe-update').digest('hex'));
  execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.2.0',
     '--check'], { encoding: 'utf8' });
  // Executável dentro de jogo/ faz o gerador falhar.
  writeFileSync(join(raiz, 'jogo', 'mal.exe'), 'exe');
  assert.throws(() => execFileSync(process.execPath,
    [geradorPath, '--raiz', raiz, '--shell-versao', '2.0.0'],
    { encoding: 'utf8' }));
});

test('atualizacao.json atual: dados + Jogo.exe e update.exe', () => {
  const manifest = JSON.parse(texto('../atualizacao.json'));
  assert.match(manifest.versao, /^\d+\.\d+\.\d+$/);
  assert.match(manifest.shellVersao, /^\d+\.\d+\.\d+$/);
  // shellVersao do manifesto = mínimo do bootstrap
  // (kVersaoShellMinimaManifesto 2.1.0): não bloqueia o
  // update da v0.17.2 e não deixa o shell 2.0.0 pular o
  // bootstrap aplicando só os dados.
  const kMinima = comum.match(
    /kVersaoShellMinimaManifesto\s*=\s*"(\d+\.\d+\.\d+)"/)[1];
  assert.equal(manifest.shellVersao, '2.2.0');
  // executaveis do bootstrap: SÓ o Jogo.exe atual (o update
  // da v0.17.2 rejeita "update.exe" no manifesto; o update
  // novo vai embutido no Jogo.exe), hash/tamanho conferem.
  assert.equal(manifest.executaveis.length, 2);
  assert.equal(manifest.executaveis[1].caminho, 'update.exe');
  const exe = manifest.executaveis[0];
  assert.equal(exe.caminho, 'Jogo.exe');
  const exeDados = readFileSync(new URL('../Jogo.exe',
    import.meta.url));
  assert.equal(exe.tamanho, exeDados.length);
  assert.equal(exe.sha256,
    createHash('sha256').update(exeDados).digest('hex'));
  const bruto = texto('../atualizacao.json');
  assert.ok(bruto.indexOf('"executaveis"') <
    bruto.indexOf('"arquivos"'), 'executaveis antes de arquivos');
  const caminhos = new Set(manifest.arquivos.map((a) => a.caminho));
  assert.ok(caminhos.has('jogo/index.html'));
  assert.ok(caminhos.has('jogo/js/main.js'));
  assert.ok(!caminhos.has('Jogo.exe'));
  assert.ok(!caminhos.has('update.exe'));
  for (const a of manifest.arquivos) {
    assert.ok(a.caminho.startsWith('jogo/'), a.caminho);
    assert.ok(!/\.(exe|dll|bat|ps1|vbs|msi|md)$/i.test(a.caminho),
      a.caminho);
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    assert.ok(a.tamanho > 0);
  }
  // Todo arquivo de dados de jogo/ está listado (nada fica
  // p/ trás), fora beta test e documentação .md.
  const raizJogo = new URL('../jogo/', import.meta.url).pathname;
  const listar = (pasta, prefixo = 'jogo') => {
    for (const nome of readdirSync(pasta)) {
      if (`${prefixo}/${nome}` === 'jogo/beta test') continue;
      const caminho = join(pasta, nome);
      if (statSync(caminho).isDirectory()) {
        listar(caminho, `${prefixo}/${nome}`);
      } else if (!nome.toLowerCase().endsWith('.md')) {
        assert.ok(caminhos.has(`${prefixo}/${nome}`),
          `falta no manifesto: ${prefixo}/${nome}`);
      }
    }
  };
  listar(raizJogo);
});

test('sem update.exe ao lado, sistema nem existe', () => {
  // Trava única: arquivo update.exe ao lado do Jogo.exe.
  assert.ok(shell.includes('static bool atualizacaoDesbloqueada()'));
  assert.ok(shell.includes('atualizacao::kNomeUpdateExe'));
  assert.ok(shell.includes('FILE_ATTRIBUTE_DIRECTORY'));
  // Ping: rota 'atualizacao' só entra desbloqueado, então
  // Configurações ficam sem bloco/botão e boot sem modal
  // (página decide pela rota, ver atualizacao-config).
  const ping = shell.slice(shell.indexOf('path == "/api/ping"'));
  assert.ok(ping.slice(0, 700).includes(
    '(atualizacaoDesbloqueada()'));
  // Boot não verifica sem update.exe (antes e depois do respiro).
  const inicial = shell.slice(
    shell.indexOf('threadVerificacaoInicial(LPVOID) {'));
  assert.equal((inicial.slice(0, 300).match(
    /if \(!atualizacaoDesbloqueada\(\)\) return 0;/g) || []).length, 2);
  // Verificação em si também recusa (manual ou automática).
  const executar = shell.slice(
    shell.indexOf('executarVerificacaoAtualizacao(bool automatica'));
  assert.ok(executar.slice(0, 400).includes(
    'if (!atualizacaoDesbloqueada())'));
  // Rotas GET/check/start respondem 404 sem update.exe.
  const rotas = shell.slice(shell.indexOf('path == "/api/atualizacao"'));
  assert.equal((rotas.slice(0, 5200).match(
    /else if \(!atualizacaoDesbloqueada\(\)\)/g) || []).length, 3);
  // Start também recusa sem chamar nada.
  const iniciar = shell.slice(
    shell.indexOf('static std::string iniciarAtualizacao()'));
  assert.ok(iniciar.slice(0, 300).includes(
    'if (!atualizacaoDesbloqueada())'));
  // Página: sem rota, sem bloco (desktop) e web/PWA sem bloco.
  const platform = texto('../jogo/js/platform.js');
  assert.ok(platform.includes('update.exe existir ao lado'));
  assert.ok(platform.includes("shellInfo.rotas.includes('atualizacao')"));
});

test('troca dos executáveis: espera, conferência, rollback', () => {
  // Baixa p/ a pasta de espera e confere tamanho + SHA-256
  // em memória e no disco antes de encostar no instalado.
  assert.ok(comum.includes('pastaEspera'));
  assert.ok(comum.includes('L"\\\\espera"'));
  assert.ok(comum.includes('executaveisAlterados'));
  assert.ok(comum.includes('caminhoLocal(pastaEspera,'));
  assert.ok(comum.includes('falha ao baixar " + arq.caminho'));
  const espera = comum.slice(
    comum.indexOf('Executáveis novos p/ a pasta de espera'));
  assert.ok(espera.slice(0, 2800).includes('sha256Arquivo(espera'));
  assert.ok(espera.slice(0, 2800).includes('tamanhoDisco == arq.tamanho'));
  // Só troca com o jogo fechado: mutex conferido antes de
  // baixar e de novo antes da troca (reaberto no download).
  assert.ok(comum.includes('inline bool jogoAberto()'));
  assert.ok(comum.includes('trocarJogoExe && jogoAberto()'));
  assert.ok(comum.includes('aplicarFalhou("Jogo.exe (jogo aberto)")'));
  // Backup do Jogo.exe atual antes da troca; rollback
  // restaura (item aplicado entra no desfazer) e o sucesso
  // registra jogoExeAtualizado.
  assert.ok(comum.includes('pastaBackup + L"\\\\Jogo.exe"'));
  assert.ok(comum.includes('aplicados.push_back({"Jogo.exe"'));
  assert.ok(comum.includes('info.jogoExeAtualizado = true'));
  assert.ok(comum.includes('info.jogoExeAtualizado = false'));
  assert.ok(comum.includes('\\"jogoExeAtualizado\\":'));
  // Os dois executáveis contam na diferença (verificação do
  // jogo e download do update enxergam a troca pendente).
  assert.ok(comum.includes('manifest.temUpdateExe'));
  assert.ok(comum.includes('dif.alterados.push_back(*exe)'));
  // O update novo fica na espera (não é trocado pelo update
  // rodando): sucesso preserva a espera e registra pendente.
  assert.ok(comum.includes('baixarUpdateExe'));
  assert.ok(comum.includes('info.updateExePendente = baixarUpdateExe'));
  assert.ok(comum.includes('if (!info.updateExePendente)'));
  assert.ok(comum.includes('\\"updateExePendente\\":'));
  // update.exe avisa na tela e reabre o jogo no fim; ele
  // nem conhece o próprio nome p/ se trocar.
  assert.ok(update.includes('incluindo o Jogo.exe novo'));
  assert.ok(update.includes('atualizador novo entra ao abrir'));
  assert.ok(update.includes('abrirJogo()'));
  assert.ok(!update.includes('kNomeUpdateExe'));
  // save/ e jogo/beta test/** continuam fora da troca.
  assert.ok(comum.includes('caminhoIgnorado'));
  assert.ok(!comum.includes('L"\\\\save'));
});

test('bootstrap v0.17.4: update embutido, gatilho ao abrir', () => {
  // Recurso 201 no Jogo.rc = cópia do update compilado antes.
  const rc = texto('../shell/Jogo.rc');
  assert.ok(rc.includes('201 RCDATA "update-novo.exe"'));
  // O Jogo.exe compilado carrega o update.exe novo integral
  // embutido (e shell/update-novo.exe é essa mesma cópia).
  const jogoExe = readFileSync(new URL('../Jogo.exe',
    import.meta.url));
  const updateExe = readFileSync(new URL('../update.exe',
    import.meta.url));
  const embutido = readFileSync(
    new URL('../shell/update-novo.exe', import.meta.url));
  assert.ok(embutido.equals(updateExe),
    'shell/update-novo.exe = update.exe compilado');
  assert.ok(jogoExe.indexOf(updateExe) >= 0,
    'update.exe novo embutido integral no Jogo.exe');
  // Gatilho ao abrir, depois do mutex de instância única.
  assert.ok(shell.includes('iniciarTrocaUpdateAoAbrir()'));
  assert.ok(shell.includes('tentarTrocarUpdate()'));
  assert.ok(shell.includes('threadTrocaUpdate'));
  assert.ok(shell.includes(
    'L"\\\\.atualizacao\\\\espera\\\\update.exe"'));
  // Espera existe: só move p/ a raiz removendo o antigo e
  // limpa a espera; espera vazia + update antigo: grava o
  // recurso 201 na espera e move.
  assert.ok(shell.includes('gravarUpdateEmbutidoNaEspera'));
  assert.ok(shell.includes('MAKEINTRESOURCEW(201)'));
  assert.ok(shell.includes('RT_RCDATA'));
  assert.ok(shell.includes('MOVEFILE_REPLACE_EXISTING'));
  assert.ok(shell.includes('RemoveDirectoryW'));
  // Idempotente/sem rebaixar: versão embutida = versão do
  // jogo, raiz igual/mais nova não é tocada, espera
  // igual/mais velha só é limpa, sem update na raiz nada é
  // recriado (trava) e falha não impede jogar.
  const index = texto('../jogo/index.html');
  const versao = index.match(
    /class="versao">v?(\d+\.\d+\.\d+)</)[1];
  assert.ok(shell.includes(
    `kVersaoUpdateEmbutido = "${versao}"`));
  assert.ok(shell.includes('versaoDoExe'));
  assert.ok(shell.includes('kVersaoUpdateEmbutido) >= 0'));
  assert.ok(shell.includes('versaoEspera, versaoRaiz) <= 0'));
  const gatilho = shell.slice(
    shell.indexOf('tentarTrocarUpdate() {'),
    shell.indexOf('threadTrocaUpdate'));
  assert.ok(gatilho.includes('if (!atualizacaoDesbloqueada())'));
  assert.ok(!gatilho.includes('MessageBoxW'),
    'falha da troca não impede jogar nem avisa');
  assert.ok(!gatilho.includes('save'),
    'troca do update nunca toca save/');
  // Durante a troca, verificação inicial espera e o start
  // não chama o update antigo.
  assert.ok(shell.includes('g_trocaUpdatePendente'));
  assert.ok(shell.includes('trocando o atualizador'));
});
