// Ícone dos executáveis: Pokébola do logo embutida como
// recurso no Jogo.exe e no update.exe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ler = (p) => readFileSync(new URL(p, import.meta.url));
const sha = (b) => createHash('sha256').update(b).digest('hex');

test('Jogo.ico tem os tamanhos do Windows, PNG transparente', () => {
  const ico = ler('../shell/Jogo.ico');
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
  assert.deepEqual(tamanhos, [16, 20, 24, 32, 40, 48, 64, 128, 256]);
});

test('recurso do ícone entra nos exe e é usado nas janelas', () => {
  for (const [rcNome, cppNome] of [['Jogo.rc', 'Jogo.cpp'],
      ['Update.rc', 'Update.cpp']]) {
    const rc = ler(`../shell/${rcNome}`).toString('utf8');
    assert.ok(rc.includes('1 ICON "Jogo.ico"'), rcNome);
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

test('PE dos executáveis carrega os mesmos PNGs do Jogo.ico', () => {
  for (const exeNome of ['Jogo.exe', 'update.exe']) {
  const exe = ler(`../${exeNome}`);
  const ico = ler('../shell/Jogo.ico');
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
