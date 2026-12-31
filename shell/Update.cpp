// update.exe — atualizador separado do PokéTCGuin, básico e
// funcional: janela simples de progresso (sem launcher
// completo/informativo por enquanto), ícone/metadados/
// manifesto próprios (shell/Update.rc + shell/Update.manifest).
//
// Papel isolado: o Jogo.exe só verifica se há versão nova
// (respeitando o rádio nunca/perguntar/automática das
// Configurações) e chama este executável, fechando em
// seguida; quem baixa e aplica é só o update.exe. Clicado
// direto, ele faz o mesmo caminho sozinho: verifica no
// GitHub, baixa só os arquivos de dados de jogo/ que
// mudaram e os executáveis novos (Jogo.exe e update.exe)
// p/ a pasta de espera (.atualizacao/espera/), confere
// tamanho + SHA-256 antes de trocar, troca o Jogo.exe com
// o jogo fechado (backup/rollback em .atualizacao/),
// deixa o update.exe novo na espera — quem move p/ a raiz
// removendo o antigo é o Jogo, ao abrir —, preserva save/,
// ignora jogo/beta test/ e, ao fim, abre o Jogo.exe. Não lê
// save/perfil.json nem decide modo: isso é do jogo.
//
// O que ele NÃO faz, de propósito: não se copia p/ %TEMP% e
// nunca substitui a si mesmo rodando (o update novo fica em
// .atualizacao/espera/update.exe e o Jogo move p/ a raiz ao
// abrir; na v0.17.4, bootstrap, o update novo vai embutido
// no Jogo.exe porque o update da v0.17.2 rejeita
// "update.exe" no manifesto). Também não aplica nada com o jogo
// aberto. Se a versão nova exige um atualizador mais novo
// ("shellVersao" do manifesto maior que a compilada), ele
// explica a etapa manual segura (zip da release no GitHub,
// extrair por cima mantendo save/). A lógica de
// manifesto/download/aplicação é a compartilhada de
// shell/atualizacao_comum.h; aqui fica só a janela simples.
//
// Recompilar (cross-compile mingw, sem packer; o .rc vira
// objeto com windres antes, porque o clang do llvm-mingw
// não compila .rc direto):
//   x86_64-w64-mingw32-windres shell/Update.rc -O coff \
//     -o /tmp/Update-rc.o
//   x86_64-w64-mingw32-g++ -std=c++17 -O2 -municode \
//     -Wl,--subsystem,windows -static -s -o update.exe \
//     shell/Update.cpp /tmp/Update-rc.o \
//     -lshell32 -luser32 -lgdi32 -ladvapi32 -lwinhttp \
//     -lbcrypt
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <windows.h>
#include <shellapi.h>
#include <string>
#include <vector>
#include <algorithm>
#include "atualizacao_comum.h"

static std::wstring g_exeDir;
static HWND g_janela = nullptr;
static HWND g_texto = nullptr;
static HWND g_botao = nullptr;
static DWORD g_aguardarPid = 0;

static const UINT WM_STATUS = WM_APP + 11;
static const UINT_PTR TIMER_ABRIR = 3;

// Estado mostrado na janela simples. A thread de trabalho
// posta cópias novas; a thread da janela guarda a atual.
struct EstadoUi {
    std::wstring status = L"Procurando atualização…";
    std::wstring detalhe;
    int percentual = -1;      // -1 = sem percentual
    std::wstring botao;       // vazio = sem botão
    bool terminado = false;
    bool acaoAbrirJogo = true;  // botão abre o jogo ou só fecha
    bool abrirSozinho = false;  // sucesso/já atualizado
};
static EstadoUi g_estado;

static void mostrarEstado(const EstadoUi& novo) {
    g_estado = novo;
    std::wstring texto = g_estado.status;
    if (!g_estado.detalhe.empty())
        texto += L"\n\n" + g_estado.detalhe;
    if (g_estado.percentual >= 0)
        texto += L"\n\n" + std::to_wstring(g_estado.percentual) +
            L"%";
    if (g_texto) SetWindowTextW(g_texto, texto.c_str());
    if (g_botao) {
        SetWindowTextW(g_botao, g_estado.botao.c_str());
        ShowWindow(g_botao,
                   g_estado.terminado && !g_estado.botao.empty()
                       ? SW_SHOW : SW_HIDE);
    }
    if (g_estado.terminado && g_estado.abrirSozinho && g_janela)
        SetTimer(g_janela, TIMER_ABRIR, 1600, nullptr);
}

// Chamado da thread de trabalho.
static void postarEstado(const EstadoUi& estado) {
    if (g_janela)
        PostMessageW(g_janela, WM_STATUS, 0,
                     (LPARAM)new EstadoUi(estado));
}

static EstadoUi estadoFinal(const std::wstring& status,
                            const std::wstring& detalhe,
                            const std::wstring& botao,
                            bool abrirSozinho = false) {
    EstadoUi e;
    e.status = status;
    e.detalhe = detalhe;
    e.percentual = 100;
    e.botao = botao;
    e.terminado = true;
    e.abrirSozinho = abrirSozinho;
    return e;
}

static bool abrirJogo() {
    std::wstring exe = g_exeDir + L"\\" +
        atualizacao::kNomeJogoExe;
    if (GetFileAttributesW(exe.c_str()) ==
            INVALID_FILE_ATTRIBUTES) {
        EstadoUi e = estadoFinal(
            L"Não achei o Jogo.exe",
            L"O Jogo.exe precisa estar na mesma pasta do "
            L"update.exe. Nada foi alterado no seu save/.",
            L"Fechar");
        e.acaoAbrirJogo = false;
        mostrarEstado(e);
        return false;
    }
    std::wstring args = L"\"" + exe + L"\"";
    STARTUPINFOW si{};
    si.cb = sizeof(si);
    PROCESS_INFORMATION pi{};
    std::vector<wchar_t> linha(args.begin(), args.end());
    linha.push_back(L'\0');
    if (!CreateProcessW(exe.c_str(), linha.data(), nullptr,
                        nullptr, FALSE, 0, nullptr,
                        g_exeDir.c_str(), &si, &pi)) {
        EstadoUi e = estadoFinal(
            L"Não consegui abrir o jogo",
            L"Abra o Jogo.exe na mão, na mesma pasta do "
            L"update.exe.",
            L"Fechar");
        e.acaoAbrirJogo = false;
        mostrarEstado(e);
        return false;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return true;
}

// Botão do fim: abre o Jogo.exe e fecha; nos casos em que o
// jogo já está aberto ou não foi achado, só fecha.
static void acaoBotao() {
    if (!g_estado.terminado) return;
    KillTimer(g_janela, TIMER_ABRIR);
    if (g_estado.acaoAbrirJogo && !abrirJogo()) return;
    DestroyWindow(g_janela);
}

// ---------- Trabalho: verificar, baixar, aplicar ----------
static void progressoDownload(void*, const std::string& arquivo,
                              long long baixado, long long total) {
    EstadoUi e;
    e.status = L"Baixando a atualização…";
    e.detalhe = atualizacao::utf8ToWide(arquivo);
    e.percentual = total > 0
        ? (int)std::min<long long>(100, baixado * 100 / total)
        : -1;
    postarEstado(e);
}

static DWORD WINAPI threadTrabalho(LPVOID) {
    if (g_aguardarPid) {
        // Chamado pelo Jogo.exe: espera ele fechar de verdade
        // antes de encostar nos arquivos de jogo/.
        EstadoUi e;
        e.status = L"Fechando o jogo…";
        postarEstado(e);
        HANDLE anterior = OpenProcess(SYNCHRONIZE, FALSE,
                                      g_aguardarPid);
        if (anterior) {
            WaitForSingleObject(anterior, 30000);
            CloseHandle(anterior);
        }
    }
    HANDLE jogoAberto = OpenMutexW(SYNCHRONIZE, FALSE,
                                   atualizacao::kMutexJogo);
    if (jogoAberto) {
        CloseHandle(jogoAberto);
        EstadoUi e = estadoFinal(
            L"O jogo está aberto",
            L"Feche o jogo e abra o update.exe de novo, ou "
            L"atualize pelas Configurações do próprio jogo.",
            L"Fechar");
        e.acaoAbrirJogo = false;
        postarEstado(e);
        return 0;
    }

    EstadoUi procurando;
    procurando.status = L"Procurando atualização…";
    procurando.detalhe = L"Conferindo a versão no GitHub.";
    postarEstado(procurando);

    atualizacao::Manifest manifest;
    std::string erro;
    if (!atualizacao::baixarManifest(manifest, erro)) {
        postarEstado(estadoFinal(
            L"Não consegui procurar atualização",
            atualizacao::utf8ToWide(erro) +
                L"\nNada foi alterado; a versão atual continua "
                L"funcionando.",
            L"Abrir o jogo"));
        return 0;
    }

    EstadoUi verificando;
    verificando.status = L"Verificando os arquivos…";
    verificando.detalhe = L"Versão v" +
        atualizacao::utf8ToWide(manifest.versao) +
        L" encontrada. Conferindo o que mudou.";
    postarEstado(verificando);

    atualizacao::InfoAplicacao info =
        atualizacao::aplicarAtualizacao(g_exeDir, manifest,
                                        progressoDownload,
                                        nullptr);
    std::wstring versao = atualizacao::utf8ToWide(info.versao);
    switch (info.resultado) {
    case atualizacao::ResultadoAplicacao::Aplicado:
        postarEstado(estadoFinal(
            L"Atualizado para a v" + versao,
            std::to_wstring(info.arquivosAlterados) +
                L" arquivo(s) atualizado(s)" +
                (info.jogoExeAtualizado
                     ? L", incluindo o Jogo.exe novo"
                     : L"") +
                (info.updateExePendente
                     ? L". O atualizador novo entra ao abrir "
                       L"o jogo"
                     : L"") +
                L". Seu save/ não foi tocado. Abrindo o jogo…",
            L"Abrir o jogo", true));
        break;
    case atualizacao::ResultadoAplicacao::JaAtualizado:
        postarEstado(estadoFinal(
            L"Você já está na versão mais recente",
            L"Versão v" + versao + L". Abrindo o jogo…",
            L"Abrir o jogo", true));
        break;
    case atualizacao::ResultadoAplicacao::ShellNovoNecessario:
        // Atualizador novo só pela etapa manual: ele não
        // troca a si mesmo.
        postarEstado(estadoFinal(
            L"A v" + versao + L" precisa de um atualizador novo",
            L"Baixe o zip da versão nova nas releases do "
            L"GitHub (github.com/GuinSpace/PokeTCGuin/"
            L"releases/latest) e extraia por cima desta "
            L"pasta, mantendo a sua pasta save/. Depois "
            L"disso, a atualização volta a ser automática.",
            L"Abrir o jogo"));
        break;
    case atualizacao::ResultadoAplicacao::VersaoMaisAntiga:
        postarEstado(estadoFinal(
            L"Nada para atualizar",
            L"A versão publicada é mais antiga que a "
            L"instalada. Nada foi alterado.",
            L"Abrir o jogo"));
        break;
    default:
        postarEstado(estadoFinal(
            L"Não consegui atualizar",
            atualizacao::utf8ToWide(info.erro) +
                (info.erro.find("INCOMPLETA") == std::string::npos
                    ? L"\nNada foi alterado; a versão atual "
                      L"continua funcionando."
                    : L"\nFeche o jogo e abra o update.exe "
                      L"de novo para ele se corrigir."),
            L"Abrir o jogo"));
        break;
    }
    return 0;
}

static LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp,
                                LPARAM lp) {
    if (msg == WM_STATUS) {
        EstadoUi* novo = (EstadoUi*)lp;
        mostrarEstado(*novo);
        delete novo;
        return 0;
    }
    if (msg == WM_TIMER && wp == TIMER_ABRIR) {
        KillTimer(hwnd, TIMER_ABRIR);
        if (g_estado.terminado && g_estado.abrirSozinho)
            acaoBotao();
        return 0;
    }
    if (msg == WM_COMMAND && LOWORD(wp) == 1001) {
        acaoBotao();
        return 0;
    }
    // Fechar no meio não cancela a troca (ela desfaz sozinha
    // em caso de falha); a janela sai quando terminar ou
    // pelo botão. Depois de terminado, fechar só fecha.
    if (msg == WM_CLOSE) {
        if (!g_estado.terminado) return 0;
        DestroyWindow(hwnd);
        return 0;
    }
    if (msg == WM_DESTROY) {
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int) {
    // Único argumento: --aguardar-pid N (chamado pelo
    // Jogo.exe, que fecha logo depois de chamar). Sem
    // argumentos é o clique direto no update.exe.
    {
        int argc = 0;
        wchar_t** argv = CommandLineToArgvW(GetCommandLineW(),
                                            &argc);
        for (int i = 1; argv && i < argc; ++i) {
            std::wstring arg = argv[i];
            if (arg == L"--aguardar-pid" && i + 1 < argc)
                g_aguardarPid = (DWORD)_wtol(argv[++i]);
        }
        if (argv) LocalFree(argv);
    }
    {
        wchar_t exePath[MAX_PATH];
        GetModuleFileNameW(nullptr, exePath, MAX_PATH);
        std::wstring caminho = exePath;
        size_t slash = caminho.find_last_of(L"\\/");
        g_exeDir = slash == std::wstring::npos
            ? caminho : caminho.substr(0, slash);
    }
    HANDLE mutex = CreateMutexW(nullptr, TRUE,
                                atualizacao::kMutexAtualizacao);
    if (mutex && GetLastError() == ERROR_ALREADY_EXISTS) {
        CloseHandle(mutex);
        MessageBoxW(nullptr,
            L"Já há uma atualização em andamento.",
            L"Atualização do PokéTCGuin",
            MB_OK | MB_ICONINFORMATION);
        return 1;
    }

    HMODULE user32 = GetModuleHandleW(L"user32.dll");
    auto setDpiContext = user32
        ? reinterpret_cast<BOOL (WINAPI*)(HANDLE)>(GetProcAddress(
              user32, "SetProcessDpiAwarenessContext"))
        : nullptr;
    if (!setDpiContext ||
        !setDpiContext(reinterpret_cast<HANDLE>(-4))) {
        SetProcessDPIAware();
    }

    HICON iconeGrande = (HICON)LoadImageW(
        hInst, MAKEINTRESOURCEW(1), IMAGE_ICON,
        GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON),
        LR_DEFAULTCOLOR);
    HICON iconePequeno = (HICON)LoadImageW(
        hInst, MAKEINTRESOURCEW(1), IMAGE_ICON,
        GetSystemMetrics(SM_CXSMICON),
        GetSystemMetrics(SM_CYSMICON), LR_DEFAULTCOLOR);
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
    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wc.lpszClassName = L"PokeTCGuinAtualizacao";
    RegisterClassExW(&wc);
    int largura = 480, altura = 240;
    int x = std::max(0, (GetSystemMetrics(SM_CXSCREEN) -
                         largura) / 2);
    int y = std::max(0, (GetSystemMetrics(SM_CYSCREEN) -
                         altura) / 2);
    g_janela = CreateWindowW(wc.lpszClassName,
        L"Atualização do PokéTCGuin",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU |
            WS_MINIMIZEBOX,
        x, y, largura, altura, nullptr, nullptr, hInst,
        nullptr);
    g_texto = CreateWindowW(L"STATIC",
        L"Procurando atualização…",
        WS_CHILD | WS_VISIBLE, 20, 20, largura - 40, 130,
        g_janela, nullptr, hInst, nullptr);
    g_botao = CreateWindowW(L"BUTTON", L"Abrir o jogo",
        WS_CHILD | BS_PUSHBUTTON, 20, altura - 76, 180, 36,
        g_janela, (HMENU)(INT_PTR)1001, hInst, nullptr);
    ShowWindow(g_janela, SW_SHOW);
    UpdateWindow(g_janela);

    HANDLE thread = CreateThread(nullptr, 0, threadTrabalho,
                                 nullptr, 0, nullptr);
    if (thread) CloseHandle(thread);
    else {
        mostrarEstado(estadoFinal(
            L"Não consegui iniciar a atualização",
            L"Nada foi alterado.", L"Abrir o jogo"));
    }

    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    if (mutex) CloseHandle(mutex);
    return 0;
}
