// Atualiza a biblioteca offline de decks competitivos reais
// (jogo/data/decks-competitivos.json) a partir da API pública do
// Limitless TCG, sem duplicar listas já existentes. No jogo, o
// botão "Atualizar listas" faz o mesmo e salva em
// save/decks-competitivos.json; esta ferramenta é só p/ preparar
// uma nova versão com a biblioteca já embutida.
//
// Uso:
//   node tools/atualizar-decks-competitivos.mjs
//   node tools/atualizar-decks-competitivos.mjs --de-bruto tools/decks-competitivos-brutos.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buscarListasLimitless, cartasDeDecklistLimitless,
  chaveListaCompetitiva, importarDecklistTexto,
  mesclarListasCompetitivas, normalizarListaCompetitiva,
} from '../jogo/js/core/competitivos.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LINGUAS = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'];
const catalogos = Object.fromEntries(LINGUAS.map((l) => [l,
  JSON.parse(fs.readFileSync(
    path.join(raiz, 'jogo/data', `cartas.${l}.json`), 'utf8'))]));
const destino = path.join(raiz, 'jogo/data/decks-competitivos.json');
const existentesBrutas = fs.existsSync(destino)
  ? JSON.parse(fs.readFileSync(destino, 'utf8'))?.listas
  : [];
const existentes = (Array.isArray(existentesBrutas)
  ? existentesBrutas : [])
  .map(normalizarListaCompetitiva).filter(Boolean);

function hashCurto(texto) {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) {
    h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

async function listasNovas() {
  const i = process.argv.indexOf('--de-bruto');
  if (i >= 0) {
    if (!process.argv[i + 1]) {
      throw new Error('uso: --de-bruto <arquivo.json>');
    }
    const bruto = JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8'));
    return (Array.isArray(bruto?.listas) ? bruto.listas : [])
      .filter((e) => e && typeof e === 'object').map((e) => {
      const { cartas, naoResolvidas } =
        cartasDeDecklistLimitless(e.decklist, catalogos);
      const total = cartas.reduce((s, c) => s + c.quantidade, 0) +
        naoResolvidas.reduce((s, l) => s +
          (Number(String(l).match(/^(\d+)\b/)?.[1] ??
            String(l).match(/[x×]\s*(\d+)$/i)?.[1]) || 0), 0);
      const lista = {
        id: '', arquetipo: e.arquetipo_normalizado ||
          e.arquetipo?.nome || 'Outro',
        jogador: e.jogador, torneio: e.torneio, data: e.data,
        colocacao: e.colocacao, cartas, naoResolvidas,
        aguardando: naoResolvidas.length > 0 || total !== 60,
        fonte: 'Limitless TCG', fonteUrl: e.fonte_url || null,
      };
      lista.id = `lim-${hashCurto(chaveListaCompetitiva(lista))}`;
      return lista;
    });
  }
  const fetchFn = async (caminho) => {
    const r = await fetch(`https://play.limitlesstcg.com${caminho}`);
    if (!r.ok) throw new Error(`Limitless respondeu ${r.status}`);
    return r.json();
  };
  const { listas, torneios } =
    await buscarListasLimitless(fetchFn, catalogos);
  console.log(`Torneios consultados: ${torneios.join(' | ')}`);
  return listas;
}

// Re-resolve as linhas que estavam aguardando carta fora do
// catálogo (v0.12: SFA/PRE/BLK/WHT entraram): preserva id e
// metadados da lista, só completa cartas/naoResolvidas/aguardando.
for (const lista of existentes) {
  if (!lista.naoResolvidas?.length) continue;
  const r = importarDecklistTexto(
    lista.naoResolvidas.join('\n'), catalogos);
  // Duplicatas do mesmo id somam (Map direto guardava só a última
  // e a lista perdia cópias na re-resolução).
  const porId = new Map();
  for (const e of lista.cartas || []) {
    porId.set(e.id, (porId.get(e.id) || 0) + e.quantidade);
  }
  for (const e of r.cartas) {
    porId.set(e.id, (porId.get(e.id) || 0) + e.quantidade);
  }
  lista.cartas = [...porId.entries()]
    .map(([id, quantidade]) => ({ id, quantidade }));
  lista.naoResolvidas = r.naoResolvidas.map((n) => n.texto);
  const total = lista.cartas.reduce((s2, c) => s2 + c.quantidade, 0) +
    lista.naoResolvidas.reduce((s2, l) => s2 +
      (Number(String(l).match(/^(\d+)\b/)?.[1] ??
        String(l).match(/[x×]\s*(\d+)$/i)?.[1]) || 0), 0);
  lista.aguardando = lista.naoResolvidas.length > 0 || total !== 60;
}

const novas = (await listasNovas())
  .map(normalizarListaCompetitiva).filter(Boolean);
// Re-resolução completa das listas já existentes que voltarem na
// fonte (auditoria v0.12.1): antes, lista existente só re-resolvia
// as linhas naoResolvidas e a mescla descartava a versão nova pela
// identidade — carta resolvida errada com catálogo antigo (nome de
// Pokémon igual, carta diferente) ficava para sempre. Preserva id e
// metadados; só cartas/naoResolvidas/aguardando são refeitos com o
// catálogo atual.
const identidade = (l) =>
  `${l.torneio ?? ''}|${l.jogador ?? ''}|${l.colocacao ?? ''}`;
const novasPorIdentidade = new Map(novas.map((l) => [identidade(l), l]));
for (const lista of existentes) {
  const nova = novasPorIdentidade.get(identidade(lista));
  if (!nova) continue;
  lista.cartas = nova.cartas;
  lista.naoResolvidas = nova.naoResolvidas;
  lista.aguardando = nova.aguardando;
}
const { listas, adicionadas } =
  mesclarListasCompetitivas(existentes, novas);
listas.sort((a, b) =>
  String(a.arquetipo ?? '').localeCompare(String(b.arquetipo ?? '')) ||
  String(b.data ?? '').localeCompare(String(a.data ?? '')) ||
  (Number(a.colocacao) || 999) - (Number(b.colocacao) || 999));
fs.writeFileSync(destino, JSON.stringify({
  fonte: 'Limitless TCG (API pública e páginas públicas de torneios)',
  atualizadoEm: new Date().toISOString().slice(0, 10),
  listas,
}, null, 1));
const jogaveis = listas.filter((l) => !l.aguardando).length;
console.log(`${adicionadas.length} lista(s) nova(s); ` +
  `biblioteca com ${listas.length} listas ` +
  `(${jogaveis} jogáveis, ${listas.length - jogaveis} aguardando ` +
  'carta fora do catálogo).');
for (const l of adicionadas) {
  console.log(`  + ${l.arquetipo} — ${l.jogador}, ${l.colocacao}º, ` +
    `${l.torneio} (${l.data})${l.aguardando ? ' [aguardando]' : ''}`);
}
