// v0.8.3 — IA vs IA sem mão sobre o Banco, carta derrotada saindo
// do lugar onde estava (Ativo ou Banco), mão de 1 a 59 cartas sempre
// selecionável e tela de pacotes sem hover/bold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createBattle, expandDeck, startBattle, setupChooseActive, attack,
  isBasicPokemon,
} from '../jogo/js/core/battle.js';
import { STRINGS } from '../jogo/js/core/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const readText = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const decks = read('../jogo/data/decks-iniciais.json');
const cards = read('../jogo/data/cartas.en.json');
const effects = read('../jogo/data/efeitos.json');
const main = readText('../jogo/js/main.js');
const css = readText('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

function cenario(seed = 42) {
  const state = createBattle({
    deckA: expandDeck(decks.grama.cartas),
    deckB: expandDeck(decks.fogo.cartas),
    cards, effects, seed, nomes: ['A', 'B'], iaB: true,
  });
  const idx = state.jogadores[0].mao.findIndex((id) => isBasicPokemon(state, id));
  setupChooseActive(state, 0, idx);
  assert.equal(startBattle(state).ok, true);
  state.jogadorAtual = 0;
  state.primeiroJogador = 1;
  state.jogadores[0].turnosJogados = 2;
  state.jogadores[1].turnosJogados = 2;
  state.eventosAnimacao = [];
  state.jogadores[0].ativo.energias = Array.from({ length: 5 },
    () => ({ id: 'mee-001', tipo: 'Grass' }));
  return state;
}
function atacar(state) {
  // Tenta os ataques com dano até um resolver sem pedir escolha
  // (escolha faltando desfaz a ação, então tentar o próximo é seguro).
  const ataques = cards[state.jogadores[0].ativo.id].attacks || [];
  let r = null;
  for (let k = 0; k < ataques.length; k++) {
    if (!ataques[k].damage) continue;
    r = attack(state, 0, k, {});
    if (!r.ok && r.precisaEscolha?.tipo === 'alvoPokemon') {
      r = attack(state, 0, k, { fila: [[r.precisaEscolha.opcoes[0].uid]] });
    }
    if (r.ok) return;
  }
  assert.equal(r?.ok, true, JSON.stringify(r));
}

test('IA vs IA: mão de cima em faixa própria, sem cobrir o Banco', () => {
  // Campo do espectador desce p/ reservar a faixa da mão visível.
  assert.ok(main.includes("batalha.espectador ? 'espectador' : ''"));
  assert.ok(css.includes('.campo.espectador { padding-top:104px;'));
  assert.ok(css.includes('.campo.espectador.com-banner { padding-top:216px;'));
  assert.ok(css.includes('.campo.espectador .banner-topo { top:104px; }'));
  // Mão visível (86px) termina em 94px; o Banco só começa depois dos
  // 104px de padding (+42px da barra de vida): sem sobreposição.
  assert.ok(css.includes('.mao-oponente.mao-visivel { top:8px;'));
  assert.ok(8 + 86 < 104, 'faixa da mão acima do Banco');
  // Cartas de cima continuam clicáveis p/ ler.
  assert.ok(main.includes('data-mao-visivel'));
  assert.ok(css.includes('.mao-visivel-carta:hover'));
});

test('derrotado no Ativo: evento sai do campo, com a uid dele', () => {
  const state = cenario(7);
  const opp = state.jogadores[1];
  const uid = opp.ativo.uid;
  opp.ativo.dano = 9999;
  opp.ativo.energias = [{ id: 'mee-002', tipo: 'Fire' }];
  atacar(state);
  const ev = state.eventosAnimacao.find((e) =>
    e.tipo === 'descarte' && e.jogador === 1 && e.uid === uid);
  assert.ok(ev, 'evento de descarte do nocaute com uid');
  assert.equal(ev.origem, 'campo', 'origem é o campo, não a mão');
  assert.ok(ev.ids.includes(opp.descarte.find((id) => id === ev.ids[0])));
  assert.ok(ev.ids.includes('mee-002'), 'Energia parte junto, do mesmo lugar');
});

test('derrotado no Banco: sai do banco onde está, dos dois lados', () => {
  for (const dono of [1, 0]) {
    const state = cenario(11 + dono);
    const p = state.jogadores[dono];
    const inst = {
      ...p.ativo, uid: `teste-banco-${dono}`, dano: 9999, pilha: [],
      energias: [{ id: 'mee-003', tipo: 'Water' }], ferramenta: null,
      condicoes: {}, efeitos: [],
    };
    p.banco = [inst];
    atacar(state);
    const ev = state.eventosAnimacao.find((e) =>
      e.tipo === 'descarte' && e.jogador === dono && e.uid === inst.uid);
    assert.ok(ev, `evento do banco do jogador ${dono}`);
    assert.equal(ev.origem, 'campo');
    assert.ok(ev.ids.includes(inst.id) && ev.ids.includes('mee-003'));
    assert.ok(!p.banco.includes(inst), 'saiu do banco');
  }
  // Interface captura o retângulo exato pela uid (Ativo ou Banco,
  // mesmo com cópias da mesma espécie em campo).
  assert.ok(main.includes('`.poke[data-uid="${CSS.escape(ev.uid)}"]`'));
  assert.ok(main.includes("ev.origem === 'estadio' ? 'estadio'"));
  assert.ok(main.includes('data-ancora="estadio"'));
});

// Geometria do leque replicando as fórmulas do CSS (v0.15.8: mão
// na largura inteira da parte de baixo, tamanho cheio até a faixa
// exposta cair a 36% da largura da carta, só então encolhe):
// varredura extrema de 1 a 59 cartas nas telas típicas.
function geometriaMao(vw, vh, n) {
  const celular = vw <= 900 || vh <= 520;
  const log = celular ? 0
    : vw <= 1150 ? 272 : Math.min(372, Math.max(300, vw * 0.24));
  const faixa = vw - log - 16; // 8px de cada lado (+ safe-area)
  const hCheia = celular
    ? Math.min(170, Math.max(76, vh * 0.25))
    : Math.min(240, Math.max(110, vh * 0.205));
  const wCheia = hCheia * 63 / 88;
  const w = n === 1 ? wCheia
    : Math.min(wCheia, faixa / (1 + 0.36 * (n - 1)));
  const h = w * 88 / 63;
  const margem = n === 1 ? 0 : Math.min(-16, (faixa - w) / (n - 1) - w);
  const passo = w + margem; // faixa exposta (clicável) de cada carta
  return { faixa, h, w, passo, total: w + (n - 1) * passo };
}
function geometriaTopo(vw, n) {
  const log = vw <= 1150 ? 272 : Math.min(372, Math.max(300, vw * 0.24));
  const campo = vw - log;
  const faixa = campo - (n > 12 ? 48 : 400) - 44; // contador
  const h = Math.max(54, 86 - Math.max(0, n - 8) * 0.7);
  const w = h * 63 / 88;
  const margem = n === 1 ? 0 : Math.min(-18, (faixa - w) / (n - 1) - w);
  const passo = w + margem;
  return { faixa, h, passo, total: w + (n - 1) * passo };
}

test('mão extrema: de 1 a 59 cartas sempre cabe e é selecionável', () => {
  for (const [vw, vh, passoMin] of [[1366, 768, 15], [1920, 1080, 15],
    [1024, 640, 10], [760, 360, 12], [844, 390, 13],
    [915, 412, 14], [1280, 720, 15], [1600, 900, 19]]) {
    for (let n = 1; n <= 59; n++) {
      const g = geometriaMao(vw, vh, n);
      assert.ok(g.total <= g.faixa + 0.6,
        `${vw}x${vh} n=${n}: total ${g.total.toFixed(0)} <= faixa ${g.faixa.toFixed(0)}`);
      if (n > 1) {
        assert.ok(g.passo >= passoMin,
          `${vw}x${vh} n=${n}: faixa clicável ${g.passo.toFixed(1)}px`);
      }
      if (vw <= 900 || vh <= 520) continue; // mão de cima: desktop
      const t = geometriaTopo(vw, n);
      assert.ok(t.total <= t.faixa + 0.6,
        `topo ${vw} n=${n}: total ${t.total.toFixed(0)} <= faixa ${t.faixa.toFixed(0)}`);
      if (n > 1) assert.ok(t.passo >= 10, `topo ${vw} n=${n}: ${t.passo.toFixed(1)}px`);
    }
  }
  // Extremos documentados (v0.15.8): 59 cartas com faixa exposta
  // de ~16px em 1366x768 e ~25px em 1920x1080, dentro da faixa.
  assert.ok(Math.abs(geometriaMao(1366, 768, 59).passo - 16.8) < 0.3);
  assert.ok(Math.abs(geometriaMao(1920, 1080, 59).passo - 25.2) < 0.3);
  // Fórmulas no CSS/JS (leque calculado; v0.15.8: mão do jogador
  // na largura inteira, JS só informa a quantidade, sem derrubar
  // a altura por 118/n como antes).
  assert.ok(css.includes('margin-left:min(-16px, calc((100% - var(--w-mao)) /'));
  assert.ok(css.includes('.mao-jogador.mao-grande { width:auto; }'));
  assert.ok(css.includes('.mao-oponente.mao-grande { width:calc(100% - 48px); }'));
  assert.ok(main.includes('--n-mao:${Math.max(1, maoParaMostrar.length)}'));
  assert.ok(!main.includes('118 / maoParaMostrar.length'));
  assert.ok(main.includes("maoParaMostrar.length > 12 ? ' mao-grande' : ''"));
  // Transition suave e hover preservados (sem escalar em mão enorme).
  assert.ok(css.includes('margin-left .35s ease'));
  assert.ok(css.includes('.mao-jogador.mao-grande .carta-mao:hover'));
});

test('pacotes: sem hover na div; v0.15.0 um botão por pacote', () => {
  assert.ok(!css.includes('.loja-pacote:hover'), 'sem efeito hover no pacote');
  const tela = main.slice(main.indexOf('function telaPacotes()'),
    main.indexOf('function telaColecao()'));
  // Guardado só Abrir (vermelho), sem guardado só Comprar (azul).
  assert.ok(tela.includes('loja-abrir'));
  assert.ok(tela.includes('data-abrir-pacote-colecao'));
  assert.ok(tela.includes('data-comprar-pacote-colecao'));
  assert.ok(tela.includes('${guardados > 0'));
  assert.ok(tela.includes("c.moedas >= preco ? '' : 'disabled'"));
});

test('versão v0.9 nas 6 línguas, mesmo número de chaves', () => {
  const n = Object.keys(STRINGS['pt-BR']).length;
  for (const lang of LINGUAS) {
    assert.equal(STRINGS[lang].version, 'v0.16.7', lang);
    assert.equal(Object.keys(STRINGS[lang]).length, n, lang);
  }
});
