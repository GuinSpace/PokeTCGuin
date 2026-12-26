// Nomes de personagem da IA aleatória/especialista/Nivelado
// (v0.16.0, pedido do Guilherme em 2026-12-24).
//
// Antes o oponente dessas batalhas se chamava "IA Água", "IA Fogo"
// etc. — o nome entregava o tipo sorteado e matava a surpresa (o
// tipo aleatório só aparece quando as cartas são reveladas). Agora
// cada partida sorteia um nome de pessoa, original, sem relação
// com personagens de jogos/série Pokémon e sem nome de tipo/
// elemento em nenhuma das 6 línguas do jogo.
//
// A lista que vale é a do arquivo editável `jogo/nomes-ia.txt`
// (um nome por linha, linhas começando com # são ignoradas),
// lido na abertura do jogo e relido ao entrar na tela Batalhar.
// Se o arquivo faltar, estiver vazio/só com comentários ou não
// puder ser lido, vale a reserva embutida abaixo — o jogo nunca
// trava nem volta para "IA <tipo>".
//
// Regras por modo (conferidas em main.js):
// - aleatória/especialista/Nivelado e teste do construtor:
//   nome sorteado desta lista, sem repetir o da partida anterior
//   quando há alternativa; revanche/histórico mantêm o nome da
//   partida original (histórico antigo "IA <tipo>" sorteia um
//   nome novo na revanche, p/ não vazar o tipo de novo);
// - deck do oponente escolhido por ele (Modo Livre, IA vs IA,
//   lista competitiva e revanche dela): nome = nome do deck/lista;
// - Rival: nome do rival configurado; Espelho: nome dele.

export const NOMES_IA_PADRAO = [
  // Português
  'Rafael', 'Camila', 'Thiago', 'Beatriz', 'Felipe', 'Larissa',
  'Bruno', 'Aline', 'Vanessa', 'André', 'Patrícia', 'Rodrigo',
  'Fernanda', 'Gustavo', 'Renata', 'Caio', 'Mariana', 'Vinícius',
  'Tatiana', 'Eduardo',
  // Espanhol
  'Alejandro', 'Carmen', 'Javier', 'Lucía', 'Miguel', 'Isabel',
  'Fernando', 'Sofía', 'Ricardo', 'Pilar', 'Santiago', 'Daniela',
  'Andrés', 'Natalia', 'Jorge', 'Elena',
  // Francês
  'Mathieu', 'Camille', 'Antoine', 'Léa', 'Hugo', 'Chloé',
  'Louis', 'Manon', 'Gabriel', 'Emma', 'Raphaël', 'Jade',
  'Nathan', 'Zoé', 'Arthur', 'Inès',
  // Alemão
  'Jonas', 'Hannah', 'Fabian', 'Mia', 'Felix', 'Lena',
  'Lukas', 'Anna', 'Tim', 'Laura', 'Jan', 'Marie',
  'Niklas', 'Sophie', 'David', 'Julia', 'Simon', 'Katharina',
  // Italiano
  'Alessandro', 'Francesca', 'Lorenzo', 'Giulia', 'Matteo',
  'Chiara', 'Francesco', 'Alessia', 'Marco', 'Federica',
  'Andrea', 'Valentina', 'Simone', 'Martina', 'Davide', 'Sara',
  // Inglês
  'Oliver', 'Amelia', 'Jack', 'Charlotte', 'Henry', 'Evelyn',
  'Benjamin', 'Harper', 'Samuel', 'Abigail', 'Daniel', 'Ella',
  'Matthew', 'Scarlett', 'Joseph', 'Grace',
];

const MAX_NOMES = 500;
const MAX_TAMANHO_NOME = 48;

// Limpa uma lista de nomes qualquer (arquivo editado ou reserva):
// tira espaços das pontas, junta espaços repetidos, corta nome
// gigante, remove repetidos sem diferenciar maiúsculas/acentos de
// caixa e descarta linha que não parece nome (HTML, JSON etc. —
// protege contra servidor que devolve a página do jogo no lugar
// do arquivo). Nunca lança.
export function limparNomesIA(nomes) {
  const vistos = new Set();
  const limpos = [];
  for (const bruto of Array.isArray(nomes) ? nomes : []) {
    if (typeof bruto !== 'string') continue;
    const nome = bruto.replace(/\s+/g, ' ').trim()
      .slice(0, MAX_TAMANHO_NOME).trim();
    if (!nome || nome.startsWith('#') ||
        /[<>{}[\]\\/;="]/.test(nome)) continue;
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    limpos.push(nome);
    if (limpos.length >= MAX_NOMES) break;
  }
  return limpos;
}

// Lê o texto do nomes-ia.txt: um nome por linha, linha vazia e
// linha começando com # (comentário) ignoradas, BOM e CRLF do
// Bloco de Notas aceitos. Devolve [] se não sobrar nome nenhum.
export function analisarNomesIA(texto) {
  if (typeof texto !== 'string') return [];
  const linhas = texto.replace(/^﻿/, '').split(/\r\n|\r|\n/)
    .filter((linha) => {
      const t = linha.trim();
      return t !== '' && !t.startsWith('#');
    });
  return limparNomesIA(linhas);
}

// Lista que vale: a do arquivo, se tiver pelo menos um nome;
// senão (arquivo ausente, vazio, só comentários ou ilegível) a
// reserva embutida. Sempre devolve uma cópia nova.
export function listaNomesIA(texto) {
  const doArquivo = analisarNomesIA(texto);
  return doArquivo.length ? doArquivo : [...NOMES_IA_PADRAO];
}

// Sorteia um nome da lista sem repetir nenhum dos `evitar`
// (nome da partida anterior, nome do jogador, nome do rival)
// quando há alternativa; com um nome só na lista, repete esse
// mesmo. Lista vazia/ilegível cai na reserva embutida.
export function sortearNomeIA(nomes, { evitar = null,
  aleatorio = Math.random } = {}) {
  let lista = limparNomesIA(nomes);
  if (!lista.length) lista = [...NOMES_IA_PADRAO];
  const evitarSet = new Set(
    (Array.isArray(evitar) ? evitar : [evitar])
      .filter((n) => typeof n === 'string' && n.trim())
      .map((n) => n.trim().toLocaleLowerCase('pt-BR')));
  const candidatos = lista.filter(
    (n) => !evitarSet.has(n.toLocaleLowerCase('pt-BR')));
  const pool = candidatos.length ? candidatos : lista;
  const indice = Math.min(pool.length - 1,
    Math.max(0, Math.floor(aleatorio() * pool.length)));
  return pool[indice];
}

// Nome antigo que vazava o tipo ("IA Água", "IA 1 — ...", "IA"
// sozinho). Serve p/ revanche de histórico anterior à v0.16.0
// não reutilizar esse nome na partida nova.
export function nomeLegadoIA(nome) {
  return typeof nome !== 'string' || !nome.trim() ||
    /^ia(\s|—|-|$)/i.test(nome.trim());
}

// Nome do oponente numa revanche, por modo:
// - Espelho: nome dele; Rival: nome do rival configurado agora;
// - competitivo (deck/lista escolhido): nome da lista, como na
//   partida original;
// - aleatória e demais: o mesmo nome de pessoa da partida
//   original; se o histórico é antigo e o nome vazava o tipo
//   ("IA <tipo>"), sorteia um nome novo (evitando `evitar`).
export function nomeParaRevanche(entrada, { nomeJogador = '',
  nomeRival = '', nomes = null, evitar = null,
  aleatorio = Math.random } = {}) {
  const tipo = entrada?.tipo || entrada?.tipoBatalha || null;
  if (tipo === 'espelho' && nomeJogador.trim()) return nomeJogador.trim();
  if (tipo === 'rival' && nomeRival.trim()) return nomeRival.trim();
  const original = typeof entrada?.nomeOponente === 'string'
    ? entrada.nomeOponente.trim() : '';
  if (original && !nomeLegadoIA(original)) return original;
  return sortearNomeIA(nomes, { evitar, aleatorio });
}

// Nome de quem pilota um deck escolhido por ele (Modo Livre,
// IA vs IA): o nome do deck/lista. Deck sem nome (não deveria
// acontecer) sorteia um nome de pessoa — nunca "IA <tipo>".
export function nomeDoDeckEscolhido(nomeDeck, { nomes = null,
  evitar = null, aleatorio = Math.random } = {}) {
  const nome = typeof nomeDeck === 'string' ? nomeDeck.trim() : '';
  return nome || sortearNomeIA(nomes, { evitar, aleatorio });
}
