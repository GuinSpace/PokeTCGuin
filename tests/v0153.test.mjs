// v0.15.3 — correção dele (print da escolha de cartas): nos
// pop-ups CENTRAIS os botões ficam dentro do próprio pop-up,
// como antes — Confirmar/Ver a mesa no rodapé do modal de
// escolha, Voltar à escolha na faixa minimizada e Cancelar no
// banner do alvo. A troca pelo Encerrar turno/Desistir da
// v0.15.2 vale só p/ os pop-ups do TOPO (preparação, fim de
// partida e faixa de decisão sim/não, revirar moedas e gatilho
// de habilidade). Sem parágrafo continua valendo p/ todos.
// Save compatível (schema v5), coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const modal = main.slice(main.indexOf('function modalBuscaHtml()'),
  main.indexOf('// Atualiza contador/destaques da busca'));
const bannerAcoes = main.slice(main.indexOf("  let banner = '';"),
  main.indexOf('  const seloTurno ='));
const cssNovo = css.slice(css.indexOf(
  '/* ================= v0.15.3'));

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.16.5', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
    // Rótulos dos botões centrais existem nas 6 línguas.
    for (const chave of ['confirmar', 'verMesa', 'voltarEscolha',
      'cancelar', 'comecarBatalha', 'revanche', 'sim', 'nao']) {
      assert.ok(STRINGS[l][chave], `${l} sem ${chave}`);
    }
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.16.5<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.16.5';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('centrais: botões dentro do próprio pop-up, como antes', () => {
  // Modal de escolha: rodapé dentro da caixa, Ver a mesa à
  // esquerda e Confirmar (destaque, com a trava do mínimo) à
  // direita, depois das cartas.
  const rodape = modal.indexOf('<div class="busca-rodape">');
  assert.ok(rodape > modal.indexOf('busca-opcoes'));
  assert.ok(modal.indexOf('<button class="botao" id="ver-mesa"') > rodape);
  assert.ok(modal.indexOf(
    '<button class="botao destaque" id="confirmar-busca"') > rodape);
  assert.ok(modal.includes(
    "confirmarEscolhaHabilitado(escolha, selecionados.length) ? '' : 'disabled'"));
  // Faixa minimizada: Voltar à escolha dentro dela.
  const faixa = modal.slice(modal.indexOf('faixa-escolha-minimizada'),
    modal.indexOf('const noLimite'));
  assert.ok(faixa.includes(
    '<button class="botao destaque" id="voltar-escolha">'));
  // Banner do alvo: Cancelar dentro dele, classe comum.
  const alvo = bannerAcoes.slice(
    bannerAcoes.indexOf('} else if (batalha.modoAlvo)'),
    bannerAcoes.indexOf('} else if (obrigatoria'));
  assert.ok(alvo.includes('<button class="botao" id="cancelar-alvo">'));
  assert.ok(!alvo.includes('acoesBatalha'));
  // Nenhum dos quatro ocupa o lugar do Encerrar/Desistir.
  for (const id of ['id="confirmar-busca"', 'id="ver-mesa"',
    'id="voltar-escolha"']) {
    assert.ok(!bannerAcoes.includes(id), `${id} fora do pop-up`);
  }
  // Sem levantar as ações sobre o modal (a leitura sobre a
  // escolha, .modal.sobre-escolha, continua).
  assert.ok(!bannerAcoes.includes('sobre-escolha'));
  assert.ok(!main.includes('classeAcoes'));
  assert.ok(main.includes("modal.classList.add('sobre-escolha')"));
  // Ouvintes de sempre valem p/ os botões dentro do pop-up.
  for (const id of ['confirmar-busca', 'ver-mesa', 'voltar-escolha',
    'cancelar-alvo']) {
    assert.ok(main.includes(
      `document.getElementById('${id}')?.addEventListener`), id);
  }
  // Encerrar/Desistir continuam nos lugares deles durante a
  // escolha (atrás do fundo do modal) e na faixa/alvo.
  assert.ok(bannerAcoes.includes('if (!acoesBatalha)'));
  assert.ok(bannerAcoes.includes("tr('encerrarTurno')"));
  assert.ok(bannerAcoes.includes('botaoDesistir'));
});

test('topo: troca pelo Encerrar/Desistir mantida da v0.15.2', () => {
  const pares = [
    ['id="comecar"', 'botao-encerrar'],
    ['data-gatilho="usar"', 'botao-encerrar'],
    ['data-gatilho="pular"', 'botao-desistir positivo'],
    ['data-escolha-valor="revirar"', 'botao-encerrar'],
    ['data-escolha-valor="manter"', 'botao-desistir positivo'],
    ['data-escolha-valor="sim"', 'botao-encerrar'],
    ['data-escolha-valor="nao"', 'botao-desistir positivo'],
    // v0.16.3: fim é pop-up central, Revanche/Sair dentro dele.
    ['id="voltar-carreira"', 'fim-sair'],
    ['id="voltar-construtor"', 'fim-sair'],
    ['id="voltar-ia-vs-ia"', 'fim-sair'],
    ['id="revanche"', 'fim-revanche'],
  ];
  for (const [id, classe] of pares) {
    const trecho = bannerAcoes.slice(
      Math.max(0, bannerAcoes.indexOf(id) - 120),
      bannerAcoes.indexOf(id));
    assert.ok(trecho.includes(classe), `${id} fora do lugar ${classe}`);
  }
});

test('sem parágrafo em nenhum pop-up, central ou do topo', () => {
  assert.ok(!modal.includes('<p'), 'modal de escolha com parágrafo');
  assert.ok(!modal.includes("tr('limiteBusca')"));
  assert.ok(modal.includes('<h3>${esc(textoEscolhaModal(escolha))}</h3>'));
  for (const proibido of ["tr('preparacaoTexto')",
    "tr('escolhaPromoverDica')", "tr('cliquePokemonDestacado')",
    "tr('recompensaRecebida'", 'banner-acoes']) {
    assert.ok(!bannerAcoes.includes(proibido), proibido);
  }
  // Fim de partida continua só com o resultado (v0.16.3:
  // Vitória/Derrota/Desistência no pop-up central).
  assert.ok(bannerAcoes.includes("'fimVitoria'"));
  assert.ok(bannerAcoes.includes("'fimDesistencia'"));
});

test('CSS: modal sem reservar coluna, rodapé dentro da caixa', () => {
  assert.ok(cssNovo.includes('.modal-escolha { padding:20px; }'));
  assert.ok(cssNovo.includes('.modal-escolha { padding:12px; }'));
  assert.ok(cssNovo.includes('.busca-rodape { display:flex;'));
  assert.ok(cssNovo.includes('justify-content:space-between'));
  assert.ok(cssNovo.includes('.busca-rodape .botao { min-height:44px; }'));
  assert.ok(cssNovo.includes(
    '.faixa-escolha-minimizada { padding:9px 12px 9px 18px; }'));
  assert.ok(cssNovo.includes('.banner-topo .botao { min-height:40px;'));
  // O bloco novo vem depois do da v0.15.2 e vence a cascata.
  assert.ok(css.indexOf('/* ================= v0.15.3') >
    css.indexOf('/* ================= v0.15.2'));
});
