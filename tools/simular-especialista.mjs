// Simulação IA vs IA do especialista (v0.11) com o motor real
// (battle.js + ai.js), para calibrar as faixas. Não altera o jogo.
// Uso: node tools/simular-especialista.mjs [--jogos N]
//
// Confrontos (deck novo do especialista a cada partida, tipo
// rodando pelos 9, lado alternado, guard de turnos):
//   facil    vs decks iniciais   (especialista deve vencer < 50%)
//   lendario vs referência forte (deve vencer a maioria)
//   nivelado vs deck inicial     (perto de 50%)
//   nivelado vs referência forte (perto de 50%)
// A referência forte é um deck de Água gerado pela receita
// Experiente (Mega Feraligatr ex, faixa experiente na avaliação;
// proxy de deck forte do jogador, não deck de campeonato).
import { readFileSync } from 'node:fs';
import { createBattle, expandDeck, startBattle } from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';
import {
  gerarDeckEspecialista, avaliarDeck, TIPOS_OPONENTE,
} from '../jogo/js/core/especialista.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const starters = ler('../jogo/data/decks-iniciais.json');
const colecoes = ler('../jogo/data/colecoes.json');

const JOGOS = Number(process.argv[process.argv.indexOf('--jogos') + 1]) || 30;

function rngSemeado(seed) {
  let estado = seed;
  return () => {
    estado |= 0;
    estado = (estado + 0x6D2B79F5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jogar(cartasA, cartasB, seed) {
  try {
    const state = createBattle({
      deckA: expandDeck(cartasA), deckB: expandDeck(cartasB),
      cards, effects: efeitos, markers: marcadores, seed,
      nomes: ['A', 'B'], iaA: true, iaB: true,
    });
    startBattle(state);
    let guard = 0;
    let turnoParado = 0;
    let ultimoTurno = -1;
    while (state.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(state, state.jogadorAtual);
      let g2 = 0;
      while (state.pendente && g2++ < 10) aiResolvePending(state);
      if (state.pendente) return { travou: 'pendente', turnos: state.contagemTurnos };
      // IA repetindo ação sem encerrar o turno (ex.: habilidade sem
      // limite): o contador de turnos não anda.
      turnoParado = state.contagemTurnos === ultimoTurno ? turnoParado + 1 : 0;
      ultimoTurno = state.contagemTurnos;
      if (turnoParado > 30) return { travou: 'turno parado', turnos: state.contagemTurnos };
    }
    if (state.fase !== 'fim') return { travou: 'guard', turnos: state.contagemTurnos };
    return { vencedor: state.vencedor, motivo: state.motivoVitoria, turnos: state.contagemTurnos };
  } catch (e) {
    return { travou: `erro: ${e.message}`, turnos: 0 };
  }
}

// gerarEspecialista(i) -> deck gerado da partida i; cartasOponente(i)
// -> cartas do outro lado. Alterna quem é o jogador 0.
function confronto(nome, gerarEspecialista, cartasOponente, jogos = JOGOS) {
  const r = { vitorias: 0, derrotas: 0, travou: 0, turnos: 0, erros: [] };
  for (let i = 0; i < jogos; i++) {
    const especialista = gerarEspecialista(i);
    const oponente = cartasOponente(i);
    const invertido = i % 2 === 1;
    const res = invertido
      ? jogar(oponente, especialista.cartas, 1000 + i * 37)
      : jogar(especialista.cartas, oponente, 1000 + i * 37);
    if (res.travou) {
      r.travou++;
      r.erros.push(`${especialista.tipo}/${especialista.arquetipo}: ${res.travou}`);
      continue;
    }
    const venceu = invertido ? res.vencedor === 1 : res.vencedor === 0;
    if (venceu) r.vitorias++; else r.derrotas++;
    r.turnos += res.turnos;
  }
  const validos = r.vitorias + r.derrotas;
  const pct = validos ? Math.round(100 * r.vitorias / validos) : null;
  console.log(`${nome}: ${r.vitorias}x${r.derrotas} (${pct}%) `
    + `turnos médios ${validos ? Math.round(10 * r.turnos / validos) / 10 : '-'} `
    + `travou ${r.travou}${r.erros.length ? ` [${[...new Set(r.erros)].join(' | ')}]` : ''}`);
  return { nome, ...r, pct };
}

const chavesIniciais = Object.keys(starters);
console.log('== Pontuação dos decks iniciais ==');
for (const chave of chavesIniciais) {
  const avaliacao = avaliarDeck(starters[chave].cartas, { cardsById: cards, efeitos });
  console.log(`${starters[chave].nome}: ${avaliacao.pontos} pts (${avaliacao.faixa})`);
}

const referencia = gerarDeckEspecialista({
  cardsById: cards, efeitos, dificuldade: 'experiente', tipo: 'Water',
  rng: rngSemeado(1), colecoes,
});
console.log(`Referência forte: ${referencia.arquetipo} `
  + `${referencia.pontos} pts (${avaliarDeck(referencia.cartas, { cardsById: cards, efeitos }).faixa})`);

const gerar = (dificuldade, extra = {}) => (i) => gerarDeckEspecialista({
  cardsById: cards, efeitos, dificuldade,
  tipo: TIPOS_OPONENTE[i % TIPOS_OPONENTE.length],
  rng: rngSemeado(5000 + i * 131), colecoes, ...extra,
});
const inicialDaVez = (i) => starters[chavesIniciais[i % chavesIniciais.length]].cartas;

console.log('\n== Confrontos ==');
confronto('facil vs decks iniciais', gerar('facil'), inicialDaVez);
confronto('medio vs decks iniciais', gerar('medio'), inicialDaVez);
confronto('dificil vs decks iniciais', gerar('dificil'), inicialDaVez);
confronto('experiente vs decks iniciais', gerar('experiente'), inicialDaVez);
confronto('lendario vs referência forte', gerar('lendario'), () => referencia.cartas);
confronto('nivelado vs deck inicial',
  (i) => gerarDeckEspecialista({
    cardsById: cards, efeitos, dificuldade: 'nivelado', tipo: 'aleatorio',
    rng: rngSemeado(9000 + i * 131), deckJogador: inicialDaVez(i), colecoes,
  }),
  inicialDaVez);
confronto('nivelado vs referência forte',
  (i) => gerarDeckEspecialista({
    cardsById: cards, efeitos, dificuldade: 'nivelado', tipo: 'aleatorio',
    rng: rngSemeado(13000 + i * 131), deckJogador: referencia.cartas, colecoes,
  }),
  () => referencia.cartas);
