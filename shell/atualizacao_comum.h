// Atualização pelo GitHub — dois executáveis, papéis separados
// e isolados um do outro:
//   * Jogo.exe (shell/Jogo.cpp): só VERIFICA (baixa o manifesto
//     e compara hashes, respeitando o rádio
//     nunca/perguntar/automática das Configurações) e, quando
//     é p/ atualizar, CHAMA o update.exe ao lado e fecha. Ele
//     nunca baixa nem aplica arquivo do jogo.
//   * update.exe (shell/Update.cpp): executável próprio,
//     básico, com janela simples de progresso. É quem
//     verifica de novo (não
//     confia no que o jogo viu), baixa e aplica — e no fim
//     abre o Jogo.exe. Clicado direto, faz o mesmo caminho.
// Os dois compartilham este header (manifesto, validação,
// download, hash, backup/rollback); nenhum dos dois se copia
// p/ %TEMP%. O update.exe baixa os executáveis novos (Jogo.exe
// e update.exe) p/ a pasta de espera (.atualizacao/espera/),
// confere tamanho + SHA-256 de cada um e, com o jogo fechado,
// troca o Jogo.exe com backup/rollback. O update.exe novo
// fica na espera: quem move .atualizacao/espera/update.exe
// p/ a raiz (removendo o antigo e limpando a espera) é o
// Jogo.exe, ao abrir — o update.exe NUNCA troca a si mesmo
// rodando. Bootstrap da v0.17.3: o update.exe da v0.17.2
// rejeita "update.exe" no manifesto, então o manifesto desta
// publicação lista só o Jogo.exe e o update.exe novo vai
// EMBUTIDO como recurso no Jogo.exe novo; ao abrir, se a
// espera estiver vazia e o update.exe da raiz for mais
// antigo, o Jogo grava o recurso na espera e faz a mesma
// troca (detalhe em shell/Jogo.cpp). A partir daí o caminho
// permanente é o do manifesto com os dois executáveis.
//
// Fonte única e fixa: o manifesto público atualizacao.json na
// raiz do repositório GuinSpace/PokeTCGuin (branch main), lido
// via raw.githubusercontent.com, gerado por
// tools/gerar-manifest-atualizacao.mjs. O manifesto lista cada
// arquivo distribuído com tamanho e SHA-256; só baixa/aplica o
// que mudou de verdade (hash local diferente), e cada download
// é conferido por tamanho + SHA-256 antes de encostar na
// instalação. O host é fixo no código: o manifesto não
// consegue mandar baixar de outro lugar.
//
// Escopo fechado de propósito: arquivos de dados do jogo
// ("jogo/**", com lista fechada de extensões) na lista
// "arquivos" e, na lista separada "executaveis", no máximo
// os DOIS executáveis da raiz: "Jogo.exe" e "update.exe"
// (cada um no máximo uma vez). DLL, .bat/.ps1 e qualquer
// outro executável não entram. O update.exe baixado nunca é
// aplicado pelo próprio update.exe rodando: ele fica em
// .atualizacao/espera/update.exe e o Jogo.exe move p/ a raiz
// ao abrir. Quando uma versão nova precisa de um
// atualizador mais novo que o compilado, o manifesto declara
// "shellVersao" maior que kVersaoShell e o jogo pede a etapa
// manual e segura (baixar o zip da release no GitHub e
// extrair por cima, mantendo save/). Qualquer outro caminho
// (save/, absoluto, "..", barra invertida, outro
// .exe/.dll/.bat...) invalida o manifesto inteiro — nada é
// aplicado pela metade a partir de uma lista suspeita. A
// pasta save/ nunca é lida nem tocada aqui: progresso do
// jogador não faz parte da atualização.
//
// Compatibilidade: "executaveis" vem ANTES de "arquivos" no
// JSON (o parser do shell 2.0.0 só procura "caminho" depois
// de "arquivos" e ignoraria a lista). O shell 2.1.0 (update
// da v0.17.2) aceita só "Jogo.exe" em "executaveis" e
// REJEITA o manifesto inteiro se "update.exe" entrar — por
// isso a v0.17.3 é o bootstrap: manifesto só com Jogo.exe,
// update novo embutido como recurso no Jogo.exe novo (ver
// shell/Jogo.cpp), e "shellVersao" mínima 2.1.0 p/ o shell
// 2.0.0 não aplicar só os dados e pular o bootstrap (ele
// pede o zip manual uma vez). Manifesto futuro com
// "update.exe" em "executaveis" declara "shellVersao"
// mínima 2.2.0 (kVersaoShellMinimaComUpdateExe): quem ainda
// não passou pelo bootstrap pede o zip manual, quem passou
// baixa os dois executáveis p/ a espera.
// Única exceção ignorada em silêncio: "jogo/beta test/**" —
// pasta de teste que pode existir no GitHub/local sem fazer
// parte da atualização (não baixa, não substitui, não apaga).
#pragma once
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <winsock2.h>
#include <windows.h>
#include <winhttp.h>
#include <bcrypt.h>
#include <string>
#include <vector>
#include <set>
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <ctime>

namespace atualizacao {

inline const wchar_t* kHost = L"raw.githubusercontent.com";
// Caminho base no raw: /<dono>/<repo>/<branch>/
inline const char* kBase = "/GuinSpace/PokeTCGuin/main/";
inline const long long kTamanhoMaxArquivo = 100LL * 1024 * 1024;
inline const long long kTamanhoMaxTotal = 512LL * 1024 * 1024;
// Versão do shell/mecanismo de atualização compilada nos
// executáveis (Jogo.exe e update.exe levam o mesmo valor). O
// manifesto declara a "shellVersao" mínima que a versão
// publicada exige; maior que esta = executável novo
// necessário = atualização manual pelo zip da release (o
// jogo avisa e não aplica nada sozinho). Subir este número
// quando o shell mudar de um jeito que versões antigas não
// acompanham; o gerador do manifesto lê o valor daqui.
// Histórico: 1.x = atualização dentro do próprio Jogo.exe
// (sem update.exe); 2.0.0 = update.exe separado e isolado
// que baixa/aplica só dados de jogo/** e reabre o jogo —
// instalação 1.x não tem esse update.exe, então a primeira
// versão 2.x chega pelo zip manual uma vez; 2.1.0 = o
// update.exe também baixa o Jogo.exe novo p/ a pasta de
// espera, confere tamanho + SHA-256 e troca com o jogo
// fechado (backup/rollback), mas ainda não troca a si mesmo;
// 2.2.0 = "executaveis" pode ter Jogo.exe E update.exe: o
// update.exe baixa os dois p/ a espera conferindo hash,
// troca o Jogo.exe com o jogo fechado, deixa o update novo
// na espera e abre o jogo, que ao abrir move o update novo
// p/ a raiz removendo o antigo (nunca o update troca a si
// mesmo rodando). A v0.17.3 é o bootstrap desse mecanismo
// (manifesto só com Jogo.exe + update embutido no Jogo).
inline const char* kVersaoShell = "2.2.0";
// Mínimo que o manifesto publicado declara em "shellVersao":
// o update.exe mais antigo que ainda consegue aplicar a
// publicação. Na v0.17.3 é 2.1.0 de propósito — o update da
// v0.17.2 (2.1.0) aplica dados + Jogo.exe novo e o bootstrap
// troca o update ao abrir o jogo; o shell 2.0.0, que
// ignoraria "executaveis" e aplicaria só os dados pulando o
// bootstrap, fica de fora e pede o zip manual uma vez. Só
// subir quando uma publicação realmente exigir o
// atualizador novo p/ os dados funcionarem.
inline const char* kVersaoShellMinimaManifesto = "2.1.0";
// Mínimo p/ manifesto que lista "update.exe" em
// "executaveis": só o shell 2.2.0 em diante sabe baixar o
// update novo p/ a espera (o 2.1.0 rejeita o manifesto, o
// 2.0.0 ignoraria a lista). O gerador usa este valor quando
// a publicação inclui o update.exe (--incluir-update-exe).
inline const char* kVersaoShellMinimaComUpdateExe = "2.2.0";

// Nomes fixos dos dois executáveis e dos mutexes de instância
// única, compartilhados p/ os papéis não divergirem: o jogo
// chama o update.exe pelo nome ao lado dele, o update.exe
// abre o Jogo.exe pelo nome ao lado dele e recusa aplicar
// com o jogo aberto (mutex do jogo presente).
inline const wchar_t* kNomeJogoExe = L"Jogo.exe";
inline const wchar_t* kNomeUpdateExe = L"update.exe";
inline const wchar_t* kMutexJogo = L"PokemonTCGJogoPessoalMutex";
inline const wchar_t* kMutexAtualizacao =
    L"PokeTCGuinAtualizacaoMutex";

struct ArquivoManifest {
    std::string caminho;   // "jogo/js/main.js", "Jogo.exe", ...
    std::string sha256;    // hex minúsculo, 64 chars
    long long tamanho = 0;
};

struct Manifest {
    std::string versao;       // ex.: "0.17.3"
    std::string shellVersao;  // shell mínimo exigido p/ aplicar
    bool shellVersaoDeclarada = false;  // manifesto antigo pode omitir
    std::string geradoEm;     // ISO, só p/ diagnóstico
    // Lista "executaveis" (antes de "arquivos" no JSON): no
    // máximo Jogo.exe e update.exe, cada um uma vez. O
    // update.exe baixado fica na espera p/ o Jogo mover ao
    // abrir — ele não troca a si mesmo rodando.
    bool temJogoExe = false;
    ArquivoManifest jogoExe;    // caminho sempre "Jogo.exe"
    bool temUpdateExe = false;
    ArquivoManifest updateExe;  // caminho sempre "update.exe"
    std::vector<ArquivoManifest> arquivos;  // só dados de jogo/**
    std::string bruto;     // JSON como baixado (grava local após aplicar)
};

inline std::wstring utf8ToWide(const std::string& s) {
    if (s.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(),
                                nullptr, 0);
    std::wstring w(n, 0);
    MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), &w[0], n);
    return w;
}

inline std::string wideToUtf8(const std::wstring& w) {
    if (w.empty()) return "";
    int n = WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(),
                                nullptr, 0, nullptr, nullptr);
    std::string s(n, 0);
    WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(), &s[0], n,
                        nullptr, nullptr);
    return s;
}

// Caminho do manifesto -> caminho local (com barras do Windows).
inline std::wstring caminhoLocal(const std::wstring& pasta,
                                 const std::string& caminho) {
    std::wstring rel = utf8ToWide(caminho);
    std::replace(rel.begin(), rel.end(), L'/', L'\\');
    return pasta + L"\\" + rel;
}

inline bool readFileBytes(const std::wstring& path, std::string& out) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ,
                           nullptr, OPEN_EXISTING,
                           FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    out.clear();
    char buf[65536];
    DWORD lidos = 0;
    bool ok = true;
    while (ReadFile(h, buf, sizeof(buf), &lidos, nullptr)) {
        if (lidos == 0) break;
        out.append(buf, lidos);
    }
    if (GetLastError() != ERROR_SUCCESS &&
        GetLastError() != ERROR_HANDLE_EOF) ok = false;
    CloseHandle(h);
    return ok;
}

inline bool writeFileAtomic(const std::wstring& path,
                            const std::string& data) {
    std::wstring tmp = path + L".tmp-atualizacao";
    HANDLE h = CreateFileW(tmp.c_str(), GENERIC_WRITE, 0, nullptr,
                           CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    size_t escrito = 0;
    bool ok = true;
    while (escrito < data.size()) {
        DWORD n = 0;
        DWORD pedaco =
            (DWORD)std::min<size_t>(data.size() - escrito, 1 << 20);
        if (!WriteFile(h, data.data() + escrito, pedaco, &n, nullptr) ||
            n == 0) {
            ok = false;
            break;
        }
        escrito += n;
    }
    if (ok) ok = FlushFileBuffers(h) != 0;
    CloseHandle(h);
    if (!ok) { DeleteFileW(tmp.c_str()); return false; }
    return MoveFileExW(tmp.c_str(), path.c_str(),
                       MOVEFILE_REPLACE_EXISTING |
                       MOVEFILE_WRITE_THROUGH) != 0;
}

// Cria todas as pastas pai de um arquivo (a pasta base já existe).
inline void criarPastasPai(const std::wstring& arquivo) {
    size_t pos = 0;
    while ((pos = arquivo.find(L'\\', pos)) != std::wstring::npos) {
        if (pos > 2)  // pula "C:" e a raiz
            CreateDirectoryW(arquivo.substr(0, pos).c_str(), nullptr);
        ++pos;
    }
}

// ---------- SHA-256 (BCrypt, Windows 7+) ----------
inline bool sha256Hex(const void* dados, size_t tamanho,
                      std::string& hex) {
    BCRYPT_ALG_HANDLE alg = nullptr;
    BCRYPT_HASH_HANDLE hash = nullptr;
    unsigned char resumo[32];
    bool ok = false;
    if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM,
                                    nullptr, 0) == 0 &&
        BCryptCreateHash(alg, &hash, nullptr, 0, nullptr, 0, 0) == 0 &&
        BCryptHashData(hash, (PUCHAR)dados, (ULONG)tamanho, 0) == 0 &&
        BCryptFinishHash(hash, resumo, sizeof(resumo), 0) == 0) {
        char buf[65];
        for (int i = 0; i < 32; ++i)
            sprintf(buf + i * 2, "%02x", resumo[i]);
        buf[64] = 0;
        hex = buf;
        ok = true;
    }
    if (hash) BCryptDestroyHash(hash);
    if (alg) BCryptCloseAlgorithmProvider(alg, 0);
    return ok;
}

inline bool sha256Arquivo(const std::wstring& path, std::string& hex,
                          long long* tamanhoOut = nullptr) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ,
                           nullptr, OPEN_EXISTING,
                           FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    BCRYPT_ALG_HANDLE alg = nullptr;
    BCRYPT_HASH_HANDLE hash = nullptr;
    bool ok = false;
    long long total = 0;
    if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM,
                                    nullptr, 0) == 0 &&
        BCryptCreateHash(alg, &hash, nullptr, 0, nullptr, 0, 0) == 0) {
        char buf[65536];
        DWORD lidos = 0;
        ok = true;
        while (ReadFile(h, buf, sizeof(buf), &lidos, nullptr)) {
            if (lidos == 0) break;
            total += lidos;
            if (BCryptHashData(hash, (PUCHAR)buf, lidos, 0) != 0) {
                ok = false;
                break;
            }
        }
        if (ok && GetLastError() != ERROR_SUCCESS &&
            GetLastError() != ERROR_HANDLE_EOF) ok = false;
        unsigned char resumo[32];
        if (ok && BCryptFinishHash(hash, resumo, sizeof(resumo), 0) == 0) {
            char hexBuf[65];
            for (int i = 0; i < 32; ++i)
                sprintf(hexBuf + i * 2, "%02x", resumo[i]);
            hexBuf[64] = 0;
            hex = hexBuf;
        } else {
            ok = false;
        }
    }
    if (hash) BCryptDestroyHash(hash);
    if (alg) BCryptCloseAlgorithmProvider(alg, 0);
    CloseHandle(h);
    if (ok && tamanhoOut) *tamanhoOut = total;
    return ok;
}

// ---------- Validação do manifesto ----------
// Só estes caminhos podem ser atualizados: arquivos de dados
// do jogo (jogo/**, extensão da lista fechada abaixo) e os
// dois executáveis da raiz (Jogo.exe e update.exe), na lista
// separada "executaveis". DLL, script do sistema
// (.bat/.ps1/.vbs...), save/ e qualquer outra coisa ficam
// fora por construção: não há como um manifesto (mesmo
// adulterado) apontar p/ dentro deles nem fazer o
// atualizador trocar a si mesmo rodando (o update novo fica
// na espera e o Jogo move ao abrir).
inline bool extensaoPermitida(const std::string& caminho) {
    size_t ponto = caminho.find_last_of('.');
    size_t barra = caminho.find_last_of('/');
    if (ponto == std::string::npos ||
        (barra != std::string::npos && ponto < barra))
        return false;
    std::string ext = caminho.substr(ponto);
    for (auto& c : ext) c = (char)tolower((unsigned char)c);
    static const char* permitidas[] = {
        ".html", ".css", ".js", ".json", ".png", ".jpg",
        ".jpeg", ".webp", ".svg", ".ico", ".ttf", ".woff",
        ".woff2", ".txt", ".webmanifest",
    };
    for (const char* e : permitidas)
        if (ext == e) return true;
    return false;
}

inline bool caminhoPermitido(const std::string& caminho) {
    if (caminho.rfind("jogo/", 0) != 0) return false;
    if (caminho.size() <= 5) return false;
    size_t inicio = 0;
    while (inicio < caminho.size()) {
        size_t barra = caminho.find('/', inicio);
        std::string segmento = caminho.substr(
            inicio, barra == std::string::npos
                        ? std::string::npos
                        : barra - inicio);
        if (segmento.empty() || segmento == "." || segmento == "..")
            return false;
        for (char c : segmento) {
            bool ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                      (c >= '0' && c <= '9') || c == '.' || c == '-' ||
                      c == '_';
            if (!ok) return false;
        }
        if (barra == std::string::npos) break;
        inicio = barra + 1;
    }
    return extensaoPermitida(caminho);
}

// Pasta de teste fora da atualização: se um dia existir no
// GitHub (e/ou na instalação), é ignorada por completo.
inline bool caminhoIgnorado(const std::string& caminho) {
    return caminho == "jogo/beta test" ||
           caminho.rfind("jogo/beta test/", 0) == 0;
}

inline bool sha256Valido(const std::string& s) {
    if (s.size() != 64) return false;
    for (char c : s) {
        bool ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
        if (!ok) return false;
    }
    return true;
}

// Extrai o valor string de "chave": "valor" a partir de `de`.
// Parser mínimo e tolerante a espaços: o formato é o do nosso
// gerador, e tudo que sai daqui ainda passa pela validação.
inline bool jsonString(const std::string& json, const char* chave,
                       size_t de, std::string& valor,
                       size_t* fimOut = nullptr) {
    std::string agulha = std::string("\"") + chave + "\"";
    size_t pos = json.find(agulha, de);
    if (pos == std::string::npos) return false;
    pos = json.find(':', pos + agulha.size());
    if (pos == std::string::npos) return false;
    pos = json.find('"', pos + 1);
    if (pos == std::string::npos) return false;
    size_t fim = pos + 1;
    valor.clear();
    while (fim < json.size() && json[fim] != '"') {
        if (json[fim] == '\\' && fim + 1 < json.size()) ++fim;
        valor += json[fim];
        ++fim;
    }
    if (fim >= json.size()) return false;
    if (fimOut) *fimOut = fim + 1;
    return true;
}

inline bool jsonInteiro(const std::string& json, const char* chave,
                        size_t de, size_t ate, long long& valor) {
    std::string agulha = std::string("\"") + chave + "\"";
    size_t pos = json.find(agulha, de);
    if (pos == std::string::npos || pos >= ate) return false;
    pos = json.find(':', pos + agulha.size());
    if (pos == std::string::npos || pos >= ate) return false;
    ++pos;
    while (pos < ate && (json[pos] == ' ' || json[pos] == '\t')) ++pos;
    if (pos >= ate || !isdigit((unsigned char)json[pos])) return false;
    valor = 0;
    while (pos < ate && isdigit((unsigned char)json[pos])) {
        valor = valor * 10 + (json[pos] - '0');
        if (valor > kTamanhoMaxTotal) return false;
        ++pos;
    }
    return true;
}

// Compara versões "x.y.z" (só números; sufixo é ignorado).
// Retorna -1, 0 ou 1.
inline int compararVersoes(const std::string& a, const std::string& b) {
    auto partes = [](const std::string& v) {
        std::vector<long> out;
        size_t i = 0;
        while (i < v.size()) {
            if (!isdigit((unsigned char)v[i])) break;
            long n = 0;
            while (i < v.size() && isdigit((unsigned char)v[i])) {
                n = n * 10 + (v[i] - '0');
                ++i;
            }
            out.push_back(n);
            if (i < v.size() && v[i] == '.') ++i;
            else break;
        }
        return out;
    };
    std::vector<long> pa = partes(a), pb = partes(b);
    size_t n = std::max(pa.size(), pb.size());
    for (size_t i = 0; i < n; ++i) {
        long va = i < pa.size() ? pa[i] : 0;
        long vb = i < pb.size() ? pb[i] : 0;
        if (va != vb) return va < vb ? -1 : 1;
    }
    return 0;
}

inline bool analisarManifest(const std::string& json, Manifest& out,
                             std::string& erro) {
    out = Manifest();
    out.bruto = json;
    if (!jsonString(json, "versao", 0, out.versao) ||
        out.versao.empty() ||
        !isdigit((unsigned char)out.versao[0])) {
        erro = "manifesto sem versao valida";
        return false;
    }
    // Compatibilidade: manifesto publicado antes do campo
    // shellVersao (ex.: v0.17.0 remoto) não exige shell mínimo.
    // Ausente é aceito como "0.0.0"; presente mas inválido continua erro.
    out.shellVersaoDeclarada =
        jsonString(json, "shellVersao", 0, out.shellVersao);
    if (!out.shellVersaoDeclarada) {
        out.shellVersao = "0.0.0";
    } else if (out.shellVersao.empty() ||
               !isdigit((unsigned char)out.shellVersao[0])) {
        erro = "manifesto sem shellVersao valida";
        return false;
    }
    jsonString(json, "geradoEm", 0, out.geradoEm);
    size_t pos = json.find("\"arquivos\"");
    if (pos == std::string::npos) {
        erro = "manifesto sem lista de arquivos";
        return false;
    }
    // "executaveis" (opcional): no máximo Jogo.exe e
    // update.exe (cada um uma vez), e sempre ANTES de
    // "arquivos". Fora de ordem, repetido ou qualquer outro
    // executável invalida tudo.
    size_t posExe = json.find("\"executaveis\"");
    if (posExe != std::string::npos) {
        if (posExe > pos) {
            erro = "executaveis depois de arquivos no manifesto";
            return false;
        }
        size_t cursor = posExe;
        while (true) {
            ArquivoManifest arq;
            size_t fimCaminho = 0;
            if (!jsonString(json, "caminho", cursor, arq.caminho,
                            &fimCaminho) ||
                fimCaminho > pos)
                break;
            size_t proximo = json.find("\"caminho\"", fimCaminho);
            size_t limite = proximo == std::string::npos ||
                                    proximo > pos
                                ? pos
                                : proximo;
            size_t fimSha = 0;
            if (!jsonString(json, "sha256", fimCaminho,
                            arq.sha256, &fimSha) ||
                fimSha > limite ||
                !jsonInteiro(json, "tamanho", fimCaminho, limite,
                             arq.tamanho)) {
                erro = "executavel do manifesto sem "
                       "sha256/tamanho: " + arq.caminho;
                return false;
            }
            if (arq.caminho != "Jogo.exe" &&
                arq.caminho != "update.exe") {
                erro = "executavel nao permitido no manifesto: " +
                       arq.caminho;
                return false;
            }
            if ((arq.caminho == "Jogo.exe" && out.temJogoExe) ||
                (arq.caminho == "update.exe" &&
                 out.temUpdateExe)) {
                erro = arq.caminho + " repetido no manifesto";
                return false;
            }
            if (!sha256Valido(arq.sha256)) {
                erro = "sha256 invalido no manifesto: " +
                       arq.caminho;
                return false;
            }
            if (arq.tamanho <= 0 ||
                arq.tamanho > kTamanhoMaxArquivo) {
                erro = "tamanho invalido no manifesto: " +
                       arq.caminho;
                return false;
            }
            if (arq.caminho == "Jogo.exe") {
                out.temJogoExe = true;
                out.jogoExe = arq;
            } else {
                out.temUpdateExe = true;
                out.updateExe = arq;
            }
            cursor = fimCaminho;
        }
    }
    long long total = 0;
    bool temIndex = false, temMain = false;
    while (true) {
        ArquivoManifest arq;
        size_t fimCaminho = 0;
        if (!jsonString(json, "caminho", pos, arq.caminho, &fimCaminho))
            break;
        if (caminhoIgnorado(arq.caminho)) {
            // jogo/beta test/**: nem baixa nem conta como
            // arquivo da atualização; o resto do manifesto
            // continua valendo normalmente.
            pos = fimCaminho;
            continue;
        }
        // sha256/tamanho têm que estar no mesmo objeto (antes do
        // próximo "caminho" ou do fim da lista).
        size_t proximo = json.find("\"caminho\"", fimCaminho);
        size_t limite = proximo == std::string::npos ? json.size()
                                                     : proximo;
        if (!jsonString(json, "sha256", fimCaminho, arq.sha256) ||
            !jsonInteiro(json, "tamanho", fimCaminho, limite,
                         arq.tamanho)) {
            erro = "arquivo do manifesto sem sha256/tamanho: " +
                   arq.caminho;
            return false;
        }
        if (!caminhoPermitido(arq.caminho)) {
            erro = "caminho nao permitido no manifesto: " + arq.caminho;
            return false;
        }
        if (!sha256Valido(arq.sha256)) {
            erro = "sha256 invalido no manifesto: " + arq.caminho;
            return false;
        }
        if (arq.tamanho < 0 || arq.tamanho > kTamanhoMaxArquivo) {
            erro = "tamanho invalido no manifesto: " + arq.caminho;
            return false;
        }
        total += arq.tamanho;
        if (total > kTamanhoMaxTotal) {
            erro = "manifesto grande demais";
            return false;
        }
        for (const auto& outro : out.arquivos) {
            if (outro.caminho == arq.caminho) {
                erro = "caminho repetido no manifesto: " + arq.caminho;
                return false;
            }
        }
        if (arq.caminho == "jogo/index.html") temIndex = true;
        if (arq.caminho == "jogo/js/main.js") temMain = true;
        out.arquivos.push_back(arq);
        pos = fimCaminho;
    }
    // Manifesto truncado/adulterado não pode virar "apaga metade
    // do jogo": sem os arquivos essenciais, nada é feito.
    if (out.arquivos.size() < 10 || !temIndex || !temMain) {
        erro = "manifesto incompleto";
        return false;
    }
    return true;
}

// ---------- Download HTTPS (WinHTTP) ----------
struct ResultadoDownload {
    bool ok = false;
    std::string dados;
    std::string etapa;   // sessao/conexao/requisicao/envio/resposta/leitura/fonte
    DWORD codigo = 0;
    DWORD statusHttp = 0;
};

// Baixa um caminho do repositório (relativo a kBase). O host é
// fixo: o manifesto não consegue mandar baixar de outro lugar.
inline ResultadoDownload baixarDoRepo(const std::string& caminhoRelativo,
                                      long long tamanhoMaximo) {
    ResultadoDownload r;
    // Defesa em profundidade: mesmo com host fixo, só o
    // manifesto, arquivos permitidos de jogo/** e os dois
    // executáveis da raiz são pedidos (a query ?t= de quebra
    // de cache não conta como caminho).
    std::string base = caminhoRelativo.substr(
        0, caminhoRelativo.find('?'));
    if (base != "atualizacao.json" && base != "Jogo.exe" &&
        base != "update.exe" && !caminhoPermitido(base)) {
        r.etapa = "validacao";
        return r;
    }
    HINTERNET sessao = WinHttpOpen(L"PokeTCGuin/2.0 (atualizacao; github.com/GuinSpace/PokeTCGuin)",
        WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME,
        WINHTTP_NO_PROXY_BYPASS, 0);
    if (!sessao) {
        sessao = WinHttpOpen(L"PokeTCGuin/2.0 (atualizacao; github.com/GuinSpace/PokeTCGuin)",
            WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME,
            WINHTTP_NO_PROXY_BYPASS, 0);
    }
    if (!sessao) { r.etapa = "sessao"; r.codigo = GetLastError(); return r; }
    WinHttpSetTimeouts(sessao, 10000, 10000, 15000, 30000);
    DWORD decomp = WINHTTP_DECOMPRESSION_FLAG_GZIP |
                   WINHTTP_DECOMPRESSION_FLAG_DEFLATE;
    WinHttpSetOption(sessao, WINHTTP_OPTION_DECOMPRESSION,
                     &decomp, sizeof(decomp));
    HINTERNET conexao = WinHttpConnect(sessao, kHost,
        INTERNET_DEFAULT_HTTPS_PORT, 0);
    if (!conexao) {
        r.etapa = "conexao"; r.codigo = GetLastError();
        WinHttpCloseHandle(sessao);
        return r;
    }
    std::wstring wcaminho = utf8ToWide(std::string(kBase) +
                                        caminhoRelativo);
    HINTERNET req = WinHttpOpenRequest(conexao, L"GET", wcaminho.c_str(),
        nullptr, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES,
        WINHTTP_FLAG_SECURE);
    if (!req) {
        r.etapa = "requisicao"; r.codigo = GetLastError();
    } else {
        // Sem cache: raw.githubusercontent.com guarda cópia por
        // alguns minutos e manifesto velho esconderia a versão nova.
        const wchar_t* cabecalhos =
            L"Cache-Control: no-cache\r\nPragma: no-cache\r\n";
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
                char buf[65536];
                r.ok = true;
                for (;;) {
                    if (!WinHttpReadData(req, buf, sizeof(buf), &lidos)) {
                        r.ok = false;
                        r.etapa = "leitura"; r.codigo = GetLastError();
                        break;
                    }
                    if (lidos == 0) break;
                    r.dados.append(buf, lidos);
                    if ((long long)r.dados.size() > tamanhoMaximo) {
                        r.ok = false; r.etapa = "leitura";
                        r.dados.clear();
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

// Manifesto com quebra de cache (?t=): garante enxergar a
// publicação nova mesmo com o CDN do raw segurando a anterior.
inline bool baixarManifest(Manifest& out, std::string& erro) {
    std::string caminho = "atualizacao.json?t=" +
        std::to_string((long long)time(nullptr));
    ResultadoDownload r = baixarDoRepo(caminho, 8LL * 1024 * 1024);
    if (!r.ok) {
        erro = "nao consegui baixar o manifesto (" + r.etapa;
        if (r.statusHttp) erro += " HTTP " + std::to_string(r.statusHttp);
        else if (r.codigo) erro += " codigo " + std::to_string(r.codigo);
        erro += ")";
        return false;
    }
    return analisarManifest(r.dados, out, erro);
}

// Versão instalada segundo a cópia local do manifesto (gravada
// pelo atualizador após aplicar). Vazia = instalação anterior
// ao sistema de atualização (ou zip extraído na mão).
inline std::string versaoLocal(const std::wstring& pasta) {
    std::string json;
    if (!readFileBytes(pasta + L"\\atualizacao.json", json))
        return "";
    std::string versao;
    if (!jsonString(json, "versao", 0, versao)) return "";
    return versao;
}

// O que mudaria se o manifesto fosse aplicado nesta pasta:
// arquivos novos/diferentes (hash local != manifesto).
struct Diferenca {
    std::vector<ArquivoManifest> alterados;
    long long bytes = 0;  // soma do download necessário
};

inline Diferenca compararComLocal(const std::wstring& pasta,
                                  const Manifest& manifest) {
    Diferenca dif;
    // Os executáveis contam como arquivo alterado quando o
    // hash local difere: o Jogo.exe é o que o update.exe
    // troca com o jogo fechado, e o update.exe é o que ele
    // baixa p/ a espera (o Jogo move p/ a raiz ao abrir).
    const ArquivoManifest* executaveis[2] = {
        manifest.temJogoExe ? &manifest.jogoExe : nullptr,
        manifest.temUpdateExe ? &manifest.updateExe : nullptr,
    };
    for (const ArquivoManifest* exe : executaveis) {
        if (!exe) continue;
        std::string hex;
        long long tamanho = -1;
        bool existe = sha256Arquivo(
            caminhoLocal(pasta, exe->caminho), hex, &tamanho);
        if (!existe || tamanho != exe->tamanho ||
            hex != exe->sha256) {
            dif.alterados.push_back(*exe);
            dif.bytes += exe->tamanho;
        }
    }
    for (const auto& arq : manifest.arquivos) {
        if (caminhoIgnorado(arq.caminho)) continue;
        std::string hex;
        long long tamanho = -1;
        bool existe = sha256Arquivo(caminhoLocal(pasta, arq.caminho),
                                    hex, &tamanho);
        if (!existe || tamanho != arq.tamanho || hex != arq.sha256) {
            dif.alterados.push_back(arq);
            dif.bytes += arq.tamanho;
        }
    }
    return dif;
}


// A versão publicada exige um atualizador mais novo que
// este? Nesse caso nada é aplicado sozinho: o jogo pede a
// etapa manual (zip da release no GitHub, extrair por cima
// mantendo save/). Dentro do compatível, trocar o Jogo.exe
// é papel do update.exe (com o jogo fechado) e trocar o
// update.exe é papel do Jogo ao abrir (move o novo da
// espera p/ a raiz); nenhum dos dois troca a si mesmo
// rodando.
inline bool shellCompativel(const Manifest& manifest) {
    return compararVersoes(manifest.shellVersao, kVersaoShell) <= 0;
}

// Manifesto legado (sem shellVersao) da mesma versão ou mais
// antigo que o instalado não deve reaplicar arquivos: a cópia
// local pode ser justamente a build nova ainda não publicada
// (teste do update.exe contra o manifesto remoto v0.17.0).
inline bool manifestoLegadoJaInstalado(const Manifest& manifest,
                                       const std::string& versaoInstalada) {
    return !manifest.shellVersaoDeclarada &&
           !versaoInstalada.empty() &&
           compararVersoes(manifest.versao, versaoInstalada) <= 0;
}

// ---------- Aplicar (só no update.exe) ----------
// Baixa só o que mudou — dados de jogo/** p/
// .atualizacao/baixados/ e os executáveis novos (Jogo.exe e
// update.exe) p/ a pasta de espera .atualizacao/espera/ —,
// confere tamanho + SHA-256 de cada um ANTES de encostar na
// instalação, guarda backup dos atuais em
// .atualizacao/backup/ (fica após o sucesso, p/ desfazer na
// mão se precisar), troca com o jogo fechado (o Jogo.exe por
// último, com o mutex do jogo conferido de novo antes da
// troca), confere o resultado no disco e desfaz tudo em
// qualquer falha, Jogo.exe inclusive. O update.exe novo NÃO
// é trocado aqui: ele fica em .atualizacao/espera/update.exe
// (info.updateExePendente) e o Jogo.exe, ao abrir, move p/ a
// raiz removendo o antigo e limpa a espera — o update nunca
// troca a si mesmo rodando. save/ nunca é tocado e nenhum
// arquivo baixado é executado aqui: dados do jogo e o
// Jogo.exe novo só rodam quando o update.exe reabre o jogo
// no fim. Quem chama isto é só o update.exe
// (shell/Update.cpp), já com o jogo fechado. O Jogo.exe
// nunca chama esta função. Sem cópia p/ %TEMP%.
enum class ResultadoAplicacao {
    Aplicado,
    JaAtualizado,
    ShellNovoNecessario,  // etapa manual pelo zip da release
    VersaoMaisAntiga,     // manifesto mais velho que o instalado
    Falha,
};
struct InfoAplicacao {
    ResultadoAplicacao resultado = ResultadoAplicacao::Falha;
    std::string versao;        // versão do manifesto
    std::string erro;          // causa, quando Falha
    long long arquivosAlterados = 0;
    long long arquivosRemovidos = 0;
    bool jogoExeAtualizado = false;  // trocou o Jogo.exe nesta rodada
    bool updateExePendente = false;  // update novo ficou na espera
};
using ProgressoAplicacao = void (*)(void* contexto,
                                    const std::string& arquivo,
                                    long long baixado,
                                    long long total);

// Apaga uma pasta e o conteúdo (só usado dentro de
// .atualizacao/, nunca em save/ nem em jogo/).
inline void apagarPastaRecursivo(const std::wstring& pasta) {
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
// removido: o resto da raiz fica exatamente onde está (o
// Jogo.exe só é trocado, nunca removido; o update.exe da raiz
// só sai quando o Jogo move o novo da espera, ao abrir).
inline void listarLocaisJogo(const std::wstring& pasta,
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

// O jogo está aberto? (mutex de instância única do Jogo.exe)
// Trocar o Jogo.exe com ele aberto não pode: o arquivo está
// em uso e a versão nova só vale na próxima abertura.
inline bool jogoAberto() {
    HANDLE mutex = OpenMutexW(SYNCHRONIZE, FALSE, kMutexJogo);
    if (!mutex) return false;
    CloseHandle(mutex);
    return true;
}

inline InfoAplicacao aplicarAtualizacao(
    const std::wstring& pasta, const Manifest& manifest,
    ProgressoAplicacao progresso = nullptr,
    void* contextoProgresso = nullptr) {
    InfoAplicacao info;
    info.versao = manifest.versao;
    if (!shellCompativel(manifest)) {
        info.resultado = ResultadoAplicacao::ShellNovoNecessario;
        return info;
    }
    std::string versaoInstalada = versaoLocal(pasta);
    if (manifestoLegadoJaInstalado(manifest, versaoInstalada)) {
        info.resultado = ResultadoAplicacao::JaAtualizado;
        return info;
    }
    if (!versaoInstalada.empty() &&
        compararVersoes(manifest.versao, versaoInstalada) < 0) {
        info.resultado = ResultadoAplicacao::VersaoMaisAntiga;
        return info;
    }
    Diferenca dif = compararComLocal(pasta, manifest);
    std::set<std::string> noManifest;
    for (const auto& arq : manifest.arquivos)
        noManifest.insert(arq.caminho);
    std::vector<std::string> locais;
    listarLocaisJogo(pasta + L"\\jogo", "jogo", locais);
    std::vector<std::string> removidos;
    for (const auto& rel : locais) {
        // Só remove o que passaria na mesma lista fechada.
        // jogo/beta test/** local nunca é apagado nem trocado,
        // e arquivo local fora da lista (ex.: .md) fica.
        if (!noManifest.count(rel) && caminhoPermitido(rel) &&
            !caminhoIgnorado(rel))
            removidos.push_back(rel);
    }
    // Separa os executáveis dos dados: os dois baixam p/ a
    // pasta de espera; o Jogo.exe é trocado por último, com o
    // jogo fechado, e o update.exe fica na espera p/ o Jogo
    // mover ao abrir (nunca troca a si mesmo rodando).
    bool trocarJogoExe = false;
    bool baixarUpdateExe = false;
    std::vector<ArquivoManifest> dadosAlterados;
    std::vector<ArquivoManifest> executaveisAlterados;
    for (const auto& arq : dif.alterados) {
        if (arq.caminho == "Jogo.exe") {
            trocarJogoExe = true;
            executaveisAlterados.push_back(arq);
        } else if (arq.caminho == "update.exe") {
            baixarUpdateExe = true;
            executaveisAlterados.push_back(arq);
        } else {
            dadosAlterados.push_back(arq);
        }
    }
    if (trocarJogoExe && jogoAberto()) {
        info.erro = "o jogo esta aberto; feche o jogo e abra "
                    "o update.exe de novo";
        return info;
    }
    info.arquivosAlterados = (long long)dif.alterados.size();
    info.arquivosRemovidos = (long long)removidos.size();
    if (dif.alterados.empty() && removidos.empty()) {
        // Já atualizado: registra o manifesto local (instalações
        // de zip antigo não têm) e pronto.
        writeFileAtomic(pasta + L"\\atualizacao.json", manifest.bruto);
        info.resultado = ResultadoAplicacao::JaAtualizado;
        return info;
    }

    std::wstring pastaTmp = pasta + L"\\.atualizacao";
    std::wstring pastaBaixados = pastaTmp + L"\\baixados";
    std::wstring pastaEspera = pastaTmp + L"\\espera";
    std::wstring pastaBackup = pastaTmp + L"\\backup";

    // Baixa e confere tudo ANTES de encostar na instalação:
    // se a rede cair no meio, o jogo continua como estava.
    apagarPastaRecursivo(pastaBaixados);
    apagarPastaRecursivo(pastaEspera);
    CreateDirectoryW(pastaTmp.c_str(), nullptr);
    CreateDirectoryW(pastaBaixados.c_str(), nullptr);
    CreateDirectoryW(pastaEspera.c_str(), nullptr);
    long long baixado = 0;
    for (const auto& arq : dadosAlterados) {
        if (progresso)
            progresso(contextoProgresso, arq.caminho, baixado,
                      dif.bytes);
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
            apagarPastaRecursivo(pastaBaixados);
            apagarPastaRecursivo(pastaEspera);
            info.erro = "falha ao baixar " + arq.caminho;
            return info;
        }
        baixado += arq.tamanho;
        if (progresso)
            progresso(contextoProgresso, arq.caminho, baixado,
                      dif.bytes);
    }
    // Executáveis novos p/ a pasta de espera: confere
    // tamanho + SHA-256 em memória e de novo no disco, ainda
    // sem encostar nos instalados. Qualquer divergência
    // aborta tudo (dados também não são aplicados).
    for (const auto& arq : executaveisAlterados) {
        if (progresso)
            progresso(contextoProgresso, arq.caminho, baixado,
                      dif.bytes);
        std::wstring espera = caminhoLocal(pastaEspera,
                                           arq.caminho);
        bool ok = false;
        for (int tentativa = 0; tentativa < 2 && !ok; ++tentativa) {
            std::string caminho = arq.caminho;
            if (tentativa > 0) {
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
            if (!writeFileAtomic(espera, r.dados)) continue;
            std::string hexDisco;
            long long tamanhoDisco = -1;
            ok = sha256Arquivo(espera, hexDisco, &tamanhoDisco) &&
                 tamanhoDisco == arq.tamanho &&
                 hexDisco == arq.sha256;
        }
        if (!ok) {
            apagarPastaRecursivo(pastaBaixados);
            apagarPastaRecursivo(pastaEspera);
            info.erro = "falha ao baixar " + arq.caminho;
            return info;
        }
        baixado += arq.tamanho;
        if (progresso)
            progresso(contextoProgresso, arq.caminho, baixado,
                      dif.bytes);
    }

    // Reconferir o jogo aberto DEPOIS do download: ele pode ter
    // sido aberto durante a espera (clique direto no update) e
    // nada pode trocar com o jogo rodando — nem dados.
    if (jogoAberto()) {
        apagarPastaRecursivo(pastaBaixados);
        apagarPastaRecursivo(pastaEspera);
        info.erro = "o jogo foi aberto durante o download; "
                    "feche o jogo e abra o update.exe de novo";
        return info;
    }

    // Aplica com backup: cada arquivo atual é copiado p/
    // .atualizacao/backup/ antes da troca; removidos são
    // movidos p/ lá. Qualquer falha desfaz tudo.
    apagarPastaRecursivo(pastaBackup);
    CreateDirectoryW(pastaBackup.c_str(), nullptr);
    struct ItemAplicado {
        std::string caminho;
        bool existia = false;   // havia arquivo antes (tem backup)
        bool removido = false;  // saiu da instalação (backup = original)
    };
    std::vector<ItemAplicado> aplicados;
    // Retorna false se algum item nao voltou (ex.: arquivo
    // travado pelo antivirus/jogo reaberto): quem chama NAO
    // pode afirmar que nada mudou nesse caso. Retry curto
    // cobre trava transitoria de escaneamento.
    auto desfazer = [&]() {
        bool tudoVoltou = true;
        for (auto it = aplicados.rbegin(); it != aplicados.rend();
             ++it) {
            std::wstring destino = caminhoLocal(pasta, it->caminho);
            std::wstring backup =
                caminhoLocal(pastaBackup, it->caminho);
            bool voltou = false;
            for (int tentativa = 0; tentativa < 3 && !voltou;
                 tentativa++) {
                if (tentativa) Sleep(300);
                if (it->existia || it->removido) {
                    criarPastasPai(destino);
                    voltou = MoveFileExW(
                        backup.c_str(), destino.c_str(),
                        MOVEFILE_REPLACE_EXISTING |
                        MOVEFILE_WRITE_THROUGH) != 0;
                } else {
                    voltou = DeleteFileW(destino.c_str()) != 0 ||
                        GetLastError() == ERROR_FILE_NOT_FOUND;
                }
            }
            if (!voltou) tudoVoltou = false;
        }
        return tudoVoltou;
    };
    auto aplicarFalhou = [&](const std::string& caminho) {
        bool restaurou = desfazer();
        info.jogoExeAtualizado = false;
        info.updateExePendente = false;
        apagarPastaRecursivo(pastaBaixados);
        apagarPastaRecursivo(pastaEspera);
        info.erro = "falha ao aplicar " + caminho +
            (restaurou
                ? " (versao anterior restaurada)"
                : " (restauracao INCOMPLETA: a copia anterior "
                  "esta em .atualizacao/backup/; rode o "
                  "update.exe de novo com o jogo fechado)");
        return info;
    };
    for (const auto& rel : removidos) {
        std::wstring origem = caminhoLocal(pasta, rel);
        std::wstring backup = caminhoLocal(pastaBackup, rel);
        criarPastasPai(backup);
        if (!MoveFileExW(origem.c_str(), backup.c_str(),
                         MOVEFILE_REPLACE_EXISTING |
                         MOVEFILE_WRITE_THROUGH))
            return aplicarFalhou(rel);
        aplicados.push_back({rel, true, true});
    }
    for (const auto& arq : dadosAlterados) {
        std::wstring destino = caminhoLocal(pasta, arq.caminho);
        std::wstring backup = caminhoLocal(pastaBackup, arq.caminho);
        std::wstring novo = caminhoLocal(pastaBaixados, arq.caminho);
        bool existia =
            GetFileAttributesW(destino.c_str()) !=
            INVALID_FILE_ATTRIBUTES;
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
    // Jogo.exe por último, só com o jogo fechado (mutex
    // conferido de novo: ele pode ter sido reaberto durante o
    // download). Backup do atual antes; falha aqui desfaz
    // dados e removidos também.
    if (trocarJogoExe) {
        if (jogoAberto())
            return aplicarFalhou("Jogo.exe (jogo aberto)");
        std::wstring destino = pasta + L"\\Jogo.exe";
        std::wstring backup = pastaBackup + L"\\Jogo.exe";
        std::wstring novo = pastaEspera + L"\\Jogo.exe";
        bool existia =
            GetFileAttributesW(destino.c_str()) !=
            INVALID_FILE_ATTRIBUTES;
        if (existia &&
            !CopyFileW(destino.c_str(), backup.c_str(), FALSE))
            return aplicarFalhou("Jogo.exe");
        if (!MoveFileExW(novo.c_str(), destino.c_str(),
                         MOVEFILE_REPLACE_EXISTING |
                         MOVEFILE_WRITE_THROUGH))
            return aplicarFalhou("Jogo.exe");
        aplicados.push_back({"Jogo.exe", existia, false});
        info.jogoExeAtualizado = true;
    }
    // Confere o que ficou no disco; divergiu, desfaz. O
    // update.exe confere na ESPERA (a raiz continua com o
    // antigo até o Jogo abrir e mover o novo).
    for (const auto& arq : dif.alterados) {
        std::wstring onde = arq.caminho == "update.exe"
            ? caminhoLocal(pastaEspera, arq.caminho)
            : caminhoLocal(pasta, arq.caminho);
        std::string hex;
        long long tamanho = -1;
        if (!sha256Arquivo(onde, hex, &tamanho) ||
            tamanho != arq.tamanho || hex != arq.sha256)
            return aplicarFalhou(arq.caminho);
    }
    info.updateExePendente = baixarUpdateExe;

    // Registra a versão instalada + guarda o backup da anterior
    // (só os downloads temporários saem). save/ não foi tocado.
    writeFileAtomic(pasta + L"\\atualizacao.json", manifest.bruto);
    std::string infoJson = "{\"versaoAnterior\":\"" +
        versaoInstalada + "\",\"versaoNova\":\"" + manifest.versao +
        "\",\"arquivosAlterados\":" +
        std::to_string(dif.alterados.size()) +
        ",\"arquivosRemovidos\":" +
        std::to_string(removidos.size()) +
        ",\"jogoExeAtualizado\":" +
        (info.jogoExeAtualizado ? "true" : "false") +
        ",\"updateExePendente\":" +
        (info.updateExePendente ? "true" : "false") + "}\n";
    writeFileAtomic(pastaTmp + L"\\info.json", infoJson);
    apagarPastaRecursivo(pastaBaixados);
    // A espera só é limpa aqui quando não há update novo
    // pendente: com update novo, .atualizacao/espera/
    // update.exe fica p/ o Jogo mover p/ a raiz ao abrir
    // (e limpar a espera). O Jogo.exe da espera já foi
    // movido p/ a raiz na troca.
    if (!info.updateExePendente)
        apagarPastaRecursivo(pastaEspera);
    info.resultado = ResultadoAplicacao::Aplicado;
    return info;
}

}  // namespace atualizacao
