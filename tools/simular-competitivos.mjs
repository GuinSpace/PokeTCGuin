// Simulação IA vs IA das listas competitivas jogáveis (v0.12):
// cada lista enfrenta um deck inicial com sementes variadas, p/
// conferir que a pilotagem genérica não trava/quebra com decks
// reais. Uso: node tools/simular-competitivos.mjs [--jogos N]
import { readFileSync } from 'node:fs';
import { createBattle, expandDeck, startBattle }
  from '../jogo/js/core/battle.js';
import { aiTakeTurn, aiResolvePending } from '../jogo/js/core/ai.js';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cards = ler('../jogo/data/cartas.en.json');
const efeitos = ler('../jogo/data/efeitos.json');
const marcadores = ler('../jogo/data/marcadores.json');
const starters = ler('../jogo/data/decks-iniciais.json');
const starter = starters.grama.cartas || starters.grama;
const listas = ler('../jogo/data/decks-competitivos.json').listas
  .filter((l) => !l.aguardando);
const JOGOS = Number(process.argv[process.argv.indexOf('--jogos') + 1]) || 3;

function jogar(a, b, seed) {
  try {
    const st = createBattle({
      deckA: expandDeck(a), deckB: expandDeck(b), cards,
      effects: efeitos, markers: marcadores, seed,
      nomes: ['A', 'B'], iaA: true, iaB: true,
    });
    startBattle(st);
    let guard = 0; let parado = 0; let ultimo = -1;
    while (st.fase === 'jogando' && guard++ < 400) {
      aiTakeTurn(st, st.jogadorAtual);
      let g2 = 0;
      while (st.pendente && g2++ < 10) aiResolvePending(st);
      if (st.pendente) return 'pendente';
      parado = st.contagemTurnos === ultimo ? parado + 1 : 0;
      ultimo = st.contagemTurnos;
      if (parado > 30) return 'turno-parado';
    }
    return st.fase === 'jogando' ? 'guard'
      : `ok vencedor=${st.vencedor} turnos=${st.contagemTurnos}`;
  } catch (e) { return `ERRO ${e.message}`; }
}

let problemas = 0;
for (const lista of listas) {
  const resultados = [];
  for (let i = 0; i < JOGOS; i++) {
    resultados.push(jogar(lista.cartas, starter, 1000 + i * 137));
  }
  const ruins = resultados.filter((r) => !r.startsWith('ok'));
  problemas += ruins.length;
  console.log(`${lista.arquetipo} — ${lista.jogador}: ` +
    resultados.join(' ; '));
}
console.log(`\n${listas.length} listas jogáveis × ${JOGOS} jogos; ` +
  `${problemas} problema(s).`);
process.exit(problemas ? 1 : 0);
