// Auto-deck no celular deitado (print do Guinsilva, 2026-12-29):
// o modal de escolha dos elementos cortava embaixo — Incolor
// parcial, Cancelar/Montar fora da tela e sem scroll. Causa: era
// o único modal sem rolagem própria, herdando o flex com quebra
// e o max-height da .modal-caixa genérica. Correção só no
// celular (desktop aprovado intacto): caixa em bloco, rolagem
// própria contida e ações grudadas embaixo. Render conferido em
// Chromium headless 760x360/844x390/360x640 (ações sempre na
// tela, último elemento alcançável rolando) e 1280x720 sem
// mudança de layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = texto('../jogo/css/app.css');
const mainJs = texto('../jogo/js/main.js');
const bloco = css.slice(css.indexOf('Auto-deck no celular deitado'));

test('auto-deck mobile: bloco rolável, ações grudadas embaixo', () => {
  assert.ok(bloco.length > 0);
  // Só dentro da media query do celular: desktop não muda.
  assert.ok(bloco.startsWith('Auto-deck no celular deitado'));
  const media = bloco.indexOf(
    '@media (max-width:900px), (max-height:520px) and (pointer:coarse)');
  assert.ok(media > 0);
  const regras = bloco.slice(media);
  assert.ok(regras.includes(
    '.modal-caixa.caixa-auto-deck, .modal-caixa.caixa-duplicar-deck'));
  assert.ok(regras.includes('display:block'));
  assert.ok(regras.includes('max-height:calc(100dvh - 20px)'));
  assert.ok(regras.includes('overflow-y:auto'));
  assert.ok(regras.includes('overscroll-behavior:contain'));
  assert.ok(regras.includes('env(safe-area-inset-bottom)'));
  // Cancelar/Montar sempre alcançáveis, alvo de dedo de 48px.
  assert.ok(regras.includes(
    '.caixa-auto-deck .nome-capa-acoes { position:sticky;'));
  assert.ok(regras.includes(
    '.caixa-auto-deck .nome-capa-acoes .botao { flex:1;'));
  assert.ok(regras.includes('min-height:48px'));
  // Fora da media query, a caixa continua como aprovada no
  // desktop (só a largura máxima da v0.16.3, sem overflow novo).
  const foraDoBloco = css.slice(0, css.indexOf(
    'Auto-deck no celular deitado'));
  assert.ok(foraDoBloco.includes(
    '.modal-caixa.caixa-auto-deck { max-width:560px; }'));
  assert.ok(!foraDoBloco.includes(
    '.caixa-auto-deck .nome-capa-acoes { position:sticky;'));
});

test('modal do auto-deck nasce no topo da rolagem ao abrir', () => {
  // abrirModal zera o scroll da caixa reutilizada (v0.16.1): a
  // rolagem nova do auto-deck não abre já rolada p/ baixo.
  assert.ok(mainJs.includes("'caixa-auto-deck');"));
  assert.ok(mainJs.includes('else zerarScrolls(caixa);'));
});

test('auditoria: nenhum modal irmão sem rolagem própria', () => {
  // Cada modal do jogo rola por dentro (caixa ou coluna de
  // detalhes), então nenhum botão fica fora da tela sem scroll
  // no celular deitado.
  const rolaveis = [
    '.modal-caixa.competitivo-modal', // importar/exportar decklist
    '.modal-caixa.caixa-venda', // confirmar venda/aviso
    '.modal-caixa.caixa-sair-editor', // sair sem salvar
    '.modal-caixa.caixa-duplicar-deck', // duplicar qual deck
    '.caixa-nome-capa', // nome + capa
    '.modal-caixa.caixa-pacote-aberto', // pacote aberto
    '.modal-caixa.popup-descarte', // descarte/zona perdida/reveladas
    '.modal-escolha-caixa', // escolha de busca/opções (batalha)
    '.modal-opcoes-caixa', // escolha entre efeitos
    '.modal-caixa.caixa-auto-deck', // escolha dos elementos
  ];
  for (const seletor of rolaveis) {
    const i = css.indexOf(seletor);
    assert.ok(i >= 0, seletor);
  }
  // As regras de overflow que cobrem esses modais existem.
  for (const trecho of [
    '.modal-caixa.competitivo-modal, .modal-caixa.caixa-venda,',
    'max-height:92dvh; overflow-y:auto; }', // nome+capa
    'max-height:92dvh; overflow-y:auto; position:relative;', // pacote
    'max-height:90vh; overflow-y:auto; }', // descarte
    'max-height:88vh; overflow-y:auto; }', // escolha de busca
    'max-height:92dvh; overflow:auto; }', // opções entre efeitos
  ]) assert.ok(css.includes(trecho), trecho);
  // Leitura da carta: coluna de detalhes rola, carta inteira.
  assert.ok(css.includes('.popup-carta .detalhes { flex:1 1 auto;'));
  assert.ok(css.includes('overflow-y:auto; }'));
});
