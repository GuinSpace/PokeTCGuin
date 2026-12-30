// Graves G1–G6 da auditoria de cartas 2026-12-28 (relatório
// 02-analista-cartas-mecanicas): codificação em efeitos.json conferida
// carta a carta contra o texto EN. Correção na origem (geradores +
// regeneração); este teste trava as famílias e revalida o dado final
// com as mesmas regras do validador de tools/gerar-efeitos-auto.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cartaSemSuporte, efeitoTemOrfao, efeitoTemParametroVazado,
} from '../jogo/js/core/effects.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cartas = read('../jogo/data/cartas.en.json');
const efeitos = read('../jogo/data/efeitos.json');
const battleSrc = readFileSync(
  new URL('../jogo/js/core/battle.js', import.meta.url), 'utf8');
const geradorAuto = readFileSync(
  new URL('../tools/gerar-efeitos-auto.mjs', import.meta.url), 'utf8');

const acoesAtaque = (id, idx = 0) =>
  efeitos[id]?.ataques?.[String(idx)]?.acoes || [];
const temTipo = (id, tipo, idx = 0) =>
  acoesAtaque(id, idx).some((a) => a.tipo === tipo);

test('G1: ataques X× com dano por contagem subtraem a base (28 IDs)', () => {
  const ids = ('me06-036 me06-044 me06-065 me06-067 me06-069 me06-084 ' +
    'me06-109 me06-123 me06-138 me06-141 me05-027 me05-040 me05-098 ' +
    'me05-114 me02.5-154 me03-044 sv06-040 sv06-049 sv06-192 sv06-212 ' +
    'sv09-033 sv09-116 sv09-167 sv08.5-017 sv08.5-148 sv10.5b-051 ' +
    'sv10.5b-129 mep-070').split(' ');
  assert.equal(ids.length, 28);
  for (const id of ids) {
    const carta = cartas[id];
    const idx = carta.attacks.findIndex(
      (a) => String(a.damage || '').endsWith('×'));
    assert.ok(idx >= 0, `${id} sem ataque ×`);
    const acao = acoesAtaque(id, idx).find(
      (a) => ['danoExtraPor', 'danoPorContador'].includes(a.tipo));
    assert.ok(acao, `${id} sem danoExtraPor/danoPorContador`);
    assert.equal(acao.subtraiBase, true, `${id} sem subtraiBase`);
  }
});

test('G2: fontes estruturadas, lado e descritor certos (28 IDs)', () => {
  const fonte = (id) => acoesAtaque(id)[0]?.fonte;
  // Prefixo de dono (seus Pokémon com o prefixo no nome).
  assert.equal(fonte('me02.5-006'), "pokemonPrefixoSeus:Erika's");
  for (const id of ['me02.5-019', 'sv10-020', 'sv10-187']) {
    assert.equal(fonte(id), "pokemonPrefixoSeus:Team Rocket's", id);
  }
  // Tipo / marcador / estágio (seus).
  for (const id of ['sv05-012', 'sv05-185']) {
    assert.equal(fonte(id), 'pokemonTipoSeus:Grass', id);
  }
  for (const id of ['sv05-119', 'svp-091']) {
    assert.equal(fonte(id), 'pokemonMarcadorSeus:Ancient', id);
  }
  assert.equal(fonte('sv06-084'), 'pokemonEstagioSeus:Stage1');
  assert.equal(fonte('sv08-111'), 'pokemonEstagioSeus:Basic');
  // Lado do oponente: Dudunsparce ex conta só ex (texto); Zoroark
  // conta ex e V. Nunca "seus".
  for (const id of ['sv09-121', 'sv09-178']) {
    assert.equal(fonte(id), 'pokemonExOponente', id);
  }
  assert.equal(fonte('sv06.5-032'), 'pokemonExVOponente');
  // Contadores no Banco: prefixo (Cynthia's) e tipo (Fighting).
  for (const id of ['me02.5-133', 'me02.5-244', 'sv10-129']) {
    assert.equal(fonte(id), "contadoresBancoPrefixo:Cynthia's", id);
  }
  for (const id of ['sv10.5w-048', 'sv10.5w-129']) {
    assert.equal(fonte(id), 'contadoresBancoTipo:Fighting', id);
  }
  // Energia anexada é tipo, não nome ("{L} Energy" nunca casava).
  const condicao = (id, idx) => acoesAtaque(id, idx)[0]?.condicao;
  assert.equal(condicao('30th-014', 1), 'siComEnergiaTipo:Lightning');
  assert.equal(condicao('30th-056', 1), 'siComEnergiaTipo:Fire');
  assert.equal(condicao('sv06.5-002', 0), 'siComEnergiaTipo:Lightning');
  for (const id of ['sv10.5w-035', 'sv10.5w-118']) {
    assert.equal(condicao(id, 0), 'siComEnergiaTipo:Fighting', id);
  }
  // Apoiador jogado: nome contém / marcador Future.
  assert.equal(condicao('me02.5-162', 1),
    'jogouApoiadorNomeContem:Team Rocket');
  assert.equal(condicao('sv05-080', 1), 'jogouApoiadorMarcador:Future');
  // Volcarona: custo é Energia Básica de Fogo da mão.
  for (const id of ['sv10.5b-016', 'sv10.5b-100']) {
    const hab = efeitos[id].habilidades[0];
    assert.equal(hab.custoDescartarEnergiaBasicaTipo, 'Fire', id);
    assert.equal(hab.custoDescartarCartaNome, undefined, id);
  }
  // Full Metal Lab: redução por tipo Metal, valor preservado (30).
  assert.deepEqual(efeitos['sv05-148'].treinador,
    { passiva: 'reducaoTipoAmbos:Metal', n: 30 });
  // Nome de verdade continua por nome (sem regressão).
  assert.equal(fonte('30th-034'), 'pokemonNomeSeus:Pikachu');
  assert.equal(fonte('me04-003'), 'pokemonNomeSeus:Beedrill');
});

test('G3: Drag Off e afins levam danoNovoAtivo, sem dano impresso', () => {
  const esperado = {
    'me06-072': 40, 'sv05-112': 30, 'sv06-127': 70, 'sv08-153': 40,
    'sv08-214': 40, 'sv10-091': 30, 'sv10.5b-027': 20, 'sv10.5b-111': 20,
    'sv07-096': 160, 'sv06.5-034': 120,
  };
  for (const [id, n] of Object.entries(esperado)) {
    assert.equal(cartas[id].attacks[0].damage ?? null, null,
      `${id} deveria não ter dano impresso`);
    const troca = acoesAtaque(id).find((a) => a.danoNovoAtivo !== undefined);
    assert.ok(troca, `${id} sem danoNovoAtivo`);
    assert.equal(troca.danoNovoAtivo, n, id);
  }
});

test('G4: previneDano com o qualificador do texto (18 IDs)', () => {
  const de = (id, idx) => acoesAtaque(id, idx)
    .find((a) => a.efeito === 'previneDano');
  for (const id of ['me01-050', 'me01-158', 'me02-075', 'me04-050',
    'sv07-013']) {
    const idx = cartas[id].attacks.findIndex(
      (a) => /from Basic Pokémon/.test(a.effect || ''));
    assert.equal(de(id, idx)?.de, 'basico', id);
  }
  for (const id of ['me02.5-179', 'sv07-128', 'sv07-170', 'sv07-173',
    'sv08.5-092', 'sv08.5-169', 'sv08.5-180', 'svp-165']) {
    assert.equal(de(id, 1)?.de, 'basicoNaoIncolor', id);
  }
  assert.equal(de('me04-033', 0)?.de, 'comHabilidade');
  assert.equal(de('sv06.5-009', 1)?.de, 'antigo');
  assert.deepEqual(
    (({ de: d, teto }) => ({ de: d, teto }))(de('sv09-002', 0)),
    { de: 'danoAte', teto: 60 });
  for (const id of ['sv10.5w-046', 'sv10.5w-127']) {
    assert.deepEqual(
      (({ de: d, teto }) => ({ de: d, teto }))(de(id, 0)),
      { de: 'danoAte', teto: 40 }, id);
  }
  // Incondicional de verdade continua sem `de` (Giratina me06-045).
  assert.equal(de('me06-045', 0)?.de, undefined);
});

test('G5: "isn\'t affected by Weakness or Resistance" codificado (18 IDs)', () => {
  const ambos = ['me03-021', 'me03-102', 'me03-118', '30th-102',
    '30th-155', 'sv06-112', 'sv06-199', 'sv06-215', 'sv08.5-058',
    'sv08.5-160', 'sv07-003', 'sv07-144', 'svp-133'];
  for (const id of ambos) {
    const idx = cartas[id].attacks.findIndex(
      (a) => /Weakness or Resistance, or by any effects/.test(a.effect || ''));
    assert.ok(temTipo(id, 'ignorarEfeitosDefensor', idx), id);
    assert.ok(temTipo(id, 'ignorarFraquezaResistencia', idx), id);
  }
  assert.ok(temTipo('sv10-080', 'ignorarFraquezaResistencia', 1));
  for (const id of ['sv08.5-023', 'sv08.5-149']) {
    assert.ok(temTipo(id, 'danoCadaExOponente', 0), id);
    assert.ok(temTipo(id, 'ignorarFraquezaResistencia', 0), id);
  }
  // Spiritomb: só Fraqueza no texto — sem Resistência.
  for (const id of ['me02.5-133', 'me02.5-244', 'sv10-129']) {
    assert.ok(temTipo(id, 'ignorarFraqueza', 0), id);
    assert.ok(!temTipo(id, 'ignorarFraquezaResistencia', 0), id);
  }
  // Mewtwo ex (sem a cláusula) não ganha ignorar de graça.
  assert.ok(!temTipo('30th-064', 'ignorarFraquezaResistencia', 0));
});

test('G6: danoExtraFixo/oponenteNaoVoltaMao mantidos p/ o motor', () => {
  assert.deepEqual(acoesAtaque('me01-112', 1),
    [{ tipo: 'moedasAmbas', acoes: [{ tipo: 'danoExtraFixo', n: 100 }] }]);
  assert.deepEqual(acoesAtaque('30th-c-030', 0),
    [{ tipo: 'moedasAmbas', acoes: [{ tipo: 'danoExtraFixo', n: 20 }] }]);
  assert.equal(efeitos['sv06-050'].habilidades[0].passiva,
    'oponenteNaoVoltaMao');
});

test('validador: nenhum parâmetro vazado em efeitos.json inteiro', () => {
  const nomes = new Set(Object.values(cartas).map((c) => c.name));
  const nomeExato = [/^pokemonNomeSeus:(.+)$/, /^contadoresBancoNome:(.+)$/,
    /^siComEnergiaNome:(.+)$/, /^jogouCartaTurno:(.+)$/,
    /^naoJogouCartaTurno:(.+)$/];
  const erros = [];
  const andar = (id, no) => {
    if (Array.isArray(no)) { no.forEach((v) => andar(id, v)); return; }
    if (!no || typeof no !== 'object') return;
    for (const chave of ['fonte', 'condicao', 'custoDescartarCartaNome']) {
      const valor = no[chave];
      if (typeof valor !== 'string') continue;
      const param = valor.includes(':')
        ? valor.slice(valor.indexOf(':') + 1) : valor;
      if (/[{}]/.test(valor) || /opponent/.test(valor) ||
          / Pokémon(\s|$)/.test(valor) ||
          (/\. [A-Z]/.test(valor) && !nomes.has(param))) {
        erros.push(`${id} ${chave}=${valor}`);
      }
      for (const re of nomeExato) {
        const m = valor.match(re);
        if (m && !nomes.has(m[1]) &&
            ![...nomes].some((n) => n.startsWith(m[1] + ' '))) {
          erros.push(`${id} ${chave} não é nome: ${valor}`);
        }
      }
    }
    if (no.reducaoNomeAmbos && /[{}]/.test(no.reducaoNomeAmbos.nome || '')) {
      erros.push(`${id} reducaoNomeAmbos=${no.reducaoNomeAmbos.nome}`);
    }
    Object.values(no).forEach((v) => andar(id, v));
  };
  for (const [id, def] of Object.entries(efeitos)) {
    if (!id.startsWith('_')) andar(id, def);
  }
  assert.deepEqual(erros, []);
  // O selo reconhece a mesma forma sem lista (rede de segurança).
  for (const def of Object.values(efeitos)) {
    assert.equal(efeitoTemParametroVazado(def), false);
  }
});

test('validador: tipo/passiva órfãos só os pendentes do motor', () => {
  // Lista canônica = fonte do motor (battle.js), como no gerador.
  const pendentes = new Set(
    ['danoExtraFixo', 'oponenteNaoVoltaMao', 'reducaoTipoAmbos']);
  const orfaos = new Set();
  const andar = (no) => {
    if (Array.isArray(no)) { no.forEach(andar); return; }
    if (!no || typeof no !== 'object') return;
    if (typeof no.passiva === 'string') {
      const base = no.passiva.split(':')[0].replace(/\d+$/, '');
      if (!battleSrc.includes(base)) orfaos.add(base);
    }
    for (const acao of no.acoes || []) {
      if (acao?.tipo && !battleSrc.includes(acao.tipo)) {
        orfaos.add(acao.tipo);
      }
    }
    Object.values(no).forEach(andar);
  };
  Object.values(efeitos).forEach(andar);
  assert.deepEqual([...orfaos].filter((o) => !pendentes.has(o)), []);
  // Gerador falha a geração antes de gravar (não é só o teste).
  assert.match(geradorAuto, /function validarEfeitos/);
  assert.match(geradorAuto, /validarEfeitos\(efeitos, cartas\)/);
});

test('validador: ataque × genérico sem subtraiBase não existe mais', () => {
  const erros = [];
  for (const [id, def] of Object.entries(efeitos)) {
    if (id.startsWith('_')) continue;
    for (const [idx, atk] of Object.entries(def.ataques || {})) {
      const dano = String(cartas[id]?.attacks?.[idx]?.damage || '');
      if (!dano.endsWith('×')) continue;
      const coletar = (no) => {
        if (Array.isArray(no)) { no.forEach(coletar); return; }
        if (!no || typeof no !== 'object') return;
        if (no.tipo && no.n > 0 && !no.subtraiBase &&
            ['danoExtraPor', 'danoPorContador', 'moedasDanoExtra',
             'moedasAteCoroa', 'moedasPorEnergiaSi'].includes(no.tipo)) {
          erros.push(`${id} ${dano} ${no.tipo}`);
        }
        Object.values(no).forEach(coletar);
      };
      coletar(atk);
    }
  }
  assert.deepEqual(erros, []);
});

test('selo: vazado e órfão (com conhecidos) marcam sem suporte', () => {
  const carta = { id: 'x-001', category: 'Pokemon',
    attacks: [{ effect: 'texto' }], abilities: [] };
  const vazado = { 'x-001': { ataques: { 0: { acoes: [
    { tipo: 'danoExtraPor', fonte: 'pokemonNomeSeus:{G} Pokémon', n: 30 },
  ] } } } };
  assert.equal(cartaSemSuporte(carta, vazado), true);
  const orfao = { 'x-001': { ataques: { 0: { acoes: [
    { tipo: 'tipoQueMotorNaoConhece' }] } } } };
  assert.equal(efeitoTemOrfao(orfao['x-001'], new Set(['comprar'])), true);
  assert.equal(cartaSemSuporte(carta, orfao, new Set(['comprar'])), true);
  // Sem conjunto explícito, a lista gerada do motor marca o órfão.
  assert.equal(cartaSemSuporte(carta, orfao), true);
  // Nome legítimo com ponto/apóstrofo não é vazamento.
  const legitimo = { ataques: { 0: { acoes: [
    { tipo: 'danoExtraPor', fonte: 'pokemonNomeSeus:Mr. Mime', n: 10 },
    { tipo: 'danoExtraSe', condicao: "jogouCartaTurno:Lt. Surge's Bargain",
      n: 10 },
  ] } } };
  assert.equal(efeitoTemParametroVazado(legitimo), false);
});
