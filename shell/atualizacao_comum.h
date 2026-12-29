// Atualização pelo GitHub — núcleo compartilhado entre o shell
// (Jogo.cpp, rotas /api/atualizacao*) e o atualizador
// (Update.cpp -> update.exe).
//
// Fonte única: o manifesto público atualizacao.json na raiz do
// repositório GuinSpace/PokeTCGuin (branch main), lido via
// raw.githubusercontent.com, gerado por
// tools/gerar-manifest-atualizacao.mjs. O manifesto lista cada
// arquivo distribuído com tamanho e SHA-256; só baixa/aplica o
// que mudou de verdade (hash local diferente).
//
// Escopo fechado de propósito: só "jogo/**", "Jogo.exe" e
// "update.exe" podem vir do manifesto. Qualquer outro caminho
// (save/, absoluto, "..", barra invertida...) invalida o
// manifesto inteiro — nada é aplicado pela metade a partir de
// uma lista suspeita. A pasta save/ nunca é lida nem tocada
// aqui: progresso do jogador não faz parte da atualização.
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

struct ArquivoManifest {
    std::string caminho;   // "jogo/js/main.js", "Jogo.exe", ...
    std::string sha256;    // hex minúsculo, 64 chars
    long long tamanho = 0;
};

struct Manifest {
    std::string versao;    // ex.: "0.17.0"
    std::string geradoEm;  // ISO, só p/ diagnóstico
    std::vector<ArquivoManifest> arquivos;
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
// Só estes caminhos podem ser atualizados. save/ fica fora por
// construção: não há como um manifesto (mesmo adulterado)
// apontar p/ dentro dele.
inline bool caminhoPermitido(const std::string& caminho) {
    if (caminho == "Jogo.exe" || caminho == "update.exe") return true;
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
    return true;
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
    jsonString(json, "geradoEm", 0, out.geradoEm);
    size_t pos = json.find("\"arquivos\"");
    if (pos == std::string::npos) {
        erro = "manifesto sem lista de arquivos";
        return false;
    }
    long long total = 0;
    bool temIndex = false, temJogo = false, temUpdate = false;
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
        if (arq.caminho == "Jogo.exe") temJogo = true;
        if (arq.caminho == "update.exe") temUpdate = true;
        out.arquivos.push_back(arq);
        pos = fimCaminho;
    }
    // Manifesto truncado/adulterado não pode virar "apaga metade
    // do jogo": sem os arquivos essenciais, nada é feito.
    if (out.arquivos.size() < 10 || !temIndex || !temJogo || !temUpdate) {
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
    HINTERNET sessao = WinHttpOpen(L"PokéTCGuin-Atualizacao/1.0",
        WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_NO_PROXY_NAME,
        WINHTTP_NO_PROXY_BYPASS, 0);
    if (!sessao) {
        sessao = WinHttpOpen(L"PokéTCGuin-Atualizacao/1.0",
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

}  // namespace atualizacao
