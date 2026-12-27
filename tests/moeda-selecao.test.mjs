// Moeda: sprites repetidos fora, seleção por checkbox e imagem
// própria (adicionar/remover), migração da escolha única antiga.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  listaMoedas, moedasEfetivas, escolherMoeda,
  adicionarMoedaPersonalizada, removerMoedaPersonalizada,
  normalizarMoedasPersonalizadas, MOEDAS_REMOVIDAS,
} from '../jogo/js/core/coin.js';
import { normalizarPerfil } from '../jogo/js/core/save.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const embutidas = JSON.parse(readFileSync(
  new URL('../jogo/data/moeda-pokemon.json', import.meta.url)));
const mainJs = readFileSync(
  new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const imgCustom = 'data:image/png;base64,iVBORw0KGgo=';

test('moeda: nenhum sprite repetido por imagem idêntica', () => {
  const dir = new URL('../jogo/img/moeda-icones/', import.meta.url);
  const hashes = new Map();
  for (const p of embutidas) {
    const hash = createHash('sha256').update(readFileSync(
      new URL(`${p.id}.png`, dir))).digest('hex');
    assert.ok(!hashes.has(hash),
      `${p.nome} repete o sprite de ${hashes.get(hash)}`);
    hashes.set(hash, p.nome);
  }
  assert.equal(readdirSync(dir).filter((f) => f.endsWith('.png')).length,
    embutidas.length, 'arquivo e lista batem');
  for (const removida of Object.keys(MOEDAS_REMOVIDAS)) {
    assert.ok(!embutidas.some((p) => String(p.id) === removida),
      `${removida} fora da lista`);
  }
  const nomes = embutidas.map((p) => p.nome);
  assert.ok(nomes.includes('Meowstic Mega'));
  assert.ok(nomes.includes('Tatsugiri Mega'));
});

test('moeda: sorteio só entre as marcadas; nenhuma = todas', () => {
  const lista = listaMoedas(embutidas, []);
  const duas = ['25', '94'];
  assert.deepEqual(moedasEfetivas(lista, duas).map((m) => m.chave), duas);
  assert.equal(escolherMoeda(lista, duas, () => 0).chave, '25');
  assert.equal(escolherMoeda(lista, duas, () => 0.999).chave, '94');
  assert.equal(moedasEfetivas(lista, []).length, lista.length);
  assert.equal(moedasEfetivas(lista, ['custom-sumiu']).length,
    lista.length, 'marcada que não existe mais volta p/ todas');
});

test('moeda: imagem própria nasce marcada e pode ser removida', () => {
  const lista = listaMoedas(embutidas, []);
  const nova = { chave: 'custom-teste', nome: 'Minha', imagem: imgCustom };
  // Com seleção de duas: entra marcada junto das duas.
  const comDuas = adicionarMoedaPersonalizada(
    { moedasSelecionadas: ['25', '94'], moedasPersonalizadas: [] },
    lista, nova);
  assert.deepEqual(comDuas.selecionadas, ['25', '94', 'custom-teste']);
  assert.equal(comDuas.personalizadas.length, 1);
  // Sem nenhuma marcada (= todas): materializa todas + a nova,
  // p/ o pool não estreitar só p/ ela.
  const semNenhuma = adicionarMoedaPersonalizada(
    { moedasSelecionadas: [], moedasPersonalizadas: [] }, lista, nova);
  assert.equal(semNenhuma.selecionadas.length, lista.length + 1);
  assert.ok(semNenhuma.selecionadas.includes('custom-teste'));
  const listaCom = listaMoedas(embutidas, comDuas.personalizadas);
  assert.equal(moedasEfetivas(listaCom, comDuas.selecionadas).length, 3);
  assert.equal(escolherMoeda(listaCom, comDuas.selecionadas,
    () => 0.999).nome, 'Minha');
  // Remover sai da lista e da seleção.
  const removida = removerMoedaPersonalizada(
    { moedasSelecionadas: comDuas.selecionadas,
      moedasPersonalizadas: comDuas.personalizadas }, 'custom-teste');
  assert.deepEqual(removida.selecionadas, ['25', '94']);
  assert.equal(removida.personalizadas.length, 0);
  // Imagem inválida não entra no save.
  assert.deepEqual(normalizarMoedasPersonalizadas([
    { chave: 'custom-x', nome: 'X', imagem: 'http://exemplo/x.png' },
    { chave: '25', nome: 'Y', imagem: imgCustom },
  ]), []);
});

test('moeda: seleção atual normaliza sprite removido; campo antigo ignorado', () => {
  const perfil = normalizarPerfil({ versao: 5, tipo: 'perfil',
    configuracoes: {
      pokemonMoeda: 10326,
      moedasPersonalizadas: [
        { chave: 'custom-a', nome: 'A', imagem: imgCustom }],
    } });
  assert.deepEqual(perfil.configuracoes.moedasSelecionadas, []);
  assert.equal(perfil.configuracoes.moedasPersonalizadas.length, 1);
  const selecao = normalizarPerfil({ versao: 5, tipo: 'perfil',
    configuracoes: { moedasSelecionadas: ['25', '25', 10116] } });
  assert.deepEqual(selecao.configuracoes.moedasSelecionadas,
    ['25', '658'], 'sem repetição e removida aponta p/ a mantida');
});

test('moeda: tela com checkbox, adicionar/remover e textos nas 6 línguas', () => {
  assert.match(mainJs, /type="checkbox" data-moeda-chave/);
  assert.match(mainJs, /id="moeda-adicionar" accept="image\/\*"/);
  assert.match(mainJs, /data-moeda-remover/);
  assert.match(mainJs, /processarImagemMoeda/);
  assert.match(mainJs, /moedaFace: sortearMoedaPartida\(\)/);
  for (const [lingua, strings] of Object.entries(STRINGS)) {
    for (const chave of ['moedaMarcarTodas', 'moedaDesmarcarTodas',
      'moedaAdicionarImagem', 'moedaRemoverImagem',
      'escolhaPokemonMoeda']) {
      assert.ok(strings[chave], `${lingua}: ${chave}`);
    }
    assert.doesNotMatch(strings.escolhaPokemonMoeda,
      /Nenhuma marcada|None checked|Ninguna marcada|Aucune cochée|Keines markiert|Nessuna segnata/);
  }
});
