// Leves L1/L2 da auditoria de cartas 2026-12-28 (relatório
// 02-analista-cartas-mecanicas, seção LEVE; fechamento em
// 07-leves-l1-l2): L1 = nenhum texto faltante por língua em relação
// ao EN; L2 = reprint (mesmo nome + mesmo texto EN) com a mesma
// codificação em efeitos.json, nas formas canônicas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const LANGS = ['pt-BR', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(
  [...LANGS, 'en'].map((l) => [l, read(`../jogo/data/cartas.${l}.json`)]));
const efeitos = read('../jogo/data/efeitos.json');
const importador = readFileSync(
  new URL('../tools/importar-tcgdex.mjs', import.meta.url), 'utf8');

test('L1: nenhum texto faltante por língua em relação ao EN', () => {
  const en = catalogos.en;
  for (const lang of LANGS) {
    const faltantes = [];
    for (const [id, carta] of Object.entries(en)) {
      const outra = catalogos[lang][id];
      assert.ok(outra, `${lang}: carta ausente ${id}`);
      if (carta.effect && !outra.effect) faltantes.push(`${id}.effect`);
      (carta.attacks || []).forEach((atk, i) => {
        const o = (outra.attacks || [])[i] || {};
        if (atk.name && !o.name) faltantes.push(`${id}.ataque${i}.name`);
        if (atk.effect && !o.effect) {
          faltantes.push(`${id}.ataque${i}.effect`);
        }
      });
      (carta.abilities || []).forEach((hab, i) => {
        const o = (outra.abilities || [])[i] || {};
        if (hab.name && !o.name) faltantes.push(`${id}.hab${i}.name`);
        if (hab.effect && !o.effect) faltantes.push(`${id}.hab${i}.effect`);
      });
    }
    assert.deepEqual(faltantes, [], lang);
  }
});

test('L1: IDs do relatório preenchidos (cópia de reprint = fonte)', () => {
  // Cópias exatas da mesma língua: mep-087=me03-042 (Binacle),
  // 30th-126=me03-081 (Poké Pad), 30th-127=me01-130 (Switch).
  for (const lang of LANGS) {
    const cat = catalogos[lang];
    assert.equal(cat['mep-087'].attacks[0].effect,
      cat['me03-042'].attacks[0].effect, `${lang} mep-087`);
    assert.equal(cat['30th-126'].effect, cat['me03-081'].effect,
      `${lang} 30th-126`);
    assert.equal(cat['30th-127'].effect, cat['me01-130'].effect,
      `${lang} 30th-127`);
    // Compostos do EN (Misty/N): texto presente nas 5 línguas.
    assert.ok(cat['30th-c-005'].effect?.includes('20'), `${lang} Misty`);
    assert.ok(cat['30th-c-021'].effect, `${lang} N`);
  }
  // svp em de: nomes de ataque presentes (Kopfnuss/Mini-Blitz são
  // os nomes exatos das outras artes).
  const de = catalogos.de;
  assert.equal(de['svp-155'].attacks[1].name, 'Kopfnuss');
  assert.equal(de['svp-158'].attacks[1].name, 'Mini-Blitz');
  assert.ok(de['svp-155'].attacks[0].name);
  assert.ok(de['svp-155'].attacks[0].effect);
  assert.ok(de['svp-158'].attacks[0].name);
  assert.ok(de['svp-158'].attacks[0].effect);
  // Reimportação não apaga: correções vivem no importador.
  for (const id of ['30th-c-005', '30th-c-021', '30th-126', '30th-127',
    'mep-087', 'svp-155', 'svp-158']) {
    assert.ok(importador.includes(`'${id}'`), `importador sem ${id}`);
  }
});

test('L1: Misty EN é "Misty" (não "missy") e o efeito casa o nome', () => {
  assert.match(catalogos.en['30th-c-005'].effect,
    /has Misty in its name/);
  assert.deepEqual(efeitos['30th-c-005'].treinador.acoes,
    [{ tipo: 'efeitoJogadorDanoExtraNomeTurno', nome: 'Misty', n: 20 }]);
});

// Codificação de um item (carta/ataque/habilidade) em forma canônica
// comparável (chaves ordenadas; ordem de chave no JSON não importa).
const canonico = (v) => JSON.stringify(v, (k, val) => {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return Object.fromEntries(
      Object.entries(val).sort(([a], [b]) => a.localeCompare(b)));
  }
  return val;
});
function codificacao(id, tipo, idx) {
  const def = efeitos[id] || {};
  if (tipo === 'carta') {
    return def.treinador || def.energia || def.ferramenta || {};
  }
  if (tipo === 'ataque') return def.ataques?.[String(idx)] || {};
  return def.habilidades?.[idx] || {};
}

test('L2: mesmo nome + mesmo texto EN => mesma codificação', () => {
  const grupos = new Map();
  const adicionar = (chave, membro) => {
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(membro);
  };
  for (const [id, carta] of Object.entries(catalogos.en)) {
    if (carta.effect) {
      adicionar(`carta|${carta.name}|${carta.effect}`, [id, 'carta']);
    }
    (carta.attacks || []).forEach((atk, i) => {
      adicionar(
        `ataque|${atk.name}|${atk.effect || ''}|${atk.damage ?? ''}`,
        [id, 'ataque', i]);
    });
    (carta.abilities || []).forEach((hab, i) => {
      adicionar(`hab|${hab.name}|${hab.effect || ''}`,
        [id, 'hab', i]);
    });
  }
  // Sem exceções: divergência nova de reprint quebra aqui, com os
  // IDs e as duas codificações na mensagem.
  const divergentes = [];
  let conferidos = 0;
  for (const [chave, membros] of grupos) {
    if (membros.length < 2) continue;
    conferidos++;
    const formas = new Map();
    for (const [id, tipo, idx] of membros) {
      const forma = canonico(codificacao(id, tipo, idx));
      if (!formas.has(forma)) formas.set(forma, []);
      formas.get(forma).push(idx === undefined ? id : `${id}#${idx}`);
    }
    if (formas.size > 1) {
      divergentes.push(`${chave.split('|').slice(0, 2).join(' ')}: ` +
        [...formas.entries()]
          .map(([forma, ids]) => `${ids.join(',')}=${forma}`)
          .join(' <> '));
    }
  }
  assert.ok(conferidos > 1000, `grupos conferidos: ${conferidos}`);
  assert.deepEqual(divergentes, []);
});

test('L2: formas canônicas (sem tipo aposentado nem default implícito)',
  () => {
    const aposentados = new Set(['descartarCartaAleatoriaMaoOponente2',
      'danoBancoProprioUm', 'moedaEfeitoDefensivoSi']);
    const problemas = [];
    const andar = (id, no) => {
      if (Array.isArray(no)) { no.forEach((v) => andar(id, v)); return; }
      if (!no || typeof no !== 'object') return;
      if (aposentados.has(no.tipo)) {
        problemas.push(`${id}: tipo aposentado ${no.tipo}`);
      }
      if (no.tipo === 'buscarNoDeck' && no.destino === undefined) {
        problemas.push(`${id}: buscarNoDeck sem destino`);
      }
      if (no.filtro?.basico && no.filtro.categoria !== 'Pokemon') {
        problemas.push(`${id}: filtro.basico sem categoria Pokemon`);
      }
      if (no.tipo === 'olharTopo' && no.destino === 'anexarDragao') {
        problemas.push(`${id}: olharTopo/anexarDragao aposentado`);
      }
      for (const chave of ['fonte', 'porEnergiaTipo']) {
        if (['energiaEletricaSi', 'energiaAguaSi'].includes(no[chave])) {
          problemas.push(`${id}: ${chave} aposentada ${no[chave]}`);
        }
      }
      Object.values(no).forEach((v) => andar(id, v));
    };
    for (const [id, def] of Object.entries(efeitos)) {
      if (!id.startsWith('_')) andar(id, def);
    }
    assert.deepEqual(problemas, []);
  });

test('L2: famílias do relatório na forma canônica', () => {
  const atk = (id, i = 0) => efeitos[id].ataques[String(i)].acoes;
  // Call for Family: filtro.categoria em todas as artes.
  for (const id of ['me06-030', 'me01-021', '30th-013', 'mep-078']) {
    assert.deepEqual(atk(id)[0].filtro,
      { basico: true, categoria: 'Pokemon' }, id);
    assert.equal(atk(id)[0].destino, 'banco', id);
  }
  // Gather Strength / Find a Friend: destino "mao" explícito.
  for (const id of ['me06-020', 'me02-019', 'me06-055', 'me02-073']) {
    assert.equal(atk(id)[0].destino, 'mao', id);
  }
  // Abyss Eye, Overhead Throw, Agility, Knock Off, Thunderous Fist,
  // Beat Scales: um tipo só por texto.
  assert.deepEqual(atk('mep-090', 1), [{ tipo: 'nocauteSeCondicao' }]);
  assert.deepEqual(atk('me05-048', 1), atk('mep-090', 1));
  assert.deepEqual(atk('mep-088'), [{ tipo: 'danoBancoProprio', n: 30 }]);
  assert.deepEqual(atk('me05-056'), atk('mep-088'));
  assert.deepEqual(atk('me06-040'), atk('30th-044'));
  assert.deepEqual(atk('sv07-083'), atk('me06-068'));
  assert.equal(atk('me05-027')[0].fonte, 'energiaTipoSi:Lightning');
  assert.equal(atk('mep-089')[0].fonte, 'energiaTipoSi:Lightning');
  assert.deepEqual(efeitos['me06-075'].habilidades[0].acoes,
    efeitos['mep-114'].habilidades[0].acoes);
});
