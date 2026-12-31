// Gera o atualizacao.json da raiz do repositório: o manifesto
// que o Jogo.exe baixa de raw.githubusercontent.com/
// GuinSpace/PokeTCGuin/main/atualizacao.json p/ VERIFICAR se
// há versão nova e que o update.exe separado baixa de novo
// p/ baixar só os arquivos diferentes (SHA-256 por arquivo).
// Quem aplica é só o update.exe (shell/Update.cpp); o
// Jogo.exe (shell/Jogo.cpp) só verifica e chama o
// update.exe. Lógica compartilhada em
// shell/atualizacao_comum.h.
//
// Escopo fechado, igual ao dos executáveis: arquivos de
// dados de jogo/ (lista fechada de extensões) em "arquivos"
// e os executáveis da raiz em "executaveis": o Jogo.exe
// sempre, e o update.exe também quando a publicação usa
// --incluir-update-exe. O update.exe baixa os dois p/ a
// pasta de espera, confere tamanho + SHA-256, troca o
// Jogo.exe com o jogo fechado e deixa o update novo na
// espera; quem move p/ a raiz removendo o antigo é o Jogo,
// ao abrir (o update nunca troca a si mesmo rodando).
// BOOTSTRAP v0.17.3: o update da v0.17.2 rejeita
// "update.exe" no manifesto, então esta publicação gera SEM
// --incluir-update-exe (só Jogo.exe) e o update novo vai
// embutido como recurso no Jogo.exe novo. A partir da
// versão seguinte, gerar COM --incluir-update-exe.
// "executaveis" vem ANTES de "arquivos" no JSON. O campo
// shellVersao é o mínimo p/ aplicar a publicação: sem
// update.exe, kVersaoShellMinimaManifesto (2.1.0 na
// v0.17.3, p/ o shell 2.0.0 não pular o bootstrap); com
// update.exe, kVersaoShellMinimaComUpdateExe (2.2.0). Os
// dois lidos de shell/atualizacao_comum.h. save/
// NUNCA entra (progresso do jogador não é atualizado), o
// próprio atualizacao.json também não (não dá p/ listar o
// próprio hash; o update.exe grava a cópia baixada após
// aplicar), .md de documentação fica fora (não é arquivo do
// jogo em execução, igual ao zip da release) e
// jogo/beta test/** também: pasta de teste que não faz
// parte da atualização (os executáveis a ignoram por
// completo — não baixa, não substitui, não apaga a local).
//
// Uso (na raiz do projeto, depois de fechar a versão nos
// arquivos do jogo e, se o shell mudou, recompilar
// update.exe e depois Jogo.exe ANTES de gerar — os hashes
// dos executáveis novos entram no manifesto — e subir
// kVersaoShell/kVersaoShellMinimaManifesto se preciso):
//   node tools/gerar-manifest-atualizacao.mjs
//   node tools/gerar-manifest-atualizacao.mjs --incluir-update-exe
//   node tools/gerar-manifest-atualizacao.mjs --versao 0.18.0
//   node tools/gerar-manifest-atualizacao.mjs --check
// --incluir-update-exe: lista também o update.exe em
// "executaveis" e declara shellVersao mínima 2.2.0 (só a
// partir da versão seguinte à v0.17.3; nela o update novo
// vai embutido no Jogo.exe). --check não grava: falha se o
// atualizacao.json atual não bate com os arquivos em disco
// (esqueceu de regenerar); ele reconhece sozinho se o
// manifesto atual inclui o update.exe.
// --raiz/--saida existem p/ teste com pasta temporária.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync,
  writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : null;
};
const raiz = resolve(opcao('--raiz') ||
  join(dirname(fileURLToPath(import.meta.url)), '..'));
const saida = resolve(opcao('--saida') || join(raiz, 'atualizacao.json'));
const somenteConferir = args.includes('--check');
let incluirUpdateExe = args.includes('--incluir-update-exe');

// Versão: --versao manda; senão lê do selo em jogo/index.html
// (a mesma que o jogador vê), sem depender de outro arquivo.
function lerVersao() {
  const forcada = opcao('--versao');
  if (forcada) {
    const v = forcada.replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(v)) {
      throw new Error(`--versao invalida: ${forcada} (use x.y.z)`);
    }
    return v;
  }
  const index = readFileSync(join(raiz, 'jogo', 'index.html'), 'utf8');
  const m = index.match(/class="versao">v?(\d+\.\d+\.\d+)</);
  if (!m) {
    throw new Error('não achei a versão em jogo/index.html ' +
      '(use --versao x.y.z)');
  }
  return m[1];
}

function listarJogo(pasta, out = [], prefixo = 'jogo') {
  for (const nome of readdirSync(pasta).sort()) {
    const rel = `${prefixo}/${nome}`;
    // Pasta de teste fora da atualização: nem entra no
    // manifesto nem é lida/hashada aqui.
    if (rel === 'jogo/beta test') continue;
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) listarJogo(caminho, out, rel);
    else if (!nome.toLowerCase().endsWith('.md')) out.push(caminho);
  }
  return out;
}

function entrada(caminhoAbsoluto) {
  const dados = readFileSync(caminhoAbsoluto);
  return {
    caminho: relative(raiz, caminhoAbsoluto).split(sep).join('/'),
    sha256: createHash('sha256').update(dados).digest('hex'),
    tamanho: dados.length,
  };
}

// Versão mínima do shell exigida p/ aplicar a publicação:
// fonte única em shell/atualizacao_comum.h. Sem update.exe
// no manifesto é kVersaoShellMinimaManifesto; com
// update.exe (--incluir-update-exe) é
// kVersaoShellMinimaComUpdateExe — só o shell 2.2.0 em
// diante sabe baixar o update novo p/ a espera. Em pasta
// de teste sem shell/, --shell-versao informa o valor.
function lerShellVersao() {
  const forcada = opcao('--shell-versao');
  if (forcada) {
    const v = forcada.replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(v)) {
      throw new Error(`--shell-versao invalida: ${forcada} (use x.y.z)`);
    }
    return v;
  }
  const constante = incluirUpdateExe
    ? 'kVersaoShellMinimaComUpdateExe'
    : 'kVersaoShellMinimaManifesto';
  const header = readFileSync(
    join(raiz, 'shell', 'atualizacao_comum.h'), 'utf8');
  const m = header.match(new RegExp(
    constante + '\\s*=\\s*"(\\d+\\.\\d+\\.\\d+)"'));
  if (!m) {
    throw new Error(`não achei ${constante} em ` +
      'shell/atualizacao_comum.h (use --shell-versao x.y.z)');
  }
  return m[1];
}

const arquivos = listarJogo(join(raiz, 'jogo')).map(entrada);
arquivos.sort((a, b) => a.caminho.localeCompare(b.caminho));

// Mesma lista fechada dos executáveis: se algo fora dela aparecer
// aqui, é bug do gerador — melhor falhar agora. Em especial,
// nenhum executável/DLL/script do sistema entra em "arquivos".
const EXTENSOES = new Set(['.html', '.css', '.js', '.json',
  '.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico', '.ttf',
  '.woff', '.woff2', '.txt', '.webmanifest']);
for (const { caminho } of arquivos) {
  const ext = caminho.slice(caminho.lastIndexOf('.')).toLowerCase();
  // Mesmo charset de segmento do caminhoPermitido do shell
  // ([A-Za-z0-9._-]): nome com espaco/acento geraria manifesto
  // que o update.exe recusa inteiro — falhar aqui, na geracao.
  const segmentoInvalido = caminho.split('/')
    .some((seg) => !/^[A-Za-z0-9._-]+$/.test(seg) ||
      seg === '.' || seg === '..');
  if (segmentoInvalido ||
      !caminho.startsWith('jogo/') || caminho.includes('..') ||
      caminho === 'jogo/beta test' ||
      caminho.startsWith('jogo/beta test/') ||
      !EXTENSOES.has(ext)) {
    throw new Error(`caminho fora do escopo da atualização: ${caminho}`);
  }
}
if (!arquivos.some((a) => a.caminho === 'jogo/index.html') ||
    !arquivos.some((a) => a.caminho === 'jogo/js/main.js')) {
  throw new Error('manifesto sem jogo/index.html ou jogo/js/main.js');
}

// "executaveis": o Jogo.exe da raiz sempre; o update.exe
// também, só com --incluir-update-exe (bootstrap da
// v0.17.3 gera sem, porque o update da v0.17.2 rejeita
// "update.exe" no manifesto). No --check sem a flag, um
// manifesto atual que já inclui o update.exe é reconhecido
// e conferido do mesmo jeito.
if (somenteConferir && !incluirUpdateExe && existsSync(saida)) {
  try {
    const atualCheck = JSON.parse(readFileSync(saida, 'utf8'));
    if ((atualCheck.executaveis || [])
        .some((a) => a.caminho === 'update.exe')) {
      incluirUpdateExe = true;
    }
  } catch { /* o --check abaixo reporta o manifesto ruim */ }
}
const jogoExePath = join(raiz, 'Jogo.exe');
if (!existsSync(jogoExePath)) {
  throw new Error('Jogo.exe não encontrado na raiz: ' + jogoExePath);
}
const executaveis = [entrada(jogoExePath)];
if (incluirUpdateExe) {
  const updateExePath = join(raiz, 'update.exe');
  if (!existsSync(updateExePath)) {
    throw new Error('update.exe não encontrado na raiz: ' +
      updateExePath);
  }
  executaveis.push(entrada(updateExePath));
}
if (executaveis[0].caminho !== 'Jogo.exe' ||
    executaveis.some((a) => a.caminho !== 'Jogo.exe' &&
      a.caminho !== 'update.exe')) {
  throw new Error('executaveis fora do escopo: ' +
    'só Jogo.exe e update.exe');
}

// Ordem das chaves importa: "executaveis" ANTES de
// "arquivos" (formato que os shells antigos também leem).
const manifest = {
  versao: lerVersao(),
  shellVersao: lerShellVersao(),
  geradoEm: new Date().toISOString(),
  executaveis,
  arquivos,
};
const texto = JSON.stringify(manifest, null, 2) + '\n';
const totalMb = (arquivos.reduce((s, a) => s + a.tamanho, 0) /
  1024 / 1024).toFixed(1);

if (somenteConferir) {
  if (!existsSync(saida)) {
    console.error(`atualizacao.json não existe: ${saida}`);
    process.exit(1);
  }
  const atual = JSON.parse(readFileSync(saida, 'utf8'));
  const esperado = new Map(arquivos.map((a) => [a.caminho, a]));
  const problemas = [];
  if (atual.versao !== manifest.versao) {
    problemas.push(`versão do manifesto ${atual.versao} != ` +
      `${manifest.versao}`);
  }
  if (atual.shellVersao !== manifest.shellVersao) {
    problemas.push(`shellVersao do manifesto ` +
      `${atual.shellVersao} != ${manifest.shellVersao}`);
  }
  for (const esperadoExe of executaveis) {
    const exeAtual = (atual.executaveis || [])
      .find((a) => a.caminho === esperadoExe.caminho);
    if (!exeAtual) {
      problemas.push(`falta ${esperadoExe.caminho} em executaveis`);
    } else if (exeAtual.sha256 !== esperadoExe.sha256 ||
        exeAtual.tamanho !== esperadoExe.tamanho) {
      problemas.push(`mudou desde o manifesto: ` +
        esperadoExe.caminho);
    }
  }
  if ((atual.executaveis || []).length !== executaveis.length) {
    problemas.push('executaveis precisa ter ' +
      `${executaveis.length} item(ns) ` +
      `(${executaveis.map((a) => a.caminho).join(' + ')}); ` +
      `tem ${(atual.executaveis || []).length}`);
  }
  for (const a of atual.executaveis || []) {
    if (a.caminho !== 'Jogo.exe' && a.caminho !== 'update.exe') {
      problemas.push(`executável fora do escopo: ${a.caminho}`);
    }
  }
  // Ordem no JSON: executaveis antes de arquivos (update
  // antigo ignora a lista nova só nessa ordem).
  const bruto = readFileSync(saida, 'utf8');
  if (bruto.indexOf('"executaveis"') < 0 ||
      bruto.indexOf('"executaveis"') >
        bruto.indexOf('"arquivos"')) {
    problemas.push('executaveis precisa vir antes de arquivos');
  }
  for (const a of atual.arquivos || []) {
    const e = esperado.get(a.caminho);
    if (!e) problemas.push(`sobra no manifesto: ${a.caminho}`);
    else if (e.sha256 !== a.sha256 || e.tamanho !== a.tamanho) {
      problemas.push(`mudou desde o manifesto: ${a.caminho}`);
    }
    esperado.delete(a.caminho);
  }
  for (const caminho of esperado.keys()) {
    problemas.push(`falta no manifesto: ${caminho}`);
  }
  if (problemas.length) {
    console.error('atualizacao.json desatualizado ' +
      '(rode: node tools/gerar-manifest-atualizacao.mjs)');
    for (const p of problemas.slice(0, 20)) console.error(' -', p);
    if (problemas.length > 20) {
      console.error(` - … e mais ${problemas.length - 20}`);
    }
    process.exit(1);
  }
  console.log(`atualizacao.json confere: v${manifest.versao} ` +
    `(shell ${manifest.shellVersao}), ` +
    `${arquivos.length} arquivos, ${totalMb} MB`);
} else {
  writeFileSync(saida, texto);
  console.log(`atualizacao.json gerado: v${manifest.versao} ` +
    `(shell ${manifest.shellVersao}), ` +
    `${arquivos.length} arquivos, ${totalMb} MB -> ${saida}`);
}
