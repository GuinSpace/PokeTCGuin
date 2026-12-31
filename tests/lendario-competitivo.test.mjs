import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sortearListaCompetitivaLendario } from '../jogo/js/core/competitivos.js';
import { recompensaEspecialista } from '../jogo/js/core/especialista.js';

const listas = [
  { id: 'a', jogador: 'Ana Real', arquetipo: 'Fraco', cartas: [{ id: 'x', quantidade: 60 }] },
  { id: 'b', jogador: 'Bruno Real', arquetipo: 'Forte', cartas: [{ id: 'y', quantidade: 60 }] },
];

test('Lendário sorteia qualquer competitivo, inclusive arquétipo fraco', () => {
  assert.equal(sortearListaCompetitivaLendario(listas, () => 0).jogador, 'Ana Real');
  assert.equal(sortearListaCompetitivaLendario(listas, () => 0.99).jogador, 'Bruno Real');
  assert.equal(sortearListaCompetitivaLendario([], () => 0), null);
});

test('recompensa Lendário mantida', () => {
  const r = recompensaEspecialista({ faixa: 'lendario', vitoria: true, promos: ['p1'], rng: () => 0 });
  assert.equal(r.moedas, 900);
  assert.equal(r.pacotes, 3);
  assert.equal(r.promoId, 'p1');
});

test('main liga Lendário e Nivelado topo ao competitivo com nome real; Rival preservado', () => {
  const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /faixaNivelado === 'lendario'/);
  assert.match(main, /nomeOponente = listaLendario\.jogador/);
  assert.match(main, /meta\.faixa = 'lendario'/);
  assert.match(main, /nomeOponente = profile\.configuracoes\.nomeRival/);
});
