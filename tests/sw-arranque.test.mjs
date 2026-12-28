// SW enxuto + arranque em paralelo (back-end, relatório 05
// propostas 1 e 2):
// - precache só pt-BR/en (língua padrão + reserva, sempre
//   carregados); es/fr/de/it entram pelo cache de uso e
//   sobrevivem à troca de versão do cache no activate;
// - offline depois de usado, /api/ e nomes-ia.txt fora do SW,
//   cross-origin sem interceptar (comportamento anterior);
// - boot: dados + catálogos base em paralelo, leituras do save
//   em paralelo, garantirCatalogos em paralelo com dedupe e
//   carregarCatalogo sem baixar o mesmo arquivo duas vezes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const swJs = texto('../jogo/sw.js');
const mainJs = texto('../jogo/js/main.js');
const blocoShell = swJs.slice(swJs.indexOf('const APP_SHELL = ['),
  swJs.indexOf('];', swJs.indexOf('const APP_SHELL = [')));
const shell = [...blocoShell.matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('precache: só pt-BR/en de catálogo, teto de tamanho', () => {
  const catalogos = shell.filter((e) => e.includes('data/cartas.'));
  assert.deepEqual(catalogos,
    ['data/cartas.pt-BR.json', 'data/cartas.en.json']);
  for (const lingua of ['es', 'fr', 'de', 'it']) {
    assert.ok(!shell.includes(`data/cartas.${lingua}.json`), lingua);
  }
  // Antes: 54 entradas, 16.338 KiB. Teto com folga p/ o shell
  // crescer sem voltar a precachear catálogo de língua não usada.
  let kib = 0;
  for (const entrada of shell) {
    if (entrada === './') continue;
    kib += statSync(new URL(`../jogo/${entrada}`, import.meta.url)).size / 1024;
  }
  assert.ok(kib < 8500, `precache ${kib.toFixed(0)} KiB`);
});

// --- SW simulado: caches/fetch/self falsos, código real do sw.js
function montarSW() {
  const ouvintes = {};
  const lojas = new Map(); // nome -> Map(url -> resposta)
  let online = true;
  const buscados = [];
  const resposta = (corpo) => ({
    ok: true, corpo, clone() { return resposta(corpo); },
  });
  const fetchFalso = async (pedido) => {
    const url = typeof pedido === 'string' ? pedido : pedido.url;
    buscados.push(url);
    if (!online) throw new Error('offline');
    return resposta(`rede:${url}`);
  };
  const abrir = (nome) => {
    if (!lojas.has(nome)) lojas.set(nome, new Map());
    const loja = lojas.get(nome);
    // Cache API real resolve relativo contra o escopo do SW:
    // normaliza p/ caminho, igual p/ 'data/x' e URL absoluta.
    const chave = (pedido) => {
      const url = (typeof pedido === 'string' ? pedido : pedido.url)
        .split('?')[0];
      return url.replace(/^https?:\/\/[^/]+\//, '').replace(/^\.\//, '');
    };
    return {
      add: async (url) => { loja.set(chave(url), await fetchFalso(url)); },
      put: async (pedido, resp) => { loja.set(chave(pedido), resp); },
      match: async (pedido) => loja.get(chave(pedido)),
      // keys() real devolve Request com URL absoluta:
      keys: async () => [...loja.keys()]
        .map((caminho) => ({ url: `https://exemplo.test/${caminho}` })),
    };
  };
  const caches = {
    open: async (nome) => abrir(nome),
    keys: async () => [...lojas.keys()],
    delete: async (nome) => lojas.delete(nome),
    match: async (pedido) => {
      for (const nome of lojas.keys()) {
        const achado = await abrir(nome).match(pedido);
        if (achado) return achado;
      }
      return undefined;
    },
  };
  const self = {
    addEventListener: (tipo, fn) => { ouvintes[tipo] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => { self.reivindicou = true; } },
    location: { origin: 'https://exemplo.test' },
  };
  new Function('self', 'caches', 'fetch', swJs)(self, caches, fetchFalso);
  const disparar = async (tipo, evento = {}) => {
    let espera;
    ouvintes[tipo]({ waitUntil: (p) => { espera = p; }, ...evento });
    await espera;
  };
  const buscar = async (url, method = 'GET') => {
    let respostaPromessa = null;
    ouvintes.fetch({
      request: { method, url },
      respondWith: (p) => { respostaPromessa = p; },
    });
    if (!respostaPromessa) return null; // não interceptou
    const resp = await respostaPromessa;
    // O put do cache de uso é solto (stale-while-revalidate):
    await new Promise((r) => setTimeout(r, 0));
    return resp;
  };
  return { ouvintes, lojas, buscados, disparar, buscar,
    setOnline: (v) => { online = v; }, self };
}

test('SW install: precacheia o shell sem catálogo não usado', async () => {
  const sw = montarSW();
  await sw.disparar('install');
  assert.ok(sw.buscados.includes('data/cartas.pt-BR.json'));
  assert.ok(sw.buscados.includes('data/cartas.en.json'));
  for (const lingua of ['es', 'fr', 'de', 'it']) {
    assert.ok(!sw.buscados.includes(`data/cartas.${lingua}.json`), lingua);
  }
  assert.equal(sw.buscados.length, shell.length);
});

test('SW: língua usada entra no cache de uso e abre offline', async () => {
  const sw = montarSW();
  await sw.disparar('install');
  await sw.disparar('activate');
  // Troca p/ francês online: baixa e guarda pelo uso.
  const urlFr = 'https://exemplo.test/data/cartas.fr.json';
  const online = await sw.buscar(urlFr);
  assert.equal(online.corpo, `rede:${urlFr}`);
  // Offline depois: o mesmo catálogo vem do cache.
  sw.setOnline(false);
  const offline = await sw.buscar(urlFr);
  assert.equal(offline.corpo, `rede:${urlFr}`);
  // E o precacheado continua abrindo offline (reparo dos graves).
  const pt = await sw.buscar('https://exemplo.test/data/cartas.pt-BR.json');
  assert.ok(pt);
  const modulo = await sw.buscar('https://exemplo.test/js/core/autodeck.js');
  assert.ok(modulo);
});

test('SW: /api/, nomes-ia.txt, cross-origin e POST não interceptam', async () => {
  const sw = montarSW();
  await sw.disparar('install');
  assert.equal(await sw.buscar('https://exemplo.test/api/perfil?t=x'), null);
  assert.equal(await sw.buscar('https://exemplo.test/nomes-ia.txt'), null);
  assert.equal(await sw.buscar('https://assets.tcgdex.net/x.webp'), null);
  assert.equal(await sw.buscar('https://exemplo.test/data/efeitos.json', 'POST'), null);
});

test('SW activate: preserva língua usada e imagem vista, apaga o resto', async () => {
  const sw = montarSW();
  // Cache da versão anterior com uso real + código velho.
  sw.lojas.set('poketcguin-v0.0.0-velha', new Map([
    ['data/cartas.fr.json', { ok: true, corpo: 'fr-usado' }],
    ['data/cartas.pt-BR.json', { ok: true, corpo: 'pt-velho' }],
    ['img/pacotes/sv01.pt-BR.jpg', { ok: true, corpo: 'arte-vista' }],
    ['img/moeda-icones/0025.png', { ok: true, corpo: 'icone-visto' }],
    ['js/main.js', { ok: true, corpo: 'codigo-velho' }],
  ]));
  await sw.disparar('install'); // precache novo (pt-BR novo)
  await sw.disparar('activate');
  assert.ok(!sw.lojas.has('poketcguin-v0.0.0-velha'), 'cache velho apagado');
  assert.equal(sw.lojas.size, 1);
  const novo = [...sw.lojas.values()][0];
  assert.equal(novo.get('data/cartas.fr.json').corpo,
    'fr-usado', 'língua usada sobrevive à atualização');
  assert.equal(novo.get('img/pacotes/sv01.pt-BR.jpg').corpo,
    'arte-vista');
  assert.equal(novo.get('img/moeda-icones/0025.png').corpo,
    'icone-visto');
  // Precache novo manda: pt-BR não volta p/ a cópia velha e o
  // código velho não é preservado.
  assert.notEqual(novo.get('data/cartas.pt-BR.json')?.corpo, 'pt-velho');
  assert.ok(![...novo.values()].some((r) => r.corpo === 'codigo-velho'));
  assert.ok(sw.self.reivindicou, 'clients.claim no fim');
});

// --- Arranque em paralelo (estrutura + comportamento do dedupe)
test('boot: dados e catálogos base disparam antes do ping', () => {
  const iniciar = mainJs.slice(mainJs.indexOf('async function iniciar()'));
  const posDados = iniciar.indexOf('const dadosPromise = Promise.all([');
  const posCatalogos = iniciar.indexOf(
    "Promise.all([carregarCatalogo('pt-BR'), carregarCatalogo('en')])");
  const posPing = iniciar.indexOf('platform = await detectPlatform();');
  assert.ok(posDados >= 0 && posDados < posPing);
  assert.ok(posCatalogos > posDados && posCatalogos < posPing);
  for (const arquivo of ['data/colecoes.json', 'data/decks-iniciais.json',
    'data/decks-competitivos.json', 'data/efeitos.json',
    'data/marcadores.json', 'data/moeda-pokemon.json']) {
    assert.ok(iniciar.indexOf(arquivo) < posPing, arquivo);
  }
  // Leituras do save em paralelo, depois da plataforma:
  const posSave = iniciar.indexOf(
    'const [baixadas, perfilSalvo, carreirasBrutas] = await Promise.all([');
  assert.ok(posSave > posPing);
  assert.ok(iniciar.includes('loadCompetitiveLists(platform)'));
  assert.ok(iniciar.includes('loadProfile(platform)'));
  assert.ok(iniciar.includes('listCareerFiles(platform)'));
  // Nada de fetch de dados em série sobrando no boot:
  assert.ok(!iniciar.includes("efeitos = await fetch('data/efeitos.json')"));
  assert.ok(!iniciar.includes('await carregarNomesIA(true); // jogo/nomes-ia.txt (editável)\n\n  const perfilSalvo'));
});

test('garantirCatalogos: paralelo com dedupe de língua', () => {
  const inicio = mainJs.indexOf('async function garantirCatalogos()');
  const funcao = mainJs.slice(inicio, mainJs.indexOf('\n}', inicio));
  assert.ok(funcao.includes("new Set([lang(), 'pt-BR', 'en'])"));
  assert.ok(funcao.includes(
    'await Promise.all(codigos.map((code) => carregarCatalogo(code)))'));
  assert.ok(!funcao.includes("await carregarCatalogo('pt-BR');"));
});

test('carregarCatalogo: concorrente baixa 1x, falha tenta de novo', async () => {
  const inicio = mainJs.indexOf('const catalogosEmVoo = {};');
  const fim = mainJs.indexOf('async function garantirCatalogos()', inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const catalogs = {};
  let buscas = 0;
  let falhar = false;
  const fetchFalso = async () => {
    buscas++;
    await new Promise((r) => setTimeout(r, 1));
    if (falhar) return { ok: false, status: 503 };
    return { ok: true, json: async () => ({ 'sv01-001': { id: 'sv01-001' } }) };
  };
  const carregarCatalogo = new Function(
    'fetch', 'catalogs', 'limparCacheTextoBusca', 'mostrarFeedback',
    'console',
    `${mainJs.slice(inicio, fim)}\nreturn carregarCatalogo;`)(
    fetchFalso, catalogs, () => {}, () => {},
    { error: () => {} });
  // Boot dispara pt-BR e garantirCatalogos pede de novo em voo:
  const [a, b] = await Promise.all(
    [carregarCatalogo('pt-BR'), carregarCatalogo('pt-BR')]);
  assert.equal(buscas, 1, 'mesmo arquivo baixado uma vez só');
  assert.equal(a, b);
  await carregarCatalogo('pt-BR');
  assert.equal(buscas, 1, 'cacheado na sessão não rebusca');
  // Falha não cacheia vazio: próxima chamada busca de novo.
  falhar = true;
  assert.deepEqual(await carregarCatalogo('fr'), {});
  assert.equal(buscas, 2);
  falhar = false;
  assert.ok((await carregarCatalogo('fr'))['sv01-001']);
  assert.equal(buscas, 3);
});
