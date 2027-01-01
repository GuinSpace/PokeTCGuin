// Dicionário de strings da interface. A língua escolhida vale para o jogo
// inteiro (interface + cartas), só entre línguas ocidentais, pt-BR padrão.
// Novas telas devem adicionar as chaves aqui nas 6 línguas; o que faltar
// cai para pt-BR.
import { DEFAULT_LANGUAGE, isSupportedLanguage } from './i18n.js';

export const STRINGS = {
  'pt-BR': {
    appTitle: 'Pokémon TCG',
    version: 'fundação v0.1.1',
    loading: 'Carregando…',
    navHome: 'Início',
    navFree: 'Modo Livre',
    navCareer: 'Carreira',
    navCatalog: 'Catálogo',
    navSettings: 'Configurações',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Save gravado',
    saveCareerCreated: 'Carreira criada e gravada',
    saveImported: 'Save importado e gravado',
    homeFreeDesc: 'Todas as cartas liberadas para montar qualquer deck e batalhar contra a IA.',
    homeCareerEmpty: 'Escolha seu deck inicial, abra pacotes e batalhe contra a IA.',
    homeCareerSummary: 'Deck de {type} • {coins} moedas',
    homeCatalogDesc: 'Veja as cartas importadas, com busca e filtro de formato.',
    homeSettingsDesc: 'Idioma do jogo, nomes do jogador e do rival, exportar e importar save.',
    homeFoundationNote: 'Fundação v0.1.1: menu, configurações, catálogo real e criação da Carreira já funcionam e gravam no save. Batalhas, pacotes, construtor de decks e editores entram nas próximas fases.',
    freeNote: 'Nesta fundação, o catálogo completo já está liberado para consulta. O construtor de decks e as batalhas contra a IA chegam nas próximas fases.',
    openCatalog: 'Abrir o catálogo',
    careerStartTitle: 'Começar a Carreira',
    careerChooseDeck: 'Escolha seu deck inicial.',
    careerTitle: 'Carreira',
    player: 'Jogador',
    initialType: 'Tipo inicial',
    coins: 'Moedas',
    packsStored: 'Pacotes guardados',
    rival: 'Rival',
    rivalDeck: 'deck de {type} (forte contra o seu)',
    cardsInCollection: 'Cartas na coleção',
    deckCards: '{name}: {total} cartas',
    starterDeckName: 'Deck inicial de {type}',
    careerNote: 'Abrir pacotes, batalhas aleatórias, Batalha Espelho, Rival e líderes chegam nas próximas fases. Seu progresso já fica salvo.',
    searchCard: 'Buscar carta',
    searchPlaceholder: 'Nome da carta…',
    format: 'Formato',
    formatStandard: 'Padrão',
    formatExpanded: 'Expandido',
    noCardsFound: 'Nenhuma carta encontrada.',
    abilities: 'Habilidades',
    attacks: 'Ataques',
    close: 'Fechar',
    settingsTitle: 'Configurações',
    gameLanguage: 'Idioma do jogo',
    playerName: 'Nome do jogador',
    rivalName: 'Nome do rival',
    defaultPlayerName: 'Jogador',
    defaultRivalName: 'Rival',
    exportSave: 'Exportar save (JSON)',
    importSave: 'Importar save',
    settingsNoteBrowser: 'O save fica no armazenamento local deste navegador. Exportar gera um arquivo para levar o progresso para outro computador ou para o executável.',
    invalidSave: 'Save inválido: {errors}',
    saveReadError: 'Não consegui ler esse arquivo de save.',
    badgeStandard: 'Válido no Padrão',
    badgeExpanded: 'Expandido',
    badgeCustom: 'Personalizado',
    badgeInvalid: 'Inválido',
    typeGrass: 'Grama',
    typeFire: 'Fogo',
    typeWater: 'Água',
  },
  en: {
    appTitle: 'Pokémon TCG',
    version: 'foundation v0.1.1',
    loading: 'Loading…',
    navHome: 'Home',
    navFree: 'Free Mode',
    navCareer: 'Career',
    navCatalog: 'Catalog',
    navSettings: 'Settings',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Save written',
    saveCareerCreated: 'Career created and saved',
    saveImported: 'Save imported and written',
    homeFreeDesc: 'Every card unlocked to build any deck and battle the AI.',
    homeCareerEmpty: 'Choose your starter deck, open packs and battle the AI.',
    homeCareerSummary: '{type} deck • {coins} coins',
    homeCatalogDesc: 'Browse the imported cards, with search and format filter.',
    homeSettingsDesc: 'Game language, player and rival names, export and import save.',
    homeFoundationNote: 'Foundation v0.1.1: menu, settings, real catalog and Career creation already work and save your progress. Battles, packs, deck builder and editors come in the next phases.',
    freeNote: 'In this foundation, the full catalog is already unlocked for browsing. The deck builder and AI battles arrive in the next phases.',
    openCatalog: 'Open the catalog',
    careerStartTitle: 'Start Career',
    careerChooseDeck: 'Choose your starter deck.',
    careerTitle: 'Career',
    player: 'Player',
    initialType: 'Starter type',
    coins: 'Coins',
    packsStored: 'Stored packs',
    rival: 'Rival',
    rivalDeck: '{type} deck (strong against yours)',
    cardsInCollection: 'Cards in collection',
    deckCards: '{name}: {total} cards',
    starterDeckName: '{type} starter deck',
    careerNote: 'Opening packs, random battles, Mirror Battle, Rival and gym leaders arrive in the next phases. Your progress is already saved.',
    searchCard: 'Search card',
    searchPlaceholder: 'Card name…',
    format: 'Format',
    formatStandard: 'Standard',
    formatExpanded: 'Expanded',
    noCardsFound: 'No cards found.',
    abilities: 'Abilities',
    attacks: 'Attacks',
    close: 'Close',
    settingsTitle: 'Settings',
    gameLanguage: 'Game language',
    playerName: 'Player name',
    rivalName: 'Rival name',
    defaultPlayerName: 'Player',
    defaultRivalName: 'Rival',
    exportSave: 'Export save (JSON)',
    importSave: 'Import save',
    settingsNoteBrowser: 'The save lives in this browser’s local storage. Exporting creates a file to take your progress to another computer or to the executable.',
    invalidSave: 'Invalid save: {errors}',
    saveReadError: 'Could not read that save file.',
    badgeStandard: 'Standard legal',
    badgeExpanded: 'Expanded',
    badgeCustom: 'Custom',
    badgeInvalid: 'Invalid',
    typeGrass: 'Grass',
    typeFire: 'Fire',
    typeWater: 'Water',
  },
  es: {
    appTitle: 'Pokémon TCG',
    version: 'fundación v0.1.1',
    loading: 'Cargando…',
    navHome: 'Inicio',
    navFree: 'Modo Libre',
    navCareer: 'Carrera',
    navCatalog: 'Catálogo',
    navSettings: 'Configuración',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Partida guardada',
    saveCareerCreated: 'Carrera creada y guardada',
    saveImported: 'Partida importada y guardada',
    homeFreeDesc: 'Todas las cartas liberadas para armar cualquier mazo y luchar contra la IA.',
    homeCareerEmpty: 'Elige tu mazo inicial, abre sobres y lucha contra la IA.',
    homeCareerSummary: 'Mazo de {type} • {coins} monedas',
    homeCatalogDesc: 'Mira las cartas importadas, con búsqueda y filtro de formato.',
    homeSettingsDesc: 'Idioma del juego, nombres del jugador y del rival, exportar e importar partida.',
    homeFoundationNote: 'Fundación v0.1.1: menú, configuración, catálogo real y creación de la Carrera ya funcionan y guardan tu progreso. Batallas, sobres, constructor de mazos y editores llegan en las próximas fases.',
    freeNote: 'En esta fundación, el catálogo completo ya está liberado para consultar. El constructor de mazos y las batallas contra la IA llegan en las próximas fases.',
    openCatalog: 'Abrir el catálogo',
    careerStartTitle: 'Empezar la Carrera',
    careerChooseDeck: 'Elige tu mazo inicial.',
    careerTitle: 'Carrera',
    player: 'Jugador',
    initialType: 'Tipo inicial',
    coins: 'Monedas',
    packsStored: 'Sobres guardados',
    rival: 'Rival',
    rivalDeck: 'mazo de {type} (fuerte contra el tuyo)',
    cardsInCollection: 'Cartas en la colección',
    deckCards: '{name}: {total} cartas',
    starterDeckName: 'Mazo inicial de {type}',
    careerNote: 'Abrir sobres, batallas aleatorias, Batalla Espejo, Rival y líderes llegan en las próximas fases. Tu progreso ya queda guardado.',
    searchCard: 'Buscar carta',
    searchPlaceholder: 'Nombre de la carta…',
    format: 'Formato',
    formatStandard: 'Estándar',
    formatExpanded: 'Expandido',
    noCardsFound: 'No se encontraron cartas.',
    abilities: 'Habilidades',
    attacks: 'Ataques',
    close: 'Cerrar',
    settingsTitle: 'Configuración',
    gameLanguage: 'Idioma del juego',
    playerName: 'Nombre del jugador',
    rivalName: 'Nombre del rival',
    defaultPlayerName: 'Jugador',
    defaultRivalName: 'Rival',
    exportSave: 'Exportar partida (JSON)',
    importSave: 'Importar partida',
    settingsNoteBrowser: 'La partida queda en el almacenamiento local de este navegador. Exportar genera un archivo para llevar tu progreso a otra computadora o al ejecutable.',
    invalidSave: 'Partida no válida: {errors}',
    saveReadError: 'No pude leer ese archivo de partida.',
    badgeStandard: 'Válido en Estándar',
    badgeExpanded: 'Expandido',
    badgeCustom: 'Personalizado',
    badgeInvalid: 'No válido',
    typeGrass: 'Planta',
    typeFire: 'Fuego',
    typeWater: 'Agua',
  },
  fr: {
    appTitle: 'Pokémon TCG',
    version: 'fondation v0.1.1',
    loading: 'Chargement…',
    navHome: 'Accueil',
    navFree: 'Mode Libre',
    navCareer: 'Carrière',
    navCatalog: 'Catalogue',
    navSettings: 'Paramètres',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Sauvegarde écrite',
    saveCareerCreated: 'Carrière créée et sauvegardée',
    saveImported: 'Sauvegarde importée et écrite',
    homeFreeDesc: 'Toutes les cartes débloquées pour construire n’importe quel deck et affronter l’IA.',
    homeCareerEmpty: 'Choisissez votre deck de départ, ouvrez des boosters et affrontez l’IA.',
    homeCareerSummary: 'Deck {type} • {coins} pièces',
    homeCatalogDesc: 'Parcourez les cartes importées, avec recherche et filtre de format.',
    homeSettingsDesc: 'Langue du jeu, noms du joueur et du rival, exporter et importer la sauvegarde.',
    homeFoundationNote: 'Fondation v0.1.1 : menu, paramètres, catalogue réel et création de la Carrière fonctionnent déjà et sauvegardent votre progression. Combats, boosters, constructeur de decks et éditeurs arrivent dans les prochaines phases.',
    freeNote: 'Dans cette fondation, le catalogue complet est déjà débloqué pour consultation. Le constructeur de decks et les combats contre l’IA arrivent dans les prochaines phases.',
    openCatalog: 'Ouvrir le catalogue',
    careerStartTitle: 'Commencer la Carrière',
    careerChooseDeck: 'Choisissez votre deck de départ.',
    careerTitle: 'Carrière',
    player: 'Joueur',
    initialType: 'Type de départ',
    coins: 'Pièces',
    packsStored: 'Boosters en réserve',
    rival: 'Rival',
    rivalDeck: 'deck {type} (fort contre le vôtre)',
    cardsInCollection: 'Cartes dans la collection',
    deckCards: '{name} : {total} cartes',
    starterDeckName: 'Deck de départ {type}',
    careerNote: 'Ouverture de boosters, combats aléatoires, Combat Miroir, Rival et champions arrivent dans les prochaines phases. Votre progression est déjà sauvegardée.',
    searchCard: 'Rechercher une carte',
    searchPlaceholder: 'Nom de la carte…',
    format: 'Format',
    formatStandard: 'Standard',
    formatExpanded: 'Étendu',
    noCardsFound: 'Aucune carte trouvée.',
    abilities: 'Talents',
    attacks: 'Attaques',
    close: 'Fermer',
    settingsTitle: 'Paramètres',
    gameLanguage: 'Langue du jeu',
    playerName: 'Nom du joueur',
    rivalName: 'Nom du rival',
    defaultPlayerName: 'Joueur',
    defaultRivalName: 'Rival',
    exportSave: 'Exporter la sauvegarde (JSON)',
    importSave: 'Importer la sauvegarde',
    settingsNoteBrowser: 'La sauvegarde se trouve dans le stockage local de ce navigateur. L’export crée un fichier pour emporter votre progression sur un autre ordinateur ou vers l’exécutable.',
    invalidSave: 'Sauvegarde invalide : {errors}',
    saveReadError: 'Impossible de lire ce fichier de sauvegarde.',
    badgeStandard: 'Valide en Standard',
    badgeExpanded: 'Étendu',
    badgeCustom: 'Personnalisé',
    badgeInvalid: 'Invalide',
    typeGrass: 'Plante',
    typeFire: 'Feu',
    typeWater: 'Eau',
  },
  de: {
    appTitle: 'Pokémon TCG',
    version: 'Grundlage v0.1.1',
    loading: 'Laden…',
    navHome: 'Start',
    navFree: 'Freier Modus',
    navCareer: 'Karriere',
    navCatalog: 'Katalog',
    navSettings: 'Einstellungen',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Spielstand gespeichert',
    saveCareerCreated: 'Karriere erstellt und gespeichert',
    saveImported: 'Spielstand importiert und gespeichert',
    homeFreeDesc: 'Alle Karten freigeschaltet, um jedes Deck zu bauen und gegen die KI zu kämpfen.',
    homeCareerEmpty: 'Wähle dein Starterdeck, öffne Booster und tritt gegen die KI an.',
    homeCareerSummary: '{type}-Deck • {coins} Münzen',
    homeCatalogDesc: 'Sieh dir die importierten Karten an, mit Suche und Formatfilter.',
    homeSettingsDesc: 'Spielsprache, Namen von Spieler und Rivale, Spielstand exportieren und importieren.',
    homeFoundationNote: 'Grundlage v0.1.1: Menü, Einstellungen, echter Katalog und Karriere-Erstellung funktionieren bereits und speichern deinen Fortschritt. Kämpfe, Booster, Deckbau und Editoren kommen in den nächsten Phasen.',
    freeNote: 'In dieser Grundlage ist der komplette Katalog bereits zum Ansehen freigeschaltet. Deckbau und Kämpfe gegen die KI kommen in den nächsten Phasen.',
    openCatalog: 'Katalog öffnen',
    careerStartTitle: 'Karriere beginnen',
    careerChooseDeck: 'Wähle dein Starterdeck.',
    careerTitle: 'Karriere',
    player: 'Spieler',
    initialType: 'Startertyp',
    coins: 'Münzen',
    packsStored: 'Gespeicherte Booster',
    rival: 'Rivale',
    rivalDeck: '{type}-Deck (stark gegen deins)',
    cardsInCollection: 'Karten in der Sammlung',
    deckCards: '{name}: {total} Karten',
    starterDeckName: '{type}-Starterdeck',
    careerNote: 'Booster öffnen, Zufallskämpfe, Spiegelkampf, Rivale und Arenaleiter kommen in den nächsten Phasen. Dein Fortschritt wird bereits gespeichert.',
    searchCard: 'Karte suchen',
    searchPlaceholder: 'Kartenname…',
    format: 'Format',
    formatStandard: 'Standard',
    formatExpanded: 'Erweitert',
    noCardsFound: 'Keine Karten gefunden.',
    abilities: 'Fähigkeiten',
    attacks: 'Attacken',
    close: 'Schließen',
    settingsTitle: 'Einstellungen',
    gameLanguage: 'Spielsprache',
    playerName: 'Name des Spielers',
    rivalName: 'Name des Rivalen',
    defaultPlayerName: 'Spieler',
    defaultRivalName: 'Rivale',
    exportSave: 'Spielstand exportieren (JSON)',
    importSave: 'Spielstand importieren',
    settingsNoteBrowser: 'Der Spielstand liegt im lokalen Speicher dieses Browsers. Der Export erstellt eine Datei, um deinen Fortschritt auf einen anderen Computer oder ins Programm mitzunehmen.',
    invalidSave: 'Ungültiger Spielstand: {errors}',
    saveReadError: 'Diese Spielstanddatei konnte nicht gelesen werden.',
    badgeStandard: 'Im Standard gültig',
    badgeExpanded: 'Erweitert',
    badgeCustom: 'Benutzerdefiniert',
    badgeInvalid: 'Ungültig',
    typeGrass: 'Pflanze',
    typeFire: 'Feuer',
    typeWater: 'Wasser',
  },
  it: {
    appTitle: 'Pokémon TCG',
    version: 'fondazione v0.1.1',
    loading: 'Caricamento…',
    navHome: 'Home',
    navFree: 'Modalità Libera',
    navCareer: 'Carriera',
    navCatalog: 'Catalogo',
    navSettings: 'Impostazioni',
    statusDesktop: '',
    statusBrowser: '',
    statusSavedDesktop: '{msg}',
    statusSavedBrowser: '{msg}',
    saveSaved: 'Salvataggio scritto',
    saveCareerCreated: 'Carriera creata e salvata',
    saveImported: 'Salvataggio importato e scritto',
    homeFreeDesc: 'Tutte le carte sbloccate per costruire qualsiasi mazzo e lottare contro l’IA.',
    homeCareerEmpty: 'Scegli il mazzo iniziale, apri pacchetti e affronta l’IA.',
    homeCareerSummary: 'Mazzo {type} • {coins} monete',
    homeCatalogDesc: 'Guarda le carte importate, con ricerca e filtro per formato.',
    homeSettingsDesc: 'Lingua del gioco, nomi di giocatore e rivale, esporta e importa il salvataggio.',
    homeFoundationNote: 'Fondazione v0.1.1: menu, impostazioni, catalogo reale e creazione della Carriera funzionano già e salvano i progressi. Lotte, pacchetti, costruttore di mazzi ed editor arrivano nelle prossime fasi.',
    freeNote: 'In questa fondazione, il catalogo completo è già sbloccato per la consultazione. Il costruttore di mazzi e le lotte contro l’IA arrivano nelle prossime fasi.',
    openCatalog: 'Apri il catalogo',
    careerStartTitle: 'Inizia la Carriera',
    careerChooseDeck: 'Scegli il tuo mazzo iniziale.',
    careerTitle: 'Carriera',
    player: 'Giocatore',
    initialType: 'Tipo iniziale',
    coins: 'Monete',
    packsStored: 'Pacchetti conservati',
    rival: 'Rivale',
    rivalDeck: 'mazzo {type} (forte contro il tuo)',
    cardsInCollection: 'Carte nella collezione',
    deckCards: '{name}: {total} carte',
    starterDeckName: 'Mazzo iniziale {type}',
    careerNote: 'Apertura pacchetti, lotte casuali, Lotta Specchio, Rivale e capipalestra arrivano nelle prossime fasi. I tuoi progressi sono già salvati.',
    searchCard: 'Cerca carta',
    searchPlaceholder: 'Nome della carta…',
    format: 'Formato',
    formatStandard: 'Standard',
    formatExpanded: 'Espanso',
    noCardsFound: 'Nessuna carta trovata.',
    abilities: 'Abilità',
    attacks: 'Attacchi',
    close: 'Chiudi',
    settingsTitle: 'Impostazioni',
    gameLanguage: 'Lingua del gioco',
    playerName: 'Nome del giocatore',
    rivalName: 'Nome del rivale',
    defaultPlayerName: 'Giocatore',
    defaultRivalName: 'Rivale',
    exportSave: 'Esporta salvataggio (JSON)',
    importSave: 'Importa salvataggio',
    settingsNoteBrowser: 'Il salvataggio si trova nella memoria locale di questo browser. L’esportazione crea un file per portare i progressi su un altro computer o nell’eseguibile.',
    invalidSave: 'Salvataggio non valido: {errors}',
    saveReadError: 'Non sono riuscito a leggere quel file di salvataggio.',
    badgeStandard: 'Valido in Standard',
    badgeExpanded: 'Espanso',
    badgeCustom: 'Personalizzato',
    badgeInvalid: 'Non valido',
    typeGrass: 'Erba',
    typeFire: 'Fuoco',
    typeWater: 'Acqua',
  },
};

export function t(lang, key, params = {}) {
  const code = isSupportedLanguage(lang) ? lang : DEFAULT_LANGUAGE;
  let text = STRINGS[code]?.[key] ?? STRINGS[DEFAULT_LANGUAGE][key] ?? key;
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function typeLabel(lang, starterType) {
  const key = { grama: 'typeGrass', fogo: 'typeFire', agua: 'typeWater' }[starterType];
  return key ? t(lang, key) : starterType;
}

// ---- v0.2: saves múltiplos + batalha ----
Object.assign(STRINGS['pt-BR'], {
  versaoFundacao: 'v0.2 — batalha mínima contra a IA',
  novoJogo: 'Novo jogo', carregarJogo: 'Carregar jogo',
  suasCarreiras: 'Suas carreiras', nenhumaCarreira: 'Nenhuma carreira salva ainda. Crie um novo jogo.',
  nomeDaCarreira: 'Nome desta carreira', criarCarreira: 'Criar carreira',
  excluir: 'Excluir', confirmarExclusao: 'Excluir a carreira "{nome}"? O arquivo dela será apagado (os backups automáticos ficam guardados na pasta save/backups).',
  carreiraCarregada: 'Carreira carregada', voltarCarreiras: 'Trocar de carreira',
  arquivoSave: 'Arquivo', vitorias: 'Vitórias', derrotas: 'Derrotas',
  batalhaAleatoria: 'Batalha aleatória', batalhaEspelho: 'Batalha Espelho',
  batalhaAleatoriaDesc: 'Contra uma IA especialista em um tipo, no seu nível.',
  batalhaEspelhoDesc: 'A IA usa exatamente o mesmo deck que você.',
  recompensaInfo: 'Vitória: 400 moedas + 1 pacote. Derrota: 250 moedas. Sem punição por perder.',
  pacotesGuardados: 'Pacotes guardados (abertura em breve)',
  escolhaAtivo: 'Escolha seu Pokémon Ativo e quem vai para o Banco, depois comece.',
  comecarBatalha: 'Começar batalha', suaMao: 'Sua mão', banco: 'Banco', ativo: 'Ativo',
  premios: 'Prêmios', deck: 'Deck', descarte: 'Descarte', maoOponente: 'Mão do oponente',
  encerrarTurno: 'Encerrar turno', desistir: 'Desistir', recuar: 'Recuar',
  seuTurno: 'Seu turno', turnoOponente: 'Turno do oponente', registro: 'Registro da partida',
  escolhaNovoAtivo: 'Escolha o novo Pokémon Ativo:', escolhaAlvoBanco: 'Escolha o alvo no Banco:',
  escolhaBusca: 'Escolha as cartas para pegar (máx. {max}):', escolhaBrock: 'Escolha até 2 Pokémon Básicos ou 1 Pokémon de Evolução:', confirmar: 'Confirmar', cancelar: 'Cancelar',
  buscaSelecionadas: '{n}/{max} selecionadas', verMesa: 'Ver a mesa', voltarEscolha: 'Voltar à escolha', escolhaPendente: 'Escolha pendente', limiteBusca: 'Limite atingido — desselecione uma carta para trocar.',
  vitoria: 'Você venceu!', derrota: 'Você perdeu.',
  recompensaRecebida: 'Recompensa: {moedas} moedas{extra}.',
  recompensaPacote: ' + {n} pacote guardado',
  voltarCarreira: 'Voltar para a Carreira',
  efeitoNaoSuportado: 'efeito ainda não suportado',
  seloSemSuporte: 'sem suporte',
  deckSemSuporte: '{n} carta(s) sem suporte neste deck: o efeito ainda não funciona na batalha (dá para usar mesmo assim).',
  energiaAnexadaTurno: 'Energia já anexada neste turno',
  cliqueCartaAcoes: 'Clique numa carta da mão para baixar/anexar/jogar. Clique nos ataques do seu Ativo para atacar.',
  baixarNoBanco: 'Baixar no Banco', anexarEnergia: 'Anexar Energia em:', jogarCarta: 'Jogar',
  equiparEm: 'Equipar em:', hp: 'HP',
  logInicio: 'A partida começou. {primeiro} joga primeiro.',
  logMulligan: '{jogador} não tinha Pokémon Básico, revelou a mão ({n} cartas) e fez mulligan.',
  logTurno: 'Turno de {jogador}.', logComprou: '{jogador} comprou uma carta.',
  logComprouN: '{jogador} comprou {n} carta(s).', logBaixou: '{jogador} baixou {carta} no Banco.',
  logEvoluiu: '{jogador} evoluiu para {carta}.',
  logAnexouEnergia: '{jogador} anexou Energia em {carta}.',
  logTreinador: '{jogador} jogou {carta}.', logFerramenta: '{jogador} equipou {carta} em {alvo}.',
  logEstadio: '{jogador} jogou o Estádio {carta}.',
  logBuscou: '{jogador} pegou {carta} do deck.',
  logRecuou: '{jogador} recuou; {carta} é o novo Ativo.',
  logAtaque: '{carta} atacou!', logAtaqueExtra: '{carta} pode atacar de novo!', logDano: '{carta} recebeu {n} de dano.',
  logDanoBanco: '{carta} no Banco recebeu {n} de dano.',
  logDanoBancoTodos: 'Cada Pokémon no Banco do oponente recebeu {n} de dano.',
  logDanoSiMesmo: '{carta} causou {n} de dano a si mesmo.',
  logCurou: '{carta} curou {n} de dano.',
  logMoedaCara: 'Moeda: cara.', logMoedaCoroa: 'Moeda: coroa.',
  logDescartouEnergiaOponente: 'Uma Energia de {carta} foi descartada.',
  logCondicao: '{carta} ficou {condicao}.',
  logTrocouAtivoOponente: 'O Ativo do oponente foi trocado.',
  logTrocouAtivo: '{carta} virou o Ativo.', logPromoveu: '{carta} virou o novo Ativo.',
  logVoltouParaMao: '{carta} voltou para a mão.',
  logRevelouFundo: 'Revelou {n} Pokémon com o ataque no fundo do deck.',
  logEmbaralhouMaoCada: 'Cada jogador embaralhou a mão e comprou {n}.',
  logNocaute: '{carta} foi nocauteado!', logPremio: '{jogador} pegou {n} carta(s) de Prêmio.',
  logVeneno: '{carta} sofreu dano de veneno.', logQueimadura: '{carta} sofreu dano de queimadura.',
  logAcordou: '{carta} acordou.', logConfusao: '{carta} se machucou na confusão.',
  logVitoria: '{jogador} venceu a partida.',
  cond_queimado: 'Queimado', cond_envenenado: 'Envenenado', cond_adormecido: 'Adormecido',
  cond_paralisado: 'Paralisado', cond_confuso: 'Confuso',
  motivo_premios: 'todos os Prêmios pegos', motivo_semPokemon: 'sem Pokémon em jogo',
  motivo_deckVazio: 'deck vazio ao comprar', motivo_desistencia: 'desistência',
  exportarCarreira: 'Exportar carreira', importarSave: 'Importar carreira',
  saveImportado: 'Save importado.', saveInvalido: 'Arquivo de save inválido.',
  carreiraCriada: 'Carreira criada!', escolhaDeckInicial: 'Escolha seu deck inicial.',
});
Object.assign(STRINGS.en, {
  versaoFundacao: 'v0.2 — minimal battle vs AI',
  novoJogo: 'New game', carregarJogo: 'Load game',
  suasCarreiras: 'Your careers', nenhumaCarreira: 'No saved careers yet. Start a new game.',
  nomeDaCarreira: 'Name of this career', criarCarreira: 'Create career',
  excluir: 'Delete', confirmarExclusao: 'Delete career "{nome}"? Its file will be removed (automatic backups stay in save/backups).',
  carreiraCarregada: 'Loaded career', voltarCarreiras: 'Switch career',
  arquivoSave: 'File', vitorias: 'Wins', derrotas: 'Losses',
  batalhaAleatoria: 'Random battle', batalhaEspelho: 'Mirror Battle',
  batalhaAleatoriaDesc: 'Against a type-specialist AI at your level.',
  batalhaEspelhoDesc: 'The AI uses exactly the same deck as you.',
  recompensaInfo: 'Win: 400 coins + 1 pack. Loss: 250 coins. No penalty for losing.',
  pacotesGuardados: 'Stored packs (opening coming soon)',
  escolhaAtivo: 'Choose your Active Pokémon and who goes to the Bench, then start.',
  comecarBatalha: 'Start battle', suaMao: 'Your hand', banco: 'Bench', ativo: 'Active',
  premios: 'Prizes', deck: 'Deck', descarte: 'Discard', maoOponente: "Opponent's hand",
  encerrarTurno: 'End turn', desistir: 'Concede', recuar: 'Retreat',
  seuTurno: 'Your turn', turnoOponente: "Opponent's turn", registro: 'Battle log',
  escolhaNovoAtivo: 'Choose the new Active Pokémon:', escolhaAlvoBanco: 'Choose the Bench target:',
  escolhaBusca: 'Choose cards to take (max {max}):', escolhaBrock: 'Choose up to 2 Basic Pokémon or 1 Evolution Pokémon:', confirmar: 'Confirm', cancelar: 'Cancel',
  buscaSelecionadas: '{n}/{max} selected', verMesa: 'View the board', voltarEscolha: 'Back to choice', escolhaPendente: 'Choice pending', limiteBusca: 'Limit reached — deselect a card to swap.',
  vitoria: 'You won!', derrota: 'You lost.',
  recompensaRecebida: 'Reward: {moedas} coins{extra}.',
  recompensaPacote: ' + {n} stored pack',
  voltarCarreira: 'Back to Career',
  efeitoNaoSuportado: 'effect not supported yet',
  seloSemSuporte: 'unsupported',
  deckSemSuporte: '{n} unsupported card(s) in this deck: the effect does not work in battle yet (you can still use them).',
  energiaAnexadaTurno: 'Energy already attached this turn',
  cliqueCartaAcoes: 'Click a card in hand to play/attach it. Click your Active Pokémon attacks to attack.',
  baixarNoBanco: 'Play to Bench', anexarEnergia: 'Attach Energy to:', jogarCarta: 'Play',
  equiparEm: 'Attach to:', hp: 'HP',
  logInicio: 'The battle started. {primeiro} goes first.',
  logMulligan: '{jogador} had no Basic Pokémon, revealed their hand ({n} cards) and took a mulligan.',
  logTurno: "{jogador}'s turn.", logComprou: '{jogador} drew a card.',
  logComprouN: '{jogador} drew {n} card(s).', logBaixou: '{jogador} played {carta} to the Bench.',
  logEvoluiu: '{jogador} evolved into {carta}.',
  logAnexouEnergia: '{jogador} attached Energy to {carta}.',
  logTreinador: '{jogador} played {carta}.', logFerramenta: '{jogador} attached {carta} to {alvo}.',
  logEstadio: '{jogador} played the Stadium {carta}.',
  logBuscou: '{jogador} took {carta} from the deck.',
  logRecuou: '{jogador} retreated; {carta} is the new Active.',
  logAtaque: '{carta} attacked!', logAtaqueExtra: '{carta} can attack again!', logDano: '{carta} took {n} damage.',
  logDanoBanco: 'Benched {carta} took {n} damage.',
  logDanoBancoTodos: "Each of the opponent's Benched Pokémon took {n} damage.",
  logDanoSiMesmo: '{carta} did {n} damage to itself.',
  logCurou: '{carta} healed {n} damage.',
  logMoedaCara: 'Coin: heads.', logMoedaCoroa: 'Coin: tails.',
  logDescartouEnergiaOponente: 'An Energy from {carta} was discarded.',
  logCondicao: '{carta} became {condicao}.',
  logTrocouAtivoOponente: "The opponent's Active was switched.",
  logTrocouAtivo: '{carta} became the Active.', logPromoveu: '{carta} became the new Active.',
  logVoltouParaMao: '{carta} returned to the hand.',
  logRevelouFundo: 'Revealed {n} Pokémon with the attack from the bottom of the deck.',
  logEmbaralhouMaoCada: 'Each player shuffled their hand and drew {n}.',
  logNocaute: '{carta} was Knocked Out!', logPremio: '{jogador} took {n} Prize card(s).',
  logVeneno: '{carta} took poison damage.', logQueimadura: '{carta} took burn damage.',
  logAcordou: '{carta} woke up.', logConfusao: '{carta} hurt itself in confusion.',
  logVitoria: '{jogador} won the battle.',
  cond_queimado: 'Burned', cond_envenenado: 'Poisoned', cond_adormecido: 'Asleep',
  cond_paralisado: 'Paralyzed', cond_confuso: 'Confused',
  motivo_premios: 'all Prize cards taken', motivo_semPokemon: 'no Pokémon in play',
  motivo_deckVazio: 'deck empty on draw', motivo_desistencia: 'concession',
  exportarCarreira: 'Export career', importarSave: 'Import career',
  saveImportado: 'Save imported.', saveInvalido: 'Invalid save file.',
  carreiraCriada: 'Career created!', escolhaDeckInicial: 'Choose your starter deck.',
});
Object.assign(STRINGS.es, {
  versaoFundacao: 'v0.2 — batalla mínima contra la IA',
  novoJogo: 'Partida nueva', carregarJogo: 'Cargar partida',
  suasCarreiras: 'Tus carreras', nenhumaCarreira: 'Aún no hay carreras guardadas. Crea una partida nueva.',
  nomeDaCarreira: 'Nombre de esta carrera', criarCarreira: 'Crear carrera',
  excluir: 'Eliminar', confirmarExclusao: '¿Eliminar la carrera "{nome}"? Su archivo se borrará (las copias automáticas quedan en save/backups).',
  carreiraCarregada: 'Carrera cargada', voltarCarreiras: 'Cambiar de carrera',
  arquivoSave: 'Archivo', vitorias: 'Victorias', derrotas: 'Derrotas',
  batalhaAleatoria: 'Batalla aleatoria', batalhaEspelho: 'Batalla Espejo',
  batalhaAleatoriaDesc: 'Contra una IA especialista en un tipo, a tu nivel.',
  batalhaEspelhoDesc: 'La IA usa exactamente el mismo mazo que tú.',
  recompensaInfo: 'Victoria: 400 monedas + 1 sobre. Derrota: 250 monedas. Sin castigo por perder.',
  pacotesGuardados: 'Sobres guardados (apertura pronto)',
  escolhaAtivo: 'Elige tu Pokémon Activo y quién va a la Banca, luego empieza.',
  comecarBatalha: 'Empezar batalla', suaMao: 'Tu mano', banco: 'Banca', ativo: 'Activo',
  premios: 'Premios', deck: 'Mazo', descarte: 'Descarte', maoOponente: 'Mano del rival',
  encerrarTurno: 'Terminar turno', desistir: 'Rendirse', recuar: 'Retirar',
  seuTurno: 'Tu turno', turnoOponente: 'Turno del rival', registro: 'Registro de la partida',
  escolhaNovoAtivo: 'Elige el nuevo Pokémon Activo:', escolhaAlvoBanco: 'Elige el objetivo en la Banca:',
  escolhaBusca: 'Elige las cartas para tomar (máx. {max}):', escolhaBrock: 'Elige hasta 2 Pokémon Básicos o 1 Pokémon de Evolución:', confirmar: 'Confirmar', cancelar: 'Cancelar',
  buscaSelecionadas: '{n}/{max} seleccionadas', verMesa: 'Ver la mesa', voltarEscolha: 'Volver a la elección', escolhaPendente: 'Elección pendiente', limiteBusca: 'Límite alcanzado: deselecciona una carta para cambiar.',
  vitoria: '¡Ganaste!', derrota: 'Perdiste.',
  recompensaRecebida: 'Recompensa: {moedas} monedas{extra}.',
  recompensaPacote: ' + {n} sobre guardado',
  voltarCarreira: 'Volver a la Carrera',
  efeitoNaoSuportado: 'efecto aún no compatible',
  seloSemSuporte: 'sin soporte',
  deckSemSuporte: '{n} carta(s) sin soporte en este mazo: el efecto aún no funciona en batalla (puedes usarlas igual).',
  energiaAnexadaTurno: 'Energía ya unida en este turno',
  cliqueCartaAcoes: 'Haz clic en una carta de la mano para bajarla/unirla/jugarla. Haz clic en los ataques de tu Activo para atacar.',
  baixarNoBanco: 'Bajar a la Banca', anexarEnergia: 'Unir Energía a:', jogarCarta: 'Jugar',
  equiparEm: 'Equipar a:', hp: 'PS',
  logInicio: 'La partida empezó. {primeiro} juega primero.',
  logMulligan: '{jogador} no tenía Pokémon Básico, reveló su mano ({n} cartas) e hizo mulligan.',
  logTurno: 'Turno de {jogador}.', logComprou: '{jogador} robó una carta.',
  logComprouN: '{jogador} robó {n} carta(s).', logBaixou: '{jogador} bajó {carta} a la Banca.',
  logEvoluiu: '{jogador} evolucionó a {carta}.',
  logAnexouEnergia: '{jogador} unió Energía a {carta}.',
  logTreinador: '{jogador} jugó {carta}.', logFerramenta: '{jogador} equipó {carta} a {alvo}.',
  logEstadio: '{jogador} jugó el Estadio {carta}.',
  logBuscou: '{jogador} tomó {carta} del mazo.',
  logRecuou: '{jogador} se retiró; {carta} es el nuevo Activo.',
  logAtaque: '¡{carta} atacó!', logAtaqueExtra: '¡{carta} puede atacar de nuevo!', logDano: '{carta} recibió {n} de daño.',
  logDanoBanco: '{carta} en la Banca recibió {n} de daño.',
  logDanoBancoTodos: 'Cada Pokémon en la Banca rival recibió {n} de daño.',
  logDanoSiMesmo: '{carta} se hizo {n} de daño.',
  logCurou: '{carta} curó {n} de daño.',
  logMoedaCara: 'Moneda: cara.', logMoedaCoroa: 'Moneda: cruz.',
  logDescartouEnergiaOponente: 'Se descartó una Energía de {carta}.',
  logCondicao: '{carta} quedó {condicao}.',
  logTrocouAtivoOponente: 'Se cambió el Activo rival.',
  logTrocouAtivo: '{carta} pasó a ser el Activo.', logPromoveu: '{carta} es el nuevo Activo.',
  logVoltouParaMao: '{carta} volvió a la mano.',
  logRevelouFundo: 'Reveló {n} Pokémon con el ataque del fondo del mazo.',
  logEmbaralhouMaoCada: 'Cada jugador barajó su mano y robó {n}.',
  logNocaute: '¡{carta} quedó Fuera de Combate!', logPremio: '{jogador} tomó {n} carta(s) de Premio.',
  logVeneno: '{carta} sufrió daño de veneno.', logQueimadura: '{carta} sufrió daño de quemadura.',
  logAcordou: '{carta} se despertó.', logConfusao: '{carta} se hirió por confusión.',
  logVitoria: '{jogador} ganó la partida.',
  cond_queimado: 'Quemado', cond_envenenado: 'Envenenado', cond_adormecido: 'Dormido',
  cond_paralisado: 'Paralizado', cond_confuso: 'Confundido',
  motivo_premios: 'todos los Premios tomados', motivo_semPokemon: 'sin Pokémon en juego',
  motivo_deckVazio: 'mazo vacío al robar', motivo_desistencia: 'rendición',
  exportarCarreira: 'Exportar carrera', importarSave: 'Importar carrera',
  saveImportado: 'Guardado importado.', saveInvalido: 'Archivo de guardado inválido.',
  carreiraCriada: '¡Carrera creada!', escolhaDeckInicial: 'Elige tu mazo inicial.',
});
Object.assign(STRINGS.fr, {
  versaoFundacao: 'v0.2 — combat minimal contre l’IA',
  novoJogo: 'Nouvelle partie', carregarJogo: 'Charger une partie',
  suasCarreiras: 'Vos carrières', nenhumaCarreira: 'Aucune carrière enregistrée. Créez une nouvelle partie.',
  nomeDaCarreira: 'Nom de cette carrière', criarCarreira: 'Créer la carrière',
  excluir: 'Supprimer', confirmarExclusao: 'Supprimer la carrière « {nome} » ? Son fichier sera effacé (les sauvegardes automatiques restent dans save/backups).',
  carreiraCarregada: 'Carrière chargée', voltarCarreiras: 'Changer de carrière',
  arquivoSave: 'Fichier', vitorias: 'Victoires', derrotas: 'Défaites',
  batalhaAleatoria: 'Combat aléatoire', batalhaEspelho: 'Combat Miroir',
  batalhaAleatoriaDesc: 'Contre une IA spécialiste d’un type, à votre niveau.',
  batalhaEspelhoDesc: 'L’IA utilise exactement le même deck que vous.',
  recompensaInfo: 'Victoire : 400 pièces + 1 booster. Défaite : 250 pièces. Aucune pénalité.',
  pacotesGuardados: 'Boosters stockés (ouverture bientôt)',
  escolhaAtivo: 'Choisissez votre Pokémon Actif et le Banc, puis commencez.',
  comecarBatalha: 'Commencer le combat', suaMao: 'Votre main', banco: 'Banc', ativo: 'Actif',
  premios: 'Récompenses', deck: 'Deck', descarte: 'Défausse', maoOponente: 'Main adverse',
  encerrarTurno: 'Fin du tour', desistir: 'Abandonner', recuar: 'Retraite',
  seuTurno: 'Votre tour', turnoOponente: 'Tour adverse', registro: 'Journal du combat',
  escolhaNovoAtivo: 'Choisissez le nouveau Pokémon Actif :', escolhaAlvoBanco: 'Choisissez la cible sur le Banc :',
  escolhaBusca: 'Choisissez les cartes à prendre (max {max}) :', escolhaBrock: 'Choisissez jusqu’à 2 Pokémon de Base ou 1 Pokémon Évolution :', confirmar: 'Confirmer', cancelar: 'Annuler',
  buscaSelecionadas: '{n}/{max} sélectionnées', verMesa: 'Voir le plateau', voltarEscolha: 'Retour au choix', escolhaPendente: 'Choix en attente', limiteBusca: 'Limite atteinte — désélectionnez une carte pour échanger.',
  vitoria: 'Vous avez gagné !', derrota: 'Vous avez perdu.',
  recompensaRecebida: 'Récompense : {moedas} pièces{extra}.',
  recompensaPacote: ' + {n} booster stocké',
  voltarCarreira: 'Retour à la Carrière',
  efeitoNaoSuportado: 'effet pas encore pris en charge',
  seloSemSuporte: 'non pris en charge',
  deckSemSuporte: '{n} carte(s) non prise(s) en charge dans ce deck : l\'effet ne fonctionne pas encore en combat (utilisables quand même).',
  energiaAnexadaTurno: 'Énergie déjà attachée ce tour',
  cliqueCartaAcoes: 'Cliquez une carte en main pour la jouer/l’attacher. Cliquez les attaques de votre Actif pour attaquer.',
  baixarNoBanco: 'Poser sur le Banc', anexarEnergia: 'Attacher l’Énergie à :', jogarCarta: 'Jouer',
  equiparEm: 'Équiper :', hp: 'PV',
  logInicio: 'Le combat a commencé. {primeiro} joue en premier.',
  logMulligan: '{jogador} n’avait pas de Pokémon de Base, a révélé sa main ({n} cartes) : mulligan.',
  logTurno: 'Tour de {jogador}.', logComprou: '{jogador} a pioché une carte.',
  logComprouN: '{jogador} a pioché {n} carte(s).', logBaixou: '{jogador} a posé {carta} sur le Banc.',
  logEvoluiu: '{jogador} a évolué en {carta}.',
  logAnexouEnergia: '{jogador} a attaché une Énergie à {carta}.',
  logTreinador: '{jogador} a joué {carta}.', logFerramenta: '{jogador} a équipé {carta} sur {alvo}.',
  logEstadio: '{jogador} a joué le Stade {carta}.',
  logBuscou: '{jogador} a pris {carta} du deck.',
  logRecuou: '{jogador} a fait retraite ; {carta} est le nouvel Actif.',
  logAtaque: '{carta} a attaqué !', logAtaqueExtra: '{carta} peut attaquer à nouveau !', logDano: '{carta} a reçu {n} dégâts.',
  logDanoBanco: '{carta} sur le Banc a reçu {n} dégâts.',
  logDanoBancoTodos: 'Chaque Pokémon du Banc adverse a reçu {n} dégâts.',
  logDanoSiMesmo: '{carta} s’est infligé {n} dégâts.',
  logCurou: '{carta} a soigné {n} dégâts.',
  logMoedaCara: 'Pièce : face.', logMoedaCoroa: 'Pièce : pile.',
  logDescartouEnergiaOponente: 'Une Énergie de {carta} a été défaussée.',
  logCondicao: '{carta} est {condicao}.',
  logTrocouAtivoOponente: 'L’Actif adverse a été échangé.',
  logTrocouAtivo: '{carta} devient l’Actif.', logPromoveu: '{carta} devient le nouvel Actif.',
  logVoltouParaMao: '{carta} est retourné en main.',
  logRevelouFundo: 'A révélé {n} Pokémon avec l’attaque sous le deck.',
  logEmbaralhouMaoCada: 'Chaque joueur a mélangé sa main et pioché {n}.',
  logNocaute: '{carta} est K.O. !', logPremio: '{jogador} a pris {n} carte(s) Récompense.',
  logVeneno: '{carta} a subi les dégâts du poison.', logQueimadura: '{carta} a subi les dégâts de brûlure.',
  logAcordou: '{carta} s’est réveillé.', logConfusao: '{carta} s’est blessé dans sa confusion.',
  logVitoria: '{jogador} a gagné le combat.',
  cond_queimado: 'Brûlé', cond_envenenado: 'Empoisonné', cond_adormecido: 'Endormi',
  cond_paralisado: 'Paralysé', cond_confuso: 'Confus',
  motivo_premios: 'toutes les Récompenses prises', motivo_semPokemon: 'plus de Pokémon en jeu',
  motivo_deckVazio: 'deck vide à la pioche', motivo_desistencia: 'abandon',
  exportarCarreira: 'Exporter la carrière', importarSave: 'Importer une carrière',
  saveImportado: 'Sauvegarde importée.', saveInvalido: 'Fichier de sauvegarde invalide.',
  carreiraCriada: 'Carrière créée !', escolhaDeckInicial: 'Choisissez votre deck de départ.',
});
Object.assign(STRINGS.de, {
  versaoFundacao: 'v0.2 — Minimalkampf gegen die KI',
  novoJogo: 'Neues Spiel', carregarJogo: 'Spiel laden',
  suasCarreiras: 'Deine Karrieren', nenhumaCarreira: 'Noch keine gespeicherten Karrieren. Starte ein neues Spiel.',
  nomeDaCarreira: 'Name dieser Karriere', criarCarreira: 'Karriere erstellen',
  excluir: 'Löschen', confirmarExclusao: 'Karriere „{nome}“ löschen? Ihre Datei wird entfernt (automatische Backups bleiben in save/backups).',
  carreiraCarregada: 'Geladene Karriere', voltarCarreiras: 'Karriere wechseln',
  arquivoSave: 'Datei', vitorias: 'Siege', derrotas: 'Niederlagen',
  batalhaAleatoria: 'Zufallskampf', batalhaEspelho: 'Spiegelkampf',
  batalhaAleatoriaDesc: 'Gegen eine typ-spezialisierte KI auf deinem Niveau.',
  batalhaEspelhoDesc: 'Die KI nutzt exakt dasselbe Deck wie du.',
  recompensaInfo: 'Sieg: 400 Münzen + 1 Booster. Niederlage: 250 Münzen. Keine Strafe.',
  pacotesGuardados: 'Gespeicherte Booster (Öffnen bald)',
  escolhaAtivo: 'Wähle dein Aktives Pokémon und die Bank, dann starte.',
  comecarBatalha: 'Kampf starten', suaMao: 'Deine Hand', banco: 'Bank', ativo: 'Aktiv',
  premios: 'Preiskarten', deck: 'Deck', descarte: 'Ablage', maoOponente: 'Hand des Gegners',
  encerrarTurno: 'Zug beenden', desistir: 'Aufgeben', recuar: 'Rückzug',
  seuTurno: 'Dein Zug', turnoOponente: 'Zug des Gegners', registro: 'Kampfprotokoll',
  escolhaNovoAtivo: 'Wähle das neue Aktive Pokémon:', escolhaAlvoBanco: 'Wähle das Ziel auf der Bank:',
  escolhaBusca: 'Wähle die Karten zum Nehmen (max. {max}):', escolhaBrock: 'Wähle bis zu 2 Basis-Pokémon oder 1 Entwicklungs-Pokémon:', confirmar: 'Bestätigen', cancelar: 'Abbrechen',
  buscaSelecionadas: '{n}/{max} ausgewählt', verMesa: 'Spielfeld ansehen', voltarEscolha: 'Zurück zur Auswahl', escolhaPendente: 'Auswahl ausstehend', limiteBusca: 'Limit erreicht – wähle eine Karte ab, um zu tauschen.',
  vitoria: 'Du hast gewonnen!', derrota: 'Du hast verloren.',
  recompensaRecebida: 'Belohnung: {moedas} Münzen{extra}.',
  recompensaPacote: ' + {n} gespeicherter Booster',
  voltarCarreira: 'Zurück zur Karriere',
  efeitoNaoSuportado: 'Effekt noch nicht unterstützt',
  seloSemSuporte: 'nicht unterstützt',
  deckSemSuporte: '{n} nicht unterstützte Karte(n) in diesem Deck: Der Effekt funktioniert im Kampf noch nicht (trotzdem nutzbar).',
  energiaAnexadaTurno: 'Energie in diesem Zug schon angelegt',
  cliqueCartaAcoes: 'Klicke eine Handkarte zum Ausspielen/Anlegen. Klicke die Attacken deines Aktiven zum Angreifen.',
  baixarNoBanco: 'Auf die Bank', anexarEnergia: 'Energie anlegen an:', jogarCarta: 'Spielen',
  equiparEm: 'Ausrüsten:', hp: 'KP',
  logInicio: 'Der Kampf hat begonnen. {primeiro} beginnt.',
  logMulligan: '{jogador} hatte kein Basis-Pokémon, deckte die Hand auf ({n} Karten) und nahm einen Mulligan.',
  logTurno: 'Zug von {jogador}.', logComprou: '{jogador} zog eine Karte.',
  logComprouN: '{jogador} zog {n} Karte(n).', logBaixou: '{jogador} legte {carta} auf die Bank.',
  logEvoluiu: '{jogador} entwickelte sich zu {carta}.',
  logAnexouEnergia: '{jogador} legte Energie an {carta} an.',
  logTreinador: '{jogador} spielte {carta}.', logFerramenta: '{jogador} rüstete {alvo} mit {carta} aus.',
  logEstadio: '{jogador} spielte die Stadionkarte {carta}.',
  logBuscou: '{jogador} nahm {carta} aus dem Deck.',
  logRecuou: '{jogador} zog sich zurück; {carta} ist das neue Aktive.',
  logAtaque: '{carta} griff an!', logAtaqueExtra: '{carta} kann erneut angreifen!', logDano: '{carta} erlitt {n} Schaden.',
  logDanoBanco: '{carta} auf der Bank erlitt {n} Schaden.',
  logDanoBancoTodos: 'Jedes Pokémon auf der gegnerischen Bank erlitt {n} Schaden.',
  logDanoSiMesmo: '{carta} fügte sich {n} Schaden zu.',
  logCurou: '{carta} heilte {n} Schaden.',
  logMoedaCara: 'Münze: Kopf.', logMoedaCoroa: 'Münze: Zahl.',
  logDescartouEnergiaOponente: 'Eine Energie von {carta} wurde abgelegt.',
  logCondicao: '{carta} ist jetzt {condicao}.',
  logTrocouAtivoOponente: 'Das Aktive des Gegners wurde ausgetauscht.',
  logTrocouAtivo: '{carta} wurde das Aktive.', logPromoveu: '{carta} wurde das neue Aktive.',
  logVoltouParaMao: '{carta} kehrte auf die Hand zurück.',
  logRevelouFundo: 'Deckte {n} Pokémon mit der Attacke vom Deckende auf.',
  logEmbaralhouMaoCada: 'Jeder Spieler mischte die Hand und zog {n}.',
  logNocaute: '{carta} wurde kampfunfähig!', logPremio: '{jogador} nahm {n} Preiskarte(n).',
  logVeneno: '{carta} erlitt Giftschaden.', logQueimadura: '{carta} erlitt Verbrennungsschaden.',
  logAcordou: '{carta} wachte auf.', logConfusao: '{carta} verletzte sich in Verwirrung.',
  logVitoria: '{jogador} gewann den Kampf.',
  cond_queimado: 'Verbrannt', cond_envenenado: 'Vergiftet', cond_adormecido: 'Schlafend',
  cond_paralisado: 'Paralysiert', cond_confuso: 'Verwirrt',
  motivo_premios: 'alle Preiskarten genommen', motivo_semPokemon: 'keine Pokémon mehr im Spiel',
  motivo_deckVazio: 'Deck leer beim Ziehen', motivo_desistencia: 'Aufgabe',
  exportarCarreira: 'Karriere exportieren', importarSave: 'Karriere importieren',
  saveImportado: 'Spielstand importiert.', saveInvalido: 'Ungültige Spielstanddatei.',
  carreiraCriada: 'Karriere erstellt!', escolhaDeckInicial: 'Wähle dein Starterdeck.',
});
Object.assign(STRINGS.it, {
  versaoFundacao: 'v0.2 — battaglia minima contro l’IA',
  novoJogo: 'Nuova partita', carregarJogo: 'Carica partita',
  suasCarreiras: 'Le tue carriere', nenhumaCarreira: 'Nessuna carriera salvata. Crea una nuova partita.',
  nomeDaCarreira: 'Nome di questa carriera', criarCarreira: 'Crea carriera',
  excluir: 'Elimina', confirmarExclusao: 'Eliminare la carriera "{nome}"? Il suo file verrà rimosso (i backup automatici restano in save/backups).',
  carreiraCarregada: 'Carriera caricata', voltarCarreiras: 'Cambia carriera',
  arquivoSave: 'File', vitorias: 'Vittorie', derrotas: 'Sconfitte',
  batalhaAleatoria: 'Battaglia casuale', batalhaEspelho: 'Battaglia Specchio',
  batalhaAleatoriaDesc: 'Contro un’IA specializzata in un tipo, al tuo livello.',
  batalhaEspelhoDesc: 'L’IA usa esattamente lo stesso mazzo tuo.',
  recompensaInfo: 'Vittoria: 400 monete + 1 bustina. Sconfitta: 250 monete. Nessuna penalità.',
  pacotesGuardados: 'Bustine conservate (apertura presto)',
  escolhaAtivo: 'Scegli il Pokémon Attivo e la Panchina, poi inizia.',
  comecarBatalha: 'Inizia battaglia', suaMao: 'La tua mano', banco: 'Panchina', ativo: 'Attivo',
  premios: 'Premi', deck: 'Mazzo', descarte: 'Scarti', maoOponente: 'Mano avversaria',
  encerrarTurno: 'Fine turno', desistir: 'Arrenditi', recuar: 'Ritirata',
  seuTurno: 'Il tuo turno', turnoOponente: 'Turno avversario', registro: 'Registro battaglia',
  escolhaNovoAtivo: 'Scegli il nuovo Pokémon Attivo:', escolhaAlvoBanco: 'Scegli il bersaglio in Panchina:',
  escolhaBusca: 'Scegli le carte da prendere (max {max}):', escolhaBrock: 'Scegli fino a 2 Pokémon Base o 1 Pokémon Evoluzione:', confirmar: 'Conferma', cancelar: 'Annulla',
  buscaSelecionadas: '{n}/{max} selezionate', verMesa: 'Vedi il campo', voltarEscolha: 'Torna alla scelta', escolhaPendente: 'Scelta in sospeso', limiteBusca: 'Limite raggiunto: deseleziona una carta per scambiare.',
  vitoria: 'Hai vinto!', derrota: 'Hai perso.',
  recompensaRecebida: 'Ricompensa: {moedas} monete{extra}.',
  recompensaPacote: ' + {n} bustina conservata',
  voltarCarreira: 'Torna alla Carriera',
  efeitoNaoSuportado: 'effetto non ancora supportato',
  seloSemSuporte: 'non supportata',
  deckSemSuporte: '{n} carta/e non supportata/e in questo mazzo: l\'effetto non funziona ancora in battaglia (puoi usarle comunque).',
  energiaAnexadaTurno: 'Energia già assegnata in questo turno',
  cliqueCartaAcoes: 'Clicca una carta in mano per giocarla/assegnarla. Clicca gli attacchi del tuo Attivo per attaccare.',
  baixarNoBanco: 'Metti in Panchina', anexarEnergia: 'Assegna Energia a:', jogarCarta: 'Gioca',
  equiparEm: 'Equipaggia:', hp: 'PS',
  logInicio: 'La battaglia è iniziata. {primeiro} gioca per primo.',
  logMulligan: '{jogador} non aveva Pokémon Base, ha rivelato la mano ({n} carte) e ha fatto mulligan.',
  logTurno: 'Turno di {jogador}.', logComprou: '{jogador} ha pescato una carta.',
  logComprouN: '{jogador} ha pescato {n} carta/e.', logBaixou: '{jogador} ha messo {carta} in Panchina.',
  logEvoluiu: '{jogador} si è evoluto in {carta}.',
  logAnexouEnergia: '{jogador} ha assegnato Energia a {carta}.',
  logTreinador: '{jogador} ha giocato {carta}.', logFerramenta: '{jogador} ha equipaggiato {carta} su {alvo}.',
  logEstadio: '{jogador} ha giocato lo Stadio {carta}.',
  logBuscou: '{jogador} ha preso {carta} dal mazzo.',
  logRecuou: '{jogador} si è ritirato; {carta} è il nuovo Attivo.',
  logAtaque: '{carta} ha attaccato!', logAtaqueExtra: '{carta} può attaccare di nuovo!', logDano: '{carta} ha subito {n} danni.',
  logDanoBanco: '{carta} in Panchina ha subito {n} danni.',
  logDanoBancoTodos: 'Ogni Pokémon in Panchina avversaria ha subito {n} danni.',
  logDanoSiMesmo: '{carta} si è inflitto {n} danni.',
  logCurou: '{carta} ha curato {n} danni.',
  logMoedaCara: 'Moneta: testa.', logMoedaCoroa: 'Moneta: croce.',
  logDescartouEnergiaOponente: 'Un’Energia di {carta} è stata scartata.',
  logCondicao: '{carta} è {condicao}.',
  logTrocouAtivoOponente: 'L’Attivo avversario è stato sostituito.',
  logTrocouAtivo: '{carta} è diventato l’Attivo.', logPromoveu: '{carta} è il nuovo Attivo.',
  logVoltouParaMao: '{carta} è tornato in mano.',
  logRevelouFundo: 'Ha rivelato {n} Pokémon con l’attacco dal fondo del mazzo.',
  logEmbaralhouMaoCada: 'Ogni giocatore ha mescolato la mano e pescato {n}.',
  logNocaute: '{carta} è stato messo KO!', logPremio: '{jogador} ha preso {n} carta/e Premio.',
  logVeneno: '{carta} ha subito danni da veleno.', logQueimadura: '{carta} ha subito danni da scottatura.',
  logAcordou: '{carta} si è svegliato.', logConfusao: '{carta} si è ferito per confusione.',
  logVitoria: '{jogador} ha vinto la battaglia.',
  cond_queimado: 'Scottato', cond_envenenado: 'Avvelenato', cond_adormecido: 'Addormentato',
  cond_paralisado: 'Paralizzato', cond_confuso: 'Confuso',
  motivo_premios: 'tutti i Premi presi', motivo_semPokemon: 'nessun Pokémon in gioco',
  motivo_deckVazio: 'mazzo vuoto alla pesca', motivo_desistencia: 'resa',
  exportarCarreira: 'Esporta carriera', importarSave: 'Importa carriera',
  saveImportado: 'Salvataggio importato.', saveInvalido: 'File di salvataggio non valido.',
  carreiraCriada: 'Carriera creata!', escolhaDeckInicial: 'Scegli il tuo mazzo iniziale.',
});

Object.assign(STRINGS['pt-BR'], {
  version: 'v0.2',
  homeFoundationNote: 'v0.2: saves múltiplos de Carreira (Novo jogo / Carregar jogo) e batalha mínima contra a IA — batalha aleatória e Batalha Espelho, com recompensas salvas na carreira. Abertura de pacotes, construtor de decks e editores entram nas próximas fases.',
  careerNote: 'Pacotes ganhos ficam guardados como crédito até a abertura de pacotes existir.',
});
Object.assign(STRINGS.en, {
  version: 'v0.2',
  homeFoundationNote: 'v0.2: multiple Career saves (New game / Load game) and a minimal battle vs AI — random battle and Mirror Battle, with rewards saved to your career. Pack opening, deck builder and editors come next.',
  careerNote: 'Packs you win are stored as credit until pack opening exists.',
});
Object.assign(STRINGS.es, {
  version: 'v0.2',
  homeFoundationNote: 'v0.2: múltiples guardados de Carrera (Partida nueva / Cargar partida) y batalla mínima contra la IA — batalla aleatoria y Batalla Espejo, con recompensas guardadas. Apertura de sobres, constructor de mazos y editores vienen después.',
  careerNote: 'Los sobres ganados quedan guardados como crédito hasta que exista la apertura.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.2',
  homeFoundationNote: 'v0.2 : sauvegardes de Carrière multiples (Nouvelle partie / Charger) et combat minimal contre l’IA — combat aléatoire et Combat Miroir, récompenses enregistrées. Ouverture de boosters, constructeur de decks et éditeurs ensuite.',
  careerNote: 'Les boosters gagnés sont stockés en crédit jusqu’à l’ouverture de boosters.',
});
Object.assign(STRINGS.de, {
  version: 'v0.2',
  homeFoundationNote: 'v0.2: mehrere Karriere-Spielstände (Neues Spiel / Laden) und Minimalkampf gegen die KI — Zufalls- und Spiegelkampf, Belohnungen werden gespeichert. Booster öffnen, Deckbau und Editoren folgen.',
  careerNote: 'Gewonnene Booster bleiben als Guthaben gespeichert, bis das Öffnen existiert.',
});
Object.assign(STRINGS.it, {
  version: 'v0.2',
  homeFoundationNote: 'v0.2: salvataggi Carriera multipli (Nuova partita / Carica) e battaglia minima contro l’IA — battaglia casuale e Specchio, ricompense salvate. Apertura bustine, costruzione mazzi ed editori in seguito.',
  careerNote: 'Le bustine vinte restano come credito finché non esisterà l’apertura.',
});
Object.assign(STRINGS['pt-BR'], { basicEnergy: 'Energia Básica' });
Object.assign(STRINGS.en, { basicEnergy: 'Basic Energy' });
Object.assign(STRINGS.es, { basicEnergy: 'Energía Básica' });
Object.assign(STRINGS.fr, { basicEnergy: 'Énergie de Base' });
Object.assign(STRINGS.de, { basicEnergy: 'Basis-Energie' });
Object.assign(STRINGS.it, { basicEnergy: 'Energia Base' });

// ---- v0.2.1: cara/coroa, escolha obrigatória em destaque, arrastar ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1: batalha em tela única com arrastar e soltar, cara ou coroa no início, mão do oponente virada e escolhas obrigatórias em destaque. Abertura de pacotes, construtor de decks e editores entram nas próximas fases.',
  cara: 'Cara', coroa: 'Coroa',
  moedaVoceComeca: 'Deu cara! Você começa a partida.',
  moedaComputadorComeca: 'Deu coroa! O computador começa a partida.',
  logMoedaInicial: 'Cara ou coroa: {moeda}. {primeiro} joga primeiro.',
  escolhaObrigatoria: 'Escolha obrigatória',
  escolhaTrocarAtivo: 'Seu Pokémon Ativo vai para o Banco. Clique num Pokémon do seu Banco para ele virar o Ativo:',
  cliquePokemonDestacado: 'Clique num dos Pokémon destacados para continuar.',
  primeiroTurnoSemAtaque: 'Quem começa não pode atacar no primeiro turno.',
  primeiroTurnoSemApoiador: 'Quem começa não pode jogar Apoiador no primeiro turno.',
  primeiroTurnoSemEvolucao: 'Não dá para evoluir no seu primeiro turno.',
  mostrarRegistro: 'Registro', arrasteDica: 'Arraste a carta até o alvo ou clique nela.',
  solteNoBanco: 'Banco', recompensaDesistencia: 'Você desistiu: sem recompensa.',
  tipoEnergia_Grass: 'Grama', tipoEnergia_Fire: 'Fogo', tipoEnergia_Water: 'Água',
  tipoEnergia_Lightning: 'Elétrica', tipoEnergia_Psychic: 'Psíquica',
  tipoEnergia_Fighting: 'Lutador', tipoEnergia_Darkness: 'Sombria',
  tipoEnergia_Metal: 'Metal', tipoEnergia_Colorless: 'Incolor',
});
Object.assign(STRINGS.en, {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1: one-screen battle with drag and drop, coin flip at the start, opponent hand face down and mandatory choices highlighted. Pack opening, deck builder and editors come next.',
  cara: 'Heads', coroa: 'Tails',
  moedaVoceComeca: 'Heads! You go first.',
  moedaComputadorComeca: 'Tails! The computer goes first.',
  logMoedaInicial: 'Coin flip: {moeda}. {primeiro} goes first.',
  escolhaObrigatoria: 'Mandatory choice',
  escolhaTrocarAtivo: 'Your Active Pokémon goes to the Bench. Click a Benched Pokémon to make it Active:',
  cliquePokemonDestacado: 'Click one of the highlighted Pokémon to continue.',
  primeiroTurnoSemAtaque: 'The player who goes first cannot attack on the first turn.',
  primeiroTurnoSemApoiador: 'The player who goes first cannot play a Supporter on the first turn.',
  primeiroTurnoSemEvolucao: 'You cannot evolve on your first turn.',
  mostrarRegistro: 'Log', arrasteDica: 'Drag the card onto its target or click it.',
  solteNoBanco: 'Bench', recompensaDesistencia: 'You conceded: no reward.',
  tipoEnergia_Grass: 'Grass', tipoEnergia_Fire: 'Fire', tipoEnergia_Water: 'Water',
  tipoEnergia_Lightning: 'Lightning', tipoEnergia_Psychic: 'Psychic',
  tipoEnergia_Fighting: 'Fighting', tipoEnergia_Darkness: 'Darkness',
  tipoEnergia_Metal: 'Metal', tipoEnergia_Colorless: 'Colorless',
});
Object.assign(STRINGS.es, {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1: batalla en una sola pantalla con arrastrar y soltar, cara o cruz al inicio, mano del rival boca abajo y elecciones obligatorias destacadas. Apertura de sobres, constructor de mazos y editores vienen después.',
  cara: 'Cara', coroa: 'Cruz',
  moedaVoceComeca: '¡Salió cara! Tú empiezas la partida.',
  moedaComputadorComeca: '¡Salió cruz! El ordenador empieza la partida.',
  logMoedaInicial: 'Cara o cruz: {moeda}. {primeiro} juega primero.',
  escolhaObrigatoria: 'Elección obligatoria',
  escolhaTrocarAtivo: 'Tu Pokémon Activo va a la Banca. Haz clic en un Pokémon de tu Banca para que sea el Activo:',
  cliquePokemonDestacado: 'Haz clic en uno de los Pokémon destacados para continuar.',
  primeiroTurnoSemAtaque: 'Quien empieza no puede atacar en el primer turno.',
  primeiroTurnoSemApoiador: 'Quien empieza no puede jugar un Partidario en el primer turno.',
  primeiroTurnoSemEvolucao: 'No puedes evolucionar en tu primer turno.',
  mostrarRegistro: 'Registro', arrasteDica: 'Arrastra la carta hasta el objetivo o haz clic en ella.',
  solteNoBanco: 'Banca', recompensaDesistencia: 'Te rendiste: sin recompensa.',
  tipoEnergia_Grass: 'Planta', tipoEnergia_Fire: 'Fuego', tipoEnergia_Water: 'Agua',
  tipoEnergia_Lightning: 'Rayo', tipoEnergia_Psychic: 'Psíquica',
  tipoEnergia_Fighting: 'Lucha', tipoEnergia_Darkness: 'Oscura',
  tipoEnergia_Metal: 'Metálica', tipoEnergia_Colorless: 'Incolora',
});
Object.assign(STRINGS.fr, {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1 : combat sur un seul écran avec glisser-déposer, pile ou face au début, main adverse face cachée et choix obligatoires en évidence. Ouverture de boosters, constructeur de decks et éditeurs ensuite.',
  cara: 'Pile', coroa: 'Face',
  moedaVoceComeca: 'Pile ! Vous commencez la partie.',
  moedaComputadorComeca: 'Face ! L’ordinateur commence la partie.',
  logMoedaInicial: 'Pile ou face : {moeda}. {primeiro} joue en premier.',
  escolhaObrigatoria: 'Choix obligatoire',
  escolhaTrocarAtivo: 'Votre Pokémon Actif va sur le Banc. Cliquez sur un Pokémon de votre Banc pour le rendre Actif :',
  cliquePokemonDestacado: 'Cliquez sur un des Pokémon en évidence pour continuer.',
  primeiroTurnoSemAtaque: 'Le joueur qui commence ne peut pas attaquer au premier tour.',
  primeiroTurnoSemApoiador: 'Le joueur qui commence ne peut pas jouer de Supporter au premier tour.',
  primeiroTurnoSemEvolucao: 'Impossible d’évoluer lors de votre premier tour.',
  mostrarRegistro: 'Journal', arrasteDica: 'Glissez la carte sur sa cible ou cliquez dessus.',
  solteNoBanco: 'Banc', recompensaDesistencia: 'Vous avez abandonné : aucune récompense.',
  tipoEnergia_Grass: 'Plante', tipoEnergia_Fire: 'Feu', tipoEnergia_Water: 'Eau',
  tipoEnergia_Lightning: 'Électrique', tipoEnergia_Psychic: 'Psy',
  tipoEnergia_Fighting: 'Combat', tipoEnergia_Darkness: 'Obscurité',
  tipoEnergia_Metal: 'Métal', tipoEnergia_Colorless: 'Incolore',
});
Object.assign(STRINGS.de, {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1: Kampf auf einem Bildschirm mit Ziehen und Ablegen, Münzwurf am Anfang, verdeckte gegnerische Hand und hervorgehobene Pflichtwahlen. Booster öffnen, Deckbau und Editoren folgen.',
  cara: 'Kopf', coroa: 'Zahl',
  moedaVoceComeca: 'Kopf! Du beginnst die Partie.',
  moedaComputadorComeca: 'Zahl! Der Computer beginnt die Partie.',
  logMoedaInicial: 'Münzwurf: {moeda}. {primeiro} beginnt.',
  escolhaObrigatoria: 'Pflichtwahl',
  escolhaTrocarAtivo: 'Dein Aktives Pokémon geht auf die Bank. Klicke auf ein Pokémon auf deiner Bank, damit es Aktiv wird:',
  cliquePokemonDestacado: 'Klicke auf eines der hervorgehobenen Pokémon, um weiterzumachen.',
  primeiroTurnoSemAtaque: 'Wer beginnt, kann im ersten Zug nicht angreifen.',
  primeiroTurnoSemApoiador: 'Wer beginnt, kann im ersten Zug keinen Unterstützer spielen.',
  primeiroTurnoSemEvolucao: 'In deinem ersten Zug kannst du nicht entwickeln.',
  mostrarRegistro: 'Protokoll', arrasteDica: 'Ziehe die Karte auf ihr Ziel oder klicke sie an.',
  solteNoBanco: 'Bank', recompensaDesistencia: 'Du hast aufgegeben: keine Belohnung.',
  tipoEnergia_Grass: 'Pflanze', tipoEnergia_Fire: 'Feuer', tipoEnergia_Water: 'Wasser',
  tipoEnergia_Lightning: 'Elektro', tipoEnergia_Psychic: 'Psycho',
  tipoEnergia_Fighting: 'Kampf', tipoEnergia_Darkness: 'Unlicht',
  tipoEnergia_Metal: 'Metall', tipoEnergia_Colorless: 'Farblos',
});
Object.assign(STRINGS.it, {
  version: 'v0.2.1',
  homeFoundationNote: 'v0.2.1: battaglia su una sola schermata con trascina e rilascia, testa o croce all’inizio, mano avversaria coperta e scelte obbligatorie in evidenza. Apertura bustine, costruzione mazzi ed editori in seguito.',
  cara: 'Testa', coroa: 'Croce',
  moedaVoceComeca: 'Testa! Inizi tu la partita.',
  moedaComputadorComeca: 'Croce! Inizia il computer.',
  logMoedaInicial: 'Testa o croce: {moeda}. {primeiro} gioca per primo.',
  escolhaObrigatoria: 'Scelta obbligatoria',
  escolhaTrocarAtivo: 'Il tuo Pokémon Attivo va in Panchina. Clicca un Pokémon della tua Panchina per renderlo Attivo:',
  cliquePokemonDestacado: 'Clicca uno dei Pokémon evidenziati per continuare.',
  primeiroTurnoSemAtaque: 'Chi inizia non può attaccare nel primo turno.',
  primeiroTurnoSemApoiador: 'Chi inizia non può giocare un Aiuto nel primo turno.',
  primeiroTurnoSemEvolucao: 'Non puoi evolvere nel tuo primo turno.',
  mostrarRegistro: 'Registro', arrasteDica: 'Trascina la carta sul bersaglio o cliccala.',
  solteNoBanco: 'Panchina', recompensaDesistencia: 'Ti sei arreso: nessuna ricompensa.',
  tipoEnergia_Grass: 'Erba', tipoEnergia_Fire: 'Fuoco', tipoEnergia_Water: 'Acqua',
  tipoEnergia_Lightning: 'Lampo', tipoEnergia_Psychic: 'Psico',
  tipoEnergia_Fighting: 'Lotta', tipoEnergia_Darkness: 'Oscurità',
  tipoEnergia_Metal: 'Metallo', tipoEnergia_Colorless: 'Incolore',
});

// v0.2.2: tela de batalha redesenhada.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2: tela de batalha redesenhada em grade fixa, log lateral estilo chat, oponente jogando passo a passo, Pokémon do oponente virado até a revelação e Energias Básicas reais do banco de dados. Abertura de pacotes, construtor de decks e editores vêm depois.',
  cartaVirada: 'Carta virada', lerCarta: 'Ler carta',
  iaJogando: 'O oponente está jogando…',
  arrasteDica: 'Clique numa carta para ler e selecionar, ou arraste até o alvo destacado.',
});
Object.assign(STRINGS.en, {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2: battle screen redesigned on a fixed grid, chat-style side log, opponent playing step by step, opponent Pokémon face down until revealed, and real Basic Energy cards from the card database. Pack opening, deck builder and editors come later.',
  cartaVirada: 'Face-down card', lerCarta: 'Read card',
  iaJogando: 'Opponent is playing…',
  arrasteDica: 'Click a card to read and select it, or drag it to a highlighted target.',
});
Object.assign(STRINGS.es, {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2: pantalla de batalla rediseñada en cuadrícula fija, registro lateral estilo chat, rival jugando paso a paso, Pokémon del rival boca abajo hasta revelarse y Energías Básicas reales de la base de datos. Apertura de sobres, constructor de mazos y editores después.',
  cartaVirada: 'Carta boca abajo', lerCarta: 'Leer carta',
  iaJogando: 'El rival está jugando…',
  arrasteDica: 'Haz clic en una carta para leerla y seleccionarla, o arrástrala hasta el objetivo destacado.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2 : écran de combat repensé en grille fixe, journal latéral style chat, adversaire jouant pas à pas, Pokémon adverse face cachée jusqu’à la révélation et Énergies de Base réelles de la base de cartes. Ouverture de boosters, constructeur de decks et éditeurs ensuite.',
  cartaVirada: 'Carte face cachée', lerCarta: 'Lire la carte',
  iaJogando: 'L’adversaire joue…',
  arrasteDica: 'Cliquez sur une carte pour la lire et la sélectionner, ou glissez-la vers la cible en évidence.',
});
Object.assign(STRINGS.de, {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2: Kampfbildschirm als festes Raster neu gestaltet, Protokoll seitlich wie ein Chat, Gegner spielt Schritt für Schritt, gegnerische Pokémon bis zur Enthüllung verdeckt und echte Basis-Energien aus der Kartendatenbank. Booster öffnen, Deckbau und Editoren folgen.',
  cartaVirada: 'Verdeckte Karte', lerCarta: 'Karte lesen',
  iaJogando: 'Der Gegner spielt…',
  arrasteDica: 'Klicke eine Karte an, um sie zu lesen und auszuwählen, oder ziehe sie auf ein markiertes Ziel.',
});
Object.assign(STRINGS.it, {
  version: 'v0.2.2',
  homeFoundationNote: 'v0.2.2: schermata di battaglia ridisegnata a griglia fissa, registro laterale stile chat, avversario che gioca passo dopo passo, Pokémon avversario coperto fino alla rivelazione ed Energie Base vere dal database delle carte. Apertura bustine, costruzione mazzi ed editori in seguito.',
  cartaVirada: 'Carta coperta', lerCarta: 'Leggi carta',
  iaJogando: 'L’avversario sta giocando…',
  arrasteDica: 'Clicca una carta per leggerla e selezionarla, o trascinala sul bersaglio evidenziato.',
});

// ---- v0.3: layout de batalha estilo TCG Live + pop-up com ações ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.3',
  homeFoundationNote: 'v0.3: tela de batalha no layout novo (oponente em vermelho, você em azul, arena central, log estilo chat) e pop-up de carta com texto completo e ações dentro dele. Abertura de pacotes, construtor de decks e editores vêm depois.',
  freeNote: 'O catálogo completo já está liberado para consulta. O construtor de decks e as batalhas livres contra a IA chegam nas próximas fases.',
  arrasteDica: 'Clique numa carta para ler e agir, ou arraste até o alvo destacado.',
  premiosRestantes: 'Prêmios restantes: {n}',
  turnoNumeroSuaVez: 'Turno {n} — sua vez',
  turnoNumeroOponente: 'Turno {n} — vez do oponente',
  preparacaoTexto: 'Escolha seu Pokémon Ativo e quem vai para o Banco. O oponente só revela quando a batalha começar.',
  aguardandoComecar: 'Aguardando você começar…',
  estadio: 'Estádio',
  colocarComoAtivo: 'Colocar como Ativo',
  evoluirEm: 'Evoluir:', anexarEm: 'Anexar em:',
  recuarPara: 'Recuar para:', atacar: 'Atacar',
  recuar: 'Recuar', escolhaRecuar: 'Clique no Pokémon do Banco para trocar com o Ativo.', escolhaAlvoCarta: 'Clique no Pokémon destacado para usar {carta}.',
  fraqueza: 'Fraqueza', resistencia: 'Resistência', custoRecuo: 'Recuo',
  efeitoDaCarta: 'Efeito', energiasAnexadas: 'Energias anexadas',
  ferramentaEquipada: 'Ferramenta equipada',
  danoRecebido: 'Dano recebido: {n}',
  semAcaoAgora: 'Sem ação disponível agora.',
  verDescarte: 'Ver cartas do descarte',
  descarteDe: 'Descarte de {nome} ({n})',
  descarteVazio: 'O descarte está vazio.',
  voltarAoDescarte: 'Voltar ao descarte',
});
Object.assign(STRINGS.en, {
  version: 'v0.3',
  homeFoundationNote: 'v0.3: new battle layout (opponent in red, you in blue, central arena, chat-style log) and a card pop-up with full text and actions inside it. Pack opening, deck builder and editors come later.',
  freeNote: 'The full catalog is already unlocked for browsing. The deck builder and free AI battles arrive in the next phases.',
  arrasteDica: 'Click a card to read and act, or drag it to a highlighted target.',
  premiosRestantes: 'Prizes left: {n}',
  turnoNumeroSuaVez: 'Turn {n} — your turn',
  turnoNumeroOponente: "Turn {n} — opponent's turn",
  preparacaoTexto: 'Choose your Active Pokémon and who goes to the Bench. Your opponent is only revealed when the battle starts.',
  aguardandoComecar: 'Waiting for you to start…',
  estadio: 'Stadium',
  colocarComoAtivo: 'Make Active',
  evoluirEm: 'Evolve:', anexarEm: 'Attach to:',
  recuarPara: 'Retreat to:', atacar: 'Attack',
  recuar: 'Retreat', escolhaRecuar: 'Click the Benched Pokémon to switch with the Active.', escolhaAlvoCarta: 'Click the highlighted Pokémon to use {carta}.',
  fraqueza: 'Weakness', resistencia: 'Resistance', custoRecuo: 'Retreat',
  efeitoDaCarta: 'Effect', energiasAnexadas: 'Attached Energy',
  ferramentaEquipada: 'Attached Tool',
  danoRecebido: 'Damage taken: {n}',
  semAcaoAgora: 'No action available right now.',
  verDescarte: 'View discard pile',
  descarteDe: "{nome}'s discard pile ({n})",
  descarteVazio: 'The discard pile is empty.',
  voltarAoDescarte: 'Back to discard pile',
});
Object.assign(STRINGS.es, {
  version: 'v0.3',
  homeFoundationNote: 'v0.3: nuevo diseño de batalla (rival en rojo, tú en azul, arena central, registro estilo chat) y ventana de carta con texto completo y acciones dentro. Apertura de sobres, constructor de mazos y editores después.',
  freeNote: 'El catálogo completo ya está liberado para consultar. El constructor de mazos y las batallas libres contra la IA llegan en las próximas fases.',
  arrasteDica: 'Haz clic en una carta para leerla y actuar, o arrástrala hasta el objetivo destacado.',
  premiosRestantes: 'Premios restantes: {n}',
  turnoNumeroSuaVez: 'Turno {n} — tu turno',
  turnoNumeroOponente: 'Turno {n} — turno del rival',
  preparacaoTexto: 'Elige tu Pokémon Activo y quién va a la Banca. El rival solo se revela cuando empieza la batalla.',
  aguardandoComecar: 'Esperando a que empieces…',
  estadio: 'Estadio',
  colocarComoAtivo: 'Poner como Activo',
  evoluirEm: 'Evolucionar:', anexarEm: 'Unir a:',
  recuarPara: 'Retirarse a:', atacar: 'Atacar',
  recuar: 'Retirarse', escolhaRecuar: 'Haz clic en el Pokémon de la Banca para cambiarlo por el Activo.', escolhaAlvoCarta: 'Haz clic en el Pokémon destacado para usar {carta}.',
  fraqueza: 'Debilidad', resistencia: 'Resistencia', custoRecuo: 'Retirada',
  efeitoDaCarta: 'Efecto', energiasAnexadas: 'Energías unidas',
  ferramentaEquipada: 'Herramienta equipada',
  danoRecebido: 'Daño recibido: {n}',
  semAcaoAgora: 'Sin acción disponible ahora.',
  verDescarte: 'Ver cartas del descarte',
  descarteDe: 'Descarte de {nome} ({n})',
  descarteVazio: 'El descarte está vacío.',
  voltarAoDescarte: 'Volver al descarte',
});
Object.assign(STRINGS.fr, {
  version: 'v0.3',
  homeFoundationNote: 'v0.3 : nouvel écran de combat (adversaire en rouge, vous en bleu, arène centrale, journal style chat) et fenêtre de carte avec texte complet et actions intégrées. Ouverture de boosters, constructeur de decks et éditeurs ensuite.',
  freeNote: 'Le catalogue complet est déjà débloqué pour consultation. Le constructeur de decks et les combats libres contre l’IA arrivent dans les prochaines phases.',
  arrasteDica: 'Cliquez une carte pour la lire et agir, ou glissez-la vers la cible en évidence.',
  premiosRestantes: 'Récompenses restantes : {n}',
  turnoNumeroSuaVez: 'Tour {n} — à vous',
  turnoNumeroOponente: 'Tour {n} — tour de l’adversaire',
  preparacaoTexto: 'Choisissez votre Pokémon Actif et qui va sur le Banc. L’adversaire ne se révèle qu’au début du combat.',
  aguardandoComecar: 'En attente de votre départ…',
  estadio: 'Stade',
  colocarComoAtivo: 'Mettre en Actif',
  evoluirEm: 'Faire évoluer :', anexarEm: 'Attacher à :',
  recuarPara: 'Retraite vers :', atacar: 'Attaquer',
  recuar: 'Retraite', escolhaRecuar: 'Cliquez sur le Pokémon du Banc pour échanger avec l’Actif.', escolhaAlvoCarta: 'Cliquez sur le Pokémon en surbrillance pour utiliser {carta}.',
  fraqueza: 'Faiblesse', resistencia: 'Résistance', custoRecuo: 'Retraite',
  efeitoDaCarta: 'Effet', energiasAnexadas: 'Énergies attachées',
  ferramentaEquipada: 'Outil attaché',
  danoRecebido: 'Dégâts subis : {n}',
  semAcaoAgora: 'Aucune action disponible pour le moment.',
  verDescarte: 'Voir la défausse',
  descarteDe: 'Défausse de {nome} ({n})',
  descarteVazio: 'La défausse est vide.',
  voltarAoDescarte: 'Retour à la défausse',
});
Object.assign(STRINGS.de, {
  version: 'v0.3',
  homeFoundationNote: 'v0.3: neues Kampf-Layout (Gegner in Rot, du in Blau, zentrale Arena, Protokoll wie ein Chat) und Karten-Popup mit vollständigem Text und Aktionen darin. Booster öffnen, Deckbau und Editoren folgen.',
  freeNote: 'Der komplette Katalog ist bereits zum Ansehen freigeschaltet. Deckbau und freie Kämpfe gegen die KI kommen in den nächsten Phasen.',
  arrasteDica: 'Klicke eine Karte an, um sie zu lesen und zu handeln, oder ziehe sie auf ein markiertes Ziel.',
  premiosRestantes: 'Übrige Preiskarten: {n}',
  turnoNumeroSuaVez: 'Zug {n} — dein Zug',
  turnoNumeroOponente: 'Zug {n} — Zug des Gegners',
  preparacaoTexto: 'Wähle dein Aktives Pokémon und wer auf die Bank kommt. Der Gegner wird erst bei Kampfbeginn enthüllt.',
  aguardandoComecar: 'Wartet auf deinen Start…',
  estadio: 'Stadion',
  colocarComoAtivo: 'Als Aktiv einsetzen',
  evoluirEm: 'Entwickeln:', anexarEm: 'Anlegen an:',
  recuarPara: 'Rückzug zu:', atacar: 'Angreifen',
  recuar: 'Rückzug', escolhaRecuar: 'Klicke auf das Pokémon auf der Bank, um mit dem Aktiven zu tauschen.', escolhaAlvoCarta: 'Klicke auf das markierte Pokémon, um {carta} zu verwenden.',
  fraqueza: 'Schwäche', resistencia: 'Resistenz', custoRecuo: 'Rückzug',
  efeitoDaCarta: 'Effekt', energiasAnexadas: 'Angelegte Energien',
  ferramentaEquipada: 'Angelegtes Item',
  danoRecebido: 'Erhaltener Schaden: {n}',
  semAcaoAgora: 'Gerade keine Aktion verfügbar.',
  verDescarte: 'Ablagestapel ansehen',
  descarteDe: 'Ablagestapel von {nome} ({n})',
  descarteVazio: 'Der Ablagestapel ist leer.',
  voltarAoDescarte: 'Zurück zum Ablagestapel',
});
Object.assign(STRINGS.it, {
  version: 'v0.3',
  homeFoundationNote: 'v0.3: nuovo layout di battaglia (avversario in rosso, tu in blu, arena centrale, registro stile chat) e finestra carta con testo completo e azioni dentro. Apertura bustine, costruzione mazzi ed editori in seguito.',
  freeNote: 'Il catalogo completo è già sbloccato per la consultazione. Costruzione mazzi e battaglie libere contro l’IA arrivano nelle prossime fasi.',
  arrasteDica: 'Clicca una carta per leggerla e agire, o trascinala sul bersaglio evidenziato.',
  premiosRestantes: 'Premi rimasti: {n}',
  turnoNumeroSuaVez: 'Turno {n} — tocca a te',
  turnoNumeroOponente: 'Turno {n} — turno dell’avversario',
  preparacaoTexto: 'Scegli il tuo Pokémon Attivo e chi va in Panchina. L’avversario si rivela solo a battaglia iniziata.',
  aguardandoComecar: 'In attesa che tu inizi…',
  estadio: 'Stadio',
  colocarComoAtivo: 'Metti come Attivo',
  evoluirEm: 'Evolvi:', anexarEm: 'Assegna a:',
  recuarPara: 'Ritirati verso:', atacar: 'Attacca',
  recuar: 'Ritirata', escolhaRecuar: 'Clicca sul Pokémon in Panchina per scambiarlo con l’Attivo.', escolhaAlvoCarta: 'Clicca sul Pokémon evidenziato per usare {carta}.',
  fraqueza: 'Debolezza', resistencia: 'Resistenza', custoRecuo: 'Ritirata',
  efeitoDaCarta: 'Effetto', energiasAnexadas: 'Energie assegnate',
  ferramentaEquipada: 'Strumento assegnato',
  danoRecebido: 'Danni subiti: {n}',
  semAcaoAgora: 'Nessuna azione disponibile ora.',
  verDescarte: 'Vedi pila degli scarti',
  descarteDe: 'Scarti di {nome} ({n})',
  descarteVazio: 'La pila degli scarti è vuota.',
  voltarAoDescarte: 'Torna agli scarti',
});

// ---- v0.3: pacotes, coleção, venda e construtor de decks da Carreira ----
Object.assign(STRINGS['pt-BR'], {
  pacotesTitulo: 'Pacotes', abrirPacotes: 'Abrir pacotes',
  comprarPacote: 'Comprar pacote', precoMoedas: '{n} moedas',
  escolherColecaoPacote: 'Coleção do pacote comprado:',
  pacotesGuardadosDe: '{n} pacote(s) guardado(s) de {colecao}',
  abrirUmPacote: 'Abrir 1 pacote', semPacotesGuardados: 'Nenhum pacote guardado.',
  moedasInsuficientes: 'Moedas insuficientes.',
  pacoteComprado: 'Pacote comprado e guardado.',
  pacoteAbertoTitulo: 'Pacote de {colecao} aberto!',
  cartaNova: 'Nova!', cartaRepetida: 'Repetida',
  varianteReverse: 'Reverse foil', varianteFoil: 'Foil',
  valorDeVenda: 'Vende por {n}', rivalTambemAbriu: 'Seu rival abriu um pacote da mesma coleção.',
  colecaoTitulo: 'Coleção', verColecao: 'Coleção e venda',
  venderRepetidas: 'Vender todas as excedentes',
  repetidasVendidas: 'Excedentes vendidas: +{n} moedas.',
  semRepetidas: 'Nenhuma carta excedente para vender.',
  venderUma: 'Vender 1', cartaVendida: 'Carta vendida: +{n} moedas.',
  favoritar: 'Favoritar', desfavoritar: 'Desfavoritar', favorita: 'Favorita',
  protegidaPorDeck: 'Protegida: está em um deck',
  copiasQuantidade: '{n} cópia(s)', colecaoVazia: 'Coleção vazia.',
  decksTitulo: 'Meus decks', verDecks: 'Decks',
  novoDeck: 'Novo deck', editarDeck: 'Editar', duplicarDeck: 'Duplicar',
  excluirDeck: 'Excluir', selecionarParaBatalha: 'Usar nas batalhas',
  deckEmUso: 'Deck das batalhas', nomeDoDeck: 'Nome do deck',
  salvarDeck: 'Salvar deck', voltar: 'Voltar',
  adicionarCarta: 'Adicionar', removerCarta: 'Remover',
  buscarCartaColecao: 'Buscar na coleção…',
  energiasGratisNota: 'Energias Básicas são grátis e ilimitadas. Os decks compartilham as mesmas cartas da coleção, sem consumir cópias.',
  deckValido: 'Deck válido para batalhar.',
  erroDeckTotal: 'O deck precisa de exatamente 60 cartas.',
  erroDeckCopias: 'Máximo de 4 cópias com o mesmo nome (exceto Energia Básica).',
  erroDeckSemBasico: 'O deck precisa de pelo menos 1 Pokémon Básico.',
  erroDeckColecao: 'Você não tem cópias suficientes de alguma carta.',
  erroDeckDesconhecida: 'Há uma carta desconhecida no deck.',
  confirmarExcluirDeck: 'Excluir o deck "{nome}"?',
  deckSalvo: 'Deck salvo.', deckSelecionadoMsg: 'Deck selecionado para as batalhas.',
  mostrarTodasCartas: 'Mostrar também cartas que você não tem',
  voceTem: 'Você tem {n}', naoTem: 'Você não tem',
  origemInicial: 'iniciais', origemBatalha: 'ganhos em batalha',
  origemCompra: 'comprados', origemGuardado: 'guardados',
});
Object.assign(STRINGS.en, {
  pacotesTitulo: 'Packs', abrirPacotes: 'Open packs',
  comprarPacote: 'Buy a pack', precoMoedas: '{n} coins',
  escolherColecaoPacote: 'Set for the purchased pack:',
  pacotesGuardadosDe: '{n} saved pack(s) from {colecao}',
  abrirUmPacote: 'Open 1 pack', semPacotesGuardados: 'No saved packs.',
  moedasInsuficientes: 'Not enough coins.',
  pacoteComprado: 'Pack bought and saved.',
  pacoteAbertoTitulo: '{colecao} pack opened!',
  cartaNova: 'New!', cartaRepetida: 'Duplicate',
  varianteReverse: 'Reverse foil', varianteFoil: 'Foil',
  valorDeVenda: 'Sells for {n}', rivalTambemAbriu: 'Your rival opened a pack from the same set.',
  colecaoTitulo: 'Collection', verColecao: 'Collection & selling',
  venderRepetidas: 'Sell all surplus cards',
  repetidasVendidas: 'Surplus cards sold: +{n} coins.',
  semRepetidas: 'No surplus cards to sell.',
  venderUma: 'Sell 1', cartaVendida: 'Card sold: +{n} coins.',
  favoritar: 'Favorite', desfavoritar: 'Unfavorite', favorita: 'Favorite',
  protegidaPorDeck: 'Protected: in a deck',
  copiasQuantidade: '{n} copy/copies', colecaoVazia: 'Empty collection.',
  decksTitulo: 'My decks', verDecks: 'Decks',
  novoDeck: 'New deck', editarDeck: 'Edit', duplicarDeck: 'Duplicate',
  excluirDeck: 'Delete', selecionarParaBatalha: 'Use in battles',
  deckEmUso: 'Battle deck', nomeDoDeck: 'Deck name',
  salvarDeck: 'Save deck', voltar: 'Back',
  adicionarCarta: 'Add', removerCarta: 'Remove',
  buscarCartaColecao: 'Search your collection…',
  energiasGratisNota: 'Basic Energy is free and unlimited. Decks share the same collection cards without consuming copies.',
  deckValido: 'Deck is valid for battle.',
  erroDeckTotal: 'The deck needs exactly 60 cards.',
  erroDeckCopias: 'At most 4 copies with the same name (except Basic Energy).',
  erroDeckSemBasico: 'The deck needs at least 1 Basic Pokémon.',
  erroDeckColecao: 'You do not own enough copies of some card.',
  erroDeckDesconhecida: 'The deck has an unknown card.',
  confirmarExcluirDeck: 'Delete deck "{nome}"?',
  deckSalvo: 'Deck saved.', deckSelecionadoMsg: 'Deck selected for battles.',
  mostrarTodasCartas: 'Also show cards you do not own',
  voceTem: 'You own {n}', naoTem: 'Not owned',
  origemInicial: 'starter', origemBatalha: 'won in battle',
  origemCompra: 'purchased', origemGuardado: 'saved',
});
Object.assign(STRINGS.es, {
  pacotesTitulo: 'Sobres', abrirPacotes: 'Abrir sobres',
  comprarPacote: 'Comprar sobre', precoMoedas: '{n} monedas',
  escolherColecaoPacote: 'Expansión del sobre comprado:',
  pacotesGuardadosDe: '{n} sobre(s) guardado(s) de {colecao}',
  abrirUmPacote: 'Abrir 1 sobre', semPacotesGuardados: 'Ningún sobre guardado.',
  moedasInsuficientes: 'Monedas insuficientes.',
  pacoteComprado: 'Sobre comprado y guardado.',
  pacoteAbertoTitulo: '¡Sobre de {colecao} abierto!',
  cartaNova: '¡Nueva!', cartaRepetida: 'Repetida',
  varianteReverse: 'Reverse foil', varianteFoil: 'Foil',
  valorDeVenda: 'Se vende por {n}', rivalTambemAbriu: 'Tu rival abrió un sobre de la misma expansión.',
  colecaoTitulo: 'Colección', verColecao: 'Colección y venta',
  venderRepetidas: 'Vender todas las excedentes',
  repetidasVendidas: 'Excedentes vendidas: +{n} monedas.',
  semRepetidas: 'No hay cartas excedentes para vender.',
  venderUma: 'Vender 1', cartaVendida: 'Carta vendida: +{n} monedas.',
  favoritar: 'Favorita', desfavoritar: 'Quitar favorita', favorita: 'Favorita',
  protegidaPorDeck: 'Protegida: está en un mazo',
  copiasQuantidade: '{n} copia(s)', colecaoVazia: 'Colección vacía.',
  decksTitulo: 'Mis mazos', verDecks: 'Mazos',
  novoDeck: 'Mazo nuevo', editarDeck: 'Editar', duplicarDeck: 'Duplicar',
  excluirDeck: 'Excluir', selecionarParaBatalha: 'Usar en batallas',
  deckEmUso: 'Mazo de batallas', nomeDoDeck: 'Nombre del mazo',
  salvarDeck: 'Guardar mazo', voltar: 'Volver',
  adicionarCarta: 'Añadir', removerCarta: 'Quitar',
  buscarCartaColecao: 'Buscar en la colección…',
  energiasGratisNota: 'Las Energías Básicas son gratis e ilimitadas. Los mazos comparten las mismas cartas sin consumir copias.',
  deckValido: 'Mazo válido para batallar.',
  erroDeckTotal: 'El mazo necesita exactamente 60 cartas.',
  erroDeckCopias: 'Máximo 4 copias con el mismo nombre (excepto Energía Básica).',
  erroDeckSemBasico: 'El mazo necesita al menos 1 Pokémon Básico.',
  erroDeckColecao: 'No tienes copias suficientes de alguna carta.',
  erroDeckDesconhecida: 'Hay una carta desconocida en el mazo.',
  confirmarExcluirDeck: '¿Excluir el mazo "{nome}"?',
  deckSalvo: 'Mazo guardado.', deckSelecionadoMsg: 'Mazo seleccionado para las batallas.',
  mostrarTodasCartas: 'Mostrar también cartas que no tienes',
  voceTem: 'Tienes {n}', naoTem: 'No la tienes',
  origemInicial: 'iniciales', origemBatalha: 'ganados en batalla',
  origemCompra: 'comprados', origemGuardado: 'guardados',
});
Object.assign(STRINGS.fr, {
  pacotesTitulo: 'Boosters', abrirPacotes: 'Ouvrir des boosters',
  comprarPacote: 'Acheter un booster', precoMoedas: '{n} pièces',
  escolherColecaoPacote: 'Extension du booster acheté :',
  pacotesGuardadosDe: '{n} booster(s) conservé(s) de {colecao}',
  abrirUmPacote: 'Ouvrir 1 booster', semPacotesGuardados: 'Aucun booster conservé.',
  moedasInsuficientes: 'Pièces insuffisantes.',
  pacoteComprado: 'Booster acheté et conservé.',
  pacoteAbertoTitulo: 'Booster {colecao} ouvert !',
  cartaNova: 'Nouvelle !', cartaRepetida: 'Doublon',
  varianteReverse: 'Reverse foil', varianteFoil: 'Foil',
  valorDeVenda: 'Vendue {n}', rivalTambemAbriu: 'Votre rival a ouvert un booster de la même extension.',
  colecaoTitulo: 'Collection', verColecao: 'Collection et vente',
  venderRepetidas: 'Vendre toutes les cartes en surplus',
  repetidasVendidas: 'Cartes en surplus vendues : +{n} pièces.',
  semRepetidas: 'Aucune carte en surplus à vendre.',
  venderUma: 'Vendre 1', cartaVendida: 'Carte vendue : +{n} pièces.',
  favoritar: 'Favori', desfavoritar: 'Retirer le favori', favorita: 'Favori',
  protegidaPorDeck: 'Protégée : dans un deck',
  copiasQuantidade: '{n} exemplaire(s)', colecaoVazia: 'Collection vide.',
  decksTitulo: 'Mes decks', verDecks: 'Decks',
  novoDeck: 'Nouveau deck', editarDeck: 'Modifier', duplicarDeck: 'Dupliquer',
  excluirDeck: 'Supprimer', selecionarParaBatalha: 'Utiliser en combat',
  deckEmUso: 'Deck de combat', nomeDoDeck: 'Nom du deck',
  salvarDeck: 'Enregistrer le deck', voltar: 'Retour',
  adicionarCarta: 'Ajouter', removerCarta: 'Retirer',
  buscarCartaColecao: 'Chercher dans la collection…',
  energiasGratisNota: 'Les Énergies de Base sont gratuites et illimitées. Les decks partagent les mêmes cartes sans consommer d’exemplaires.',
  deckValido: 'Deck valide pour le combat.',
  erroDeckTotal: 'Le deck doit contenir exactement 60 cartes.',
  erroDeckCopias: '4 exemplaires maximum du même nom (sauf Énergie de Base).',
  erroDeckSemBasico: 'Le deck a besoin d’au moins 1 Pokémon de Base.',
  erroDeckColecao: 'Vous n’avez pas assez d’exemplaires d’une carte.',
  erroDeckDesconhecida: 'Le deck contient une carte inconnue.',
  confirmarExcluirDeck: 'Supprimer le deck « {nome} » ?',
  deckSalvo: 'Deck enregistré.', deckSelecionadoMsg: 'Deck choisi pour les combats.',
  mostrarTodasCartas: 'Montrer aussi les cartes que vous n’avez pas',
  voceTem: 'Vous en avez {n}', naoTem: 'Non possédée',
  origemInicial: 'de départ', origemBatalha: 'gagnés en combat',
  origemCompra: 'achetés', origemGuardado: 'conservés',
});
Object.assign(STRINGS.de, {
  pacotesTitulo: 'Booster', abrirPacotes: 'Booster öffnen',
  comprarPacote: 'Booster kaufen', precoMoedas: '{n} Münzen',
  escolherColecaoPacote: 'Erweiterung des gekauften Boosters:',
  pacotesGuardadosDe: '{n} gespeicherte(s) Booster aus {colecao}',
  abrirUmPacote: '1 Booster öffnen', semPacotesGuardados: 'Keine gespeicherten Booster.',
  moedasInsuficientes: 'Nicht genug Münzen.',
  pacoteComprado: 'Booster gekauft und gespeichert.',
  pacoteAbertoTitulo: '{colecao}-Booster geöffnet!',
  cartaNova: 'Neu!', cartaRepetida: 'Duplikat',
  varianteReverse: 'Reverse Foil', varianteFoil: 'Foil',
  valorDeVenda: 'Verkauf für {n}', rivalTambemAbriu: 'Dein Rivale hat ein Booster derselben Erweiterung geöffnet.',
  colecaoTitulo: 'Sammlung', verColecao: 'Sammlung & Verkauf',
  venderRepetidas: 'Alle überschüssigen Karten verkaufen',
  repetidasVendidas: 'Überschüssige Karten verkauft: +{n} Münzen.',
  semRepetidas: 'Keine überschüssigen Karten zu verkaufen.',
  venderUma: '1 verkaufen', cartaVendida: 'Karte verkauft: +{n} Münzen.',
  favoritar: 'Favorit', desfavoritar: 'Favorit entfernen', favorita: 'Favorit',
  protegidaPorDeck: 'Geschützt: in einem Deck',
  copiasQuantidade: '{n} Exemplar(e)', colecaoVazia: 'Leere Sammlung.',
  decksTitulo: 'Meine Decks', verDecks: 'Decks',
  novoDeck: 'Neues Deck', editarDeck: 'Bearbeiten', duplicarDeck: 'Duplizieren',
  excluirDeck: 'Löschen', selecionarParaBatalha: 'In Kämpfen nutzen',
  deckEmUso: 'Kampfdeck', nomeDoDeck: 'Deckname',
  salvarDeck: 'Deck speichern', voltar: 'Zurück',
  adicionarCarta: 'Hinzufügen', removerCarta: 'Entfernen',
  buscarCartaColecao: 'In der Sammlung suchen…',
  energiasGratisNota: 'Basis-Energien sind kostenlos und unbegrenzt. Decks teilen dieselben Karten, ohne Exemplare zu verbrauchen.',
  deckValido: 'Deck ist kampfbereit.',
  erroDeckTotal: 'Das Deck braucht genau 60 Karten.',
  erroDeckCopias: 'Höchstens 4 Karten mit demselben Namen (außer Basis-Energie).',
  erroDeckSemBasico: 'Das Deck braucht mindestens 1 Basis-Pokémon.',
  erroDeckColecao: 'Du hast von einer Karte nicht genug Exemplare.',
  erroDeckDesconhecida: 'Das Deck enthält eine unbekannte Karte.',
  confirmarExcluirDeck: 'Deck „{nome}“ löschen?',
  deckSalvo: 'Deck gespeichert.', deckSelecionadoMsg: 'Deck für Kämpfe ausgewählt.',
  mostrarTodasCartas: 'Auch Karten zeigen, die du nicht hast',
  voceTem: 'Du hast {n}', naoTem: 'Nicht vorhanden',
  origemInicial: 'Start', origemBatalha: 'im Kampf gewonnen',
  origemCompra: 'gekauft', origemGuardado: 'gespeichert',
});
Object.assign(STRINGS.it, {
  pacotesTitulo: 'Bustine', abrirPacotes: 'Apri bustine',
  comprarPacote: 'Compra bustina', precoMoedas: '{n} monete',
  escolherColecaoPacote: 'Espansione della bustina comprata:',
  pacotesGuardadosDe: '{n} bustina/e conservata/e di {colecao}',
  abrirUmPacote: 'Apri 1 bustina', semPacotesGuardados: 'Nessuna bustina conservata.',
  moedasInsuficientes: 'Monete insufficienti.',
  pacoteComprado: 'Bustina comprata e conservata.',
  pacoteAbertoTitulo: 'Bustina {colecao} aperta!',
  cartaNova: 'Nuova!', cartaRepetida: 'Doppione',
  varianteReverse: 'Reverse foil', varianteFoil: 'Foil',
  valorDeVenda: 'Vendita a {n}', rivalTambemAbriu: 'Il tuo rivale ha aperto una bustina della stessa espansione.',
  colecaoTitulo: 'Collezione', verColecao: 'Collezione e vendita',
  venderRepetidas: 'Vendi tutte le carte in eccedenza',
  repetidasVendidas: 'Carte in eccedenza vendute: +{n} monete.',
  semRepetidas: 'Nessuna carta in eccedenza da vendere.',
  venderUma: 'Vendi 1', cartaVendida: 'Carta venduta: +{n} monete.',
  favoritar: 'Preferita', desfavoritar: 'Togli preferita', favorita: 'Preferita',
  protegidaPorDeck: 'Protetta: è in un mazzo',
  copiasQuantidade: '{n} copia/e', colecaoVazia: 'Collezione vuota.',
  decksTitulo: 'I miei mazzi', verDecks: 'Mazzi',
  novoDeck: 'Nuovo mazzo', editarDeck: 'Modifica', duplicarDeck: 'Duplica',
  excluirDeck: 'Elimina', selecionarParaBatalha: 'Usa in battaglia',
  deckEmUso: 'Mazzo da battaglia', nomeDoDeck: 'Nome del mazzo',
  salvarDeck: 'Salva mazzo', voltar: 'Indietro',
  adicionarCarta: 'Aggiungi', removerCarta: 'Rimuovi',
  buscarCartaColecao: 'Cerca nella collezione…',
  energiasGratisNota: 'Le Energie Base sono gratuite e illimitate. I mazzi condividono le stesse carte senza consumare copie.',
  deckValido: 'Mazzo valido per la battaglia.',
  erroDeckTotal: 'Il mazzo deve avere esattamente 60 carte.',
  erroDeckCopias: 'Massimo 4 copie con lo stesso nome (tranne Energia Base).',
  erroDeckSemBasico: 'Il mazzo ha bisogno di almeno 1 Pokémon Base.',
  erroDeckColecao: 'Non hai copie sufficienti di una carta.',
  erroDeckDesconhecida: 'Il mazzo contiene una carta sconosciuta.',
  confirmarExcluirDeck: 'Eliminare il mazzo "{nome}"?',
  deckSalvo: 'Mazzo salvato.', deckSelecionadoMsg: 'Mazzo selezionato per le battaglie.',
  mostrarTodasCartas: 'Mostra anche le carte che non hai',
  voceTem: 'Ne hai {n}', naoTem: 'Non ce l’hai',
  origemInicial: 'iniziali', origemBatalha: 'vinte in battaglia',
  origemCompra: 'comprate', origemGuardado: 'conservate',
});

// ---- v0.4: construtor de decks novo, barra de vida/animações,
// condições especiais com marcadores/rotação e moeda com sprite real ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.4',
  homeFoundationNote: 'v0.4: construtor de decks novo com grade de cartas, barra de vida e animações de dano/nocaute, condições especiais com marcadores e rotação da carta, e moeda com Pokémon de verdade. Editores e líderes vêm depois.',
  construtorTitulo: 'Construtor de decks',
  construtorSub: 'Carreira · seus decks compartilham a mesma coleção',
  meusDecks: 'Meus decks', buscarNomeCarta: 'Buscar pelo nome da carta…',
  soPossuidas: 'Só as que possuo', ordenar: 'Ordenar',
  ordemNome: 'Nome', ordemColecao: 'Coleção', ordemHp: 'HP',
  ordemRaridade: 'Raridade', ordemPossuidas: 'Possuídas',
  filtroColecao: 'Coleção', filtroTipo: 'Tipo', filtroCategoria: 'Categoria',
  filtroRaridade: 'Raridade',
  filtroTodas: 'Todas', filtroTodos: 'Todos',
  cartasCatalogo: '{n} cartas',
  noDeck: '{n} no deck', esgotada: 'esgotada', naoPossui: 'você não possui',
  adicionarAoDeck: '+ Adicionar ao deck', removerDoDeck: '− Remover',
  vocePossuiDeck: 'Você possui {possuidas} · {noDeck} neste deck',
  faltamCartas: 'Faltam {n} cartas para fechar o deck.',
  deckCompleto: 'Deck com 60 cartas.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'TREINADORES', secaoEnergia: 'ENERGIA',
  cartasSecao: '{n} cartas',
  testarIA: 'Testar contra a IA', testarIAIncompleto: 'Testar contra a IA (complete as 60 cartas)',
  exportarDeck: 'Exportar', importarDeck: 'Importar', limparDeck: 'Limpar',
  confirmarLimparDeck: 'Limpar todas as cartas deste deck?',
  deckImportado: 'Deck importado para o editor.',
  deckInvalidoImportar: 'Arquivo de deck inválido.',
  pokemonMoedaTitulo: 'Imagem da moeda', moedaAleatorio: 'Aleatório',
  moedaMarcarTodas: 'Marcar todas', moedaDesmarcarTodas: 'Desmarcar todas',
  moedaAdicionarImagem: 'Adicionar imagem', moedaRemoverImagem: 'Remover imagem',
  moedaPersonalizada: 'Imagem própria',
  escolhaPokemonMoeda: 'Marque as imagens que podem sair na cara da moeda ({n} disponíveis).',
  moedaImagemInvalida: 'Não consegui ler essa imagem.',
  buscarPokemon: 'Buscar Pokémon…',
  nocaute: 'NOCAUTE!', premioGanho: '+{n} carta(s) de Prêmio',
});
Object.assign(STRINGS.en, {
  version: 'v0.4',
  homeFoundationNote: 'v0.4: new deck builder with a card grid, HP bar and damage/KO animations, special conditions with markers and card rotation, and a coin with a real Pokémon. Editors and leaders come later.',
  construtorTitulo: 'Deck builder',
  construtorSub: 'Career · your decks share the same collection',
  meusDecks: 'My decks', buscarNomeCarta: 'Search by card name…',
  soPossuidas: 'Only ones I own', ordenar: 'Sort',
  ordemNome: 'Name', ordemColecao: 'Set', ordemHp: 'HP',
  ordemRaridade: 'Rarity', ordemPossuidas: 'Owned',
  filtroColecao: 'Set', filtroTipo: 'Type', filtroCategoria: 'Category',
  filtroRaridade: 'Rarity',
  filtroTodas: 'All', filtroTodos: 'All',
  cartasCatalogo: '{n} cards',
  noDeck: '{n} in deck', esgotada: 'used up', naoPossui: 'you do not own it',
  adicionarAoDeck: '+ Add to deck', removerDoDeck: '− Remove',
  vocePossuiDeck: 'You own {possuidas} · {noDeck} in this deck',
  faltamCartas: '{n} more cards to complete the deck.',
  deckCompleto: 'Deck has 60 cards.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'TRAINERS', secaoEnergia: 'ENERGY',
  cartasSecao: '{n} cards',
  testarIA: 'Test against the AI', testarIAIncompleto: 'Test against the AI (complete 60 cards)',
  exportarDeck: 'Export', importarDeck: 'Import', limparDeck: 'Clear',
  confirmarLimparDeck: 'Clear every card from this deck?',
  deckImportado: 'Deck imported into the editor.',
  deckInvalidoImportar: 'Invalid deck file.',
  pokemonMoedaTitulo: 'Coin image', moedaAleatorio: 'Random',
  moedaMarcarTodas: 'Check all', moedaDesmarcarTodas: 'Uncheck all',
  moedaAdicionarImagem: 'Add image', moedaRemoverImagem: 'Remove image',
  moedaPersonalizada: 'Custom image',
  escolhaPokemonMoeda: 'Check the images that can appear on the coin heads ({n} available).',
  moedaImagemInvalida: 'Could not read that image.',
  buscarPokemon: 'Search Pokémon…',
  nocaute: 'KNOCKOUT!', premioGanho: '+{n} Prize card(s)',
});
Object.assign(STRINGS.es, {
  version: 'v0.4',
  homeFoundationNote: 'v0.4: nuevo constructor de mazos con cuadrícula de cartas, barra de vida y animaciones de daño/KO, condiciones especiales con marcadores y rotación, y moneda con un Pokémon real. Editores y líderes vienen después.',
  construtorTitulo: 'Constructor de mazos',
  construtorSub: 'Carrera · tus mazos comparten la misma colección',
  meusDecks: 'Mis mazos', buscarNomeCarta: 'Buscar por nombre de carta…',
  soPossuidas: 'Solo las que tengo', ordenar: 'Ordenar',
  ordemNome: 'Nombre', ordemColecao: 'Expansión', ordemHp: 'PS',
  ordemRaridade: 'Rareza', ordemPossuidas: 'En propiedad',
  filtroColecao: 'Expansión', filtroTipo: 'Tipo', filtroCategoria: 'Categoría',
  filtroRaridade: 'Rareza',
  filtroTodas: 'Todas', filtroTodos: 'Todos',
  cartasCatalogo: '{n} cartas',
  noDeck: '{n} en el mazo', esgotada: 'agotada', naoPossui: 'no la tienes',
  adicionarAoDeck: '+ Añadir al mazo', removerDoDeck: '− Quitar',
  vocePossuiDeck: 'Tienes {possuidas} · {noDeck} en este mazo',
  faltamCartas: 'Faltan {n} cartas para completar el mazo.',
  deckCompleto: 'Mazo con 60 cartas.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'ENTRENADORES', secaoEnergia: 'ENERGÍA',
  cartasSecao: '{n} cartas',
  testarIA: 'Probar contra la IA', testarIAIncompleto: 'Probar contra la IA (completa las 60 cartas)',
  exportarDeck: 'Exportar', importarDeck: 'Importar', limparDeck: 'Limpiar',
  confirmarLimparDeck: '¿Quitar todas las cartas de este mazo?',
  deckImportado: 'Mazo importado al editor.',
  deckInvalidoImportar: 'Archivo de mazo inválido.',
  pokemonMoedaTitulo: 'Imagen de la moneda', moedaAleatorio: 'Aleatorio',
  moedaMarcarTodas: 'Marcar todas', moedaDesmarcarTodas: 'Desmarcar todas',
  moedaAdicionarImagem: 'Añadir imagen', moedaRemoverImagem: 'Quitar imagen',
  moedaPersonalizada: 'Imagen propia',
  escolhaPokemonMoeda: 'Marca las imágenes que pueden salir en la cara de la moneda ({n} disponibles).',
  moedaImagemInvalida: 'No pude leer esa imagen.',
  buscarPokemon: 'Buscar Pokémon…',
  nocaute: '¡FUERA DE COMBATE!', premioGanho: '+{n} carta(s) de Premio',
});
Object.assign(STRINGS.fr, {
  version: 'v0.4',
  homeFoundationNote: 'v0.4 : nouveau constructeur de decks avec grille de cartes, barre de vie et animations de dégâts/KO, conditions spéciales avec marqueurs et rotation, et pièce avec un vrai Pokémon. Éditeurs et champions ensuite.',
  construtorTitulo: 'Constructeur de decks',
  construtorSub: 'Carrière · vos decks partagent la même collection',
  meusDecks: 'Mes decks', buscarNomeCarta: 'Chercher par nom de carte…',
  soPossuidas: 'Seulement les miennes', ordenar: 'Trier',
  ordemNome: 'Nom', ordemColecao: 'Extension', ordemHp: 'PV',
  ordemRaridade: 'Rareté', ordemPossuidas: 'Possédées',
  filtroColecao: 'Extension', filtroTipo: 'Type', filtroCategoria: 'Catégorie',
  filtroRaridade: 'Rareté',
  filtroTodas: 'Toutes', filtroTodos: 'Tous',
  cartasCatalogo: '{n} cartes',
  noDeck: '{n} dans le deck', esgotada: 'épuisée', naoPossui: 'vous ne l’avez pas',
  adicionarAoDeck: '+ Ajouter au deck', removerDoDeck: '− Retirer',
  vocePossuiDeck: 'Vous en avez {possuidas} · {noDeck} dans ce deck',
  faltamCartas: 'Il manque {n} cartes pour compléter le deck.',
  deckCompleto: 'Deck de 60 cartes.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'DRESSEURS', secaoEnergia: 'ÉNERGIE',
  cartasSecao: '{n} cartes',
  testarIA: 'Tester contre l’IA', testarIAIncompleto: 'Tester contre l’IA (complétez les 60 cartes)',
  exportarDeck: 'Exporter', importarDeck: 'Importer', limparDeck: 'Vider',
  confirmarLimparDeck: 'Retirer toutes les cartes de ce deck ?',
  deckImportado: 'Deck importé dans l’éditeur.',
  deckInvalidoImportar: 'Fichier de deck invalide.',
  pokemonMoedaTitulo: 'Image de la pièce', moedaAleatorio: 'Aléatoire',
  moedaMarcarTodas: 'Tout cocher', moedaDesmarcarTodas: 'Tout décocher',
  moedaAdicionarImagem: 'Ajouter une image', moedaRemoverImagem: "Retirer l'image",
  moedaPersonalizada: 'Image personnelle',
  escolhaPokemonMoeda: 'Cochez les images qui peuvent apparaître sur le côté face ({n} disponibles).',
  moedaImagemInvalida: "Impossible de lire cette image.",
  buscarPokemon: 'Chercher un Pokémon…',
  nocaute: 'K.O. !', premioGanho: '+{n} carte(s) Récompense',
});
Object.assign(STRINGS.de, {
  version: 'v0.4',
  homeFoundationNote: 'v0.4: neuer Deckbau mit Kartenraster, Lebensleiste und Schadens-/K.O.-Animationen, Spezialzustände mit Markern und Kartendrehung und Münze mit echtem Pokémon. Editoren und Leiter folgen.',
  construtorTitulo: 'Deckbau',
  construtorSub: 'Karriere · deine Decks teilen dieselbe Sammlung',
  meusDecks: 'Meine Decks', buscarNomeCarta: 'Nach Kartenname suchen…',
  soPossuidas: 'Nur meine', ordenar: 'Sortieren',
  ordemNome: 'Name', ordemColecao: 'Erweiterung', ordemHp: 'KP',
  ordemRaridade: 'Seltenheit', ordemPossuidas: 'Besitz',
  filtroColecao: 'Erweiterung', filtroTipo: 'Typ', filtroCategoria: 'Kategorie',
  filtroRaridade: 'Seltenheit',
  filtroTodas: 'Alle', filtroTodos: 'Alle',
  cartasCatalogo: '{n} Karten',
  noDeck: '{n} im Deck', esgotada: 'aufgebraucht', naoPossui: 'hast du nicht',
  adicionarAoDeck: '+ Zum Deck', removerDoDeck: '− Entfernen',
  vocePossuiDeck: 'Du hast {possuidas} · {noDeck} in diesem Deck',
  faltamCartas: 'Noch {n} Karten bis zum vollen Deck.',
  deckCompleto: 'Deck hat 60 Karten.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'TRAINER', secaoEnergia: 'ENERGIE',
  cartasSecao: '{n} Karten',
  testarIA: 'Gegen die KI testen', testarIAIncompleto: 'Gegen die KI testen (60 Karten vervollständigen)',
  exportarDeck: 'Exportieren', importarDeck: 'Importieren', limparDeck: 'Leeren',
  confirmarLimparDeck: 'Alle Karten aus diesem Deck entfernen?',
  deckImportado: 'Deck in den Editor importiert.',
  deckInvalidoImportar: 'Ungültige Deckdatei.',
  pokemonMoedaTitulo: 'Münzbild', moedaAleatorio: 'Zufällig',
  moedaMarcarTodas: 'Alle markieren', moedaDesmarcarTodas: 'Alle abwählen',
  moedaAdicionarImagem: 'Bild hinzufügen', moedaRemoverImagem: 'Bild entfernen',
  moedaPersonalizada: 'Eigenes Bild',
  escolhaPokemonMoeda: 'Markiere die Bilder, die auf der Münzvorderseite erscheinen können ({n} verfügbar).',
  moedaImagemInvalida: 'Dieses Bild konnte nicht gelesen werden.',
  buscarPokemon: 'Pokémon suchen…',
  nocaute: 'KAMPFUNFÄHIG!', premioGanho: '+{n} Preiskarte(n)',
});
Object.assign(STRINGS.it, {
  version: 'v0.4',
  homeFoundationNote: 'v0.4: nuovo costruttore di mazzi con griglia di carte, barra della vita e animazioni di danno/KO, condizioni speciali con segnalini e rotazione, e moneta con un Pokémon vero. Editori e capipalestra in seguito.',
  construtorTitulo: 'Costruttore di mazzi',
  construtorSub: 'Carriera · i tuoi mazzi condividono la stessa collezione',
  meusDecks: 'I miei mazzi', buscarNomeCarta: 'Cerca per nome della carta…',
  soPossuidas: 'Solo le mie', ordenar: 'Ordina',
  ordemNome: 'Nome', ordemColecao: 'Espansione', ordemHp: 'PS',
  ordemRaridade: 'Rarità', ordemPossuidas: 'Possedute',
  filtroColecao: 'Espansione', filtroTipo: 'Tipo', filtroCategoria: 'Categoria',
  filtroRaridade: 'Rarità',
  filtroTodas: 'Tutte', filtroTodos: 'Tutti',
  cartasCatalogo: '{n} carte',
  noDeck: '{n} nel mazzo', esgotada: 'esaurita', naoPossui: 'non ce l’hai',
  adicionarAoDeck: '+ Aggiungi al mazzo', removerDoDeck: '− Rimuovi',
  vocePossuiDeck: 'Ne hai {possuidas} · {noDeck} in questo mazzo',
  faltamCartas: 'Mancano {n} carte per completare il mazzo.',
  deckCompleto: 'Mazzo da 60 carte.',
  secaoPokemon: 'POKÉMON', secaoTreinadores: 'ALLENATORI', secaoEnergia: 'ENERGIA',
  cartasSecao: '{n} carte',
  testarIA: 'Prova contro l’IA', testarIAIncompleto: 'Prova contro l’IA (completa le 60 carte)',
  exportarDeck: 'Esporta', importarDeck: 'Importa', limparDeck: 'Svuota',
  confirmarLimparDeck: 'Rimuovere tutte le carte da questo mazzo?',
  deckImportado: 'Mazzo importato nell’editor.',
  deckInvalidoImportar: 'File mazzo non valido.',
  pokemonMoedaTitulo: 'Immagine della moneta', moedaAleatorio: 'Casuale',
  moedaMarcarTodas: 'Seleziona tutte', moedaDesmarcarTodas: 'Deseleziona tutte',
  moedaAdicionarImagem: 'Aggiungi immagine', moedaRemoverImagem: 'Rimuovi immagine',
  moedaPersonalizada: 'Immagine personale',
  escolhaPokemonMoeda: 'Segna le immagini che possono uscire sulla testa della moneta ({n} disponibili).',
  moedaImagemInvalida: 'Impossibile leggere questa immagine.',
  buscarPokemon: 'Cerca Pokémon…',
  nocaute: 'KO!', premioGanho: '+{n} carta/e Premio',
});

// v0.4.1: correções do teste real (auditoria contra as referências).
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Apoiador já usado neste turno',
  semAtacarCondicao: 'Dormindo ou paralisado: não pode atacar nem recuar',
});
Object.assign(STRINGS.en, {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Supporter already played this turn',
  semAtacarCondicao: 'Asleep or Paralyzed: cannot attack or retreat',
});
Object.assign(STRINGS.es, {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Partidario ya jugado en este turno',
  semAtacarCondicao: 'Dormido o Paralizado: no puede atacar ni retirarse',
});
Object.assign(STRINGS.fr, {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Supporter déjà joué pendant ce tour',
  semAtacarCondicao: 'Endormi ou Paralysé : ne peut ni attaquer ni battre en retraite',
});
Object.assign(STRINGS.de, {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Unterstützer in diesem Zug bereits gespielt',
  semAtacarCondicao: 'Schlafend oder Paralysiert: kann nicht angreifen oder sich zurückziehen',
});
Object.assign(STRINGS.it, {
  version: 'v0.4.1',
  apoiadorJaUsadoTurno: 'Aiuto già giocato in questo turno',
  semAtacarCondicao: 'Addormentato o Paralizzato: non può attaccare né ritirarsi',
});

// v0.4.1: ordenação padrão do construtor (categoria/Pokédex/linhas).
Object.assign(STRINGS['pt-BR'], { ordemPadrao: 'Padrão (categoria/Pokédex)' });
Object.assign(STRINGS.en, { ordemPadrao: 'Default (category/Pokédex)' });
Object.assign(STRINGS.es, { ordemPadrao: 'Predeterminado (categoría/Pokédex)' });
Object.assign(STRINGS.fr, { ordemPadrao: 'Par défaut (catégorie/Pokédex)' });
Object.assign(STRINGS.de, { ordemPadrao: 'Standard (Kategorie/Pokédex)' });
Object.assign(STRINGS.it, { ordemPadrao: 'Predefinito (categoria/Pokédex)' });

// v0.4.2: ataque parcial, promoção clicável/arrastável, brilho foil novo.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2: ataque com efeito ainda não suportado libera o dano base, promoção do novo Ativo vendo qualquer carta (arrastando ou pelo botão), barra do Banco só com HP e brilho foil animado. Editores e líderes vêm depois.',
  ataqueParcialDano: 'efeito ainda não suportado — só o dano base funciona',
  ataqueParcialSemDano: 'efeito ainda não suportado — sem o efeito, este ataque não causa dano',
  logAtaqueParcial: 'O efeito de {carta} ainda não é suportado: só a parte possível foi aplicada.',
  escolhaPromoverDica: 'Clique numa carta para ver as informações. Para promover, arraste um Pokémon do Banco até o Ativo ou use o botão na descrição dele.',
});
Object.assign(STRINGS.en, {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2: attacks with unsupported effects deal their base damage, promote a new Active while viewing any card (drag or use the button), Bench HP bar without the name, and animated foil shine. Editors and leaders come later.',
  ataqueParcialDano: 'effect not supported yet — only the base damage works',
  ataqueParcialSemDano: 'effect not supported yet — without the effect, this attack deals no damage',
  logAtaqueParcial: '{carta}’s effect is not supported yet: only the possible part was applied.',
  escolhaPromoverDica: 'Click any card to view its info. To promote, drag a Benched Pokémon to the Active spot or use the button in its description.',
});
Object.assign(STRINGS.es, {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2: los ataques con efecto aún no compatible hacen su daño base, promueve un nuevo Activo viendo cualquier carta (arrastrando o con el botón), barra de la Banca solo con PS y brillo foil animado. Editores y líderes vienen después.',
  ataqueParcialDano: 'efecto aún no compatible — solo funciona el daño base',
  ataqueParcialSemDano: 'efecto aún no compatible — sin el efecto, este ataque no hace daño',
  logAtaqueParcial: 'El efecto de {carta} aún no es compatible: solo se aplicó la parte posible.',
  escolhaPromoverDica: 'Haz clic en cualquier carta para ver su información. Para promover, arrastra un Pokémon de la Banca al puesto Activo o usa el botón en su descripción.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2 : les attaques à effet non pris en charge infligent leurs dégâts de base, promotion du nouvel Actif en consultant n’importe quelle carte (glisser ou bouton), barre du Banc sans le nom et brillance foil animée. Éditeurs et champions ensuite.',
  ataqueParcialDano: 'effet pas encore pris en charge — seuls les dégâts de base fonctionnent',
  ataqueParcialSemDano: 'effet pas encore pris en charge — sans l’effet, cette attaque n’inflige aucun dégât',
  logAtaqueParcial: 'L’effet de {carta} n’est pas encore pris en charge : seule la partie possible a été appliquée.',
  escolhaPromoverDica: 'Cliquez sur une carte pour voir ses informations. Pour promouvoir, glissez un Pokémon du Banc vers l’Actif ou utilisez le bouton dans sa description.',
});
Object.assign(STRINGS.de, {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2: Angriffe mit noch nicht unterstütztem Effekt verursachen ihren Basisschaden, neues Aktives Pokémon befördern und dabei jede Karte ansehen (ziehen oder Schaltfläche), Bank-Leiste nur mit KP und animierter Folien-Glanz. Editoren und Leiter folgen.',
  ataqueParcialDano: 'Effekt noch nicht unterstützt — nur der Basisschaden funktioniert',
  ataqueParcialSemDano: 'Effekt noch nicht unterstützt — ohne den Effekt verursacht dieser Angriff keinen Schaden',
  logAtaqueParcial: 'Der Effekt von {carta} wird noch nicht unterstützt: Nur der mögliche Teil wurde angewendet.',
  escolhaPromoverDica: 'Klicke auf eine Karte, um ihre Infos zu sehen. Zum Befördern ziehe ein Pokémon von der Bank auf den Aktiv-Platz oder nutze die Schaltfläche in seiner Beschreibung.',
});
Object.assign(STRINGS.it, {
  version: 'v0.4.2',
  homeFoundationNote: 'v0.4.2: gli attacchi con effetto non ancora supportato infliggono il danno base, promuovi un nuovo Attivo guardando qualsiasi carta (trascinando o con il pulsante), barra della Panchina solo con PS e lucentezza foil animata. Editori e capipalestra in seguito.',
  ataqueParcialDano: 'effetto non ancora supportato — funziona solo il danno base',
  ataqueParcialSemDano: 'effetto non ancora supportato — senza l’effetto, questo attacco non infligge danni',
  logAtaqueParcial: 'L’effetto di {carta} non è ancora supportato: è stata applicata solo la parte possibile.',
  escolhaPromoverDica: 'Clicca su una carta per vedere le sue informazioni. Per promuovere, trascina un Pokémon dalla Panchina al posto Attivo o usa il pulsante nella sua descrizione.',
});

// v0.4.3: brilho na carta inteira e fim de partida à prova de falha.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3: brilho foil cobrindo a carta inteira e fim de partida corrigido (banner de resultado e recompensa sempre aparecem). Editores e líderes vêm depois.',
  erroSalvarRecompensa: 'não foi possível gravar o save agora; a recompensa foi creditada e a gravação será tentada de novo ao voltar',
});
Object.assign(STRINGS.en, {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3: foil shine covering the whole card and a fixed end of battle (result banner and reward always show). Editors and leaders come later.',
  erroSalvarRecompensa: 'could not save right now; the reward was credited and saving will be retried when you go back',
});
Object.assign(STRINGS.es, {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3: brillo foil cubriendo la carta entera y fin de partida corregido (el resultado y la recompensa siempre aparecen). Editores y líderes vienen después.',
  erroSalvarRecompensa: 'no se pudo guardar ahora; la recompensa fue acreditada y se intentará guardar de nuevo al volver',
});
Object.assign(STRINGS.fr, {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3 : brillance foil sur toute la carte et fin de partie corrigée (le résultat et la récompense s’affichent toujours). Éditeurs et champions ensuite.',
  erroSalvarRecompensa: 'sauvegarde impossible pour le moment ; la récompense a été créditée et la sauvegarde sera réessayée au retour',
});
Object.assign(STRINGS.de, {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3: Folien-Glanz über die ganze Karte und korrigiertes Kampfende (Ergebnis und Belohnung erscheinen immer). Editoren und Leiter folgen.',
  erroSalvarRecompensa: 'Speichern gerade nicht möglich; die Belohnung wurde gutgeschrieben und das Speichern wird beim Zurückgehen erneut versucht',
});
Object.assign(STRINGS.it, {
  version: 'v0.4.3',
  homeFoundationNote: 'v0.4.3: lucentezza foil su tutta la carta e fine partita corretta (risultato e ricompensa compaiono sempre). Editori e capipalestra in seguito.',
  erroSalvarRecompensa: 'salvataggio non riuscito ora; la ricompensa è stata accreditata e il salvataggio verrà riprovato tornando indietro',
});

// v0.5: suporte completo me06 + me05 (habilidades, Estádios, fósseis,
// Ferramentas e Energias Especiais com efeito).
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.5',
  homeFoundationNote: 'v0.5: todas as cartas de Reinado Delta e Escuridão Absoluta funcionam — ataques, habilidades, Treinadores, Estádios, Ferramentas, Energias Especiais e fósseis. Editores e líderes vêm depois.',
  usarHabilidade: 'Usar habilidade', usarEstadio: 'Usar o Estádio',
  descartarFossil: 'Descartar o fóssil do jogo',
  escolhaMoverEnergiaKO: 'Mova as Energias Elétricas para 1 Pokémon do seu Banco:',
  escolhaUsarHabilidade: 'Usar a habilidade desta carta?',
  escolhaRevirarMoedas: 'Ignorar as moedas do ataque e jogar de novo?',
  escolhaSimNao: 'Comprar até ter {n} cartas na mão?',
  revirarMoedas: 'Jogar de novo', manterMoedas: 'Manter o resultado',
  sim: 'Sim', nao: 'Não', pular: 'Pular',
  logHabilidade: '{jogador} usou a habilidade de {carta}.',
  logUsouEstadio: '{jogador} usou o Estádio {carta}.',
  logDescartouFossil: '{jogador} descartou {carta} do jogo.',
  logContadores: 'Foram colocados {n} contadores de dano em {carta}.',
  logDanoPrevenido: 'O dano em {carta} foi prevenido.',
  logEfeitoPrevenido: 'O efeito em {carta} foi prevenido.',
  logSobreviveu: '{carta} não foi nocauteado e ficou com 10 HP!',
  logMoveuEnergia: '{jogador} moveu Energia para {carta}.',
  logDescartouEnergiaSi: '{jogador} descartou {n} Energia de {carta}.',
  logDescartouTopo: '{jogador} descartou {n} carta(s) do topo do deck do oponente.',
  logDescartouMaoOponente: '{jogador} descartou {carta} da mão do oponente.',
  logDescartouMao: '{jogador} descartou {n} carta(s) da mão.',
  logCartaFundoDeck: '{jogador} colocou 1 carta da mão no fundo do deck.',
  logRevelouMao: '{jogador} revelou Pokémon de {n} tipos diferentes da mão.',
  logRevelouMaoOponente: '{jogador} fez o oponente revelar a mão ({n} cartas).',
  logContadoresEstadio: 'O Estádio colocou {n} contadores de dano em {carta}.',
  logOlhouPremio: '{jogador} olhou um Prêmio do oponente.',
  logDescartouEstadio: '{jogador} descartou o Estádio {carta}.',
  logNocauteEfeito: '{carta} foi nocauteado pelo efeito!',
  logDescartadoEfeito: '{carta} foi descartado do jogo pelo efeito.',
  logAtaqueSemEfeito: 'O ataque de {carta} não fez nada.',
  logCopiouAtaque: '{jogador} copiou um ataque de {carta}.',
  logEmbaralhouSi: '{jogador} embaralhou {carta} e as cartas ligadas no deck.',
  logEnergiaVoltouMao: '{carta} voltou para a mão de {jogador}.',
  logRevirarMoedas: '{jogador} jogou as moedas do ataque de novo.',
});
Object.assign(STRINGS.en, {
  version: 'v0.5',
  homeFoundationNote: 'v0.5: every Delta Reign and Pitch Black card works — attacks, Abilities, Trainers, Stadiums, Tools, Special Energy and fossils. Editors and leaders come later.',
  usarHabilidade: 'Use Ability', usarEstadio: 'Use the Stadium',
  descartarFossil: 'Discard this fossil from play',
  escolhaMoverEnergiaKO: 'Move the Lightning Energy to 1 of your Benched Pokémon:',
  escolhaUsarHabilidade: 'Use this card’s Ability?',
  escolhaRevirarMoedas: 'Ignore the attack coin flips and flip again?',
  escolhaSimNao: 'Draw cards until you have {n} in hand?',
  revirarMoedas: 'Flip again', manterMoedas: 'Keep the result',
  sim: 'Yes', nao: 'No', pular: 'Skip',
  logHabilidade: '{jogador} used {carta}’s Ability.',
  logUsouEstadio: '{jogador} used the Stadium {carta}.',
  logDescartouFossil: '{jogador} discarded {carta} from play.',
  logContadores: '{n} damage counters were placed on {carta}.',
  logDanoPrevenido: 'The damage to {carta} was prevented.',
  logEfeitoPrevenido: 'The effect on {carta} was prevented.',
  logSobreviveu: '{carta} was not Knocked Out and has 10 HP left!',
  logMoveuEnergia: '{jogador} moved Energy to {carta}.',
  logDescartouEnergiaSi: '{jogador} discarded {n} Energy from {carta}.',
  logDescartouTopo: '{jogador} discarded {n} card(s) from the top of the opponent’s deck.',
  logDescartouMaoOponente: '{jogador} discarded {carta} from the opponent’s hand.',
  logDescartouMao: '{jogador} discarded {n} card(s) from their hand.',
  logCartaFundoDeck: '{jogador} put 1 card from their hand on the bottom of their deck.',
  logRevelouMao: '{jogador} revealed Pokémon of {n} different types from their hand.',
  logRevelouMaoOponente: '{jogador} made the opponent reveal their hand ({n} cards).',
  logContadoresEstadio: 'The Stadium placed {n} damage counters on {carta}.',
  logOlhouPremio: '{jogador} looked at an opponent Prize card.',
  logDescartouEstadio: '{jogador} discarded the Stadium {carta}.',
  logNocauteEfeito: '{carta} was Knocked Out by the effect!',
  logDescartadoEfeito: '{carta} was discarded from play by the effect.',
  logAtaqueSemEfeito: '{carta}’s attack did nothing.',
  logCopiouAtaque: '{jogador} copied an attack from {carta}.',
  logEmbaralhouSi: '{jogador} shuffled {carta} and attached cards into their deck.',
  logEnergiaVoltouMao: '{carta} went back to {jogador}’s hand.',
  logRevirarMoedas: '{jogador} flipped the attack coins again.',
});
Object.assign(STRINGS.es, {
  version: 'v0.5',
  homeFoundationNote: 'v0.5: todas las cartas de Reinado Delta y Oscuridad Absoluta funcionan: ataques, Habilidades, Entrenadores, Estadios, Herramientas, Energías Especiales y fósiles. Editores y líderes vienen después.',
  usarHabilidade: 'Usar Habilidad', usarEstadio: 'Usar el Estadio',
  descartarFossil: 'Descartar el fósil del juego',
  escolhaMoverEnergiaKO: 'Mueve las Energías Rayo a 1 Pokémon de tu Banca:',
  escolhaUsarHabilidade: '¿Usar la Habilidad de esta carta?',
  escolhaRevirarMoedas: '¿Ignorar las monedas del ataque y lanzar de nuevo?',
  escolhaSimNao: '¿Robar cartas hasta tener {n} en la mano?',
  revirarMoedas: 'Lanzar de nuevo', manterMoedas: 'Mantener el resultado',
  sim: 'Sí', nao: 'No', pular: 'Saltar',
  logHabilidade: '{jogador} usó la Habilidad de {carta}.',
  logUsouEstadio: '{jogador} usó el Estadio {carta}.',
  logDescartouFossil: '{jogador} descartó {carta} del juego.',
  logContadores: 'Se colocaron {n} contadores de daño en {carta}.',
  logDanoPrevenido: 'El daño a {carta} fue prevenido.',
  logEfeitoPrevenido: 'El efecto en {carta} fue prevenido.',
  logSobreviveu: '¡{carta} no fue debilitado y le quedan 10 PS!',
  logMoveuEnergia: '{jogador} movió Energía a {carta}.',
  logDescartouEnergiaSi: '{jogador} descartó {n} Energía de {carta}.',
  logDescartouTopo: '{jogador} descartó {n} carta(s) de la parte superior del mazo del rival.',
  logDescartouMaoOponente: '{jogador} descartó {carta} de la mano del rival.',
  logDescartouMao: '{jogador} descartó {n} carta(s) de su mano.',
  logCartaFundoDeck: '{jogador} puso 1 carta de su mano en la parte inferior de su mazo.',
  logRevelouMao: '{jogador} reveló Pokémon de {n} tipos diferentes de su mano.',
  logRevelouMaoOponente: '{jogador} hizo que el rival revelara su mano ({n} cartas).',
  logContadoresEstadio: 'El Estadio colocó {n} contadores de daño en {carta}.',
  logOlhouPremio: '{jogador} miró un Premio del rival.',
  logDescartouEstadio: '{jogador} descartó el Estadio {carta}.',
  logNocauteEfeito: '¡{carta} fue debilitado por el efecto!',
  logDescartadoEfeito: '{carta} fue descartado del juego por el efecto.',
  logAtaqueSemEfeito: 'El ataque de {carta} no hizo nada.',
  logCopiouAtaque: '{jogador} copió un ataque de {carta}.',
  logEmbaralhouSi: '{jogador} barajó {carta} y las cartas unidas en su mazo.',
  logEnergiaVoltouMao: '{carta} volvió a la mano de {jogador}.',
  logRevirarMoedas: '{jogador} lanzó las monedas del ataque de nuevo.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.5',
  homeFoundationNote: 'v0.5 : toutes les cartes de Règne Delta et Noirceur Absolue fonctionnent — attaques, Talents, Dresseurs, Stades, Outils, Énergies Spéciales et fossiles. Éditeurs et champions ensuite.',
  usarHabilidade: 'Utiliser le Talent', usarEstadio: 'Utiliser le Stade',
  descartarFossil: 'Défausser le fossile du jeu',
  escolhaMoverEnergiaKO: 'Déplacez les Énergies Électrique vers 1 de vos Pokémon de Banc :',
  escolhaUsarHabilidade: 'Utiliser le Talent de cette carte ?',
  escolhaRevirarMoedas: 'Ignorer les lancers de l’attaque et relancer ?',
  escolhaSimNao: 'Piocher jusqu’à avoir {n} cartes en main ?',
  revirarMoedas: 'Relancer', manterMoedas: 'Garder le résultat',
  sim: 'Oui', nao: 'Non', pular: 'Passer',
  logHabilidade: '{jogador} a utilisé le Talent de {carta}.',
  logUsouEstadio: '{jogador} a utilisé le Stade {carta}.',
  logDescartouFossil: '{jogador} a défaussé {carta} du jeu.',
  logContadores: '{n} marqueurs de dégâts ont été placés sur {carta}.',
  logDanoPrevenido: 'Les dégâts sur {carta} ont été prévenus.',
  logEfeitoPrevenido: 'L’effet sur {carta} a été prévenu.',
  logSobreviveu: '{carta} n’a pas été mis K.O. et il lui reste 10 PV !',
  logMoveuEnergia: '{jogador} a déplacé de l’Énergie vers {carta}.',
  logDescartouEnergiaSi: '{jogador} a défaussé {n} Énergie de {carta}.',
  logDescartouTopo: '{jogador} a défaussé {n} carte(s) du dessus du deck adverse.',
  logDescartouMaoOponente: '{jogador} a défaussé {carta} de la main adverse.',
  logDescartouMao: '{jogador} a défaussé {n} carte(s) de sa main.',
  logCartaFundoDeck: '{jogador} a mis 1 carte de sa main sous son deck.',
  logRevelouMao: '{jogador} a révélé des Pokémon de {n} types différents de sa main.',
  logRevelouMaoOponente: '{jogador} a fait révéler la main de l’adversaire ({n} cartes).',
  logContadoresEstadio: 'Le Stade a placé {n} marqueurs de dégâts sur {carta}.',
  logOlhouPremio: '{jogador} a regardé une carte Récompense adverse.',
  logDescartouEstadio: '{jogador} a défaussé le Stade {carta}.',
  logNocauteEfeito: '{carta} a été mis K.O. par l’effet !',
  logDescartadoEfeito: '{carta} a été défaussé du jeu par l’effet.',
  logAtaqueSemEfeito: 'L’attaque de {carta} n’a rien fait.',
  logCopiouAtaque: '{jogador} a copié une attaque de {carta}.',
  logEmbaralhouSi: '{jogador} a mélangé {carta} et les cartes attachées dans son deck.',
  logEnergiaVoltouMao: '{carta} est revenue dans la main de {jogador}.',
  logRevirarMoedas: '{jogador} a relancé les pièces de l’attaque.',
});
Object.assign(STRINGS.de, {
  version: 'v0.5',
  homeFoundationNote: 'v0.5: Alle Karten von Delta-Herrschaft und Absolute Finsternis funktionieren — Attacken, Fähigkeiten, Trainer, Stadien, Items, Spezial-Energien und Fossilien. Editoren und Leiter folgen.',
  usarHabilidade: 'Fähigkeit einsetzen', usarEstadio: 'Stadion einsetzen',
  descartarFossil: 'Fossil aus dem Spiel ablegen',
  escolhaMoverEnergiaKO: 'Verschiebe die Elektro-Energien auf 1 Pokémon auf deiner Bank:',
  escolhaUsarHabilidade: 'Die Fähigkeit dieser Karte einsetzen?',
  escolhaRevirarMoedas: 'Die Münzwürfe der Attacke ignorieren und erneut werfen?',
  escolhaSimNao: 'Karten ziehen, bis du {n} auf der Hand hast?',
  revirarMoedas: 'Erneut werfen', manterMoedas: 'Ergebnis behalten',
  sim: 'Ja', nao: 'Nein', pular: 'Überspringen',
  logHabilidade: '{jogador} hat die Fähigkeit von {carta} eingesetzt.',
  logUsouEstadio: '{jogador} hat das Stadion {carta} eingesetzt.',
  logDescartouFossil: '{jogador} hat {carta} aus dem Spiel abgelegt.',
  logContadores: '{n} Schadensmarken wurden auf {carta} gelegt.',
  logDanoPrevenido: 'Der Schaden an {carta} wurde verhindert.',
  logEfeitoPrevenido: 'Der Effekt auf {carta} wurde verhindert.',
  logSobreviveu: '{carta} wurde nicht kampfunfähig und hat noch 10 KP!',
  logMoveuEnergia: '{jogador} hat Energie zu {carta} verschoben.',
  logDescartouEnergiaSi: '{jogador} hat {n} Energie von {carta} abgelegt.',
  logDescartouTopo: '{jogador} hat {n} Karte(n) von oben vom Deck des Gegners abgelegt.',
  logDescartouMaoOponente: '{jogador} hat {carta} von der Hand des Gegners abgelegt.',
  logDescartouMao: '{jogador} hat {n} Karte(n) von der eigenen Hand abgelegt.',
  logCartaFundoDeck: '{jogador} hat 1 Karte von der Hand unter das eigene Deck gelegt.',
  logRevelouMao: '{jogador} hat Pokémon von {n} verschiedenen Typen von der Hand vorgezeigt.',
  logRevelouMaoOponente: '{jogador} ließ den Gegner seine Hand aufdecken ({n} Karten).',
  logContadoresEstadio: 'Das Stadion legte {n} Schadensmarken auf {carta}.',
  logOlhouPremio: '{jogador} sah sich eine Preiskarte des Gegners an.',
  logDescartouEstadio: '{jogador} hat das Stadion {carta} abgelegt.',
  logNocauteEfeito: '{carta} wurde durch den Effekt kampfunfähig!',
  logDescartadoEfeito: '{carta} wurde durch den Effekt aus dem Spiel abgelegt.',
  logAtaqueSemEfeito: 'Die Attacke von {carta} hat nichts bewirkt.',
  logCopiouAtaque: '{jogador} hat eine Attacke von {carta} kopiert.',
  logEmbaralhouSi: '{jogador} hat {carta} und angelegte Karten ins eigene Deck gemischt.',
  logEnergiaVoltouMao: '{carta} kam zurück auf die Hand von {jogador}.',
  logRevirarMoedas: '{jogador} hat die Münzen der Attacke erneut geworfen.',
});
Object.assign(STRINGS.it, {
  version: 'v0.5',
  homeFoundationNote: 'v0.5: tutte le carte di Regno Delta e Oscurità Assoluta funzionano — attacchi, Abilità, Allenatori, Stadi, Strumenti, Energie Speciali e fossili. Editori e capipalestra in seguito.',
  usarHabilidade: 'Usa Abilità', usarEstadio: 'Usa lo Stadio',
  descartarFossil: 'Scarta il fossile dal gioco',
  escolhaMoverEnergiaKO: 'Sposta le Energie Lampo su 1 Pokémon della tua Panchina:',
  escolhaUsarHabilidade: 'Usare l’Abilità di questa carta?',
  escolhaRevirarMoedas: 'Ignorare le monete dell’attacco e lanciarle di nuovo?',
  escolhaSimNao: 'Pescare carte fino ad averne {n} in mano?',
  revirarMoedas: 'Lancia di nuovo', manterMoedas: 'Mantieni il risultato',
  sim: 'Sì', nao: 'No', pular: 'Salta',
  logHabilidade: '{jogador} ha usato l’Abilità di {carta}.',
  logUsouEstadio: '{jogador} ha usato lo Stadio {carta}.',
  logDescartouFossil: '{jogador} ha scartato {carta} dal gioco.',
  logContadores: 'Sono stati messi {n} segnalini danno su {carta}.',
  logDanoPrevenido: 'Il danno a {carta} è stato prevenuto.',
  logEfeitoPrevenido: 'L’effetto su {carta} è stato prevenuto.',
  logSobreviveu: '{carta} non è stato messo KO e gli restano 10 PS!',
  logMoveuEnergia: '{jogador} ha spostato Energia su {carta}.',
  logDescartouEnergiaSi: '{jogador} ha scartato {n} Energia da {carta}.',
  logDescartouTopo: '{jogador} ha scartato {n} carta/e dalla cima del mazzo dell’avversario.',
  logDescartouMaoOponente: '{jogador} ha scartato {carta} dalla mano dell’avversario.',
  logDescartouMao: '{jogador} ha scartato {n} carta/e dalla propria mano.',
  logCartaFundoDeck: '{jogador} ha messo 1 carta della mano in fondo al proprio mazzo.',
  logRevelouMao: '{jogador} ha rivelato Pokémon di {n} tipi diversi dalla mano.',
  logRevelouMaoOponente: '{jogador} ha fatto rivelare la mano all’avversario ({n} carte).',
  logContadoresEstadio: 'Lo Stadio ha messo {n} segnalini danno su {carta}.',
  logOlhouPremio: '{jogador} ha guardato una carta Premio avversaria.',
  logDescartouEstadio: '{jogador} ha scartato lo Stadio {carta}.',
  logNocauteEfeito: '{carta} è stato messo KO dall’effetto!',
  logDescartadoEfeito: '{carta} è stato scartato dal gioco dall’effetto.',
  logAtaqueSemEfeito: 'L’attacco di {carta} non ha fatto nulla.',
  logCopiouAtaque: '{jogador} ha copiato un attacco di {carta}.',
  logEmbaralhouSi: '{jogador} ha mescolato {carta} e le carte assegnate nel proprio mazzo.',
  logEnergiaVoltouMao: '{carta} è tornata nella mano di {jogador}.',
  logRevirarMoedas: '{jogador} ha lanciato di nuovo le monete dell’attacco.',
});

// ---- v0.6: loja de pacotes, coleções da era Mega Evolution, IA vs IA ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.6',
  homeFoundationNote: 'v0.6: todas as coleções da era Mega Evolution no catálogo e na loja de pacotes com foto real, construtor com leitura só no clique e modo IA vs IA para assistir. Editores e líderes vêm depois.',
  lojaPacotes: 'Loja de pacotes', lojaPacotesDica: 'Clique num pacote para selecionar qual comprar. Coleções especiais custam 2.000 moedas.',
  colecaoEspecial: 'Especial',
  iaVsIa: 'IA vs IA', iaVsIaDesc: 'Escolha um deck para cada IA e assista à partida.',
  deckIA1: 'Deck da IA 1', deckIA2: 'Deck da IA 2', assistirPartida: 'Assistir partida',
  pausar: 'Pausar', continuar: 'Continuar', encerrarDisputa: 'Encerrar Disputa',
  vencedorIA: '{nome} venceu!', semRecompensaEspectador: 'Partida de exibição, sem recompensa.',
});
Object.assign(STRINGS.en, {
  version: 'v0.6',
  homeFoundationNote: 'v0.6: every Mega Evolution era set in the catalog and pack shop with real pack photos, deck builder reading only on click, and AI vs AI mode to watch. Editors and leaders come later.',
  lojaPacotes: 'Pack shop', lojaPacotesDica: 'Click a pack to select which one to buy. Special sets cost 2,000 coins.',
  colecaoEspecial: 'Special',
  iaVsIa: 'AI vs AI', iaVsIaDesc: 'Pick a deck for each AI and watch the match.',
  deckIA1: 'AI 1 deck', deckIA2: 'AI 2 deck', assistirPartida: 'Watch match',
  pausar: 'Pause', continuar: 'Resume', encerrarDisputa: 'End Match',
  vencedorIA: '{nome} wins!', semRecompensaEspectador: 'Exhibition match, no rewards.',
});
Object.assign(STRINGS.es, {
  version: 'v0.6',
  homeFoundationNote: 'v0.6: todas las colecciones de la era Megaevolución en el catálogo y la tienda con foto real del sobre, constructor con lectura solo al hacer clic y modo IA contra IA.',
  lojaPacotes: 'Tienda de sobres', lojaPacotesDica: 'Haz clic en un sobre para elegir cuál comprar. Las colecciones especiales cuestan 2.000 monedas.',
  colecaoEspecial: 'Especial',
  iaVsIa: 'IA contra IA', iaVsIaDesc: 'Elige una baraja para cada IA y mira la partida.',
  deckIA1: 'Baraja de la IA 1', deckIA2: 'Baraja de la IA 2', assistirPartida: 'Ver partida',
  pausar: 'Pausar', continuar: 'Continuar', encerrarDisputa: 'Terminar partida',
  vencedorIA: '¡{nome} gana!', semRecompensaEspectador: 'Partida de exhibición, sin recompensa.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.6',
  homeFoundationNote: 'v0.6 : toutes les extensions de l’ère Méga-Évolution au catalogue et dans la boutique avec photo réelle du booster, lecture du constructeur au clic seulement et mode IA contre IA.',
  lojaPacotes: 'Boutique de boosters', lojaPacotesDica: 'Cliquez sur un booster pour choisir lequel acheter. Les extensions spéciales coûtent 2 000 pièces.',
  colecaoEspecial: 'Spéciale',
  iaVsIa: 'IA contre IA', iaVsIaDesc: 'Choisissez un deck pour chaque IA et regardez le match.',
  deckIA1: 'Deck de l’IA 1', deckIA2: 'Deck de l’IA 2', assistirPartida: 'Regarder le match',
  pausar: 'Pause', continuar: 'Continuer', encerrarDisputa: 'Terminer le match',
  vencedorIA: '{nome} gagne !', semRecompensaEspectador: 'Match d’exhibition, sans récompense.',
});
Object.assign(STRINGS.de, {
  version: 'v0.6',
  homeFoundationNote: 'v0.6: alle Erweiterungen der Mega-Entwicklung-Ära im Katalog und Booster-Shop mit echtem Boosterfoto, Deckbuilder-Lesen nur per Klick und KI-gegen-KI-Modus.',
  lojaPacotes: 'Booster-Shop', lojaPacotesDica: 'Klicke auf einen Booster, um auszuwählen, welchen du kaufst. Spezielle Erweiterungen kosten 2.000 Münzen.',
  colecaoEspecial: 'Spezial',
  iaVsIa: 'KI gegen KI', iaVsIaDesc: 'Wähle ein Deck für jede KI und sieh dir das Spiel an.',
  deckIA1: 'Deck der KI 1', deckIA2: 'Deck der KI 2', assistirPartida: 'Spiel ansehen',
  pausar: 'Pause', continuar: 'Weiter', encerrarDisputa: 'Spiel beenden',
  vencedorIA: '{nome} gewinnt!', semRecompensaEspectador: 'Schauspiel, keine Belohnung.',
});
Object.assign(STRINGS.it, {
  version: 'v0.6',
  homeFoundationNote: 'v0.6: tutte le espansioni dell’era Megaevoluzione nel catalogo e nel negozio con foto reale del pacchetto, lettura del costruttore solo al clic e modalità IA contro IA.',
  lojaPacotes: 'Negozio pacchetti', lojaPacotesDica: 'Clicca su un pacchetto per scegliere quale comprare. Le espansioni speciali costano 2.000 monete.',
  colecaoEspecial: 'Speciale',
  iaVsIa: 'IA contro IA', iaVsIaDesc: 'Scegli un mazzo per ogni IA e guarda la partita.',
  deckIA1: 'Mazzo IA 1', deckIA2: 'Mazzo IA 2', assistirPartida: 'Guarda partita',
  pausar: 'Pausa', continuar: 'Continua', encerrarDisputa: 'Termina partita',
  vencedorIA: '{nome} vince!', semRecompensaEspectador: 'Partita di esibizione, nessuna ricompensa.',
});

// v0.6.1: auditoria da v0.6 — IA vs IA só oferece deck válido da
// Carreira e não trava na preparação (mulligan sem Ativo / Encerrar).
Object.assign(STRINGS['pt-BR'], { version: 'v0.6.1' });
Object.assign(STRINGS.en, { version: 'v0.6.1' });
Object.assign(STRINGS.es, { version: 'v0.6.1' });
Object.assign(STRINGS.fr, { version: 'v0.6.1' });
Object.assign(STRINGS.de, { version: 'v0.6.1' });
Object.assign(STRINGS.it, { version: 'v0.6.1' });

// ---- v0.7: coleções regulares do Padrão (era SV), sem pacote 30th-c,
// arte de pacote na língua do jogo, ícone de Energia no texto ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.7',
  mostrandoPrimeiras: 'Mostrando as primeiras {n} de {total} cartas — refine a busca ou os filtros.',
  homeFoundationNote: 'v0.7: todas as coleções regulares do formato Padrão no catálogo e na loja, arte do pacote na língua do jogo quando existe e ícone de Energia no texto das cartas. Editores e líderes vêm depois.',
  erroDeckAceSpec: 'O deck pode ter no máximo 1 carta ACE SPEC.',
  sairSemSalvarTitulo: 'Sair sem salvar?',
  sairSemSalvarTexto: 'Você fez alterações neste deck que ainda não foram salvas. Quer sair mesmo assim?',
  continuarEditando: 'Continuar editando', salvarESair: 'Salvar e sair',
  sairSemSalvar: 'Sair sem salvar',
});
Object.assign(STRINGS.en, {
  version: 'v0.7',
  mostrandoPrimeiras: 'Showing the first {n} of {total} cards — refine the search or filters.',
  homeFoundationNote: 'v0.7: every regular Standard-format set in the catalog and shop, pack art in the game language when available, and Energy icons in card text. Editors and leaders come later.',
  erroDeckAceSpec: 'The deck can have at most 1 ACE SPEC card.',
  sairSemSalvarTitulo: 'Leave without saving?',
  sairSemSalvarTexto: 'You made changes to this deck that have not been saved yet. Leave anyway?',
  continuarEditando: 'Keep editing', salvarESair: 'Save and leave',
  sairSemSalvar: 'Leave without saving',
});
Object.assign(STRINGS.es, {
  version: 'v0.7',
  mostrandoPrimeiras: 'Mostrando las primeras {n} de {total} cartas: afina la búsqueda o los filtros.',
  homeFoundationNote: 'v0.7: todas las colecciones regulares del formato Estándar en el catálogo y la tienda, arte del sobre en el idioma del juego cuando existe e icono de Energía en el texto.',
  erroDeckAceSpec: 'La baraja puede tener como máximo 1 carta ACE SPEC.',
  sairSemSalvarTitulo: '¿Salir sin guardar?',
  sairSemSalvarTexto: 'Hiciste cambios en esta baraja que aún no se guardaron. ¿Salir de todos modos?',
  continuarEditando: 'Seguir editando', salvarESair: 'Guardar y salir',
  sairSemSalvar: 'Salir sin guardar',
});
Object.assign(STRINGS.fr, {
  version: 'v0.7',
  mostrandoPrimeiras: 'Affichage des {n} premières cartes sur {total} — affinez la recherche ou les filtres.',
  homeFoundationNote: 'v0.7 : toutes les extensions régulières du format Standard au catalogue et dans la boutique, visuel du booster dans la langue du jeu quand il existe et icône Énergie dans le texte.',
  erroDeckAceSpec: 'Le deck peut contenir au maximum 1 carte ACE SPEC.',
  sairSemSalvarTitulo: 'Quitter sans enregistrer ?',
  sairSemSalvarTexto: 'Vous avez modifié ce deck sans enregistrer. Quitter quand même ?',
  continuarEditando: 'Continuer à modifier', salvarESair: 'Enregistrer et quitter',
  sairSemSalvar: 'Quitter sans enregistrer',
});
Object.assign(STRINGS.de, {
  version: 'v0.7',
  mostrandoPrimeiras: 'Zeige die ersten {n} von {total} Karten — Suche oder Filter verfeinern.',
  homeFoundationNote: 'v0.7: alle regulären Erweiterungen des Standardformats im Katalog und Shop, Boosterbild in der Spielsprache, wenn vorhanden, und Energie-Symbol im Kartentext.',
  erroDeckAceSpec: 'Das Deck darf höchstens 1 ACE-SPEC-Karte enthalten.',
  sairSemSalvarTitulo: 'Ohne Speichern verlassen?',
  sairSemSalvarTexto: 'Du hast Änderungen an diesem Deck, die noch nicht gespeichert sind. Trotzdem verlassen?',
  continuarEditando: 'Weiter bearbeiten', salvarESair: 'Speichern und verlassen',
  sairSemSalvar: 'Ohne Speichern verlassen',
});
Object.assign(STRINGS.it, {
  version: 'v0.7',
  mostrandoPrimeiras: 'Mostro le prime {n} carte su {total}: affina la ricerca o i filtri.',
  homeFoundationNote: 'v0.7: tutte le espansioni regolari del formato Standard nel catalogo e nel negozio, immagine del pacchetto nella lingua del gioco quando esiste e icona Energia nel testo.',
  erroDeckAceSpec: 'Il mazzo può avere al massimo 1 carta ACE SPEC.',
  sairSemSalvarTitulo: 'Uscire senza salvare?',
  sairSemSalvarTexto: 'Hai modifiche a questo mazzo non ancora salvate. Uscire comunque?',
  continuarEditando: 'Continua a modificare', salvarESair: 'Salva ed esci',
  sairSemSalvar: 'Esci senza salvare',
});

// ---- v0.8: animações de cartas em fila, arrastar sem duplicar,
// tela de pacotes com Abrir/Comprar por pacote ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.8',
  abrirPacoteX: 'Abrir pacote ({n})', comprarX: 'Comprar ({n})',
  homeFoundationNote: 'v0.8: animações de cartas em fila (comprar, embaralhar, descarte, voltar ao deck e Prêmio), arrastar sem duplicar a carta na mão e tela de pacotes com abrir/comprar em cada pacote. Editores e líderes vêm depois.',
});
Object.assign(STRINGS.en, {
  version: 'v0.8',
  abrirPacoteX: 'Open pack ({n})', comprarX: 'Buy ({n})',
  homeFoundationNote: 'v0.8: queued card animations (draw, shuffle, discard, return to deck and Prize), dragging without duplicating the card in hand, and a packs screen with open/buy on each pack.',
});
Object.assign(STRINGS.es, {
  version: 'v0.8',
  abrirPacoteX: 'Abrir sobre ({n})', comprarX: 'Comprar ({n})',
  homeFoundationNote: 'v0.8: animaciones de cartas en fila, arrastrar sin duplicar la carta en la mano y pantalla de sobres con abrir/comprar en cada sobre.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.8',
  abrirPacoteX: 'Ouvrir le booster ({n})', comprarX: 'Acheter ({n})',
  homeFoundationNote: 'v0.8 : animations de cartes en file, glisser sans dupliquer la carte en main et écran des boosters avec ouvrir/acheter sur chaque booster.',
});
Object.assign(STRINGS.de, {
  version: 'v0.8',
  abrirPacoteX: 'Booster öffnen ({n})', comprarX: 'Kaufen ({n})',
  homeFoundationNote: 'v0.8: Kartenanimationen in Warteschlange, Ziehen ohne die Karte auf der Hand zu duplizieren und Booster-Bildschirm mit Öffnen/Kaufen je Booster.',
});
Object.assign(STRINGS.it, {
  version: 'v0.8',
  abrirPacoteX: 'Apri bustina ({n})', comprarX: 'Compra ({n})',
  homeFoundationNote: 'v0.8: animazioni delle carte in coda, trascinamento senza duplicare la carta in mano e schermata bustine con apri/compra su ogni bustina.',
});

// ---- v0.8.1: botão só "Abrir (x)" e fotos de pacote padronizadas ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.8.1', abrirPacoteX: 'Abrir ({n})',
  homeFoundationNote: 'v0.8.1: fotos dos pacotes padronizadas (sem fundo branco, mesmo tamanho na grade) e botão Abrir (x). Editores e líderes vêm depois.',
});
Object.assign(STRINGS.en, {
  version: 'v0.8.1', abrirPacoteX: 'Open ({n})',
  homeFoundationNote: 'v0.8.1: pack photos standardized (no white background, same size in the grid) and Open (x) button.',
});
Object.assign(STRINGS.es, {
  version: 'v0.8.1', abrirPacoteX: 'Abrir ({n})',
  homeFoundationNote: 'v0.8.1: fotos de sobres estandarizadas (sin fondo blanco, mismo tamaño) y botón Abrir (x).',
});
Object.assign(STRINGS.fr, {
  version: 'v0.8.1', abrirPacoteX: 'Ouvrir ({n})',
  homeFoundationNote: 'v0.8.1 : photos de boosters standardisées (sans fond blanc, même taille) et bouton Ouvrir (x).',
});
Object.assign(STRINGS.de, {
  version: 'v0.8.1', abrirPacoteX: 'Öffnen ({n})',
  homeFoundationNote: 'v0.8.1: Boosterfotos standardisiert (ohne weißen Hintergrund, gleiche Größe) und Öffnen (x).',
});
Object.assign(STRINGS.it, {
  version: 'v0.8.1', abrirPacoteX: 'Apri ({n})',
  homeFoundationNote: 'v0.8.1: foto bustine standardizzate (senza sfondo bianco, stessa dimensione) e pulsante Apri (x).',
});

// ---- v0.8.2: animações pela metade e juntas, mão suave, pacotes ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2: animações de cartas pela metade do tempo e juntas quando várias se movem, mão se reorganizando suave e tela de pacotes sem tag Especial, com botões alinhados embaixo.',
});
Object.assign(STRINGS.en, {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2: card animations at half speed and together when several move, smooth hand reflow, and packs screen without the Special tag, buttons aligned at the bottom.',
});
Object.assign(STRINGS.es, {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2: animaciones de cartas a mitad de tiempo y juntas cuando varias se mueven, mano suave y pantalla de sobres sin etiqueta Especial, botones alineados abajo.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2 : animations de cartes deux fois plus rapides et ensemble quand plusieurs bougent, main fluide et écran des boosters sans étiquette Spéciale, boutons alignés en bas.',
});
Object.assign(STRINGS.de, {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2: Kartenanimationen halb so lang und gemeinsam, wenn sich mehrere bewegen, sanfte Hand und Booster-Bildschirm ohne Spezial-Tag, Buttons unten ausgerichtet.',
});
Object.assign(STRINGS.it, {
  version: 'v0.8.2',
  homeFoundationNote: 'v0.8.2: animazioni delle carte a metà tempo e insieme quando se ne muovono diverse, mano fluida e schermata bustine senza tag Speciale, pulsanti allineati in basso.',
});

// ---- v0.8.3: IA vs IA sem sobrepor, derrota do lugar certo, mão 1-59 ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3: mão de cima do IA vs IA em faixa própria sem cobrir o Banco, carta derrotada saindo do lugar onde estava (Ativo ou Banco), mão cabendo de 1 a 59 cartas e tela de pacotes sem hover, com Abrir/Comprar iguais e sem negrito.',
});
Object.assign(STRINGS.en, {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3: AI vs AI top hand in its own strip without covering the Bench, Knocked Out cards leaving from where they were (Active or Bench), hands fitting 1 to 59 cards, and packs screen without hover, Open/Buy matching and not bold.',
});
Object.assign(STRINGS.es, {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3: mano superior de IA vs IA en su propia franja sin cubrir la Banca, cartas Fuera de Combate saliendo desde donde estaban (Activo o Banca), manos de 1 a 59 cartas y pantalla de sobres sin hover, Abrir/Comprar iguales y sin negrita.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3 : main du haut en IA vs IA dans sa propre bande sans couvrir le Banc, cartes K.O. partant de là où elles étaient (Actif ou Banc), mains de 1 à 59 cartes et écran des boosters sans survol, Ouvrir/Acheter identiques et sans gras.',
});
Object.assign(STRINGS.de, {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3: obere Hand im KI vs. KI in eigener Leiste ohne die Bank zu verdecken, kampfunfähige Karten fliegen von dort los, wo sie waren (Aktiv oder Bank), Hände mit 1 bis 59 Karten und Booster-Bildschirm ohne Hover, Öffnen/Kaufen gleich und nicht fett.',
});
Object.assign(STRINGS.it, {
  version: 'v0.8.3',
  homeFoundationNote: 'v0.8.3: mano superiore in IA vs IA nella sua striscia senza coprire la Panchina, carte KO che partono da dove erano (Attivo o Panchina), mani da 1 a 59 carte e schermata bustine senza hover, Apri/Compra uguali e senza grassetto.',
});

// ---- v0.9: suporte total até sv05, botões sem negrito, mão animada ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.9',
  homeFoundationNote: 'v0.9: suporte de efeitos completo em todas as coleções do catálogo até Forças Temporais (sv05), restando só cartas que dependem de marcador Tera/Ancient/Future que os dados não trazem; botões Abrir/Comprar sem negrito e carta entrando na mão já no lugar final.',
});
Object.assign(STRINGS.en, {
  version: 'v0.9',
  homeFoundationNote: 'v0.9: complete effect support in every catalog set down to Temporal Forces (sv05), except cards that depend on a Tera/Ancient/Future marker the data does not carry; Open/Buy buttons not bold and cards entering the hand already in their final slot.',
});
Object.assign(STRINGS.es, {
  version: 'v0.9',
  homeFoundationNote: 'v0.9: soporte completo de efectos en todas las colecciones del catálogo hasta Fuerzas Temporales (sv05), salvo cartas que dependen de un marcador Tera/Ancient/Future que los datos no traen; botones Abrir/Comprar sin negrita y carta entrando en la mano ya en su lugar final.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.9',
  homeFoundationNote: 'v0.9 : support complet des effets dans toutes les extensions du catalogue jusqu’à Forces Temporelles (sv05), sauf les cartes qui dépendent d’un marqueur Tera/Ancient/Future absent des données ; boutons Ouvrir/Acheter sans gras et carte entrant en main déjà à sa place finale.',
});
Object.assign(STRINGS.de, {
  version: 'v0.9',
  homeFoundationNote: 'v0.9: vollständige Effektunterstützung in allen Katalog-Erweiterungen bis Gewalten der Zeit (sv05), außer Karten, die von einem Tera/Ancient/Future-Marker abhängen, den die Daten nicht enthalten; Öffnen/Kaufen nicht fett und Karte kommt schon am endgültigen Platz in die Hand.',
});
Object.assign(STRINGS.it, {
  version: 'v0.9',
  homeFoundationNote: 'v0.9: supporto completo degli effetti in tutte le espansioni del catalogo fino a Forze Temporali (sv05), tranne le carte che dipendono da un marcatore Tera/Ancient/Future assente nei dati; pulsanti Apri/Compra senza grassetto e carta che entra in mano già al suo posto finale.',
});

// ---- v0.9.1: marcadores Tera/Ancient/Future, suporte total de verdade ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1: suporte total de efeitos em todas as coleções do catálogo, sem nenhuma carta com selo "sem suporte" — os marcadores Tera/Ancient/Future vieram da pokemontcg.io e ficam empacotados no jogo (offline).',
  escolhaDescartarBanco: 'Seu Banco passou do limite: escolha um Pokémon do Banco para descartar:',
  logDescartouBanco: '{jogador} descartou {carta} do Banco (limite do Banco).',
});
Object.assign(STRINGS.en, {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1: complete effect support in every catalog set, with no card left flagged "unsupported" — the Tera/Ancient/Future markers came from pokemontcg.io and are bundled with the game (offline).',
  escolhaDescartarBanco: 'Your Bench is over the limit: choose a Benched Pokémon to discard:',
  logDescartouBanco: '{jogador} discarded {carta} from the Bench (Bench limit).',
});
Object.assign(STRINGS.es, {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1: soporte completo de efectos en todas las colecciones del catálogo, sin ninguna carta marcada "sin soporte": los marcadores Tera/Ancient/Future vinieron de pokemontcg.io y quedan empaquetados en el juego (sin conexión).',
  escolhaDescartarBanco: 'Tu Banca superó el límite: elige un Pokémon de la Banca para descartar:',
  logDescartouBanco: '{jogador} descartó {carta} de la Banca (límite de la Banca).',
});
Object.assign(STRINGS.fr, {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1 : support complet des effets dans toutes les extensions du catalogue, sans aucune carte marquée « non supportée » — les marqueurs Tera/Ancient/Future viennent de pokemontcg.io et sont inclus dans le jeu (hors ligne).',
  escolhaDescartarBanco: 'Votre Banc dépasse la limite : choisissez un Pokémon du Banc à défausser :',
  logDescartouBanco: '{jogador} a défaussé {carta} du Banc (limite du Banc).',
});
Object.assign(STRINGS.de, {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1: vollständige Effektunterstützung in allen Katalog-Erweiterungen, keine Karte mehr als „nicht unterstützt“ markiert — die Tera/Ancient/Future-Marker stammen von pokemontcg.io und sind im Spiel enthalten (offline).',
  escolhaDescartarBanco: 'Deine Bank ist über dem Limit: Wähle ein Pokémon auf der Bank zum Ablegen:',
  logDescartouBanco: '{jogador} hat {carta} von der Bank abgelegt (Bank-Limit).',
});
Object.assign(STRINGS.it, {
  version: 'v0.9.1',
  homeFoundationNote: 'v0.9.1: supporto completo degli effetti in tutte le espansioni del catalogo, nessuna carta più segnata "non supportata" — i marcatori Tera/Ancient/Future vengono da pokemontcg.io e sono inclusi nel gioco (offline).',
  escolhaDescartarBanco: 'La tua Panchina supera il limite: scegli un Pokémon in Panchina da scartare:',
  logDescartouBanco: '{jogador} ha scartato {carta} dalla Panchina (limite Panchina).',
});

// ---- v0.10: Rival jogável, troca, decks iniciais sem marca H ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.10',
  homeFoundationNote: 'v0.10: Rival jogável com carreira paralela espelhada, tela de progresso e troca por excedentes; decks iniciais refeitos sem cartas de marca H.',
  batalhaRival: 'Batalhar contra o Rival', verRival: 'Rival',
  rivalProgresso: 'Progresso do Rival', rivalPacotesAbertos: 'Pacotes abertos',
  rivalCartasNovas: 'Cartas novas recentes',
  rivalDeckAtual: 'Deck atual do Rival', rivalExcedentes: 'Excedentes para troca',
  rivalSemExcedentes: 'Nenhum excedente para troca ainda. Abra pacotes: o Rival abre um da mesma coleção.',
  rivalTrocaDica: 'Escolha um excedente do Rival e ofereça uma carta sua da mesma raridade. Cartas em decks e favoritos ficam protegidas.',
  rivalOferecer: 'Suas cartas da mesma raridade', rivalTrocar: 'Trocar',
  rivalTrocaFeita: 'Troca feita!', rivalSemCartasTroca: 'Você não tem carta trocável dessa raridade.',
  rivalVitorias: 'Vitórias contra o Rival', rivalDerrotas: 'Derrotas para o Rival',
  rivalRecompensa: 'Vitória: 600 moedas + 2 pacotes • Derrota: 250 moedas',
});
Object.assign(STRINGS.en, {
  version: 'v0.10',
  homeFoundationNote: 'v0.10: playable Rival with a mirrored parallel career, progress screen and trading for surplus copies; starter decks rebuilt without H-mark cards.',
  batalhaRival: 'Battle the Rival', verRival: 'Rival',
  rivalProgresso: 'Rival progress', rivalPacotesAbertos: 'Packs opened',
  rivalCartasNovas: 'Recent new cards',
  rivalDeckAtual: "Rival's current deck", rivalExcedentes: 'Surplus copies for trade',
  rivalSemExcedentes: 'No surplus copies to trade yet. Open packs: the Rival opens one from the same set.',
  rivalTrocaDica: 'Pick a Rival surplus copy and offer one of your cards of the same rarity. Cards in decks and favorites are protected.',
  rivalOferecer: 'Your cards of the same rarity', rivalTrocar: 'Trade',
  rivalTrocaFeita: 'Trade done!', rivalSemCartasTroca: 'You have no tradable card of that rarity.',
  rivalVitorias: 'Wins against the Rival', rivalDerrotas: 'Losses to the Rival',
  rivalRecompensa: 'Win: 600 coins + 2 packs • Loss: 250 coins',
});
Object.assign(STRINGS.es, {
  version: 'v0.10',
  homeFoundationNote: 'v0.10: Rival jugable con carrera paralela espejada, pantalla de progreso e intercambio por excedentes; mazos iniciales rehechos sin cartas de marca H.',
  batalhaRival: 'Batallar contra el Rival', verRival: 'Rival',
  rivalProgresso: 'Progreso del Rival', rivalPacotesAbertos: 'Sobres abiertos',
  rivalCartasNovas: 'Cartas nuevas recientes',
  rivalDeckAtual: 'Baraja actual del Rival', rivalExcedentes: 'Excedentes para intercambiar',
  rivalSemExcedentes: 'Aún no hay excedentes para intercambiar. Abre sobres: el Rival abre uno de la misma colección.',
  rivalTrocaDica: 'Elige un excedente del Rival y ofrece una carta tuya de la misma rareza. Las cartas en barajas y favoritas están protegidas.',
  rivalOferecer: 'Tus cartas de la misma rareza', rivalTrocar: 'Intercambiar',
  rivalTrocaFeita: '¡Intercambio hecho!', rivalSemCartasTroca: 'No tienes carta intercambiable de esa rareza.',
  rivalVitorias: 'Victorias contra el Rival', rivalDerrotas: 'Derrotas ante el Rival',
  rivalRecompensa: 'Victoria: 600 monedas + 2 sobres • Derrota: 250 monedas',
});
Object.assign(STRINGS.fr, {
  version: 'v0.10',
  homeFoundationNote: 'v0.10 : Rival jouable avec carrière parallèle en miroir, écran de progression et échange contre les exemplaires en trop ; decks de départ refaits sans cartes de marque H.',
  batalhaRival: 'Combattre le Rival', verRival: 'Rival',
  rivalProgresso: 'Progression du Rival', rivalPacotesAbertos: 'Boosters ouverts',
  rivalCartasNovas: 'Nouvelles cartes récentes',
  rivalDeckAtual: 'Deck actuel du Rival', rivalExcedentes: 'Exemplaires en trop à échanger',
  rivalSemExcedentes: 'Aucun exemplaire en trop à échanger pour le moment. Ouvrez des boosters : le Rival en ouvre un de la même extension.',
  rivalTrocaDica: 'Choisissez un exemplaire en trop du Rival et offrez une de vos cartes de même rareté. Les cartes des decks et les favorites sont protégées.',
  rivalOferecer: 'Vos cartes de même rareté', rivalTrocar: 'Échanger',
  rivalTrocaFeita: 'Échange fait !', rivalSemCartasTroca: 'Vous n’avez aucune carte échangeable de cette rareté.',
  rivalVitorias: 'Victoires contre le Rival', rivalDerrotas: 'Défaites contre le Rival',
  rivalRecompensa: 'Victoire : 600 pièces + 2 boosters • Défaite : 250 pièces',
});
Object.assign(STRINGS.de, {
  version: 'v0.10',
  homeFoundationNote: 'v0.10: spielbarer Rivale mit gespiegelter Parallelkarriere, Fortschrittsbildschirm und Tausch gegen überschüssige Karten; Starterdecks ohne H-Marken-Karten neu gebaut.',
  batalhaRival: 'Gegen den Rivalen kämpfen', verRival: 'Rivale',
  rivalProgresso: 'Fortschritt des Rivalen', rivalPacotesAbertos: 'Geöffnete Booster',
  rivalCartasNovas: 'Neue Karten zuletzt',
  rivalDeckAtual: 'Aktuelles Deck des Rivalen', rivalExcedentes: 'Überschüssige Karten zum Tauschen',
  rivalSemExcedentes: 'Noch keine überschüssigen Karten zum Tauschen. Öffne Booster: Der Rivale öffnet eines aus derselben Erweiterung.',
  rivalTrocaDica: 'Wähle eine überschüssige Karte des Rivalen und biete eine deiner Karten derselben Seltenheit an. Karten in Decks und Favoriten sind geschützt.',
  rivalOferecer: 'Deine Karten derselben Seltenheit', rivalTrocar: 'Tauschen',
  rivalTrocaFeita: 'Tausch erledigt!', rivalSemCartasTroca: 'Du hast keine tauschbare Karte dieser Seltenheit.',
  rivalVitorias: 'Siege gegen den Rivalen', rivalDerrotas: 'Niederlagen gegen den Rivalen',
  rivalRecompensa: 'Sieg: 600 Münzen + 2 Booster • Niederlage: 250 Münzen',
});
Object.assign(STRINGS.it, {
  version: 'v0.10',
  homeFoundationNote: 'v0.10: Rivale giocabile con carriera parallela specchiata, schermata di progresso e scambio con le copie in eccesso; mazzi iniziali rifatti senza carte con marchio H.',
  batalhaRival: 'Sfida il Rivale', verRival: 'Rivale',
  rivalProgresso: 'Progresso del Rivale', rivalPacotesAbertos: 'Pacchetti aperti',
  rivalCartasNovas: 'Nuove carte recenti',
  rivalDeckAtual: 'Mazzo attuale del Rivale', rivalExcedentes: 'Copie in eccesso da scambiare',
  rivalSemExcedentes: 'Nessuna copia in eccesso da scambiare per ora. Apri pacchetti: il Rivale ne apre uno della stessa espansione.',
  rivalTrocaDica: 'Scegli una copia in eccesso del Rivale e offri una tua carta della stessa rarità. Le carte nei mazzi e le preferite sono protette.',
  rivalOferecer: 'Le tue carte della stessa rarità', rivalTrocar: 'Scambia',
  rivalTrocaFeita: 'Scambio fatto!', rivalSemCartasTroca: 'Non hai carte scambiabili di quella rarità.',
  rivalVitorias: 'Vittorie contro il Rivale', rivalDerrotas: 'Sconfitte contro il Rivale',
  rivalRecompensa: 'Vittoria: 600 monete + 2 pacchetti • Sconfitta: 250 monete',
});

// ---- v0.11: batalha contra IA por dificuldade/tipo, Nivelado,
// revanche/histórico, copiar deck, construtor com não possuídas ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11: batalha contra IA com dificuldade e tipo do oponente nível Nivelado no seu nível, revanche e histórico com copiar deck, e construtor aceitando cartas que você ainda não tem.',
  batalhaContraIA: 'Batalha contra a IA', escolherDificuldade: 'Dificuldade',
  dificuldade_facil: 'Fácil', dificuldade_medio: 'Médio', dificuldade_dificil: 'Difícil',
  dificuldade_experiente: 'Experiente', dificuldade_lendario: 'Lendário',
  dificuldade_nivelado: 'Nivelado',
  tipoOponente: 'Tipo do oponente', tipoAleatorio: 'Aleatório',
  recompensaDificuldade: 'Vitória: {moedas} moedas + {pacotes} pacote(s) • Derrota: {derrota} moedas',
  recompensaNivelado: 'Recompensa pela faixa do seu deck: {faixa}',
  chanceEspecial: 'Chance de pacote de coleção especial: {n}%',
  dificuldadeRecomendada: 'Recomendado',
  faixaDoSeuDeck: 'Seu deck foi avaliado como: {faixa}',
  faixaDoDeckRival: 'Deck do Rival avaliado como: {faixa}',
  comecarBatalhaIA: 'Começar batalha',
  historicoBatalhas: 'Histórico de batalhas', semHistorico: 'Nenhuma batalha ainda.',
  revanche: 'Revanche', enfrentarNovamente: 'Enfrentar de novo',
  verDeckOponente: 'Ver deck do oponente', copiarDeck: 'Copiar deck',
  deckCopiado: 'Deck copiado para os seus decks.',
  deckDuplicado: 'Deck duplicado.', arquivoExportado: 'Arquivo exportado.',
  deckOponenteTitulo: 'Deck do oponente',
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'Bônus de primeira vitória: +{n} moedas',
  deckNaoJogavel: 'Não jogável na Carreira: faltam cartas',
  faltamCartasDeck: 'Faltam {n} carta(s) para usar na Carreira',
  cartaDesejada: 'Desejada', desejadaParaDeck: 'Você precisa desta carta para um deck',
  testarSemRecompensa: 'Teste sem recompensa',
  rivalRecompensa: 'Recompensa pela faixa avaliada do deck dele',
  temaColecao: 'Tema: {colecao}',
  tipo_Grass: 'Grama', tipo_Fire: 'Fogo', tipo_Water: 'Água',
  tipo_Lightning: 'Elétrico', tipo_Psychic: 'Psíquico', tipo_Fighting: 'Lutador',
  tipo_Darkness: 'Sombrio', tipo_Metal: 'Metal', tipo_Dragon: 'Dragão',
  tipo_Colorless: 'Incolor',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11: AI battles with difficulty and opponent type Leveled mode at your level, rematches and history with deck copying, and a deck builder that accepts cards you do not own yet.',
  batalhaContraIA: 'Battle the AI', escolherDificuldade: 'Difficulty',
  dificuldade_facil: 'Easy', dificuldade_medio: 'Medium', dificuldade_dificil: 'Hard',
  dificuldade_experiente: 'Experienced', dificuldade_lendario: 'Legendary',
  dificuldade_nivelado: 'Leveled',
  tipoOponente: 'Opponent type', tipoAleatorio: 'Random',
  recompensaDificuldade: 'Win: {moedas} coins + {pacotes} pack(s) • Loss: {derrota} coins',
  recompensaNivelado: 'Reward by your deck tier: {faixa}',
  chanceEspecial: 'Chance of a special-set pack: {n}%',
  dificuldadeRecomendada: 'Recommended',
  faixaDoSeuDeck: 'Your deck was rated as: {faixa}',
  faixaDoDeckRival: "Rival's deck rated as: {faixa}",
  comecarBatalhaIA: 'Start battle',
  historicoBatalhas: 'Battle history', semHistorico: 'No battles yet.',
  revanche: 'Rematch', enfrentarNovamente: 'Battle again',
  verDeckOponente: "See opponent's deck", copiarDeck: 'Copy deck',
  deckCopiado: 'Deck copied to your decks.',
  deckDuplicado: 'Deck duplicated.', arquivoExportado: 'File exported.',
  deckOponenteTitulo: "Opponent's deck",
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'First-win bonus: +{n} coins',
  deckNaoJogavel: 'Not playable in Career: missing cards',
  faltamCartasDeck: 'Missing {n} card(s) to use in Career',
  cartaDesejada: 'Wanted', desejadaParaDeck: 'You need this card for a deck',
  testarSemRecompensa: 'Test with no reward',
  rivalRecompensa: "Reward by his deck's rated tier",
  temaColecao: 'Theme: {colecao}',
  tipo_Grass: 'Grass', tipo_Fire: 'Fire', tipo_Water: 'Water',
  tipo_Lightning: 'Lightning', tipo_Psychic: 'Psychic', tipo_Fighting: 'Fighting',
  tipo_Darkness: 'Darkness', tipo_Metal: 'Metal', tipo_Dragon: 'Dragon',
  tipo_Colorless: 'Colorless',
});
Object.assign(STRINGS.es, {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11: batallas contra la IA con dificultad y tipo del oponente nivel Nivelado a tu nivel, revancha e historial con copiar baraja, y constructor que acepta cartas que aún no tienes.',
  batalhaContraIA: 'Batalla contra la IA', escolherDificuldade: 'Dificultad',
  dificuldade_facil: 'Fácil', dificuldade_medio: 'Medio', dificuldade_dificil: 'Difícil',
  dificuldade_experiente: 'Experto', dificuldade_lendario: 'Legendario',
  dificuldade_nivelado: 'Nivelado',
  tipoOponente: 'Tipo del oponente', tipoAleatorio: 'Aleatorio',
  recompensaDificuldade: 'Victoria: {moedas} monedas + {pacotes} sobre(s) • Derrota: {derrota} monedas',
  recompensaNivelado: 'Recompensa por el nivel de tu baraja: {faixa}',
  chanceEspecial: 'Probabilidad de sobre de colección especial: {n}%',
  dificuldadeRecomendada: 'Recomendado',
  faixaDoSeuDeck: 'Tu baraja fue evaluada como: {faixa}',
  faixaDoDeckRival: 'Baraja del Rival evaluada como: {faixa}',
  comecarBatalhaIA: 'Empezar batalla',
  historicoBatalhas: 'Historial de batallas', semHistorico: 'Aún no hay batallas.',
  revanche: 'Revancha', enfrentarNovamente: 'Batallar de nuevo',
  verDeckOponente: 'Ver baraja del oponente', copiarDeck: 'Copiar baraja',
  deckCopiado: 'Baraja copiada a tus barajas.',
  deckDuplicado: 'Baraja duplicada.', arquivoExportado: 'Archivo exportado.',
  deckOponenteTitulo: 'Baraja del oponente',
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'Bono de primera victoria: +{n} monedas',
  deckNaoJogavel: 'No jugable en Carrera: faltan cartas',
  faltamCartasDeck: 'Faltan {n} carta(s) para usar en Carrera',
  cartaDesejada: 'Deseada', desejadaParaDeck: 'Necesitas esta carta para una baraja',
  testarSemRecompensa: 'Prueba sin recompensa',
  rivalRecompensa: 'Recompensa por el nivel evaluado de su baraja',
  temaColecao: 'Tema: {colecao}',
  tipo_Grass: 'Planta', tipo_Fire: 'Fuego', tipo_Water: 'Agua',
  tipo_Lightning: 'Eléctrico', tipo_Psychic: 'Psíquico', tipo_Fighting: 'Lucha',
  tipo_Darkness: 'Siniestro', tipo_Metal: 'Metal', tipo_Dragon: 'Dragón',
  tipo_Colorless: 'Incoloro',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11 : combats contre l’IA avec difficulté et type de l’adversaire niveau Équilibré à votre niveau, revanche et historique avec copie de deck, et constructeur acceptant les cartes que vous n’avez pas encore.',
  batalhaContraIA: 'Combat contre l’IA', escolherDificuldade: 'Difficulté',
  dificuldade_facil: 'Facile', dificuldade_medio: 'Moyen', dificuldade_dificil: 'Difficile',
  dificuldade_experiente: 'Expérimenté', dificuldade_lendario: 'Légendaire',
  dificuldade_nivelado: 'Équilibré',
  tipoOponente: 'Type de l’adversaire', tipoAleatorio: 'Aléatoire',
  recompensaDificuldade: 'Victoire : {moedas} pièces + {pacotes} booster(s) • Défaite : {derrota} pièces',
  recompensaNivelado: 'Récompense selon le niveau de votre deck : {faixa}',
  chanceEspecial: 'Chance de booster d’extension spéciale : {n}%',
  dificuldadeRecomendada: 'Recommandé',
  faixaDoSeuDeck: 'Votre deck a été évalué : {faixa}',
  faixaDoDeckRival: 'Deck du Rival évalué : {faixa}',
  comecarBatalhaIA: 'Commencer le combat',
  historicoBatalhas: 'Historique des combats', semHistorico: 'Aucun combat pour le moment.',
  revanche: 'Revanche', enfrentarNovamente: 'Recombattre',
  verDeckOponente: 'Voir le deck adverse', copiarDeck: 'Copier le deck',
  deckCopiado: 'Deck copié dans vos decks.',
  deckDuplicado: 'Deck dupliqué.', arquivoExportado: 'Fichier exporté.',
  deckOponenteTitulo: 'Deck de l’adversaire',
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'Bonus de première victoire : +{n} pièces',
  deckNaoJogavel: 'Non jouable en Carrière : cartes manquantes',
  faltamCartasDeck: 'Il manque {n} carte(s) pour la Carrière',
  cartaDesejada: 'Recherchée', desejadaParaDeck: 'Il vous faut cette carte pour un deck',
  testarSemRecompensa: 'Test sans récompense',
  rivalRecompensa: 'Récompense selon le niveau évalué de son deck',
  temaColecao: 'Thème : {colecao}',
  tipo_Grass: 'Plante', tipo_Fire: 'Feu', tipo_Water: 'Eau',
  tipo_Lightning: 'Électrique', tipo_Psychic: 'Psy', tipo_Fighting: 'Combat',
  tipo_Darkness: 'Obscurité', tipo_Metal: 'Métal', tipo_Dragon: 'Dragon',
  tipo_Colorless: 'Incolore',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11: Kämpfe gegen die KI mit Schwierigkeit und Gegnertyp Ausgeglichen auf deinem Niveau, Revanche und Verlauf mit Deck kopieren, und Deckbuilder mit Karten, die du noch nicht hast.',
  batalhaContraIA: 'Kampf gegen die KI', escolherDificuldade: 'Schwierigkeit',
  dificuldade_facil: 'Leicht', dificuldade_medio: 'Mittel', dificuldade_dificil: 'Schwer',
  dificuldade_experiente: 'Erfahren', dificuldade_lendario: 'Legendär',
  dificuldade_nivelado: 'Ausgeglichen',
  tipoOponente: 'Gegnertyp', tipoAleatorio: 'Zufällig',
  recompensaDificuldade: 'Sieg: {moedas} Münzen + {pacotes} Booster • Niederlage: {derrota} Münzen',
  recompensaNivelado: 'Belohnung nach deiner Deckstufe: {faixa}',
  chanceEspecial: 'Chance auf Spezial-Booster: {n}%',
  dificuldadeRecomendada: 'Empfohlen',
  faixaDoSeuDeck: 'Dein Deck wurde eingestuft als: {faixa}',
  faixaDoDeckRival: 'Deck des Rivalen eingestuft als: {faixa}',
  comecarBatalhaIA: 'Kampf starten',
  historicoBatalhas: 'Kampfverlauf', semHistorico: 'Noch keine Kämpfe.',
  revanche: 'Revanche', enfrentarNovamente: 'Nochmal kämpfen',
  verDeckOponente: 'Gegnerdeck ansehen', copiarDeck: 'Deck kopieren',
  deckCopiado: 'Deck zu deinen Decks kopiert.',
  deckDuplicado: 'Deck dupliziert.', arquivoExportado: 'Datei exportiert.',
  deckOponenteTitulo: 'Deck des Gegners',
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'Bonus für ersten Sieg: +{n} Münzen',
  deckNaoJogavel: 'In Karriere nicht spielbar: Karten fehlen',
  faltamCartasDeck: '{n} Karte(n) fehlen für die Karriere',
  cartaDesejada: 'Gesucht', desejadaParaDeck: 'Du brauchst diese Karte für ein Deck',
  testarSemRecompensa: 'Test ohne Belohnung',
  rivalRecompensa: 'Belohnung nach der eingestuften Stufe seines Decks',
  temaColecao: 'Thema: {colecao}',
  tipo_Grass: 'Pflanze', tipo_Fire: 'Feuer', tipo_Water: 'Wasser',
  tipo_Lightning: 'Elektro', tipo_Psychic: 'Psycho', tipo_Fighting: 'Kampf',
  tipo_Darkness: 'Finsternis', tipo_Metal: 'Metall', tipo_Dragon: 'Drache',
  tipo_Colorless: 'Farblos',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.2',
  homeFoundationNote: 'v0.11: battaglie contro l’IA con difficoltà e tipo dell’avversario livello Livellato al tuo livello, rivincita e cronologia con copia mazzo, e costruttore con carte che non hai ancora.',
  batalhaContraIA: 'Battaglia contro l’IA', escolherDificuldade: 'Difficoltà',
  dificuldade_facil: 'Facile', dificuldade_medio: 'Medio', dificuldade_dificil: 'Difficile',
  dificuldade_experiente: 'Esperto', dificuldade_lendario: 'Leggendario',
  dificuldade_nivelado: 'Livellato',
  tipoOponente: 'Tipo dell’avversario', tipoAleatorio: 'Casuale',
  recompensaDificuldade: 'Vittoria: {moedas} monete + {pacotes} pacchetto/i • Sconfitta: {derrota} monete',
  recompensaNivelado: 'Ricompensa in base al livello del tuo mazzo: {faixa}',
  chanceEspecial: 'Probabilità di pacchetto speciale: {n}%',
  dificuldadeRecomendada: 'Consigliato',
  faixaDoSeuDeck: 'Il tuo mazzo è stato valutato: {faixa}',
  faixaDoDeckRival: 'Mazzo del Rivale valutato: {faixa}',
  comecarBatalhaIA: 'Inizia battaglia',
  historicoBatalhas: 'Cronologia battaglie', semHistorico: 'Nessuna battaglia ancora.',
  revanche: 'Rivincita', enfrentarNovamente: 'Sfida di nuovo',
  verDeckOponente: 'Vedi mazzo avversario', copiarDeck: 'Copia mazzo',
  deckCopiado: 'Mazzo copiato nei tuoi mazzi.',
  deckDuplicado: 'Mazzo duplicato.', arquivoExportado: 'File esportato.',
  deckOponenteTitulo: 'Mazzo dell’avversario',
  historicoResultado: '{resultado} • {dificuldade} • {tipo}',
  bonusPrimeiraVitoria: 'Bonus prima vittoria: +{n} monete',
  deckNaoJogavel: 'Non giocabile in Carriera: carte mancanti',
  faltamCartasDeck: 'Mancano {n} carta/e per la Carriera',
  cartaDesejada: 'Desiderata', desejadaParaDeck: 'Ti serve questa carta per un mazzo',
  testarSemRecompensa: 'Test senza ricompensa',
  rivalRecompensa: 'Ricompensa in base al livello valutato del suo mazzo',
  temaColecao: 'Tema: {colecao}',
  tipo_Grass: 'Erba', tipo_Fire: 'Fuoco', tipo_Water: 'Acqua',
  tipo_Lightning: 'Elettro', tipo_Psychic: 'Psico', tipo_Fighting: 'Lotta',
  tipo_Darkness: 'Oscurità', tipo_Metal: 'Metallo', tipo_Dragon: 'Drago',
  tipo_Colorless: 'Incolore',
});

// ---- v0.11.2: Modo Livre dentro da Carreira e textos de escolha
// por ação (descartar/pegar/comprar/trocar) ----
Object.assign(STRINGS['pt-BR'], {
  deckSeu: 'Seu deck', deckDaIA: 'Deck da IA', comecarLivre: 'Começar batalha',
  livreSemRecompensa: 'Modo Livre: sem recompensa',
  escolhaDescartar: 'Escolha as cartas para descartar (máx. {max}):',
  escolhaComprar: 'Escolha as cartas para comprar (máx. {max}):',
  escolhaTrocar: 'Escolha as cartas para trocar (máx. {max}):',
  escolhaGenerica: 'Escolha as cartas (máx. {max}):',
});
Object.assign(STRINGS.en, {
  deckSeu: 'Your deck', deckDaIA: 'AI deck', comecarLivre: 'Start battle',
  livreSemRecompensa: 'Free Mode: no rewards',
  escolhaDescartar: 'Choose cards to discard (max {max}):',
  escolhaComprar: 'Choose cards to draw (max {max}):',
  escolhaTrocar: 'Choose cards to switch (max {max}):',
  escolhaGenerica: 'Choose cards (max {max}):',
});
Object.assign(STRINGS.es, {
  deckSeu: 'Tu baraja', deckDaIA: 'Baraja de la IA', comecarLivre: 'Empezar batalla',
  livreSemRecompensa: 'Modo Libre: sin recompensa',
  escolhaDescartar: 'Elige las cartas para descartar (máx. {max}):',
  escolhaComprar: 'Elige las cartas para robar (máx. {max}):',
  escolhaTrocar: 'Elige las cartas para cambiar (máx. {max}):',
  escolhaGenerica: 'Elige las cartas (máx. {max}):',
});
Object.assign(STRINGS.fr, {
  deckSeu: 'Votre deck', deckDaIA: 'Deck de l’IA', comecarLivre: 'Commencer le combat',
  livreSemRecompensa: 'Mode Libre : sans récompense',
  escolhaDescartar: 'Choisissez les cartes à défausser (max {max}) :',
  escolhaComprar: 'Choisissez les cartes à piocher (max {max}) :',
  escolhaTrocar: 'Choisissez les cartes à échanger (max {max}) :',
  escolhaGenerica: 'Choisissez les cartes (max {max}) :',
});
Object.assign(STRINGS.de, {
  deckSeu: 'Dein Deck', deckDaIA: 'Deck der KI', comecarLivre: 'Kampf starten',
  livreSemRecompensa: 'Freier Modus: keine Belohnung',
  escolhaDescartar: 'Wähle die Karten zum Ablegen (max. {max}):',
  escolhaComprar: 'Wähle die Karten zum Ziehen (max. {max}):',
  escolhaTrocar: 'Wähle die Karten zum Tauschen (max. {max}):',
  escolhaGenerica: 'Wähle die Karten (max. {max}):',
});
Object.assign(STRINGS.it, {
  deckSeu: 'Il tuo mazzo', deckDaIA: 'Mazzo dell’IA', comecarLivre: 'Inizia battaglia',
  livreSemRecompensa: 'Modalità Libera: senza ricompensa',
  escolhaDescartar: 'Scegli le carte da scartare (max {max}):',
  escolhaComprar: 'Scegli le carte da pescare (max {max}):',
  escolhaTrocar: 'Scegli le carte da scambiare (max {max}):',
  escolhaGenerica: 'Scegli le carte (max {max}):',
});

// ---- v0.11.2 (integração): escolha de pôr no deck (Perrin: revelar
// e pôr no deck; Quaquaval: fundo do deck) e sim/não genérico p/ os
// efeitos opcionais que não são "comprar até ter {n}" ----
Object.assign(STRINGS['pt-BR'], {
  escolhaVoltarDeck: 'Escolha as cartas para revelar e pôr no deck (máx. {max}):',
  escolhaFundoDeck: 'Escolha a carta para pôr no fundo do deck (máx. {max}):',
  escolhaSimNaoGenerica: 'Usar este efeito?',
});
Object.assign(STRINGS.en, {
  escolhaVoltarDeck: 'Choose cards to reveal and shuffle into your deck (max {max}):',
  escolhaFundoDeck: 'Choose a card to put on the bottom of your deck (max {max}):',
  escolhaSimNaoGenerica: 'Use this effect?',
});
Object.assign(STRINGS.es, {
  escolhaVoltarDeck: 'Elige las cartas para revelar y barajar en tu baraja (máx. {max}):',
  escolhaFundoDeck: 'Elige una carta para ponerla en el fondo de tu baraja (máx. {max}):',
  escolhaSimNaoGenerica: '¿Usar este efecto?',
});
Object.assign(STRINGS.fr, {
  escolhaVoltarDeck: 'Choisissez les cartes à révéler et à mélanger dans votre deck (max {max}) :',
  escolhaFundoDeck: 'Choisissez une carte à mettre sous votre deck (max {max}) :',
  escolhaSimNaoGenerica: 'Utiliser cet effet ?',
});
Object.assign(STRINGS.de, {
  escolhaVoltarDeck: 'Wähle die Karten zum Aufdecken und Zurückmischen ins Deck (max. {max}):',
  escolhaFundoDeck: 'Wähle eine Karte, die unter dein Deck gelegt wird (max. {max}):',
  escolhaSimNaoGenerica: 'Diesen Effekt verwenden?',
});
Object.assign(STRINGS.it, {
  escolhaVoltarDeck: 'Scegli le carte da rivelare e rimescolare nel mazzo (max {max}):',
  escolhaFundoDeck: 'Scegli una carta da mettere in fondo al mazzo (max {max}):',
  escolhaSimNaoGenerica: 'Usare questo effetto?',
});

// ---- v0.11.2 (item 14): queimado se recupera no checkup (cara) ----
Object.assign(STRINGS['pt-BR'], {
  logRecuperouQueimadura: '{carta} se recuperou da queimadura.',
});
Object.assign(STRINGS.en, {
  logRecuperouQueimadura: '{carta} recovered from being Burned.',
});
Object.assign(STRINGS.es, {
  logRecuperouQueimadura: '{carta} se recuperó de la quemadura.',
});
Object.assign(STRINGS.fr, {
  logRecuperouQueimadura: '{carta} n’est plus Brûlé.',
});
Object.assign(STRINGS.de, {
  logRecuperouQueimadura: '{carta} ist nicht mehr Verbrannt.',
});
Object.assign(STRINGS.it, {
  logRecuperouQueimadura: '{carta} non è più Scottato.',
});

// ---- v0.11.3: Energia auto, deck inválido, teste com deck menor ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Completa o deck até 60 cartas automaticamente',
  deckInvalidoRegras: 'Deck inválido',
  tirarDeckDeUso: 'Tirar de uso',
  salvarDeckAtivoInvalido: 'Este é o deck das batalhas e está inválido: corrija o deck ou tire ele de uso para poder salvar.',
  testarIAIncompleto: 'Testar contra a IA (precisa de Pokémon Básico e até 60 cartas)',
  testeDeckMenor: 'Teste com {n} cartas: {premios} Prêmio(s) para cada lado.',
  voltarConstrutor: 'Voltar ao construtor',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Automatically fills the deck up to 60 cards',
  deckInvalidoRegras: 'Invalid deck',
  tirarDeckDeUso: 'Stop using',
  salvarDeckAtivoInvalido: 'This is your battle deck and it is invalid: fix the deck or stop using it to be able to save.',
  testarIAIncompleto: 'Test against the AI (needs a Basic Pokémon and up to 60 cards)',
  testeDeckMenor: 'Test with {n} cards: {premios} Prize card(s) for each side.',
  voltarConstrutor: 'Back to deck builder',
});
Object.assign(STRINGS.es, {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Completa la baraja hasta 60 cartas automáticamente',
  deckInvalidoRegras: 'Baraja no válida',
  tirarDeckDeUso: 'Dejar de usar',
  salvarDeckAtivoInvalido: 'Esta es tu baraja de batallas y no es válida: corrígela o deja de usarla para poder guardar.',
  testarIAIncompleto: 'Probar contra la IA (necesita un Pokémon Básico y hasta 60 cartas)',
  testeDeckMenor: 'Prueba con {n} cartas: {premios} carta(s) de Premio para cada lado.',
  voltarConstrutor: 'Volver al constructor',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Complète automatiquement le deck jusqu’à 60 cartes',
  deckInvalidoRegras: 'Deck invalide',
  tirarDeckDeUso: 'Ne plus utiliser',
  salvarDeckAtivoInvalido: 'C’est votre deck de combat et il est invalide : corrigez-le ou ne l’utilisez plus pour pouvoir enregistrer.',
  testarIAIncompleto: 'Tester contre l’IA (Pokémon de Base requis, 60 cartes maximum)',
  testeDeckMenor: 'Test avec {n} cartes : {premios} carte(s) Récompense de chaque côté.',
  voltarConstrutor: 'Retour au constructeur',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Füllt das Deck automatisch auf 60 Karten auf',
  deckInvalidoRegras: 'Ungültiges Deck',
  tirarDeckDeUso: 'Nicht mehr nutzen',
  salvarDeckAtivoInvalido: 'Dies ist dein Kampfdeck und es ist ungültig: Korrigiere es oder nutze es nicht mehr, um speichern zu können.',
  testarIAIncompleto: 'Gegen die KI testen (Basis-Pokémon nötig, höchstens 60 Karten)',
  testeDeckMenor: 'Test mit {n} Karten: {premios} Preiskarte(n) für jede Seite.',
  voltarConstrutor: 'Zurück zum Deckbau',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.3',
  energiaAuto: 'Auto',
  energiaAutoDesc: 'Completa automaticamente il mazzo fino a 60 carte',
  deckInvalidoRegras: 'Mazzo non valido',
  tirarDeckDeUso: 'Smetti di usarlo',
  salvarDeckAtivoInvalido: 'Questo è il tuo mazzo da battaglia e non è valido: correggilo o smetti di usarlo per poter salvare.',
  testarIAIncompleto: 'Prova contro l’IA (serve un Pokémon Base, massimo 60 carte)',
  testeDeckMenor: 'Test con {n} carte: {premios} carta/e Premio per lato.',
  voltarConstrutor: 'Torna al costruttore',
});

// ---- v0.11.3 (item 10): rótulo Fada p/ quando o tipo existir no
// formato (Expandido com coleção clássica); filtro é dinâmico ----
Object.assign(STRINGS['pt-BR'], { tipo_Fairy: 'Fada' });
Object.assign(STRINGS.en, { tipo_Fairy: 'Fairy' });
Object.assign(STRINGS.es, { tipo_Fairy: 'Hada' });
Object.assign(STRINGS.fr, { tipo_Fairy: 'Fée' });
Object.assign(STRINGS.de, { tipo_Fairy: 'Fee' });
Object.assign(STRINGS.it, { tipo_Fairy: 'Folletto' });

// ---- v0.11.4: menu de topo da Carreira, nome = carreira, catálogo
// no layout do construtor, coleção/deck do rival ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.4',
  visualizarColecaoRival: 'Visualizar coleção do rival',
  colecaoDoRival: 'Coleção do rival — {nome}',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.4',
  visualizarColecaoRival: "View the rival's collection",
  colecaoDoRival: "Rival's collection — {nome}",
});
Object.assign(STRINGS.es, {
  version: 'v0.11.4',
  visualizarColecaoRival: 'Ver la colección del rival',
  colecaoDoRival: 'Colección del rival — {nome}',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.4',
  visualizarColecaoRival: 'Voir la collection du rival',
  colecaoDoRival: 'Collection du rival — {nome}',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.4',
  visualizarColecaoRival: 'Sammlung des Rivalen ansehen',
  colecaoDoRival: 'Sammlung des Rivalen — {nome}',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.4',
  visualizarColecaoRival: 'Visualizza la collezione del rivale',
  colecaoDoRival: 'Collezione del rivale — {nome}',
});

// ---- v0.11.5: Batalhar + Outras Batalhas, pacotes (x) no topo,
// moedas no topo e confirmação de venda em modal próprio ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.5',
  batalhar: 'Batalhar',
  outrasBatalhas: 'Outras Batalhas',
  abrirPacotesX: 'Abrir pacotes ({n})',
  confirmarVendaTitulo: 'Confirmar venda',
  confirmarVendaCarta: 'Vender 1× {nome} por {n} moedas?',
  confirmarVendaRepetidas: 'Vender {quantidade} carta(s) excedente(s) por {n} moedas no total?',
  confirmarVendaBotao: 'Confirmar venda',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.5',
  batalhar: 'Battle',
  outrasBatalhas: 'Other Battles',
  abrirPacotesX: 'Open packs ({n})',
  confirmarVendaTitulo: 'Confirm sale',
  confirmarVendaCarta: 'Sell 1× {nome} for {n} coins?',
  confirmarVendaRepetidas: 'Sell {quantidade} surplus card(s) for {n} coins in total?',
  confirmarVendaBotao: 'Confirm sale',
});
Object.assign(STRINGS.es, {
  version: 'v0.11.5',
  batalhar: 'Batallar',
  outrasBatalhas: 'Otras Batallas',
  abrirPacotesX: 'Abrir sobres ({n})',
  confirmarVendaTitulo: 'Confirmar venta',
  confirmarVendaCarta: '¿Vender 1× {nome} por {n} monedas?',
  confirmarVendaRepetidas: '¿Vender {quantidade} carta(s) excedente(s) por {n} monedas en total?',
  confirmarVendaBotao: 'Confirmar venta',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.5',
  batalhar: 'Combattre',
  outrasBatalhas: 'Autres Combats',
  abrirPacotesX: 'Ouvrir des boosters ({n})',
  confirmarVendaTitulo: 'Confirmer la vente',
  confirmarVendaCarta: 'Vendre 1× {nome} pour {n} pièces ?',
  confirmarVendaRepetidas: 'Vendre {quantidade} carte(s) en surplus pour {n} pièces au total ?',
  confirmarVendaBotao: 'Confirmer la vente',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.5',
  batalhar: 'Kämpfen',
  outrasBatalhas: 'Andere Kämpfe',
  abrirPacotesX: 'Booster öffnen ({n})',
  confirmarVendaTitulo: 'Verkauf bestätigen',
  confirmarVendaCarta: '1× {nome} für {n} Münzen verkaufen?',
  confirmarVendaRepetidas: '{quantidade} überschüssige Karte(n) für insgesamt {n} Münzen verkaufen?',
  confirmarVendaBotao: 'Verkauf bestätigen',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.5',
  batalhar: 'Combattere',
  outrasBatalhas: 'Altre Battaglie',
  abrirPacotesX: 'Apri bustine ({n})',
  confirmarVendaTitulo: 'Conferma vendita',
  confirmarVendaCarta: 'Vendere 1× {nome} per {n} monete?',
  confirmarVendaRepetidas: 'Vendere {quantidade} carta/e in eccedenza per {n} monete in totale?',
  confirmarVendaBotao: 'Conferma vendita',
});

// ---- v0.11.6: habilidade como botão, prévia de dano nos ataques e
// Outras Batalhas como seleção na tela Batalhar ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.6',
  danoPrevisto: 'Dano que causará: {n}',
  danoPrevistoBanco: 'Banco — {carta}: {n}',
  danoDependeEscolha: 'Dano depende do ataque escolhido',
  recompensaRival: 'Recompensa pela faixa do deck do rival: {faixa}',
  semRecompensa: 'Sem recompensa — não mexe no save.',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.6',
  danoPrevisto: 'Damage it will deal: {n}',
  danoPrevistoBanco: 'Bench — {carta}: {n}',
  danoDependeEscolha: 'Damage depends on the chosen attack',
  recompensaRival: 'Reward by your rival’s deck tier: {faixa}',
  semRecompensa: 'No rewards — does not touch your save.',
});
Object.assign(STRINGS.es, {
  version: 'v0.11.6',
  danoPrevisto: 'Daño que causará: {n}',
  danoPrevistoBanco: 'Banca — {carta}: {n}',
  danoDependeEscolha: 'El daño depende del ataque elegido',
  recompensaRival: 'Recompensa según el nivel del mazo de tu rival: {faixa}',
  semRecompensa: 'Sin recompensa: no toca tu partida guardada.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.6',
  danoPrevisto: 'Dégâts infligés : {n}',
  danoPrevistoBanco: 'Banc — {carta} : {n}',
  danoDependeEscolha: 'Les dégâts dépendent de l’attaque choisie',
  recompensaRival: 'Récompense selon le niveau du deck de votre rival : {faixa}',
  semRecompensa: 'Sans récompense — ne touche pas à votre sauvegarde.',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.6',
  danoPrevisto: 'Schaden, den sie verursacht: {n}',
  danoPrevistoBanco: 'Bank — {carta}: {n}',
  danoDependeEscolha: 'Schaden hängt von der gewählten Attacke ab',
  recompensaRival: 'Belohnung nach der Stufe des Decks deines Rivalen: {faixa}',
  semRecompensa: 'Keine Belohnung — ändert nichts am Spielstand.',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.6',
  danoPrevisto: 'Danno che infliggerà: {n}',
  danoPrevistoBanco: 'Panchina — {carta}: {n}',
  danoDependeEscolha: 'Il danno dipende dall’attacco scelto',
  recompensaRival: 'Ricompensa in base al livello del mazzo del rivale: {faixa}',
  semRecompensa: 'Nessuna ricompensa — non tocca il salvataggio.',
});

// ---- v0.11.7: textos do Modo Livre/IA vs IA na tela Batalhar,
// select do deck das batalhas e recompensa do Rival +25% ----
// livreDesc/iaVsIaDica (parágrafos removidos) e formatAll (filtro
// "Todas" removido) saíram do dicionário nas 6 línguas.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.11.7',
  semRecompensa: 'Modo de treino. Sem recompensas no final da partida e permitido usar decks com cartas que você ainda não tem.',
  semRecompensaEspectador: 'Partida de exibição com bots nos dois lados do jogo, sem recompensa ao final da partida.',
  escolherDeckBatalhas: 'Escolha um deck das batalhas',
  raridadeClassica: 'Clássica',
  exibirApenasExcedentes: 'Exibir apenas excedentes',
});
Object.assign(STRINGS.en, {
  version: 'v0.11.7',
  semRecompensa: 'Training mode. No rewards at the end of the match, and decks with cards you do not own yet are allowed.',
  semRecompensaEspectador: 'Exhibition match with bots on both sides of the game, with no reward at the end of the match.',
  escolherDeckBatalhas: 'Choose a battle deck',
  raridadeClassica: 'Classic',
  exibirApenasExcedentes: 'Show surplus copies only',
});
Object.assign(STRINGS.es, {
  version: 'v0.11.7',
  semRecompensa: 'Modo de entrenamiento. Sin recompensas al final de la partida y se permiten mazos con cartas que aún no tienes.',
  semRecompensaEspectador: 'Partida de exhibición con bots en ambos lados del juego, sin recompensa al final de la partida.',
  escolherDeckBatalhas: 'Elige un mazo de batallas',
  raridadeClassica: 'Clásica',
  exibirApenasExcedentes: 'Mostrar solo excedentes',
});
Object.assign(STRINGS.fr, {
  version: 'v0.11.7',
  semRecompensa: 'Mode entraînement. Aucune récompense à la fin du match, et les decks avec des cartes que vous n’avez pas encore sont autorisés.',
  semRecompensaEspectador: 'Match d’exhibition avec des bots des deux côtés du jeu, sans récompense à la fin du match.',
  escolherDeckBatalhas: 'Choisissez un deck de combat',
  raridadeClassica: 'Classique',
  exibirApenasExcedentes: 'Afficher uniquement les exemplaires en trop',
});
Object.assign(STRINGS.de, {
  version: 'v0.11.7',
  semRecompensa: 'Trainingsmodus. Keine Belohnungen am Ende des Spiels, und Decks mit Karten, die du noch nicht hast, sind erlaubt.',
  semRecompensaEspectador: 'Schauspiel mit Bots auf beiden Seiten des Spiels, ohne Belohnung am Ende des Spiels.',
  escolherDeckBatalhas: 'Wähle ein Kampfdeck',
  raridadeClassica: 'Klassisch',
  exibirApenasExcedentes: 'Nur überschüssige Karten anzeigen',
});
Object.assign(STRINGS.it, {
  version: 'v0.11.7',
  semRecompensa: 'Modalità allenamento. Nessuna ricompensa alla fine della partita e sono consentiti mazzi con carte che non hai ancora.',
  semRecompensaEspectador: 'Partita di esibizione con bot da entrambi i lati del gioco, senza ricompensa alla fine della partita.',
  escolherDeckBatalhas: 'Scegli un mazzo da battaglia',
  raridadeClassica: 'Classica',
  exibirApenasExcedentes: 'Mostra solo le copie in eccesso',
});

// ---- v0.12: decks competitivos reais (biblioteca, importar/exportar
// decklist em texto e enfrentar lista competitiva) ----
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.12',
  decksCompetitivos: 'Decks Competitivos',
  competitivo: 'Competitivo',
  bibliotecaCompetitiva: 'Decks competitivos reais de campeonatos, para enfrentar, copiar ou usar no treino.',
  colocacao: '{n}º lugar',
  aguardandoSuporte: 'Aguardando suporte',
  listaAguardando: 'Esta lista tem cartas fora do catálogo ou sem suporte e ainda não pode ser jogada.',
  enfrentar: 'Enfrentar',
  verDeck: 'Ver deck',
  importarDeckTexto: 'Importar decklist (texto)',
  exportarDeckTexto: 'Exportar decklist (texto)',
  importarTitulo: 'Importar decklist',
  importarNomeDeck: 'Nome do deck',
  importarColar: 'Cole a lista no formato do Pokémon TCG Live / Limitless',
  importarBotao: 'Importar',
  importarNaoResolvidas: 'Linhas não resolvidas (nada foi descartado em silêncio):',
  importarInvalido: 'A lista não forma um deck válido de 60 cartas; ela não foi salva.',
  deckImportado: 'Deck importado.',
  exportarTitulo: 'Decklist em texto',
  copiarTexto: 'Copiar texto',
  textoCopiado: 'Texto copiado.',
  recompensaCompetitivo: 'Recompensa pela faixa do deck competitivo: {faixa}',
  escolherListaCompetitiva: 'Escolha a lista competitiva',
  semListasCompetitivas: 'Nenhuma lista competitiva disponível.',
  fonteLista: '{jogador} • {torneio} • {data}',
});
Object.assign(STRINGS.en, {
  version: 'v0.12',
  decksCompetitivos: 'Competitive Decks',
  competitivo: 'Competitive',
  bibliotecaCompetitiva: 'Real competitive decks from tournaments, to battle, copy or use in training.',
  colocacao: '{n} place',
  aguardandoSuporte: 'Awaiting support',
  listaAguardando: 'This list has cards outside the catalog or without support and cannot be played yet.',
  enfrentar: 'Battle',
  verDeck: 'View deck',
  importarDeckTexto: 'Import decklist (text)',
  exportarDeckTexto: 'Export decklist (text)',
  importarTitulo: 'Import decklist',
  importarNomeDeck: 'Deck name',
  importarColar: 'Paste the list in Pokémon TCG Live / Limitless format',
  importarBotao: 'Import',
  importarNaoResolvidas: 'Unresolved lines (nothing was silently dropped):',
  importarInvalido: 'The list does not make a valid 60-card deck; it was not saved.',
  deckImportado: 'Deck imported.',
  exportarTitulo: 'Decklist as text',
  copiarTexto: 'Copy text',
  textoCopiado: 'Text copied.',
  recompensaCompetitivo: 'Reward by the competitive deck tier: {faixa}',
  escolherListaCompetitiva: 'Choose the competitive list',
  semListasCompetitivas: 'No competitive lists available.',
  fonteLista: '{jogador} • {torneio} • {data}',
});
Object.assign(STRINGS.es, {
  version: 'v0.12',
  decksCompetitivos: 'Mazos Competitivos',
  competitivo: 'Competitivo',
  bibliotecaCompetitiva: 'Mazos competitivos reales de torneos, para enfrentar, copiar o usar en entrenamiento.',
  colocacao: 'Puesto {n}',
  aguardandoSuporte: 'Esperando soporte',
  listaAguardando: 'Esta lista tiene cartas fuera del catálogo o sin soporte y aún no se puede jugar.',
  enfrentar: 'Enfrentar',
  verDeck: 'Ver mazo',
  importarDeckTexto: 'Importar lista (texto)',
  exportarDeckTexto: 'Exportar lista (texto)',
  importarTitulo: 'Importar lista',
  importarNomeDeck: 'Nombre del mazo',
  importarColar: 'Pega la lista en formato Pokémon TCG Live / Limitless',
  importarBotao: 'Importar',
  importarNaoResolvidas: 'Líneas no resueltas (nada se descartó en silencio):',
  importarInvalido: 'La lista no forma un mazo válido de 60 cartas; no se guardó.',
  deckImportado: 'Mazo importado.',
  exportarTitulo: 'Lista en texto',
  copiarTexto: 'Copiar texto',
  textoCopiado: 'Texto copiado.',
  recompensaCompetitivo: 'Recompensa según el nivel del mazo competitivo: {faixa}',
  escolherListaCompetitiva: 'Elige la lista competitiva',
  semListasCompetitivas: 'No hay listas competitivas disponibles.',
  fonteLista: '{jogador} • {torneio} • {data}',
});
Object.assign(STRINGS.fr, {
  version: 'v0.12',
  decksCompetitivos: 'Decks Compétitifs',
  competitivo: 'Compétitif',
  bibliotecaCompetitiva: 'Decks compétitifs réels de tournois, à affronter, copier ou utiliser en entraînement.',
  colocacao: '{n}e place',
  aguardandoSuporte: 'En attente de support',
  listaAguardando: 'Cette liste contient des cartes hors catalogue ou sans support et ne peut pas encore être jouée.',
  enfrentar: 'Affronter',
  verDeck: 'Voir le deck',
  importarDeckTexto: 'Importer une liste (texte)',
  exportarDeckTexto: 'Exporter la liste (texte)',
  importarTitulo: 'Importer une liste',
  importarNomeDeck: 'Nom du deck',
  importarColar: 'Collez la liste au format Pokémon TCG Live / Limitless',
  importarBotao: 'Importer',
  importarNaoResolvidas: 'Lignes non résolues (rien n’a été écarté en silence) :',
  importarInvalido: 'La liste ne forme pas un deck valide de 60 cartes ; elle n’a pas été enregistrée.',
  deckImportado: 'Deck importé.',
  exportarTitulo: 'Liste en texte',
  copiarTexto: 'Copier le texte',
  textoCopiado: 'Texte copié.',
  recompensaCompetitivo: 'Récompense selon le niveau du deck compétitif : {faixa}',
  escolherListaCompetitiva: 'Choisissez la liste compétitive',
  semListasCompetitivas: 'Aucune liste compétitive disponible.',
  fonteLista: '{jogador} • {torneio} • {data}',
});
Object.assign(STRINGS.de, {
  version: 'v0.12',
  decksCompetitivos: 'Wettkampfdecks',
  competitivo: 'Wettkampf',
  bibliotecaCompetitiva: 'Echte Wettkampfdecks aus Turnieren, zum Kämpfen, Kopieren oder Trainieren.',
  colocacao: 'Platz {n}',
  aguardandoSuporte: 'Wartet auf Unterstützung',
  listaAguardando: 'Diese Liste enthält Karten außerhalb des Katalogs oder ohne Unterstützung und kann noch nicht gespielt werden.',
  enfrentar: 'Kämpfen',
  verDeck: 'Deck ansehen',
  importarDeckTexto: 'Deckliste importieren (Text)',
  exportarDeckTexto: 'Deckliste exportieren (Text)',
  importarTitulo: 'Deckliste importieren',
  importarNomeDeck: 'Deckname',
  importarColar: 'Liste im Pokémon TCG Live / Limitless-Format einfügen',
  importarBotao: 'Importieren',
  importarNaoResolvidas: 'Nicht aufgelöste Zeilen (nichts wurde still verworfen):',
  importarInvalido: 'Die Liste ergibt kein gültiges Deck mit 60 Karten; sie wurde nicht gespeichert.',
  deckImportado: 'Deck importiert.',
  exportarTitulo: 'Deckliste als Text',
  copiarTexto: 'Text kopieren',
  textoCopiado: 'Text kopiert.',
  recompensaCompetitivo: 'Belohnung nach der Stufe des Wettkampfdecks: {faixa}',
  escolherListaCompetitiva: 'Wähle die Wettkampfliste',
  semListasCompetitivas: 'Keine Wettkampflisten verfügbar.',
  fonteLista: '{jogador} • {torneio} • {data}',
});
Object.assign(STRINGS.it, {
  version: 'v0.12',
  decksCompetitivos: 'Mazzi Competitivi',
  competitivo: 'Competitivo',
  bibliotecaCompetitiva: 'Mazzi competitivi reali da tornei, da affrontare, copiare o usare in allenamento.',
  colocacao: '{n}º posto',
  aguardandoSuporte: 'In attesa di supporto',
  listaAguardando: 'Questa lista contiene carte fuori catalogo o senza supporto e non può ancora essere giocata.',
  enfrentar: 'Affronta',
  verDeck: 'Vedi mazzo',
  importarDeckTexto: 'Importa lista (testo)',
  exportarDeckTexto: 'Esporta lista (testo)',
  importarTitulo: 'Importa lista',
  importarNomeDeck: 'Nome del mazzo',
  importarColar: 'Incolla la lista in formato Pokémon TCG Live / Limitless',
  importarBotao: 'Importa',
  importarNaoResolvidas: 'Righe non risolte (nulla è stato scartato in silenzio):',
  importarInvalido: 'La lista non forma un mazzo valido di 60 carte; non è stata salvata.',
  deckImportado: 'Mazzo importato.',
  exportarTitulo: 'Lista in testo',
  copiarTexto: 'Copia testo',
  textoCopiado: 'Testo copiato.',
  recompensaCompetitivo: 'Ricompensa in base al livello del mazzo competitivo: {faixa}',
  escolherListaCompetitiva: 'Scegli la lista competitiva',
  semListasCompetitivas: 'Nessuna lista competitiva disponibile.',
  fonteLista: '{jogador} • {torneio} • {data}',
});

// ---- v0.12 (complemento): atualizar listas competitivas online ----
Object.assign(STRINGS['pt-BR'], {
  atualizarListas: 'Atualizar listas',
  atualizandoListas: 'Buscando listas recentes…',
  atualizacaoResultado: '{n} lista(s) nova(s) baixada(s).',
  atualizacaoNenhuma: 'Nenhuma lista nova: a biblioteca já está atualizada.',
  atualizacaoFalhou: 'Não consegui baixar listas agora (sem internet ou fonte indisponível). A biblioteca atual continua funcionando.',
  atualizacaoArquétipos: 'Arquétipos novos/atualizados: {lista}',
});
Object.assign(STRINGS.en, {
  atualizarListas: 'Update lists',
  atualizandoListas: 'Fetching recent lists…',
  atualizacaoResultado: '{n} new list(s) downloaded.',
  atualizacaoNenhuma: 'No new lists: the library is already up to date.',
  atualizacaoFalhou: 'Could not download lists right now (offline or source unavailable). The current library keeps working.',
  atualizacaoArquétipos: 'New/updated archetypes: {lista}',
});
Object.assign(STRINGS.es, {
  atualizarListas: 'Actualizar listas',
  atualizandoListas: 'Buscando listas recientes…',
  atualizacaoResultado: '{n} lista(s) nueva(s) descargada(s).',
  atualizacaoNenhuma: 'Sin listas nuevas: la biblioteca ya está actualizada.',
  atualizacaoFalhou: 'No pude descargar listas ahora (sin internet o fuente no disponible). La biblioteca actual sigue funcionando.',
  atualizacaoArquétipos: 'Arquetipos nuevos/actualizados: {lista}',
});
Object.assign(STRINGS.fr, {
  atualizarListas: 'Mettre à jour les listes',
  atualizandoListas: 'Recherche des listes récentes…',
  atualizacaoResultado: '{n} nouvelle(s) liste(s) téléchargée(s).',
  atualizacaoNenhuma: 'Aucune nouvelle liste : la bibliothèque est déjà à jour.',
  atualizacaoFalhou: 'Impossible de télécharger les listes pour le moment (hors ligne ou source indisponible). La bibliothèque actuelle continue de fonctionner.',
  atualizacaoArquétipos: 'Archétypes nouveaux/mis à jour : {lista}',
});
Object.assign(STRINGS.de, {
  atualizarListas: 'Listen aktualisieren',
  atualizandoListas: 'Aktuelle Listen werden gesucht…',
  atualizacaoResultado: '{n} neue Liste(n) heruntergeladen.',
  atualizacaoNenhuma: 'Keine neuen Listen: Die Bibliothek ist bereits aktuell.',
  atualizacaoFalhou: 'Listen konnten gerade nicht heruntergeladen werden (offline oder Quelle nicht verfügbar). Die aktuelle Bibliothek funktioniert weiter.',
  atualizacaoArquétipos: 'Neue/aktualisierte Archetypen: {lista}',
});
Object.assign(STRINGS.it, {
  atualizarListas: 'Aggiorna liste',
  atualizandoListas: 'Ricerca liste recenti…',
  atualizacaoResultado: '{n} nuova/e lista/e scaricata/e.',
  atualizacaoNenhuma: 'Nessuna nuova lista: la biblioteca è già aggiornata.',
  atualizacaoFalhou: 'Impossibile scaricare le liste ora (offline o fonte non disponibile). La biblioteca attuale continua a funzionare.',
  atualizacaoArquétipos: 'Archetipi nuovi/aggiornati: {lista}',
});

// ---- v0.12 (interface): biblioteca competitiva em menu próprio ----
Object.assign(STRINGS['pt-BR'], {
  listasDoArquetipo: '{n} lista(s)',
  melhorColocacao: 'Melhor colocação: {n}º lugar',
  faltamCopias: 'Faltam {n}',
  copiarParaMeusDecks: 'Copiar p/ meus decks',
  precisaCarreiraCompetitivo: 'Carregue uma carreira para enfrentar, copiar ou importar.',
  precisaDeckJogavelCompetitivo: 'Escolha um deck das batalhas jogável na Carreira para enfrentar.',
  atualizacaoTorneios: '{n} torneio(s) consultado(s).',
  deckImportadoNome: 'Deck importado',
  voltarListasCompetitivas: 'Voltar às listas',
});
Object.assign(STRINGS.en, {
  listasDoArquetipo: '{n} list(s)',
  melhorColocacao: 'Best placing: #{n}',
  faltamCopias: 'Missing {n}',
  copiarParaMeusDecks: 'Copy to my decks',
  precisaCarreiraCompetitivo: 'Load a career to battle, copy or import.',
  precisaDeckJogavelCompetitivo: 'Choose a Career-playable battle deck to battle.',
  atualizacaoTorneios: '{n} tournament(s) checked.',
  deckImportadoNome: 'Imported deck',
  voltarListasCompetitivas: 'Back to lists',
});
Object.assign(STRINGS.es, {
  listasDoArquetipo: '{n} lista(s)',
  melhorColocacao: 'Mejor puesto: {n}',
  faltamCopias: 'Faltan {n}',
  copiarParaMeusDecks: 'Copiar a mis mazos',
  precisaCarreiraCompetitivo: 'Carga una carrera para enfrentar, copiar o importar.',
  precisaDeckJogavelCompetitivo: 'Elige un mazo de batallas jugable en Carrera para enfrentar.',
  atualizacaoTorneios: '{n} torneo(s) consultado(s).',
  deckImportadoNome: 'Mazo importado',
  voltarListasCompetitivas: 'Volver a las listas',
});
Object.assign(STRINGS.fr, {
  listasDoArquetipo: '{n} liste(s)',
  melhorColocacao: 'Meilleur classement : {n}e place',
  faltamCopias: 'Il manque {n}',
  copiarParaMeusDecks: 'Copier dans mes decks',
  precisaCarreiraCompetitivo: 'Chargez une carrière pour affronter, copier ou importer.',
  precisaDeckJogavelCompetitivo: 'Choisissez un deck de combat jouable en Carrière pour affronter.',
  atualizacaoTorneios: '{n} tournoi(s) consulté(s).',
  deckImportadoNome: 'Deck importé',
  voltarListasCompetitivas: 'Retour aux listes',
});
Object.assign(STRINGS.de, {
  listasDoArquetipo: '{n} Liste(n)',
  melhorColocacao: 'Beste Platzierung: Platz {n}',
  faltamCopias: 'Es fehlen {n}',
  copiarParaMeusDecks: 'In meine Decks kopieren',
  precisaCarreiraCompetitivo: 'Lade eine Karriere, um zu kämpfen, zu kopieren oder zu importieren.',
  precisaDeckJogavelCompetitivo: 'Wähle ein in der Karriere spielbares Kampfdeck, um zu kämpfen.',
  atualizacaoTorneios: '{n} Turnier(e) geprüft.',
  deckImportadoNome: 'Importiertes Deck',
  voltarListasCompetitivas: 'Zurück zu den Listen',
});
Object.assign(STRINGS.it, {
  listasDoArquetipo: '{n} lista/e',
  melhorColocacao: 'Miglior piazzamento: {n}º posto',
  faltamCopias: 'Mancano {n}',
  copiarParaMeusDecks: 'Copia nei miei mazzi',
  precisaCarreiraCompetitivo: 'Carica una carriera per affrontare, copiare o importare.',
  precisaDeckJogavelCompetitivo: 'Scegli un mazzo da battaglia giocabile in Carriera per affrontare.',
  atualizacaoTorneios: '{n} torneo/i consultato/i.',
  deckImportadoNome: 'Mazzo importato',
  voltarListasCompetitivas: 'Torna alle liste',
});
// v0.12.1 (auditoria da v0.12): só correções — biblioteca
// competitiva re-resolvida, parser 30C/30TH, pacote guardado fora
// da loja abrível. Sem texto novo.
Object.assign(STRINGS['pt-BR'], { version: 'v0.12.1' });
Object.assign(STRINGS.en, { version: 'v0.12.1' });
Object.assign(STRINGS.es, { version: 'v0.12.1' });
Object.assign(STRINGS.fr, { version: 'v0.12.1' });
Object.assign(STRINGS.de, { version: 'v0.12.1' });
Object.assign(STRINGS.it, { version: 'v0.12.1' });

// v0.12.2: promo como recompensa de vitória em qualquer batalha da
// Carreira (chance por dificuldade/faixa, +10 p.p. contra o Rival).
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.12.2',
  chancePromo: 'Chance de carta promo ao vencer: {n}%',
  recompensaPromoRecebida: ' + carta promo: {nome}',
});
Object.assign(STRINGS.en, {
  version: 'v0.12.2',
  chancePromo: 'Chance of a promo card on a win: {n}%',
  recompensaPromoRecebida: ' + promo card: {nome}',
});
Object.assign(STRINGS.es, {
  version: 'v0.12.2',
  chancePromo: 'Probabilidad de carta promo al ganar: {n}%',
  recompensaPromoRecebida: ' + carta promo: {nome}',
});
Object.assign(STRINGS.fr, {
  version: 'v0.12.2',
  chancePromo: 'Chance de carte promo en cas de victoire : {n} %',
  recompensaPromoRecebida: ' + carte promo : {nome}',
});
Object.assign(STRINGS.de, {
  version: 'v0.12.2',
  chancePromo: 'Chance auf eine Promo-Karte bei Sieg: {n}%',
  recompensaPromoRecebida: ' + Promo-Karte: {nome}',
});
Object.assign(STRINGS.it, {
  version: 'v0.12.2',
  chancePromo: 'Probabilità di carta promo vincendo: {n}%',
  recompensaPromoRecebida: ' + carta promo: {nome}',
});

// v0.12.3: artes oficiais de pacote do press.pokemon.com (sv08.5 e
// 30th em pt-BR novas; baixa resolução/defeito trocados em
// pt-BR/de/it/en). Só versão — sorteio de promo intocado.
for (const l of ['pt-BR', 'en', 'es', 'fr', 'de', 'it']) {
  Object.assign(STRINGS[l], { version: 'v0.12.3' });
}

// v0.12.4: atualizar listas com causa de verdade (shell antigo,
// rede, fonte, resposta), % de cartas que ele já tem na biblioteca
// competitiva e carta do deck do oponente como recompensa do
// competitivo (no lugar da promo).
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.12.4',
  atualizacaoFalhouRede: 'Não consegui falar com a fonte de listas (a conexão não completou). A biblioteca atual continua funcionando.',
  atualizacaoFalhouFonte: 'A fonte de listas respondeu com erro agora. Tente de novo daqui a pouco; a biblioteca atual continua funcionando.',
  atualizacaoFalhouResposta: 'A fonte de listas respondeu algo inesperado. A biblioteca atual continua funcionando.',
  atualizacaoShellAntigo: 'O Jogo.exe em execução é antigo e não conhece esta função. Feche o jogo (ícone perto do relógio → Sair) e abra pelo Jogo.exe novo.',
  atualizacaoNaoSalvou: 'Listas baixadas, mas não deu para salvar no save/ — feche o jogo e abra pelo Jogo.exe novo para elas ficarem guardadas.',
  shellAntigoAviso: 'Atenção: o Jogo.exe em execução é antigo. Feche o jogo (ícone perto do relógio → Sair) e abra pelo Jogo.exe novo.',
  posseLista: 'Você tem {n}% das cartas',
  melhorPosseArquetipo: 'melhor lista: {n}% das cartas',
  ordenarPorPosse: 'Ordenar pelo que já tenho',
  chanceCartaOponente: 'Chance de carta do deck do oponente ao vencer: {n}%',
  recompensaCartaOponenteRecebida: ' + carta do deck do oponente: {nome}',
});
Object.assign(STRINGS.en, {
  version: 'v0.12.4',
  atualizacaoFalhouRede: 'Could not reach the list source (the connection did not complete). The current library keeps working.',
  atualizacaoFalhouFonte: 'The list source answered with an error. Try again in a bit; the current library keeps working.',
  atualizacaoFalhouResposta: 'The list source answered something unexpected. The current library keeps working.',
  atualizacaoShellAntigo: 'The running Jogo.exe is old and does not know this feature. Close the game (tray icon → Exit) and open it with the new Jogo.exe.',
  atualizacaoNaoSalvou: 'Lists downloaded, but they could not be saved to save/ — close the game and open it with the new Jogo.exe so they stay stored.',
  shellAntigoAviso: 'Warning: the running Jogo.exe is old. Close the game (tray icon → Exit) and open it with the new Jogo.exe.',
  posseLista: 'You have {n}% of the cards',
  melhorPosseArquetipo: 'best list: {n}% of the cards',
  ordenarPorPosse: 'Sort by what I already have',
  chanceCartaOponente: 'Chance of a card from the opponent deck on a win: {n}%',
  recompensaCartaOponenteRecebida: ' + card from the opponent deck: {nome}',
});
Object.assign(STRINGS.es, {
  version: 'v0.12.4',
  atualizacaoFalhouRede: 'No pude contactar la fuente de listas (la conexión no se completó). La biblioteca actual sigue funcionando.',
  atualizacaoFalhouFonte: 'La fuente de listas respondió con error. Inténtalo de nuevo en un rato; la biblioteca actual sigue funcionando.',
  atualizacaoFalhouResposta: 'La fuente de listas respondió algo inesperado. La biblioteca actual sigue funcionando.',
  atualizacaoShellAntigo: 'El Jogo.exe en ejecución es antiguo y no conoce esta función. Cierra el juego (icono junto al reloj → Salir) y ábrelo con el Jogo.exe nuevo.',
  atualizacaoNaoSalvou: 'Listas descargadas, pero no se pudieron guardar en save/ — cierra el juego y ábrelo con el Jogo.exe nuevo para que queden guardadas.',
  shellAntigoAviso: 'Atención: el Jogo.exe en ejecución es antiguo. Cierra el juego (icono junto al reloj → Salir) y ábrelo con el Jogo.exe nuevo.',
  posseLista: 'Tienes el {n}% de las cartas',
  melhorPosseArquetipo: 'mejor lista: {n}% de las cartas',
  ordenarPorPosse: 'Ordenar por lo que ya tengo',
  chanceCartaOponente: 'Probabilidad de carta del mazo del oponente al ganar: {n}%',
  recompensaCartaOponenteRecebida: ' + carta del mazo del oponente: {nome}',
});
Object.assign(STRINGS.fr, {
  version: 'v0.12.4',
  atualizacaoFalhouRede: "Impossible de joindre la source de listes (la connexion n'a pas abouti). La bibliothèque actuelle continue de fonctionner.",
  atualizacaoFalhouFonte: 'La source de listes a répondu avec une erreur. Réessayez dans un moment ; la bibliothèque actuelle continue de fonctionner.',
  atualizacaoFalhouResposta: 'La source de listes a répondu quelque chose d’inattendu. La bibliothèque actuelle continue de fonctionner.',
  atualizacaoShellAntigo: "Le Jogo.exe en cours d'exécution est ancien et ne connaît pas cette fonction. Fermez le jeu (icône près de l'horloge → Quitter) et ouvrez-le avec le nouveau Jogo.exe.",
  atualizacaoNaoSalvou: 'Listes téléchargées, mais impossible de les enregistrer dans save/ — fermez le jeu et ouvrez-le avec le nouveau Jogo.exe pour les conserver.',
  shellAntigoAviso: "Attention : le Jogo.exe en cours d'exécution est ancien. Fermez le jeu (icône près de l'horloge → Quitter) et ouvrez-le avec le nouveau Jogo.exe.",
  posseLista: 'Vous avez {n} % des cartes',
  melhorPosseArquetipo: 'meilleure liste : {n} % des cartes',
  ordenarPorPosse: "Trier par ce que j'ai déjà",
  chanceCartaOponente: "Chance d'une carte du deck adverse en cas de victoire : {n} %",
  recompensaCartaOponenteRecebida: ' + carte du deck adverse : {nome}',
});
Object.assign(STRINGS.de, {
  version: 'v0.12.4',
  atualizacaoFalhouRede: 'Die Listenquelle war nicht erreichbar (die Verbindung kam nicht zustande). Die aktuelle Bibliothek funktioniert weiter.',
  atualizacaoFalhouFonte: 'Die Listenquelle hat mit einem Fehler geantwortet. Versuch es gleich noch einmal; die aktuelle Bibliothek funktioniert weiter.',
  atualizacaoFalhouResposta: 'Die Listenquelle hat etwas Unerwartetes geantwortet. Die aktuelle Bibliothek funktioniert weiter.',
  atualizacaoShellAntigo: 'Die laufende Jogo.exe ist alt und kennt diese Funktion nicht. Schließe das Spiel (Symbol bei der Uhr → Beenden) und öffne es mit der neuen Jogo.exe.',
  atualizacaoNaoSalvou: 'Listen heruntergeladen, aber sie konnten nicht in save/ gespeichert werden — schließe das Spiel und öffne es mit der neuen Jogo.exe, damit sie gespeichert bleiben.',
  shellAntigoAviso: 'Achtung: Die laufende Jogo.exe ist alt. Schließe das Spiel (Symbol bei der Uhr → Beenden) und öffne es mit der neuen Jogo.exe.',
  posseLista: 'Du hast {n}% der Karten',
  melhorPosseArquetipo: 'beste Liste: {n}% der Karten',
  ordenarPorPosse: 'Nach dem sortieren, was ich schon habe',
  chanceCartaOponente: 'Chance auf eine Karte aus dem Deck des Gegners bei Sieg: {n}%',
  recompensaCartaOponenteRecebida: ' + Karte aus dem Deck des Gegners: {nome}',
});
Object.assign(STRINGS.it, {
  version: 'v0.12.4',
  atualizacaoFalhouRede: 'Non sono riuscito a contattare la fonte delle liste (la connessione non si è completata). La biblioteca attuale continua a funzionare.',
  atualizacaoFalhouFonte: 'La fonte delle liste ha risposto con un errore. Riprova tra poco; la biblioteca attuale continua a funzionare.',
  atualizacaoFalhouResposta: 'La fonte delle liste ha risposto qualcosa di inatteso. La biblioteca attuale continua a funzionare.',
  atualizacaoShellAntigo: 'La Jogo.exe in esecuzione è vecchia e non conosce questa funzione. Chiudi il gioco (icona vicino all’orologio → Esci) e aprilo con la nuova Jogo.exe.',
  atualizacaoNaoSalvou: 'Liste scaricate, ma non è stato possibile salvarle in save/ — chiudi il gioco e aprilo con la nuova Jogo.exe perché restino salvate.',
  shellAntigoAviso: 'Attenzione: la Jogo.exe in esecuzione è vecchia. Chiudi il gioco (icona vicino all’orologio → Esci) e aprilo con la nuova Jogo.exe.',
  posseLista: 'Hai il {n}% delle carte',
  melhorPosseArquetipo: 'lista migliore: {n}% delle carte',
  ordenarPorPosse: 'Ordina per ciò che ho già',
  chanceCartaOponente: 'Probabilità di carta dal mazzo dell’avversario vincendo: {n}%',
  recompensaCartaOponenteRecebida: ' + carta dal mazzo dell’avversario: {nome}',
});

// v0.13: barra de progresso + cartas principais do arquétipo
// (núcleo/ajuste, % do núcleo, deck-base), loja de avulsas na tela
// de pacotes (só cartas e preços na tela — regra nenhuma escrita),
// desejada com coração (manual + automática de deck incompleto)
// e favorito/protegida com cadeado (mesma função/proteção de
// sempre, ícone mais claro), coleção e venda no layout do catálogo.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.13.2',
  cartasPrincipais: 'Cartas principais',
  nucleoArquetipo: 'Núcleo',
  ajusteArquetipo: 'Ajuste',
  posseNucleo: 'núcleo: {n}%',
  principaisFrequencia: 'em {n} de {total} listas',
  copiasRecomendadas: '{n} cópia(s) no deck',
  montarDeckBase: 'Montar deck-base com o que já tenho',
  deckBaseNome: 'Base — {arquetipo}',
  deckBaseCriado: 'Deck-base criado com {n} cartas. Complete no construtor.',
  lojaAvulsasTitulo: 'Cartas avulsas',
  desejadaMarcar: 'Marcar como desejada',
  desejadaDesmarcar: 'Desmarcar desejada',
  desejadaAutomatica: 'Desejada: falta num deck seu',
  favoritar: 'Proteger', desfavoritar: 'Desproteger',
  favorita: 'Protegida',
  soDesejadas: 'Só desejadas',
  soProtegidas: 'Só protegidas',
  logCondicaoPrevenida: '{carta} não foi afetado por {condicao}.',
});
Object.assign(STRINGS.en, {
  version: 'v0.13.2',
  cartasPrincipais: 'Key cards',
  nucleoArquetipo: 'Core',
  ajusteArquetipo: 'Flex',
  posseNucleo: 'core: {n}%',
  principaisFrequencia: 'in {n} of {total} lists',
  copiasRecomendadas: '{n} copy/copies in the deck',
  montarDeckBase: 'Build a base deck from what I have',
  deckBaseNome: 'Base — {arquetipo}',
  deckBaseCriado: 'Base deck created with {n} cards. Finish it in the builder.',
  lojaAvulsasTitulo: 'Single cards',
  desejadaMarcar: 'Mark as wanted',
  desejadaDesmarcar: 'Unmark wanted',
  desejadaAutomatica: 'Wanted: missing from one of your decks',
  favoritar: 'Protect', desfavoritar: 'Unprotect',
  favorita: 'Protected',
  soDesejadas: 'Wanted only',
  soProtegidas: 'Protected only',
  logCondicaoPrevenida: '{carta} was not affected by {condicao}.',
});
Object.assign(STRINGS.es, {
  version: 'v0.13.2',
  cartasPrincipais: 'Cartas principales',
  nucleoArquetipo: 'Núcleo',
  ajusteArquetipo: 'Ajuste',
  posseNucleo: 'núcleo: {n}%',
  principaisFrequencia: 'en {n} de {total} listas',
  copiasRecomendadas: '{n} copia(s) en la baraja',
  montarDeckBase: 'Montar baraja base con lo que ya tengo',
  deckBaseNome: 'Base — {arquetipo}',
  deckBaseCriado: 'Baraja base creada con {n} cartas. Complétala en el constructor.',
  lojaAvulsasTitulo: 'Cartas sueltas',
  desejadaMarcar: 'Marcar como deseada',
  desejadaDesmarcar: 'Desmarcar deseada',
  desejadaAutomatica: 'Deseada: falta en una baraja tuya',
  favoritar: 'Proteger', desfavoritar: 'Desproteger',
  favorita: 'Protegida',
  soDesejadas: 'Solo deseadas',
  soProtegidas: 'Solo protegidas',
  logCondicaoPrevenida: '{carta} no fue afectado por {condicao}.',
});
Object.assign(STRINGS.fr, {
  version: 'v0.13.2',
  cartasPrincipais: 'Cartes principales',
  nucleoArquetipo: 'Noyau',
  ajusteArquetipo: 'Ajustement',
  posseNucleo: 'noyau : {n} %',
  principaisFrequencia: 'dans {n} listes sur {total}',
  copiasRecomendadas: '{n} exemplaire(s) dans le deck',
  montarDeckBase: 'Monter un deck de base avec ce que j’ai',
  deckBaseNome: 'Base — {arquetipo}',
  deckBaseCriado: 'Deck de base créé avec {n} cartes. Complétez-le dans le constructeur.',
  lojaAvulsasTitulo: 'Cartes à l’unité',
  desejadaMarcar: 'Marquer comme recherchée',
  desejadaDesmarcar: 'Retirer des recherchées',
  desejadaAutomatica: 'Recherchée : manquante dans un de vos decks',
  favoritar: 'Protéger', desfavoritar: 'Déprotéger',
  favorita: 'Protégée',
  soDesejadas: 'Recherchées seulement',
  soProtegidas: 'Protégées seulement',
  logCondicaoPrevenida: "{carta} n'a pas été affecté par {condicao}.",
});
Object.assign(STRINGS.de, {
  version: 'v0.13.2',
  cartasPrincipais: 'Kernkarten',
  nucleoArquetipo: 'Kern',
  ajusteArquetipo: 'Anpassung',
  posseNucleo: 'Kern: {n}%',
  principaisFrequencia: 'in {n} von {total} Listen',
  copiasRecomendadas: '{n} Exemplar(e) im Deck',
  montarDeckBase: 'Basisdeck aus dem bauen, was ich habe',
  deckBaseNome: 'Basis — {arquetipo}',
  deckBaseCriado: 'Basisdeck mit {n} Karten erstellt. Vervollständige es im Deckbau.',
  lojaAvulsasTitulo: 'Einzelkarten',
  desejadaMarcar: 'Als gesucht markieren',
  desejadaDesmarcar: 'Gesucht-Markierung entfernen',
  desejadaAutomatica: 'Gesucht: fehlt in einem deiner Decks',
  favoritar: 'Schützen', desfavoritar: 'Schutz entfernen',
  favorita: 'Geschützt',
  soDesejadas: 'Nur gesuchte',
  soProtegidas: 'Nur geschützte',
  logCondicaoPrevenida: '{carta} wurde nicht von {condicao} betroffen.',
});
Object.assign(STRINGS.it, {
  version: 'v0.13.2',
  cartasPrincipais: 'Carte principali',
  nucleoArquetipo: 'Nucleo',
  ajusteArquetipo: 'Aggiustamento',
  posseNucleo: 'nucleo: {n}%',
  principaisFrequencia: 'in {n} liste su {total}',
  copiasRecomendadas: '{n} copia/e nel mazzo',
  montarDeckBase: 'Monta un mazzo base con ciò che ho',
  deckBaseNome: 'Base — {arquetipo}',
  deckBaseCriado: 'Mazzo base creato con {n} carte. Completalo nel costruttore.',
  lojaAvulsasTitulo: 'Carte singole',
  desejadaMarcar: 'Segna come desiderata',
  desejadaDesmarcar: 'Togli dalle desiderate',
  desejadaAutomatica: 'Desiderata: manca in un tuo mazzo',
  favoritar: 'Proteggi', desfavoritar: 'Togli protezione',
  favorita: 'Protetta',
  soDesejadas: 'Solo desiderate',
  soProtegidas: 'Solo protette',
  logCondicaoPrevenida: '{carta} non è stato colpito da {condicao}.',
});

// v0.13.2: proteger todas as não-excedentes de uma vez.
Object.assign(STRINGS['pt-BR'], {
  protegerNaoExcedentes: 'Proteger não-excedentes',
  confirmarProtegerNaoExcedentes: 'Proteger {n} carta(s) sem excedente? As excedentes continuam vendáveis e trocáveis.',
  naoExcedentesProtegidas: '{n} carta(s) protegida(s).',
  semNaoExcedentesProteger: 'Nenhuma carta nova para proteger.',
});
Object.assign(STRINGS.en, {
  protegerNaoExcedentes: 'Protect non-surplus',
  confirmarProtegerNaoExcedentes: 'Protect {n} card(s) with no surplus? Surplus copies stay sellable and tradable.',
  naoExcedentesProtegidas: '{n} card(s) protected.',
  semNaoExcedentesProteger: 'No new cards to protect.',
});
Object.assign(STRINGS.es, {
  protegerNaoExcedentes: 'Proteger no excedentes',
  confirmarProtegerNaoExcedentes: '¿Proteger {n} carta(s) sin excedente? Las excedentes siguen vendibles e intercambiables.',
  naoExcedentesProtegidas: '{n} carta(s) protegida(s).',
  semNaoExcedentesProteger: 'Ninguna carta nueva para proteger.',
});
Object.assign(STRINGS.fr, {
  protegerNaoExcedentes: 'Protéger les non-excédentaires',
  confirmarProtegerNaoExcedentes: 'Protéger {n} carte(s) sans excédent ? Les excédentaires restent vendables et échangeables.',
  naoExcedentesProtegidas: '{n} carte(s) protégée(s).',
  semNaoExcedentesProteger: 'Aucune nouvelle carte à protéger.',
});
Object.assign(STRINGS.de, {
  protegerNaoExcedentes: 'Nicht-Überschuss schützen',
  confirmarProtegerNaoExcedentes: '{n} Karte(n) ohne Überschuss schützen? Überschuss bleibt verkauf- und tauschbar.',
  naoExcedentesProtegidas: '{n} Karte(n) geschützt.',
  semNaoExcedentesProteger: 'Keine neuen Karten zu schützen.',
});
Object.assign(STRINGS.it, {
  protegerNaoExcedentes: 'Proteggi le non eccedenti',
  confirmarProtegerNaoExcedentes: 'Proteggere {n} carta/e senza eccedenza? Le eccedenti restano vendibili e scambiabili.',
  naoExcedentesProtegidas: '{n} carta/e protetta/e.',
  semNaoExcedentesProteger: 'Nessuna nuova carta da proteggere.',
});

// v0.13.3: menu do topo "Loja (x)" (antes "Abrir pacotes (x)").
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.13.3', abrirPacotes: 'Loja', abrirPacotesX: 'Loja ({n})',
  voltarBatalhar: 'Voltar para Batalhar',
});
Object.assign(STRINGS.en, {
  version: 'v0.13.3', abrirPacotes: 'Shop', abrirPacotesX: 'Shop ({n})',
  voltarBatalhar: 'Back to Battle',
});
Object.assign(STRINGS.es, {
  version: 'v0.13.3', abrirPacotes: 'Tienda', abrirPacotesX: 'Tienda ({n})',
  voltarBatalhar: 'Volver a Batallar',
});
Object.assign(STRINGS.fr, {
  version: 'v0.13.3', abrirPacotes: 'Boutique', abrirPacotesX: 'Boutique ({n})',
  voltarBatalhar: 'Retour à Combattre',
});
Object.assign(STRINGS.de, {
  version: 'v0.13.3', abrirPacotes: 'Shop', abrirPacotesX: 'Shop ({n})',
  voltarBatalhar: 'Zurück zu Kämpfen',
});
Object.assign(STRINGS.it, {
  version: 'v0.13.3', abrirPacotes: 'Negozio', abrirPacotesX: 'Negozio ({n})',
  voltarBatalhar: 'Torna a Combattere',
});

// v0.14.0: rival com três decks (Favorito/Modular/Competitivo).
// Só a aba do Rival mostra qual deck ele está usando — nenhum aviso
// de troca em outro lugar. (Versão nova leva o terceiro número 0.)
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.14.0',
});
Object.assign(STRINGS.en, {
  version: 'v0.14.0',
});
Object.assign(STRINGS.es, {
  version: 'v0.14.0',
});
Object.assign(STRINGS.fr, {
  version: 'v0.14.0',
});
Object.assign(STRINGS.de, {
  version: 'v0.14.0',
});
Object.assign(STRINGS.it, {
  version: 'v0.14.0',
});

// v0.14.1: página da loja sem título geral — "Cartas avulsas"
// (lojaAvulsasTitulo) no topo e "Pacotes" (pacotesTitulo, texto de
// sempre) só acima da lista de pacotes. Só a versão muda aqui.
Object.assign(STRINGS['pt-BR'], { version: 'v0.14.1' });
Object.assign(STRINGS.en, { version: 'v0.14.1' });
Object.assign(STRINGS.es, { version: 'v0.14.1' });
Object.assign(STRINGS.fr, { version: 'v0.14.1' });
Object.assign(STRINGS.de, { version: 'v0.14.1' });
Object.assign(STRINGS.it, { version: 'v0.14.1' });

// v0.14.1: indicador enquanto o deck do rival reavalia na aba dele.
Object.assign(STRINGS['pt-BR'], {
  rivalAtualizandoDeck: 'Atualizando o deck do rival…',
});
Object.assign(STRINGS.en, {
  rivalAtualizandoDeck: "Updating the rival's deck…",
});
Object.assign(STRINGS.es, {
  rivalAtualizandoDeck: 'Actualizando la baraja del rival…',
});
Object.assign(STRINGS.fr, {
  rivalAtualizandoDeck: 'Mise à jour du deck du rival…',
});
Object.assign(STRINGS.de, {
  rivalAtualizandoDeck: 'Deck des Rivalen wird aktualisiert…',
});
Object.assign(STRINGS.it, {
  rivalAtualizandoDeck: 'Aggiornamento del mazzo del rivale…',
});

// v0.14.3: checkup do Adormecido com moeda visível no registro
// (cara acorda, coroa continua dormindo) + auditoria de todos os
// status. Texto novo: registro de continuar dormindo, 6 línguas.
Object.assign(STRINGS['pt-BR'], { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} continua adormecido.' });
Object.assign(STRINGS.en, { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} is still Asleep.' });
Object.assign(STRINGS.es, { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} sigue dormido.' });
Object.assign(STRINGS.fr, { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} reste endormi.' });
Object.assign(STRINGS.de, { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} schläft weiterhin.' });
Object.assign(STRINGS.it, { version: 'v0.14.3',
  logContinuaAdormecido: '{carta} resta addormentato.' });

// v0.14.5: Busca do Brock com alternativas (2 Básicos ou 1
// Evolução) + Doce Raro só com alvo válido. Texto novo:
// escolhaBrock nas 6 línguas (junto de escolhaBusca).
Object.assign(STRINGS['pt-BR'], { version: 'v0.14.5' });
Object.assign(STRINGS.en, { version: 'v0.14.5' });
Object.assign(STRINGS.es, { version: 'v0.14.5' });
Object.assign(STRINGS.fr, { version: 'v0.14.5' });
Object.assign(STRINGS.de, { version: 'v0.14.5' });
Object.assign(STRINGS.it, { version: 'v0.14.5' });

// v0.15.0 — PokéTCGuin: nome novo, home-ponte, capa do deck,
// PWA ("Jogar como aplicativo" + "Instalar"), tela "Vire seu
// celular" e registro retrátil no celular. Só texto novo nas
// 6 línguas; o resto reaproveita as chaves de sempre.
Object.assign(STRINGS['pt-BR'], {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} cartas na coleção',
  atalhoHistoricoSub: 'Suas partidas',
  atalhoDecksSub: 'Montar e editar',
  atalhoColecaoSub: 'Suas cartas',
  atalhoLojaSub: 'Pacotes e avulsas',
  atalhoCompetitivosSub: 'Listas reais',
  atalhoRivalSub: 'Ver o deck dele',
  meuDeck: 'Meu deck',
  editarDeckTitulo: 'Editar deck',
  nomeDoBaralho: 'Nome do baralho',
  cartaDeCapa: 'Carta de capa',
  salvar: 'Salvar',
  jogarComoAplicativo: 'Jogar como aplicativo',
  instalar: 'Instalar',
  vireCelular: 'Vire seu celular',
  telaCheia: 'Tela cheia',
  abrirRegistro: 'Abrir registro',
  fecharRegistro: 'Fechar registro',
});
Object.assign(STRINGS.en, {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} cards in your collection',
  atalhoHistoricoSub: 'Your matches',
  atalhoDecksSub: 'Build and edit',
  atalhoColecaoSub: 'Your cards',
  atalhoLojaSub: 'Packs and singles',
  atalhoCompetitivosSub: 'Real decklists',
  atalhoRivalSub: "See his deck",
  meuDeck: 'My deck',
  editarDeckTitulo: 'Edit deck',
  nomeDoBaralho: 'Deck name',
  cartaDeCapa: 'Cover card',
  salvar: 'Save',
  jogarComoAplicativo: 'Play as an app',
  instalar: 'Install',
  vireCelular: 'Turn your phone',
  telaCheia: 'Full screen',
  abrirRegistro: 'Open log',
  fecharRegistro: 'Close log',
});
Object.assign(STRINGS.es, {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} cartas en tu colección',
  atalhoHistoricoSub: 'Tus partidas',
  atalhoDecksSub: 'Crear y editar',
  atalhoColecaoSub: 'Tus cartas',
  atalhoLojaSub: 'Sobres y cartas sueltas',
  atalhoCompetitivosSub: 'Listas reales',
  atalhoRivalSub: 'Ver su baraja',
  meuDeck: 'Mi baraja',
  editarDeckTitulo: 'Editar baraja',
  nomeDoBaralho: 'Nombre de la baraja',
  cartaDeCapa: 'Carta de portada',
  salvar: 'Guardar',
  jogarComoAplicativo: 'Jugar como aplicación',
  instalar: 'Instalar',
  vireCelular: 'Gira tu celular',
  telaCheia: 'Pantalla completa',
  abrirRegistro: 'Abrir registro',
  fecharRegistro: 'Cerrar registro',
});
Object.assign(STRINGS.fr, {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} cartes dans ta collection',
  atalhoHistoricoSub: 'Tes parties',
  atalhoDecksSub: 'Créer et modifier',
  atalhoColecaoSub: 'Tes cartes',
  atalhoLojaSub: 'Boosters et cartes à l’unité',
  atalhoCompetitivosSub: 'Listes réelles',
  atalhoRivalSub: 'Voir son deck',
  meuDeck: 'Mon deck',
  editarDeckTitulo: 'Modifier le deck',
  nomeDoBaralho: 'Nom du deck',
  cartaDeCapa: 'Carte de couverture',
  salvar: 'Enregistrer',
  jogarComoAplicativo: 'Jouer comme une application',
  instalar: 'Installer',
  vireCelular: 'Tourne ton téléphone',
  telaCheia: 'Plein écran',
  abrirRegistro: 'Ouvrir le journal',
  fecharRegistro: 'Fermer le journal',
});
Object.assign(STRINGS.de, {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} Karten in deiner Sammlung',
  atalhoHistoricoSub: 'Deine Spiele',
  atalhoDecksSub: 'Bauen und bearbeiten',
  atalhoColecaoSub: 'Deine Karten',
  atalhoLojaSub: 'Booster und Einzelkarten',
  atalhoCompetitivosSub: 'Echte Listen',
  atalhoRivalSub: 'Sein Deck ansehen',
  meuDeck: 'Mein Deck',
  editarDeckTitulo: 'Deck bearbeiten',
  nomeDoBaralho: 'Deckname',
  cartaDeCapa: 'Titelkarte',
  salvar: 'Speichern',
  jogarComoAplicativo: 'Als App spielen',
  instalar: 'Installieren',
  vireCelular: 'Dreh dein Handy',
  telaCheia: 'Vollbild',
  abrirRegistro: 'Protokoll öffnen',
  fecharRegistro: 'Protokoll schließen',
});
Object.assign(STRINGS.it, {
  version: 'v0.15.0', appTitle: 'PokéTCGuin',
  cartasNaColecao: '{n} carte nella tua collezione',
  atalhoHistoricoSub: 'Le tue partite',
  atalhoDecksSub: 'Crea e modifica',
  atalhoColecaoSub: 'Le tue carte',
  atalhoLojaSub: 'Buste e carte singole',
  atalhoCompetitivosSub: 'Liste reali',
  atalhoRivalSub: 'Vedi il suo mazzo',
  meuDeck: 'Il mio mazzo',
  editarDeckTitulo: 'Modifica mazzo',
  nomeDoBaralho: 'Nome del mazzo',
  cartaDeCapa: 'Carta di copertina',
  salvar: 'Salva',
  jogarComoAplicativo: 'Gioca come app',
  instalar: 'Installa',
  vireCelular: 'Ruota il telefono',
  telaCheia: 'Schermo intero',
  abrirRegistro: 'Apri registro',
  fecharRegistro: 'Chiudi registro',
});

// v0.15.1: correções dos prints (fundo estático, barra do topo
// sem rolagem, decks competitivos sem duplicar, batalha mobile
// sem faixa inferior). Nenhum texto novo — só a versão.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.1' });
}

// v0.15.2: pop-ups da batalha só com título curto (sem parágrafo),
// botão do pop-up no lugar do Encerrar turno, fim de partida só
// com o resultado e recompensas no Registro. Textos novos nas 6
// línguas: título da preparação, títulos curtos de duas escolhas
// e a linha do motivo do fim no Registro.
Object.assign(STRINGS['pt-BR'], {
  preparacaoTitulo: 'Preparação',
  trocarAtivoTitulo: 'Troque o Pokémon Ativo',
  descartarBancoTitulo: 'Descarte um Pokémon do Banco',
  logMotivoFim: 'Fim da partida: {motivo}.',
});
Object.assign(STRINGS.en, {
  preparacaoTitulo: 'Setup',
  trocarAtivoTitulo: 'Switch the Active Pokémon',
  descartarBancoTitulo: 'Discard a Benched Pokémon',
  logMotivoFim: 'Battle ended: {motivo}.',
});
Object.assign(STRINGS.es, {
  preparacaoTitulo: 'Preparación',
  trocarAtivoTitulo: 'Cambia el Pokémon Activo',
  descartarBancoTitulo: 'Descarta un Pokémon de la Banca',
  logMotivoFim: 'Fin de la batalla: {motivo}.',
});
Object.assign(STRINGS.fr, {
  preparacaoTitulo: 'Préparation',
  trocarAtivoTitulo: 'Changez le Pokémon Actif',
  descartarBancoTitulo: 'Défaussez un Pokémon du Banc',
  logMotivoFim: 'Fin du combat : {motivo}.',
});
Object.assign(STRINGS.de, {
  preparacaoTitulo: 'Vorbereitung',
  trocarAtivoTitulo: 'Aktives Pokémon wechseln',
  descartarBancoTitulo: 'Lege ein Pokémon von der Bank ab',
  logMotivoFim: 'Kampf beendet: {motivo}.',
});
Object.assign(STRINGS.it, {
  preparacaoTitulo: 'Preparazione',
  trocarAtivoTitulo: 'Cambia il Pokémon Attivo',
  descartarBancoTitulo: 'Scarta un Pokémon dalla Panchina',
  logMotivoFim: 'Fine della battaglia: {motivo}.',
});
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.2' });
}

// v0.15.3: botões dos pop-ups centrais de volta p/ dentro do
// pop-up (Confirmar/Ver a mesa, Voltar à escolha, Cancelar); a
// troca pelo Encerrar turno vale só p/ os do topo. Nenhum texto
// novo — só a versão, nas 6 línguas.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.3' });
}

// v0.15.4: barra do topo em uma linha só (logo, menus, moedas e
// engrenagem), compactando por largura sem quebrar, rolar ou
// cortar item. Nenhum texto novo — só a versão, nas 6 línguas.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.4' });
}

// v0.15.5: barra do topo restaurada à v0.15.0 (uma linha, menu
// deslizando na horizontal) + rodinha do mouse sobre o menu
// rolando de lado. Nenhum texto novo — só a versão, nas 6 línguas.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.5' });
}

// v0.15.6: home no celular sem corte (faixa azul/nome da carreira
// inteiros) e versão embaixo da parte escrita do logo, liberando
// largura p/ o menu. Nenhum texto novo — só a versão, nas 6 línguas.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.6' });
}

// v0.15.7: construtor utilizável no celular deitado (filtros
// recolhíveis e painel do deck em gaveta) + preparação exigindo o
// Ativo antes do Banco. Texto novo nas 6 línguas: botão Filtros.
// (O título "Escolha seu Pokémon Ativo" saiu na v0.16.3: o banner
// inicial mantém só quem começa.)
Object.assign(STRINGS['pt-BR'], {
  filtros: 'Filtros',
});
Object.assign(STRINGS.en, {
  filtros: 'Filters',
});
Object.assign(STRINGS.es, {
  filtros: 'Filtros',
});
Object.assign(STRINGS.fr, {
  filtros: 'Filtres',
});
Object.assign(STRINGS.de, {
  filtros: 'Filter',
});
Object.assign(STRINGS.it, {
  filtros: 'Filtri',
});
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.7' });
}

// v0.15.8: mão do jogador em tamanho cheio por muito mais cartas
// (largura inteira da parte de baixo, leque apertando antes de
// encolher) e deck/descarte um pouco mais altos. Nenhum texto
// novo — só a versão, nas 6 línguas.
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.15.8' });
}

// v0.15.9: Rede Grande de Arrasto em seleção única com limites
// independentes por grupo (Pokémon/Energia Básica), sem "quer
// usar este efeito?" antes da seleção — e a mesma correção nas
// cartas parecidas (Drayton, Dawn, Colress, Hilda, Larry, Caixa
// Secreta, Max Rod, Dialga, Stoutland, Kingdra ex, Glass Trumpet
// e anexos opcionais de Energia com Pular). Textos novos nas 6
// línguas: título curto da escolha por grupos, contador por
// grupo, título de embaralhar do descarte e rótulos dos grupos.
Object.assign(STRINGS['pt-BR'], {
  escolhaGruposTitulo: 'Escolha as cartas:',
  escolhaEmbaralharDescarte: 'Escolha para embaralhar no deck:',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Energia Básica',
  grupoEnergia: 'Energia', grupoTreinador: 'Treinador',
  grupoBasico: 'Básico', grupoEvolucao: 'Evolução',
  grupoEstagio1: 'Estágio 1', grupoEstagio2: 'Estágio 2',
  grupoItem: 'Item', grupoFerramenta: 'Ferramenta',
  grupoApoiador: 'Apoiador', grupoEstadio: 'Estádio',
});
Object.assign(STRINGS.en, {
  escolhaGruposTitulo: 'Choose cards:',
  escolhaEmbaralharDescarte: 'Choose cards to shuffle into your deck:',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Basic Energy',
  grupoEnergia: 'Energy', grupoTreinador: 'Trainer',
  grupoBasico: 'Basic', grupoEvolucao: 'Evolution',
  grupoEstagio1: 'Stage 1', grupoEstagio2: 'Stage 2',
  grupoItem: 'Item', grupoFerramenta: 'Tool',
  grupoApoiador: 'Supporter', grupoEstadio: 'Stadium',
});
Object.assign(STRINGS.es, {
  escolhaGruposTitulo: 'Elige las cartas:',
  escolhaEmbaralharDescarte: 'Elige para barajar en tu baraja:',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Energía Básica',
  grupoEnergia: 'Energía', grupoTreinador: 'Entrenador',
  grupoBasico: 'Básico', grupoEvolucao: 'Evolución',
  grupoEstagio1: 'Fase 1', grupoEstagio2: 'Fase 2',
  grupoItem: 'Objeto', grupoFerramenta: 'Herramienta',
  grupoApoiador: 'Partidario', grupoEstadio: 'Estadio',
});
Object.assign(STRINGS.fr, {
  escolhaGruposTitulo: 'Choisissez les cartes :',
  escolhaEmbaralharDescarte: 'Choisissez à mélanger dans votre deck :',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Énergie de Base',
  grupoEnergia: 'Énergie', grupoTreinador: 'Dresseur',
  grupoBasico: 'Base', grupoEvolucao: 'Évolution',
  grupoEstagio1: 'Niveau 1', grupoEstagio2: 'Niveau 2',
  grupoItem: 'Objet', grupoFerramenta: 'Outil',
  grupoApoiador: 'Supporter', grupoEstadio: 'Stade',
});
Object.assign(STRINGS.de, {
  escolhaGruposTitulo: 'Wähle die Karten:',
  escolhaEmbaralharDescarte: 'Wähle zum Zurückmischen ins Deck:',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Basis-Energie',
  grupoEnergia: 'Energie', grupoTreinador: 'Trainer',
  grupoBasico: 'Basis', grupoEvolucao: 'Entwicklung',
  grupoEstagio1: 'Phase 1', grupoEstagio2: 'Phase 2',
  grupoItem: 'Item', grupoFerramenta: 'Werkzeug',
  grupoApoiador: 'Unterstützer', grupoEstadio: 'Stadion',
});
Object.assign(STRINGS.it, {
  escolhaGruposTitulo: 'Scegli le carte:',
  escolhaEmbaralharDescarte: 'Scegli da rimescolare nel mazzo:',
  contadorGrupo: '{rotulo} {n}/{max}',
  grupoPokemon: 'Pokémon', grupoEnergiaBasica: 'Energia Base',
  grupoEnergia: 'Energia', grupoTreinador: 'Allenatore',
  grupoBasico: 'Base', grupoEvolucao: 'Evoluzione',
  grupoEstagio1: 'Fase 1', grupoEstagio2: 'Fase 2',
  grupoItem: 'Strumento', grupoFerramenta: 'Attrezzo',
  grupoApoiador: 'Aiuto', grupoEstadio: 'Stadio',
});
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.17.4' });
}

// v0.16.1: scroll preservado nos redesenhos da mesma tela, modal
// abrindo no topo e nomes da batalha no canto esquerdo. Nenhum
// texto novo de interface — só a versão, nas 6 línguas.

// v0.16.0: nomes dos jogadores junto ao marcador de turno e IA
// aleatória/especialista/Nivelado com nome de personagem sorteado
// da lista editável jogo/nomes-ia.txt (sem entregar o tipo).
// Nenhum texto novo de interface — só a versão, nas 6 línguas.

// v0.16.0 (prints do Guinsilva): botão só "Testar Deck" (sem
// "(Teste sem recompensa)" nem texto longo quando incompleto) e
// qualquer status que impede usar o deck vira só "Deck inválido"
// (deckNaoJogavel mantido como chave, já com o texto curto).
// Expandido continua só o "E" azul, sem mensagem de inválido.
Object.assign(STRINGS['pt-BR'], {
  testarIA: 'Testar Deck', testarIAIncompleto: 'Testar Deck',
  deckNaoJogavel: 'Deck inválido',
  duplicarQualDeck: 'Duplicar qual deck?',
});
Object.assign(STRINGS.en, {
  testarIA: 'Test Deck', testarIAIncompleto: 'Test Deck',
  deckNaoJogavel: 'Invalid deck',
  duplicarQualDeck: 'Duplicate which deck?',
});
Object.assign(STRINGS.es, {
  testarIA: 'Probar mazo', testarIAIncompleto: 'Probar mazo',
  deckNaoJogavel: 'Baraja no válida',
  duplicarQualDeck: '¿Duplicar qué mazo?',
});
Object.assign(STRINGS.fr, {
  testarIA: 'Tester le deck', testarIAIncompleto: 'Tester le deck',
  deckNaoJogavel: 'Deck invalide',
  duplicarQualDeck: 'Dupliquer quel deck ?',
});
Object.assign(STRINGS.de, {
  testarIA: 'Deck testen', testarIAIncompleto: 'Deck testen',
  deckNaoJogavel: 'Ungültiges Deck',
  duplicarQualDeck: 'Welches Deck duplizieren?',
});
Object.assign(STRINGS.it, {
  testarIA: 'Prova mazzo', testarIAIncompleto: 'Prova mazzo',
  deckNaoJogavel: 'Mazzo non valido',
  duplicarQualDeck: 'Duplicare quale mazzo?',
});

// v0.16.3: Auto-deck — botão na lista de decks, escolha dos
// elementos, selo Auto, leitura somente-leitura e Atualizar deck
// (remonta com a coleção atual). Textos curtos, nas 6 línguas.
Object.assign(STRINGS['pt-BR'], {
  autoDeck: 'Auto-deck', seloAuto: 'Auto',
  autoDeckTitulo: 'Auto-deck: escolha os elementos',
  autoDeckRecomendado: 'Recomendado',
  autoDeckRecomendadoDescricao: 'Monta o melhor deck com as cartas que você tem: seu tipo mais forte ou o deck competitivo que você já tem quase inteiro, completando o que falta com suas cartas.',
  autoDeckOuElementos: 'Ou escolha os elementos:',
  autoDeckRecomendadoNome: 'Recomendado: {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Vai montar: {arquetipo} — você já tem {percentual}% dele e o resto é completado com suas cartas.',
  autoDeckRecomendadoPreviaTipo: 'Vai montar: deck de {tipos}, seu tipo mais forte com as cartas que você tem.',
  autoDeckRecomendadoSemDeck: 'Ainda não dá para montar um deck recomendado com suas cartas neste formato. Abra mais pacotes ou troque o formato.',
  autoDeckMontar: 'Montar deck',
  autoDeckNome: 'Auto-deck {tipos}',
  autoDeckAtualizar: 'Atualizar deck',
  autoDeckAtualizado: 'Auto-deck atualizado.',
  autoDeckCriado: 'Auto-deck criado.',
  novoDeckTitulo: 'Novo deck: escolha os elementos',
  autoDeckGerado: 'Deck gerado.',
  verDeckAuto: 'Ver',
  tipo_Fairy: 'Fada',
});
Object.assign(STRINGS.en, {
  autoDeck: 'Auto-deck', seloAuto: 'Auto',
  autoDeckTitulo: 'Auto-deck: choose the types',
  autoDeckRecomendado: 'Recommended',
  autoDeckRecomendadoDescricao: 'Builds the best deck from the cards you own: your strongest type or the competitive deck you almost own, filling the gaps with your cards.',
  autoDeckOuElementos: 'Or choose the types:',
  autoDeckRecomendadoNome: 'Recommended: {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Will build: {arquetipo} — you already own {percentual}% of it and the rest is filled with your cards.',
  autoDeckRecomendadoPreviaTipo: 'Will build: a {tipos} deck, your strongest type with the cards you own.',
  autoDeckRecomendadoSemDeck: 'A recommended deck cannot be built from your cards in this format yet. Open more packs or switch the format.',
  autoDeckMontar: 'Build deck',
  autoDeckNome: 'Auto-deck {tipos}',
  autoDeckAtualizar: 'Update deck',
  autoDeckAtualizado: 'Auto-deck updated.',
  autoDeckCriado: 'Auto-deck created.',
  novoDeckTitulo: 'New deck: choose the types',
  autoDeckGerado: 'Deck generated.',
  verDeckAuto: 'View',
  tipo_Fairy: 'Fairy',
});
Object.assign(STRINGS.es, {
  autoDeck: 'Mazo automático', seloAuto: 'Auto',
  autoDeckTitulo: 'Mazo automático: elige los tipos',
  autoDeckRecomendado: 'Recomendado',
  autoDeckRecomendadoDescricao: 'Crea el mejor mazo con las cartas que tienes: tu tipo más fuerte o el mazo competitivo que ya tienes casi entero, completando lo que falta con tus cartas.',
  autoDeckOuElementos: 'O elige los tipos:',
  autoDeckRecomendadoNome: 'Recomendado: {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Va a crear: {arquetipo} — ya tienes el {percentual}% y el resto se completa con tus cartas.',
  autoDeckRecomendadoPreviaTipo: 'Va a crear: mazo de {tipos}, tu tipo más fuerte con las cartas que tienes.',
  autoDeckRecomendadoSemDeck: 'Todavía no se puede crear un mazo recomendado con tus cartas en este formato. Abre más sobres o cambia el formato.',
  autoDeckMontar: 'Crear mazo',
  autoDeckNome: 'Mazo automático {tipos}',
  autoDeckAtualizar: 'Actualizar mazo',
  autoDeckAtualizado: 'Mazo automático actualizado.',
  autoDeckCriado: 'Mazo automático creado.',
  novoDeckTitulo: 'Mazo nuevo: elige los tipos',
  autoDeckGerado: 'Mazo generado.',
  verDeckAuto: 'Ver',
  tipo_Fairy: 'Hada',
});
Object.assign(STRINGS.fr, {
  autoDeck: 'Deck auto', seloAuto: 'Auto',
  autoDeckTitulo: 'Deck auto : choisissez les types',
  autoDeckRecomendado: 'Recommandé',
  autoDeckRecomendadoDescricao: 'Crée le meilleur deck avec vos cartes : votre type le plus fort ou le deck compétitif que vous avez presque en entier, en complétant avec vos cartes.',
  autoDeckOuElementos: 'Ou choisissez les types :',
  autoDeckRecomendadoNome: 'Recommandé : {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Va créer : {arquetipo} — vous en avez déjà {percentual} % et le reste est complété avec vos cartes.',
  autoDeckRecomendadoPreviaTipo: 'Va créer : deck {tipos}, votre type le plus fort avec vos cartes.',
  autoDeckRecomendadoSemDeck: 'Impossible de créer un deck recommandé avec vos cartes dans ce format pour le moment. Ouvrez plus de boosters ou changez de format.',
  autoDeckMontar: 'Créer le deck',
  autoDeckNome: 'Deck auto {tipos}',
  autoDeckAtualizar: 'Mettre à jour',
  autoDeckAtualizado: 'Deck auto mis à jour.',
  autoDeckCriado: 'Deck auto créé.',
  novoDeckTitulo: 'Nouveau deck : choisissez les types',
  autoDeckGerado: 'Deck généré.',
  verDeckAuto: 'Voir',
  tipo_Fairy: 'Fée',
});
Object.assign(STRINGS.de, {
  autoDeck: 'Auto-Deck', seloAuto: 'Auto',
  autoDeckTitulo: 'Auto-Deck: Typen wählen',
  autoDeckRecomendado: 'Empfohlen',
  autoDeckRecomendadoDescricao: 'Baut das beste Deck aus deinen Karten: deinen stärksten Typ oder das Wettbewerbsdeck, das du fast komplett hast, und füllt den Rest mit deinen Karten.',
  autoDeckOuElementos: 'Oder wähle die Typen:',
  autoDeckRecomendadoNome: 'Empfohlen: {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Wird gebaut: {arquetipo} — du hast schon {percentual} % davon, der Rest wird mit deinen Karten gefüllt.',
  autoDeckRecomendadoPreviaTipo: 'Wird gebaut: {tipos}-Deck, dein stärkster Typ mit deinen Karten.',
  autoDeckRecomendadoSemDeck: 'Mit deinen Karten lässt sich in diesem Format noch kein empfohlenes Deck bauen. Öffne mehr Booster oder wechsle das Format.',
  autoDeckMontar: 'Deck bauen',
  autoDeckNome: 'Auto-Deck {tipos}',
  autoDeckAtualizar: 'Deck aktualisieren',
  autoDeckAtualizado: 'Auto-Deck aktualisiert.',
  autoDeckCriado: 'Auto-Deck erstellt.',
  novoDeckTitulo: 'Neues Deck: Typen wählen',
  autoDeckGerado: 'Deck erzeugt.',
  verDeckAuto: 'Ansehen',
  tipo_Fairy: 'Fee',
});
Object.assign(STRINGS.it, {
  autoDeck: 'Mazzo automatico', seloAuto: 'Auto',
  autoDeckTitulo: 'Mazzo automatico: scegli i tipi',
  autoDeckRecomendado: 'Consigliato',
  autoDeckRecomendadoDescricao: 'Crea il mazzo migliore con le tue carte: il tuo tipo più forte o il mazzo competitivo che hai quasi intero, completando con le tue carte.',
  autoDeckOuElementos: 'Oppure scegli i tipi:',
  autoDeckRecomendadoNome: 'Consigliato: {detalhe}',
  autoDeckRecomendadoPreviaCompetitivo: 'Creerà: {arquetipo} — ne hai già il {percentual}% e il resto viene completato con le tue carte.',
  autoDeckRecomendadoPreviaTipo: 'Creerà: mazzo {tipos}, il tuo tipo più forte con le tue carte.',
  autoDeckRecomendadoSemDeck: 'Non è ancora possibile creare un mazzo consigliato con le tue carte in questo formato. Apri più bustine o cambia formato.',
  autoDeckMontar: 'Crea mazzo',
  autoDeckNome: 'Mazzo automatico {tipos}',
  autoDeckAtualizar: 'Aggiorna mazzo',
  autoDeckAtualizado: 'Mazzo automatico aggiornato.',
  autoDeckCriado: 'Mazzo automatico creato.',
  novoDeckTitulo: 'Nuovo mazzo: scegli i tipi',
  autoDeckGerado: 'Mazzo generato.',
  verDeckAuto: 'Vedi',
  tipo_Fairy: 'Folletto',
});

// v0.16.3: fim de partida em pop-up central (simulação aprovada
// dele) — só Vitória/Derrota/Desistência, Revanche/Sair dentro
// do pop-up, sem parágrafo; Registro aberto ao lado p/ rever os
// movimentos antes de sair. Textos curtos, nas 6 línguas.
Object.assign(STRINGS['pt-BR'], {
  fimVitoria: 'Vitória', fimDerrota: 'Derrota',
  fimDesistencia: 'Desistência', fimPartida: 'Fim da partida',
  sairFim: 'Sair', fechar: 'Fechar',
});
Object.assign(STRINGS.en, {
  fimVitoria: 'Victory', fimDerrota: 'Defeat',
  fimDesistencia: 'Concession', fimPartida: 'End of battle',
  sairFim: 'Exit', fechar: 'Close',
});
Object.assign(STRINGS.es, {
  fimVitoria: 'Victoria', fimDerrota: 'Derrota',
  fimDesistencia: 'Rendición', fimPartida: 'Fin de la partida',
  sairFim: 'Salir', fechar: 'Cerrar',
});
Object.assign(STRINGS.fr, {
  fimVitoria: 'Victoire', fimDerrota: 'Défaite',
  fimDesistencia: 'Abandon', fimPartida: 'Fin du combat',
  sairFim: 'Sortir', fechar: 'Fermer',
});
Object.assign(STRINGS.de, {
  fimVitoria: 'Sieg', fimDerrota: 'Niederlage',
  fimDesistencia: 'Aufgabe', fimPartida: 'Kampfende',
  sairFim: 'Beenden', fechar: 'Schließen',
});
Object.assign(STRINGS.it, {
  fimVitoria: 'Vittoria', fimDerrota: 'Sconfitta',
  fimDesistencia: 'Resa', fimPartida: 'Fine battaglia',
  sairFim: 'Esci', fechar: 'Chiudi',
});

// v0.16.3: Configurações por plataforma — bloco de janela/tela
// só no executável Windows (tamanho, tela cheia/maximizada ao
// abrir) e box de instalação PWA só na web instalável (convite
// do navegador ou instrução manual curta do Safari no iOS).
// Textos curtos, nas 6 línguas.
Object.assign(STRINGS['pt-BR'], {
  janelaTitulo: 'Janela',
  janelaTamanho: 'Tamanho da janela',
  janelaTelaCheiaAoAbrir: 'Abrir em tela cheia',
  janelaMaximizadaAoAbrir: 'Abrir maximizada',
  janelaSalva: 'Janela salva.',
  instalarIos: 'Toque em Compartilhar e em "Adicionar à Tela de Início".',
});
Object.assign(STRINGS.en, {
  janelaTitulo: 'Window',
  janelaTamanho: 'Window size',
  janelaTelaCheiaAoAbrir: 'Open in full screen',
  janelaMaximizadaAoAbrir: 'Open maximized',
  janelaSalva: 'Window saved.',
  instalarIos: 'Tap Share, then "Add to Home Screen".',
});
Object.assign(STRINGS.es, {
  janelaTitulo: 'Ventana',
  janelaTamanho: 'Tamaño de la ventana',
  janelaTelaCheiaAoAbrir: 'Abrir en pantalla completa',
  janelaMaximizadaAoAbrir: 'Abrir maximizada',
  janelaSalva: 'Ventana guardada.',
  instalarIos: 'Toca Compartir y "Añadir a pantalla de inicio".',
});
Object.assign(STRINGS.fr, {
  janelaTitulo: 'Fenêtre',
  janelaTamanho: 'Taille de la fenêtre',
  janelaTelaCheiaAoAbrir: 'Ouvrir en plein écran',
  janelaMaximizadaAoAbrir: 'Ouvrir maximisée',
  janelaSalva: 'Fenêtre enregistrée.',
  instalarIos: 'Touchez Partager, puis « Sur l’écran d’accueil ».',
});
Object.assign(STRINGS.de, {
  janelaTitulo: 'Fenster',
  janelaTamanho: 'Fenstergröße',
  janelaTelaCheiaAoAbrir: 'Im Vollbild öffnen',
  janelaMaximizadaAoAbrir: 'Maximiert öffnen',
  janelaSalva: 'Fenster gespeichert.',
  instalarIos: 'Tippe auf Teilen und dann auf „Zum Home-Bildschirm“.',
});
Object.assign(STRINGS.it, {
  janelaTitulo: 'Finestra',
  janelaTamanho: 'Dimensione della finestra',
  janelaTelaCheiaAoAbrir: 'Apri a schermo intero',
  janelaMaximizadaAoAbrir: 'Apri massimizzata',
  janelaSalva: 'Finestra salvata.',
  instalarIos: 'Tocca Condividi, poi "Aggiungi a Home".',
});

// Barra de filtros: opções de Categoria e Raridade na língua do
// usuário (valor interno continua o cru do catálogo inglês).
Object.assign(STRINGS['pt-BR'], {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Treinador',
  categoriaFiltro_Energy: 'Energia',
  raridadeFiltroCommon: 'Comum', raridadeFiltroUncommon: 'Incomum',
  raridadeFiltroRare: 'Rara', raridadeFiltroDoubleRare: 'Rara Dupla',
  raridadeFiltroUltraRare: 'Ultra Rara',
  raridadeFiltroIllustrationRare: 'Ilustração Rara',
  raridadeFiltroSpecialIllustrationRare: 'Ilustração Rara Especial',
  raridadeFiltroHyperRare: 'Hiper Rara',
  raridadeFiltroAceSpecRare: 'ACE SPEC Raro',
  raridadeFiltroMegaHyperRare: 'Mega Hiper Raro',
  raridadeFiltroBlackWhiteRare: 'Rara Preto e Branco',
  raridadeFiltroPromo: 'Promo',
});
Object.assign(STRINGS.en, {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Trainer',
  categoriaFiltro_Energy: 'Energy',
  raridadeFiltroCommon: 'Common', raridadeFiltroUncommon: 'Uncommon',
  raridadeFiltroRare: 'Rare', raridadeFiltroDoubleRare: 'Double Rare',
  raridadeFiltroUltraRare: 'Ultra Rare',
  raridadeFiltroIllustrationRare: 'Illustration Rare',
  raridadeFiltroSpecialIllustrationRare: 'Special Illustration Rare',
  raridadeFiltroHyperRare: 'Hyper Rare',
  raridadeFiltroAceSpecRare: 'ACE SPEC Rare',
  raridadeFiltroMegaHyperRare: 'Mega Hyper Rare',
  raridadeFiltroBlackWhiteRare: 'Black White Rare',
  raridadeFiltroPromo: 'Promo',
});
Object.assign(STRINGS.es, {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Entrenador',
  categoriaFiltro_Energy: 'Energía',
  raridadeFiltroCommon: 'Común', raridadeFiltroUncommon: 'Poco común',
  raridadeFiltroRare: 'Rara', raridadeFiltroDoubleRare: 'Rara Doble',
  raridadeFiltroUltraRare: 'Ultra Rara',
  raridadeFiltroIllustrationRare: 'Rara Ilustración',
  raridadeFiltroSpecialIllustrationRare: 'Rara Ilustración Especial',
  raridadeFiltroHyperRare: 'Rara Híper',
  raridadeFiltroAceSpecRare: 'Rara AS TÁCTICO',
  raridadeFiltroMegaHyperRare: 'Mega Hiper Rara',
  raridadeFiltroBlackWhiteRare: 'Rara Blanca y Negra',
  raridadeFiltroPromo: 'Promo',
});
Object.assign(STRINGS.fr, {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Dresseur',
  categoriaFiltro_Energy: 'Énergie',
  raridadeFiltroCommon: 'Commune', raridadeFiltroUncommon: 'Peu Commune',
  raridadeFiltroRare: 'Rare', raridadeFiltroDoubleRare: 'Double rare',
  raridadeFiltroUltraRare: 'Ultra Rare',
  raridadeFiltroIllustrationRare: 'Illustration rare',
  raridadeFiltroSpecialIllustrationRare: 'Illustration spéciale rare',
  raridadeFiltroHyperRare: 'Hyper rare',
  raridadeFiltroAceSpecRare: 'HIGH-TECH rare',
  raridadeFiltroMegaHyperRare: 'Méga Hyper Rare',
  raridadeFiltroBlackWhiteRare: 'Rare Noir Blanc',
  raridadeFiltroPromo: 'Promo',
});
Object.assign(STRINGS.de, {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Trainer',
  categoriaFiltro_Energy: 'Energie',
  raridadeFiltroCommon: 'Häufig', raridadeFiltroUncommon: 'Ungewöhnlich',
  raridadeFiltroRare: 'Selten', raridadeFiltroDoubleRare: 'Doppelselten',
  raridadeFiltroUltraRare: 'Ultra Selten',
  raridadeFiltroIllustrationRare: 'Selten, Illustration',
  raridadeFiltroSpecialIllustrationRare: 'Selten, besondere Illustration',
  raridadeFiltroHyperRare: 'Hyperselten',
  raridadeFiltroAceSpecRare: 'ASS-KLASSE',
  raridadeFiltroMegaHyperRare: 'Mega Hyper Selten',
  raridadeFiltroBlackWhiteRare: 'Schwarz-Weiß Selten',
  raridadeFiltroPromo: 'Promo',
});
Object.assign(STRINGS.it, {
  categoriaFiltro_Pokemon: 'Pokémon', categoriaFiltro_Trainer: 'Allenatore',
  categoriaFiltro_Energy: 'Energia',
  raridadeFiltroCommon: 'Comune', raridadeFiltroUncommon: 'Non comune',
  raridadeFiltroRare: 'Rara', raridadeFiltroDoubleRare: 'Rara doppia',
  raridadeFiltroUltraRare: 'Ultrarara',
  raridadeFiltroIllustrationRare: 'Rara illustrazione',
  raridadeFiltroSpecialIllustrationRare: 'Rara illustrazione speciale',
  raridadeFiltroHyperRare: 'Rara iper',
  raridadeFiltroAceSpecRare: 'rara ASSO TATTICO',
  raridadeFiltroMegaHyperRare: 'Mega Iper Raro',
  raridadeFiltroBlackWhiteRare: 'Rara Bianco e Nero',
  raridadeFiltroPromo: 'Promo',
});

// ---- escolha entre efeitos (Kieran e afins): botões com o rótulo
// real de cada opção, título curto, sem Sim/Não genérico ----
Object.assign(STRINGS['pt-BR'], {
  escolhaOpcoesTitulo: 'Escolha 1:',
  escolhaTrocarAtivo: 'Troque o seu Pokémon Ativo por 1 dos seus Pokémon no Banco.',
  escolhaDanoExtraExV: 'Durante este turno, os ataques usados pelos seus Pokémon causarão {n} pontos de dano a mais aos Pokémon ex Ativo e Pokémon V Ativo do seu oponente (antes de aplicar Fraqueza e Resistência).',
  escolhaCondicaoTitulo: 'Escolha a Condição Especial:',
  escolhaHpTitulo: 'Qual é o HP de {nome}?',
  escolhaContadoresTitulo: 'Quantos contadores colocar?',
  escolhaTipoEnergiaTitulo: 'Descartar Energia de qual tipo?',
});
Object.assign(STRINGS.en, {
  escolhaOpcoesTitulo: 'Choose 1:',
  escolhaTrocarAtivo: 'Switch your Active Pokémon with 1 of your Benched Pokémon.',
  escolhaDanoExtraExV: "During this turn, attacks used by your Pokémon do {n} more damage to your opponent's Active Pokémon ex and Active Pokémon V (before applying Weakness and Resistance).",
  escolhaCondicaoTitulo: 'Choose the Special Condition:',
  escolhaHpTitulo: "What is {nome}'s HP?",
  escolhaContadoresTitulo: 'How many counters to place?',
  escolhaTipoEnergiaTitulo: 'Discard Energy of which type?',
});
Object.assign(STRINGS.es, {
  escolhaOpcoesTitulo: 'Elige 1:',
  escolhaTrocarAtivo: 'Cambia tu Pokémon Activo por uno de tus Pokémon en Banca.',
  escolhaDanoExtraExV: 'Durante este turno, los ataques usados por tus Pokémon hacen {n} puntos de daño más a los Pokémon ex y Pokémon V Activos de tu rival (antes de aplicar Debilidad y Resistencia).',
  escolhaCondicaoTitulo: 'Elige la Condición Especial:',
  escolhaHpTitulo: '¿Cuál es el HP de {nome}?',
  escolhaContadoresTitulo: '¿Cuántos contadores poner?',
  escolhaTipoEnergiaTitulo: '¿Descartar Energía de qué tipo?',
});
Object.assign(STRINGS.fr, {
  escolhaOpcoesTitulo: 'Choisissez 1 :',
  escolhaTrocarAtivo: "Échangez votre Pokémon Actif contre l'un de vos Pokémon de Banc.",
  escolhaDanoExtraExV: 'Pendant ce tour, les attaques utilisées par vos Pokémon infligent {n} dégâts supplémentaires aux Pokémon-ex Actifs et aux Pokémon-V Actifs de votre adversaire (avant application de la Faiblesse et de la Résistance).',
  escolhaCondicaoTitulo: 'Choisissez la Condition Spéciale :',
  escolhaHpTitulo: 'Quels sont les PV de {nome} ?',
  escolhaContadoresTitulo: 'Combien de marqueurs placer ?',
  escolhaTipoEnergiaTitulo: 'Défausser une Énergie de quel type ?',
});
Object.assign(STRINGS.de, {
  escolhaOpcoesTitulo: 'Wähle 1:',
  escolhaTrocarAtivo: 'Tausche dein Aktives Pokémon gegen 1 Pokémon auf deiner Bank aus.',
  escolhaDanoExtraExV: 'Während dieses Zuges fügen die von deinen Pokémon eingesetzten Attacken dem Aktiven Pokémon-ex und Aktiven Pokémon-V deines Gegners {n} Schadenspunkte mehr zu (bevor Schwäche und Resistenz verrechnet werden).',
  escolhaCondicaoTitulo: 'Wähle die Besondere Bedingung:',
  escolhaHpTitulo: 'Wie viele KP hat {nome}?',
  escolhaContadoresTitulo: 'Wie viele Marken legen?',
  escolhaTipoEnergiaTitulo: 'Energie welchen Typs ablegen?',
});
Object.assign(STRINGS.it, {
  escolhaOpcoesTitulo: 'Scegli 1:',
  escolhaTrocarAtivo: 'Scambia il tuo Pokémon attivo con uno della tua panchina.',
  escolhaDanoExtraExV: 'Durante questo turno, gli attacchi usati dai tuoi Pokémon infliggono {n} danni in più ai Pokémon-ex attivi e Pokémon-V attivi del tuo avversario, prima di aver applicato debolezza e resistenza.',
  escolhaCondicaoTitulo: 'Scegli la Condizione Speciale:',
  escolhaHpTitulo: 'Quanti HP ha {nome}?',
  escolhaContadoresTitulo: 'Quanti segnalini mettere?',
  escolhaTipoEnergiaTitulo: 'Scartare Energia di quale tipo?',
});

// ---- auditoria de escolhas 1.4/1.5: desfechos reais nos botões
// (Kit de Investigação, Barganha do Ten. Surge) e descarte carta a
// carta em jogo (Maçarico) ----
Object.assign(STRINGS['pt-BR'], {
  escolhaKitReordenar: 'Olhe as {n} cartas de cima do seu baralho e coloque-as de volta em qualquer ordem.',
  escolhaKitFundo: 'Embaralhe as {n} cartas de cima do seu baralho e coloque-as como as cartas de baixo do seu baralho.',
  escolhaBarganhaPremio: 'Cada jogador pega uma carta de Prêmio.',
  escolhaBarganhaComprar: 'O jogador que jogou esta carta compra {n} cartas.',
  escolhaDescartarEmJogo: 'Escolha a carta para descartar:',
});
Object.assign(STRINGS.en, {
  escolhaKitReordenar: 'Look at the top {n} cards of your deck and put them back in any order.',
  escolhaKitFundo: 'Shuffle the top {n} cards of your deck and put them on the bottom of your deck.',
  escolhaBarganhaPremio: 'Each player takes a Prize card.',
  escolhaBarganhaComprar: 'The player who played this card draws {n} cards.',
  escolhaDescartarEmJogo: 'Choose the card to discard:',
});
Object.assign(STRINGS.es, {
  escolhaKitReordenar: 'Mira las {n} cartas superiores de tu baraja y colócalas de nuevo en cualquier orden.',
  escolhaKitFundo: 'Baraja las {n} cartas superiores de tu baraja y colócalas en la parte inferior de tu baraja.',
  escolhaBarganhaPremio: 'Cada jugador toma una carta de Premio.',
  escolhaBarganhaComprar: 'El jugador que jugó esta carta roba {n} cartas.',
  escolhaDescartarEmJogo: 'Elige la carta para descartar:',
});
Object.assign(STRINGS.fr, {
  escolhaKitReordenar: 'Regardez les {n} cartes du dessus de votre deck et remettez-les dans l’ordre de votre choix.',
  escolhaKitFundo: 'Mélangez les {n} cartes du dessus de votre deck et placez-les sous votre deck.',
  escolhaBarganhaPremio: 'Chaque joueur prend une carte Récompense.',
  escolhaBarganhaComprar: 'Le joueur qui a joué cette carte pioche {n} cartes.',
  escolhaDescartarEmJogo: 'Choisissez la carte à défausser :',
});
Object.assign(STRINGS.de, {
  escolhaKitReordenar: 'Sieh dir die obersten {n} Karten deines Decks an und lege sie in beliebiger Reihenfolge zurück.',
  escolhaKitFundo: 'Mische die obersten {n} Karten deines Decks und lege sie unter dein Deck.',
  escolhaBarganhaPremio: 'Jeder Spieler nimmt 1 Preiskarte.',
  escolhaBarganhaComprar: 'Der Spieler, der diese Karte gespielt hat, zieht {n} Karten.',
  escolhaDescartarEmJogo: 'Wähle die Karte zum Ablegen:',
});
Object.assign(STRINGS.it, {
  escolhaKitReordenar: 'Guarda le prime {n} carte del tuo mazzo e rimettile a posto in qualsiasi ordine.',
  escolhaKitFundo: 'Mischia le prime {n} carte del tuo mazzo e mettile in fondo al tuo mazzo.',
  escolhaBarganhaPremio: 'Ogni giocatore prende una carta Premio.',
  escolhaBarganhaComprar: 'Il giocatore che ha giocato questa carta pesca {n} carte.',
  escolhaDescartarEmJogo: 'Scegli la carta da scartare:',
});

// ---- auditoria de escolhas 1.6/1.9/1.11: ordem da seleção,
// pendentes de KO/Powerglass e rótulos de alvo/ataque/gatilho ----
Object.assign(STRINGS['pt-BR'], {
  escolhaReordenarTopo: 'Clique nas cartas na ordem em que vão para o topo do deck (1ª clicada = topo):',
  escolhaOrdenarBuscaTopo: 'Escolha até {max} cartas para o topo do deck, na ordem (1ª clicada = topo):',
  escolhaDescartarTopo: 'Escolha as cartas do topo do deck para descartar (qualquer número):',
  escolhaReordenarTopoOponente: 'Carta {posicao} de {total} do topo do deck do oponente:',
  escolhaAlvo: 'Escolha o alvo:',
  escolhaAlvoSeu: 'Escolha o seu Pokémon alvo:',
  escolhaAlvoOponente: 'Escolha o Pokémon alvo do oponente:',
  escolhaAlvoBancoSeu: 'Escolha o alvo no seu Banco:',
  escolhaAlvoBancoOponente: 'Escolha o alvo no Banco do oponente:',
  escolhaAlvoAtivoSeu: 'Escolha o seu Pokémon Ativo como alvo:',
  escolhaAlvoAtivoOponente: 'Escolha o Pokémon Ativo do oponente como alvo:',
  escolhaCopiarAtaque: 'Escolha o ataque para copiar:',
  escolhaBloquearAtaque: 'Escolha o ataque que não poderá ser usado:',
  escolhaAlvosMulti: 'Escolha até {max} Pokémon alvo:',
  escolhaAlvosDano: 'Escolha até {max} Pokémon para receber o dano:',
  escolhaAlvosEmbaralhar: 'Escolha até {max} Pokémon para embaralhar no deck:',
  escolhaAlvosContadores: 'Escolha até {max} Pokémon para os contadores:',
  escolhaDistribuirContadores: 'Coloque o contador {posicao} de {total}: escolha o Pokémon (pode repetir):',
  escolhaDistribuirContadoresMulti: 'Escolha o Pokémon {posicao} de {total} para receber {n} contadores:',
  escolhaDistribuirDano: 'Escolha o Pokémon para os {n} de dano ({posicao} de {total}, pode repetir):',
  escolhaMoverEnergiaKO: '{carta}: mova {energia} para 1 Pokémon do seu Banco ({n} restante(s)) ou pule:',
  escolhaMoverEnergiaKOGen: 'Mova {energia} para 1 Pokémon do seu Banco ({n} restante(s)) ou pule:',
  escolhaBuscarAoNocaute: '{carta}: escolha até {max} cartas do seu deck:',
  escolhaPowerglass: '{carta}: anexar 1 Energia Básica do descarte ao Pokémon Ativo?',
  escolhaPowerglassEnergia: '{carta}: escolha a Energia Básica do descarte para anexar:',
  escolhaUsarHabilidadeNome: 'Usar {habilidade} de {carta}?',
});
Object.assign(STRINGS.en, {
  escolhaReordenarTopo: 'Click the cards in the order they go on top of your deck (1st clicked = top):',
  escolhaOrdenarBuscaTopo: 'Choose up to {max} cards for the top of your deck, in order (1st clicked = top):',
  escolhaDescartarTopo: 'Choose cards from the top of your deck to discard (any number):',
  escolhaReordenarTopoOponente: 'Card {posicao} of {total} on top of your opponent’s deck:',
  escolhaAlvo: 'Choose the target:',
  escolhaAlvoSeu: 'Choose your target Pokémon:',
  escolhaAlvoOponente: 'Choose your opponent’s target Pokémon:',
  escolhaAlvoBancoSeu: 'Choose the target on your Bench:',
  escolhaAlvoBancoOponente: 'Choose the target on your opponent’s Bench:',
  escolhaAlvoAtivoSeu: 'Choose your Active Pokémon as the target:',
  escolhaAlvoAtivoOponente: 'Choose your opponent’s Active Pokémon as the target:',
  escolhaCopiarAtaque: 'Choose the attack to copy:',
  escolhaBloquearAtaque: 'Choose the attack that can’t be used:',
  escolhaAlvosMulti: 'Choose up to {max} target Pokémon:',
  escolhaAlvosDano: 'Choose up to {max} Pokémon to take the damage:',
  escolhaAlvosEmbaralhar: 'Choose up to {max} Pokémon to shuffle into the deck:',
  escolhaAlvosContadores: 'Choose up to {max} Pokémon for the damage counters:',
  escolhaDistribuirContadores: 'Place damage counter {posicao} of {total}: choose the Pokémon (you may repeat):',
  escolhaDistribuirContadoresMulti: 'Choose Pokémon {posicao} of {total} to take {n} damage counters:',
  escolhaDistribuirDano: 'Choose the Pokémon for the {n} damage ({posicao} of {total}, you may repeat):',
  escolhaMoverEnergiaKO: '{carta}: move {energia} to 1 of your Benched Pokémon ({n} left) or skip:',
  escolhaMoverEnergiaKOGen: 'Move {energia} to 1 of your Benched Pokémon ({n} left) or skip:',
  escolhaBuscarAoNocaute: '{carta}: choose up to {max} cards from your deck:',
  escolhaPowerglass: '{carta}: attach 1 Basic Energy from your discard pile to your Active Pokémon?',
  escolhaPowerglassEnergia: '{carta}: choose the Basic Energy from your discard pile to attach:',
  escolhaUsarHabilidadeNome: 'Use {habilidade} from {carta}?',
});
Object.assign(STRINGS.es, {
  escolhaReordenarTopo: 'Haz clic en las cartas en el orden en que van a la parte superior de tu baraja (1.ª clicada = arriba):',
  escolhaOrdenarBuscaTopo: 'Elige hasta {max} cartas para la parte superior de tu baraja, en orden (1.ª clicada = arriba):',
  escolhaDescartarTopo: 'Elige las cartas de la parte superior de tu baraja para descartar (cualquier número):',
  escolhaReordenarTopoOponente: 'Carta {posicao} de {total} de la parte superior de la baraja de tu rival:',
  escolhaAlvo: 'Elige el objetivo:',
  escolhaAlvoSeu: 'Elige tu Pokémon objetivo:',
  escolhaAlvoOponente: 'Elige el Pokémon objetivo de tu rival:',
  escolhaAlvoBancoSeu: 'Elige el objetivo en tu Banca:',
  escolhaAlvoBancoOponente: 'Elige el objetivo en la Banca de tu rival:',
  escolhaAlvoAtivoSeu: 'Elige tu Pokémon Activo como objetivo:',
  escolhaAlvoAtivoOponente: 'Elige el Pokémon Activo de tu rival como objetivo:',
  escolhaCopiarAtaque: 'Elige el ataque para copiar:',
  escolhaBloquearAtaque: 'Elige el ataque que no podrá usarse:',
  escolhaAlvosMulti: 'Elige hasta {max} Pokémon objetivo:',
  escolhaAlvosDano: 'Elige hasta {max} Pokémon para recibir el daño:',
  escolhaAlvosEmbaralhar: 'Elige hasta {max} Pokémon para barajar en la baraja:',
  escolhaAlvosContadores: 'Elige hasta {max} Pokémon para los contadores:',
  escolhaDistribuirContadores: 'Pon el contador {posicao} de {total}: elige el Pokémon (puedes repetir):',
  escolhaDistribuirContadoresMulti: 'Elige el Pokémon {posicao} de {total} para recibir {n} contadores:',
  escolhaDistribuirDano: 'Elige el Pokémon para los {n} de daño ({posicao} de {total}, puedes repetir):',
  escolhaMoverEnergiaKO: '{carta}: mueve {energia} a 1 Pokémon de tu Banca ({n} restante(s)) o salta:',
  escolhaMoverEnergiaKOGen: 'Mueve {energia} a 1 Pokémon de tu Banca ({n} restante(s)) o salta:',
  escolhaBuscarAoNocaute: '{carta}: elige hasta {max} cartas de tu baraja:',
  escolhaPowerglass: '{carta}: ¿unir 1 Energía Básica de tu pila de descartes a tu Pokémon Activo?',
  escolhaPowerglassEnergia: '{carta}: elige la Energía Básica de tu pila de descartes para unir:',
  escolhaUsarHabilidadeNome: '¿Usar {habilidade} de {carta}?',
});
Object.assign(STRINGS.fr, {
  escolhaReordenarTopo: 'Cliquez sur les cartes dans l’ordre où elles vont sur le dessus de votre deck (1re cliquée = dessus) :',
  escolhaOrdenarBuscaTopo: 'Choisissez jusqu’à {max} cartes pour le dessus de votre deck, dans l’ordre (1re cliquée = dessus) :',
  escolhaDescartarTopo: 'Choisissez les cartes du dessus de votre deck à défausser (n’importe quel nombre) :',
  escolhaReordenarTopoOponente: 'Carte {posicao} sur {total} du dessus du deck de votre adversaire :',
  escolhaAlvo: 'Choisissez la cible :',
  escolhaAlvoSeu: 'Choisissez votre Pokémon cible :',
  escolhaAlvoOponente: 'Choisissez le Pokémon cible de votre adversaire :',
  escolhaAlvoBancoSeu: 'Choisissez la cible sur votre Banc :',
  escolhaAlvoBancoOponente: 'Choisissez la cible sur le Banc de votre adversaire :',
  escolhaAlvoAtivoSeu: 'Choisissez votre Pokémon Actif comme cible :',
  escolhaAlvoAtivoOponente: 'Choisissez le Pokémon Actif de votre adversaire comme cible :',
  escolhaCopiarAtaque: 'Choisissez l’attaque à copier :',
  escolhaBloquearAtaque: 'Choisissez l’attaque qui ne pourra pas être utilisée :',
  escolhaAlvosMulti: 'Choisissez jusqu’à {max} Pokémon cibles :',
  escolhaAlvosDano: 'Choisissez jusqu’à {max} Pokémon qui subiront les dégâts :',
  escolhaAlvosEmbaralhar: 'Choisissez jusqu’à {max} Pokémon à mélanger dans le deck :',
  escolhaAlvosContadores: 'Choisissez jusqu’à {max} Pokémon pour les marqueurs :',
  escolhaDistribuirContadores: 'Placez le marqueur {posicao} sur {total} : choisissez le Pokémon (répétition possible) :',
  escolhaDistribuirContadoresMulti: 'Choisissez le Pokémon {posicao} sur {total} qui recevra {n} marqueurs :',
  escolhaDistribuirDano: 'Choisissez le Pokémon pour les {n} dégâts ({posicao} sur {total}, répétition possible) :',
  escolhaMoverEnergiaKO: '{carta} : déplacez {energia} vers 1 de vos Pokémon de Banc ({n} restante(s)) ou passez :',
  escolhaMoverEnergiaKOGen: 'Déplacez {energia} vers 1 de vos Pokémon de Banc ({n} restante(s)) ou passez :',
  escolhaBuscarAoNocaute: '{carta} : choisissez jusqu’à {max} cartes de votre deck :',
  escolhaPowerglass: '{carta} : attacher 1 Énergie de base de votre défausse à votre Pokémon Actif ?',
  escolhaPowerglassEnergia: '{carta} : choisissez l’Énergie de base de votre défausse à attacher :',
  escolhaUsarHabilidadeNome: 'Utiliser {habilidade} de {carta} ?',
});
Object.assign(STRINGS.de, {
  escolhaReordenarTopo: 'Klicke die Karten in der Reihenfolge an, in der sie oben auf dein Deck kommen (1. angeklickte = oben):',
  escolhaOrdenarBuscaTopo: 'Wähle bis zu {max} Karten für oben auf dein Deck, in Reihenfolge (1. angeklickte = oben):',
  escolhaDescartarTopo: 'Wähle die Karten von oben auf deinem Deck zum Ablegen (beliebig viele):',
  escolhaReordenarTopoOponente: 'Karte {posicao} von {total} oben auf dem Deck deines Gegners:',
  escolhaAlvo: 'Wähle das Ziel:',
  escolhaAlvoSeu: 'Wähle dein Ziel-Pokémon:',
  escolhaAlvoOponente: 'Wähle das Ziel-Pokémon deines Gegners:',
  escolhaAlvoBancoSeu: 'Wähle das Ziel auf deiner Bank:',
  escolhaAlvoBancoOponente: 'Wähle das Ziel auf der Bank deines Gegners:',
  escolhaAlvoAtivoSeu: 'Wähle dein Aktives Pokémon als Ziel:',
  escolhaAlvoAtivoOponente: 'Wähle das Aktive Pokémon deines Gegners als Ziel:',
  escolhaCopiarAtaque: 'Wähle die zu kopierende Attacke:',
  escolhaBloquearAtaque: 'Wähle die Attacke, die nicht eingesetzt werden kann:',
  escolhaAlvosMulti: 'Wähle bis zu {max} Ziel-Pokémon:',
  escolhaAlvosDano: 'Wähle bis zu {max} Pokémon, die den Schaden erhalten:',
  escolhaAlvosEmbaralhar: 'Wähle bis zu {max} Pokémon zum Zurückmischen ins Deck:',
  escolhaAlvosContadores: 'Wähle bis zu {max} Pokémon für die Schadensmarken:',
  escolhaDistribuirContadores: 'Lege Schadensmarke {posicao} von {total}: Wähle das Pokémon (Wiederholung möglich):',
  escolhaDistribuirContadoresMulti: 'Wähle Pokémon {posicao} von {total} für {n} Schadensmarken:',
  escolhaDistribuirDano: 'Wähle das Pokémon für die {n} Schaden ({posicao} von {total}, Wiederholung möglich):',
  escolhaMoverEnergiaKO: '{carta}: Verschiebe {energia} auf 1 Pokémon auf deiner Bank ({n} übrig) oder überspringe:',
  escolhaMoverEnergiaKOGen: 'Verschiebe {energia} auf 1 Pokémon auf deiner Bank ({n} übrig) oder überspringe:',
  escolhaBuscarAoNocaute: '{carta}: Wähle bis zu {max} Karten aus deinem Deck:',
  escolhaPowerglass: '{carta}: 1 Basis-Energie aus deinem Ablagestapel an dein Aktives Pokémon anlegen?',
  escolhaPowerglassEnergia: '{carta}: Wähle die anzulegende Basis-Energie aus deinem Ablagestapel:',
  escolhaUsarHabilidadeNome: '{habilidade} von {carta} einsetzen?',
});
Object.assign(STRINGS.it, {
  escolhaReordenarTopo: 'Clicca le carte nell’ordine in cui vanno in cima al tuo mazzo (1ª cliccata = cima):',
  escolhaOrdenarBuscaTopo: 'Scegli fino a {max} carte per la cima del tuo mazzo, in ordine (1ª cliccata = cima):',
  escolhaDescartarTopo: 'Scegli le carte dalla cima del tuo mazzo da scartare (qualsiasi numero):',
  escolhaReordenarTopoOponente: 'Carta {posicao} di {total} in cima al mazzo del tuo avversario:',
  escolhaAlvo: 'Scegli il bersaglio:',
  escolhaAlvoSeu: 'Scegli il tuo Pokémon bersaglio:',
  escolhaAlvoOponente: 'Scegli il Pokémon bersaglio del tuo avversario:',
  escolhaAlvoBancoSeu: 'Scegli il bersaglio nella tua Panchina:',
  escolhaAlvoBancoOponente: 'Scegli il bersaglio nella Panchina del tuo avversario:',
  escolhaAlvoAtivoSeu: 'Scegli il tuo Pokémon attivo come bersaglio:',
  escolhaAlvoAtivoOponente: 'Scegli il Pokémon attivo del tuo avversario come bersaglio:',
  escolhaCopiarAtaque: 'Scegli l’attacco da copiare:',
  escolhaBloquearAtaque: 'Scegli l’attacco che non potrà essere usato:',
  escolhaAlvosMulti: 'Scegli fino a {max} Pokémon bersaglio:',
  escolhaAlvosDano: 'Scegli fino a {max} Pokémon che subiranno i danni:',
  escolhaAlvosEmbaralhar: 'Scegli fino a {max} Pokémon da rimescolare nel mazzo:',
  escolhaAlvosContadores: 'Scegli fino a {max} Pokémon per i segnalini:',
  escolhaDistribuirContadores: 'Metti il segnalino {posicao} di {total}: scegli il Pokémon (puoi ripetere):',
  escolhaDistribuirContadoresMulti: 'Scegli il Pokémon {posicao} di {total} che riceverà {n} segnalini:',
  escolhaDistribuirDano: 'Scegli il Pokémon per i {n} danni ({posicao} di {total}, puoi ripetere):',
  escolhaMoverEnergiaKO: '{carta}: sposta {energia} su 1 Pokémon della tua Panchina ({n} rimasta/e) o salta:',
  escolhaMoverEnergiaKOGen: 'Sposta {energia} su 1 Pokémon della tua Panchina ({n} rimasta/e) o salta:',
  escolhaBuscarAoNocaute: '{carta}: scegli fino a {max} carte dal tuo mazzo:',
  escolhaPowerglass: '{carta}: assegnare 1 Energia Base dalla tua pila degli scarti al tuo Pokémon attivo?',
  escolhaPowerglassEnergia: '{carta}: scegli l’Energia Base dalla tua pila degli scarti da assegnare:',
  escolhaUsarHabilidadeNome: 'Usare {habilidade} di {carta}?',
});

// ---- auditoria de escolhas 1.7: qual Energia (modal de Energias) ----
Object.assign(STRINGS['pt-BR'], {
  escolhaEnergiaDescartar: 'Escolha {max} Energia(s) para descartar:',
  escolhaEnergiaMover: 'Escolha {max} Energia(s) para mover:',
  escolhaEnergiaAnexar: 'Escolha {max} Energia(s) para anexar:',
  escolhaEnergiaParaMao: 'Escolha {max} Energia(s) para voltar para a mão:',
  escolhaEnergiaRecuo: 'Escolha {max} Energia(s) para pagar o recuo:',
  escolhaEnergiaVoltarDeck: 'Escolha {max} Energia(s) para embaralhar no deck:',
});
Object.assign(STRINGS.en, {
  escolhaEnergiaDescartar: 'Choose {max} Energy to discard:',
  escolhaEnergiaMover: 'Choose {max} Energy to move:',
  escolhaEnergiaAnexar: 'Choose {max} Energy to attach:',
  escolhaEnergiaParaMao: 'Choose {max} Energy to put into the hand:',
  escolhaEnergiaRecuo: 'Choose {max} Energy to pay the Retreat Cost:',
  escolhaEnergiaVoltarDeck: 'Choose {max} Energy to shuffle into the deck:',
});
Object.assign(STRINGS.es, {
  escolhaEnergiaDescartar: 'Elige {max} Energía(s) para descartar:',
  escolhaEnergiaMover: 'Elige {max} Energía(s) para mover:',
  escolhaEnergiaAnexar: 'Elige {max} Energía(s) para unir:',
  escolhaEnergiaParaMao: 'Elige {max} Energía(s) para poner en la mano:',
  escolhaEnergiaRecuo: 'Elige {max} Energía(s) para pagar el coste de retirada:',
  escolhaEnergiaVoltarDeck: 'Elige {max} Energía(s) para barajar en la baraja:',
});
Object.assign(STRINGS.fr, {
  escolhaEnergiaDescartar: 'Choisissez {max} Énergie(s) à défausser :',
  escolhaEnergiaMover: 'Choisissez {max} Énergie(s) à déplacer :',
  escolhaEnergiaAnexar: 'Choisissez {max} Énergie(s) à attacher :',
  escolhaEnergiaParaMao: 'Choisissez {max} Énergie(s) à mettre dans la main :',
  escolhaEnergiaRecuo: 'Choisissez {max} Énergie(s) pour payer le coût de retraite :',
  escolhaEnergiaVoltarDeck: 'Choisissez {max} Énergie(s) à mélanger dans le deck :',
});
Object.assign(STRINGS.de, {
  escolhaEnergiaDescartar: 'Wähle {max} Energie(n) zum Ablegen:',
  escolhaEnergiaMover: 'Wähle {max} Energie(n) zum Verschieben:',
  escolhaEnergiaAnexar: 'Wähle {max} Energie(n) zum Anlegen:',
  escolhaEnergiaParaMao: 'Wähle {max} Energie(n) für die Hand:',
  escolhaEnergiaRecuo: 'Wähle {max} Energie(n) für die Rückzugskosten:',
  escolhaEnergiaVoltarDeck: 'Wähle {max} Energie(n) zum Zurückmischen ins Deck:',
});
Object.assign(STRINGS.it, {
  escolhaEnergiaDescartar: 'Scegli {max} Energia/e da scartare:',
  escolhaEnergiaMover: 'Scegli {max} Energia/e da spostare:',
  escolhaEnergiaAnexar: 'Scegli {max} Energia/e da assegnare:',
  escolhaEnergiaParaMao: 'Scegli {max} Energia/e da mettere in mano:',
  escolhaEnergiaRecuo: 'Scegli {max} Energia/e per pagare il costo di ritirata:',
  escolhaEnergiaVoltarDeck: 'Scegli {max} Energia/e da rimescolare nel mazzo:',
});
Object.assign(STRINGS['pt-BR'], {
  escolhaMoverEnergiaKOEscolha: '{carta}: escolha até {max} Energias para mover, na ordem em que vão para o Banco:',
});
Object.assign(STRINGS.en, {
  escolhaMoverEnergiaKOEscolha: '{carta}: choose up to {max} Energy to move, in the order they go to the Bench:',
});
Object.assign(STRINGS.es, {
  escolhaMoverEnergiaKOEscolha: '{carta}: elige hasta {max} Energías para mover, en el orden en que van a la Banca:',
});
Object.assign(STRINGS.fr, {
  escolhaMoverEnergiaKOEscolha: '{carta} : choisissez jusqu’à {max} Énergies à déplacer, dans l’ordre où elles vont sur le Banc :',
});
Object.assign(STRINGS.de, {
  escolhaMoverEnergiaKOEscolha: '{carta}: Wähle bis zu {max} Energien zum Verschieben, in der Reihenfolge für die Bank:',
});
Object.assign(STRINGS.it, {
  escolhaMoverEnergiaKOEscolha: '{carta}: scegli fino a {max} Energie da spostare, nell’ordine in cui vanno in Panchina:',
});
// Ho-Oh ex do Ethan (sv10-039): primeiro quantas da mão (até max),
// depois o alvo — o título diz "até", não a quantidade exata.
Object.assign(STRINGS['pt-BR'], {
  escolhaEnergiaAnexarAte: 'Escolha até {max} Energia(s) da mão para anexar:',
});
Object.assign(STRINGS.en, {
  escolhaEnergiaAnexarAte: 'Choose up to {max} Energy from your hand to attach:',
});
Object.assign(STRINGS.es, {
  escolhaEnergiaAnexarAte: 'Elige hasta {max} Energía(s) de tu mano para unir:',
});
Object.assign(STRINGS.fr, {
  escolhaEnergiaAnexarAte: 'Choisissez jusqu’à {max} Énergie(s) de votre main à attacher :',
});
Object.assign(STRINGS.de, {
  escolhaEnergiaAnexarAte: 'Wähle bis zu {max} Energie(n) aus deiner Hand zum Anlegen:',
});
Object.assign(STRINGS.it, {
  escolhaEnergiaAnexarAte: 'Scegli fino a {max} Energia/e dalla tua mano da assegnare:',
});

// ---- auditoria de escolhas 1.8 + seção 2: objeto no sim/não em
// loop, fallback de tipo/rótulo desconhecido, confirmações fora de
// batalha (compra, importar no editor, auto-deck substitui lista) ----
Object.assign(STRINGS['pt-BR'], {
  escolhaAnexarEnergiaCarta: 'Anexar {carta}?',
  escolhaAnexarEnergiaTipo: 'Anexar uma Energia {tipo}?',
  escolhaEvoluirCarta: 'Evoluir {carta}?',
  escolhaEvolucaoCarta: 'Escolha a evolução de {carta}:',
  escolhaPremioTrocarMao: 'Trocar {carta} da mão do oponente pelo Prêmio {premio}?',
  escolhaDescartarCartaTopo: 'Descartar {carta} do topo do deck?',
  escolhaBaixarBasicosBanco: 'Escolha até {max} Pokémon Básico(s) para o Banco:',
  escolhaContinuarBaixar: 'Baixar outro Pokémon Básico?',
  escolhaContinuarEfeito: 'Continuar este efeito?',
  escolhaContinuarMoverEnergia: 'Mover outra Energia para {carta}?',
  escolhaDesconhecida: 'Escolha pendente:',
  escolhaOpcaoGenerica: 'Opção {n}',
  confirmarCompraTitulo: 'Confirmar compra',
  confirmarCompraTexto: 'Comprar {nome} por {n} moedas?',
  confirmarCompraBotao: 'Confirmar compra',
  autoDeckSubstituiEditor: 'Gerar substitui a lista atual do editor (nome e deck continuam os mesmos; só grava ao Salvar).',
  confirmarImportarDeckEditor: 'Importar substitui o nome e as cartas atuais do editor. Continuar?',
});
Object.assign(STRINGS.en, {
  escolhaAnexarEnergiaCarta: 'Attach {carta}?',
  escolhaAnexarEnergiaTipo: 'Attach a {tipo} Energy?',
  escolhaEvoluirCarta: 'Evolve {carta}?',
  escolhaEvolucaoCarta: 'Choose the Evolution for {carta}:',
  escolhaPremioTrocarMao: "Swap {carta} from your opponent's hand with the Prize card {premio}?",
  escolhaDescartarCartaTopo: 'Discard {carta} from the top of your deck?',
  escolhaBaixarBasicosBanco: 'Choose up to {max} Basic Pokémon for your Bench:',
  escolhaContinuarBaixar: 'Put another Basic Pokémon onto your Bench?',
  escolhaContinuarEfeito: 'Continue this effect?',
  escolhaContinuarMoverEnergia: 'Move another Energy to {carta}?',
  escolhaDesconhecida: 'Choice pending:',
  escolhaOpcaoGenerica: 'Option {n}',
  confirmarCompraTitulo: 'Confirm purchase',
  confirmarCompraTexto: 'Buy {nome} for {n} coins?',
  confirmarCompraBotao: 'Confirm purchase',
  autoDeckSubstituiEditor: 'Generating replaces the current editor list (same name and deck; only saved when you Save).',
  confirmarImportarDeckEditor: 'Importing replaces the current editor name and cards. Continue?',
});
Object.assign(STRINGS.es, {
  escolhaAnexarEnergiaCarta: '¿Unir {carta}?',
  escolhaAnexarEnergiaTipo: '¿Unir una Energía {tipo}?',
  escolhaEvoluirCarta: '¿Evolucionar a {carta}?',
  escolhaEvolucaoCarta: 'Elige la evolución de {carta}:',
  escolhaPremioTrocarMao: '¿Cambiar {carta} de la mano de tu rival por el Premio {premio}?',
  escolhaDescartarCartaTopo: '¿Descartar {carta} de la parte superior de tu baraja?',
  escolhaBaixarBasicosBanco: 'Elige hasta {max} Pokémon Básico(s) para tu Banca:',
  escolhaContinuarBaixar: '¿Poner otro Pokémon Básico en tu Banca?',
  escolhaContinuarEfeito: '¿Continuar este efecto?',
  escolhaContinuarMoverEnergia: '¿Mover otra Energía a {carta}?',
  escolhaDesconhecida: 'Elección pendiente:',
  escolhaOpcaoGenerica: 'Opción {n}',
  confirmarCompraTitulo: 'Confirmar compra',
  confirmarCompraTexto: '¿Comprar {nome} por {n} monedas?',
  confirmarCompraBotao: 'Confirmar compra',
  autoDeckSubstituiEditor: 'Generar sustituye la lista actual del editor (mismo nombre y mazo; solo se guarda al Guardar).',
  confirmarImportarDeckEditor: 'Importar sustituye el nombre y las cartas actuales del editor. ¿Continuar?',
});
Object.assign(STRINGS.fr, {
  escolhaAnexarEnergiaCarta: 'Attacher {carta} ?',
  escolhaAnexarEnergiaTipo: 'Attacher une Énergie {tipo} ?',
  escolhaEvoluirCarta: 'Faire évoluer {carta} ?',
  escolhaEvolucaoCarta: 'Choisissez l’Évolution de {carta} :',
  escolhaPremioTrocarMao: 'Échanger {carta} de la main de votre adversaire avec la Récompense {premio} ?',
  escolhaDescartarCartaTopo: 'Défausser {carta} du dessus de votre deck ?',
  escolhaBaixarBasicosBanco: 'Choisissez jusqu’à {max} Pokémon de Base pour votre Banc :',
  escolhaContinuarBaixar: 'Mettre un autre Pokémon de Base sur votre Banc ?',
  escolhaContinuarEfeito: 'Continuer cet effet ?',
  escolhaContinuarMoverEnergia: 'Déplacer une autre Énergie vers {carta} ?',
  escolhaDesconhecida: 'Choix en attente :',
  escolhaOpcaoGenerica: 'Option {n}',
  confirmarCompraTitulo: 'Confirmer l’achat',
  confirmarCompraTexto: 'Acheter {nome} pour {n} pièces ?',
  confirmarCompraBotao: 'Confirmer l’achat',
  autoDeckSubstituiEditor: 'Générer remplace la liste actuelle de l’éditeur (même nom et deck ; enregistré seulement à Enregistrer).',
  confirmarImportarDeckEditor: 'Importer remplace le nom et les cartes actuels de l’éditeur. Continuer ?',
});
Object.assign(STRINGS.de, {
  escolhaAnexarEnergiaCarta: '{carta} anlegen?',
  escolhaAnexarEnergiaTipo: 'Eine {tipo}-Energie anlegen?',
  escolhaEvoluirCarta: '{carta} entwickeln?',
  escolhaEvolucaoCarta: 'Wähle die Entwicklung für {carta}:',
  escolhaPremioTrocarMao: '{carta} aus der Hand deines Gegners gegen die Preiskarte {premio} tauschen?',
  escolhaDescartarCartaTopo: '{carta} von oben auf deinem Deck ablegen?',
  escolhaBaixarBasicosBanco: 'Wähle bis zu {max} Basis-Pokémon für deine Bank:',
  escolhaContinuarBaixar: 'Ein weiteres Basis-Pokémon auf deine Bank legen?',
  escolhaContinuarEfeito: 'Diesen Effekt fortsetzen?',
  escolhaContinuarMoverEnergia: 'Eine weitere Energie auf {carta} verschieben?',
  escolhaDesconhecida: 'Auswahl ausstehend:',
  escolhaOpcaoGenerica: 'Option {n}',
  confirmarCompraTitulo: 'Kauf bestätigen',
  confirmarCompraTexto: '{nome} für {n} Münzen kaufen?',
  confirmarCompraBotao: 'Kauf bestätigen',
  autoDeckSubstituiEditor: 'Generieren ersetzt die aktuelle Liste im Editor (gleicher Name und gleiches Deck; gespeichert wird erst beim Speichern).',
  confirmarImportarDeckEditor: 'Importieren ersetzt den aktuellen Namen und die Karten im Editor. Fortfahren?',
});
Object.assign(STRINGS.it, {
  escolhaAnexarEnergiaCarta: 'Assegnare {carta}?',
  escolhaAnexarEnergiaTipo: 'Assegnare un’Energia {tipo}?',
  escolhaEvoluirCarta: 'Evolvere {carta}?',
  escolhaEvolucaoCarta: 'Scegli l’Evoluzione per {carta}:',
  escolhaPremioTrocarMao: 'Scambiare {carta} dalla mano del tuo avversario con la carta Premio {premio}?',
  escolhaDescartarCartaTopo: 'Scartare {carta} dalla cima del tuo mazzo?',
  escolhaBaixarBasicosBanco: 'Scegli fino a {max} Pokémon Base per la tua Panchina:',
  escolhaContinuarBaixar: 'Mettere un altro Pokémon Base in Panchina?',
  escolhaContinuarEfeito: 'Continuare questo effetto?',
  escolhaContinuarMoverEnergia: 'Spostare un’altra Energia su {carta}?',
  escolhaDesconhecida: 'Scelta in sospeso:',
  escolhaOpcaoGenerica: 'Opzione {n}',
  confirmarCompraTitulo: 'Conferma acquisto',
  confirmarCompraTexto: 'Comprare {nome} per {n} monete?',
  confirmarCompraBotao: 'Conferma acquisto',
  autoDeckSubstituiEditor: 'Generare sostituisce la lista attuale dell’editor (stesso nome e mazzo; si salva solo con Salva).',
  confirmarImportarDeckEditor: 'Importare sostituisce nome e carte attuali dell’editor. Continuare?',
});

// ---- revelar cartas pegas (busca que manda mostrar ao oponente):
// pop-up estilo pilha de descarte antes de ir p/ mão da IA; busca
// secreta não nomeia a carta nem no registro ----
Object.assign(STRINGS['pt-BR'], {
  revelarPegouTitulo: '{nome} revelou:',
  revelarMaoTitulo: 'Mão de {nome}:',
  logBuscouSecreto: '{jogador} pegou uma carta do deck.',
});
Object.assign(STRINGS.en, {
  revelarPegouTitulo: '{nome} revealed:',
  revelarMaoTitulo: "{nome}'s hand:",
  logBuscouSecreto: '{jogador} took a card from the deck.',
});
Object.assign(STRINGS.es, {
  revelarPegouTitulo: '{nome} reveló:',
  revelarMaoTitulo: 'Mano de {nome}:',
  logBuscouSecreto: '{jogador} tomó una carta del mazo.',
});
Object.assign(STRINGS.fr, {
  revelarPegouTitulo: '{nome} a révélé :',
  revelarMaoTitulo: 'Main de {nome} :',
  logBuscouSecreto: '{jogador} a pris une carte du deck.',
});
Object.assign(STRINGS.de, {
  revelarPegouTitulo: '{nome} hat aufgedeckt:',
  revelarMaoTitulo: 'Hand von {nome}:',
  logBuscouSecreto: '{jogador} nahm eine Karte aus dem Deck.',
});
Object.assign(STRINGS.it, {
  revelarPegouTitulo: '{nome} ha rivelato:',
  revelarMaoTitulo: 'Mano di {nome}:',
  logBuscouSecreto: '{jogador} ha preso una carta dal mazzo.',
});

// ---- revelar genérico + vazamentos do Registro (auditoria revelar
// 2026-12-27, grupos 1 e 2): títulos do pop-up de cartas reveladas
// e logs que NÃO nomeiam carta de zona oculta (sem {carta}) ----
Object.assign(STRINGS['pt-BR'], {
  revelarCartasTitulo: 'Cartas reveladas:',
  revelarTopoDeckTitulo: 'Topo do deck de {nome}:',
  revelarFundoDeckTitulo: 'Fundo do deck de {nome}:',
  olharPremioTitulo: 'Prêmio de {nome}:',
  revelarTrocaPremioTitulo: 'Cartas trocadas:',
  logOlhouTopoDeck: '{jogador} olhou o topo do deck.',
  logCopiouAtaqueTopo: '{jogador} copiou um ataque das cartas reveladas.',
  logRevelouCartaMaoOponente: '{jogador} fez o oponente revelar {n} carta(s) da mão.',
  logRevelouCartasMao: '{jogador} revelou {n} carta(s) da mão.',
  logRevelouCartaMao: '{jogador} revelou {carta} da mão.',
  logTrocouPremioMao: '{jogador} trocou uma carta da mão do oponente com um Prêmio virado para cima.',
  logTurnoTerminouEfeito: 'O turno de {jogador} terminou pelo efeito.',
  logEfeitoJogador: '{jogador} ganhou um efeito de dano extra neste turno.',
  logEquipou: '{jogador} equipou uma Ferramenta.',
  logVirouPremio: '{jogador} virou um Prêmio para cima.',
  logOlhouTopoOponente: '{jogador} olhou o topo do deck do oponente.',
  logCartaTopoDeck: '{jogador} colocou 1 carta da mão no topo do deck.',
});
Object.assign(STRINGS.en, {
  revelarCartasTitulo: 'Revealed cards:',
  revelarTopoDeckTitulo: "Top of {nome}'s deck:",
  revelarFundoDeckTitulo: "Bottom of {nome}'s deck:",
  olharPremioTitulo: "{nome}'s Prize card:",
  revelarTrocaPremioTitulo: 'Swapped cards:',
  logOlhouTopoDeck: '{jogador} looked at the top of their deck.',
  logCopiouAtaqueTopo: '{jogador} copied an attack from the revealed cards.',
  logRevelouCartaMaoOponente: '{jogador} made the opponent reveal {n} card(s) from their hand.',
  logRevelouCartasMao: '{jogador} revealed {n} card(s) from their hand.',
  logRevelouCartaMao: '{jogador} revealed {carta} from their hand.',
  logTrocouPremioMao: "{jogador} swapped a card from the opponent's hand with a face-up Prize card.",
  logTurnoTerminouEfeito: "{jogador}'s turn ended due to the effect.",
  logEfeitoJogador: '{jogador} gained an extra-damage effect this turn.',
  logEquipou: '{jogador} attached a Tool.',
  logVirouPremio: '{jogador} flipped a Prize card face up.',
  logOlhouTopoOponente: "{jogador} looked at the top of the opponent's deck.",
  logCartaTopoDeck: '{jogador} put 1 card from their hand on top of their deck.',
});
Object.assign(STRINGS.es, {
  revelarCartasTitulo: 'Cartas reveladas:',
  revelarTopoDeckTitulo: 'Parte superior del mazo de {nome}:',
  revelarFundoDeckTitulo: 'Parte inferior del mazo de {nome}:',
  olharPremioTitulo: 'Premio de {nome}:',
  revelarTrocaPremioTitulo: 'Cartas intercambiadas:',
  logOlhouTopoDeck: '{jogador} miró la parte superior de su mazo.',
  logCopiouAtaqueTopo: '{jogador} copió un ataque de las cartas reveladas.',
  logRevelouCartaMaoOponente: '{jogador} hizo que el rival revelara {n} carta(s) de su mano.',
  logRevelouCartasMao: '{jogador} reveló {n} carta(s) de su mano.',
  logRevelouCartaMao: '{jogador} reveló {carta} de su mano.',
  logTrocouPremioMao: '{jogador} intercambió una carta de la mano del rival con un Premio boca arriba.',
  logTurnoTerminouEfeito: 'El turno de {jogador} terminó por el efecto.',
  logEfeitoJogador: '{jogador} ganó un efecto de daño extra en este turno.',
  logEquipou: '{jogador} equipó una Herramienta.',
  logVirouPremio: '{jogador} puso un Premio boca arriba.',
  logOlhouTopoOponente: '{jogador} miró la parte superior del mazo del rival.',
  logCartaTopoDeck: '{jogador} puso 1 carta de su mano en la parte superior de su mazo.',
});
Object.assign(STRINGS.fr, {
  revelarCartasTitulo: 'Cartes révélées :',
  revelarTopoDeckTitulo: 'Dessus du deck de {nome} :',
  revelarFundoDeckTitulo: 'Dessous du deck de {nome} :',
  olharPremioTitulo: 'Carte Récompense de {nome} :',
  revelarTrocaPremioTitulo: 'Cartes échangées :',
  logOlhouTopoDeck: '{jogador} a regardé le dessus de son deck.',
  logCopiouAtaqueTopo: '{jogador} a copié une attaque des cartes révélées.',
  logRevelouCartaMaoOponente: '{jogador} a fait révéler {n} carte(s) de la main de l’adversaire.',
  logRevelouCartasMao: '{jogador} a révélé {n} carte(s) de sa main.',
  logRevelouCartaMao: '{jogador} a révélé {carta} de sa main.',
  logTrocouPremioMao: '{jogador} a échangé une carte de la main de l’adversaire avec une carte Récompense face visible.',
  logTurnoTerminouEfeito: 'Le tour de {jogador} s’est terminé à cause de l’effet.',
  logEfeitoJogador: '{jogador} a gagné un effet de dégâts supplémentaires ce tour-ci.',
  logEquipou: '{jogador} a attaché un Outil.',
  logVirouPremio: '{jogador} a retourné une carte Récompense face visible.',
  logOlhouTopoOponente: '{jogador} a regardé le dessus du deck de l’adversaire.',
  logCartaTopoDeck: '{jogador} a mis 1 carte de sa main sur le dessus de son deck.',
});
Object.assign(STRINGS.de, {
  revelarCartasTitulo: 'Aufgedeckte Karten:',
  revelarTopoDeckTitulo: 'Oberseite des Decks von {nome}:',
  revelarFundoDeckTitulo: 'Unterseite des Decks von {nome}:',
  olharPremioTitulo: 'Preiskarte von {nome}:',
  revelarTrocaPremioTitulo: 'Getauschte Karten:',
  logOlhouTopoDeck: '{jogador} sah sich die Oberseite des eigenen Decks an.',
  logCopiouAtaqueTopo: '{jogador} kopierte eine Attacke von den aufgedeckten Karten.',
  logRevelouCartaMaoOponente: '{jogador} ließ den Gegner {n} Karte(n) aus seiner Hand aufdecken.',
  logRevelouCartasMao: '{jogador} deckte {n} Karte(n) aus der eigenen Hand auf.',
  logRevelouCartaMao: '{jogador} deckte {carta} aus der eigenen Hand auf.',
  logTrocouPremioMao: '{jogador} tauschte eine Karte aus der Hand des Gegners mit einer aufgedeckten Preiskarte.',
  logTurnoTerminouEfeito: 'Der Zug von {jogador} endete durch den Effekt.',
  logEfeitoJogador: '{jogador} erhielt in diesem Zug einen Effekt für zusätzlichen Schaden.',
  logEquipou: '{jogador} legte ein Werkzeug an.',
  logVirouPremio: '{jogador} drehte eine Preiskarte um.',
  logOlhouTopoOponente: '{jogador} sah sich die Oberseite des gegnerischen Decks an.',
  logCartaTopoDeck: '{jogador} legte 1 Karte aus der eigenen Hand auf die Oberseite des eigenen Decks.',
});
Object.assign(STRINGS.it, {
  revelarCartasTitulo: 'Carte rivelate:',
  revelarTopoDeckTitulo: 'Cima del mazzo di {nome}:',
  revelarFundoDeckTitulo: 'Fondo del mazzo di {nome}:',
  olharPremioTitulo: 'Carta Premio di {nome}:',
  revelarTrocaPremioTitulo: 'Carte scambiate:',
  logOlhouTopoDeck: '{jogador} ha guardato la cima del proprio mazzo.',
  logCopiouAtaqueTopo: '{jogador} ha copiato un attacco dalle carte rivelate.',
  logRevelouCartaMaoOponente: '{jogador} ha fatto rivelare {n} carta/e dalla mano dell’avversario.',
  logRevelouCartasMao: '{jogador} ha rivelato {n} carta/e dalla propria mano.',
  logRevelouCartaMao: '{jogador} ha rivelato {carta} dalla propria mano.',
  logTrocouPremioMao: '{jogador} ha scambiato una carta dalla mano dell’avversario con una carta Premio scoperta.',
  logTurnoTerminouEfeito: 'Il turno di {jogador} è terminato per l’effetto.',
  logEfeitoJogador: '{jogador} ha ottenuto un effetto di danno extra in questo turno.',
  logEquipou: '{jogador} ha equipaggiato uno Strumento.',
  logVirouPremio: '{jogador} ha girato una carta Premio scoperta.',
  logOlhouTopoOponente: '{jogador} ha guardato la cima del mazzo dell’avversario.',
  logCartaTopoDeck: '{jogador} ha messo 1 carta dalla propria mano in cima al proprio mazzo.',
});

// ---- revelar parte 2 (auditoria revelar 2026-12-27, grupos 3-5):
// Prêmio virado/Zona Perdida renderizados, olhar-topo inteiro,
// IA reordenando e apresentação (zona certa no Registro) ----
Object.assign(STRINGS['pt-BR'], {
  zonaPerdida: 'Zona Perdida',
  zonaPerdidaDe: 'Zona Perdida de {nome} ({n}):',
  verZonaPerdida: 'Ver a Zona Perdida',
  premioVirado: 'Prêmio virado para cima: {carta}',
  logZonaPerdida: '{carta} foi para a Zona Perdida de {jogador}.',
  logRecuperouDescarte: '{jogador} recuperou {carta} do descarte.',
  logReordenouTopo: '{jogador} olhou e reordenou o topo do deck.',
  logReordenouTopoOponente: '{jogador} olhou e reordenou o topo do deck do oponente.',
  logReordenouTopoFundo: '{jogador} olhou o topo do deck e colocou as cartas no fundo.',
  logEmbaralhouDeckOponente: '{jogador} fez o oponente embaralhar o deck.',
  escolhaAnexarEnergiasTopo: 'Escolha as Energias do topo do deck para anexar (máx. {max}):',
  escolhaBaixarTopoBanco: 'Escolha o Pokémon do topo do deck para o Banco (máx. {max}):',
  escolhaEmbaralharDeckOponente: 'O topo do deck do oponente é {carta}. Fazer o oponente embaralhar o deck?',
});
Object.assign(STRINGS.en, {
  zonaPerdida: 'Lost Zone',
  zonaPerdidaDe: "{nome}'s Lost Zone ({n}):",
  verZonaPerdida: 'View the Lost Zone',
  premioVirado: 'Face-up Prize card: {carta}',
  logZonaPerdida: '{carta} went to {jogador}’s Lost Zone.',
  logRecuperouDescarte: '{jogador} recovered {carta} from the discard pile.',
  logReordenouTopo: '{jogador} looked at and rearranged the top of their deck.',
  logReordenouTopoOponente: "{jogador} looked at and rearranged the top of the opponent's deck.",
  logReordenouTopoFundo: '{jogador} looked at the top of their deck and put those cards on the bottom.',
  logEmbaralhouDeckOponente: '{jogador} made the opponent shuffle their deck.',
  escolhaAnexarEnergiasTopo: 'Choose Energy cards from the top of your deck to attach (max {max}):',
  escolhaBaixarTopoBanco: 'Choose the Pokémon from the top of your deck for your Bench (max {max}):',
  escolhaEmbaralharDeckOponente: "The top of your opponent's deck is {carta}. Make your opponent shuffle their deck?",
});
Object.assign(STRINGS.es, {
  zonaPerdida: 'Zona Perdida',
  zonaPerdidaDe: 'Zona Perdida de {nome} ({n}):',
  verZonaPerdida: 'Ver la Zona Perdida',
  premioVirado: 'Premio boca arriba: {carta}',
  logZonaPerdida: '{carta} fue a la Zona Perdida de {jogador}.',
  logRecuperouDescarte: '{jogador} recuperó {carta} de la pila de descartes.',
  logReordenouTopo: '{jogador} miró y reordenó la parte superior de su mazo.',
  logReordenouTopoOponente: '{jogador} miró y reordenó la parte superior del mazo del rival.',
  logReordenouTopoFundo: '{jogador} miró la parte superior de su mazo y puso esas cartas en el fondo.',
  logEmbaralhouDeckOponente: '{jogador} hizo que el rival barajara su mazo.',
  escolhaAnexarEnergiasTopo: 'Elige las Energías de la parte superior de tu mazo para unir (máx. {max}):',
  escolhaBaixarTopoBanco: 'Elige el Pokémon de la parte superior de tu mazo para tu Banca (máx. {max}):',
  escolhaEmbaralharDeckOponente: 'La parte superior del mazo de tu rival es {carta}. ¿Hacer que tu rival baraje su mazo?',
});
Object.assign(STRINGS.fr, {
  zonaPerdida: 'Zone Perdue',
  zonaPerdidaDe: 'Zone Perdue de {nome} ({n}) :',
  verZonaPerdida: 'Voir la Zone Perdue',
  premioVirado: 'Carte Récompense face visible : {carta}',
  logZonaPerdida: '{carta} est allée dans la Zone Perdue de {jogador}.',
  logRecuperouDescarte: '{jogador} a récupéré {carta} de la défausse.',
  logReordenouTopo: '{jogador} a regardé et réorganisé le dessus de son deck.',
  logReordenouTopoOponente: '{jogador} a regardé et réorganisé le dessus du deck de l’adversaire.',
  logReordenouTopoFundo: '{jogador} a regardé le dessus de son deck et a mis ces cartes en dessous.',
  logEmbaralhouDeckOponente: '{jogador} a fait mélanger le deck de l’adversaire.',
  escolhaAnexarEnergiasTopo: 'Choisissez les Énergies du dessus de votre deck à attacher (max {max}) :',
  escolhaBaixarTopoBanco: 'Choisissez le Pokémon du dessus de votre deck pour votre Banc (max {max}) :',
  escolhaEmbaralharDeckOponente: 'Le dessus du deck de votre adversaire est {carta}. Faire mélanger le deck de votre adversaire ?',
});
Object.assign(STRINGS.de, {
  zonaPerdida: 'Verlorene Zone',
  zonaPerdidaDe: 'Verlorene Zone von {nome} ({n}):',
  verZonaPerdida: 'Verlorene Zone ansehen',
  premioVirado: 'Aufgedeckte Preiskarte: {carta}',
  logZonaPerdida: '{carta} kam in die Verlorene Zone von {jogador}.',
  logRecuperouDescarte: '{jogador} nahm {carta} vom Ablagestapel zurück.',
  logReordenouTopo: '{jogador} sah sich die Oberseite des eigenen Decks an und ordnete sie neu.',
  logReordenouTopoOponente: '{jogador} sah sich die Oberseite des gegnerischen Decks an und ordnete sie neu.',
  logReordenouTopoFundo: '{jogador} sah sich die Oberseite des eigenen Decks an und legte die Karten darunter.',
  logEmbaralhouDeckOponente: '{jogador} ließ den Gegner das Deck mischen.',
  escolhaAnexarEnergiasTopo: 'Wähle die Energien von der Oberseite deines Decks zum Anlegen (max. {max}):',
  escolhaBaixarTopoBanco: 'Wähle das Pokémon von der Oberseite deines Decks für deine Bank (max. {max}):',
  escolhaEmbaralharDeckOponente: 'Oben auf dem Deck deines Gegners liegt {carta}. Gegner das Deck mischen lassen?',
});
Object.assign(STRINGS.it, {
  zonaPerdida: 'Zona Perduta',
  zonaPerdidaDe: 'Zona Perduta di {nome} ({n}):',
  verZonaPerdida: 'Vedi la Zona Perduta',
  premioVirado: 'Carta Premio scoperta: {carta}',
  logZonaPerdida: '{carta} è andata nella Zona Perduta di {jogador}.',
  logRecuperouDescarte: '{jogador} ha recuperato {carta} dagli scarti.',
  logReordenouTopo: '{jogador} ha guardato e riordinato la cima del proprio mazzo.',
  logReordenouTopoOponente: '{jogador} ha guardato e riordinato la cima del mazzo dell’avversario.',
  logReordenouTopoFundo: '{jogador} ha guardato la cima del proprio mazzo e ha messo quelle carte in fondo.',
  logEmbaralhouDeckOponente: '{jogador} ha fatto mescolare il mazzo all’avversario.',
  escolhaAnexarEnergiasTopo: 'Scegli le Energie dalla cima del tuo mazzo da assegnare (max {max}):',
  escolhaBaixarTopoBanco: 'Scegli il Pokémon dalla cima del tuo mazzo per la tua Panchina (max {max}):',
  escolhaEmbaralharDeckOponente: 'In cima al mazzo del tuo avversario c’è {carta}. Far mescolare il mazzo all’avversario?',
});

// ---- retomar batalha interrompida (r1 faixa na tela Batalhar,
// r2 slot por carreira, r3-r6 escopo/id/descartar versão
// anterior/salvar a cada ação — decisões do Guilherme,
// 2026-12-28; versão anterior descarta em silêncio, sem string
// de aviso) ----
Object.assign(STRINGS['pt-BR'], {
  batalhaEmAndamento: 'Batalha em andamento',
  batalhaSalvaDetalhe: 'Contra {nome} · turno {turno} · Prêmios {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Contra {nome} · preparação',
  batalhaSalvaFim: 'Contra {nome} · batalha terminada',
  batalhaSalvaEsperandoEscolha: 'esperando você escolher',
  batalhaSalvaVezOponente: 'vez do oponente',
  continuarBatalha: 'Continuar batalha',
  descartarBatalhaSalva: 'Descartar',
  confirmarDescartarBatalhaTitulo: 'Batalha em andamento',
  confirmarDescartarBatalhaTexto: 'Descartar a batalha em andamento e começar outra? Ela não paga recompensa nem entra no histórico.',
  comecarOutraBatalha: 'Começar outra',
  batalhaSalvaInvalida: 'A batalha salva estava inválida e foi descartada.',
});
Object.assign(STRINGS.en, {
  batalhaEmAndamento: 'Battle in progress',
  batalhaSalvaDetalhe: 'Against {nome} · turn {turno} · Prizes {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Against {nome} · setup',
  batalhaSalvaFim: 'Against {nome} · battle finished',
  batalhaSalvaEsperandoEscolha: 'waiting for your choice',
  batalhaSalvaVezOponente: "opponent's turn",
  continuarBatalha: 'Continue battle',
  descartarBatalhaSalva: 'Discard',
  confirmarDescartarBatalhaTitulo: 'Battle in progress',
  confirmarDescartarBatalhaTexto: 'Discard the battle in progress and start another? It pays no reward and does not enter the history.',
  comecarOutraBatalha: 'Start another',
  batalhaSalvaInvalida: 'The saved battle was invalid and was discarded.',
});
Object.assign(STRINGS.es, {
  batalhaEmAndamento: 'Batalla en curso',
  batalhaSalvaDetalhe: 'Contra {nome} · turno {turno} · Premios {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Contra {nome} · preparación',
  batalhaSalvaFim: 'Contra {nome} · batalla terminada',
  batalhaSalvaEsperandoEscolha: 'esperando tu elección',
  batalhaSalvaVezOponente: 'turno del rival',
  continuarBatalha: 'Continuar batalla',
  descartarBatalhaSalva: 'Descartar',
  confirmarDescartarBatalhaTitulo: 'Batalla en curso',
  confirmarDescartarBatalhaTexto: '¿Descartar la batalla en curso y empezar otra? No paga recompensa ni entra en el historial.',
  comecarOutraBatalha: 'Empezar otra',
  batalhaSalvaInvalida: 'La batalla guardada era inválida y fue descartada.',
});
Object.assign(STRINGS.fr, {
  batalhaEmAndamento: 'Combat en cours',
  batalhaSalvaDetalhe: 'Contre {nome} · tour {turno} · Récompenses {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Contre {nome} · préparation',
  batalhaSalvaFim: 'Contre {nome} · combat terminé',
  batalhaSalvaEsperandoEscolha: 'en attente de votre choix',
  batalhaSalvaVezOponente: "tour de l'adversaire",
  continuarBatalha: 'Continuer le combat',
  descartarBatalhaSalva: 'Abandonner',
  confirmarDescartarBatalhaTitulo: 'Combat en cours',
  confirmarDescartarBatalhaTexto: "Abandonner le combat en cours et en commencer un autre ? Il ne rapporte aucune récompense et n'entre pas dans l'historique.",
  comecarOutraBatalha: 'Commencer un autre',
  batalhaSalvaInvalida: 'Le combat enregistré était invalide et a été abandonné.',
});
Object.assign(STRINGS.de, {
  batalhaEmAndamento: 'Kampf läuft',
  batalhaSalvaDetalhe: 'Gegen {nome} · Zug {turno} · Preise {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Gegen {nome} · Vorbereitung',
  batalhaSalvaFim: 'Gegen {nome} · Kampf beendet',
  batalhaSalvaEsperandoEscolha: 'wartet auf deine Wahl',
  batalhaSalvaVezOponente: 'Zug des Gegners',
  continuarBatalha: 'Kampf fortsetzen',
  descartarBatalhaSalva: 'Verwerfen',
  confirmarDescartarBatalhaTitulo: 'Kampf läuft',
  confirmarDescartarBatalhaTexto: 'Den laufenden Kampf verwerfen und einen neuen beginnen? Er gibt keine Belohnung und kommt nicht in den Verlauf.',
  comecarOutraBatalha: 'Neuen beginnen',
  batalhaSalvaInvalida: 'Der gespeicherte Kampf war ungültig und wurde verworfen.',
});
Object.assign(STRINGS.it, {
  batalhaEmAndamento: 'Battaglia in corso',
  batalhaSalvaDetalhe: 'Contro {nome} · turno {turno} · Premi {premiosEu} × {premiosOponente}',
  batalhaSalvaPreparacao: 'Contro {nome} · preparazione',
  batalhaSalvaFim: 'Contro {nome} · battaglia finita',
  batalhaSalvaEsperandoEscolha: 'in attesa della tua scelta',
  batalhaSalvaVezOponente: "turno dell'avversario",
  continuarBatalha: 'Continua battaglia',
  descartarBatalhaSalva: 'Scarta',
  confirmarDescartarBatalhaTitulo: 'Battaglia in corso',
  confirmarDescartarBatalhaTexto: "Scartare la battaglia in corso e iniziarne un'altra? Non dà ricompensa e non entra nella cronologia.",
  comecarOutraBatalha: "Iniziane un'altra",
  batalhaSalvaInvalida: 'La battaglia salvata non era valida ed è stata scartata.',
});

// ---- C13/C14: ordem do Pokémon Checkup (escolha de quem joga o
// próximo turno, só quando o conflito muda o resultado) e morte
// súbita (vitória simultânea: partida nova, 1 Prêmio p/ cada um) ----
Object.assign(STRINGS['pt-BR'], {
  escolhaOrdemCheckupTitulo: 'Ordem do Pokémon Checkup:',
  escolhaCheckupCondicoesPrimeiro: 'Condições Especiais primeiro',
  escolhaCheckupEfeitosPrimeiro: 'Efeitos das cartas primeiro',
  morteSubitaTitulo: 'Morte súbita — 1 Prêmio para cada um',
  logMorteSubita: 'Os dois venceram ao mesmo tempo: morte súbita, partida nova com 1 Prêmio para cada um.',
});
Object.assign(STRINGS.en, {
  escolhaOrdemCheckupTitulo: 'Pokémon Checkup order:',
  escolhaCheckupCondicoesPrimeiro: 'Special Conditions first',
  escolhaCheckupEfeitosPrimeiro: 'Card effects first',
  morteSubitaTitulo: 'Sudden Death — 1 Prize card each',
  logMorteSubita: 'Both players won at the same time: Sudden Death, a new game with 1 Prize card each.',
});
Object.assign(STRINGS.es, {
  escolhaOrdemCheckupTitulo: 'Orden del Pokémon Checkup:',
  escolhaCheckupCondicoesPrimeiro: 'Condiciones Especiales primero',
  escolhaCheckupEfeitosPrimeiro: 'Efectos de las cartas primero',
  morteSubitaTitulo: 'Muerte súbita — 1 Premio para cada uno',
  logMorteSubita: 'Ambos ganaron al mismo tiempo: muerte súbita, partida nueva con 1 Premio para cada uno.',
});
Object.assign(STRINGS.fr, {
  escolhaOrdemCheckupTitulo: 'Ordre du Pokémon Checkup :',
  escolhaCheckupCondicoesPrimeiro: "Conditions Spéciales d'abord",
  escolhaCheckupEfeitosPrimeiro: "Effets des cartes d'abord",
  morteSubitaTitulo: 'Mort subite — 1 Récompense chacun',
  logMorteSubita: 'Les deux ont gagné en même temps : mort subite, nouvelle partie avec 1 Récompense chacun.',
});
Object.assign(STRINGS.de, {
  escolhaOrdemCheckupTitulo: 'Reihenfolge im Pokémon-Checkup:',
  escolhaCheckupCondicoesPrimeiro: 'Besondere Bedingungen zuerst',
  escolhaCheckupEfeitosPrimeiro: 'Karteneffekte zuerst',
  morteSubitaTitulo: 'Sudden Death — je 1 Preiskarte',
  logMorteSubita: 'Beide haben gleichzeitig gewonnen: Sudden Death, neues Spiel mit je 1 Preiskarte.',
});
Object.assign(STRINGS.it, {
  escolhaOrdemCheckupTitulo: 'Ordine del Pokémon Checkup:',
  escolhaCheckupCondicoesPrimeiro: 'Condizioni Speciali prima',
  escolhaCheckupEfeitosPrimeiro: 'Effetti delle carte prima',
  morteSubitaTitulo: 'Morte improvvisa — 1 Premio a testa',
  logMorteSubita: 'Entrambi hanno vinto allo stesso tempo: morte improvvisa, nuova partita con 1 Premio a testa.',
});

// Atualização do jogo no executável (rota 'atualizacao' do
// shell): bloco nas Configurações só no desktop com a rota —
// modo ao abrir (nunca/perguntar/automática), botão manual e
// modal de confirmação. Textos curtos, nas 6 línguas.
Object.assign(STRINGS['pt-BR'], {
  atualizacaoJogoTitulo: 'Atualização do jogo',
  atualizacaoNunca: 'Nunca verificar',
  atualizacaoPerguntar: 'Perguntar antes de atualizar',
  atualizacaoAutomatica: 'Atualizar automaticamente',
  atualizacaoVerificarAgora: 'Verificar agora',
  atualizacaoVerificando: 'Verificando…',
  atualizacaoDisponivelTitulo: 'Nova versão disponível',
  atualizacaoDisponivelTexto: 'A versão {versao} já saiu. Atualizar agora? O jogo reinicia para aplicar.',
  atualizacaoAtualizarAgora: 'Atualizar agora',
  atualizacaoJaAtualizado: 'O jogo já está na versão mais recente.',
  atualizacaoAplicando: 'Atualizando… o jogo vai reiniciar.',
  atualizacaoManualTexto: 'A versão {versao} precisa de um atualizador novo, e o update.exe não troca a si mesmo sozinho. Baixe o zip da versão nova no GitHub e extraia por cima desta pasta, mantendo a sua pasta save/.',
  atualizacaoBaixarManual: 'Baixar no GitHub',
  atualizacaoJogoFalhou: 'Erro ao tentar verificar a atualização (sem internet ou fonte indisponível).',
});
Object.assign(STRINGS.en, {
  atualizacaoJogoTitulo: 'Game update',
  atualizacaoNunca: 'Never check',
  atualizacaoPerguntar: 'Ask before updating',
  atualizacaoAutomatica: 'Update automatically',
  atualizacaoVerificarAgora: 'Check now',
  atualizacaoVerificando: 'Checking…',
  atualizacaoDisponivelTitulo: 'New version available',
  atualizacaoDisponivelTexto: 'Version {versao} is out. Update now? The game restarts to apply it.',
  atualizacaoAtualizarAgora: 'Update now',
  atualizacaoJaAtualizado: 'The game is already on the latest version.',
  atualizacaoAplicando: 'Updating… the game will restart.',
  atualizacaoManualTexto: 'Version {versao} needs a new updater, and update.exe does not replace itself by itself. Download the new version zip from GitHub and extract it over this folder, keeping your save/ folder.',
  atualizacaoBaixarManual: 'Download on GitHub',
  atualizacaoJogoFalhou: 'Error checking for updates (offline or source unavailable).',
});
Object.assign(STRINGS.es, {
  atualizacaoJogoTitulo: 'Actualización del juego',
  atualizacaoNunca: 'Nunca comprobar',
  atualizacaoPerguntar: 'Preguntar antes de actualizar',
  atualizacaoAutomatica: 'Actualizar automáticamente',
  atualizacaoVerificarAgora: 'Comprobar ahora',
  atualizacaoVerificando: 'Comprobando…',
  atualizacaoDisponivelTitulo: 'Nueva versión disponible',
  atualizacaoDisponivelTexto: 'La versión {versao} ya salió. ¿Actualizar ahora? El juego se reinicia para aplicarla.',
  atualizacaoAtualizarAgora: 'Actualizar ahora',
  atualizacaoJaAtualizado: 'El juego ya está en la versión más reciente.',
  atualizacaoAplicando: 'Actualizando… el juego se reiniciará.',
  atualizacaoManualTexto: 'La versión {versao} necesita un actualizador nuevo, y update.exe no se reemplaza a sí mismo solo. Descarga el zip de la versión nueva en GitHub y extráelo sobre esta carpeta, manteniendo tu carpeta save/.',
  atualizacaoBaixarManual: 'Descargar en GitHub',
  atualizacaoJogoFalhou: 'Error al comprobar la actualización (sin internet o fuente no disponible).',
});
Object.assign(STRINGS.fr, {
  atualizacaoJogoTitulo: 'Mise à jour du jeu',
  atualizacaoNunca: 'Ne jamais vérifier',
  atualizacaoPerguntar: 'Demander avant de mettre à jour',
  atualizacaoAutomatica: 'Mettre à jour automatiquement',
  atualizacaoVerificarAgora: 'Vérifier maintenant',
  atualizacaoVerificando: 'Vérification…',
  atualizacaoDisponivelTitulo: 'Nouvelle version disponible',
  atualizacaoDisponivelTexto: 'La version {versao} est sortie. Mettre à jour maintenant ? Le jeu redémarre pour l’appliquer.',
  atualizacaoAtualizarAgora: 'Mettre à jour',
  atualizacaoJaAtualizado: 'Le jeu est déjà à la dernière version.',
  atualizacaoAplicando: 'Mise à jour… le jeu va redémarrer.',
  atualizacaoManualTexto: 'La version {versao} nécessite un nouvel outil de mise à jour, et update.exe ne se remplace pas tout seul. Téléchargez le zip de la nouvelle version sur GitHub et extrayez-le par-dessus ce dossier, en gardant votre dossier save/.',
  atualizacaoBaixarManual: 'Télécharger sur GitHub',
  atualizacaoJogoFalhou: "Erreur lors de la vérification de la mise à jour (hors ligne ou source indisponible).",
});
Object.assign(STRINGS.de, {
  atualizacaoJogoTitulo: 'Spiel-Update',
  atualizacaoNunca: 'Nie prüfen',
  atualizacaoPerguntar: 'Vor dem Update fragen',
  atualizacaoAutomatica: 'Automatisch aktualisieren',
  atualizacaoVerificarAgora: 'Jetzt prüfen',
  atualizacaoVerificando: 'Prüfe…',
  atualizacaoDisponivelTitulo: 'Neue Version verfügbar',
  atualizacaoDisponivelTexto: 'Version {versao} ist da. Jetzt aktualisieren? Das Spiel startet neu, um sie anzuwenden.',
  atualizacaoAtualizarAgora: 'Jetzt aktualisieren',
  atualizacaoJaAtualizado: 'Das Spiel ist schon auf der neuesten Version.',
  atualizacaoAplicando: 'Aktualisiere… das Spiel startet neu.',
  atualizacaoManualTexto: 'Version {versao} braucht einen neuen Updater, und update.exe ersetzt sich nicht von selbst. Lade das Zip der neuen Version auf GitHub herunter und entpacke es über diesen Ordner, behalte dabei deinen save/-Ordner.',
  atualizacaoBaixarManual: 'Auf GitHub herunterladen',
  atualizacaoJogoFalhou: 'Fehler beim Prüfen auf Updates (offline oder Quelle nicht verfügbar).',
});
Object.assign(STRINGS.it, {
  atualizacaoJogoTitulo: 'Aggiornamento del gioco',
  atualizacaoNunca: 'Non controllare mai',
  atualizacaoPerguntar: "Chiedi prima di aggiornare",
  atualizacaoAutomatica: 'Aggiorna automaticamente',
  atualizacaoVerificarAgora: 'Controlla ora',
  atualizacaoVerificando: 'Controllo…',
  atualizacaoDisponivelTitulo: 'Nuova versione disponibile',
  atualizacaoDisponivelTexto: 'La versione {versao} è uscita. Aggiornare ora? Il gioco si riavvia per applicarla.',
  atualizacaoAtualizarAgora: 'Aggiorna ora',
  atualizacaoJaAtualizado: "Il gioco è già all'ultima versione.",
  atualizacaoAplicando: 'Aggiornamento… il gioco si riavvierà.',
  atualizacaoManualTexto: 'La versione {versao} richiede un nuovo updater, e update.exe non sostituisce da solo se stesso. Scarica lo zip della nuova versione su GitHub ed estrailo sopra questa cartella, mantenendo la tua cartella save/.',
  atualizacaoBaixarManual: 'Scarica su GitHub',
  atualizacaoJogoFalhou: 'Errore durante il controllo degli aggiornamenti (offline o fonte non disponibile).',
});

// ---- Clone beta test: líderes de ginásio ----
// Versão beta identificada na barra (o save beta é isolado e
// não atualiza; ver platform.js).
for (const lingua of Object.keys(STRINGS)) {
  Object.assign(STRINGS[lingua], { version: 'v0.17.4-beta' });
}
Object.assign(STRINGS['pt-BR'], {
  lideresGinasio: 'Líderes de ginásio',
  liderNome: 'Líder de {tipo}',
  liderDesbloqueio: 'Vença {n} batalhas aleatórias contra {tipo} para desbloquear ({atual}/{total})',
  liderDesbloqueado: 'Desbloqueado',
  liderMedalha: 'Medalha conquistada',
  liderSemMedalha: 'Sem medalha',
  liderRecompensa: 'Vitória: {moedas} moedas + {pacotes} pacotes + 1 carta do deck do líder · Derrota: {derrota} moedas',
  enfrentarLider: 'Enfrentar líder',
  liderDificuldadeBloqueada: 'Vença a dificuldade anterior para liberar',
  atalhoLideresSub: 'Medalhas e recompensas',
  logLiderMedalha: 'Medalha do líder de {tipo} conquistada!',
  logLiderDesbloqueado: 'Líder de {tipo} desbloqueado!',
  logLiderProximaDificuldade: 'Dificuldade {dificuldade} do líder liberada.',
});
Object.assign(STRINGS.en, {
  lideresGinasio: 'Gym leaders',
  liderNome: '{tipo} leader',
  liderDesbloqueio: 'Win {n} random battles against {tipo} to unlock ({atual}/{total})',
  liderDesbloqueado: 'Unlocked',
  liderMedalha: 'Badge earned',
  liderSemMedalha: 'No badge yet',
  liderRecompensa: 'Win: {moedas} coins + {pacotes} packs + 1 card from the leader deck · Loss: {derrota} coins',
  enfrentarLider: 'Challenge leader',
  liderDificuldadeBloqueada: 'Win the previous difficulty to unlock',
  atalhoLideresSub: 'Badges and rewards',
  logLiderMedalha: '{tipo} leader badge earned!',
  logLiderDesbloqueado: '{tipo} leader unlocked!',
  logLiderProximaDificuldade: 'Leader difficulty {dificuldade} unlocked.',
});
Object.assign(STRINGS.es, {
  lideresGinasio: 'Líderes de gimnasio',
  liderNome: 'Líder de {tipo}',
  liderDesbloqueio: 'Gana {n} batallas aleatorias contra {tipo} para desbloquear ({atual}/{total})',
  liderDesbloqueado: 'Desbloqueado',
  liderMedalha: 'Medalla conseguida',
  liderSemMedalha: 'Sin medalla',
  liderRecompensa: 'Victoria: {moedas} monedas + {pacotes} sobres + 1 carta del mazo del líder · Derrota: {derrota} monedas',
  enfrentarLider: 'Desafiar al líder',
  liderDificuldadeBloqueada: 'Gana la dificultad anterior para desbloquear',
  atalhoLideresSub: 'Medallas y recompensas',
  logLiderMedalha: '¡Medalla del líder de {tipo} conseguida!',
  logLiderDesbloqueado: '¡Líder de {tipo} desbloqueado!',
  logLiderProximaDificuldade: 'Dificultad {dificuldade} del líder desbloqueada.',
});
Object.assign(STRINGS.fr, {
  lideresGinasio: "Champions d'arène",
  liderNome: 'Champion {tipo}',
  liderDesbloqueio: 'Gagnez {n} combats aléatoires contre {tipo} pour débloquer ({atual}/{total})',
  liderDesbloqueado: 'Débloqué',
  liderMedalha: 'Badge obtenu',
  liderSemMedalha: 'Pas encore de badge',
  liderRecompensa: 'Victoire : {moedas} pièces + {pacotes} boosters + 1 carte du deck du champion · Défaite : {derrota} pièces',
  enfrentarLider: 'Affronter le champion',
  liderDificuldadeBloqueada: 'Gagnez la difficulté précédente pour débloquer',
  atalhoLideresSub: 'Badges et récompenses',
  logLiderMedalha: 'Badge du champion {tipo} obtenu !',
  logLiderDesbloqueado: 'Champion {tipo} débloqué !',
  logLiderProximaDificuldade: 'Difficulté {dificuldade} du champion débloquée.',
});
Object.assign(STRINGS.de, {
  lideresGinasio: 'Arenaleiter',
  liderNome: '{tipo}-Arenaleiter',
  liderDesbloqueio: 'Gewinne {n} Zufallskämpfe gegen {tipo} zum Freischalten ({atual}/{total})',
  liderDesbloqueado: 'Freigeschaltet',
  liderMedalha: 'Orden erhalten',
  liderSemMedalha: 'Noch kein Orden',
  liderRecompensa: 'Sieg: {moedas} Münzen + {pacotes} Booster + 1 Karte aus dem Deck des Leiters · Niederlage: {derrota} Münzen',
  enfrentarLider: 'Leiter herausfordern',
  liderDificuldadeBloqueada: 'Gewinne die vorherige Schwierigkeit zum Freischalten',
  atalhoLideresSub: 'Orden und Belohnungen',
  logLiderMedalha: 'Orden des {tipo}-Arenaleiters erhalten!',
  logLiderDesbloqueado: '{tipo}-Arenaleiter freigeschaltet!',
  logLiderProximaDificuldade: 'Schwierigkeit {dificuldade} des Leiters freigeschaltet.',
});
Object.assign(STRINGS.it, {
  lideresGinasio: 'Capipalestra',
  liderNome: 'Capopalestra {tipo}',
  liderDesbloqueio: 'Vinci {n} battaglie casuali contro {tipo} per sbloccare ({atual}/{total})',
  liderDesbloqueado: 'Sbloccato',
  liderMedalha: 'Medaglia ottenuta',
  liderSemMedalha: 'Nessuna medaglia',
  liderRecompensa: 'Vittoria: {moedas} monete + {pacotes} bustine + 1 carta del mazzo del capopalestra · Sconfitta: {derrota} monete',
  enfrentarLider: 'Sfida il capopalestra',
  liderDificuldadeBloqueada: 'Vinci la difficoltà precedente per sbloccare',
  atalhoLideresSub: 'Medaglie e ricompense',
  logLiderMedalha: 'Medaglia del capopalestra {tipo} ottenuta!',
  logLiderDesbloqueado: 'Capopalestra {tipo} sbloccato!',
  logLiderProximaDificuldade: 'Difficoltà {dificuldade} del capopalestra sbloccata.',
});
