// Relato 2026-12-28: arrastar o Ativo na preparação deixava a mão
// inteira apagada, mesmo com outro Básico podendo ir p/ o Banco.
// Clique (pop-up) não fazia isso. Causa: o arrasto reserva 500ms
// de animação (prepararAnimacao) e o redesenho nasce com a mão
// apagada (alvosValidos bloqueia durante aguardandoAnimacao), mas
// o watchdog que redesenha ao expirar só cobria a fase 'jogando'
// no turno do jogador — na preparação nada redesenhava depois.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');

function trecho(inicio, fim) {
  const a = mainJs.indexOf(inicio);
  assert.ok(a >= 0, `não achei: ${inicio}`);
  const b = mainJs.indexOf(fim, a);
  assert.ok(b > a, `não achei fim: ${fim}`);
  return mainJs.slice(a, b);
}

test('arrasto na preparação reserva animação e apaga a mão no redesenho', () => {
  // É essa reserva que diferencia arrasto de clique no pop-up.
  const preparar = trecho('function prepararAnimacao()',
    '// Limpeza do efeito breve');
  assert.ok(preparar.includes("batalha.origemArrasto?.tipo === 'mao'"));
  assert.ok(preparar.includes('duracao = Math.max(duracao, 500);'));
  const alvos = trecho('function alvosValidos(maoIndex)',
    '// Moedas antes da escolha');
  assert.ok(alvos.includes('aguardandoAnimacao()) return vazio;'));
  // Com Ativo já posto, Básico da mão tem Banco como alvo válido.
  assert.ok(alvos.includes(
    "if (eu.ativo && eu.banco.length < limiteBanco(state, 0))"));
});

test('preparação com animação pendente redesenha ao expirar', () => {
  const bloco = trecho('function garantirRevisaoBatalha()',
    '// Turno do oponente passo a passo');
  assert.ok(bloco.includes("state.fase === 'preparacao'"),
    'watchdog precisa cobrir a preparação, não só jogando');
  assert.ok(bloco.includes('restoAnimacao() > 0'));
  assert.ok(bloco.includes('}, restoAnimacao() + 60);'));
  // Turno normal continua coberto (sem regressão do relato anterior).
  assert.ok(bloco.includes(
    "state.fase === 'jogando' && state.jogadorAtual === 0"));
});
