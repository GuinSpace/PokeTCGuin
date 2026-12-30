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
// e UM executável em "executaveis": o Jogo.exe da raiz, que
// o update.exe novo baixa p/ a pasta de espera, confere
// tamanho + SHA-256 e troca com o jogo fechado. O
// update.exe NUNCA entra (ele não troca a si mesmo).
// "executaveis" vem ANTES de "arquivos" no JSON de
// propósito: o update.exe antigo (shell 2.0.0) só procura
// "caminho" depois de "arquivos", então ignora a lista
// nova e aplica só os dados — atualizar da v0.17.1 pelo
// update atual continua funcionando. O campo shellVersao
// é o mínimo p/ aplicar a publicação (lido de
// kVersaoShellMinimaManifesto em shell/atualizacao_comum.h);
// só sobe quando os dados exigirem o atualizador novo, e
// aí os jogos antigos pedem a etapa manual do zip. save/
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
// Jogo.exe/update.exe ANTES de gerar — o hash do Jogo.exe
// novo entra no manifesto — e subir kVersaoShell/
// kVersaoShellMinimaManifesto se preciso):
//   node tools/gerar-manifest-atualizacao.mjs
//   node tools/gerar-manifest-atualizacao.mjs --versao 0.18.0
//   node tools/gerar-manifest-atualizacao.mjs --check
// --check não grava: falha se o atualizacao.json atual não
// bate com os arquivos em disco (esqueceu de regenerar).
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

// Versão: --versao manda; senão lê do selo em jogo/index.html
// (a mesma que o jogador vê), sem depender de outro arquivo.
function lerVersao() {
  const forcada = opcao('--versao');
  if (forcada) return forcada.replace(/^v/, '');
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
// fonte única em shell/atualizacao_comum.h
// (kVersaoShellMinimaManifesto — NÃO é kVersaoShell, a
// versão do shell compilado: o manifesto precisa continuar
// aplicável pelo update.exe antigo). Em pasta de teste sem
// shell/, --shell-versao informa o valor.
function lerShellVersao() {
  const forcada = opcao('--shell-versao');
  if (forcada) return forcada.replace(/^v/, '');
  const header = readFileSync(
    join(raiz, 'shell', 'atualizacao_comum.h'), 'utf8');
  const m = header.match(
    /kVersaoShellMinimaManifesto\s*=\s*"(\d+\.\d+\.\d+)"/);
  if (!m) {
    throw new Error('não achei kVersaoShellMinimaManifesto em ' +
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
  if (!caminho.startsWith('jogo/') || caminho.includes('..') ||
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

// "executaveis": só o Jogo.exe da raiz (hash/tamanho dele).
// O update.exe nunca entra — ele não troca a si mesmo.
const jogoExePath = join(raiz, 'Jogo.exe');
if (!existsSync(jogoExePath)) {
  throw new Error('Jogo.exe não encontrado na raiz: ' + jogoExePath);
}
const executaveis = [entrada(jogoExePath)];
if (executaveis[0].caminho !== 'Jogo.exe' ||
    executaveis.some((a) => a.caminho === 'update.exe')) {
  throw new Error('executaveis fora do escopo: só Jogo.exe');
}

// Ordem das chaves importa: "executaveis" ANTES de
// "arquivos" p/ o update.exe antigo ignorar a lista nova.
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
  const exeAtual = (atual.executaveis || [])
    .find((a) => a.caminho === 'Jogo.exe');
  if (!exeAtual) {
    problemas.push('falta Jogo.exe em executaveis');
  } else if (exeAtual.sha256 !== executaveis[0].sha256 ||
      exeAtual.tamanho !== executaveis[0].tamanho) {
    problemas.push('mudou desde o manifesto: Jogo.exe');
  }
  for (const a of atual.executaveis || []) {
    if (a.caminho !== 'Jogo.exe') {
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
