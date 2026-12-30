// Auditoria da página de batalha (2026-12-26,
// ~/workspace/proactivity/auditoria-batalha-2026-12-26.md): geração
// da partida colidindo entre a velha e a nova, finalização usando o
// global depois de await, clique duplo em Revanche/Sair, scroll do
// Registro arrancado a cada redesenho, resíduos de popupColecaoMudou
// e historicoDeckAberto, modal de leitura sobrevivendo ao início da
// partida por teclado e pílula de turno quebrando em duas linhas.
// Sem regredir: Registro nasce fechado e nome absoluto ancorado na
// divisa (indicador de vez não desloca o nome).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const trecho = (ini, fim) => {
  const a = mainJs.indexOf(ini);
  assert.ok(a >= 0, ini);
  const b = mainJs.indexOf(fim, a);
  assert.ok(b > a, fim);
  return mainJs.slice(a, b);
};

test('geração da partida é única e monotônica', () => {
  assert.ok(mainJs.includes('let geracaoBatalhaSeq = 0;'));
  assert.ok(mainJs.includes(
    'function proximaGeracaoBatalha() { return ++geracaoBatalhaSeq; }'));
  // As três criações (normal, IA vs IA e retomada) usam a
  // sequência global.
  assert.equal(mainJs.split('geracao: proximaGeracaoBatalha(),')
    .length - 1, 3);
  // Nada de nascer do global (colidia ao sair e começar outra) nem de
  // incrementar a geração da partida que está saindo.
  assert.ok(!mainJs.includes('geracao: (batalha?.geracao || 0) + 1'));
  assert.ok(!mainJs.includes('batalha.geracao++'));
});

test('finalização trabalha na identidade capturada, uma vez só', () => {
  const bloco = trecho('async function trocarVitrineAposPartida',
    '// Rede de segurança do fim da partida');
  // Vitrine/registro/finalização recebem o alvo capturado.
  assert.ok(bloco.includes(
    'async function trocarVitrineAposPartida(alvo = batalha,'));
  assert.ok(bloco.includes(
    'function registrarRecompensaNoRegistro(alvo = batalha)'));
  assert.ok(bloco.includes('function finalizarBatalhaSeFim(alvo = batalha)'));
  assert.ok(bloco.includes(
    'async function finalizarBatalhaInterno(alvo, carreira)'));
  // Dentro do bloco, nenhum acesso ao global depois de await: só
  // alvo/carreira capturados (defaults dos parâmetros à parte).
  const semDefaults = bloco
    .replaceAll('alvo = batalha', 'alvo')
    .replaceAll('carreira = carreiraAtual', 'carreira');
  assert.ok(!/\bbatalha\./.test(semDefaults),
    'finalização ainda lê/escreve o batalha global');
  assert.ok(!semDefaults.includes('carreiraAtual.dados'));
  assert.ok(!semDefaults.includes('await persistirCarreira()'));
  assert.ok(bloco.includes('await persistirCarreiraAlvo(carreira)'));
  assert.ok(bloco.includes('applyBattleReward(dados,'));
  assert.ok(bloco.includes('registrarHistoricoBatalha(dados,'));
  // Chamadas concorrentes esperam a mesma promessa.
  assert.ok(bloco.includes('if (alvo.finalizando) return alvo.finalizando;'));
  assert.ok(bloco.includes('alvo.finalizando = promessa;'));
  // Nenhum chamador finaliza "a partida que estiver no global".
  assert.ok(!mainJs.includes('finalizarBatalhaSeFim()'));
  assert.ok(!mainJs.includes('trocarVitrineAposPartida()'));
});

test('clique duplo em Revanche/Sair tem trava e identidade', () => {
  assert.ok(mainJs.includes('function travarSaidaBatalha(alvo)'));
  assert.ok(mainJs.includes(
    'if (!alvo || batalha !== alvo || alvo.saindoBatalha) return false;'));
  assert.ok(mainJs.includes("document.querySelectorAll('.fim-popup-acoes button')"));
  // Os quatro caminhos de saída passam pela trava.
  assert.equal(mainJs.split('if (!travarSaidaBatalha(alvo)) return;')
    .length - 1, 4);
  // Redesenho durante o await nasce com os botões desabilitados.
  assert.ok(mainJs.includes(
    "const saindo = batalha.saindoBatalha ? 'disabled' : '';"));
  assert.ok(mainJs.includes('id="revanche" ${saindo}'));
  assert.ok(mainJs.includes('id="voltar-carreira" ${saindo}'));
  assert.ok(mainJs.includes('id="voltar-construtor" ${saindo}'));
  assert.ok(mainJs.includes(
    "id=\"voltar-ia-vs-ia\" ${batalha.saindoBatalha ? 'disabled' : ''}"));
  // Depois do await, só mexe se ainda é a mesma partida.
  const eventos = trecho('function ligarEventosBatalha',
    "document.getElementById('pausar-continuar')");
  assert.equal(eventos.split('if (batalha !== alvo) return;')
    .length - 1, 3);
  assert.ok(!eventos.includes('batalha.meta'));
  assert.ok(!eventos.includes('batalha.timerRevisao'));
});

test('scroll do Registro só vai ao fundo acompanhando', () => {
  // Mede a posição ANTES de trocar o HTML.
  const tela = trecho('function telaBatalha()',
    '// Zona de Treinador em uso');
  assert.ok(tela.includes(
    "const chatAntes = document.getElementById('chat-mensagens');"));
  assert.ok(tela.includes('const registroEstavaNoFundo = !chatAntes ||'));
  assert.ok(tela.includes('!batalha.registroDesenhado ||'));
  assert.ok(tela.includes('chatAntes.scrollHeight - chatAntes.scrollTop -'));
  // Fundo só se já estava no fundo (mensagem nova puxa junto) ou na
  // primeira exibição do pop-up de fim; rolado p/ cima, fica.
  assert.ok(tela.includes(`if (registroEstavaNoFundo ||
        (popupFim && !batalha.fimPopupExibido)) {
      chat.scrollTop = chat.scrollHeight;
    }`));
  // O comportamento antigo (forçar o fundo em todo desenho) sumiu.
  assert.ok(!mainJs.includes(
    'if (chat && !(popupFim && batalha.fimPopupExibido))'));
  // Sem regredir: cada partida/revanche começa com Registro fechado
  // e ele nunca abre sozinho.
  assert.equal(mainJs.split(
    'registroAberto = false; // cada partida').length - 1, 2);
  assert.ok(!mainJs.includes('registroAberto = true;'));
});

test('popupColecaoMudou zera em todo fechamento da leitura', () => {
  const fechar = trecho('function fecharModal()',
    '// Abrir modal (v0.16.1)');
  assert.ok(fechar.includes('popupColecaoMudou = false;'));
  // Fundo/Esc consomem a mudança e atualizam a tela atrás, igual ao
  // botão Fechar — capturando antes de fecharModal zerar.
  const abrir = trecho('function abrirModal(',
    '// Grade do descarte');
  assert.ok(abrir.includes('const fecharPeloFundoOuEsc = () => {'));
  assert.ok(abrir.includes('const mudouColecao = popupColecaoMudou &&'));
  assert.ok(abrir.includes("caixa.classList.contains('popup-carta')"));
  assert.ok(abrir.includes('} else if (mudouColecao) {'));
  // Leitura nova nasce sem resíduo; redesenho da mesma leitura
  // (vender/desejar/proteger) preserva a flag.
  assert.ok(mainJs.includes(
    'if (!opcoes.preservarScroll) popupColecaoMudou = false;'));
  assert.ok(mainJs.includes('popupColecaoMudou = true;'));
  // Botão Fechar captura antes e voltar ao pacote consome a flag.
  const detalhe = trecho('function detalheCarta(',
    '// ---------- Catálogo');
  assert.ok(detalhe.includes('const mudouColecao = popupColecaoMudou;'));
  assert.ok(detalhe.includes('} else if (mudouColecao) {'));
});

test('historicoDeckAberto aponta por identidade, não índice', () => {
  assert.ok(mainJs.includes('let historicoDeckAberto = null; // referência'));
  assert.ok(mainJs.includes('${historicoDeckAberto === h && temDeck'));
  assert.ok(mainJs.includes(
    'const entrada = historico[Number(b.dataset.histVer)];'));
  assert.ok(mainJs.includes(
    'historicoDeckAberto = historicoDeckAberto === entrada'));
  assert.ok(!mainJs.includes('historicoDeckAberto === idx'));
});

test('iniciar partida fecha o modal de leitura (teclado)', () => {
  const iaVsIa = trecho('function iniciarBatalhaIAvsIA',
    '// Loop do espectador');
  assert.ok(iaVsIa.includes('fecharModal();'));
  const normal = trecho('function iniciarBatalha(tipoBatalha',
    '// Revanche (v0.11)');
  assert.ok(normal.includes('fecharModal();'));
  // Fechar modal já oculto é no-op (não dispara aoFechar antigo).
  assert.ok(mainJs.includes(
    "const jaOculto = !modal || modal.classList.contains('oculto');"));
  assert.ok(mainJs.includes(
    'const aoFechar = jaOculto ? null : aoFecharModalAtual;'));
});

test('pílula de turno não quebra em duas linhas', () => {
  const pill = css.slice(css.indexOf('.pill-turno {'),
    css.indexOf('.chat-mensagens {'));
  assert.ok(pill.includes('white-space:nowrap;'));
  assert.ok(pill.includes('max-width:100%;'));
  assert.ok(pill.includes('overflow:hidden;'));
  assert.ok(pill.includes('text-overflow:ellipsis;'));
  // Texto inteiro continua acessível no title.
  assert.ok(mainJs.includes(
    '<div class="pill-turno" title="${pillTurno}">${pillTurno}</div>'));
  assert.ok(mainJs.includes('const pillTurnoTexto ='));
});

test('sem regredir nomes: absoluto ancorado na divisa', () => {
  assert.ok(css.includes('.nome-lado { position:absolute; left:12px;'));
  assert.ok(css.includes('.selo-turno { position:absolute; left:12px;'));
});

test('turno dele com animação pendente redesenha ao expirar', () => {
  // Relato 2026-12-26: turno recém-começado com Encerrar/Desistir
  // desabilitados e mão injogável; abrir/fechar leitura corrigia
  // (redesenho). O watchdog precisa cobrir o turno normal, não só
  // fim/promoção.
  const bloco = trecho('function garantirRevisaoBatalha()',
    '// Turno do oponente passo a passo');
  assert.ok(bloco.includes("state.fase === 'jogando' && state.jogadorAtual === 0"));
  assert.ok(bloco.includes('!alvo.iaJogando'));
  assert.ok(bloco.includes('restoAnimacao() > 0'));
  assert.ok(bloco.includes('}, restoAnimacao() + 60);'));
  // E ele é chamado ao fim de todo redesenho da batalha.
  assert.ok(mainJs.includes('  garantirRevisaoBatalha();\n}'));
});

test('troca Banco-Ativo arrastada não deixa turno desabilitado', () => {
  // A troca animada reserva 500ms (prepararAnimacao); o redesenho
  // pós-ação nasce com botões/mão desabilitados e, no turno dele,
  // nenhum fluxo async redesenhava depois — só o watchdog acima.
  assert.ok(mainJs.includes(
    'if (agora.ativo !== antes.ativo) duracao = Math.max(duracao, 500);'));
  // Arrasto limpa fantasma/classes nos dois fins (up e cancel).
  const arrasto = trecho("el.addEventListener('pointerdown', (e) => {\n      if (e.button !== undefined && e.button !== 0) return;\n      const uid = el.dataset.uid;",
    "el.addEventListener('click', async (e) => {");
  assert.ok(arrasto.includes("document.addEventListener('pointercancel', soltar);"));
  assert.ok(arrasto.includes('fantasma?.remove();'));
  assert.ok(arrasto.includes("el.classList.remove('arrastando-origem');"));
  assert.ok(arrasto.includes('destacarAlvos(alvos, false);'));
});

test('carta em uso na zona lê sem perder a escolha pendente', () => {
  // Relato 2026-12-26: busca (ex.: sv09-146) + "Ver a mesa" não
  // deixava clicar na própria carta sendo usada para ler. A zona
  // tinha pointer-events:none e nenhum clique.
  const zona = trecho('function zonaTreinadorHtml(jogador)',
    '// Divisa entre os playmats');
  assert.ok(zona.includes('data-treinador-em-uso="${esc(emUso.id)}"'));
  assert.ok(zona.includes('role="button" tabindex="0"'));
  // Zona vazia continua fora da acessibilidade; ocupada, não.
  assert.ok(zona.includes("${emUso ? '' : 'aria-hidden=\"true\"'}"));
  const cartaCss = css.slice(css.indexOf('.zona-treinador-carta {'),
    css.indexOf('.zona-treinador-carta img'));
  assert.ok(cartaCss.includes('pointer-events:auto;'));
  assert.ok(cartaCss.includes('cursor:pointer;'));
  // Clique/teclado abrem só leitura; escolha obrigatória não
  // minimizada continua sacudindo a faixa, minimizada libera.
  const handler = trecho("app.querySelectorAll('[data-treinador-em-uso]')",
    '// Clique nos Pokémon em campo');
  assert.ok(handler.includes(
    'if (escolhaObrigatoria() && !leituraLiberada())'));
  assert.ok(handler.includes(
    "detalheCarta(el.dataset.treinadorEmUso, null, { tipo: 'campo' });"));
  assert.ok(handler.includes("el.addEventListener('keydown'"));
  // Fechar a leitura redesenha a batalha sem tocar escolhaUI nem
  // seleções (ficam no estado; minimizada continua minimizada).
  const fechar = trecho("document.getElementById('fechar-modal').onclick",
    "document.getElementById('voltar-descarte')");
  assert.ok(!fechar.includes('escolhaUI'));
  assert.ok(fechar.includes('telaBatalha();'));
});
