// Ícone do Jogo.exe: Pokébola do logo embutida como recurso.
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

test('recurso do ícone entra no exe e é usado na janela/barra de tarefas', () => {
  const rc = ler('../shell/Jogo.rc').toString('utf8');
  assert.ok(rc.includes('1 ICON "Jogo.ico"'));
  const shell = ler('../shell/Jogo.cpp').toString('utf8');
  assert.ok(shell.includes('MAKEINTRESOURCEW(1), IMAGE_ICON'));
  assert.ok(shell.includes('wc.hIcon = iconeGrande'));
  assert.ok(shell.includes('wc.hIconSm = iconePequeno'));
  assert.ok(!shell.includes('NOTIFYICONDATAW'));
  // Só o cursor continua no ícone padrão do sistema.
  assert.equal(
    (shell.match(/MAKEINTRESOURCEW\(32512\)/g) || []).length, 2);
});

test('PE do Jogo.exe carrega os mesmos PNGs do Jogo.ico', () => {
  const exe = ler('../Jogo.exe');
  const ico = ler('../shell/Jogo.ico');
  const n = ico.readUInt16LE(4);
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16;
    const tamanho = ico.readUInt32LE(o + 8);
    const inicio = ico.readUInt32LE(o + 12);
    const png = ico.subarray(inicio, inicio + tamanho);
    const pos = exe.indexOf(png);
    assert.ok(pos >= 0, `PNG ${ico[o] || 256} no exe`);
    assert.equal(sha(exe.subarray(pos, pos + tamanho)), sha(png));
  }
});
