// update.exe — atualizador do PokéTCGuin.
//
// Uso direto (dois cliques): confere a versão nova no GitHub,
// baixa só os arquivos que mudaram (jogo/**, Jogo.exe,
// update.exe — comparando SHA-256 com o manifesto público
// atualizacao.json do repositório GuinSpace/PokeTCGuin),
// espera o jogo fechar se estiver aberto, aplica com backup
// p/ desfazer em caso de falha e abre o jogo no fim.
//
// Uso pelo jogo (rota /api/atualizacao/start do shell):
//   update.exe --pasta <pasta do jogo> --pid <pid do Jogo.exe>
// O shell fecha logo depois de chamar; o atualizador espera o
// processo sair, aplica e reabre o Jogo.exe.
//
// Segurança:
// - só caminhos da lista fechada do manifesto (nunca save/);
// - cada arquivo baixado é conferido por tamanho + SHA-256
//   antes de encostar na instalação;
// - antes de aplicar, os arquivos atuais vão p/
//   .atualizacao/backup/ (fica guardado após o sucesso, p/
//   desfazer na mão se precisar); qualquer falha no meio
//   restaura tudo e reabre a versão anterior;
// - manifesto de versão mais antiga que a instalada é
//   recusado (sem rebaixar), salvo --forcar;
// - como o próprio update.exe pode ser trocado, ele se copia
//   p/ %TEMP% e roda de lá.
//
// Recompilar (cross-compile com Zig, igual ao Jogo.exe):
//   zig c++ -target x86_64-windows-gnu -std=c++17 -O2 -municode \
//     -Wl,--subsystem,windows -static -o update.exe \
//     shell/Update.cpp shell/Jogo.rc \
//     -lws2_32 -lshell32 -luser32 -lgdi32 -ladvapi32 -lwinhttp \
//     -lole32 -lbcrypt -lcomctl32
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <shellapi.h>
#include <commctrl.h>
#include <string>
#include <vector>
#include <set>
#include <algorithm>
#include "atualizacao_comum.h"

using namespace atualizacao;

static const UINT WM_STATUS = WM_APP + 1;
static const UINT WM_PROGRESSO = WM_APP + 2;
static const UINT WM_FIM = WM_APP + 3;

static HWND g_janela = nullptr;
static HWND g_texto = nullptr;
static HWND g_barra = nullptr;
static std::wstring g_pasta;       // pasta da instalação
static DWORD g_pidJogo = 0;        // 0 = uso direto
static bool g_forcar = false;
static bool g_semReabrir = false;
static volatile bool g_cancelar = false;
static volatile bool g_aplicando = false;  // fechar não cancela mais

static void status(const std::wstring& texto) {
    if (g_janela)
        PostMessageW(g_janela, WM_STATUS, 0,
                     (LPARAM)new std::wstring(texto));
}
static void progresso(int porcento) {
    if (g_janela)
        PostMessageW(g_janela, WM_PROGRESSO, (WPARAM)porcento, 0);
}

// Apaga uma pasta e o conteúdo (só usado dentro de
// .atualizacao/, nunca em save/ nem em jogo/).
static void apagarPastaRecursivo(const std::wstring& pasta) {
    WIN32_FIND_DATAW fd;
    HANDLE busca = FindFirstFileW((pasta + L"\\*").c_str(), &fd);
    if (busca != INVALID_HANDLE_VALUE) {
        do {
            std::wstring nome = fd.cFileName;
            if (nome == L"." || nome == L"..") continue;
            std::wstring caminho = pasta + L"\\" + nome;
            if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)
                apagarPastaRecursivo(caminho);
            else
                DeleteFileW(caminho.c_str());
        } while (FindNextFileW(busca, &fd));
        FindClose(busca);
    }
    RemoveDirectoryW(pasta.c_str());
}

// Arquivos locais de jogo/ que não estão no manifesto: saíram
// do jogo numa versão nova e devem sair da instalação também
// (com backup, como todo o resto). Fora de jogo/ nada é
// removido: Jogo.exe/update.exe sempre existem no manifesto.
static void listarLocaisJogo(const std::wstring& pasta,
                             const std::string& prefixo,
                             std::vector<std::string>& out) {
    WIN32_FIND_DATAW fd;
    HANDLE busca = FindFirstFileW((pasta + L"\\*").c_str(), &fd);
    if (busca == INVALID_HANDLE_VALUE) return;
    do {
        std::wstring nome = fd.cFileName;
        if (nome == L"." || nome == L"..") continue;
        std::string rel = prefixo + "/" + wideToUtf8(nome);
        if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)
            listarLocaisJogo(pasta + L"\\" + nome, rel, out);
        else
            out.push_back(rel);
    } while (FindNextFileW(busca, &fd));
    FindClose(busca);
}

static bool jogoAberto() {
    HANDLE mutex = OpenMutexW(SYNCHRONIZE, FALSE,
                              L"PokemonTCGJogoPessoalMutex");
    if (!mutex) return false;
    CloseHandle(mutex);
    return true;
}

// Espera o Jogo.exe fechar. Com --pid, espera aquele processo
// (limite de 2 min: o shell fecha sozinho logo após chamar).
// No uso direto, espera o jogador fechar o jogo, sem limite
// (fechar esta janela cancela). Retorna false se não fechou.
static bool esperarJogoFechar(bool& estavaAberto) {
    estavaAberto = false;
    if (g_pidJogo) {
        HANDLE processo = OpenProcess(SYNCHRONIZE, FALSE, g_pidJogo);
        if (!processo) return true;  // já fechou
        estavaAberto = true;
        DWORD espera = WaitForSingleObject(processo, 120000);
        CloseHandle(processo);
        return espera == WAIT_OBJECT_0;
    }
    if (!jogoAberto()) return true;
    estavaAberto = true;
    status(L"Baixado. Feche o jogo para concluir a atualização…");
    while (jogoAberto()) {
        if (g_cancelar) return false;
        Sleep(400);
    }
    return true;
}

static void reabrirJogo() {
    if (g_semReabrir) return;
    std::wstring exe = g_pasta + L"\\Jogo.exe";
    ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr,
                  g_pasta.c_str(), SW_SHOWNORMAL);
}

struct ItemAplicado {
    std::string caminho;
    bool existia = false;   // havia arquivo antes (tem backup)
    bool removido = false;  // saiu da instalação (backup = original)
};

// Desfaz o que já foi aplicado, do último p/ o primeiro.
static void desfazer(const std::vector<ItemAplicado>& aplicados,
                     const std::wstring& pastaBackup) {
    for (auto it = aplicados.rbegin(); it != aplicados.rend(); ++it) {
        std::wstring destino = caminhoLocal(g_pasta, it->caminho);
        std::wstring backup = caminhoLocal(pastaBackup, it->caminho);
        if (it->existia || it->removido) {
            criarPastasPai(destino);
            MoveFileExW(backup.c_str(), destino.c_str(),
                        MOVEFILE_REPLACE_EXISTING |
                        MOVEFILE_WRITE_THROUGH);
        } else {
            DeleteFileW(destino.c_str());
        }
    }
}

static int executar() {
    std::wstring pastaTmp = g_pasta + L"\\.atualizacao";
    std::wstring pastaBaixados = pastaTmp + L"\\baixados";
    std::wstring pastaBackup = pastaTmp + L"\\backup";
    bool jogoEstavaAberto = g_pidJogo != 0;
    auto falhar = [&](const std::wstring& mensagem,
                      bool reabrir) -> int {
        apagarPastaRecursivo(pastaBaixados);
        if (reabrir && jogoEstavaAberto) reabrirJogo();
        MessageBoxW(g_janela, mensagem.c_str(),
                    L"Atualização do PokéTCGuin",
                    MB_OK | MB_ICONERROR);
        return 1;
    };

    status(L"Procurando atualização…");
    Manifest manifest;
    std::string erro;
    if (!baixarManifest(manifest, erro)) {
        return falhar(L"Não consegui verificar a atualização.\n\n" +
                          utf8ToWide(erro) +
                          L"\n\nConfira a internet e tente de novo.",
                      true);
    }
    std::string versaoInstalada = versaoLocal(g_pasta);
    if (!g_forcar && !versaoInstalada.empty() &&
        compararVersoes(manifest.versao, versaoInstalada) < 0) {
        return falhar(
            L"A versão publicada (v" + utf8ToWide(manifest.versao) +
                L") é mais antiga que a instalada (v" +
                utf8ToWide(versaoInstalada) +
                L"). Nada foi alterado.",
            true);
    }

    Diferenca dif = compararComLocal(g_pasta, manifest);
    std::set<std::string> noManifest;
    for (const auto& arq : manifest.arquivos)
        noManifest.insert(arq.caminho);
    std::vector<std::string> locais;
    listarLocaisJogo(g_pasta + L"\\jogo", "jogo", locais);
    std::vector<std::string> removidos;
    for (const auto& rel : locais) {
        // Só remove o que passaria na mesma lista fechada.
        // jogo/beta test/** local nunca é apagado nem trocado.
        if (!noManifest.count(rel) && caminhoPermitido(rel) &&
            !caminhoIgnorado(rel))
            removidos.push_back(rel);
    }

    if (dif.alterados.empty() && removidos.empty()) {
        // Já atualizado: registra o manifesto local (instalações
        // de zip antigo não têm) e abre o jogo.
        writeFileAtomic(g_pasta + L"\\atualizacao.json", manifest.bruto);
        status(L"Você já está na versão mais recente (v" +
               utf8ToWide(manifest.versao) + L"). Abrindo o jogo…");
        progresso(100);
        Sleep(900);
        reabrirJogo();
        return 0;
    }

    // Baixa e confere tudo ANTES de encostar na instalação:
    // se a rede cair no meio, o jogo continua como estava.
    apagarPastaRecursivo(pastaBaixados);
    CreateDirectoryW(pastaTmp.c_str(), nullptr);
    CreateDirectoryW(pastaBaixados.c_str(), nullptr);
    long long baixado = 0;
    for (const auto& arq : dif.alterados) {
        if (g_cancelar) {
            apagarPastaRecursivo(pastaBaixados);
            if (jogoEstavaAberto) {
                // Chamado pelo jogo, que está fechando: espera
                // ele sair e reabre a versão atual.
                for (int i = 0; i < 25 && jogoAberto(); ++i)
                    Sleep(200);
                if (!jogoAberto()) reabrirJogo();
            }
            return 2;
        }
        status(L"Baixando v" + utf8ToWide(manifest.versao) + L": " +
               utf8ToWide(arq.caminho));
        bool ok = false;
        for (int tentativa = 0; tentativa < 2 && !ok; ++tentativa) {
            std::string caminho = arq.caminho;
            if (tentativa > 0) {
                // 2ª tentativa furando o cache do CDN: a cópia
                // guardada pode ser a do arquivo anterior.
                caminho += "?t=" +
                    std::to_string((long long)time(nullptr));
                Sleep(800);
            }
            ResultadoDownload r = baixarDoRepo(caminho, arq.tamanho);
            if (!r.ok) continue;
            if ((long long)r.dados.size() != arq.tamanho) continue;
            std::string hex;
            if (!sha256Hex(r.dados.data(), r.dados.size(), hex) ||
                hex != arq.sha256) continue;
            std::wstring destino =
                caminhoLocal(pastaBaixados, arq.caminho);
            criarPastasPai(destino);
            ok = writeFileAtomic(destino, r.dados);
        }
        if (!ok) {
            return falhar(
                L"Falha ao baixar " + utf8ToWide(arq.caminho) +
                    L".\n\nNada foi alterado; tente de novo.",
                true);
        }
        baixado += arq.tamanho;
        if (dif.bytes > 0)
            progresso((int)(baixado * 100 / dif.bytes));
    }

    // Só agora espera o jogo fechar: download pronto, a troca
    // em si leva segundos.
    bool estavaAberto = false;
    if (!esperarJogoFechar(estavaAberto)) {
        apagarPastaRecursivo(pastaBaixados);
        if (g_cancelar) return 2;  // jogador desistiu, jogo segue aberto
        return falhar(
            L"O jogo não fechou, então nada foi alterado.\n\n"
            L"Feche o jogo e abra o update.exe de novo.",
            false);
    }
    jogoEstavaAberto = jogoEstavaAberto || estavaAberto;

    // Aplica com backup: cada arquivo atual é copiado p/
    // .atualizacao/backup/ antes da troca; removidos são
    // movidos p/ lá. Qualquer falha desfaz tudo.
    g_aplicando = true;
    status(L"Aplicando a atualização…");
    progresso(100);
    apagarPastaRecursivo(pastaBackup);
    CreateDirectoryW(pastaBackup.c_str(), nullptr);
    std::vector<ItemAplicado> aplicados;
    auto aplicarFalhou = [&](const std::string& caminho) -> int {
        desfazer(aplicados, pastaBackup);
        g_aplicando = false;
        return falhar(
            L"Falha ao aplicar " + utf8ToWide(caminho) +
                L".\n\nA versão anterior foi restaurada.",
            true);
    };
    for (const auto& rel : removidos) {
        std::wstring origem = caminhoLocal(g_pasta, rel);
        std::wstring backup = caminhoLocal(pastaBackup, rel);
        criarPastasPai(backup);
        if (!MoveFileExW(origem.c_str(), backup.c_str(),
                         MOVEFILE_REPLACE_EXISTING |
                         MOVEFILE_WRITE_THROUGH))
            return aplicarFalhou(rel);
        aplicados.push_back({rel, true, true});
    }
    for (const auto& arq : dif.alterados) {
        std::wstring destino = caminhoLocal(g_pasta, arq.caminho);
        std::wstring backup = caminhoLocal(pastaBackup, arq.caminho);
        std::wstring novo = caminhoLocal(pastaBaixados, arq.caminho);
        bool existia =
            GetFileAttributesW(destino.c_str()) != INVALID_FILE_ATTRIBUTES;
        if (existia) {
            criarPastasPai(backup);
            if (!CopyFileW(destino.c_str(), backup.c_str(), FALSE))
                return aplicarFalhou(arq.caminho);
        }
        criarPastasPai(destino);
        if (!MoveFileExW(novo.c_str(), destino.c_str(),
                         MOVEFILE_REPLACE_EXISTING |
                         MOVEFILE_WRITE_THROUGH))
            return aplicarFalhou(arq.caminho);
        aplicados.push_back({arq.caminho, existia, false});
    }
    // Confere o que ficou no disco; divergiu, desfaz.
    for (const auto& arq : dif.alterados) {
        std::string hex;
        long long tamanho = -1;
        if (!sha256Arquivo(caminhoLocal(g_pasta, arq.caminho), hex,
                           &tamanho) ||
            tamanho != arq.tamanho || hex != arq.sha256)
            return aplicarFalhou(arq.caminho);
    }
    g_aplicando = false;

    // Registra a versão instalada + guarda o backup da anterior
    // (só os downloads temporários saem). save/ não foi tocado.
    writeFileAtomic(g_pasta + L"\\atualizacao.json", manifest.bruto);
    std::string info = "{\"versaoAnterior\":\"" + versaoInstalada +
        "\",\"versaoNova\":\"" + manifest.versao +
        "\",\"arquivosAlterados\":" +
        std::to_string(dif.alterados.size()) +
        ",\"arquivosRemovidos\":" + std::to_string(removidos.size()) +
        "}\n";
    writeFileAtomic(pastaTmp + L"\\info.json", info);
    apagarPastaRecursivo(pastaBaixados);

    status(L"Atualizado para a v" + utf8ToWide(manifest.versao) +
           L". Abrindo o jogo…");
    Sleep(700);
    reabrirJogo();
    return 0;
}

static DWORD WINAPI threadTrabalho(LPVOID) {
    int codigo = executar();
    if (g_janela) PostMessageW(g_janela, WM_FIM, (WPARAM)codigo, 0);
    return 0;
}

static LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp,
                                LPARAM lp) {
    if (msg == WM_STATUS) {
        std::wstring* texto = (std::wstring*)lp;
        SetWindowTextW(g_texto, texto->c_str());
        delete texto;
        return 0;
    }
    if (msg == WM_PROGRESSO) {
        SendMessageW(g_barra, PBM_SETPOS, wp, 0);
        return 0;
    }
    if (msg == WM_FIM) {
        DestroyWindow(hwnd);
        PostQuitMessage((int)wp);
        return 0;
    }
    if (msg == WM_CLOSE) {
        // No meio da aplicação não fecha: a troca termina (ou
        // desfaz) antes. Antes disso, fechar cancela.
        if (g_aplicando) return 0;
        g_cancelar = true;
        SetWindowTextW(g_texto, L"Cancelando…");
        return 0;  // a thread encerra e manda WM_FIM
    }
    if (msg == WM_DESTROY) return 0;
    return DefWindowProcW(hwnd, msg, wp, lp);
}

static std::wstring pastaDoExe() {
    wchar_t exePath[MAX_PATH];
    GetModuleFileNameW(nullptr, exePath, MAX_PATH);
    std::wstring pasta = exePath;
    size_t barra = pasta.find_last_of(L"\\/");
    if (barra != std::wstring::npos) pasta = pasta.substr(0, barra);
    return pasta;
}

static bool mesmaPasta(const std::wstring& a, const std::wstring& b) {
    auto normalizar = [](std::wstring s) {
        std::replace(s.begin(), s.end(), L'/', L'\\');
        while (s.size() > 3 && s.back() == L'\\') s.pop_back();
        for (auto& c : s) c = (wchar_t)towlower(c);
        return s;
    };
    return normalizar(a) == normalizar(b);
}

// O update.exe pode estar na lista de arquivos trocados, e um
// executável rodando não sobrescreve a si mesmo: copia-se p/
// %TEMP% e continua de lá (a cópia temporária some na próxima
// limpeza do Windows; o backup em .atualizacao/ é o que fica).
static bool relancarDoTemporario(int argc, wchar_t** argv) {
    wchar_t temp[MAX_PATH];
    DWORD n = GetTempPathW(MAX_PATH, temp);
    if (n == 0 || n >= MAX_PATH) return false;
    std::wstring pastaTemp = std::wstring(temp) +
        L"PokéTCGuin-atualizacao-" +
        std::to_wstring(GetCurrentProcessId());
    CreateDirectoryW(pastaTemp.c_str(), nullptr);
    std::wstring copia = pastaTemp + L"\\update.exe";
    wchar_t exePath[MAX_PATH];
    GetModuleFileNameW(nullptr, exePath, MAX_PATH);
    if (!CopyFileW(exePath, copia.c_str(), FALSE)) return false;
    std::wstring args = L"\"" + copia + L"\" --temporario --pasta \"" +
        g_pasta + L"\"";
    if (g_pidJogo) args += L" --pid " + std::to_wstring(g_pidJogo);
    if (g_forcar) args += L" --forcar";
    if (g_semReabrir) args += L" --sem-reabrir";
    (void)argc; (void)argv;
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    PROCESS_INFORMATION pi{};
    std::vector<wchar_t> linha(args.begin(), args.end());
    linha.push_back(L'\0');
    if (!CreateProcessW(copia.c_str(), linha.data(), nullptr, nullptr,
                        FALSE, 0, nullptr, nullptr, &si, &pi))
        return false;
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return true;
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int) {
    int argc = 0;
    wchar_t** argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    bool temporario = false;
    g_pasta = pastaDoExe();
    for (int i = 1; i < argc; ++i) {
        std::wstring arg = argv[i];
        if (arg == L"--pasta" && i + 1 < argc) g_pasta = argv[++i];
        else if (arg == L"--pid" && i + 1 < argc)
            g_pidJogo = (DWORD)_wtol(argv[++i]);
        else if (arg == L"--temporario") temporario = true;
        else if (arg == L"--forcar") g_forcar = true;
        else if (arg == L"--sem-reabrir") g_semReabrir = true;
    }
    while (g_pasta.size() > 3 && g_pasta.back() == L'\\')
        g_pasta.pop_back();

    if (!temporario && mesmaPasta(pastaDoExe(), g_pasta)) {
        if (relancarDoTemporario(argc, argv)) return 0;
        // Sem conseguir copiar, segue daqui: se o update.exe
        // precisar trocar, a aplicação falha e desfaz tudo.
    }

    // Um atualizador por vez (a cópia temporária espera a
    // original sair, por isso a retentativa curta).
    HANDLE mutex = nullptr;
    for (int i = 0; i < 25; ++i) {
        mutex = CreateMutexW(nullptr, TRUE,
                             L"PokéTCGuinAtualizacaoMutex");
        if (mutex && GetLastError() != ERROR_ALREADY_EXISTS) break;
        if (mutex) CloseHandle(mutex);
        mutex = nullptr;
        Sleep(200);
    }
    if (!mutex) {
        MessageBoxW(nullptr,
                    L"Já há uma atualização em andamento.",
                    L"Atualização do PokéTCGuin",
                    MB_OK | MB_ICONINFORMATION);
        return 0;
    }

    INITCOMMONCONTROLSEX icc{sizeof(icc), ICC_PROGRESS_CLASS};
    InitCommonControlsEx(&icc);
    HICON icone = (HICON)LoadImageW(hInst, MAKEINTRESOURCEW(1),
        IMAGE_ICON, GetSystemMetrics(SM_CXICON),
        GetSystemMetrics(SM_CYICON), LR_DEFAULTCOLOR);
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = wndProc;
    wc.hInstance = hInst;
    wc.hIcon = icone;
    wc.hIconSm = icone;
    wc.hCursor = LoadCursorW(nullptr, MAKEINTRESOURCEW(32512));
    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wc.lpszClassName = L"PokéTCGuinAtualizacao";
    RegisterClassExW(&wc);
    int largura = 460, altura = 170;
    int x = std::max(0, (GetSystemMetrics(SM_CXSCREEN) - largura) / 2);
    int y = std::max(0, (GetSystemMetrics(SM_CYSCREEN) - altura) / 2);
    g_janela = CreateWindowW(wc.lpszClassName,
        L"Atualização do PokéTCGuin", WS_OVERLAPPED | WS_CAPTION |
        WS_SYSMENU, x, y, largura, altura, nullptr, nullptr,
        hInst, nullptr);
    g_texto = CreateWindowW(L"STATIC", L"Procurando atualização…",
        WS_CHILD | WS_VISIBLE, 20, 20, largura - 40, 60,
        g_janela, nullptr, hInst, nullptr);
    g_barra = CreateWindowW(PROGRESS_CLASSW, nullptr,
        WS_CHILD | WS_VISIBLE, 20, 95, largura - 40, 22,
        g_janela, nullptr, hInst, nullptr);
    SendMessageW(g_barra, PBM_SETRANGE, 0, MAKELPARAM(0, 100));
    ShowWindow(g_janela, SW_SHOW);
    UpdateWindow(g_janela);

    HANDLE thread = CreateThread(nullptr, 0, threadTrabalho, nullptr,
                                 0, nullptr);
    if (thread) CloseHandle(thread);

    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    return (int)msg.wParam;
}
