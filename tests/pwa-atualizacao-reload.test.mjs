// Atualização do PWA (sw.js + registrarServiceWorker no main.js):
// versão nova ativa, anuncia a versão e a página antiga recarrega
// UMA vez (marca da versão no sessionStorage) — sem loop depois
// do reload, sem reload na primeira visita, sem reload offline,
// e versão seguinte na mesma aba recarrega de novo. SW em espera
// recebe skip-waiting e voltar p/ frente procura versão nova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const swJs = texto('../jogo/sw.js');
const versaoSw = swJs.match(/const CACHE = 'poketcguin-([^']+)';/)[1];

// --- Página simulada: código real de registrarServiceWorker
const inicio = mainJs.indexOf('const CHAVE_RECARREGAR_SW');
const fim = mainJs.indexOf('\nfunction ligarCelularEPwa', inicio);
assert.ok(inicio >= 0 && fim > inicio, 'registrarServiceWorker existe');
const trecho = mainJs.slice(inicio, fim);

function workerFalso(state = 'installed') {
  const ouvintes = {};
  return {
    state,
    mensagens: [],
    addEventListener: (tipo, fn) => { ouvintes[tipo] = fn; },
    postMessage(msg) { this.mensagens.push(msg); },
    mudarEstado(novo) { this.state = novo; ouvintes.statechange?.(); },
  };
}

function montarPagina(opcoes = {}) {
  const {
    controlador = { nome: 'sw-antigo' },
    online = true,
    protocolo = 'https:',
    comServiceWorker = true,
    armazenamento = new Map(),
    registro = {},
    registrarFalha = false,
  } = opcoes;
  const ouvintesContainer = {};
  const ouvintesDocumento = {};
  const pagina = {
    reloads: 0,
    chamadasRegister: [],
    atualizacoesPedidas: 0,
    armazenamento,
  };
  const reg = {
    waiting: null,
    installing: null,
    ouvintes: {},
    addEventListener(tipo, fn) { this.ouvintes[tipo] = fn; },
    update: async () => {
      pagina.atualizacoesPedidas++;
      if (registro.updateFalha) throw new Error('offline');
    },
    ...registro,
  };
  pagina.registro = reg;
  const container = {
    controller: controlador,
    addEventListener: (tipo, fn) => { ouvintesContainer[tipo] = fn; },
    register: async (url, opts) => {
      pagina.chamadasRegister.push([url, opts]);
      if (registrarFalha) throw new Error('offline');
      return reg;
    },
  };
  const navigator = { onLine: online };
  if (comServiceWorker) navigator.serviceWorker = container;
  pagina.navigator = navigator;
  const location = {
    protocol: protocolo,
    reload: () => { pagina.reloads++; },
  };
  const documento = {
    visibilityState: 'visible',
    addEventListener: (tipo, fn) => { ouvintesDocumento[tipo] = fn; },
  };
  pagina.documento = documento;
  const sessionStorage = opcoes.sessionStorage || {
    getItem: (k) => armazenamento.get(k) ?? null,
    setItem: (k, v) => armazenamento.set(k, v),
  };
  const registrar = new Function(
    'navigator', 'location', 'document', 'sessionStorage',
    `${trecho}\nreturn registrarServiceWorker;`)(
    navigator, location, documento, sessionStorage);
  pagina.registrar = async () => {
    registrar();
    // register().then(...) liga updatefound/visibilitychange:
    await new Promise((r) => setTimeout(r, 0));
  };
  pagina.anunciar = (versao) => ouvintesContainer.message?.(
    { data: { tipo: 'sw-ativado', versao } });
  pagina.trocarControlador = () => ouvintesContainer.controllerchange?.();
  pagina.voltarParaFrente = async () => {
    ouvintesDocumento.visibilitychange?.();
    await new Promise((r) => setTimeout(r, 0));
  };
  return pagina;
}

test('primeira visita: SW ativando não recarrega a página', async () => {
  const pagina = montarPagina({ controlador: null });
  await pagina.registrar();
  assert.deepEqual(pagina.chamadasRegister,
    [['sw.js', { updateViaCache: 'none' }]],
    'sw.js fora do cache HTTP p/ detectar versão nova na hora');
  pagina.anunciar(versaoSw);
  pagina.trocarControlador();
  assert.equal(pagina.reloads, 0);
  assert.equal(pagina.armazenamento.size, 0, 'sem marca gravada');
});

test('atualização: recarrega uma vez e não entra em loop', async () => {
  const armazenamento = new Map();
  const pagina = montarPagina({ armazenamento });
  await pagina.registrar();
  pagina.anunciar('v9.9.9');
  assert.equal(pagina.reloads, 1);
  assert.deepEqual([...armazenamento.values()], ['v9.9.9'],
    'marca é a versão recarregada');
  // Mesmo anúncio + controllerchange repetidos na mesma página:
  pagina.anunciar('v9.9.9');
  pagina.trocarControlador();
  assert.equal(pagina.reloads, 1);
  // Depois do reload (página nova, mesmo sessionStorage): o
  // mesmo anúncio/controllerchange não recarrega de novo.
  const recarregada = montarPagina({ armazenamento });
  await recarregada.registrar();
  recarregada.anunciar('v9.9.9');
  recarregada.trocarControlador();
  assert.equal(recarregada.reloads, 0, 'sem loop pós-reload');
  // Versão seguinte na mesma aba recarrega outra vez:
  recarregada.anunciar('v9.9.10');
  assert.equal(recarregada.reloads, 1);
});

test('controllerchange sozinho recarrega uma vez, sem loop', async () => {
  const armazenamento = new Map();
  const pagina = montarPagina({ armazenamento });
  await pagina.registrar();
  pagina.trocarControlador();
  assert.equal(pagina.reloads, 1);
  const recarregada = montarPagina({ armazenamento });
  await recarregada.registrar();
  recarregada.trocarControlador();
  assert.equal(recarregada.reloads, 0);
  // Mas o anúncio da versão seguinte ainda libera o reload:
  recarregada.anunciar('v9.9.9');
  assert.equal(recarregada.reloads, 1);
});

test('offline: não recarrega nem grava marca', async () => {
  const pagina = montarPagina({ online: false });
  await pagina.registrar();
  pagina.anunciar('v9.9.9');
  pagina.trocarControlador();
  assert.equal(pagina.reloads, 0);
  assert.equal(pagina.armazenamento.size, 0,
    'sem marca: anúncio repetido online ainda recarrega');
  pagina.navigator.onLine = true;
  pagina.anunciar('v9.9.9');
  assert.equal(pagina.reloads, 1);
});

test('SW em espera/instalando recebe skip-waiting só em atualização', async () => {
  const esperando = workerFalso();
  const pagina = montarPagina({ registro: { waiting: esperando } });
  await pagina.registrar();
  assert.deepEqual(esperando.mensagens, [{ tipo: 'skip-waiting' }]);

  const instalando = workerFalso('installing');
  const pagina2 = montarPagina();
  await pagina2.registrar();
  pagina2.registro.installing = instalando;
  pagina2.registro.ouvintes.updatefound();
  instalando.mudarEstado('installed');
  assert.deepEqual(instalando.mensagens, [{ tipo: 'skip-waiting' }]);

  // Primeira instalação (sem controlador): ninguém é apressado.
  const esperandoNovo = workerFalso();
  const pagina3 = montarPagina({
    controlador: null, registro: { waiting: esperandoNovo },
  });
  await pagina3.registrar();
  assert.deepEqual(esperandoNovo.mensagens, []);
});

test('voltar p/ frente procura versão nova; offline/oculto não', async () => {
  const pagina = montarPagina();
  await pagina.registrar();
  await pagina.voltarParaFrente();
  assert.equal(pagina.atualizacoesPedidas, 1);
  pagina.documento.visibilityState = 'hidden';
  await pagina.voltarParaFrente();
  assert.equal(pagina.atualizacoesPedidas, 1, 'oculto não procura');
  pagina.documento.visibilityState = 'visible';
  pagina.navigator.onLine = false;
  await pagina.voltarParaFrente();
  assert.equal(pagina.atualizacoesPedidas, 1, 'offline não procura');
  assert.equal(pagina.reloads, 0);
});

test('update()/register() falhando offline: sem erro, sem reload', async () => {
  const pagina = montarPagina({ registro: { updateFalha: true } });
  await pagina.registrar();
  await pagina.voltarParaFrente(); // update rejeita, catch segura
  assert.equal(pagina.reloads, 0);

  const semRegistro = montarPagina({ registrarFalha: true });
  await semRegistro.registrar();
  semRegistro.anunciar('v9.9.9');
  assert.equal(semRegistro.reloads, 1,
    'ouvintes valem mesmo se register() falhou uma vez');
});

test('sem serviceWorker ou fora de http(s): não registra', async () => {
  const semSw = montarPagina({ comServiceWorker: false });
  await semSw.registrar();
  assert.deepEqual(semSw.chamadasRegister, []);
  const arquivo = montarPagina({ protocolo: 'file:' });
  await arquivo.registrar();
  assert.deepEqual(arquivo.chamadasRegister, [],
    'executável/file não ganha SW');
});

test('sessionStorage indisponível: trava em memória segura a página', async () => {
  const pagina = montarPagina({
    sessionStorage: {
      getItem() { throw new Error('negado'); },
      setItem() { throw new Error('negado'); },
    },
  });
  await pagina.registrar();
  pagina.anunciar('v9.9.9');
  pagina.anunciar('v9.9.9');
  pagina.trocarControlador();
  assert.equal(pagina.reloads, 1);
});

test('ligarCelularEPwa usa registrarServiceWorker', () => {
  const ligar = mainJs.slice(mainJs.indexOf('function ligarCelularEPwa()'));
  assert.ok(ligar.slice(0, ligar.indexOf('\n}'))
    .includes('registrarServiceWorker();'));
});

// --- SW real: anúncio no activate + skip-waiting por mensagem
function montarSW(comMatchAll = true) {
  const ouvintes = {};
  const lojas = new Map();
  const sw = { skipWaitingChamadas: 0, reivindicou: false, clientes: [] };
  const abrir = (nome) => {
    if (!lojas.has(nome)) lojas.set(nome, new Map());
    const loja = lojas.get(nome);
    return {
      add: async (url) => loja.set(url, { ok: true }),
      put: async (pedido, resp) => loja.set(pedido.url || pedido, resp),
      match: async (pedido) => loja.get(pedido.url || pedido),
      keys: async () => [...loja.keys()].map((url) => ({ url })),
    };
  };
  const caches = {
    open: async (nome) => abrir(nome),
    keys: async () => [...lojas.keys()],
    delete: async (nome) => lojas.delete(nome),
    match: async () => undefined,
  };
  const cliente = {
    mensagens: [],
    postMessage(msg) { this.mensagens.push(msg); },
  };
  sw.clientes.push(cliente);
  const self = {
    addEventListener: (tipo, fn) => { ouvintes[tipo] = fn; },
    skipWaiting: async () => { sw.skipWaitingChamadas++; },
    clients: {
      claim: async () => { sw.reivindicou = true; },
      ...(comMatchAll
        ? { matchAll: async () => sw.clientes } : {}),
    },
    location: { origin: 'https://exemplo.test' },
  };
  const fetchFalso = async () => ({ ok: true, clone() { return this; } });
  new Function('self', 'caches', 'fetch', swJs)(self, caches, fetchFalso);
  sw.disparar = async (tipo, evento = {}) => {
    let espera;
    ouvintes[tipo]({ waitUntil: (p) => { espera = p; }, ...evento });
    await espera;
  };
  sw.ouvintes = ouvintes;
  return sw;
}

test('SW activate: claim e anúncio da versão p/ as páginas', async () => {
  const sw = montarSW();
  await sw.disparar('install');
  await sw.disparar('activate');
  assert.ok(sw.reivindicou, 'clients.claim continua');
  assert.deepEqual(sw.clientes[0].mensagens,
    [{ tipo: 'sw-ativado', versao: versaoSw }],
    'versão anunciada é a do CACHE (troca junto no bump)');
});

test('SW sem matchAll não quebra o activate; skip-waiting funciona', async () => {
  const sw = montarSW(false);
  await sw.disparar('install');
  await sw.disparar('activate'); // anunciar é bônus, não trava
  assert.ok(sw.reivindicou);
  const antes = sw.skipWaitingChamadas;
  sw.ouvintes.message({ data: { tipo: 'skip-waiting' } });
  assert.equal(sw.skipWaitingChamadas, antes + 1);
  sw.ouvintes.message({ data: { tipo: 'outra-coisa' } });
  sw.ouvintes.message({});
  assert.equal(sw.skipWaitingChamadas, antes + 1,
    'mensagem desconhecida não apressa o SW');
});
