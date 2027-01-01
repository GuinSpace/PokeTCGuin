// PokéTCGuin v0.17.4 — service worker do PWA.
// Cache offline do app shell e dos dados do jogo (catálogos,
// coleções, efeitos). O save NÃO passa por aqui: no aparelho ele
// mora no armazenamento local (platform.js) e no executável
// Windows continua na pasta save/ ao lado do Jogo.exe — as rotas
// /api/ do shell local nunca são cacheadas nem interceptadas.
const CACHE = 'beta-test-poketcguin-v0.17.4-beta3';
// Versão que o SW anuncia ao ativar (main.js recarrega a página
// antiga uma vez por versão nova — ver registrarServiceWorker).
const VERSAO = CACHE.replace('beta-test-poketcguin-', '');
// Todo módulo importado (main + core) precisa estar aqui: na
// primeira visita eles baixam antes de o SW controlar a página,
// então só o precache garante abrir offline depois. O teste
// tests/graves-save-pwa.test.mjs compara os imports reais com
// esta lista. img/pacotes/ (110 artes, ~10 MB em todas as
// línguas) e img/moeda-icones/ (381 ícones, ~1,5 MB) ficam FORA
// de propósito: precache pesado p/ imagem que quase nunca é a
// usada — as que a pessoa realmente vê entram pelo cache de uso
// (fetch abaixo) e o jogo abre sem elas.
// Catálogos: só pt-BR (língua padrão) e en (reserva de regra/
// texto) — são os dois que garantirCatalogos() sempre carrega,
// então abrir offline depois da 1ª visita continua garantido.
// es/fr/de/it (~2,2 MB cada) NÃO precacheiam: quem joga numa
// delas baixa só a sua, e ela entra pelo cache de uso na troca
// de língua/boot com o SW ativo — offline depois de usada vale
// igual, sem todo mundo guardar 4 catálogos que nunca abre a
// cada versão nova (o activate abaixo ainda preserva o
// catálogo já usado na troca de versão do cache).
const APP_SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/main.js',
  'js/platform.js',
  'js/core/ai.js',
  'js/core/autodeck.js',
  'js/core/battle.js',
  'js/core/beta-test.js',
  'js/core/beta-cenarios.js',
  'js/core/coin.js',
  'js/core/competitivos.js',
  'js/core/deckbuilder.js',
  'js/core/decks.js',
  'js/core/effects.js',
  'js/core/energy.js',
  'js/core/especialista.js',
  'js/core/format.js',
  'js/core/glitter.js',
  'js/core/i18n.js',
  'js/core/ia-proibidas.js',
  'js/core/lideres.js',
  'js/core/loja.js',
  'js/core/nomes-ia.js',
  'js/core/packs.js',
  'js/core/partida-salva.js',
  'js/core/plataforma-ui.js',
  'js/core/rival.js',
  'js/core/save.js',
  'js/core/scroll.js',
  'js/core/apresentacao-moedas.js',
  'js/core/animacao-pilhas.js',
  'js/core/strings.js',
  'js/core/text.js',
  'js/core/tipos-conhecidos.js',
  'data/cartas.pt-BR.json',
  'data/cartas.en.json',
  'data/colecoes.json',
  'data/decks-competitivos.json',
  'data/decks-iniciais.json',
  'data/efeitos.json',
  'data/marcadores.json',
  'data/moeda-pokemon.json',
  'fonts/fa-solid-900-subset.woff2',
  'fonts/fa-regular-400-subset.woff2',
  'fonts/ptcg-font-19.ttf',
  'img/logo-poketcguin.svg',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-512.png',
  'img/apple-touch-icon.png',
  'img/verso-carta.jpg',
  'img/moeda-coroa.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // Um arquivo que falhe não pode impedir a instalação inteira.
      .then((cache) => Promise.allSettled(
        APP_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nomes = await caches.keys();
    const novo = await caches.open(CACHE);
    for (const nome of nomes) {
      if (nome === CACHE) continue;
      // Beta test: caches são da origem inteira — só mexe nos
      // caches beta-test; o cache do jogo principal fica intacto.
      if (!nome.startsWith('beta-test-')) continue;
      // Troca de versão não pode apagar o que só existe pelo
      // cache de uso: catálogo da língua que a pessoa usa
      // (es/fr/de/it fora do precache) e imagens já vistas
      // (pacotes/moeda) migram p/ o cache novo antes de o
      // antigo sumir — senão atualizar online e abrir offline
      // depois perderia a língua dela. O que o precache novo
      // já trouxe (pt-BR/en, código) nunca é sobrescrito pela
      // cópia velha. Preservar é bônus: falha aqui não trava
      // a ativação nem o claim.
      try {
        const antigo = await caches.open(nome);
        for (const pedido of await antigo.keys()) {
          const caminho = new URL(pedido.url).pathname;
          const preservar =
            /\/data\/cartas\.[^/]+\.json$/.test(caminho) ||
            caminho.includes('/img/pacotes/') ||
            caminho.includes('/img/moeda-icones/');
          if (!preservar) continue;
          if (await novo.match(pedido, { ignoreSearch: true })) continue;
          const guardado = await antigo.match(pedido);
          if (guardado) await novo.put(pedido, guardado);
        }
      } catch { /* segue p/ apagar o antigo */ }
      await caches.delete(nome);
    }
    await self.clients.claim();
    // Avisa as páginas abertas qual versão assumiu: quem já
    // estava controlado pelo SW anterior recarrega uma vez e
    // passa a rodar o código novo sem fechar/reabrir o PWA.
    // Avisar é bônus (igual preservar acima): falha aqui não
    // desfaz a ativação — o controllerchange da página cobre.
    try {
      const clientes = await self.clients.matchAll?.(
        { includeUncontrolled: true }) || [];
      for (const cliente of clientes) {
        cliente.postMessage({ tipo: 'sw-ativado', versao: VERSAO });
      }
    } catch { /* página segue na versão dela até reabrir */ }
  })());
});

// Página pede p/ o SW novo em espera assumir já (o install já
// chama skipWaiting; isto cobre SW esperando de uma visita
// anterior ou skipWaiting que não pegou).
self.addEventListener('message', (event) => {
  if (event.data?.tipo === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Shell local do executável (save/, ping, Limitless): direto,
  // sem cache — o save nunca pode vir de uma cópia velha.
  if (url.pathname.includes('/api/')) return;
  // nomes-ia.txt é editável: sempre da rede, sem cache, p/ a
  // edição valer na hora (offline, o jogo usa a reserva embutida).
  if (url.pathname.endsWith('/nomes-ia.txt')) return;
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    // Só o cache beta: caches.match global poderia responder
    // com entrada do jogo principal p/ a mesma URL.
    caches.open(CACHE)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((guardado) => {
      const rede = fetch(request).then((resposta) => {
        if (resposta && resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copia));
        }
        return resposta;
      }).catch(() => guardado);
      // Cache primeiro (offline e rápido), rede atualiza por trás.
      return guardado || rede;
    }));
});
