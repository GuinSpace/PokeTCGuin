// c16 — Decks Competitivos: mesmo jogador + mesmas 60 cartas em
// outro torneio é a MESMA lista na biblioteca (dedup), sobrevivendo
// a ocorrência mais recente com selos/metadados das outras
// preservados. Posse por nome NÃO foi selecionada: posse continua
// por id exato (outra arte/reimpressão do mesmo nome não conta).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  deduplicarListasCompetitivas, mesclarListasCompetitivas,
  chavesListaCompetitiva, posseListaCompetitiva,
} from '../jogo/js/core/competitivos.js';

const texto = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const en = JSON.parse(texto('../jogo/data/cartas.en.json'));
const biblioteca = JSON.parse(
  texto('../jogo/data/decks-competitivos.json')).listas;

const CARTAS = [{ id: 'sv06-128', quantidade: 4 },
  { id: 'mee-001', quantidade: 56 }];
const lista = (extra = {}) => ({
  id: 'lim-a', arquetipo: 'Dragapult', jogador: 'Ana Souza',
  torneio: 'Regional A', data: '2026-01-01', colocacao: 1,
  cartas: CARTAS, naoResolvidas: [], aguardando: false,
  fonte: 'Limitless TCG', ...extra,
});
const outraOcorrencia = (extra = {}) => lista({
  id: 'lim-b', torneio: 'Regional B', data: '2026-01-08',
  colocacao: 8, ...extra,
});

test('c16: mesmo jogador, mesmas 60, outro torneio = uma lista só', () => {
  const antiga = lista({ favorito: true,
    fonteUrl: 'https://exemplo/a', arquetipoId: 'dragapult' });
  // Grafia do jogador varia (caixa/pontuação), torneio/data/
  // colocação são outros: continua a mesma lista.
  const nova = outraOcorrencia({ jogador: 'ANA  SOUZA!' });
  for (const entrada of [[antiga, nova], [nova, antiga]]) {
    const dedup = deduplicarListasCompetitivas(entrada);
    assert.equal(dedup.length, 1);
    const [sobrevivente] = dedup;
    // Sobrevive a mais recente, com o selo de colocação dela
    // (coerente com torneio/data), não o 1º do torneio antigo.
    assert.equal(sobrevivente.id, 'lim-b');
    assert.equal(sobrevivente.torneio, 'Regional B');
    assert.equal(sobrevivente.data, '2026-01-08');
    assert.equal(sobrevivente.colocacao, 8);
    // Selos/metadados da ocorrência antiga preservados.
    assert.equal(sobrevivente.favorito, true);
    assert.equal(sobrevivente.fonteUrl, 'https://exemplo/a');
    assert.equal(sobrevivente.arquetipoId, 'dragapult');
    assert.equal(sobrevivente.aguardando, false);
  }
  assert.ok(chavesListaCompetitiva(antiga)
    .some((c) => c.startsWith('jcartas:ana souza|')));
});

test('c16: mescla não conta como nova e grava a sobrevivente', () => {
  const antiga = lista({ favorito: true,
    fonteUrl: 'https://exemplo/a' });
  const { listas, adicionadas, atualizadas } =
    mesclarListasCompetitivas([antiga], [outraOcorrencia()]);
  assert.equal(listas.length, 1);
  assert.equal(adicionadas.length, 0); // não é lista nova
  assert.equal(atualizadas.length, 1); // mas a nova ocorrência grava
  assert.equal(atualizadas[0].torneio, 'Regional B');
  assert.equal(atualizadas[0].favorito, true);
  assert.equal(atualizadas[0].fonteUrl, 'https://exemplo/a');
  // Atualizar de novo com a mesma ocorrência: nada muda.
  const deNovo = mesclarListasCompetitivas(listas,
    [outraOcorrencia()]);
  assert.equal(deNovo.listas.length, 1);
  assert.equal(deNovo.adicionadas.length, 0);
  assert.equal(deNovo.atualizadas.length, 0);
});

test('c16: metadado que só a cópia antiga traz entra e atualiza', () => {
  // Existente é a mais recente, sem fonteUrl; a que chega é a
  // ocorrência antiga com fonteUrl/favorito: a lista continua uma
  // só, mas o metadado preservado precisa ser gravado.
  const { listas, adicionadas, atualizadas } =
    mesclarListasCompetitivas([outraOcorrencia()],
      [lista({ favorito: true, fonteUrl: 'https://exemplo/a' })]);
  assert.equal(listas.length, 1);
  assert.equal(adicionadas.length, 0);
  assert.equal(listas[0].torneio, 'Regional B');
  assert.equal(listas[0].favorito, true);
  assert.equal(listas[0].fonteUrl, 'https://exemplo/a');
  assert.equal(atualizadas.length, 1);
  assert.equal(atualizadas[0], listas[0]);
});

test('c16: padrão de normalização não apaga metadado real', () => {
  const nova = outraOcorrencia({ arquetipo: 'Outro',
    colocacao: null, fonte: undefined });
  const [sobrevivente] = deduplicarListasCompetitivas(
    [lista({ fonte: 'Fonte Manual' }), nova]);
  assert.equal(sobrevivente.arquetipo, 'Dragapult');
  assert.equal(sobrevivente.colocacao, 1); // selo preservado
  assert.equal(sobrevivente.fonte, 'Fonte Manual');
});

test('c16: cópia aguardando não derruba a lista jogável', () => {
  const nova = outraOcorrencia({
    naoResolvidas: ['4 Foo XXX 1'], aguardando: true });
  const [sobrevivente] = deduplicarListasCompetitivas(
    [lista(), nova]);
  assert.equal(sobrevivente.torneio, 'Regional B');
  assert.equal(sobrevivente.aguardando, false);
  assert.deepEqual(sobrevivente.naoResolvidas, []);
});

test('c16: apelido de Energia Básica são as mesmas 60 cartas', () => {
  const alias = outraOcorrencia({ cartas: [
    { id: 'sv06-128', quantidade: 4 },
    { id: 'energia-basica-grama', quantidade: 56 }] });
  assert.equal(deduplicarListasCompetitivas([lista(), alias]).length, 1);
});

test('c16: lista de verdade diferente continua na biblioteca', () => {
  // Outro jogador, mesmas 60 cartas: lista própria.
  const outroJogador = outraOcorrencia({ id: 'lim-beto',
    jogador: 'Beto Lima',
    colocacao: 2 });
  // Mesmo jogador, uma carta diferente: lista própria.
  const deckDiferente = outraOcorrencia({ id: 'lim-outro-deck',
    cartas: [
    { id: 'sv06-128', quantidade: 3 },
    { id: 'sv06-129', quantidade: 1 },
    { id: 'mee-001', quantidade: 56 }] });
  // Jogador desconhecido ('—') não dedup por cartas.
  const semJogador = outraOcorrencia({ id: 'lim-sem-jogador',
    jogador: '—', colocacao: 3 });
  const semJogador2 = lista({ id: 'lim-c', jogador: '',
    colocacao: 4 });
  const { listas, adicionadas } = mesclarListasCompetitivas(
    [lista()], [outroJogador, deckDiferente]);
  assert.equal(adicionadas.length, 2);
  assert.equal(listas.length, 3);
  assert.equal(deduplicarListasCompetitivas(
    [semJogador, semJogador2]).length, 2);
  // Biblioteca embutida real segue sem repetida nela mesma.
  assert.equal(deduplicarListasCompetitivas(biblioteca).length,
    biblioteca.length);
});

test('posse por nome não selecionada: posse é por id exato', () => {
  // Duas impressões do mesmo nome (não Energia Básica): ter a
  // outra não conta como ter a da lista.
  const porNome = new Map();
  for (const carta of Object.values(en)) {
    if (!porNome.has(carta.name)) porNome.set(carta.name, []);
    porNome.get(carta.name).push(carta);
  }
  const par = [...porNome.values()].find((cs) => cs.length > 1 &&
    !String(cs[0].category).toLowerCase().startsWith('energ'));
  assert.ok(par, 'catálogo tem reimpressão p/ o teste');
  const [daLista, outraArte] = par;
  const posse = posseListaCompetitiva(
    [{ id: daLista.id, quantidade: 4 }],
    { cardsById: en, colecao: { [outraArte.id]: 4 } });
  assert.deepEqual(posse,
    { possuidas: 0, necessarias: 4, faltam: 4, percentual: 0 });
});

test('c16: jogo e ferramenta usam a mesma mescla/dedup', () => {
  const main = texto('../jogo/js/main.js');
  // Atualizar online grava adicionadas + atualizadas (a
  // sobrevivente c16 não se perde na próxima abertura) e o boot
  // regrava o arquivo baixado limpo/mesclado.
  assert.ok(main.includes('[...adicionadas, ...atualizadas]'));
  assert.ok(main.includes('baixadasLimpas.length !=='));
  assert.ok(main.includes('deduplicarListasCompetitivas(baixadas.listas)'));
  const ferramenta = texto('../tools/atualizar-decks-competitivos.mjs');
  assert.ok(ferramenta.includes('mesclarListasCompetitivas'));
});
