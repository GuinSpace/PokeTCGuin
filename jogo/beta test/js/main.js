import {
  detectPlatform, loadProfile, storeProfile, listCareerFiles,
  storeCareerFile, deleteCareerFile, exportJsonFile, importJsonFile,
  loadCompetitiveLists, storeCompetitiveLists, fetchLimitless,
  shellAntigo, shellTemRotaJanela, loadWindowConfig, storeWindowConfig,
  loadSavedBattle, storeSavedBattle, deleteSavedBattle,
  shellTemRotaAtualizacao, verificarAtualizacao, aplicarAtualizacao,
  aguardarAtualizacaoAoAbrir, estadoAtualizacao, resetarSaveBeta,
} from './platform.js';
import {
  serializarPartida, restaurarPartida, resumoPartida, gerarBatalhaId,
  ehTipoBatalhaRetomavel, batalhaRetomavel, batalhaJaNoHistorico,
  entradaHistoricoDaBatalha,
} from './core/partida-salva.js';
import {
  TAMANHOS_JANELA, normalizarConfigJanela, mostrarConfigJanela,
  MODOS_ATUALIZACAO, normalizarModoAtualizacao,
  mostrarConfigAtualizacao, decisaoAtualizacao,
  formatarVersaoAtualizacao,
  ehJanelaWebView2,
  estadoBoxPwa, ehIosSafari, estaStandalone, estaEmTelaCheia,
  ehAltEnter, ehF11,
} from './core/plataforma-ui.js';
import {
  defaultProfile, normalizarPerfil, validateProfile, createCareerFile,
  SCHEMA_VERSION, normalizarArquivoCarreira, validateCareerFile, careerSummary,
  uniqueCareerFilename, applyBattleReward, syncPlayerName, registrarHistoricoBatalha,
} from './core/save.js';
import { LANGUAGES, pickLocalized } from './core/i18n.js';
import { t, typeLabel, STRINGS } from './core/strings.js';
import { renderCardText } from './core/text.js';
import {
  energyCostHtml, energySymbolHtml, energiasAnexadasHtml,
} from './core/energy.js';
import {
  cardFormats, deckBadge, matchesFormatFilter, tiposPresentes,
  normalizarFiltroFormato,
} from './core/format.js';
import {
  createBattle, expandDeck, setupChooseActive, setupToggleBench,
  startBattle,
  playBasic, attachEnergy, playTrainer, retreat, attack, endTurn, concede,
  evolve, resolvePending, cardDef, isBasicPokemon, isBasicEnergyId, canPayCostInst,
  attackCost, attackSupported, attackPartialInfo, trainerSupported, remainingHp,
  canEvolveOnto, isFirstPlayerFirstTurn, isOwnFirstTurn, BASIC_ENERGY_CATALOG_ID,
  useAbility, abilityUsable, useAbilityFromHand, useStadium, stadiumUsable,
  discardFossil, isFossil, retreatCost, hpMax as hpMaxMotor, habilidadesDef, attackBlockReason,
  effectDef, ataquesDisponiveis, ferramentasDe, limiteBanco, temMarcador,
  custoDescartarMaoTreinador, condicaoUsoTreinadorSatisfeita, preverDanoAtaque,
  treinadorSemAlvoEvolucao, treinadorSemAlvoDescarte, treinadorSemAlvoCura,
  treinadorSemAlvoGeral, temPassiva, unidadesEnergiaAnexadas,
  selecaoValidaGruposIndependentes,
} from './core/battle.js';
import { aiNextAction, aiResolvePending } from './core/ai.js';
import {
  separarMoedasApresentacao, moedaEsperaPopupReveladas,
  popupReveladasEsperaMoeda,
} from './core/apresentacao-moedas.js';
import { contadorPilhaOrigemAnimacao } from './core/animacao-pilhas.js';
import {
  PACK_PRICE, packPrice, isSpecialSet, isPackSet, packArtUrl, temArtePacote, openPack, sellValue, rarityKey, normalizeCollection,
  collectionCount, addToCollection, sellFromCollection, excessCopies,
  limiteCopiasDeck,
  raridadeAusente, cardImageUrl, proximaImagemFallback,
} from './core/packs.js';
import {
  validateDeck, copiesUsedInDecks, mapaCopiasUsadasEmDecks,
  deckTotal, isAceSpec,
  cartasFaltantesDeck, deckJogavelCarreira, cartasDesejadas,
  decksJogaveisCarreira, trocarDeckDasBatalhas,
} from './core/decks.js';
import {
  DIFICULDADES, RECOMPENSAS_DIFICULDADE, tiposOponenteDisponiveis,
  avaliarDeck, gerarDeckEspecialista, recompensaEspecialista,
  recompensaRivalFaixa, promosDoCatalogo,
  sortearPromoRecompensa,
} from './core/especialista.js';
import {
  TIPOS_LIDER, DIFICULDADES_LIDER, RECOMPENSAS_LIDER,
  VITORIAS_PARA_DESBLOQUEAR_LIDER, resumoLider,
  dificuldadeLiderLiberada, registrarVitoriaAleatoriaLider,
  registrarResultadoLider, recompensaLider, gerarDeckLider,
} from './core/lideres.js';
// Ferramentas de teste: só existem neste clone beta (o jogo
// principal não tem este módulo nem a tela). Mexem só no save
// beta, de chaves beta-test — nunca no save oficial.
import {
  darMoedasBeta, darPacotesBeta, darPacotesTodasColecoesBeta,
  adicionarCartasBeta, buscarCartasBeta, desbloquearLideresBeta,
  interpretarIdsBeta, prepararMaoBeta,
  prepararColecaoRecomendadoBeta,
} from './core/beta-test.js';
// Cenários de batalha teste em meio de partida (snapshot
// imutável via continuar batalha, sem recompensa/save): só
// neste clone beta, núcleo em core/beta-cenarios.js.
import {
  cenariosBeta, criarSnapshotCenarioBeta,
  restaurarSnapshotCenarioBeta,
} from './core/beta-cenarios.js';
import {
  listaMoedas, escolherMoeda, adicionarMoedaPersonalizada,
  removerMoedaPersonalizada, normalizarSelecaoMoedas,
  estadoBarraVida, rotacaoCondicao,
} from './core/coin.js';
import {
  filtrarCartasEditor, aplicarMudancaCategoriaFiltro,
  aplicarMudancaTipoFiltro,
  podeAdicionarAoDeck, secaoDaCarta,
  comparadorOrdemPadrao, deckEditorSujo,
  normalizarAutoDeck, alternarEnergiaAuto, mudarQuantidadeDeck,
  limparDeckEditor, deckImportadoEditor, premiosPorTamanhoDeck,
  podeTestarDeck, recortarDeckParaTamanho, totalAutoDeck,
  energiasAutoOrdenadas, ehEnergiaBasicaAuto, capaDoDeck,
  capaPrincipalCopiada, ordenarEntradasDeckPadrao,
  normalizarTextoBusca, limparCacheTextoBusca,
} from './core/deckbuilder.js';
import {
  cartaSemSuporte, contarSemSuporte, efeitoDaCarta, VARIANTES_MESMO_TEXTO,
} from './core/effects.js';
import {
  normalizarRival, registrarPacoteRival, evoluirDeckRival,
  excedentesTrocaveisRival, cartasTrocaveisJogador, aplicarTrocaRival,
  resumoProgressoRival, filtrarCartasExcedentesJogador,
  marcarReavaliacaoPendenteRival, rivalReavaliacaoPendente,
} from './core/rival.js';
import { sortearGlitter, ATRASO_GLITTER } from './core/glitter.js';
import {
  importarDecklistTexto, exportarDecklistTexto,
  avaliarListaCompetitiva, agruparPorArquetipo,
  buscarListasLimitless, mesclarListasCompetitivas,
  deduplicarListasCompetitivas,
  posseListaCompetitiva, cartasPrincipaisArquetipo,
  faltantesListaCompetitiva, cartasListaComArtesPossuidas,
  posseNucleoArquetipo, deckBaseDoNucleo,
  sortearListaCompetitivaLendario,
} from './core/competitivos.js';
import {
  NOMES_IA_PADRAO, listaNomesIA, sortearNomeIA, nomeParaRevanche,
  nomeDoDeckEscolhido,
} from './core/nomes-ia.js';
import {
  precoAvulsa, garantirVitrine, trocarVitrine, comprarAvulsa,
  partidaDisputada, desejadasDaCarreira, alternarDesejadaManual,
  temMaximoUtilizavel, protegerNaoExcedentes,
} from './core/loja.js';
import {
  capturarScrolls, restaurarScrolls, zerarScrolls, devePreservarScroll,
} from './core/scroll.js';
import {
  TIPOS_AUTO_DECK, ehAutoDeck, montarAutoDeck, deckAutoMontado,
  atualizarAutoDeck, duplicarAutoDeck, normalizarTiposAutoDeck,
  deckEditavelAutoMontado, aplicarAutoDeckEditor,
  tiposAutoDeckDisponiveis, formatoAutoDeck,
  montarRecomendado, ehAutoDeckRecomendado,
} from './core/autodeck.js';

const app = document.getElementById('app');
let platform = 'navegador';
let profile = defaultProfile();
let carreiras = []; // [{ arquivo, dados }]
let carreiraAtual = null; // { arquivo, dados }
let catalogs = {};
let colecoes = [];
let decksIniciais = null;
let decksCompetitivos = []; // biblioteca offline (v0.12)
let competitivoAberto = null; // id da lista com deck aberto
let competitivoCopiadoId = null; // v0.16.3: lista já copiada nesta
// visita — o botão Copiar some (feedback dele, sem toast nesse
// botão); sair e voltar p/ a lista faz o botão reaparecer.
let scrollBibliotecaCompetitivos = null; // v0.16.1: volta da lista
let avisoCompetitivo = '';
let atualizandoCompetitivos = false; // botão Atualizar listas (v0.12)
let verificandoAtualizacao = false; // verificação de versão nova
let atualizacaoBootAcompanhada = false; // boot acompanha 1 vez só
let avisoAtualizacao = ''; // resultado da verificação manual
let ordenarCompetitivosPorPosse = false; // v0.12.4: % que já tem
let competitivoPrincipaisAberto = null; // v0.13: arquétipo c/ principais abertas
let filtrosColecao = null; // v0.13: coleção no layout do catálogo
let avisoColecao = ''; // v0.13: resultado de venda na coleção nova
let popupColecaoMudou = false; // v0.13.2: vender/desejar/proteger no pop-up
let efeitos = {};
let marcadores = {}; // Tera/Ancient/Future (v0.9.1, offline)
let telaAtual = 'carreira';
let batalha = null; // { state, tipoBatalha, recompensaAplicada }
// Retomar batalha interrompida (relatório 09): envelope da
// carreira atual já carregado p/ a faixa da tela Batalhar.
// Decisões do Guilherme (2026-12-28): r1 oferta na faixa da
// Batalhar, r2 um slot (envelope) por arquivo de carreira e r5
// batalha salva de versão anterior é descartada ao detectar —
// apaga o envelope daquela carreira, sem faixa nem retomar.
let batalhaSalvaEnvelope = null;
let batalhaSalvaArquivo = null; // arquivo p/ o qual já carregou
let timerSalvarBatalha = null;
let filaSalvarBatalha = Promise.resolve(); // PUT/DELETE em ordem
// Geração da partida: sequência global monotônica, nunca reaproveitada
// (auditoria 2026-12-26). Antes ela nascia de (batalha?.geracao || 0) + 1:
// ao sair, batalha virava null e a partida seguinte nascia com geração 1
// de novo — os loops async da partida antiga passavam no teste
// batalha.geracao === geracao e agiam na partida nova (dois loops de
// espectador no IA vs IA). Agora cada partida recebe um número único,
// maior que todos os anteriores, saia ela como sair.
let geracaoBatalhaSeq = 0;
function proximaGeracaoBatalha() { return ++geracaoBatalhaSeq; }
let registroAberto = false; // registro retrátil no celular (v0.15.0)
let ultimoPacote = null; // { colecao, itens: [{id, variante, nova}] }
let editorDeck = null; // { id, nome, cartas: [{id, quantidade}] }
let autoDeckAberto = null; // v0.16.3: id do auto-deck em leitura
let editorDeckOriginal = null; // foto do deck ao abrir/salvar (v0.7)
let saidaEditorPendente = null; // tela de destino aguardando o modal
let buscaColecao = '';
let buscaEditor = '';
let mostrarNaoPossuidas = false;
let moedaPokemon = []; // [{ id, nome }] ícones Menu Icon do Champions
// Cara da moeda: embutidas + imagens próprias do perfil, sorteio
// só entre as marcadas nos checkboxes (nenhuma = todas), uma vez
// por partida.
function moedasDoJogo() {
  return listaMoedas(moedaPokemon,
    profile.configuracoes.moedasPersonalizadas);
}
function sortearMoedaPartida() {
  return escolherMoeda(moedasDoJogo(),
    profile.configuracoes.moedasSelecionadas);
}
let filtrosEditor = null; // estado dos filtros do construtor de decks
let buscaMoeda = '';
let trocaRivalSelecionada = null; // { id, variante, raridade }
// Checkbox da troca (v0.11.7): só estado da tela, não vai p/ o save.
let trocaRivalSoExcedentes = false;
let avisoRival = '';
// v0.11: seleção da batalha contra IA e histórico aberto.
// v0.11.6: "Outras Batalhas" é seleção como a dificuldade — modo
// null = dificuldade escolhida; 'espelho'/'rival'/'livre'/'iaVsIa'
// desativa a dificuldade e oculta o Tipo do oponente. Nada começa
// até o "Começar batalha". Decks do Livre/IA vs IA escolhidos na
// própria tela Batalhar ficam guardados aqui.
let selecaoIA = {
  dificuldade: 'facil', tipo: 'aleatorio', modo: null,
  deckLivreJogador: null, deckLivreIA: null, listaCompetitiva: null,
  deckIAvsIA1: null, deckIAvsIA2: null,
};
// Beta test: seleção da tela Líderes (tipo + dificuldade da
// sequência); só estado da tela, o progresso mora no save.
let selecaoLider = { tipo: null, dificuldade: 'facil' };
// Painel beta test: valores dos campos guardados fora da tela
// p/ redesenho (após cada ferramenta) não apagar o que foi
// digitado; avisoBeta é o resultado da última ação.
let avisoBeta = '';
const betaForm = {
  moedas: '100000', colecaoPacotes: null, pacotes: '50',
  buscaCarta: '', cartaId: '', cartaQtd: '4',
  liderTipo: 'todos', liderDificuldade: 'lendario', maoIds: '',
  cenarioLiderTipo: 'Fire',
};
// Snapshots dos cenários de batalha teste já gerados nesta
// sessão (congelados, só em memória — nunca gravados; sair ou
// acabar descarta a cópia jogada e o snapshot continua o mesmo
// p/ retestar). Chave: cenário + tipo do líder.
const snapshotsCenariosBeta = new Map();
let historicoDeckAberto = null; // referência à entrada do histórico
// (identidade do objeto, não índice: depois de uma revanche a lista
// invertida ganha uma entrada no topo e o índice antigo passava a
// apontar para outra partida, que abria sozinha — auditoria 2026-12-26)
// Nomes de personagem da IA aleatória (v0.16.0): lista do arquivo
// editável jogo/nomes-ia.txt (lida na abertura e ao entrar na tela
// Batalhar); reserva embutida se o arquivo faltar/estiver vazio.
// ultimoNomeIA evita repetir o nome em partidas seguidas.
let nomesIA = [...NOMES_IA_PADRAO];
let ultimoNomeIA = null;
let ultimaCargaNomesIA = 0;
let avisoHistorico = '';
// Catálogo (v0.11.4): 'geral' = todas as cartas; 'rival' = só as que
// o rival possui, na mesma tela/layout, somente leitura.
let catalogoModo = 'geral';
let filtrosCatalogo = null;
let avisoRivalDeck = '';
// v0.15.7 (celular deitado): painel do deck em gaveta lateral e
// filtros recolhíveis nas telas de grade (construtor, catálogo,
// coleção e venda, coleção do rival). Só estado da tela; no
// desktop os botões nem aparecem e nada muda.
let painelDeckAberto = false;
let filtrosMobileAbertos = false;
let tooltipDeckSalvo = null; // 'topo' | 'rodape' (v0.11.6)
let timerTooltipDeckSalvo = null;
// Feedback enxuto de ação sem retorno visível na tela (v0.16.2):
// copiar deck (rival/histórico) só punha aviso no topo
// da tela — rolado p/ baixo, nada aparecia. Toast fixo abaixo da
// barra do topo, inteiro, some sozinho; um de cada vez.
let timerFeedback = null;
function mostrarFeedback(texto) {
  document.querySelector('.feedback-toast')?.remove();
  clearTimeout(timerFeedback);
  const el = document.createElement('div');
  el.className = 'feedback-toast';
  el.setAttribute('role', 'status');
  el.textContent = texto;
  document.body.appendChild(el);
  timerFeedback = setTimeout(() => el.remove(), 2800);
}
// Scroll nos redesenhos (v0.16.1, core/scroll.js): a causa de a
// tela subir ao topo em qualquer botão era cada tela trocar o
// HTML inteiro do #app — o contêiner que rola (.painel, grade,
// painel do deck, registro...) nascia de novo com scrollTop 0.
// desenharApp é o único caminho de desenho: redesenho da MESMA
// tela captura e restaura a posição de todos os contêineres com
// rolagem própria (e da janela); troca de tela de verdade
// (telaAtual mudou no irPara) abre no topo. Subtela que substitui
// o conteúdo na mesma tela (abrir lista competitiva) força o topo
// com forcarTopoProximoDesenho; voltar dela restaura a posição
// guardada com restaurarScrollProximoDesenho.
let telaDesenhada = null;
let desenhoForcarTopo = false;
let desenhoRestaurarScroll = null;
function forcarTopoProximoDesenho() {
  desenhoForcarTopo = true;
  desenhoRestaurarScroll = null;
}
function restaurarScrollProximoDesenho(mapa) {
  desenhoRestaurarScroll = mapa || null;
  desenhoForcarTopo = false;
}
function desenharApp(html) {
  const mesmaTela = telaDesenhada !== null && telaDesenhada === telaAtual;
  const preservar = devePreservarScroll({
    mesmaTela,
    forcarTopo: desenhoForcarTopo,
    temRestaurar: Boolean(desenhoRestaurarScroll),
  });
  const mapa = desenhoRestaurarScroll
    || (preservar ? capturarScrolls(app) : null);
  const janela = preservar && !desenhoRestaurarScroll
    ? { x: window.scrollX || 0, y: window.scrollY || 0 } : null;
  app.innerHTML = html;
  if (mapa) restaurarScrolls(app, mapa);
  else if (!mesmaTela || desenhoForcarTopo) window.scrollTo?.(0, 0);
  if (janela && (janela.x || janela.y)) window.scrollTo(janela.x, janela.y);
  telaDesenhada = telaAtual;
  desenhoForcarTopo = false;
  desenhoRestaurarScroll = null;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => profile.configuracoes.lingua;
const tr = (key, params) => t(lang(), key, params);
// Importação de arquivo (carreira/deck): save e deck reais têm
// poucos KB; arquivo gigante só pode ser engano e travaria a aba
// no file.text()+JSON.parse. O limite é folgado p/ nunca barrar
// um arquivo legítimo.
const LIMITE_IMPORTACAO_BYTES = 20 * 1024 * 1024;
const arquivoImportacaoGrandeDemais = (file) =>
  !file || file.size > LIMITE_IMPORTACAO_BYTES;
const colecaoPacotes = () => (colecoes[0] ? colecoes[0].id : 'me06');
// Coleções com pacote ganhável/comprável (30th-c saiu na v0.7; as
// cartas dela continuam no catálogo para não quebrar saves/decks).
const colecoesComPacote = () => colecoes.filter((c) => isPackSet(c.id));
const colecoesPadrao = () => (colecoesComPacote().length
  ? colecoesComPacote().map((c) => c.id) : ['me06']);
function nomeColecao(id) {
  const c = colecoes.find((x) => x.id === id);
  return c ? (c.nome[lang()] || c.nome.en || id) : id;
}
// Deck ativo ("Usar nas batalhas"). v0.11.3: sem fallback p/ o
// primeiro deck — deck inválido de regra nunca vira ativo por
// acidente; sem deck ativo, as batalhas da Carreira ficam travadas
// até ele escolher um válido na lista de decks.
const deckSelecionado = () => {
  const dados = carreiraAtual?.dados;
  if (!dados) return null;
  return dados.decksCarreira.find((d) => d.id === dados.deckSelecionado)
    || null;
};
const deckRegrasValido = (deck) => Boolean(deck) &&
  validateDeck(deck.cartas, { cardsById: catalogs.en }).valido;
const primeiroDeckJogavel = (dados) => dados.decksCarreira.find((d) =>
  deckJogavelCarreira(d.cartas,
    { cardsById: catalogs.en, colecao: dados.colecao }).jogavel) || null;
// Save antigo com deck ativo inválido de regra (v0.11.3): troca pelo
// primeiro deck jogável (ou nenhum) em vez de travar o jogo. O deck
// inválido continua salvo na lista, marcado, p/ ele corrigir.
async function garantirDeckAtivoValido() {
  const dados = carreiraAtual?.dados;
  if (!dados || !Object.keys(catalogs.en || {}).length) return;
  const ativo = deckSelecionado();
  if (ativo && deckRegrasValido(ativo)) return;
  if (!ativo && !dados.deckSelecionado) return;
  dados.deckSelecionado = primeiroDeckJogavel(dados)?.id || null;
  await persistirCarreira();
}

// Rival com três decks (v0.14.0): Favorito/Modular/Competitivo
// contra o deck ativo. Desenho de performance do Guinsilva
// (v0.14.1): ação dele que exige reavaliação (comprar/abrir pacote,
// comprar avulsa, trocar deck ativo, editar o deck ativo, trocar
// carta com o rival, baixar listas novas) só MARCA a pendência no
// save e responde na hora — nenhuma reavaliação na ação. Ela só
// acontece em dois momentos: ao entrar na aba do Rival (com
// indicador de carregamento na parte do deck atual) e ao apertar
// Começar batalha contra o rival (antes de montar a partida).
// Sem pendência, nenhum dos dois recalcula à toa. Sem aviso de
// troca: só a aba do Rival mostra o deck em uso.
function contextoRival(gatilho) {
  return {
    deckJogador: deckSelecionado()?.cartas || [],
    listasCompetitivas: decksCompetitivos,
    gatilho,
  };
}
let reavaliacaoRivalAgendada = false;
let rivalPendenteSemResolver = false;
function marcarRivalPendente(gatilho) {
  const dados = carreiraAtual?.dados;
  if (!dados?.carreira?.rival) return false;
  dados.carreira.rival = {
    ...marcarReavaliacaoPendenteRival(dados.carreira.rival, gatilho),
    nome: profile.configuracoes.nomeRival,
  };
  rivalPendenteSemResolver = false;
  return true;
}
// Reavalia de verdade, só se estiver pendente (aba do Rival e
// Começar batalha contra ele). Devolve se reavaliou.
function reavaliarRivalSePendente(gatilho) {
  const dados = carreiraAtual?.dados;
  if (!dados?.carreira?.rival
    || !rivalReavaliacaoPendente(dados.carreira.rival)) return false;
  const evoluido = evoluirDeckRival(dados.carreira.rival, {
    cardsById: catalogs.en, efeitos, contexto: contextoRival(gatilho),
  });
  dados.carreira.rival = { ...evoluido.rival,
    nome: profile.configuracoes.nomeRival };
  return true;
}

// v0.11: deck jogável na Carreira (regras + ter as cartas) e formato
// dele para o oponente acompanhar (Padrão/Expandido).
function deckAtualJogavel() {
  const dados = carreiraAtual?.dados;
  const deck = deckSelecionado();
  if (!dados || !deck) return null;
  const v = deckJogavelCarreira(deck.cartas,
    { cardsById: catalogs.en, colecao: dados.colecao });
  return { deck, ...v };
}
function formatoDoDeck(cartas) {
  const selo = validateDeck(cartas, { cardsById: catalogs.en }).selo;
  return selo === 'expandido' ? 'expandido' : 'padrao';
}
const rotuloDificuldade = (d) => tr(`dificuldade_${d}`);
const rotuloTipo = (tipo) => tr(`tipo_${tipo}`);
// Recompensa exibida da faixa. rival=true (v0.11.7): moedas já com
// os 25% a mais do Rival (vitória e derrota), pacotes/chance da
// faixa — o mesmo valor que finalizarBatalhaSeFim credita.

// Biblioteca competitiva (v0.12): listas reais empacotadas em
// data/decks-competitivos.json; só jogável se 60 válidas, IDs no
// catálogo e nenhuma carta sem suporte (senão, aguardando).
const listaCompetitivaJogavel = (lista) => avaliarListaCompetitiva(
  lista, { cardsById: catalogs.en, semSuporte }).jogavel;
const listasCompetitivasJogaveis = () =>
  decksCompetitivos.filter(listaCompetitivaJogavel);
const rotuloListaCompetitiva = (lista) =>
  `${lista.arquetipo} — ${lista.jogador} (${tr('colocacao', { n: lista.colocacao })})`;
// "Melhor colocação recente" do arquétipo (v0.12, decisão simples e
// documentada): a melhor colocação entre TODAS as listas do
// arquétipo na biblioteca — a biblioteca só guarda listas recentes,
// então não há janela de data separada p/ ele decorar.
function melhorColocacaoArquetipo(listas) {
  const colocacoes = (listas || [])
    .map((l) => Number(l.colocacao)).filter((n) => n > 0);
  return colocacoes.length ? Math.min(...colocacoes) : null;
}
// Dentro do arquétipo: melhor colocação primeiro; empate, mais
// recente primeiro.
function ordenarListasCompetitivas(listas) {
  return [...(listas || [])].sort((a, b) =>
    (Number(a.colocacao) || 9999) - (Number(b.colocacao) || 9999) ||
    String(b.data || '').localeCompare(String(a.data || '')));
}
// Arquétipos: melhor colocação primeiro; empate (ou sem colocação),
// nome. Lista aguardando continua no grupo — nunca some em silêncio.
function ordenarGruposCompetitivos(grupos, possePorId = null,
  ordenarPorPosse = false) {
  const ordenados = [...(grupos || [])]
    .map((g) => {
      const listas = ordenarListasCompetitivas(g.listas);
      const posses = possePorId
        ? listas.map((l) => possePorId.get(l.id)?.percentual ?? 0)
        : [];
      return { ...g, listas,
        melhor: melhorColocacaoArquetipo(g.listas),
        melhorPosse: posses.length ? Math.max(...posses) : null };
    });
  if (ordenarPorPosse && possePorId) {
    // v0.12.4: arquétipo/lista mais perto de ficar pronta primeiro.
    for (const g of ordenados) {
      g.listas = [...g.listas].sort((a, b) =>
        (possePorId.get(b.id)?.percentual ?? 0) -
        (possePorId.get(a.id)?.percentual ?? 0) ||
        (Number(a.colocacao) || 9999) - (Number(b.colocacao) || 9999));
    }
    return ordenados.sort((a, b) =>
      (b.melhorPosse ?? 0) - (a.melhorPosse ?? 0) ||
      (a.melhor ?? 9999) - (b.melhor ?? 9999) ||
      String(a.nome).localeCompare(String(b.nome)));
  }
  return ordenados.sort((a, b) => (a.melhor ?? 9999) - (b.melhor ?? 9999) ||
    String(a.nome).localeCompare(String(b.nome)));
}
// Faltantes da lista aberta comparando com a coleção da carreira
// (v0.12; c15: outra arte da mesma carta abate): id ->
// { id, noDeck, possuidas, faltam }. Energia Básica nunca falta.
// Sem carreira, mapa vazio: ver a biblioteca não exige carreira.
function faltantesPorIdCompetitivo(cartas, colecao) {
  if (!colecao) return new Map();
  return new Map(faltantesListaCompetitiva(cartas,
    { cardsById: catalogs.en, colecao }).map((f) => [f.id, f]));
}
// Texto do resultado do Atualizar listas (v0.12): 0 novas também é
// resultado, com torneios consultados e arquétipos que entraram.
function resultadoAtualizacaoCompetitiva({ adicionadas, torneios, salvou = true }) {
  const novas = adicionadas || [];
  const partes = [novas.length
    ? tr('atualizacaoResultado', { n: novas.length })
    : tr('atualizacaoNenhuma'),
  tr('atualizacaoTorneios', { n: (torneios || []).length })];
  if (novas.length) {
    partes.push(tr('atualizacaoArquétipos', {
      lista: [...new Set(novas.map((l) => l.arquetipo))].join(', '),
    }));
  }
  if (!salvou) partes.push(tr('atualizacaoNaoSalvou'));
  return partes.join(' ');
}
// Importar decklist por texto (v0.12): linha não resolvida NUNCA é
// descartada em silêncio — com qualquer uma, ou sem formar deck
// válido de regra (60/Básico/cópias), nada é salvo e o motivo volta
// p/ a tela. Válido de regra salva sempre, mesmo faltando cartas na
// coleção (incompleto de posse, desejadas — como copiar do
// histórico); quem salva é a tela, aqui só a decisão.
function avaliarImportacaoDecklist(resultado) {
  const cartas = resultado?.cartas || [];
  const naoResolvidas = resultado?.naoResolvidas || [];
  const valido = validateDeck(cartas, { cardsById: catalogs.en }).valido;
  return { cartas, naoResolvidas, valido,
    ok: valido && !naoResolvidas.length };
}

// Atualizar listas online (v0.12): busca no Limitless (pelo shell
// local no executável, p/ CORS não impedir), mescla sem duplicar e
// salva as baixadas no save/. Falha de rede não quebra a
// biblioteca atual. O botão/tela aguardam o desenho aprovado.
async function atualizarListasCompetitivas() {
  await garantirCatalogos();
  const catalogos = {};
  for (const { code } of LANGUAGES) {
    catalogos[code] = catalogs[code] ||
      await fetch(`data/cartas.${code}.json`)
        .then((r) => r.json()).catch(() => null);
    if (catalogos[code]) catalogs[code] = catalogos[code];
  }
  const { listas: encontradas, torneios } = await buscarListasLimitless(
    (caminho) => fetchLimitless(platform, caminho), catalogos);
  const { listas, adicionadas, atualizadas } =
    mesclarListasCompetitivas(decksCompetitivos, encontradas);
  decksCompetitivos = listas;
  const baixadasAntes = await loadCompetitiveLists(platform)
    .catch(() => null);
  // c16: repetida mais recente (mesmo jogador, mesmas 60 cartas,
  // outro torneio) não é lista nova, mas a ocorrência nova
  // substitui a guardada — grava a sobrevivente junto das novas,
  // senão na próxima abertura volta a ocorrência antiga.
  const todasBaixadas = mesclarListasCompetitivas(
    baixadasAntes?.listas || [],
    [...adicionadas, ...atualizadas]).listas;
  let salvou = true;
  try {
    await storeCompetitiveLists(platform, {
      atualizadoEm: new Date().toISOString(), listas: todasBaixadas,
    });
  } catch {
    // Baixou mas não gravou (ex.: shell antigo sem a rota, 404 no
    // PUT — v0.12.4): as listas valem nesta sessão, e a tela avisa
    // que não ficaram guardadas em vez de fingir sucesso total.
    salvou = false;
  }
  // v0.14.1: lista baixada marca a reavaliação como pendente; ela
  // entra nos moldes do Competitivo na aba do Rival/batalha.
  if (adicionadas.length && marcarRivalPendente('listas-baixadas')) {
    await persistirCarreira();
  }
  return { adicionadas, torneios, salvou };
}

// Menu de topo: Batalhar, Decks, Loja (x), Decks Competitivos,
// Histórico, Rival e Coleção e venda por último (pedido dele em
// 2026-12-26). O Catálogo saiu do menu e ficou inacessível pelos
// menus do jogo, sem deletar a página: telaCatalogo continua no
// código (a coleção do rival usa a mesma tela em modo 'rival').
// Batalha Espelho, Batalhar contra o Rival, Modo
// Livre e IA vs IA saíram do topo e vivem na seção "Outras
// Batalhas" da tela Batalhar. Sem carreira carregada, os itens da
// Carreira ficam desabilitados (pacotes sem contador).
// v0.12: Decks Competitivos em menu próprio, logo depois do
// Histórico (perto de Batalhar) p/ ele estudar a tela — NÃO unido
// com Batalhar (o modo competitivo dormente lá continua sem botão).
// Ver a biblioteca não exige carreira; Enfrentar/
// Copiar/Importar exigem e ficam desabilitados com motivo na tela.
// v0.16.0: "Carreira" saiu do menu — clicar no logo abre a
// Carreira/home (botão acessível no renderChrome).
const ITENS_MENU = [
  { tela: 'batalhaIA', chave: 'batalhar', icone: 'raio', carreira: true },
  { tela: 'lideres', chave: 'lideresGinasio', icone: 'escudo', carreira: true },
  { tela: 'decks', chave: 'verDecks', icone: 'camadas', carreira: true },
  { tela: 'pacotes', chave: 'abrirPacotes', icone: 'loja', carreira: true },
  { tela: 'competitivos', chave: 'decksCompetitivos', icone: 'trofeu' },
  { tela: 'historico', chave: 'historicoBatalhas', icone: 'historico', carreira: true },
  { tela: 'rival', chave: 'verRival', icone: 'rival', carreira: true },
  { tela: 'colecao', chave: 'verColecao', icone: 'caixa', carreira: true },
  // Só neste clone beta: painel de ferramentas de teste. Sem
  // carreira continua acessível (o reset precisa funcionar
  // mesmo sem carreira carregada); as outras ferramentas
  // avisam que precisam de uma carreira beta aberta.
  { tela: 'betaTest', rotulo: 'Beta test', icone: 'cubos' },
];
// Total de pacotes não abertos guardados na carreira (v0.11.5):
// é o (x) do item "Loja (x)" do topo.
const totalPacotesGuardados = () => (carreiraAtual?.dados.carreira.pacotes || [])
  .reduce((soma, p) => soma + Math.max(0, p.quantidade || 0), 0);
// Menu deslizando na horizontal, dos dois jeitos (pedidos dele):
// 1) segurar e deslizar continua como na v0.15.0 — no celular o
//    toque desliza pela rolagem nativa do nav (overflow-x:auto),
//    e com o mouse segurar o clique e arrastar também move;
// 2) a rodinha do mouse sobre a área do menu rola de lado, sem
//    precisar segurar o clique (2026-12-23).
// As duas coisas juntas, sem uma quebrar a outra e sem clique
// acidental: arrastar p/ deslizar não dispara clique no item ao
// soltar (o clique logo após um arrasto de verdade é barrado na
// captura; clique curto, sem arrastar, e clique de teclado
// passam normais). Só isso muda em relação à barra da v0.15.0
// (restaurada na v0.15.5: uma linha, tamanhos/ícones/moedas/
// engrenagem/logo como eram — ele nunca pediu compactar nem
// tirar a rolagem). Os listeners ficam só no #menu: fora dele a
// rolagem da página e das telas continua normal.
function ligarDeslizamentoMenu() {
  const menu = document.getElementById('menu');
  if (!menu || menu.dataset.deslizamentoLigado) return;
  menu.dataset.deslizamentoLigado = '1';

  // Rodinha: passive:false porque, quando ela de fato move o
  // menu, o preventDefault impede a rolagem vertical junto; sem
  // excesso p/ rolar (menu inteiro visível), encostado na ponta
  // ou com Ctrl (pinça/zoom do trackpad), não captura nada e o
  // comportamento padrão segue. Trackpad: se o gesto é mais
  // horizontal que vertical, usa o deltaX dele.
  menu.addEventListener('wheel', (evento) => {
    if (evento.ctrlKey) return;
    const maximo = menu.scrollWidth - menu.clientWidth;
    if (maximo <= 0) return; // menu inteiro visível: nada a rolar
    const delta = Math.abs(evento.deltaX) > Math.abs(evento.deltaY)
      ? evento.deltaX : evento.deltaY;
    if (!delta) return;
    // deltaMode: 0 = pixels, 1 = linhas (Firefox), 2 = páginas.
    const passo = evento.deltaMode === 1 ? delta * 16
      : evento.deltaMode === 2 ? delta * menu.clientWidth : delta;
    const antes = menu.scrollLeft;
    menu.scrollLeft = Math.max(0, Math.min(maximo, antes + passo));
    if (menu.scrollLeft !== antes) evento.preventDefault();
  }, { passive: false });

  // Segurar e deslizar: com o mouse/caneta, arrastar move o menu
  // (a rolagem nativa do nav só desliza no toque); com o dedo,
  // quem desliza é a rolagem nativa, sem mexer no scrollLeft por
  // cima (não rola em dobro). Só vira arrasto depois de passar do
  // limiar — abaixo dele é clique normal no item.
  let arrasto = null; // { id, tipo, x0, scroll0, deslizou }
  let barrarCliqueAte = 0;
  menu.addEventListener('pointerdown', (evento) => {
    if (arrasto || evento.button !== 0) return;
    arrasto = { id: evento.pointerId, tipo: evento.pointerType,
      x0: evento.clientX, scroll0: menu.scrollLeft,
      deslizou: false };
  });
  menu.addEventListener('pointermove', (evento) => {
    if (!arrasto || evento.pointerId !== arrasto.id) return;
    const dx = evento.clientX - arrasto.x0;
    if (!arrasto.deslizou && Math.abs(dx) <= 6) return;
    if (!arrasto.deslizou) {
      arrasto.deslizou = true;
      // Captura só depois do limiar: clique curto continua
      // chegando no botão; arrastando, o soltar é ouvido aqui
      // mesmo fora do menu.
      if (arrasto.tipo !== 'touch') {
        try { menu.setPointerCapture(arrasto.id); } catch { /* ok */ }
      }
    }
    if (arrasto.tipo !== 'touch') {
      menu.scrollLeft = arrasto.scroll0 - dx;
      evento.preventDefault(); // sem selecionar texto arrastando
    }
  });
  const fimArrasto = (evento) => {
    if (!arrasto || evento.pointerId !== arrasto.id) return;
    // Deslizou de verdade (mouse ou dedo — no dedo o navegador
    // pode cancelar o ponteiro ao assumir a rolagem nativa):
    // barra o clique que vem logo ao soltar, e só ele.
    if (arrasto.deslizou) barrarCliqueAte = Date.now() + 350;
    arrasto = null;
  };
  menu.addEventListener('pointerup', fimArrasto);
  menu.addEventListener('pointercancel', fimArrasto);
  // Soltar fora do menu antes do limiar não deixa arrasto preso.
  window.addEventListener('pointerup', fimArrasto);
  window.addEventListener('pointercancel', fimArrasto);
  menu.addEventListener('click', (evento) => {
    if (evento.detail === 0) return; // teclado: nunca barrar
    if (Date.now() <= barrarCliqueAte) {
      barrarCliqueAte = 0;
      evento.preventDefault();
      evento.stopPropagation();
    }
  }, true); // captura: barra antes de chegar no botão do item
}
function renderChrome() {
  document.documentElement.lang = lang();
  document.title = tr('appTitle');
  // Logo aprovado (opção 1 redonda, SVG horizontal) na barra do
  // jogo (v0.15.0); a versão fica pequena embaixo da parte
  // escrita do logo (v0.15.6, simulação dele), sem ocupar largura
  // do menu nem aumentar a altura da barra.
  const titulo = document.getElementById('titulo-jogo');
  if (titulo) {
    titulo.innerHTML = `<button type="button" class="logo-botao"
        id="logo-carreira" aria-label="${esc(tr('navCareer'))}"
        title="${esc(tr('navCareer'))}"${telaAtual === 'carreira'
          ? ' aria-current="page"' : ''}>
        <img class="logo-img" src="../img/logo-poketcguin.svg"
          alt="${esc(tr('appTitle'))}"><span class="versao">${esc(tr('version'))}</span>
      </button>`;
    // Logo = Carreira/home (v0.16.0): botão de verdade (teclado e
    // toque), fora do #menu — deslizamento/rodinha intactos.
    // irPara mantém o aviso de sair do construtor sem salvar.
    document.getElementById('logo-carreira').onclick =
      () => irPara('carreira');
  }
  // Moedas na barra do topo em tempo real, na pílula da rodada 1
  // dos mockups: moeda dourada + valor. Sem carreira, a pílula
  // some — nenhum valor errado.
  const moedasTopo = document.getElementById('moedas-topo');
  if (moedasTopo) {
    moedasTopo.innerHTML = carreiraAtual
      ? `<span class="moeda-pilula" aria-hidden="true">C</span><strong>${
          carreiraAtual.dados.carreira.moedas.toLocaleString(lang())}</strong>`
      : '';
    moedasTopo.title = carreiraAtual ? tr('coins') : '';
    moedasTopo.setAttribute('aria-label', carreiraAtual
      ? `${tr('coins')}: ${carreiraAtual.dados.carreira.moedas}` : '');
  }
  // Engrenagem de Configurações de verdade (Font Awesome), fora
  // das abas, como nos mockups.
  const engrenagem = document.getElementById('botao-configuracoes');
  if (engrenagem) {
    engrenagem.innerHTML = iconeHtml('engrenagem');
    engrenagem.title = tr('navSettings');
    engrenagem.setAttribute('aria-label', tr('navSettings'));
    engrenagem.classList.toggle('ativo', telaAtual === 'configuracoes');
    engrenagem.onclick = () => irPara('configuracoes');
  }
  // Textos da tela "Vire seu celular" na língua do jogo.
  const vireTitulo = document.getElementById('vire-celular-titulo');
  if (vireTitulo) vireTitulo.textContent = tr('vireCelular');
  const vireBotao = document.getElementById('vire-celular-botao');
  if (vireBotao) vireBotao.textContent = tr('telaCheia');
  const vireIcone = document.querySelector('.vire-celular-icone');
  if (vireIcone && !vireIcone.innerHTML) {
    vireIcone.innerHTML = iconeHtml('girar');
  }
  // Shell antigo em execução (v0.12.4): aviso claro em toda tela
  // (some na batalha junto do header/nav pelo CSS).
  const avisoShell = document.getElementById('aviso-shell');
  if (avisoShell) {
    const mostrar = platform === 'desktop' && shellAntigo();
    avisoShell.textContent = mostrar ? tr('shellAntigoAviso') : '';
    avisoShell.classList.toggle('oculto', !mostrar);
  }
  const telaAtiva = telaAtual === 'editorDeck' ? 'decks'
    : (telaAtual === 'livre' || telaAtual === 'iaVsIa') ? 'batalhaIA'
    : (telaAtual === 'catalogo' && catalogoModo === 'rival') ? 'rival'
    : telaAtual;
  const menu = document.getElementById('menu');
  menu.innerHTML = ITENS_MENU.map((item) => {
    const desabilitado = item.carreira && !carreiraAtual;
    const rotulo = item.rotulo || (item.tela === 'pacotes' && carreiraAtual
      ? tr('abrirPacotesX', { n: totalPacotesGuardados() })
      : tr(item.chave));
    return `<button data-tela="${item.tela}"
      class="${item.tela === telaAtiva ? 'ativo' : ''}"
      ${desabilitado ? 'disabled' : ''}>${iconeHtml(item.icone)}<span>${esc(rotulo)}</span></button>`;
  }).join('');
  menu.querySelectorAll('button[data-tela]').forEach((b) =>
    b.addEventListener('click', () => {
      // Competitivos pelo topo abre na biblioteca, não numa lista
      // que ficou aberta de antes (v0.12).
      if (b.dataset.tela === 'competitivos') {
        competitivoAberto = null;
        competitivoCopiadoId = null;
      }
      // v0.16.1: competitivos pelo topo é abertura nova — topo da
      // tela mesmo já estando nela (lista aberta não herda a
      // posição de rolagem do conteúdo anterior).
      if (b.dataset.tela === 'competitivos') {
        forcarTopoProximoDesenho();
      }
      irPara(b.dataset.tela);
    }));
  // Deslizar segurando e rodinha sobre o menu (liga uma vez só;
  // o #menu persiste entre desenhos, só os botões são refeitos).
  ligarDeslizamentoMenu();
}

// Sem texto no canto superior direito (v0.11.2): salvar não mostra
// aviso nenhum ali; o resultado já aparece na própria tela.
async function persistirPerfil() {
  // Nome do jogador = nome da carreira, campo único nela.
  syncPlayerName(profile, carreiraAtual?.dados || null);
  profile.configuracoes.nomeRival = profile.configuracoes.nomeRival || tr('defaultRivalName');
  await storeProfile(platform, profile);
}

async function persistirCarreira() {
  if (!carreiraAtual) return;
  if (carreiraAtual.dados.carreira.rival) {
    carreiraAtual.dados.carreira.rival.nome = profile.configuracoes.nomeRival;
  }
  syncPlayerName(profile, carreiraAtual.dados);
  await storeCareerFile(platform, carreiraAtual.arquivo, carreiraAtual.dados);
  const entrada = carreiras.find((c) => c.arquivo === carreiraAtual.arquivo);
  if (entrada) entrada.dados = carreiraAtual.dados;
  else carreiras.push(carreiraAtual);
  // Topo em tempo real (v0.11.5): moedas e "Loja (x)"
  // acompanham recompensa, venda e compra/abertura de pacote.
  renderChrome();
}
// Grava a carreira capturada no início de uma operação async (ex.:
// finalização da batalha), mesmo que carreiraAtual já seja outra
// quando o await termina: a recompensa/vitrine daquela partida vai
// para o arquivo da carreira dela, nunca para o da carreira nova.
async function persistirCarreiraAlvo(carreira) {
  if (!carreira) return;
  if (carreiraAtual === carreira) return persistirCarreira();
  await storeCareerFile(platform, carreira.arquivo, carreira.dados);
  const entrada = carreiras.find((c) => c.arquivo === carreira.arquivo);
  if (entrada) entrada.dados = carreira.dados;
}

// Catálogo em voo por língua: o arranque dispara pt-BR/en antes
// de saber a língua do perfil e garantirCatalogos() pede os
// mesmos de novo — sem isto, duas buscas do mesmo arquivo de
// ~2,2 MB em paralelo. Quem chega com a busca andando espera a
// mesma promessa; terminou (bem ou mal), sai do mapa e a
// próxima chamada decide pelo cache ou busca de novo.
const catalogosEmVoo = {};
async function carregarCatalogo(code) {
  if (catalogs[code]) return catalogs[code];
  if (catalogosEmVoo[code]) return catalogosEmVoo[code];
  const promessa = (async () => {
    // Falha de rede/arquivo não pode travar em "Carregando…" nem
    // cachear catálogo vazio p/ a sessão inteira: erro diagnosticável
    // (console + aviso com o arquivo e a causa), devolve vazio só
    // nesta chamada e a próxima tentativa busca de novo. Quem chama
    // já tolera catálogo vazio (garantirDeckAtivoValido etc.).
    try {
      const r = await fetch(`data/cartas.${code}.json`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const dados = await r.json();
      if (!dados || typeof dados !== 'object' || Array.isArray(dados) ||
          !Object.keys(dados).length) {
        throw new Error('catálogo vazio ou inválido');
      }
      catalogs[code] = dados;
      // Catálogo novo: índice de nomes normalizados da busca
      // recomeça (deckbuilder.js); sem isso ele só cresceria.
      limparCacheTextoBusca();
    } catch (e) {
      console.error(`Falha ao carregar data/cartas.${code}.json`, e);
      mostrarFeedback(`data/cartas.${code}.json — ${e?.message || e}`);
      return {};
    }
    return catalogs[code];
  })();
  catalogosEmVoo[code] = promessa;
  try {
    return await promessa;
  } finally {
    delete catalogosEmVoo[code];
  }
}
async function garantirCatalogos() {
  // Língua atual + pt-BR + en em paralelo (antes: um await por
  // catálogo, cada um pagando a ida inteira em série no boot e
  // na troca de língua). Set tira a repetida quando a língua já
  // é pt-BR ou en; carregarCatalogo deduplica o que já está
  // em voo pelo arranque.
  const codigos = [...new Set([lang(), 'pt-BR', 'en'])];
  await Promise.all(codigos.map((code) => carregarCatalogo(code)));
}
function cartaLocalizada(id) {
  return pickLocalized(catalogs, BASIC_ENERGY_CATALOG_ID[id] || id, lang());
}
// Nome do jogador = nome da carreira atual (v0.11.5, campo único;
// fonte em syncPlayerName/save.js). Sem carreira, só o padrão da
// língua na tela — nada gravado no save.
const nomeJogador = () => carreiraAtual?.dados.nome ||
  tr('defaultPlayerName');
// Nomes da IA aleatória (v0.16.0): lê jogo/nomes-ia.txt (um nome
// por linha, # = comentário) sem cache, p/ edição valer sem
// reinstalar nada; arquivo ausente/vazio/ilegível = reserva
// embutida, nunca "IA <tipo>" (o nome não pode entregar o tipo
// sorteado). Relê no máximo a cada 30 s ao entrar em Batalhar.
async function carregarNomesIA(forcar = false) {
  if (!forcar && Date.now() - ultimaCargaNomesIA < 30000) return;
  ultimaCargaNomesIA = Date.now();
  try {
    const r = await fetch('nomes-ia.txt', { cache: 'no-store' });
    nomesIA = listaNomesIA(r.ok ? await r.text() : null);
  } catch { nomesIA = listaNomesIA(null); }
}
// Nomes a evitar no sorteio: o da partida anterior (sessão, save
// ou última aleatória do histórico), o dele e o do rival.
function evitarNomesIA() {
  const dados = carreiraAtual?.dados;
  const ultimaAleatoria = [...(dados?.historicoBatalhas || [])]
    .reverse().find((h) => h?.tipo === 'aleatoria');
  return [ultimoNomeIA, dados?.carreira?.ultimoNomeIA,
    ultimaAleatoria?.nomeOponente, nomeJogador(),
    profile.configuracoes.nomeRival];
}
function sortearNomeOponenteIA() {
  const nome = sortearNomeIA(nomesIA, { evitar: evitarNomesIA() });
  ultimoNomeIA = nome;
  return nome;
}
function nomeCarta(id) {
  return cartaLocalizada(id)?.card.name || id;
}
function imagemCarta(card, tamanho = 'low') {
  // Inclui o fallback de imagem da Coleção Clássica (30th-c), que a
  // TCGdex traz sem foto em todas as línguas (v0.11.7, packs.js), e
  // o de língua (v0.16.2): scan localizado ausente nos dados cai
  // p/ outra língua da mesma carta (inglês primeiro).
  return cardImageUrl(card, tamanho, catalogs);
}
// Scan que falha ao carregar (404/rede — o caso Mew RGB): tenta o
// inglês da mesma carta e depois o verso local, em qualquer tela
// (batalha, grades, leitura, pacote). Só imagem externa de carta;
// arte local (pacote, moeda, logo) não vira verso de carta.
document.addEventListener('error', (e) => {
  const el = e.target;
  if (!el || el.tagName !== 'IMG') return;
  const src = el.getAttribute('src') || '';
  if (!/^https?:\/\//.test(src)) return;
  const proxima = proximaImagemFallback(src);
  if (proxima && proxima !== src) el.src = proxima;
}, true);
// Raridade p/ exibir (v0.11.7): a clássica vem "None" da TCGdex e
// nunca aparece crua — vira "Clássica" na língua do jogo. Vale p/
// pacote aberto, coleção, catálogo, construtor e leitura da carta.
function textoRaridade(card) {
  if (!card?.rarity) return '';
  return raridadeAusente(card) ? tr('raridadeClassica') : card.rarity;
}
// Opções do filtro de raridade: valor cru (o filtro compara com a
// raridade do catálogo), rótulo legível ("Clássica", nunca "None").
// Opções dos selects da barra de filtros na língua do usuário:
// o valor interno continua cru do catálogo inglês (o filtro
// compara com ele), só o rótulo exibido é localizado.
function opcoesFiltroHtml(valores, atual, rotulo) {
  // Ordem alfabética pelo rótulo na língua selecionada; a opção
  // Todos/Todas fica fora daqui, sempre primeira no HTML.
  return [...valores]
    .sort((a, b) => rotulo(a).localeCompare(rotulo(b), lang()))
    .map((valor) =>
      `<option value="${esc(valor)}" ${valor === atual ? 'selected' : ''}>${
        esc(rotulo(valor))}</option>`).join('');
}
const rotuloCategoriaFiltro = (valor) => {
  const chave = `categoriaFiltro_${valor}`;
  const rotulo = tr(chave);
  return rotulo === chave ? valor : rotulo;
};
const CHAVES_RARIDADE_FILTRO = {
  Common: 'raridadeFiltroCommon', Uncommon: 'raridadeFiltroUncommon',
  Rare: 'raridadeFiltroRare', 'Double rare': 'raridadeFiltroDoubleRare',
  'Ultra Rare': 'raridadeFiltroUltraRare',
  'Illustration rare': 'raridadeFiltroIllustrationRare',
  'Special illustration rare': 'raridadeFiltroSpecialIllustrationRare',
  'Hyper rare': 'raridadeFiltroHyperRare',
  'ACE SPEC Rare': 'raridadeFiltroAceSpecRare',
  'Mega Hyper Rare': 'raridadeFiltroMegaHyperRare',
  'Black White Rare': 'raridadeFiltroBlackWhiteRare',
  Promo: 'raridadeFiltroPromo',
};
const rotuloRaridadeFiltro = (valor) => raridadeAusente({ rarity: valor })
  ? tr('raridadeClassica')
  : (CHAVES_RARIDADE_FILTRO[valor]
    ? tr(CHAVES_RARIDADE_FILTRO[valor]) : valor);
function opcoesRaridadeHtml(valores, atual) {
  return opcoesFiltroHtml(valores, atual, rotuloRaridadeFiltro);
}
const versoCartaHtml = (classe = '') =>
  `<img class="verso-carta ${classe}" src="../img/verso-carta.jpg" alt="">`;

// Brilho foil animado (v0.4.2, referência aprovada): glitter esparso
// como animação principal + feixe diagonal lento ocasional
// atravessando a carta. Foil/Holo: feixe arco-íris, glitter colorido
// e frequência 10% maior (ciclo mais curto, mesmo tamanho de
// partícula). Reverse Foil: feixe branco de luz indireta e glitter
// branco de cor única. Nos DOIS tipos o glitter e o feixe cobrem a
// carta INTEIRA, sem máscara de janela de arte (v0.4.3 — em full art
// o brilho é na carta toda). Só transform/opacity; fora da tela,
// pausa. v0.11.1: posição e cor são RE-SORTEADAS a cada aparição
// (animationiteration, com a partícula invisível no início do
// ciclo) — antes o sorteio era só na criação do HTML e o CSS repetia
// os mesmos pontos/cores para sempre.
function brilhoHtml(variante) {
  if (variante !== 'foil' && variante !== 'reverse') return '';
  const particulas = Array.from({ length: 3 }, (_, k) => {
    const { esquerda, topo, cor } = sortearGlitter(variante);
    return `<span class="glitter" data-variante="${variante}" data-cor="${cor}" ` +
      `style="left:${esquerda.toFixed(1)}%;top:${topo.toFixed(1)}%;` +
      `background:${cor};animation-delay:${(k * ATRASO_GLITTER[variante]).toFixed(2)}s"></span>`;
  }).join('');
  return `<span class="brilho brilho-${variante}" aria-hidden="true">` +
    `<span class="brilho-feixe"></span>${particulas}</span>`;
}
// A cada novo ciclo do glitter, sorteia ponto (e cor, no arco-íris)
// novos. No início do ciclo a opacidade é 0, então a troca não aparece.
document.addEventListener('animationiteration', (e) => {
  if (e.animationName !== 'glitter-brilha') return;
  const el = e.target;
  if (!el.classList?.contains('glitter')) return;
  const { esquerda, topo, cor } = sortearGlitter(el.dataset.variante, Math.random, el.dataset.cor);
  el.style.left = `${esquerda.toFixed(1)}%`;
  el.style.top = `${topo.toFixed(1)}%`;
  el.style.background = cor;
  el.dataset.cor = cor;
});
// Variante brilhante que o jogador possui da carta (para o construtor).
function variantePossuida(id) {
  const entrada = carreiraAtual?.dados.colecao?.[id];
  if (!entrada || typeof entrada !== 'object') return 'normal';
  if (entrada.foil > 0) return 'foil';
  if (entrada.reverse > 0) return 'reverse';
  return 'normal';
}
// Pausa o brilho fora da tela (grade grande do construtor/coleção).
const observadorBrilho = typeof IntersectionObserver !== 'undefined'
  ? new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        e.target.classList.toggle('brilho-pausado', !e.isIntersecting);
      }
    }, { rootMargin: '80px' })
  : null;
if (observadorBrilho && typeof MutationObserver !== 'undefined') {
  new MutationObserver((mutacoes) => {
    for (const m of mutacoes) {
      for (const no of m.addedNodes) {
        if (no.nodeType !== 1) continue;
        if (no.classList?.contains('brilho')) observadorBrilho.observe(no);
        no.querySelectorAll?.('.brilho').forEach((el) => observadorBrilho.observe(el));
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

function seloHtml(selo) {
  // v0.15.0 (mockups aprovados): deck/carta de Expandido é só um
  // "E" branco em círculo azul; Padrão não mostra texto nenhum
  // (nada de "Válido no Padrão" na tela). Personalizado/Inválido
  // continuam com o rótulo, porque aí a informação importa.
  if (selo === 'padrao') return '';
  if (selo === 'expandido') {
    return `<span class="selo-expandido" title="${esc(tr('badgeExpanded'))}"
      aria-label="${esc(tr('badgeExpanded'))}">E</span>`;
  }
  const key = {
    personalizado: 'badgeCustom', invalido: 'badgeInvalid',
  }[selo];
  return `<span class="selo ${selo}">${esc(key ? tr(key) : selo)}</span>`;
}
function seloDaCarta(card) {
  const f = cardFormats(card);
  if (f.padrao) return seloHtml('padrao');
  if (f.expandido) return seloHtml('expandido');
  return seloHtml('invalido');
}

// ---------- Ícones, desejada/protegida e barra de posse --------
// Ícones da interface vêm da fonte Font Awesome em subset offline
// (v0.13.2) — nada de emoji do Windows/sistema. Desejada é
// CORAÇÃO (manual persistida + automática de deck incompleto);
// favorito/protegida é CADEADO logo abaixo do coração sobre a
// carta (impede vender/trocar sem querer, função de sempre).
// A coluna fica no lado DIREITO da carta (v0.14.2), sem cobrir a
// miniatura "evolui de" do canto superior esquerdo; nas grades
// com selo de quantidade ela começa abaixo do selo (app.css).
const ICONES = {
  coracao: '\uf004', cadeado: '\uf023', cadeadoAberto: '\uf3c1',
  alerta: '\uf071', raio: '\uf0e7', fogo: '\uf06d', lupa: '\uf002',
  play: '\uf04b', check: '\uf00c', caveira: '\uf54c', lua: '\uf186',
  estrela: '\uf005', gota: '\uf043',
  // v0.15.0: subset ampliado p/ barra do jogo e telas novas
  // (mesma fonte/licença Font Awesome Free offline).
  engrenagem: '\uf013', lapis: '\uf303', casa: '\uf015',
  camadas: '\uf5fd', caixa: '\uf49e', loja: '\uf54e',
  trofeu: '\uf091', historico: '\uf1da', rival: '\uf007',
  livro: '\uf02d', moedas: '\uf51e', girar: '\uf2f1',
  celular: '\uf3cf', baixar: '\uf019', fechar: '\uf00d',
  lista: '\uf03a', escudo: '\uf6e3', cubos: '\uf1b3',
};
const iconeHtml = (nome, regular = false) =>
  `<i class="icone${regular ? ' icone-regular' : ''}" aria-hidden="true">${ICONES[nome] || ''}</i>`;
const desejadasAtual = () => carreiraAtual
  ? desejadasDaCarreira(carreiraAtual.dados, { cardsById: catalogs.en })
  : { manuais: new Set(), automaticas: new Map(), todas: new Set() };
function coracaoHtml(id, desejadas) {
  if (!carreiraAtual) return '';
  // Já no máximo utilizável (4, ACE SPEC 1): sem coração em
  // lugar nenhum — não há o que desejar (v0.13.2, item 6).
  if (temMaximoUtilizavel(carreiraAtual.dados.colecao, id, catalogs.en)) {
    return '';
  }
  const manual = desejadas.manuais.has(id);
  const automatica = desejadas.automaticas.has(id);
  const titulo = manual ? tr('desejadaDesmarcar')
    : automatica ? tr('desejadaAutomatica') : tr('desejadaMarcar');
  return `<button type="button" class="botao-coracao${manual
      ? ' manual' : automatica ? ' automatica' : ''}"
    data-desejada="${esc(id)}" title="${esc(titulo)}"
    aria-label="${esc(titulo)}" aria-pressed="${manual || automatica}">${iconeHtml('coracao', !(manual || automatica))}</button>`;
}
function cadeadoHtml(id) {
  const entrada = carreiraAtual?.dados.colecao?.[id];
  if (!carreiraAtual || !entrada ||
      collectionCount(carreiraAtual.dados.colecao, id) <= 0) return '';
  const protegida = Boolean(entrada.favorito);
  const titulo = tr(protegida ? 'desfavoritar' : 'favoritar');
  return `<button type="button" class="botao-cadeado${protegida ? ' protegida' : ''}"
    data-proteger="${esc(id)}" title="${esc(titulo)}"
    aria-label="${esc(titulo)}" aria-pressed="${protegida}">${iconeHtml(protegida ? 'cadeado' : 'cadeadoAberto')}</button>`;
}
// Coluna sobre a carta: coração em cima, cadeado abaixo (quando a
// carta é da coleção dele e proteger faz sentido).
function iconesCartaHtml(id, desejadas, { cadeado = false } = {}) {
  const coracao = coracaoHtml(id, desejadas);
  const cadeadoBotao = cadeado ? cadeadoHtml(id) : '';
  if (!coracao && !cadeadoBotao) return '';
  return `<span class="icones-carta">${coracao}${cadeadoBotao}</span>`;
}
function ligarCadeados(aoMudar, raiz = app) {
  raiz.querySelectorAll('[data-proteger]').forEach((b) =>
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      const dados = carreiraAtual?.dados;
      const entrada = dados?.colecao?.[b.dataset.proteger];
      if (!entrada) return;
      entrada.favorito = !entrada.favorito;
      dados.colecao = normalizeCollection(dados.colecao);
      await persistirCarreira();
      aoMudar();
    }));
}
function ligarCoracoes(aoMudar, raiz = app) {
  raiz.querySelectorAll('[data-desejada]').forEach((b) =>
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      const dados = carreiraAtual?.dados;
      if (!dados) return;
      dados.desejadasManuais = alternarDesejadaManual(
        dados.desejadasManuais, b.dataset.desejada);
      await persistirCarreira();
      aoMudar();
    }));
}
// Ações da coleção no pop-up de leitura (v0.13.2, item 5):
// vender (por variante possuída, modal de confirmação vigente e
// proteções de deck/protegida), desejar (coração) e proteger
// (cadeado). Sem carreira ou Energia Básica, nada aparece.
function acoesColecaoHtml(id) {
  if (!carreiraAtual || id.startsWith('mee-') ||
      id.startsWith('energia-basica-')) return '';
  const dados = carreiraAtual.dados;
  const desejadas = desejadasAtual();
  const manual = desejadas.manuais.has(id);
  const automatica = desejadas.automaticas.has(id);
  const entrada = dados.colecao?.[id];
  const possuidas = collectionCount(dados.colecao, id);
  const protegido = copiesUsedInDecks(
    [...(dados.decksCarreira || []),
     ...(editorDeck ? [editorDeck] : [])], id);
  const botoes = temMaximoUtilizavel(dados.colecao, id, catalogs.en)
    ? [] : [`<button type="button" class="botao"
      data-desejada="${esc(id)}" aria-pressed="${manual || automatica}">
      ${iconeHtml('coracao', !(manual || automatica))}
      ${esc(tr(manual ? 'desejadaDesmarcar' : 'desejadaMarcar'))}</button>`];
  if (possuidas > 0 && entrada) {
    botoes.push(`<button type="button" class="botao"
      data-proteger="${esc(id)}" aria-pressed="${Boolean(entrada.favorito)}">
      ${iconeHtml(entrada.favorito ? 'cadeado' : 'cadeadoAberto')}
      ${esc(tr(entrada.favorito ? 'desfavoritar' : 'favoritar'))}</button>`);
    for (const v of ['normal', 'reverse', 'foil']) {
      if (!entrada[v]) continue;
      botoes.push(`<button type="button" class="botao"
        data-popup-vender="${esc(id)}|${v}"
        ${entrada.favorito || possuidas <= protegido ? 'disabled' : ''}>
        ${esc(tr('venderUma'))} ${v === 'normal' ? ''
          : esc(tr(v === 'foil' ? 'varianteFoil' : 'varianteReverse'))}
        (${sellValue(catalogs.en[id], v)})</button>`);
    }
  }
  return `<div class="popup-acoes-colecao">${botoes.join('')}</div>`;
}
function ligarAcoesColecao(raiz, aoMudar) {
  ligarCoracoes(aoMudar, raiz);
  ligarCadeados(aoMudar, raiz);
  raiz.querySelectorAll('[data-popup-vender]').forEach((b) =>
    b.addEventListener('click', () => {
      const [id, variante] = b.dataset.popupVender.split('|');
      const dados = carreiraAtual?.dados;
      if (!dados) return;
      const valor = sellValue(catalogs.en[id], variante);
      const nome = nomeCarta(id) + (variante === 'normal' ? ''
        : ` (${tr(variante === 'foil' ? 'varianteFoil' : 'varianteReverse')})`);
      mostrarModalConfirmarVenda({
        texto: tr('confirmarVendaCarta', { nome, n: valor }),
        aoConfirmar: async () => {
          const r = sellFromCollection(dados.colecao, {
            id, variante, quantidade: 1, cardsById: catalogs.en,
            protegidoAte: copiesUsedInDecks(
              [...(dados.decksCarreira || []),
               ...(editorDeck ? [editorDeck] : [])], id),
          });
          if (!r.vendidas) return;
          dados.colecao = r.colecao;
          dados.carreira.moedas += r.moedas;
          avisoColecao = tr('cartaVendida', { n: r.moedas });
          await persistirCarreira();
          aoMudar();
        },
      });
    }));
}

// Barra de progresso da % de posse (v0.13): enche e muda de cor
// (vermelho -> amarelo -> verde) conforme a % sobe.
function barraPosseHtml(percentual) {
  const pct = Math.max(0, Math.min(100, Math.round(percentual || 0)));
  const matiz = Math.round(pct * 1.3); // 0=vermelho, 130=verde
  return `<span class="barra-posse" aria-hidden="true"><span
    class="barra-posse-preenchimento"
    style="width:${pct}%;background:hsl(${matiz} 70% 45%)"></span></span>`;
}

// ---------- Modo Livre (dentro da Carreira, v0.11.2) ----------
// Sem home: o jogo abre na Carreira e a barra do topo traz os menus
// da Carreira + Configurações (v0.11.4). Desde a v0.11.6 o Modo
// Livre não é página separada: é seleção em "Outras Batalhas" na
// tela Batalhar, com a escolha dos decks dos dois lados na própria
// página. Esta função só mantém a rota antiga apontando p/ lá.
function telaLivre() {
  selecaoIA.modo = 'livre';
  return telaBatalhaIA();
}

function ligarIr() {
  app.querySelectorAll('[data-ir]').forEach((b) =>
    b.addEventListener('click', () => irPara(b.dataset.ir)));
}

const ENERGIAS_BASICAS_HOME = ['mee-001', 'mee-002', 'mee-003', 'mee-004',
  'mee-005', 'mee-006', 'mee-007', 'mee-008'];

// ---------- Carreira: Novo jogo / Carregar jogo ----------
function fmtData(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString(lang()); } catch { return ''; }
}

function telaCarreira() {
  renderChrome(); // menu do topo acompanha carreira carregada ou não
  if (carreiraAtual) return telaCarreiraCarregada();
  const resumos = carreiras
    .map((c) => careerSummary(c.dados, c.arquivo))
    .sort((a, b) => String(b.atualizadaEm).localeCompare(String(a.atualizadaEm)));
  desenharApp(`<div class="painel"><h2>${esc(tr('navCareer'))}</h2>
    <h3>${esc(tr('carregarJogo'))}</h3>
    ${resumos.length ? `<div class="lista-carreiras">${resumos.map((r) => `
      <div class="carreira-item">
        <div>
          <strong>${esc(r.nome)}</strong>
          ${r.tipoInicial ? `• ${esc(typeLabel(lang(), r.tipoInicial))}` : ''}
          • ${r.moedas} ${esc(tr('coins').toLowerCase())}
          • ${r.vitorias}V/${r.derrotas}D
          <div class="meta">${esc(fmtData(r.atualizadaEm))}</div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="botao destaque" data-carregar="${esc(r.arquivo)}">${esc(tr('carregarJogo'))}</button>
          <button class="botao perigo" data-excluir="${esc(r.arquivo)}">${esc(tr('excluir'))}</button>
        </div>
      </div>`).join('')}</div>`
      : `<p class="aviso">${esc(tr('nenhumaCarreira'))}</p>`}
    <h3 style="margin-top:22px">${esc(tr('novoJogo'))}</h3>
    <label for="nome-carreira">${esc(tr('playerName'))}</label>
    <input type="text" id="nome-carreira" maxlength="40"
      placeholder="${esc(tr('playerName'))}"
      value="">
    <p>${esc(tr('escolhaDeckInicial'))}</p>
    <div class="escolha-tipo">
      ${['grama', 'fogo', 'agua'].map((tipo) => `
        <button class="botao cartao-modo tipo-${tipo}" data-tipo="${tipo}">
          <h2>${esc(typeLabel(lang(), tipo))}</h2>
        </button>`).join('')}
    </div>
    </div>`);

  app.querySelectorAll('[data-carregar]').forEach((b) =>
    b.addEventListener('click', async () => {
      carreiraAtual = carreiras.find((c) => c.arquivo === b.dataset.carregar) || null;
      if (carreiraAtual) syncPlayerName(profile, carreiraAtual.dados);
      profile.ultimaCarreira = b.dataset.carregar;
      if (carreiraAtual) await persistirCarreira();
      await persistirPerfil();
      await garantirDeckAtivoValido();
      void carregarBatalhaSalva();
      telaCarreira();
    }));
  app.querySelectorAll('[data-excluir]').forEach((b) =>
    b.addEventListener('click', () => {
      const entrada = carreiras.find((c) => c.arquivo === b.dataset.excluir);
      const nome = entrada?.dados.nome || b.dataset.excluir;
      mostrarModalConfirmar({
        titulo: tr('excluir'), botao: tr('excluir'), perigo: true,
        texto: tr('confirmarExclusao', { nome }),
        aoConfirmar: async () => {
          await deleteCareerFile(platform, b.dataset.excluir);
          // A batalha em andamento dela vai junto (envelope por
          // carreira); falha aqui não impede excluir a carreira.
          await deleteSavedBattle(platform, b.dataset.excluir)
            .catch(() => {});
          if (batalhaSalvaArquivo === b.dataset.excluir) {
            batalhaSalvaArquivo = null;
            batalhaSalvaEnvelope = null;
          }
          carreiras = carreiras.filter((c) => c.arquivo !== b.dataset.excluir);
          if (profile.ultimaCarreira === b.dataset.excluir) {
            profile.ultimaCarreira = null;
            await persistirPerfil();
          }
          telaCarreira();
        },
      });
    }));
  app.querySelectorAll('[data-tipo]').forEach((b) =>
    b.addEventListener('click', async () => {
      // Nome digitado = nome do jogador e da carreira (v0.11.4).
      const nome = document.getElementById('nome-carreira').value.trim()
        || tr('defaultPlayerName');
      const dados = createCareerFile({
        nome,
        nomeRival: profile.configuracoes.nomeRival,
        tipo: b.dataset.tipo,
        starterDecks: decksIniciais,
        colecaoPacotes: colecaoPacotes(),
      });
      const arquivo = uniqueCareerFilename(nome, carreiras.map((c) => c.arquivo));
      carreiraAtual = { arquivo, dados };
      carreiras.push(carreiraAtual);
      profile.ultimaCarreira = arquivo;
      await persistirCarreira();
      await persistirPerfil();
      telaCarreira();
    }));
}

// Carreira carregada (v0.11.4): só o resumo — a navegação é o menu
// de topo, sem repetir os cards aqui. O título é o nome do jogador
// (= nome da carreira), sem linha "Jogador: ..." embaixo.
function telaCarreiraCarregada() {
  const dados = carreiraAtual.dados;
  const c = dados.carreira;
  dados.colecao = normalizeCollection(dados.colecao);
  const deck = deckSelecionado();
  // Home como ponte para os menus (v0.15.0, abertura v3 aprovada):
  // quem é, nº de cartas na coleção e UM botão
  // principal (Batalhar) — sem tabela Rival/Coleção/Histórico, sem
  // "pacotes esperando", sem "Carreira em andamento" e sem botão
  // duplicado. Atalhos p/ os menus embaixo; cartas aleatórias da
  // coleção dele flutuando de leve ao lado, mudando a cada abertura.
  const totalColecao = Object.keys(dados.colecao)
    .reduce((soma, id) => soma + collectionCount(dados.colecao, id), 0);
  const idsColecao = Object.keys(dados.colecao)
    .filter((id) => collectionCount(dados.colecao, id) > 0
      && !ENERGIAS_BASICAS_HOME.includes(id)
      && imagemCarta(cartaLocalizada(id)?.card, 'low'));
  const flutuantes = [];
  const copia = [...idsColecao];
  while (flutuantes.length < 3 && copia.length) {
    flutuantes.push(copia.splice(
      Math.floor(Math.random() * copia.length), 1)[0]);
  }
  const atalho = (tela, chave, sub) => `<button type="button"
      class="home-atalho" data-ir="${tela}">
      <strong>${esc(tr(chave))}</strong><span>${esc(tr(sub))}</span></button>`;
  desenharApp(`<div class="home">
    <section class="home-cartao">
      <div class="home-cabecalho">
        <h2>${esc(nomeJogador())}</h2>
        <p class="home-colecao">${esc(tr('cartasNaColecao',
          { n: totalColecao.toLocaleString(lang()) }))}</p>
      </div>
      <div class="home-acoes">
        <button type="button" class="botao home-batalhar"
          data-ir="batalhaIA">${esc(tr('batalhar'))}</button>
      </div>
      <div class="home-atalhos">
        ${atalho('lideres', 'lideresGinasio', 'atalhoLideresSub')}
        ${atalho('historico', 'historicoBatalhas', 'atalhoHistoricoSub')}
        ${atalho('decks', 'decksTitulo', 'atalhoDecksSub')}
        ${atalho('colecao', 'colecaoTitulo', 'atalhoColecaoSub')}
        ${atalho('pacotes', 'abrirPacotes', 'atalhoLojaSub')}
        ${atalho('competitivos', 'decksCompetitivos', 'atalhoCompetitivosSub')}
        ${atalho('rival', 'verRival', 'atalhoRivalSub')}
      </div>
      <button type="button" class="botao home-trocar"
        id="trocar-carreira">${esc(tr('voltarCarreiras'))}</button>
    </section>
    <div class="home-cartas" aria-hidden="true">
      ${flutuantes.map((id, i) => `<img class="home-carta-flutuante f${i}"
        src="${esc(imagemCarta(cartaLocalizada(id)?.card, 'low'))}"
        alt="" draggable="false">`).join('')}
    </div>
  </div>`);
  ligarIr();
  document.getElementById('trocar-carreira').onclick = () => {
    carreiraAtual = null;
    telaCarreira();
  };
}


// ---------- Batalhar: dificuldade, tipo e Outras Batalhas ----------
// v0.11.6: ordem Dificuldade, Outras Batalhas, Tipo do oponente,
// recompensa, Começar batalha. "Outras Batalhas" é seleção como a
// dificuldade: clicar num modo desativa a dificuldade (e clicar numa
// dificuldade desativa o modo), oculta o Tipo do oponente e nada
// começa até o "Começar batalha". Modo Livre e IA vs IA mostram a
// escolha dos decks dos dois lados na própria página, sem carregar
// outra. Tipo aleatório é surpresa até ambos revelarem as cartas: a
// tela não mostra nem re-sorteia o tipo.
// v0.11.7: logo abaixo do título, o deck das batalhas é um select
// (só decks válidos de regra e jogáveis na Carreira, sem mostrar
// quantidade de cartas); trocar ali troca o deck atual de verdade
// (persiste e recalcula recomendada/recompensas p/ todos os modos).
// Sem os parágrafos descritivos do Livre/IA vs IA: só a linha de
// recompensa de cada modo, com o texto pedido.
function telaBatalhaIA() {
  if (!carreiraAtual) return irPara('carreira');
  void carregarNomesIA(); // edição do nomes-ia.txt vale sem reabrir
  // Batalha em andamento desta carreira (retomar): carrega uma
  // vez e redesenha com a faixa quando chegar.
  void carregarBatalhaSalva();
  const dados = carreiraAtual.dados;
  const atual = deckAtualJogavel();
  const modo = selecaoIA.modo;
  // Tipos do oponente derivam das cartas do formato do deck dele
  // (v0.11.3, item 10): sem Fada enquanto não houver carta/Energia.
  const tiposOponente = tiposOponenteDisponiveis(catalogs.en,
    atual ? formatoDoDeck(atual.deck.cartas) : 'padrao');
  if (selecaoIA.tipo !== 'aleatorio' &&
      !tiposOponente.includes(selecaoIA.tipo)) {
    selecaoIA.tipo = 'aleatorio';
  }
  // Decks do Livre/IA vs IA (v0.11.6): escolha na própria página.
  const opcoesDecks = (modo === 'livre' || modo === 'iaVsIa')
    ? decksParaIAvsIA() : [];
  const valorDeck = (guardado, padraoIdx) =>
    opcoesDecks.some((o) => o.valor === guardado)
      ? guardado
      : opcoesDecks[Math.min(padraoIdx, opcoesDecks.length - 1)]?.valor;
  const selectDeckHtml = (id, guardado, padraoIdx) => {
    const valor = valorDeck(guardado, padraoIdx);
    return `<select id="${id}">
      ${opcoesDecks.map((o) => `<option value="${esc(o.valor)}"
        ${o.valor === valor ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}
    </select>`;
  };
  const listasComp = modo === 'competitivo'
    ? listasCompetitivasJogaveis() : [];
  if (modo === 'competitivo' &&
      !listasComp.some((l) => l.id === selecaoIA.listaCompetitiva)) {
    selecaoIA.listaCompetitiva = listasComp[0]?.id || null;
  }
  const listaCompSel = listasComp.find(
    (l) => l.id === selecaoIA.listaCompetitiva) || null;
  const escolhaDecksHtml = modo === 'competitivo' ? `
      <div class="selecao-ia-grupo escolha-decks-batalhar">
        <label>${esc(tr('escolherListaCompetitiva'))}
          <select id="lista-competitiva">
            ${listasComp.map((l) => `<option value="${esc(l.id)}"
              ${l.id === selecaoIA.listaCompetitiva ? 'selected' : ''}>${esc(rotuloListaCompetitiva(l))}</option>`).join('')}
          </select></label>
        ${listaCompSel ? `<div class="meta">${esc(tr('fonteLista', {
          jogador: listaCompSel.jogador, torneio: listaCompSel.torneio,
          data: fmtData(listaCompSel.data) }))}</div>` : ''}
      </div>` : modo === 'livre' ? `
      <div class="selecao-ia-grupo escolha-decks-batalhar">
        <div class="ia-vs-ia-escolha">
          <label>${esc(tr('deckSeu'))} ${selectDeckHtml('deck-livre-jogador', selecaoIA.deckLivreJogador, 0)}</label>
          <span class="ia-vs-ia-x">×</span>
          <label>${esc(tr('deckDaIA'))} ${selectDeckHtml('deck-livre-ia', selecaoIA.deckLivreIA, 1)}</label>
        </div>
      </div>` : modo === 'iaVsIa' ? `
      <div class="selecao-ia-grupo escolha-decks-batalhar">
        <div class="ia-vs-ia-escolha">
          <label>${esc(tr('deckIA1'))} ${selectDeckHtml('deck-ia-1', selecaoIA.deckIAvsIA1, 0)}</label>
          <span class="ia-vs-ia-x">×</span>
          <label>${esc(tr('deckIA2'))} ${selectDeckHtml('deck-ia-2', selecaoIA.deckIAvsIA2, 1)}</label>
        </div>
      </div>` : '';
  // v0.15.0: sem recompensa detalhada/cálculo interno na tela
  // (nada de chance de promo, valor de derrota ou regra interna —
  // aprende jogando). A recompensa continua valendo igual por
  // dentro; só não é exibida antes da partida.
  const podeComecar = (modo === 'livre' || modo === 'iaVsIa')
    ? opcoesDecks.length > 0
    : modo === 'competitivo'
      ? Boolean(atual?.jogavel && listaCompSel)
      : Boolean(atual?.jogavel);
  const botaoModo = (id, valor, chave, desabilitado = false) =>
    `<button class="botao ${modo === valor ? 'selecionado destaque' : ''}"
          id="${id}" data-modo-batalha="${valor}"
          ${desabilitado ? 'disabled' : ''}>${esc(tr(chave))}</button>`;
  // Select do deck das batalhas (v0.11.7): só decks jogáveis na
  // Carreira; deck atual incompleto/inválido não entra na lista e o
  // select nasce no placeholder, sem trocar nada sozinho.
  const decksJogaveis = decksJogaveisCarreira(dados.decksCarreira,
    { cardsById: catalogs.en, colecao: dados.colecao });
  const atualNaLista = Boolean(atual?.jogavel) &&
    decksJogaveis.some((d) => d.id === atual.deck.id);
  const capaAtual = atual?.deck ? capaDoDeck(atual.deck) : null;
  const capaImg = capaAtual
    ? imagemCarta(cartaLocalizada(capaAtual)?.card, 'low') : '';
  const selectDeckBatalhasHtml = `<div class="deck-batalhas-linha">
      ${capaImg ? `<img class="deck-capa-mini" src="${esc(capaImg)}"
        alt="" draggable="false">` : ''}
      <label for="deck-batalhas-select">${esc(tr('meuDeck'))}</label>
      <select id="deck-batalhas-select" aria-label="${esc(tr('deckEmUso'))}"
        ${decksJogaveis.length ? '' : 'disabled'}>
        ${atualNaLista ? '' : `<option value="" selected>${esc(tr('escolherDeckBatalhas'))}</option>`}
        ${decksJogaveis.map((d) => `<option value="${esc(d.id)}"
          ${atualNaLista && d.id === atual.deck.id ? 'selected' : ''}>${esc(d.nome)}</option>`).join('')}
      </select>
      ${atualNaLista ? seloHtml(atual.selo)
        : atual && !atual.jogavel
          ? `<span class="selo deck-invalido">${esc(tr('deckInvalidoRegras'))}</span>` : ''}
    </div>`;
  desenharApp(`<div class="painel"><h2>${esc(tr('batalhar'))}</h2>
    ${faixaBatalhaSalvaHtml()}
    ${selectDeckBatalhasHtml}
    <div class="selecao-ia">
      <div class="selecao-ia-grupo"><h3>${esc(tr('escolherDificuldade'))}</h3>
        ${DIFICULDADES.map((d) => `<button class="botao ${!modo && selecaoIA.dificuldade === d ? 'selecionado destaque' : ''}"
          data-dificuldade="${d}">${esc(rotuloDificuldade(d))}</button>`).join('')}
      </div>
      <div class="selecao-ia-grupo outras-batalhas">
        <h3>${esc(tr('outrasBatalhas'))}</h3>
        ${botaoModo('outra-espelho', 'espelho', 'batalhaEspelho', !atual?.jogavel)}
        ${botaoModo('outra-rival', 'rival', 'batalhaRival', !atual?.jogavel)}
        ${botaoModo('outra-livre', 'livre', 'navFree')}
        ${botaoModo('outra-ia-vs-ia', 'iaVsIa', 'iaVsIa')}
        <button class="botao" id="outra-lideres">${esc(tr('lideresGinasio'))}</button>
      </div>
      ${modo ? '' : `<div class="selecao-ia-grupo"><h3>${esc(tr('tipoOponente'))}</h3>
        <button class="botao ${selecaoIA.tipo === 'aleatorio' ? 'selecionado destaque' : ''}"
          data-tipo-oponente="aleatorio">${esc(tr('tipoAleatorio'))}</button>
        ${tiposOponente.map((tipo) => `<button class="botao ${selecaoIA.tipo === tipo ? 'selecionado destaque' : ''}"
          data-tipo-oponente="${tipo}">${esc(rotuloTipo(tipo))}</button>`).join('')}
      </div>`}
      ${escolhaDecksHtml}
      <div class="batalhar-acoes">
        <button class="botao destaque" id="comecar-batalha-ia"
          ${podeComecar ? '' : 'disabled'}>${esc(tr('comecarBatalhaIA'))}</button>
        <button class="botao" data-voltar-carreira>${esc(tr('voltar'))}</button>
      </div>
    </div></div>`);
  ligarFaixaBatalhaSalva();
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  // Trocar no select troca o deck das batalhas de verdade (v0.11.7):
  // valida de novo (só jogável), persiste como deck atual e
  // redesenha — dificuldade recomendada e recompensas recalculam e
  // vale p/ todos os modos desta tela.
  document.getElementById('deck-batalhas-select').onchange = async (e) => {
    const trocado = trocarDeckDasBatalhas(dados, e.target.value,
      { cardsById: catalogs.en, colecao: dados.colecao });
    if (trocado) {
      marcarRivalPendente('deck-ativo');
      await persistirCarreira();
    }
    telaBatalhaIA();
  };
  app.querySelectorAll('[data-dificuldade]').forEach((b) =>
    b.addEventListener('click', () => {
      selecaoIA.dificuldade = b.dataset.dificuldade;
      selecaoIA.modo = null; // dificuldade desativa o modo (v0.11.6)
      telaBatalhaIA();
    }));
  document.getElementById('outra-lideres').onclick =
    () => irPara('lideres');
  app.querySelectorAll('[data-modo-batalha]').forEach((b) =>
    b.addEventListener('click', () => {
      // Seleção, não início: nada começa até o Começar batalha.
      selecaoIA.modo = b.dataset.modoBatalha;
      telaBatalhaIA();
    }));
  app.querySelectorAll('[data-tipo-oponente]').forEach((b) =>
    b.addEventListener('click', () => {
      selecaoIA.tipo = b.dataset.tipoOponente;
      telaBatalhaIA();
    }));
  const guardarDeck = (id, campo) => {
    const el = document.getElementById(id);
    if (el) el.onchange = () => { selecaoIA[campo] = el.value; };
  };
  guardarDeck('deck-livre-jogador', 'deckLivreJogador');
  guardarDeck('deck-livre-ia', 'deckLivreIA');
  guardarDeck('deck-ia-1', 'deckIAvsIA1');
  guardarDeck('deck-ia-2', 'deckIAvsIA2');
  const selComp = document.getElementById('lista-competitiva');
  if (selComp) selComp.onchange = () => {
    selecaoIA.listaCompetitiva = selComp.value;
    telaBatalhaIA();
  };
  document.getElementById('comecar-batalha-ia').onclick = () => {
    if (!selecaoIA.modo) {
      iniciarBatalha('aleatoria', {
        dificuldade: selecaoIA.dificuldade, tipo: selecaoIA.tipo,
      });
    } else if (selecaoIA.modo === 'espelho') {
      iniciarBatalha('espelho');
    } else if (selecaoIA.modo === 'rival') {
      iniciarBatalha('rival');
    } else if (selecaoIA.modo === 'livre') {
      selecaoIA.deckLivreJogador =
        document.getElementById('deck-livre-jogador').value;
      selecaoIA.deckLivreIA =
        document.getElementById('deck-livre-ia').value;
      const a = opcoesDecks.find((o) => o.valor === selecaoIA.deckLivreJogador);
      const b = opcoesDecks.find((o) => o.valor === selecaoIA.deckLivreIA);
      if (a && b) {
        iniciarBatalha('livre', {
          deckJogador: a.cartas, deckOponente: b.cartas,
          // Deck escolhido por ele: o personagem é o nome do deck.
          nomeOponente: nomeDoDeckEscolhido(b.nome, { nomes: nomesIA }),
        });
      }
    } else if (selecaoIA.modo === 'competitivo') {
      const lista = listasCompetitivasJogaveis().find(
        (l) => l.id === selecaoIA.listaCompetitiva);
      if (lista) iniciarBatalhaCompetitivo(lista);
    } else if (selecaoIA.modo === 'iaVsIa') {
      selecaoIA.deckIAvsIA1 = document.getElementById('deck-ia-1').value;
      selecaoIA.deckIAvsIA2 = document.getElementById('deck-ia-2').value;
      const a = opcoesDecks.find((o) => o.valor === selecaoIA.deckIAvsIA1);
      const b = opcoesDecks.find((o) => o.valor === selecaoIA.deckIAvsIA2);
      if (a && b) iniciarBatalhaIAvsIA(a, b);
    }
  };
}

// ---------- Líderes de ginásio (beta test) ----------
// Um líder por tipo: desbloqueia com 5 vitórias contra o tipo
// em batalha aleatória; dificuldades em sequência
// facil->medio->dificil->experiente->lendario, vencendo uma
// libera a próxima; medalha na primeira vitória. Tocar numa
// dificuldade liberada seleciona (recompensa dela aparece no
// card) e Enfrentar começa com o deck das batalhas atual.
function telaLideres() {
  if (!carreiraAtual) return irPara('carreira');
  const dados = carreiraAtual.dados;
  const atual = deckAtualJogavel();
  const tipos = tiposOponenteDisponiveis(catalogs.en,
    atual ? formatoDoDeck(atual.deck.cartas) : 'padrao');
  const resumos = tipos.map((tipo) => resumoLider(dados, tipo));
  // Seleção válida: tipo desbloqueado + dificuldade liberada;
  // senão cai na próxima dificuldade do primeiro desbloqueado
  // (ou no primeiro tipo, só p/ mostrar o progresso).
  const selecaoValida = resumos.some((r) => r.tipo === selecaoLider.tipo &&
    r.dificuldades.some((d) => d.dificuldade === selecaoLider.dificuldade &&
      d.liberada));
  if (!selecaoValida) {
    const primeiro = resumos.find((r) => r.desbloqueado) || resumos[0];
    selecaoLider = {
      tipo: primeiro?.tipo || null,
      dificuldade: primeiro?.proximaDificuldade || 'facil',
    };
  }
  const cardHtml = (r) => {
    const selecionado = r.tipo === selecaoLider.tipo;
    const recompensa = RECOMPENSAS_LIDER[selecionado
      ? selecaoLider.dificuldade
      : (r.proximaDificuldade || 'facil')];
    const botoes = r.dificuldades.map((d) => `<button type="button"
        class="botao lider-dificuldade ${selecionado &&
          selecaoLider.dificuldade === d.dificuldade
          ? 'selecionado destaque' : ''} ${d.vencida ? 'vencida' : ''}"
        data-lider-tipo="${r.tipo}" data-lider-dificuldade="${d.dificuldade}"
        ${d.liberada ? '' : `disabled title="${esc(tr('liderDificuldadeBloqueada'))}"`}
        aria-pressed="${selecionado &&
          selecaoLider.dificuldade === d.dificuldade}">
        ${d.vencida ? `${iconeHtml('check')} ` : ''}${esc(rotuloDificuldade(d.dificuldade))}</button>`).join('');
    return `<section class="lider-card ${r.desbloqueado ? '' : 'bloqueado'}"
        aria-label="${esc(tr('liderNome', { tipo: rotuloTipo(r.tipo) }))}">
      <div class="lider-cabecalho">
        <h3>${esc(tr('liderNome', { tipo: rotuloTipo(r.tipo) }))}</h3>
        <span class="lider-medalha ${r.medalha ? 'conquistada' : ''}"
          title="${esc(tr(r.medalha ? 'liderMedalha' : 'liderSemMedalha'))}">
          ${iconeHtml('trofeu')}</span>
      </div>
      ${r.desbloqueado
        ? `<div class="meta">${esc(tr('liderDesbloqueado'))} · ${esc(tr(
            r.medalha ? 'liderMedalha' : 'liderSemMedalha'))}</div>`
        : `<div class="meta">${esc(tr('liderDesbloqueio', {
            n: VITORIAS_PARA_DESBLOQUEAR_LIDER,
            tipo: rotuloTipo(r.tipo),
            atual: r.vitoriasAleatorias,
            total: VITORIAS_PARA_DESBLOQUEAR_LIDER }))}</div>
          <div class="lider-progresso" role="progressbar"
            aria-valuemin="0" aria-valuemax="${VITORIAS_PARA_DESBLOQUEAR_LIDER}"
            aria-valuenow="${r.vitoriasAleatorias}">
            <span style="width:${Math.min(100, r.vitoriasAleatorias /
              VITORIAS_PARA_DESBLOQUEAR_LIDER * 100)}%"></span></div>`}
      <div class="lider-dificuldades">${botoes}</div>
      ${r.desbloqueado ? `<div class="meta lider-recompensa">${esc(tr(
          'liderRecompensa', {
            moedas: recompensa.moedas.toLocaleString(lang()),
            pacotes: recompensa.pacotes,
            derrota: recompensa.derrota.toLocaleString(lang()),
          }))}</div>
        <button type="button" class="botao destaque lider-enfrentar"
          data-lider-enfrentar="${r.tipo}"
          ${atual?.jogavel && selecionado ? '' : 'disabled'}>
          ${esc(tr('enfrentarLider'))}</button>` : ''}
    </section>`;
  };
  desenharApp(`<div class="painel"><h2>${esc(tr('lideresGinasio'))}</h2>
    ${faixaBatalhaSalvaHtml()}
    ${atual?.jogavel ? '' : `<p class="aviso">${esc(tr('escolherDeckBatalhas'))}</p>`}
    <div class="lideres-grade">${resumos.map(cardHtml).join('')}</div>
    <div style="margin-top:14px"><button class="botao" data-voltar-batalhar>${esc(tr('voltar'))}</button></div>
  </div>`);
  ligarFaixaBatalhaSalva();
  void carregarBatalhaSalva();
  app.querySelector('[data-voltar-batalhar]').onclick =
    () => irPara('batalhaIA');
  app.querySelectorAll('[data-lider-dificuldade]').forEach((b) =>
    b.addEventListener('click', () => {
      selecaoLider = { tipo: b.dataset.liderTipo,
        dificuldade: b.dataset.liderDificuldade };
      telaLideres();
    }));
  app.querySelectorAll('[data-lider-enfrentar]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.liderEnfrentar !== selecaoLider.tipo) return;
      iniciarBatalha('lider', {
        tipoLider: selecaoLider.tipo,
        dificuldade: selecaoLider.dificuldade,
      });
    }));
}

// ---------- Painel beta test (só neste clone) ----------
// Ferramentas de teste sobre o save BETA, resetável: resetar,
// moedas, pacotes da coleção escolhida, cartas específicas por
// id/busca, desbloquear líderes/dificuldades e batalha de teste
// com a mão inicial preparada. Nada aqui existe no jogo
// principal e nada toca o save oficial: a plataforma do beta só
// grava nas chaves beta-test do localStorage (platform.js) e o
// núcleo é core/beta-test.js. Textos fixos em português de
// propósito: é ferramenta interna de teste, não tela do jogo.
function telaBetaTest() {
  const dados = carreiraAtual?.dados || null;
  const c = dados?.carreira || null;
  if (!betaForm.colecaoPacotes ||
      !colecoesComPacote().some((col) =>
        col.id === betaForm.colecaoPacotes)) {
    betaForm.colecaoPacotes = colecaoPacotes();
  }
  const semCarreira = dados ? '' : 'disabled';
  const statusLideres = dados ? TIPOS_LIDER.map((tipo) => {
    const r = resumoLider(dados, tipo);
    const liberadas = r.dificuldades.filter((d) => d.liberada)
      .map((d) => rotuloDificuldade(d.dificuldade)).join(', ');
    return `<li>${esc(rotuloTipo(tipo))}: ${r.desbloqueado
      ? `desbloqueado (${esc(liberadas)})${r.medalha
        ? ' · medalha' : ''}`
      : `bloqueado (${r.vitoriasAleatorias}/${
        VITORIAS_PARA_DESBLOQUEAR_LIDER})`}</li>`;
  }).join('') : '';
  // Cenários de batalha teste (meio de partida): cada um entra
  // pelo continuar batalha a partir de um snapshot imutável,
  // com objetivo e cartas da mão/mesa informados aqui e na
  // faixa da batalha. Sair/acabar mantém o estado inicial.
  const cenariosHtml = cenariosBeta({
    tipoLider: betaForm.cenarioLiderTipo,
  }).map((cenario) => `<li>
        <div class="beta-cenario-texto">
          <strong>${esc(cenario.titulo)}</strong>
          <span class="meta"><strong>Objetivo:</strong>
            ${esc(cenario.objetivo)}</span>
          <span class="meta">${esc(cenario.preparacao)}</span>
        </div>
        <button type="button" class="botao"
          data-cenario-beta="${esc(cenario.id)}" ${semCarreira}>
          Continuar batalha do cenário</button>
      </li>`).join('');
  desenharApp(`<div class="painel"><h2>Beta test — ferramentas</h2>
    <p class="meta">Só neste clone beta. Tudo aqui mexe apenas no
      save beta (chaves <code>beta-test-*</code>), que é
      descartável e resetável — o save oficial nunca é lido nem
      gravado.</p>
    ${dados ? `<p class="meta">Carreira beta aberta:
      <strong>${esc(dados.nome)}</strong> ·
      ${c.moedas.toLocaleString(lang())} moedas ·
      ${totalPacotesGuardados()} pacotes guardados</p>`
    : `<p class="aviso">Nenhuma carreira beta aberta: abra ou
      crie uma na Carreira p/ usar as ferramentas (o reset
      funciona mesmo assim).</p>
      <button type="button" class="botao" id="beta-ir-carreira">
        Ir para a Carreira</button>`}
    ${avisoBeta ? `<p class="aviso" role="status" id="beta-aviso">${
      esc(avisoBeta)}</p>` : ''}
    <div class="beta-grade">
      <section class="beta-cartao">
        <h3>Save beta</h3>
        <p class="meta">Apaga perfil, carreiras, listas e batalha
          salva do beta e recarrega do zero. O jogo oficial e as
          chaves dele ficam intactos.</p>
        <button type="button" class="botao perigo" id="beta-resetar">
          Resetar save beta</button>
      </section>
      <section class="beta-cartao">
        <h3>Moedas</h3>
        <label>Quantidade
          <input type="text" inputmode="numeric" id="beta-moedas"
            value="${esc(betaForm.moedas)}" ${semCarreira}></label>
        <div class="beta-acoes">
          <button type="button" class="botao" id="beta-dar-moedas"
            ${semCarreira}>Dar moedas</button>
          <button type="button" class="botao" data-beta-moedas="10000"
            ${semCarreira}>+10.000</button>
          <button type="button" class="botao" data-beta-moedas="100000"
            ${semCarreira}>+100.000</button>
        </div>
      </section>
      <section class="beta-cartao">
        <h3>Pacotes</h3>
        <label>Coleção
          <select id="beta-colecao-pacotes" ${semCarreira}>
            ${colecoesComPacote().map((col) =>
              `<option value="${esc(col.id)}" ${
                col.id === betaForm.colecaoPacotes ? 'selected' : ''
              }>${esc(nomeColecao(col.id))}</option>`).join('')}
          </select></label>
        <label>Quantidade
          <input type="text" inputmode="numeric" id="beta-pacotes"
            value="${esc(betaForm.pacotes)}" ${semCarreira}></label>
        <button type="button" class="botao" id="beta-dar-pacotes"
          ${semCarreira}>Dar pacotes guardados</button>
        <button type="button" class="botao"
          id="beta-dar-pacotes-todas" ${semCarreira}>
          Dar essa quantidade de todas as coleções</button>
        <p class="meta">O segundo botão dá a quantidade acima de
          cada coleção com pacote, de uma só vez.</p>
      </section>
      <section class="beta-cartao">
        <h3>Auto-deck Recomendado (teste)</h3>
        <p class="meta">Adiciona à coleção beta quase um deck
          competitivo inteiro (1 cópia a menos das cartas que
          pedem 2+) e Treinadores de outras listas como
          substitutos. Depois é só ir em Decks, Auto-deck e
          escolher Recomendado: ele deve reconhecer o arquétipo,
          mostrar quanto você já tem dele e completar o resto
          com suas cartas.</p>
        <button type="button" class="botao"
          id="beta-preparar-recomendado" ${semCarreira}>
          Preparar coleção p/ o Recomendado</button>
      </section>
      <section class="beta-cartao">
        <h3>Líderes de ginásio</h3>
        <label>Líder
          <select id="beta-lider-tipo" ${semCarreira}>
            <option value="todos" ${
              betaForm.liderTipo === 'todos' ? 'selected' : ''
            }>Todos</option>
            ${TIPOS_LIDER.map((tipo) =>
              `<option value="${esc(tipo)}" ${
                betaForm.liderTipo === tipo ? 'selected' : ''
              }>${esc(rotuloTipo(tipo))}</option>`).join('')}
          </select></label>
        <label>Liberar até a dificuldade
          <select id="beta-lider-dificuldade" ${semCarreira}>
            ${DIFICULDADES_LIDER.map((d) =>
              `<option value="${esc(d)}" ${
                betaForm.liderDificuldade === d ? 'selected' : ''
              }>${esc(rotuloDificuldade(d))}</option>`).join('')}
          </select></label>
        <p class="meta">As dificuldades anteriores à escolhida são
          marcadas como vencidas (é assim que a sequência libera a
          próxima), sem medalha — medalha só na primeira vitória
          de verdade.</p>
        <button type="button" class="botao" id="beta-desbloquear-lideres"
          ${semCarreira}>Desbloquear</button>
        ${statusLideres ? `<ul class="beta-status">${statusLideres}</ul>` : ''}
      </section>
      <section class="beta-cartao beta-cartao-largo">
        <h3>Cenários de batalha teste (meio de partida)</h3>
        <p class="meta">Cada cenário entra pelo continuar
          batalha já no meio da partida, com as cartas
          necessárias na mão/mesa e o objetivo na tela. O
          estado inicial é um snapshot imutável: sair, desistir
          ou acabar não consome nada — sem recompensa, medalha,
          histórico, vitrine ou save, e a batalha salva de
          verdade fica intacta — e retestar volta exatamente ao
          mesmo estado.</p>
        <label>Tipo do líder dos cenários
          <select id="beta-cenario-lider-tipo" ${semCarreira}>
            ${TIPOS_LIDER.map((tipo) =>
              `<option value="${esc(tipo)}" ${
                betaForm.cenarioLiderTipo === tipo ? 'selected' : ''
              }>${esc(rotuloTipo(tipo))}</option>`).join('')}
          </select></label>
        <ul class="beta-cenarios">${cenariosHtml}</ul>
      </section>
      <section class="beta-cartao beta-cartao-largo">
        <h3>Cartas específicas</h3>
        <label>Buscar por nome ou id
          <input type="search" id="beta-busca-carta"
            placeholder="Ex.: Pikachu ou me02.5-055"
            value="${esc(betaForm.buscaCarta)}" ${semCarreira}></label>
        <div id="beta-resultados-carta"></div>
        <div class="beta-acoes">
          <label>Id direto
            <input type="text" id="beta-carta-id"
              placeholder="Ex.: me02.5-055"
              value="${esc(betaForm.cartaId)}" ${semCarreira}></label>
          <label>Cópias
            <input type="text" inputmode="numeric" id="beta-carta-qtd"
              value="${esc(betaForm.cartaQtd)}" ${semCarreira}></label>
          <button type="button" class="botao" id="beta-dar-carta"
            ${semCarreira}>Adicionar à coleção</button>
        </div>
      </section>
      <section class="beta-cartao beta-cartao-largo">
        <h3>Batalha com mão preparada</h3>
        <p class="meta">Batalha de teste (sem recompensa nem
          histórico) com o deck ativo, contra IA Fácil. As cartas
          listadas que estiverem no deck vão p/ a mão inicial por
          troca (o tamanho da mão não muda); repetição = cópias, aceita
          “id x2”. Se a mão ficar sem Pokémon Básico, um Básico do
          deck entra no lugar da última carta não listada.</p>
        <label>Ids das cartas da mão
          <textarea id="beta-mao-ids" rows="3"
            placeholder="Um id por linha, ou separados por vírgula"
            ${semCarreira}>${esc(betaForm.maoIds)}</textarea></label>
        <div class="beta-acoes">
          <button type="button" class="botao destaque"
            id="beta-batalha-mao" ${semCarreira}>
            Começar batalha com essa mão</button>
          <button type="button" class="botao" id="beta-mao-colecao"
            ${semCarreira}>Adicionar essas cartas à coleção (4 de cada)</button>
        </div>
      </section>
    </div></div>`);

  const campo = (id) => document.getElementById(id);
  campo('beta-ir-carreira')?.addEventListener('click',
    () => irPara('carreira'));
  // Guarda o digitado fora da tela: redesenho pós-ação não apaga.
  for (const [id, chave] of [
    ['beta-moedas', 'moedas'], ['beta-pacotes', 'pacotes'],
    ['beta-carta-id', 'cartaId'], ['beta-carta-qtd', 'cartaQtd'],
    ['beta-mao-ids', 'maoIds'],
  ]) {
    campo(id)?.addEventListener('input', (e) => {
      betaForm[chave] = e.target.value;
    });
  }
  campo('beta-colecao-pacotes')?.addEventListener('change', (e) => {
    betaForm.colecaoPacotes = e.target.value;
  });
  campo('beta-lider-tipo')?.addEventListener('change', (e) => {
    betaForm.liderTipo = e.target.value;
  });
  campo('beta-lider-dificuldade')?.addEventListener('change', (e) => {
    betaForm.liderDificuldade = e.target.value;
  });
  campo('beta-cenario-lider-tipo')?.addEventListener('change',
    (e) => {
      betaForm.cenarioLiderTipo = e.target.value;
      telaBetaTest();
    });
  app.querySelectorAll('[data-cenario-beta]').forEach((b) =>
    b.addEventListener('click', () =>
      iniciarCenarioBeta(b.dataset.cenarioBeta)));

  // Aplica uma ferramenta no save beta, grava e redesenha com o
  // resultado. Sem carreira ou resultado null = aviso, nada muda.
  const aplicar = async (fazer, mensagem) => {
    if (!carreiraAtual) {
      avisoBeta = 'Abra uma carreira beta primeiro.';
      telaBetaTest();
      return;
    }
    const resultado = fazer(carreiraAtual.dados);
    if (!resultado) {
      avisoBeta = 'Valor inválido — nada foi alterado.';
      telaBetaTest();
      return;
    }
    avisoBeta = mensagem(resultado);
    await persistirCarreira();
    if (telaAtual === 'betaTest') telaBetaTest();
  };

  campo('beta-resetar').addEventListener('click', () => {
    mostrarModalConfirmar({
      titulo: 'Resetar o save beta?',
      botao: 'Resetar save beta', perigo: true,
      texto: 'Apaga só o save beta (perfil, carreiras, listas e ' +
        'batalha salva das chaves beta-test) e recarrega do ' +
        'zero. O save oficial não é tocado.',
      aoConfirmar: () => {
        resetarSaveBeta();
        location.reload();
      },
    });
  });
  const darMoedas = (valor) => aplicar(
    (d) => darMoedasBeta(d, valor),
    (r) => `+${r.adicionadas.toLocaleString(lang())} moedas ` +
      `(saldo: ${r.moedas.toLocaleString(lang())}).`);
  campo('beta-dar-moedas')?.addEventListener('click',
    () => darMoedas(betaForm.moedas));
  app.querySelectorAll('[data-beta-moedas]').forEach((b) =>
    b.addEventListener('click',
      () => darMoedas(b.dataset.betaMoedas)));
  campo('beta-dar-pacotes')?.addEventListener('click', () => aplicar(
    (d) => darPacotesBeta(d, betaForm.colecaoPacotes,
      betaForm.pacotes),
    (r) => `+${r.adicionados} pacotes de ${
      nomeColecao(r.colecao)} guardados ` +
      `(${r.totalColecao} dessa coleção no total).`));
  campo('beta-dar-pacotes-todas')?.addEventListener('click',
    () => aplicar(
      (d) => darPacotesTodasColecoesBeta(d,
        colecoesComPacote().map((col) => col.id), betaForm.pacotes),
      (r) => `+${r.porColecao} pacotes de cada uma das ` +
        `${r.colecoes} coleções (${r.adicionados} no total) ` +
        'guardados.'));
  campo('beta-preparar-recomendado')?.addEventListener('click',
    () => aplicar(
      (d) => prepararColecaoRecomendadoBeta(
        d, decksCompetitivos, catalogs.en),
      (r) => `Coleção preparada p/ o Recomendado: quase o ` +
        `deck ${r.arquetipo} + ${r.substitutos} Treinadores ` +
        `substitutos (${r.totalCopias} cópias adicionadas). ` +
        'Agora vá em Decks > Auto-deck > Recomendado.'));
  campo('beta-desbloquear-lideres')?.addEventListener('click',
    () => aplicar(
      (d) => desbloquearLideresBeta(d, {
        tipo: betaForm.liderTipo,
        ateDificuldade: betaForm.liderDificuldade,
      }),
      (r) => `${r.tipos.length === TIPOS_LIDER.length
        ? 'Todos os líderes' : `Líder de ${
          rotuloTipo(r.tipos[0])}`} desbloqueado(s) até ${
        rotuloDificuldade(r.ateDificuldade)}.`));
  const darCartas = (itens) => aplicar(
    (d) => adicionarCartasBeta(d, itens, catalogs.en),
    (r) => {
      const partes = [];
      if (r.totalCopias) {
        partes.push(`${r.totalCopias} cópia(s) adicionada(s): ${
          r.adicionadas.map((i) =>
            `${nomeCarta(i.id)} (${i.id}) x${i.quantidade}`)
            .join(', ')}.`);
      }
      if (r.desconhecidas.length) {
        partes.push(`Id fora do catálogo, não entrou: ${
          r.desconhecidas.join(', ')}.`);
      }
      return partes.join(' ') || 'Nada foi adicionado.';
    });
  campo('beta-dar-carta')?.addEventListener('click', () =>
    darCartas([{ id: betaForm.cartaId.trim(),
      quantidade: betaForm.cartaQtd }]));

  // Busca: redesenha só a lista de resultados (não a tela
  // inteira), p/ o campo não perder o foco a cada tecla.
  const desenharResultados = () => {
    const caixa = campo('beta-resultados-carta');
    if (!caixa) return;
    const termo = betaForm.buscaCarta.trim();
    if (!termo) { caixa.innerHTML = ''; return; }
    const achadas = buscarCartasBeta(catalogs.en, termo, 20);
    caixa.innerHTML = achadas.length
      ? `<ul class="beta-resultados">${achadas.map((card) =>
        `<li><span><strong>${esc(nomeCarta(card.id))}</strong>
          <span class="meta">${esc(card.id)}${
            dados ? ` · tem ${collectionCount(dados.colecao,
              card.id)}` : ''}</span></span>
          <span class="beta-acoes">
            <button type="button" class="botao mini"
              data-beta-carta="${esc(card.id)}" data-beta-qtd="1"
              ${semCarreira}>+1</button>
            <button type="button" class="botao mini"
              data-beta-carta="${esc(card.id)}" data-beta-qtd="4"
              ${semCarreira}>+4</button>
            <button type="button" class="botao mini"
              data-beta-mao="${esc(card.id)}" ${semCarreira}>
              Pôr na mão</button>
          </span></li>`).join('')}</ul>`
      : '<p class="meta">Nenhuma carta encontrada.</p>';
    caixa.querySelectorAll('[data-beta-carta]').forEach((b) =>
      b.addEventListener('click', () => darCartas([{
        id: b.dataset.betaCarta, quantidade: b.dataset.betaQtd,
      }])));
    caixa.querySelectorAll('[data-beta-mao]').forEach((b) =>
      b.addEventListener('click', () => {
        betaForm.maoIds = `${betaForm.maoIds.trim()
          ? `${betaForm.maoIds.trim()}\n` : ''}${b.dataset.betaMao}`;
        const area = campo('beta-mao-ids');
        if (area) area.value = betaForm.maoIds;
        avisoBeta = `${nomeCarta(b.dataset.betaMao)} (${
          b.dataset.betaMao}) entrou na lista da mão preparada.`;
        const aviso = campo('beta-aviso');
        if (aviso) aviso.textContent = avisoBeta;
        else telaBetaTest();
      }));
  };
  campo('beta-busca-carta')?.addEventListener('input', (e) => {
    betaForm.buscaCarta = e.target.value;
    desenharResultados();
  });
  desenharResultados();

  campo('beta-mao-colecao')?.addEventListener('click', () => {
    const ids = [...new Set(interpretarIdsBeta(betaForm.maoIds))];
    if (!ids.length) {
      avisoBeta = 'Liste os ids das cartas primeiro.';
      telaBetaTest();
      return;
    }
    darCartas(ids.map((id) => ({ id, quantidade: 4 })));
  });
  campo('beta-batalha-mao')?.addEventListener('click', () => {
    const ids = interpretarIdsBeta(betaForm.maoIds);
    if (!ids.length) {
      avisoBeta = 'Liste os ids das cartas da mão primeiro.';
      telaBetaTest();
      return;
    }
    const atual = deckAtualJogavel();
    if (!atual?.jogavel) {
      avisoBeta = 'Deck ativo não jogável na Carreira — escolha ' +
        'um deck válido (e com as cartas) em Decks primeiro.';
      telaBetaTest();
      return;
    }
    avisoBeta = '';
    iniciarBatalha('teste', {
      deckJogador: JSON.parse(JSON.stringify(atual.deck.cartas)),
      dificuldade: 'facil', tipo: 'aleatorio',
      maoPreparadaBeta: ids,
    });
  });
}

// Entrar num cenário de batalha teste: restaura uma cópia do
// snapshot imutável pelo mesmo caminho do continuar batalha
// (restaurarPartida), mas a batalha viva nasce como 'teste',
// sem batalhaId e sem arquivo de carreira — nenhum checkpoint
// é gravado (a batalha salva de verdade fica intacta), a
// finalização não credita recompensa/histórico/medalha/
// progresso e a vitrine nasce já trocada. Sair/acabar/reiniciar
// descarta a cópia; o snapshot em memória (determinístico)
// continua o mesmo p/ retestar.
function iniciarCenarioBeta(cenarioId) {
  if (!carreiraAtual) {
    avisoBeta = 'Abra uma carreira beta primeiro.';
    if (telaAtual === 'betaTest') telaBetaTest();
    else irPara('betaTest');
    return;
  }
  const chave = `${cenarioId}:${betaForm.cenarioLiderTipo}`;
  let snapshot = snapshotsCenariosBeta.get(chave);
  if (!snapshot) {
    snapshot = criarSnapshotCenarioBeta(cenarioId, {
      cards: catalogs.en, effects: efeitos, markers: marcadores,
      decksIniciais, colecoes: colecoesComPacote(),
      nomeJogador: nomeJogador(),
      tipoLider: betaForm.cenarioLiderTipo,
      versaoJogo: tr('version'),
    });
    if (snapshot) snapshotsCenariosBeta.set(chave, snapshot);
  }
  const r = snapshot && restaurarSnapshotCenarioBeta(snapshot, {
    cards: catalogs.en, effects: efeitos, markers: marcadores,
    idsConhecidos: idsConhecidosCatalogo(),
    versaoAtual: tr('version'),
  });
  if (!r?.ok) {
    avisoBeta = 'Não foi possível montar o cenário' +
      (r?.erro ? ` (${r.erro})` : '') + ' — nada foi alterado.';
    if (telaAtual === 'betaTest') telaBetaTest();
    else irPara('betaTest');
    return;
  }
  fecharModal();
  popupColecaoMudou = false;
  registroAberto = false; // Registro reabre fechado, como sempre
  r.state.jogadores[0].nome = nomeJogador();
  batalha = {
    state: r.state, tipoBatalha: 'teste',
    meta: { ...r.meta, semRecompensa: true,
      tipoBatalha: 'teste' },
    batalhaId: null, carreiraArquivo: null,
    recompensaAplicada: false, recompensa: null,
    recompensaSalva: false, erroSalvarRecompensa: false,
    finalizando: null, tentativasFinalizar: 0, timerRevisao: null,
    selecaoMao: null, escolhaUI: null, arrastando: null,
    modoAlvo: null, suprimirClique: false, iaJogando: false,
    destaqueUid: null, geracao: proximaGeracaoBatalha(),
    moedaFace: r.moedaFace || sortearMoedaPartida(),
    animSnapshot: null,
    // Meio de partida: moeda inicial não gira ao entrar.
    moedaInicialAnimada: true, moedaInicialRevelada: true,
    animacaoAte: 0, animacoesAtivas: [], mascaraPromocaoUid: null,
    filaAnimCartas: [], animCartasAtuais: [],
    animCartasRodando: false, animCartasAte: 0,
    // Cenário não consome save: vitrine da loja não troca.
    vitrineTrocada: true,
    motivoNoRegistro: false, recompensaNoRegistro: false,
  };
  avisoBeta = '';
  irPara('batalha');
}

// ---------- Histórico, revanche e copiar deck (v0.11) ----------
// Copiar deck do oponente (histórico ou rival): sempre ativo, mesmo
// sem ter as cartas — incompleto de posse fica não jogável na
// Carreira, com faltantes/desejadas (v0.11). Nasce sem auto.
function copiarDeckParaJogador(cartas, nome, opcoes = {}) {
  const dados = carreiraAtual.dados;
  const copia = JSON.parse(JSON.stringify(cartas || []));
  // v0.16.3: capa tenta o Pokémon principal/ás do deck (ex.: Mega
  // Venusaur), pelo arquétipo/nome, frequência e cópias; sem
  // principal conhecido, capaDoDeck mantém o fallback atual.
  const capa = capaPrincipalCopiada(copia, catalogs.en || {}, {
    arquetipo: opcoes.arquetipo || nome,
    listasArquetipo: opcoes.listasArquetipo || [],
  });
  dados.decksCarreira.push(normalizarAutoDeck({
    id: `deck-${Date.now().toString(36)}`,
    nome,
    cartas: copia,
    energiasAuto: [],
    capa,
  }));
  return persistirCarreira();
}
function copiarDeckDoHistorico(entrada) {
  const nome = `${tr('deckOponenteTitulo')} — ${entrada.tipoOponente
    ? rotuloTipo(entrada.tipoOponente) : tr('batalhaContraIA')}` +
    (entrada.dificuldade ? ` (${rotuloDificuldade(entrada.dificuldade)})` : '');
  avisoHistorico = ''; // feedback é o toast (v0.16.2)
  return copiarDeckParaJogador(entrada.deckOponente, nome,
    { arquetipo: entrada.nomeOponente || nome });
}
function telaHistorico() {
  if (!carreiraAtual) return irPara('carreira');
  const dados = carreiraAtual.dados;
  // Normalização já filtra entrada inválida; a guarda aqui é só
  // p/ histórico mexido em memória nunca derrubar a tela.
  const historico = [...(dados.historicoBatalhas || [])]
    .filter((h) => h && typeof h === 'object').reverse();
  const atual = deckAtualJogavel();
  const desejadas = desejadasAtual();
  desenharApp(`<div class="painel"><h2>${esc(tr('historicoBatalhas'))}</h2>
    ${avisoHistorico ? `<p class="aviso">${esc(avisoHistorico)}</p>` : ''}
    ${historico.length ? `<div class="historico-lista">${historico.map((h, idx) => {
      const temDeck = Array.isArray(h.deckOponente) && h.deckOponente.length;
      const data = h.data ? new Date(h.data) : null;
      const dataTexto = data && !Number.isNaN(data.getTime())
        ? data.toLocaleString(lang()) : '';
      return `<div class="carreira-item"><div>
        <strong>${esc(h.nomeOponente || tr('batalhaContraIA'))}</strong>
        <div class="meta">${esc(tr(h.vitoria ? 'vitoria' : 'derrota'))}
          ${h.dificuldade ? `• ${esc(rotuloDificuldade(h.dificuldade))}` : ''}
          ${h.tipoOponente ? `• ${esc(rotuloTipo(h.tipoOponente))}` : ''}
          ${h.colecaoTema ? `• ${esc(tr('temaColecao', { colecao: nomeColecao(h.colecaoTema) }))}` : ''}
          ${dataTexto ? `• ${esc(dataTexto)}` : ''}</div>
        ${h.recompensa ? `<div class="meta">${h.recompensa.moedas} ${esc(tr('coins'))}` +
          `${h.recompensa.pacotes ? esc(tr('recompensaPacote', { n: h.recompensa.pacotes })) : ''}` +
          `${h.recompensa.promoId ? esc(tr('recompensaPromoRecebida',
            { nome: nomeCarta(h.recompensa.promoId) })) : ''}` +
          `${h.recompensa.cartaOponenteId
            ? esc(tr('recompensaCartaOponenteRecebida',
                { nome: nomeCarta(h.recompensa.cartaOponenteId) })) : ''}</div>` : ''}
      </div><div style="display:flex;gap:8px;flex-wrap:wrap">
        ${temDeck ? `<button class="botao" data-hist-ver="${idx}">${esc(tr('verDeckOponente'))}</button>
        <button class="botao" data-hist-copiar="${idx}">${esc(tr('copiarDeck'))}</button>
        <button class="botao destaque" data-hist-revanche="${idx}"
          ${atual?.jogavel ? '' : 'disabled'}>${esc(tr('enfrentarNovamente'))}</button>` : ''}
      </div></div>
      ${historicoDeckAberto === h && temDeck
        ? `<div class="grade-cartas">${h.deckOponente.map((e) =>
            cartaTileHtml(e.id, {
              coracao: iconesCartaHtml(e.id, desejadas),
              extra: `<div class="meta">×${e.quantidade}</div>` })).join('')}</div>`
        : ''}`;
    }).join('')}</div>`
      : `<p class="aviso">${esc(tr('semHistorico'))}</p>`}
    <div style="margin-top:14px"><button class="botao" data-voltar-carreira>${esc(tr('voltar'))}</button></div>
  </div>`);
  ligarTilesCarta();
  ligarCoracoes(() => telaHistorico());
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  app.querySelectorAll('[data-hist-ver]').forEach((b) =>
    b.addEventListener('click', () => {
      const entrada = historico[Number(b.dataset.histVer)];
      historicoDeckAberto = historicoDeckAberto === entrada
        ? null : entrada;
      telaHistorico();
    }));
  app.querySelectorAll('[data-hist-copiar]').forEach((b) =>
    b.addEventListener('click', async () => {
      await copiarDeckDoHistorico(historico[Number(b.dataset.histCopiar)]);
      telaHistorico();
      mostrarFeedback(tr('deckCopiado'));
    }));
  app.querySelectorAll('[data-hist-revanche]').forEach((b) =>
    b.addEventListener('click', () =>
      iniciarRevanche(historico[Number(b.dataset.histRevanche)])));
}

// ---------- Biblioteca competitiva (v0.12, menu próprio) ----------
// Arquétipos agrupados (melhor colocação primeiro), listas com
// jogador/torneio/data/colocação e lista aberta com o deck inteiro
// em grade estilo catálogo, faltantes marcadas na própria carta
// (sem botão separado de faltantes — decisão dele). Enfrentar usa
// o deck das batalhas atual; Copiar cria deck dele sempre ativo,
// mesmo incompleto de posse (desejadas, como copiar do histórico).
// Sem carreira dá p/ ver/atualizar/exportar; Enfrentar/Copiar/
// Importar ficam desabilitados com o motivo escrito na tela.
async function aoAtualizarListasCompetitivas() {
  if (atualizandoCompetitivos) return;
  atualizandoCompetitivos = true;
  avisoCompetitivo = tr('atualizandoListas');
  telaCompetitivos();
  try {
    const resultado = await atualizarListasCompetitivas();
    avisoCompetitivo = resultadoAtualizacaoCompetitiva(resultado);
  } catch (e) {
    // Causa de verdade (v0.12.4), biblioteca atual intacta: shell
    // antigo, rede que não completou, fonte com erro ou resposta
    // inesperada — com o detalhe cru no fim p/ diagnóstico.
    const chave = {
      'shell-antigo': 'atualizacaoShellAntigo',
      rede: 'atualizacaoFalhouRede',
      fonte: 'atualizacaoFalhouFonte',
      resposta: 'atualizacaoFalhouResposta',
    }[e?.tipoAtualizacao] || 'atualizacaoFalhou';
    avisoCompetitivo = tr(chave) + (e?.detalheAtualizacao
      ? ` (${e.detalheAtualizacao})` : '');
  } finally {
    atualizandoCompetitivos = false;
    if (telaAtual === 'competitivos') telaCompetitivos();
  }
}
function abrirModalImportarDecklist() {
  if (!carreiraAtual) return;
  abrirModal(`
    <div class="competitivo-modal-corpo">
      <h2>${esc(tr('importarTitulo'))}</h2>
      <label>${esc(tr('importarNomeDeck'))}
        <input type="text" id="importar-nome" maxlength="40"
          placeholder="${esc(tr('deckImportadoNome'))}"></label>
      <label>${esc(tr('importarColar'))}
        <textarea id="importar-texto" rows="12" spellcheck="false"></textarea></label>
      <div id="importar-resultado"></div>
      <div class="competitivos-acoes">
        <button class="botao destaque" id="importar-confirmar">${esc(tr('importarBotao'))}</button>
        <button class="botao" id="importar-fechar">${esc(tr('close'))}</button>
      </div>
    </div>`, 'competitivo-modal');
  document.getElementById('importar-fechar').onclick = fecharModal;
  document.getElementById('importar-confirmar').onclick = async (e) => {
    const botao = e.currentTarget;
    botao.disabled = true;
    try {
      // Nomes em qualquer língua do jogo resolvem: carrega os 6
      // catálogos locais antes de importar (em paralelo; os que
      // faltam baixam e ficam no cache de uso do SW).
      await Promise.all(LANGUAGES.map(({ code }) =>
        carregarCatalogo(code)));
      const resultado = avaliarImportacaoDecklist(importarDecklistTexto(
        document.getElementById('importar-texto').value, catalogs));
      if (!resultado.ok) {
        // Nada salvo, nada descartado em silêncio: linhas não
        // resolvidas listadas e o modal continua aberto p/ corrigir.
        document.getElementById('importar-resultado').innerHTML = `
          <p class="aviso editor-erro">${iconeHtml('alerta')} ${esc(tr('importarInvalido'))}</p>
          ${resultado.naoResolvidas.length ? `<p class="aviso">${esc(tr('importarNaoResolvidas'))}</p>
          <ul class="faltantes-lista meta">${resultado.naoResolvidas.map((n) =>
            `<li>${esc(n.texto || String(n))}</li>`).join('')}</ul>` : ''}`;
        return;
      }
      const nome = document.getElementById('importar-nome').value.trim() ||
        tr('deckImportadoNome');
      await copiarDeckParaJogador(resultado.cartas, nome);
      const faltam = [...faltantesPorIdCompetitivo(resultado.cartas,
        carreiraAtual.dados.colecao).values()]
        .reduce((soma, f) => soma + f.faltam, 0);
      avisoCompetitivo = '';
      fecharModal();
      telaCompetitivos();
      mostrarFeedback(tr('deckImportado') + (faltam
        ? ` ${tr('faltamCartasDeck', { n: faltam })}` : ''));
    } finally {
      botao.disabled = false;
    }
  };
}
function abrirModalExportarDecklist(cartas) {
  const texto = exportarDecklistTexto(cartas, catalogs, { lingua: 'en' });
  abrirModal(`
    <div class="competitivo-modal-corpo">
      <h2>${esc(tr('exportarTitulo'))}</h2>
      <textarea id="exportar-texto" rows="14" readonly spellcheck="false">${esc(texto)}</textarea>
      <div class="competitivos-acoes">
        <button class="botao destaque" id="exportar-copiar">${esc(tr('copiarTexto'))}</button>
        <button class="botao" id="exportar-fechar">${esc(tr('close'))}</button>
        <span class="aviso" id="exportar-status"></span>
      </div>
    </div>`, 'competitivo-modal');
  document.getElementById('exportar-fechar').onclick = fecharModal;
  document.getElementById('exportar-copiar').onclick = async () => {
    const area = document.getElementById('exportar-texto');
    area.select();
    try { await navigator.clipboard.writeText(area.value); }
    catch { document.execCommand?.('copy'); }
    document.getElementById('exportar-status').textContent =
      tr('textoCopiado');
    mostrarFeedback(tr('textoCopiado'));
  };
}
async function telaCompetitivos() {
  await garantirCatalogos();
  if (telaAtual !== 'competitivos') return;
  const atual = deckAtualJogavel();
  const aberta = decksCompetitivos.find(
    (l) => l.id === competitivoAberto) || null;
  if (competitivoAberto && !aberta) competitivoAberto = null;
  const cabecalho = `<div class="titulo-com-botao">
      <h2>${esc(tr('decksCompetitivos'))}</h2>
      <button class="botao" id="atualizar-listas"
        ${atualizandoCompetitivos ? 'disabled' : ''}>${esc(tr(
          atualizandoCompetitivos ? 'atualizandoListas' : 'atualizarListas'))}</button>
      <button class="botao" id="importar-decklist"
        ${carreiraAtual ? '' : 'disabled'}>${esc(tr('importarDeckTexto'))}</button>
    </div>
    ${avisoCompetitivo ? `<p class="aviso" role="status">${esc(avisoCompetitivo)}</p>` : ''}
    ${carreiraAtual ? '' : `<p class="aviso">${esc(tr('precisaCarreiraCompetitivo'))}</p>`}`;
  if (aberta) {
    const jogavel = listaCompetitivaJogavel(aberta);
    const faltantes = faltantesPorIdCompetitivo(aberta.cartas,
      carreiraAtual?.dados.colecao || null);
    const totalFaltam = [...faltantes.values()]
      .reduce((soma, f) => soma + f.faltam, 0);
    const posse = carreiraAtual ? posseListaCompetitiva(aberta.cartas,
      { cardsById: catalogs.en, colecao: carreiraAtual.dados.colecao })
      : null;
    const desejadas = desejadasAtual();
    const motivoEnfrentar = !carreiraAtual
      ? tr('precisaCarreiraCompetitivo')
      : !jogavel ? tr('listaAguardando')
      : !atual?.jogavel ? tr('precisaDeckJogavelCompetitivo') : '';
    desenharApp(`<div class="painel">${cabecalho}
      <h3>${esc(aberta.arquetipo)}
        <span class="selo padrao">${esc(tr('colocacao', { n: aberta.colocacao }))}</span>
        ${jogavel ? '' : `<span class="selo aguardando">${esc(tr('aguardandoSuporte'))}</span>`}</h3>
      <div class="meta">${esc(tr('fonteLista', {
        jogador: aberta.jogador, torneio: aberta.torneio,
        data: fmtData(aberta.data) }))}</div>
      ${jogavel ? '' : `<p class="aviso editor-erro">${iconeHtml('alerta')} ${esc(tr('listaAguardando'))}</p>
        ${aberta.naoResolvidas?.length ? `<p class="aviso">${esc(tr('importarNaoResolvidas'))}</p>
        <ul class="faltantes-lista meta">${aberta.naoResolvidas.map((n) =>
          `<li>${esc(n.texto || String(n))}</li>`).join('')}</ul>` : ''}`}
      ${posse ? `<p class="aviso posse-linha">${barraPosseHtml(posse.percentual)} ${esc(tr('posseLista', { n: posse.percentual }))}${totalFaltam ? ` • ${esc(tr('faltamCartasDeck', { n: totalFaltam }))}` : ''}</p>` : ''}
      <div class="competitivos-acoes">
        <button class="botao destaque" id="competitivo-enfrentar"
          ${motivoEnfrentar ? 'disabled' : ''}>${esc(tr('enfrentar'))}</button>
        ${competitivoCopiadoId === aberta.id ? '' : `<button class="botao" id="competitivo-copiar"
          ${carreiraAtual ? '' : 'disabled'}>${esc(tr('copiarParaMeusDecks'))}</button>`}
        <button class="botao" id="competitivo-exportar">${esc(tr('exportarDeckTexto'))}</button>
        <button class="botao" id="competitivo-voltar">${esc(tr('voltarListasCompetitivas'))}</button>
      </div>
      ${motivoEnfrentar ? `<p class="aviso">${esc(motivoEnfrentar)}</p>`
        : atual?.deck ? `<p class="aviso">${esc(tr('deckEmUso'))}: ${esc(atual.deck.nome)}</p>` : ''}
      <div class="grade-cartas">${aberta.cartas.map((e) => {
        const falta = faltantes.get(e.id);
        return cartaTileHtml(e.id, {
          classe: falta ? 'carta-desejada' : '',
          coracao: iconesCartaHtml(e.id, desejadas, { cadeado: true }),
          extra: `<div class="meta">×${e.quantidade}${falta
            ? ` • ${falta.possuidas}/${falta.noDeck}` : ''}</div>
            ${falta ? `<div class="meta"><span class="selo desejada">${iconeHtml('coracao')} ${esc(tr('faltamCopias', { n: falta.faltam }))}</span></div>` : ''}`,
        });
      }).join('')}</div>
    </div>`);
    ligarTilesCarta();
    ligarCoracoes(() => telaCompetitivos());
    ligarCadeados(() => telaCompetitivos());
    document.getElementById('competitivo-voltar').onclick = () => {
      competitivoAberto = null;
      competitivoCopiadoId = null; // voltar p/ a lista: botão volta
      // Volta p/ onde estava na biblioteca (v0.16.1), não p/ o topo
      // nem p/ a posição rolada dentro da lista.
      restaurarScrollProximoDesenho(scrollBibliotecaCompetitivos);
      scrollBibliotecaCompetitivos = null;
      telaCompetitivos();
    };
    document.getElementById('competitivo-enfrentar').onclick = () =>
      iniciarBatalhaCompetitivo(aberta);
    const botaoCopiarCompetitivo =
      document.getElementById('competitivo-copiar');
    if (botaoCopiarCompetitivo) botaoCopiarCompetitivo.onclick =
      async () => {
        // c15: cópia em outra arte entra com o id possuído, p/ o
        // deck copiado nascer jogável quando a posse é 100%.
        await copiarDeckParaJogador(cartasListaComArtesPossuidas(
          aberta.cartas, { cardsById: catalogs.en,
            colecao: carreiraAtual.dados.colecao }),
          `${aberta.arquetipo} — ${aberta.jogador}`, {
            arquetipo: aberta.arquetipo,
            listasArquetipo: decksCompetitivos.filter(
              (l) => l.arquetipo === aberta.arquetipo),
          });
        avisoCompetitivo = '';
        // Feedback dele (v0.16.3): sem toast/tooltip aqui — o
        // botão desaparece; sair e voltar p/ a lista o traz de
        // volta. Os outros copiar (rival/histórico) mantêm o toast.
        competitivoCopiadoId = aberta.id;
        telaCompetitivos();
      };
    document.getElementById('competitivo-exportar').onclick = () =>
      abrirModalExportarDecklist(aberta.cartas);
  } else {
    // % de cartas que ele já tem (v0.12.4), por lista; arquétipo
    // mostra a melhor %. Sem carreira, sem % (coleção não existe).
    const possePorId = carreiraAtual ? new Map(decksCompetitivos.map(
      (lista) => [lista.id, posseListaCompetitiva(lista.cartas,
        { cardsById: catalogs.en,
          colecao: carreiraAtual.dados.colecao })])) : null;
    const grupos = ordenarGruposCompetitivos(
      agruparPorArquetipo(decksCompetitivos), possePorId,
      ordenarCompetitivosPorPosse);
    const desejadas = desejadasAtual();
    // Principais do arquétipo (v0.13): núcleo (maioria das listas)
    // vs ajuste, % só do núcleo e deck-base do que ele já tem.
    const principaisHtml = (grupo) => {
      if (competitivoPrincipaisAberto !== grupo.id) return '';
      const principais = cartasPrincipaisArquetipo(grupo.listas,
        { cardsById: catalogs.en });
      const tile = (pr) => {
        const basica = ENERGIAS_BASICAS.includes(pr.id);
        // c15: outra arte da mesma carta conta como possuída.
        const possuidas = basica ? pr.copiasRecomendadas
          : posseListaCompetitiva(
            [{ id: pr.id, quantidade: pr.copiasRecomendadas }],
            { cardsById: catalogs.en,
              colecao: carreiraAtual?.dados.colecao }).possuidas;
        const faltam = Math.max(0, pr.copiasRecomendadas - possuidas);
        return cartaTileHtml(pr.id, {
          classe: faltam ? 'carta-desejada' : '',
          coracao: iconesCartaHtml(pr.id, desejadas, { cadeado: true }),
          extra: `<div class="meta">${esc(tr('principaisFrequencia',
              { n: pr.listasPresente, total: pr.totalListas }))}
              • ${esc(tr('copiasRecomendadas', { n: pr.copiasRecomendadas }))}</div>
            ${carreiraAtual ? `<div class="meta">${possuidas}/${pr.copiasRecomendadas}${faltam
              ? ` • <span class="selo desejada">${iconeHtml('coracao')} ${esc(tr('faltamCopias', { n: faltam }))}</span>` : ''}</div>` : ''}`,
        });
      };
      const secao = (chave, itens) => itens.length
        ? `<h4>${esc(tr(chave))}</h4><div class="grade-cartas">${itens.map(tile).join('')}</div>`
        : '';
      return `<div class="principais-arquetipo">
        ${secao('nucleoArquetipo', principais.filter((x) => x.nucleo))}
        ${secao('ajusteArquetipo', principais.filter((x) => !x.nucleo))}
        <div class="competitivos-acoes">
          <button class="botao destaque" data-deck-base="${esc(grupo.id)}"
            ${carreiraAtual ? '' : 'disabled'}>${esc(tr('montarDeckBase'))}</button>
        </div></div>`;
    };
    desenharApp(`<div class="painel">${cabecalho}
      ${possePorId ? `<p class="aviso"><label><input type="checkbox"
        id="ordenar-posse" ${ordenarCompetitivosPorPosse ? 'checked' : ''}>
        ${esc(tr('ordenarPorPosse'))}</label></p>` : ''}
      ${grupos.length ? grupos.map((grupo) => {
        const posseNucleo = carreiraAtual
          ? posseNucleoArquetipo(grupo.listas, { cardsById: catalogs.en,
              colecao: carreiraAtual.dados.colecao }) : null;
        return `
      <section class="arquetipo-grupo">
        <h3>${esc(grupo.nome)}
          <span class="meta">${esc(tr('listasDoArquetipo', { n: grupo.listas.length }))}
          ${grupo.melhor ? `• ${esc(tr('melhorColocacao', { n: grupo.melhor }))}` : ''}
          ${grupo.melhorPosse !== null && grupo.melhorPosse !== undefined
            ? `• ${esc(tr('melhorPosseArquetipo', { n: grupo.melhorPosse }))}` : ''}</span>
          <button class="botao mini" data-principais="${esc(grupo.id)}">${esc(tr('cartasPrincipais'))}</button></h3>
        ${grupo.melhorPosse !== null && grupo.melhorPosse !== undefined
          ? `<p class="aviso posse-linha">${barraPosseHtml(grupo.melhorPosse)} ${esc(tr('melhorPosseArquetipo', { n: grupo.melhorPosse }))}${posseNucleo
            ? ` • ${barraPosseHtml(posseNucleo.percentual)} ${esc(tr('posseNucleo', { n: posseNucleo.percentual }))}` : ''}</p>` : ''}
        ${principaisHtml(grupo)}
        <div class="historico-lista">${grupo.listas.map((lista) => {
          const jogavel = listaCompetitivaJogavel(lista);
          return `<div class="carreira-item"><div>
            <strong>${esc(lista.jogador)}</strong>
            <span class="selo padrao">${esc(tr('colocacao', { n: lista.colocacao }))}</span>
            ${jogavel ? '' : `<span class="selo aguardando">${esc(tr('aguardandoSuporte'))}</span>`}
            <div class="meta">${esc(lista.torneio)} • ${esc(fmtData(lista.data))}</div>
            ${possePorId ? `<div class="meta posse-linha">${barraPosseHtml(possePorId.get(lista.id)?.percentual ?? 0)} ${esc(tr('posseLista', { n: possePorId.get(lista.id)?.percentual ?? 0 }))}</div>` : ''}
            ${jogavel ? '' : `<div class="meta">${esc(tr('listaAguardando'))}</div>`}
          </div>
          <button class="botao" data-competitivo-ver="${esc(lista.id)}">${esc(tr('verDeck'))}</button>
          </div>`;
        }).join('')}</div>
      </section>`; }).join('')
        : `<p class="aviso">${esc(tr('semListasCompetitivas'))}</p>`}
    </div>`);
    const chkPosse = document.getElementById('ordenar-posse');
    if (chkPosse) chkPosse.onchange = () => {
      ordenarCompetitivosPorPosse = chkPosse.checked;
      telaCompetitivos();
    };
    app.querySelectorAll('[data-competitivo-ver]').forEach((b) =>
      b.addEventListener('click', () => {
        competitivoAberto = b.dataset.competitivoVer;
        competitivoCopiadoId = null; // visita nova: botão presente
        avisoCompetitivo = '';
        // Abrir a lista é subtela: começa no topo dela (v0.16.1);
        // a posição da biblioteca fica guardada p/ o voltar. Dentro
        // da lista, coração/cadeado preservam a posição (relato dele).
        scrollBibliotecaCompetitivos = capturarScrolls(app);
        forcarTopoProximoDesenho();
        telaCompetitivos();
      }));
    ligarTilesCarta();
    ligarCoracoes(() => telaCompetitivos());
    ligarCadeados(() => telaCompetitivos());
    app.querySelectorAll('[data-principais]').forEach((b) =>
      b.addEventListener('click', () => {
        competitivoPrincipaisAberto =
          competitivoPrincipaisAberto === b.dataset.principais
            ? null : b.dataset.principais;
        telaCompetitivos();
      }));
    app.querySelectorAll('[data-deck-base]').forEach((b) =>
      b.addEventListener('click', async () => {
        const grupo = grupos.find((g) => g.id === b.dataset.deckBase);
        if (!grupo || !carreiraAtual) return;
        const cartas = deckBaseDoNucleo(grupo.listas, {
          cardsById: catalogs.en,
          colecao: carreiraAtual.dados.colecao,
        });
        await copiarDeckParaJogador(cartas,
          tr('deckBaseNome', { arquetipo: grupo.nome }), {
            arquetipo: grupo.nome,
            listasArquetipo: grupo.listas,
          });
        const deck = carreiraAtual.dados.decksCarreira.at(-1);
        avisoCompetitivo = '';
        editorDeck = normalizarAutoDeck(JSON.parse(JSON.stringify(deck)));
        editorDeckOriginal = JSON.parse(JSON.stringify(editorDeck));
        irPara('editorDeck');
        mostrarFeedback(tr('deckBaseCriado',
          { n: deckTotal(deck.cartas) }));
      }));
  }
  document.getElementById('atualizar-listas').onclick =
    aoAtualizarListasCompetitivas;
  document.getElementById('importar-decklist').onclick =
    abrirModalImportarDecklist;
}

// ---------- Pacotes, coleção, venda e decks da Carreira (v0.3) ----------
function cartaTileHtml(id, { variante = 'normal', extra = '', classe = '', coracao = '' } = {}) {
  const loc = cartaLocalizada(id)?.card;
  const img = imagemCarta(loc, 'low');
  return `<div class="carta ${classe}" data-carta-id="${esc(id)}" data-variante="${esc(variante)}">
    <div class="carta-img-wrap">
      ${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(nomeCarta(id))}">` : ''}
      ${brilhoHtml(variante)}${coracao}
    </div>
    <div class="nome">${esc(nomeCarta(id))} ${seloSemSuporteHtml(id)}</div>
    <div class="meta">${esc(id)} • ${esc(textoRaridade(loc))}</div>
    ${variante !== 'normal' ? `<div class="meta variante-${variante}">${esc(tr(variante === 'foil' ? 'varianteFoil' : 'varianteReverse'))}</div>` : ''}
    ${extra}
  </div>`;
}
function ligarTilesCarta(raiz = app) {
  raiz.querySelectorAll('[data-carta-id]').forEach((el) =>
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      detalheCarta(el.dataset.cartaId, null,
        { tipo: 'variante', variante: el.dataset.variante || 'normal' });
    }));
}

function telaPacotes() {
  if (!carreiraAtual) return irPara('carreira');
  const dados = carreiraAtual.dados;
  const c = dados.carreira;
  // Loja (v0.15.0, mockup v2 aprovado): avulsas no topo, título
  // "Pacotes" acima dos pacotes inteiros e mais altos, scroll
  // vertical da tela e UM botão por pacote — guardado só "Abrir
  // (x)" (vermelho), sem guardado só "Comprar (preço)" (azul).
  const guardadosDe = (colecao) => (c.pacotes || [])
    .filter((p) => p.colecao === colecao)
    .reduce((soma, p) => soma + Math.max(0, p.quantidade || 0), 0);
  // Pacote guardado de coleção fora da loja (30th-c desde a v0.7,
  // promo se um dia entrar no save) também ganha tile, só com
  // Abrir — sem isso ele contava no "Abrir pacotes (x)" do topo
  // mas não tinha como ser aberto (auditoria v0.12.1). Coleção
  // fora da loja sem pacote guardado continua fora da tela.
  const colecoesDaTela = [
    ...colecoesComPacote(),
    ...colecoes.filter((col) => !isPackSet(col.id) &&
      guardadosDe(col.id) > 0),
  ];
  // Loja de avulsas (v0.13): 6 cartas na mesma tela, só cartas e
  // preços (loja.js). Primeira vitrine ao abrir; persiste no save.
  const { vitrine, sorteou } = garantirVitrine(dados, {
    cardsById: catalogs.en, listasCompetitivas: decksCompetitivos,
  });
  if (sorteou) persistirCarreira();
  const desejadas = desejadasAtual();
  const avulsasHtml = `<h2>${esc(tr('lojaAvulsasTitulo'))}</h2>
    <div class="grade-cartas vitrine-avulsas">${vitrine.map((id, indice) => {
      if (!id || !catalogs.en[id]) {
        return '<div class="carta espaco-vazio" aria-hidden="true"></div>';
      }
      const preco = precoAvulsa(catalogs.en[id]);
      return cartaTileHtml(id, {
        classe: desejadas.todas.has(id) ? 'carta-desejada' : '',
        coracao: iconesCartaHtml(id, desejadas, { cadeado: true }),
        extra: `<div class="acoes-carta"><button type="button"
          class="botao loja-acao loja-avulsa-comprar" data-comprar-avulsa="${indice}"
          ${c.moedas >= preco ? '' : 'disabled'}>${esc(tr('comprarX', { n: preco }))}</button></div>`,
      });
    }).join('')}</div>`;
  // v0.14.1 (desenho dele): sem título geral da página — "Cartas
  // avulsas" no topo com as 6 avulsas, depois "Pacotes" logo acima
  // da lista de pacotes. Sem a linha de moedas (já ficam no topo).
  desenharApp(`<div class="painel">
    ${avulsasHtml}
    <h2>${esc(tr('pacotesTitulo'))}</h2>
    <div class="loja-pacotes">
      ${colecoesDaTela.map((col) => {
        const preco = packPrice(col.id);
        const guardados = guardadosDe(col.id);
        const naLoja = isPackSet(col.id);
        return `<div class="loja-pacote ${guardados > 0 ? 'tem-pacote' : ''}"
            data-pacote-colecao="${esc(col.id)}">
          ${temArtePacote(col.id) ? `<img src="${esc(packArtUrl(col.id, lang()))}" alt="${esc(nomeColecao(col.id))}" loading="lazy">` : ''}
          <strong>${esc(nomeColecao(col.id))}</strong>
          <div class="loja-acoes">
            ${guardados > 0
              ? `<button type="button" class="botao loja-acao loja-abrir"
                  data-abrir-pacote-colecao="${esc(col.id)}">
                  ${esc(tr('abrirPacoteX', { n: guardados }))}</button>`
              : naLoja
                ? `<button type="button" class="botao destaque loja-acao"
                    data-comprar-pacote-colecao="${esc(col.id)}" ${c.moedas >= preco ? '' : 'disabled'}>
                    ${esc(tr('comprarX', { n: preco }))}</button>`
                : ''}
          </div>
        </div>`;
      }).join('')}
    </div>
    <div style="margin-top:14px"><button class="botao" data-voltar-carreira>${esc(tr('voltar'))}</button></div>
  </div>`);
  ligarTilesCarta();
  ligarCoracoes(() => telaPacotes());
  ligarCadeados(() => telaPacotes());
  app.querySelectorAll('[data-comprar-avulsa]').forEach((b) =>
    b.addEventListener('click', () => {
      const indice = Number(b.dataset.comprarAvulsa);
      const id = vitrine[indice];
      if (!id || !catalogs.en[id]) { telaPacotes(); return; }
      // Confirmação nomeando carta e preço (auditoria seção 2):
      // clique acidental não debita, como já era na venda.
      mostrarModalConfirmar({
        titulo: tr('confirmarCompraTitulo'),
        botao: tr('confirmarCompraBotao'),
        texto: tr('confirmarCompraTexto', { nome: nomeCarta(id),
          n: precoAvulsa(catalogs.en[id]) }),
        aoConfirmar: async () => {
          const r = comprarAvulsa(dados, indice,
            { cardsById: catalogs.en });
          if (!r.ok) { telaPacotes(); return; }
          marcarRivalPendente('avulsa');
          await persistirCarreira();
          telaPacotes();
        },
      });
    }));
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  // Abre 1 pacote guardado da coleção (qualquer origem, inclusive
  // 30th-c guardado de antes — ele só não aparece mais na loja).
  const abrirGuardado = async (colecao) => {
    const entrada = (c.pacotes || []).find((p) =>
      p.colecao === colecao && p.quantidade > 0);
    if (!entrada) return false;
    // Abre antes de decrementar: colecao desconhecida/vazia gera
    // pacote vazio e o guardado nao pode sumir sem cartas.
    const itens = openPack({ cardsById: catalogs.en, setId: colecao });
    if (!itens.length) return false;
    entrada.quantidade -= 1;
    c.pacotes = c.pacotes.filter((p) => p.quantidade > 0);
    const resultado = addToCollection(dados.colecao, itens);
    dados.colecao = resultado.colecao;
    ultimoPacote = {
      colecao,
      itens: itens.map((item) => ({ ...item, nova: resultado.novas.includes(item.id) })),
    };
    // Rival espelhado: abre pacote da mesma coleção, cartas
    // diferentes; excedentes acima de 4 ficam para troca e o deck
    // dele é reconstruído do inventário (v0.10).
    if (c.rival) {
      const itensRival = openPack({ cardsById: catalogs.en, setId: colecao });
      const rr = registrarPacoteRival(c.rival,
        { itens: itensRival, colecao },
        { cardsById: catalogs.en, efeitos,
          contexto: contextoRival('pacote'),
          adiarReavaliacao: true });
      c.rival = { ...rr.rival, nome: profile.configuracoes.nomeRival };
    }
    await persistirCarreira();
    // v0.15.1 (print dele): o pacote abre em modal próprio, não
    // mais como painel em cima do resto da loja. A loja redesenha
    // atrás (moedas/pacotes guardados atualizados) na mesma
    // posição de scroll (desenharApp, v0.16.1), e fechar o modal
    // volta p/ ela assim. O modal do pacote nasce no topo dele.
    telaPacotes();
    abrirModalPacoteAberto();
    return true;
  };
  app.querySelectorAll('[data-abrir-pacote-colecao]').forEach((b) =>
    b.addEventListener('click', () => {
      abrirGuardado(b.dataset.abrirPacoteColecao);
    }));
  // Comprar já abre o pacote direto (v0.8): debita, guarda e abre.
  app.querySelectorAll('[data-comprar-pacote-colecao]').forEach((b) =>
    b.addEventListener('click', () => {
      const colecao = b.dataset.comprarPacoteColecao;
      const preco = packPrice(colecao);
      if (!colecao || !Number.isFinite(c.moedas) || c.moedas < preco) return;
      mostrarModalConfirmar({
        titulo: tr('confirmarCompraTitulo'),
        botao: tr('confirmarCompraBotao'),
        texto: tr('confirmarCompraTexto', { nome: nomeColecao(colecao),
          n: preco }),
        aoConfirmar: async () => {
          if (!Number.isFinite(c.moedas) || c.moedas < preco) { telaPacotes(); return; }
          c.moedas -= preco;
          const entrada = c.pacotes.find((p) => p.colecao === colecao && p.origem === 'compra');
          if (entrada) entrada.quantidade += 1;
          else c.pacotes.push({ colecao, quantidade: 1, origem: 'compra' });
          await abrirGuardado(colecao);
        },
      });
    }));
}


// Modal do pacote aberto (v0.15.1, print dele): as 10 cartas com
// nova/repetida, variante (foil/reverse) e coração/cadeado, num
// modal próprio com botão fechar — não mais um painel em cima do
// resto da loja. Fechar (botão, X, Esc ou clicar fora) volta p/
// a loja como estava, na mesma posição de scroll.
function abrirModalPacoteAberto(opcoes = {}) {
  if (!ultimoPacote) return;
  const desejadas = desejadasAtual();
  const fecharPacote = () => {
    ultimoPacote = null;
    // Loja como estava, na mesma posição (desenharApp, v0.16.1).
    telaPacotes();
  };
  abrirModal(`
    <div class="pacote-aberto-cabecalho">
      <h2>${esc(tr('pacoteAbertoTitulo', {
        colecao: nomeColecao(ultimoPacote.colecao) }))}</h2>
      <button type="button" class="modal-fechar-x" id="fechar-pacote-x"
        aria-label="${esc(tr('close'))}" title="${esc(tr('close'))}">${
        iconeHtml('fechar')}</button>
    </div>
    <div class="grade-cartas grade-pacote-aberto">${ultimoPacote.itens
      .map((item) => cartaTileHtml(item.id, {
        variante: item.variante,
        coracao: iconesCartaHtml(item.id, desejadas, { cadeado: true }),
        classe: item.nova ? 'carta-nova' : '',
        extra: `<div class="meta">${esc(tr(
          item.nova ? 'cartaNova' : 'cartaRepetida'))}</div>`,
      })).join('')}</div>
    <div class="pacote-aberto-acoes">
      <button type="button" class="botao destaque" id="fechar-pacote">${
        esc(tr('close'))}</button>
    </div>`, 'caixa-pacote-aberto', fecharPacote, opcoes);
  const caixa = document.getElementById('modal-caixa');
  caixa.querySelectorAll('[data-carta-id]').forEach((el) =>
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      detalheCarta(el.dataset.cartaId, null,
        { tipo: 'variante', variante: el.dataset.variante || 'normal',
          voltarPacote: true,
          scrollVolta: capturarScrolls(caixa) });
    }));
  // Coração/cadeado redesenham só o modal (a loja atrás não mexe)
  // e na mesma posição de rolagem dele (v0.16.1): pacote novo abre
  // no topo, favoritar dentro dele não joga p/ o topo.
  ligarCoracoes(() => abrirModalPacoteAberto({ preservarScroll: true }),
    caixa);
  ligarCadeados(() => abrirModalPacoteAberto({ preservarScroll: true }),
    caixa);
  document.getElementById('fechar-pacote').onclick = () => fecharModal();
  document.getElementById('fechar-pacote-x').onclick = () => fecharModal();
}

// ---------- Rival: progresso, deck e troca (v0.10) ----------
function telaRival() {
  if (!carreiraAtual) return irPara('carreira');
  const dados = carreiraAtual.dados;
  const c = dados.carreira;
  c.rival = { ...normalizarRival(c.rival, { cardsById: catalogs.en }),
    nome: profile.configuracoes.nomeRival };
  // v0.14.1: entrar na aba do Rival é um dos dois momentos de
  // reavaliar os três decks (o outro é Começar batalha contra ele).
  // Pendente: a parte do deck atual mostra o indicador de
  // carregamento, a reavaliação roda logo depois da pintura e a
  // tela redesenha já com o deck em uso atualizado, sem aviso de
  // troca. Sem pendência, nada recalcula.
  const rivalPendente = rivalReavaliacaoPendente(c.rival);
  const mostrarCarregandoDeck = rivalPendente
    && !rivalPendenteSemResolver;
  if (mostrarCarregandoDeck && !reavaliacaoRivalAgendada) {
    reavaliacaoRivalAgendada = true;
    setTimeout(() => {
      reavaliacaoRivalAgendada = false;
      const reavaliou = reavaliarRivalSePendente('aba-rival');
      if (reavaliou
        && rivalReavaliacaoPendente(carreiraAtual?.dados.carreira.rival)) {
        // Não resolveu (ex.: biblioteca ainda vazia com Competitivo
        // em uso): mostra o deck gravado em vez de carregar p/ sempre.
        rivalPendenteSemResolver = true;
      }
      if (reavaliou) persistirCarreira();
      if (telaAtual === 'rival') telaRival();
    }, 40);
  }
  const carregandoDeckHtml = `<p class="aviso rival-carregando-deck"
    role="status"><span class="rival-spinner" aria-hidden="true"></span>${
    esc(tr('rivalAtualizandoDeck'))}</p>`;
  const resumo = resumoProgressoRival(c.rival,
    { cardsById: catalogs.en, efeitos });
  const excedentes = excedentesTrocaveisRival(c.rival,
    { cardsById: catalogs.en, efeitos });
  // v0.11/v0.13: desejadas (coração) (manual + faltante de deck incompleto);
  // excedente do rival que ele precisa aparece destacado na troca.
  const desejadas = desejadasAtual();
  const minhasTodas = trocaRivalSelecionada
    ? cartasTrocaveisJogador({
        colecaoJogador: dados.colecao, decksJogador: dados.decksCarreira,
        cardsById: catalogs.en,
      }).filter((x) => x.raridade === trocaRivalSelecionada.raridade &&
        x.id !== trocaRivalSelecionada.id)
    : [];
  // "Exibir apenas excedentes": marcado, o lado do jogador mostra
  // só a sobra real (v0.13.2: além de max(máximo utilizável, maior
  // uso num deck) — carta x1 fora de deck não é excedente).
  // Desmarcado, a tela fica como era. Proteção não muda.
  const minhas = trocaRivalSoExcedentes
    ? filtrarCartasExcedentesJogador(minhasTodas, {
        colecaoJogador: dados.colecao,
        decksJogador: dados.decksCarreira,
        cardsById: catalogs.en,
      })
    : minhasTodas;
  desenharApp(`<div class="painel"><h2>${esc(tr('rivalProgresso'))} — ${esc(c.rival.nome)}</h2>
    <ul class="resumo">
      <li>${esc(tr('rivalPacotesAbertos'))}: <strong>${resumo.pacotesAbertos}</strong></li>
      <li>${esc(tr('rivalVitorias'))}: <strong>${c.rival.estatisticas?.derrotas || 0}</strong>
        • ${esc(tr('rivalDerrotas'))}: <strong>${c.rival.estatisticas?.vitorias || 0}</strong></li>
    </ul>
    ${avisoRival ? `<p class="aviso">${esc(avisoRival)}</p>` : ''}
    <button class="botao destaque" id="rival-batalhar">${esc(tr('batalhaRival'))}</button>
    <button class="botao" data-voltar-carreira>${esc(tr('voltar'))}</button>
    <h3>${esc(tr('rivalCartasNovas'))}</h3>
    <div><button class="botao" id="ver-colecao-rival">${esc(tr('visualizarColecaoRival'))}</button></div>
    ${resumo.cartasNovasRecentes.length
      ? `<div class="grade-cartas">${resumo.cartasNovasRecentes.map((x) =>
          cartaTileHtml(x.id, {
            coracao: iconesCartaHtml(x.id, desejadas) })).join('')}</div>`
      : '<p class="aviso">—</p>'}
    <div class="titulo-com-botao"><h3>${esc(tr('rivalDeckAtual'))}</h3>
      <button class="botao" id="copiar-deck-rival"
        ${mostrarCarregandoDeck ? 'disabled' : ''}>${esc(tr('copiarDeck'))}</button></div>
    ${avisoRivalDeck ? `<p class="aviso">${esc(avisoRivalDeck)}</p>` : ''}
    ${mostrarCarregandoDeck ? carregandoDeckHtml : `<div class="grade-cartas">${c.rival.deck.map((e) =>
      cartaTileHtml(e.id, {
        coracao: iconesCartaHtml(e.id, desejadas),
        extra: `<div class="meta">×${e.quantidade}</div>` })).join('')}</div>`}
    <h3>${esc(tr('rivalExcedentes'))}</h3>
    <p class="aviso">${esc(tr('rivalTrocaDica'))}</p>
    ${excedentes.length
      ? `<div class="grade-cartas">${excedentes.map((x) => cartaTileHtml(x.id, {
          variante: x.variante,
          classe: (trocaRivalSelecionada?.id === x.id &&
            trocaRivalSelecionada?.variante === x.variante ? 'carta-selecionada ' : '') +
            (desejadas.todas.has(x.id) ? 'carta-desejada' : ''),
          coracao: iconesCartaHtml(x.id, desejadas),
          extra: `${desejadas.todas.has(x.id) &&
              !temMaximoUtilizavel(dados.colecao, x.id, catalogs.en)
            ? `<div class="meta"><span class="selo desejada" title="${esc(tr('desejadaParaDeck'))}">${iconeHtml('coracao')} ${esc(tr('cartaDesejada'))}</span></div>` : ''}
            <div class="meta">×${x.quantidade}</div>
            <button class="botao mini" data-troca-rival="${esc(x.id)}|${esc(x.variante)}|${esc(x.raridade || '')}">
              ${esc(tr('rivalTrocar'))}</button>`,
        })).join('')}</div>`
      : `<p class="aviso">${esc(tr('rivalSemExcedentes'))}</p>`}
    ${trocaRivalSelecionada ? `<h3>${esc(tr('rivalOferecer'))}</h3>
      <p><label class="editor-check"><input type="checkbox"
        id="troca-so-excedentes" ${trocaRivalSoExcedentes ? 'checked' : ''}>
        ${esc(tr('exibirApenasExcedentes'))}</label></p>
      ${minhas.length
        ? `<div class="grade-cartas">${minhas.map((x) => cartaTileHtml(x.id, {
            variante: x.variante,
            coracao: iconesCartaHtml(x.id, desejadas, { cadeado: true }),
            extra: `<div class="meta">×${x.quantidade}</div>
              <button class="botao mini destaque" data-troca-minha="${esc(x.id)}|${esc(x.variante)}">
                ${esc(tr('rivalTrocar'))}</button>`,
          })).join('')}</div>`
        : `<p class="aviso">${esc(tr('rivalSemCartasTroca'))}</p>`}` : ''}
  </div>`);
  ligarTilesCarta();
  ligarCoracoes(() => telaRival());
  ligarCadeados(() => telaRival());
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  document.getElementById('rival-batalhar').onclick = () => iniciarBatalha('rival');
  document.getElementById('ver-colecao-rival').onclick = () => {
    avisoRivalDeck = '';
    catalogoModo = 'rival';
    irPara('catalogo');
  };
  document.getElementById('copiar-deck-rival').onclick = async () => {
    await copiarDeckParaJogador(c.rival.deck,
      `${tr('rivalDeckAtual')} — ${c.rival.nome}`);
    avisoRivalDeck = '';
    telaRival();
    mostrarFeedback(tr('deckCopiado'));
  };
  document.getElementById('troca-so-excedentes')
    ?.addEventListener('change', (e) => {
      trocaRivalSoExcedentes = e.target.checked;
      telaRival();
    });
  app.querySelectorAll('[data-troca-rival]').forEach((b) =>
    b.addEventListener('click', () => {
      const [id, variante, raridade] = b.dataset.trocaRival.split('|');
      trocaRivalSelecionada = { id, variante, raridade };
      avisoRival = '';
      telaRival();
    }));
  app.querySelectorAll('[data-troca-minha]').forEach((b) =>
    b.addEventListener('click', async () => {
      const [id, variante] = b.dataset.trocaMinha.split('|');
      const r = aplicarTrocaRival({
        rival: c.rival, colecaoJogador: dados.colecao,
        decksJogador: dados.decksCarreira,
        ofertaRival: { id: trocaRivalSelecionada.id,
          variante: trocaRivalSelecionada.variante },
        ofertaJogador: { id, variante },
        cardsById: catalogs.en, efeitos,
        contexto: contextoRival('troca'),
        adiarReavaliacao: true,
      });
      if (r.ok) {
        c.rival = { ...r.rival, nome: profile.configuracoes.nomeRival };
        dados.colecao = r.colecaoJogador;
        trocaRivalSelecionada = null;
        avisoRival = tr('rivalTrocaFeita');
        await persistirCarreira();
      } else {
        avisoRival = r.erros.join(', ');
      }
      telaRival();
    }));
}

// Confirmação de venda em modal próprio do jogo (v0.11.5, item
// 4): nunca alert/confirm do navegador. Cancelar, Esc ou clicar
// fora não vende nada; confirmar vende uma vez só (trava contra
// clique duplo) e só então a venda acontece.
function mostrarModalConfirmarVenda({ texto, aoConfirmar }) {
  mostrarModalConfirmar({
    titulo: tr('confirmarVendaTitulo'),
    botao: tr('confirmarVendaBotao'), texto, aoConfirmar,
  });
}
function mostrarModalConfirmar({ titulo, botao, texto, aoConfirmar, perigo = false }) {
  document.getElementById('modal-venda')?.remove();
  const modal = document.createElement('div');
  modal.id = 'modal-venda';
  modal.className = 'modal modal-venda';
  modal.innerHTML = `<div class="modal-caixa caixa-venda" role="alertdialog"
      aria-modal="true" aria-labelledby="venda-titulo">
    <h2 id="venda-titulo">${esc(titulo)}</h2>
    <p>${esc(texto)}</p>
    <div class="acoes-venda">
      <button class="botao" data-venda="cancelar">${esc(tr('cancelar'))}</button>
      <button class="botao ${perigo ? 'perigo' : 'destaque'}" data-venda="confirmar">
        ${esc(botao)}</button>
    </div></div>`;
  document.body.appendChild(modal);
  let resolvido = false;
  const fechar = () => { modal.remove(); };
  const cancelar = () => { if (!resolvido) { resolvido = true; fechar(); } };
  modal.addEventListener('click', (e) => { if (e.target === modal) cancelar(); });
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancelar();
  });
  modal.querySelector('[data-venda="cancelar"]').onclick = cancelar;
  modal.querySelector('[data-venda="confirmar"]').onclick = async () => {
    if (resolvido) return;
    resolvido = true;
    fechar();
    await aoConfirmar();
  };
  modal.querySelector('[data-venda="cancelar"]').focus();
}
// Aviso de um botão só (arquivo inválido etc.), mesmo modal
// próprio: substitui o alert do navegador em todo o jogo.
function mostrarModalAviso(texto) {
  document.getElementById('modal-venda')?.remove();
  const modal = document.createElement('div');
  modal.id = 'modal-venda';
  modal.className = 'modal modal-venda';
  modal.innerHTML = `<div class="modal-caixa caixa-venda" role="alertdialog"
      aria-modal="true" aria-labelledby="aviso-titulo">
    <h2 id="aviso-titulo">${esc(texto)}</h2>
    <div class="acoes-venda">
      <button class="botao destaque" data-aviso="fechar">
        ${esc(tr('close'))}</button>
    </div></div>`;
  document.body.appendChild(modal);
  const fechar = () => modal.remove();
  modal.addEventListener('click', (e) => { if (e.target === modal) fechar(); });
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fechar();
  });
  modal.querySelector('[data-aviso="fechar"]').onclick = fechar;
  modal.querySelector('[data-aviso="fechar"]').focus();
}

// Coleção e venda (v0.13) no layout da visualização da coleção
// completa do rival: grade estilo catálogo sem coluna direita,
// busca/filtros/formato — mostrando a coleção DELE com
// quantidades/variantes, valor de venda, protegida/desejada,
// vender individual e "Vender todas as excedentes" com o modal
// próprio e as proteções vigentes (deck/favorito, ACE SPEC
// guarda 1). Nasce em Expandido p/ mostrar tudo que ele tem
// (inclusive clássica/promo), como a tela antiga mostrava.
function telaColecao() {
  if (!carreiraAtual) return irPara('carreira');
  const dados = carreiraAtual.dados;
  dados.colecao = normalizeCollection(dados.colecao);
  if (!filtrosColecao) {
    filtrosColecao = {
      busca: buscaColecao || '', formato: 'expandido',
      colecao: 'todas', tipo: 'todos', categoria: 'todas',
      raridade: 'todas', ordem: 'padrao',
      soDesejadas: false, soProtegidas: false,
    };
  }
  const f = filtrosColecao;
  f.formato = normalizarFiltroFormato(f.formato, 'expandido');
  const desejadas = desejadasAtual();
  const todas = Object.keys(catalogs.en || {})
    .filter((id) => collectionCount(dados.colecao, id) > 0)
    .map((id) => ({
      id, card: catalogs.en[id], nome: nomeCarta(id),
      possuidas: collectionCount(dados.colecao, id), noDeck: 0,
    }));
  const tipos = tiposPresentes(catalogs.en, f.formato);
  if (f.tipo !== 'todos' && !tipos.includes(f.tipo)) f.tipo = 'todos';
  const filtradas = filtrarCartasEditor(todas,
    { ...f, soPossuidas: true })
    .filter((c) => !f.soDesejadas || desejadas.todas.has(c.id))
    .filter((c) => !f.soProtegidas || dados.colecao[c.id]?.favorito);
  const valoresUnicos = (campo) => [...new Set(todas
    .map((c) => c.card[campo]).filter(Boolean))].sort();
  // Protegido por deck p/ todos os tiles de uma vez (antes era
  // copiesUsedInDecks varrendo os decks em cada tile).
  const protegidosPorDeck = mapaCopiasUsadasEmDecks(dados.decksCarreira);
  const tileHtml = ({ id, nome, possuidas }) => {
    const e = dados.colecao[id];
    const loc = cartaLocalizada(id)?.card;
    const img = imagemCarta(loc, 'low');
    const protegido = protegidosPorDeck.get(id) || 0;
    const variantePrincipal = e.foil ? 'foil'
      : e.reverse ? 'reverse' : 'normal';
    const botoes = ['normal', 'reverse', 'foil']
      .filter((v) => e[v] > 0).map((v) => `
        <button class="botao mini" data-vender="${esc(id)}|${v}"
          ${e.favorito || possuidas <= protegido ? 'disabled' : ''}>
          ${esc(tr('venderUma'))} ${v === 'normal' ? '' : esc(tr(v === 'foil' ? 'varianteFoil' : 'varianteReverse'))}
          (${sellValue(catalogs.en[id], v)})</button>`).join(' ');
    return `<div class="editor-tile catalogo-tile colecao-tile ${desejadas.todas.has(id) ? 'carta-desejada' : ''}"
        data-colecao-carta="${esc(id)}" data-variante="${esc(variantePrincipal)}">
      <span class="editor-selo-qtd">×${possuidas}</span>
      ${seloSemSuporteHtml(id)}
      ${img ? `<span class="editor-tile-img-wrap"><img loading="lazy" src="${esc(img)}" alt="${esc(nome)}" draggable="false">${brilhoHtml(variantePrincipal)}${iconesCartaHtml(id, desejadas, { cadeado: true })}</span>`
        : `<div class="editor-tile-sem-img">${esc(nome)}</div>`}
      <div class="catalogo-tile-rodape">
        <span class="catalogo-tile-nome">${esc(nome)}</span>
        <span class="meta">${esc(id)} • ${esc(textoRaridade(loc))}</span>
        ${loc ? seloDaCarta(loc) : ''}
        <span class="meta">${esc(tr('copiasQuantidade', { n: possuidas }))}
          ${e.normal ? `• ${e.normal}× normal` : ''}${e.reverse ? ` • ${e.reverse}× reverse` : ''}${e.foil ? ` • ${e.foil}× foil` : ''}
          • ${esc(tr('valorDeVenda', { n: sellValue(catalogs.en[id], variantePrincipal) }))}</span>
        ${e.favorito ? `<span class="meta">${iconeHtml('cadeado')} ${esc(tr('favorita'))}</span>` : ''}
        ${protegido ? `<span class="meta">${esc(tr('protegidaPorDeck'))} (${protegido})</span>` : ''}
        <span class="acoes-carta">${botoes}
          <button class="botao mini" data-favoritar="${esc(id)}">${iconeHtml(e.favorito ? 'cadeado' : 'cadeadoAberto')} ${esc(tr(e.favorito ? 'desfavoritar' : 'favoritar'))}</button>
        </span>
      </div>
    </div>`;
  };
  desenharApp(`<div class="catalogo">
    <div class="construtor-principal">
      <div class="construtor-cabecalho">
        <button class="botao" data-voltar-carreira>← ${esc(tr('voltar'))}</button>
        <h2>${esc(tr('colecaoTitulo'))}</h2>
        <span class="aviso">${esc(tr('coins'))}: <strong>${dados.carreira.moedas}</strong>
          • ${esc(tr('cartasCatalogo', { n: filtradas.length }))}</span>
        <button class="botao" id="proteger-nao-excedentes">${iconeHtml('cadeado')} ${esc(tr('protegerNaoExcedentes'))}</button>
        <button class="botao destaque" id="vender-repetidas">${esc(tr('venderRepetidas'))}</button>
        ${botaoFiltrosHtml()}
      </div>
      <div class="construtor-filtros${classeFiltrosMobile()}">
        <input type="search" id="busca-colecao" placeholder="${esc(tr('buscarCartaColecao'))}"
          value="${esc(f.busca)}">
        <span class="editor-formato" role="group" aria-label="${esc(tr('format'))}">
          <button class="botao mini ${f.formato === 'padrao' ? 'destaque' : ''}"
            data-formato-colecao="padrao">${esc(tr('formatStandard'))}</button>
          <button class="botao mini ${f.formato === 'expandido' ? 'destaque' : ''}"
            data-formato-colecao="expandido">${esc(tr('formatExpanded'))}</button>
        </span>
        <label class="editor-check"><input type="checkbox" id="so-desejadas-colecao"
          ${f.soDesejadas ? 'checked' : ''}> ${iconeHtml('coracao')} ${esc(tr('soDesejadas'))}</label>
        <label class="editor-check"><input type="checkbox" id="so-protegidas-colecao"
          ${f.soProtegidas ? 'checked' : ''}> ${iconeHtml('cadeado')} ${esc(tr('soProtegidas'))}</label>
        <label class="editor-select">${esc(tr('filtroCategoria'))}:
          <select id="categoria-colecao"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesFiltroHtml(valoresUnicos('category'), f.categoria, rotuloCategoriaFiltro)}</select></label>
        <label class="editor-select">${esc(tr('filtroTipo'))}:
          <select id="tipo-colecao"><option value="todos">${esc(tr('filtroTodos'))}</option>
            ${opcoesFiltroHtml(tipos, f.tipo, rotuloTipo)}</select></label>
        <label class="editor-select">${esc(tr('filtroColecao'))}:
          <select id="colecao-colecao"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${[...colecoes].sort((a, b) => nomeColecao(a.id).localeCompare(nomeColecao(b.id), lang())).map((c) => `<option value="${esc(c.id)}"
              ${f.colecao === c.id ? 'selected' : ''}>${esc(nomeColecao(c.id))}</option>`).join('')}
          </select></label>
        <label class="editor-select">${esc(tr('filtroRaridade'))}:
          <select id="raridade-colecao"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesRaridadeHtml(valoresUnicos('rarity'), f.raridade)}</select></label>
        <label class="editor-select">${esc(tr('ordenar'))}:
          <select id="ordem-colecao">
            ${[['padrao', 'ordemPadrao'], ['nome', 'ordemNome'], ['colecao', 'ordemColecao'], ['hp', 'ordemHp'],
               ['raridade', 'ordemRaridade'], ['possuidas', 'ordemPossuidas']]
              .sort((a, b) => tr(a[1]).localeCompare(tr(b[1]), lang()))
              .map(([valor, chave]) => `<option value="${valor}"
                ${f.ordem === valor ? 'selected' : ''}>${esc(tr(chave))}</option>`).join('')}
          </select></label>
      </div>
      ${avisoColecao ? `<p class="aviso" id="colecao-aviso">${esc(avisoColecao)}</p>`
        : '<p class="aviso" id="colecao-aviso"></p>'}
      <div class="editor-grade" id="colecao-grade">
        ${filtradas.length > 600
          ? `<p class="aviso">${esc(tr('mostrandoPrimeiras', { n: 600, total: filtradas.length }))}</p>` : ''}
        ${filtradas.slice(0, 600).map(tileHtml).join('') ||
          `<p class="aviso">${esc(tr(todas.length ? 'noCardsFound' : 'colecaoVazia'))}</p>`}
      </div>
    </div>
  </div>`);
  ligarBotaoFiltros();
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  const busca = document.getElementById('busca-colecao');
  busca.addEventListener('input', () => {
    f.busca = busca.value;
    buscaColecao = busca.value;
    telaColecao();
    const b = document.getElementById('busca-colecao');
    b.focus({ preventScroll: true });
    b.setSelectionRange(b.value.length, b.value.length);
  });
  app.querySelectorAll('[data-formato-colecao]').forEach((b) =>
    b.addEventListener('click', () => {
      f.formato = b.dataset.formatoColecao;
      telaColecao();
    }));
  document.getElementById('so-desejadas-colecao')
    .addEventListener('change', (e) => {
      f.soDesejadas = e.target.checked;
      telaColecao();
    });
  document.getElementById('so-protegidas-colecao')
    .addEventListener('change', (e) => {
      f.soProtegidas = e.target.checked;
      telaColecao();
    });
  for (const [idEl, chave] of [['ordem-colecao', 'ordem'],
      ['colecao-colecao', 'colecao'], ['tipo-colecao', 'tipo'],
      ['categoria-colecao', 'categoria'],
      ['raridade-colecao', 'raridade']]) {
    document.getElementById(idEl).addEventListener('change', (e) => {
      // Categoria Treinador/Energia zera o Tipo p/ Todos (v0.11.5);
      // tipo diferente de Todos força categoria Pokémon (v0.14.2).
      if (chave === 'categoria') {
        aplicarMudancaCategoriaFiltro(f, e.target.value);
      } else if (chave === 'tipo') {
        aplicarMudancaTipoFiltro(f, e.target.value);
      } else f[chave] = e.target.value;
      telaColecao();
    });
  }
  app.querySelectorAll('[data-colecao-carta]').forEach((el) =>
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      detalheCarta(el.dataset.colecaoCarta, null,
        { tipo: 'variante', variante: el.dataset.variante || 'normal' });
    }));
  ligarCoracoes(() => telaColecao());
  ligarCadeados(() => telaColecao());
  document.getElementById('proteger-nao-excedentes').onclick = () => {
    const r = protegerNaoExcedentes(dados.colecao,
      dados.decksCarreira, catalogs.en);
    if (!r.protegidas.length) {
      avisoColecao = tr('semNaoExcedentesProteger');
      telaColecao();
      return;
    }
    mostrarModalConfirmar({
      titulo: tr('protegerNaoExcedentes'),
      botao: tr('protegerNaoExcedentes'),
      texto: tr('confirmarProtegerNaoExcedentes',
        { n: r.protegidas.length }),
      aoConfirmar: async () => {
        dados.colecao = r.colecao;
        avisoColecao = tr('naoExcedentesProtegidas',
          { n: r.protegidas.length });
        await persistirCarreira();
        telaColecao();
      },
    });
  };
  document.getElementById('vender-repetidas').onclick = () => {
    const excessos = excessCopies(dados.colecao, dados.decksCarreira,
      catalogs.en);
    const quantidade = excessos.reduce((soma, ex) => soma + ex.quantidade, 0);
    const totalMoedas = excessos.reduce((soma, ex) =>
      soma + ex.quantidade * sellValue(catalogs.en[ex.id], ex.variante), 0);
    if (!quantidade) {
      avisoColecao = tr('semRepetidas');
      telaColecao();
      return;
    }
    // Resumo no modal (v0.11.5): quantas cartas e quantas moedas.
    mostrarModalConfirmarVenda({
      texto: tr('confirmarVendaRepetidas',
        { quantidade, n: totalMoedas }),
      aoConfirmar: async () => {
        let moedas = 0;
        for (const ex of excessos) {
          const r = sellFromCollection(dados.colecao, {
            id: ex.id, variante: ex.variante, quantidade: ex.quantidade,
            cardsById: catalogs.en,
            protegidoAte: Math.max(limiteCopiasDeck(catalogs.en[ex.id]),
              copiesUsedInDecks(dados.decksCarreira, ex.id)),
          });
          dados.colecao = r.colecao;
          moedas += r.moedas;
        }
        dados.carreira.moedas += moedas;
        avisoColecao = moedas
          ? tr('repetidasVendidas', { n: moedas }) : tr('semRepetidas');
        await persistirCarreira();
        telaColecao();
      },
    });
  };
  app.querySelectorAll('[data-vender]').forEach((b) =>
    b.addEventListener('click', () => {
      const [id, variante] = b.dataset.vender.split('|');
      const valor = sellValue(catalogs.en[id], variante);
      const nome = nomeCarta(id) + (variante === 'normal' ? ''
        : ` (${tr(variante === 'foil' ? 'varianteFoil' : 'varianteReverse')})`);
      mostrarModalConfirmarVenda({
        texto: tr('confirmarVendaCarta', { nome, n: valor }),
        aoConfirmar: async () => {
          const r = sellFromCollection(dados.colecao, {
            id, variante, quantidade: 1, cardsById: catalogs.en,
            protegidoAte: copiesUsedInDecks(dados.decksCarreira, id),
          });
          if (!r.vendidas) return;
          dados.colecao = r.colecao;
          dados.carreira.moedas += r.moedas;
          avisoColecao = tr('cartaVendida', { n: r.moedas });
          await persistirCarreira();
          telaColecao();
        },
      });
    }));
  app.querySelectorAll('[data-favoritar]').forEach((b) =>
    b.addEventListener('click', async () => {
      const e = dados.colecao[b.dataset.favoritar];
      if (e) e.favorito = !e.favorito;
      dados.colecao = normalizeCollection(dados.colecao);
      await persistirCarreira();
      telaColecao();
    }));
}

// ---------- Auto-deck (v0.16.3) ----------
// Botão na lista de decks: escolhe os elementos, o jogo monta com
// a coleção dele (core/autodeck.js, mesmo sistema do Rival).
// Auto-deck não abre no construtor: Ver mostra a lista somente
// leitura, Atualizar reabre a escolha de elementos com os atuais
// pré-selecionados (confirmar remonta o mesmo deck com a
// combinação nova; cancelar não altera nada), e duplicar (na
// leitura ou na lista) cria a cópia
// editável normal. Vários podem existir; excluir é o de sempre.
const nomeTiposAutoDeck = (tipos) => (tipos || [])
  .map((tipo) => tr(`tipo_${tipo}`)).join(' + ');
const nomeAutoDeck = (tipos) => tr('autoDeckNome',
  { tipos: nomeTiposAutoDeck(tipos) });
// Nome do Recomendado diz o que ele montou: o arquétipo
// competitivo próximo da coleção, ou o tipo mais forte dele.
const nomeRecomendado = (montagem) => tr('autoDeckRecomendadoNome', {
  detalhe: montagem?.arquetipo
    || nomeTiposAutoDeck(montagem?.tipos),
});
const montagemAutoDeckEscolhida = (tipos, formato, recomendado) => {
  const dados = carreiraAtual.dados;
  const opcoes = {
    colecao: dados.colecao, formato, cardsById: catalogs.en, efeitos,
    listasCompetitivas: decksCompetitivos,
  };
  return recomendado
    ? montarRecomendado(opcoes)
    : montarAutoDeck({ ...opcoes, tipos });
};

async function montarESalvarAutoDeck(tipos, formato, recomendado = false) {
  const dados = carreiraAtual.dados;
  const montagem = montagemAutoDeckEscolhida(tipos, formato, recomendado);
  // Recomendado sem deck válido possível não cria deck inválido:
  // quem chama avisa e o pop-up continua aberto.
  if (recomendado && !montagem.validacao?.valido) return null;
  const deck = deckAutoMontado(montagem, {
    id: `deck-${Date.now().toString(36)}`,
    nome: recomendado
      ? nomeRecomendado(montagem) : nomeAutoDeck(montagem.tipos),
    cardsById: catalogs.en,
  });
  dados.decksCarreira.push(deck);
  await persistirCarreira();
  return deck;
}

async function atualizarAutoDeckSalvo(deck, tipos, formato,
  recomendado = false) {
  const dados = carreiraAtual.dados;
  const { deck: novo, montagem } = atualizarAutoDeck(deck, {
    colecao: dados.colecao, cardsById: catalogs.en, efeitos,
    listasCompetitivas: decksCompetitivos, tipos, formato,
    recomendado,
  });
  // Recomendado que não fecha mais deck válido não apaga o deck
  // atual: nada é gravado e quem chama avisa.
  if (recomendado && !montagem.validacao?.valido) return null;
  novo.nome = recomendado
    ? nomeRecomendado(montagem) : nomeAutoDeck(novo.autoDeck.tipos);
  const i = dados.decksCarreira.findIndex((d) => d.id === deck.id);
  if (i >= 0) dados.decksCarreira[i] = novo;
  // Atualizou e ficou inválido sendo o deck das batalhas: o ativo
  // passa p/ o primeiro jogável (ativo inválido nunca persiste).
  if (dados.deckSelecionado === novo.id
    && !deckJogavelCarreira(novo.cartas,
      { cardsById: catalogs.en, colecao: dados.colecao }).jogavel) {
    dados.deckSelecionado = primeiroDeckJogavel(dados)?.id || null;
  }
  if (dados.deckSelecionado === novo.id) {
    marcarRivalPendente('editar-deck-ativo');
  }
  await persistirCarreira();
  return novo;
}

// Pop-up de escolha, quatro modos: criar auto-deck não editável
// (lista de decks), atualizar um auto-deck existente (escolha
// atual já selecionada p/ trocar sem apagar o deck, botão
// "Atualizar deck"), Novo deck editável (pelo menos 1 elemento
// monta a lista pelo sistema do auto-deck e abre o editor;
// nenhum elemento abre lista vazia) e gerar dentro do editor
// (substitui a lista atual, mantém nome e continua editável).
// Além dos elementos, a opção Recomendado (beta): o jogo monta o
// melhor deck com a coleção dele no formato escolhido (tipo mais
// forte ou deck competitivo quase possuído, completando com as
// cartas dele) e mostra antes o que vai montar. Cancelar não
// cria nem altera deck nenhum.
function abrirModalAutoDeck(deckAtualizar = null, modo = 'auto') {
  const atualizando = ehAutoDeck(deckAtualizar);
  const novoEditavel = modo === 'novo';
  const noEditor = modo === 'editor';
  const dados = carreiraAtual.dados;
  // Formato pré-selecionado ao atualizar (gravado ou inferido das
  // cartas em save antigo); criar nasce Padrão. Só aparecem os
  // elementos que fecham deck com a coleção atual NESTE formato:
  // elemento atual que ficou impossível não aparece nem fica
  // pré-selecionado prendendo o Atualizar — ele escolhe outro ou
  // fecha sem alterar nada. Auto-deck Recomendado reabre com o
  // Recomendado selecionado (Atualizar recalcula a recomendação).
  let formato = atualizando
    ? formatoAutoDeck(deckAtualizar, catalogs.en)
    : noEditor && editorDeck
      ? (deckBadge(editorDeck.cartas, catalogs.en).selo === 'expandido'
        ? 'expandido' : 'padrao')
      : 'padrao';
  const disponiveisPorFormato = {};
  const disponiveis = (f) => disponiveisPorFormato[f]
    || (disponiveisPorFormato[f] = tiposAutoDeckDisponiveis({
      colecao: dados.colecao, formato: f, cardsById: catalogs.en,
      efeitos, listasCompetitivas: decksCompetitivos,
    }));
  let recomendadoSel = atualizando
    && ehAutoDeckRecomendado(deckAtualizar);
  const escolhidos = new Set((atualizando && !recomendadoSel
    ? normalizarTiposAutoDeck(deckAtualizar.autoDeck.tipos) : [])
    .filter((t) => disponiveis(formato).includes(t)));
  // Prévia do Recomendado por formato, calculada só quando ele
  // escolhe a opção (montar todos os candidatos custa; o núcleo
  // guarda em cache, então confirmar depois é instantâneo).
  const previaPorFormato = {};
  const previaRecomendado = () => previaPorFormato[formato]
    || (previaPorFormato[formato] = montarRecomendado({
      colecao: dados.colecao, formato, cardsById: catalogs.en,
      efeitos, listasCompetitivas: decksCompetitivos,
    }));
  const textoPrevia = (montagem) => {
    if (!montagem?.validacao?.valido) {
      return tr('autoDeckRecomendadoSemDeck');
    }
    return montagem.arquetipo
      ? tr('autoDeckRecomendadoPreviaCompetitivo', {
        arquetipo: montagem.arquetipo,
        percentual: montagem.posse?.percentual ?? 100,
      })
      : tr('autoDeckRecomendadoPreviaTipo', {
        tipos: nomeTiposAutoDeck(montagem.tipos),
      });
  };
  const podeMontar = () => recomendadoSel
    ? Boolean(previaRecomendado().validacao?.valido)
    : escolhidos.size > 0 || novoEditavel;
  const desenhar = () => {
    const tiposVisiveis = disponiveis(formato);
    abrirModal(`<h2>${esc(tr(novoEditavel
      ? 'novoDeckTitulo' : 'autoDeckTitulo'))}</h2>
    ${noEditor ? `<p class="aviso">${esc(tr('autoDeckSubstituiEditor'))}</p>` : ''}
    <div class="auto-deck-formato editor-formato" role="group"
      aria-label="${esc(tr('format'))}">
      <button type="button" class="botao${formato === 'padrao' ? ' destaque' : ''}"
        data-auto-formato="padrao"
        aria-pressed="${formato === 'padrao'}">${esc(tr('formatStandard'))}</button>
      <button type="button" class="botao${formato === 'expandido' ? ' destaque' : ''}"
        data-auto-formato="expandido"
        aria-pressed="${formato === 'expandido'}">${esc(tr('formatExpanded'))}</button>
    </div>
    <button type="button" id="auto-deck-recomendado"
      class="botao auto-deck-recomendado${recomendadoSel ? ' selecionado' : ''}"
      aria-pressed="${recomendadoSel}">
      <span class="auto-deck-recomendado-titulo">${esc(tr('autoDeckRecomendado'))}</span>
      <span class="auto-deck-recomendado-descricao">${esc(tr('autoDeckRecomendadoDescricao'))}</span>
    </button>
    ${recomendadoSel ? `<p class="auto-deck-previa" role="status">${
      esc(textoPrevia(previaRecomendado()))}</p>` : ''}
    <p class="auto-deck-ou">${esc(tr('autoDeckOuElementos'))}</p>
    <div class="auto-deck-tipos">${tiposVisiveis.map((tipo) => `
      <button type="button" class="botao auto-deck-tipo${escolhidos.has(tipo) ? ' selecionado' : ''}"
        data-auto-tipo="${esc(tipo)}"
        aria-pressed="${escolhidos.has(tipo)}">
        ${energySymbolHtml(tipo)} ${esc(tr(`tipo_${tipo}`))}</button>`).join('')}
    </div>
    <div class="nome-capa-acoes">
      <button type="button" class="botao" id="auto-deck-fechar">
        ${esc(tr('cancelar'))}</button>
      <button type="button" class="botao destaque" id="auto-deck-montar"
        ${podeMontar() ? '' : 'disabled'}>${esc(tr(atualizando
          ? 'autoDeckAtualizar' : 'autoDeckMontar'))}</button>
    </div>`, 'caixa-auto-deck');
    const montar = document.getElementById('auto-deck-montar');
    document.querySelectorAll('[data-auto-formato]').forEach((b) =>
      b.addEventListener('click', () => {
        if (formato === b.dataset.autoFormato) return;
        formato = b.dataset.autoFormato;
        // Elemento que não fecha deck no formato novo sai da
        // seleção junto com o botão dele.
        for (const t of [...escolhidos]) {
          if (!disponiveis(formato).includes(t)) escolhidos.delete(t);
        }
        desenhar();
      }));
    document.getElementById('auto-deck-recomendado')
      .addEventListener('click', () => {
        recomendadoSel = true;
        escolhidos.clear();
        desenhar();
      });
    document.querySelectorAll('[data-auto-tipo]').forEach((b) =>
      b.addEventListener('click', () => {
        const tipo = b.dataset.autoTipo;
        if (escolhidos.has(tipo)) escolhidos.delete(tipo);
        else escolhidos.add(tipo);
        // Escolher elemento desliga o Recomendado (e vice-versa).
        if (recomendadoSel) {
          recomendadoSel = false;
          desenhar();
          return;
        }
        b.classList.toggle('selecionado', escolhidos.has(tipo));
        b.setAttribute('aria-pressed', String(escolhidos.has(tipo)));
        montar.disabled = !podeMontar();
      }));
    document.getElementById('auto-deck-fechar').onclick = fecharModal;
    montar.onclick = async () => {
      if (!podeMontar()) return;
      montar.disabled = true;
      const tipos = TIPOS_AUTO_DECK.filter((t) => escolhidos.has(t));
      if (novoEditavel || noEditor) {
        // Lista EDITÁVEL pelo sistema do auto-deck (sem campo
        // autoDeck): Novo deck abre o editor com ela (nenhum
        // elemento = lista vazia); no editor substitui a lista
        // atual mantendo id/nome/capa válida. Só grava ao Salvar.
        if (!filtrosEditor) {
          filtrosEditor = {
            busca: '', formato, soPossuidas: true, colecao: 'todas',
            tipo: 'todos', categoria: 'todas', raridade: 'todas',
            ordem: 'padrao',
          };
        } else filtrosEditor.formato = formato;
        const montagem = (recomendadoSel || tipos.length)
          ? montagemAutoDeckEscolhida(tipos, formato, recomendadoSel)
          : null;
        if (novoEditavel) {
          editorDeck = montagem
            ? normalizarAutoDeck(deckEditavelAutoMontado(montagem, {
              nome: recomendadoSel
                ? nomeRecomendado(montagem) : nomeAutoDeck(tipos),
              cardsById: catalogs.en,
            }))
            : normalizarAutoDeck({ id: null, nome: '', cartas: [] });
          editorDeckOriginal = normalizarAutoDeck(
            { id: null, nome: '', cartas: [] });
        } else {
          editorDeck = normalizarAutoDeck(aplicarAutoDeckEditor(
            editorDeck, montagem, catalogs.en));
        }
        fecharModal();
        // No editor redesenha a mesma tela (gaveta do celular não
        // fecha escondendo a lista nova); Novo deck troca de tela.
        if (noEditor) {
          telaEditorDeck();
          mostrarFeedback(tr('autoDeckGerado'));
        } else irPara('editorDeck');
        return;
      }
      if (atualizando) {
        // Mesmo deck, escolha/formato novos (id mantido); a tela
        // de onde veio volta como estava (leitura continua nela).
        const atualizado = await atualizarAutoDeckSalvo(
          deckAtualizar, tipos, formato, recomendadoSel);
        if (!atualizado) {
          montar.disabled = false;
          mostrarFeedback(tr('autoDeckRecomendadoSemDeck'));
          return;
        }
        fecharModal();
        telaDecks();
        mostrarFeedback(tr('autoDeckAtualizado'));
        return;
      }
      const criado = await montarESalvarAutoDeck(
        tipos, formato, recomendadoSel);
      if (!criado) {
        montar.disabled = false;
        mostrarFeedback(tr('autoDeckRecomendadoSemDeck'));
        return;
      }
      fecharModal();
      // Criar mantém na tela de decks: não abre a leitura do
      // auto-deck novo (Ver continua abrindo quando ele quiser).
      autoDeckAberto = null;
      telaDecks();
      mostrarFeedback(tr('autoDeckCriado'));
    };
  };
  desenhar();
}

// Leitura somente-leitura do auto-deck: grade igual à do deck
// competitivo aberto, sem construtor, sem +/-. Atualizar remonta;
// Duplicar cria a cópia editável. A ordem exibida é a do editor
// normal (Pokémon por Pokédex com linhas juntas, Treinadores,
// Energias), não a ordem gravada da montagem; Exportar é o mesmo
// do deck normal: baixa o arquivo JSON da lista.
function telaAutoDeckLeitura(deck) {
  const dados = carreiraAtual.dados;
  const v = deckJogavelCarreira(deck.cartas,
    { cardsById: catalogs.en, colecao: dados.colecao });
  const invalidoDeck = !v.jogavel || v.selo === 'invalido';
  const desejadas = desejadasAtual();
  const cartasOrdenadas = ordenarEntradasDeckPadrao(
    deck.cartas, catalogs.en, nomeCarta);
  desenharApp(`<div class="painel">
    <div class="decks-cabecalho"><h2>${esc(deck.nome)}
      <span class="selo auto">${esc(tr('seloAuto'))}</span>
      ${v.selo === 'invalido' ? '' : seloHtml(v.selo)}
      ${invalidoDeck ? `<span class="selo deck-invalido">${esc(tr('deckInvalidoRegras'))}</span>` : ''}
      ${dados.deckSelecionado === deck.id
        ? `<span class="selo padrao">${esc(tr('deckEmUso'))}</span>` : ''}
      </h2>
      <span class="decks-acoes">
        <button class="botao destaque" id="auto-deck-atualizar">
          ${esc(tr('autoDeckAtualizar'))}</button>
        <button class="botao" id="auto-deck-duplicar">
          ${esc(tr('duplicarDeck'))}</button>
        <button class="botao" id="auto-deck-exportar">
          ${esc(tr('exportarDeck'))}</button>
        <button class="botao" id="auto-deck-voltar">
          ${esc(tr('voltar'))}</button>
      </span></div>
    <div class="grade-cartas">${cartasOrdenadas.map((e) => cartaTileHtml(e.id, {
      coracao: iconesCartaHtml(e.id, desejadas, { cadeado: true }),
      extra: `<div class="meta">×${e.quantidade}</div>`,
    })).join('')}</div>
  </div>`);
  ligarTilesCarta();
  ligarCoracoes(() => telaDecks());
  ligarCadeados(() => telaDecks());
  document.getElementById('auto-deck-voltar').onclick = () => {
    autoDeckAberto = null;
    telaDecks();
  };
  document.getElementById('auto-deck-atualizar').onclick = () =>
    abrirModalAutoDeck(deck);
  document.getElementById('auto-deck-duplicar').onclick = async () => {
    dados.decksCarreira.push(duplicarAutoDeck(deck,
      `deck-${Date.now().toString(36)}`));
    await persistirCarreira();
    autoDeckAberto = null;
    telaDecks();
    mostrarFeedback(tr('deckDuplicado'));
  };
  // Exportar igual ao deck normal no editor: baixa o JSON da
  // lista (nome, cartas, auto de Energia e capa) com o mesmo
  // feedback. Importar esse arquivo gera deck editável, como
  // qualquer deck importado.
  document.getElementById('auto-deck-exportar').onclick = () => {
    const nome = deck.nome.trim() || tr('novoDeck');
    exportJsonFile({ nome, cartas: deck.cartas,
      energiasAuto: deck.energiasAuto,
      ordemEnergiasBasicas: deck.ordemEnergiasBasicas,
      capa: capaDoDeck(deck) },
      `${nome}.json`);
    mostrarFeedback(tr('arquivoExportado'));
  };
}

function telaDecks() {
  if (!carreiraAtual) return irPara('carreira');
  if (autoDeckAberto) {
    const aberto = carreiraAtual.dados.decksCarreira.find(
      (d) => d.id === autoDeckAberto && ehAutoDeck(d));
    if (aberto) return telaAutoDeckLeitura(aberto);
    autoDeckAberto = null;
  }
  const dados = carreiraAtual.dados;
  desenharApp(`<div class="painel">
    <div class="decks-cabecalho"><h2>${esc(tr('decksTitulo'))}</h2>
      <span class="decks-acoes">
        <button class="botao destaque" id="novo-deck">${esc(tr('novoDeck'))}</button>
        <button class="botao" id="auto-deck">${esc(tr('autoDeck'))}</button>
        <label class="botao editor-importar">${esc(tr('importarDeck'))}
          <input type="file" id="importar-deck-lista"
            accept="application/json" hidden></label>
        <button class="botao" id="duplicar-deck-lista">${esc(tr('duplicarDeck'))}</button>
      </span></div>
    ${dados.decksCarreira.map((deck) => {
      const v = deckJogavelCarreira(deck.cartas,
        { cardsById: catalogs.en, colecao: dados.colecao });
      const emUso = dados.deckSelecionado === deck.id;
      const totalFaltam = v.faltantes.reduce((soma, f) => soma + f.faltam, 0);
      // v0.16.0: qualquer impeditivo (regra, faltam cartas ou
      // formato fora dos dois) vira um selo só, "Deck inválido".
      // Expandido continua só o "E" azul, sem inválido por isso.
      const invalidoDeck = !v.jogavel || v.selo === 'invalido';
      const capa = capaDoDeck(deck);
      const capaImg = capa
        ? imagemCarta(cartaLocalizada(capa)?.card, 'low') : '';
      return `<div class="carreira-item deck-item${emUso ? ' em-uso' : ''}">
        ${capaImg ? `<img class="deck-capa" loading="lazy" src="${esc(capaImg)}"
          alt="${esc(nomeCarta(capa))}" draggable="false">` : ''}
        <div class="deck-item-texto">
        <strong>${esc(deck.nome)}</strong>
        ${ehAutoDeck(deck) ? `<span class="selo auto">${esc(tr('seloAuto'))}</span>` : ''}
        ${v.selo === 'invalido' ? '' : seloHtml(v.selo)}
        ${invalidoDeck ? `<span class="selo deck-invalido">${esc(tr('deckInvalidoRegras'))}</span>` : ''}
        ${emUso ? `<span class="selo padrao">${esc(tr('deckEmUso'))}</span>` : ''}
        ${v.jogavel || totalFaltam ? `<div class="meta">${[
          v.jogavel ? esc(tr('deckValido')) : '',
          totalFaltam
            ? esc(tr('faltamCartasDeck', { n: totalFaltam })) : '',
        ].filter(Boolean).join(' • ')}</div>` : ''}
        ${v.faltantes.length ? `<ul class="faltantes-lista meta">${v.faltantes.map((f) =>
          `<li>${esc(nomeCarta(f.id))}: ${f.possuidas}/${f.noDeck}</li>`).join('')}</ul>` : ''}
        ${contarSemSuporte(deck.cartas, catalogs.en, efeitos)
          ? `<div class="meta aviso-sem-suporte">${iconeHtml('alerta')} ${esc(tr('deckSemSuporte',
              { n: contarSemSuporte(deck.cartas, catalogs.en, efeitos) }))}</div>`
          : ''}
      </div><div style="display:flex;gap:8px;flex-wrap:wrap">
        ${ehAutoDeck(deck)
          ? `<button class="botao" data-ver-auto-deck="${esc(deck.id)}">${esc(tr('verDeckAuto'))}</button>
        <button class="botao" data-atualizar-auto-deck="${esc(deck.id)}">${esc(tr('autoDeckAtualizar'))}</button>`
          : `<button class="botao" data-editar-deck="${esc(deck.id)}">${esc(tr('editarDeck'))}</button>`}
        ${emUso ? '' : `<button class="botao destaque" data-selecionar-deck="${esc(deck.id)}"
          ${v.jogavel ? '' : 'disabled'}>${esc(tr('selecionarParaBatalha'))}</button>`}
        <button class="botao perigo" data-excluir-deck="${esc(deck.id)}"
          ${dados.decksCarreira.length > 1 ? '' : 'disabled'}>${esc(tr('excluirDeck'))}</button>
      </div></div>`;
    }).join('')}
    <div style="margin-top:14px;display:flex;gap:10px">
      <button class="botao" data-voltar-carreira>${esc(tr('voltar'))}</button>
    </div></div>`);
  app.querySelector('[data-voltar-carreira]').onclick = () => irPara('carreira');
  document.getElementById('novo-deck').onclick = () =>
    abrirModalAutoDeck(null, 'novo');
  app.querySelectorAll('[data-editar-deck]').forEach((b) =>
    b.addEventListener('click', () => {
      const deck = dados.decksCarreira.find((d) => d.id === b.dataset.editarDeck);
      if (!deck || ehAutoDeck(deck)) return; // auto-deck não edita
      editorDeck = normalizarAutoDeck(JSON.parse(JSON.stringify(deck)));
      editorDeckOriginal = JSON.parse(JSON.stringify(editorDeck));
      irPara('editorDeck');
    }));
  document.getElementById('auto-deck').onclick = () =>
    abrirModalAutoDeck();
  app.querySelectorAll('[data-ver-auto-deck]').forEach((b) =>
    b.addEventListener('click', () => {
      autoDeckAberto = b.dataset.verAutoDeck;
      forcarTopoProximoDesenho();
      telaDecks();
    }));
  app.querySelectorAll('[data-atualizar-auto-deck]').forEach((b) =>
    b.addEventListener('click', () => {
      const deck = dados.decksCarreira.find(
        (d) => d.id === b.dataset.atualizarAutoDeck);
      if (!deck || !ehAutoDeck(deck)) return;
      abrirModalAutoDeck(deck);
    }));
  // v0.16.0: Duplicar fora dos cards — botão na tela abre a
  // escolha de qual deck duplicar; Importar idem, gerando deck novo.
  document.getElementById('duplicar-deck-lista').onclick = () => {
    abrirModal(`<h2>${esc(tr('duplicarQualDeck'))}</h2>
      <div class="duplicar-deck-lista">${dados.decksCarreira.map((deck) => {
        const total = deck.cartas.reduce((soma, e) => soma + e.quantidade, 0);
        return `<button type="button" class="botao duplicar-deck-opcao"
          data-duplicar-escolha="${esc(deck.id)}">
          <strong>${esc(deck.nome)}</strong><span>${total}/60</span></button>`;
      }).join('')}</div>
      <div class="nome-capa-acoes">
        <button type="button" class="botao" id="duplicar-fechar">${esc(tr('close'))}</button>
      </div>`, 'caixa-duplicar-deck');
    document.getElementById('duplicar-fechar').onclick = fecharModal;
    document.querySelectorAll('[data-duplicar-escolha]').forEach((b) =>
      b.addEventListener('click', async () => {
        const deck = dados.decksCarreira.find(
          (d) => d.id === b.dataset.duplicarEscolha);
        if (!deck) return;
        // Duplicar auto-deck cria a cópia EDITÁVEL (sem autoDeck);
        // deck normal duplica como sempre.
        const copia = ehAutoDeck(deck)
          ? duplicarAutoDeck(deck, `deck-${Date.now().toString(36)}`)
          : normalizarAutoDeck(JSON.parse(JSON.stringify(deck)));
        if (!ehAutoDeck(deck)) {
          copia.id = `deck-${Date.now().toString(36)}`;
          copia.nome = `${deck.nome} (2)`;
        }
        dados.decksCarreira.push(copia);
        fecharModal();
        await persistirCarreira();
        // Navegou durante a gravação: não redesenha Decks por
        // cima da tela nova (telaAtual ficaria desencontrada).
        if (telaAtual === 'decks') telaDecks();
        mostrarFeedback(tr('deckDuplicado'));
      }));
  };
  document.getElementById('importar-deck-lista').onchange = async (e) => {
    const file = e.target.files[0];
    // Zera já: sem isso, escolher o MESMO arquivo de novo (ex.:
    // depois de corrigir um inválido) não dispara change e a
    // importação morre em silêncio.
    e.target.value = '';
    if (!file) return;
    try {
      // Gigante: cai no mesmo aviso de arquivo inválido abaixo.
      if (arquivoImportacaoGrandeDemais(file)) {
        throw new Error('arquivo grande demais');
      }
      const importado = deckImportadoEditor(await importJsonFile(file));
      if (!importado) { mostrarModalAviso(tr('deckInvalidoImportar')); return; }
      const novo = normalizarAutoDeck(importado);
      novo.id = `deck-${Date.now().toString(36)}`;
      novo.nome = novo.nome?.trim() || tr('novoDeck');
      dados.decksCarreira.push(novo);
      try {
        await persistirCarreira();
      } catch (e) {
        // Idem carreira: sem gravar, o deck não fica em memória
        // p/ duplicar na próxima tentativa.
        dados.decksCarreira = dados.decksCarreira
          .filter((d) => d !== novo);
        throw e;
      }
      if (telaAtual === 'decks') telaDecks();
      mostrarFeedback(tr('deckImportado'));
    } catch { mostrarModalAviso(tr('deckInvalidoImportar')); }
  };
  app.querySelectorAll('[data-selecionar-deck]').forEach((b) =>
    b.addEventListener('click', async () => {
      // Defesa além do botão desabilitado: inválido de regra (ou sem
      // as cartas) nunca vira deck ativo (v0.11.3).
      const deck = dados.decksCarreira.find(
        (d) => d.id === b.dataset.selecionarDeck);
      if (!deck || !deckJogavelCarreira(deck.cartas,
        { cardsById: catalogs.en, colecao: dados.colecao }).jogavel) return;
      dados.deckSelecionado = deck.id;
      marcarRivalPendente('deck-ativo');
      await persistirCarreira();
      if (telaAtual === 'decks') telaDecks();
    }));
  app.querySelectorAll('[data-excluir-deck]').forEach((b) =>
    b.addEventListener('click', () => {
      const deck = dados.decksCarreira.find((d) => d.id === b.dataset.excluirDeck);
      if (!deck) return;
      mostrarModalConfirmar({
        titulo: tr('excluirDeck'), botao: tr('excluirDeck'), perigo: true,
        texto: tr('confirmarExcluirDeck', { nome: deck.nome }),
        aoConfirmar: async () => {
          dados.decksCarreira = dados.decksCarreira
            .filter((d) => d.id !== deck.id);
          if (dados.deckSelecionado === deck.id) {
            dados.deckSelecionado = primeiroDeckJogavel(dados)?.id || null;
            marcarRivalPendente('deck-ativo');
          }
          await persistirCarreira();
          if (telaAtual === 'decks') telaDecks();
        },
      });
    }));
}

const ENERGIAS_BASICAS = ['mee-001', 'mee-002', 'mee-003', 'mee-004',
  'mee-005', 'mee-006', 'mee-007', 'mee-008'];
function qtdNoEditor(id) {
  return editorDeck.cartas.find((e) => e.id === id)?.quantidade || 0;
}
function mudarQtdEditor(id, delta) {
  // v0.11.3: +/- já ajusta a Energia auto (completa/encolhe p/ 60;
  // +/- numa auto transfere entre autos).
  mudarQuantidadeDeck(editorDeck, id, delta);
}
const autoLigadaEditor = (id) =>
  energiasAutoOrdenadas(editorDeck).includes(id);
function switchAutoHtml(id, classe = '') {
  if (!ehEnergiaBasicaAuto(id)) return '';
  return `<label class="energia-auto-switch ${classe}"
      title="${esc(tr('energiaAutoDesc'))}">
    <span>${esc(tr('energiaAuto'))}</span>
    <input type="checkbox" data-energia-auto="${esc(id)}"
      ${autoLigadaEditor(id) ? 'checked' : ''}
      aria-label="${esc(tr('energiaAutoDesc'))}">
    <span class="energia-auto-trilho" aria-hidden="true"></span></label>`;
}
function podeMenosEditor(id) {
  if (!qtdNoEditor(id)) return false;
  // Auto única é o preenchimento inteiro: +/- nela não muda nada.
  if (autoLigadaEditor(id) &&
      energiasAutoOrdenadas(editorDeck).length < 2) return false;
  return true;
}
function ligarSwitchesAuto(raiz, aoMudar) {
  raiz.querySelectorAll('[data-energia-auto]').forEach((input) => {
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('change', (e) => {
      e.stopPropagation();
      alternarEnergiaAuto(editorDeck, input.dataset.energiaAuto,
        input.checked);
      aoMudar();
    });
  });
}
function copiasNomeEditor(nome) {
  return editorDeck.cartas.reduce((soma, e) =>
    soma + (catalogs.en[e.id]?.name === nome ? e.quantidade : 0), 0);
}
function podeMaisEditor(id) {
  const dados = carreiraAtual.dados;
  const card = catalogs.en[id];
  return podeAdicionarAoDeck({
    id, card,
    possuidas: ENERGIAS_BASICAS.includes(id)
      ? Infinity : collectionCount(dados.colecao, id),
    noDeck: qtdNoEditor(id),
    copiasDoNome: card ? copiasNomeEditor(card.name) : 0,
    aceSpecNoDeck: editorDeck.cartas.reduce((soma, e) =>
      soma + (isAceSpec(catalogs.en[e.id]) ? e.quantidade : 0), 0),
    totalDeck: deckTotal(editorDeck.cartas),
    // v0.11: vendo as não possuídas, pode adicionar cópias que ainda
    // não tem; o deck fica não utilizável na Carreira até ter todas.
    permitirNaoPossuidas: mostrarNaoPossuidas,
    // v0.11.3: com auto, carta comum entra mesmo com 60 (auto
    // encolhe); Energia auto só transfere de outra auto.
    totalAuto: totalAutoDeck(editorDeck),
    autoAtivo: autoLigadaEditor(id),
    outrasAuto: totalAutoDeck(editorDeck) - qtdNoEditor(id),
  });
}

// Leitura do construtor (v0.6): NÃO abre com o mouse em cima — só ao
// clicar na carta (grade ou painel), totalmente centralizada na tela,
// com texto completo + −/+. Fecha no ×/Fechar, clicando fora ou Esc,
// sem perder o deck em edição. Margens internas uniformes (28px).
let previewEditorFixado = false;
let previewEditorId = null;
let previewEditorTimer = null;
let previewEditorSuprimirAte = 0;
function fecharPreviewEditor(manual = false) {
  clearTimeout(previewEditorTimer);
  document.getElementById('editor-preview')?.remove();
  previewEditorFixado = false;
  previewEditorId = null;
  // Fechou na mão (×/Fechar/fora/Esc): o hover da carta embaixo do
  // mouse não reabre a leitura no mesmo instante.
  if (manual) previewEditorSuprimirAte = Date.now() + 700;
  document.removeEventListener('pointerdown', previewEditorFora, true);
  document.removeEventListener('keydown', previewEditorEsc, true);
}
// Fechar óbvio (v0.4.1): botão ×/Fechar, clicar fora ou Esc — tanto na
// leitura da grade quanto na do painel, sem perder o deck em edição.
function previewEditorFora(e) {
  if (e.target.closest('#editor-preview, [data-editor-carta]')) return;
  fecharPreviewEditor(true);
}
function previewEditorEsc(e) {
  if (e.key === 'Escape') fecharPreviewEditor(true);
}
function mostrarPreviewEditor(id, ancoraEl, fixar = false, opcoes = {}) {
  if (!editorDeck || !carreiraAtual) return;
  // Redesenho da mesma leitura (+/-, coração, auto): posição de
  // rolagem preservada (v0.16.1); carta nova abre no topo.
  const scrollAntes = opcoes.preservarScroll
    ? capturarScrolls(document.getElementById('editor-preview')) : null;
  fecharPreviewEditor();
  previewEditorFixado = fixar;
  previewEditorId = id;
  const dados = carreiraAtual.dados;
  const loc = cartaLocalizada(id);
  if (!loc) return;
  const c = loc.card;
  const img = imagemCarta(c, 'high');
  const ehBasica = ENERGIAS_BASICAS.includes(id);
  const possuidas = ehBasica ? '∞' : collectionCount(dados.colecao, id);
  const ataques = (c.attacks || []).map((a) =>
    `<li>${energyCostHtml(a.cost)}<strong>${esc(a.name)}</strong>${a.damage ? ` — ${esc(a.damage)}` : ''}${a.effect ? `<br>${renderCardText(a.effect)}` : ''}</li>`).join('');
  const habilidades = (c.abilities || []).map((a) =>
    `<li><strong>${esc(a.name)}</strong>${a.effect ? `<br>${renderCardText(a.effect)}` : ''}</li>`).join('');
  const textoEfeito = c.effect || textoTreinador(id);
  const el = document.createElement('div');
  el.id = 'editor-preview';
  el.className = 'editor-preview';
  el.innerHTML = `
    <button type="button" class="editor-preview-fechar" data-preview-fechar
      aria-label="${esc(tr('close'))}" title="${esc(tr('close'))} (Esc)">×</button>
    ${img ? `<span class="editor-preview-img-wrap"><img class="editor-preview-img" src="${esc(img)}" alt="${esc(c.name)}">${brilhoHtml(variantePossuida(id))}</span>` : ''}
    <div class="editor-preview-detalhes">
      <h3>${esc(c.name)} ${seloDaCarta(c)}</h3>
      <p class="meta">${esc([id, c.category, c.trainerType || c.stage,
        textoRaridade(c), c.hp ? `${tr('hp')} ${c.hp}` : ''].filter(Boolean).join(' • '))}</p>
      ${semSuporte(id)
        ? `<p class="aviso popup-nao-suportado">${iconeHtml('alerta')} ${esc(tr('efeitoNaoSuportado'))}</p>` : ''}
      ${habilidades ? `<ul class="popup-lista">${habilidades}</ul>` : ''}
      ${textoEfeito ? `<p class="popup-efeito">${renderCardText(textoEfeito)}</p>` : ''}
      ${ataques ? `<ul class="popup-lista">${ataques}</ul>` : ''}
      <p class="editor-preview-posse">${esc(tr('vocePossuiDeck',
        { possuidas, noDeck: qtdNoEditor(id) }))}</p>
      ${acoesColecaoHtml(id)}
      <div class="editor-preview-acoes">
        ${switchAutoHtml(id)}
        <button class="botao" data-preview-menos="${esc(id)}"
          ${podeMenosEditor(id) ? '' : 'disabled'}>${esc(tr('removerDoDeck'))}</button>
        <button class="botao destaque" data-preview-mais="${esc(id)}"
          ${podeMaisEditor(id) ? '' : 'disabled'}>${esc(tr('adicionarAoDeck'))}</button>
        <button class="botao" data-preview-fechar>${esc(tr('close'))}</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  if (scrollAntes) restaurarScrolls(el, scrollAntes);
  el.querySelectorAll('[data-preview-fechar]').forEach((b) =>
    b.addEventListener('click', () => fecharPreviewEditor(true)));
  ligarAcoesColecao(el, () => {
    telaEditorDeck();
    mostrarPreviewEditor(id,
      app.querySelector(`[data-editor-carta="${CSS.escape(id)}"]`) || ancoraEl,
      previewEditorFixado, { preservarScroll: true });
  });
  document.addEventListener('pointerdown', previewEditorFora, true);
  document.addEventListener('keydown', previewEditorEsc, true);
  ligarSwitchesAuto(el, () => {
    telaEditorDeck();
    mostrarPreviewEditor(id,
      app.querySelector(`[data-editor-carta="${CSS.escape(id)}"]`) || ancoraEl,
      previewEditorFixado, { preservarScroll: true });
  });
  el.querySelector('[data-preview-mais]')?.addEventListener('click', () => {
    if (podeMaisEditor(id)) mudarQtdEditor(id, 1);
    telaEditorDeck();
    mostrarPreviewEditor(id,
      app.querySelector(`[data-editor-carta="${CSS.escape(id)}"]`) || ancoraEl,
      previewEditorFixado, { preservarScroll: true });
  });
  el.querySelector('[data-preview-menos]')?.addEventListener('click', () => {
    mudarQtdEditor(id, -1);
    telaEditorDeck();
    mostrarPreviewEditor(id,
      app.querySelector(`[data-editor-carta="${CSS.escape(id)}"]`) || ancoraEl,
      previewEditorFixado, { preservarScroll: true });
  });
}

// v0.15.7 (print dele, celular deitado): nas telas de grade os
// filtros gigantes ocupavam a tela e o painel do deck espremia a
// grade. No celular os filtros nascem recolhidos (botão Filtros
// abre uma folha sobre a grade, sem empurrá-la) e o painel do deck
// vira gaveta lateral (botão com o contador /60 no cabeçalho),
// mantendo os dois scrolls independentes (grade e lista da
// gaveta). No desktop os botões não aparecem e o layout aprovado
// continua exatamente como era.
function botaoFiltrosHtml() {
  return `<button type="button"
      class="botao botao-filtros-mobile${filtrosMobileAbertos ? ' destaque' : ''}"
      data-alternar-filtros aria-expanded="${filtrosMobileAbertos}">
      ${iconeHtml('lista')} ${esc(tr('filtros'))}</button>`;
}
function classeFiltrosMobile() {
  return filtrosMobileAbertos ? ' filtros-abertos' : '';
}
function ligarBotaoFiltros() {
  app.querySelector('[data-alternar-filtros]')
    ?.addEventListener('click', (e) => {
      filtrosMobileAbertos = !filtrosMobileAbertos;
      app.querySelector('.construtor-filtros')?.classList
        .toggle('filtros-abertos', filtrosMobileAbertos);
      e.currentTarget.setAttribute('aria-expanded',
        String(filtrosMobileAbertos));
      e.currentTarget.classList.toggle('destaque', filtrosMobileAbertos);
    });
}
function definirPainelDeck(aberto) {
  painelDeckAberto = aberto;
  document.getElementById('editor-painel')?.classList
    .toggle('aberto', aberto);
  document.getElementById('gaveta-fundo')?.classList
    .toggle('visivel', aberto);
  document.getElementById('abrir-painel-deck')?.setAttribute(
    'aria-expanded', String(aberto));
}

// Construtor de decks (v0.4, layout aprovado): grade grande de cartas
// legíveis com filtros e −/+ diretos, painel do deck à direita com
// contador /60, selo de formato e seções. Decks compartilham a coleção.
// Pop-up do lápis (v0.15.0): nome do baralho e carta de capa
// escolhida entre as cartas da lista. Se a capa sair da lista
// depois, capaDoDeck troca sozinha p/ outra carta dela.
function abrirModalNomeCapaDeck() {
  document.getElementById('modal-nome-capa')?.remove();
  const modal = document.createElement('div');
  modal.id = 'modal-nome-capa';
  modal.className = 'modal modal-nome-capa';
  let capaEscolhida = capaDoDeck(editorDeck);
  const desenhar = (preservarScroll = false) => {
    // Escolher a capa redesenha o modal: posição preservada
    // (v0.16.1); abertura de verdade nasce no topo (elemento novo).
    const mapa = preservarScroll
      ? capturarScrolls(modal.querySelector('.caixa-nome-capa')) : null;
    modal.innerHTML = `<div class="modal-caixa caixa-nome-capa"
        role="dialog" aria-modal="true"
        aria-labelledby="nome-capa-titulo">
      <button type="button" class="modal-fechar-x" data-fechar-nome-capa
        aria-label="${esc(tr('cancelar'))}">${iconeHtml('fechar')}</button>
      <h2 id="nome-capa-titulo">${esc(tr('editarDeckTitulo'))}</h2>
      <label for="nome-baralho">${esc(tr('nomeDoBaralho'))}</label>
      <input type="text" id="nome-baralho" maxlength="40"
        value="${esc(editorDeck.nome)}">
      <h3>${esc(tr('cartaDeCapa'))}</h3>
      <div class="capa-grade">
        ${editorDeck.cartas.map((e) => {
          const img = imagemCarta(cartaLocalizada(e.id)?.card, 'low');
          return `<button type="button"
              class="capa-opcao ${e.id === capaEscolhida ? 'selecionada' : ''}"
              data-capa="${esc(e.id)}" title="${esc(nomeCarta(e.id))}">
            ${img ? `<img loading="lazy" src="${esc(img)}" alt="${esc(nomeCarta(e.id))}" draggable="false">`
              : `<span>${esc(nomeCarta(e.id))}</span>`}
            ${e.id === capaEscolhida
              ? `<span class="capa-check">${iconeHtml('check')}</span>` : ''}
            <span class="capa-nome">${esc(nomeCarta(e.id))}</span>
          </button>`;
        }).join('') || `<p class="aviso">—</p>`}
      </div>
      <div class="nome-capa-acoes">
        <button type="button" class="botao" data-fechar-nome-capa>
          ${esc(tr('cancelar'))}</button>
        <button type="button" class="botao destaque" id="salvar-nome-capa">
          ${esc(tr('salvar'))}</button>
      </div>
    </div>`;
    if (mapa) {
      restaurarScrolls(modal.querySelector('.caixa-nome-capa'), mapa);
    }
    modal.querySelectorAll('[data-fechar-nome-capa]').forEach((b) =>
      b.addEventListener('click', () => modal.remove()));
    modal.querySelectorAll('[data-capa]').forEach((b) =>
      b.addEventListener('click', () => {
        capaEscolhida = b.dataset.capa;
        const nome = document.getElementById('nome-baralho').value;
        desenhar(true);
        document.getElementById('nome-baralho').value = nome;
      }));
    document.getElementById('salvar-nome-capa').onclick = () => {
      editorDeck.nome = document.getElementById('nome-baralho').value;
      editorDeck.capa = capaEscolhida;
      modal.remove();
      telaEditorDeck();
    };
  };
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.remove();
  });
  document.body.appendChild(modal);
  desenhar();
  document.getElementById('nome-baralho')?.focus({ preventScroll: true });
}

function telaEditorDeck() {
  if (!carreiraAtual || !editorDeck) return irPara('decks');
  // Auto-deck não é editável (v0.16.3): nem por caminho antigo ele
  // abre no construtor — Ver/Atualizar/Duplicar são os caminhos.
  if (ehAutoDeck(editorDeck)) {
    autoDeckAberto = editorDeck.id;
    editorDeck = null;
    return irPara('decks');
  }
  const dados = carreiraAtual.dados;
  dados.colecao = normalizeCollection(dados.colecao);
  if (!filtrosEditor) {
    filtrosEditor = {
      busca: '', formato: 'padrao', soPossuidas: true, colecao: 'todas',
      tipo: 'todos', categoria: 'todas', raridade: 'todas',
      ordem: 'padrao',
    };
  }
  const f = filtrosEditor;
  // Formato (v0.11.7): só Padrão/Expandido; estado antigo 'todas'
  // vira Expandido (mostrava tudo), inválido volta p/ Padrão.
  f.formato = normalizarFiltroFormato(f.formato);
  normalizarAutoDeck(editorDeck);
  const v = validateDeck(editorDeck.cartas,
    { cardsById: catalogs.en, colecao: dados.colecao, exigirColecao: true });
  // Regras sem posse (v0.11): IA vs IA/Livre exigem deck válido;
  // teste aceita <60 com Básico (v0.11.3).
  const vRegras = validateDeck(editorDeck.cartas, { cardsById: catalogs.en });
  const invalidoRegras = !vRegras.valido;
  const ehDeckAtivo = Boolean(editorDeck.id) &&
    dados.deckSelecionado === editorDeck.id;
  const salvarBloqueado = ehDeckAtivo && invalidoRegras;
  const testavel = podeTestarDeck(vRegras.erros, vRegras.total);
  const faltantesEditor = cartasFaltantesDeck(editorDeck.cartas,
    { cardsById: catalogs.en, colecao: dados.colecao });
  const totalFaltamEditor = faltantesEditor.reduce((soma, f) => soma + f.faltam, 0);
  const mensagensErro = {
    total: 'erroDeckTotal', copias: 'erroDeckCopias', semBasico: 'erroDeckSemBasico',
    colecao: 'erroDeckColecao', cartaDesconhecida: 'erroDeckDesconhecida', aceSpec: 'erroDeckAceSpec',
  };
  // Selo de formato mesmo com o deck incompleto (o contador mostra o resto).
  const seloFormato = (() => {
    let tudoPadrao = true;
    let tudoExpandido = true;
    for (const e of editorDeck.cartas) {
      const card = catalogs.en[e.id];
      if (!card) continue;
      const formatos = cardFormats(card);
      if (!formatos.padrao) tudoPadrao = false;
      if (!formatos.expandido) tudoExpandido = false;
    }
    return tudoPadrao ? 'padrao' : tudoExpandido ? 'expandido' : 'invalido';
  })();

  const todas = Object.keys(catalogs.en || {}).map((id) => ({
    id, card: catalogs.en[id], nome: nomeCarta(id),
    possuidas: ENERGIAS_BASICAS.includes(id)
      ? Infinity : collectionCount(dados.colecao, id),
    noDeck: qtdNoEditor(id),
  }));
  // Filtro de tipo dinâmico (v0.11.3, item 10): só tipos que existem
  // nas cartas do formato escolhido — Fada fora do Padrão, dentro do
  // Expandido só se houver carta Fada legal nele.
  const tipos = tiposPresentes(catalogs.en, f.formato);
  if (f.tipo !== 'todos' && !tipos.includes(f.tipo)) f.tipo = 'todos';
  const filtradas = filtrarCartasEditor(todas, f);
  const valoresUnicos = (campo) => [...new Set(todas
    .map((c) => c.card[campo]).filter(Boolean))].sort();

  const desejadas = desejadasAtual();
  const tileHtml = ({ id, card, nome, possuidas, noDeck }) => {
    const loc = cartaLocalizada(id)?.card;
    const img = imagemCarta(loc, 'low');
    const ehBasica = ENERGIAS_BASICAS.includes(id);
    const esgotada = !ehBasica && possuidas > 0 && noDeck >= possuidas;
    const naoTem = !ehBasica && !(possuidas > 0);
    return `<div class="editor-tile ${esgotada ? 'esgotada' : ''} ${naoTem ? 'nao-possui' : ''} ${desejadas.todas.has(id) ? 'carta-desejada' : ''}"
        data-editor-carta="${esc(id)}">
      <span class="editor-selo-qtd ${esgotada ? 'esgotada' : ''}">${
        noDeck}/${ehBasica ? '∞' : possuidas}${esgotada ? ` ${esc(tr('esgotada'))}` : ''}</span>
      ${seloSemSuporteHtml(id)}
      ${img ? `<span class="editor-tile-img-wrap"><img loading="lazy" src="${esc(img)}" alt="${esc(nome)}" draggable="false">${brilhoHtml(variantePossuida(id))}${iconesCartaHtml(id, desejadas, { cadeado: true })}</span>`
        : `<div class="editor-tile-sem-img">${esc(nome)}</div>`}
      <div class="editor-tile-rodape">
        <button class="botao mini" data-editor-menos="${esc(id)}"
          ${podeMenosEditor(id) ? '' : 'disabled'} aria-label="${esc(tr('removerCarta'))}">−</button>
        <span>${naoTem ? esc(tr('naoPossui')) : esc(tr('noDeck', { n: noDeck }))}</span>
        <button class="botao mini destaque" data-editor-mais="${esc(id)}"
          ${podeMaisEditor(id) ? '' : 'disabled'} aria-label="${esc(tr('adicionarCarta'))}">+</button>
      </div>
      ${ehBasica ? `<div class="editor-tile-auto">${switchAutoHtml(id)}</div>` : ''}
    </div>`;
  };

  const secoes = { pokemon: [], treinadores: [], energia: [] };
  for (const e of editorDeck.cartas) {
    secoes[secaoDaCarta(catalogs.en[e.id])].push(e);
  }
  const linhaPainel = (e) => {
    const loc = cartaLocalizada(e.id)?.card;
    const img = imagemCarta(loc, 'low');
    const card = catalogs.en[e.id];
    const meta = [card?.stage || card?.trainerType || card?.category,
      ...(card?.types || [])].filter(Boolean).join(' · ');
    const ehBasica = ehEnergiaBasicaAuto(e.id);
    const autoAtivo = ehBasica && autoLigadaEditor(e.id);
    // Energia Básica (v0.15.0): quantidade à direita e a chave
    // Auto embaixo dela; com Auto ativo, o +/- daquela Energia
    // some (quem manda na quantidade é o Auto).
    const controles = ehBasica
      ? `<span class="editor-energia-controles">
          <span class="editor-energia-qtd-linha">
            ${autoAtivo ? '' : `<button class="botao mini" data-editor-menos="${esc(e.id)}"
              ${podeMenosEditor(e.id) ? '' : 'disabled'}>−</button>`}
            <strong class="editor-painel-qtd">${e.quantidade}</strong>
            ${autoAtivo ? '' : `<button class="botao mini destaque" data-editor-mais="${esc(e.id)}"
              ${podeMaisEditor(e.id) ? '' : 'disabled'}>+</button>`}
          </span>
          ${switchAutoHtml(e.id, 'editor-painel-auto')}
        </span>`
      : `<button class="botao mini" data-editor-menos="${esc(e.id)}"
          ${podeMenosEditor(e.id) ? '' : 'disabled'}>−</button>
        <strong class="editor-painel-qtd">${e.quantidade}</strong>
        <button class="botao mini destaque" data-editor-mais="${esc(e.id)}"
          ${podeMaisEditor(e.id) ? '' : 'disabled'}>+</button>`;
    return `<div class="editor-painel-linha" data-editor-carta="${esc(e.id)}"
        title="${esc(nomeCarta(e.id))}">
      ${img ? `<img loading="lazy" src="${esc(img)}" alt="" draggable="false">` : '<span class="editor-thumb-vazia"></span>'}
      <span class="editor-painel-nome"><strong>${esc(nomeCarta(e.id))}</strong>
        <small>${esc(meta)}</small>${seloSemSuporteHtml(e.id)}</span>
      ${iconesCartaHtml(e.id, desejadas, { cadeado: true })}
      ${controles}
    </div>`;
  };
  const secaoHtml = (chave, rotulo) => {
    const compararPadrao = comparadorOrdemPadrao(todas);
    const entradas = [...secoes[chave]].sort((a, b) => compararPadrao(
      { id: a.id, card: catalogs.en[a.id], nome: nomeCarta(a.id) },
      { id: b.id, card: catalogs.en[b.id], nome: nomeCarta(b.id) }));
    const total = entradas.reduce((s, e) => s + e.quantidade, 0);
    return `<div class="editor-secao">
      <div class="editor-secao-cabecalho"><span>${esc(tr(rotulo))}</span>
        <span>${esc(tr('cartasSecao', { n: total }))}</span></div>
      ${entradas.map(linhaPainel).join('')}
    </div>`;
  };

  desenharApp(`<div class="construtor">
    <div class="construtor-principal">
      <div class="construtor-cabecalho">
        <button class="botao" id="voltar-decks">← ${esc(tr('voltar'))}</button>
        <button type="button" class="botao-lapis" id="editar-nome-capa"
          title="${esc(tr('editarDeckTitulo'))}"
          aria-label="${esc(tr('editarDeckTitulo'))}">${iconeHtml('lapis')}</button>
        <h2>${esc(tr('editarDeckTitulo'))}${editorDeck.nome
          ? ` — ${esc(editorDeck.nome)}` : ''}</h2>
        <span class="construtor-cabecalho-acoes">
          ${botaoFiltrosHtml()}
          <button type="button" class="botao botao-abrir-deck"
            id="abrir-painel-deck" aria-expanded="${painelDeckAberto}"
            aria-label="${esc(tr('verDeck'))}" title="${esc(tr('verDeck'))}">
            ${iconeHtml('camadas')} ${v.total}/60</button>
          <button class="botao" id="meus-decks">${esc(tr('meusDecks'))}</button>
          <span class="salvar-wrap"><button class="botao destaque" id="salvar-deck-topo"
            ${salvarBloqueado ? 'disabled' : ''}>${esc(tr('salvarDeck'))}</button>${tooltipDeckSalvo === 'topo'
            ? `<span class="tooltip-deck-salvo" role="status">${esc(tr('deckSalvo'))}</span>` : ''}</span>
        </span>
      </div>
      <div class="construtor-filtros${classeFiltrosMobile()}">
        <input type="search" id="busca-editor" placeholder="${esc(tr('buscarNomeCarta'))}"
          value="${esc(f.busca)}">
        <span class="editor-formato" role="group" aria-label="${esc(tr('format'))}">
          <button class="botao mini ${f.formato === 'padrao' ? 'destaque' : ''}"
            data-formato-editor="padrao">${esc(tr('formatStandard'))}</button>
          <button class="botao mini ${f.formato === 'expandido' ? 'destaque' : ''}"
            data-formato-editor="expandido">${esc(tr('formatExpanded'))}</button>
        </span>
        <label class="editor-check"><input type="checkbox" id="so-possuida"
          ${f.soPossuidas ? 'checked' : ''}> ${esc(tr('soPossuidas'))}</label>
        <label class="editor-select">${esc(tr('filtroCategoria'))}:
          <select id="categoria-editor"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesFiltroHtml(valoresUnicos('category'), f.categoria, rotuloCategoriaFiltro)}</select></label>
        <label class="editor-select">${esc(tr('filtroTipo'))}:
          <select id="tipo-editor"><option value="todos">${esc(tr('filtroTodos'))}</option>
            ${opcoesFiltroHtml(tipos, f.tipo, rotuloTipo)}</select></label>
        <label class="editor-select">${esc(tr('filtroColecao'))}:
          <select id="colecao-editor"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${[...colecoes].sort((a, b) => nomeColecao(a.id).localeCompare(nomeColecao(b.id), lang())).map((c) => `<option value="${esc(c.id)}"
              ${f.colecao === c.id ? 'selected' : ''}>${esc(nomeColecao(c.id))}</option>`).join('')}
          </select></label>
        <label class="editor-select">${esc(tr('filtroRaridade'))}:
          <select id="raridade-editor"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesRaridadeHtml(valoresUnicos('rarity'), f.raridade)}</select></label>
        <label class="editor-select">${esc(tr('ordenar'))}:
          <select id="ordem-editor">
            ${[['padrao', 'ordemPadrao'], ['nome', 'ordemNome'], ['colecao', 'ordemColecao'], ['hp', 'ordemHp'],
               ['raridade', 'ordemRaridade'], ['possuidas', 'ordemPossuidas']]
              .sort((a, b) => tr(a[1]).localeCompare(tr(b[1]), lang()))
              .map(([valor, chave]) => `<option value="${valor}"
                ${f.ordem === valor ? 'selected' : ''}>${esc(tr(chave))}</option>`).join('')}
          </select></label>
        <span class="aviso">${esc(tr('cartasCatalogo', { n: filtradas.length }))}</span>
      </div>
      <div class="editor-grade" id="editor-grade">
        ${filtradas.length > 600
          ? `<p class="aviso">${esc(tr('mostrandoPrimeiras', { n: 600, total: filtradas.length }))}</p>` : ''}
        ${filtradas.slice(0, 600).map(tileHtml).join('') ||
          `<p class="aviso">${esc(tr('noCardsFound'))}</p>`}
      </div>
    </div>
    <aside class="editor-painel${painelDeckAberto ? ' aberto' : ''}" id="editor-painel">
      <div class="editor-painel-topo">
      <button type="button" class="fechar-painel-deck" id="fechar-painel-deck"
        aria-label="${esc(tr('close'))}" title="${esc(tr('close'))}">${iconeHtml('fechar')}</button>
      <div class="editor-nome-deck">${esc(editorDeck.nome || tr('novoDeck'))}</div>
      <div class="editor-contador">
        <strong>${v.total}<span>/60</span></strong>
        <span class="editor-barra-total" aria-hidden="true"><span style="width:${Math.min(100, v.total / 60 * 100)}%"></span></span>
        ${seloFormato === 'invalido' ? '' : seloHtml(seloFormato)}
        ${invalidoRegras || totalFaltamEditor || seloFormato === 'invalido'
          ? `<span class="selo deck-invalido">${esc(tr('deckInvalidoRegras'))}</span>` : ''}
        ${ehDeckAtivo ? `<span class="selo padrao">${esc(tr('deckEmUso'))}</span>` : ''}
      </div>
      ${salvarBloqueado ? `<p class="aviso editor-erro">${iconeHtml('alerta')} ${esc(tr('salvarDeckAtivoInvalido'))}</p>
        <button class="botao" id="tirar-de-uso-editor">${esc(tr('tirarDeckDeUso'))}</button>` : ''}
      </div>
      ${v.total === 60 ? '' : `<p class="aviso">${v.total < 60
        ? esc(tr('faltamCartas', { n: 60 - v.total }))
        : esc(tr('erroDeckTotal'))}</p>`}
      ${contarSemSuporte(editorDeck.cartas, catalogs.en, efeitos)
        ? `<p class="aviso editor-sem-suporte">${iconeHtml('alerta')} ${esc(tr('deckSemSuporte',
            { n: contarSemSuporte(editorDeck.cartas, catalogs.en, efeitos) }))}</p>`
        : ''}
      ${v.erros.filter((e) => e !== 'total' && e !== 'colecao')
        .map((e) => `<p class="aviso editor-erro">${iconeHtml('alerta')} ${esc(tr(mensagensErro[e] || e))}</p>`).join('')}
      ${secaoHtml('pokemon', 'secaoPokemon')}
      ${secaoHtml('treinadores', 'secaoTreinadores')}
      ${secaoHtml('energia', 'secaoEnergia')}
      ${totalFaltamEditor ? `<div class="editor-faltantes">
        <p class="aviso editor-erro">${iconeHtml('alerta')} ${esc(tr('faltamCartasDeck', { n: totalFaltamEditor }))}</p>
        <ul class="faltantes-lista meta">${faltantesEditor.map((f) =>
          `<li>${esc(nomeCarta(f.id))}: ${f.possuidas}/${f.noDeck}</li>`).join('')}</ul></div>` : ''}
      <div class="editor-painel-rodape">
      <span class="salvar-wrap rodape"><button class="botao destaque editor-salvar" id="salvar-deck"
        ${salvarBloqueado ? 'disabled' : ''}>${esc(tr('salvarDeck'))}</button>${tooltipDeckSalvo === 'rodape'
        ? `<span class="tooltip-deck-salvo" role="status">${esc(tr('deckSalvo'))}</span>` : ''}</span>
      <button class="botao editor-testar" id="testar-deck" ${testavel ? '' : 'disabled'}>
        ${esc(tr('testarIA'))}</button>
      </div>
      <div class="editor-acoes-rodape">
        <button class="botao mini" id="exportar-deck">${esc(tr('exportarDeck'))}</button>
        <label class="botao mini editor-importar">${esc(tr('importarDeck'))}
          <input type="file" id="importar-deck" accept="application/json" hidden></label>
        <button class="botao mini" id="duplicar-editor">${esc(tr('duplicarDeck'))}</button>
        <button class="botao mini" id="auto-deck-editor">${esc(tr('autoDeck'))}</button>
        <button class="botao mini perigo" id="limpar-editor">${esc(tr('limparDeck'))}</button>
      </div>
    </aside>
    <div class="gaveta-fundo${painelDeckAberto ? ' visivel' : ''}"
      id="gaveta-fundo"></div>
  </div>`);

  ligarBotaoFiltros();
  document.getElementById('abrir-painel-deck').onclick = () =>
    definirPainelDeck(true);
  document.getElementById('fechar-painel-deck').onclick = () =>
    definirPainelDeck(false);
  document.getElementById('gaveta-fundo').onclick = () =>
    definirPainelDeck(false);
  document.getElementById('editar-nome-capa').onclick = () =>
    abrirModalNomeCapaDeck();
  const salvar = () => salvarEditorDeck();
  document.getElementById('voltar-decks').onclick = () => irPara('decks');
  document.getElementById('meus-decks').onclick = () => irPara('decks');
  const salvarComTooltip = async (qual) => {
    // Salvar NÃO volta p/ Meus Decks (v0.11.5, pedido dele):
    // permanece na construção/edição deste deck, já com a foto de
    // comparação atualizada (sair depois não pergunta nada).
    // Ativo inválido não salva (v0.11.3): fica no editor c/ o aviso.
    // v0.11.6: tooltip "Deck salvo" acima do botão clicado, some
    // sozinho depois de alguns segundos.
    const id = await salvar();
    tooltipDeckSalvo = id ? qual : null;
    telaEditorDeck();
    clearTimeout(timerTooltipDeckSalvo);
    if (id) {
      timerTooltipDeckSalvo = setTimeout(() => {
        tooltipDeckSalvo = null;
        document.querySelector('.tooltip-deck-salvo')?.remove();
      }, 2600);
    }
  };
  document.getElementById('salvar-deck').onclick = () =>
    salvarComTooltip('rodape');
  document.getElementById('tirar-de-uso-editor')?.addEventListener(
    'click', async () => {
      // Tirar de uso não salva as alterações em edição.
      if (dados.deckSelecionado === editorDeck.id) {
        dados.deckSelecionado = null;
        marcarRivalPendente('deck-ativo');
        await persistirCarreira();
      }
      telaEditorDeck();
    });
  document.getElementById('salvar-deck-topo').onclick = () =>
    salvarComTooltip('topo');
  document.getElementById('testar-deck').onclick = async () => {
    if (!testavel) return;
    // Salvar antes de testar, como antes — exceto ativo inválido,
    // que nunca persiste (v0.11.3): aí o teste usa o deck em edição
    // sem salvar e a edição continua intacta ao voltar.
    // Testar NUNCA muda o deck ativo ("Usar nas batalhas").
    const id = await salvar();
    const deckSalvo = id && dados.decksCarreira.find((d) => d.id === id);
    iniciarBatalha('teste', {
      deckJogador: JSON.parse(JSON.stringify(
        deckSalvo?.cartas || editorDeck.cartas)),
      dificuldade: 'nivelado', tipo: 'aleatorio',
    });
  };
  document.getElementById('exportar-deck').onclick = () => {
    editorDeck.nome = editorDeck.nome.trim() || tr('novoDeck');
    exportJsonFile({ nome: editorDeck.nome, cartas: editorDeck.cartas,
      energiasAuto: editorDeck.energiasAuto,
      ordemEnergiasBasicas: editorDeck.ordemEnergiasBasicas,
      capa: capaDoDeck(editorDeck) },
      `${editorDeck.nome}.json`);
    mostrarFeedback(tr('arquivoExportado'));
  };
  document.getElementById('importar-deck').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // mesmo arquivo de novo tem que disparar
    if (!file) return;
    try {
      if (arquivoImportacaoGrandeDemais(file)) {
        throw new Error('arquivo grande demais');
      }
      const raw = await importJsonFile(file);
      const importado = deckImportadoEditor(raw);
      if (!importado) { mostrarModalAviso(tr('deckInvalidoImportar')); return; }
      const aplicarImportado = () => {
        // Auto importado vale; sem auto no arquivo, nasce desligado —
        // nunca herda o auto do deck que estava em edição (v0.11.3).
        editorDeck.nome = importado.nome || editorDeck.nome;
        editorDeck.cartas = importado.cartas;
        editorDeck.energiasAuto = importado.energiasAuto;
        editorDeck.ordemEnergiasBasicas = importado.ordemEnergiasBasicas;
        editorDeck.capa = importado.capa;
        if (telaAtual === 'editorDeck') telaEditorDeck();
        mostrarFeedback(tr('deckImportado'));
      };
      // Substituir nome/cartas do editor pede confirmação quando há
      // lista atual (auditoria seção 2); editor vazio importa direto.
      if (editorDeck.cartas.length) {
        mostrarModalConfirmar({
          titulo: tr('importarDeck'), botao: tr('importarDeck'),
          perigo: true, texto: tr('confirmarImportarDeckEditor'),
          aoConfirmar: aplicarImportado,
        });
      } else aplicarImportado();
    } catch { mostrarModalAviso(tr('deckInvalidoImportar')); }
  };
  document.getElementById('duplicar-editor').onclick = () => {
    editorDeck = normalizarAutoDeck({
      id: null, nome: `${editorDeck.nome.trim() || tr('novoDeck')} (2)`,
      cartas: JSON.parse(JSON.stringify(editorDeck.cartas)),
      energiasAuto: [...(editorDeck.energiasAuto || [])],
      ordemEnergiasBasicas: [...(editorDeck.ordemEnergiasBasicas || [])],
      capa: editorDeck.capa || null,
    });
    editorDeckOriginal = null; // cópia nova: sair sem salvar descarta
    telaEditorDeck();
  };
  document.getElementById('auto-deck-editor').onclick = () =>
    abrirModalAutoDeck(null, 'editor');
  document.getElementById('limpar-editor').onclick = () => {
    mostrarModalConfirmar({
      titulo: tr('limparDeck'), botao: tr('limparDeck'), perigo: true,
      texto: tr('confirmarLimparDeck'),
      aoConfirmar: () => {
        limparDeckEditor(editorDeck);
        telaEditorDeck();
      },
    });
  };

  const busca = document.getElementById('busca-editor');
  busca.addEventListener('input', () => {
    f.busca = busca.value;
    buscaEditor = busca.value;
    telaEditorDeck();
    const b = document.getElementById('busca-editor');
    b.focus({ preventScroll: true });
    b.setSelectionRange(b.value.length, b.value.length);
  });
  app.querySelectorAll('[data-formato-editor]').forEach((b) =>
    b.addEventListener('click', () => { f.formato = b.dataset.formatoEditor; telaEditorDeck(); }));
  document.getElementById('so-possuida').addEventListener('change', (e) => {
    f.soPossuidas = e.target.checked;
    mostrarNaoPossuidas = !f.soPossuidas;
    telaEditorDeck();
  });
  for (const [idEl, chave] of [['ordem-editor', 'ordem'], ['colecao-editor', 'colecao'],
      ['tipo-editor', 'tipo'], ['categoria-editor', 'categoria'],
      ['raridade-editor', 'raridade']]) {
    document.getElementById(idEl).addEventListener('change', (e) => {
      // Categoria Treinador/Energia zera o Tipo p/ Todos (v0.11.5);
      // tipo diferente de Todos força categoria Pokémon (v0.14.2).
      if (chave === 'categoria') {
        aplicarMudancaCategoriaFiltro(f, e.target.value);
      } else if (chave === 'tipo') {
        aplicarMudancaTipoFiltro(f, e.target.value);
      } else f[chave] = e.target.value;
      telaEditorDeck();
    });
  }
  ligarSwitchesAuto(app, () => telaEditorDeck());
  app.querySelectorAll('[data-editor-mais]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (podeMaisEditor(b.dataset.editorMais)) {
        mudarQtdEditor(b.dataset.editorMais, 1);
      }
      telaEditorDeck();
    }));
  app.querySelectorAll('[data-editor-menos]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      mudarQtdEditor(b.dataset.editorMenos, -1);
      telaEditorDeck();
    }));
  // v0.6: a leitura NÃO abre no hover (atrapalhava montar o deck);
  // só ao clicar na carta, centralizada. Clicar de novo fecha.
  ligarCoracoes(() => telaEditorDeck());
  ligarCadeados(() => telaEditorDeck());
  app.querySelectorAll('[data-editor-carta]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (previewEditorFixado && previewEditorId === el.dataset.editorCarta) {
        fecharPreviewEditor(true);
      } else {
        mostrarPreviewEditor(el.dataset.editorCarta, el, true);
      }
    });
  });
}


// ---------- Batalha ----------
// v0.3: layout aprovado nos mockups (estilo TCG Live): oponente em cima
// em vermelho, jogador embaixo em azul, arena central com os Ativos
// frente a frente e o Estádio à esquerda, bancos em faixa, Prêmios à
// esquerda, deck/descarte à direita, mãos nas bordas (a do jogador
// cortada, subindo no hover) e log estilo chat em coluna fixa à direita
// com Encerrar turno/Desistir embaixo. Sem menu de topo na partida
// (body.em-batalha esconde header/nav no CSS).
// Clique curto em qualquer carta abre o pop-up de leitura com as ações
// dentro dele; arrastar continua como alternativa.

// Textos dos Treinadores: o catálogo localizado não traz o campo
// effect dos Treinadores, então a descrição fica aqui, fiel ao efeito
// estruturado de data/efeitos.json (089–092) e ao texto da carta
// (100: ataque concedido vem no catálogo; 129: Pegador clássico).
// Treinador sem texto aqui e sem efeito estruturado é marcado como
// "efeito ainda não suportado" no pop-up, nunca inventado.
const TEXTOS_TREINADOR = {
  'me06-089': {
    'pt-BR': 'Procure no seu deck até 3 cartas de Apoiador e/ou Estádio, revele-as e coloque-as na sua mão. Em seguida, embaralhe seu deck.',
    en: 'Search your deck for up to 3 Supporter and/or Stadium cards, reveal them, and put them into your hand. Then, shuffle your deck.',
    es: 'Busca en tu mazo hasta 3 cartas de Partidario y/o Estadio, enséñalas y ponlas en tu mano. Después, baraja tu mazo.',
    fr: 'Cherchez dans votre deck jusqu’à 3 cartes Supporter et/ou Stade, montrez-les et ajoutez-les à votre main. Mélangez ensuite votre deck.',
    de: 'Durchsuche dein Deck nach bis zu 3 Unterstützer- und/oder Stadionkarten, zeige sie vor und nimm sie auf deine Hand. Mische anschließend dein Deck.',
    it: 'Cerca nel tuo mazzo fino a 3 carte Aiuto e/o Stadio, mostrale e aggiungile alla tua mano. Poi mescola il tuo mazzo.',
  },
  'me06-090': {
    'pt-BR': 'Procure no seu deck 1 Energia Básica de Fogo e 1 Energia Básica Elétrica, revele-as e coloque-as na sua mão. Em seguida, embaralhe seu deck.',
    en: 'Search your deck for a Basic Fire Energy card and a Basic Lightning Energy card, reveal them, and put them into your hand. Then, shuffle your deck.',
    es: 'Busca en tu mazo 1 carta de Energía Básica Fuego y 1 carta de Energía Básica Rayo, enséñalas y ponlas en tu mano. Después, baraja tu mazo.',
    fr: 'Cherchez dans votre deck 1 carte Énergie Feu de Base et 1 carte Énergie Électrique de Base, montrez-les et ajoutez-les à votre main. Mélangez ensuite votre deck.',
    de: 'Durchsuche dein Deck nach 1 Basis-Energie Feuer und 1 Basis-Energie Elektro, zeige sie vor und nimm sie auf deine Hand. Mische anschließend dein Deck.',
    it: 'Cerca nel tuo mazzo 1 carta Energia Fuoco Base e 1 carta Energia Lampo Base, mostrale e aggiungile alla tua mano. Poi mescola il tuo mazzo.',
  },
  'me06-091': {
    'pt-BR': 'Se o Pokémon ao qual esta carta está ligada não for um Pokémon Mega ex, ele recebe 60 pontos de dano a menos de ataques de Pokémon Mega ex do seu oponente (depois de aplicar Fraqueza e Resistência).',
    en: 'If the Pokémon this card is attached to is not a Mega ex Pokémon, it takes 60 less damage from attacks from your opponent’s Mega ex Pokémon (after applying Weakness and Resistance).',
    es: 'Si el Pokémon al que está unida esta carta no es un Pokémon Mega ex, recibe 60 puntos de daño menos de los ataques de los Pokémon Mega ex de tu rival (después de aplicar Debilidad y Resistencia).',
    fr: 'Si le Pokémon auquel cette carte est attachée n’est pas un Pokémon Méga-ex, il subit 60 dégâts de moins des attaques des Pokémon Méga-ex de votre adversaire (après application de la Faiblesse et de la Résistance).',
    de: 'Wenn das Pokémon, an das diese Karte angelegt ist, kein Mega-ex-Pokémon ist, erhält es durch Attacken von Mega-ex-Pokémon deines Gegners 60 Schadenspunkte weniger (nachdem Schwäche und Resistenz verrechnet wurden).',
    it: 'Se il Pokémon a cui è assegnata questa carta non è un Pokémon Mega ex, subisce 60 danni in meno dagli attacchi dei Pokémon Mega ex del tuo avversario (dopo aver applicato Debolezza e Resistenza).',
  },
  'me06-092': {
    'pt-BR': 'Compre 2 cartas. Se o seu oponente tiver 3 ou menos cartas de Prêmio restantes, compre mais 2 cartas.',
    en: 'Draw 2 cards. If your opponent has 3 or fewer Prize cards remaining, draw 2 more cards.',
    es: 'Roba 2 cartas. Si a tu rival le quedan 3 o menos cartas de Premio, roba 2 cartas más.',
    fr: 'Piochez 2 cartes. S’il reste 3 cartes Récompense ou moins à votre adversaire, piochez 2 cartes supplémentaires.',
    de: 'Ziehe 2 Karten. Wenn dein Gegner noch 3 oder weniger Preiskarten übrig hat, ziehe 2 weitere Karten.',
    it: 'Pesca 2 carte. Se al tuo avversario restano 3 o meno carte Premio, pesca altre 2 carte.',
  },
  'me06-102': {
    'pt-BR': 'Compre 2 cartas. Se você comprou alguma carta dessa forma e houver um Estádio com "Lendário" no nome em jogo, coloque esta carta na sua mão em vez de descartá-la.',
    en: 'Draw 2 cards. If you drew any cards in this way, and if a Stadium that has "Legendary" in its name is in play, put this card into your hand instead of the discard pile.',
    es: 'Roba 2 cartas. Si robaste alguna carta así y hay un Estadio con "Legendario" en su nombre en juego, pon esta carta en tu mano en vez de descartarla.',
    fr: 'Piochez 2 cartes. Si vous avez pioché des cartes ainsi et qu’un Stade avec « Légendaire » dans son nom est en jeu, ajoutez cette carte à votre main au lieu de la défausser.',
    de: 'Ziehe 2 Karten. Wenn du auf diese Weise Karten gezogen hast und ein Stadion mit „Legendär“ im Namen im Spiel ist, nimm diese Karte auf deine Hand, statt sie abzulegen.',
    it: 'Pesca 2 carte. Se hai pescato carte in questo modo e uno Stadio con "Leggendario" nel nome è in gioco, aggiungi questa carta alla tua mano invece di scartarla.',
  },
  'me06-100': {
    'pt-BR': 'O Pokémon ao qual esta carta está ligada pode usar o ataque abaixo.',
    en: 'The Pokémon this card is attached to can use the attack below.',
    es: 'El Pokémon al que está unida esta carta puede usar el ataque siguiente.',
    fr: 'Le Pokémon auquel cette carte est attachée peut utiliser l’attaque ci-dessous.',
    de: 'Das Pokémon, an das diese Karte angelegt ist, kann die unten stehende Attacke einsetzen.',
    it: 'Il Pokémon a cui è assegnata questa carta può usare l’attacco qui sotto.',
  },

  'me06-093': {
    'pt-BR': 'Cure 50 de dano de cada Pokémon (seus e do seu oponente).',
    en: "Heal 50 damage from each Pokémon (both yours and your opponent's).",
    es: 'Cura 50 puntos de daño a cada Pokémon (tuyos y de tu rival).',
    fr: 'Soignez 50 dégâts de chaque Pokémon (les vôtres et ceux de votre adversaire).',
    de: 'Heile 50 Schadenspunkte bei jedem Pokémon (deinen und denen deines Gegners).',
    it: 'Cura 50 danni da ogni Pokémon (tuoi e del tuo avversario).',
  },
  'me06-094': {
    'pt-BR': 'Pokémon Evolução em jogo (seus e do seu oponente) não têm Habilidades. Você não pode jogar esta carta sozinha: combine 2 Estádio Lendário diferentes da sua mão para jogar como 1 Estádio.',
    en: "Evolution Pokémon in play (both yours and your opponent's) have no Abilities. You cannot play this card by itself. You must combine 2 different Legendary Pyroduct from your hand to play as 1 Stadium card.",
    es: 'Los Pokémon Evolución en juego (tuyos y de tu rival) no tienen Habilidades. No puedes jugar esta carta sola: combina 2 cartas diferentes de este Estadio de tu mano para jugarlas como 1 Estadio.',
    fr: 'Les Pokémon Évolution en jeu (les vôtres et ceux de votre adversaire) n’ont pas de Talent. Vous ne pouvez pas jouer cette carte seule : combinez 2 cartes différentes de ce Stade de votre main pour les jouer comme 1 Stade.',
    de: 'Entwicklungs-Pokémon im Spiel (deine und die deines Gegners) haben keine Fähigkeiten. Du kannst diese Karte nicht allein spielen: Kombiniere 2 verschiedene dieser Stadionkarten von deiner Hand, um sie als 1 Stadion zu spielen.',
    it: 'I Pokémon Evoluzione in gioco (tuoi e del tuo avversario) non hanno Abilità. Non puoi giocare questa carta da sola: combina 2 carte diverse di questo Stadio dalla tua mano per giocarle come 1 Stadio.',
  },
  'me06-096': {
    'pt-BR': 'Quando um Pokémon Incolor (seu ou do seu oponente) for nocauteado por dano de um ataque do Pokémon do oponente, aquele jogador pega 1 carta de Prêmio a menos. Você não pode jogar esta carta sozinha: combine as 2 metades diferentes da sua mão.',
    en: "Whenever a Colorless Pokémon (yours or your opponent's) is Knocked Out by damage from an attack from the opponent's Pokémon, that player takes 1 fewer Prize card. You cannot play this card by itself. You must combine 2 different Legendary Summit from your hand to play as 1 Stadium card.",
    es: 'Cuando un Pokémon Incoloro (tuyo o de tu rival) sea debilitado por daño de un ataque del Pokémon del rival, ese jugador toma 1 carta de Premio menos. No puedes jugar esta carta sola: combina las 2 mitades diferentes de tu mano.',
    fr: 'Quand un Pokémon Incolore (le vôtre ou celui de votre adversaire) est mis K.O. par les dégâts d’une attaque du Pokémon adverse, ce joueur prend 1 carte Récompense de moins. Vous ne pouvez pas jouer cette carte seule : combinez les 2 moitiés différentes de votre main.',
    de: 'Wenn ein Farbloses Pokémon (deines oder das deines Gegners) durch Schaden einer Attacke des gegnerischen Pokémon kampfunfähig wird, nimmt jener Spieler 1 Preiskarte weniger. Du kannst diese Karte nicht allein spielen: Kombiniere die 2 verschiedenen Hälften von deiner Hand.',
    it: 'Quando un Pokémon Incolore (tuo o del tuo avversario) viene messo KO dai danni di un attacco del Pokémon avversario, quel giocatore prende 1 carta Premio in meno. Non puoi giocare questa carta da sola: combina le 2 metà diverse dalla tua mano.',
  },
  'me06-098': {
    'pt-BR': 'Quando um Pokémon for curado, dobre a quantidade de dano curado. Você não pode jogar esta carta sozinha: combine as 2 metades diferentes da sua mão.',
    en: 'Whenever a Pokémon is healed, double the amount of damage healed. You cannot play this card by itself. You must combine 2 different Legendary Trench from your hand to play as 1 Stadium card.',
    es: 'Cuando un Pokémon sea curado, duplica la cantidad de daño curado. No puedes jugar esta carta sola: combina las 2 mitades diferentes de tu mano.',
    fr: 'Quand un Pokémon est soigné, doublez les dégâts soignés. Vous ne pouvez pas jouer cette carte seule : combinez les 2 moitiés différentes de votre main.',
    de: 'Wenn ein Pokémon geheilt wird, verdopple die geheilten Schadenspunkte. Du kannst diese Karte nicht allein spielen: Kombiniere die 2 verschiedenen Hälften von deiner Hand.',
    it: 'Quando un Pokémon viene curato, raddoppia i danni curati. Non puoi giocare questa carta da sola: combina le 2 metà diverse dalla tua mano.',
  },
  'me06-101': {
    'pt-BR': 'Cure 30 de dano do seu Pokémon Ativo. Para cada carta igual a esta (sem contar esta) na sua pilha de descarte, cure 30 a mais.',
    en: 'Heal 30 damage from your Active Pokémon. For each Tasty Rice Ball card (not including this card) in your discard pile, heal 30 more damage.',
    es: 'Cura 30 puntos de daño a tu Pokémon Activo. Por cada carta igual a esta (sin contar esta) en tu pila de descartes, cura 30 más.',
    fr: 'Soignez 30 dégâts de votre Pokémon Actif. Pour chaque carte identique (sans compter celle-ci) dans votre défausse, soignez 30 dégâts de plus.',
    de: 'Heile 30 Schadenspunkte bei deinem Aktiven Pokémon. Für jede gleiche Karte (außer dieser) auf deinem Ablagestapel heile 30 weitere Schadenspunkte.',
    it: 'Cura 30 danni dal tuo Pokémon Attivo. Per ogni carta uguale a questa (esclusa questa) nella tua pila degli scarti, cura 30 danni in più.',
  },
  'me06-103': {
    'pt-BR': 'Troque seu Pokémon Ativo por 1 dos Pokémon do seu Banco. Se fizer isso, mova 1 Energia do Pokémon que foi para o Banco para o novo Pokémon Ativo.',
    en: 'Switch your Active Pokémon with 1 of your Benched Pokémon. If you do, move an Energy from the Pokémon you moved to your Bench to the new Active Pokémon.',
    es: 'Cambia tu Pokémon Activo por 1 de los Pokémon de tu Banca. Si lo haces, mueve 1 Energía del Pokémon que pasó a la Banca al nuevo Pokémon Activo.',
    fr: 'Échangez votre Pokémon Actif avec 1 de vos Pokémon de Banc. Si vous le faites, déplacez 1 Énergie du Pokémon mis sur le Banc vers le nouveau Pokémon Actif.',
    de: 'Tausche dein Aktives Pokémon gegen 1 Pokémon auf deiner Bank aus. Wenn du das tust, verschiebe 1 Energie von dem Pokémon, das auf die Bank kam, auf das neue Aktive Pokémon.',
    it: 'Scambia il tuo Pokémon Attivo con 1 dei Pokémon della tua Panchina. Se lo fai, sposta 1 Energia dal Pokémon messo in Panchina al nuovo Pokémon Attivo.',
  },
  'me06-132': {
    'pt-BR': 'Enquanto esta carta estiver ligada a um Pokémon, ela fornece Energia de Água. O Pokémon de Água ao qual ela está ligada se recupera de todas as Condições Especiais e não pode ser afetado por Condições Especiais.',
    en: "As long as this card is attached to a Pokémon, it provides Water Energy. The Water Pokémon this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions.",
    es: 'Mientras esta carta esté unida a un Pokémon, proporciona Energía Agua. El Pokémon Agua al que está unida se recupera de todas las Condiciones Especiales y no puede ser afectado por ellas.',
    fr: 'Tant que cette carte est attachée à un Pokémon, elle fournit de l’Énergie Eau. Le Pokémon Eau auquel elle est attachée guérit de tous les États Spéciaux et ne peut pas être affecté par eux.',
    de: 'Solange diese Karte an ein Pokémon angelegt ist, liefert sie Wasser-Energie. Das Wasser-Pokémon, an das sie angelegt ist, erholt sich von allen Speziellen Zuständen und kann nicht von ihnen betroffen werden.',
    it: 'Finché questa carta è assegnata a un Pokémon, fornisce Energia Acqua. Il Pokémon Acqua a cui è assegnata si riprende da tutte le Condizioni Speciali e non può esserne affetto.',
  },
  'me06-133': {
    'pt-BR': 'Enquanto esta carta estiver ligada a um Pokémon, ela fornece Energia de Planta. O Pokémon de Planta ao qual ela está ligada recebe +20 HP.',
    en: 'As long as this card is attached to a Pokémon, it provides Grass Energy. The Grass Pokémon this card is attached to gets +20 HP.',
    es: 'Mientras esta carta esté unida a un Pokémon, proporciona Energía Planta. El Pokémon Planta al que está unida recibe +20 PS.',
    fr: 'Tant que cette carte est attachée à un Pokémon, elle fournit de l’Énergie Plante. Le Pokémon Plante auquel elle est attachée gagne +20 PV.',
    de: 'Solange diese Karte an ein Pokémon angelegt ist, liefert sie Pflanzen-Energie. Das Pflanzen-Pokémon, an das sie angelegt ist, erhält +20 KP.',
    it: 'Finché questa carta è assegnata a un Pokémon, fornisce Energia Erba. Il Pokémon Erba a cui è assegnata riceve +20 PS.',
  },
  'me06-134': {
    'pt-BR': 'Enquanto esta carta estiver ligada a um Pokémon, ela fornece Energia de Fogo. Se esta carta for descartada por um efeito de um ataque usado pelo Pokémon de Fogo ao qual ela está ligada, coloque esta carta na sua mão depois do dano e dos efeitos do ataque.',
    en: 'As long as this card is attached to a Pokémon, it provides Fire Energy. If this card is discarded by an effect of an attack used by the Fire Pokémon this card is attached to, put this card into your hand after attack damage and effects.',
    es: 'Mientras esta carta esté unida a un Pokémon, proporciona Energía Fuego. Si esta carta es descartada por un efecto de un ataque usado por el Pokémon Fuego al que está unida, ponla en tu mano después del daño y los efectos del ataque.',
    fr: 'Tant que cette carte est attachée à un Pokémon, elle fournit de l’Énergie Feu. Si cette carte est défaussée par un effet d’une attaque utilisée par le Pokémon Feu auquel elle est attachée, ajoutez-la à votre main après les dégâts et effets de l’attaque.',
    de: 'Solange diese Karte an ein Pokémon angelegt ist, liefert sie Feuer-Energie. Wenn diese Karte durch einen Effekt einer Attacke des Feuer-Pokémon abgelegt wird, an das sie angelegt ist, nimm sie nach Schaden und Effekten der Attacke auf deine Hand.',
    it: 'Finché questa carta è assegnata a un Pokémon, fornisce Energia Fuoco. Se questa carta viene scartata da un effetto di un attacco usato dal Pokémon Fuoco a cui è assegnata, aggiungila alla tua mano dopo danni ed effetti dell’attacco.',
  },
  'me06-129': {
    'pt-BR': 'Jogue uma moeda. Se sair cara, troque o Pokémon Ativo do seu oponente por 1 dos Pokémon no Banco dele.',
    en: 'Flip a coin. If heads, switch your opponent’s Active Pokémon with 1 of their Benched Pokémon.',
    es: 'Lanza una moneda. Si sale cara, cambia el Pokémon Activo de tu rival por 1 de los Pokémon de su Banca.',
    fr: 'Lancez une pièce. Si c’est pile, échangez le Pokémon Actif de votre adversaire avec 1 de ses Pokémon de Banc.',
    de: 'Wirf eine Münze. Bei Kopf tausche das Aktive Pokémon deines Gegners gegen 1 Pokémon auf seiner Bank aus.',
    it: 'Lancia una moneta. Se esce testa, scambia il Pokémon Attivo del tuo avversario con 1 dei Pokémon della sua Panchina.',
  },
};
// Artes alternativas do mesmo Treinador compartilham o texto.
for (const [variante, base] of Object.entries(VARIANTES_MESMO_TEXTO)) {
  TEXTOS_TREINADOR[variante] = TEXTOS_TREINADOR[base];
}
// Outra metade dos Estádios lendários compartilha o texto.
TEXTOS_TREINADOR['me06-095'] = TEXTOS_TREINADOR['me06-094'];
TEXTOS_TREINADOR['me06-097'] = TEXTOS_TREINADOR['me06-096'];
TEXTOS_TREINADOR['me06-099'] = TEXTOS_TREINADOR['me06-098'];

function textoTreinador(id) {
  const textos = TEXTOS_TREINADOR[id];
  if (!textos) return '';
  return textos[lang()] || textos['pt-BR'] || textos.en || '';
}
function treinadorSuportado(id) {
  const eff = efeitoDaCarta(efeitos, id);
  return Boolean(eff?.treinador || eff?.ferramenta);
}
// Aviso "sem suporte" ANTES da batalha (v0.4.1): selo visível no
// construtor (grade e painel), na leitura, na coleção e no pacote.
// Não impede colocar no deck — só avisa claramente.
const semSuporte = (id) => cartaSemSuporte(catalogs.en?.[id], efeitos);
const seloSemSuporteHtml = (id) => (semSuporte(id)
  ? `<span class="selo-sem-suporte" title="${esc(tr('efeitoNaoSuportado'))}">${iconeHtml('alerta')} ${esc(tr('seloSemSuporte'))}</span>`
  : '');


// ---------- Retomar batalha interrompida (r1-r6) ----------
// Oferta (r1) na faixa da tela Batalhar; um envelope por arquivo
// de carreira (r2), separado do save da carreira. Escopo (r3):
// Carreira (aleatoria)/Livre/Competitivo/Espelho/Rival salvam a
// cada ação concluída (r6); IA vs IA e Teste nunca salvam. O
// envelope e a entrada do histórico levam o mesmo batalhaId
// (r4): fim retomado cujo id já está no histórico nunca credita
// de novo. Versão anterior (r5): ao detectar, descarta — apaga
// o envelope daquela carreira, sem faixa nem tentar retomar.
// Só salva em ponto estável: com escolhaUI aberta (escolha no
// meio da ação, continuação numa closure) NÃO salva — vale o
// checkpoint da última ação concluída e a carta volta p/ a mão.
// Pendente do motor (promover etc.) é estado e salva normal.
function idsConhecidosCatalogo() {
  const ids = Object.keys(catalogs.en || {});
  if (!ids.length) return null; // catálogo não carregou: não julga
  const conhecidos = new Set(ids);
  for (const id of Object.keys(BASIC_ENERGY_CATALOG_ID)) {
    conhecidos.add(id);
  }
  return conhecidos;
}
function podeSalvarBatalha(alvo) {
  return batalhaRetomavel(alvo) && Boolean(alvo.batalhaId) &&
    Boolean(alvo.carreiraArquivo) && !alvo.escolhaUI &&
    !alvo.batalhaSalvaEncerrada;
}
function enfileirarBatalhaSalva(operacao) {
  // PUT/DELETE em fila: apagar nunca passa na frente de um salvar
  // anterior (ressuscitaria o envelope) nem o contrário.
  const promessa = filaSalvarBatalha.then(operacao).catch(() => {});
  filaSalvarBatalha = promessa;
  return promessa;
}
function salvarBatalhaAgora(alvo = batalha, { keepalive = false } = {}) {
  if (!podeSalvarBatalha(alvo)) return Promise.resolve(false);
  let envelope;
  try {
    envelope = serializarPartida({
      state: alvo.state, tipoBatalha: alvo.tipoBatalha,
      meta: alvo.meta || null, moedaFace: alvo.moedaFace || null,
      carreiraArquivo: alvo.carreiraArquivo,
      batalhaId: alvo.batalhaId,
      recompensaAplicada: alvo.recompensaAplicada,
      recompensa: alvo.recompensa || null,
      versaoJogo: tr('version'),
    });
  } catch (e) {
    // Falha ao salvar nunca trava a partida: no máximo a faixa
    // de retomada não aparece depois.
    console.error('Falha ao serializar a batalha p/ retomar', e);
    return Promise.resolve(false);
  }
  if (carreiraAtual?.arquivo === alvo.carreiraArquivo) {
    batalhaSalvaEnvelope = envelope;
    batalhaSalvaArquivo = alvo.carreiraArquivo;
  }
  if (keepalive) {
    // Fechando a página/janela: emite já, sem esperar a fila.
    return storeSavedBattle(platform, alvo.carreiraArquivo,
      envelope, { keepalive: true }).catch(() => false);
  }
  return enfileirarBatalhaSalva(() =>
    storeSavedBattle(platform, alvo.carreiraArquivo, envelope));
}
function agendarSalvarBatalha(alvo = batalha) {
  if (!podeSalvarBatalha(alvo)) return;
  clearTimeout(timerSalvarBatalha);
  timerSalvarBatalha = setTimeout(() => {
    // Só o alvo ainda vivo salva: partida que já terminou/saiu
    // foi apagada na finalização e não pode ressuscitar.
    if (batalha === alvo) void salvarBatalhaAgora(alvo);
  }, 250);
}
function apagarBatalhaSalva(arquivo) {
  if (!arquivo) return Promise.resolve(false);
  clearTimeout(timerSalvarBatalha);
  if (batalhaSalvaArquivo === arquivo) {
    batalhaSalvaEnvelope = null;
  }
  return enfileirarBatalhaSalva(() =>
    deleteSavedBattle(platform, arquivo));
}
// Apaga só o envelope DESTA partida: Teste/IA vs IA terminando
// nunca apaga a batalha retomável guardada da carreira.
function apagarBatalhaSalvaDoAlvo(alvo) {
  if (!batalhaRetomavel(alvo) || !alvo.batalhaId ||
      !alvo.carreiraArquivo) return Promise.resolve(false);
  alvo.batalhaSalvaEncerrada = true;
  return apagarBatalhaSalva(alvo.carreiraArquivo);
}
let batalhaSalvaCarregando = null;
function carregarBatalhaSalva() {
  const arquivo = carreiraAtual?.arquivo;
  if (!arquivo || batalhaSalvaArquivo === arquivo) {
    return Promise.resolve();
  }
  if (batalhaSalvaCarregando) return batalhaSalvaCarregando;
  batalhaSalvaCarregando = (async () => {
    const envelope = await loadSavedBattle(platform, arquivo)
      .catch(() => null);
    if (carreiraAtual?.arquivo !== arquivo) return;
    batalhaSalvaArquivo = arquivo;
    batalhaSalvaEnvelope = null;
    if (envelope) {
      const r = envelope.carreiraArquivo &&
          envelope.carreiraArquivo !== arquivo
        ? { ok: false, erro: 'carreira diferente' }
        : restaurarPartida(envelope, {
            cards: catalogs.en, effects: efeitos,
            markers: marcadores,
            idsConhecidos: idsConhecidosCatalogo(),
            versaoAtual: tr('version'),
          });
      if (r.ok) {
        batalhaSalvaEnvelope = envelope;
      } else if (r.erro === 'versao-diferente') {
        // r5: salva de versão anterior descarta ao detectar —
        // apaga o envelope desta carreira (pela fila, p/ não
        // ressuscitar nem apagar um salvar posterior), envelope
        // em memória fica null e a faixa não aparece.
        await apagarBatalhaSalva(arquivo);
      } else {
        // Malformada/fora do escopo/carta fora do catálogo:
        // descarta com aviso discreto e segue o jogo normal.
        console.error('Batalha salva descartada:', r.erro);
        await deleteSavedBattle(platform, arquivo).catch(() => {});
        mostrarFeedback(tr('batalhaSalvaInvalida'));
      }
    }
    if (telaAtual === 'batalhaIA') telaBatalhaIA();
    else if (telaAtual === 'lideres') telaLideres();
  })().finally(() => { batalhaSalvaCarregando = null; });
  return batalhaSalvaCarregando;
}
function faixaBatalhaSalvaHtml() {
  if (!batalhaSalvaEnvelope ||
      batalhaSalvaArquivo !== carreiraAtual?.arquivo) return '';
  const resumo = resumoPartida(batalhaSalvaEnvelope);
  if (!resumo) return '';
  const nome = resumo.nomeOponente || resumo.nomes?.[1] || '';
  const detalhe = resumo.fase === 'preparacao'
    ? tr('batalhaSalvaPreparacao', { nome })
    : resumo.fase === 'fim'
      ? tr('batalhaSalvaFim', { nome })
      : tr('batalhaSalvaDetalhe', {
          nome, turno: resumo.turno,
          premiosEu: resumo.premios[0]?.tomados ?? 0,
          premiosOponente: resumo.premios[1]?.tomados ?? 0,
        });
  const extra = resumo.fase !== 'jogando' ? ''
    : resumo.pendente?.jogador === 0
      ? ` · ${tr('batalhaSalvaEsperandoEscolha')}`
      : resumo.jogadorAtual === 1
        ? ` · ${tr('batalhaSalvaVezOponente')}` : '';
  // r1: faixa na Batalhar. Só envelope válido da versão atual
  // chega aqui (r5 já descartou o de versão anterior ao
  // carregar), então Continuar nasce sempre habilitado.
  return `<div class="batalha-salva">
    <h3>${esc(tr('batalhaEmAndamento'))}</h3>
    <div class="meta">${esc(detalhe + extra)}</div>
    <button class="botao destaque" id="continuar-batalha-salva">${esc(tr('continuarBatalha'))}</button>
    <button class="botao" id="descartar-batalha-salva">${esc(tr('descartarBatalhaSalva'))}</button>
  </div>`;
}
function ligarFaixaBatalhaSalva() {
  document.getElementById('continuar-batalha-salva')
    ?.addEventListener('click', () => continuarBatalhaSalva());
  document.getElementById('descartar-batalha-salva')
    ?.addEventListener('click', async () => {
      // Descartar não paga recompensa nem entra no histórico.
      const idDescartado = batalhaSalvaEnvelope?.batalhaId;
      if (batalha?.batalhaId && batalha.batalhaId === idDescartado) {
        batalha.batalhaSalvaEncerrada = true;
      }
      await apagarBatalhaSalva(carreiraAtual?.arquivo);
      if (telaAtual === 'batalhaIA') telaBatalhaIA();
      else if (telaAtual === 'lideres') telaLideres();
    });
}
function continuarBatalhaSalva() {
  const envelope = batalhaSalvaEnvelope;
  const arquivo = carreiraAtual?.arquivo;
  if (!envelope || !arquivo) return;
  const r = restaurarPartida(envelope, {
    cards: catalogs.en, effects: efeitos, markers: marcadores,
    idsConhecidos: idsConhecidosCatalogo(),
    versaoAtual: tr('version'),
  });
  if (!r.ok) {
    if (r.erro === 'versao-diferente') {
      // r5, rede de segurança: o normal é o descarte já no
      // carregarBatalhaSalva; se um envelope de versão anterior
      // chegar até aqui, apaga o desta carreira sem retomar e
      // sem faixa (apagar limpa o envelope em memória).
      void apagarBatalhaSalva(arquivo);
    } else {
      console.error('Batalha salva descartada:', r.erro);
      void apagarBatalhaSalva(arquivo);
      mostrarFeedback(tr('batalhaSalvaInvalida'));
    }
    if (telaAtual === 'batalhaIA') telaBatalhaIA();
    return;
  }
  fecharModal();
  popupColecaoMudou = false;
  registroAberto = false; // Registro reabre fechado, como sempre
  const chavesLog = new Set((r.state.log || []).map((e) => e.chave));
  batalha = {
    state: r.state, tipoBatalha: r.tipoBatalha, meta: r.meta,
    batalhaId: r.batalhaId, carreiraArquivo: arquivo,
    recompensaAplicada: r.recompensaAplicada,
    recompensa: r.recompensa, recompensaSalva: false,
    erroSalvarRecompensa: false, finalizando: null,
    tentativasFinalizar: 0, timerRevisao: null,
    selecaoMao: null, escolhaUI: null, arrastando: null,
    modoAlvo: null, suprimirClique: false, iaJogando: false,
    destaqueUid: null, geracao: proximaGeracaoBatalha(),
    moedaFace: r.moedaFace || sortearMoedaPartida(),
    animSnapshot: null,
    // Moeda inicial não gira de novo ao retomar.
    moedaInicialAnimada: true, moedaInicialRevelada: true,
    animacaoAte: 0, animacoesAtivas: [], mascaraPromocaoUid: null,
    filaAnimCartas: [], animCartasAtuais: [],
    animCartasRodando: false, animCartasAte: 0,
    // Fim já finalizado antes de fechar (r4): vitrine e linhas
    // do Registro não repetem.
    vitrineTrocada: batalhaJaNoHistorico(
      carreiraAtual.dados, r.batalhaId),
    motivoNoRegistro: chavesLog.has('logMotivoFim'),
    recompensaNoRegistro: chavesLog.has('recompensaRecebida') ||
      chavesLog.has('recompensaDesistencia') ||
      chavesLog.has('livreSemRecompensa'),
  };
  const alvo = batalha;
  irPara('batalha');
  if (r.state.fase === 'fim') {
    // Mostra o fim e finaliza (r4: id já no histórico só mostra
    // e apaga; sem id, credita uma única vez agora).
    void finalizarBatalhaSeFim(alvo).then(() => {
      if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
    });
  } else if (r.state.fase === 'jogando' &&
      (r.state.jogadorAtual === 1 || r.state.pendente?.jogador === 1)) {
    // Vez da IA (ou pendente dela): resolve e continua o turno.
    void aposAcaoBatalha();
  }
  // Preparação/vez dele/pendente dele: a tela já desenhou o
  // estado retomado (Ativo/Banco e escolha como estavam).
}
// Flush do checkpoint: fechar/recarregar/esconder a página
// grava o ponto estável atual na hora (r6).
window.addEventListener('pagehide', () => {
  void salvarBatalhaAgora(batalha, { keepalive: true });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    void salvarBatalhaAgora(batalha, { keepalive: true });
  }
});

// ---------- Modo IA vs IA (v0.6): assistir, sem recompensa/save ----------
function decksParaIAvsIA() {
  const opcoes = [];
  for (const tipo of ['grama', 'fogo', 'agua']) {
    if (decksIniciais?.[tipo]) {
      opcoes.push({ valor: `inicial:${tipo}`,
        nome: decksIniciais[tipo].nome, cartas: decksIniciais[tipo].cartas });
    }
  }
  for (const d of carreiraAtual?.dados.decksCarreira || []) {
    // Só deck válido pelas regras (60/Básico/cópias): deck incompleto
    // fazia o IA vs IA travar na preparação (v0.6.1). v0.11: posse não
    // importa aqui — deck com cartas que ele ainda não tem pode ser
    // usado pelo IA vs IA.
    const v = validateDeck(d.cartas, { cardsById: catalogs.en });
    if (v.valido) {
      opcoes.push({ valor: `carreira:${d.id}`, nome: d.nome, cartas: d.cartas });
    }
  }
  // v0.12: listas competitivas jogáveis entram no Livre e no
  // IA vs IA pela mesma lista de opções, sem redesenhar as telas
  // (posse não importa aqui, como nos decks dele acima).
  for (const lista of listasCompetitivasJogaveis()) {
    opcoes.push({ valor: `competitivo:${lista.id}`,
      nome: rotuloListaCompetitiva(lista), cartas: lista.cartas });
  }
  return opcoes;
}
function telaIAvsIA() {
  // v0.11.6: IA vs IA é seleção em "Outras Batalhas" na tela
  // Batalhar, com a escolha dos decks na própria página — sem
  // página separada. A rota antiga só aponta p/ lá.
  selecaoIA.modo = 'iaVsIa';
  return telaBatalhaIA();
}
function iniciarBatalhaIAvsIA(deckA, deckB) {
  // Modal de leitura aberto não sobrevive ao início da partida: por
  // teclado (Tab) dá p/ alcançar Começar/Enfrentar atrás do pop-up e
  // a leitura ficava aberta sobre a partida nova (auditoria 2026-12-26).
  fecharModal();
  popupColecaoMudou = false;
  // Deck válido com poucos Básicos pode não posicionar Ativo no limite
  // de mulligans (startBattle 'semAtivo'); tenta outra semente em vez
  // de abrir a tela de preparação travada (v0.6.1).
  let state = null;
  for (let tentativa = 0; tentativa < 10 && !state; tentativa++) {
    const candidato = createBattle({
      deckA: expandDeck(deckA.cartas),
      deckB: expandDeck(deckB.cartas),
      cards: catalogs.en,
      effects: efeitos,
    markers: marcadores,
      markers: marcadores,
      seed: ((Date.now() + tentativa * 7919) % 2147483647) || 1,
      // Decks escolhidos por ele: cada lado se chama pelo nome
      // do deck/lista dele (v0.16.0), sem prefixo de IA.
      nomes: [nomeDoDeckEscolhido(deckA.nome, { nomes: nomesIA }),
        nomeDoDeckEscolhido(deckB.nome, { nomes: nomesIA,
          evitar: deckA.nome })],
      iaA: true, iaB: true,
    });
    if (startBattle(candidato).ok) state = candidato;
  }
  if (!state) { batalha = null; selecaoIA.modo = 'iaVsIa'; irPara('batalhaIA'); return; }
  registroAberto = false; // cada partida começa com Registro fechado
  batalha = {
    state, tipoBatalha: 'iaVsIa', espectador: true, pausado: false,
    recompensaAplicada: true, recompensa: null, recompensaSalva: true,
    erroSalvarRecompensa: false, finalizando: null, tentativasFinalizar: 0,
    timerRevisao: null, selecaoMao: null, escolhaUI: null, arrastando: null,
    modoAlvo: null, suprimirClique: false, iaJogando: false,
    destaqueUid: null, geracao: proximaGeracaoBatalha(),
    moedaFace: sortearMoedaPartida(),
    animSnapshot: null, moedaInicialAnimada: false,
    animacaoAte: 0, animacoesAtivas: [], mascaraPromocaoUid: null,
    filaAnimCartas: [], animCartasAtuais: [], animCartasRodando: false,
    animCartasAte: 0,
  };
  // startBattle já rodou na tentativa acima (Ativo/Banco posicionados).
  irPara('batalha');
  rodarEspectadorIAvsIA();
}
// Loop do espectador: uma ação por vez, ritmo pausado para acompanhar.
// Pausar congela entre ações; Encerrar Disputa sai na hora. Sem
// recompensa e sem tocar no save.
async function rodarEspectadorIAvsIA() {
  const alvo = batalha;
  const { state, geracao } = alvo;
  batalha.iaJogando = true;
  try {
    telaBatalha();
    // Moeda inicial gira e revela ANTES da primeira ação (v0.16.2):
    // antes o loop esperava 1200 ms e agia 750 ms antes da
    // revelação (giro de 1950 ms), entregando quem começa. Pausar
    // durante o giro congela a moeda e este loop espera junto.
    while (batalha && batalha.geracao === geracao &&
        telaAtual === 'batalha' && !batalha.moedaInicialRevelada) {
      await dormir(120);
    }
    if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') return;
    await dormir(700);
    let guard = 0;
    while (batalha && batalha.geracao === geracao && telaAtual === 'batalha' &&
           state.fase !== 'fim' && guard++ < 600) {
      if (state.fase === 'preparacao') {
        // Morte súbita (C14): preparação da partida nova no meio
        // do espectador — moeda nova revela antes de começar.
        telaBatalha();
        while (batalha && batalha.geracao === geracao &&
            telaAtual === 'batalha' && !batalha.moedaInicialRevelada) {
          await dormir(120);
        }
        if (!batalha || batalha.geracao !== geracao ||
            telaAtual !== 'batalha') return;
        startBattle(state);
        telaBatalha();
        await dormir(700);
        continue;
      }
      while (batalha?.pausado && batalha.geracao === geracao &&
             telaAtual === 'batalha') {
        await dormir(250);
      }
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') return;
      // Moedas da ação anterior (fila/apresentação em etapas)
      // revelam antes da próxima ação aparecer (v0.16.2).
      await esperarMoedas(geracao);
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') return;
      aiResolvePending(state);
      if (state.pendente) { // segurança: nunca travar esperando escolha
        aiResolvePending(state);
        if (state.pendente) break;
      }
      const acao = aiNextAction(state, state.jogadorAtual, { dificuldade: 'dificil' });
      if (acao?.tipo === 'precisaEscolha') break; // não deve ocorrer: os dois são IA
      aiResolvePending(state);
      batalha.destaqueUid = acao?.uid || null;
      telaBatalha();
      // Espera respeitando Pausar: pausar no meio não deixa a
      // promoção/próxima ação aparecer por trás (v0.16.2).
      await esperarAnim(Math.max(acao?.tipo === 'ataque' ? 2100 : 1500,
        restoAnimacao() + 350), geracao);
      // Encerrar Disputa durante a pausa zera batalha: conferir antes
      // de tocar nela (antes dava TypeError no console, v0.6.1).
      if (!batalha || batalha.geracao !== geracao) return;
      batalha.destaqueUid = null;
      if (batalha.mascaraPromocaoUid) {
        batalha.mascaraPromocaoUid = null;
        telaBatalha();
        await esperarAnim(600, geracao);
      }
    }
    if (batalha && batalha.geracao === geracao && state.fase === 'jogando') {
      concede(state, state.jogadorAtual); // segurança anti-travamento
    }
  } catch (e) {
    console.error('Falha no modo IA vs IA', e);
  } finally {
    if (batalha === alvo) {
      alvo.iaJogando = false;
      alvo.mascaraPromocaoUid = null;
      alvo.destaqueUid = null;
      // Assistiu até o fim: a vitrine troca (v0.13). Encerrar
      // antes do fim não chega aqui com fase 'fim' disputada. A
      // vitrine é da partida capturada: se ele já saiu e começou
      // outra durante o await, nada redesenha por cima dela.
      await trocarVitrineAposPartida(alvo).catch(() => {});
      if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
    }
  }
}

function iniciarBatalha(tipoBatalha, opcoes = {}) {
  // Idem IA vs IA: Revanche/Enfrentar por teclado atrás da leitura
  // fecha o pop-up ao iniciar (auditoria 2026-12-26).
  fecharModal();
  popupColecaoMudou = false;
  const dados = carreiraAtual.dados;
  // Batalhas da Carreira (aleatória/espelho/rival/revanche) usam o
  // deck ativo e só com ele jogável (v0.11.3): ativo inválido de
  // regra ou incompleto de posse nunca entra. Teste/Livre trazem o
  // deck escolhido explicitamente.
  if (!opcoes.deckJogador) {
    const atual = deckAtualJogavel();
    if (!atual?.jogavel) { irPara('decks'); return; }
  }
  const meuDeck = opcoes.deckJogador || deckSelecionado().cartas;
  // Retomar batalha (r3): começar outra retomável com uma em
  // andamento nesta carreira pede confirmação (descartar não
  // paga recompensa nem entra no histórico). Teste/IA vs IA
  // ficam fora e nunca apagam a guardada. Envelope ainda não
  // carregado (ex.: Rival/Competitivos sem passar por Batalhar):
  // carrega e tenta de novo, p/ nunca sobrescrever em silêncio.
  if (ehTipoBatalhaRetomavel(tipoBatalha) &&
      !opcoes._retomarVerificado) {
    if (batalhaSalvaArquivo !== carreiraAtual.arquivo) {
      void carregarBatalhaSalva().then(() => iniciarBatalha(
        tipoBatalha, { ...opcoes, _retomarVerificado: true }));
      return;
    }
    if (batalhaSalvaEnvelope) {
      mostrarModalConfirmar({
        titulo: tr('confirmarDescartarBatalhaTitulo'),
        botao: tr('comecarOutraBatalha'), perigo: true,
        texto: tr('confirmarDescartarBatalhaTexto'),
        aoConfirmar: async () => {
          if (batalha?.batalhaId &&
              batalha.batalhaId === batalhaSalvaEnvelope?.batalhaId) {
            batalha.batalhaSalvaEncerrada = true;
          }
          await apagarBatalhaSalva(carreiraAtual.arquivo);
          iniciarBatalha(tipoBatalha,
            { ...opcoes, _retomarVerificado: true });
        },
      });
      return;
    }
  }
  let deckOponente;
  let nomeOponente = null; // definido por modo, abaixo (v0.16.0)
  // Meta da partida (v0.11): dificuldade/faixa/tipo/arquétipo/tema e
  // o deck do oponente, para recompensa, histórico e revanche.
  const meta = {
    dificuldade: opcoes.dificuldade || null,
    faixa: null, tipoOponente: null, arquetipo: null,
    colecaoTema: null, nomeOponente: null,
    semRecompensa: tipoBatalha === 'teste' || tipoBatalha === 'livre',
    // Beta test: líder (tipo/dificuldade da sequência) e
    // revanche (revanche aleatória não conta p/ desbloquear).
    liderTipo: null, liderDificuldade: null,
    revanche: Boolean(opcoes.revanche),
  };
  if (tipoBatalha === 'lider' && !opcoes.deckOponente) {
    // Líder de ginásio (beta): só com o líder desbloqueado e a
    // dificuldade liberada na sequência — a tela já desabilita,
    // aqui é a trava de verdade. Deck pelo gerador especialista
    // (tema do tipo + cobertura Incolor), inclusive no Lendário
    // (sem sortear deck competitivo: o deck é do tipo do líder).
    const tipoLider = opcoes.tipoLider;
    const dificuldadeLider = opcoes.dificuldade || 'facil';
    if (!dificuldadeLiderLiberada(dados, tipoLider,
        dificuldadeLider)) {
      irPara('lideres');
      return;
    }
    const gerado = gerarDeckLider({
      cardsById: catalogs.en, efeitos, tipo: tipoLider,
      dificuldade: dificuldadeLider,
      formato: formatoDoDeck(meuDeck),
      colecoes: colecoesComPacote(),
    });
    deckOponente = gerado.cartas;
    nomeOponente = tr('liderNome', { tipo: rotuloTipo(tipoLider) });
    meta.dificuldade = dificuldadeLider;
    meta.faixa = dificuldadeLider;
    meta.tipoOponente = tipoLider;
    meta.tipoPedido = tipoLider;
    meta.arquetipo = gerado.arquetipo;
    meta.colecaoTema = gerado.colecaoTema || null;
    meta.liderTipo = tipoLider;
    meta.liderDificuldade = dificuldadeLider;
  } else if (tipoBatalha === 'espelho') {
    deckOponente = meuDeck;
    nomeOponente = nomeJogador(); // Espelho: o nome dele
  } else if (tipoBatalha === 'rival' && !opcoes.deckOponente) {
    // v0.14.1: Começar batalha contra o rival é o outro momento de
    // reavaliar — antes de montar a partida, p/ a batalha usar o
    // deck escolhido atualizado. Sem pendência, usa o deck gravado
    // sem recalcular nada.
    reavaliarRivalSePendente('batalha');
    deckOponente = dados.carreira.rival.deck;
    nomeOponente = profile.configuracoes.nomeRival;
    // Recompensa pela faixa avaliada do deck dele (v0.11).
    meta.faixa = avaliarDeck(deckOponente,
      { cardsById: catalogs.en, efeitos }).faixa;
    meta.dificuldade = meta.faixa;
    persistirCarreira();
  } else if (opcoes.deckOponente) {
    // Revanche: mesmo deck do oponente da partida anterior.
    deckOponente = opcoes.deckOponente;
    // Revanche/Livre/competitivo já trazem o nome certo (pessoa da
    // partida original, nome do deck ou da lista); sem nome, sorteia
    // um de pessoa — nunca volta p/ "IA <tipo>".
    nomeOponente = opcoes.nomeOponente || sortearNomeOponenteIA();
    meta.dificuldade = opcoes.dificuldade || null;
    meta.faixa = opcoes.faixa || opcoes.dificuldade || null;
    meta.tipoOponente = opcoes.tipoOponente || null;
    meta.tipoPedido = opcoes.tipoPedido || null;
    meta.arquetipo = opcoes.arquetipo || null;
    meta.colecaoTema = opcoes.colecaoTema || null;
    meta.competitivoId = opcoes.competitivoId || null;
    meta.liderTipo = opcoes.liderTipo || null;
    meta.liderDificuldade = opcoes.liderDificuldade || null;
  } else {
    // Especialista (v0.11): dificuldade + tipo (aleatório = surpresa
    // até a revelação), formato do deck do jogador, sem repetir o
    // arquétipo da partida anterior no mesmo tipo/dificuldade.
    const dificuldade = opcoes.dificuldade || selecaoIA.dificuldade;
    const tipoPedido = opcoes.tipo || selecaoIA.tipo;
    const chaveArquetipo = `${dificuldade}:${tipoPedido}`;
    // Lendário = deck competitivo real aleatório, qualquer
    // arquétipo, nome real do dono (decisão 2026-12-30). Nivelado
    // idem quando a faixa medida do deck do jogador é lendario.
    // Rival não passa por aqui e fica preservado.
    const faixaNivelado = dificuldade === 'nivelado'
      ? avaliarDeck(meuDeck, { cardsById: catalogs.en, efeitos }).faixa
      : null;
    const listaLendario = (dificuldade === 'lendario' ||
        faixaNivelado === 'lendario')
      ? sortearListaCompetitivaLendario(listasCompetitivasJogaveis())
      : null;
    if (listaLendario) {
      deckOponente = listaLendario.cartas;
      nomeOponente = listaLendario.jogador;
      meta.tipoPedido = tipoPedido;
      meta.dificuldade = dificuldade;
      meta.faixa = 'lendario';
      meta.tipoOponente = null;
      meta.arquetipo = listaLendario.arquetipoId || listaLendario.arquetipo;
      meta.competitivoId = listaLendario.id;
      if (!meta.semRecompensa) persistirCarreira();
    } else {
    const gerado = gerarDeckEspecialista({
      cardsById: catalogs.en, efeitos, dificuldade,
      tipo: tipoPedido, formato: formatoDoDeck(meuDeck),
      deckJogador: meuDeck, colecoes: colecoesComPacote(),
      evitarArquetipo: dados.carreira.ultimoArquetipo?.[chaveArquetipo] || null,
    });
    deckOponente = gerado.cartas;
    meta.tipoPedido = tipoPedido;
    meta.dificuldade = dificuldade;
    meta.faixa = gerado.faixa || dificuldade;
    meta.tipoOponente = gerado.tipo;
    meta.arquetipo = gerado.arquetipo;
    meta.colecaoTema = gerado.colecaoTema || null;
    dados.carreira.ultimoArquetipo = dados.carreira.ultimoArquetipo || {};
    dados.carreira.ultimoArquetipo[chaveArquetipo] = gerado.arquetipo;
    // Nome de pessoa sorteado (v0.16.0): o tipo sorteado continua
    // surpresa até as cartas serem reveladas — nada de "IA <tipo>".
    nomeOponente = sortearNomeOponenteIA();
    if (!meta.semRecompensa) {
      dados.carreira.ultimoNomeIA = nomeOponente;
    }
    if (!meta.semRecompensa) persistirCarreira();
    }
  }
  // Faixa da promo (v0.12.2): dificuldade/faixa da partida; na
  // Espelho (moedas da tabela antiga, sem meta.faixa) é a faixa
  // avaliada do deck dele — o oponente é o mesmo deck. Revanche
  // antiga sem faixa gravada avalia o deck do oponente.
  if (!meta.semRecompensa) {
    meta.faixaPromo = meta.faixa || avaliarDeck(deckOponente,
      { cardsById: catalogs.en, efeitos }).faixa;
  }
  // Teste com deck menor (v0.11.3): oponente Nivelado recortado p/
  // o mesmo tamanho do deck do jogador (quando dá — abaixo de 15
  // cartas ele fica com 60) e Prêmios proporcionais ao tamanho de
  // cada deck. Sem recompensa/save/histórico, como antes.
  let premios = null;
  if (tipoBatalha === 'teste') {
    const tamanhoJogador = deckTotal(meuDeck);
    const recorte = recortarDeckParaTamanho(deckOponente, tamanhoJogador,
      { cardsById: catalogs.en });
    deckOponente = recorte.cartas;
    meta.tamanhoDeckJogador = tamanhoJogador;
    meta.tamanhoDeckOponente = recorte.total;
    premios = [premiosPorTamanhoDeck(tamanhoJogador),
      premiosPorTamanhoDeck(recorte.total)];
  }
  if (!nomeOponente) nomeOponente = sortearNomeOponenteIA();
  if (tipoBatalha === 'aleatoria' || tipoBatalha === 'teste') {
    ultimoNomeIA = nomeOponente;
    if (tipoBatalha === 'aleatoria') {
      dados.carreira.ultimoNomeIA = nomeOponente;
    }
  }
  meta.nomeOponente = nomeOponente;
  meta.tipoBatalha = tipoBatalha;
  meta.deckOponente = JSON.parse(JSON.stringify(deckOponente));
  const state = createBattle({
    deckA: expandDeck(meuDeck),
    deckB: expandDeck(deckOponente),
    cards: catalogs.en,
    effects: efeitos,
    markers: marcadores,
    seed: (Date.now() % 2147483647) || 1,
    nomes: [nomeJogador(), nomeOponente],
    iaB: true,
    premios,
  });
  // Beta test: mão inicial preparada (painel de ferramentas) —
  // troca as cartas pedidas do baralho/Prêmios p/ a mão do
  // jogador, sem mudar tamanhos. Só a batalha de teste do painel
  // passa maoPreparadaBeta; partida normal nunca entra aqui.
  let resultadoMaoBeta = null;
  if (Array.isArray(opcoes.maoPreparadaBeta) &&
      opcoes.maoPreparadaBeta.length) {
    resultadoMaoBeta = prepararMaoBeta(state,
      opcoes.maoPreparadaBeta, (id) => isBasicPokemon(state, id));
    meta.maoPreparadaBeta = resultadoMaoBeta;
  }
  registroAberto = false; // cada partida/revanche começa fechado
  batalha = {
    state, tipoBatalha, meta, recompensaAplicada: false, recompensa: null,
    // r4: id único desta partida (revanche é partida nova, id
    // novo); Teste fora do escopo (r3) não ganha id nem envelope.
    batalhaId: ehTipoBatalhaRetomavel(tipoBatalha)
      ? gerarBatalhaId() : null,
    carreiraArquivo: carreiraAtual.arquivo,
    recompensaSalva: false, erroSalvarRecompensa: false,
    finalizando: null, tentativasFinalizar: 0, timerRevisao: null,
    selecaoMao: null, escolhaUI: null, arrastando: null, modoAlvo: null,
    suprimirClique: false, iaJogando: false, destaqueUid: null,
    geracao: proximaGeracaoBatalha(),
    // Pokémon da cara da moeda: escolhido/sorteado uma vez por partida
    // e o mesmo em todas as jogadas de moeda dela.
    moedaFace: sortearMoedaPartida(),
    animSnapshot: null, moedaInicialAnimada: false,
    animacaoAte: 0, animacoesAtivas: [], mascaraPromocaoUid: null,
    filaAnimCartas: [], animCartasAtuais: [], animCartasRodando: false,
    animCartasAte: 0,
  };
  irPara('batalha');
  if (resultadoMaoBeta) {
    const total = resultadoMaoBeta.naMao.length +
      resultadoMaoBeta.naoEncontradas.length;
    mostrarFeedback(`Mão preparada: ${
      resultadoMaoBeta.naMao.length}/${total} carta(s) na mão${
      resultadoMaoBeta.naoEncontradas.length
        ? ` — fora do deck: ${
          resultadoMaoBeta.naoEncontradas.join(', ')}` : ''}${
      resultadoMaoBeta.basicoForcado
        ? ` — Básico ${resultadoMaoBeta.basicoForcado.entrou} ` +
          'entrou p/ a preparação não travar' : ''}.`);
  }
  // Checkpoint já na preparação (r6): recarregar antes do
  // Começar retoma com a mão/Ativo/Banco como estavam.
  void salvarBatalhaAgora(batalha);
}

// Revanche (v0.11): mesmo deck do oponente, partida nova, mesmas
// recompensas da dificuldade daquela partida; o deck do jogador é o
// que ele estiver usando no momento.
function iniciarRevanche(entrada) {
  if (!entrada?.deckOponente?.length) return;
  const atual = deckAtualJogavel();
  if (!atual?.jogavel) return;
  // Revanche de lista competitiva continua 'competitivo' no
  // histórico (v0.12.1; antes virava 'aleatoria', só o
  // competitivoId denunciava a origem). Recompensa é a mesma:
  // faixa gravada, sem os 25% do Rival.
  iniciarBatalha(
    entrada.tipo === 'rival' || entrada.tipo === 'competitivo' ||
      entrada.tipo === 'lider'
      ? entrada.tipo : 'aleatoria', {
    revanche: true,
    liderTipo: entrada.liderTipo || null,
    liderDificuldade: entrada.liderDificuldade || null,
    deckOponente: entrada.deckOponente,
    // Mesmo nome da partida original (pessoa/lista); Espelho volta
    // a ser o nome dele, Rival o nome configurado, e histórico
    // antigo "IA <tipo>" sorteia nome novo p/ não vazar o tipo.
    nomeOponente: nomeParaRevanche(entrada, {
      nomeJogador: nomeJogador(),
      nomeRival: profile.configuracoes.nomeRival,
      nomes: nomesIA, evitar: evitarNomesIA(),
    }),
    dificuldade: entrada.dificuldade,
    faixa: entrada.faixa || entrada.dificuldade,
    tipoOponente: entrada.tipoOponente,
    tipoPedido: entrada.tipoPedido || null,
    arquetipo: entrada.arquetipo,
    colecaoTema: entrada.colecaoTema,
    competitivoId: entrada.competitivoId || null,
  });
}

// Enfrentar lista competitiva real (v0.12): IA pilotando o deck da
// lista com pilotagem cheia (dificuldade alta no rodarTurnoIA via
// meta.dificuldade), recompensa pela faixa avaliada do deck, sem os
// 25% do Rival. Histórico/revanche/copiar funcionam pelo caminho
// comum (deckOponente + faixa gravados).
function iniciarBatalhaCompetitivo(lista) {
  if (!lista || !listaCompetitivaJogavel(lista)) return;
  const faixa = avaliarDeck(lista.cartas,
    { cardsById: catalogs.en, efeitos }).faixa;
  iniciarBatalha('competitivo', {
    deckOponente: lista.cartas,
    nomeOponente: `${lista.arquetipo} — ${lista.jogador}`,
    dificuldade: 'lendario',
    faixa,
    arquetipo: lista.arquetipoId || lista.arquetipo,
    competitivoId: lista.id,
  });
}

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Um Pokémon em campo: barra de vida + número de HP acima da carta,
// Energias anexadas como ícones, Ferramenta como miniatura atrás
// (clicável) e condições especiais com marcador/rotação (v0.4).
// Marcadores físicos das condições (como no jogo real): token roxo com
// caveira = envenenado, token laranja com chama = queimado. Dormindo/
// paralisado/confuso giram a carta (ver rotacaoCondicao) e ganham um
// selo pequeno; o efeito visual breve aparece só ao ganhar o status e
// ao tomar dano dele (animarMudancasBatalha).
const MARCADOR_CONDICAO = {
  envenenado: `<span class="marcador marcador-veneno" title="{t}">${iconeHtml('caveira')}</span>`,
  queimado: `<span class="marcador marcador-queimadura" title="{t}">${iconeHtml('fogo')}</span>`,
  adormecido: `<span class="selo-condicao cond-adormecido" title="{t}">${iconeHtml('lua', true)}</span>`,
  paralisado: `<span class="selo-condicao cond-paralisado" title="{t}">${iconeHtml('raio')}</span>`,
  confuso: `<span class="selo-condicao cond-confuso" title="{t}">${iconeHtml('estrela')}</span>`,
};

function pokemonHtml(state, inst, { virada = false, destacado = false, alvoValido = false, ativo = false } = {}) {
  const classe = ativo ? 'poke poke-ativo' : 'poke';
  if (!inst) {
    // Lugar vazio (Banco/Ativo): só o contorno, sem palavra
    // nenhuma dentro (v0.16.3).
    return `<div class="${classe} slot-vazio" aria-hidden="true"></div>`;
  }
  if (virada) {
    // Preparação: o Pokémon do oponente fica virado até a revelação.
    return `<div class="${classe} virada" data-uid="${inst.uid}" title="${esc(tr('cartaVirada'))}">
      <img class="poke-img" src="../img/verso-carta.jpg" alt="${esc(tr('cartaVirada'))}" draggable="false">
    </div>`;
  }
  const def = cardDef(state, inst.id);
  const loc = cartaLocalizada(inst.id)?.card;
  const hp = remainingHp(state, inst);
  const hpMax = hpMaxMotor(state, inst) || def.hp || hp;
  const barra = estadoBarraVida(hp, hpMax);
  const img = imagemCarta(loc, 'low');
  const rotacao = rotacaoCondicao(inst.condicoes);
  const marcadores = Object.keys(inst.condicoes)
    .map((c) => (MARCADOR_CONDICAO[c] || '')
      .replace('{t}', esc(tr(`cond_${c}`)))).join('');
  const ferramentasHtml = ferramentasDe(inst).map((fid) => {
    const locFerr = cartaLocalizada(fid)?.card;
    const imgFerr = imagemCarta(locFerr, 'low');
    return `<div class="ferramenta-mini" data-ferramenta="${inst.uid}"
        data-ferramenta-id="${esc(fid)}"
        title="${esc(tr('ferramentaEquipada'))}: ${esc(nomeCarta(fid))}">
        ${imgFerr ? `<img src="${esc(imgFerr)}" alt="${esc(nomeCarta(fid))}" draggable="false">`
          : `<span>${esc(nomeCarta(fid))}</span>`}
      </div>`;
  }).join('');
  const condicoesTexto = Object.keys(inst.condicoes)
    .map((c) => tr(`cond_${c}`)).join(', ');
  // Efeito breve só enquanto a condição existe — ou quando foi o
  // dano dela no checkup (queimado que se recupera na moeda: o efeito de fogo
  // aparece pelo dano, mas o marcador já saiu). Condição removida
  // (cura/evolução/recuo/troca/fim de turno) não deixa efeito grudado.
  const animAtiva = (batalha.animacoesAtivas || [])
    .find((a) => a.uid === inst.uid && a.ate > Date.now());
  return `<div class="${classe} ${destacado ? 'destacado' : ''} ${alvoValido ? 'alvo-valido' : ''}
      ${batalha.destaqueUid === inst.uid ? 'destaque-acao' : ''}
      ${animAtiva?.dano ? 'tomando-dano' : ''}"
      data-uid="${inst.uid}" data-carta-id="${esc(inst.id)}"
      title="${esc(nomeCarta(inst.id))}${condicoesTexto ? ` — ${esc(condicoesTexto)}` : ''}">
    <div class="barra-vida ${ativo ? '' : 'barra-banco'}" title="${esc(nomeCarta(inst.id))} — ${hp} / ${hpMax} ${esc(tr('hp'))}">
      <div class="barra-vida-topo">
        ${ativo ? `<span class="barra-vida-nome">${esc(nomeCarta(inst.id))}</span>` : ''}
        <span class="barra-vida-numero">${hp} / ${hpMax} <span class="barra-vida-sufixo">${esc(tr('hp'))}</span></span>
      </div>
      <span class="barra-vida-trilho">
        <span class="barra-vida-preenchimento ${barra.faixa}" data-barra-hp
          style="width:${barra.percentual}%"></span>
        <span class="barra-vida-marcas" aria-hidden="true" style="--marca:${(1000 / hpMax).toFixed(2)}%"></span>
      </span>
    </div>
    ${animAtiva?.dano ? `<span class="numero-dano">−${animAtiva.dano}</span>` : ''}
    ${animAtiva?.condicao && (animAtiva.condicaoDano ||
        inst.condicoes[animAtiva.condicao])
      ? efeitoStatusHtml(animAtiva.condicao) : ''}
    ${ferramentasHtml}
    <div class="poke-carta ${rotacao ? `rotacao-${Math.abs(rotacao)}` : ''}"
        ${rotacao ? `style="transform:rotate(${rotacao}deg)${Math.abs(rotacao) === 90 ? ' scale(.8)' : ''}"` : ''}>
      ${img ? `<img class="poke-img" src="${esc(img)}" alt="${esc(nomeCarta(inst.id))}" draggable="false">`
        : `<div class="poke-sem-img">${esc(nomeCarta(inst.id))}</div>`}
      ${marcadores ? `<div class="marcadores">${marcadores}</div>` : ''}
    </div>
    ${inst.dano ? `<span class="selo-dano" title="${esc(tr('danoRecebido', { n: inst.dano }))}">${inst.dano}</span>` : ''}
    ${inst.energias.length ? `<div class="energias-anexadas" title="${esc(tr('energiasAnexadas'))}">
      ${energiasAnexadasHtml(inst.energias, {
        ativo, ehBasica: isBasicEnergyId, nomeCarta,
      })}</div>` : ''}
    <span class="poke-nome-oculto">${esc(nomeCarta(inst.id))} ${hp}/${hpMax} ${esc(tr('hp'))}</span>
  </div>`;
}

function premiosHtml(jogador, lado) {
  const indice = lado === 'jogador' ? 0 : 1;
  const aj = ajustesAnimCartas();
  // Último Prêmio: a pilha some no início da viagem p/ a mão, sem
  // duplicar pilha + carta voando (contadorPilhaOrigemAnimacao).
  const n = contadorPilhaOrigemAnimacao(jogador.premios.length,
    aj.premiosExtra[indice], aj.premiosIniciadas[indice]);
  // Prêmios acabados (v0.16.3, pedido dele): a carta virada fica
  // invisível (opacidade 0) mantendo o lugar; contador 0 e rótulo
  // continuam, sem poluir. n já conta a animação em andamento.
  // Prêmio virado para cima (Cresselia/Bother-Bot, grupo 3):
  // renderizado de frente ao lado da pilha, clicável p/ ler, nos
  // dois lados (inclusive espectador). O índice já vem ajustado
  // do motor quando Prêmios são pegados (pegarPremio).
  const virados = [...new Set(jogador.premiosVirados || [])]
    .filter((k) => k >= 0 && k < jogador.premios.length)
    .sort((a, b) => a - b);
  const viradosHtml = virados.length ? `<div class="premios-virados">
    ${virados.map((k) => {
      const id = jogador.premios[k];
      const img = imagemCarta(cartaLocalizada(id)?.card, 'low');
      return `<button type="button" class="premio-virado"
          data-premio-virado="${esc(id)}"
          title="${esc(tr('premioVirado', { carta: nomeCarta(id) }))}">
        ${img ? `<img src="${esc(img)}" alt="${esc(nomeCarta(id))}" draggable="false">`
          : `<span>${esc(nomeCarta(id))}</span>`}
      </button>`;
    }).join('')}
  </div>` : '';
  return `<div class="premios premios-${lado}" title="${esc(tr('premiosRestantes', { n }))}">
    <div class="pilha-carta ${n === 0 ? 'pilha-acabada' : ''}" data-ancora="premios-${lado}">${versoCartaHtml('pilha-img')}
      <span class="contador">${n}</span></div>
    <span class="pilha-rotulo">${esc(tr('premios'))}</span>
    ${viradosHtml}
  </div>`;
}

// Deck (virado, com contador) e descarte (topo visível, contador,
// clicável para ver todas as cartas descartadas daquele lado).
function pilhasHtml(jogador, indice, lado) {
  const aj = ajustesAnimCartas();
  // Última carta do deck: a pilha some no início da viagem p/ a
  // mão, sem duplicar pilha + carta voando. deckMenos (carta
  // voltando ao deck ainda em viagem) continua fora da conta até
  // pousar, como antes.
  const nDeck = contadorPilhaOrigemAnimacao(
    Math.max(0, jogador.deck.length - aj.deckMenos[indice]),
    aj.deckExtra[indice], aj.deckIniciadas[indice]);
  const nDescarte = Math.max(0, jogador.descarte.length - aj.descarteMenos[indice]);
  const topo = jogador.descarte[nDescarte - 1];
  const topoImg = topo ? imagemCarta(cartaLocalizada(topo)?.card, 'low') : '';
  // Zona Perdida (grupo 3): pilha visível e clicável, só quando
  // tem carta — zona pública, a carta não some da tela.
  const perdida = jogador.zonaPerdida || [];
  const topoPerdida = perdida[perdida.length - 1];
  const topoPerdidaImg = topoPerdida
    ? imagemCarta(cartaLocalizada(topoPerdida)?.card, 'low') : '';
  const zonaPerdidaHtml = perdida.length ? `
    <button type="button" class="pilha pilha-zona-perdida"
        data-zona-perdida="${indice}"
        title="${esc(tr('verZonaPerdida'))} — ${esc(tr('zonaPerdida'))}: ${perdida.length}">
      <div class="pilha-carta" data-ancora="zona-perdida-${lado}">
        ${topoPerdidaImg ? `<img class="pilha-img" src="${esc(topoPerdidaImg)}" alt="${esc(nomeCarta(topoPerdida))}" draggable="false">`
          : `<span class="pilha-sem-img">${esc(nomeCarta(topoPerdida))}</span>`}
        <span class="contador">${perdida.length}</span>
      </div>
      <span class="pilha-rotulo">${esc(tr('zonaPerdida'))}</span>
    </button>` : '';
  return `<div class="pilhas pilhas-${lado}">
    <div class="pilha" title="${esc(tr('deck'))}: ${nDeck}">
      <div class="pilha-carta ${nDeck === 0 ? 'pilha-acabada' : ''}" data-ancora="deck-${lado}">${versoCartaHtml('pilha-img')}
        <span class="contador">${nDeck}</span></div>
      <span class="pilha-rotulo">${esc(tr('deck'))}</span>
    </div>
    <button type="button" class="pilha pilha-descarte" data-descarte="${indice}"
        title="${esc(tr('verDescarte'))} — ${esc(tr('descarte'))}: ${nDescarte}">
      <div class="pilha-carta ${topo ? '' : 'pilha-vazia'}" data-ancora="descarte-${lado}">
        ${topoImg ? `<img class="pilha-img" src="${esc(topoImg)}" alt="${esc(nomeCarta(topo))}" draggable="false">`
          : topo ? `<span class="pilha-sem-img">${esc(nomeCarta(topo))}</span>`
          : ''}
        <span class="contador">${nDescarte}</span>
      </div>
      <span class="pilha-rotulo">${esc(tr('descarte'))}</span>
    </button>
    ${zonaPerdidaHtml}
  </div>`;
}

function nomeLadoHtml(jogador, lado) {
  // v0.15.0: só o nome — sem "Prêmios restantes" embaixo (a pilha
  // de Prêmios à esquerda já mostra a quantidade).
  return `<div class="nome-lado nome-${lado}" title="${esc(jogador.nome)}">
    <strong>${esc(jogador.nome)}</strong>
  </div>`;
}

// v0.9: carta entrando na mão já ocupa o lugar final dela, com
// opacidade 0 (igual à carta segurada no arrastar); a cópia viajante
// anima até esse lugar exato e, ao pousar, a opacidade sai. As cartas
// que entram são anexadas ao fim da mão pelo motor, então casamos as
// ocorrências de trás para frente.
function indicesMaoEntrando(mao, ids) {
  const indices = new Set();
  for (let k = (ids || []).length - 1; k >= 0; k--) {
    for (let i = mao.length - 1; i >= 0; i--) {
      if (!indices.has(i) && mao[i] === ids[k]) { indices.add(i); break; }
    }
  }
  return indices;
}
function maoOponenteHtml(jogador) {
  const entrando = indicesMaoEntrando(jogador.mao,
    ajustesAnimCartas().maoEntrando[1]);
  const maoVisivel = jogador.mao;
  const n = maoVisivel.length;
  const nPousadas = n - entrando.size;
  // v0.8.3: leque calculado p/ qualquer quantidade (1-59): a carta
  // encolhe um pouco e a sobreposição aperta (CSS), sem vazar da tela
  // nem cobrir o Banco — cada carta mantém uma faixa clicável.
  const estilo = (base, piso, inicio, passo) =>
    ` style="--n-mao:${Math.max(1, n)};--h-mao-opp:${Math.max(piso, base - Math.max(0, n - inicio) * passo).toFixed(1)}px"`;
  const grande = n > 12 ? ' mao-grande' : '';
  if (batalha?.espectador) {
    // IA vs IA: as mãos dos dois lados ficam visíveis para assistir,
    // em faixa própria no topo (não sobre o Banco — v0.8.3).
    return `<div class="mao-oponente mao-visivel${grande}"${estilo(86, 54, 8, 0.7)} title="${esc(tr('maoOponente'))}: ${nPousadas}">
      ${maoVisivel.map((id, idx) => {
        const img = imagemCarta(cartaLocalizada(id)?.card, 'low');
        return `<span class="mao-visivel-carta${entrando.has(idx) ? ' entrando-mao' : ''}" data-mao-visivel="${esc(id)}"
          title="${esc(nomeCarta(id))}">${img
            ? `<img src="${esc(img)}" alt="${esc(nomeCarta(id))}" draggable="false">`
            : `<span>${esc(nomeCarta(id))}</span>`}</span>`;
      }).join('')}
    </div>`;
  }
  // Posição na mão da IA não rastreável (grupo 5): a carta
  // entrando (opacidade 0 reservando o lugar, destino da viagem)
  // entra numa posição visual pseudo-aleatória estável entre os
  // versos, não sempre no fim — senão dá p/ acompanhar qual verso
  // é a recém-comprada/revelada. Versos são idênticos: ao pousar,
  // o redesenho na ordem da mão é invisível.
  const ordemVisual = maoVisivel.map((id, idx) => idx)
    .filter((idx) => !entrando.has(idx));
  for (const idx of entrando) {
    let h = 0;
    for (const ch of `${maoVisivel[idx]}:${n}:${idx}`) {
      h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    }
    ordemVisual.splice(h % (ordemVisual.length + 1), 0, idx);
  }
  return `<div class="mao-oponente${grande}"${estilo(64, 44, 10, 0.4)} title="${esc(tr('maoOponente'))}: ${nPousadas}">
    ${ordemVisual.map((idx) => versoCartaHtml(
      `mao-oponente-carta${entrando.has(idx) ? ' entrando-mao' : ''}`)).join('')}
  </div>`;
}

function logTexto(state, e) {
  const params = { ...e.params };
  if (typeof params.jogador === 'number') params.jogador = state.jogadores[params.jogador].nome;
  if (typeof params.primeiro === 'number') params.primeiro = state.jogadores[params.primeiro].nome;
  if (params.moeda) params.moeda = tr(params.moeda);
  if (params.carta) params.carta = nomeCarta(params.carta);
  if (params.alvo) params.alvo = nomeCarta(params.alvo);
  if (params.condicao) params.condicao = tr(`cond_${params.condicao}`);
  if (e.chave === 'logMotivoFim' && params.motivo) {
    params.motivo = tr(`motivo_${params.motivo}`);
  }
  return tr(e.chave, params);
}

// Log lateral estilo chat: mensagens do jogador à direita (azul), do
// oponente à esquerda (vermelho), avisos do jogo no centro, com o nome
// de quem fez a ação. Sempre visível, rola sozinho.
function chatLogHtml(state) {
  const ocultarMoeda = batalha?.moedaLogOculta ||
    !batalha?.moedaInicialRevelada;
  const msgs = state.log
    // logInicio também diz quem joga primeiro: some até a moeda
    // inicial revelar (v0.16.2), mas não some a cada moeda do jogo.
    .filter((e) => (batalha?.moedaInicialRevelada ||
        e.chave !== 'logInicio') &&
      (!ocultarMoeda ||
        !['logMoedaCara', 'logMoedaCoroa', 'logMoedaInicial'].includes(e.chave)))
    .slice(-80).map((e) => {
    const dono = typeof e.params.jogador === 'number' ? e.params.jogador : null;
    const classe = dono === 0 ? 'meu' : dono === 1 ? 'dele' : 'sistema';
    const nome = dono !== null
      ? `<span class="chat-nome">${esc(state.jogadores[dono].nome)}</span>` : '';
    return `<div class="chat-msg ${classe}">${nome}${esc(logTexto(state, e))}</div>`;
  }).join('');
  return `<div class="chat-mensagens" id="chat-mensagens">${msgs}</div>`;
}

// Fim de partida à prova de falha (v0.4.3): a recompensa é creditada
// UMA única vez e esta função NUNCA lança exceção. Antes, ela marcava
// recompensaAplicada antes de aplicar/salvar; se aplicar ou gravar o
// save falhasse, a exceção matava o fluxo que redesenharia a tela
// depois da animação — o jogador ficava preso na tela da última
// jogada, sem banner de resultado, sem saída e sem recompensa salva
// (bug relatado na v0.4.2 ao vencer pegando o último Prêmio).
// Vitrine de avulsas (v0.13): troca uma vez por partida DISPUTADA
// (ganhando, perdendo, desistindo depois de a partida andar, IA
// vs IA assistida até o fim — partidaDisputada em loja.js).
// Desistência imediata/abrir-fechar não troca; vitrine nunca
// sorteada continua p/ nascer ao abrir a loja.
// Identidade da partida (auditoria 2026-12-26): vitrine, registro e
// finalização trabalham SEMPRE no objeto capturado (alvo) e na
// carreira capturada, nunca no `batalha`/`carreiraAtual` globais
// depois de um await. O pop-up de fim já está clicável enquanto a
// finalização aguarda vitrine/save: clicar Revanche rápido trocava o
// global e a finalização antiga retomava sobre a partida nova —
// marcando a recompensa dela como salva sem gravar, ou creditando de
// novo com dados misturados e histórico duplicado.
async function trocarVitrineAposPartida(alvo = batalha,
    carreira = carreiraAtual) {
  if (!alvo || alvo.vitrineTrocada || !carreira) return;
  if (!partidaDisputada(alvo.state)) return;
  alvo.vitrineTrocada = true;
  const { trocou } = trocarVitrine(carreira.dados, {
    cardsById: catalogs.en, listasCompetitivas: decksCompetitivos,
  });
  if (trocou) await persistirCarreiraAlvo(carreira).catch(() => {});
}
function registrarMotivoFimNoRegistro(alvo = batalha) {
  if (!alvo || alvo.motivoNoRegistro) return;
  alvo.motivoNoRegistro = true;
  alvo.state.log.push({ chave: 'logMotivoFim',
    params: { motivo: alvo.state.motivoVitoria },
    turno: alvo.state.turno });
}
function registrarRecompensaNoRegistro(alvo = batalha) {
  if (!alvo || alvo.recompensaNoRegistro) return;
  alvo.recompensaNoRegistro = true;
  registrarMotivoFimNoRegistro(alvo);
  const { state } = alvo;
  const meta = alvo.meta || {};
  const empurrar = (chave, params = {}) =>
    state.log.push({ chave, params, turno: state.turno });
  if (alvo.espectador) {
    empurrar('semRecompensaEspectador');
    return;
  }
  if (meta.semRecompensa) {
    empurrar(meta.tipoBatalha === 'livre'
      ? 'livreSemRecompensa' : 'testarSemRecompensa');
    return;
  }
  const vitoria = state.vencedor === 0;
  if (state.motivoVitoria === 'desistencia' && !vitoria) {
    empurrar('recompensaDesistencia');
    return;
  }
  const r = alvo.recompensa || { moedas: 0, pacotes: 0 };
  empurrar('recompensaRecebida', {
    moedas: r.moedas,
    extra: (r.pacotes ? tr('recompensaPacote', { n: r.pacotes }) : '')
      + (r.promoId ? tr('recompensaPromoRecebida',
          { nome: nomeCarta(r.promoId) }) : '')
      + (r.cartaOponenteId
          ? tr('recompensaCartaOponenteRecebida',
              { nome: nomeCarta(r.cartaOponenteId) }) : ''),
  });
  if (r.bonusPrimeiraVitoria) {
    empurrar('bonusPrimeiraVitoria', { n: r.bonusPrimeiraVitoria });
  }
  if (alvo.liderDesbloqueio?.desbloqueou) {
    empurrar('logLiderDesbloqueado',
      { tipo: rotuloTipo(alvo.liderDesbloqueio.tipo) });
  }
  if (alvo.liderResultado?.medalhaNova) {
    empurrar('logLiderMedalha',
      { tipo: rotuloTipo(alvo.liderResultado.tipo) });
  }
  if (alvo.liderResultado?.proximaDesbloqueada) {
    empurrar('logLiderProximaDificuldade', {
      dificuldade: rotuloDificuldade(
        alvo.liderResultado.proximaDesbloqueada) });
  }
}
// Progresso dos líderes no fim da partida (beta): vitória
// aleatória nova conta p/ desbloquear; resultado contra líder
// registra vencida/medalha/próxima dificuldade. Uma vez por
// partida (flag no alvo): retry da finalização na mesma sessão
// não conta de novo; fim retomado de envelope com recompensa já
// aplicada mas carreira não gravada registra aqui, sem
// creditar moedas de novo.
function aplicarProgressoLider(alvo, dados, { vitoria, desistiu }) {
  if (!alvo || !dados || alvo.progressoLiderAplicado) return;
  alvo.progressoLiderAplicado = true;
  const meta = alvo.meta || {};
  if (alvo.tipoBatalha === 'aleatoria') {
    alvo.liderDesbloqueio = registrarVitoriaAleatoriaLider(dados, {
      tipoOponente: meta.tipoOponente, tipoBatalha: alvo.tipoBatalha,
      vitoria, desistiu, revanche: Boolean(meta.revanche),
    });
  } else if (alvo.tipoBatalha === 'lider') {
    alvo.liderResultado = registrarResultadoLider(dados, {
      tipo: meta.liderTipo, dificuldade: meta.liderDificuldade,
      vitoria, desistiu,
    });
  }
}
function registrarErroSalvarNoRegistro(alvo = batalha) {
  if (!alvo || alvo.erroSalvarNoRegistro) return;
  alvo.erroSalvarNoRegistro = true;
  registrarMotivoFimNoRegistro(alvo);
  alvo.state.log.push({ chave: 'erroSalvarRecompensa',
    params: {}, turno: alvo.state.turno });
}
// Uma finalização por partida: chamadas concorrentes (fluxo normal,
// watchdog, clique em Revanche/Sair durante o await) esperam a MESMA
// promessa em vez de creditar/gravar duas vezes. Terminada ela, uma
// chamada nova só retenta o que faltou (recompensaAplicada/Salva).
function finalizarBatalhaSeFim(alvo = batalha) {
  if (!alvo || alvo.state.fase !== 'fim') return Promise.resolve();
  if (alvo.finalizando) return alvo.finalizando;
  const carreira = carreiraAtual;
  const promessa = finalizarBatalhaInterno(alvo, carreira)
    .finally(() => {
      if (alvo.finalizando === promessa) alvo.finalizando = null;
    });
  alvo.finalizando = promessa;
  return promessa;
}
async function finalizarBatalhaInterno(alvo, carreira) {
  const { state } = alvo;
  const dados = carreira?.dados;
  const meta = alvo.meta || {};
  const vitoria = state.vencedor === 0;
  const desistiu = state.motivoVitoria === 'desistencia' && !vitoria;
  // r4: esta batalha já finalizou e gravou antes de fechar (id
  // no histórico)? Retomar o fim só mostra o resultado e apaga
  // o envelope — recompensa, histórico e vitrine não repetem.
  const entradaHistorico = entradaHistoricoDaBatalha(
    dados, alvo.batalhaId);
  if (entradaHistorico) alvo.vitrineTrocada = true;
  await trocarVitrineAposPartida(alvo, carreira);
  if (alvo.espectador) {
    registrarRecompensaNoRegistro(alvo);
    return;
  }
  if (entradaHistorico) {
    alvo.recompensa = entradaHistorico.recompensa ||
      alvo.recompensa || { moedas: 0, pacotes: 0 };
    alvo.recompensaAplicada = true;
    alvo.recompensaSalva = true;
    registrarRecompensaNoRegistro(alvo);
    await apagarBatalhaSalvaDoAlvo(alvo);
    return;
  }
  // Envelope 'fim' gravado antes de creditar (o watchdog pode
  // chamar a finalização sem passar pelo aposAcaoBatalha).
  await salvarBatalhaAgora(alvo);
  const registrarHistoricoDoAlvo = () =>
    registrarHistoricoBatalha(dados, {
      // r4: mesmo id do envelope, p/ nunca creditar duas vezes.
      batalhaId: alvo.batalhaId || null,
      data: new Date().toISOString(), tipo: alvo.tipoBatalha, vitoria,
      motivo: state.motivoVitoria,
      dificuldade: meta.dificuldade, faixa: meta.faixa,
      tipoOponente: meta.tipoOponente,
      tipoPedido: meta.tipoPedido || null,
      arquetipo: meta.arquetipo,
      colecaoTema: meta.colecaoTema, nomeOponente: meta.nomeOponente,
      competitivoId: meta.competitivoId || null,
      liderTipo: meta.liderTipo || null,
      liderDificuldade: meta.liderDificuldade || null,
      deckOponente: meta.deckOponente,
      recompensa: { moedas: alvo.recompensa.moedas,
        pacotes: alvo.recompensa.pacotes,
        promoId: alvo.recompensa.promoId || null,
        cartaOponenteId: alvo.recompensa.cartaOponenteId || null },
    });
  if (alvo.recompensaAplicada && alvo.recompensa &&
      !meta.semRecompensa) {
    // Creditada antes de fechar, mas histórico/save da carreira
    // não gravaram: registra e grava SEM creditar de novo.
    try {
      aplicarProgressoLider(alvo, dados, { vitoria, desistiu });
      registrarHistoricoDoAlvo();
      registrarRecompensaNoRegistro(alvo);
    } catch (e) {
      console.error('Falha ao registrar a batalha retomada', e);
      alvo.erroSalvarRecompensa = true;
      registrarErroSalvarNoRegistro(alvo);
      return;
    }
  } else if (!alvo.recompensaAplicada) {
    try {
      if (meta.semRecompensa) {
        // Teste do construtor/Livre: sem recompensa, sem
        // histórico; o envelope do Livre apaga aqui (o do Teste
        // nem existe e apagarDoAlvo não toca no guardado).
        alvo.recompensa = { moedas: 0, pacotes: 0 };
        alvo.recompensaAplicada = true;
        alvo.recompensaSalva = true;
        registrarRecompensaNoRegistro(alvo);
        await apagarBatalhaSalvaDoAlvo(alvo);
        return;
      }
      // Recompensa por dificuldade/faixa (v0.11): Nivelado paga pela
      // faixa do deck dele, Rival pela faixa do deck do rival (com
      // +25% nas moedas desde a v0.11.7 — vale também p/ revanche
      // contra o Rival, que mantém tipoBatalha 'rival'); Espelho
      // mantém a tabela antiga. O histórico grava o valor creditado.
      const promos = promosDoCatalogo(catalogs.en);
      // Líder (beta): recompensa própria escalando com a
      // dificuldade + carta do deck do líder garantida na
      // vitória; sem promo e sem bônus de primeira vitória.
      const recompensaPronta = alvo.tipoBatalha === 'lider'
        ? recompensaLider({
            dificuldade: meta.liderDificuldade, vitoria, desistiu,
            deckOponente: meta.deckOponente || [],
            cardsById: catalogs.en,
            colecaoTema: meta.colecaoTema,
            colecoesPadrao: colecoesComPacote()
              .filter((c) => !isSpecialSet(c.id)).map((c) => c.id),
          })
        : meta.faixa
        ? recompensaEspecialista({
            faixa: meta.faixa, vitoria, desistiu, promos,
            rival: alvo.tipoBatalha === 'rival',
            // Competitivo (v0.12.4): carta do deck do oponente em
            // vez de promo, mesma chance por faixa.
            competitivo: alvo.tipoBatalha === 'competitivo',
            deckOponente: meta.deckOponente || [],
            cardsById: catalogs.en,
            colecaoTema: meta.colecaoTema,
            colecoesPadrao: colecoesComPacote().filter((c) => !isSpecialSet(c.id)).map((c) => c.id),
            colecoesEspeciais: colecoesComPacote().filter((c) => isSpecialSet(c.id)).map((c) => c.id),
          })
        : null;
      // Espelho/revanche sem faixa: moedas da tabela antiga, promo
      // sorteada pela faixa avaliada (meta.faixaPromo).
      const promoId = alvo.tipoBatalha === 'lider' ? null
        : recompensaPronta ? recompensaPronta.promoId
        : sortearPromoRecompensa({
            faixa: meta.faixaPromo, vitoria, desistiu, promos,
          }).promoId;
      alvo.recompensa = applyBattleReward(dados, {
        vitoria, desistiu, tipoBatalha: alvo.tipoBatalha, promoId,
        cartaOponenteId: recompensaPronta?.cartaOponenteId || null,
        colecaoPacotes: colecaoPacotes(), colecoesPadrao: colecoesPadrao(),
        recompensaPronta,
        dificuldade: meta.dificuldade,
        chaveDificuldade: alvo.tipoBatalha !== 'lider' &&
            meta.dificuldade && meta.tipoOponente
          ? `${meta.dificuldade}:${meta.tipoOponente}` : null,
      });
      // Só marca depois de creditar: se algo falhar antes, uma nova
      // tentativa (watchdog/botão voltar) ainda consegue creditar.
      alvo.recompensaAplicada = true;
      aplicarProgressoLider(alvo, dados, { vitoria, desistiu });
      registrarHistoricoDoAlvo();
      registrarRecompensaNoRegistro(alvo);
    } catch (e) {
      console.error('Falha ao creditar a recompensa da batalha', e);
      alvo.erroSalvarRecompensa = true;
      registrarErroSalvarNoRegistro(alvo);
      return;
    }
  }
  if (!alvo.recompensaSalva) {
    // Grava o save com uma nova tentativa; se mesmo assim falhar, a
    // recompensa continua creditada em memória, o banner avisa e o
    // botão de voltar tenta gravar de novo — nunca trava a tela.
    for (let tentativa = 0; tentativa < 2 && !alvo.recompensaSalva; tentativa++) {
      try {
        await persistirCarreiraAlvo(carreira);
        alvo.recompensaSalva = true;
        alvo.erroSalvarRecompensa = false;
      } catch (e) {
        console.error('Falha ao gravar o save no fim da batalha', e);
        alvo.erroSalvarRecompensa = true;
        registrarErroSalvarNoRegistro(alvo);
      }
    }
  }
  if (alvo.recompensaSalva) {
    // Carreira gravada com histórico+batalhaId: o envelope de
    // retomada cumpriu o papel e apaga (r4).
    await apagarBatalhaSalvaDoAlvo(alvo);
  } else {
    // Save da carreira falhou: envelope 'fim' com a recompensa
    // já aplicada fica guardado — retomar registra/grava sem
    // creditar de novo.
    await salvarBatalhaAgora(alvo);
  }
}

// Rede de segurança do fim da partida, da promoção e da liberação
// do turno: banner/faixa ficam suprimidos enquanto a animação de
// dano/nocaute está na tela, e Encerrar/Desistir/mão nascem
// desabilitados num redesenho feito com animação pendente — tudo só
// liberava quando a continuação async redesenhava. Se essa
// continuação morrer (exceção, clique no meio, animação que
// falhou), nada redesenhava e a tela ficava travada no turno dele
// até abrir/fechar a leitura de uma carta (relato 2026-12-26).
// Este watchdog agenda o redesenho para quando a animação terminar
// e garante a finalização (recompensa + save) mesmo que o fluxo
// normal não tenha chegado nela.
function garantirRevisaoBatalha() {
  if (!batalha || telaAtual !== 'batalha') return;
  const alvo = batalha;
  const { state, geracao } = alvo;
  const precisaRevisar = !batalha.espectador && (state.fase === 'fim' ||
    (state.pendente && state.pendente.jogador === 0) ||
    // Turno dele desenhado com animação pendente: sem redesenho ao
    // expirar, botões e mão ficam desabilitados no visual. Idem na
    // preparação (relato 2026-12-28): arrastar o Ativo reserva a
    // animação da viagem e a mão nasce apagada; sem este ramo ela
    // ficava apagada p/ sempre, mesmo com Básico p/ o Banco — pelo
    // clique no pop-up não reservava animação e não acontecia.
    ((state.fase === 'preparacao' ||
      (state.fase === 'jogando' && state.jogadorAtual === 0 &&
        !alvo.iaJogando)) && restoAnimacao() > 0));
  if (!precisaRevisar) return;
  if (state.fase === 'fim' && !batalha.recompensaSalva &&
      !batalha.finalizando && batalha.tentativasFinalizar < 3) {
    alvo.tentativasFinalizar++;
    finalizarBatalhaSeFim(alvo)
      .catch((e) => console.error('Falha ao finalizar a batalha', e))
      .finally(() => {
        // Só redesenha se ainda é a mesma partida na tela: Revanche/
        // Sair durante a finalização já trocou de partida/tela.
        if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
      });
  }
  if (aguardandoAnimacao()) {
    clearTimeout(alvo.timerRevisao);
    alvo.timerRevisao = setTimeout(() => {
      if (batalha === alvo && telaAtual === 'batalha') {
        alvo.mascaraPromocaoUid = null;
        telaBatalha();
      }
    }, restoAnimacao() + 60);
  }
}

// Turno do oponente passo a passo: uma ação por vez, com pausa visível
// e destaque na carta afetada, para acompanhar tudo que a IA fez. Para
// na hora se surgir escolha obrigatória do jogador.
async function rodarTurnoIA() {
  const alvo = batalha;
  const { state, geracao } = alvo;
  if (alvo.iaJogando) return;
  alvo.iaJogando = true;
  try {
  telaBatalha();
  await dormir(650);
  let guard = 0;
  while (batalha && batalha.geracao === geracao && telaAtual === 'batalha' &&
         state.fase === 'jogando' && state.jogadorAtual === 1 &&
         !state.pendente && guard++ < 40) {
    const acao = aiNextAction(state, 1, { dificuldade: batalha.meta?.dificuldade || 'dificil' });
    if (acao?.tipo === 'precisaEscolha' && acao.precisaEscolha) {
      // A ação da IA pede escolha ao jogador (Tomila/Barganha/
      // Ortega, auditoria 1.3): abre a escolha na tela e retoma a
      // MESMA ação com a resposta; ao fechar, aposAcaoBatalha
      // continua o turno da IA. return (não break) p/ não cair na
      // segurança que encerraria o turno dela.
      batalha.destaqueUid = acao.uid || null;
      if (acao.tipoAcao === 'treinador' && acao.carta) {
        batalha.treinadorPendente = { id: acao.carta,
          idx: acao.treinadorIdx, jogador: 1 };
      }
      const fila = [];
      let posicao = acao.precisaEscolha.escolhaIdx ?? 0;
      const executar = (c) => {
        // Resposta na posição da escolha na ação: escolhas
        // automáticas da IA antes dela não consomem a resposta.
        if (c && 'escolha' in c) fila[posicao] = c.escolha;
        const extra = c && !('escolha' in c) ? c : {};
        const r = acao.retomar([...fila], extra);
        if (r.precisaEscolha) posicao = r.precisaEscolha.escolhaIdx ?? fila.length;
        return r;
      };
      abrirEscolhaUI(acao.precisaEscolha, executar);
      telaBatalha();
      return;
    }
    aiResolvePending(state);
    batalha.destaqueUid = acao?.uid || null;
    telaBatalha();
    // r6: cada ação da IA também é checkpoint (debounce agrupa
    // a rajada); recarregar no meio do turno dela retoma daqui,
    // sem repetir o turno inteiro.
    if (state.fase === 'fim') void salvarBatalhaAgora(alvo);
    else agendarSalvarBatalha(alvo);
    // Dano/nocaute/moeda da ação ficam na tela até a animação terminar;
    // a promoção mascarada só entra depois, com uma pausa curta.
    await dormir(Math.max(acao?.tipo === 'ataque' ? 1300 : 950,
      restoAnimacao()));
    // Fila de moedas pode durar mais que o tempo reservado (v0.16.2):
    // a próxima ação só depois da revelação.
    await esperarMoedas(geracao);
    if (batalha !== alvo) return;
    alvo.destaqueUid = null;
    if (batalha.mascaraPromocaoUid) {
      batalha.mascaraPromocaoUid = null;
      telaBatalha();
      await dormir(420);
    }
  }
  // Segurança: nunca deixar a partida presa no turno da IA.
  if (batalha && batalha.geracao === geracao && state.fase === 'jogando' &&
      state.jogadorAtual === 1 && !state.pendente) {
    endTurn(state, 1);
  }
  if (!batalha || batalha.geracao !== geracao) return;
  // Última ação da IA (ou dano de status entre turnos): espera a
  // animação terminar antes de liberar o jogador/promover.
  telaBatalha();
  if (restoAnimacao()) await dormir(restoAnimacao());
  await esperarMoedas(geracao);
  if (!batalha || batalha.geracao !== geracao) return;
  alvo.mascaraPromocaoUid = null;
  alvo.destaqueUid = null;
  if (state.fase === 'fim') await salvarBatalhaAgora(alvo);
  else agendarSalvarBatalha(alvo);
  await finalizarBatalhaSeFim(alvo);
  if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
  } catch (e) {
    // Nunca deixar a tela presa por uma falha no turno da IA: tenta
    // finalizar (recompensa/save) e redesenha com o banner de fim ou
    // a escolha de promoção, que têm saída.
    console.error('Falha no turno da IA', e);
    if (batalha === alvo) {
      alvo.mascaraPromocaoUid = null;
      alvo.destaqueUid = null;
      alvo.animacaoAte = 0;
      await finalizarBatalhaSeFim(alvo).catch(() => {});
      if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
    }
  } finally {
    if (batalha === alvo) {
      alvo.iaJogando = false;
      // Redesenha DEPOIS de liberar: o último telaBatalha() acima ainda
      // renderizava com iaJogando=true, deixando "Encerrar turno" e
      // "Desistir" desabilitados e o aviso "oponente jogando" na tela
      // mesmo já sendo a vez do jogador (tela presa sem saída óbvia).
      if (telaAtual === 'batalha') telaBatalha();
    }
  }
}

async function aposAcaoBatalha() {
  const alvo = batalha;
  const { state, geracao } = alvo;
  alvo.selecaoMao = null;
  fecharModal();
  try {
  aiResolvePending(state);
  // r6: checkpoint de cada ação concluída. No fim, grava o
  // envelope 'fim' ANTES de creditar (r4): fechar entre creditar
  // e apagar retoma o fim sem creditar de novo (batalhaId).
  if (state.fase === 'fim') await salvarBatalhaAgora(alvo);
  else agendarSalvarBatalha(alvo);
  await finalizarBatalhaSeFim(alvo);
  if (batalha !== alvo) return;
  telaBatalha();
  // A animação do que o jogador causou (dano no oponente, nocaute,
  // moeda, status) fica na tela até terminar: só depois a promoção
  // aparece e o turno da IA começa. Sem isto, o redesenho do turno
  // da IA apagava a animação no mesmo instante (bug da v0.4).
  if (restoAnimacao()) await dormir(restoAnimacao());
  await esperarMoedas(geracao);
  if (!batalha || batalha.geracao !== geracao) return;
  if (batalha.mascaraPromocaoUid) {
    batalha.mascaraPromocaoUid = null;
    telaBatalha();
    await dormir(420);
    if (!batalha || batalha.geracao !== geracao) return;
  } else if (state.pendente?.jogador === 0 || state.fase === 'fim') {
    telaBatalha(); // agora sim: escolha de promoção / banner de fim
  }
  if (state.fase === 'jogando' && state.jogadorAtual === 1 && !state.pendente) {
    await rodarTurnoIA();
  }
  } catch (e) {
    // Falha em qualquer passo não pode prender a tela: credita/salva a
    // recompensa se a partida acabou e redesenha já sem esperar
    // animação, para o banner de fim (com saída) aparecer.
    console.error('Falha após ação de batalha', e);
    if (batalha === alvo) {
      alvo.mascaraPromocaoUid = null;
      alvo.animacaoAte = 0;
      await finalizarBatalhaSeFim(alvo).catch(() => {});
      if (batalha === alvo && telaAtual === 'batalha') telaBatalha();
    }
  }
}

// Escolha obrigatória em aberto? (trocar/promover do motor ou alvo/busca
// de um efeito). Enquanto houver uma, clicar em outras cartas NÃO a
// cancela nem a esconde: ela fica em faixa própria no topo do campo,
// com as cartas válidas destacadas.
function escolhaObrigatoria() {
  if (batalha.espectador) return null;
  const { state } = batalha;
  // Promoção só aparece depois que a animação de nocaute termina.
  if (state.pendente && state.pendente.jogador === 0 && !aguardandoAnimacao()) {
    const pend = state.pendente;
    const tipo = pend.tipo;
    // C13: ordem do checkup no mesmo pop-up central de opções
    // (botões com o rótulo real, carta da cura ao lado); o clique
    // resolve o pendente direto no motor.
    if (tipo === 'ordemCheckup') {
      return { tipo: 'escolhaOpcoes', uids: [],
        texto: tr('escolhaOrdemCheckupTitulo'),
        opcoes: pend.opcoes || [], pendenteOrdemCheckup: true,
        cartaId: pend.carta };
    }
    // Pendente em modal (busca ao KO / Energia do Powerglass):
    // mesmo modal de grade das buscas, título com a carta.
    if (TIPOS_PENDENTE_MODAL.includes(tipo)) {
      return { tipo, uids: [],
        texto: textoEscolhaModal(escolhaModalAtual()) };
    }
    let texto;
    if (tipo === 'moverEnergiaKO') {
      const params = { energia: nomeCarta(pend.energias?.[0]),
        n: pend.energias?.length || 0 };
      texto = pend.carta
        ? tr('escolhaMoverEnergiaKO', { ...params, carta: nomeCarta(pend.carta) })
        : tr('escolhaMoverEnergiaKOGen', params);
    } else if (tipo === 'powerglass') {
      texto = tr('escolhaPowerglass', { carta: nomeCarta(pend.carta) });
    } else if (tipo === 'gatilhoHabilidade') {
      // Identifica habilidade e carta (auditoria 1.11), inclusive
      // nos gatilhos ao mover Ativo/Banco.
      const inst = [state.jogadores[0].ativo,
        ...state.jogadores[0].banco].filter(Boolean)
        .find((x) => x.uid === pend.uid);
      const cartaId = pend.carta || inst?.id;
      const habilidade = cartaId
        ? cartaLocalizada(cartaId)?.card.abilities?.[pend.habIndex]?.name
        : null;
      texto = habilidade && cartaId
        ? tr('escolhaUsarHabilidadeNome',
            { habilidade, carta: nomeCarta(cartaId) })
        : tr('escolhaUsarHabilidade');
    } else if (tipo === 'trocarAtivo') {
      texto = tr('trocarAtivoTitulo');
    } else if (tipo === 'descartarBancoExcedente') {
      texto = tr('descartarBancoTitulo');
    } else if (tipo === 'promover') {
      texto = tr('escolhaNovoAtivo');
    } else {
      // Pendente de tipo desconhecido (auditoria seção 2): faixa
      // genérica bloqueando a vez, nunca título de promoção com
      // clique que não resolve. Desistir continua a saída visível.
      texto = tr('escolhaDesconhecida');
    }
    return {
      tipo,
      uids: ['promover', 'trocarAtivo', 'moverEnergiaKO',
        'descartarBancoExcedente'].includes(tipo)
        ? (pend.opcoes || state.jogadores[0].banco.map((b) => b.uid))
        : [],
      texto,
    };
  }
  const escolha = batalha.escolhaUI;
  if (escolha?.tipo === 'danoBanco' || escolha?.tipo === 'alvoPokemon') {
    return {
      tipo: escolha.tipo,
      uids: escolha.opcoes.map((o) => o.uid),
      texto: textoAlvoPokemon(escolha),
      // Alvo opcional (v0.15.9): sem "quer usar?" antes; o botão
      // Pular expressa a recusa.
      opcional: Boolean(escolha.opcional),
    };
  }
  if (escolha && TIPOS_ESCOLHA_MODAL.includes(escolha.tipo)) {
    return {
      tipo: escolha.tipo, uids: [],
      texto: textoEscolhaModal(escolha),
    };
  }
  if (escolha?.tipo === 'simNao' || escolha?.tipo === 'revirarMoedas') {
    return {
      tipo: escolha.tipo, uids: [],
      texto: textoSimNaoEscolha(escolha),
    };
  }
  if (escolha?.tipo === 'escolhaOpcoes') {
    if (!escolha.opcoes?.length) {
      return { tipo: 'escolhaDesconhecida', uids: [],
        texto: tr('escolhaDesconhecida'), opcoes: [] };
    }
    return {
      tipo: escolha.tipo, uids: [],
      texto: trSeguro(escolha.textoChave, escolha, 'escolhaOpcoesTitulo'),
      opcoes: escolha.opcoes || [],
    };
  }
  if (escolha) {
    // Tipo desconhecido (auditoria seção 2): nunca órfão jogável.
    // Com opções respondíveis, abre o modal genérico de opções
    // (botão por valor/índice/uid); sem opções, faixa bloqueante.
    const respondiveis = (escolha.opcoes || []).filter((o) =>
      o && (o.valor !== undefined || o.indice !== undefined ||
        o.uid !== undefined));
    if (respondiveis.length) {
      return { tipo: 'escolhaOpcoes', tipoOriginal: escolha.tipo,
        uids: [], texto: trSeguro(escolha.textoChave, escolha,
          'escolhaDesconhecida'), opcoes: respondiveis };
    }
    return { tipo: 'escolhaDesconhecida', tipoOriginal: escolha.tipo,
      uids: [], texto: tr('escolhaDesconhecida'), opcoes: [] };
  }
  return null;
}
// Tradução segura p/ escolha: chave ausente em todas as línguas cai
// no título genérico (nunca a chave crua no botão/título) e
// parâmetro ausente não fica "{n}" literal na tela.
function trSeguro(chave, params, chaveReserva) {
  const existe = chave && (STRINGS[lang()]?.[chave] ??
    STRINGS['pt-BR']?.[chave] ?? STRINGS.en?.[chave]);
  if (!existe && chaveReserva === '') return '';
  const texto = existe ? tr(chave, params || {})
    : tr(chaveReserva || 'escolhaDesconhecida', params || {});
  return texto.replace(/\s*\{\w+\}/g, '').replace(/\s{2,}/g, ' ')
    .trim() || (chaveReserva
      ? tr(chaveReserva, params || {}) : '');
}
// 'cartasDescarte'/'buscarDeck' entram na v0.15.9: o motor já
// emitia esses tipos (Max Rod, Dialga, Stoutland...) e a interface
// não abria modal nenhum p/ eles — escolha sem tela.
const TIPOS_ESCOLHA_MODAL = ['buscarNoDeck', 'olharTopo', 'cartasMao',
  'alvoPokemonMulti', 'descartarEnergiaSi', 'copiarAtaque',
  'cartasDescarte', 'buscarDeck',
  // Pendentes em modal (auditoria 1.9): busca ao ser nocauteado e
  // Energia do Powerglass usam o mesmo modal de grade.
  'buscarAoNocaute', 'powerglassEnergia',
  // Maçarico (auditoria 1.5): Ferramenta/Energia Especial/Estádio
  // carta a carta no modal — clicar no Pokémon não distinguia.
  'descartarCartaEmJogo',
  // Heavy Baton (auditoria 1.7): quais Energias (e a ordem) antes
  // de distribuir p/ o Banco.
  'moverEnergiaKOEscolha'];
const TIPOS_PENDENTE_MODAL = ['buscarAoNocaute', 'powerglassEnergia',
  'moverEnergiaKOEscolha'];

// Título do alvo pelo lado/posição reais das opções (auditoria
// 1.11): nem todo alvo é "no Banco" — pode ser Ativo ou próprio.
function textoAlvoPokemon(escolha) {
  const { state } = batalha;
  // Distribuição de contadores/dano (Dragapult ex e família): a
  // faixa diz qual unidade está sendo colocada e que pode repetir
  // o mesmo Pokémon, em vez do título genérico de alvo.
  if (escolha?.textoChave) {
    return trSeguro(escolha.textoChave, {
      posicao: escolha.posicao, total: escolha.total, n: escolha.n,
    }, 'escolhaAlvo');
  }
  const opcoes = escolha?.opcoes || [];
  const donos = [...new Set(opcoes.map((o) => o.dono))];
  const posicoes = [...new Set(opcoes.map((o) =>
    state.jogadores[o.dono]?.ativo?.uid === o.uid ? 'ativo' : 'banco'))];
  if (donos.length !== 1) return tr('escolhaAlvo');
  const seu = donos[0] === (escolha.jogador ?? 0);
  if (posicoes.length === 1 && posicoes[0] === 'banco') {
    return tr(seu ? 'escolhaAlvoBancoSeu' : 'escolhaAlvoBancoOponente');
  }
  if (posicoes.length === 1 && posicoes[0] === 'ativo') {
    return tr(seu ? 'escolhaAlvoAtivoSeu' : 'escolhaAlvoAtivoOponente');
  }
  return tr(seu ? 'escolhaAlvoSeu' : 'escolhaAlvoOponente');
}

// Escolha em modal vigente: a da ação (escolhaUI) ou a de um
// pendente do motor (busca ao KO / Powerglass), com seleções
// guardadas enquanto o pendente for o mesmo objeto.
function escolhaModalAtual() {
  if (!batalha) return null;
  if (batalha.escolhaUI &&
      TIPOS_ESCOLHA_MODAL.includes(batalha.escolhaUI.tipo)) {
    return batalha.escolhaUI;
  }
  const pend = batalha.state.pendente;
  if (!pend || pend.jogador !== 0 ||
      !TIPOS_PENDENTE_MODAL.includes(pend.tipo)) return null;
  if (batalha.escolhaPendenteUI?.pendenteRef !== pend) {
    batalha.escolhaPendenteUI = {
      tipo: pend.tipo, pendente: true, pendenteRef: pend,
      opcoes: pend.opcoes || [], max: pend.max || 1, min: 0,
      cartaId: pend.carta,
      textoChave: pend.tipo === 'buscarAoNocaute'
        ? 'escolhaBuscarAoNocaute'
        : pend.tipo === 'moverEnergiaKOEscolha'
          ? 'escolhaMoverEnergiaKOEscolha' : 'escolhaPowerglassEnergia',
      ordem: pend.tipo === 'moverEnergiaKOEscolha',
      selecionados: [],
    };
  }
  return batalha.escolhaPendenteUI;
}

// Texto da escolha pela AÇÃO (v0.11.2): descartar não é "pegar"
// (Espírito de Luta da Iris), revelar e pôr no deck não é descartar
// (Perrin) e fundo do deck também não (Quaquaval). Se o motor marcar
// escolha.acao ('descartar'|'pegar'|'comprar'|'trocar'|'voltarDeck'|
// 'fundoDeck'), ela manda; sem marca, pelo tipo: buscar/olhar o topo
// = pegar, cartas da mão e energia para descartar = descartar, o
// resto fica genérico.
function textoEscolhaModal(escolha) {
  const max = escolha?.max ?? escolha?.opcoes?.length ?? maxBusca();
  // Texto próprio da carta (Brock: 2 Básicos ou 1 Evolução; Rede
  // Grande de Arrasto: embaralhar no deck).
  if (escolha?.textoChave) {
    return trSeguro(escolha.textoChave, { max, n: escolha.n ?? max,
      posicao: escolha.posicao, total: escolha.total,
      carta: escolha.objetoCarta ? nomeCarta(escolha.objetoCarta)
        : escolha.cartaId ? nomeCarta(escolha.cartaId) : '' },
    'escolhaGenerica');
  }
  // Grupos independentes: título curto, limites nos contadores
  // por grupo (o total não é um limite só).
  if (escolha?.modoGrupos === 'independentes') {
    return tr('escolhaGruposTitulo');
  }
  const chave = {
    descartar: 'escolhaDescartar', pegar: 'escolhaBusca',
    comprar: 'escolhaComprar', trocar: 'escolhaTrocar',
    voltarDeck: 'escolhaVoltarDeck', fundoDeck: 'escolhaFundoDeck',
  }[escolha?.acao] || (escolha?.tipo === 'buscarNoDeck' ||
      escolha?.tipo === 'olharTopo' || escolha?.tipo === 'cartasDescarte' ||
      escolha?.tipo === 'buscarDeck' ? 'escolhaBusca'
    : escolha?.tipo === 'cartasMao' ||
      escolha?.tipo === 'descartarEnergiaSi' ? 'escolhaDescartar'
    : escolha?.tipo === 'copiarAtaque' ? 'escolhaCopiarAtaque'
    : escolha?.tipo === 'alvoPokemonMulti' ? 'escolhaAlvosMulti'
    : 'escolhaGenerica');
  return tr(chave, { max });
}

// Sim/não pela semântica do motor (v0.11.2): só o "comprar até ter
// {n}" (acao:'comprar', com o n real da escolha) usa esse texto; os
// outros efeitos opcionais perguntam genericamente, em vez de
// mostrarem o texto de comprar até 6.
// Rótulo real da opção (Kieran: trocar ou +30 contra ex/V), nunca
// Sim/Não genérico quando as opções são efeitos diferentes.
function rotuloOpcaoEscolha(opcao, indice = 0) {
  if (opcao?.rotuloChave) {
    const rotulo = trSeguro(opcao.rotuloChave, opcao, '');
    if (rotulo && rotulo !== tr('escolhaDesconhecida')) return rotulo;
  }
  if (opcao?.rotulo) return String(opcao.rotulo);
  if (opcao?.nome) return opcao.carta
    ? `${nomeCarta(opcao.carta)} — ${opcao.nome}` : opcao.nome;
  if (opcao?.carta) return nomeCarta(opcao.carta);
  // Nunca o valor interno cru ('trocar') no botão.
  return tr('escolhaOpcaoGenerica', { n: indice + 1 });
}
function textoSimNaoEscolha(escolha) {
  if (escolha?.tipo === 'revirarMoedas') return tr('escolhaRevirarMoedas');
  if (escolha?.acao === 'comprar') {
    return tr('escolhaSimNao', { n: escolha.n });
  }
  // Objeto do loop identificado (auditoria 1.8): carta/Prêmio/tipo
  // no texto; sem objeto, a carta-fonte do efeito entre parênteses.
  if (escolha?.textoChave) {
    return trSeguro(escolha.textoChave, {
      carta: escolha.objetoCarta ? nomeCarta(escolha.objetoCarta) : '',
      premio: escolha.objetoPremio ? nomeCarta(escolha.objetoPremio) : '',
      tipo: escolha.objetoTipo
        ? trSeguro(`tipo_${escolha.objetoTipo}`, {}, '') ||
          escolha.objetoTipo : '',
      n: escolha.n,
    }, 'escolhaSimNaoGenerica');
  }
  if (escolha?.objetoCarta) {
    return `${tr('escolhaSimNaoGenerica')} (${nomeCarta(escolha.objetoCarta)})`;
  }
  if (escolha?.cartaId) {
    return `${tr('escolhaSimNaoGenerica')} (${nomeCarta(escolha.cartaId)})`;
  }
  return tr('escolhaSimNaoGenerica');
}

// Confirmar da escolha só habilita com o mínimo do motor selecionado
// (v0.11.2): custo exato (min = max) não confirma com menos; escolha
// opcional (min:0) confirma com zero.
function confirmarEscolhaHabilitado(escolha, nSelecionados) {
  if (Array.isArray(escolha?.opcoes) && !escolha.opcoes.length) {
    return true;
  }
  return nSelecionados >= Math.min(escolha?.min ?? 0,
    escolha?.opcoes?.length ?? (escolha?.min ?? 0));
}

// Busca com alternativas de quantidade (Brock, v0.14.5): a escolha
// traz grupos [{max, indices}] e a seleção só é válida dentro de um
// grupo só (até 2 Básicos OU 1 Evolução, nunca mistura). Mesma
// regra do motor (selecaoValidaAlternativas), p/ bloquear na tela
// antes de confirmar; sem grupos, vale o máximo simples de sempre.
function selecaoValidaGrupos(escolha, valores) {
  if (!escolha?.grupos?.length) return valores.length <= maxBusca();
  // Independentes (Rede/Drayton/Dawn...): limite de cada grupo sem
  // interferir no outro — mesma regra do motor. Alternativas
  // (Brock): tudo dentro de um grupo só.
  if (escolha.modoGrupos === 'independentes') {
    return selecaoValidaGruposIndependentes(escolha.grupos, valores);
  }
  return escolha.grupos.some((g) => valores.length <= g.max &&
    valores.every((v) => g.indices.includes(v)));
}
// Contadores por grupo (v0.15.9): "Pokémon 2/3 • Energia Básica
// 1/3" — cada selecionada conta p/ um grupo só (atribuição válida).
function contadoresGrupos(escolha, selecionados) {
  const grupos = escolha.grupos || [];
  const contagens = grupos.map(() => 0);
  const ordem = [...selecionados].sort((a, b) =>
    grupos.filter((g) => g.indices.includes(a)).length -
    grupos.filter((g) => g.indices.includes(b)).length);
  const tenta = (k) => {
    if (k >= ordem.length) return true;
    for (let g = 0; g < grupos.length; g++) {
      if (contagens[g] >= grupos[g].max ||
          !grupos[g].indices.includes(ordem[k])) continue;
      contagens[g]++;
      if (tenta(k + 1)) return true;
      contagens[g]--;
    }
    return false;
  };
  tenta(0);
  return grupos.map((g, idx) => tr('contadorGrupo', {
    rotulo: tr(g.rotuloChave || 'grupoPokemon'),
    n: contagens[idx], max: g.max,
  })).join(' • ');
}
function contadorEscolhaTexto(escolha, selecionados) {
  if (escolha?.modoGrupos === 'independentes' && escolha.grupos?.length) {
    return contadoresGrupos(escolha, selecionados);
  }
  return tr('buscaSelecionadas',
    { n: selecionados.length, max: maxBusca() });
}
function opcaoBuscaBloqueada(escolha, valor, selecionados) {
  if (selecionados.includes(valor)) return false;
  if (escolha.candidatos && !escolha.candidatos.includes(valor)) return true;
  return !selecaoValidaGrupos(escolha, [...selecionados, valor]);
}
function limiteBuscaAtingido(escolha, selecionados) {
  if (selecionados.length >= maxBusca()) return true;
  if (!escolha?.grupos?.length || !selecionados.length) return false;
  // Com grupo fechado (ex.: 1 Evolução), tudo o resto bloqueia.
  return escolha.opcoes.every((o) =>
    opcaoBuscaBloqueada(escolha, valorOpcao(o), selecionados));
}

// Alvos válidos para uma carta da mão (pop-up, destaque na mão e
// arrastar usam a mesma regra).
function alvosValidos(maoIndex) {
  const { state } = batalha;
  const eu = state.jogadores[0];
  const id = eu.mao[maoIndex];
  const vazio = { uids: new Set(), zonas: new Set() };
  if (!id || batalha.espectador || escolhaObrigatoria() || batalha.iaJogando ||
      aguardandoAnimacao()) return vazio;
  const def = cardDef(state, id);
  if (state.fase === 'preparacao') {
    if (isBasicPokemon(state, id)) {
      // v0.15.7: sem Ativo escolhido o Banco não é alvo válido
      // (nem destaque, nem soltar arrastando) — a primeira carta
      // jogada tem que ser o Ativo, como no motor.
      if (eu.ativo && eu.banco.length < limiteBanco(state, 0)) {
        vazio.zonas.add('banco');
      }
      vazio.zonas.add('ativo');
    }
    return vazio;
  }
  if (state.fase !== 'jogando' || state.jogadorAtual !== 0) return vazio;
  if (isBasicPokemon(state, id)) {
    if (eu.banco.length < limiteBanco(state, 0)) vazio.zonas.add('banco');
  } else if (habilidadesDef(state, id).some((h) => h.tipo === 'naMao')) {
    // Talonflame ex: habilidade na mão coloca no Banco se houver
    // Mega ex Incolor seu em jogo.
    const temMega = [eu.ativo, ...eu.banco].filter(Boolean).some((x) =>
      /^Mega /.test(cardDef(state, x.id)?.name || '') &&
      String(cardDef(state, x.id)?.suffix || '').toLowerCase() === 'ex' &&
      (cardDef(state, x.id)?.types || []).includes('Colorless'));
    if (temMega && eu.banco.length < limiteBanco(state, 0)) vazio.zonas.add('banco');
  } else if (isBasicEnergyId(id) || def?.category === 'Energy') {
    if (!eu.energiaAnexada) {
      for (const alvo of [eu.ativo, ...eu.banco].filter(Boolean)) vazio.uids.add(alvo.uid);
    }
  } else if (def?.category === 'Pokemon') {
    for (const alvo of [eu.ativo, ...eu.banco].filter(Boolean)) {
      if (canEvolveOnto(state, 0, id, alvo)) vazio.uids.add(alvo.uid);
    }
  } else if (def?.category === 'Trainer' && trainerSupported(state, id)) {
    if (def.trainerType === 'Tool') {
      // 2º slot: Rotom com a passiva em jogo aceita outra Ferramenta
      // (o motor permite; a mão não oferecia o alvo).
      const rotomDuas = [eu.ativo, ...eu.banco].filter(Boolean)
        .some((a) => temPassiva(state, a, 'rotomDuasFerramentas'));
      for (const alvo of [eu.ativo, ...eu.banco].filter((a) => a &&
          (!a.ferramenta || (rotomDuas && !a.ferramenta2 &&
            (cardDef(state, a.id)?.name || '').includes('Rotom'))))) {
        vazio.uids.add(alvo.uid);
      }
    } else if (def.trainerType === 'Supporter' &&
        (eu.apoiadorUsado || isFirstPlayerFirstTurn(state, 0))) {
      // Apoiador já usado no turno (ou primeiro turno de quem começa):
      // os demais Apoiadores ficam apagados, igual às Energias.
    } else if (def.trainerType === 'Stadium' &&
        eu.estadioJogadoContagem === state.contagemTurnos &&
        !effectDef(state, id)?.treinador?.requerEstadioNome) {
      // 1 Estadio por turno: os demais apagam na mao (o motor
      // bloqueia; excecao Ange Floette apos Prism Tower).
    } else if (def.trainerType === 'Stadium' && state.estadio &&
        cardDef(state, state.estadio)?.name === def.name) {
      // Estádio de mesmo nome do que já está em campo (v0.13.3):
      // apagado na mão, o motor também bloqueia.
    } else if (effectDef(state, id)?.treinador?.metadePar &&
        !eu.mao.includes(effectDef(state, id).treinador.metadePar)) {
      // Estádio lendário sem a outra metade na mão: apagado.
    } else if (!condicaoUsoTreinadorSatisfeita(state, 0, maoIndex,
        effectDef(state, id))) {
      // Condição de uso não satisfeita (Gladion última carta, Glass
      // Trumpet com Tera em jogo, Rust após KO, me04-082 com
      // oponente até 3 Prêmios...): apagada na mão, mesma regra do
      // motor.
    } else if (custoDescartarMaoTreinador(effectDef(state, id)) >
        eu.mao.length - 1) {
      // Custo de descarte impagável (Ultra Bola sem outras 2 cartas,
      // Caixa Secreta sem outras 3, Iris/Canari/Morty sem outra):
      // apagada na mão, igual a Apoiador já usado (v0.11.2). O motor
      // também bloqueia a jogada; aqui é o visual coerente.
    } else if ((effectDef(state, id)?.treinador?.acoes || [])
        .some((a) => a.tipo === 'trocarBasicoDescarte' &&
          !eu.mao.some((x, k) => k !== maoIndex &&
            cardDef(state, x)?.name === a.nomeCarta))) {
      // Tomo de Transformação sem a outra cópia na mão: apagado.
    } else if ((effectDef(state, id)?.treinador?.acoes || [])
        .some((a) => a.tipo === 'descartarQualquerComprarAte') &&
        !eu.deck.length) {
      // Naveen sem deck: não compra carta alguma, apagado.
    } else if (treinadorSemAlvoEvolucao(state, 0, effectDef(state, id))) {
      // Doce Raro/Salvatore/Strange Timepiece sem alvo válido
      // agora (v0.14.5): apagado na mão, o motor também bloqueia.
    } else if (treinadorSemAlvoDescarte(state, 0, effectDef(state, id))) {
      // Recuperação do descarte sem alvo (v0.15.9): Rede Grande de
      // Arrasto sem Pokémon {W}/Energia Básica {W} no descarte,
      // Max Rod/Night Stretcher etc. — apagada, motor bloqueia.
    } else if (treinadorSemAlvoCura(state, 0, effectDef(state, id))) {
      // Cura sem alvo ferido/elegível (Superpoção e afins, todos
      // de HP cheio): apagada na mão, o motor também bloqueia.
    } else if (treinadorSemAlvoGeral(state, 0, effectDef(state, id))) {
      // Sem nenhum efeito possível com informação pública (Switch
      // sem Banco, Boss sem Banco do oponente, Enhanced Hammer sem
      // Energia Especial...): apagada na mão, o motor também
      // bloqueia. Só contagens públicas (mão/deck) e campo/descarte
      // públicos entram na conta — nada de conteúdo oculto.
    } else {
      vazio.zonas.add('campo');
      // Estádio: além da área acima do campo, dá para soltar na
      // própria zona do Estádio (v0.11.2).
      if (def.trainerType === 'Stadium') vazio.zonas.add('estadio');
    }
  }
  return vazio;
}

// Moedas antes da escolha (v0.11.2): o motor entrega
// precisaEscolha.moedasAntes ([{ jogador, cara }], na ordem jogada)
// quando a moeda decide a escolha (ex.: Pegador de Pokémon: cara =
// escolher o Banco do oponente). As moedas giram ANTES de a escolha
// abrir (banner/modal/destaque ficam suprimidos enquanto
// moedasAntesPendentes > 0, sem revelar o resultado antes do fim do
// giro) e, quando a ação fecha e a mesma moeda entra no registro, a
// animação duplicada é suprimida via moedasSuprimirLog (fila dos
// resultados já mostrados, consumida na ordem em animarMudancasBatalha).
// Revelação deve aparecer p/ o humano? Mesma regra da fila de
// animação: espectador ignora (mãos visíveis), olhar privado da IA
// não mostra, já visto no modal não repete, mão do próprio jogador
// ele já conhece.
function revelacaoDeveMostrar(ev) {
  if (!batalha || batalha.espectador) return false;
  const dono = batalha.state.jogadores[ev.jogador];
  const ator = batalha.state.jogadores[ev.ator];
  if (!dono || !ator) return false;
  if (ev.publico === false && ator.ia) return false;
  if (ev.vistoNaEscolha && !ator.ia) return false;
  if (ev.vistoAntesEscolha) return false;
  if ((ev.zona === 'mao' || ev.zona === 'maoAleatoria') &&
      !dono.ia) return false;
  return true;
}
function abrirEscolhaUI(precisaEscolha, executar) {
  batalha.escolhaUI = { ...precisaEscolha, executar };
  // Revelações de antes da escolha (revelarAntes, parte 2): pop-up
  // da mão inteira/topo ANTES de o modal da escolha filtrada abrir
  // — antes aparecia só depois de confirmar. O modal/banner fica
  // suprimido enquanto revelarAntesPendentes > 0 (igual às moedas);
  // na repetição o motor marca vistoAntesEscolha p/ não repetir.
  const revelarAntes = (precisaEscolha.revelarAntes || [])
    .filter(revelacaoDeveMostrar);
  if (revelarAntes.length) {
    const batalhaDaEscolha = batalha;
    const geracao = batalha.geracao;
    batalha.revelarAntesPendentes =
      (batalha.revelarAntesPendentes || 0) + revelarAntes.length;
    (async () => {
      // Moeda de antes da mesma escolha gira primeiro.
      while (batalha === batalhaDaEscolha &&
          batalha.moedasAntesPendentes) await dormir(120);
      for (const ev of revelarAntes) {
        const dono = batalhaDaEscolha.state.jogadores[ev.jogador];
        await mostrarCartasReveladas(ev.ids || [],
          tr(ev.tituloChave || 'revelarCartasTitulo',
            { nome: dono?.nome || '' }), geracao);
        batalhaDaEscolha.revelarAntesPendentes = Math.max(0,
          (batalhaDaEscolha.revelarAntesPendentes || 0) - 1);
      }
      if (batalha === batalhaDaEscolha &&
          !batalha.revelarAntesPendentes &&
          telaAtual === 'batalha') telaBatalha();
    })();
  }
  const moedasAntes = precisaEscolha.moedasAntes || [];
  if (!moedasAntes.length) return;
  const batalhaDaEscolha = batalha;
  batalha.moedasAntesPendentes =
    (batalha.moedasAntesPendentes || 0) + moedasAntes.length;
  batalha.moedasSuprimirLog = [...(batalha.moedasSuprimirLog || []),
    ...moedasAntes.map((m) => m.cara)];
  batalha.animacaoAte = Math.max(batalha.animacaoAte || 0,
    Date.now() + moedasAntes.length * 1950);
  for (const moedaAntes of moedasAntes) {
    mostrarMoeda(moedaAntes.cara,
      `${tr(moedaAntes.cara ? 'cara' : 'coroa')}!`, {
        antesEscolha: true,
        aoTerminar: () => {
          if (batalha !== batalhaDaEscolha) return;
          batalha.moedasAntesPendentes =
            Math.max(0, (batalha.moedasAntesPendentes || 0) - 1);
          // Última moeda acabou: agora sim a escolha abre.
          if (!batalha.moedasAntesPendentes &&
              telaAtual === 'batalha') telaBatalha();
        },
      });
  }
}
// Escolha fechou sem a ação acontecer (falha/desistência): a moeda já
// mostrada nunca entra no registro, então a supressão pendente é
// descartada p/ não esconder uma moeda futura sem relação.
function descartarMoedasAntesPendentes() {
  if (!batalha) return;
  batalha.moedasAntesPendentes = 0;
  batalha.moedasSuprimirLog = [];
}
// Moedas novas do registro que NÃO são duplicata das já mostradas
// antes da escolha (simula o consumo da fila, sem consumi-la: quem
// consome é animarMudancasBatalha, ao animar).
function moedasNovasSemSupressao(novosLogs) {
  const fila = [...(batalha?.moedasSuprimirLog || [])];
  const novas = [];
  for (const e of novosLogs) {
    // Apresentação em etapas (v0.16.1): quem gira a moeda é a
    // etapa (antes do efeito); aqui ela não gira duplicada.
    if (batalha.apresentacaoMoedas) break;
    if (e.chave !== 'logMoedaCara' && e.chave !== 'logMoedaCoroa') continue;
    const cara = e.chave === 'logMoedaCara';
    // Supressão desencontrada é resíduo: descarta, não guarda p/
    // esconder uma moeda futura (ver apresentacao-moedas.js).
    while (fila.length && fila[0] !== cara) fila.shift();
    if (fila.length) fila.shift();
    else novas.push(cara);
  }
  return novas;
}

// Executa uma ação que pode pedir escolhas em sequência: cada escolha
// coletada entra em choices.fila e a ação é refeita do zero (o motor
// desfaz tudo enquanto faltar escolha, nada fica pela metade).
async function executarComEscolhas(fn, choicesBase = {}) {
  const fila = [...(choicesBase.fila || [])];
  let posicao = fila.length;
  const executar = (c) => {
    // Resposta na posição (escolhaIdx) em que foi pedida: escolha
    // automática da IA no meio da ação não consome a resposta do
    // jogador ao refazer a ação.
    if (c && 'escolha' in c) fila[posicao] = c.escolha;
    const extra = c && !('escolha' in c) ? c : {};
    const r = fn({ ...choicesBase, ...extra, fila: [...fila] });
    if (r.precisaEscolha) posicao = r.precisaEscolha.escolhaIdx ?? fila.length;
    return r;
  };
  const r = executar(null);
  if (r.precisaEscolha) {
    abrirEscolhaUI(r.precisaEscolha, executar);
    batalha.selecaoMao = null;
    fecharModal();
    telaBatalha();
    return;
  }
  if (r.ok) await aposAcaoBatalha();
  else {
    descartarMoedasAntesPendentes();
    fecharModal(); telaBatalha();
  }
}

async function executarCartaMao(maoIndex, alvoUid = null, zona = null) {
  const { state } = batalha;
  const eu = state.jogadores[0];
  const id = eu.mao[maoIndex];
  if (!id) return;
  const def = cardDef(state, id);
  let r;
  if (state.fase === 'preparacao') {
    r = zona === 'ativo' ? setupChooseActive(state, 0, maoIndex)
      : setupToggleBench(state, 0, maoIndex);
    if (r.ok) {
      batalha.selecaoMao = null; fecharModal(); telaBatalha();
      agendarSalvarBatalha(batalha); // r6: cada escolha salva
    }
    return;
  }
  if (isBasicPokemon(state, id)) {
    await executarComEscolhas((c) => playBasic(state, 0, maoIndex, c));
    return;
  }
  if (habilidadesDef(state, id).some((h) => h.tipo === 'naMao')) {
    r = useAbilityFromHand(state, 0, maoIndex);
  } else if (isBasicEnergyId(id) || def?.category === 'Energy') {
    await executarComEscolhas((c) => attachEnergy(state, 0, maoIndex, alvoUid, c));
    return;
  } else if (def?.category === 'Pokemon') {
    await executarComEscolhas((c) => evolve(state, 0, maoIndex, alvoUid, c));
    return;
  } else if (def?.category === 'Trainer') {
    const choices = alvoUid ? { alvo: alvoUid } : {};
    // Apoiador/Item entra na zona de Treinador em uso já na escolha
    // (o motor desfaz até a escolha fechar; a carta sai da mão na
    // tela e fica na zona enquanto o efeito resolve).
    if (def.trainerType === 'Supporter' || def.trainerType === 'Item') {
      batalha.treinadorPendente = { id, idx: maoIndex, jogador: 0 };
    }
    await executarComEscolhas((c) => playTrainer(state, 0, maoIndex, c), choices);
    return;
  } else return;
  if (r.ok) await aposAcaoBatalha();
  else { fecharModal(); telaBatalha(); }
}

async function executarAtaque(idx) {
  const { state } = batalha;
  await executarComEscolhas((c) => attack(state, 0, idx, c));
}
async function executarHabilidade(uid, habIndex) {
  const { state } = batalha;
  await executarComEscolhas((c) => useAbility(state, 0, uid, habIndex, c));
}
async function executarEstadio() {
  const { state } = batalha;
  await executarComEscolhas((c) => useStadium(state, 0, c));
}
// Recuo pode pedir quais Energias pagam o custo (auditoria 1.7):
// mesmo fluxo de escolhas das outras ações.
async function executarRecuo(uid) {
  const { state } = batalha;
  batalha.modoAlvo = null;
  await executarComEscolhas((c) => retreat(state, 0, uid, c));
}

// Limite da escolha de busca em aberto (vem do efeito, ex.: Arão = 3).
function maxBusca() {
  const escolha = escolhaModalAtual();
  if (!escolha) return 0;
  return escolha.max ?? escolha.opcoes.length;
}
function valorOpcao(o) {
  if (o.valor !== undefined) return o.valor;
  if (o.ataque !== undefined) return `${o.uid}:${o.ataque}`;
  return o.indice ?? o.uid;
}
function selecaoBusca() {
  const escolha = escolhaModalAtual();
  if (!Array.isArray(escolha.selecionados)) escolha.selecionados = [];
  return escolha.selecionados;
}
// Escolha minimizada para ver a mesa: a escolha continua pendente e as
// seleções ficam guardadas; só a leitura das cartas é liberada.
function escolhaMinimizada() {
  return Boolean(escolhaModalAtual()?.minimizada);
}

// Pop-up central de escolha entre efeitos (Kieran e afins), no
// estilo da escolha de ataque: aparece só ao usar a carta. Quando
// os tópicos da carta são as opções, cada botão traz o texto
// inteiro do tópico e fora dos botões fica só o restante do texto
// (sem duplicar); nos demais casos, o texto completo fica fora e
// os botões trazem o rótulo real — nunca Sim/Não genérico.
// Texto fora dos botões de tópico (Kiran): intro antes do 1º
// tópico fica; linha de tópico E sua continuação quebrada (es/fr/it
// quebram a 2ª opção sem começar com • — auditoria 1.10) saem,
// porque o tópico inteiro já está no botão. Parágrafo novo depois
// de linha em branco volta a aparecer.
function textoForaDosTopicos(textoCompleto) {
  const fora = [];
  let viuTopico = false;
  let anteriorVazia = false;
  for (const linha of String(textoCompleto || '').split('\n')) {
    if (/^\s*[•·]\s?/.test(linha) || /^\s*-\s/.test(linha)) {
      viuTopico = true;
    } else if (!viuTopico || anteriorVazia) {
      fora.push(linha);
      if (linha.trim()) viuTopico = false;
    }
    anteriorVazia = !linha.trim();
  }
  return fora.join('\n').trim();
}
function modalOpcoesHtml() {
  const obrigatoria = escolhaObrigatoria();
  // C13: pendente de ordem do checkup usa este mesmo modal, sem
  // escolhaUI (a resposta vai p/ resolvePending, não p/ executar).
  const escolha = batalha.escolhaUI ||
    (obrigatoria?.pendenteOrdemCheckup
      ? { tipo: 'escolhaOpcoes',
          textoChave: 'escolhaOrdemCheckupTitulo',
          opcoes: obrigatoria.opcoes, cartaId: obrigatoria.cartaId }
      : null);
  if (!escolha || obrigatoria?.tipo !== 'escolhaOpcoes') return '';
  if (batalha.moedasAntesPendentes || batalha.revelarAntesPendentes) return '';
  const loc = escolha.cartaId ? cartaLocalizada(escolha.cartaId)?.card : null;
  const img = loc ? imagemCarta(loc, 'high') : '';
  const textoCompleto = loc?.effect || (escolha.cartaId
    ? textoTreinador(escolha.cartaId) : '');
  // Tópicos nos botões sem nenhum bullet no texto (alemão futuro
  // com quebra de linha): o texto inteiro duplicaria as opções —
  // fica só título + botões, como no alemão de linha única.
  const semTopicos = escolha.topicosNosBotoes &&
    !/^\s*[•·]\s?/m.test(textoCompleto) &&
    !/^\s*-\s/m.test(textoCompleto);
  const textoEfeito = escolha.topicosNosBotoes
    ? (semTopicos ? '' : textoForaDosTopicos(textoCompleto))
    : textoCompleto;
  const mostrarTextoEfeito = Boolean(textoEfeito);
  const habilidades = (loc?.abilities || []).map((a) =>
    `<li>${a.type ? `<span class="habilidade-tipo">${esc(a.type)}</span> ` : ''}<strong>${esc(a.name)}</strong>${a.effect ? `<br>${renderCardText(a.effect)}` : ''}</li>`).join('');
  const ataques = (loc?.attacks || []).map((a) =>
    `<li>${energyCostHtml(a.cost)}<strong>${esc(a.name)}</strong>${a.damage ? ` — ${esc(a.damage)}` : ''}${a.effect ? `<br>${renderCardText(a.effect)}` : ''}</li>`).join('');
  return `<div class="modal-escolha"><div class="modal-escolha-caixa modal-opcoes-caixa" role="dialog" aria-modal="true" aria-label="${esc(trSeguro(escolha.textoChave, escolha, 'escolhaOpcoesTitulo'))}">
    ${img ? `<span class="carta-imagem-wrap"><img class="carta-imagem" src="${esc(img)}" alt="${esc(loc.name)}"></span>` : ''}
    <div class="detalhes">
      ${loc ? `<h2>${esc(loc.name)}</h2>` : ''}
      ${habilidades ? `<h3>${esc(tr('abilities'))}</h3><ul class="popup-lista">${habilidades}</ul>` : ''}
      ${mostrarTextoEfeito ? `<h3>${esc(tr('efeitoDaCarta'))}</h3><p class="popup-efeito">${renderCardText(textoEfeito)}</p>` : ''}
      ${ataques ? `<h3>${esc(tr('attacks'))}</h3><ul class="popup-lista">${ataques}</ul>` : ''}
      ${escolha.topicosNosBotoes && mostrarTextoEfeito ? ''
        : `<p class="acoes-rotulo">${esc(trSeguro(escolha.textoChave, escolha, 'escolhaOpcoesTitulo'))}</p>`}
      <div class="acoes-popup">${(obrigatoria.opcoes || []).map((o, idx) =>
        `<button class="botao acao-popup ataque-popup${escolha.topicosNosBotoes ? ' topico-popup' : ''}" ${obrigatoria.pendenteOrdemCheckup ? 'data-pendente-valor' : 'data-escolha-valor'}="${esc(o.valor ?? o.indice ?? o.uid)}">${escolha.topicosNosBotoes ? '• ' : ''}<span>${esc(rotuloOpcaoEscolha(o, idx))}</span></button>`).join('')}</div>
    </div>
  </div></div>`;
}

function modalBuscaHtml() {
  const escolha = escolhaModalAtual();
  if (!escolha) return '';
  // Moedas/revelação de antes da escolha ainda na tela: o modal
  // só abre depois (mão inteira antes da escolha filtrada).
  if (batalha.moedasAntesPendentes || batalha.revelarAntesPendentes) return '';
  // Pendente de KO só abre depois da animação do nocaute, como a
  // faixa de promoção.
  if (escolha.pendente && aguardandoAnimacao()) return '';
  const max = maxBusca();
  const selecionados = selecaoBusca();
  if (escolha.minimizada) {
    // Só título + contador, sem parágrafo; "Voltar à escolha"
    // dentro da própria faixa, como antes (v0.15.3 — a troca pelo
    // Encerrar turno vale só p/ os pop-ups do topo). A faixa fica
    // no TOPO da batalha (v0.16.3, print dele): embaixo ela
    // tampava a mão e a mesa na hora de decidir.
    return `<div class="faixa-escolha-minimizada" role="alert">
      <strong>${esc(tr('escolhaPendente'))}</strong>
      <span>${esc(contadorEscolhaTexto(escolha, selecionados))}</span>
      <button class="botao destaque" id="voltar-escolha">${esc(tr('voltarEscolha'))}</button>
    </div>`;
  }
  const noLimite = limiteBuscaAtingido(escolha, selecionados);
  return `<div class="modal-escolha"><div class="modal-escolha-caixa" role="dialog" aria-modal="true" aria-label="${esc(textoEscolhaModal(escolha))}">
    <div class="busca-cabecalho">
      <h3>${esc(textoEscolhaModal(escolha))}</h3>
      <span class="busca-contador ${noLimite ? 'no-limite' : ''}" id="busca-contador">
        ${esc(contadorEscolhaTexto(escolha, selecionados))}</span>
    </div>
    <div class="busca-opcoes">${escolha.opcoes.map((o) => {
      const loc = cartaLocalizada(o.carta)?.card;
      const img = imagemCarta(loc, 'low');
      const valor = valorOpcao(o);
      const marcada = selecionados.includes(valor);
      const bloqueada = opcaoBuscaBloqueada(escolha, valor, selecionados);
      const rotulo = o.nome
        ? (o.carta ? `${nomeCarta(o.carta)} — ${o.nome}` : o.nome)
        : nomeCarta(o.carta);
      // Ordem (auditoria 1.6): o selo mostra a posição clicada
      // (1 = topo), não só um check.
      const posicao = marcada ? selecionados.indexOf(valor) + 1 : 0;
      return `<div class="busca-opcao ${marcada ? 'selecionada' : ''} ${bloqueada ? 'bloqueada' : ''}"
          data-busca-opcao="${esc(String(valor))}" role="checkbox" aria-checked="${marcada}"
          aria-disabled="${bloqueada}" tabindex="0" title="${esc(rotulo)}">
        <span class="busca-check" aria-hidden="true">${marcada
          ? (escolha.ordem ? posicao : iconeHtml('check')) : ''}</span>
        ${img ? `<img src="${esc(img)}" alt="${esc(rotulo)}" draggable="false">` : ''}
        <span class="busca-nome">${esc(rotulo)}</span>
        ${o.carta ? `<button type="button" class="botao mini busca-ler" data-busca-ler="${esc(o.carta)}">
          ${iconeHtml('lupa')} ${esc(tr('lerCarta'))}</button>` : ''}
      </div>`;
    }).join('')}</div>
    <div class="busca-rodape">
      <button class="botao" id="ver-mesa">${esc(tr('verMesa'))}</button>
      <button class="botao destaque" id="confirmar-busca"
        ${confirmarEscolhaHabilitado(escolha, selecionados.length) ? '' : 'disabled'}>${esc(tr('confirmar'))}</button>
    </div>
  </div></div>`;
}

// Armadilha de foco (auditoria seção 2): com modal aberto, Tab
// circula dentro dele — nunca alcança Desistir/Encerrar atrás do
// modal de escolha. Só age no Tab; nenhum botão ganha foco sozinho
// ao abrir (decisão aprovada), o primeiro Tab foca o primeiro item.
function prenderFocoModal(e) {
  if (e.key !== 'Tab') return;
  const caixa = document.getElementById('modal-venda') ||
    document.getElementById('modal-sair-editor') ||
    (!document.getElementById('modal')?.classList.contains('oculto')
      ? document.getElementById('modal-caixa') : null) ||
    document.querySelector('.modal-escolha-caixa');
  if (!caixa) return;
  const focaveis = [...caixa.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), ' +
    'select:not([disabled]), textarea:not([disabled]), ' +
    '[tabindex="0"]')]
    .filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!focaveis.length) { e.preventDefault(); return; }
  const atual = focaveis.indexOf(document.activeElement);
  if (atual === -1) {
    e.preventDefault();
    (e.shiftKey ? focaveis[focaveis.length - 1] : focaveis[0]).focus();
  } else if (!e.shiftKey && atual === focaveis.length - 1) {
    e.preventDefault(); focaveis[0].focus();
  } else if (e.shiftKey && atual === 0) {
    e.preventDefault(); focaveis[focaveis.length - 1].focus();
  }
}
document.addEventListener('keydown', prenderFocoModal, true);

// Atualiza contador/destaques da busca sem redesenhar a tela (preserva
// rolagem e foco) e sem nunca passar do máximo do efeito.
function atualizarBuscaUI() {
  const escolha = escolhaModalAtual();
  if (!escolha) return;
  const max = maxBusca();
  const selecionados = selecaoBusca();
  const noLimite = limiteBuscaAtingido(escolha, selecionados);
  const contador = document.getElementById('busca-contador');
  if (contador) {
    contador.textContent = contadorEscolhaTexto(escolha, selecionados);
    contador.classList.toggle('no-limite', noLimite);
  }
  const confirmar = document.getElementById('confirmar-busca');
  if (confirmar) {
    confirmar.disabled =
      !confirmarEscolhaHabilitado(escolha, selecionados.length);
  }
  app.querySelectorAll('[data-busca-opcao]').forEach((el) => {
    const marcada = selecionados.some((v) => String(v) === el.dataset.buscaOpcao);
    const opcao = escolha.opcoes.find(
      (o) => String(valorOpcao(o)) === el.dataset.buscaOpcao);
    const bloqueada = opcao
      ? opcaoBuscaBloqueada(escolha, valorOpcao(opcao), selecionados)
      : noLimite && !marcada;
    el.classList.toggle('selecionada', marcada);
    el.classList.toggle('bloqueada', bloqueada);
    el.setAttribute('aria-checked', String(marcada));
    el.setAttribute('aria-disabled', String(bloqueada));
    const check = el.querySelector('.busca-check');
    if (check) {
      check.innerHTML = marcada
        ? (escolha.ordem
            ? String(selecionados.findIndex(
                (v) => String(v) === el.dataset.buscaOpcao) + 1)
            : iconeHtml('check'))
        : '';
    }
  });
}

function alternarSelecaoBusca(valorBruto) {
  const escolha = escolhaModalAtual();
  if (!escolha) return;
  const opcao = escolha.opcoes.find((o) => String(valorOpcao(o)) === String(valorBruto));
  if (!opcao) return;
  if (escolha.candidatos && !escolha.candidatos.includes(opcao.indice)) return;
  const indice = valorOpcao(opcao);
  const selecionados = selecaoBusca();
  const pos = selecionados.indexOf(indice);
  if (pos >= 0) selecionados.splice(pos, 1);
  else if (!opcaoBuscaBloqueada(escolha, indice, selecionados)) {
    selecionados.push(indice);
  } else return; // no limite/grupo fechado: desselecionar antes
  atualizarBuscaUI();
}

// ---------- Animações da batalha (v0.4) ----------
// A cada redesenho comparamos o estado com o snapshot anterior e
// animamos só o que mudou: dano (treme/pisca/número sobe/barra desce),
// nocaute (fantasma da carta caindo com carimbo), condição ganha ou
// dano da condição (efeito breve) e jogadas de moeda do registro.
// Nada disso bloqueia cliques (pointer-events:none).
function snapshotBatalha(state) {
  const pokemons = new Map();
  state.jogadores.forEach((jogador, dono) => {
    for (const inst of [jogador.ativo, ...jogador.banco].filter(Boolean)) {
      pokemons.set(inst.uid, {
        id: inst.id, dono, dano: inst.dano, ativo: jogador.ativo === inst,
        hpMax: cardDef(state, inst.id)?.hp || 0,
        condicoes: Object.keys(inst.condicoes),
      });
    }
  });
  return { pokemons, logLen: state.log.length };
}

const filaMoedas = [];
let moedaAnimando = false;
// Moeda × pop-up das cartas reveladas nunca juntos (2026-12-28):
// popupReveladasPendentes conta pop-ups já pedidos (mesmo esperando
// leitura aberta fechar); moedaOverlayAtiva só é true com o giro
// de fato na tela — moeda enfileirada atrás do pop-up não o segura.
let popupReveladasPendentes = 0;
let moedaOverlayAtiva = false;
function moedaFaceHtml(cara, face) {
  if (!cara) {
    // Coroa: desenho aprovado original, sem alteração.
    return '<img class="moeda-face-img" src="../img/moeda-coroa.png" alt="">';
  }
  const imagem = face?.imagem || '';
  return `<span class="moeda-cara-fundo">${imagem
    ? `<img class="moeda-sprite" src="${esc(imagem)}" alt="">`
    : ''}</span>`;
}
// Imagem própria da moeda: apara a transparência das bordas e
// centraliza sem deformar num quadrado 256×256 (PNG), guardada no
// perfil — vale no executável (save/) e na web/PWA (armazenamento
// local), sem arquivo solto p/ perder.
async function processarImagemMoeda(arquivo) {
  let fonte;
  if (window.createImageBitmap) {
    fonte = await createImageBitmap(arquivo);
  } else {
    const url = URL.createObjectURL(arquivo);
    try {
      fonte = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const largura = fonte.width;
  const altura = fonte.height;
  if (!largura || !altura) throw new Error('imagem');
  const escala = Math.min(1, 512 / Math.max(largura, altura));
  const trabalho = document.createElement('canvas');
  trabalho.width = Math.max(1, Math.round(largura * escala));
  trabalho.height = Math.max(1, Math.round(altura * escala));
  const ctxT = trabalho.getContext('2d');
  ctxT.drawImage(fonte, 0, 0, trabalho.width, trabalho.height);
  fonte.close?.();
  // Caixa dos pixels visíveis (alfa > 16, como nos sprites).
  const pixels = ctxT.getImageData(0, 0,
    trabalho.width, trabalho.height).data;
  let minX = trabalho.width; let minY = trabalho.height;
  let maxX = -1; let maxY = -1;
  for (let y = 0; y < trabalho.height; y++) {
    for (let x = 0; x < trabalho.width; x++) {
      if (pixels[(y * trabalho.width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error('imagem');
  const recorteL = maxX - minX + 1;
  const recorteA = maxY - minY + 1;
  const destino = document.createElement('canvas');
  destino.width = 256;
  destino.height = 256;
  const ctxD = destino.getContext('2d');
  const ajuste = Math.min(256 / recorteL, 256 / recorteA);
  const desenhaL = recorteL * ajuste;
  const desenhaA = recorteA * ajuste;
  ctxD.drawImage(trabalho, minX, minY, recorteL, recorteA,
    (256 - desenhaL) / 2, (256 - desenhaA) / 2, desenhaL, desenhaA);
  return destino.toDataURL('image/png');
}
function mostrarMoeda(cara, texto, opcoes = {}) {
  // NENHUMA moeda é descartada da fila (v0.16.1): antes, moeda
  // comum enfileirada atrás de outra era apagada e só a atual e a
  // próxima giravam — com efeito dependente já na tela. Agora
  // todas giram, na ordem jogada, cada uma revelando antes do
  // efeito dela (apresentação em etapas, abaixo; moeda de antes
  // da escolha idem, v0.11.2). O resultado (texto e face final)
  // só é revelado ao fim do giro: durante o giro o registro
  // esconde a linha da moeda e o banner da preparação não mostra
  // face nem quem começa (v0.11.2).
  if (batalha) batalha.moedaLogOculta = true;
  // A moeda pertence à batalha que a jogou (v0.16.2): sair da
  // partida no meio do giro não pode revelar a moeda inicial da
  // partida seguinte nem avançar etapa da partida abandonada.
  filaMoedas.push({ cara, texto, antesEscolha: Boolean(opcoes.antesEscolha),
    aoTerminar: opcoes.aoTerminar, batalhaDona: batalha });
  if (moedaAnimando) return;
  moedaAnimando = true;
  const proxima = async () => {
    let item = filaMoedas.shift();
    while (item && item.batalhaDona && item.batalhaDona !== batalha) {
      item = filaMoedas.shift(); // partida abandonada: descarta
    }
    if (item) {
      // Cartas pegas/reveladas ANTES desta moeda no efeito mostram
      // o pop-up primeiro (checkpoint da etapa já traz os eventos;
      // moeda de antes da escolha pode ser pedida um instante antes
      // de os eventos serem consumidos no redesenho — o respiro
      // deixa a fila registrar o pop-up). A moeda só entra na tela
      // depois de o pop-up fechar e as cartas viajarem.
      await dormir(60);
      while ((!item.batalhaDona || item.batalhaDona === batalha) &&
          moedaEsperaPopupReveladas({
            popupPendente: popupReveladasPendentes,
            eventosPendentes: [
              ...(batalha?.animCartasAtuais || []),
              ...(batalha?.filaAnimCartas || []),
            ],
          })) {
        await dormir(120);
      }
      if (item.batalhaDona && item.batalhaDona !== batalha) {
        proxima(); return; // abandonada esperando o pop-up
      }
    }
    if (!item) {
      moedaAnimando = false;
      if (batalha) {
        batalha.moedaLogOculta = false;
        batalha.moedaInicialRevelada = true;
        if (telaAtual === 'batalha') telaBatalha();
      }
      return;
    }
    const faceMoeda = batalha?.moedaFace;
    const el = document.createElement('div');
    el.className = 'moeda-overlay';
    el.innerHTML = `<div class="moeda-giro ${item.cara ? 'para-cara' : 'para-coroa'}">
        <div class="moeda-lado moeda-lado-cara">${moedaFaceHtml(true, faceMoeda)}</div>
        <div class="moeda-lado moeda-lado-coroa">${moedaFaceHtml(false, faceMoeda)}</div>
      </div>
      <div class="moeda-resultado">${esc(item.texto)}</div>`;
    document.body.appendChild(el);
    moedaOverlayAtiva = true;
    // Pausar (IA vs IA) congela o giro E o relógio dele (v0.16.2):
    // antes o setTimeout revelava a moeda e desenhava o efeito
    // mesmo pausado. O tempo só conta despausado; a classe pausa
    // as animações CSS no quadro atual (coroa aprovada intacta).
    let decorrido = 0;
    let ultimo = performance.now();
    const tique = () => {
      const agora = performance.now();
      const pausado = Boolean(batalha?.pausado);
      el.classList.toggle('moeda-pausada', pausado);
      if (!pausado) decorrido += agora - ultimo;
      ultimo = agora;
      if (item.batalhaDona && item.batalhaDona !== batalha) {
        el.remove(); moedaOverlayAtiva = false; proxima(); return;
      }
      if (decorrido >= 1950) {
        el.remove(); moedaOverlayAtiva = false;
        item.aoTerminar?.(); proxima(); return;
      }
      setTimeout(tique, 50);
    };
    setTimeout(tique, 50);
  };
  proxima();
}
// Moeda/apresentação ainda pendente? Quem segue a partida (loop do
// IA vs IA, turno da IA) espera revelar antes da próxima ação —
// com moedas enfileiradas, nenhuma ação aparece antes da dela.
function moedaPendente() {
  return Boolean(moedaAnimando || filaMoedas.length ||
    batalha?.apresentacaoMoedas || batalha?.moedasAntesPendentes);
}
async function esperarMoedas(geracao) {
  while (batalha && batalha.geracao === geracao &&
      telaAtual === 'batalha' && moedaPendente()) {
    await dormir(120);
  }
}

function efeitoStatusHtml(condicao) {
  const simbolos = {
    envenenado: iconeHtml('gota'), queimado: iconeHtml('fogo'),
    confuso: iconeHtml('estrela'),
    adormecido: 'Zzz', paralisado: iconeHtml('raio'),
  };
  return `<span class="efeito-status efeito-${condicao}" aria-hidden="true">${
    simbolos[condicao] || iconeHtml('estrela')}</span>`;
}

// Animação em andamento? Enquanto estiver, a partida não segue:
// promoção, banner de escolha/fim e turno da IA esperam ela terminar
// (v0.4.1 — antes o redesenho do turno da IA apagava o dano que o
// jogador causava e o substituto entrava no meio do nocaute).
function aguardandoAnimacao() {
  // Moeda girando/apresentação em etapas também segura a partida
  // (v0.16.2): o tempo reservado em animacaoAte não cobre pausa do
  // IA vs IA nem fila longa — sem isto a próxima ação/promocão
  // aparecia antes da revelação.
  return Boolean(batalha && (moedaPendente() ||
    batalha.animacaoAte > Date.now() ||
    (batalha.animCartasAte || 0) > Date.now() ||
    (batalha.animCartasAtuais || []).length ||
    (batalha.filaAnimCartas || []).length));
}
function restoAnimacao() {
  return Math.max(0, (batalha?.animacaoAte || 0) - Date.now(),
    (batalha?.animCartasAte || 0) - Date.now());
}
// Detecta, ANTES de redesenhar, se a última ação gerou dano/nocaute/
// moeda e por quanto tempo a animação precisa ficar na tela. Também
// mascara a promoção automática da IA até o fantasma do nocaute acabar.
function prepararAnimacao() {
  if (!batalha?.animSnapshot) return;
  const { state } = batalha;
  const anterior = batalha.animSnapshot;
  const atual = snapshotBatalha(state);
  const novosLogs = state.log.slice(anterior.logLen);
  let duracao = 0;
  // Moeda já mostrada antes da escolha (moedasAntes) não gira de novo
  // nem segura a tela quando entra no registro (v0.11.2).
  // Durante a apresentação em etapas (v0.16.1), o tempo total já
  // foi reservado ao começar; não estender a cada etapa.
  const temMoeda = !batalha.apresentacaoMoedas &&
    moedasNovasSemSupressao(novosLogs).length > 0;
  // Pokémon que acabou de entrar arrastado da mão (preparação:
  // Ativo/Banco; jogando: Banco): reserva o tempo da viagem do
  // ponto da soltura até o lugar reservado, como na troca
  // Banco↔Ativo. O FLIP em si roda DEPOIS do redesenho, em
  // animarMudancasBatalha — aqui a tela ainda é a de antes da
  // ação e o Pokémon novo nem existe no DOM (era por isso que na
  // preparação ele aparecia já no destino, sem animar).
  if (batalha.origemArrasto?.tipo === 'mao' &&
      !batalha.origemArrasto.cancelado && !reduzMovimento() &&
      [...atual.pokemons].some(([uid, agora]) =>
        !anterior.pokemons.has(uid) && agora.dono === 0 &&
        agora.id === batalha.origemArrasto.id)) {
    duracao = Math.max(duracao, 500);
  }
  for (const [uid, antes] of anterior.pokemons) {
    const agora = atual.pokemons.get(uid);
    if (!agora) {
      const nocaute = novosLogs.some((e) => e.chave === 'logNocaute' &&
        e.params.carta === antes.id && e.params.jogador === antes.dono);
      if (nocaute) {
        duracao = Math.max(duracao, 1400);
        // Substituto da IA já promovido pelo motor: fica no Banco,
        // visualmente, até a animação de derrota terminar.
        const opp = state.jogadores[1];
        if (antes.dono === 1 && antes.ativo && opp.ativo &&
            anterior.pokemons.has(opp.ativo.uid) &&
            !anterior.pokemons.get(opp.ativo.uid).ativo) {
          batalha.mascaraPromocaoUid = opp.ativo.uid;
        }
      }
      continue;
    }
    if (agora.dano > antes.dano) duracao = Math.max(duracao, 1100);
    if (agora.condicoes.some((c) => !antes.condicoes.includes(c))) {
      duracao = Math.max(duracao, 1100);
    }
    // Troca Banco↔Ativo (v0.16.3): a carta voa do lugar real ao
    // destino; a partida espera a viagem pousar (fila sem atropelo).
    if (agora.ativo !== antes.ativo) duracao = Math.max(duracao, 500);
  }
  // Promoção da IA desmascarada: o substituto sai do Banco exibido
  // p/ o Ativo agora (o snapshot já o tinha como Ativo).
  if (batalha._mascaraExibida && !batalha.mascaraPromocaoUid) {
    duracao = Math.max(duracao, 500);
  }
  if (temMoeda) duracao = Math.max(duracao, 1950);
  if (duracao) {
    batalha.animacaoAte = Math.max(batalha.animacaoAte, Date.now() + duracao);
  }
}

// Limpeza do efeito breve ao expirar (v0.11.2, item 14): o span que
// pokemonHtml reaplica num redesenho no meio da animação não tinha
// remoção própria — se nenhum redesenho viesse depois do fim dela
// (jogador pensando, IA vs IA pausado), o efeito da condição (fogo,
// bolhas, Zzz...) e o número de dano ficavam grudados na carta. Ao
// expirar, remove só esses nós do elemento atual, sem redesenhar a
// tela (não interrompe escolha, leitura nem arrasto).
function agendarLimpezaAnimacaoAtiva(entrada) {
  const batalhaDaAnimacao = batalha;
  setTimeout(() => {
    if (batalha !== batalhaDaAnimacao || telaAtual !== 'batalha') return;
    const atual = (batalha.animacoesAtivas || [])
      .find((a) => a.uid === entrada.uid);
    if (atual && atual !== entrada && atual.ate > Date.now()) return;
    batalha.animacoesAtivas = (batalha.animacoesAtivas || [])
      .filter((a) => a !== entrada);
    const el = app.querySelector(`.poke[data-uid="${entrada.uid}"]`);
    if (!el) return;
    el.classList.remove('tomando-dano');
    el.querySelectorAll('.efeito-status, .numero-dano')
      .forEach((no) => no.remove());
  }, Math.max(0, entrada.ate - Date.now()) + 60);
}

function animarMudancasBatalha(rectsAntes) {
  if (!batalha) return;
  const { state } = batalha;
  const atual = snapshotBatalha(state);
  const anterior = batalha.animSnapshot;
  batalha.animSnapshot = atual;
  if (!anterior) {
    // Primeira tela da partida: anima o cara ou coroa inicial.
    if (!batalha.moedaInicialAnimada && state.moedaInicial) {
      batalha.moedaInicialAnimada = true;
      mostrarMoeda(state.moedaInicial === 'cara',
        tr(state.primeiroJogador === 0 ? 'moedaVoceComeca' : 'moedaComputadorComeca'));
    }
    return;
  }
  const novosLogs = state.log.slice(anterior.logLen);
  // Moedas de efeitos (confusão, queimadura, ataques/Treinadores).
  // Durante a apresentação em etapas quem gira é a etapa
  // (desenharEtapaMoeda): o checkpoint já traz a linha da moeda no
  // registro, e girar aqui também duplicava cada moeda (2 moedas
  // viravam 4 giros, cara/cara/coroa/coroa — relato da Moeda
  // Energética em 2026-12-25). Fora das etapas, a que já girou
  // antes da escolha (moedasAntes) é suprimida aqui: consome a
  // fila de supressão na ordem, sem girar duplicada; supressão
  // desencontrada é resíduo e é descartada, nunca guardada p/
  // esconder uma moeda futura.
  if (!batalha.apresentacaoMoedas) {
    for (const e of novosLogs) {
      if (e.chave !== 'logMoedaCara' && e.chave !== 'logMoedaCoroa') continue;
      const cara = e.chave === 'logMoedaCara';
      const fila = batalha.moedasSuprimirLog || [];
      while (fila.length && fila[0] !== cara) fila.shift();
      if (fila.length) { fila.shift(); continue; }
      mostrarMoeda(cara, `${tr(cara ? 'cara' : 'coroa')}!`);
    }
  }
  // Dano da condição entre turnos / confusão: efeito breve no Ativo.
  const danoStatus = new Map(); // uid -> condição
  for (const e of novosLogs) {
    const condicao = { logVeneno: 'envenenado', logQueimadura: 'queimado',
      logConfusao: 'confuso' }[e.chave];
    if (!condicao) continue;
    const ativo = state.jogadores[e.params.jogador]?.ativo;
    if (ativo) danoStatus.set(ativo.uid, condicao);
  }
  const premio = novosLogs.find((e) => e.chave === 'logPremio');
  // Troca Banco↔Ativo animada (v0.16.3, pedido dele): quem mudou
  // de posição (promoção, recuo, efeito, preparação, os dois
  // lados, IA e jogador) voa do retângulo real de onde estava
  // até o destino já reservado no redesenho (FLIP), cruzando com
  // o outro ao mesmo tempo; o Banco que reflui acompanha. A fila
  // espera pelo tempo reservado em prepararAnimacao.
  const trocouPosicao = [...anterior.pokemons].some(([uid, antes]) => {
    const agora = atual.pokemons.get(uid);
    return agora && agora.ativo !== antes.ativo;
  }) || Boolean(batalha._mascaraExibida && !batalha.mascaraPromocaoUid);
  // Soltou fora (cancelou): a carta volta voando do ponto da
  // soltura p/ o lugar dela, em vez de reaparecer lá de repente.
  const voltouDoArrasto = batalha.origemArrasto?.tipo === 'poke' &&
    batalha.origemArrasto.cancelado;
  // FLIP de um Pokémon em campo: nasce deslocado/escalado no
  // retângulo de origem e o transition leva até o lugar reservado
  // no redesenho (mesma viagem da troca Banco↔Ativo aprovada).
  const flipPokemonDe = (el, origem) => {
    if (!el || !origem) return;
    const destino = el.getBoundingClientRect();
    const dx = origem.left - destino.left;
    const dy = origem.top - destino.top;
    const escala = destino.height ? origem.height / destino.height : 1;
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4 &&
        Math.abs(escala - 1) < 0.02) return;
    el.classList.add('trocando-posicao');
    el.style.transition = 'none';
    el.style.transformOrigin = 'top left';
    el.style.transform =
      `translate(${dx}px, ${dy}px) scale(${escala.toFixed(3)})`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transition =
        'transform .45s cubic-bezier(.3,.7,.3,1)';
      el.style.transform = '';
      setTimeout(() => {
        el.classList.remove('trocando-posicao');
        el.style.transition = '';
        el.style.transformOrigin = '';
      }, 500);
    }));
  };
  if ((trocouPosicao || voltouDoArrasto) && !reduzMovimento()) {
    for (const [uid] of anterior.pokemons) {
      if (!atual.pokemons.has(uid)) continue;
      if (voltouDoArrasto && !trocouPosicao &&
          uid !== batalha.origemArrasto.uid) continue;
      flipPokemonDe(
        app.querySelector(`.poke[data-uid="${CSS.escape(uid)}"]`),
        rectsAntes?.get(uid));
    }
  }
  // Pokémon que acabou de entrar arrastado da mão (preparação:
  // Ativo/Banco; jogando: Banco): não estava no snapshot, então
  // voa do ponto da soltura até o lugar reservado, como os demais
  // arrastos, em vez de aparecer já no destino. Roda aqui, depois
  // do redesenho, quando o elemento novo já existe na tela.
  if (batalha.origemArrasto?.tipo === 'mao' &&
      !batalha.origemArrasto.cancelado && !reduzMovimento()) {
    for (const [uid, agora] of atual.pokemons) {
      if (anterior.pokemons.has(uid) || agora.dono !== 0 ||
          agora.id !== batalha.origemArrasto.id) continue;
      flipPokemonDe(
        app.querySelector(`.poke[data-uid="${CSS.escape(uid)}"]`),
        batalha.origemArrasto.rect);
      break;
    }
  }
  for (const [uid, antes] of anterior.pokemons) {
    const agora = atual.pokemons.get(uid);
    if (!agora) {
      // Saiu de campo: nocaute (fantasma caindo) se o registro confirma.
      const nocaute = novosLogs.some((e) => e.chave === 'logNocaute' &&
        e.params.carta === antes.id && e.params.jogador === antes.dono);
      const rect = rectsAntes?.get(uid);
      if (nocaute && rect) {
        const loc = cartaLocalizada(antes.id)?.card;
        const img = imagemCarta(loc, 'low');
        const fantasma = document.createElement('div');
        fantasma.className = 'fantasma-nocaute';
        fantasma.style.left = `${rect.left}px`;
        fantasma.style.top = `${rect.top}px`;
        fantasma.style.width = `${rect.width}px`;
        fantasma.style.height = `${rect.height}px`;
        fantasma.innerHTML = `${img
          ? `<img src="${esc(img)}" alt="">`
          : `<span>${esc(nomeCarta(antes.id))}</span>`}
          <span class="carimbo-nocaute">${esc(tr('nocaute'))}</span>
          ${premio ? `<span class="premio-nocaute">${esc(tr('premioGanho', { n: premio.params.n }))}</span>` : ''}`;
        document.body.appendChild(fantasma);
        setTimeout(() => fantasma.remove(), 1400);
      }
      continue;
    }
    const el = app.querySelector(`.poke[data-uid="${uid}"]`);
    if (!el) continue;
    // Barra de vida descendo (ou subindo, se curou) a partir do valor antigo.
    if (agora.dano !== antes.dano && agora.hpMax) {
      const fill = el.querySelector('[data-barra-hp]');
      if (fill) {
        const de = estadoBarraVida(antes.hpMax - antes.dano, antes.hpMax);
        fill.style.transition = 'none';
        fill.style.width = `${de.percentual}%`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          fill.style.transition = 'width .6s ease';
          fill.style.width = `${estadoBarraVida(agora.hpMax - agora.dano, agora.hpMax).percentual}%`;
        }));
      }
    }
    if (agora.dano > antes.dano) {
      el.classList.add('tomando-dano');
      const numero = document.createElement('span');
      numero.className = 'numero-dano';
      numero.textContent = `−${agora.dano - antes.dano}`;
      el.appendChild(numero);
      setTimeout(() => { el.classList.remove('tomando-dano'); numero.remove(); }, 1000);
    }
    // Condição recém-ganha ou dano dela: efeito breve, sem ficar contínuo.
    const novas = agora.condicoes.filter((c) => !antes.condicoes.includes(c));
    const condicaoEfeito = novas[0] || danoStatus.get(uid);
    if (condicaoEfeito) {
      el.insertAdjacentHTML('beforeend', efeitoStatusHtml(condicaoEfeito));
      const efeito = el.lastElementChild;
      setTimeout(() => efeito.remove(), 1450);
    }
    // Condição que saiu (cura/evolução/recuo/troca/fim de turno):
    // limpa o efeito breve registrado dela na hora, p/ nenhum
    // redesenho reaplicar marcador/efeito de um estado que acabou.
    const removidas = antes.condicoes
      .filter((c) => !agora.condicoes.includes(c));
    if (removidas.length) {
      for (const a of batalha.animacoesAtivas || []) {
        if (a.uid === uid && removidas.includes(a.condicao) &&
            !a.condicaoDano) a.condicao = null;
      }
    }
    // Registra para a animação sobreviver a um redesenho no meio dela
    // (pokemonHtml reaplica classe/número/efeito enquanto estiver ativa).
    if (agora.dano > antes.dano || condicaoEfeito) {
      batalha.animacoesAtivas = (batalha.animacoesAtivas || [])
        .filter((a) => a.uid !== uid && a.ate > Date.now());
      const entrada = {
        uid,
        dano: agora.dano > antes.dano ? agora.dano - antes.dano : 0,
        condicao: condicaoEfeito || null,
        // Dano da condição no checkup mostra o efeito mesmo se ela
        // se recuperar na moeda (queimado); ganho de condição, só
        // enquanto ela existir (pokemonHtml confere).
        condicaoDano: Boolean(danoStatus.get(uid)),
        ate: Date.now() + 1050,
      };
      batalha.animacoesAtivas.push(entrada);
      agendarLimpezaAnimacaoAtiva(entrada);
    }
  }
}

// ---------- Animações de cartas em fila (v0.8, referência aprovada) ----------
// Trajetos/easing/flip dos GIFs aprovados (animacoes-cartas-
// parametros.md); v0.8.2: tempos pela metade a pedido do Guinsilva —
// comprar virando 0,45s; comprar da IA sem revelar 0,40s; embaralhar
// 0,55s; ir ao descarte 0,375s; voltar ao baralho 0,425s; Prêmio p/
// mão 0,50s; respiro de 0,125s entre grupos. Cartas movidas no mesmo
// movimento (várias de uma vez, ou os dois jogadores ao mesmo tempo)
// animam juntas, com 0,1s de delay entre o início de cada carta;
// grupos diferentes seguem em fila, sem atropelar etapas distintas.
// Contadores só atualizam quando a carta pousa; carta entrando na
// mão já ocupa o lugar final com opacidade 0 (v0.9, ajustes abaixo);
// leitura liberada durante a fila, ações bloqueadas (aguardandoAnimacao);
// Pausar do IA vs IA congela a fila onde está.
const DURACAO_ANIM_CARTA = {
  comprar: 450, comprarIA: 400, embaralhar: 550, descarte: 375,
  voltarDeck: 425, premio: 500, mao: 450, treinadorZona: 375,
};
const RESPIRO_ANIM_CARTA = 125;
const DELAY_ENTRE_CARTAS_ANIM = 100;
const reduzMovimento = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function duracaoBaseEventoAnim(ev) {
  if (ev.tipo === 'comprar' && ev.jogador === 1 && !batalha?.espectador) {
    return DURACAO_ANIM_CARTA.comprarIA;
  }
  return DURACAO_ANIM_CARTA[ev.tipo] || 400;
}
// Tempo total do evento: cada carta além da primeira começa 0,1s
// depois da anterior (todas visíveis viajando ao mesmo tempo).
function duracaoEventoAnim(ev) {
  const n = ev.tipo === 'embaralhar' ? 1 : Math.max(1, ev.ids?.length || 0);
  return duracaoBaseEventoAnim(ev) + (n - 1) * DELAY_ENTRE_CARTAS_ANIM;
}
// Eventos consecutivos do mesmo movimento formam um grupo paralelo:
// mesmo tipo e mesma origem (ex.: os dois embaralham, os dois
// compram). Tipo/origem diferente = etapa distinta, espera na fila.
function mesmoGrupoAnim(a, b) {
  return a.tipo === b.tipo && (a.origem || null) === (b.origem || null);
}
function agruparEventosAnim(eventos) {
  const grupos = [];
  for (const ev of eventos) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && mesmoGrupoAnim(ultimo[0], ev)) ultimo.push(ev);
    else grupos.push([ev]);
  }
  return grupos;
}
function duracaoGrupoAnim(grupo) {
  // Atraso global por jogador: eventos de 1 carta (comprar N emite
  // um evento por carta) também cascata 0,1s entre cartas do mesmo
  // lado; os dois lados seguem simultâneos.
  const porJogador = [0, 0];
  let total = 0;
  for (const ev of grupo) {
    const n = ev.tipo === 'embaralhar' ? 1 : Math.max(1, ev.ids?.length || 0);
    ev._atrasoGrupo = porJogador[ev.jogador] || 0;
    porJogador[ev.jogador] = (porJogador[ev.jogador] || 0) + n * DELAY_ENTRE_CARTAS_ANIM;
    total = Math.max(total, ev._atrasoGrupo + duracaoEventoAnim(ev));
  }
  return total;
}
// Eventos ainda não pousados (atual + fila) viram ajustes visuais:
// a carta em viagem ainda não conta no destino nem aparece na mão.
function ajustesAnimCartas() {
  const aj = {
    maoOcultas: [0, 0], maoEntrando: [[], []], deckExtra: [0, 0],
    deckMenos: [0, 0], descarteMenos: [0, 0], premiosExtra: [0, 0],
    // Cartas da pilha que já começaram a viajar (cascata): só
    // contam p/ a pilha zerada sumir no início da última viagem.
    deckIniciadas: [0, 0], premiosIniciadas: [0, 0],
    treinadorEntrando: [false, false],
  };
  if (!batalha) return aj;
  const pendentes = [...(batalha.animCartasAtuais || []),
    ...(batalha.filaAnimCartas || [])].filter(Boolean);
  for (const ev of pendentes) {
    const n = Math.max(1, ev.ids?.length || 0);
    if (ev.tipo === 'comprar') { aj.maoOcultas[ev.jogador] += n; aj.maoEntrando[ev.jogador].push(...(ev.ids || [])); aj.deckExtra[ev.jogador] += n; aj.deckIniciadas[ev.jogador] += Math.min(n, ev._iniciadas || 0); }
    else if (ev.tipo === 'premio') { aj.maoOcultas[ev.jogador] += n; aj.maoEntrando[ev.jogador].push(...(ev.ids || [])); aj.premiosExtra[ev.jogador] += n; aj.premiosIniciadas[ev.jogador] += Math.min(n, ev._iniciadas || 0); }
    else if (ev.tipo === 'mao') { aj.maoOcultas[ev.jogador] += n; aj.maoEntrando[ev.jogador].push(...(ev.ids || [])); }
    else if (ev.tipo === 'treinadorZona') { aj.treinadorEntrando[ev.jogador] = true; }
    else if (ev.tipo === 'descarte') { aj.descarteMenos[ev.jogador] += n; }
    else if (ev.tipo === 'voltarDeck') { aj.deckMenos[ev.jogador] += n; }
  }
  return aj;
}
// Carta saindo do deck/Prêmios começou a viajar: se era a última,
// a pilha some já neste quadro (contador 0, carta invisível
// mantendo o lugar), p/ parecer a última carta se movendo — sem
// duplicar pilha + carta voando. Sem redesenhar a tela: só o
// contador/classe da pilha, igual ao que pilhasHtml/premiosHtml
// desenham num redesenho no meio da viagem. Outros destinos da
// última carta não duplicam: p/ o descarte (mill) e p/ a mão via
// busca a pilha de origem já atualiza no redesenho anterior à
// viagem (sem ajuste "extra"), e os destinos pilha (descarte/deck)
// já esperam o pouso via descarteMenos/deckMenos.
function atualizarPilhaOrigemAnimacao(ev) {
  if (!batalha || (ev.tipo !== 'comprar' && ev.tipo !== 'premio')) return;
  const lado = ev.jogador === 0 ? 'jogador' : 'oponente';
  const nome = ev.tipo === 'comprar' ? `deck-${lado}` : `premios-${lado}`;
  const el = app.querySelector(`[data-ancora="${nome}"]`);
  if (!el) return;
  const aj = ajustesAnimCartas();
  const jogador = batalha.state.jogadores[ev.jogador];
  const n = ev.tipo === 'comprar'
    ? contadorPilhaOrigemAnimacao(
        Math.max(0, jogador.deck.length - aj.deckMenos[ev.jogador]),
        aj.deckExtra[ev.jogador], aj.deckIniciadas[ev.jogador])
    : contadorPilhaOrigemAnimacao(jogador.premios.length,
        aj.premiosExtra[ev.jogador], aj.premiosIniciadas[ev.jogador]);
  el.classList.toggle('pilha-acabada', n === 0);
  const contador = el.querySelector('.contador');
  if (contador) contador.textContent = String(n);
  const caixa = el.closest('.pilha, .premios');
  if (caixa) {
    caixa.title = ev.tipo === 'comprar'
      ? `${tr('deck')}: ${n}` : tr('premiosRestantes', { n });
  }
}
function consumirEventosAnimCartas() {
  const state = batalha?.state;
  const eventos = state?.eventosAnimacao || [];
  // Treinador com moeda (v0.16.1): no checkpoint da moeda pode não
  // haver evento de carta nenhum antes do giro, mas o Treinador já
  // saiu da mão e tem que estar na zona durante o giro.
  const treinadorNovoNaEtapa = Boolean(batalha?.apresentacaoMoedas) &&
    state?.log.slice(batalha.animSnapshot?.logLen || 0)
      .some((x) => x.chave === 'logTreinador');
  if (!eventos.length && !treinadorNovoNaEtapa) return;
  batalha.state.eventosAnimacao = [];
  if (reduzMovimento()) {
    // Sem animação o estado já vale, mas carta revelada continua
    // precisando ser vista: só os eventos de revelar entram na fila
    // (pop-up sem viagem, ver rodarFilaAnimCartas).
    const revelados = eventos.filter((ev) => ev.revelar ||
      ev.tipo === 'revelarMao' || ev.tipo === 'revelarCartas');
    if (!revelados.length) return;
    batalha.filaAnimCartas = [...(batalha.filaAnimCartas || []),
      ...revelados];
    if (!batalha.animCartasRodando && !batalha.animCartasAgendado) {
      batalha.animCartasAgendado = true;
      const geracao = batalha.geracao;
      requestAnimationFrame(() => {
        if (batalha) batalha.animCartasAgendado = false;
        if (batalha && batalha.geracao === geracao &&
            telaAtual === 'batalha') rodarFilaAnimCartas();
      });
    }
    return;
  }
  // Zona de Treinador em uso (v0.11.2): Apoiador/Item jogado entra
  // na zona fixa do lado de quem jogou, o efeito acontece com ele
  // lá, e só no fim ele viaja para o descarte (o evento de descarte
  // do Treinador é o último da leva). Entra um evento sintético de
  // entrada na frente da fila; o evento final é marcado para sair
  // da zona. Com escolha no meio, ele já estava na zona (pendente).
  const logsNovos = state.log.slice(batalha.animSnapshot?.logLen || 0);
  // Saída da zona numa leva posterior (efeito depois da moeda,
  // v0.16.1): o logTreinador já entrou numa etapa anterior; quem
  // marca o evento final é o treinadorEmUso guardado.
  if (batalha.treinadorEmUso) {
    const { id: carta, jogador } = batalha.treinadorEmUso;
    const final = [...eventos].reverse().find((ev) =>
      !ev._deZonaTreinador && ev.jogador === jogador &&
      ev.ids?.length === 1 && ev.ids[0] === carta &&
      ['descarte', 'mao', 'voltarDeck'].includes(ev.tipo) &&
      (ev.origem === null || ev.origem === 'mao'));
    if (final) final._deZonaTreinador = true;
  }
  for (const e of logsNovos.filter((x) => x.chave === 'logTreinador')) {
    const jogador = e.params.jogador;
    const carta = e.params.carta;
    const final = [...eventos].reverse().find((ev) =>
      !ev._deZonaTreinador && ev.jogador === jogador &&
      ev.ids?.length === 1 && ev.ids[0] === carta &&
      ['descarte', 'mao', 'voltarDeck'].includes(ev.tipo) &&
      (ev.origem === null || ev.origem === 'mao'));
    // Sem evento final nesta leva + apresentação em etapas: o
    // descarte do Treinador vem depois da moeda; ele entra na
    // zona agora e sai na leva final (marcado acima).
    if (!final && !batalha.apresentacaoMoedas) continue;
    if (final) final._deZonaTreinador = true;
    batalha.treinadorEmUso = { id: carta, jogador };
    if (batalha.treinadorPendente?.id === carta &&
        batalha.treinadorPendente?.jogador === jogador) {
      batalha.treinadorPendente = null; // já estava na zona
    } else {
      eventos.unshift({ tipo: 'treinadorZona', jogador, ids: [carta],
        origem: null });
    }
  }
  // Posição inicial real de cada carta, capturada agora — a tela
  // ainda é a de antes da ação (Apoiador na mão, Pokémon em campo).
  // Sem isso a viagem partia do contêiner da mão/campo inteiro e a
  // carta ficava gigante no meio da animação (bug da v0.8.1).
  capturarOrigensAnim(eventos);
  batalha.filaAnimCartas = [...(batalha.filaAnimCartas || []), ...eventos];
  const grupos = agruparEventosAnim(batalha.filaAnimCartas);
  const total = grupos.reduce((soma, grupo) =>
    soma + duracaoGrupoAnim(grupo) + RESPIRO_ANIM_CARTA, 0);
  batalha.animCartasAte = Math.max(batalha.animCartasAte || 0, Date.now() + total);
  // v0.10: NÃO iniciar a viagem aqui. consumirEventosAnimCartas() é
  // chamado no começo de telaBatalha(), antes do redesenho: a carta
  // entrando (opacidade 0 no lugar final) ainda não existe no DOM e
  // a viagem pousava no destino padrão da borda da mão, perto do
  // deck, e a carta "aparecia" depois. Agenda para o próximo quadro,
  // com a tela nova já desenhada.
  if (!batalha.animCartasRodando && !batalha.animCartasAgendado) {
    batalha.animCartasAgendado = true;
    const geracao = batalha.geracao;
    requestAnimationFrame(() => {
      if (batalha) batalha.animCartasAgendado = false;
      if (batalha && batalha.geracao === geracao &&
          telaAtual === 'batalha') {
        rodarFilaAnimCartas();
      }
    });
  }
}
function ancoraAnim(nome) {
  const el = app.querySelector(`[data-ancora="${nome}"]`) ||
    app.querySelector(nome === 'mao-jogador' ? '.mao-jogador'
      : nome === 'mao-oponente' ? '.mao-oponente'
      : nome === 'campo-jogador' ? '.banco-jogador'
      : nome === 'campo-oponente' ? '.banco-oponente' : '.campo');
  return el?.getBoundingClientRect() || null;
}
// Retângulo de UMA carta na âncora: pilhas (deck/descarte/Prêmios) já
// são do tamanho da carta; mão/campo são contêineres largos, então
// usa uma carta de amostra de dentro deles — nunca o contêiner
// inteiro (era o bug da carta gigante no meio da animação).
function rectCartaAncora(nome) {
  const direto = app.querySelector(`[data-ancora="${nome}"]`);
  if (direto) return direto.getBoundingClientRect();
  const seletor = nome === 'mao-jogador' ? '.mao-jogador .carta-mao'
    : nome === 'mao-oponente'
      ? '.mao-oponente .mao-visivel-carta, .mao-oponente .mao-oponente-carta'
      : nome === 'campo-jogador' ? '.banco-jogador .poke:not(.slot-vazio)'
      : nome === 'campo-oponente' ? '.banco-oponente .poke:not(.slot-vazio)'
      : null;
  const amostra = seletor ? app.querySelector(seletor) : null;
  if (amostra) return amostra.getBoundingClientRect();
  const caixa = ancoraAnim(nome);
  if (!caixa) return null;
  // Sem carta de amostra: sintetiza uma carta centrada na âncora.
  const h = Math.min(129, Math.max(62, caixa.height));
  const w = h * 63 / 88;
  return { left: caixa.left + caixa.width / 2 - w / 2,
    top: caixa.top + caixa.height / 2 - h / 2, width: w, height: h,
    right: caixa.left + caixa.width / 2 + w / 2,
    bottom: caixa.top + caixa.height / 2 + h / 2 };
}
function rotasEventoAnim(ev) {
  const lado = ev.jogador === 0 ? 'jogador' : 'oponente';
  const mao = `mao-${lado}`;
  switch (ev.tipo) {
    case 'treinadorZona': return { de: mao, para: `treinador-${lado}`, flip: false };
    case 'comprar': return { de: `deck-${lado}`, para: mao, flip: true };
    case 'premio': return { de: `premios-${lado}`, para: mao, flip: true };
    case 'mao': return { de: ev.origem === 'descarte' ? `descarte-${lado}`
      : ev.origem === 'campo' ? `campo-${lado}`
      : ev.origem === 'mao' ? mao : `deck-${lado}`,
      para: mao, flip: !['descarte', 'campo', 'mao'].includes(ev.origem) };
    case 'descarte': return { de: ev.origem === 'deck' ? `deck-${lado}`
      : ev.origem === 'campo' ? `campo-${lado}`
      : ev.origem === 'estadio' ? 'estadio' : mao,
      para: `descarte-${lado}`, flip: false };
    case 'voltarDeck': return { de: ev.origem === 'descarte' ? `descarte-${lado}`
      : ev.origem === 'campo' ? `campo-${lado}` : mao,
      para: `deck-${lado}`, flip: true, paraVerso: true };
    default: return null;
  }
}
// Captura, na tela ainda anterior à ação, o retângulo real de cada
// carta que vai viajar (mão do jogador, mão visível do oponente ou
// Pokémon em campo). Energias/Ferramenta do nocaute não têm elemento
// próprio: viajam a partir da posição do Pokémon derrotado.
function capturarOrigensAnim(eventos) {
  const usados = new Set();
  const rectDe = (el) => {
    if (!el || usados.has(el)) return null;
    usados.add(el);
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };
  for (const ev of eventos) {
    const rota = rotasEventoAnim(ev);
    if (!rota || !ev.ids?.length) continue;
    // Derrotado/removido de campo: o evento traz a uid do Pokémon —
    // todas as cartas dele (pilha, Energias, Ferramenta) partem do
    // lugar exato onde ele estava, Ativo ou Banco (v0.8.3; antes o
    // evento não marcava origem de campo e a viagem saía da mão).
    if (ev.uid) {
      const el = app.querySelector(`.poke[data-uid="${CSS.escape(ev.uid)}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        const rect = { left: r.left, top: r.top, width: r.width, height: r.height };
        ev._origens = ev.ids.map(() => rect);
        continue;
      }
    }
    let soltadaUsada = false;
    ev._origens = ev.ids.map((id) => {
      if (rota.de === 'mao-jogador' && !soltadaUsada &&
          batalha.origemArrasto?.tipo === 'mao' &&
          batalha.origemArrasto.id === id) {
        soltadaUsada = true;
        return batalha.origemArrasto.rect;
      }
      if (rota.de === 'mao-jogador') {
        return rectDe(app.querySelector(
          `.carta-mao[data-carta-id="${CSS.escape(id)}"]:not(.arrastando-origem)`))
          || rectDe([...app.querySelectorAll(
            `.carta-mao[data-carta-id="${CSS.escape(id)}"]`)]
            .find((el) => !usados.has(el)));
      }
      if (rota.de === 'mao-oponente') {
        const visivel = rectDe([...app.querySelectorAll(
          `.mao-visivel-carta[data-mao-visivel="${CSS.escape(id)}"]`)]
          .find((el) => !usados.has(el)));
        if (visivel) return visivel;
        // Mão oculta da IA: a carta sai de um verso qualquer, não
        // sempre do primeiro — posição na mão não é rastreável
        // (grupo 5).
        const versos = [...app.querySelectorAll('.mao-oponente-carta')]
          .filter((el) => !usados.has(el));
        return versos.length
          ? rectDe(versos[Math.floor(Math.random() * versos.length)])
          : null;
      }
      if (rota.de.startsWith('campo')) {
        return rectDe([...app.querySelectorAll(
          `.poke[data-carta-id="${CSS.escape(id)}"]`)]
          .find((el) => !usados.has(el)));
      }
      return null; // pilha: a âncora já é a posição/tamanho certos
    });
    const primeira = ev._origens.find(Boolean);
    if (primeira) {
      ev._origens = ev._origens.map((r) => r || primeira);
    }
  }
}
// Espera respeitando Pausar (IA vs IA) e com teto de segurança.
async function esperarAnim(ms, geracao) {
  let restante = ms;
  while (restante > 0 && batalha && batalha.geracao === geracao) {
    if (batalha.pausado) { await dormir(120); continue; }
    const passo = Math.min(restante, 120);
    await dormir(passo);
    restante -= passo;
  }
}
function animarViagemCarta(ev, geracao, reivindicados = new Set(), duracaoGrupo = 0) {
  return new Promise((resolve) => {
    const rota = rotasEventoAnim(ev);
    const para = rota && ancoraAnim(rota.para);
    const paraCarta = rota && rectCartaAncora(rota.para);
    if (!rota || !para || !paraCarta || !ev.ids?.length) { resolve(); return; }
    const duracao = duracaoBaseEventoAnim(ev);
    // Treinador em uso é carta aberta dos dois lados (entra e sai da
  // zona de frente, mesmo sendo da IA). Destino público (descarte:
  // mill, custo da mão, nocaute) e origem pública (descarte/campo/
  // Estádio, Prêmio virado) também viajam de frente (grupo 5) —
  // só zona oculta (mão/deck/Prêmio virado p/ baixo da IA) fica
  // de verso.
  const revela = ev.jogador === 0 || batalha.espectador || ev.revelar ||
    ev.tipo === 'treinadorZona' || ev._deZonaTreinador ||
    ev.tipo === 'descarte' || ev.frentePublica ||
    ['descarte', 'campo', 'estadio'].includes(ev.origem);
    const destinoMao = rota.para.startsWith('mao');
    const fimPadrao = { x: destinoMao
        ? para.left + para.width - paraCarta.width / 2
        : paraCarta.left + paraCarta.width / 2,
      y: paraCarta.top + paraCarta.height / 2,
      w: paraCarta.width, h: paraCarta.height };
    // v0.9: carta entrando na mão já está no lugar final com
    // opacidade 0 — a viajante pousa exatamente nesse retângulo
    // (antes pousava na borda da mão, perto do deck, e a carta
    // "aparecia" na mão depois). Reivindica os elementos entrando
    // deste evento sem repetir os de eventos paralelos do grupo.
    const seletorEntrando = ev.jogador === 0
      ? '.mao-jogador .carta-mao.entrando-mao'
      : '.mao-oponente .entrando-mao';
    const destinosMao = destinoMao ? ev.ids.map((id) => {
      const todos = [...app.querySelectorAll(seletorEntrando)];
      const candidatos = todos.filter((el) => !reivindicados.has(el));
      const el = candidatos.find((c) =>
        (c.dataset.cartaId || c.dataset.maoVisivel) === id) || candidatos[0];
      if (!el) return null;
      reivindicados.add(el);
      const r = el.getBoundingClientRect();
      // Guarda a posição (ocorrência) entre as cartas entrando: a
      // tela é redesenhada durante a fila (IA, pousos, hover da mão)
      // e o elemento é trocado; o destino é recalculado a cada
      // quadro a partir da carta que ocupa o mesmo lugar final.
      return { x: r.left + r.width / 2, y: r.top + r.height / 2,
        w: r.width, h: r.height, id, ocorrencia: todos.indexOf(el) };
    }) : [];
    const atualizarDestinosMao = () => {
      if (!destinoMao) return;
      const todos = [...app.querySelectorAll(seletorEntrando)];
      for (const d of destinosMao) {
        if (!d) continue;
        const el = todos[d.ocorrencia] &&
          ((todos[d.ocorrencia].dataset.cartaId ||
            todos[d.ocorrencia].dataset.maoVisivel) === d.id ||
           !todos[d.ocorrencia].dataset.cartaId &&
           !todos[d.ocorrencia].dataset.maoVisivel)
          ? todos[d.ocorrencia]
          : todos.find((c) =>
              (c.dataset.cartaId || c.dataset.maoVisivel) === d.id);
        if (!el) continue; // já pousou/redesenhou: mantém o último
        const r = el.getBoundingClientRect();
        if (r.width > 0) {
          d.x = r.left + r.width / 2; d.y = r.top + r.height / 2;
          d.w = r.width; d.h = r.height;
        }
      }
    };
    // Cada carta parte da sua posição inicial real (capturada antes
    // do redesenho) ou, sem captura, de uma carta na âncora de origem.
    const origemAncora = ev._deZonaTreinador
      ? rectCartaAncora(`treinador-${ev.jogador === 0 ? 'jogador' : 'oponente'}`)
      : rectCartaAncora(rota.de);
    const cartas = ev.ids.map((id, k) => {
      const r = (ev._deZonaTreinador ? null : ev._origens?.[k]) || origemAncora;
      if (!r) return null;
      const img = revela ? imagemCarta(cartaLocalizada(id)?.card, 'low') : '';
      const el = document.createElement('div');
      el.className = 'carta-viajante';
      el.innerHTML = `<img class="viajante-verso" src="../img/verso-carta.jpg" alt="">
        ${img ? `<img class="viajante-frente" src="${esc(img)}" alt="">` : ''}`;
      // Tamanho/posição iniciais já no primeiro quadro (sem flash
      // da imagem em tamanho natural).
      el.style.width = `${r.width}px`;
      el.style.height = `${r.height}px`;
      el.style.left = `${r.left}px`;
      el.style.top = `${r.top}px`;
      document.body.appendChild(el);
      const inicio = { x: r.left + r.width / 2, y: r.top + r.height / 2,
        w: r.width, h: r.height };
      const fim = destinosMao[k] || fimPadrao;
      return { el, inicio, fim, iniciada: false,
        atraso: (ev._atrasoGrupo || 0) + k * DELAY_ENTRE_CARTAS_ANIM };
    }).filter(Boolean);
    if (!cartas.length) { resolve(); return; }
    const total = Math.max(duracaoGrupo,
      (ev._atrasoGrupo || 0) + duracao +
      (cartas.length - 1) * DELAY_ENTRE_CARTAS_ANIM);
    let decorrido = 0;
    let ultimo = performance.now();
    let encerrado = false;
    esperarAnim(total + 4000, geracao).then(() => encerrar());
    function encerrar() {
      if (encerrado) return;
      encerrado = true;
      cartas.forEach(({ el }) => el.remove());
      resolve();
    }
    const quadro = (agora) => {
      if (encerrado) return;
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') {
        encerrar(); return;
      }
      const delta = agora - ultimo;
      ultimo = agora;
      if (!batalha.pausado) decorrido += delta; // Pausar congela a fila
      atualizarDestinosMao();
      for (const carta of cartas) {
        const { el, inicio, fim, atraso } = carta;
        // Começou a viajar (passou o atraso da cascata): se era a
        // última da pilha, ela some agora, sem duplicar.
        if (!carta.iniciada && decorrido >= atraso) {
          carta.iniciada = true;
          ev._iniciadas = (ev._iniciadas || 0) + 1;
          atualizarPilhaOrigemAnimacao(ev);
        }
        const controle = { x: (inicio.x + fim.x) / 2,
          y: Math.min(inicio.y, fim.y) -
            Math.max(50, Math.abs(fim.y - inicio.y) * 0.35) };
        // 0,1s de delay entre o início de cada carta do mesmo
        // movimento: todas viajam juntas, em cascata curta.
        const tBruto = Math.min(1, Math.max(0, (decorrido - atraso) / duracao));
        const t = tBruto < 0.5 ? 4 * tBruto ** 3 : 1 - ((-2 * tBruto + 2) ** 3) / 2;
        const x = (1 - t) ** 2 * inicio.x + 2 * (1 - t) * t * controle.x + t ** 2 * fim.x;
        const y = (1 - t) ** 2 * inicio.y + 2 * (1 - t) * t * controle.y + t ** 2 * fim.y;
        const w = inicio.w + (fim.w - inicio.w) * t;
        const h = inicio.h + (fim.h - inicio.h) * t;
        // Flip entre 35% e 65%: scaleX = cos(progresso × π), troca de
        // face com a carta de perfil. Sem revelar (IA), fica no verso.
        let scaleX = 1;
        let frente = !rota.flip && revela;
        if (rota.flip && revela && tBruto > 0.35 && tBruto < 0.65) {
          const prog = (tBruto - 0.35) / 0.30;
          scaleX = Math.cos(prog * Math.PI);
          frente = rota.paraVerso ? prog < 0.5 : prog >= 0.5;
        } else if (rota.flip && revela && tBruto >= 0.65) {
          frente = !rota.paraVerso;
        }
        const rotacao = 0; // pousa alinhada no lugar final da mão
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.left = `${x - w / 2}px`;
        el.style.top = `${y - h / 2}px`;
        el.style.transform = `rotate(${rotacao}deg) scaleX(${Math.abs(scaleX).toFixed(3)})`;
        const imgFrente = el.querySelector('.viajante-frente');
        const imgVerso = el.querySelector('.viajante-verso');
        if (imgFrente) imgFrente.style.display = frente ? 'block' : 'none';
        if (imgVerso) imgVerso.style.display = frente && imgFrente ? 'none' : 'block';
      }
      if (decorrido >= total) { encerrar(); return; }
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  });
}
function animarEmbaralhar(ev, geracao) {
  return new Promise((resolve) => {
    const lado = ev.jogador === 0 ? 'jogador' : 'oponente';
    const rect = ancoraAnim(`deck-${lado}`);
    if (!rect) { resolve(); return; }
    const duracao = DURACAO_ANIM_CARTA.embaralhar;
    const montes = [-1, 0, 1].map((k) => {
      const el = document.createElement('img');
      el.className = 'carta-viajante monte-embaralhar';
      el.src = '../img/verso-carta.jpg';
      el.alt = '';
      el.style.left = `${rect.left}px`;
      el.style.top = `${rect.top}px`;
      el.style.width = `${rect.width}px`;
      el.style.height = `${rect.height}px`;
      document.body.appendChild(el);
      return { el, k };
    });
    let decorrido = 0;
    let ultimo = performance.now();
    let encerrado = false;
    esperarAnim(duracao + 4000, geracao).then(() => encerrar());
    function encerrar() {
      if (encerrado) return;
      encerrado = true;
      montes.forEach(({ el }) => el.remove());
      resolve();
    }
    const quadro = (agora) => {
      if (encerrado) return;
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') {
        encerrar(); return;
      }
      const delta = agora - ultimo;
      ultimo = agora;
      if (!batalha.pausado) decorrido += delta;
      const t = Math.min(1, decorrido / duracao);
      // Abre em 3 montes, riffle alternado (~3 oscilações) e junta.
      const abre = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      for (const { el, k } of montes) {
        const riffle = k === 0 ? 0
          : Math.sin(t * Math.PI * 6 + (k > 0 ? 0 : Math.PI)) * 7 * abre;
        el.style.transform = `translate(${k * rect.width * 0.82 * abre}px, ${riffle}px) rotate(${k * 5 * abre}deg)`;
        el.style.zIndex = String(96 + (k === 0 ? 1 : 0));
      }
      if (t >= 1) { encerrar(); return; }
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  });
}
async function rodarFilaAnimCartas() {
  if (!batalha || batalha.animCartasRodando) return;
  batalha.animCartasRodando = true;
  const geracao = batalha.geracao;
  try {
    while (batalha && batalha.geracao === geracao && telaAtual === 'batalha' &&
           batalha.filaAnimCartas.length) {
      while (batalha?.pausado && batalha.geracao === geracao &&
             telaAtual === 'batalha') {
        await dormir(150);
      }
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') break;
      // Grupo do mesmo movimento: anima tudo ao mesmo tempo (os dois
      // jogadores inclusive); o próximo grupo só começa depois.
      const grupo = [batalha.filaAnimCartas.shift()];
      while (batalha.filaAnimCartas.length &&
             mesmoGrupoAnim(grupo[0], batalha.filaAnimCartas[0])) {
        grupo.push(batalha.filaAnimCartas.shift());
      }
      batalha.animCartasAtuais = grupo;
      // Cartas que o efeito manda revelar: pop-up estilo pilha de
      // descarte ANTES de viajarem p/ a mão da IA, p/ o jogador ver
      // o que ela pegou (e conferir se pegou certo). IA vs IA
      // (espectador, mão dos dois visível) ignora. revelarMao é o
      // inverso: jogador mandou a IA revelar a mão dela.
      if (!batalha.espectador) {
        const pegas = grupo.filter((ev) => ev.revelar &&
          batalha.state.jogadores[ev.jogador]?.ia &&
          !batalha.state.jogadores[1 - ev.jogador]?.ia);
        if (pegas.length) {
          const ids = pegas.flatMap((ev) =>
            [...(ev.ids || []), ...(ev.revelarTambem || [])]);
          const nome = batalha.state.jogadores[pegas[0].jogador].nome;
          await mostrarCartasReveladas(ids,
            tr('revelarPegouTitulo', { nome }), geracao);
          if (!batalha || batalha.geracao !== geracao ||
              telaAtual !== 'batalha') break;
        }
        for (const ev of grupo.filter((e) => e.tipo === 'revelarMao' &&
            !batalha.state.jogadores[e.jogador]?.ia)) {
          const nome = batalha.state.jogadores[1 - ev.jogador].nome;
          await mostrarCartasReveladas(ev.ids || [],
            tr('revelarMaoTitulo', { nome }), geracao);
          if (!batalha || batalha.geracao !== geracao ||
              telaAtual !== 'batalha') break;
        }
        // Revelação genérica (revelarCartas): mesmo pop-up, antes
        // do próximo movimento da fila — a IA espera fechar.
        // Quem deve ver: olhar privado (publico=false) só quem
        // olhou; mão do próprio jogador ele já conhece (revelada
        // p/ a IA, aleatória ou filtrada não precisa pop-up);
        // quem já viu no modal da escolha não vê de novo.
        for (const ev of grupo.filter((e) => e.tipo === 'revelarCartas')) {
          if (!revelacaoDeveMostrar(ev)) continue;
          const dono = batalha.state.jogadores[ev.jogador];
          await mostrarCartasReveladas(ev.ids || [],
            tr(ev.tituloChave || 'revelarCartasTitulo',
              { nome: dono.nome }), geracao);
          if (!batalha || batalha.geracao !== geracao ||
              telaAtual !== 'batalha') break;
        }
        if (!batalha || batalha.geracao !== geracao ||
            telaAtual !== 'batalha') break;
      }
      // Treinador saindo da zona: some da zona e a cópia viajante
      // parte dela para o descarte (animação aprovada).
      if (grupo.some((ev) => ev._deZonaTreinador)) {
        batalha.treinadorEmUso = null;
        app.querySelectorAll('.zona-treinador-carta')
          .forEach((el) => { el.style.opacity = '0'; });
      }
      try {
        // Timeout de segurança: animação que falhar nunca trava a partida.
        const reivindicados = new Set();
        const durGrupo = duracaoGrupoAnim(grupo);
        await Promise.race([
          Promise.all(grupo.map((ev) => (reduzMovimento() ||
              ev.tipo === 'revelarMao' || ev.tipo === 'revelarCartas'
            ? Promise.resolve()
            : ev.tipo === 'embaralhar'
              ? animarEmbaralhar(ev, geracao)
              : animarViagemCarta(ev, geracao, reivindicados, durGrupo)))),
          esperarAnim(durGrupo + 5000, geracao),
        ]);
      } catch (e) {
        console.error('Falha numa animação de carta (seguindo o jogo)', e);
      }
      batalha.animCartasAtuais = [];
      if (!batalha || batalha.geracao !== geracao || telaAtual !== 'batalha') break;
      telaBatalha(); // pousou: contador/mão atualizam agora
      if (batalha.filaAnimCartas.length) {
        await esperarAnim(RESPIRO_ANIM_CARTA, geracao);
      }
    }
  } finally {
    if (batalha && batalha.geracao === geracao) {
      batalha.animCartasRodando = false;
      batalha.animCartasAtuais = [];
      if (!batalha.filaAnimCartas.length) batalha.animCartasAte = 0;
      if (telaAtual === 'batalha') telaBatalha();
      // Eventos consumidos na janela entre o fim do laço e este
      // finally não podem ficar órfãos na fila.
      if (batalha.filaAnimCartas.length && telaAtual === 'batalha') {
        requestAnimationFrame(() => rodarFilaAnimCartas());
      }
    }
  }
}

// Mão suave (v0.8.2): a tela é redesenhada do zero a cada ação, então
// o transition do CSS sozinho não animaria cartas entrando/saindo nem
// a mudança de tamanho conforme a quantidade. Capturamos os
// retângulos antes do redesenho e invertemos o deslocamento/escala
// nas cartas novas, deixando o transition do CSS levar de volta ao
// lugar (FLIP). Carta nova entra subindo e aparecendo.
function capturarRectsMao() {
  const rects = new Map();
  const registrar = (seletor, chaveDe) => {
    const vistos = new Map();
    app.querySelectorAll(seletor).forEach((el) => {
      const base = chaveDe(el);
      const occ = vistos.get(base) || 0;
      vistos.set(base, occ + 1);
      rects.set(`${base}#${occ}`, el.getBoundingClientRect());
    });
  };
  registrar('.carta-mao', (el) => `eu:${el.dataset.cartaId}`);
  registrar('.mao-visivel-carta', (el) => `opp:${el.dataset.maoVisivel}`);
  registrar('.mao-oponente-carta', () => 'opp:verso');
  return rects;
}
function animarMaoSuave(rectsAntes) {
  if (!rectsAntes?.size || reduzMovimento()) return;
  const aplicar = (seletor, chaveDe) => {
    const vistos = new Map();
    app.querySelectorAll(seletor).forEach((el) => {
      const base = chaveDe(el);
      const occ = vistos.get(base) || 0;
      vistos.set(base, occ + 1);
      // Carta entrando já está no lugar final (opacidade 0): sem FLIP,
      // ela só aparece quando a viajante pousa.
      if (el.classList.contains('entrando-mao')) return;
      const soltada = batalha?.origemArrasto;
      const antes = (soltada?.tipo === 'mao' && soltada.cancelado &&
          Number(el.dataset.mao) === soltada.idx)
        ? soltada.rect : rectsAntes.get(`${base}#${occ}`);
      const agora = el.getBoundingClientRect();
      el.style.transition = 'none';
      if (antes) {
        const dx = antes.left - agora.left;
        const dy = antes.top - agora.top;
        const escala = agora.height ? antes.height / agora.height : 1;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 &&
            Math.abs(escala - 1) < 0.01) {
          el.style.transition = '';
          return;
        }
        el.style.transform =
          `translate(${dx}px, ${dy}px) scale(${escala.toFixed(3)})`;
      } else {
        // Carta que acabou de entrar na mão.
        el.style.opacity = '0';
        el.style.transform = 'translateY(24px) scale(.85)';
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transition = 'transform .35s ease, opacity .35s ease';
        el.style.transform = '';
        el.style.opacity = '';
        setTimeout(() => { el.style.transition = ''; }, 400);
      }));
    });
  };
  aplicar('.carta-mao', (el) => `eu:${el.dataset.cartaId}`);
  aplicar('.mao-visivel-carta', (el) => `opp:${el.dataset.maoVisivel}`);
  aplicar('.mao-oponente-carta', () => 'opp:verso');
}

// Apresentação das moedas em etapas (v0.16.1): o motor entrega o
// estado final da ação de uma vez, mas guarda um checkpoint no
// instante de cada moeda (antes do efeito dela). Se há checkpoint
// novo, a tela NÃO desenha o estado final: desenha o checkpoint,
// a moeda gira e revela, e só então desenha o checkpoint seguinte
// (efeito da anterior + próxima moeda) ou o estado final (efeito
// da última: dano, condição, compra, KO, Prêmio, escolha, fim).
// Vale p/ jogador e IA, ataque/habilidade/Treinador/Estádio,
// confuso, queimado/adormecido no checkup, recuo e moedas em
// sequência. Moeda já mostrada antes da escolha não gira de novo
// (separarMoedasApresentacao consome a supressão na ordem).
// Retorna true se assumiu o desenho (telaBatalha não desenha o
// estado final agora).
function apresentarMoedasEmEtapas() {
  if (!batalha || batalha.apresentacaoMoedas) return false;
  const checkpoints = batalha.state._apresentacaoMoedas || [];
  if (!checkpoints.length) return false;
  // Primeira tela da partida: sem desenho anterior p/ comparar;
  // a moeda inicial é quem gira (preparação/IA vs IA).
  if (!batalha.animSnapshot) {
    batalha.state._apresentacaoMoedas = [];
    batalha.moedasSuprimirLog = [];
    return false;
  }
  const { apresentar, suprimidasConsumidas, suprimidasRestantes,
    eventosOffset } =
    separarMoedasApresentacao(checkpoints, batalha.moedasSuprimirLog);
  batalha.state._apresentacaoMoedas = [];
  if (!apresentar.length) {
    // Todas já giraram antes da escolha: devolve a supressão p/
    // animarMudancasBatalha consumir as linhas do registro no
    // desenho final, sem girar de novo depois do efeito (antes:
    // Moeda Energética ligava e as 2 moedas giravam outra vez).
    batalha.moedasSuprimirLog =
      [...suprimidasConsumidas, ...suprimidasRestantes];
    return false;
  }
  batalha.moedasSuprimirLog = suprimidasRestantes;
  const batalhaDaApresentacao = batalha;
  batalha.apresentacaoMoedas = {
    real: batalha.state, etapas: apresentar, indice: 0,
    eventosOffset,
  };
  batalha.moedaLogOculta = true;
  // Tempo total reservado: quem espera a animação (promoção, fim,
  // turno da IA, IA vs IA) espera todas as etapas + o efeito final.
  batalha.animacaoAte = Math.max(batalha.animacaoAte || 0,
    Date.now() + apresentar.length * 1950 + 1150);
  desenharEtapaMoeda(batalhaDaApresentacao);
  return true;
}
function desenharEtapaMoeda(batalhaDaApresentacao) {
  const apresentacao = batalhaDaApresentacao.apresentacaoMoedas;
  if (!apresentacao) return;
  const etapa = apresentacao.etapas[apresentacao.indice];
  const eventos = (etapa.estado.eventosAnimacao || [])
    .slice(apresentacao.eventosOffset);
  apresentacao.eventosOffset =
    etapa.estado.eventosAnimacao?.length || 0;
  // Estado de apresentação: catálogos do estado real + o
  // checkpoint (jogadores/log/eventos daquele instante). Cliques
  // de ação ficam bloqueados por aguardandoAnimacao; ler carta
  // continua liberado e lê o checkpoint, sem revelar o efeito.
  batalhaDaApresentacao.state = {
    ...apresentacao.real, ...etapa.estado, eventosAnimacao: eventos,
    _apresentacaoMoedas: [],
  };
  if (batalha === batalhaDaApresentacao && telaAtual === 'batalha') {
    telaBatalha();
  }
  mostrarMoeda(etapa.cara, `${tr(etapa.cara ? 'cara' : 'coroa')}!`, {
    antesEscolha: true,
    aoTerminar: () => {
      if (batalha !== batalhaDaApresentacao) return;
      apresentacao.indice++;
      if (apresentacao.indice < apresentacao.etapas.length) {
        desenharEtapaMoeda(batalhaDaApresentacao);
        return;
      }
      // Última moeda revelou: agora sim o estado final, com o
      // efeito dela animando (dano/condição/KO/cartas) neste desenho.
      const real = apresentacao.real;
      real.eventosAnimacao = (real.eventosAnimacao || [])
        .slice(apresentacao.eventosOffset);
      batalhaDaApresentacao.apresentacaoMoedas = null;
      batalhaDaApresentacao.state = real;
      batalhaDaApresentacao.moedaLogOculta = false;
      if (telaAtual === 'batalha') telaBatalha();
    },
  });
}

function telaBatalha() {
  if (!batalha) return irPara('carreira');
  if (apresentarMoedasEmEtapas()) return;
  // Morte súbita (C14): a partida nova tem moeda nova — gira e
  // revela como a inicial, sem o banner entregar quem começa
  // antes do giro. Na primeira tela (retomada) quem gira é o
  // caminho da moeda inicial, sem duplicar.
  if (!batalha.apresentacaoMoedas &&
      (batalha.state.morteSubita || 0) !==
        (batalha._morteSubitaVista || 0)) {
    batalha._morteSubitaVista = batalha.state.morteSubita || 0;
    if (batalha.animSnapshot) {
      batalha.moedaInicialRevelada = false;
      mostrarMoeda(batalha.state.moedaInicial === 'cara',
        tr(batalha.state.primeiroJogador === 0
          ? 'moedaVoceComeca' : 'moedaComputadorComeca'));
    }
  }
  consumirEventosAnimCartas();
  prepararAnimacao();
  const { state } = batalha;
  // Moeda nova no registro: esconde a linha já neste redesenho, antes
  // de a animação começar (senão o resultado pisca no log). Moeda já
  // mostrada antes da escolha não esconde: o resultado já foi
  // revelado e a linha entra direto (v0.11.2).
  if (batalha.animSnapshot &&
      moedasNovasSemSupressao(state.log.slice(batalha.animSnapshot.logLen)).length) {
    batalha.moedaLogOculta = true;
  }
  const eu = state.jogadores[0];
  const opp = state.jogadores[1];
  const obrigatoria = escolhaObrigatoria();
  const meuTurno = state.fase === 'jogando' && state.jogadorAtual === 0 &&
    !obrigatoria && !batalha.iaJogando && !batalha.modoAlvo &&
    !aguardandoAnimacao();
  const alvos = batalha.selecaoMao !== null && batalha.selecaoMao !== undefined
    ? alvosValidos(batalha.selecaoMao) : { uids: new Set(), zonas: new Set() };
  const poke = (inst, { virada = false, ativo = false } = {}) => pokemonHtml(state, inst, {
    virada, ativo,
    // Com moeda girando antes da escolha, nada de destacar os alvos:
    // o destaque entregaria o resultado antes do fim do giro.
    destacado: Boolean(inst && !batalha.moedasAntesPendentes &&
      !batalha.revelarAntesPendentes &&
      ((obrigatoria && obrigatoria.uids.includes(inst.uid)) ||
      (batalha.modoAlvo && batalha.modoAlvo.uids.includes(inst.uid)))),
    alvoValido: Boolean(inst && alvos.uids.has(inst.uid)),
  });
  // Destaque amarelo do lado de quem é a vez (na preparação, o do
  // jogador, que está escolhendo; com escolha obrigatória, também o dele).
  // Moeda inicial ainda girando (IA vs IA já entra jogando): nada
  // de destaque de vez nem pill de turno entregando quem começa
  // antes da revelação (v0.16.1).
  const moedaInicialPendente = !batalha.moedaInicialRevelada &&
    state.fase === 'jogando';
  const vezOponente = !moedaInicialPendente &&
    state.fase === 'jogando' && state.jogadorAtual === 1 && !obrigatoria;
  const vezJogador = state.fase === 'preparacao' || Boolean(obrigatoria) ||
    (!moedaInicialPendente &&
      state.fase === 'jogando' && state.jogadorAtual === 0);
  // Antes de começar, Ativo e Banco do oponente ficam virados.
  const oponenteVirado = state.fase === 'preparacao';

  // Banner no topo do campo: cara/coroa na preparação, escolha
  // obrigatória ou resultado no fim. Com banner, o campo encolhe um
  // pouco (classe com-banner) para nada ficar sobreposto.
  let banner = '';
  // Pop-up central de fim de partida (v0.16.3, simulação
  // aprovada): fica DENTRO do campo, então o escurecimento cobre
  // só o campo e o Registro continua aberto/clicável/rolável ao
  // lado. Encerrar/Desistir somem; Revanche/Sair vão dentro do
  // pop-up, sem parágrafo (recompensa continua no Registro).
  let popupFim = '';
  const fimPronto = state.fase === 'fim' && !aguardandoAnimacao();
  // Registro NÃO abre sozinho no fim: o botão de abrir fica
  // fora do campo escurecido e clicável; abrir é escolha dele.
  // Pop-ups sobre a batalha (v0.15.2, prints dele): só título
  // curto, sem parágrafo explicativo (e sem enfiar a explicação
  // no título). Nos pop-ups do TOPO (preparação, fim de partida e
  // faixa de decisão sim/não e equivalentes), o botão de ação
  // ocupa o lugar do Encerrar turno (classe botao-encerrar) e a
  // alternativa, quando há, o lugar do Desistir (botao-desistir)
  // — mesmos lugares e tamanhos; Encerrar/Desistir voltam quando
  // o pop-up sai. Nos CENTRAIS (escolha de cartas e alvo), os
  // botões ficam dentro do próprio pop-up, como antes (v0.15.3):
  // Confirmar/Ver a mesa no rodapé do modal, Voltar à escolha na
  // faixa minimizada e Cancelar no banner do alvo.
  const metaBatalha = batalha.meta || {};
  const desistirDesabilitado = batalha.iaJogando ||
    aguardandoAnimacao() || batalha.moedasAntesPendentes ||
    batalha.revelarAntesPendentes ||
    state.fase === 'fim';
  const botaoDesistir = `<button class="botao botao-desistir" id="desistir" ${desistirDesabilitado ? 'disabled' : ''}>${esc(tr('desistir'))}</button>`;
  // Começar só depois da moeda inicial revelar (v0.16.2): clicar
  // durante o giro liberava o turno (e quem começa) antes do
  // resultado. Posicionar Ativo/Banco durante o giro continua.
  const botaoComecar = `<button class="botao botao-encerrar" id="comecar" ${eu.ativo && batalha.moedaInicialRevelada ? '' : 'disabled'}>${esc(tr('comecarBatalha'))}</button>`;
  let acoesBatalha = null; // [primário, secundário|null]
  if (state.fase === 'preparacao' && !batalha.moedaInicialRevelada) {
    // Moeda inicial ainda girando: título neutro, sem face nem
    // quem começa; dá para posicionar Ativo/Banco durante o giro.
    // v0.16.3 (pedido dele): sem texto mandando colocar o Ativo —
    // o Banco bloqueado e o lugar do Ativo pulsando já mostram.
    banner = `<div class="banner-topo moeda-banner">
      <div class="banner-texto">
        <strong>${esc(state.morteSubita
          ? tr('morteSubitaTitulo') : tr('preparacaoTitulo'))}</strong>
      </div>
    </div>`;
    acoesBatalha = [botaoComecar, botaoDesistir];
  } else if (state.fase === 'preparacao') {
    banner = `<div class="banner-topo moeda-banner">
      <span class="moeda-banner-face" title="${esc(tr(state.moedaInicial))}">${
        moedaFaceHtml(state.moedaInicial === 'cara', batalha.moedaFace)}</span>
      <div class="banner-texto">
        <strong>${esc((state.morteSubita
          ? `${tr('morteSubitaTitulo')} — ` : '') +
          tr(state.primeiroJogador === 0
            ? 'moedaVoceComeca' : 'moedaComputadorComeca'))}</strong>
      </div>
    </div>`;
    acoesBatalha = [botaoComecar, botaoDesistir];
  } else if (fimPronto && batalha.espectador) {
    // IA vs IA: pop-up central só com quem venceu e Sair dentro
    // dele (destino de sempre); sem Revanche e sem Pausar/
    // Encerrar Disputa flutuando.
    const tituloFim = tr('vencedorIA',
      { nome: state.jogadores[state.vencedor]?.nome || '' });
    popupFim = `<div class="fim-overlay">
      <div class="fim-popup fim-vitoria" role="alertdialog"
          aria-label="${esc(tituloFim)}">
        <h2>${esc(tituloFim)}</h2>
        <div class="fim-popup-acoes">
          <button class="botao fim-sair" id="voltar-ia-vs-ia" ${batalha.saindoBatalha ? 'disabled' : ''}>${esc(tr('sairFim'))}</button>
        </div>
      </div>
    </div>`;
    acoesBatalha = [];
  } else if (fimPronto) {
    // Fim de partida: pop-up central só com Vitória, Derrota ou
    // Desistência. Motivo e recompensas vão p/ o Registro
    // (registrarRecompensaNoRegistro). Revanche e Sair dentro do
    // pop-up; Sair mantém o destino da origem (Batalhar, listas
    // competitivas ou construtor no teste) e sem revanche
    // (teste/Livre/sem deck do oponente) fica só o Sair, sem
    // botão morto.
    const desistiuFim = state.motivoVitoria === 'desistencia' &&
      state.vencedor !== 0;
    const tipoFim = state.vencedor === 0 ? 'vitoria'
      : desistiuFim ? 'desistencia' : 'derrota';
    const tituloFim = tr(tipoFim === 'vitoria' ? 'fimVitoria'
      : tipoFim === 'desistencia' ? 'fimDesistencia' : 'fimDerrota');
    const saindo = batalha.saindoBatalha ? 'disabled' : '';
    // Cenário beta: acabar mantém o estado inicial — Retestar
    // volta ao snapshot e Sair volta ao painel, sem recompensa.
    const botaoSair = metaBatalha.cenarioBeta
      ? `<button class="botao fim-sair" data-cenario-sair ${saindo}>Sair do cenário</button>`
      : metaBatalha.tipoBatalha === 'teste'
      ? `<button class="botao fim-sair" id="voltar-construtor" ${saindo}>${esc(tr('sairFim'))}</button>`
      : `<button class="botao fim-sair" id="voltar-carreira" ${saindo}>${esc(tr('sairFim'))}</button>`;
    const botaoRevanche = metaBatalha.cenarioBeta
      ? `<button class="botao fim-revanche" data-cenario-retestar ${saindo}>Retestar cenário</button>`
      : !metaBatalha.semRecompensa &&
        metaBatalha.deckOponente?.length
      ? `<button class="botao fim-revanche" id="revanche" ${saindo}>${esc(tr('revanche'))}</button>`
      : '';
    popupFim = `<div class="fim-overlay">
      <div class="fim-popup fim-${tipoFim}" role="alertdialog"
          aria-label="${esc(tituloFim)}">
        <h2>${esc(tituloFim)}</h2>
        <div class="fim-popup-acoes">${botaoRevanche}${botaoSair}</div>
      </div>
    </div>`;
    acoesBatalha = [];
  } else if (batalha.modoAlvo) {
    // Escolha de alvo: só o título curto, com Cancelar dentro do
    // próprio banner, como antes (v0.15.3); Encerrar/Desistir
    // continuam nos lugares deles.
    banner = `<div class="banner-topo faixa-escolha" id="faixa-escolha" role="alert">
      <div class="banner-texto">
        <strong>${esc(batalha.modoAlvo.titulo)}</strong>
      </div>
      <button class="botao" id="cancelar-alvo">${esc(tr('cancelar'))}</button>
    </div>`;
  } else if (obrigatoria && !batalha.moedasAntesPendentes &&
      !batalha.revelarAntesPendentes &&
      obrigatoria.tipo !== 'escolhaOpcoes' &&
      !TIPOS_ESCOLHA_MODAL.includes(obrigatoria.tipo)) {
    // Faixa da escolha só depois das moedas de antes dela girarem.
    // Título curto da decisão; os alvos destacados são a ação.
    // Sim/não, rejogar moedas e gatilho de habilidade têm dois
    // botões: ação no lugar do Encerrar, alternativa no do Desistir.
    banner = `<div class="banner-topo faixa-escolha" id="faixa-escolha" role="alert">
      <div class="banner-texto">
        <strong>${esc(obrigatoria.texto)}</strong>
      </div>
    </div>`;
    if (obrigatoria.tipo === 'gatilhoHabilidade') {
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-gatilho="usar">${esc(tr('usarHabilidade'))}</button>`,
        `<button class="botao botao-desistir positivo" data-gatilho="pular">${esc(tr('pular'))}</button>`,
      ];
    } else if (obrigatoria.tipo === 'revirarMoedas') {
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-escolha-valor="revirar">${esc(tr('revirarMoedas'))}</button>`,
        `<button class="botao botao-desistir positivo" data-escolha-valor="manter">${esc(tr('manterMoedas'))}</button>`,
      ];
    } else if (obrigatoria.tipo === 'simNao') {
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-escolha-valor="sim">${esc(tr('sim'))}</button>`,
        `<button class="botao botao-desistir positivo" data-escolha-valor="nao">${esc(tr('nao'))}</button>`,
      ];
    } else if (obrigatoria.tipo === 'powerglass') {
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-pendente-valor="usar">${esc(tr('usarHabilidade'))}</button>`,
        `<button class="botao botao-desistir positivo" data-pendente-valor="pular">${esc(tr('pular'))}</button>`,
      ];
    } else if (obrigatoria.tipo === 'moverEnergiaKO') {
      // Clicar no Banco move 1 Energia; Pular para/recusa e o
      // restante vai p/ o descarte (auditoria 1.9).
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-pendente-valor="pular">${esc(tr('pular'))}</button>`,
        null,
      ];
    } else if (obrigatoria.opcional) {
      // Alvo opcional (v0.15.9): clicar no alvo usa; Pular, no
      // lugar do Encerrar turno, recusa — sem "quer usar?" antes.
      acoesBatalha = [
        `<button class="botao botao-encerrar" data-escolha-valor="pular">${esc(tr('pular'))}</button>`,
        null,
      ];
    }
  }
  if (!acoesBatalha) {
    acoesBatalha = batalha.espectador
      ? [`<button class="botao botao-encerrar" id="pausar-continuar" ${state.fase === 'fim' ? 'disabled' : ''}>${esc(tr(batalha.pausado ? 'continuar' : 'pausar'))}</button>`,
         `<button class="botao botao-desistir" id="encerrar-disputa">${esc(tr('encerrarDisputa'))}</button>`]
      : [`<button class="botao botao-encerrar" id="encerrar" ${meuTurno ? '' : 'disabled'}>${esc(tr('encerrarTurno'))}</button>`,
         botaoDesistir];
  }

  // Indicador de vez já na preparação, depois da moeda revelar
  // (colocando Ativo/Banco já se sabe quem começa); antes da
  // revelação, nada que entregue quem começa. O nome é absoluto
  // ancorado na divisa: o indicador aparecer não desloca o nome.
  const seloOponente = state.fase === 'preparacao'
    ? state.primeiroJogador === 1 : vezOponente;
  const seloTurno = (state.fase === 'jogando' && !moedaInicialPendente) ||
      (state.fase === 'preparacao' && batalha.moedaInicialRevelada) ? `
    <div class="selo-turno ${seloOponente ? 'do-oponente' : 'do-jogador'}">
      ${iconeHtml('play')} ${esc(tr(seloOponente ? 'turnoOponente' : 'seuTurno'))}
    </div>` : '';
  const pillTurnoTexto = (state.fase === 'preparacao' || moedaInicialPendente
    ? tr('aguardandoComecar')
    : state.fase === 'jogando'
      ? tr(vezOponente ? 'turnoNumeroOponente' : 'turnoNumeroSuaVez', { n: state.turno })
      : tr('fimPartida'))
    + (batalha.iaJogando ? ` • ${tr('iaJogando')}` : '');
  const pillTurno = esc(pillTurnoTexto);

  // Cenário beta: sem faixa/pop-up sobre o campo ao entrar
  // (pedido de Guilherme 2026-12-31: cobre o jogo; ele já leu
  // o objetivo antes de entrar). Objetivo fica só no Registro;
  // Desistir leva ao fim com Sair/Retestar cenário.
  const cenarioBeta = metaBatalha.cenarioBeta || null;
  const faixaCenario = '';
  const objetivoRegistro = cenarioBeta
    ? `<div class="cenario-objetivo-registro">
        <strong>Cenário de teste: ${esc(cenarioBeta.titulo)}</strong>
        <span><strong>Objetivo:</strong>
          ${esc(cenarioBeta.objetivo)}</span>
        <span class="meta">${esc(cenarioBeta.preparacao)}</span>
        <span class="meta">Sem recompensa/save — sair ou acabar
          mantém o estado inicial p/ retestar.</span>
      </div>` : '';

  const estadioImg = state.estadio
    ? imagemCarta(cartaLocalizada(state.estadio)?.card, 'low') : '';
  // Estádio vazio: só o contorno, sem palavra dentro (v0.16.3);
  // o nome fica só no title (passar o mouse).
  const estadioHtml = `<div class="estadio ${state.estadio ? 'ocupado' : ''}" data-ancora="estadio" data-zona="estadio"
      ${state.estadio ? `data-estadio="1" title="${esc(nomeCarta(state.estadio))}"`
        : `title="${esc(tr('estadio'))}"`}>
      ${state.estadio
        ? (estadioImg ? `<img src="${esc(estadioImg)}" alt="${esc(nomeCarta(state.estadio))}" draggable="false">`
                      : `<span>${esc(nomeCarta(state.estadio))}</span>`)
        : ''}
    </div>`;

  // Promoção mascarada durante a animação de nocaute: o substituto da
  // IA continua aparecendo no Banco até o fantasma terminar (v0.4.1).
  const promovidoMascarado = batalha.mascaraPromocaoUid &&
    opp.ativo?.uid === batalha.mascaraPromocaoUid ? opp.ativo : null;
  const bancoHtml = (jogador, virado) => {
    const lista = jogador === opp && promovidoMascarado
      ? [...jogador.banco, promovidoMascarado] : jogador.banco;
    return Array.from({ length: 5 }, (_, k) =>
      poke(lista[k] || null, { virada: virado && Boolean(lista[k]) })).join('');
  };

  // Mão do jogador: jogável destacada, não jogável apagada (mesma regra
  // do pop-up/arrastar). Clique abre o pop-up com as ações.
  const entrandoMao = indicesMaoEntrando(eu.mao,
    ajustesAnimCartas().maoEntrando[0]);
  const maoParaMostrar = eu.mao;
  // Escolha fechou sem jogar o Treinador (falha/desistência): a zona
  // esvazia e a carta volta a aparecer na mão.
  if (batalha.treinadorPendente && !batalha.escolhaUI) {
    batalha.treinadorPendente = null;
  }
  const maoHtml = maoParaMostrar.map((id, idx) => {
    const loc = cartaLocalizada(id)?.card;
    const def = cardDef(state, id);
    const naoSuportado = def?.category === 'Trainer' && !trainerSupported(state, id);
    const img = imagemCarta(loc, 'low');
    const jogavel = (() => {
      const a = alvosValidos(idx);
      return a.uids.size > 0 || a.zonas.size > 0;
    })();
    return `<div class="carta-mao ${jogavel ? 'jogavel' : 'apagada'}
        ${entrandoMao.has(idx) ||
          (batalha.treinadorPendente?.jogador === 0 &&
           batalha.treinadorPendente?.idx === idx &&
           batalha.treinadorPendente?.id === id) ? 'entrando-mao' : ''}
        ${batalha.selecaoMao === idx ? 'selecionada' : ''}"
        data-mao="${idx}" data-carta-id="${esc(id)}" title="${esc(nomeCarta(id))}${naoSuportado ? ` (${esc(tr('efeitoNaoSuportado'))})` : ''}">
      ${img ? `<img src="${esc(img)}" alt="${esc(nomeCarta(id))}" draggable="false">`
        : `<div class="carta-mao-sem-img">${esc(nomeCarta(id))}</div>`}
      ${naoSuportado ? '<span class="selo-nao-suportado">!</span>' : ''}
    </div>`;
  }).join('');

  // Mão em tamanho cheio por muito mais cartas (v0.15.8, pedido
  // dele com print do celular): o JS só informa a quantidade; o
  // CSS usa a largura inteira da parte de baixo, aperta o leque
  // primeiro e só encolhe a carta quando a faixa exposta de cada
  // uma cairia abaixo de 36% da largura dela (ver bloco v0.15.8
  // no app.css). Antes, a partir de 7 cartas a altura caía por
  // 118/n vh sem olhar a largura — 10 cartas no celular viravam
  // cartas de ~42px com a tela sobrando dos dois lados.
  const estiloMao = ` style="--n-mao:${Math.max(1, maoParaMostrar.length)}"`;
  const rectsAntes = new Map();
  app.querySelectorAll('.poke[data-uid]').forEach((el) =>
    rectsAntes.set(el.dataset.uid, el.getBoundingClientRect()));
  // Carta arrastada: a viagem começa do ponto onde foi solta.
  if (batalha.origemArrasto?.tipo === 'poke') {
    rectsAntes.set(batalha.origemArrasto.uid, batalha.origemArrasto.rect);
  }
  const rectsMaoAntes = capturarRectsMao();
  // Registro (auditoria 2026-12-26): mensagem nova só puxa p/ o fundo
  // se ele já estava no fundo (acompanhando). Rolou p/ cima p/ reler,
  // redesenho nenhum — ação dele ou turno da IA — arranca a leitura:
  // desenharApp restaura o scrollTop e ele fica onde estava. Partida
  // nova (primeiro desenho dela) nasce no fundo, nas mensagens mais
  // recentes, mesmo que a partida anterior estivesse rolada p/ cima.
  const chatAntes = document.getElementById('chat-mensagens');
  const registroEstavaNoFundo = !chatAntes || !batalha.registroDesenhado ||
    chatAntes.scrollHeight - chatAntes.scrollTop -
      chatAntes.clientHeight <= 32;
  desenharApp(`<div class="batalha-tela ${registroAberto ? 'registro-aberto' : ''} ${popupFim ? 'fim-partida' : ''}">
    <div class="campo ${banner || escolhaMinimizada() ? 'com-banner' : ''} ${batalha.espectador ? 'espectador' : ''} fase-${state.fase}"${estiloMao}>
      <div class="metade metade-oponente ${vezOponente ? 'vez' : ''}"></div>
      <div class="metade metade-jogador ${vezJogador ? 'vez' : ''}" data-zona="campo"></div>
      <div class="arena-oval" aria-hidden="true"></div>
      <div class="linha-turno" aria-hidden="true"></div>
      ${banner}
      ${faixaCenario}
      ${nomeLadoHtml(opp, 'oponente')}
      ${premiosHtml(opp, 'oponente')}
      ${pilhasHtml(opp, 1, 'oponente')}
      ${maoOponenteHtml(opp)}
      <div class="banco banco-oponente">${bancoHtml(opp, oponenteVirado)}</div>
      <div class="arena-ativos">
        ${estadioHtml}
        ${zonaTreinadorHtml(1)}
        ${zonaTreinadorHtml(0)}
        <div class="ativo-linha">${poke(promovidoMascarado ? null : opp.ativo, { virada: oponenteVirado && Boolean(opp.ativo), ativo: true })}</div>
        <div class="ativo-linha${state.fase === 'preparacao' && !eu.ativo && !batalha.espectador ? ' ativo-aguardando' : ''}" data-zona="ativo">${poke(eu.ativo, { ativo: true })}</div>
      </div>
      <div class="banco banco-jogador${state.fase === 'preparacao' && !eu.ativo && !batalha.espectador ? ' banco-bloqueado' : ''}" data-zona="banco">${bancoHtml(eu, false)}</div>
      ${premiosHtml(eu, 'jogador')}
      ${pilhasHtml(eu, 0, 'jogador')}
      ${nomeLadoHtml(eu, 'jogador')}
      ${seloTurno}
      <div class="mao-jogador${maoParaMostrar.length > 12 ? ' mao-grande' : ''}" aria-label="${esc(tr('suaMao'))} (${maoParaMostrar.length - entrandoMao.size})">${maoHtml}</div>
      ${popupFim}
    </div>
    <aside class="coluna-log">
      <div class="log-cabecalho">
        <h3>${esc(tr('registro'))}</h3>
        <button type="button" class="botao fechar-registro-log"
          id="fechar-registro-log">${esc(tr('fechar'))}</button>
      </div>
      <div class="pill-turno" title="${pillTurno}">${pillTurno}</div>
      ${objetivoRegistro}
      ${chatLogHtml(state)}
    </aside>
    <div class="batalha-acoes">
      <button type="button" class="botao botao-registro" id="alternar-registro"
        aria-expanded="${registroAberto}"
        aria-label="${esc(tr(registroAberto ? 'fecharRegistro' : 'abrirRegistro'))}"
        title="${esc(tr(registroAberto ? 'fecharRegistro' : 'abrirRegistro'))}">${iconeHtml('lista')}
        ${esc(tr(registroAberto ? 'fecharRegistro' : 'abrirRegistro'))}</button>
      ${acoesBatalha.filter(Boolean).join('')}
    </div>
    ${modalBuscaHtml()}${modalOpcoesHtml()}
  </div>`);

  ajustarDivisa();
  const chat = document.getElementById('chat-mensagens');
  if (chat) {
    // Fundo só acompanhando: já estava no fundo (mensagem nova puxa
    // junto; sem mensagem nova, mantém o fundo se a altura mudou) ou
    // primeira exibição do pop-up de fim, p/ a recompensa ficar
    // visível (v0.16.3); depois disso a posição é dele. Mensagem
    // nova com leitura rolada p/ cima NÃO puxa p/ o fundo.
    if (registroEstavaNoFundo ||
        (popupFim && !batalha.fimPopupExibido)) {
      chat.scrollTop = chat.scrollHeight;
    }
    batalha.registroDesenhado = true;
  }
  if (popupFim) batalha.fimPopupExibido = true;
  document.getElementById('alternar-registro')?.addEventListener(
    'click', () => {
      registroAberto = !registroAberto;
      telaBatalha();
    });
  document.getElementById('fechar-registro-log')?.addEventListener(
    'click', () => {
      registroAberto = false;
      telaBatalha();
    });
  ligarEventosBatalha(meuTurno);
  animarMaoSuave(rectsMaoAntes);
  animarMudancasBatalha(rectsAntes);
  batalha.origemArrasto = null; // consumida neste redesenho
  batalha._mascaraExibida = promovidoMascarado?.uid || null;
  // Se a partida acabou ou há promoção esperando a animação, garante
  // o redesenho quando ela terminar e a recompensa creditada/salva,
  // mesmo que o fluxo async normal tenha morrido no caminho.
  garantirRevisaoBatalha();
}

// Zona de Treinador em uso (v0.11.2): área fixa SEM demarcação
// visível, acima do Estádio (lado do oponente) e abaixo dele (lado
// do jogador), onde o Apoiador/Item fica enquanto o efeito resolve.
function zonaTreinadorHtml(jogador) {
  const lado = jogador === 0 ? 'jogador' : 'oponente';
  const emUso = batalha.treinadorEmUso?.jogador === jogador
    ? batalha.treinadorEmUso
    : (batalha.treinadorPendente?.jogador === jogador &&
        batalha.escolhaUI ? batalha.treinadorPendente : null);
  const entrando = ajustesAnimCartas().treinadorEntrando[jogador];
  const img = emUso
    ? imagemCarta(cartaLocalizada(emUso.id)?.card, 'low') : '';
  return `<div class="zona-treinador zona-treinador-${lado}"
      data-ancora="treinador-${lado}" ${emUso ? '' : 'aria-hidden="true"'}>
    ${emUso ? `<div class="zona-treinador-carta${entrando ? ' entrando-mao' : ''}"
        data-treinador-em-uso="${esc(emUso.id)}" role="button" tabindex="0"
        aria-label="${esc(nomeCarta(emUso.id))}"
        title="${esc(nomeCarta(emUso.id))}">
        ${img ? `<img src="${esc(img)}" alt="" draggable="false">`
              : `<span>${esc(nomeCarta(emUso.id))}</span>`}
      </div>` : ''}
  </div>`;
}

// Divisa entre os playmats exatamente no meio dos dois Ativos
// (v0.11.2): a área do jogador é maior (mão visualmente maior),
// então o meio dos Ativos não é 50% da tela. Mede os Ativos já
// desenhados e posiciona metades/linha/oval/selo por --divisa.
function ajustarDivisa() {
  const campo = app.querySelector('.campo');
  const linhas = app.querySelectorAll('.arena-ativos .ativo-linha');
  if (!campo || linhas.length < 2) return;
  const rOpp = linhas[0].getBoundingClientRect();
  const rJog = linhas[1].getBoundingClientRect();
  const rCampo = campo.getBoundingClientRect();
  if (!rOpp.height || !rJog.height) return;
  const meio = (rOpp.bottom + rJog.top) / 2 - rCampo.top;
  campo.style.setProperty('--divisa', `${meio.toFixed(1)}px`);
}
window.addEventListener('resize', () => {
  if (telaAtual === 'batalha') ajustarDivisa();
});

function destacarAlvos(alvos, ligar) {
  app.querySelectorAll('.poke[data-uid]').forEach((el) => {
    if (alvos.uids.has(el.dataset.uid)) el.classList.toggle('alvo-valido', ligar);
  });
  app.querySelectorAll('[data-zona]').forEach((el) => {
    if (alvos.zonas.has(el.dataset.zona)) el.classList.toggle('zona-valida', ligar);
  });
  if (!ligar) {
    app.querySelectorAll('.soltar-aqui')
      .forEach((x) => x.classList.remove('soltar-aqui'));
  }
}

// Limiar da zona "campo" (Apoiador/Item/Estádio, v0.14.3): a zona
// cobre a metade inteira do jogador, incluindo a área da mão —
// segurar, desistir e soltar perto da mão ativava a carta mesmo
// assim. Só valida soltando ACIMA do topo da mão; abaixo disso é
// cancelar sem custo. A zona do Estádio em si não muda.
function soltarCampoValido(clientY, topoMao) {
  return Number.isFinite(topoMao) ? clientY < topoMao : true;
}

// Elemento válido sob o ponteiro durante o arrasto (Pokémon alvo ou zona).
function alvoSobPonteiro(ev, alvos) {
  const els = document.elementsFromPoint(ev.clientX, ev.clientY);
  for (const el of els) {
    if (el.dataset?.uid && alvos.uids.has(el.dataset.uid)) return el;
  }
  for (const el of els) {
    if (!el.dataset?.zona || !alvos.zonas.has(el.dataset.zona)) continue;
    if (el.dataset.zona === 'campo') {
      const topoMao = app.querySelector('.mao-jogador')
        ?.getBoundingClientRect().top;
      if (!soltarCampoValido(ev.clientY, topoMao)) continue;
    }
    return el;
  }
  return null;
}

// Carta segurada (v0.15.2): a cópia que segue o ponteiro tem
// EXATAMENTE o tamanho da carta na mão/Banco (medido na hora),
// sem ampliar nem girar — antes era um tamanho fixo de 92x132px,
// maior que a carta da mão no celular.
function criarFantasmaArrasto(el) {
  const rect = el.getBoundingClientRect();
  const fantasma = el.cloneNode(true);
  fantasma.classList.remove('arrastando-origem', 'selecionada');
  fantasma.classList.add('fantasma-arrasto');
  fantasma.style.width = `${rect.width}px`;
  fantasma.style.height = `${rect.height}px`;
  fantasma.dataset.largura = String(rect.width);
  fantasma.dataset.altura = String(rect.height);
  document.body.appendChild(fantasma);
  return fantasma;
}
function moverFantasmaArrasto(fantasma, ev) {
  fantasma.style.left =
    `${ev.clientX - Number(fantasma.dataset.largura) / 2}px`;
  fantasma.style.top =
    `${ev.clientY - Number(fantasma.dataset.altura) / 2}px`;
}
// Ponto da soltura (pedido dele): a animação de mover a carta
// arrastada começa de onde ela foi SOLTA, não do lugar de origem.
// Ao soltar, guarda o retângulo do fantasma (centrado no ponteiro)
// e quem foi arrastado; o próximo redesenho usa esse retângulo
// como origem do FLIP (troca Banco/Ativo, Pokémon novo no campo,
// Treinador indo p/ a zona, volta p/ a mão ao cancelar) e consome.
function registrarSoltadaArrasto(fantasma, dados) {
  if (!batalha || !fantasma) return;
  const r = fantasma.getBoundingClientRect();
  batalha.origemArrasto = { ...dados,
    rect: { left: r.left, top: r.top, width: r.width, height: r.height } };
}

// Trava contra clique duplo em Revanche/Sair (auditoria 2026-12-26):
// o primeiro clique marca a partida e desabilita os botões do pop-up
// na hora; redesenho durante o await da finalização nasce com eles
// desabilitados (saindoBatalha no template). Devolve false se a
// saída já foi acionada ou a partida já trocou.
function travarSaidaBatalha(alvo) {
  if (!alvo || batalha !== alvo || alvo.saindoBatalha) return false;
  alvo.saindoBatalha = true;
  document.querySelectorAll('.fim-popup-acoes button')
    .forEach((b) => { b.disabled = true; });
  return true;
}

function ligarEventosBatalha(meuTurno) {
  const alvoBatalha = batalha;
  const { state } = alvoBatalha;
  // Clique duplo numa resposta de escolha: o 1º clique responde e
  // o redesenho só vem depois do await (gravar/finalizar); o 2º
  // clique no mesmo botão ainda vivo relia escolhaUI — já nula
  // (erro) ou já a PRÓXIMA escolha (respondia ela sem querer).
  // Uma resposta por desenho; o redesenho religa os botões.
  let escolhaRespondendo = false;
  const travarRespostaEscolha = () => {
    if (escolhaRespondendo) return false;
    escolhaRespondendo = true;
    return true;
  };
  const eu = state.jogadores[0];
  document.getElementById('comecar')?.addEventListener('click', async () => {
    if (!batalha.moedaInicialRevelada) return; // giro ainda não revelou
    if (startBattle(state).ok) await aposAcaoBatalha();
  });
  document.getElementById('revanche')?.addEventListener('click', async () => {
    const alvo = alvoBatalha;
    if (!travarSaidaBatalha(alvo)) return;
    alvo.tentativasFinalizar = 0;
    await finalizarBatalhaSeFim(alvo).catch(() => {});
    if (batalha !== alvo) return; // já saiu/trocou durante o await
    const meta = alvo.meta || {};
    clearTimeout(alvo.timerRevisao);
    batalha = null;
    iniciarRevanche({
      tipo: meta.tipoBatalha, deckOponente: meta.deckOponente,
      nomeOponente: meta.nomeOponente, dificuldade: meta.dificuldade,
      faixa: meta.faixa, tipoOponente: meta.tipoOponente,
      tipoPedido: meta.tipoPedido || null,
      arquetipo: meta.arquetipo, colecaoTema: meta.colecaoTema,
      competitivoId: meta.competitivoId || null,
      liderTipo: meta.liderTipo || null,
      liderDificuldade: meta.liderDificuldade || null,
    });
    if (!batalha) {
      // Revanche não nasceu (deck deixou de ser jogável): volta p/ o
      // pop-up de fim com os botões liberados, sem prender a tela.
      batalha = alvo;
      alvo.saindoBatalha = false;
      telaBatalha();
    }
  });
  document.getElementById('voltar-carreira')?.addEventListener('click', async () => {
    // Última chance de gravar a recompensa antes de sair; mesmo se a
    // gravação falhar, sai da tela (nunca prende na tela).
    // Destino (v0.13.3): Batalhar com a seleção preservada
    // (dificuldade/modo/tipo; deck é o ativo salvo e os decks do
    // Livre/IA vs IA ficam em selecaoIA), competitivo volta p/ a
    // biblioteca competitiva. Revanche/histórico restauram a
    // seleção daquela partida pelo meta.
    const alvo = alvoBatalha;
    if (!travarSaidaBatalha(alvo)) return;
    const meta = alvo.meta || {};
    alvo.tentativasFinalizar = 0;
    await finalizarBatalhaSeFim(alvo).catch(() => {});
    if (batalha !== alvo) return;
    clearTimeout(alvo.timerRevisao);
    batalha = null;
    if (meta.tipoBatalha === 'competitivo') { // Lendário aleatório tem competitivoId mas volta p/ Batalhar
      selecaoIA.modo = 'competitivo';
      if (meta.competitivoId) selecaoIA.listaCompetitiva = meta.competitivoId;
      competitivoAberto = null;
      competitivoCopiadoId = null;
      irPara('competitivos');
      return;
    }
    if (meta.tipoBatalha === 'lider') {
      if (meta.liderTipo) {
        selecaoLider = { tipo: meta.liderTipo,
          dificuldade: meta.liderDificuldade || 'facil' };
      }
      irPara('lideres');
      return;
    }
    if (['espelho', 'rival', 'livre'].includes(meta.tipoBatalha)) {
      selecaoIA.modo = meta.tipoBatalha;
    } else {
      selecaoIA.modo = null;
      if (meta.dificuldade && DIFICULDADES.includes(meta.dificuldade)) {
        selecaoIA.dificuldade = meta.dificuldade;
      }
      // Tipo pedido preservado: aleatório continua aleatório (o
      // tipo sorteado da partida não vira seleção). Sem tipoPedido
      // gravado (revanche de histórico antigo), usa o tipo daquela
      // partida.
      selecaoIA.tipo = meta.tipoPedido || meta.tipoOponente || selecaoIA.tipo;
    }
    irPara('batalhaIA');
  });
  // Fim do teste (v0.11.3): volta p/ o construtor daquele deck, com
  // a edição como estava (salva antes do teste, ou intacta quando o
  // salvar estava bloqueado por ativo inválido).
  document.getElementById('voltar-construtor')?.addEventListener('click', async () => {
    const alvo = alvoBatalha;
    if (!travarSaidaBatalha(alvo)) return;
    alvo.tentativasFinalizar = 0;
    await finalizarBatalhaSeFim(alvo).catch(() => {});
    if (batalha !== alvo) return;
    clearTimeout(alvo.timerRevisao);
    batalha = null;
    irPara(editorDeck ? 'editorDeck' : 'decks');
  });
  // Cenário beta: sair/reiniciar descarta a cópia jogada e o
  // snapshot inicial continua p/ retestar (sem finalizar nada:
  // sem recompensa, histórico ou save p/ gravar).
  app.querySelectorAll('[data-cenario-sair]').forEach((b) =>
    b.addEventListener('click', () => {
      const alvo = alvoBatalha;
      const cenario = alvo.meta?.cenarioBeta;
      if (!cenario || !travarSaidaBatalha(alvo)) return;
      clearTimeout(alvo.timerRevisao);
      batalha = null;
      avisoBeta = `Cenário "${cenario.titulo}" mantido no ` +
        'estado inicial — entre de novo p/ retestar.';
      irPara('betaTest');
    }));
  app.querySelectorAll('[data-cenario-retestar]').forEach((b) =>
    b.addEventListener('click', () => {
      const alvo = alvoBatalha;
      const cenario = alvo.meta?.cenarioBeta;
      if (!cenario || batalha !== alvo || alvo.saindoBatalha) {
        return;
      }
      clearTimeout(alvo.timerRevisao);
      batalha = null;
      iniciarCenarioBeta(cenario.id);
    }));
  document.getElementById('pausar-continuar')?.addEventListener('click', () => {
    batalha.pausado = !batalha.pausado;
    telaBatalha();
  });
  const sairEspectador = () => {
    const alvo = alvoBatalha;
    // Clique duplo (o segundo já com batalha null) morria com erro
    // no console; a trava + identidade fazem dele um no-op.
    if (!travarSaidaBatalha(alvo)) return;
    clearTimeout(alvo.timerRevisao);
    batalha = null;
    selecaoIA.modo = 'iaVsIa';
    irPara('batalhaIA');
  };
  document.getElementById('encerrar-disputa')?.addEventListener('click', sairEspectador);
  document.getElementById('voltar-ia-vs-ia')?.addEventListener('click', sairEspectador);
  app.querySelectorAll('[data-mao-visivel]').forEach((el) =>
    el.addEventListener('click', () =>
      detalheCarta(el.dataset.maoVisivel, null, { tipo: 'leitura' })));
  document.getElementById('encerrar')?.addEventListener('click', async () => {
    if (endTurn(state, 0).ok) await aposAcaoBatalha();
  });
  document.getElementById('cancelar-alvo')?.addEventListener('click', () => {
    batalha.modoAlvo = null; // cancelar não custa nada
    telaBatalha();
  });
  document.getElementById('desistir')?.addEventListener('click', async () => {
    concede(state, 0);
    batalha.escolhaUI = null;
    batalha.modoAlvo = null;
    descartarMoedasAntesPendentes();
    await aposAcaoBatalha();
  });
  document.getElementById('confirmar-busca')?.addEventListener('click', async () => {
    if (escolhaRespondendo) return;
    const escolhaAtual = escolhaModalAtual();
    if (!escolhaAtual) return;
    const selecao = [...selecaoBusca()].slice(0, maxBusca());
    if (escolhaAtual?.pendente) {
      if (!confirmarEscolhaHabilitado(escolhaAtual, selecao.length)) return;
      if (!travarRespostaEscolha()) return;
      batalha.escolhaPendenteUI = null;
      if (resolvePending(state, selecao).ok) await aposAcaoBatalha();
      else telaBatalha();
      return;
    }
    // Custo exato (min = max) não confirma com menos (v0.11.2).
    if (!confirmarEscolhaHabilitado(batalha.escolhaUI, selecao.length)) return;
    if (!travarRespostaEscolha()) return;
    const executar = batalha.escolhaUI.executar;
    const r = executar({ escolha: selecao });
    if (r.ok) { batalha.escolhaUI = null; await aposAcaoBatalha(); }
    else if (r.precisaEscolha) {
      abrirEscolhaUI(r.precisaEscolha, executar);
      telaBatalha();
    } else {
      batalha.escolhaUI = null;
      descartarMoedasAntesPendentes();
      // aposAcaoBatalha (não só redesenhar): se a escolha era de
      // uma ação da IA e ela falhou, o turno dela retoma.
      await aposAcaoBatalha();
    }
  });
  // Escolhas sim/não e rejogar moedas (Backtrack Badge).
  app.querySelectorAll('[data-escolha-valor]').forEach((el) =>
    el.addEventListener('click', async () => {
      if (!batalha.escolhaUI || !travarRespostaEscolha()) return;
      const executar = batalha.escolhaUI.executar;
      const bruto = el.dataset.escolhaValor;
      const opcao = (batalha.escolhaUI.opcoes || []).find((o) =>
        String(o.valor ?? o.indice ?? o.uid) === bruto);
      const valor = opcao
        ? (opcao.valor ?? opcao.indice ?? opcao.uid) : bruto;
      const extra = batalha.escolhaUI.tipo === 'revirarMoedas'
        ? { reflip: valor, avancarMoedas: batalha.escolhaUI.moedas || 0 }
        : { escolha: [valor] };
      // Rejogar (Backtrack Badge): as moedas já mostradas foram
      // descartadas e nunca entram no registro; a supressão delas
      // não pode esconder as moedas novas (v0.16.1).
      if (batalha.escolhaUI.tipo === 'revirarMoedas' &&
          valor === 'revirar') {
        batalha.moedasSuprimirLog = [];
      }
      const r = executar(extra);
      if (r.ok) { batalha.escolhaUI = null; await aposAcaoBatalha(); }
      else if (r.precisaEscolha) {
        abrirEscolhaUI(r.precisaEscolha, executar);
        telaBatalha();
      } else {
        batalha.escolhaUI = null;
        descartarMoedasAntesPendentes();
        await aposAcaoBatalha();
      }
    }));
  // Pendente de faixa (Powerglass usar/pular, mover Energia KO
  // pular): resolve direto no motor e segue o fluxo da batalha.
  app.querySelectorAll('[data-pendente-valor]').forEach((el) =>
    el.addEventListener('click', async () => {
      if (!travarRespostaEscolha()) return;
      if (resolvePending(state, el.dataset.pendenteValor).ok) {
        await aposAcaoBatalha();
      } else telaBatalha();
    }));
  // Gatilho de habilidade ao jogar/evoluir: usar ou pular.
  app.querySelectorAll('[data-gatilho]').forEach((el) =>
    el.addEventListener('click', async () => {
      if (!travarRespostaEscolha()) return;
      if (el.dataset.gatilho === 'usar') {
        const pend = batalha.state.pendente;
        await executarComEscolhas((c) => resolvePending(batalha.state, 'usar', c));
        void pend;
      } else if (resolvePending(batalha.state, 'pular').ok) {
        await aposAcaoBatalha();
      } else telaBatalha(); // redesenha: solta a trava do clique
    }));
  // Escolha de busca: clicar na carta (ou Enter/Espaço) seleciona até o
  // máximo do efeito; "Ler carta" abre a leitura SOBRE esta tela, sem
  // fechar a escolha; "Ver a mesa" minimiza e "Voltar à escolha" restaura,
  // sempre preservando as seleções.
  app.querySelectorAll('[data-busca-opcao]').forEach((el) => {
    el.addEventListener('click', () =>
      alternarSelecaoBusca(el.dataset.buscaOpcao));
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      alternarSelecaoBusca(el.dataset.buscaOpcao);
    });
  });
  app.querySelectorAll('[data-busca-ler]').forEach((el) =>
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      detalheCarta(el.dataset.buscaLer, null, { tipo: 'busca' });
    }));
  document.getElementById('ver-mesa')?.addEventListener('click', () => {
    // Guardar a posição da escolha p/ voltar a ela como estava
    // (seleções já ficam no estado; v0.16.1 guarda também o scroll).
    batalha.scrollEscolhaMinimizada = capturarScrolls(
      app.querySelector('.modal-escolha-caixa'));
    if (batalha.escolhaUI) batalha.escolhaUI.minimizada = true;
    else if (escolhaModalAtual()) escolhaModalAtual().minimizada = true;
    telaBatalha();
  });
  document.getElementById('voltar-escolha')?.addEventListener('click', () => {
    if (batalha.escolhaUI) batalha.escolhaUI.minimizada = false;
    else if (escolhaModalAtual()) escolhaModalAtual().minimizada = false;
    restaurarScrollProximoDesenho(batalha.scrollEscolhaMinimizada);
    batalha.scrollEscolhaMinimizada = null;
    telaBatalha();
  });

  // Durante a promoção, a leitura de qualquer carta é liberada (a
  // escolha continua obrigatória e não é cancelada ao ler).
  const promocaoAberta = () => {
    const o = escolhaObrigatoria();
    return o && (o.tipo === 'promover' || o.tipo === 'trocarAtivo') ? o : null;
  };
  const leituraLiberada = () => escolhaMinimizada() || Boolean(promocaoAberta());

  // Descarte dos dois lados: clicar abre a grade de cartas descartadas.
  app.querySelectorAll('[data-descarte]').forEach((el) =>
    el.addEventListener('click', () => {
      if (escolhaObrigatoria() && !leituraLiberada()) return sacudirFaixa();
      abrirDescarte(Number(el.dataset.descarte));
    }));
  // Zona Perdida dos dois lados: grade clicável igual ao descarte.
  app.querySelectorAll('[data-zona-perdida]').forEach((el) =>
    el.addEventListener('click', () => {
      if (escolhaObrigatoria() && !leituraLiberada()) return sacudirFaixa();
      abrirZonaPerdida(Number(el.dataset.zonaPerdida));
    }));
  // Prêmio virado para cima: clique lê a carta (dois lados).
  app.querySelectorAll('[data-premio-virado]').forEach((el) =>
    el.addEventListener('click', () => {
      if (escolhaObrigatoria() && !leituraLiberada()) return sacudirFaixa();
      detalheCarta(el.dataset.premioVirado, null, { tipo: 'campo' });
    }));
  // Estádio em jogo: clique lê a carta.
  app.querySelector('[data-estadio]')?.addEventListener('click', () => {
    if (escolhaObrigatoria() && !leituraLiberada()) return sacudirFaixa();
    if (state.estadio) detalheCarta(state.estadio, null, { tipo: 'estadio' });
  });
  // Ferramenta equipada (miniatura): clique lê a Ferramenta.
  app.querySelectorAll('[data-ferramenta]').forEach((el) =>
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (escolhaObrigatoria() && !leituraLiberada()) return sacudirFaixa();
      const inst = [eu.ativo, ...eu.banco, state.jogadores[1].ativo,
        ...state.jogadores[1].banco].filter(Boolean)
        .find((p) => p.uid === el.dataset.ferramenta);
      const fid = el.dataset.ferramentaId || inst?.ferramenta;
      if (fid) detalheCarta(fid);
    }));
  // Treinador em uso na zona (a própria carta do efeito, ex.: busca
  // com "Ver a mesa"): clique lê a carta sem cancelar a escolha —
  // escolhaUI/seleções ficam no estado e fechar a leitura redesenha
  // a batalha como estava (minimizada continua minimizada).
  app.querySelectorAll('[data-treinador-em-uso]').forEach((el) => {
    const ler = () => {
      if (escolhaObrigatoria() && !leituraLiberada()) {
        return sacudirFaixa();
      }
      detalheCarta(el.dataset.treinadorEmUso, null, { tipo: 'campo' });
    };
    el.addEventListener('click', (e) => { e.stopPropagation(); ler(); });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      ler();
    });
  });

  // Clique nos Pokémon em campo: escolha obrigatória > pop-up de
  // leitura (com ataques/recuo se for meu Ativo). Carta virada do
  // oponente (preparação) não revela nada.
  app.querySelectorAll('.poke[data-uid]').forEach((el) => {
    // Arrastar do Banco até o Ativo (v0.16.3, como mão→campo):
    // segurar clique/dedo e soltar no Ativo troca direto, sem
    // pop-up; clique curto continua abrindo a leitura/pop-up e o
    // botão continua valendo. Só ativa quando a troca já está
    // aberta: promoção/troca obrigatória pendente ou modo recuar
    // aberto depois de apertar no Ativo que quer recuar. Recuo
    // apenas legal e preparação não ativam o arrasto. Soltar fora
    // cancela sem custo.
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const uid = el.dataset.uid;
      const promocao = promocaoAberta();
      const acaoTroca = promocao?.uids.includes(uid) ? 'promover'
        : batalha.modoAlvo?.tipo === 'recuar' &&
            batalha.modoAlvo.uids.includes(uid) ? 'recuar'
        : null;
      if (!acaoTroca) return;
      const alvos = { uids: new Set(), zonas: new Set(['ativo']) };
      const inicioX = e.clientX;
      const inicioY = e.clientY;
      let arrastou = false;
      let fantasma = null;
      const mover = (ev) => {
        if (!arrastou && Math.hypot(ev.clientX - inicioX, ev.clientY - inicioY) > 9) {
          arrastou = true;
          window.getSelection()?.removeAllRanges();
          el.classList.add('arrastando-origem'); // original some (opacidade 0)
          fantasma = criarFantasmaArrasto(el);
          destacarAlvos(alvos, true);
        }
        if (arrastou && fantasma) {
          moverFantasmaArrasto(fantasma, ev);
          app.querySelectorAll('.soltar-aqui')
            .forEach((x) => x.classList.remove('soltar-aqui'));
          alvoSobPonteiro(ev, alvos)?.classList.add('soltar-aqui');
        }
      };
      const soltar = async (ev) => {
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        document.removeEventListener('pointercancel', soltar);
        if (!arrastou) return;
        batalha.suprimirClique = true;
        setTimeout(() => { if (batalha) batalha.suprimirClique = false; }, 80);
        const alvoEl = alvoSobPonteiro(ev, alvos);
        registrarSoltadaArrasto(fantasma,
          { tipo: 'poke', uid, cancelado: !alvoEl });
        fantasma?.remove();
        el.classList.remove('arrastando-origem');
        destacarAlvos(alvos, false);
        if (alvoEl?.dataset.zona === 'ativo') {
          if (acaoTroca === 'promover') {
            if (resolvePending(state, uid).ok) {
              batalha.modoAlvo = null;
              await aposAcaoBatalha();
            } else telaBatalha();
          } else await executarRecuo(uid);
        } else telaBatalha(); // soltou fora: cancela sem custo
      };
      document.addEventListener('pointermove', mover);
      document.addEventListener('pointerup', soltar);
      document.addEventListener('pointercancel', soltar);
    });
    el.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (batalha.suprimirClique) return;
      // Moeda girando/revelação antes da escolha: clique não
      // resolve a escolha antes de ela abrir.
      if (batalha.moedasAntesPendentes ||
          batalha.revelarAntesPendentes) return;
      const uid = el.dataset.uid;
      if (batalha.modoAlvo) {
        if (!batalha.modoAlvo.uids.includes(uid)) return sacudirFaixa();
        const modo = batalha.modoAlvo;
        batalha.modoAlvo = null;
        if (modo.tipo === 'recuar') {
          await executarRecuo(uid);
        } else {
          await executarCartaMao(modo.idx, uid);
        }
        return;
      }
      const obrigatoria = escolhaObrigatoria();
      if (obrigatoria && (obrigatoria.tipo === 'danoBanco' ||
          obrigatoria.tipo === 'alvoPokemon') && !escolhaMinimizada()) {
        if (!obrigatoria.uids.includes(uid)) return sacudirFaixa();
        const executar = batalha.escolhaUI.executar;
        const r = executar({ escolha: [uid] });
        if (r.ok) { batalha.escolhaUI = null; await aposAcaoBatalha(); }
        else if (r.precisaEscolha) {
          abrirEscolhaUI(r.precisaEscolha, executar);
          telaBatalha();
        } else {
          batalha.escolhaUI = null;
          descartarMoedasAntesPendentes();
          await aposAcaoBatalha();
        }
        return;
      }
      if (obrigatoria && obrigatoria.tipo === 'moverEnergiaKO') {
        if (!obrigatoria.uids.includes(uid)) return sacudirFaixa();
        if (resolvePending(state, uid).ok) await aposAcaoBatalha();
        return;
      }
      // Banco acima do limite (Area Zero saiu/Tera saiu, auditoria
      // 1.2): clicar no Pokémon do Banco destacado descarta ele;
      // repete até caber (o motor pede o próximo, se ainda sobrar).
      if (obrigatoria && obrigatoria.tipo === 'descartarBancoExcedente') {
        if (!obrigatoria.uids.includes(uid)) return sacudirFaixa();
        if (resolvePending(state, uid).ok) await aposAcaoBatalha();
        return;
      }
      const doOponente = [state.jogadores[1].ativo, ...state.jogadores[1].banco]
        .filter(Boolean).some((p) => p.uid === uid);
      if (doOponente && state.fase === 'preparacao') return; // ainda virado
      const inst = [eu.ativo, ...eu.banco, state.jogadores[1].ativo,
        ...state.jogadores[1].banco].filter(Boolean).find((p) => p.uid === uid);
      if (!inst) return;
      // Promoção aberta: clicar em qualquer carta lê as informações;
      // num Pokémon do Banco destacado, o pop-up traz o botão
      // "Colocar como Ativo" (arrastar até o Ativo também promove).
      const promocao = promocaoAberta();
      if (promocao) {
        detalheCarta(inst.id, inst, promocao.uids.includes(uid)
          ? { tipo: 'promover', uid } : { tipo: 'campo' });
        return;
      }
      if (obrigatoria && !escolhaMinimizada()) return sacudirFaixa();
      const ehMeuAtivo = eu.ativo && uid === eu.ativo.uid;
      detalheCarta(inst.id, inst, ehMeuAtivo ? { tipo: 'ativo' } : { tipo: 'campo' });
    });
  });

  // Mão: clique curto abre o pop-up (ler + agir dentro dele); arrastar
  // (pointer events, mouse ou toque) move a carta até o alvo destacado.
  app.querySelectorAll('[data-mao]').forEach((el) => {
    el.addEventListener('click', () => {
      if (batalha.suprimirClique) return;
      if (batalha.espectador) { // IA vs IA: mão visível, só leitura
        const idx = Number(el.dataset.mao);
        if (eu.mao[idx]) detalheCarta(eu.mao[idx], null, { tipo: 'campo' });
        return;
      }
      batalha.modoAlvo = null;
      const idx = Number(el.dataset.mao);
      if (escolhaObrigatoria()) {
        // Escolha minimizada (ver a mesa) ou promoção aberta: só
        // leitura, sem jogar a carta nem cancelar a escolha.
        if (leituraLiberada() && eu.mao[idx]) {
          detalheCarta(eu.mao[idx], null, { tipo: 'campo' });
        } else sacudirFaixa();
        return;
      }
      const id = eu.mao[idx];
      if (!id) return;
      batalha.selecaoMao = idx;
      telaBatalha();
      detalheCarta(id, null, { tipo: 'mao', idx });
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (escolhaObrigatoria() || batalha.iaJogando ||
          aguardandoAnimacao()) return;
      const idx = Number(el.dataset.mao);
      const alvos = alvosValidos(idx);
      if (!alvos.uids.size && !alvos.zonas.size) return;
      const inicioX = e.clientX;
      const inicioY = e.clientY;
      let arrastou = false;
      let fantasma = null;
      const mover = (ev) => {
        if (!arrastou && Math.hypot(ev.clientX - inicioX, ev.clientY - inicioY) > 9) {
          arrastou = true;
          window.getSelection()?.removeAllRanges();
          batalha.arrastando = idx;
          el.classList.add('arrastando-origem'); // original some (opacidade 0)
          fantasma = criarFantasmaArrasto(el);
          destacarAlvos(alvos, true);
        }
        if (arrastou && fantasma) {
          moverFantasmaArrasto(fantasma, ev);
          app.querySelectorAll('.soltar-aqui')
            .forEach((x) => x.classList.remove('soltar-aqui'));
          alvoSobPonteiro(ev, alvos)?.classList.add('soltar-aqui');
        }
      };
      const soltar = async (ev) => {
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        document.removeEventListener('pointercancel', soltar);
        if (!arrastou) return;
        batalha.suprimirClique = true;
        setTimeout(() => { if (batalha) batalha.suprimirClique = false; }, 80);
        const alvoEl = alvoSobPonteiro(ev, alvos);
        registrarSoltadaArrasto(fantasma,
          { tipo: 'mao', idx, id: eu.mao[idx], cancelado: !alvoEl });
        fantasma?.remove();
        el.classList.remove('arrastando-origem');
        destacarAlvos(alvos, false);
        batalha.arrastando = null;
        if (alvoEl?.dataset.uid) await executarCartaMao(idx, alvoEl.dataset.uid);
        else if (alvoEl?.dataset.zona) await executarCartaMao(idx, null, alvoEl.dataset.zona);
        else telaBatalha();
      };
      document.addEventListener('pointermove', mover);
      document.addEventListener('pointerup', soltar);
      document.addEventListener('pointercancel', soltar);
    });
  });
}

function sacudirFaixa() {
  const faixa = document.getElementById('faixa-escolha') ||
    app.querySelector('.modal-escolha-caixa');
  if (!faixa) return;
  faixa.classList.remove('sacudir');
  void faixa.offsetWidth;
  faixa.classList.add('sacudir');
}

// ---------- Pop-up de carta (leitura + ações) ----------
let aoFecharModalAtual = null; // v0.15.1: ex.: voltar do pacote p/ loja
function fecharModal() {
  const modal = document.getElementById('modal');
  const jaOculto = !modal || modal.classList.contains('oculto');
  modal?.classList.add('oculto');
  modal?.classList.remove('sobre-escolha');
  // popupColecaoMudou é da leitura que está fechando: zera em TODO
  // fechamento (botão, fundo, Esc, iniciar partida). Antes, fechar
  // pelo fundo/Esc não zerava e a flag disparava um redesenho
  // espúrio numa leitura futura, inclusive em outra partida
  // (auditoria 2026-12-26). Quem precisa atualizar a tela atrás
  // captura o valor ANTES de fechar (botão Fechar da leitura e
  // fundo/Esc em abrirModal).
  popupColecaoMudou = false;
  const aoFechar = jaOculto ? null : aoFecharModalAtual;
  aoFecharModalAtual = null;
  if (aoFechar) aoFechar();
}
// Abrir modal (v0.16.1): a #modal-caixa é reutilizada entre
// aberturas e o scrollTop dela sobrevivia — o segundo pacote da
// loja abria já rolado p/ baixo, onde o primeiro foi fechado
// (relato dele), e o mesmo valia p/ descarte, importar/exportar,
// duplicar e leitura de carta. Abertura de verdade nasce no topo
// (zerarScrolls na caixa e nos contêineres internos dela).
// Redesenho do MESMO modal (coração/cadeado no pacote aberto,
// vender/desejar/proteger na leitura) passa preservarScroll e
// mantém a posição; voltar de uma leitura p/ o pacote/descarte
// passa restaurarScroll com a posição guardada antes de ler —
// como voltar à escolha obrigatória mantém as seleções.
function abrirModal(html, classe = '', aoFechar = null, opcoes = {}) {
  aoFecharModalAtual = aoFechar;
  const modal = document.getElementById('modal');
  const caixa = document.getElementById('modal-caixa');
  const mapa = opcoes.restaurarScroll
    || (opcoes.preservarScroll ? capturarScrolls(caixa) : null);
  caixa.className = `modal-caixa ${classe}`;
  caixa.innerHTML = html;
  modal.classList.remove('oculto');
  if (mapa) restaurarScrolls(caixa, mapa);
  else zerarScrolls(caixa);
  const fecharPeloFundoOuEsc = () => {
    // Capturar antes: fecharModal zera a flag (ver lá). Só leitura
    // de carta (popup-carta) atualiza a tela atrás; modal genérico
    // (pacote, importar...) tem o aoFechar dele e não redesenha a
    // tela por uma mudança de coleção antiga.
    const mudouColecao = popupColecaoMudou &&
      caixa.classList.contains('popup-carta');
    fecharModal();
    if (batalha && telaAtual === 'batalha') {
      batalha.selecaoMao = null;
      telaBatalha();
    } else if (mudouColecao) {
      irPara(telaAtual);
    }
  };
  modal.onclick = (e) => {
    if (e.target !== modal) return;
    fecharPeloFundoOuEsc();
  };
  document.onkeydown = (e) => {
    if (e.key !== 'Escape' || modal.classList.contains('oculto')) return;
    fecharPeloFundoOuEsc();
  };
}

// Grade do descarte (e da Zona Perdida) de um lado, topo
// primeiro; clicar numa carta abre a leitura individual, com
// volta para a grade.
function abrirGradeZona(titulo, cartas, tipo, dono, opcoes = {}) {
  abrirModal(`
    <div class="descarte-cabecalho">
      <h2>${esc(titulo)}</h2>
      <button class="botao" id="fechar-modal">${esc(tr('close'))}</button>
    </div>
    ${cartas.length ? `<div class="descarte-grade">${cartas.map((id) => {
      const loc = cartaLocalizada(id)?.card;
      const img = imagemCarta(loc, 'low');
      return `<button type="button" class="descarte-carta" data-descarte-carta="${esc(id)}"
          title="${esc(nomeCarta(id))}">
        ${img ? `<img src="${esc(img)}" alt="${esc(nomeCarta(id))}" draggable="false">`
          : `<span>${esc(nomeCarta(id))}</span>`}
        <span class="descarte-nome">${esc(nomeCarta(id))}</span>
      </button>`;
    }).join('')}</div>`
    : `<p class="aviso">${esc(tr('descarteVazio'))}</p>`}
  `, 'popup-descarte', null, opcoes);
  document.getElementById('fechar-modal').onclick = () => fecharModal();
  document.querySelectorAll('[data-descarte-carta]').forEach((el) =>
    el.addEventListener('click', () =>
      detalheCarta(el.dataset.descarteCarta, null,
        { tipo, dono,
          scrollVolta: capturarScrolls(
            document.getElementById('modal-caixa')) })));
}
function abrirDescarte(dono, opcoes = {}) {
  if (!batalha) return;
  const jogador = batalha.state.jogadores[dono];
  const cartas = [...jogador.descarte].reverse();
  abrirGradeZona(
    tr('descarteDe', { nome: jogador.nome, n: cartas.length }),
    cartas, 'descarte', dono, opcoes);
}
// Zona Perdida (grupo 3): mesma grade do descarte.
function abrirZonaPerdida(dono, opcoes = {}) {
  if (!batalha) return;
  const jogador = batalha.state.jogadores[dono];
  const cartas = [...(jogador.zonaPerdida || [])].reverse();
  abrirGradeZona(
    tr('zonaPerdidaDe', { nome: jogador.nome, n: cartas.length }),
    cartas, 'zonaPerdida', dono, opcoes);
}

// Pop-up das cartas reveladas (busca que manda mostrar ao oponente,
// ou mão revelada): grade igual à da pilha de descarte, clicar lê a
// carta e volta p/ a grade; só resolve quando o jogador fecha — a
// fila de animações (e a IA) espera, como na mesa de verdade.
function mostrarCartasReveladas(ids, titulo, geracao) {
  return new Promise((resolve) => {
    if (!ids.length) { resolve(); return; }
    // Registrado já no pedido: moeda pedida depois disto espera o
    // pop-up fechar (cartas pegas antes da moeda aparecem antes).
    popupReveladasPendentes++;
    let encerrado = false;
    const encerrar = () => {
      if (encerrado) return;
      encerrado = true;
      popupReveladasPendentes =
        Math.max(0, popupReveladasPendentes - 1);
      resolve();
    };
    const abrirGrade = () => {
      if (encerrado || !batalha || batalha.geracao !== geracao ||
          telaAtual !== 'batalha') { encerrar(); return; }
      abrirModal(`
        <div class="descarte-cabecalho">
          <h2>${esc(titulo)}</h2>
          <button class="botao" id="fechar-modal">${esc(tr('close'))}</button>
        </div>
        <div class="descarte-grade">${ids.map((id) => {
          const loc = cartaLocalizada(id)?.card;
          const img = imagemCarta(loc, 'low');
          return `<button type="button" class="descarte-carta"
              data-revelada-carta="${esc(id)}"
              title="${esc(nomeCarta(id))}">
            ${img ? `<img src="${esc(img)}" alt="${esc(nomeCarta(id))}" draggable="false">`
              : `<span>${esc(nomeCarta(id))}</span>`}
            <span class="descarte-nome">${esc(nomeCarta(id))}</span>
          </button>`;
        }).join('')}</div>
      `, 'popup-descarte popup-reveladas', encerrar);
      document.getElementById('fechar-modal').onclick = () => fecharModal();
      document.querySelectorAll('[data-revelada-carta]').forEach((el) =>
        el.addEventListener('click', () =>
          detalheCarta(el.dataset.reveladaCarta, null,
            { tipo: 'reveladas', voltarReveladas: abrirGrade })));
    };
    (async () => {
      // Não atropela leitura aberta pelo jogador nem moeda já
      // girando na tela (moeda que decidiu a busca revela antes do
      // pop-up): espera os dois. Moeda só enfileirada atrás deste
      // pop-up não segura — ela espera o pop-up fechar.
      while (batalha && batalha.geracao === geracao &&
          telaAtual === 'batalha' &&
          (!document.getElementById('modal')
            ?.classList.contains('oculto') ||
            popupReveladasEsperaMoeda(
              { moedaNaTela: moedaOverlayAtiva }))) {
        await dormir(150);
      }
      if (!batalha || batalha.geracao !== geracao ||
          telaAtual !== 'batalha') { encerrar(); return; }
      abrirGrade();
    })();
  });
}

// Ações contextuais dentro do pop-up. contexto:
//  { tipo:'mao', idx } carta da minha mão | { tipo:'ativo' } meu Ativo
//  { tipo:'campo' } só leitura | { tipo:'descarte', dono } leitura+voltar
//  { tipo:'promover', uid } promoção: botão para colocar como Ativo
//  { tipo:'variante', variante } coleção/pacote (só leitura + brilho)
//  null = catálogo (só leitura)
function acoesPopupHtml(id, inst, contexto) {
  if (!batalha || !contexto) return '';
  const { state } = batalha;
  const eu = state.jogadores[0];
  const obrigatoria = escolhaObrigatoria();

  if (contexto.tipo === 'promover') {
    if (!obrigatoria || !obrigatoria.uids.includes(contexto.uid)) return '';
    return `<div class="acoes-popup">
      <button class="botao destaque acao-popup" data-popup-acao="promover"
        data-valor="${esc(contexto.uid)}">${esc(tr('colocarComoAtivo'))}</button>
    </div>`;
  }
  const meuTurno = state.fase === 'jogando' && state.jogadorAtual === 0 &&
    !obrigatoria && !batalha.iaJogando && !batalha.modoAlvo &&
    !aguardandoAnimacao();

  if (contexto.tipo === 'mao') {
    const idx = contexto.idx;
    if (eu.mao[idx] !== id && BASIC_ENERGY_CATALOG_ID[eu.mao[idx]] !== id) return '';
    const def = cardDef(state, id);
    const partes = [];
    if (state.fase === 'preparacao') {
      if (isBasicPokemon(state, id)) {
        partes.push(`<button class="botao destaque acao-popup" data-popup-acao="mao-zona" data-valor="ativo">${esc(tr('colocarComoAtivo'))}</button>`);
        // v0.15.7: "Baixar no Banco" apagado até escolher o Ativo.
        partes.push(`<button class="botao acao-popup" data-popup-acao="mao-zona" data-valor="banco" ${!eu.ativo || eu.banco.length >= limiteBanco(batalha.state, 0) ? 'disabled' : ''}>${esc(tr('baixarNoBanco'))}</button>`);
      } else {
        partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
      }
      return `<div class="acoes-popup">${partes.join('')}</div>`;
    }
    if (!meuTurno) {
      return `<div class="acoes-popup"><p class="aviso">${esc(tr('semAcaoAgora'))}</p></div>`;
    }
    const alvos = alvosValidos(idx);
    if (isBasicPokemon(state, id)) {
      partes.push(`<button class="botao destaque acao-popup" data-popup-acao="mao-zona" data-valor="banco" ${eu.banco.length >= limiteBanco(batalha.state, 0) ? 'disabled' : ''}>${esc(tr('baixarNoBanco'))}</button>`);
    } else if (isBasicEnergyId(id) || def?.category === 'Energy') {
      if (eu.energiaAnexada) partes.push(`<p class="aviso">${esc(tr('energiaAnexadaTurno'))}</p>`);
      else if (alvos.uids.size) {
        partes.push(`<button class="botao destaque acao-popup" data-popup-acao="modo-alvo">${esc(tr('anexarEm'))}</button>`);
      } else partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
    } else if (habilidadesDef(state, id).some((h) => h.tipo === 'naMao')) {
      // v0.11.6: a descrição da habilidade é o botão (sem botão
      // amarelo separado duplicando).
      if (!alvos.zonas.has('banco')) {
        partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
      }
    } else if (def?.category === 'Pokemon') {
      if (alvos.uids.size) {
        partes.push(`<button class="botao destaque acao-popup" data-popup-acao="modo-alvo">${esc(tr('evoluirEm'))}</button>`);
      } else {
        partes.push(`<p class="aviso">${esc(tr(isOwnFirstTurn(state, 0)
          ? 'primeiroTurnoSemEvolucao' : 'semAcaoAgora'))}</p>`);
      }
    } else if (def?.category === 'Trainer') {
      if (!trainerSupported(state, id)) {
        partes.push(`<p class="aviso">${esc(tr('efeitoNaoSuportado'))}</p>`);
      } else if (def.trainerType === 'Tool') {
        if (alvos.uids.size) {
          partes.push(`<button class="botao destaque acao-popup" data-popup-acao="modo-alvo">${esc(tr('equiparEm'))}</button>`);
        } else partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
      } else if (def.trainerType === 'Supporter' && eu.apoiadorUsado) {
        partes.push(`<p class="aviso">${esc(tr('apoiadorJaUsadoTurno'))}</p>`);
      } else if (def.trainerType === 'Supporter' && isFirstPlayerFirstTurn(state, 0)) {
        partes.push(`<p class="aviso">${esc(tr('primeiroTurnoSemApoiador'))}</p>`);
      } else if (!alvos.zonas.has('campo')) {
        // Apagada na mão (custo de descarte impagável, Tomo sem o par,
        // Naveen sem deck...): sem botão Jogar, coerente com a mão.
        partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
      } else {
        partes.push(`<button class="botao destaque acao-popup" data-popup-acao="mao-zona" data-valor="campo">${esc(tr('jogarCarta'))}</button>`);
      }
    } else {
      partes.push(`<p class="aviso">${esc(tr('semAcaoAgora'))}</p>`);
    }
    return `<div class="acoes-popup">${partes.join('')}</div>`;
  }

  if ((contexto.tipo === 'campo' || contexto.tipo === 'ativo') && inst &&
      [eu.ativo, ...eu.banco].filter(Boolean).some((x) => x.uid === inst.uid) &&
      meuTurno) {
    const partes = [];
    // v0.11.6: habilidade ativada é botão na própria descrição
    // (detalheCarta), sem botão amarelo separado duplicando.
    if (isFossil(state, inst.id)) {
      partes.push(`<button class="botao acao-popup" data-popup-acao="descartar-fossil">
        ${esc(tr('descartarFossil'))}</button>`);
    }
    if (contexto.tipo === 'campo') {
      return partes.length ? `<div class="acoes-popup">${partes.join('')}</div>` : '';
    }
    if (partes.length) {
      return `<div class="acoes-popup">${partes.join('')}</div>` +
        acoesAtivoHtml(id, inst, meuTurno);
    }
  }
  if (contexto.tipo === 'estadio' && meuTurno && stadiumUsable(state, 0)) {
    return `<div class="acoes-popup">
      <button class="botao destaque acao-popup" data-popup-acao="usar-estadio">
        ${esc(tr('usarEstadio'))}</button></div>`;
  }
  if (contexto.tipo === 'ativo' && inst && eu.ativo?.uid === inst.uid) {
    return acoesAtivoHtml(id, inst, meuTurno);
  }
  return '';
}

function acoesAtivoHtml(id, inst, meuTurno) {
  const { state } = batalha;
  const eu = state.jogadores[0];
  {
    const partes = [];
    if (state.fase !== 'jogando') return '';
    if (!meuTurno) {
      return `<div class="acoes-popup"><p class="aviso">${esc(tr('semAcaoAgora'))}</p></div>`;
    }
    const primeiro = isFirstPlayerFirstTurn(state, 0);
    const impedido = Boolean(inst.condicoes.adormecido ||
      inst.condicoes.paralisado);
    if (primeiro) partes.push(`<p class="aviso">${esc(tr('primeiroTurnoSemAtaque'))}</p>`);
    if (impedido) partes.push(`<p class="aviso">${esc(tr('semAtacarCondicao'))}</p>`);
    partes.push(`<p class="acoes-rotulo">${esc(tr('atacar'))}:</p>`);
    const listaAtaques = ataquesDisponiveis(state, inst);
    const ferrAtaque = ferramentasDe(inst).find((fid) =>
      effectDef(state, fid)?.ferramenta?.ataque);
    if (ferrAtaque) {
      // Ataque concedido pela Ferramenta (Mega Rayquaza Cap).
      listaAtaques.push({
        atk: cardDef(state, ferrAtaque).attacks[0],
        atkIdx: -1, cartaId: ferrAtaque, indiceCarta: 0,
      });
    }
    listaAtaques.forEach(({ atk, atkIdx, cartaId, indiceCarta }) => {
      const loc = cartaLocalizada(cartaId)?.card.attacks?.[indiceCarta ?? atkIdx];
      // Efeito não suportado não bloqueia: libera o dano base, com aviso.
      const parcial = attackPartialInfo(state, inst, atkIdx);
      const pagavel = canPayCostInst(state, inst, attackCost(state, inst, atkIdx));
      const bloqueado = Boolean(attackBlockReason(state, 0, inst, atkIdx));
      const usavel = pagavel && !primeiro && !impedido && !bloqueado;
      // Prévia de dano (v0.11.6): só Ativo dele, turno dele e ataque
      // usável — quanto causará, com Fraqueza/Resistência/prevenção
      // do motor, inclusive 0; Banco por alvo; moeda/escolha vira
      // faixa (mín–máx), sem número inventado.
      let previaHtml = '';
      if (usavel) {
        const previa = preverDanoAtaque(state, 0, atkIdx);
        const faixa = (f) => (f.min === f.max ? `${f.min}` : `${f.min}–${f.max}`);
        if (previa?.dependeEscolha) {
          previaHtml = `<span class="ataque-previa">${esc(tr('danoDependeEscolha'))}</span>`;
        } else if (previa) {
          previaHtml = `<span class="ataque-previa">${esc(tr('danoPrevisto', { n: faixa(previa.ativo) }))}</span>` +
            previa.banco.map((b) =>
              `<span class="ataque-previa banco">${esc(tr('danoPrevistoBanco',
                { carta: nomeCarta(b.carta), n: faixa(b) }))}</span>`).join('');
        }
      }
      partes.push(`<button class="botao acao-popup ataque-popup" data-popup-acao="ataque"
          data-valor="${atkIdx}" ${usavel ? '' : 'disabled'}>
        <span class="ataque-cabecalho">${energyCostHtml(atk.cost)}<strong>${esc(loc?.name || atk.name)}</strong>${atk.damage ? `<span class="ataque-dano">${esc(atk.damage)}</span>` : ''}</span>
        ${loc?.effect ? `<span class="ataque-efeito">${renderCardText(loc.effect)}</span>` : ''}
        ${previaHtml}
        ${parcial ? `<span class="ataque-efeito aviso-parcial">${iconeHtml('alerta')} ${esc(tr(parcial.semDano ? 'ataqueParcialSemDano' : 'ataqueParcialDano'))}</span>` : ''}
      </button>`);
    });
    if (eu.banco.length) {
      const custo = retreatCost(state, inst);
      // Unidades, não cartas: Energia que vale 2/3 paga recuo 2/3
      // sozinha e Grama Básica dobrada pelo Wild Growth vale 2
      // (c12; mesma conta do motor).
      const unidadesRecuo = unidadesEnergiaAnexadas(state, inst);
      const podeRecuar = !eu.recuoUsado && Number.isFinite(custo) &&
        unidadesRecuo >= custo &&
        !(inst.naoPodeRecuarAte >= state.contagemTurnos) &&
        !(inst.condicoes.envenenado && (eu.efeitosJogador || [])
          .some((e) => e.tipo === 'envenenadosNaoRecuam' &&
            e.expiraContagem >= state.contagemTurnos)) &&
        !inst.condicoes.adormecido && !inst.condicoes.paralisado;
      partes.push(`<button class="botao acao-popup" data-popup-acao="modo-recuar"
        ${podeRecuar ? '' : 'disabled'}>${esc(tr('recuar'))} (${esc(tr('custoRecuo'))}: ${Number.isFinite(custo) ? custo : '—'})</button>`);
    }
    return `<div class="acoes-popup">${partes.join('')}</div>`;
  }
  return '';
}

function detalheCarta(idBruto, inst = null, contexto = null, opcoes = {}) {
  if (!opcoes.preservarScroll) popupColecaoMudou = false;
  const id = BASIC_ENERGY_CATALOG_ID[idBruto] || idBruto;
  const loc = cartaLocalizada(id);
  if (!loc) return;
  const c = loc.card;
  const ehPokemon = Boolean(c.hp) || /pok/i.test(c.category || '');
  const ataques = (c.attacks || []).map((a) =>
    `<li>${energyCostHtml(a.cost)}<strong>${esc(a.name)}</strong>${a.damage ? ` — ${esc(a.damage)}` : ''}${a.effect ? `<br>${renderCardText(a.effect)}` : ''}</li>`).join('');
  // Habilidade como botão (v0.11.6): no pop-up da batalha, a
  // descrição da habilidade é o botão, igual ao do ataque — clicar
  // usa a habilidade quando usável; não usável/passiva continua
  // legível, apagada e sem ação. Fora da batalha (catálogo etc.),
  // leitura normal.
  const contextoBatalhaHab = Boolean(batalha && contexto &&
    ['campo', 'ativo', 'mao'].includes(contexto.tipo));
  const habilidades = (c.abilities || []).map((a, habIdx) => {
    const conteudo = `${a.type ? `<span class="habilidade-tipo">${esc(a.type)}</span> ` : ''}<strong>${esc(a.name)}</strong>${a.effect ? `<br>${renderCardText(a.effect)}` : ''}`;
    if (!contextoBatalhaHab) return `<li>${conteudo}</li>`;
    const { state } = batalha;
    const eu = state.jogadores[0];
    const meuTurnoHab = state.fase === 'jogando' &&
      state.jogadorAtual === 0 && !escolhaObrigatoria() &&
      !batalha.iaJogando && !batalha.modoAlvo && !aguardandoAnimacao();
    const defHab = habilidadesDef(state, id)[habIdx];
    const meuPokemon = Boolean(inst &&
      [eu.ativo, ...eu.banco].filter(Boolean)
        .some((x) => x.uid === inst.uid));
    let acaoHab = null;
    let usavelHab = false;
    if (defHab?.tipo === 'ativada' && meuPokemon &&
        (contexto.tipo === 'campo' || contexto.tipo === 'ativo')) {
      acaoHab = `data-popup-acao="habilidade" data-valor="${habIdx}"`;
      usavelHab = meuTurnoHab && abilityUsable(state, 0, inst, habIdx);
    } else if (defHab?.tipo === 'naMao' && contexto.tipo === 'mao') {
      acaoHab = 'data-popup-acao="mao-zona" data-valor="banco"';
      usavelHab = meuTurnoHab &&
        alvosValidos(contexto.idx).zonas.has('banco');
    }
    return `<li><button class="botao acao-popup ataque-popup habilidade-popup"
      ${acaoHab || ''} ${usavelHab ? '' : 'disabled'}>${conteudo}</button></li>`;
  }).join('');
  // Texto do efeito: catálogo (Pokémon/Energia especial) ou mapa de
  // Treinadores da v0.3 (o catálogo não traz effect de Treinador).
  const textoEfeito = c.effect || textoTreinador(id);
  const naoSuportado = semSuporte(id);
  const tipos = (c.types || []).map((tipo) =>
    `${energySymbolHtml(tipo)} ${esc(tipo)}`).join(' ');
  const fraqueza = (c.weaknesses || []).map((w) =>
    `${energySymbolHtml(w.type)} ${esc(w.value || '')}`).join(' ');
  const resistencia = (c.resistances || []).map((r) =>
    `${energySymbolHtml(r.type)} ${esc(r.value || '')}`).join(' ');
  const recuo = ehPokemon
    ? (c.retreat ? energyCostHtml(Array(c.retreat).fill('Colorless')) : '0') : '';
  const metaPartes = [id, c.category, c.trainerType || c.stage, textoRaridade(c)]
    .filter(Boolean).map(esc).join(' • ');
  const acoes = acoesPopupHtml(id, inst, contexto);
  // Vender/desejar/proteger no pop-up de leitura (v0.13.2): só
  // fora da batalha (catálogo, coleção, rival, competitiva...).
  const acoesColecao = (!contexto ||
    ['variante', 'leitura'].includes(contexto.tipo))
    ? acoesColecaoHtml(id) : '';
  // Com ações de ataque no pop-up, a lista de ataques da leitura vira
  // os próprios botões (sem duplicar).
  const ataquesNaLeitura = ataques && !(contexto?.tipo === 'ativo' && acoes);
  const estadoPartes = inst ? [
    inst.dano ? `<span>${esc(tr('danoRecebido', { n: inst.dano }))}</span>` : '',
    inst.energias.length ? `<span>${esc(tr('energiasAnexadas'))}:
      ${inst.energias.map((e) => energySymbolHtml(e.tipo)).join('')}</span>` : '',
    ...(inst ? ferramentasDe(inst).map((fid) =>
      `<span>${esc(tr('ferramentaEquipada'))}: <strong>${esc(nomeCarta(fid))}</strong></span>`) : []),
    ...Object.keys(inst.condicoes).map((cond) =>
      `<span class="condicao">${esc(tr(`cond_${cond}`))}</span>`),
  ].filter(Boolean) : [];
  abrirModal(`
    ${imagemCarta(c, 'high') ? `<span class="carta-imagem-wrap"><img class="carta-imagem" src="${esc(imagemCarta(c, 'high'))}" alt="${esc(c.name)}">${brilhoHtml(contexto?.variante)}</span>` : ''}
    <div class="detalhes">
      <h2>${esc(c.name)} ${seloDaCarta(c)}</h2>
      <p class="meta">${metaPartes}</p>
      ${ehPokemon ? `<p class="popup-linha"><strong>${esc(tr('hp'))}:</strong>
        ${inst && batalha ? `${hpMaxMotor(batalha.state, inst) - inst.dano}/${hpMaxMotor(batalha.state, inst)}` : (c.hp || '')}
        ${tipos ? ` • ${tipos}` : ''}</p>` : ''}
      ${!ehPokemon && tipos ? `<p class="popup-linha">${tipos}</p>` : ''}
      ${estadoPartes.length
        ? `<div class="popup-estado">${estadoPartes.join('')}</div>` : ''}
      ${habilidades ? `<h3>${esc(tr('abilities'))}</h3><ul class="popup-lista">${habilidades}</ul>` : ''}
      ${textoEfeito ? `<h3>${esc(tr('efeitoDaCarta'))}</h3><p class="popup-efeito">${renderCardText(textoEfeito)}</p>` : ''}
      ${ataquesNaLeitura ? `<h3>${esc(tr(ehPokemon ? 'attacks' : 'efeitoDaCarta'))}</h3><ul class="popup-lista">${ataques}</ul>` : ''}
      ${ehPokemon ? `<p class="popup-linha popup-frr">
        <span><strong>${esc(tr('fraqueza'))}:</strong> ${fraqueza || '—'}</span>
        <span><strong>${esc(tr('resistencia'))}:</strong> ${resistencia || '—'}</span>
        <span><strong>${esc(tr('custoRecuo'))}:</strong> ${recuo}</span>
      </p>` : ''}
      ${naoSuportado ? `<p class="aviso popup-nao-suportado">${iconeHtml('alerta')} ${esc(tr('efeitoNaoSuportado'))}</p>` : ''}
      ${acoes}
      ${acoesColecao}
      <div class="popup-rodape">
        ${contexto?.tipo === 'descarte'
          ? `<button class="botao" id="voltar-descarte">${esc(tr('voltarAoDescarte'))}</button>` : ''}
        ${contexto?.tipo === 'zonaPerdida'
          ? `<button class="botao" id="voltar-zona-perdida">${esc(tr('voltar'))}</button>` : ''}
        ${contexto?.tipo === 'reveladas'
          ? `<button class="botao" id="voltar-reveladas">${esc(tr('voltar'))}</button>` : ''}
        <button class="botao" id="fechar-modal">${esc(tr(contexto?.tipo === 'busca' ? 'voltarEscolha' : 'close'))}</button>
      </div>
    </div>`, 'popup-carta',
    contexto?.tipo === 'reveladas'
      ? () => contexto.voltarReveladas?.() : null, opcoes);
  if (contexto?.tipo === 'busca') {
    // Leitura SOBRE a escolha obrigatória: a tela de escolha continua
    // aberta atrás, com as seleções intactas; fechar só tira a leitura.
    const modal = document.getElementById('modal');
    modal.classList.add('sobre-escolha');
    modal.onclick = (e) => { if (e.target === modal) fecharModal(); };
    document.onkeydown = (e) => { if (e.key === 'Escape') fecharModal(); };
  }
  if (acoesColecao) {
    ligarAcoesColecao(document.getElementById('modal'), () => {
      popupColecaoMudou = true;
      // Mesmo pop-up redesenhado: posição de leitura preservada.
      detalheCarta(id, inst, contexto, { preservarScroll: true });
    });
  }
  document.getElementById('fechar-modal').onclick = () => {
    const mudouColecao = popupColecaoMudou;
    if (contexto?.voltarPacote && ultimoPacote) {
      popupColecaoMudou = false;
      // Volta ao pacote aberto (v0.15.1) na posição em que estava
      // antes de ler a carta (v0.16.1) — pacote novo é que abre
      // no topo.
      abrirModalPacoteAberto(
        { restaurarScroll: contexto.scrollVolta || null });
      return;
    }
    if (contexto?.tipo === 'reveladas') {
      contexto.voltarReveladas?.();
      return;
    }
    fecharModal();
    if (contexto?.tipo === 'busca') return; // volta à escolha como estava
    if (batalha && telaAtual === 'batalha') {
      batalha.selecaoMao = null;
      telaBatalha();
    } else if (mudouColecao) {
      // Vendeu/desejou/protegeu no pop-up: a tela atrás atualiza.
      irPara(telaAtual);
    }
  };
  document.getElementById('voltar-descarte')?.addEventListener('click', () =>
    abrirDescarte(contexto.dono,
      { restaurarScroll: contexto.scrollVolta || null }));
  document.getElementById('voltar-zona-perdida')?.addEventListener('click', () =>
    abrirZonaPerdida(contexto.dono,
      { restaurarScroll: contexto.scrollVolta || null }));
  document.getElementById('voltar-reveladas')?.addEventListener('click',
    () => contexto.voltarReveladas?.());
  document.querySelectorAll('[data-popup-acao]').forEach((b) =>
    b.addEventListener('click', async () => {
      const acao = b.dataset.popupAcao;
      const valor = b.dataset.valor;
      if (acao === 'mao-zona') await executarCartaMao(contexto.idx, null, valor);
      else if (acao === 'modo-alvo') {
        // Fecha o pop-up e escolhe o alvo na mesa, com os válidos
        // destacados e opção de cancelar sem custo.
        const alvos = alvosValidos(contexto.idx);
        batalha.modoAlvo = {
          tipo: 'mao', idx: contexto.idx, uids: [...alvos.uids],
          titulo: tr('escolhaAlvoCarta', { carta: nomeCarta(id) }),
          texto: tr('escolhaAlvoCarta', { carta: nomeCarta(id) }),
        };
        batalha.selecaoMao = null;
        fecharModal();
        telaBatalha();
      } else if (acao === 'modo-recuar') {
        batalha.modoAlvo = {
          tipo: 'recuar',
          uids: batalha.state.jogadores[0].banco.map((b) => b.uid),
          titulo: tr('escolhaRecuar'),
          texto: tr('escolhaRecuar'),
        };
        fecharModal();
        telaBatalha();
      }
      else if (acao === 'promover') {
        fecharModal();
        if (resolvePending(batalha.state, valor).ok) await aposAcaoBatalha();
        else telaBatalha();
      }
      else if (acao === 'ataque') await executarAtaque(Number(valor));
      else if (acao === 'habilidade') await executarHabilidade(inst.uid, Number(valor));
      else if (acao === 'usar-estadio') await executarEstadio();
      else if (acao === 'descartar-fossil') {
        if (discardFossil(batalha.state, 0, inst.uid).ok) await aposAcaoBatalha();
        else { fecharModal(); telaBatalha(); }
      }
      else if (acao === 'recuar') {
        fecharModal();
        await executarRecuo(valor);
      }
    }));
}


// ---------- Catálogo (layout do construtor, v0.11.4) ----------
// Mesma grade, busca, filtros e leitura ao clicar do editor de deck,
// sem a coluna da direita com a lista do deck — a grade ocupa a
// largura toda. Dois modos na mesma tela: 'geral' (todas as cartas,
// selo com quantas o jogador possui) e 'rival' (só as que o rival
// possui — inventário + excedentes —, somente leitura).
function colecaoDoRival() {
  const rival = carreiraAtual?.dados.carreira.rival;
  const mesclada = {};
  for (const fonte of [rival?.inventario, rival?.excedentes]) {
    const norm = normalizeCollection(fonte || {});
    for (const [id, e] of Object.entries(norm)) {
      const atual = mesclada[id] ||
        (mesclada[id] = { normal: 0, reverse: 0, foil: 0, favorito: false });
      atual.normal += e.normal || 0;
      atual.reverse += e.reverse || 0;
      atual.foil += e.foil || 0;
    }
  }
  return mesclada;
}
async function telaCatalogo() {
  await garantirCatalogos();
  if (telaAtual !== 'catalogo') return;
  const doRival = catalogoModo === 'rival';
  if (doRival && !carreiraAtual) return irPara('carreira');
  const colecaoFonte = doRival ? colecaoDoRival()
    : normalizeCollection(carreiraAtual?.dados.colecao || {});
  if (!filtrosCatalogo) {
    // Catálogo nasce em Padrão (v0.11.7); Expandido mostra tudo.
    // A coleção do rival é a mesma tela/estado, então nasce igual.
    filtrosCatalogo = {
      busca: '', formato: 'padrao', soPossuidas: false, colecao: 'todas',
      tipo: 'todos', categoria: 'todas', raridade: 'todas',
      ordem: 'padrao',
    };
  }
  const f = filtrosCatalogo;
  // Formato inválido volta p/ Padrão.
  f.formato = normalizarFiltroFormato(f.formato);
  // Na coleção do rival, só as dele — sempre, sem depender do filtro.
  const filtros = { ...f, soPossuidas: doRival || f.soPossuidas };
  const todas = Object.keys(catalogs.en || {}).map((id) => ({
    id, card: catalogs.en[id], nome: nomeCarta(id),
    // Energia Básica é grátis (∞) no catálogo geral; na coleção do
    // rival só entra o que ele de fato possui.
    possuidas: ENERGIAS_BASICAS.includes(id) && !doRival
      ? Infinity : collectionCount(colecaoFonte, id),
    noDeck: 0,
  }));
  // Filtro de tipo dinâmico por formato (v0.11.3): Fada só aparece
  // onde houver carta Fada legal (Expandido com a clássica).
  const tipos = tiposPresentes(catalogs.en, f.formato);
  if (f.tipo !== 'todos' && !tipos.includes(f.tipo)) f.tipo = 'todos';
  const filtradas = filtrarCartasEditor(todas, filtros)
    // O filtro "só possuídas" do construtor sempre mantém Energia
    // Básica; na coleção do rival, só o que ele possui de verdade.
    .filter((c) => !doRival || c.possuidas > 0);
  const valoresUnicos = (campo) => [...new Set(todas
    .map((c) => c.card[campo]).filter(Boolean))].sort();
  const varianteFonte = (id) => {
    const e = colecaoFonte[id];
    if (!e || typeof e !== 'object') return 'normal';
    if (e.foil > 0) return 'foil';
    if (e.reverse > 0) return 'reverse';
    return 'normal';
  };
  const desejadas = desejadasAtual();
  const tileHtml = ({ id, nome, possuidas }) => {
    const loc = cartaLocalizada(id)?.card;
    const img = imagemCarta(loc, 'low');
    const ehBasica = ENERGIAS_BASICAS.includes(id);
    const variante = varianteFonte(id);
    return `<div class="editor-tile catalogo-tile ${!ehBasica && !(possuidas > 0) ? 'nao-possui' : ''} ${desejadas.todas.has(id) ? 'carta-desejada' : ''}"
        data-catalogo-carta="${esc(id)}" data-variante="${esc(variante)}">
      <span class="editor-selo-qtd">×${ehBasica ? '∞' : possuidas}</span>
      ${seloSemSuporteHtml(id)}
      ${img ? `<span class="editor-tile-img-wrap"><img loading="lazy" src="${esc(img)}" alt="${esc(nome)}" draggable="false">${brilhoHtml(variante)}${iconesCartaHtml(id, desejadas, { cadeado: !doRival })}</span>`
        : `<div class="editor-tile-sem-img">${esc(nome)}</div>`}
      <div class="catalogo-tile-rodape">
        <span class="catalogo-tile-nome">${esc(nome)}</span>
        <span class="meta">${esc(id)} • ${esc(textoRaridade(loc))}</span>
        ${loc ? seloDaCarta(loc) : ''}
      </div>
    </div>`;
  };
  const nomeRival = profile.configuracoes.nomeRival;
  desenharApp(`<div class="catalogo">
    <div class="construtor-principal">
      <div class="construtor-cabecalho">
        <button class="botao" id="voltar-catalogo">← ${esc(tr('voltar'))}</button>
        <h2>${esc(doRival
          ? tr('colecaoDoRival', { nome: nomeRival }) : tr('navCatalog'))}</h2>
        <span class="aviso">${esc(tr('cartasCatalogo', { n: filtradas.length }))}</span>
        <span class="construtor-cabecalho-acoes">${botaoFiltrosHtml()}</span>
      </div>
      <div class="construtor-filtros${classeFiltrosMobile()}">
        <input type="search" id="busca-catalogo" placeholder="${esc(tr('buscarNomeCarta'))}"
          value="${esc(f.busca)}">
        <span class="editor-formato" role="group" aria-label="${esc(tr('format'))}">
          <button class="botao mini ${f.formato === 'padrao' ? 'destaque' : ''}"
            data-formato-catalogo="padrao">${esc(tr('formatStandard'))}</button>
          <button class="botao mini ${f.formato === 'expandido' ? 'destaque' : ''}"
            data-formato-catalogo="expandido">${esc(tr('formatExpanded'))}</button>
        </span>
        <label class="editor-check"><input type="checkbox" id="so-possuidas-catalogo"
          ${filtros.soPossuidas ? 'checked' : ''} ${doRival ? 'disabled' : ''}> ${esc(tr('soPossuidas'))}</label>
        <label class="editor-select">${esc(tr('filtroCategoria'))}:
          <select id="categoria-catalogo"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesFiltroHtml(valoresUnicos('category'), f.categoria, rotuloCategoriaFiltro)}</select></label>
        <label class="editor-select">${esc(tr('filtroTipo'))}:
          <select id="tipo-catalogo"><option value="todos">${esc(tr('filtroTodos'))}</option>
            ${opcoesFiltroHtml(tipos, f.tipo, rotuloTipo)}</select></label>
        <label class="editor-select">${esc(tr('filtroColecao'))}:
          <select id="colecao-catalogo"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${[...colecoes].sort((a, b) => nomeColecao(a.id).localeCompare(nomeColecao(b.id), lang())).map((c) => `<option value="${esc(c.id)}"
              ${f.colecao === c.id ? 'selected' : ''}>${esc(nomeColecao(c.id))}</option>`).join('')}
          </select></label>
        <label class="editor-select">${esc(tr('filtroRaridade'))}:
          <select id="raridade-catalogo"><option value="todas">${esc(tr('filtroTodas'))}</option>
            ${opcoesRaridadeHtml(valoresUnicos('rarity'), f.raridade)}</select></label>
        <label class="editor-select">${esc(tr('ordenar'))}:
          <select id="ordem-catalogo">
            ${[['padrao', 'ordemPadrao'], ['nome', 'ordemNome'], ['colecao', 'ordemColecao'], ['hp', 'ordemHp'],
               ['raridade', 'ordemRaridade'], ['possuidas', 'ordemPossuidas']]
              .sort((a, b) => tr(a[1]).localeCompare(tr(b[1]), lang()))
              .map(([valor, chave]) => `<option value="${valor}"
                ${f.ordem === valor ? 'selected' : ''}>${esc(tr(chave))}</option>`).join('')}
          </select></label>
      </div>
      <div class="editor-grade" id="catalogo-grade">
        ${filtradas.length > 600
          ? `<p class="aviso">${esc(tr('mostrandoPrimeiras', { n: 600, total: filtradas.length }))}</p>` : ''}
        ${filtradas.slice(0, 600).map(tileHtml).join('') ||
          `<p class="aviso">${esc(tr('noCardsFound'))}</p>`}
      </div>
    </div>
  </div>`);
  ligarBotaoFiltros();
  document.getElementById('voltar-catalogo').onclick = () =>
    irPara(doRival ? 'rival' : 'carreira');
  const busca = document.getElementById('busca-catalogo');
  busca.addEventListener('input', () => {
    f.busca = busca.value;
    telaCatalogo();
    const b = document.getElementById('busca-catalogo');
    b.focus({ preventScroll: true });
    b.setSelectionRange(b.value.length, b.value.length);
  });
  app.querySelectorAll('[data-formato-catalogo]').forEach((b) =>
    b.addEventListener('click', () => {
      f.formato = b.dataset.formatoCatalogo;
      telaCatalogo();
    }));
  document.getElementById('so-possuidas-catalogo')
    .addEventListener('change', (e) => {
      f.soPossuidas = e.target.checked;
      telaCatalogo();
    });
  for (const [idEl, chave] of [['ordem-catalogo', 'ordem'],
      ['colecao-catalogo', 'colecao'], ['tipo-catalogo', 'tipo'],
      ['categoria-catalogo', 'categoria'],
      ['raridade-catalogo', 'raridade']]) {
    document.getElementById(idEl).addEventListener('change', (e) => {
      // Categoria Treinador/Energia zera o Tipo p/ Todos (v0.11.5);
      // tipo diferente de Todos força categoria Pokémon (v0.14.2).
      // Vale também na coleção do rival (mesma tela/filtros).
      if (chave === 'categoria') {
        aplicarMudancaCategoriaFiltro(f, e.target.value);
      } else if (chave === 'tipo') {
        aplicarMudancaTipoFiltro(f, e.target.value);
      } else f[chave] = e.target.value;
      telaCatalogo();
    });
  }
  // Leitura ao clicar, como no construtor (somente leitura aqui);
  // o coração marca/desmarca desejada sem abrir a leitura.
  app.querySelectorAll('[data-catalogo-carta]').forEach((el) =>
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      detalheCarta(el.dataset.catalogoCarta, null,
        { tipo: 'variante', variante: el.dataset.variante || 'normal' });
    }));
  ligarCoracoes(() => telaCatalogo());
  ligarCadeados(() => telaCatalogo());
}

// ---------- Atualização do jogo (executável) ----------
// Só no desktop com a rota 'atualizacao' do shell (que ele
// só anuncia com update.exe ao lado do Jogo.exe): ele verifica,
// baixa e aplica; a página decide pelo modo gravado no perfil
// (nunca/perguntar/automática = manual/avisar/automático no
// shell). Ao abrir quem verifica é o shell, uma vez — a página
// só acompanha o estado pelo GET /api/atualizacao (sem segundo
// check): 'nunca' nem acompanha, 'perguntar' mostra o modal se
// houver versão nova, 'automatica' manda aplicar direto, sem
// perguntar (o shell também aplica sozinho logo na abertura;
// estado 'atualizando' é ele já fazendo isso). Falha ao abrir é
// silenciosa (sem internet não vira aviso a cada abertura). O
// botão manual das Configurações dispara o POST
// /api/atualizacao/check em qualquer modo — inclusive 'nunca'.
// Achando versão nova, 'automatica' aplica direto, sem
// perguntar (também no manual); 'nunca'/'perguntar' mostram
// o modal e o POST /api/atualizacao/start só vai depois dele.
function configAtualizacaoVisivel() {
  return mostrarConfigAtualizacao(platform,
    shellTemRotaAtualizacao());
}
async function aplicarAtualizacaoJogo() {
  avisoAtualizacao = tr('atualizacaoAplicando');
  mostrarFeedback(avisoAtualizacao);
  if (telaAtual === 'configuracoes') telaConfiguracoes();
  try {
    await aplicarAtualizacao(platform);
    // Começou: o próprio shell baixa/aplica os arquivos de
    // jogo/ e reinicia o Jogo.exe no fim (a página morre no
    // reinício). Se em vez disso o estado virar 'erro' ou
    // 'manual', o jogo continua aberto e o aviso conta.
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const estado = await estadoAtualizacao(platform)
        .catch(() => null);
      if (!estado || estado.estado === 'atualizando') continue;
      if (estado.estado === 'erro') {
        avisoAtualizacao = tr('atualizacaoJogoFalhou');
        mostrarFeedback(avisoAtualizacao);
        if (telaAtual === 'configuracoes') telaConfiguracoes();
      } else if (estado.estado === 'manual') {
        avisoAtualizacao = '';
        if (telaAtual === 'configuracoes') telaConfiguracoes();
        perguntarAtualizacaoManual(estado);
      }
      return;
    }
  } catch {
    avisoAtualizacao = tr('atualizacaoJogoFalhou');
    mostrarFeedback(avisoAtualizacao);
    if (telaAtual === 'configuracoes') telaConfiguracoes();
  }
}
// Versão nova que exige executável novo: o jogo não troca o
// próprio Jogo.exe sozinho. Modal explica a etapa manual e o
// botão abre a página da release no navegador (no WebView2,
// link externo abre fora do jogo); cancelar só fecha.
function perguntarAtualizacaoManual(resultado) {
  mostrarModalConfirmar({
    titulo: tr('atualizacaoDisponivelTitulo'),
    texto: tr('atualizacaoManualTexto',
      { versao: formatarVersaoAtualizacao(
        resultado?.versaoDisponivel) }),
    botao: tr('atualizacaoBaixarManual'),
    aoConfirmar: () => {
      window.open(
        'https://github.com/GuinSpace/PokeTCGuin/releases/latest',
        '_blank', 'noopener');
    },
  });
}
function perguntarAtualizacao(resultado) {
  mostrarModalConfirmar({
    titulo: tr('atualizacaoDisponivelTitulo'),
    texto: tr('atualizacaoDisponivelTexto',
      { versao: formatarVersaoAtualizacao(
        resultado?.versaoDisponivel) }),
    botao: tr('atualizacaoAtualizarAgora'),
    aoConfirmar: () => aplicarAtualizacaoJogo(),
  });
}
async function verificarAtualizacaoJogo({ manual = false } = {}) {
  if (!configAtualizacaoVisivel() || verificandoAtualizacao) return;
  const modo = normalizarModoAtualizacao(
    profile.configuracoes.atualizacao);
  if (!manual) {
    // Boot: acompanha uma vez só, e 'nunca' nem isso (o shell
    // também não verifica nesse modo).
    if (atualizacaoBootAcompanhada || modo === 'nunca') return;
    atualizacaoBootAcompanhada = true;
  }
  verificandoAtualizacao = true;
  if (manual) {
    avisoAtualizacao = tr('atualizacaoVerificando');
    if (telaAtual === 'configuracoes') telaConfiguracoes();
  }
  let resultado = null;
  let falhou = false;
  try {
    // Manual dispara check novo; boot só espera o do shell.
    resultado = manual
      ? await verificarAtualizacao(platform)
      : await aguardarAtualizacaoAoAbrir(platform);
  } catch {
    falhou = true;
  }
  verificandoAtualizacao = false;
  if (falhou || resultado?.estado === 'erro') {
    if (manual) {
      avisoAtualizacao = tr('atualizacaoJogoFalhou');
      if (telaAtual === 'configuracoes') telaConfiguracoes();
    } else if (telaAtual === 'configuracoes') {
      telaConfiguracoes(); // libera o botão que estava ocupado
    }
    return;
  }
  if (resultado?.estado === 'atualizando') {
    // O shell já está atualizando (automático ao abrir): não
    // pergunta nem manda start de novo, só avisa.
    avisoAtualizacao = tr('atualizacaoAplicando');
    mostrarFeedback(avisoAtualizacao);
    if (telaAtual === 'configuracoes') telaConfiguracoes();
    return;
  }
  const decisao = decisaoAtualizacao({
    modo, manual, estado: resultado?.estado,
  });
  if (decisao === 'perguntar') {
    if (telaAtual === 'configuracoes') {
      avisoAtualizacao = '';
      telaConfiguracoes();
    }
    perguntarAtualizacao(resultado);
  } else if (decisao === 'manual') {
    // Executável novo necessário: explica a etapa manual,
    // sem aplicar nada (nem no modo automática).
    if (telaAtual === 'configuracoes') {
      avisoAtualizacao = '';
      telaConfiguracoes();
    }
    perguntarAtualizacaoManual(resultado);
  } else if (decisao === 'aplicar') {
    // 'automatica' (ao abrir ou no botão manual): sem modal.
    await aplicarAtualizacaoJogo();
  } else if (manual) {
    avisoAtualizacao = tr('atualizacaoJaAtualizado');
    if (telaAtual === 'configuracoes') telaConfiguracoes();
  } else if (telaAtual === 'configuracoes') {
    telaConfiguracoes(); // libera o botão que estava ocupado
  }
}

// ---------- Configurações ----------
function telaConfiguracoes() {
  const cfg = profile.configuracoes;
  // A grade da moeda é preenchida DEPOIS do desenharApp (v0.16.2):
  // a restauração de scroll dele rodava com a grade vazia e a
  // posição se perdia (Salvar voltava a grade ao topo). Guarda
  // grade + painel antes e devolve depois de preencher.
  const jaNasConfiguracoes =
    Boolean(document.getElementById('moeda-grade'));
  const scrollGradeAntes = jaNasConfiguracoes
    ? document.getElementById('moeda-grade').scrollTop : 0;
  const scrollPainelAntes = jaNasConfiguracoes
    ? (app.querySelector('.painel')?.scrollTop || 0) : 0;
  // Blocos por plataforma (v0.16.3): janela/tela só no executável
  // Windows (shell novo, rota 'janela'); box de instalação PWA só
  // na web instalável (convite do navegador ou Safari do iOS).
  // Fora disso, nem o bloco aparece — nada de botão inútil.
  const janela = normalizarConfigJanela(cfg.janela);
  cfg.janela = janela;
  const blocoJanela = configJanelaVisivel()
    ? `<div class="config-janela">
      <h3>${esc(tr('janelaTitulo'))}</h3>
      <label for="janela-tamanho">${esc(tr('janelaTamanho'))}</label>
      <select id="janela-tamanho" ${janela.telaCheiaAoAbrir || janela.maximizadaAoAbrir ? 'disabled' : ''}>
        ${TAMANHOS_JANELA.map((t) => `<option value="${t.largura}x${t.altura}"
          ${t.largura === janela.largura && t.altura === janela.altura ? 'selected' : ''}>${t.largura} × ${t.altura}</option>`).join('')}
      </select>
      <label class="config-opcao"><input type="checkbox" id="janela-tela-cheia"
        ${janela.telaCheiaAoAbrir ? 'checked' : ''}>
        ${esc(tr('janelaTelaCheiaAoAbrir'))}</label>
      <label class="config-opcao"><input type="checkbox" id="janela-maximizada"
        ${janela.maximizadaAoAbrir ? 'checked' : ''}
        ${janela.telaCheiaAoAbrir ? 'disabled' : ''}>
        ${esc(tr('janelaMaximizadaAoAbrir'))}</label>
    </div>` : '';
  // Atualização do jogo: só no desktop com a rota
  // 'atualizacao' do shell, anunciada só com update.exe ao
  // lado do Jogo.exe (sem ele, na web/PWA e em shell antigo
  // o bloco nem aparece). Rádio grava sozinho no perfil, igual
  // aos outros campos; o botão verifica na hora.
  const modoAtualizacao = normalizarModoAtualizacao(cfg.atualizacao);
  cfg.atualizacao = modoAtualizacao;
  const rotuloModoAtualizacao = {
    nunca: 'atualizacaoNunca',
    perguntar: 'atualizacaoPerguntar',
    automatica: 'atualizacaoAutomatica',
  };
  const blocoAtualizacao = configAtualizacaoVisivel()
    ? `<div class="config-atualizacao">
      <h3>${esc(tr('atualizacaoJogoTitulo'))}</h3>
      ${MODOS_ATUALIZACAO.map((modo) =>
        `<label class="config-opcao"><input type="radio"
          name="atualizacao-modo" value="${modo}"
          ${modo === modoAtualizacao ? 'checked' : ''}>
          ${esc(tr(rotuloModoAtualizacao[modo]))}</label>`).join('')}
      <button type="button" class="botao" id="atualizacao-verificar"
        ${verificandoAtualizacao ? 'disabled' : ''}>${esc(tr(
          verificandoAtualizacao ? 'atualizacaoVerificando'
            : 'atualizacaoVerificarAgora'))}</button>
      ${avisoAtualizacao
        ? `<p class="aviso" role="status">${esc(avisoAtualizacao)}</p>`
        : ''}
    </div>` : '';
  const estadoPwa = estadoBoxPwa({
    platform,
    standalone: estaStandalone(
      window.matchMedia?.('(display-mode: standalone)').matches,
      navigator.standalone),
    temConvite: Boolean(conviteInstalacao),
    iosSafari: ehIosSafari(navigator.userAgent,
      navigator.maxTouchPoints),
  });
  const blocoPwa = estadoPwa ? `<div class="config-aplicativo">
      <h3>${esc(tr('jogarComoAplicativo'))}</h3>
      ${estadoPwa === 'convite'
        ? `<button type="button" class="botao destaque" id="instalar-app">
            ${iconeHtml('baixar')} ${esc(tr('instalar'))}</button>`
        : `<p class="aviso">${esc(tr('instalarIos'))}</p>`}
    </div>` : '';
  desenharApp(`<div class="painel"><h2>${esc(tr('settingsTitle'))}</h2>
    <label for="lingua">${esc(tr('gameLanguage'))}</label>
    <select id="lingua">
      ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === cfg.lingua ? 'selected' : ''}>${l.label}</option>`).join('')}
    </select>
    <label for="nome-jogador">${esc(tr('playerName'))}</label>
    <input type="text" id="nome-jogador" value="${esc(nomeJogador())}" maxlength="40"
      ${carreiraAtual ? '' : 'disabled'}>
    <label for="nome-rival">${esc(tr('rivalName'))}</label>
    <input type="text" id="nome-rival" value="${esc(cfg.nomeRival)}" maxlength="40">
    <div class="moeda-config">
      <div class="moeda-config-cabecalho">
        <h3>${esc(tr('pokemonMoedaTitulo'))}</h3>
        <div class="moeda-previa">
          <figure><span class="moeda-previa-face" id="moeda-previa-cara">${
            moedaFaceHtml(true, sortearMoedaPartida())}</span>
            <figcaption>${esc(tr('cara'))}</figcaption></figure>
          <figure><span class="moeda-previa-face">${moedaFaceHtml(false)}</span>
            <figcaption>${esc(tr('coroa'))}</figcaption></figure>
        </div>
      </div>
      <div class="moeda-config-opcoes">
        <button type="button" class="botao" id="moeda-marcar-todas">
          ${esc(tr('moedaMarcarTodas'))}</button>
        <button type="button" class="botao" id="moeda-desmarcar-todas">
          ${esc(tr('moedaDesmarcarTodas'))}</button>
        <label class="botao" style="margin:0">${esc(tr('moedaAdicionarImagem'))}
          <input type="file" id="moeda-adicionar" accept="image/*" hidden></label>
        <input type="search" id="busca-moeda" placeholder="${esc(tr('buscarPokemon'))}"
          value="${esc(buscaMoeda)}">
      </div>
      <p class="aviso">${esc(tr('escolhaPokemonMoeda', { n: moedasDoJogo().length }))}</p>
      <div class="moeda-grade" id="moeda-grade"></div>
    </div>
    <div style="margin-top:18px; display:flex; gap:10px; flex-wrap:wrap">
      ${carreiraAtual ? `<button class="botao" id="exportar">${esc(tr('exportarCarreira'))}</button>` : ''}
      <label class="botao" style="margin:0">${esc(tr('importarSave'))}
        <input type="file" id="importar" accept="application/json" hidden></label>
    </div>
    ${blocoJanela}
    ${blocoAtualizacao}
    ${blocoPwa}
    ${platform === 'desktop' ? '' : `<p class="aviso">${esc(tr('settingsNoteBrowser'))}</p>`}</div>`);

  const gradeMoeda = document.getElementById('moeda-grade');
  const salvarMoedas = () => persistirPerfil().catch(() => {});
  const atualizarPreviaMoeda = (face) => {
    document.getElementById('moeda-previa-cara').innerHTML =
      moedaFaceHtml(true, face || sortearMoedaPartida());
  };
  const desenharGradeMoeda = () => {
    const q = normalizarTextoBusca(buscaMoeda);
    const marcadas = new Set(
      normalizarSelecaoMoedas(cfg.moedasSelecionadas));
    // Trocar o conteúdo da grade (marcar/buscar) também não joga
    // a rolagem dela p/ o topo.
    const scrollGrade = gradeMoeda.scrollTop;
    gradeMoeda.innerHTML = moedasDoJogo()
      .filter((m) => !q || normalizarTextoBusca(m.nome).includes(q))
      .map((m) => `<label class="moeda-opcao ${marcadas.has(m.chave) ? 'selecionada' : ''}"
          title="${esc(m.nome)}">
          <input type="checkbox" data-moeda-chave="${esc(m.chave)}"
            ${marcadas.has(m.chave) ? 'checked' : ''}
            aria-label="${esc(m.nome)}">
          <img loading="lazy" src="${esc(m.imagem)}" alt="">
          <span>${esc(m.nome)}</span>
          ${m.personalizada ? `<button type="button" class="moeda-remover"
            data-moeda-remover="${esc(m.chave)}"
            title="${esc(tr('moedaRemoverImagem'))}"
            aria-label="${esc(tr('moedaRemoverImagem'))}">×</button>` : ''}
        </label>`).join('');
    gradeMoeda.querySelectorAll('[data-moeda-chave]').forEach((caixa) =>
      caixa.addEventListener('change', () => {
        const selecao = new Set(
          normalizarSelecaoMoedas(cfg.moedasSelecionadas));
        if (caixa.checked) selecao.add(caixa.dataset.moedaChave);
        else selecao.delete(caixa.dataset.moedaChave);
        cfg.moedasSelecionadas = [...selecao];
        caixa.closest('.moeda-opcao')?.classList.toggle(
          'selecionada', caixa.checked);
        atualizarPreviaMoeda(caixa.checked
          ? moedasDoJogo().find((m) => m.chave === caixa.dataset.moedaChave)
          : null);
        salvarMoedas();
      }));
    gradeMoeda.querySelectorAll('[data-moeda-remover]').forEach((b) =>
      b.addEventListener('click', async (e) => {
        e.preventDefault();
        const resultado = removerMoedaPersonalizada(cfg,
          b.dataset.moedaRemover);
        cfg.moedasPersonalizadas = resultado.personalizadas;
        cfg.moedasSelecionadas = resultado.selecionadas;
        await salvarMoedas();
        if (telaAtual === 'configuracoes') telaConfiguracoes();
      }));
    gradeMoeda.scrollTop = scrollGrade;
  };
  desenharGradeMoeda();
  gradeMoeda.scrollTop = scrollGradeAntes;
  const painelConfig = app.querySelector('.painel');
  if (painelConfig && scrollPainelAntes) {
    painelConfig.scrollTop = scrollPainelAntes;
  }
  document.getElementById('busca-moeda').addEventListener('input', (e) => {
    buscaMoeda = e.target.value;
    desenharGradeMoeda();
  });
  document.getElementById('moeda-marcar-todas')
    .addEventListener('click', () => {
      cfg.moedasSelecionadas = moedasDoJogo().map((m) => m.chave);
      desenharGradeMoeda();
      atualizarPreviaMoeda();
      salvarMoedas();
    });
  document.getElementById('moeda-desmarcar-todas')
    .addEventListener('click', () => {
      // Nenhuma marcada = aleatório entre todas.
      cfg.moedasSelecionadas = [];
      desenharGradeMoeda();
      atualizarPreviaMoeda();
      salvarMoedas();
    });
  document.getElementById('moeda-adicionar')
    .addEventListener('change', async (e) => {
      const arquivo = e.target.files?.[0];
      e.target.value = '';
      if (!arquivo) return;
      try {
        const imagem = await processarImagemMoeda(arquivo);
        const nome = arquivo.name.replace(/\.[^.]+$/, '').trim()
          || tr('moedaPersonalizada');
        const resultado = adicionarMoedaPersonalizada(cfg,
          moedasDoJogo(), {
            chave: `custom-${Date.now().toString(36)}-${
              Math.random().toString(36).slice(2, 8)}`,
            nome, imagem,
          });
        if (!resultado.adicionada) throw new Error('imagem');
        cfg.moedasPersonalizadas = resultado.personalizadas;
        cfg.moedasSelecionadas = resultado.selecionadas;
        await salvarMoedas();
        if (telaAtual === 'configuracoes') telaConfiguracoes();
      } catch {
        mostrarFeedback(tr('moedaImagemInvalida'));
      }
    });

  // Sem botão Salvar: cada campo grava sozinho ao mudar.
  document.getElementById('lingua').addEventListener('change', async (e) => {
    cfg.lingua = e.target.value;
    limparCacheTextoBusca();
    await carregarCatalogo(cfg.lingua);
    // Gravar falhar não pode deixar a tela na língua velha com a
    // configuração já trocada em memória (meio-termo preso).
    await persistirPerfil().catch(() => {});
    renderChrome();
    // Catálogo demorou e ele já saiu das Configurações: não
    // redesenha Configurações por cima da tela nova.
    if (telaAtual === 'configuracoes') telaConfiguracoes();
  });
  // Nome do jogador = nome da carreira atual, campo único nela:
  // digitar já renomeia e grava a carreira (debounce curto p/
  // não gravar a cada tecla); vazio só volta ao nome vigente ao
  // sair do campo, p/ não travar apagar e redigitar.
  let timerNomeJogador = null;
  const campoNomeJogador = document.getElementById('nome-jogador');
  campoNomeJogador.addEventListener('input', () => {
    if (!carreiraAtual) return;
    const novoNome = campoNomeJogador.value.trim();
    if (!novoNome) return;
    carreiraAtual.dados.nome = novoNome;
    clearTimeout(timerNomeJogador);
    timerNomeJogador = setTimeout(() => {
      persistirCarreira().catch(() => {});
      renderChrome();
    }, 400);
  });
  campoNomeJogador.addEventListener('change', async () => {
    if (!carreiraAtual) return;
    clearTimeout(timerNomeJogador);
    const novoNome = campoNomeJogador.value.trim() || nomeJogador();
    campoNomeJogador.value = novoNome;
    carreiraAtual.dados.nome = novoNome;
    await persistirCarreira().catch(() => {});
    renderChrome();
  });
  let timerNomeRival = null;
  const campoNomeRival = document.getElementById('nome-rival');
  campoNomeRival.addEventListener('input', () => {
    const novoNome = campoNomeRival.value.trim();
    if (!novoNome) return;
    cfg.nomeRival = novoNome;
    clearTimeout(timerNomeRival);
    timerNomeRival = setTimeout(() =>
      persistirPerfil().catch(() => {}), 400);
  });
  campoNomeRival.addEventListener('change', async () => {
    clearTimeout(timerNomeRival);
    cfg.nomeRival = campoNomeRival.value.trim()
      || tr('defaultRivalName');
    campoNomeRival.value = cfg.nomeRival;
    await persistirPerfil().catch(() => {});
  });
  document.getElementById('instalar-app')?.addEventListener('click',
    () => instalarAplicativo());
  // Rádio de atualização: grava sozinho no perfil (sem Salvar),
  // igual aos outros campos. O modo vale na próxima abertura;
  // verificar na hora é o botão, em qualquer modo.
  document.querySelectorAll('input[name="atualizacao-modo"]')
    .forEach((radio) => radio.addEventListener('change', () => {
      cfg.atualizacao = normalizarModoAtualizacao(radio.value);
      persistirPerfil().catch(() => {});
    }));
  document.getElementById('atualizacao-verificar')
    ?.addEventListener('click', () =>
      verificarAtualizacaoJogo({ manual: true }));
  // Janela do executável: mudar salva no perfil e espelha em
  // save/janela.json p/ o shell abrir assim na próxima vez;
  // tamanho também tenta aplicar já (janela de aplicativo aceita
  // resizeTo; aba comum ignora e vale na próxima abertura).
  const salvarJanela = async () => {
    const [largura, altura] = (document.getElementById('janela-tamanho')
      ?.value || '1280x720').split('x').map(Number);
    cfg.janela = normalizarConfigJanela({
      largura, altura,
      telaCheiaAoAbrir:
        document.getElementById('janela-tela-cheia')?.checked,
      maximizadaAoAbrir:
        document.getElementById('janela-maximizada')?.checked,
    });
    await persistirPerfil().catch(() => {});
    // aplicarAgora: o shell aplica na janela própria já
    // (tamanho/maximizada/tela cheia), não só na próxima abertura.
    await storeWindowConfig(platform, cfg.janela, true)
      .catch(() => {});
    if (telaAtual === 'configuracoes') {
      mostrarFeedback(tr('janelaSalva'));
      telaConfiguracoes();
    }
  };
  document.getElementById('janela-tamanho')?.addEventListener('change',
    async (e) => {
      const [largura, altura] = e.target.value.split('x').map(Number);
      try {
        window.resizeTo(largura, altura);
        window.moveTo(Math.max(0, (screen.availWidth - largura) / 2),
          Math.max(0, (screen.availHeight - altura) / 2));
      } catch { /* aba comum: vale na próxima abertura */ }
      await salvarJanela();
    });
  // Checkbox de tela cheia é o único controle (sem botão
  // separado): marcar entra em tela cheia AGORA e salva p/ as
  // próximas sessões; desmarcar sai agora e salva. O pedido vai
  // direto no gesto do clique (sem await antes, p/ o navegador
  // não recusar); se recusar, o checkbox volta ao estado real.
  document.getElementById('janela-tela-cheia')
    ?.addEventListener('change', async (e) => {
      const quer = e.target.checked;
      if (naJanelaWebView2()) {
        // Janela própria: quem entra/sai é a JANELA, pelo shell
        // (salvarJanela aplica na hora). A tela cheia da página
        // sozinha só cobria o WebView, sem mexer na janela.
        if (!quer && document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        e.target.checked = quer;
        await salvarJanela();
        sincronizarCheckboxTelaCheia();
        return;
      }
      try {
        if (quer && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else if (!quer && document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch { /* recusou: volta ao estado real abaixo */ }
      e.target.checked = telaCheiaAgora();
      await salvarJanela();
      sincronizarCheckboxTelaCheia();
    });
  document.getElementById('janela-maximizada')
    ?.addEventListener('change', salvarJanela);
  const exportar = document.getElementById('exportar');
  if (exportar) exportar.onclick = () => {
    exportJsonFile(carreiraAtual.dados, carreiraAtual.arquivo);
    mostrarFeedback(tr('arquivoExportado'));
  };
  document.getElementById('importar').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // mesmo arquivo de novo tem que disparar
    if (!file) return;
    try {
      if (arquivoImportacaoGrandeDemais(file)) {
        throw new Error('arquivo grande demais');
      }
      const raw = await importJsonFile(file);
      const dados = normalizarArquivoCarreira(raw);
      const errors = validateCareerFile(dados);
      if (!dados || errors.length) {
        mostrarModalAviso(tr('saveInvalido')); return;
      }
      const arquivo = uniqueCareerFilename(dados.nome, carreiras.map((c) => c.arquivo));
      const carreiraAnterior = carreiraAtual;
      const ultimaAnterior = profile.ultimaCarreira;
      carreiraAtual = { arquivo, dados };
      carreiras.push(carreiraAtual);
      profile.ultimaCarreira = arquivo;
      try {
        await persistirCarreira();
      } catch (e) {
        // Não gravou: desfaz o estado em memória, senão a
        // carreira "importada" existia só até fechar o jogo e
        // tentar de novo duplicava a entrada na lista.
        carreiras = carreiras.filter((c) => c.arquivo !== arquivo);
        carreiraAtual = carreiraAnterior;
        profile.ultimaCarreira = ultimaAnterior;
        throw e;
      }
      await persistirPerfil();
      await garantirCatalogos();
      await garantirDeckAtivoValido();
      renderChrome();
      irPara('carreira');
    } catch {
      mostrarModalAviso(tr('saveReadError'));
    }
  };
}

// Salva o deck em edição de verdade (save da Carreira) e atualiza a
// foto de comparação: depois disso sair do editor não pergunta nada.
async function salvarEditorDeck() {
  if (ehAutoDeck(editorDeck)) return null; // auto-deck não edita
  const dados = carreiraAtual.dados;
  editorDeck.nome = editorDeck.nome.trim() || tr('novoDeck');
  normalizarAutoDeck(editorDeck);
  // Deck inválido de regra só salva se NÃO for o deck ativo
  // (v0.11.3): ativo inválido nunca persiste — nem pelo botão, nem
  // pelo modal Salvar e sair, nem pelo teste. Retorna null e quem
  // chamou fica no editor, onde o aviso explica o bloqueio.
  if (editorDeck.id && dados.deckSelecionado === editorDeck.id &&
      !validateDeck(editorDeck.cartas, { cardsById: catalogs.en }).valido) {
    return null;
  }
  if (editorDeck.id) {
    const i = dados.decksCarreira.findIndex((d) => d.id === editorDeck.id);
    if (i >= 0) dados.decksCarreira[i] = JSON.parse(JSON.stringify(editorDeck));
    else dados.decksCarreira.push(JSON.parse(JSON.stringify(editorDeck)));
  } else {
    editorDeck.id = `deck-${Date.now().toString(36)}`;
    dados.decksCarreira.push(JSON.parse(JSON.stringify(editorDeck)));
  }
  // v0.14.1: editou o deck ativo, a reavaliação do rival fica
  // pendente p/ a aba dele/batalha (sem aviso, sem travar o salvar).
  if (dados.deckSelecionado === editorDeck.id) {
    marcarRivalPendente('editar-deck-ativo');
  }
  await persistirCarreira();
  editorDeckOriginal = JSON.parse(JSON.stringify(editorDeck));
  return editorDeck.id;
}

// Modal próprio (v0.7, sem alert/confirm do navegador) ao tentar sair
// do editor com alterações não salvas: Continuar editando / Salvar e
// sair / Sair sem salvar. Esc ou clicar fora = continuar editando.
function mostrarModalSairSemSalvar(destino) {
  saidaEditorPendente = destino;
  document.getElementById('modal-sair-editor')?.remove();
  const modal = document.createElement('div');
  modal.id = 'modal-sair-editor';
  modal.className = 'modal modal-sair-editor';
  modal.innerHTML = `<div class="modal-caixa caixa-sair-editor" role="alertdialog"
      aria-modal="true" aria-labelledby="sair-editor-titulo">
    <h2 id="sair-editor-titulo">${esc(tr('sairSemSalvarTitulo'))}</h2>
    <p>${esc(tr('sairSemSalvarTexto'))}</p>
    <div class="acoes-sair-editor">
      <button class="botao destaque" data-sair-editor="continuar">
        ${esc(tr('continuarEditando'))}</button>
      <button class="botao" data-sair-editor="salvar">
        ${esc(tr('salvarESair'))}</button>
      <button class="botao perigo" data-sair-editor="descartar">
        ${esc(tr('sairSemSalvar'))}</button>
    </div></div>`;
  document.body.appendChild(modal);
  const fechar = () => { modal.remove(); saidaEditorPendente = null; };
  modal.addEventListener('click', (e) => { if (e.target === modal) fechar(); });
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fechar();
  });
  // Destino é uma tela (menu de topo, Voltar, Meus decks, Batalhar
  // e suas Outras Batalhas passam pela guarda em irPara); a forma
  // { acao } segue aceita por segurança.
  const seguirDestino = (destinoFinal) => {
    if (!destinoFinal) return;
    if (typeof destinoFinal === 'string') irPara(destinoFinal);
    else if (destinoFinal.acao) iniciarBatalha(destinoFinal.acao);
  };
  modal.querySelector('[data-sair-editor="continuar"]').onclick = fechar;
  modal.querySelector('[data-sair-editor="salvar"]').onclick = async () => {
    const destinoFinal = saidaEditorPendente;
    fechar();
    const id = await salvarEditorDeck(); // salva de verdade antes de navegar
    if (!id) { telaEditorDeck(); return; } // ativo inválido: fica
    seguirDestino(destinoFinal);
  };
  modal.querySelector('[data-sair-editor="descartar"]').onclick = () => {
    const destinoFinal = saidaEditorPendente;
    fechar();
    // Descarta só as alterações não salvas: volta à foto original.
    if (editorDeckOriginal) {
      editorDeck = JSON.parse(JSON.stringify(editorDeckOriginal));
    }
    editorDeckOriginal = editorDeck
      ? JSON.parse(JSON.stringify(editorDeck)) : null;
    seguirDestino(destinoFinal);
  };
  modal.querySelector('[data-sair-editor="continuar"]').focus();
}

const TELAS = {
  livre: telaLivre,
  carreira: telaCarreira,
  catalogo: telaCatalogo,
  pacotes: telaPacotes,
  colecao: telaColecao,
  decks: telaDecks,
  editorDeck: telaEditorDeck,
  configuracoes: telaConfiguracoes,
  batalha: telaBatalha,
  iaVsIa: telaIAvsIA,
  rival: telaRival,
  batalhaIA: telaBatalhaIA,
  lideres: telaLideres,
  betaTest: telaBetaTest,
  historico: telaHistorico,
  competitivos: telaCompetitivos,
};

function irPara(tela) {
  // Entrar na batalha de teste não é "sair do editor" (v0.11.3): a
  // edição fica guardada e o fim do teste volta p/ o construtor —
  // sem modal e sem salvar por baixo dos panos.
  const indoParaTeste = tela === 'batalha' &&
    batalha?.tipoBatalha === 'teste';
  if (!indoParaTeste && telaAtual === 'editorDeck' && tela !== 'editorDeck' &&
      deckEditorSujo(editorDeck, editorDeckOriginal)) {
    mostrarModalSairSemSalvar(tela);
    return;
  }
  telaAtual = tela;
  // Gaveta do deck e folha de filtros (celular) nascem fechadas
  // a cada troca de tela; redesenho da mesma tela mantém o estado.
  painelDeckAberto = false;
  filtrosMobileAbertos = false;
  document.body.classList.toggle('em-batalha', tela === 'batalha');
  document.body.classList.toggle('em-editor', tela === 'editorDeck');
  document.body.classList.toggle('em-catalogo',
    tela === 'catalogo' || tela === 'colecao');
  if (tela !== 'editorDeck') fecharPreviewEditor();
  renderChrome(); // menu de topo: ativo/desabilitado da tela nova
  TELAS[tela]();
}

// Dentro da janela própria WebView2 de verdade? Exige wv=1 E
// window.chrome.webview (só o WebView2 expõe): abrir o endereço
// local no Edge comum não mostra config de janela nem atalhos.
function naJanelaWebView2() {
  return ehJanelaWebView2({
    search: location.search,
    chromeWebview: window.chrome?.webview,
  });
}
function configJanelaVisivel() {
  return mostrarConfigJanela(platform, shellTemRotaJanela(),
    naJanelaWebView2());
}

// ---------- Tela cheia do executável (v0.16.3) ----------
// O checkbox "Abrir em tela cheia" acompanha o estado real:
// Alt+Enter (nosso atalho), F11/Esc do navegador e o próprio
// checkbox mudam a tela cheia e o checkbox marca/desmarca junto,
// salvando p/ as próximas sessões. Só no executável com shell
// novo — na web/PWA nada disso existe.
function telaCheiaAgora() {
  // Na janela própria, tela cheia é da JANELA (shell): o estado
  // salvo é a verdade, a página pode nem ter elemento em tela
  // cheia. Fora dela, vale a Fullscreen API/display-mode.
  if (naJanelaWebView2()) {
    return normalizarConfigJanela(
      profile?.configuracoes?.janela).telaCheiaAoAbrir ||
      Boolean(document.fullscreenElement);
  }
  return estaEmTelaCheia({
    fullscreenElement: document.fullscreenElement,
    displayModeFullscreen: window.matchMedia?.(
      '(display-mode: fullscreen)').matches,
  });
}
function sincronizarCheckboxTelaCheia() {
  const caixa = document.getElementById('janela-tela-cheia');
  if (!caixa) return;
  const ativa = telaCheiaAgora();
  caixa.checked = ativa;
  const maximizada = document.getElementById('janela-maximizada');
  if (maximizada) maximizada.disabled = ativa;
  const tamanho = document.getElementById('janela-tamanho');
  if (tamanho) {
    tamanho.disabled = ativa ||
      Boolean(maximizada?.checked);
  }
}
let salvandoTelaCheia = false;
async function acompanharTelaCheia(evento) {
  if (!configJanelaVisivel()) return;
  // Resize/display-mode na janela própria não desfaz a tela
  // cheia nativa: a página não tem elemento em tela cheia e o
  // resize da janela disparava isto salvando "desligado".
  if (naJanelaWebView2() && evento?.type !== 'fullscreenchange') {
    sincronizarCheckboxTelaCheia();
    return;
  }
  const ativa = evento?.type === 'fullscreenchange'
    ? Boolean(document.fullscreenElement) : telaCheiaAgora();
  const cfg = profile.configuracoes;
  const janela = normalizarConfigJanela(cfg.janela);
  if (janela.telaCheiaAoAbrir !== ativa) {
    cfg.janela = normalizarConfigJanela(
      { ...janela, telaCheiaAoAbrir: ativa });
    if (!salvandoTelaCheia) {
      salvandoTelaCheia = true;
      try {
        await persistirPerfil().catch(() => {});
        await storeWindowConfig(platform, cfg.janela).catch(() => {});
      } finally {
        salvandoTelaCheia = false;
      }
    }
  }
  sincronizarCheckboxTelaCheia();
}
document.addEventListener('fullscreenchange', acompanharTelaCheia);
window.matchMedia?.('(display-mode: fullscreen)')
  .addEventListener?.('change', acompanharTelaCheia);
window.addEventListener('resize', acompanharTelaCheia);
window.addEventListener('keydown', async (e) => {
  if (!configJanelaVisivel()) return;
  const sairComEsc = e.key === 'Escape' && naJanelaWebView2() &&
    telaCheiaAgora() && !document.fullscreenElement;
  if (!(ehAltEnter(e) || ehF11(e) || sairComEsc)) return;
  e.preventDefault();
  // Janela própria: alterna a tela cheia NATIVA pelo shell
  // (aplicar=1), checkbox e salvo acompanham. Esc sem elemento
  // em tela cheia também sai por aqui.
  const cfg = profile.configuracoes;
  const janela = normalizarConfigJanela(cfg.janela);
  const quer = sairComEsc ? false : !janela.telaCheiaAoAbrir;
  cfg.janela = normalizarConfigJanela(
    { ...janela, telaCheiaAoAbrir: quer });
  if (!quer && document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
  }
  await persistirPerfil().catch(() => {});
  await storeWindowConfig(platform, cfg.janela, true)
    .catch(() => {});
  sincronizarCheckboxTelaCheia();
});

// ---------- PWA e celular deitado (v0.15.0) ----------
// Instalação: o navegador avisa com beforeinstallprompt; guardamos
// o convite p/ o botão "Instalar" das Configurações disparar a
// instalação de verdade. O box só aparece na web instalável
// (convite ou Safari do iOS, instrução manual curta) e some no
// executável, já instalado e em navegador sem suporte (v0.16.3)
// — sem botão que finge instalar. Convite que chega com as
// Configurações abertas faz o box aparecer na hora.
let conviteInstalacao = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  conviteInstalacao = e;
  if (telaAtual === 'configuracoes') telaConfiguracoes();
});
window.addEventListener('appinstalled', () => {
  conviteInstalacao = null;
  if (telaAtual === 'configuracoes') telaConfiguracoes();
});
async function instalarAplicativo() {
  if (!conviteInstalacao) return;
  const convite = conviteInstalacao;
  conviteInstalacao = null;
  await convite.prompt().catch(() => {});
  if (telaAtual === 'configuracoes') telaConfiguracoes();
}
// Tela cheia + girar p/ landscape quando o aparelho permite
// (Fullscreen API + screen.orientation.lock), com fallback
// gracioso: se não der, a tela "Vire seu celular" continua e some
// sozinha quando ele virar o aparelho na mão.
async function telaCheiaDeitado() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen({
        navigationUI: 'hide',
      }).catch(() => document.documentElement.requestFullscreen());
    }
  } catch { /* sem tela cheia: segue p/ tentar girar */ }
  try {
    await screen.orientation?.lock?.('landscape');
  } catch { /* iOS e afins: ele vira na mão */ }
  atualizarVireCelular();
}
// Em pé num aparelho de toque: tela "Vire seu celular" (só título
// e botão, sem parágrafo). No desktop, nunca aparece.
function atualizarVireCelular() {
  const el = document.getElementById('vire-celular');
  if (!el) return;
  const toque = window.matchMedia?.('(pointer: coarse)').matches;
  const emPe = window.innerHeight > window.innerWidth;
  el.classList.toggle('oculto', !(toque && emPe));
}
// Atualização do PWA sem fechar/reabrir: SW novo instala
// (skipWaiting no sw.js), ativa, assume as páginas e anuncia a
// versão; página que já rodava sob o SW anterior recarrega UMA
// vez p/ rodar o código novo (batalha em andamento retoma pelo
// slot de retomar). A marca no sessionStorage é a versão já
// recarregada: depois do reload o mesmo anúncio/controllerchange
// não recarrega de novo (sem loop, nem offline), mas versão
// seguinte na mesma aba recarrega outra vez. Primeira visita
// (sem controlador) nunca recarrega — a página já veio da rede.
const CHAVE_RECARREGAR_SW = 'beta-test-poketcguin-sw-recarregado';
function registrarServiceWorker() {
  // Service worker só no navegador hospedado (http/https): no
  // executável o shell local serve os arquivos e o save/ continua
  // mandando — nada muda lá.
  if (!('serviceWorker' in navigator)
      || !/^https?:$/.test(location.protocol)) return;
  const container = navigator.serviceWorker;
  const tinhaControlador = !!container.controller;
  let recarregando = false;
  const recarregarUmaVez = (versao) => {
    if (!tinhaControlador || recarregando) return;
    // Offline nada novo instalou de verdade; não recarregar sem
    // rede — a próxima abertura já vem do cache novo, se houver.
    if (navigator.onLine === false) return;
    // controllerchange não diz a versão: ele só recarrega se
    // nenhuma marca existe (senão SW reativando a mesma versão a
    // cada abertura viraria loop); já o anúncio com a versão
    // (sw-ativado) libera o reload da versão seguinte na aba.
    const marca = versao || 'atualizado';
    try {
      const guardada = sessionStorage.getItem(CHAVE_RECARREGAR_SW);
      if (versao ? guardada === versao : guardada) return;
      sessionStorage.setItem(CHAVE_RECARREGAR_SW, marca);
    } catch { /* sem sessionStorage: a trava em memória segura
                 esta página e o SW novo não reativa após o reload */ }
    recarregando = true;
    location.reload();
  };
  container.addEventListener('message', (evento) => {
    if (evento.data?.tipo === 'sw-ativado') {
      recarregarUmaVez(evento.data.versao);
    }
  });
  container.addEventListener('controllerchange',
    () => recarregarUmaVez(null));
  // updateViaCache 'none': sw.js nunca vem do cache HTTP, então
  // versão nova é detectada na hora, não até 24h depois.
  container.register('sw.js', { updateViaCache: 'none' })
    .then((registro) => {
      // SW novo pronto mas em espera (visita anterior): pede p/
      // assumir já; a ativação dispara o reload acima. Sem
      // controlador é primeira instalação — não é atualização.
      const pedirAssumir = (worker) => {
        if (worker && container.controller) {
          worker.postMessage?.({ tipo: 'skip-waiting' });
        }
      };
      pedirAssumir(registro.waiting);
      const acompanhar = (worker) => {
        worker?.addEventListener?.('statechange', () => {
          if (worker.state === 'installed') pedirAssumir(worker);
        });
      };
      acompanhar(registro.installing);
      registro.addEventListener?.('updatefound',
        () => acompanhar(registro.installing));
      // PWA aberto por dias: voltar p/ frente procura versão
      // nova (offline, update() rejeita e nada acontece).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible'
            && navigator.onLine !== false) {
          registro.update?.().catch(() => {});
        }
      });
    })
    .catch(() => {});
}
function ligarCelularEPwa() {
  document.getElementById('vire-celular-botao')
    ?.addEventListener('click', () => telaCheiaDeitado());
  window.addEventListener('resize', atualizarVireCelular);
  window.addEventListener('orientationchange', atualizarVireCelular);
  atualizarVireCelular();
  registrarServiceWorker();
}

async function iniciar() {
  // Arranque em paralelo: os dados de data/ e os catálogos base
  // (pt-BR/en, sempre pedidos por garantirCatalogos) não dependem
  // da plataforma nem do perfil, então disparam já — antes eram
  // ~12 awaits em série, cada um pagando a ida inteira antes do
  // primeiro desenho. garantirCatalogos() espera os mesmos
  // catálogos pelo mapa em voo (sem baixar duas vezes) e só
  // acrescenta a língua do perfil se for outra. Todas as
  // promessas daqui já têm catch próprio: nenhuma rejeita solta.
  const dadosPromise = Promise.all([
    fetch('data/colecoes.json').then((r) => r.json()).catch(() => []),
    fetch('data/decks-iniciais.json').then((r) => r.json()).catch(() => null),
    fetch('data/decks-competitivos.json')
      .then((r) => r.json()).then((d) => d?.listas || d || [])
      .catch(() => []),
    fetch('data/efeitos.json').then((r) => r.json()).catch(() => ({})),
    fetch('data/marcadores.json').then((r) => r.json()).catch(() => ({})),
    fetch('data/moeda-pokemon.json').then((r) => r.json()).catch(() => []),
    carregarNomesIA(true), // jogo/nomes-ia.txt (editável)
  ]);
  Promise.all([carregarCatalogo('pt-BR'), carregarCatalogo('en')])
    .catch(() => {});
  platform = await detectPlatform();
  const [colecoesDados, decksIniciaisDados, listasEmbutidas,
    efeitosDados, marcadoresDados, moedaDados] = await dadosPromise;
  colecoes = colecoesDados;
  decksIniciais = decksIniciaisDados;
  efeitos = efeitosDados;
  marcadores = marcadoresDados;
  moedaPokemon = moedaDados;
  const embutidas = deduplicarListasCompetitivas(listasEmbutidas);
  decksCompetitivos = embutidas;
  // Listas baixadas pelo botão de atualizar (v0.12) moram no save/
  // (save/decks-competitivos.json ou armazenamento local) e entram
  // na biblioteca sem duplicar as embutidas. v0.15.1: a leitura
  // deduplica por chave estável (id, jogador+colocação+data,
  // jogador+cartas...) e, se o arquivo guardado tinha repetidas
  // ou cópias das embutidas (os 16 decks repetidos ao resetar),
  // regrava limpo — resetar não recria duplicado. c16: baixada
  // mais recente da mesma lista (mesmo jogador, mesmas 60
  // cartas, outro torneio) vence a embutida e continua guardada;
  // só cópia que não acrescenta nada sai do arquivo.
  // As três leituras do save só dependem da plataforma, não uma
  // da outra: em paralelo (no executável são 3 idas ao shell
  // local; no navegador, leituras do armazenamento local).
  const [baixadas, perfilSalvo, carreirasBrutas] = await Promise.all([
    loadCompetitiveLists(platform).catch(() => null),
    loadProfile(platform).catch(() => null),
    listCareerFiles(platform).catch(() => []),
  ]);
  if (baixadas?.listas?.length) {
    const mesclaBaixadas = mesclarListasCompetitivas(
      embutidas, baixadas.listas);
    decksCompetitivos = mesclaBaixadas.listas;
    const baixadasLimpas = deduplicarListasCompetitivas([
      ...mesclaBaixadas.adicionadas, ...mesclaBaixadas.atualizadas]);
    // Regrava também quando o tamanho não muda mas a sobrevivente
    // mesclada difere do guardado (c16: selo/metadado preservado
    // de uma ocorrência na outra), senão o arquivo fica com a
    // ocorrência velha e a mescla se repete a cada abertura.
    if (baixadasLimpas.length !== baixadas.listas.length ||
        JSON.stringify(baixadasLimpas) !== JSON.stringify(
          deduplicarListasCompetitivas(baixadas.listas))) {
      await storeCompetitiveLists(platform, {
        atualizadoEm: baixadas.atualizadoEm ||
          new Date().toISOString(),
        listas: baixadasLimpas,
      }).catch(() => {});
    }
  }
  // Um arquivo quebrado não pode derrubar a abertura nem esconder
  // as outras carreiras: try/catch por arquivo, o quebrado é só
  // ignorado nesta abertura (nunca apagado) e o aviso sai no fim
  // do boot. Save de schema antigo continua ignorado em silêncio,
  // como antes — aviso é p/ arquivo do schema atual ilegível.
  carreiras = [];
  let carreirasIgnoradas = 0;
  for (const c of Array.isArray(carreirasBrutas) ? carreirasBrutas : []) {
    try {
      const dados = normalizarArquivoCarreira(c?.dados);
      const erros = dados ? validateCareerFile(dados) : ['save inválido'];
      if (dados && !erros.length &&
          typeof c.arquivo === 'string' && c.arquivo) {
        carreiras.push({ arquivo: c.arquivo, dados });
      } else if (c?.dados?.versao === SCHEMA_VERSION &&
          c?.dados?.tipo === 'carreira') {
        carreirasIgnoradas++;
        console.error('Carreira ignorada na abertura (arquivo mantido):',
          c.arquivo, erros);
      }
    } catch (e) {
      carreirasIgnoradas++;
      console.error('Carreira ignorada na abertura (arquivo mantido):',
        c?.arquivo, e);
    }
  }
  profile = normalizarPerfil(perfilSalvo);
  if (profile.ultimaCarreira) {
    carreiraAtual = carreiras.find((c) => c.arquivo === profile.ultimaCarreira) || null;
  }
  syncPlayerName(profile, carreiraAtual?.dados || null);

  // Janela do executável: se o perfil já tem configuração mas
  // save/janela.json não existe (save copiado de outra máquina),
  // espelha p/ o shell abrir no tamanho/tela cheia escolhidos.
  if (platform === 'desktop' && shellTemRotaJanela() &&
      perfilSalvo?.configuracoes?.janela &&
      !(await loadWindowConfig(platform))) {
    await storeWindowConfig(platform,
      normalizarConfigJanela(profile.configuracoes.janela))
      .catch(() => {});
  }
  await garantirCatalogos();
  // Gravar o deck ativo corrigido falhar não pode travar a
  // abertura em "Carregando…": a correção vale em memória e a
  // próxima gravação tenta de novo.
  await garantirDeckAtivoValido().catch((e) =>
    console.error('Falha ao gravar o deck ativo na abertura', e));
  ligarCelularEPwa();
  // Batalha em andamento da última carreira: pré-carrega p/ a
  // faixa já estar pronta ao entrar em Batalhar (sem pop-up).
  void carregarBatalhaSalva();
  renderChrome();
  irPara('carreira');
  if (carreirasIgnoradas) mostrarFeedback(tr('saveInvalido'));
  // Atualização do jogo ao abrir (só executável com a rota):
  // o shell verifica uma vez pelo modo do perfil e a página
  // acompanha o estado — 'nunca' nem acompanha, 'perguntar'
  // abre o modal se houver versão nova, 'automatica' aplica
  // direto, sem perguntar. Sem bloquear a primeira tela nem
  // avisar se a verificação falhar.
  void verificarAtualizacaoJogo();
}

iniciar();
