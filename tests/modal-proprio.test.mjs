// Auditoria alert/confirm/prompt nativos (pedido do Guilherme ao
// excluir deck): nenhum diálogo do navegador no jogo inteiro —
// confirmação e aviso são o modal próprio. O único .prompt() que
// fica é convite.prompt(), a API de instalação do PWA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../jogo/', import.meta.url);
function arquivos(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const url = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
    if (e.isDirectory()) {
      return ['data', 'img', 'fonts'].includes(e.name) ? [] : arquivos(url);
    }
    return /\.(js|html)$/.test(e.name) ? [url] : [];
  });
}
const fontes = arquivos(raiz).map((url) => ({
  nome: url.pathname.split('/jogo/')[1],
  texto: readFileSync(url, 'utf8'),
}));
const main = fontes.find((f) => f.nome === 'js/main.js').texto;

test('sem alert/confirm/prompt nativos no jogo inteiro', () => {
  for (const { nome, texto } of fontes) {
    const semComentarios = texto
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/(^|[^\w.])(alert|confirm|prompt)\s*\(/.test(semComentarios),
      `${nome} ainda chama diálogo nativo`);
    assert.ok(!/window\.(alert|confirm|prompt)\s*\(/.test(semComentarios),
      `${nome} ainda chama diálogo nativo via window`);
    assert.ok(!/<dialog|showModal|beforeunload/.test(semComentarios),
      `${nome} usa diálogo nativo equivalente`);
  }
  // Instalação PWA continua pela API do navegador.
  assert.ok(main.includes('convite.prompt()'));
});

test('excluir/limpar confirmam no modal próprio, aviso idem', () => {
  for (const trecho of [
    "texto: tr('confirmarExclusao', { nome })",
    "texto: tr('confirmarExcluirDeck', { nome: deck.nome })",
    "texto: tr('confirmarLimparDeck')",
  ]) assert.ok(main.includes(trecho), trecho);
  assert.equal((main.match(/mostrarModalConfirmar\(\{/g) || []).length >= 4,
    true);
  assert.equal((main.match(/mostrarModalAviso\(tr\(/g) || []).length, 7);
  assert.ok(main.includes('function mostrarModalAviso(texto)'));
  // Excluir/limpar com botão de perigo, cancelar focado.
  assert.ok((main.match(/perigo: true/g) || []).length >= 3);
});
