// Gera o atualizacao.json da raiz do repositório: o manifesto
// que o update.exe (shell/Update.cpp) e o shell (Jogo.cpp)
// baixam de raw.githubusercontent.com/GuinSpace/PokeTCGuin/
// main/atualizacao.json p/ saber o que mudou (SHA-256 por
// arquivo) e baixar só os arquivos diferentes.
//
// Escopo fechado, igual ao do atualizador: tudo de jogo/ +
// Jogo.exe + update.exe. save/ NUNCA entra (progresso do
// jogador não é atualizado), e o próprio atualizacao.json
// também não (não dá p/ listar o próprio hash; o atualizador
// grava a cópia baixada na pasta do jogo após aplicar).
// jogo/beta test/** também fica fora: pasta de teste que não
// faz parte da atualização (o atualizador a ignora por
// completo — não baixa, não substitui, não apaga a local).
//
// Uso (na raiz do projeto, depois de compilar os dois .exe e
// fechar a versão nos arquivos do jogo):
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
    else out.push(caminho);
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

const arquivos = listarJogo(join(raiz, 'jogo')).map(entrada);
for (const exe of ['Jogo.exe', 'update.exe']) {
  const caminho = join(raiz, exe);
  if (!existsSync(caminho)) {
    throw new Error(`${exe} não existe na raiz: compile antes ` +
      'de gerar o manifesto (senão o atualizador recusaria ' +
      'o manifesto incompleto)');
  }
  arquivos.push(entrada(caminho));
}
arquivos.sort((a, b) => a.caminho.localeCompare(b.caminho));

// Mesma lista fechada do atualizador: se algo fora dela
// aparecer aqui, é bug do gerador — melhor falhar agora.
for (const { caminho } of arquivos) {
  const permitido = caminho === 'Jogo.exe' ||
    caminho === 'update.exe' || caminho.startsWith('jogo/');
  if (!permitido || caminho.includes('..') ||
      caminho === 'jogo/beta test' ||
      caminho.startsWith('jogo/beta test/')) {
    throw new Error(`caminho fora do escopo da atualização: ${caminho}`);
  }
}

const manifest = {
  versao: lerVersao(),
  geradoEm: new Date().toISOString(),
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
  console.log(`atualizacao.json confere: v${manifest.versao}, ` +
    `${arquivos.length} arquivos, ${totalMb} MB`);
} else {
  writeFileSync(saida, texto);
  console.log(`atualizacao.json gerado: v${manifest.versao}, ` +
    `${arquivos.length} arquivos, ${totalMb} MB -> ${saida}`);
}
