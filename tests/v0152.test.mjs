// v0.15.2 — prints dele: pop-ups da batalha só com título curto
// (sem parágrafo, nem explicação deslocada p/ o título), botão do
// pop-up no lugar do Encerrar turno, Encerrar/Desistir menores
// fora do deck/descarte, carta do pop-up de leitura 100% visível
// e menor, carta segurada sem crescer, fim de partida só com
// "Você venceu/Você perdeu" (Voltar/Revanche nos lugares de
// Encerrar/Desistir, recompensas no Registro). Save compatível
// (schema v5), coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const main = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const indexHtml = texto('../jogo/index.html');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
// Bloco final da v0.15.2 no CSS (vence a cascata).
const cssNovo = css.slice(css.indexOf(
  '/* ================= v0.15.2'));
// Trecho do banner/ações da batalha em telaBatalha().
const bannerAcoes = main.slice(main.indexOf("  let banner = '';"),
  main.indexOf('  const seloTurno ='));

test('versão v0.16.3 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.16.5', l);
    assert.equal(Object.keys(STRINGS[l]).length,
      Object.keys(STRINGS['pt-BR']).length, l);
    for (const chave of ['preparacaoTitulo', 'trocarAtivoTitulo',
      'descartarBancoTitulo', 'logMotivoFim']) {
      assert.ok(STRINGS[l][chave], `${l} sem ${chave}`);
    }
    assert.ok(STRINGS[l].logMotivoFim.includes('{motivo}'), l);
  }
  assert.ok(indexHtml.includes('>v0.16.5<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.16.5';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('item 1: pop-ups da batalha sem parágrafo, só título curto', () => {
  // Nenhum parágrafo explicativo no banner (preparação, escolha,
  // modo alvo, fim): nem o texto antigo, nem dica, nem recompensa.
  for (const proibido of ["tr('preparacaoTexto')",
    "tr('escolhaPromoverDica')", "tr('cliquePokemonDestacado')",
    "tr('recompensaRecebida'", 'motivo_${state.motivoVitoria}',
    "tr('semRecompensaEspectador')", 'banner-acoes',
    'botao-comecar']) {
    assert.ok(!bannerAcoes.includes(proibido), proibido);
  }
  // Títulos curtos que ficaram. (v0.16.3: preparação só com
  // 'preparacaoTitulo' no giro e quem começa depois — sem texto
  // mandando colocar o Ativo, continua sem parágrafo.)
  for (const titulo of ["'preparacaoTitulo'",
    "'moedaVoceComeca'",
    "tr('vencedorIA'", "'fimVitoria'", "'fimDerrota'",
    "'fimDesistencia'",
    'esc(batalha.modoAlvo.titulo)', 'esc(obrigatoria.texto)']) {
    assert.ok(bannerAcoes.includes(titulo), titulo);
  }
  // Escolhas obrigatórias com título curto próprio (não a frase
  // longa antiga deslocada p/ o título).
  assert.ok(main.includes("'trocarAtivoTitulo'"));
  assert.ok(main.includes("'descartarBancoTitulo'"));
  assert.ok(!main.includes("? 'escolhaTrocarAtivo'"));
  assert.ok(!main.includes(": 'escolhaDescartarBanco'"));
  // Banner do topo nenhum carrega botão dentro dele — exceção
  // v0.15.3: Cancelar volta p/ dentro do banner do alvo.
  for (const m of bannerAcoes.matchAll(/banner = `([\s\S]*?)`;/g)) {
    if (!m[1].includes('id="cancelar-alvo"')) {
      assert.ok(!m[1].includes('<button'), m[1].slice(0, 80));
    }
    assert.ok(!m[1].includes('<span>${esc(tr('), m[1].slice(0, 80));
  }
  // Modal de escolha: título curto + contador + cartas, sem <p>
  // e sem parágrafo de limite; rodapé e Voltar à escolha dentro
  // do pop-up central, como antes (v0.15.3).
  const modal = main.slice(main.indexOf('function modalBuscaHtml()'),
    main.indexOf('// Atualiza contador/destaques da busca'));
  assert.ok(!modal.includes('<p'), 'modal de escolha com parágrafo');
  assert.ok(modal.includes('busca-rodape'));
  assert.ok(!modal.includes("tr('limiteBusca')"));
  assert.ok(modal.includes('<button class="botao destaque" id="voltar-escolha"'));
  assert.ok(modal.includes('<button class="botao" id="ver-mesa"'));
  assert.ok(modal.includes('<button class="botao destaque" id="confirmar-busca"'));
  assert.ok(modal.includes('<h3>${esc(textoEscolhaModal(escolha))}</h3>'));
  // v0.15.9: contador por grupo quando há grupos independentes
  // (contadorEscolhaTexto; sem grupos, buscaSelecionadas de sempre).
  assert.ok(modal.includes('contadorEscolhaTexto(escolha, selecionados)'));
  assert.ok(main.includes("tr('buscaSelecionadas'"));
  assert.ok(modal.includes("tr('escolhaPendente')"));
});

test('item 1: botão do pop-up no lugar do Encerrar turno', () => {
  // Primário (lugar do Encerrar) e alternativa (lugar do Desistir)
  // de cada pop-up, com os ids de sempre p/ os ouvintes valerem.
  const pares = [
    ['id="comecar"', 'botao-encerrar'],
    ['data-gatilho="usar"', 'botao-encerrar'],
    ['data-gatilho="pular"', 'botao-desistir positivo'],
    ['data-escolha-valor="revirar"', 'botao-encerrar'],
    ['data-escolha-valor="manter"', 'botao-desistir positivo'],
    ['data-escolha-valor="sim"', 'botao-encerrar'],
    ['data-escolha-valor="nao"', 'botao-desistir positivo'],
    // v0.16.3: fim virou pop-up central — Revanche/Sair dentro
    // dele, sem lugar de Encerrar/Desistir.
    ['id="voltar-carreira"', 'fim-sair'],
    ['id="voltar-construtor"', 'fim-sair'],
    ['id="voltar-ia-vs-ia"', 'fim-sair'],
    ['id="revanche"', 'fim-revanche'],
    ['id="encerrar"', 'botao-encerrar'],
    ['id="desistir"', 'botao-desistir'],
  ];
  for (const [id, classe] of pares) {
    const trecho = bannerAcoes.slice(
      Math.max(0, bannerAcoes.indexOf(id) - 120),
      bannerAcoes.indexOf(id));
    assert.ok(trecho.includes(classe), `${id} fora do lugar ${classe}`);
  }
  // v0.15.3: Confirmar/Ver a mesa/Voltar à escolha fora dos
  // lugares de Encerrar/Desistir (dentro do pop-up central) e
  // Cancelar dentro do banner, sem classe botao-encerrar.
  for (const id of ['id="confirmar-busca"', 'id="ver-mesa"',
    'id="voltar-escolha"']) {
    assert.ok(!bannerAcoes.includes(id), id);
  }
  assert.ok(!bannerAcoes.includes('sobre-escolha'));
  const trechoCancelar = bannerAcoes.slice(
    Math.max(0, bannerAcoes.indexOf('id="cancelar-alvo"') - 60),
    bannerAcoes.indexOf('id="cancelar-alvo"'));
  assert.ok(trechoCancelar.includes('class="botao"'));
  assert.ok(!trechoCancelar.includes('botao-encerrar'));
  // Modal volta a ocupar a tela toda, sem reservar a coluna.
  const cssV0153 = css.slice(css.indexOf(
    '/* ================= v0.15.3'));
  assert.ok(cssV0153.includes('.modal-escolha { padding:20px; }'));
  assert.ok(cssV0153.includes('.modal-escolha { padding:12px; }'));
  // Encerrar turno volta quando o pop-up sai (lugar padrão).
  assert.ok(bannerAcoes.includes('if (!acoesBatalha)'));
  assert.ok(bannerAcoes.includes("tr('encerrarTurno')"));
});

test('item 2: botões menores, nunca sobre deck/descarte', () => {
  // Desktop: fonte/padding menores que os antigos (19px/16px),
  // altura de toque mantida; ficam na coluna do registro.
  assert.ok(cssNovo.includes('.botao-encerrar { font-size:15.5px;'));
  assert.ok(cssNovo.includes('padding:10px 12px;'));
  assert.ok(cssNovo.includes('.botao-desistir { font-size:15px;'));
  assert.ok(cssNovo.includes('min-height:44px'));
  // Celular: registro à esquerda dos botões (não empilhado), os
  // dois botões em coluna de 112px no meio da altura.
  const mobile = cssNovo.slice(cssNovo.indexOf(
    '@media (max-width:900px), (max-height:520px)'));
  assert.ok(mobile.includes('grid-template-columns:44px 112px'));
  assert.ok(mobile.includes('.botao-registro { grid-area:1/1;'));
  assert.ok(mobile.includes('.botao-encerrar { grid-area:1/2;'));
  assert.ok(mobile.includes('.botao-desistir { grid-area:2/2;'));
  assert.ok(mobile.includes('font-size:14px'));
  assert.ok(mobile.includes('top:calc(50% - 6dvh)'));
  // Conta do vão entre as pilhas em alturas de celular deitado:
  // pilha = carta do Banco (12.5dvh, v0.15.5) + rótulo; botões = 2 linhas
  // de texto no primário + respiro + secundário de 44px.
  for (const dvh of [320, 360, 390, 430]) {
    const hb = Math.max(36, Math.min(84, 0.125 * dvh));
    const hMao = Math.max(76, Math.min(170, 0.25 * dvh));
    const alturaPilha = hb + 19; // carta + gap + rótulo
    const fundoPilhaOponente = 26 + alturaPilha;
    const topoPilhaJogador = dvh - (hMao * 0.66 + 8) - alturaPilha;
    const alturaBotoes = (2 * 14 * 1.2 + 14) + 8 + 44;
    const topoBotoes = (dvh - alturaBotoes) / 2 - 0.06 * dvh;
    assert.ok(topoBotoes >= fundoPilhaOponente,
      `${dvh}px: botão sobre a pilha do oponente`);
    assert.ok(topoBotoes + alturaBotoes <= topoPilhaJogador,
      `${dvh}px: botão sobre deck/descarte do jogador`);
  }
});

test('item 3: carta de leitura 100% visível, menor, info mais larga', () => {
  // Largura limitada pela altura da tela nas duas fórmulas.
  assert.ok(cssNovo.includes(
    '--w-carta-popup:min(238px,30dvw,calc((100dvh - 76px) * 63 / 88))'));
  assert.ok(cssNovo.includes(
    '--w-carta-popup:min(220px,30dvw,calc((100dvh - 52px) * 63 / 88))'));
  assert.ok(cssNovo.includes('object-fit:contain'));
  assert.ok(cssNovo.includes(
    '.popup-carta .detalhes { flex:1 1 auto; min-width:0;'));
  assert.ok(cssNovo.includes('overflow-y:auto'));
  // Prévia do construtor com a mesma trava.
  assert.ok(cssNovo.includes(
    '--w-carta-preview:min(210px,28dvw,calc((100dvh - 76px) * 63 / 88))'));
  // Conta: em qualquer altura, carta + margens do pop-up cabem.
  for (const dvh of [320, 360, 390, 520, 768, 1080]) {
    const largura = Math.min(238, (dvh - 76) * 63 / 88);
    const alturaCarta = largura * 88 / 63;
    assert.ok(alturaCarta <= dvh - 76, `${dvh}px: carta cortada`);
    assert.ok(alturaCarta + 44 <= dvh - 32,
      `${dvh}px: pop-up maior que a tela`);
    const larguraMobile = Math.min(220, (dvh - 52) * 63 / 88);
    assert.ok(larguraMobile * 88 / 63 + 32 <= dvh - 20,
      `${dvh}px mobile: carta cortada`);
  }
  // Carta menor que a antiga (300px) e coluna de informações
  // mais larga no desktop (920 - 44 - 24 - 238 = 614 > 516).
  assert.ok(238 < 300);
  assert.ok(920 - 44 - 24 - 238 > 900 - 56 - 28 - 300);
});

test('item 4: carta segurada mantém o tamanho da mão', () => {
  // Fantasma do arrasto medido na carta real, sem tamanho fixo.
  assert.ok(main.includes('function criarFantasmaArrasto(el)'));
  assert.ok(main.includes('const rect = el.getBoundingClientRect();'));
  assert.ok(main.includes(
    'fantasma.style.width = `${rect.width}px`;'));
  assert.ok(main.includes(
    'fantasma.style.height = `${rect.height}px`;'));
  assert.ok(main.includes('moverFantasmaArrasto(fantasma, ev);'));
  assert.ok(!main.includes('ev.clientX - 45'));
  assert.ok(!main.includes('ev.clientY - 64'));
  // Os dois arrastos (mão e promoção do Banco) usam o helper.
  assert.equal(main.split('= criarFantasmaArrasto(el)').length - 1, 2);
  // Sem escala nem giro na cópia e sem scale no hover da mão.
  assert.ok(cssNovo.includes('.fantasma-arrasto { width:auto; height:auto;'));
  assert.ok(cssNovo.includes('transform:none !important'));
  assert.ok(cssNovo.includes(
    '.carta-mao:hover, .carta-mao.selecionada { transform:translateY(-52px); }'));
  assert.ok(!cssNovo.includes('scale('));
  // Destaque de alvo e cancelar soltando abaixo do topo da mão
  // continuam (regra da v0.14.3).
  assert.ok(main.includes('function soltarCampoValido(clientY, topoMao)'));
  assert.ok(main.includes('destacarAlvos(alvos, true)'));
});

test('item 5: fim só com o resultado, Revanche/Sair no pop-up', () => {
  // v0.16.3: pop-up central só com Vitória/Derrota/Desistência;
  // Sair mantém o destino da origem (ids de sempre) e Revanche
  // só onde há revanche; sem ela, só o Sair, sem botão morto.
  // IA vs IA: só quem venceu e Sair.
  for (const trecho of ["'fimVitoria'", "'fimDerrota'",
    "'fimDesistencia'", "'sairFim'", 'fim-popup-acoes',
    'acoesBatalha = [];']) {
    assert.ok(bannerAcoes.includes(trecho), trecho);
  }
  assert.ok(bannerAcoes.includes('!metaBatalha.semRecompensa'));
  assert.ok(bannerAcoes.includes('metaBatalha.deckOponente?.length'));
  // Recompensas e motivo vão p/ o Registro, uma vez cada.
  const registro = main.slice(
    main.indexOf('function registrarMotivoFimNoRegistro()'),
    main.indexOf('async function finalizarBatalhaSeFim()'));
  for (const chave of ["'logMotivoFim'", "'recompensaRecebida'",
    "'recompensaPacote'", "'recompensaPromoRecebida'",
    "'recompensaCartaOponenteRecebida'", "'bonusPrimeiraVitoria'",
    "'recompensaDesistencia'", "'livreSemRecompensa'",
    "'testarSemRecompensa'", "'semRecompensaEspectador'",
    "'erroSalvarRecompensa'"]) {
    assert.ok(registro.includes(chave), chave);
  }
  assert.ok(registro.includes('batalha.motivoNoRegistro = true;'));
  assert.ok(registro.includes('batalha.recompensaNoRegistro = true;'));
  assert.ok(registro.includes('state.log.push'));
  // Motivo traduzido na leitura do Registro.
  assert.ok(main.includes("e.chave === 'logMotivoFim'"));
  // Crédito e histórico inalterados: finalizar chama o registro
  // depois de creditar/histórico, sem tocar nos valores.
  const finalizar = main.slice(
    main.indexOf('async function finalizarBatalhaSeFim()'),
    main.indexOf('// Rede de segurança do fim da partida'));
  assert.ok(finalizar.includes('applyBattleReward(carreiraAtual.dados'));
  assert.ok(finalizar.includes('registrarHistoricoBatalha(carreiraAtual.dados'));
  assert.ok(finalizar.indexOf('registrarHistoricoBatalha')
    < finalizar.indexOf('registrarRecompensaNoRegistro();\n    } catch'));
  assert.ok(finalizar.includes('registrarErroSalvarNoRegistro();'));
});
