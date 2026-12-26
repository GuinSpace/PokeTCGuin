// Atualiza jogo/data/marcadores.json (Tera/Ancient/Future) a partir
// da pokemontcg.io API v2, campo subtypes. Cruzamento carta a carta
// por número local + nome em inglês normalizado — nunca por espécie.
// Uso: node tools/atualizar-marcadores.mjs [setLocal...]
// Sem argumentos, processa as coleções especiais da v0.12.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAPA = {
  'sv06.5': 'sv6pt5', 'sv08.5': 'sv8pt5',
  'sv10.5b': 'zsv10pt5', 'sv10.5w': 'rsv10pt5',
  // Promos Black Star (v0.12): mesmo id na fonte.
  'svp': 'svp', 'mep': 'mep',
};
const sets = process.argv.slice(2).length
  ? process.argv.slice(2) : Object.keys(MAPA);
const en = JSON.parse(fs.readFileSync(
  path.join(raiz, 'jogo/data/cartas.en.json'), 'utf8'));
const caminho = path.join(raiz, 'jogo/data/marcadores.json');
const dados = JSON.parse(fs.readFileSync(caminho, 'utf8'));
dados.cartas = dados.cartas || {};

const norm = (s) => String(s ?? '').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const MARCADORES = ['Tera', 'Ancient', 'Future'];

for (const setLocal of sets) {
  const setFonte = MAPA[setLocal];
  if (!setFonte) throw new Error(`sem mapeamento p/ ${setLocal}`);
  const locais = Object.values(en).filter((c) => c.setId === setLocal);
  // Remove marcadores antigos desta coleção (reexecução idempotente).
  for (const c of locais) delete dados.cartas[c.id];
  let pagina = 1;
  const fonte = [];
  for (;;) {
    const url = 'https://api.pokemontcg.io/v2/cards' +
      `?q=${encodeURIComponent(`set.id:${setFonte}`)}` +
      `&pageSize=250&page=${pagina}` +
      '&select=id,name,number,subtypes';
    let r;
    for (let tent = 0; tent < 6; tent++) {
      r = await fetch(url, { headers: { 'User-Agent': 'pokemon-tcg-pessoal/0.12' } });
      if (r.ok) break;
      await new Promise((res) => setTimeout(res, 1500 * (tent + 1)));
    }
    if (!r.ok) throw new Error(`${url} -> ${r.status}`);
    const j = await r.json();
    fonte.push(...(j.data || []));
    if (fonte.length >= (j.totalCount || 0) || !(j.data || []).length) break;
    pagina++;
  }
  const porNumeroNome = new Map();
  for (const c of fonte) {
    const numero = String(c.number).replace(/^0+(?=\d)/, '');
    porNumeroNome.set(`${numero}|${norm(c.name)}`, c);
  }
  let casadas = 0;
  let comMarcador = 0;
  const contagem = {};
  for (const c of locais) {
    const numero = String(c.localId).replace(/^0+(?=\d)/, '');
    const f = porNumeroNome.get(`${numero}|${norm(c.name)}`);
    if (!f) {
      console.log(`SEM CASAR ${c.id} ${c.name}`);
      continue;
    }
    casadas++;
    const marc = MARCADORES.filter((m) => (f.subtypes || []).includes(m));
    if (marc.length) {
      dados.cartas[c.id] = marc;
      comMarcador++;
      for (const m of marc) contagem[m] = (contagem[m] || 0) + 1;
    }
  }
  // Grava a cada coleção: a API falha intermitente (500/502) e o
  // progresso das coleções já cruzadas não pode se perder.
  fs.writeFileSync(caminho, JSON.stringify(dados, null, 1));
  console.log(`${setLocal} (${setFonte}): fonte=${fonte.length} ` +
    `locais=${locais.length} casadas=${casadas} ` +
    `comMarcador=${comMarcador} ${JSON.stringify(contagem)}`);
}
// Exceções conferidas à mão (v0.12): a pokemontcg.io só tem svp
// até o nº 200; Espeon ex/Umbreon ex SVP 175/176 têm texto, HP e
// tipos idênticos aos de Evoluções Prismáticas (sv08.5-034/060,
// Tera na fonte) — são as mesmas cartas Tera em arte promo.
const EXCECOES = { 'svp-175': ['Tera'], 'svp-176': ['Tera'] };
for (const [id, marc] of Object.entries(EXCECOES)) {
  if (en[id]) dados.cartas[id] = marc;
}
dados._consultadoEm = new Date().toISOString().slice(0, 10);
if (!String(dados._fonte).includes('sv06.5=sv6pt5')) {
  dados._fonte += ' v0.12: sv06.5=sv6pt5, sv08.5=sv8pt5, ' +
    'sv10.5b=zsv10pt5, sv10.5w=rsv10pt5 ' +
    '(tools/atualizar-marcadores.mjs).';
}
if (!String(dados._fonte).includes('svp=svp')) {
  dados._fonte += ' v0.12 promos: svp=svp, mep=mep ' +
    '(tools/atualizar-marcadores.mjs).';
}
fs.writeFileSync(caminho, JSON.stringify(dados, null, 1));
console.log(`total com marcador: ${Object.keys(dados.cartas).length}`);
