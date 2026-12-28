// v0.15.8 — mão do jogador em tamanho cheio por muito mais
// cartas (print dele, celular deitado: ~10 cartas já miúdas no
// centro, sobrando largura dos dois lados). Pedido literal:
// mesmo tamanho de quando há poucas por uma quantidade bem maior
// antes de diminuir, mão ocupando toda a parte de baixo e
// deck/descarte subindo poucos pixels. Implementação em três
// estágios no CSS a partir de --n-mao: tamanho cheio com leque
// natural, leque apertando mantendo o tamanho, e só então a
// carta encolhe mantendo a faixa exposta em 36% da largura dela.
// Save compatível (schema v5), coroa intocada, sem commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const bloco = css.slice(css.indexOf('v0.15.8 — mão em tamanho cheio'));
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

// Geometria replicando as fórmulas do bloco v0.15.8 do app.css
// (safe-area zero): faixa = campo - 16px; tamanho cheio como o de
// poucas cartas; encolhe só p/ a faixa exposta ficar em 36% da
// largura; leque pela margem negativa de sempre (-16px natural).
function mao(vw, vh, n) {
  const celular = vw <= 900 || vh <= 520;
  const log = celular ? 0
    : vw <= 1150 ? 272 : Math.min(372, Math.max(300, vw * 0.24));
  const faixa = vw - log - 16;
  const hCheia = celular
    ? Math.min(170, Math.max(76, vh * 0.25))
    : Math.min(240, Math.max(110, vh * 0.205));
  const wCheia = hCheia * 63 / 88;
  const w = n === 1 ? wCheia
    : Math.min(wCheia, faixa / (1 + 0.36 * (n - 1)));
  const passo = n === 1 ? w
    : Math.min(w - 16, (faixa - w) / (n - 1));
  return { faixa, h: w * 88 / 63, hCheia, w, passo,
    total: w + (n - 1) * passo };
}
// Como era na v0.15.7 (p/ comparar): faixa reservando os cantos e
// altura derrubada por 118/n vh a partir de 7 cartas.
function maoAntes(vw, vh, n) {
  const celular = vw <= 900 || vh <= 520;
  const log = celular ? 0
    : Math.min(372, Math.max(300, vw * 0.24));
  const faixa = vw - log
    - (n > 12 ? (celular ? 190 : 48) : (celular ? 310 : 400));
  const hCheia = celular
    ? Math.min(170, Math.max(76, vh * 0.25))
    : Math.min(240, Math.max(110, vh * 0.205));
  const h = n <= 6 ? hCheia
    : Math.max(8, Math.min(20.5, 118 / n)) / 100 * vh;
  const w = h * 63 / 88;
  const passo = n === 1 ? w
    : Math.min(w - 16, (faixa - w) / (n - 1));
  return { faixa, h, w, passo };
}

const TELAS = [
  // largura, altura, leque aperta a partir de, tamanho cheio até
  [760, 360, 16, 30],
  [844, 390, 16, 31],
  [915, 412, 16, 32],
  [1280, 720, 11, 23],
  [1600, 900, 11, 23],
];

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.0', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.0<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.17.0';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('JS só informa a quantidade; nada de derrubar altura por 118/n', () => {
  assert.ok(main.includes(
    'const estiloMao = ` style="--n-mao:'
    + '${Math.max(1, maoParaMostrar.length)}"`;'));
  assert.ok(!main.includes('118 / maoParaMostrar.length'));
  assert.ok(!main.includes('--h-mao:${'));
});

test('CSS: largura inteira, safe-area e fórmula dos três estágios', () => {
  assert.ok(bloco.includes('--h-mao-cheia:clamp(110px,20.5vh,240px)'));
  assert.ok(bloco.includes(
    '--h-mao-cheia:clamp(76px,25dvh,170px)'));
  assert.ok(bloco.includes(
    '--largura-mao:calc(100dvw - clamp(300px,24vw,372px) - 16px'));
  assert.ok(bloco.includes('--largura-mao:calc(100dvw - 272px - 16px'));
  assert.ok(bloco.includes('--largura-mao:calc(100dvw - 16px'));
  assert.ok(bloco.includes('env(safe-area-inset-left)'));
  assert.ok(bloco.includes('env(safe-area-inset-right)'));
  assert.ok(bloco.includes(
    '--h-mao:min(var(--h-mao-cheia),'));
  assert.ok(bloco.includes(
    'calc(var(--largura-mao) / (1 + 0.36 * (var(--n-mao) - 1))'));
  // Mão de ponta a ponta na parte de baixo, sem reservar cantos.
  assert.ok(bloco.includes(
    '.mao-jogador { left:calc(8px + env(safe-area-inset-left));'));
  assert.ok(bloco.includes(
    'right:calc(8px + env(safe-area-inset-right));'));
  assert.ok(bloco.includes('width:auto; transform:none; }'));
  assert.ok(bloco.includes('.mao-jogador.mao-grande { width:auto; }'));
  // Leque natural/apertando continua na margem da carta, com
  // transition suave de reorganização e lugar reservado invisível.
  assert.ok(css.includes(
    'margin-left:min(-16px, calc((100% - var(--w-mao)) /'));
  assert.ok(css.includes('margin-left .35s ease'));
  assert.ok(css.includes('.entrando-mao { opacity:0 !important;'));
  // Carta segurada sem crescer (v0.15.2) mantida.
  assert.ok(css.includes('.fantasma-arrasto { width:auto;'));
  assert.ok(css.includes(
    '.carta-mao:hover, .carta-mao.selecionada {'
    + ' transform:translateY(-52px); }'));
});

test('deck/descarte sobem 8px; nome fora de baixo da mão', () => {
  // Desktop: era mão visível + 16, vira + 24 (Prêmios acima).
  // O nome morou nessa linha na v0.15.8; na v0.16.0 ele foi p/
  // junto do marcador de turno (divisa) — cobertura em v016.
  assert.ok(bloco.includes(
    '.pilhas-jogador { bottom:calc(var(--mao-visivel) + 24px); }'));
  assert.ok(!bloco.includes('.nome-jogador { bottom:'));
  assert.ok(bloco.includes(
    '.premios-jogador { bottom:calc(var(--mao-visivel) + 50px); }'));
  // Celular: era + 8, vira + 16 (Prêmios + 24, alguns px mais
  // baixos p/ espelhar o respiro do lado do oponente).
  assert.ok(bloco.includes(
    '.pilhas-jogador { bottom:calc(var(--mao-visivel) + 16px); }'));
  assert.ok(bloco.includes(
    '.premios-jogador { bottom:calc(var(--mao-visivel) + 24px); }'));
  // Banco/Energias: reserva segue a parte visível da mão (v0.15.5),
  // então mão em tamanho cheio não cobre banco nem Energias.
  assert.ok(css.includes(
    '.banco-jogador { margin-bottom:calc(var(--mao-visivel)'
    + ' + 14px); }'));
  assert.ok(css.includes('--mao-visivel:calc(var(--h-mao) * 0.66)'));
});

test('tamanhos por quantidade/largura: cheia, aperta, encolhe', () => {
  for (const [vw, vh, aperta, cheiaAte] of TELAS) {
    // Antes: tamanho cheio só até 6 cartas, em qualquer tela.
    assert.equal(maoAntes(vw, vh, 6).h, mao(vw, vh, 6).hCheia);
    assert.ok(maoAntes(vw, vh, 7).h < mao(vw, vh, 7).hCheia,
      `${vw}: antes já encolhia com 7`);
    for (let n = 1; n <= 59; n++) {
      const g = mao(vw, vh, n);
      // Sempre dentro da largura inteira da parte de baixo.
      assert.ok(g.total <= g.faixa + 0.6,
        `${vw}x${vh} n=${n}: total ${g.total.toFixed(0)}`
        + ` > faixa ${g.faixa.toFixed(0)}`);
      // Tamanho cheio até o limite medido; encolhe só depois.
      if (n <= cheiaAte) {
        assert.ok(Math.abs(g.h - g.hCheia) < 0.01,
          `${vw}x${vh} n=${n}: h ${g.h.toFixed(1)}`
          + ` != cheia ${g.hCheia.toFixed(1)}`);
      } else {
        assert.ok(g.h < g.hCheia,
          `${vw}x${vh} n=${n}: já devia encolher`);
        // Encolhendo, a faixa exposta fica em 36% da largura.
        assert.ok(Math.abs(g.passo - 0.36 * g.w) < 0.6,
          `${vw}x${vh} n=${n}: passo ${g.passo.toFixed(1)}`);
      }
      // Leque natural (passo = largura - 16) até apertar.
      if (n > 1 && n < aperta) {
        assert.ok(Math.abs(g.passo - (g.w - 16)) < 0.01,
          `${vw}x${vh} n=${n}: leque apertou cedo`);
      }
      if (n >= aperta && n <= cheiaAte) {
        assert.ok(g.passo < g.w - 16,
          `${vw}x${vh} n=${n}: leque devia estar apertando`);
        assert.ok(Math.abs(g.h - g.hCheia) < 0.01,
          `${vw}x${vh} n=${n}: apertou encolhendo`);
      }
      // Selecionável de 1 a 59: faixa exposta nunca some.
      if (n > 1) {
        assert.ok(g.passo >= 12,
          `${vw}x${vh} n=${n}: faixa ${g.passo.toFixed(1)}px`);
      }
    }
    // Sem salto de tamanho ao passar do limite do tamanho cheio.
    const salto = mao(vw, vh, cheiaAte).h
      - mao(vw, vh, cheiaAte + 1).h;
    assert.ok(salto > 0 && salto < 6,
      `${vw}: salto de ${salto.toFixed(1)}px ao encolher`);
  }
});

test('print dele: 10 cartas no celular voltam ao tamanho cheio', () => {
  // 760x360, 10 cartas: antes carta de ~42px numa faixa de 450px;
  // agora 90px (cheia) espalhando 500px da largura inteira, com
  // faixa exposta de ~48px por carta p/ o dedo.
  const antes = maoAntes(760, 360, 10);
  const depois = mao(760, 360, 10);
  assert.ok(Math.abs(antes.h - 42.5) < 0.6, `antes ${antes.h}`);
  assert.equal(antes.faixa, 450);
  assert.ok(Math.abs(depois.h - 90) < 0.01);
  assert.ok(Math.abs(depois.passo - 48.4) < 0.6);
  assert.ok(Math.abs(depois.total - 500) < 2);
  // 15 cartas ainda cheias e já usando a largura quase toda;
  // antes a faixa exposta era de ~5px (inselecional no dedo).
  assert.ok(Math.abs(mao(760, 360, 15).h - 90) < 0.01);
  assert.ok(maoAntes(760, 360, 15).passo < 6);
  assert.ok(mao(760, 360, 15).passo > 48);
  // Desktop 1280x720, 10 cartas: antes ~85px, agora cheias 148px.
  assert.ok(Math.abs(maoAntes(1280, 720, 10).h - 85) < 1);
  assert.ok(Math.abs(mao(1280, 720, 10).h - 147.6) < 0.6);
});
