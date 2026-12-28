// Janela do executável: tela cheia/tamanho aplicando de verdade
// (bugs reais da v0.16.3 no Windows) e detecção exclusiva.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('vtable ICoreWebView2: evento de tela cheia na posição 52', () => {
  const min = texto('../shell/webview2_min.h');
  const bloco = min.slice(min.indexOf('struct ICoreWebView2 :'));
  const corpo = bloco.slice(0, bloco.indexOf('\n};'));
  const metodos = [...corpo.matchAll(
    /virtual HRESULT STDMETHODCALLTYPE (\w+)/g)].map((m) => m[1]);
  assert.equal(metodos.length, 58);
  // Índices com IUnknown (0..2): add_Contains... = 52,
  // get_Contains... = 54, como no WebView2.h oficial. Um a
  // menos e o registro caía em OpenDevToolsWindow: checkbox
  // alternava e a janela nunca entrava em tela cheia.
  assert.equal(metodos.indexOf(
    'add_ContainsFullScreenElementChanged') + 3, 52);
  assert.equal(metodos.indexOf(
    'get_ContainsFullScreenElement') + 3, 54);
  assert.equal(metodos.indexOf('add_NewWindowRequested') + 3, 44);
});

test('configuração aplica na janela na hora, pelo shell', () => {
  const shell = texto('../shell/Jogo.cpp');
  assert.ok(shell.includes('WM_APLICAR_JANELA'));
  assert.ok(shell.includes('query.find("aplicar=1")'));
  assert.ok(shell.includes('PostMessageW(g_hwnd, WM_APLICAR_JANELA'));
  assert.ok(shell.includes('aplicarConfigJanela()'));
  assert.ok(shell.includes('aplicarTelaCheiaJanela(true)'));
  assert.ok(shell.includes('SW_SHOWMAXIMIZED'));
  assert.ok(shell.includes('AdjustWindowRectEx'));
  const platform = texto('../jogo/js/platform.js');
  assert.ok(platform.includes("'aplicar=1&'"));
  const main = texto('../jogo/js/main.js');
  assert.ok(main.includes(
    'storeWindowConfig(platform, cfg.janela, true)'));
  // Resize da página não desfaz a tela cheia nativa.
  assert.ok(main.includes(
    "evento?.type !== 'fullscreenchange'"));
});

test('bloco de janela só na janela WebView2 de verdade', () => {
  const main = texto('../jogo/js/main.js');
  assert.ok(main.includes('window.chrome?.webview'));
  assert.ok(main.includes('ehJanelaWebView2({'));
  assert.ok(main.includes('naJanelaWebView2()'));
  const ui = texto('../jogo/js/core/plataforma-ui.js');
  assert.ok(ui.includes('janelaWebView2 === true'));
  assert.ok(ui.includes("typeof chromeWebview?.postMessage"));
});

test('release não abre DevTools: sem chamada e atalhos desligados', () => {
  const shell = texto('../shell/Jogo.cpp');
  // Nenhuma chamada programática: OpenDevToolsWindow só pode
  // aparecer em comentário explicando o bug da v0.16.3, em que
  // add_ContainsFullScreenElementChanged caía nesse método e
  // o DevTools abria a cada abertura do aplicativo.
  assert.ok(!/->\s*OpenDevToolsWindow\s*\(/.test(shell));
  assert.ok(!/OpenDevToolsWindow\s*\(/.test(
    texto('../shell/webview2_min.h')));
  // F12/Ctrl+Shift+I e menu Inspecionar desligados, e teclas
  // aceleradoras do navegador também — tudo antes de navegar.
  const devtools = shell.indexOf(
    'settings->put_AreDevToolsEnabled(FALSE)');
  const aceleradoras = shell.indexOf(
    'put_AreBrowserAcceleratorKeysEnabled(FALSE)');
  const navegar = shell.indexOf('g_webview->Navigate(');
  assert.ok(devtools >= 0 && devtools < navegar);
  assert.ok(aceleradoras >= 0 && aceleradoras < navegar);
  // O registro do evento de tela cheia vem depois das
  // configurações e não pode voltar p/ o índice 51
  // (OpenDevToolsWindow) — posição travada no teste da vtable.
  const registro = shell.indexOf(
    'add_ContainsFullScreenElementChanged(');
  assert.ok(registro > devtools && registro < navegar);
});

test('sem bandeja: fechar a janela encerra tudo', () => {
  const shell = texto('../shell/Jogo.cpp');
  assert.ok(!shell.includes('NOTIFYICONDATAW'));
  assert.ok(!shell.includes('Shell_NotifyIconW'));
  assert.ok(!shell.includes('WM_TRAY'));
  // Fallback não esconde o shell: janela visível com aviso.
  assert.ok(shell.includes('g_fallbackNavegador = true'));
  assert.ok(!shell.includes('ShowWindow(g_janela, SW_HIDE)'));
  assert.ok(shell.includes('Feche esta janela para encerrar o jogo'));
  // Fechar destrói e sai do laço (servidor fecha no fim).
  assert.ok(shell.includes('if (msg == WM_CLOSE) { DestroyWindow(hwnd);'));
  assert.ok(shell.includes('PostQuitMessage(0)'));
  assert.ok(shell.includes('closesocket(listenSock)'));
  // Segunda abertura traz a janela existente p/ frente.
  assert.ok(shell.includes('SetForegroundWindow(existente)'));
});

test('backup: 1 arquivo por tipo, sem limpeza na abertura', () => {
  const shell = texto('../shell/Jogo.cpp');
  assert.ok(!shell.includes('pruneAllBackups'));
  assert.ok(!shell.includes('/api/save'));
  assert.ok(shell.includes('pruneBackupDir(backupDir);'));
  // Só backup-1.json fica; N >= 2, zero a esquerda e numero
  // gigante saem sem stoi (que lancaria e derrubava o shell).
  assert.ok(shell.includes('nome != L"backup-1.json"'));
  assert.ok(!shell.includes('std::stoi(numero)'));
  assert.ok(!shell.includes('backup-2'));
  assert.ok(!shell.includes('backup-3'));
  assert.ok(shell.includes('backup-1.json'));
  const strings = texto('../jogo/js/core/strings.js');
  assert.ok(!strings.includes('máximo 3 por save'));
  assert.ok(!strings.includes('at most 3 per save'));
});
