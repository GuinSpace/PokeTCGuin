// v0.16.3 — em desenvolvimento (sem zip até ele solicitar):
// faixa minimizada "Escolha pendente / Voltar à escolha" no
// TOPO da batalha (print dele: embaixo tampava a mão e a mesa).
// Save schema v5, coroa intocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STRINGS } from '../jogo/js/core/strings.js';
import { SCHEMA_VERSION } from '../jogo/js/core/save.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mainJs = texto('../jogo/js/main.js');
const css = texto('../jogo/css/app.css');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];

test('versão v0.17.0 nas 6 línguas, schema 5, coroa intocada', () => {
  assert.equal(SCHEMA_VERSION, 5);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].version, 'v0.17.0', l);
    assert.ok(STRINGS[l].escolhaPendente, l);
    assert.ok(STRINGS[l].voltarEscolha, l);
  }
  assert.ok(texto('../jogo/index.html').includes('>v0.17.0<'));
  assert.ok(texto('../jogo/sw.js').includes(
    "const CACHE = 'poketcguin-v0.17.0';"));
  const bytes = readFileSync(new URL('../jogo/img/moeda-coroa.png',
    import.meta.url));
  assert.equal(createHash('md5').update(bytes).digest('hex'),
    '41af8cbc7d23f6423d273a972209da2a');
});

test('faixa da escolha minimizada ancora no topo, nunca embaixo', () => {
  // Última regra da faixa no CSS (a que vale na cascata).
  const bloco = css.slice(css.indexOf('v0.16.3 — faixa da escolha'));
  const regra = bloco.match(/\.faixa-escolha-minimizada \{([^}]*)\}/)[1];
  assert.match(regra, /top:34px/);
  assert.match(regra, /bottom:auto/);
  assert.doesNotMatch(regra, /bottom:\d/);
  // Largura limitada: não cobre Prêmios nem deck/descarte.
  assert.match(regra, /max-width:min\(620px,calc\(100dvw - 380px\)\)/);
  // Celular deitado: topo com safe-area, compacta, alvo de dedo.
  const mobile = bloco.slice(bloco.indexOf('@media'));
  assert.match(mobile,
    /top:calc\(6px \+ env\(safe-area-inset-top\)\)/);
  assert.match(mobile, /max-width:calc\(100dvw - 250px\)/);
  assert.match(mobile, /\.faixa-escolha-minimizada \.botao \{ min-height:44px/);
});

test('campo desce com a faixa aberta e seleções ficam guardadas', () => {
  // com-banner também com a escolha minimizada: no desktop o
  // campo encolhe/desce p/ o Banco do oponente não ficar embaixo
  // da faixa do topo.
  assert.ok(mainJs.includes(
    "${banner || escolhaMinimizada() ? 'com-banner' : ''}"));
  // Minimizar/restaurar só alterna a flag: seleções preservadas.
  assert.match(mainJs, /batalha\.escolhaUI\.minimizada = true;/);
  assert.match(mainJs, /batalha\.escolhaUI\.minimizada = false;/);
  assert.doesNotMatch(mainJs,
    /minimizada = (?:true|false);[^}]*selecionados = \[\]/);
  // Botão continua dentro da própria faixa (v0.15.3).
  const modal = mainJs.slice(mainJs.indexOf('function modalBuscaHtml()'),
    mainJs.indexOf('function atualizarBuscaUI()'));
  const faixa = modal.slice(modal.indexOf('faixa-escolha-minimizada'),
    modal.indexOf('const noLimite'));
  assert.match(faixa, /id="voltar-escolha"/);
  assert.match(faixa, /contadorEscolhaTexto/);
});

test('banner inicial só quem começa, sem mandar colocar o Ativo', () => {
  // Texto removido do jogo inteiro, nas 6 línguas.
  assert.ok(!mainJs.includes('escolhaAtivoTitulo'));
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].escolhaAtivoTitulo, undefined, l);
    assert.ok(STRINGS[l].moedaVoceComeca, l);
    assert.ok(STRINGS[l].moedaComputadorComeca, l);
    assert.ok(STRINGS[l].preparacaoTitulo, l);
  }
  const banner = mainJs.slice(
    mainJs.indexOf("if (state.fase === 'preparacao' && !batalha.moedaInicialRevelada)"),
    mainJs.indexOf('} else if (fimPronto'));
  // No giro: título neutro (quem começa ainda não pode vazar).
  assert.match(banner, /tr\('preparacaoTitulo'\)/);
  // Depois de revelar: só quem começa, com ou sem Ativo posto.
  assert.match(banner,
    /state\.primeiroJogador === 0\s*\n?\s*\? 'moedaVoceComeca' : 'moedaComputadorComeca'/);
  assert.doesNotMatch(banner, /eu\.ativo[^)]*\?/);
  // Banco bloqueado e destaque do Ativo continuam, sem texto.
  assert.ok(mainJs.includes("' banco-bloqueado'"));
  assert.ok(mainJs.includes("' ativo-aguardando'"));
});

test('copiar competitivo: botão some, sem toast; voltar traz de volta', () => {
  const tela = mainJs.slice(mainJs.indexOf('async function telaCompetitivos()'),
    mainJs.indexOf('async function telaCompetitivos()') + 16000);
  // Botão só renderiza se esta lista ainda não foi copiada na visita.
  assert.ok(tela.includes(
    "${competitivoCopiadoId === aberta.id ? '' : `<button class=\"botao\" id=\"competitivo-copiar\""));
  // Copiar marca a lista e redesenha, sem mostrarFeedback aqui.
  const copiar = tela.slice(tela.indexOf('botaoCopiarCompetitivo.onclick'),
    tela.indexOf("'competitivo-exportar'"));
  assert.match(copiar, /competitivoCopiadoId = aberta\.id;/);
  assert.doesNotMatch(copiar, /mostrarFeedback/);
  // Sair e voltar reaparece: voltar p/ biblioteca, abrir a lista
  // de novo e entrar pelo menu zeram a marca.
  assert.ok((mainJs.match(/competitivoCopiadoId = null;/g) || [])
    .length >= 4);
  assert.match(tela, /competitivoCopiadoId = null; \/\/ voltar p\/ a lista/);
  assert.match(tela, /competitivoCopiadoId = null; \/\/ visita nova/);
  // Outros copiar mantêm o toast (histórico e rival).
  assert.equal((mainJs.match(/mostrarFeedback\(tr\('deckCopiado'\)\)/g) || [])
    .length, 2);
});

test('prêmios e deck acabados: carta invisível mantendo o lugar', () => {
  const premios = mainJs.slice(mainJs.indexOf('function premiosHtml'),
    mainJs.indexOf('function pilhasHtml'));
  const pilhas = mainJs.slice(mainJs.indexOf('function pilhasHtml'),
    mainJs.indexOf('function nomeLadoHtml'));
  // Só some com 0 de verdade (n já inclui animação em andamento).
  assert.match(premios, /n === 0 \? 'pilha-acabada' : ''/);
  assert.match(pilhas, /nDeck === 0 \? 'pilha-acabada' : ''/);
  // Lugar mantido: mesma pilha-carta/âncora, contador e rótulo.
  assert.match(premios, /data-ancora="premios-\$\{lado\}"/);
  assert.match(premios, /class="contador">\$\{n\}/);
  assert.match(premios, /pilha-rotulo/);
  assert.match(pilhas, /data-ancora="deck-\$\{lado\}"/);
  assert.match(pilhas, /class="contador">\$\{nDeck\}/);
  // CSS: só a imagem some, sem display:none (lugar preservado).
  const bloco = css.slice(css.indexOf('v0.16.3: Prêmios/deck acabados'),
    css.indexOf('v0.16.3: Auto-deck'));
  assert.match(bloco, /\.pilha-acabada \.pilha-img \{ opacity:0; \}/);
  assert.doesNotMatch(bloco, /display:none/);
  // Descarte vazio continua como era (não é este item).
  assert.match(pilhas, /pilha-vazia/);
});

// Moeda Energética sv10.5b-081 (relato 2026-12-25: "pareceu que
// ligou só com uma cara"): motor exige as duas caras nos 4
// resultados, jogador e IA; o defeito era apresentação — cada
// moeda girava duplicada (registro do checkpoint + etapa) e
// supressão desencontrada ficava guardada p/ comer giro futuro.
import {
  createBattle, setupChooseActive, startBattle, playTrainer,
  flipCoin, moedasApresentacao,
} from '../jogo/js/core/battle.js';
import { separarMoedasApresentacao }
  from '../jogo/js/core/apresentacao-moedas.js';

test('Moeda Energética: só liga com cara+cara, jogador e IA', () => {
  const cards = JSON.parse(texto('../jogo/data/cartas.en.json'));
  const effects = JSON.parse(texto('../jogo/data/efeitos.json'));
  assert.deepEqual(
    effects['sv10.5b-081'].treinador.acoes[0].tipo, 'moedasAmbas');
  const seedPara = (seq) => {
    for (let k = 1; k < 100000; k++) {
      const s = { rngState: k };
      if (seq.every((v) => flipCoin(s) === v)) return k;
    }
    throw new Error('sem seed');
  };
  for (const dono of [0, 1]) {
    for (const seq of [[true, false], [false, true],
      [true, true], [false, false]]) {
      const deck = [...Array(4).fill('me06-001'),
        ...Array(56).fill('mee-001')];
      const state = createBattle({ deckA: deck, deckB: deck, cards,
        effects, seed: 7, nomes: ['Eu', 'IA'], ia: [false, true] });
      for (const i of [0, 1]) {
        if (!state.jogadores[i].ativo) {
          setupChooseActive(state, i,
            state.jogadores[i].mao.indexOf('me06-001'));
        }
      }
      startBattle(state);
      state.jogadorAtual = dono;
      state.primeiroJogador = 1 - dono;
      state.jogadores[dono].turnosJogados = 2;
      state.log = []; state.eventosAnimacao = [];
      state._apresentacaoMoedas = [];
      const p = state.jogadores[dono];
      p.mao = ['sv10.5b-081'];
      p.deck = Array(10).fill('mee-001');
      p.ativo.energias = []; p.banco = [];
      state.rngState = seedPara(seq);
      let r = playTrainer(state, dono, 0, {});
      const fila = [];
      while (r.precisaEscolha) {
        // Só cara+cara pode pedir escolha (buscar Energia/alvo).
        assert.deepEqual(seq, [true, true],
          `escolha sem duas caras: dono ${dono} seq ${seq}`);
        const op = r.precisaEscolha.opcoes[0];
        fila.push([op.indice ?? op.uid]);
        r = playTrainer(state, dono, 0, { fila: [...fila] });
      }
      assert.equal(r.ok, true, JSON.stringify(r));
      const caras = seq.filter(Boolean).length;
      assert.equal(p.ativo.energias.length, caras === 2 ? 1 : 0,
        `dono ${dono} seq ${seq}`);
      // Checkpoints: as 2 moedas, nenhuma com Energia já ligada.
      const cps = moedasApresentacao(state);
      assert.deepEqual(cps.map((c) => c.cara), seq);
      for (const cp of cps) {
        assert.equal(
          cp.estado.jogadores[dono].ativo.energias.length, 0);
      }
    }
  }
});

test('apresentação: sem giro duplicado nem supressão resíduo', () => {
  const cp = (cara) => ({ cara, estado: { eventosAnimacao: [] } });
  // Supressão desencontrada é descartada, não come moeda futura.
  const sep = separarMoedasApresentacao([cp(true), cp(true)], [false]);
  assert.equal(sep.apresentar.length, 2);
  assert.deepEqual(sep.suprimidasRestantes, []);
  assert.deepEqual(sep.suprimidasConsumidas, []);
  // As duas já mostradas antes da escolha: nada a apresentar e a
  // supressão volta p/ o registro consumir sem girar de novo.
  const sep2 = separarMoedasApresentacao([cp(true), cp(true)],
    [true, true]);
  assert.equal(sep2.apresentar.length, 0);
  assert.deepEqual(sep2.suprimidasConsumidas, [true, true]);
  // Interface: durante as etapas o registro não gira duplicado;
  // sem etapas, devolve a supressão consumida ao desenho final.
  assert.ok(mainJs.includes('if (!batalha.apresentacaoMoedas) {'));
  assert.ok(mainJs.includes(
    '[...suprimidasConsumidas, ...suprimidasRestantes]'));
  assert.ok(mainJs.includes(
    'while (fila.length && fila[0] !== cara) fila.shift();'));
});

import {
  agruparEnergiasAnexadas, energiasAnexadasHtml,
  LIMIAR_AGRUPAR_ATIVO, LIMIAR_AGRUPAR_BANCO,
} from '../jogo/js/core/energy.js';

test('Energias no Banco: até 3 individuais, da 4ª agrupa 2×3', () => {
  const ehBasica = (id) => /^mee-00[1-8]$/.test(id) ||
    id.startsWith('basica-');
  const nomeCarta = (id) => ({ 'mee-007': 'Energia de Escuridão',
    'sv10.5b-081': 'Moeda Energética' })[id] || id;
  const dark = (n) => Array.from({ length: n },
    () => ({ id: 'mee-007', tipo: 'Darkness', quantidade: 1 }));
  const linhas = (html) => html.split('<span class="energias-linha">')
    .slice(1).map((l) => (l.match(/class="energia /g) || []).length);
  assert.equal(LIMIAR_AGRUPAR_BANCO, 3);
  // Banco até 3 no total, mesmo iguais: individuais, uma linha só
  // (a de baixo), sem número dentro.
  for (const n of [1, 3]) {
    assert.equal(agruparEnergiasAnexadas(dark(n),
      { ativo: false, ehBasica, nomeCarta }), null);
    const html = energiasAnexadasHtml(dark(n),
      { ativo: false, ehBasica, nomeCarta });
    assert.deepEqual(linhas(html), [n]);
    assert.doesNotMatch(html, /energia-agrupada|energia-numero/);
  }
  // Da 4ª em diante agrupa: 4 iguais = 1 símbolo com 4 dentro;
  // 88 idem, um símbolo só, na linha de baixo.
  for (const n of [4, 88]) {
    const grupos = agruparEnergiasAnexadas(dark(n),
      { ativo: false, ehBasica, nomeCarta });
    assert.equal(grupos.length, 1);
    assert.equal(grupos[0].total, n);
    const html = energiasAnexadasHtml(dark(n),
      { ativo: false, ehBasica, nomeCarta });
    assert.deepEqual(linhas(html), [1]);
    assert.match(html, /energia-darkness energia-agrupada energia-agrupada-clara/);
    assert.ok(html.includes(`<span class="energia-numero">${n}</span>`));
    assert.ok(html.includes(`Energia de Escuridão × ${n}`));
  }
  // Tipos diferentes: até 3 tipos só na linha de baixo; 4 a 6
  // tipos em 2 linhas × 3 colunas; 7 e 11 tipos mostram 5 + "+"
  // na última coluna da segunda linha (embaixo, à direita).
  const TIPOS = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
    'Fighting', 'Darkness', 'Metal', 'Colorless', 'Dragon', 'Fairy'];
  const deTipos = (n) => TIPOS.slice(0, n).map((tipo) => ({
    id: `basica-${tipo}`, tipo, quantidade: 1,
  }));
  const htmlTipos = (n) => energiasAnexadasHtml(deTipos(n),
    { ativo: false, ehBasica, nomeCarta });
  assert.deepEqual(linhas(htmlTipos(3)), [3]);
  assert.deepEqual(linhas(htmlTipos(4)), [3, 1]);
  assert.deepEqual(linhas(htmlTipos(6)), [3, 3]);
  assert.doesNotMatch(htmlTipos(6), /energia-mais/);
  for (const n of [7, 11]) {
    const html = htmlTipos(n);
    assert.deepEqual(linhas(html), [3, 3], `${n} tipos`);
    assert.equal((html.match(/energia-agrupada[ "]/g) || []).length, 5);
    const segunda = html.split('<span class="energias-linha">')[2];
    assert.match(segunda, /energia-mais"[^>]*>\+<\/span><\/span>$/);
    // Tipos escondidos continuam no título do "+".
    assert.ok(segunda.includes('Fighting × 1'));
  }
  // Incolor agrupada: número preto (sem classe clara).
  const incolor = energiasAnexadasHtml(
    Array.from({ length: 88 }, () => (
      { id: 'energia-basica-incolor', tipo: 'Colorless', quantidade: 1 })),
    { ativo: false, ehBasica: () => true, nomeCarta });
  assert.match(incolor, /energia-colorless energia-agrupada"/);
  assert.ok(incolor.includes('<span class="energia-numero">88</span>'));
  // Ativo: até o limiar individuais (null), acima agrupadas.
  assert.equal(LIMIAR_AGRUPAR_ATIVO, 6);
  assert.equal(agruparEnergiasAnexadas(dark(6),
    { ativo: true, ehBasica, nomeCarta }), null);
  const ativoHtml = energiasAnexadasHtml(dark(6),
    { ativo: true, ehBasica, nomeCarta });
  assert.equal((ativoHtml.match(/class="energia /g) || []).length, 6);
  assert.doesNotMatch(ativoHtml, /energia-agrupada/);
  const ativo7 = agruparEnergiasAnexadas(dark(7),
    { ativo: true, ehBasica, nomeCarta });
  assert.deepEqual(ativo7.map((g) => g.total), [7]);
  // Especial não mistura com Básica do mesmo tipo nem com outra
  // especial; mesma especial agrupa somando a quantidade fornecida.
  const mistura = agruparEnergiasAnexadas([
    { id: 'mee-007', tipo: 'Darkness', quantidade: 1 },
    { id: 'mee-007', tipo: 'Darkness', quantidade: 1 },
    { id: 'sv06-130', tipo: 'Darkness', quantidade: 1 },
    { id: 'sv06-130', tipo: 'Darkness', quantidade: 1 },
    { id: 'me01-180', tipo: 'Darkness', quantidade: 2 },
  ], { ativo: false, ehBasica, nomeCarta });
  assert.deepEqual(mistura.map((g) => [g.id, g.total, g.especial]),
    [['mee-007', 2, false], ['sv06-130', 2, true],
     ['me01-180', 2, true]]);
  // Interface usa o agrupado no campo (Ativo/Banco) e a leitura
  // continua individual.
  assert.ok(mainJs.includes('energiasAnexadasHtml(inst.energias, {'));
  assert.ok(mainJs.includes(
    "inst.energias.map((e) => energySymbolHtml(e.tipo)).join('')"));
  assert.match(css, /\.energia-agrupada \.energia-numero/);
  assert.match(css, /\.energia-agrupada-clara \.energia-numero \{ color:#fff; \}/);
  // Banco mais afastado (simulação v2 aprovada): 22px desktop,
  // 18px no celular; linhas alinhadas para baixo.
  assert.match(css, /\.banco \{[^}]*gap:22px/);
  const mobile = css.slice(css.indexOf('/* Batalha no celular deitado'));
  assert.match(mobile, /\.banco \{ gap:18px;/);
  assert.match(css, /\.energias-anexadas \{[^}]*flex-direction:column; justify-content:flex-end;/);
});

test('troca Banco↔Ativo: arrasto só com troca aberta, e animação', () => {
  // Arrasto: só promoção/troca obrigatória pendente ou modo recuar
  // aberto (depois de apertar no Ativo). Recuo apenas legal e
  // preparação NÃO ativam; clique curto segue pop-up (limiar de
  // 9px + suprimirClique), soltar fora cancela.
  assert.match(mainJs, /const acaoTroca = promocao\?\.uids\.includes\(uid\)/);
  assert.match(mainJs, /batalha\.modoAlvo\?\.tipo === 'recuar' &&\s+batalha\.modoAlvo\.uids\.includes\(uid\) \? 'recuar'\s+: null;/);
  assert.doesNotMatch(mainJs, /const recuoLegal =/);
  assert.doesNotMatch(mainJs, /setupTrocarAtivoBanco/);
  assert.doesNotMatch(texto('../jogo/js/core/battle.js'),
    /setupTrocarAtivoBanco/);
  assert.match(mainJs, /soltou fora: cancela sem custo/);
  assert.match(mainJs, /Math\.hypot\(ev\.clientX - inicioX, ev\.clientY - inicioY\) > 9/);
  // Animação FLIP do lugar real ao destino, fila esperando.
  assert.match(mainJs, /agora\.ativo !== antes\.ativo/);
  assert.match(mainJs, /trocando-posicao/);
  assert.match(mainJs, /transform \.45s cubic-bezier/);
  assert.match(mainJs, /batalha\._mascaraExibida/);
  assert.match(css, /\.poke\.trocando-posicao \{ z-index:7;/);
  assert.match(css, /\.poke \{[^}]*touch-action:none;/);
});

test('página de decks sem "60/60 cartas", sem substituto', () => {
  const strings = texto('../jogo/js/core/strings.js');
  assert.doesNotMatch(strings, /cartasNoDeck/);
  assert.doesNotMatch(mainJs, /cartasNoDeck/);
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].cartasNoDeck, undefined, l);
  }
});

// Copiar deck pronto (pedido dele): capa tenta o Pokémon
// principal/ás — Mega Venusaur nasce com capa Mega Venusaur ex.
import { capaPrincipalCopiada, capaDoDeck }
  from '../jogo/js/core/deckbuilder.js';

test('capa ao copiar: principal do arquétipo, frequência e fallback', () => {
  const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
  const listas = JSON.parse(
    texto('../jogo/data/decks-competitivos.json')).listas;
  const doArquetipo = (nome) =>
    listas.filter((l) => l.arquetipo === nome);
  // Exemplo dele + outros arquétipos reais da biblioteca.
  for (const [arquetipo, nome] of [
    ['Mega Venusaur', 'Mega Venusaur ex'],
    ['Dragapult Dudunsparce', 'Dragapult ex'],
    ['Alakazam Dudunsparce', 'Alakazam'],
    ["N's Zoroark", "N's Zoroark ex"],
    ['Mega Lucario', 'Mega Lucario ex'],
  ]) {
    const ls = doArquetipo(arquetipo);
    assert.ok(ls.length, arquetipo);
    for (const lista of ls) {
      const id = capaPrincipalCopiada(lista.cartas, en,
        { arquetipo, listasArquetipo: ls });
      assert.equal(en[id]?.name, nome, `${arquetipo} -> ${id}`);
    }
  }
  // Sem arquétipo (rival/histórico/importar): cópias + porte
  // escolhem o ás ex/Mega, não a primeira carta da lista.
  const semDica = capaPrincipalCopiada([
    { id: 'mee-001', quantidade: 12 },
    { id: 'me01-001', quantidade: 4 },
    { id: 'me01-003', quantidade: 3 },
  ], en, {});
  assert.equal(en[semDica]?.name, 'Mega Venusaur ex');
  // Frequência desempata: presente em todas as listas vence a
  // carta de uma lista só com o mesmo porte/cópias.
  const freq = capaPrincipalCopiada([
    { id: 'sv06-130', quantidade: 2 },
    { id: 'sv07-014', quantidade: 2 },
  ], en, { listasArquetipo: [
    { cartas: [{ id: 'sv06-130', quantidade: 2 }] },
    { cartas: [{ id: 'sv06-130', quantidade: 2 }] },
  ] });
  assert.equal(freq, 'sv06-130');
  // Sem Pokémon conhecido: null e o fallback atual assume.
  assert.equal(capaPrincipalCopiada(
    [{ id: 'mee-001', quantidade: 10 }], en, {}), null);
  assert.equal(capaDoDeck({ cartas: [
    { id: 'mee-001', quantidade: 10 },
    { id: 'me01-001', quantidade: 4 }], capa: null }), 'me01-001');
  // Fiação: competitivo passa arquétipo+listas, deck-base idem,
  // histórico passa o nome do oponente; rival/importar usam o
  // nome do deck como dica dentro de copiarDeckParaJogador.
  assert.ok(mainJs.includes('capaPrincipalCopiada(copia, catalogs.en'));
  assert.ok(mainJs.includes('arquetipo: aberta.arquetipo'));
  assert.ok(mainJs.includes('listasArquetipo: grupo.listas'));
  assert.ok(mainJs.includes(
    'arquetipo: entrada.nomeOponente || nome'));
});

// Auto-deck (pedido dele): escolhe os elementos, o jogo monta o
// melhor deck com a coleção dele (sistema do Rival + molde
// competitivo quando serve); não editável, Atualizar remonta,
// duplicar gera cópia editável, vários podem existir.
import {
  TIPOS_AUTO_DECK, ehAutoDeck, montarAutoDeck, deckAutoMontado,
  atualizarAutoDeck, duplicarAutoDeck, normalizarTiposAutoDeck,
  tiposAutoDeckDisponiveis, formatoAutoDeck,
  deckEditavelAutoMontado, aplicarAutoDeckEditor,
} from '../jogo/js/core/autodeck.js';
import { validateDeck } from '../jogo/js/core/decks.js';
import { cardFormats } from '../jogo/js/core/format.js';
import { ordenarEntradasDeckPadrao } from '../jogo/js/core/deckbuilder.js';

const dadosAuto = () => ({
  en: JSON.parse(texto('../jogo/data/cartas.en.json')),
  efeitos: JSON.parse(texto('../jogo/data/efeitos.json')),
  listas: JSON.parse(texto('../jogo/data/decks-competitivos.json')).listas,
});
const colecaoCheia = (en) => Object.fromEntries(
  Object.keys(en).map((id) => [id, { normal: 4 }]));

test('auto-deck: coleção cheia monta 60 válido nos elementos', () => {
  const { en, efeitos, listas } = dadosAuto();
  const colecao = colecaoCheia(en);
  for (const tipos of [
    ['Grass'], ['Fire'], ['Water'], ['Lightning'], ['Psychic'],
    ['Fighting'], ['Darkness'], ['Metal'], ['Dragon'], ['Colorless'],
    ['Grass', 'Fire'], ['Water', 'Darkness'], ['Grass', 'Fire', 'Water'],
  ]) {
    const m = montarAutoDeck({
      colecao, tipos, cardsById: en, efeitos, listasCompetitivas: listas,
    });
    assert.equal(m.total, 60, tipos.join('+'));
    assert.ok(m.validacao.valido,
      `${tipos.join('+')}: ${m.validacao.erros}`);
    // Só carta possuída + Energia Básica grátis, nunca inventada.
    assert.ok(validateDeck(m.cartas,
      { cardsById: en, colecao, exigirColecao: true }).valido);
    // Cada elemento escolhido aparece em Pokémon do deck.
    for (const tipo of tipos) {
      assert.ok(m.cartas.some((e) => en[e.id]?.category === 'Pokemon'
        && (en[e.id].types || []).includes(tipo)),
      `${tipos.join('+')} sem Pokémon ${tipo}`);
    }
    // Linha evolutiva completa: evolução nunca passa o ancestral.
    const porNome = new Map();
    for (const e of m.cartas) {
      const nome = en[e.id]?.name;
      if (nome) porNome.set(nome, (porNome.get(nome) || 0) + e.quantidade);
    }
    for (const e of m.cartas) {
      const ancestral = en[e.id]?.evolveFrom;
      if (ancestral) {
        assert.ok((porNome.get(ancestral) || 0) >= e.quantidade,
          `${en[e.id].name} sem linha completa`);
      }
    }
  }
});

test('auto-deck: molde competitivo quando ele tem a lista', () => {
  const { en, efeitos, listas } = dadosAuto();
  const colecao = colecaoCheia(en);
  // Com a biblioteca inteira na mão, elemento com lista forte usa
  // o molde real em vez do genérico empilhando ex/Mega. Grama é a
  // exceção do d2: o molde dela (Crustle stall) avalia ~57% do
  // genérico, abaixo da força mínima de 70% — fidelidade alta não
  // vence mais sozinha e o genérico fica.
  const grama = montarAutoDeck({
    colecao, tipos: ['Grass'], cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.equal(grama.origem, 'generico');
  assert.ok(grama.validacao.valido);
  // Fogo: molde forte (Mega Camerupt, ~88% do genérico) passa na
  // força mínima do d2 e vence.
  const fogo = montarAutoDeck({
    colecao, tipos: ['Fire'], cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.equal(fogo.origem, 'competitivo');
  assert.match(fogo.arquetipo, /Camerupt/);
  // Sem biblioteca, o genérico do Rival monta igual de válido.
  const semMolde = montarAutoDeck({
    colecao, tipos: ['Grass'], cardsById: en, efeitos,
  });
  assert.equal(semMolde.origem, 'generico');
  assert.ok(semMolde.validacao.valido);
  // Genérico estrito: Pokémon só do elemento + Incolor de apoio.
  for (const e of semMolde.cartas) {
    const card = en[e.id];
    if (card?.category !== 'Pokemon') continue;
    assert.ok((card.types || []).some(
      (t) => t === 'Grass' || t === 'Colorless'),
    `${card.name} ${card.types} fora do elemento`);
  }
});

test('auto-deck: coleção pequena/inicial e elemento impossível', () => {
  const { en, efeitos, listas } = dadosAuto();
  const iniciais = JSON.parse(texto('../jogo/data/decks-iniciais.json'));
  const colecaoGrama = Object.fromEntries(
    iniciais.grama.cartas.map((e) => [e.id, { normal: e.quantidade }]));
  const grama = montarAutoDeck({
    colecao: colecaoGrama, tipos: ['Grass'], cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.ok(grama.validacao.valido, grama.validacao.erros.join(','));
  // Elemento que ele não tem: inválido vazio, nunca deck válido
  // de outro elemento disfarçado.
  for (const tipos of [['Fire'], ['Dragon'], ['Fairy']]) {
    const m = montarAutoDeck({
      colecao: colecaoGrama, tipos, cardsById: en, efeitos,
      listasCompetitivas: listas,
    });
    assert.equal(m.total, 0, tipos.join('+'));
    assert.equal(m.validacao.valido, false);
  }
  // Coleção vazia idem; 1 Básico do elemento já fecha 60 válido
  // com Energia Básica grátis (coleção permite, sem inventar).
  const vazia = montarAutoDeck({
    colecao: {}, tipos: ['Grass'], cardsById: en, efeitos,
  });
  assert.equal(vazia.validacao.valido, false);
  const umBasico = montarAutoDeck({
    colecao: { 'me06-001': { normal: 1 } }, tipos: ['Grass'],
    cardsById: en, efeitos,
  });
  assert.ok(umBasico.validacao.valido);
  assert.equal(umBasico.total, 60);
  // Fada mesmo com coleção cheia: sem Energia Básica de Fada no
  // jogo, o único Pokémon Fada não ataca — inválido honesto.
  const fada = montarAutoDeck({
    colecao: colecaoCheia(en), tipos: ['Fairy'], cardsById: en,
    efeitos, listasCompetitivas: listas,
  });
  assert.equal(fada.validacao.valido, false);
});

test('auto-deck: atualizar remonta, duplicar edita, vários coexistem', () => {
  const { en, efeitos, listas } = dadosAuto();
  const iniciais = JSON.parse(texto('../jogo/data/decks-iniciais.json'));
  const colecaoPequena = Object.fromEntries(
    iniciais.grama.cartas.map((e) => [e.id, { normal: e.quantidade }]));
  const montagem = montarAutoDeck({
    colecao: colecaoPequena, tipos: ['Grass'], cardsById: en,
    efeitos, listasCompetitivas: listas,
  });
  const deck = deckAutoMontado(montagem,
    { id: 'auto-1', nome: 'Auto-deck Grama', cardsById: en });
  assert.ok(ehAutoDeck(deck));
  assert.deepEqual(deck.autoDeck.tipos, ['Grass']);
  assert.ok(deck.capa && en[deck.capa]?.category === 'Pokemon');
  // Atualizar com coleção maior: mesmo id/elementos, deck novo
  // (sem mutar o antigo) e continua auto.
  const foto = JSON.stringify(deck);
  const { deck: atualizado } = atualizarAutoDeck(deck, {
    colecao: colecaoCheia(en), cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.equal(JSON.stringify(deck), foto);
  assert.equal(atualizado.id, 'auto-1');
  assert.ok(ehAutoDeck(atualizado));
  assert.notDeepEqual(atualizado.cartas, deck.cartas);
  // Atualizar trocando a combinação no pop-up: mesmo deck (id),
  // elementos novos gravados, antigo sem mutação (cancelar o
  // pop-up nem chama isto, então nada muda).
  const { deck: recombinado } = atualizarAutoDeck(deck, {
    colecao: colecaoCheia(en), cardsById: en, efeitos,
    listasCompetitivas: listas, tipos: ['Fire', 'Water'],
  });
  assert.equal(recombinado.id, 'auto-1');
  assert.deepEqual(recombinado.autoDeck.tipos, ['Fire', 'Water']);
  assert.equal(JSON.stringify(deck), foto);
  assert.ok(recombinado.cartas.some((e) =>
    en[e.id]?.category === 'Pokemon'
    && (en[e.id].types || []).includes('Fire')));
  assert.ok(recombinado.cartas.some((e) =>
    en[e.id]?.category === 'Pokemon'
    && (en[e.id].types || []).includes('Water')));
  // Duplicar: cópia editável normal, sem o campo autoDeck.
  const copia = duplicarAutoDeck(atualizado, 'copia-1');
  assert.equal(ehAutoDeck(copia), false);
  assert.equal(copia.autoDeck, undefined);
  assert.deepEqual(copia.cartas, atualizado.cartas);
  assert.match(copia.nome, /\(2\)$/);
  // Vários auto-decks: ids/elementos independentes.
  const outro = deckAutoMontado(montarAutoDeck({
    colecao: colecaoCheia(en), tipos: ['Fire', 'Water'],
    cardsById: en, efeitos, listasCompetitivas: listas,
  }), { id: 'auto-2', nome: 'Auto-deck Fogo + Água', cardsById: en });
  assert.ok(ehAutoDeck(outro));
  assert.deepEqual(outro.autoDeck.tipos, ['Fire', 'Water']);
  // Normalização aceita grafia localizada e descarta lixo.
  assert.deepEqual(normalizarTiposAutoDeck(['Planta', 'fogo', 'x']),
    ['Grass', 'Fire']);
  assert.equal(TIPOS_AUTO_DECK.length, 11);
});

test('auto-deck: só elemento viável e formato Padrão/Expandido', () => {
  const { en, efeitos, listas } = dadosAuto();
  const iniciais = JSON.parse(texto('../jogo/data/decks-iniciais.json'));
  const colecaoGrama = Object.fromEntries(
    iniciais.grama.cartas.map((e) => [e.id, { normal: e.quantidade }]));
  // Coleção inicial de Grama: só Grama aparece, nos dois formatos
  // (sem carta Fada/Fogo/etc., o elemento nem é oferecido).
  for (const formato of ['padrao', 'expandido']) {
    assert.deepEqual(tiposAutoDeckDisponiveis({
      colecao: colecaoGrama, formato, cardsById: en, efeitos,
      listasCompetitivas: listas,
    }), ['Grass'], formato);
  }
  // Coleção cheia: Fada continua fora nos dois formatos (o único
  // Pokémon Fada não fecha deck atacável), os outros 10 entram.
  for (const formato of ['padrao', 'expandido']) {
    const disp = tiposAutoDeckDisponiveis({
      colecao: colecaoCheia(en), formato, cardsById: en, efeitos,
      listasCompetitivas: listas,
    });
    assert.equal(disp.length, 10, formato);
    assert.ok(!disp.includes('Fairy'), formato);
  }
  // Só carta fora do Padrão na coleção (Genesect EX clássico):
  // Padrão não oferece nada; Expandido também não oferece Grama
  // (d3: 1 Básico utilizável só, abaixo do mínimo de 6 p/
  // oferecer o elemento), mas a montagem direta continua válida
  // e Expandida de verdade (selo expandido).
  const soClassica = { '30th-c-004': { normal: 1 } };
  assert.deepEqual(tiposAutoDeckDisponiveis({
    colecao: soClassica, formato: 'padrao', cardsById: en, efeitos,
  }), []);
  assert.deepEqual(tiposAutoDeckDisponiveis({
    colecao: soClassica, formato: 'expandido', cardsById: en, efeitos,
  }), []);
  const expandido = montarAutoDeck({
    colecao: soClassica, tipos: ['Grass'], formato: 'expandido',
    cardsById: en, efeitos,
  });
  assert.ok(expandido.validacao.valido);
  assert.equal(expandido.formato, 'expandido');
  assert.equal(expandido.formatoEfetivo, 'expandido');
  assert.equal(expandido.validacao.selo, 'expandido');
  const deckExpandido = deckAutoMontado(expandido,
    { id: 'auto-exp', nome: 'Auto-deck Grama', cardsById: en });
  assert.deepEqual(deckExpandido.autoDeck,
    { tipos: ['Grass'], formato: 'expandido' });
  // Padrão com a mesma coleção não inventa: inválido vazio.
  const padraoSemCarta = montarAutoDeck({
    colecao: soClassica, tipos: ['Grass'], formato: 'padrao',
    cardsById: en, efeitos,
  });
  assert.equal(padraoSemCarta.validacao.valido, false);
  assert.equal(padraoSemCarta.total, 0);
  // Expandido que só usa carta do Padrão age como Padrão: selo
  // padrao (sem "E") e formatoEfetivo padrao, mesmo com o formato
  // pedido gravado como expandido p/ o próximo Atualizar.
  // Coleção só com carta do Padrão: mesmo pedindo Expandido, o
  // resultado só usa Padrão e age como Padrão.
  const colecaoSoPadrao = Object.fromEntries(Object.keys(en)
    .filter((id) => cardFormats(en[id]).padrao)
    .map((id) => [id, { normal: 4 }]));
  const expSoPadrao = montarAutoDeck({
    colecao: colecaoSoPadrao, tipos: ['Fire'], formato: 'expandido',
    cardsById: en, efeitos, listasCompetitivas: listas,
  });
  assert.ok(expSoPadrao.validacao.valido);
  assert.equal(expSoPadrao.formato, 'expandido');
  assert.equal(expSoPadrao.formatoEfetivo, 'padrao');
  assert.equal(expSoPadrao.validacao.selo, 'padrao');
  // Atualizar troca o formato e grava; sem formato novo, mantém o
  // gravado; save antigo sem formato infere das cartas.
  const { deck: virouPadrao } = atualizarAutoDeck(deckExpandido, {
    colecao: colecaoCheia(en), cardsById: en, efeitos,
    listasCompetitivas: listas, formato: 'padrao',
  });
  assert.equal(virouPadrao.autoDeck.formato, 'padrao');
  assert.equal(virouPadrao.id, 'auto-exp');
  const { deck: manteve } = atualizarAutoDeck(deckExpandido, {
    colecao: colecaoCheia(en), cardsById: en, efeitos,
    listasCompetitivas: listas,
  });
  assert.equal(manteve.autoDeck.formato, 'expandido');
  const antigo = { ...deckExpandido, autoDeck: { tipos: ['Grass'] } };
  assert.equal(formatoAutoDeck(antigo, en), 'expandido');
  assert.equal(formatoAutoDeck(
    { cartas: expSoPadrao.cartas, autoDeck: { tipos: ['Grass'] } }, en),
  'padrao');
});

test('auto-deck: interface sem edição, strings nas 6 línguas', () => {
  for (const l of LINGUAS) {
    for (const chave of ['autoDeck', 'seloAuto', 'autoDeckTitulo',
      'autoDeckMontar', 'autoDeckNome', 'autoDeckAtualizar',
      'autoDeckAtualizado', 'autoDeckCriado', 'verDeckAuto',
      'tipo_Fairy']) {
      assert.ok(STRINGS[l][chave], `${l} ${chave}`);
    }
  }
  // Botão na lista, selo Auto, Ver/Atualizar no card do auto-deck
  // (Editar só p/ deck normal) e leitura somente-leitura.
  assert.ok(mainJs.includes('id="auto-deck"'));
  assert.ok(mainJs.includes('data-ver-auto-deck'));
  assert.ok(mainJs.includes('data-atualizar-auto-deck'));
  assert.ok(mainJs.includes('class="selo auto"'));
  assert.ok(mainJs.includes('function telaAutoDeckLeitura'));
  assert.ok(mainJs.includes('function abrirModalAutoDeck'));
  // Atualizar reabre o pop-up com os elementos atuais
  // pré-selecionados e o botão vira "Atualizar deck"; os dois
  // botões (lista e leitura) passam pelo pop-up, nunca remontam
  // direto, e fechar só fecha (cancelar não altera o deck).
  assert.ok(mainJs.includes(
    "function abrirModalAutoDeck(deckAtualizar = null, modo = 'auto')"));
  assert.ok(mainJs.includes(
    'normalizarTiposAutoDeck(deckAtualizar.autoDeck.tipos)'));
  assert.ok(mainJs.includes("'autoDeckAtualizar' : 'autoDeckMontar'"));
  assert.ok(mainJs.includes('abrirModalAutoDeck(deck);'));
  assert.ok(mainJs.includes(
    "document.getElementById('auto-deck-fechar').onclick = fecharModal;"));
  assert.ok(!mainJs.includes('await atualizarAutoDeckSalvo(deck);'));
  assert.ok(mainJs.includes(
    'await atualizarAutoDeckSalvo(deckAtualizar, tipos, formato);'));
  // Não editável em nenhuma porta: lista, construtor e salvar.
  assert.ok(mainJs.includes('if (!deck || ehAutoDeck(deck)) return;'));
  assert.ok(mainJs.includes('if (ehAutoDeck(editorDeck)) {'));
  assert.ok(mainJs.includes(
    'if (ehAutoDeck(editorDeck)) return null;'));
  // Duplicar da lista e da leitura gera cópia editável.
  assert.ok(mainJs.includes('duplicarAutoDeck(deck,'));
  // Pop-up: Padrão/Expandido selecionável e só elemento viável
  // na coleção/formato (atual impossível não pré-seleciona).
  assert.ok(mainJs.includes('data-auto-formato="padrao"'));
  assert.ok(mainJs.includes('data-auto-formato="expandido"'));
  assert.ok(mainJs.includes('tiposAutoDeckDisponiveis({'));
  assert.ok(mainJs.includes(
    '.filter((t) => disponiveis(formato).includes(t))'));
  assert.ok(mainJs.includes('formatoAutoDeck(deckAtualizar, catalogs.en)'));
  assert.ok(css.includes('.auto-deck-formato'));
  // CSS do modal/selo com alvo de dedo.
  // Criar mantém na tela de decks, sem abrir a leitura do novo.
  assert.ok(!mainJs.includes('autoDeckAberto = deck.id'));
  assert.match(mainJs, /montarESalvarAutoDeck\(tipos, formato\);[\s\S]{0,200}autoDeckAberto = null;[\s\S]{0,80}telaDecks\(\);/);
  assert.ok(css.includes('.auto-deck-tipos'));
  assert.ok(css.includes('.selo.auto'));
  assert.match(css, /\.auto-deck-tipo \{[^}]*min-height:48px/);
});

// Leitura do auto-deck na ordem do editor + Exportar igual ao
// deck normal (print dele do Auto-deck Lutador: a grade seguia a
// ordem da montagem e não havia como exportar a lista).
test('auto-deck: leitura ordenada como editor e exportar JSON', () => {
  const { en } = dadosAuto();
  // Mesma ordem embaralhada do print dele, + Energia Especial.
  const embaralhado = [
    '30th-082', 'me06-053', 'sv06-111', 'sv08-101', 'me01-070',
    'me04-043', 'sv06-103', 'me02.5-177', 'sv07-072', 'sv07-088',
    'me02.5-112', 'me03-062', 'sv06-099', 'sv10-102', 'me02-051',
    'me02.5-103', 'me01-077', 'me02.5-104', 'me06-052', 'me02-052',
    'sv06-165', 'me01-119', 'sv06-144', 'me04-076', 'sv06-145',
    'me01-131', 'me02.5-184', 'sv09-146', 'mee-006', 'me03-086',
  ].map((id) => ({ id, quantidade: 1 }));
  const ordenado = ordenarEntradasDeckPadrao(embaralhado, en);
  assert.deepEqual(ordenado.map((e) => en[e.id].name), [
    // Pokémon por Pokédex, evolução logo depois do básico dela.
    'Meowth ex', 'Hisuian Growlithe', 'Onix', 'Steelix', 'Cubone',
    'Paldean Tauros', 'Sudowoodo', 'Meditite', 'Medicham',
    'Trapinch', 'Vibrava', 'Groudon', 'Groudon', 'Cynthia\'s Gible',
    'Riolu', 'Mega Lucario ex', 'Timburr', "Hop's Cramorant",
    'Falinks', 'Okidogi',
    // Treinadores por nome, Energia Especial, Básica por último.
    "AZ's Tranquility", "Brock's Scouting", 'Buddy-Buddy Poffin',
    'Caretaker', 'Carmine', "Lillie's Determination", 'Ultra Ball',
    'Unfair Stamp', 'Growing Grass Energy', 'Fighting Energy',
  ]);
  // Não mexe na ordem gravada do deck.
  assert.equal(embaralhado[0].id, '30th-082');
  // Interface: leitura usa a ordem do editor e tem Exportar.
  assert.ok(mainJs.includes(
    'ordenarEntradasDeckPadrao(\n    deck.cartas, catalogs.en, nomeCarta)'));
  assert.ok(mainJs.includes('id="auto-deck-exportar"'));
  // Exportar EXATAMENTE como o deck normal no editor: baixa o
  // JSON { nome, cartas, energiasAuto, ordemEnergiasBasicas,
  // capa } como "<nome>.json", com o mesmo feedback — não é
  // copiar texto (isso é o exportar dos decks competitivos).
  const leitura = mainJs.slice(mainJs.indexOf('function telaAutoDeckLeitura'),
    mainJs.indexOf('function telaDecks()'));
  assert.ok(leitura.includes(
    "exportJsonFile({ nome, cartas: deck.cartas,"));
  assert.ok(leitura.includes('energiasAuto: deck.energiasAuto,'));
  assert.ok(leitura.includes(
    'ordemEnergiasBasicas: deck.ordemEnergiasBasicas,'));
  assert.ok(leitura.includes('capa: capaDoDeck(deck) },'));
  assert.ok(leitura.includes('`${nome}.json`'));
  assert.ok(leitura.includes("mostrarFeedback(tr('arquivoExportado'))"));
  assert.ok(!leitura.includes('exportarDecklistTexto'));
  assert.ok(!leitura.includes('clipboard'));
  for (const l of LINGUAS) {
    assert.ok(STRINGS[l].exportarDeck, `${l} exportarDeck`);
    assert.ok(STRINGS[l].arquivoExportado, `${l} arquivoExportado`);
  }
});

// Novo deck / Auto-deck no editor (pedido dele): Novo deck abre
// o pop-up de elementos — com elemento monta lista EDITÁVEL pelo
// sistema do auto-deck e abre o editor, sem elemento lista
// vazia, cancelar não cria. No editor, Auto-deck junto de
// Exportar/Importar/Duplicar gera substituindo a lista, mantendo
// nome e editável; cancelar mantém a lista.
test('novo deck e auto-deck no editor geram lista editável', () => {
  const { en, efeitos, listas } = dadosAuto();
  const montagem = montarAutoDeck({
    colecao: colecaoCheia(en), tipos: ['Grass'], formato: 'padrao',
    cardsById: en, efeitos, listasCompetitivas: listas,
  });
  const editavel = deckEditavelAutoMontado(montagem, {
    nome: 'Auto-deck Grama', cardsById: en,
  });
  assert.equal(ehAutoDeck(editavel), false);
  assert.equal(editavel.autoDeck, undefined);
  assert.equal(editavel.cartas.reduce((a, e) => a + e.quantidade, 0), 60);
  assert.ok(editavel.capa);
  // No editor: mantém id/nome, capa antiga fora da lista troca
  // pela do principal, capa que continua na lista fica.
  const atual = { id: 'deck-x', nome: 'Meu deck', capa: 'carta-fora',
    cartas: [{ id: 'carta-fora', quantidade: 1 }] };
  const gerado = aplicarAutoDeckEditor(atual, montagem, en);
  assert.equal(gerado.id, 'deck-x');
  assert.equal(gerado.nome, 'Meu deck');
  assert.equal(ehAutoDeck(gerado), false);
  assert.ok(gerado.cartas.some((e) => e.id === gerado.capa));
  assert.notEqual(gerado.capa, 'carta-fora');
  const capaFica = aplicarAutoDeckEditor(
    { ...atual, capa: gerado.cartas[0].id }, montagem, en);
  assert.equal(capaFica.capa, gerado.cartas[0].id);
  assert.equal(atual.cartas.length, 1); // cancelar = nem chega aqui
  // Interface: Novo deck e botão do editor passam pelo pop-up;
  // sem elemento o Montar continua liberado só no Novo deck.
  assert.ok(mainJs.includes("abrirModalAutoDeck(null, 'novo')"));
  assert.ok(mainJs.includes("abrirModalAutoDeck(null, 'editor')"));
  assert.ok(mainJs.includes('id="auto-deck-editor"'));
  assert.ok(mainJs.includes('escolhidos.size || novoEditavel'));
  assert.ok(mainJs.includes("tr('cancelar')"));
  for (const l of LINGUAS) {
    assert.ok(STRINGS[l].novoDeckTitulo, l);
    assert.ok(STRINGS[l].autoDeckGerado, l);
  }
  // Fileira do editor igualada: Importar (label) com mesma caixa.
  assert.match(css, /\.editor-acoes-rodape > \.botao \{[^}]*display:inline-flex/);
  assert.match(css, /\.editor-acoes-rodape > \.botao \{[^}]*font-family:inherit/);
  assert.match(css, /\.editor-acoes-rodape > \.botao \{[^}]*min-height:31px/);
});

// Lugares vazios da batalha (pedido dele): sem a palavra "vazio"
// nem equivalentes nas 6 línguas, só o contorno.
test('batalha: lugar vazio só contorno, sem palavra dentro', () => {
  // Banco/Ativo vazio: div vazia, contorno tracejado no CSS.
  assert.ok(mainJs.includes(
    'return `<div class="${classe} slot-vazio" aria-hidden="true"></div>`;'));
  assert.match(css, /\.poke\.slot-vazio \{ border:2px dashed/);
  // Descarte vazio e Estádio vazio idem (nome do Estádio só no
  // title, ao passar o mouse).
  assert.ok(!mainJs.includes("tr('vazio')"));
  assert.ok(mainJs.includes('pilha-vazia'));
  assert.match(css, /\.pilha-vazia \{ border:2px dashed/);
  assert.ok(mainJs.includes("title=\"${esc(tr('estadio'))}\""));
  assert.ok(!mainJs.includes("<span>${esc(tr('estadio'))}</span>"));
  assert.match(css, /\.estadio \{[^}]*border:2px dashed/);
  // A chave "vazio" saiu das 6 línguas (nenhum equivalente sobra
  // p/ voltar à tela).
  for (const l of LINGUAS) assert.equal(STRINGS[l].vazio, undefined, l);
});

// Fim de partida em pop-up central (simulação aprovada dele):
// Vitória/Derrota/Desistência, Revanche/Sair dentro, sem
// parágrafo, Registro aberto/clicável/rolável ao mesmo tempo.
test('fim de partida: pop-up central com Registro aberto ao lado', () => {
  for (const l of LINGUAS) {
    for (const chave of ['fimVitoria', 'fimDerrota',
      'fimDesistencia', 'fimPartida', 'sairFim', 'fechar']) {
      assert.ok(STRINGS[l][chave], `${l} ${chave}`);
    }
  }
  assert.equal(STRINGS['pt-BR'].fimVitoria, 'Vitória');
  assert.equal(STRINGS['pt-BR'].fimDerrota, 'Derrota');
  assert.equal(STRINGS['pt-BR'].fimDesistencia, 'Desistência');
  assert.equal(STRINGS['pt-BR'].sairFim, 'Sair');
  // Pop-up dentro do campo (escurece só o campo), Registro fora
  // do overlay na coluna/retrátil de sempre.
  assert.ok(mainJs.includes('let popupFim = \'\';'));
  assert.ok(mainJs.includes('class="fim-overlay"'));
  assert.ok(mainJs.includes('fim-popup fim-${tipoFim}'));
  assert.ok(mainJs.includes('fim-popup fim-vitoria'));
  assert.ok(mainJs.indexOf('${popupFim}') <
    mainJs.indexOf('<aside class="coluna-log">'));
  assert.ok(!mainJs.includes('fim-banner'));
  // Sem parágrafo nem recompensa no pop-up; recompensa continua
  // indo p/ o Registro.
  const trechoFim = mainJs.slice(
    mainJs.indexOf('} else if (fimPronto && batalha.espectador)'),
    mainJs.indexOf('  } else if (batalha.modoAlvo)'));
  assert.ok(!trechoFim.includes('<p'), 'pop-up de fim com parágrafo');
  assert.ok(!trechoFim.includes('recompensaRecebida'));
  assert.ok(mainJs.includes('registrarRecompensaNoRegistro'));
  // Revanche/Sair dentro do pop-up, ids/destinos de sempre;
  // Encerrar/Desistir somem (ações vazias no fim).
  assert.ok(trechoFim.includes('id="revanche"'));
  assert.ok(trechoFim.includes('id="voltar-carreira"'));
  assert.ok(trechoFim.includes('id="voltar-construtor"'));
  assert.ok(trechoFim.includes('id="voltar-ia-vs-ia"'));
  assert.equal(trechoFim.split('acoesBatalha = [];').length - 1, 2);
  assert.ok(mainJs.includes(
    "document.getElementById('revanche')?.addEventListener"));
  assert.ok(mainJs.includes(
    "document.getElementById('voltar-carreira')?.addEventListener"));
  // Registro NÃO abre sozinho no fim (correção dele com prints
  // 2026-12-26): botão de abrir continua clicável fora do campo
  // escurecido, e cada partida/revanche começa com ele fechado.
  assert.ok(!mainJs.includes('fimRegistroAberto'));
  assert.ok(!mainJs.includes('registroAberto = true;'));
  assert.equal(mainJs.split(
    'registroAberto = false; // cada partida').length - 1, 2);
  assert.ok(mainJs.includes("getElementById('fechar-registro-log')"));
  assert.ok(mainJs.includes('batalha.fimPopupExibido'));
  // Auditoria 2026-12-26: fundo só acompanhando (já estava no fundo)
  // ou na primeira exibição do pop-up; rolado p/ cima, fica.
  assert.ok(mainJs.includes('const registroEstavaNoFundo ='));
  assert.ok(mainJs.includes(`if (registroEstavaNoFundo ||
        (popupFim && !batalha.fimPopupExibido)) {`));
  // CSS: overlay só no campo, faixa por resultado, Registro
  // inteiro no desktop, pop-up no espaço restante no celular e
  // ações flutuantes fora com o Registro aberto.
  const bloco = css.slice(css.indexOf(
    'v0.16.3 — fim de partida em pop-up central'));
  assert.match(bloco, /\.fim-overlay \{ position:absolute; inset:0;/);
  assert.match(bloco, /\.fim-popup \{[^}]*width:min\(420px,100%\)/);
  // Vitória verde na faixa do topo e na fonte; Derrota e
  // Desistência mantêm as cores aprovadas.
  assert.ok(bloco.includes(
    '.fim-popup.fim-vitoria::before { background:#2fa84f; }'));
  assert.ok(bloco.includes(
    '.fim-popup.fim-vitoria h2 { color:#1e7d32; }'));
  assert.ok(bloco.includes(
    '.fim-popup.fim-derrota::before { background:#e3352b; }'));
  assert.ok(bloco.includes(
    '.fim-popup.fim-derrota h2 { color:#c62820; }'));
  assert.ok(bloco.includes(
    '.fim-popup.fim-desistencia::before { background:#94a3b8; }'));
  assert.ok(bloco.includes(
    '.fim-popup.fim-desistencia h2 { color:#64748b; }'));
  assert.match(bloco, /\.fim-popup-acoes \.botao \{ flex:1; min-height:50px;/);
  assert.ok(bloco.includes(
    '.batalha-tela.fim-partida .batalha-acoes { display:none; }'));
  assert.ok(bloco.includes(
    '.batalha-tela.registro-aberto .fim-overlay'));
  assert.ok(bloco.includes('padding-right:calc(min(340px,82dvw)'));
  assert.ok(bloco.includes(
    '.batalha-tela.fim-partida.registro-aberto .batalha-acoes'));
  assert.match(bloco, /\.fechar-registro-log \{ display:inline-flex;/);
});

// Configurações por plataforma: janela só no executável, box
// PWA só na web instalável (pedido dele em 2026-12-25).
import {
  TAMANHOS_JANELA, normalizarConfigJanela, mostrarConfigJanela, ehJanelaWebView2,
  estadoBoxPwa, ehIosSafari, estaStandalone, estaEmTelaCheia,
  ehAltEnter, ehF11,
} from '../jogo/js/core/plataforma-ui.js';
import { defaultProfile, normalizarPerfil } from '../jogo/js/core/save.js';

test('box PWA: só web instalável, some no exe/instalado/sem suporte', () => {
  // Web com convite do navegador: botão Instalar.
  assert.equal(estadoBoxPwa({ platform: 'navegador',
    temConvite: true }), 'convite');
  // Safari do iOS sem convite: instrução manual curta.
  assert.equal(estadoBoxPwa({ platform: 'navegador',
    iosSafari: true }), 'ios');
  // Convite manda sobre a instrução manual.
  assert.equal(estadoBoxPwa({ platform: 'navegador',
    temConvite: true, iosSafari: true }), 'convite');
  // Executável: nunca, mesmo com convite/iOS.
  assert.equal(estadoBoxPwa({ platform: 'desktop',
    temConvite: true, iosSafari: true }), null);
  // Já instalado (standalone): some.
  assert.equal(estadoBoxPwa({ platform: 'navegador',
    standalone: true, temConvite: true, iosSafari: true }), null);
  // Navegador sem suporte: some.
  assert.equal(estadoBoxPwa({ platform: 'navegador' }), null);
  assert.equal(estaStandalone(true, false), true);
  assert.equal(estaStandalone(false, true), true);
  assert.equal(estaStandalone(false, false), false);
});

test('ehIosSafari: iPhone/iPad Safari sim, resto não', () => {
  assert.equal(ehIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 ' +
    'like Mac OS X) AppleWebKit/605.1.15 Version/17.0 ' +
    'Mobile/15E148 Safari/604.1'), true);
  // iPad moderno se apresenta como Macintosh com toque.
  assert.equal(ehIosSafari('Mozilla/5.0 (Macintosh; Intel Mac OS X ' +
    '10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 5),
    true);
  // Mac de verdade, sem toque: não.
  assert.equal(ehIosSafari('Mozilla/5.0 (Macintosh; Intel Mac OS X ' +
    '10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15', 0),
    false);
  // Chrome no iOS não instala pela tela de início: sem box.
  assert.equal(ehIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 ' +
    'like Mac OS X) AppleWebKit/605.1.15 CriOS/120.0 Mobile/15E148 ' +
    'Safari/604.1'), false);
  // Chrome no Windows/Android: quem manda é o convite, não o iOS.
  assert.equal(ehIosSafari('Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' +
    'AppleWebKit/537.36 Chrome/120.0 Safari/537.36'), false);
  assert.equal(ehIosSafari(''), false);
});

test('janela: bloco só no executável com shell novo', () => {
  assert.equal(mostrarConfigJanela('desktop', true, true), true);
  assert.equal(mostrarConfigJanela('desktop', true, false), false);
  assert.equal(mostrarConfigJanela('desktop', false, true), false);
  assert.equal(mostrarConfigJanela('navegador', true, true), false);
  // Marcador exclusivo: wv=1 sem chrome.webview (Edge comum
  // abrindo o endereço local) não é a janela do aplicativo.
  assert.equal(ehJanelaWebView2({ search: '?wv=1',
    chromeWebview: { postMessage() {} } }), true);
  assert.equal(ehJanelaWebView2({ search: '?wv=1' }), false);
  assert.equal(ehJanelaWebView2({ search: '',
    chromeWebview: { postMessage() {} } }), false);
  assert.ok(TAMANHOS_JANELA.some((t) =>
    t.largura === 1280 && t.altura === 720));
  // Normalização: padrão, limites e tela cheia mandando.
  assert.deepEqual(normalizarConfigJanela(null), {
    largura: 1280, altura: 720,
    telaCheiaAoAbrir: false, maximizadaAoAbrir: false });
  assert.deepEqual(normalizarConfigJanela({ largura: 1600,
    altura: 900, maximizadaAoAbrir: true }), {
    largura: 1600, altura: 900,
    telaCheiaAoAbrir: false, maximizadaAoAbrir: true });
  assert.equal(normalizarConfigJanela({ telaCheiaAoAbrir: true,
    maximizadaAoAbrir: true }).maximizadaAoAbrir, false);
  assert.equal(normalizarConfigJanela({ largura: 10 }).largura, 800);
  assert.equal(normalizarConfigJanela({ largura: 99999 }).largura, 3840);
  assert.equal(normalizarConfigJanela({ largura: 'x' }).largura, 1280);
  // Perfil: campo aditivo, migração normaliza sem quebrar schema.
  assert.deepEqual(defaultProfile().configuracoes.janela,
    normalizarConfigJanela(null));
  const migrado = normalizarPerfil({ versao: 5, tipo: 'perfil', configuracoes: {
    lingua: 'pt-BR', janela: { largura: 1920, altura: 1080,
      telaCheiaAoAbrir: true } } });
  assert.deepEqual(migrado.configuracoes.janela, {
    largura: 1920, altura: 1080,
    telaCheiaAoAbrir: true, maximizadaAoAbrir: false });
});

test('configurações por plataforma ligadas na tela e no shell', () => {
  for (const l of LINGUAS) {
    for (const chave of ['janelaTitulo', 'janelaTamanho',
      'janelaTelaCheiaAoAbrir', 'janelaMaximizadaAoAbrir',
      'janelaNota', 'janelaSalva', 'instalarIos']) {
      assert.ok(STRINGS[l][chave], `${l} ${chave}`);
    }
  }
  // Blocos condicionais na tela de Configurações.
  assert.ok(mainJs.includes(
    "configJanelaVisivel()"));
  assert.ok(mainJs.includes('${blocoJanela}'));
  assert.ok(mainJs.includes('${blocoPwa}'));
  assert.ok(mainJs.includes("estadoPwa === 'convite'"));
  assert.ok(mainJs.includes("tr('instalarIos')"));
  // Sem o fallback antigo de fingir instalar com tela cheia.
  const trechoInstalar = mainJs.slice(
    mainJs.indexOf('async function instalarAplicativo()'),
    mainJs.indexOf('// Tela cheia + girar'));
  assert.ok(!trechoInstalar.includes('telaCheiaDeitado'));
  // Convite chegando com Configurações abertas mostra o box.
  assert.ok(mainJs.includes(
    "if (telaAtual === 'configuracoes') telaConfiguracoes();"));
  // Plataforma: rota janela anunciada e lida/gravada.
  const platformJs = texto('../jogo/js/platform.js');
  assert.ok(platformJs.includes("shellInfo.rotas.includes('janela')"));
  assert.ok(platformJs.includes('/api/janela'));
  // Shell: rota, janela de aplicativo com tamanho/tela cheia e
  // fallback p/ navegador padrão sem configuração.
  const shell = texto('../shell/Jogo.cpp');
  assert.ok(shell.includes('\\"janela\\"'));
  assert.ok(shell.includes('path == "/api/janela"'));
  assert.ok(shell.includes('janela.json'));
  assert.ok(shell.includes('--app='));
  assert.ok(shell.includes('--window-size='));
  assert.ok(shell.includes('--start-fullscreen'));
  assert.ok(shell.includes('--start-maximized'));
  assert.ok(shell.includes('msedge.exe'));
  assert.ok(shell.includes('ShellExecuteA'));
  // CSS dos blocos.
  assert.ok(css.includes('.config-janela'));
  assert.ok(css.includes('.config-janela .config-opcao'));
});

test('tela cheia: checkbox único, Alt+Enter e acompanhamento', () => {
  // Sem botão separado de tela cheia na tela.
  assert.ok(!mainJs.includes('janela-tela-cheia-agora'));
  // Checkbox entra/sai na hora e salva p/ as próximas sessões.
  assert.ok(mainJs.includes(
    'document.documentElement.requestFullscreen()'));
  assert.ok(mainJs.includes('await document.exitFullscreen()'));
  assert.ok(mainJs.includes('e.target.checked = telaCheiaAgora()'));
  // Alt+Enter alterna; fullscreenchange/resize acompanham
  // (F11/Esc do navegador marcam/desmarcam o checkbox).
  assert.ok(mainJs.includes(
    "document.addEventListener('fullscreenchange', acompanharTelaCheia)"));
  assert.ok(mainJs.includes(
    "window.addEventListener('resize', acompanharTelaCheia)"));
  assert.ok(mainJs.includes('ehAltEnter(e)'));
  assert.ok(mainJs.includes('sincronizarCheckboxTelaCheia()'));
  // Só no executável: atalho e acompanhamento têm a mesma trava
  // do bloco Janela.
  assert.ok(mainJs.includes(
    'configJanelaVisivel()'));
  // Detecção: API e display-mode (F11 reportado pelo navegador);
  // geometria sozinha não conta (maximizada ocupa a tela toda e
  // o checkbox ficaria preso marcado ao sair).
  assert.equal(estaEmTelaCheia({ fullscreenElement: {} }), true);
  assert.equal(estaEmTelaCheia(
    { displayModeFullscreen: true }), true);
  assert.equal(estaEmTelaCheia({ innerWidth: 1920,
    innerHeight: 1080, screenWidth: 1920,
    screenHeight: 1080 }), false);
  assert.equal(estaEmTelaCheia({}), false);
  // Atalho: só Alt+Enter limpo.
  assert.equal(ehAltEnter({ altKey: true, key: 'Enter' }), true);
  assert.equal(ehAltEnter(
    { altKey: true, code: 'NumpadEnter' }), true);
  assert.equal(ehAltEnter({ key: 'Enter' }), false);
  assert.equal(ehAltEnter(
    { altKey: true, ctrlKey: true, key: 'Enter' }), false);
  assert.equal(ehAltEnter({ altKey: true, key: 'a' }), false);
});

test('janela própria WebView2 leve, com fallback p/ navegador', () => {
  const shell = texto('../shell/Jogo.cpp');
  const min = texto('../shell/webview2_min.h');
  // Runtime do Windows, sem Chromium embutido: loader oficial
  // embutido/extraído e criação do ambiente por ele.
  assert.ok(shell.includes('#include "webview2_loader.inc"'));
  assert.ok(shell.includes('WebView2Loader-1.0.4443.33.dll'));
  assert.ok(shell.includes(
    'GetAvailableCoreWebView2BrowserVersionString'));
  assert.ok(shell.includes(
    'CreateCoreWebView2EnvironmentWithOptions'));
  assert.ok(shell.includes('tentarWebView2()'));
  assert.ok(shell.includes('fallbackNavegador()'));
  // Mesmo jogo/API local: navega p/ o servidor local com token;
  // wv=1 marca a janela própria p/ o F11 ser tratado na página.
  assert.ok(shell.includes('urlDoJogo(true)'));
  assert.ok(shell.includes('&wv=1'));
  assert.ok(mainJs.includes("ehJanelaWebView2({"));
  assert.equal(ehF11({ key: 'F11' }), true);
  assert.equal(ehF11({ key: 'F11', altKey: true }), false);
  assert.equal(ehF11({ key: 'F10' }), false);
  // Tamanho/tela cheia/maximizada da configuração na janela.
  assert.ok(shell.includes('WS_OVERLAPPEDWINDOW'));
  assert.ok(shell.includes('SW_SHOWMAXIMIZED'));
  assert.ok(shell.includes('aplicarTelaCheiaJanela(true)'));
  assert.ok(shell.includes(
    'add_ContainsFullScreenElementChanged'));
  assert.ok(shell.includes('put_AreBrowserAcceleratorKeysEnabled'));
  assert.ok(shell.includes('add_NewWindowRequested'));
  // Fallback anterior intacto (janela de aplicativo/navegador).
  assert.ok(shell.includes('--app='));
  assert.ok(shell.includes('ShellExecuteA'));
  // Vtables mínimas nas contagens oficiais do SDK.
  for (const [nome, n] of [
    ['ICoreWebView2Environment', 5],
    ['ICoreWebView2Controller', 23],
    ['ICoreWebView2Settings', 22],
    ['ICoreWebView2NewWindowRequestedEventArgs', 8],
    ['ICoreWebView2', 58],
  ]) {
    const bloco = min.slice(min.indexOf(`struct ${nome} :`));
    const corpo = bloco.slice(0, bloco.indexOf('\n};'));
    assert.equal(
      (corpo.match(/virtual HRESULT/g) || []).length, n, nome);
  }
  // Loader embutido: tamanho e hash registrados no .inc.
  const inc = texto('../shell/webview2_loader.inc');
  assert.ok(inc.includes('195440 bytes'));
  assert.ok(inc.includes(
    'dd047a017443d2464760e48a135908e95a87d4b2a08e12e2b60ce54d94596044'));
});

import { filtrarCartasEditor, normalizarTextoBusca }
  from '../jogo/js/core/deckbuilder.js';

test('barras de filtro: Categoria, Tipo, Coleção, Raridade, Ordenar', () => {
  // Construtor, catálogo/coleção do rival e Coleção e venda usam
  // a mesma barra: Categoria e Tipo nesta ordem, Ordenar por
  // último entre os selects, sem select de Estágio.
  for (const tela of ['colecao', 'editor', 'catalogo']) {
    const pos = (id) => mainJs.indexOf(`id="${id}-${tela}"`);
    assert.ok(pos('categoria') > 0, tela);
    assert.ok(pos('categoria') < pos('tipo'), tela);
    assert.ok(pos('tipo') < pos('colecao'), tela);
    assert.ok(pos('colecao') < pos('raridade'), tela);
    assert.ok(pos('raridade') < pos('ordem'), tela);
    assert.equal(pos('estagio'), -1, tela);
  }
  assert.ok(!mainJs.includes('filtroEstagio'));
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].filtroEstagio, undefined, l);
    // Só a contagem, sem "role a grade para ver mais".
    assert.match(STRINGS[l].cartasCatalogo, /^\{n\} \S+$/, l);
  }
});

test('busca por nome sem exigir acento nem caixa', () => {
  assert.equal(normalizarTextoBusca('Determinação da Lílian'),
    'determinacao da lilian');
  assert.equal(normalizarTextoBusca('  POKÉMON  '), 'pokemon');
  const entradas = [{
    id: 'me01-119', nome: 'Determinação da Lílian', possuidas: 1,
    noDeck: 0,
    card: { category: 'Trainer', setId: 'me01', rarity: 'Uncommon' },
  }, {
    id: 'sv06-003', nome: 'Pinsir', possuidas: 1, noDeck: 0,
    card: { category: 'Pokemon', setId: 'sv06', rarity: 'Common',
      types: ['Grass'], stage: 'Basic' },
  }];
  for (const busca of ['determinacao', 'DETERMINAÇÃO', 'lilian',
      'LÍLIAN', '  determinacao da  ']) {
    assert.deepEqual(
      filtrarCartasEditor(entradas, { busca }).map((c) => c.id),
      ['me01-119'], busca);
  }
  // Busca da moeda usa a mesma normalização.
  assert.ok(mainJs.includes(
    'normalizarTextoBusca(m.nome).includes(q)'));
});

test('configurações sem botão salvar: autosave e botões curtos', () => {
  assert.ok(!mainJs.includes('salvar-config'));
  assert.ok(!mainJs.includes("tr('saveSettings')"));
  for (const trecho of [
    "document.getElementById('lingua').addEventListener('change'",
    "campoNomeJogador.addEventListener('input'",
    "campoNomeRival.addEventListener('input'",
    'persistirCarreira()', 'persistirPerfil()',
  ]) assert.ok(mainJs.includes(trecho), trecho);
  const esperado = {
    'pt-BR': ['Exportar carreira', 'Importar carreira'],
    en: ['Export career', 'Import career'],
    es: ['Exportar carrera', 'Importar carrera'],
    fr: ['Exporter la carrière', 'Importer une carrière'],
    de: ['Karriere exportieren', 'Karriere importieren'],
    it: ['Esporta carriera', 'Importa carriera'],
  };
  for (const l of LINGUAS) {
    assert.equal(STRINGS[l].exportarCarreira, esperado[l][0], l);
    assert.equal(STRINGS[l].importarSave, esperado[l][1], l);
    assert.equal(STRINGS[l].saveSettings, undefined, l);
  }
});
