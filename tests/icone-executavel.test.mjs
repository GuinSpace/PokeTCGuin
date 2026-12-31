// Ícone dos executáveis: Pokébola do logo embutida como
// recurso no Jogo.exe; o update.exe leva a mesma Pokébola
// com selo verde maior (seta branca) no canto inferior
// direito, selo fixo no tamanho do 32 nos tamanhos <= 32.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ler = (p) => readFileSync(new URL(p, import.meta.url));
const sha = (b) => createHash('sha256').update(b).digest('hex');

test('Jogo.ico e Update.ico: tamanhos do Windows, PNG', () => {
 for (const icoNome of ['Jogo.ico', 'Update.ico']) {
  const ico = ler(`../shell/${icoNome}`);
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  const n = ico.readUInt16LE(4);
  const tamanhos = [];
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    tamanhos.push(ico[o] || 256);
    assert.equal(ico.readUInt16LE(o + 6), 32); // bits por pixel
    const tamanho = ico.readUInt32LE(o + 8);
    const inicio = ico.readUInt32LE(o + 12);
    // Entrada PNG (transparência) dentro do .ico.
    assert.deepEqual([...ico.subarray(inicio, inicio + 4)],
      [0x89, 0x50, 0x4e, 0x47]);
    assert.ok(inicio + tamanho <= ico.length);
  }
  assert.deepEqual(tamanhos, [16, 20, 24, 32, 40, 48, 64, 128, 256],
    icoNome);
 }
});

test('selo do update: verde, maior, fixo de 12 px ate 32', () => {
  const ferramenta = ler('../tools/gerar-icone-executavel.py')
    .toString('utf8');
  // Diâmetro 37,5% do ícone, nunca menor que os 12 px do
  // 32x32: de 32 para baixo o selo é fixo (proporcionalmente
  // maior), desenhado tamanho a tamanho.
  assert.ok(ferramenta.includes('max(12.0, tamanho * 0.375)'));
  assert.ok(ferramenta.includes('VERDE_SELO = (22, 163, 74'));
  assert.ok(ferramenta.includes('desenhar_update'));
  assert.ok(ferramenta.includes('Update.ico'));
  // Update.ico difere do Jogo.ico (selo) em todos os tamanhos.
  const jogo = ler('../shell/Jogo.ico');
  const update = ler('../shell/Update.ico');
  assert.ok(!jogo.equals(update));
});

test('recurso do ícone entra nos exe e é usado nas janelas', () => {
  for (const [rcNome, cppNome, icoNome] of [
      ['Jogo.rc', 'Jogo.cpp', 'Jogo.ico'],
      ['Update.rc', 'Update.cpp', 'Update.ico']]) {
    const rc = ler(`../shell/${rcNome}`).toString('utf8');
    assert.ok(rc.includes(`1 ICON "${icoNome}"`), rcNome);
    const shell = ler(`../shell/${cppNome}`).toString('utf8');
    assert.ok(shell.includes('MAKEINTRESOURCEW(1), IMAGE_ICON'),
      cppNome);
    assert.ok(shell.includes('wc.hIcon = iconeGrande'), cppNome);
    assert.ok(shell.includes('wc.hIconSm = iconePequeno'), cppNome);
    assert.ok(!shell.includes('NOTIFYICONDATAW'), cppNome);
    // Só o cursor (e o fallback sem recurso) continua no
    // ícone padrão do sistema.
    assert.equal(
      (shell.match(/MAKEINTRESOURCEW\(32512\)/g) || []).length, 2,
      cppNome);
  }
});

test('PE carrega os PNGs do seu .ico (Jogo/Update)', () => {
  for (const [exeNome, icoNome] of [['Jogo.exe', 'Jogo.ico'],
      ['update.exe', 'Update.ico']]) {
  const exe = ler(`../${exeNome}`);
  const ico = ler(`../shell/${icoNome}`);
  const n = ico.readUInt16LE(4);
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    const tamanho = ico.readUInt32LE(o + 8);
    const inicio = ico.readUInt32LE(o + 12);
    const png = ico.subarray(inicio, inicio + tamanho);
    const pos = exe.indexOf(png);
    assert.ok(pos >= 0, `PNG ${ico[o] || 256} no ${exeNome}`);
    assert.equal(sha(exe.subarray(pos, pos + tamanho)), sha(png));
  }
  }
});
