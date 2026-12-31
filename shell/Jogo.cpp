// Jogo.exe — shell portátil (v0.16.3).
// Serve o jogo (pasta jogo/ ao lado do .exe) em http://127.0.0.1:<porta livre>,
// abre o jogo em JANELA PRÓPRIA WebView2 (runtime Evergreen do Windows,
// sem embutir Chromium; tamanho/tela cheia/maximizada de save/janela.json)
// e grava os saves na pasta save/ ao lado do .exe: perfil.json (global) e
// carreira/<arquivo>.json (uma carreira por arquivo), com gravação segura
// (temporário + substituição) e backups discretos por arquivo em
// save/backups/ (proteção contra corrupção, 1 arquivo por tipo).
// Batalha em andamento (retomar batalha interrompida):
// batalha/<arquivo-da-carreira>.json, gravação atômica SEM backup
// (snapshot descartável gravado a cada ação, não é save).
// Sem runtime WebView2 na máquina, cai p/ o caminho anterior: janela de
// aplicativo do Edge/Chrome se houver save/janela.json, senão o navegador
// padrão, com a janela do executável visível avisando — fechar ela
// encerra tudo (sem bandeja). O núcleo web é o
// mesmo hospedado; a API local e o save/ não mudam.
//
// Atualização: o Jogo.exe só VERIFICA e chama o update.exe
// separado (shell/Update.cpp, básico e isolado ao lado do
// jogo); quem baixa e aplica é só ele, e
// no fim ele reabre o jogo. Única troca que o Jogo faz ao
// abrir é a do próprio atualizador: move
// .atualizacao/espera/update.exe p/ a raiz removendo o
// antigo e limpa a espera (o update nunca troca a si mesmo
// rodando). Bootstrap da v0.17.3: o update da v0.17.2
// rejeita "update.exe" no manifesto, então esta versão traz
// uma cópia do update.exe novo EMBUTIDA como recurso
// (shell/Jogo.rc, recurso 201, arquivo shell/update-novo.exe
// = o update.exe compilado antes do Jogo); ao abrir, se a
// espera estiver vazia e o update.exe da raiz for mais
// antigo que o embutido, o Jogo grava o recurso na espera e
// faz a mesma troca. Idempotente: update da raiz igual ou
// mais novo que o embutido não é tocado (sem rebaixar nem
// trocar a cada abertura), sem update.exe na raiz nada é
// recriado (a trava de desligar o sistema continua valendo)
// e qualquer falha mantém o antigo e não impede jogar — a
// próxima abertura tenta de novo. Rotas /api/atualizacao (estado),
// /api/atualizacao/check (verifica no GitHub: baixa o
// manifesto e compara hashes) e /api/atualizacao/start
// (chama o update.exe e fecha o jogo). O Jogo.exe nunca
// baixa nem aplica arquivo do jogo; quem troca os dados e
// o próprio Jogo.exe (baixando o novo p/ a pasta de espera,
// conferindo tamanho + SHA-256 e trocando com o jogo
// fechado) é o update.exe, que nunca troca a si mesmo
// rodando (o novo fica na espera e o Jogo move ao abrir). Se
// a versão nova exige um atualizador mais novo
// ("shellVersao" do manifesto maior que a compilada), o
// estado vira "manual" e o jogo pede a etapa
// segura — baixar o zip da release no GitHub e extrair por
// cima, mantendo save/. Uso direto da atualização é clicar
// no update.exe. Ao abrir, verifica uma vez em segundo
// plano, respeitando save/perfil.json ->
// configuracoes.atualizacao. O perfil grava os nomes da
// interface (save.js, formato preservado) e o shell traduz:
// "nunca"->manual (nunca sozinho), "perguntar"->avisar
// (padrão: verifica e o jogo mostra que há versão nova),
// "automatica"->automatico (verifica e, achando versão nova
// logo na abertura, chama o update.exe e fecha sozinho, sem
// perguntar). Sem update.exe ao lado do Jogo.exe, o sistema
// nem existe: a rota 'atualizacao' não é anunciada no ping
// (bloco/botão/modal não aparecem), nenhuma verificação roda
// e as rotas /api/atualizacao* respondem 404. Os nomes do shell (manual/avisar/automatico)
// também são aceitos. O botão manual do jogo verifica em
// qualquer modo; achando versão nova, no modo automatico
// chama o update.exe sem perguntar, nos outros o jogo
// pergunta antes. O save/ nunca faz parte da atualização.
// Recompilar (cross-compile mingw, sem packer; o .rc vira
// objeto com windres antes, porque o clang do llvm-mingw
// não compila .rc direto). ORDEM IMPORTA: compilar o
// update.exe PRIMEIRO (comandos em shell/Update.cpp), copiar
// p/ shell/update-novo.exe e só então compilar o Jogo.exe —
// é essa cópia que vai embutida como recurso 201 p/ o
// bootstrap da troca do atualizador:
//   cp update.exe shell/update-novo.exe
//   x86_64-w64-mingw32-windres shell/Jogo.rc -O coff \
//     -o /tmp/Jogo-rc.o
//   x86_64-w64-mingw32-g++ -std=c++17 -O2 -municode \
//     -Wl,--subsystem,windows -static -s -o Jogo.exe \
//     shell/Jogo.cpp /tmp/Jogo-rc.o \
//     -lws2_32 -lshell32 -luser32 -lgdi32 -ladvapi32 \
//     -lwinhttp -lole32 -lbcrypt -luuid -lversion
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <wincrypt.h>
#include <shlobj.h>
#include <winhttp.h>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <ctime>
#include "webview2_min.h"
#include "atualizacao_comum.h"

#pragma comment(lib, "ws2_32.lib")
#pragma comment(lib, "winhttp.lib")

static std::wstring g_exeDir;
static std::string g_token;
static HWND g_hwnd = nullptr;
static const UINT WM_APLICAR_JANELA = WM_APP + 2;

static std::wstring utf8ToWide(const std::string& s) {
    if (s.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), nullptr, 0);
    std::wstring w(n, 0);
    MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), &w[0], n);
    return w;
}

// Leitura/escrita via Win32 (CreateFileW): std::fstream com caminho
// std::wstring é extensão do MSVC e não compila no cross-compile Zig.
static bool readFile(const std::wstring& path, std::string& out) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ,
                           nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    out.clear();
    char buf[16384];
    DWORD lidos = 0;
    bool ok = true;
    while (ReadFile(h, buf, sizeof(buf), &lidos, nullptr)) {
        if (lidos == 0) break;
        out.append(buf, lidos);
    }
    if (GetLastError() != ERROR_SUCCESS && GetLastError() != ERROR_HANDLE_EOF) ok = false;
    CloseHandle(h);
    return ok;
}

static bool writeFileAtomic(const std::wstring& path, const std::string& data) {
    std::wstring tmp = path + L".tmp";
    HANDLE h = CreateFileW(tmp.c_str(), GENERIC_WRITE, 0, nullptr,
                           CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    size_t escrito = 0;
    bool ok = true;
    while (escrito < data.size()) {
        DWORD n = 0;
        DWORD pedaco = (DWORD)std::min<size_t>(data.size() - escrito, 1 << 20);
        if (!WriteFile(h, data.data() + escrito, pedaco, &n, nullptr) || n == 0) {
            ok = false;
            break;
        }
        escrito += n;
    }
    if (ok) ok = FlushFileBuffers(h) != 0;
    CloseHandle(h);
    if (!ok) { DeleteFileW(tmp.c_str()); return false; }
    return MoveFileExW(tmp.c_str(), path.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0;
}

// Backups discretos por arquivo: save/backups/<nome>/backup-1.json,
// UM arquivo por tipo (pedido do Guinsilva). Serve só para
// recuperar se uma gravação for interrompida/corrompida. Na gravação,
// qualquer backup-N.json com N >= 2 é removido p/ manter o limite.
static void pruneBackupDir(const std::wstring& backupDir) {
    WIN32_FIND_DATAW fd;
    HANDLE busca = FindFirstFileW(
        (backupDir + L"\\backup-*.json").c_str(), &fd);
    if (busca == INVALID_HANDLE_VALUE) return;
    do {
        if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) continue;
        std::wstring nome = fd.cFileName;
        // backup-<numero>.json: só apaga numero >= 2.
        if (nome.rfind(L"backup-", 0) != 0) continue;
        size_t fim = nome.find(L".json");
        if (fim == std::wstring::npos || fim + 5 != nome.size()) continue;
        std::wstring numero = nome.substr(7, fim - 7);
        if (numero.empty()) continue;
        bool digitos = true;
        for (wchar_t c : numero) if (c < L'0' || c > L'9') digitos = false;
        if (!digitos) continue;
        // So backup-1.json fica: numero >= 2, zero a esquerda
        // (backup-01) e numero gigante (stoi lancaria e derrubava
        // o shell) saem sem converter p/ inteiro.
        if (nome != L"backup-1.json")
            DeleteFileW((backupDir + L"\\" + nome).c_str());
    } while (FindNextFileW(busca, &fd));
    FindClose(busca);
}

static void rotateBackups(const std::wstring& savePath, const std::wstring& backupDir) {
    CreateDirectoryW((g_exeDir + L"\\save").c_str(), nullptr);
    CreateDirectoryW((g_exeDir + L"\\save\\backups").c_str(), nullptr);
    CreateDirectoryW(backupDir.c_str(), nullptr);
    pruneBackupDir(backupDir);
    std::string current;
    if (!readFile(savePath, current) || current.empty()) return;
    writeFileAtomic(backupDir + L"\\backup-1.json", current);
}

static std::string urlDecode(const std::string& s);
static bool safeCareerFilename(const std::string& name) {
    if (name.size() < 6 || name.size() > 64) return false;
    if (name.compare(name.size() - 5, 5, ".json") != 0) return false;
    for (size_t i = 0; i + 5 < name.size(); ++i) {
        char c = name[i];
        bool ok = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-';
        if (!ok) return false;
    }
    return name[0] != '-';
}

static std::string queryParam(const std::string& query, const std::string& key) {
    std::string needle = key + "=";
    size_t pos = 0;
    while (pos < query.size()) {
        size_t amp = query.find('&', pos);
        std::string part = query.substr(pos, amp == std::string::npos ? std::string::npos : amp - pos);
        if (part.compare(0, needle.size(), needle) == 0) return urlDecode(part.substr(needle.size()));
        if (amp == std::string::npos) break;
        pos = amp + 1;
    }
    return "";
}

static std::string mimeFor(const std::string& path) {
    auto ends = [&](const char* suf) {
        size_t n = strlen(suf);
        return path.size() >= n && path.compare(path.size() - n, n, suf) == 0;
    };
    if (ends(".html")) return "text/html; charset=utf-8";
    if (ends(".css")) return "text/css; charset=utf-8";
    if (ends(".js")) return "text/javascript; charset=utf-8";
    if (ends(".json")) return "application/json; charset=utf-8";
    if (ends(".png")) return "image/png";
    if (ends(".jpg") || ends(".jpeg")) return "image/jpeg";
    if (ends(".webp")) return "image/webp";
    if (ends(".svg")) return "image/svg+xml";
    if (ends(".ico")) return "image/x-icon";
    if (ends(".ttf")) return "font/ttf";
    return "application/octet-stream";
}

static std::string urlDecode(const std::string& s) {
    std::string out;
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '%' && i + 2 < s.size()) {
            out += (char)strtol(s.substr(i + 1, 2).c_str(), nullptr, 16);
            i += 2;
        } else if (s[i] == '+') out += ' ';
        else out += s[i];
    }
    return out;
}

static void sendResponse(SOCKET s, int code, const std::string& type, const std::string& body) {
    std::ostringstream h;
    h << "HTTP/1.1 " << code << (code == 200 ? " OK" : code == 404 ? " Not Found" : " Error") << "\r\n"
      << "Content-Type: " << type << "\r\n"
      << "Content-Length: " << body.size() << "\r\n"
      << "Cache-Control: no-store\r\nConnection: close\r\n\r\n";
    std::string head = h.str();
    auto enviarTudo = [&](const std::string& dados) {
        size_t enviado = 0;
        while (enviado < dados.size()) {
            int n = send(s, dados.data() + enviado,
                         (int)(dados.size() - enviado), 0);
            if (n <= 0) break;
            enviado += (size_t)n;
        }
    };
    enviarTudo(head);
    if (!body.empty()) enviarTudo(body);
}

static bool tokenOk(const std::string& query) {
    return query.find("t=" + g_token) != std::string::npos;
}


// Proxy restrito p/ a API pública do Limitless (v0.12): reserva
// quando a chamada direta do navegador falha (a API libera CORS,
// então a direta é o caminho principal desde a v0.12.4). Só em
// play.limitlesstcg.com/api/tournaments* (nada além disso), sem
// login/conta. Falha volta com etapa + código WinHTTP/status p/ o
// jogo mostrar a causa em vez de um genérico "sem internet".
struct ResultadoLimitless {
    bool ok = false;
    std::string dados;
    std::string etapa;      // validacao/sessao/conexao/requisicao/envio/resposta/leitura
    DWORD codigo = 0;       // GetLastError da etapa
    DWORD statusHttp = 0;   // status da fonte, quando houve resposta
};
static ResultadoLimitless buscarLimitless(const std::string& caminho) {
    ResultadoLimitless r;
    if (caminho.rfind("/api/tournaments", 0) != 0) {
        r.etapa = "validacao";
        return r;
    }
    for (char c : caminho) {
        bool ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
            (c >= '0' && c <= '9') || std::string("/?&=._-%").find(c) != std::string::npos;
        if (!ok) { r.etapa = "validacao"; return r; }
    }
    HINTERNET sessao = WinHttpOpen(L"PokemonTCG-JogoPessoal/0.12.4",
        WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME,
        WINHTTP_NO_PROXY_BYPASS, 0);
    if (!sessao) {
        // Windows antigo sem AUTOMATIC_PROXY: tenta o padrão.
        sessao = WinHttpOpen(L"PokemonTCG-JogoPessoal/0.12.4",
            WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME,
            WINHTTP_NO_PROXY_BYPASS, 0);
    }
    if (!sessao) { r.etapa = "sessao"; r.codigo = GetLastError(); return r; }
    WinHttpSetTimeouts(sessao, 10000, 10000, 15000, 20000);
    // Descompressão automática se a fonte mandar gzip/deflate.
    DWORD decomp = WINHTTP_DECOMPRESSION_FLAG_GZIP |
                   WINHTTP_DECOMPRESSION_FLAG_DEFLATE;
    WinHttpSetOption(sessao, WINHTTP_OPTION_DECOMPRESSION,
                     &decomp, sizeof(decomp));
    HINTERNET conexao = WinHttpConnect(sessao, L"play.limitlesstcg.com",
        INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (!conexao) {
        r.etapa = "conexao"; r.codigo = GetLastError();
        WinHttpCloseHandle(sessao);
        return r;
    }
    std::wstring wcaminho = utf8ToWide(caminho);
    static const wchar_t* aceita[] = { L"application/json", nullptr };
    HINTERNET req = WinHttpOpenRequest(conexao, L"GET", wcaminho.c_str(),
        nullptr, WINHTTP_NO_REFERER, aceita, WINHTTP_FLAG_SECURE);
    if (!req) {
        r.etapa = "requisicao"; r.codigo = GetLastError();
    } else {
        const wchar_t* cabecalhos =
            L"Accept: application/json\r\n"
            L"Accept-Encoding: identity\r\n";
        if (!WinHttpSendRequest(req, cabecalhos, (DWORD)-1L,
                WINHTTP_NO_REQUEST_DATA, 0, 0, 0)) {
            r.etapa = "envio"; r.codigo = GetLastError();
        } else if (!WinHttpReceiveResponse(req, nullptr)) {
            r.etapa = "resposta"; r.codigo = GetLastError();
        } else {
            DWORD tam = sizeof(r.statusHttp);
            WinHttpQueryHeaders(req,
                WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
                WINHTTP_HEADER_NAME_BY_INDEX, &r.statusHttp, &tam,
                WINHTTP_NO_HEADER_INDEX);
            if (r.statusHttp != 200) {
                r.etapa = "fonte";
            } else {
                DWORD lidos = 0;
                char buf[16384];
                r.ok = true;
                for (;;) {
                    if (!WinHttpReadData(req, buf, sizeof(buf), &lidos)) {
                        r.ok = false;
                        r.etapa = "leitura"; r.codigo = GetLastError();
                        break;
                    }
                    if (lidos == 0) break;
                    r.dados.append(buf, lidos);
                    if (r.dados.size() > 32 * 1024 * 1024) {
                        r.ok = false; r.etapa = "leitura";
                        break;
                    }
                }
                if (r.ok && r.dados.empty()) {
                    r.ok = false; r.etapa = "leitura";
                }
            }
        }
        WinHttpCloseHandle(req);
    }
    WinHttpCloseHandle(conexao);
    WinHttpCloseHandle(sessao);
    return r;
}

// ---------- Atualização (verificação; quem aplica
// é o update.exe separado) ----------
// Estado compartilhado entre a verificação em segundo plano
// (uma vez, ao abrir), a rota de verificação manual e a rota
// de estado que o jogo consulta p/ avisar/mostrar o botão.
struct EstadoAtualizacao {
    std::string estado = "desconhecido";  // verificando/atualizado/
                                          // disponivel/manual/erro/
                                          // atualizando
    std::string versaoDisponivel;
    long long arquivosAlterados = 0;
    long long bytesDownload = 0;
    std::string erro;
    long long verificadoEm = 0;  // unix, 0 = nunca nesta abertura
};
static EstadoAtualizacao g_atualizacao;
static SRWLOCK g_atualizacaoLock = SRWLOCK_INIT;
static volatile LONG g_verificandoAtualizacao = 0;
static volatile LONG g_atualizacaoIniciada = 0;
static ULONGLONG g_inicioProcesso = GetTickCount64();

static EstadoAtualizacao lerEstadoAtualizacao() {
    AcquireSRWLockShared(&g_atualizacaoLock);
    EstadoAtualizacao copia = g_atualizacao;
    ReleaseSRWLockShared(&g_atualizacaoLock);
    return copia;
}
static void gravarEstadoAtualizacao(const EstadoAtualizacao& novo) {
    AcquireSRWLockExclusive(&g_atualizacaoLock);
    g_atualizacao = novo;
    ReleaseSRWLockExclusive(&g_atualizacaoLock);
}

// Trava do sistema inteiro: só existe atualização se o
// update.exe estiver ao lado do Jogo.exe (arquivo, não
// pasta). Sem ele, ping não anuncia a rota (Configurações
// sem bloco/botão/modal), boot não verifica e as rotas
// /api/atualizacao* são 404 — como se o sistema não existisse.
static bool atualizacaoDesbloqueada() {
    std::wstring exe = g_exeDir + L"\\" +
        atualizacao::kNomeUpdateExe;
    DWORD attrs = GetFileAttributesW(exe.c_str());
    return attrs != INVALID_FILE_ATTRIBUTES &&
        !(attrs & FILE_ATTRIBUTE_DIRECTORY);
}

// ---------- Troca do update.exe ao abrir (espera + bootstrap) ----------
// Caminho permanente: o update.exe baixa o update novo p/
// .atualizacao/espera/update.exe (hash conferido), troca o
// Jogo.exe, deixa o update novo na espera e abre o jogo;
// aqui, ao abrir, o Jogo move a espera p/ a raiz removendo
// o antigo e limpa a pasta de espera. Bootstrap da v0.17.3:
// o update da v0.17.2 rejeita "update.exe" no manifesto,
// então o update novo também vai embutido como recurso 201
// neste executável; se a espera estiver vazia e o
// update.exe da raiz for mais antigo que o embutido, grava
// o recurso na espera e faz a mesma troca. Se a espera já
// existe, só move (não regrava o recurso por cima).
// Idempotente e sem loop: raiz igual/mais nova que o
// embutido não é tocada (nunca rebaixa um update futuro),
// espera igual/mais velha que a raiz é só limpa, sem
// update.exe na raiz nada é recriado (trava de desligar o
// sistema) e falha mantém o antigo sem impedir jogar —
// tenta de novo na próxima abertura. save/ não é tocado.
static const char* kVersaoUpdateEmbutido = "0.17.3";
static volatile LONG g_trocaUpdatePendente = 0;

static bool arquivoRegular(const std::wstring& caminho) {
    DWORD attrs = GetFileAttributesW(caminho.c_str());
    return attrs != INVALID_FILE_ATTRIBUTES &&
        !(attrs & FILE_ATTRIBUTE_DIRECTORY);
}

// Versão de arquivo (FileVersion dos metadados) de um .exe,
// "x.y.z"; vazia se não der p/ ler.
static std::string versaoDoExe(const std::wstring& caminho) {
    DWORD ignorado = 0;
    DWORD tamanho = GetFileVersionInfoSizeW(caminho.c_str(),
                                            &ignorado);
    if (!tamanho) return "";
    std::vector<char> dados(tamanho);
    if (!GetFileVersionInfoW(caminho.c_str(), 0, tamanho,
                             dados.data()))
        return "";
    VS_FIXEDFILEINFO* info = nullptr;
    UINT len = 0;
    if (!VerQueryValueW(dados.data(), L"\\",
                        (LPVOID*)&info, &len) ||
        !info || len < sizeof(VS_FIXEDFILEINFO) ||
        info->dwSignature != 0xFEEF04BD)
        return "";
    return std::to_string(HIWORD(info->dwFileVersionMS)) + "." +
        std::to_string(LOWORD(info->dwFileVersionMS)) + "." +
        std::to_string(HIWORD(info->dwFileVersionLS));
}

// Espera só vale se parecer um executável de verdade (MZ e
// tamanho plausível); o hash já foi conferido por quem
// baixou (update) ou é o recurso embutido (bootstrap).
static bool esperaUpdateValida(const std::wstring& espera) {
    HANDLE h = CreateFileW(espera.c_str(), GENERIC_READ,
                           FILE_SHARE_READ, nullptr,
                           OPEN_EXISTING,
                           FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    LARGE_INTEGER tamanho{};
    char cabeca[2] = {0, 0};
    DWORD lidos = 0;
    bool ok = GetFileSizeEx(h, &tamanho) &&
        tamanho.QuadPart >= 1024 &&
        ReadFile(h, cabeca, 2, &lidos, nullptr) && lidos == 2 &&
        cabeca[0] == 'M' && cabeca[1] == 'Z';
    CloseHandle(h);
    return ok;
}

// Grava o update.exe embutido (recurso 201) na espera.
static bool gravarUpdateEmbutidoNaEspera(
        const std::wstring& espera) {
    HRSRC recurso = FindResourceW(nullptr,
                                  MAKEINTRESOURCEW(201),
                                  RT_RCDATA);
    if (!recurso) return false;
    HGLOBAL bloco = LoadResource(nullptr, recurso);
    DWORD tamanho = SizeofResource(nullptr, recurso);
    const char* dados = bloco
        ? (const char*)LockResource(bloco) : nullptr;
    if (!dados || tamanho < 1024 || dados[0] != 'M' ||
        dados[1] != 'Z')
        return false;
    atualizacao::criarPastasPai(espera);
    return writeFileAtomic(espera,
                           std::string(dados, tamanho));
}

// Uma tentativa de troca. true = resolvido (trocou, limpou
// ou nada a fazer); false = tentar de novo daqui a pouco
// (o update antigo ainda está rodando/travado — ele abre o
// jogo e fecha em seguida, então a trava é breve).
static bool tentarTrocarUpdate() {
    std::wstring espera = g_exeDir +
        L"\\.atualizacao\\espera\\update.exe";
    std::wstring raiz = g_exeDir + L"\\" +
        atualizacao::kNomeUpdateExe;
    for (int passada = 0; passada < 2; ++passada) {
        if (arquivoRegular(espera)) {
            std::string versaoEspera = esperaUpdateValida(espera)
                ? versaoDoExe(espera) : "";
            if (versaoEspera.empty()) {
                // Espera inválida/corrompida: limpa e cai p/ o
                // bootstrap abaixo (se a raiz for antiga).
                DeleteFileW(espera.c_str());
            } else {
                std::string versaoRaiz = arquivoRegular(raiz)
                    ? versaoDoExe(raiz) : "";
                if (!versaoRaiz.empty() &&
                    atualizacao::compararVersoes(
                        versaoEspera, versaoRaiz) <= 0) {
                    // Já é esse (ou um mais novo) na raiz: só
                    // limpa a espera, nunca rebaixa.
                    DeleteFileW(espera.c_str());
                    RemoveDirectoryW((g_exeDir +
                        L"\\.atualizacao\\espera").c_str());
                    return true;
                }
                if (MoveFileExW(espera.c_str(), raiz.c_str(),
                                MOVEFILE_REPLACE_EXISTING |
                                MOVEFILE_WRITE_THROUGH)) {
                    RemoveDirectoryW((g_exeDir +
                        L"\\.atualizacao\\espera").c_str());
                    return true;
                }
                return false;  // antigo rodando: mantém os dois
            }
        }
        // Espera vazia: bootstrap só se houver update antigo
        // na raiz (sem update.exe, o sistema está desligado
        // de propósito e nada é recriado).
        if (!atualizacaoDesbloqueada()) return true;
        std::string versaoRaiz = versaoDoExe(raiz);
        if (!versaoRaiz.empty() &&
            atualizacao::compararVersoes(
                versaoRaiz, kVersaoUpdateEmbutido) >= 0)
            return true;  // igual/mais novo: nada a fazer
        if (passada == 1) return true;  // já gravou uma vez
        if (!gravarUpdateEmbutidoNaEspera(espera))
            return true;  // falha não impede jogar
        // Volta p/ mover o que acabou de gravar na espera.
    }
    return true;
}

static DWORD WINAPI threadTrocaUpdate(LPVOID) {
    // O update antigo pode ainda estar fechando (ele abre o
    // jogo no fim da atualização): tenta por até ~60 s em
    // segundo plano, sem travar a abertura do jogo.
    for (int i = 0; i < 120 && !tentarTrocarUpdate(); ++i)
        Sleep(500);
    InterlockedExchange(&g_trocaUpdatePendente, 0);
    return 0;
}

static void iniciarTrocaUpdateAoAbrir() {
    if (tentarTrocarUpdate()) return;
    InterlockedExchange(&g_trocaUpdatePendente, 1);
    HANDLE t = CreateThread(nullptr, 0, threadTrocaUpdate,
                            nullptr, 0, nullptr);
    if (t) CloseHandle(t);
    else InterlockedExchange(&g_trocaUpdatePendente, 0);
}

// Modo em save/perfil.json -> configuracoes.atualizacao, nos
// nomes do shell: "manual" | "avisar" (padrão) | "automatico".
// O perfil grava os nomes da interface (save.js): "nunca" =
// manual, "perguntar" = avisar, "automatica" = automatico —
// traduz aqui p/ o formato gravado não mudar. Perfil ausente,
// ilegível ou sem o campo = "avisar" (verifica ao abrir e o
// jogo avisa; atualizar continua sendo clique do jogador).
static std::string lerModoAtualizacao() {
    std::string perfil;
    if (!readFile(g_exeDir + L"\\save\\perfil.json", perfil))
        return "avisar";
    size_t pos = 0;
    while (true) {
        std::string valor;
        size_t fim = 0;
        if (!atualizacao::jsonString(perfil, "atualizacao", pos,
                                     valor, &fim))
            return "avisar";
        if (valor == "manual" || valor == "nunca")
            return "manual";
        if (valor == "avisar" || valor == "perguntar")
            return "avisar";
        if (valor == "automatico" || valor == "automatica")
            return "automatico";
        pos = fim;  // outra ocorrência qualquer: continua procurando
    }
}

static std::string jsonEscapar(const std::string& s) {
    std::string out;
    for (char c : s) {
        if (c == '"' || c == '\\') { out += '\\'; out += c; }
        else if ((unsigned char)c < 0x20) out += ' ';
        else out += c;
    }
    return out;
}

static std::string statusAtualizacaoJson() {
    EstadoAtualizacao e = lerEstadoAtualizacao();
    std::string versaoAtual = atualizacao::versaoLocal(g_exeDir);
    std::ostringstream corpo;
    corpo << "{\"suportado\":true"
          << ",\"modo\":\"" << lerModoAtualizacao() << "\""
          << ",\"estado\":\"" << e.estado << "\""
          << ",\"versaoAtual\":"
          << (versaoAtual.empty()
                  ? "null"
                  : "\"" + jsonEscapar(versaoAtual) + "\"")
          << ",\"versaoDisponivel\":"
          << (e.versaoDisponivel.empty()
                  ? "null"
                  : "\"" + jsonEscapar(e.versaoDisponivel) + "\"")
          << ",\"arquivosAlterados\":" << e.arquivosAlterados
          << ",\"bytesDownload\":" << e.bytesDownload
          << ",\"erro\":"
          << (e.erro.empty() ? "null"
                             : "\"" + jsonEscapar(e.erro) + "\"")
          << ",\"verificadoEm\":"
          << (e.verificadoEm ? std::to_string(e.verificadoEm)
                             : "null")
          << "}";
    return corpo.str();
}

static std::wstring caminhoDoExe() {
    wchar_t exePath[MAX_PATH];
    GetModuleFileNameW(nullptr, exePath, MAX_PATH);
    return exePath;
}

// Fecha o jogo um instante depois de chamar o update.exe:
// dá tempo da resposta do start chegar na página (ela mostra
// "atualizando") antes da janela sair. O update.exe espera
// este processo terminar (--aguardar-pid) antes de aplicar,
// e reabre o jogo no fim.
static DWORD WINAPI threadFecharParaAtualizar(LPVOID) {
    Sleep(800);
    if (g_hwnd) PostMessageW(g_hwnd, WM_CLOSE, 0, 0);
    return 0;
}

// Chama o update.exe ao lado do jogo e fecha o jogo. É tudo
// que o Jogo.exe faz p/ atualizar: baixar/aplicar é papel
// isolado do update.exe, que verifica de novo por conta
// própria (não confia no estado daqui). Retorna "" ou a
// causa de não ter chamado. No estado "manual" nem chama:
// atualizador novo é etapa manual pelo zip da release.
static std::string iniciarAtualizacao() {
    if (!atualizacaoDesbloqueada())
        return "atualizacao indisponivel sem update.exe";
    if (InterlockedCompareExchange(&g_trocaUpdatePendente,
                                   0, 0) == 1)
        return "trocando o atualizador; tente de novo em "
               "instantes";
    if (lerEstadoAtualizacao().estado == "manual")
        return "esta versao precisa de um atualizador novo: "
               "baixe o zip da release no GitHub e extraia "
               "por cima, mantendo a pasta save/";
    if (InterlockedExchange(&g_atualizacaoIniciada, 1) == 1)
        return "";  // update.exe já foi chamado
    EstadoAtualizacao e = lerEstadoAtualizacao();
    std::wstring exe = g_exeDir + L"\\" +
        atualizacao::kNomeUpdateExe;
    if (GetFileAttributesW(exe.c_str()) ==
            INVALID_FILE_ATTRIBUTES) {
        InterlockedExchange(&g_atualizacaoIniciada, 0);
        e.estado = "erro";
        e.erro = "nao achei o update.exe ao lado do jogo: "
                 "baixe o zip da release no GitHub e extraia "
                 "por cima, mantendo a pasta save/";
        gravarEstadoAtualizacao(e);
        return e.erro;
    }
    std::wstring args = L"\"" + exe + L"\" --aguardar-pid " +
        std::to_wstring(GetCurrentProcessId());
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    PROCESS_INFORMATION pi{};
    std::vector<wchar_t> linha(args.begin(), args.end());
    linha.push_back(L'\0');
    if (!CreateProcessW(exe.c_str(), linha.data(), nullptr,
                        nullptr, FALSE, 0, nullptr,
                        g_exeDir.c_str(), &si, &pi)) {
        InterlockedExchange(&g_atualizacaoIniciada, 0);
        e.estado = "erro";
        e.erro = "nao consegui abrir o update.exe";
        gravarEstadoAtualizacao(e);
        return e.erro;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    e.estado = "atualizando";
    e.erro.clear();
    gravarEstadoAtualizacao(e);
    HANDLE t = CreateThread(nullptr, 0,
                            threadFecharParaAtualizar,
                            nullptr, 0, nullptr);
    if (t) CloseHandle(t);
    else if (g_hwnd) PostMessageW(g_hwnd, WM_CLOSE, 0, 0);
    return "";
}

// Verificação de verdade: baixa o manifesto do GitHub e
// compara o SHA-256 de cada arquivo local. Só grava o estado
// (verificar é o papel do jogo); quem baixa/aplica é o
// update.exe, chamado pelo start ou pelo modo automatico.
// Se o manifesto exige shell mais novo que o
// compilado, o estado é "manual" (atualizador novo só pela
// etapa manual do zip) e o update.exe nem é chamado. No modo
// "automatico", achando
// versão nova logo na abertura (até 2 min: depois disso o
// jogador já está jogando e vira só aviso), atualiza sozinho.
// jaReivindicada: a rota do botão manual reivindica a
// verificação (g_verificandoAtualizacao) e marca
// "verificando" antes de responder, p/ a resposta não trazer
// o resultado velho; a thread dela só executa e libera.
// manual: clique no botão — no modo automatico aplica sem
// perguntar a qualquer hora da sessão (sem o limite de
// 2 min da abertura, que é p/ não interromper quem já joga).
static void executarVerificacaoAtualizacao(bool automatica,
                                           bool jaReivindicada = false,
                                           bool manual = false) {
    if (!atualizacaoDesbloqueada()) {
        if (jaReivindicada)
            InterlockedExchange(&g_verificandoAtualizacao, 0);
        return;
    }
    if (!jaReivindicada &&
        InterlockedExchange(&g_verificandoAtualizacao, 1) == 1)
        return;  // já tem uma em andamento
    EstadoAtualizacao e = lerEstadoAtualizacao();
    e.estado = "verificando";
    e.erro.clear();
    gravarEstadoAtualizacao(e);
    atualizacao::Manifest manifest;
    std::string erro;
    if (!atualizacao::baixarManifest(manifest, erro)) {
        e.estado = "erro";
        e.erro = erro;
        e.verificadoEm = (long long)time(nullptr);
        gravarEstadoAtualizacao(e);
        InterlockedExchange(&g_verificandoAtualizacao, 0);
        return;
    }
    atualizacao::Diferenca dif =
        atualizacao::compararComLocal(g_exeDir, manifest);
    std::string versaoAtual = atualizacao::versaoLocal(g_exeDir);
    bool rebaixaria = !versaoAtual.empty() &&
        atualizacao::compararVersoes(manifest.versao, versaoAtual) < 0;
    bool legadoJaInstalado =
        atualizacao::manifestoLegadoJaInstalado(manifest, versaoAtual);
    e.versaoDisponivel = manifest.versao;
    e.arquivosAlterados = (long long)dif.alterados.size();
    e.bytesDownload = dif.bytes;
    e.verificadoEm = (long long)time(nullptr);
    if (!atualizacao::shellCompativel(manifest))
        e.estado = "manual";
    else
        e.estado = (!rebaixaria && !legadoJaInstalado &&
                    !dif.alterados.empty())
            ? "disponivel" : "atualizado";
    gravarEstadoAtualizacao(e);
    InterlockedExchange(&g_verificandoAtualizacao, 0);
    if (automatica && e.estado == "disponivel" &&
        lerModoAtualizacao() == "automatico" &&
        (manual ||
         GetTickCount64() - g_inicioProcesso < 120000)) {
        iniciarAtualizacao();
    }
}

static DWORD WINAPI threadVerificacaoManual(LPVOID) {
    // Manual no modo automatico aplica sem perguntar; nos
    // outros modos quem pergunta antes de aplicar é o jogo,
    // no modal (a página decide pelo mesmo modo).
    executarVerificacaoAtualizacao(true, true, true);
    return 0;
}

// Uma vez ao abrir (depois de um respiro p/ não competir com
// o carregamento do jogo), respeitando o modo do perfil:
// "manual" nem verifica; "avisar"/"automatico" verificam. Se
// o botão manual já verificou antes deste respiro acabar
// (estado saiu de "desconhecido"), não verifica de novo:
// uma verificação por abertura, fora o clique do jogador.
static DWORD WINAPI threadVerificacaoInicial(LPVOID) {
    if (!atualizacaoDesbloqueada()) return 0;
    Sleep(2000);
    if (!atualizacaoDesbloqueada()) return 0;
    if (lerModoAtualizacao() == "manual") return 0;
    if (lerEstadoAtualizacao().estado != "desconhecido") return 0;
    // Não verifica (nem chama o update antigo no automático)
    // enquanto a troca do atualizador ao abrir não termina.
    for (int i = 0; i < 120 &&
         InterlockedCompareExchange(&g_trocaUpdatePendente,
                                    0, 0) == 1; ++i)
        Sleep(250);
    executarVerificacaoAtualizacao(true);
    return 0;
}

static void handleClient(SOCKET s) {
    std::string req;
    char buf[8192];
    size_t headerEnd = std::string::npos;
    while (headerEnd == std::string::npos && req.size() < 65536) {
        int n = recv(s, buf, sizeof(buf), 0);
        if (n <= 0) { closesocket(s); return; }
        req.append(buf, n);
        headerEnd = req.find("\r\n\r\n");
    }
    if (headerEnd == std::string::npos) { closesocket(s); return; }

    std::istringstream first(req.substr(0, req.find("\r\n")));
    std::string method, target;
    first >> method >> target;
    std::string path = target, query;
    size_t q = target.find('?');
    if (q != std::string::npos) { path = target.substr(0, q); query = target.substr(q + 1); }
    path = urlDecode(path);

    size_t contentLength = 0;
    {
        std::string lower = req.substr(0, headerEnd);
        std::transform(lower.begin(), lower.end(), lower.begin(), ::tolower);
        size_t p = lower.find("content-length:");
        if (p != std::string::npos) contentLength = (size_t)atoll(lower.c_str() + p + 15);
    }
    std::string body = req.substr(headerEnd + 4);
    while (body.size() < contentLength && body.size() < 16 * 1024 * 1024) {
        int n = recv(s, buf, sizeof(buf), 0);
        if (n <= 0) break;
        body.append(buf, n);
    }

    std::wstring saveDir = g_exeDir + L"\\save";
    auto writeSaveFile = [&](const std::wstring& path, const std::wstring& backupName) {
        CreateDirectoryW(saveDir.c_str(), nullptr);
        rotateBackups(path, saveDir + L"\\backups\\" + backupName);
        return writeFileAtomic(path, body);
    };

    if (path == "/api/ping") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else sendResponse(s, 200, "application/json",
            std::string("{\"app\":\"pokemon-tcg\",\"versao\":\"") +
            atualizacao::kVersaoShell +
            "\",\"rotas\":[\"perfil\",\"carreira\",\"competitivos\",\"limitless\",\"janela\",\"batalha\"" +
            (atualizacaoDesbloqueada()
                ? ",\"atualizacao\"]}" : "]}"));
    } else if (path == "/api/perfil" && method == "GET") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else {
            std::string data;
            if (readFile(saveDir + L"\\perfil.json", data) && !data.empty())
                sendResponse(s, 200, "application/json; charset=utf-8", data);
            else sendResponse(s, 404, "application/json", "{}");
        }
    } else if (path == "/api/perfil" && method == "PUT") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (body.empty() || body.front() != '{')
            sendResponse(s, 400, "application/json", "{\"erro\":\"perfil invalido\"}");
        else if (writeSaveFile(saveDir + L"\\perfil.json", L"perfil"))
            sendResponse(s, 200, "application/json", "{\"ok\":true}");
        else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao gravar\"}");
    } else if (path == "/api/carreira/list" && method == "GET") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "[]");
        else {
            CreateDirectoryW((saveDir + L"\\carreira").c_str(), nullptr);
            std::string out = "[";
            bool first = true;
            WIN32_FIND_DATAW fd;
            HANDLE h = FindFirstFileW((saveDir + L"\\carreira\\*.json").c_str(), &fd);
            if (h != INVALID_HANDLE_VALUE) {
                do {
                    if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) continue;
                    std::wstring wname = fd.cFileName;
                    std::string name(wname.begin(), wname.end());
                    if (!safeCareerFilename(name)) continue;
                    std::string data;
                    if (!readFile(saveDir + L"\\carreira\\" + wname, data) || data.empty() || data.front() != '{') continue;
                    if (!first) out += ",";
                    first = false;
                    out += "{\"arquivo\":\"" + name + "\",\"dados\":" + data + "}";
                } while (FindNextFileW(h, &fd));
                FindClose(h);
            }
            out += "]";
            sendResponse(s, 200, "application/json; charset=utf-8", out);
        }
    } else if (path == "/api/carreira" && (method == "PUT" || method == "DELETE")) {
        std::string arquivo = queryParam(query, "arquivo");
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (!safeCareerFilename(arquivo))
            sendResponse(s, 400, "application/json", "{\"erro\":\"nome de arquivo invalido\"}");
        else if (method == "DELETE") {
            // Apaga só o arquivo da carreira; os backups discretos ficam em
            // save/backups/ e podem ser restaurados manualmente se precisar.
            std::wstring full = saveDir + L"\\carreira\\" + utf8ToWide(arquivo);
            if (DeleteFileW(full.c_str()) || GetLastError() == ERROR_FILE_NOT_FOUND)
                sendResponse(s, 200, "application/json", "{\"ok\":true}");
            else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao apagar\"}");
        } else if (body.empty() || body.front() != '{') {
            sendResponse(s, 400, "application/json", "{\"erro\":\"carreira invalida\"}");
        } else {
            CreateDirectoryW(saveDir.c_str(), nullptr);
            CreateDirectoryW((saveDir + L"\\carreira").c_str(), nullptr);
            std::wstring base = utf8ToWide(arquivo.substr(0, arquivo.size() - 5));
            if (writeSaveFile(saveDir + L"\\carreira\\" + utf8ToWide(arquivo), L"carreira-" + base))
                sendResponse(s, 200, "application/json", "{\"ok\":true}");
            else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao gravar\"}");
        }
    } else if (path == "/api/competitivos" && method == "GET") {
        // Listas competitivas baixadas pelo jogo (v0.12): moram no
        // save/ p/ sobreviver entre versões copiando a pasta.
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else {
            std::string data;
            if (readFile(saveDir + L"\\decks-competitivos.json", data) && !data.empty())
                sendResponse(s, 200, "application/json; charset=utf-8", data);
            else sendResponse(s, 404, "application/json", "{}");
        }
    } else if (path == "/api/competitivos" && method == "PUT") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (body.empty() || body.front() != '{')
            sendResponse(s, 400, "application/json", "{\"erro\":\"listas invalidas\"}");
        else if (writeSaveFile(saveDir + L"\\decks-competitivos.json", L"decks-competitivos"))
            sendResponse(s, 200, "application/json", "{\"ok\":true}");
        else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao gravar\"}");
    } else if (path == "/api/batalha" &&
               (method == "GET" || method == "PUT" || method == "DELETE")) {
        // Batalha em andamento p/ retomar ao reabrir: um arquivo
        // por carreira (mesmo nome seguro dela), separado do save
        // da carreira. PUT é atômico mas NÃO rotaciona backup:
        // grava a cada ação e é snapshot descartável — não encosta
        // no limite de 1 backup/tipo nem paga escrita dupla.
        std::string arquivo = queryParam(query, "arquivo");
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (!safeCareerFilename(arquivo))
            sendResponse(s, 400, "application/json", "{\"erro\":\"nome de arquivo invalido\"}");
        else if (method == "GET") {
            std::string data;
            if (readFile(saveDir + L"\\batalha\\" + utf8ToWide(arquivo), data) && !data.empty())
                sendResponse(s, 200, "application/json; charset=utf-8", data);
            else sendResponse(s, 404, "application/json", "{}");
        } else if (method == "DELETE") {
            std::wstring full = saveDir + L"\\batalha\\" + utf8ToWide(arquivo);
            if (DeleteFileW(full.c_str()) || GetLastError() == ERROR_FILE_NOT_FOUND)
                sendResponse(s, 200, "application/json", "{\"ok\":true}");
            else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao apagar\"}");
        } else if (body.empty() || body.front() != '{') {
            sendResponse(s, 400, "application/json", "{\"erro\":\"batalha invalida\"}");
        } else {
            CreateDirectoryW(saveDir.c_str(), nullptr);
            CreateDirectoryW((saveDir + L"\\batalha").c_str(), nullptr);
            if (writeFileAtomic(saveDir + L"\\batalha\\" + utf8ToWide(arquivo), body))
                sendResponse(s, 200, "application/json", "{\"ok\":true}");
            else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao gravar\"}");
        }
    } else if (path == "/api/limitless" && method == "GET") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else {
            ResultadoLimitless r =
                buscarLimitless(queryParam(query, "caminho"));
            if (r.ok)
                sendResponse(s, 200, "application/json; charset=utf-8", r.dados);
            else {
                std::ostringstream corpo;
                corpo << "{\"erro\":\"limitless\",\"etapa\":\""
                      << r.etapa << "\",\"codigo\":" << r.codigo
                      << ",\"statusHttp\":" << r.statusHttp << "}";
                sendResponse(s, 502, "application/json", corpo.str());
            }
        }
    } else if (path == "/api/janela" && method == "GET") {
        // Configuração da janela (v0.16.3): save/janela.json, lido
        // na abertura p/ abrir no tamanho/tela cheia escolhidos
        // nas Configurações (bloco que só existe no executável).
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else {
            std::string data;
            if (readFile(saveDir + L"\\janela.json", data) && !data.empty())
                sendResponse(s, 200, "application/json; charset=utf-8", data);
            else sendResponse(s, 404, "application/json", "{}");
        }
    } else if (path == "/api/janela" && method == "PUT") {
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (body.empty() || body.front() != '{' ||
                 body.find("\"largura\"") == std::string::npos)
            sendResponse(s, 400, "application/json", "{\"erro\":\"janela invalida\"}");
        else if (writeSaveFile(saveDir + L"\\janela.json", L"janela")) {
            // aplicar=1: mudança feita nas Configurações vale já
            // na janela própria (tamanho/maximizada/tela cheia),
            // não só na próxima abertura. A aplicação roda na
            // thread da janela, via mensagem.
            if (query.find("aplicar=1") != std::string::npos && g_hwnd)
                PostMessageW(g_hwnd, WM_APLICAR_JANELA, 0, 0);
            sendResponse(s, 200, "application/json", "{\"ok\":true}");
        }
        else sendResponse(s, 500, "application/json", "{\"erro\":\"falha ao gravar\"}");
    } else if (path == "/api/atualizacao" && method == "GET") {
        // Estado da atualização (p/ o jogo avisar/mostrar o
        // botão): não vai à rede, só lê o que a verificação
        // em segundo plano/manual já descobriu.
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (!atualizacaoDesbloqueada())
            sendResponse(s, 404, "application/json", "{}");
        else sendResponse(s, 200, "application/json; charset=utf-8",
                          statusAtualizacaoJson());
    } else if (path == "/api/atualizacao/check" &&
               method == "POST") {
        // Verificar agora (botão nas Configurações): roda em
        // segundo plano e responde o estado na hora, já como
        // "verificando" — a reivindicação é atômica aqui, antes
        // da thread, p/ a resposta não trazer o resultado
        // velho nem travar em "verificando" se a verificação
        // anterior estiver terminando. Se já houver uma em
        // andamento, o jogo acompanha essa mesma pelo GET
        // /api/atualizacao até sair de "verificando". Funciona
        // em qualquer modo, inclusive "manual" — manual é só
        // não verificar sozinho, e quem pergunta antes de
        // aplicar é o jogo.
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (!atualizacaoDesbloqueada())
            sendResponse(s, 404, "application/json", "{}");
        else {
            bool reivindicou =
                InterlockedExchange(&g_verificandoAtualizacao, 1) == 0;
            if (reivindicou) {
                EstadoAtualizacao e = lerEstadoAtualizacao();
                if (e.estado == "atualizando") {
                    InterlockedExchange(&g_verificandoAtualizacao, 0);
                } else {
                    e.estado = "verificando";
                    e.erro.clear();
                    gravarEstadoAtualizacao(e);
                    HANDLE t = CreateThread(
                        nullptr, 0, threadVerificacaoManual,
                        nullptr, 0, nullptr);
                    if (t) CloseHandle(t);
                    else {
                        e.estado = "erro";
                        e.erro =
                            "nao consegui iniciar a verificacao";
                        gravarEstadoAtualizacao(e);
                        InterlockedExchange(
                            &g_verificandoAtualizacao, 0);
                    }
                }
            }
            sendResponse(s, 200, "application/json; charset=utf-8",
                         statusAtualizacaoJson());
        }
    } else if (path == "/api/atualizacao/start" && method == "POST") {
        // Atualizar agora: chama o update.exe ao lado do
        // jogo (quem baixa/aplica é ele, com save/
        // preservado) e fecha o jogo; no fim o update.exe
        // reabre o Jogo.exe já atualizado. A página acompanha
        // pelo GET: "atualizando" até a janela fechar, ou
        // "erro"/"manual" se não der p/ chamar.
        if (!tokenOk(query)) sendResponse(s, 403, "application/json", "{}");
        else if (!atualizacaoDesbloqueada())
            sendResponse(s, 404, "application/json", "{}");
        else {
            std::string erro = iniciarAtualizacao();
            if (erro.empty())
                sendResponse(s, 200, "application/json",
                             "{\"ok\":true,\"estado\":\"atualizando\"}");
            else
                sendResponse(s, 500, "application/json",
                             "{\"erro\":\"" + jsonEscapar(erro) + "\"}");
        }
    } else if (method == "GET") {
        if (path == "/" || path.empty()) path = "/index.html";
        // Proteção contra sair da pasta jogo/.
        if (path.find("..") != std::string::npos) {
            sendResponse(s, 403, "text/plain", "Proibido");
        } else {
            std::wstring full = g_exeDir + L"\\jogo" + utf8ToWide(path);
            std::replace(full.begin(), full.end(), L'/', L'\\');
            std::string data;
            if (readFile(full, data)) sendResponse(s, 200, mimeFor(path), data);
            else sendResponse(s, 404, "text/plain; charset=utf-8", "Não encontrado");
        }
    } else {
        sendResponse(s, 405, "text/plain", "Método não permitido");
    }
    closesocket(s);
}

static DWORD WINAPI clientThread(LPVOID param) {
    handleClient((SOCKET)(uintptr_t)param);
    return 0;
}

static DWORD WINAPI serverThread(LPVOID param) {
    SOCKET listenSock = (SOCKET)(uintptr_t)param;
    for (;;) {
        SOCKET client = accept(listenSock, nullptr, nullptr);
        if (client == INVALID_SOCKET) break;
        // Uma thread por conexão + timeout de socket (v0.5): antes o
        // servidor era single-thread com recv bloqueante sem timeout;
        // uma conexão ociosa/especulativa do navegador segurava o
        // servidor inteiro e o PUT do save no fim da partida ficava
        // minutos na fila — a tela de resultado só aparecia quando a
        // conexão ociosa finalmente fechava sozinha.
        DWORD timeoutMs = 5000;
        setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, (const char*)&timeoutMs, sizeof(timeoutMs));
        setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, (const char*)&timeoutMs, sizeof(timeoutMs));
        HANDLE t = CreateThread(nullptr, 0, clientThread,
                                (LPVOID)(uintptr_t)client, 0, nullptr);
        if (t) CloseHandle(t);
        else handleClient(client);
    }
    return 0;
}

static std::string makeToken() {
    unsigned char bytes[16];
    HCRYPTPROV prov = 0;
    if (CryptAcquireContextW(&prov, nullptr, nullptr, PROV_RSA_FULL, CRYPT_VERIFYCONTEXT)) {
        CryptGenRandom(prov, sizeof(bytes), bytes);
        CryptReleaseContext(prov, 0);
    } else {
        srand((unsigned)(time(nullptr) ^ GetCurrentProcessId()));
        for (auto& b : bytes) b = (unsigned char)rand();
    }
    char hex[33];
    for (int i = 0; i < 16; ++i) sprintf(hex + i * 2, "%02x", bytes[i]);
    hex[32] = 0;
    return hex;
}

static int g_port = 0;

// Janela configurada (v0.16.3): save/janela.json gravado pelas
// Configurações do jogo (bloco que só aparece no executável).
// Com ele, o jogo abre em janela de aplicativo do Edge/Chrome
// (--app, sem abas/barra de endereço) já no tamanho escolhido,
// maximizada ou em tela cheia de verdade (--start-fullscreen).
// Sem o arquivo, comportamento de sempre: navegador padrão.
// Perfil do navegador dedicado em %LOCALAPPDATA% p/ os
// parâmetros valerem mesmo com o Edge/Chrome já aberto; o save
// do jogo continua só na pasta save/ ao lado do .exe.
struct ConfigJanela {
    bool existe = false;
    int largura = 1280;
    int altura = 720;
    bool telaCheia = false;
    bool maximizada = false;
};
static ConfigJanela lerConfigJanela() {
    ConfigJanela cfg;
    std::string data;
    if (!readFile(g_exeDir + L"\\save\\janela.json", data) || data.empty())
        return cfg;
    auto inteiro = [&](const char* chave, int padrao, int minimo, int maximo) {
        size_t pos = data.find(chave);
        if (pos == std::string::npos) return padrao;
        pos = data.find(':', pos);
        if (pos == std::string::npos) return padrao;
        int v = atoi(data.c_str() + pos + 1);
        if (v <= 0) return padrao;
        return std::min(maximo, std::max(minimo, v));
    };
    auto booleano = [&](const char* chave) {
        size_t pos = data.find(chave);
        if (pos == std::string::npos) return false;
        pos = data.find(':', pos);
        if (pos == std::string::npos) return false;
        size_t ini = data.find_first_not_of(" \t\r\n", pos + 1);
        return ini != std::string::npos &&
            data.compare(ini, 4, "true") == 0;
    };
    cfg.existe = true;
    cfg.largura = inteiro("\"largura\"", 1280, 800, 3840);
    cfg.altura = inteiro("\"altura\"", 720, 450, 2160);
    cfg.telaCheia = booleano("\"telaCheiaAoAbrir\"");
    cfg.maximizada = !cfg.telaCheia && booleano("\"maximizadaAoAbrir\"");
    return cfg;
}

static std::wstring acharNavegadorApp() {
    const wchar_t* variaveis[] = { L"ProgramFiles(x86)", L"ProgramFiles",
                                   L"LOCALAPPDATA" };
    const wchar_t* caminhos[] = {
        L"\\Microsoft\\Edge\\Application\\msedge.exe",
        L"\\Google\\Chrome\\Application\\chrome.exe",
    };
    wchar_t base[MAX_PATH];
    for (const wchar_t* rel : caminhos) {
        for (const wchar_t* var : variaveis) {
            DWORD n = GetEnvironmentVariableW(var, base, MAX_PATH);
            if (n == 0 || n >= MAX_PATH) continue;
            std::wstring candidato = std::wstring(base) + rel;
            if (GetFileAttributesW(candidato.c_str()) !=
                    INVALID_FILE_ATTRIBUTES)
                return candidato;
        }
    }
    return L"";
}

static bool abrirJanelaApp(const std::string& url, const ConfigJanela& cfg) {
    std::wstring navegador = acharNavegadorApp();
    if (navegador.empty()) return false;
    wchar_t localAppData[MAX_PATH];
    std::wstring perfil;
    DWORD n = GetEnvironmentVariableW(L"LOCALAPPDATA", localAppData, MAX_PATH);
    if (n > 0 && n < MAX_PATH) {
        perfil = std::wstring(localAppData) + L"\\PokemonTCG";
        CreateDirectoryW(perfil.c_str(), nullptr);
        perfil += L"\\janela-app";
    } else {
        perfil = g_exeDir + L"\\janela-app";
    }
    CreateDirectoryW(perfil.c_str(), nullptr);
    int telaL = GetSystemMetrics(SM_CXSCREEN);
    int telaA = GetSystemMetrics(SM_CYSCREEN);
    int x = std::max(0, (telaL - cfg.largura) / 2);
    int y = std::max(0, (telaA - cfg.altura) / 2);
    std::wstring args = L"\"" + navegador + L"\" --app=\"" +
        utf8ToWide(url) + L"\" --user-data-dir=\"" + perfil +
        L"\" --no-first-run --window-size=" +
        std::to_wstring(cfg.largura) + L"," +
        std::to_wstring(cfg.altura) + L" --window-position=" +
        std::to_wstring(x) + L"," + std::to_wstring(y);
    if (cfg.telaCheia) args += L" --start-fullscreen";
    else if (cfg.maximizada) args += L" --start-maximized";
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    PROCESS_INFORMATION pi{};
    std::vector<wchar_t> linha(args.begin(), args.end());
    linha.push_back(L'\0');
    if (!CreateProcessW(navegador.c_str(), linha.data(), nullptr, nullptr,
                        FALSE, 0, nullptr, nullptr, &si, &pi))
        return false;
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return true;
}


// ---------- Janela própria WebView2 (v0.16.3) ----------
// Runtime Evergreen do Windows (o mesmo do Edge, já instalado no
// Windows 10/11 atualizado): o .exe NÃO embute Chromium. Só o
// WebView2Loader.dll oficial (195 KB, redistribuível) vai
// embutido e é extraído p/ %LOCALAPPDATA%\PokemonTCG; o cache do
// WebView2 fica lá também — o save do jogo continua só em save/.
// Sem runtime, fallback p/ janela de aplicativo/navegador padrão.
#include "webview2_loader.inc"

static HWND g_janela = nullptr;
static ICoreWebView2Controller* g_controller = nullptr;
static ICoreWebView2* g_webview = nullptr;
static bool g_webviewAtivo = false;
static bool g_janelaTelaCheia = false;
static WINDOWPLACEMENT g_placementAntes = { sizeof(WINDOWPLACEMENT) };
static LONG g_estiloAntes = 0;
static ConfigJanela g_cfgJanela;

static std::wstring pastaDadosApp() {
    wchar_t localAppData[MAX_PATH];
    DWORD n = GetEnvironmentVariableW(L"LOCALAPPDATA", localAppData,
                                      MAX_PATH);
    std::wstring pasta;
    if (n > 0 && n < MAX_PATH) {
        pasta = std::wstring(localAppData) + L"\\PokemonTCG";
    } else {
        pasta = g_exeDir + L"\\dados-app";
    }
    CreateDirectoryW(pasta.c_str(), nullptr);
    return pasta;
}

static std::string urlDoJogo(bool webview2) {
    std::string url = "http://127.0.0.1:" + std::to_string(g_port) +
        "/?t=" + g_token;
    if (webview2) url += "&wv=1"; // o jogo trata F11 só aqui dentro
    return url;
}

// Tela cheia da janela própria: sem bordas cobrindo o monitor;
// sair restaura estilo e posição/tamanho de antes. Quem pede é a
// página (checkbox/Alt+Enter/F11 -> requestFullscreen), via
// ContainsFullScreenElementChanged.
static void aplicarTelaCheiaJanela(bool cheia) {
    if (!g_janela || cheia == g_janelaTelaCheia) return;
    if (cheia) {
        g_estiloAntes = GetWindowLongW(g_janela, GWL_STYLE);
        GetWindowPlacement(g_janela, &g_placementAntes);
        MONITORINFO mi = { sizeof(mi) };
        GetMonitorInfoW(MonitorFromWindow(g_janela,
                                          MONITOR_DEFAULTTONEAREST),
                        &mi);
        SetWindowLongPtrW(g_janela, GWL_STYLE, WS_POPUP | WS_VISIBLE);
        SetWindowPos(g_janela, HWND_TOP, mi.rcMonitor.left,
                     mi.rcMonitor.top,
                     mi.rcMonitor.right - mi.rcMonitor.left,
                     mi.rcMonitor.bottom - mi.rcMonitor.top,
                     SWP_FRAMECHANGED | SWP_NOOWNERZORDER |
                     SWP_SHOWWINDOW);
    } else {
        SetWindowLongPtrW(g_janela, GWL_STYLE, g_estiloAntes);
        SetWindowPlacement(g_janela, &g_placementAntes);
        SetWindowPos(g_janela, nullptr, 0, 0, 0, 0,
                     SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER |
                     SWP_FRAMECHANGED);
    }
    g_janelaTelaCheia = cheia;
}

static void ajustarWebViewAoCliente() {
    if (!g_controller || !g_janela) return;
    RECT rc;
    GetClientRect(g_janela, &rc);
    g_controller->put_Bounds(rc);
}

// Aplica a configuração salva na janela própria AGORA (pedido
// das Configurações, aplicar=1): tela cheia nativa da janela,
// maximizada ou tamanho escolhido centrado no monitor atual.
// No fallback p/ navegador a janela fica escondida e nada aqui
// aparece — quem manda é a página no navegador.
static void aplicarConfigJanela() {
    if (!g_janela || !g_webviewAtivo || !IsWindowVisible(g_janela))
        return;
    ConfigJanela cfg = lerConfigJanela();
    if (cfg.telaCheia) {
        aplicarTelaCheiaJanela(true);
        SetForegroundWindow(g_janela);
        ajustarWebViewAoCliente();
        return;
    }
    if (g_janelaTelaCheia) aplicarTelaCheiaJanela(false);
    if (cfg.maximizada) {
        ShowWindow(g_janela, SW_SHOWMAXIMIZED);
        ajustarWebViewAoCliente();
        return;
    }
    if (IsZoomed(g_janela)) ShowWindow(g_janela, SW_RESTORE);
    RECT rc = { 0, 0, cfg.largura, cfg.altura };
    AdjustWindowRectEx(&rc, (DWORD)GetWindowLongW(g_janela, GWL_STYLE),
                       FALSE,
                       (DWORD)GetWindowLongW(g_janela, GWL_EXSTYLE));
    int largura = rc.right - rc.left;
    int altura = rc.bottom - rc.top;
    MONITORINFO mi = { sizeof(mi) };
    GetMonitorInfoW(MonitorFromWindow(g_janela,
                                      MONITOR_DEFAULTTONEAREST), &mi);
    int x = mi.rcWork.left +
        std::max(0L, (mi.rcWork.right - mi.rcWork.left - largura) / 2);
    int y = mi.rcWork.top +
        std::max(0L, (mi.rcWork.bottom - mi.rcWork.top - altura) / 2);
    SetWindowPos(g_janela, nullptr, x, y, largura, altura,
                 SWP_NOZORDER | SWP_SHOWWINDOW);
    ajustarWebViewAoCliente();
}

static void fallbackNavegador(); // definida abaixo (openBrowser)

template <typename T>
struct HandlerBase : public T {
    LONG refs = 1;
    const IID& iidProprio;
    explicit HandlerBase(const IID& iid) : iidProprio(iid) {}
    virtual ~HandlerBase() = default;
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid,
                                             void** ppv) override {
        if (IsEqualIID(riid, IID_IUnknown) ||
            IsEqualIID(riid, iidProprio)) {
            *ppv = static_cast<T*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override {
        return InterlockedIncrement(&refs);
    }
    ULONG STDMETHODCALLTYPE Release() override {
        LONG r = InterlockedDecrement(&refs);
        if (r == 0) delete this;
        return r;
    }
};

struct HandlerTelaCheia
    : HandlerBase<ICoreWebView2ContainsFullScreenElementChangedEventHandler> {
    HandlerTelaCheia()
        : HandlerBase(IID_WV2_FullScreenChangedHandler) {}
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender,
                                     IUnknown*) override {
        BOOL cheia = FALSE;
        if (sender && SUCCEEDED(
                sender->get_ContainsFullScreenElement(&cheia)))
            aplicarTelaCheiaJanela(cheia != FALSE);
        return S_OK;
    }
};

struct HandlerNovaJanela
    : HandlerBase<ICoreWebView2NewWindowRequestedEventHandler> {
    HandlerNovaJanela()
        : HandlerBase(IID_WV2_NewWindowRequestedHandler) {}
    HRESULT STDMETHODCALLTYPE Invoke(
        ICoreWebView2*,
        ICoreWebView2NewWindowRequestedEventArgs* args) override {
        // Link externo abre no navegador padrão, nunca numa
        // segunda janela do jogo.
        LPWSTR uri = nullptr;
        if (args && SUCCEEDED(args->get_Uri(&uri)) && uri) {
            ShellExecuteW(nullptr, L"open", uri, nullptr, nullptr,
                          SW_SHOWNORMAL);
            CoTaskMemFree(uri);
        }
        if (args) args->put_Handled(TRUE);
        return S_OK;
    }
};

struct HandlerController
    : HandlerBase<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler> {
    HandlerController()
        : HandlerBase(IID_WV2_ControllerCompletedHandler) {}
    HRESULT STDMETHODCALLTYPE Invoke(
        HRESULT errorCode,
        ICoreWebView2Controller* controller) override {
        if (FAILED(errorCode) || !controller) {
            fallbackNavegador();
            return S_OK;
        }
        g_controller = controller;
        g_controller->AddRef();
        if (FAILED(g_controller->get_CoreWebView2(&g_webview)) ||
            !g_webview) {
            fallbackNavegador();
            return S_OK;
        }
        ICoreWebView2Settings* settings = nullptr;
        if (SUCCEEDED(g_webview->get_Settings(&settings)) && settings) {
            settings->put_IsStatusBarEnabled(FALSE);
            settings->put_AreDevToolsEnabled(FALSE);
            // Sem teclas aceleradoras do navegador: Alt+Enter e
            // F11 chegam na página, que alterna a tela cheia e
            // mantém o checkbox acompanhando.
            IUnknown* settings3 = nullptr;
            if (SUCCEEDED(settings->QueryInterface(IID_WV2_Settings3,
                                                   (void**)&settings3)) &&
                settings3) {
                reinterpret_cast<ICoreWebView2Settings*>(settings3)
                    ->put_AreBrowserAcceleratorKeysEnabled(FALSE);
                settings3->Release();
            }
            settings->Release();
        }
        EventRegistrationTokenWV2 token{};
        g_webview->add_ContainsFullScreenElementChanged(
            new HandlerTelaCheia(), &token);
        g_webview->add_NewWindowRequested(new HandlerNovaJanela(),
                                          &token);
        ajustarWebViewAoCliente();
        g_controller->put_IsVisible(TRUE);
        g_webviewAtivo = true;
        std::wstring url = utf8ToWide(urlDoJogo(true));
        g_webview->Navigate(url.c_str());
        return S_OK;
    }
};

struct HandlerAmbiente
    : HandlerBase<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler> {
    HandlerAmbiente()
        : HandlerBase(IID_WV2_EnvironmentCompletedHandler) {}
    HRESULT STDMETHODCALLTYPE Invoke(
        HRESULT errorCode, ICoreWebView2Environment* env) override {
        if (FAILED(errorCode) || !env) {
            fallbackNavegador();
            return S_OK;
        }
        env->CreateCoreWebView2Controller(g_janela,
                                          new HandlerController());
        return S_OK;
    }
};

// true = criação disparada (ambiente assíncrono); false = sem
// runtime/loader, quem chama cai p/ o navegador.
static bool tentarWebView2() {
    std::wstring pasta = pastaDadosApp();
    std::wstring loader = pasta + L"\\WebView2Loader-1.0.4443.33.dll";
    WIN32_FILE_ATTRIBUTE_DATA attrs{};
    bool loaderOk = GetFileAttributesExW(loader.c_str(),
                                         GetFileExInfoStandard,
                                         &attrs) &&
        attrs.nFileSizeLow == sizeof(kWebView2Loader) &&
        attrs.nFileSizeHigh == 0;
    if (!loaderOk) {
        std::string bytes(
            reinterpret_cast<const char*>(kWebView2Loader),
            sizeof(kWebView2Loader));
        if (!writeFileAtomic(loader, bytes)) return false;
    }
    HMODULE dll = LoadLibraryW(loader.c_str());
    if (!dll) return false;
    auto getVersion =
        reinterpret_cast<PFN_GetAvailableCoreWebView2BrowserVersionString>(
            GetProcAddress(
                dll, "GetAvailableCoreWebView2BrowserVersionString"));
    auto createEnv =
        reinterpret_cast<PFN_CreateCoreWebView2EnvironmentWithOptions>(
            GetProcAddress(
                dll, "CreateCoreWebView2EnvironmentWithOptions"));
    if (!getVersion || !createEnv) return false;
    LPWSTR versao = nullptr;
    HRESULT hr = getVersion(nullptr, &versao);
    if (FAILED(hr) || !versao) return false; // sem runtime
    CoTaskMemFree(versao);
    std::wstring userData = pasta + L"\\webview2";
    CreateDirectoryW(userData.c_str(), nullptr);
    hr = createEnv(nullptr, userData.c_str(), nullptr,
                   new HandlerAmbiente());
    return SUCCEEDED(hr);
}

static void openBrowser() {
    std::string url = urlDoJogo(false);
    ConfigJanela cfg = lerConfigJanela();
    if (cfg.existe && abrirJanelaApp(url, cfg)) return;
    ShellExecuteA(nullptr, "open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
}

// Sem runtime WebView2 (ou criação falhou): abre como antes
// (janela de aplicativo do Edge/Chrome ou navegador padrão),
// mas a janela do executável FICA VISÍVEL com o aviso — sem
// ícone na bandeja e sem shell escondido. Fechar essa janela
// encerra o processo e o servidor local.
static bool g_fallbackNavegador = false;
static void fallbackNavegador() {
    if (g_webviewAtivo || g_fallbackNavegador) return;
    g_fallbackNavegador = true;
    if (g_janelaTelaCheia) aplicarTelaCheiaJanela(false);
    if (g_janela) {
        ShowWindow(g_janela, SW_SHOW);
        InvalidateRect(g_janela, nullptr, TRUE);
        UpdateWindow(g_janela);
    }
    openBrowser();
}

static LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == WM_APLICAR_JANELA) { aplicarConfigJanela(); return 0; }
    if (msg == WM_SIZE) { ajustarWebViewAoCliente(); return 0; }
    if (msg == WM_PAINT && g_fallbackNavegador) {
        PAINTSTRUCT ps;
        HDC hdc = BeginPaint(hwnd, &ps);
        RECT rc;
        GetClientRect(hwnd, &rc);
        FillRect(hdc, &rc, (HBRUSH)GetStockObject(WHITE_BRUSH));
        SetBkMode(hdc, TRANSPARENT);
        RECT texto = rc;
        texto.left += 40; texto.right -= 40;
        texto.top += 60;
        DrawTextW(hdc,
            L"O jogo abriu no navegador.\n\n"
            L"Feche esta janela para encerrar o jogo.",
            -1, &texto, DT_CENTER | DT_WORDBREAK);
        EndPaint(hwnd, &ps);
        return 0;
    }
    // Fechar a janela fecha tudo: processo e servidor local
    // (sem bandeja, sem shell escondido rodando).
    if (msg == WM_CLOSE) { DestroyWindow(hwnd); return 0; }
    if (msg == WM_DESTROY) {
        if (g_controller) g_controller->Close();
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int) {
    // Sem argumentos próprios: atualizar é papel do
    // update.exe ao lado (clicado direto ou chamado daqui).
    {
        std::wstring exePath = caminhoDoExe();
        size_t slash = exePath.find_last_of(L"\\/");
        g_exeDir = slash == std::wstring::npos
            ? exePath : exePath.substr(0, slash);
    }
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    // DPI por monitor quando o Windows aceita (janela nítida em
    // escala 125%/150%); senão, o modo antigo.
    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    auto setDpiContext = user32
        ? reinterpret_cast<BOOL (WINAPI*)(HANDLE)>(GetProcAddress(
              user32, "SetProcessDpiAwarenessContext"))
        : nullptr;
    if (!setDpiContext ||
        !setDpiContext(reinterpret_cast<HANDLE>(-4))) {
        SetProcessDPIAware();
    }
    // Uma instância só: abrir de novo traz a janela p/ frente
    // (ou avisa, no modo navegador) sem duplicar o servidor.
    HANDLE mutex = CreateMutexW(nullptr, TRUE, atualizacao::kMutexJogo);
    if (mutex && GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND existente = FindWindowW(L"PokemonTCGJogoPessoal",
                                     L"PokéTCGuin");
        // Segunda abertura: só traz a janela que já existe p/
        // frente (WebView2 ou aviso do fallback), sem duplicar
        // processo nem servidor.
        if (existente) {
            ShowWindow(existente, IsIconic(existente)
                ? SW_RESTORE : SW_SHOW);
            SetForegroundWindow(existente);
        }
        return 0;
    }

    // Troca do atualizador ao abrir: move o update novo da
    // espera p/ a raiz (ou grava o embutido na espera no
    // bootstrap da v0.17.3 e move). Best effort em segundo
    // plano se o antigo ainda estiver fechando; falha não
    // impede jogar.
    iniciarTrocaUpdateAoAbrir();

    CreateDirectoryW((g_exeDir + L"\\save").c_str(), nullptr);
    g_token = makeToken();

    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) return 1;
    SOCKET listenSock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK); // só neste computador
    addr.sin_port = 0; // porta livre qualquer
    if (bind(listenSock, (sockaddr*)&addr, sizeof(addr)) != 0 || listen(listenSock, 16) != 0) {
        MessageBoxW(nullptr, L"Não consegui iniciar o servidor local do jogo.",
                    L"Pokémon TCG", MB_OK | MB_ICONERROR);
        return 1;
    }
    int addrLen = sizeof(addr);
    getsockname(listenSock, (sockaddr*)&addr, &addrLen);
    g_port = ntohs(addr.sin_port);
    CreateThread(nullptr, 0, serverThread, (LPVOID)(uintptr_t)listenSock, 0, nullptr);
    // Atualização: verifica uma vez em segundo plano ao abrir,
    // respeitando configuracoes.atualizacao do perfil
    // ("nunca"/manual não verifica; padrão "perguntar"/avisar;
    // "automatica"/automatico atualiza sozinho sem perguntar).
    {
        HANDLE t = CreateThread(nullptr, 0,
                                threadVerificacaoInicial,
                                nullptr, 0, nullptr);
        if (t) CloseHandle(t);
    }

    // Ícone embutido no exe (recurso 1, shell/Jogo.rc): a
    // Pokébola do logo no Explorer, na janela e na barra de
    // tarefas (sem ícone na bandeja). Sem o recurso, padrão.
    HICON iconeGrande = (HICON)LoadImageW(
        hInst, MAKEINTRESOURCEW(1), IMAGE_ICON,
        GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON),
        LR_DEFAULTCOLOR);
    HICON iconePequeno = (HICON)LoadImageW(
        hInst, MAKEINTRESOURCEW(1), IMAGE_ICON,
        GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON),
        LR_DEFAULTCOLOR);
    if (!iconeGrande)
        iconeGrande = LoadIconW(nullptr, MAKEINTRESOURCEW(32512));
    if (!iconePequeno) iconePequeno = iconeGrande;
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = wndProc;
    wc.hInstance = hInst;
    wc.hIcon = iconeGrande;
    wc.hIconSm = iconePequeno;
    wc.hCursor = LoadCursorW(nullptr, MAKEINTRESOURCEW(32512));
    wc.lpszClassName = L"PokemonTCGJogoPessoal";
    RegisterClassExW(&wc);
    // Janela própria: tamanho da configuração (ou 1280×720),
    // área útil = tamanho escolhido, centrada na tela.
    g_cfgJanela = lerConfigJanela();
    RECT rcJanela = { 0, 0, g_cfgJanela.largura, g_cfgJanela.altura };
    AdjustWindowRect(&rcJanela, WS_OVERLAPPEDWINDOW, FALSE);
    int larguraJanela = rcJanela.right - rcJanela.left;
    int alturaJanela = rcJanela.bottom - rcJanela.top;
    int xJanela = std::max(0, (GetSystemMetrics(SM_CXSCREEN) -
                               larguraJanela) / 2);
    int yJanela = std::max(0, (GetSystemMetrics(SM_CYSCREEN) -
                               alturaJanela) / 2);
    g_janela = CreateWindowW(wc.lpszClassName, L"PokéTCGuin",
                             WS_OVERLAPPEDWINDOW, xJanela, yJanela,
                             larguraJanela, alturaJanela, nullptr,
                             nullptr, hInst, nullptr);
    g_hwnd = g_janela;

    if (g_cfgJanela.telaCheia) {
        ShowWindow(g_janela, SW_SHOW);
        aplicarTelaCheiaJanela(true);
    } else if (g_cfgJanela.maximizada) {
        ShowWindow(g_janela, SW_SHOWMAXIMIZED);
    } else {
        ShowWindow(g_janela, SW_SHOW);
    }
    UpdateWindow(g_janela);
    // Sem runtime WebView2: fallback imediato p/ o navegador.
    if (!tentarWebView2()) fallbackNavegador();

    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    if (g_webview) g_webview->Release();
    if (g_controller) g_controller->Release();
    CoUninitialize();
    closesocket(listenSock);
    WSACleanup();
    return 0;
}
