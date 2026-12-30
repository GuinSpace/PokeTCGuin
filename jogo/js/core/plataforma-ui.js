// Decisões de plataforma das Configurações (v0.16.3), puras e
// testáveis sem navegador:
// - Bloco de janela/tela (tamanho, tela cheia ao abrir, maximizada
//   ao abrir) só existe rodando pelo executável Windows, que é
//   quem abre a janela de verdade (shell/Jogo.cpp lê
//   save/janela.json e abre Edge/Chrome em modo aplicativo com
//   --window-size/--start-fullscreen/--start-maximized). Na
//   web/PWA o bloco nem aparece.
// - Box "Jogar como aplicativo" só aparece na web onde instalar
//   é possível: convite do navegador (beforeinstallprompt) ou
//   Safari do iOS/iPadOS, onde a instalação é manual. Some no
//   executável, já instalado (standalone) e em navegador sem
//   suporte — nada de botão que não instala nada.

export const TAMANHOS_JANELA = [
  { largura: 1280, altura: 720 },
  { largura: 1366, altura: 768 },
  { largura: 1600, altura: 900 },
  { largura: 1920, altura: 1080 },
];

export function normalizarConfigJanela(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const inteiro = (v, padrao, min, max) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0
      ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const telaCheiaAoAbrir = r.telaCheiaAoAbrir === true;
  return {
    largura: inteiro(r.largura, 1280, 800, 3840),
    altura: inteiro(r.altura, 720, 450, 2160),
    telaCheiaAoAbrir,
    // Tela cheia manda: maximizada junto seria contraditório.
    maximizadaAoAbrir: !telaCheiaAoAbrir &&
      r.maximizadaAoAbrir === true,
  };
}

// Marcador exclusivo da janela própria WebView2: o shell abre
// com wv=1 E o WebView2 expõe window.chrome.webview na página.
// Abrir o mesmo endereço (127.0.0.1, com token e até wv=1) no
// Edge comum NÃO tem chrome.webview — ping/API local sozinhos
// não provam que é o aplicativo (bug real da v0.16.3: site
// aberto no Edge mostrava as configurações de janela).
export function ehJanelaWebView2({ search, chromeWebview } = {}) {
  const wv = new URLSearchParams(String(search || '')).get('wv');
  return wv === '1' &&
    typeof chromeWebview?.postMessage === 'function';
}

// O bloco de janela só faz sentido onde o executável controla a
// janela: shell novo (rota 'janela' no ping) E dentro da janela
// WebView2 de verdade. Fora dela, nada de fingir aplicar.
export function mostrarConfigJanela(platform, shellComRotaJanela,
  janelaWebView2) {
  return platform === 'desktop' && shellComRotaJanela === true &&
    janelaWebView2 === true;
}

// 'convite' = botão Instalar dispara o beforeinstallprompt;
// 'ios' = instrução curta manual do Safari; null = sem box.
export function estadoBoxPwa({
  platform, standalone, temConvite, iosSafari,
} = {}) {
  if (platform === 'desktop') return null;
  if (standalone) return null;
  if (temConvite) return 'convite';
  if (iosSafari) return 'ios';
  return null;
}

// Safari de iPhone/iPad (instalação manual pelo Compartilhar).
// iPad moderno se apresenta como Macintosh com toque. Navegadores
// alternativos no iOS (CriOS/FxiOS/EdgiOS/OPiOS) não instalam
// pela tela de início do mesmo jeito — sem box p/ eles.
export function ehIosSafari(userAgent, maxTouchPoints = 0) {
  const ua = String(userAgent || '');
  if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return false;
  const aparelhoIos = /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && Number(maxTouchPoints) > 1);
  return aparelhoIos && /Safari/.test(ua);
}

export function estaStandalone(matchMediaStandalone,
  navigatorStandalone) {
  return matchMediaStandalone === true ||
    navigatorStandalone === true;
}

// Tela cheia de verdade agora: pela Fullscreen API (checkbox,
// Alt+Enter nosso, fullscreenchange) ou pela tela cheia do
// próprio navegador (F11/--start-fullscreen), que o navegador
// reporta como display-mode: fullscreen mesmo sem
// fullscreenElement. Geometria (janela do tamanho da tela) NÃO
// conta: janela maximizada/com barra oculta também ocupa tudo
// e o checkbox ficaria preso marcado ao sair.
export function estaEmTelaCheia({
  fullscreenElement, displayModeFullscreen,
} = {}) {
  return Boolean(fullscreenElement || displayModeFullscreen);
}

// Alt+Enter alterna a tela cheia (só no executável, onde o bloco
// Janela existe). Ctrl/Meta junto não é o atalho.
export function ehAltEnter(e) {
  return Boolean(e) && e.altKey === true && !e.ctrlKey &&
    !e.metaKey && (e.key === 'Enter' || e.code === 'Enter' ||
      e.code === 'NumpadEnter');
}

// F11 só é tratado pelo jogo dentro da janela WebView2 (onde as
// teclas aceleradoras do navegador ficam desligadas e o F11
// chega na página); no navegador/Edge ele já alterna sozinho e
// o checkbox acompanha pelo display-mode.
export function ehF11(e) {
  return Boolean(e) && e.key === 'F11' && !e.altKey &&
    !e.ctrlKey && !e.metaKey;
}

// Atualização do jogo no executável: o shell só anuncia a
// rota 'atualizacao' no ping se o update.exe existir ao lado
// do Jogo.exe; sem ele, nem bloco, botão, modal ou checagem.
// Na web/PWA também não existe bloco: o site já abre na
// versão nova.
// Modos gravados no perfil (configuracoes.atualizacao, ver
// save.js — formato preservado): 'nunca' não verifica ao abrir,
// 'perguntar' verifica e pede confirmação no modal,
// 'automatica' verifica e aplica direto ao abrir. O shell lê o
// mesmo campo com os nomes dele (manual/avisar/automatico) e
// traduz os valores do perfil: nunca->manual,
// perguntar->avisar, automatica->automatico (shell/Jogo.cpp,
// lerModoAtualizacao). O botão manual verifica na hora em
// qualquer modo — inclusive 'nunca'. Achando versão nova, o
// modo manda: 'automatica' aplica direto, sem perguntar
// (também no botão manual); 'nunca'/'perguntar' mostram o
// modal antes de aplicar.
export const MODOS_ATUALIZACAO = ['nunca', 'perguntar', 'automatica'];

// Tradução perfil -> nome do modo no shell (e de volta, p/ o
// campo "modo" do GET /api/atualizacao).
export const MODO_ATUALIZACAO_SHELL = {
  nunca: 'manual',
  perguntar: 'avisar',
  automatica: 'automatico',
};
export function modoAtualizacaoShell(modo) {
  return MODO_ATUALIZACAO_SHELL[normalizarModoAtualizacao(modo)];
}
export function modoAtualizacaoDoShell(modoShell) {
  const modo = Object.keys(MODO_ATUALIZACAO_SHELL).find(
    (m) => MODO_ATUALIZACAO_SHELL[m] === modoShell);
  return modo || 'perguntar';
}

export function normalizarModoAtualizacao(raw) {
  return MODOS_ATUALIZACAO.includes(raw) ? raw : 'perguntar';
}

// Estados do GET /api/atualizacao (shell): 'desconhecido' e
// 'verificando' são transitórios (a página continua
// consultando); os demais encerram a espera. 'atualizando'
// também encerra a verificação: o shell está baixando/
// aplicando os arquivos de jogo/ e vai reiniciar o próprio
// Jogo.exe no fim. 'manual' = a versão nova exige executável
// novo e o jogo não troca o próprio .exe sozinho: o jogador
// baixa o zip da release e extrai por cima, mantendo save/.
export const ESTADOS_ATUALIZACAO_FINAIS = [
  'atualizado', 'disponivel', 'manual', 'erro', 'atualizando',
];
export function estadoAtualizacaoFinal(estado) {
  return ESTADOS_ATUALIZACAO_FINAIS.includes(estado);
}

// O manifesto guarda a versão sem o "v" ('0.18.0'); o modal
// mostra 'v0.18.0', igual ao selo do jogo.
export function formatarVersaoAtualizacao(versao) {
  const v = String(versao || '').trim();
  if (!v) return '';
  return /^v/i.test(v) ? v : `v${v}`;
}

export function mostrarConfigAtualizacao(platform,
  shellComRotaAtualizacao) {
  return platform === 'desktop' &&
    shellComRotaAtualizacao === true;
}

// O que fazer com o resultado de uma verificação:
// 'nada' | 'perguntar' (modal) | 'aplicar' (direto) |
// 'manual' (modal explicando a etapa manual do zip, sem
// aplicar nada). Aceita o estado do shell ('disponivel' =
// há versão nova aplicável, 'manual' = versão nova que exige
// executável novo) ou o booleano já traduzido.
// 'atualizando'/'atualizado'/'erro' nunca viram modal nem
// novo start. Em 'manual', nem o modo automática aplica:
// executável novo é sempre etapa manual do jogador.
export function decisaoAtualizacao(
  { modo, manual, disponivel, estado } = {}) {
  const m = normalizarModoAtualizacao(modo);
  if (estado === 'manual') {
    // Ao abrir, 'nunca' nem fica sabendo; no botão manual,
    // qualquer modo recebe a explicação.
    return (manual === true || m !== 'nunca') ? 'manual' : 'nada';
  }
  const temNova = disponivel === true || estado === 'disponivel';
  if (!temNova) return 'nada';
  // Manual em 'automatica' aplica sem perguntar, igual ao
  // abrir; nos outros modos o clique só verifica e o modal
  // confirma antes de reiniciar no meio da sessão.
  if (manual === true && m !== 'automatica') return 'perguntar';
  if (m === 'automatica') return 'aplicar';
  if (m === 'perguntar') return 'perguntar';
  return 'nada';
}
