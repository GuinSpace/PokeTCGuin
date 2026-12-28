// PokéTCGuin v0.16.8 — service worker do PWA.
// Cache offline do app shell e dos dados do jogo (catálogos,
// coleções, efeitos). O save NÃO passa por aqui: no aparelho ele
// mora no armazenamento local (platform.js) e no executável
// Windows continua na pasta save/ ao lado do Jogo.exe — as rotas
// /api/ do shell local nunca são cacheadas nem interceptadas.
const CACHE = 'poketcguin-v0.16.8';
const APP_SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/main.js',
  'js/platform.js',
  'js/core/ai.js',
  'js/core/battle.js',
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
  'js/core/loja.js',
  'js/core/nomes-ia.js',
  'js/core/packs.js',
  'js/core/rival.js',
  'js/core/save.js',
  'js/core/scroll.js',
  'js/core/apresentacao-moedas.js',
  'js/core/animacao-pilhas.js',
  'js/core/strings.js',
  'js/core/text.js',
  'data/cartas.pt-BR.json',
  'data/cartas.en.json',
  'data/cartas.es.json',
  'data/cartas.fr.json',
  'data/cartas.de.json',
  'data/cartas.it.json',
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
  event.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes
        .filter((nome) => nome !== CACHE)
        .map((nome) => caches.delete(nome))))
      .then(() => self.clients.claim()));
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
    caches.match(request, { ignoreSearch: true }).then((guardado) => {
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
