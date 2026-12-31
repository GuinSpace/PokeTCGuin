// CLONE BETA TEST: save isolado do jogo principal. Todas as
// chaves de localStorage levam o prefixo beta-test e a
// plataforma é SEMPRE 'navegador': mesmo aberto pelo servidor
// local do Jogo.exe, o beta nunca lê/grava a pasta save/ do
// principal, nunca usa a rota de janela e nunca atualiza
// (sem update.exe, sem verificação de versão).
// Camada de plataforma: o resto do jogo nunca sabe onde o save mora.
// - Executável (Jogo.exe): servidor local em 127.0.0.1 grava na pasta save/
//   ao lado do .exe: perfil.json (global) + carreira/<arquivo>.json (uma
//   carreira por arquivo), com gravação segura e backups discretos no shell.
// - Navegador hospedado: armazenamento local do navegador daquela pessoa,
//   com a mesma separação perfil/carreira.
import { estadoAtualizacaoFinal } from './core/plataforma-ui.js';
import { chavesBetaParaResetar } from './core/beta-test.js';

const LS_PROFILE = 'beta-test-pokemon-tcg-perfil-v3';
const LS_CAREERS = 'beta-test-pokemon-tcg-carreiras-v3';

function token() {
  return new URLSearchParams(location.search).get('t') || '';
}
const q = () => `t=${encodeURIComponent(token())}`;

// Info do shell local (v0.12.4): o ping novo anuncia versão e
// rotas. Shell antigo (anterior à v0.12, ex.: Jogo.exe velho ainda
// em execução segurando a instância única enquanto os arquivos
// jogo/ já são novos) responde o ping mas dá 404 em
// /api/competitivos e /api/limitless — sem esta detecção, o jogo
// dizia "sem internet" p/ um problema que é só fechar e reabrir
// pelo Jogo.exe novo.
let shellInfo = null;
export function getShellInfo() { return shellInfo; }
export function shellTemRotasCompetitivas() {
  return Array.isArray(shellInfo?.rotas) &&
    shellInfo.rotas.includes('competitivos') &&
    shellInfo.rotas.includes('limitless');
}
export function shellAntigo() {
  return shellInfo !== null && !shellTemRotasCompetitivas();
}
// Shell com a rota de janela (v0.16.3): só ele abre a janela no
// tamanho/tela cheia configurados. Shell antigo em execução não
// anuncia a rota e o bloco de janela nem aparece (sem fingir).
export function shellTemRotaJanela() {
  return Array.isArray(shellInfo?.rotas) &&
    shellInfo.rotas.includes('janela');
}
// Shell com a rota da batalha em andamento (retomar batalha):
// shell antigo em execução não anuncia 'batalha' e o recurso
// simplesmente não existe no desktop (sem fingir que salvou).
export function shellTemRotaBatalha() {
  return Array.isArray(shellInfo?.rotas) &&
    shellInfo.rotas.includes('batalha');
}
// Shell com a rota de atualização do jogo: ele só anuncia
// 'atualizacao' no ping se o update.exe existir ao lado do
// Jogo.exe. Sem update.exe, shell antigo ou web/PWA, a rota
// não vem e o bloco nem aparece nas Configurações, sem
// checagem, botão ou modal (sem fingir que atualiza).
export function shellTemRotaAtualizacao() {
  return Array.isArray(shellInfo?.rotas) &&
    shellInfo.rotas.includes('atualizacao');
}

export async function detectPlatform() {
  // Beta test: nunca desktop. Sem ping no shell local, o save
  // fica só nas chaves beta-test do localStorage e nenhuma rota
  // do executável (save/, janela, atualização) é usada.
  shellInfo = null;
  return 'navegador';
}

async function apiJson(path, options = {}) {
  // Timeout curto (v0.4.3): nenhuma gravação/leitura do save pode
  // pendurar a tela por minutos esperando o servidor local; quem
  // chama trata a falha e tenta de novo (ex.: fim de partida).
  // Busca externa (Limitless) pede timeout maior via options.
  const { timeoutMs = 6000, ...resto } = options;
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout
    ? AbortSignal.timeout(timeoutMs) : undefined;
  const r = await fetch(path, { cache: 'no-store', signal, ...resto });
  // 404 em leitura = ainda não existe (save/listas). Em gravação,
  // 404 é rota desconhecida (shell antigo) e NUNCA pode passar por
  // sucesso — era assim que as listas baixadas "salvavam" sem
  // salvar (v0.12.4).
  if (r.status === 404 && (!resto.method || resto.method === 'GET')) {
    return null;
  }
  if (!r.ok) {
    let detalhe = '';
    try {
      const j = await r.clone().json();
      detalhe = [j?.etapa, j?.codigo, j?.statusHttp]
        .filter((x) => x !== undefined && x !== null && x !== '')
        .join(' ');
    } catch { /* corpo não-JSON */ }
    const erro = new Error(`Falha na API local (${r.status})` +
      (detalhe ? ` ${detalhe}` : ''));
    erro.statusHttp = r.status;
    erro.detalheLocal = detalhe;
    throw erro;
  }
  return r.json();
}

function lsCareers() {
  try { return JSON.parse(localStorage.getItem(LS_CAREERS) || '{}'); } catch { return {}; }
}
function lsStoreCareers(obj) { localStorage.setItem(LS_CAREERS, JSON.stringify(obj)); }

export async function loadProfile(platform) {
  if (platform === 'desktop') return apiJson(`/api/perfil?${q()}`);
  const raw = localStorage.getItem(LS_PROFILE);
  return raw ? JSON.parse(raw) : null;
}

export async function storeProfile(platform, profile) {
  if (platform === 'desktop') {
    await apiJson(`/api/perfil?${q()}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    return;
  }
  localStorage.setItem(LS_PROFILE, JSON.stringify(profile));
}

// Lista [{ arquivo, dados }] de todas as carreiras salvas.
export async function listCareerFiles(platform) {
  if (platform === 'desktop') {
    return (await apiJson(`/api/carreira/list?${q()}`)) || [];
  }
  return Object.entries(lsCareers()).map(([arquivo, dados]) => ({ arquivo, dados }));
}

export async function storeCareerFile(platform, arquivo, dados) {
  dados.atualizadaEm = new Date().toISOString();
  if (platform === 'desktop') {
    await apiJson(`/api/carreira?arquivo=${encodeURIComponent(arquivo)}&${q()}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });
    return;
  }
  const all = lsCareers();
  all[arquivo] = dados;
  lsStoreCareers(all);
}

export async function deleteCareerFile(platform, arquivo) {
  if (platform === 'desktop') {
    await apiJson(`/api/carreira?arquivo=${encodeURIComponent(arquivo)}&${q()}`, { method: 'DELETE' });
    return;
  }
  const all = lsCareers();
  delete all[arquivo];
  lsStoreCareers(all);
}

// Reset do save beta (painel de ferramentas de teste): apaga
// SOMENTE as chaves localStorage com prefixo beta-test — perfil,
// carreiras, listas competitivas, batalha salva e a marca de
// reload do SW do beta. As chaves do jogo oficial
// (pokemon-tcg-...) e qualquer outra chave da origem ficam
// intactas, e nenhuma rota /api/ do shell é chamada (o beta
// nunca é desktop). Quem chama recarrega a página depois, p/ o
// estado em memória nascer do zero junto.
export function resetarSaveBeta() {
  const chaves = [];
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (chave) chaves.push(chave);
  }
  const removidas = chavesBetaParaResetar(chaves);
  for (const chave of removidas) localStorage.removeItem(chave);
  return removidas;
}

export function exportJsonFile(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function importJsonFile(file) {
  return file.text().then((text) => JSON.parse(text));
}

// Listas competitivas baixadas pelo jogo (v0.12): no executável,
// save/decks-competitivos.json (sobrevive entre versões copiando
// save/); no navegador, armazenamento local daquela pessoa.
const LS_COMPETITIVOS = 'beta-test-pokemon-tcg-decks-competitivos-v1';
export async function loadCompetitiveLists(platform) {
  if (platform === 'desktop') {
    return apiJson(`/api/competitivos?${q()}`).catch(() => null);
  }
  try {
    const raw = localStorage.getItem(LS_COMPETITIVOS);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export async function storeCompetitiveLists(platform, dados) {
  if (platform === 'desktop') {
    await apiJson(`/api/competitivos?${q()}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });
    return;
  }
  localStorage.setItem(LS_COMPETITIVOS, JSON.stringify(dados));
}

// Busca na API pública do Limitless (sem login).
// caminho: "/api/tournaments?game=PTCG&format=STANDARD&limit=50"
//
// v0.12.4 (bug real no Windows dele: sempre "sem internet" com a
// internet funcionando): a API responde Access-Control-Allow-Origin
// *, então a chamada DIRETA do navegador funciona e virou o caminho
// principal — ela não depende do shell local (que pode ser um
// Jogo.exe antigo em execução, sem as rotas novas, ou ter a saída
// bloqueada por antivírus/firewall por ser executável não
// assinado). Se a direta falhar no desktop e o shell for novo, o
// proxy restrito do shell (/api/tournaments*) é a reserva. Erro
// sai classificado (tipoAtualizacao: rede/fonte/resposta/
// shell-antigo + detalhe) p/ a tela dizer a causa de verdade.
function erroLimitless(tipo, detalhe = '') {
  const erro = new Error(`Limitless: ${tipo}` +
    (detalhe ? ` (${detalhe})` : ''));
  erro.tipoAtualizacao = tipo;
  erro.detalheAtualizacao = String(detalhe || '');
  return erro;
}

async function fetchLimitlessDireto(caminho) {
  let r;
  try {
    const signal = typeof AbortSignal !== 'undefined' &&
      AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined;
    r = await fetch(`https://play.limitlesstcg.com${caminho}`,
      { cache: 'no-store', signal });
  } catch (e) {
    throw erroLimitless('rede',
      e?.name === 'TimeoutError' || e?.name === 'AbortError'
        ? 'timeout' : (e?.message || 'fetch'));
  }
  if (!r.ok) throw erroLimitless('fonte', `HTTP ${r.status}`);
  try {
    return await r.json();
  } catch {
    throw erroLimitless('resposta', 'JSON inválido');
  }
}

export async function fetchLimitless(platform, caminho) {
  try {
    return await fetchLimitlessDireto(caminho);
  } catch (erroDireto) {
    if (platform !== 'desktop') throw erroDireto;
    if (!shellTemRotasCompetitivas()) {
      // Direta falhou E o shell é antigo: a causa provável é o
      // Jogo.exe velho em execução. Dizer isso, não "sem internet".
      if (erroDireto.tipoAtualizacao === 'fonte' ||
          erroDireto.tipoAtualizacao === 'resposta') throw erroDireto;
      throw erroLimitless('shell-antigo',
        erroDireto.detalheAtualizacao || erroDireto.message);
    }
    try {
      return await apiJson(
        `/api/limitless?caminho=${encodeURIComponent(caminho)}&${q()}`,
        { timeoutMs: 30000 });
    } catch (e) {
      if (e?.statusHttp === 404) {
        throw erroLimitless('shell-antigo', 'HTTP 404');
      }
      // Shell respondeu com etapa/código do WinHTTP ou status da
      // fonte: preservar o detalhe p/ diagnóstico.
      throw erroLimitless(
        erroDireto.tipoAtualizacao || 'rede',
        [erroDireto.detalheAtualizacao, e?.detalheLocal || e?.message]
          .filter(Boolean).join(' | '));
    }
  }
}

// Configuração da janela do executável (v0.16.3): save/janela.json
// ao lado do Jogo.exe, lido pelo shell na abertura p/ abrir a
// janela de aplicativo no tamanho/tela cheia escolhidos. Só no
// desktop; na web/PWA não existe janela p/ configurar.
export async function loadWindowConfig(platform) {
  if (platform !== 'desktop') return null;
  return apiJson(`/api/janela?${q()}`).catch(() => null);
}
export async function storeWindowConfig(platform, janela,
  aplicarAgora = false) {
  if (platform !== 'desktop') return;
  // aplicar=1: o shell aplica tamanho/maximizada/tela cheia na
  // janela própria na hora (mudança feita nas Configurações).
  await apiJson(`/api/janela?${aplicarAgora ? 'aplicar=1&' : ''}${q()}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(janela),
  });
}

// Batalha em andamento (retomar batalha interrompida): envelope
// separado do save da carreira, um por arquivo de carreira —
// salvar a cada ação não reescreve a carreira nem rotaciona o
// backup dela, e exportar carreira não carrega batalha junto.
// Desktop: save/batalha/<arquivo-da-carreira>.json (rota nova do
// shell, gravação atômica SEM backup: snapshot descartável).
// Web/PWA: chave própria por carreira, fora da chave que guarda
// todas as carreiras. Falha aqui nunca trava a partida: quem
// chama trata e, no máximo, a retomada não é oferecida depois.
const LS_BATALHA = 'beta-test-pokemon-tcg-batalha-v1:';
export async function loadSavedBattle(platform, arquivo) {
  if (!arquivo) return null;
  if (platform === 'desktop') {
    if (shellInfo && !shellTemRotaBatalha()) return null;
    return apiJson(
      `/api/batalha?arquivo=${encodeURIComponent(arquivo)}&${q()}`)
      .catch(() => null);
  }
  try {
    const raw = localStorage.getItem(LS_BATALHA + arquivo);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export async function storeSavedBattle(platform, arquivo, envelope,
  { keepalive = false } = {}) {
  if (!arquivo || !envelope) return false;
  if (platform === 'desktop') {
    if (shellInfo && !shellTemRotaBatalha()) return false;
    await apiJson(
      `/api/batalha?arquivo=${encodeURIComponent(arquivo)}&${q()}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envelope), keepalive,
      });
    return true;
  }
  localStorage.setItem(LS_BATALHA + arquivo, JSON.stringify(envelope));
  return true;
}
export async function deleteSavedBattle(platform, arquivo) {
  if (!arquivo) return false;
  if (platform === 'desktop') {
    if (shellInfo && !shellTemRotaBatalha()) return false;
    await apiJson(
      `/api/batalha?arquivo=${encodeURIComponent(arquivo)}&${q()}`,
      { method: 'DELETE' });
    return true;
  }
  localStorage.removeItem(LS_BATALHA + arquivo);
  return true;
}

// Atualização do jogo (só executável, rota 'atualizacao' do
// shell): quem fala com a fonte, baixa e aplica é o shell — a
// página só acompanha o estado e manda verificar/aplicar.
// Contrato da rota (shell/Jogo.cpp):
//   GET  /api/atualizacao?t=...  -> estado, sem ir à rede:
//     { suportado, modo: 'manual'|'avisar'|'automatico',
//       estado: 'desconhecido'|'verificando'|'atualizado'|
//               'disponivel'|'manual'|'erro'|'atualizando',
//       versaoAtual, versaoDisponivel, arquivosAlterados,
//       bytesDownload, erro, verificadoEm }
//     (modo é o nome do shell p/ o valor do perfil:
//      nunca->manual, perguntar->avisar,
//      automatica->automatico)
//   POST /api/atualizacao/check?t=...  -> dispara a
//     verificação em segundo plano e responde o estado já
//     como 'verificando'; a página consulta o GET até o
//     estado sair de 'verificando'/'desconhecido'.
//   POST /api/atualizacao/start?t=...  -> { ok: true,
//     estado: 'atualizando' } e o update.exe baixa/aplica só
//     o que mudou — dados de jogo/ e o Jogo.exe novo (hash
//     conferido, save/ intocado) — e reabre o jogo; erro
//     HTTP = não começou (ex.: estado 'manual', atualizador
//     novo só pela etapa manual do zip). O update.exe nunca
//     baixa nem troca a si mesmo.
// Ao abrir quem verifica é o shell, uma vez, pelo modo do
// perfil — a página só acompanha pelo GET (aguardar abaixo),
// sem disparar um segundo check. Check novo só pelo botão
// manual das Configurações, em qualquer modo.
// Fora do desktop ou sem a rota: estado/verificar devolvem
// null e aplicar lança — nada de fingir sucesso.
function atualizacaoDisponivelNaPlataforma(platform) {
  return platform === 'desktop' && shellTemRotaAtualizacao();
}
export async function estadoAtualizacao(platform) {
  if (!atualizacaoDisponivelNaPlataforma(platform)) return null;
  return apiJson(`/api/atualizacao?${q()}`);
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
// Consulta o GET até estado final (atualizado/disponivel/
// erro/atualizando). 'desconhecido' no boot é a verificação
// do shell ainda não ter começado (ele espera um respiro ao
// abrir) — continua esperando até o prazo, sem check novo.
async function aguardarEstadoFinal(platform, inicial, prazoMs,
  desconhecidoMs = null) {
  let estado = inicial;
  const limite = Date.now() + prazoMs;
  const limiteDesconhecido = desconhecidoMs === null
    ? null : Date.now() + desconhecidoMs;
  while (!estadoAtualizacaoFinal(estado?.estado)) {
    // Boot: 'desconhecido' por muito tempo = o shell não vai
    // verificar nesta abertura (ex.: abriu em 'nunca' e o modo
    // mudou depois); devolve como está, sem prender a tela.
    if (estado?.estado === 'desconhecido' &&
        limiteDesconhecido !== null &&
        Date.now() >= limiteDesconhecido) return estado;
    if (Date.now() >= limite) {
      throw new Error('verificação de atualização demorou demais');
    }
    await esperar(500);
    estado = await estadoAtualizacao(platform);
    if (!estado) throw new Error('atualização indisponível');
  }
  return estado;
}
// Acompanha a verificação que o shell já disparou ao abrir
// (boot, uma vez): só GET, nunca POST check.
export async function aguardarAtualizacaoAoAbrir(platform) {
  if (!atualizacaoDisponivelNaPlataforma(platform)) return null;
  const inicial = await estadoAtualizacao(platform);
  if (!inicial) return null;
  return aguardarEstadoFinal(platform, inicial, 120000, 15000);
}
// Botão manual: POST check (funciona em qualquer modo,
// inclusive 'nunca'/manual) e espera o resultado pelo GET.
export async function verificarAtualizacao(platform) {
  if (!atualizacaoDisponivelNaPlataforma(platform)) return null;
  const inicial = await apiJson(`/api/atualizacao/check?${q()}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!inicial) throw new Error('atualização indisponível');
  return aguardarEstadoFinal(platform, inicial, 120000);
}
export async function aplicarAtualizacao(platform) {
  if (!atualizacaoDisponivelNaPlataforma(platform)) {
    throw new Error('atualização indisponível nesta plataforma');
  }
  // Responde na hora; o shell aplica em segundo plano e
  // reinicia o jogo no fim. Timeout curto basta p/ começar.
  return apiJson(`/api/atualizacao/start?${q()}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: '{}', timeoutMs: 30000,
  });
}
