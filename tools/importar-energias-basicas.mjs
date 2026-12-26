// Importa as Energias Básicas reais do banco de dados de cartas (TCGdex,
// coleção "Mega Evolution Energy" — mee-001..mee-008) e mescla nos
// catálogos locais jogo/data/cartas.<língua>.json, nas 6 línguas ocidentais.
// A TCGdex não fornece imagem para Energias Básicas; a imagem da carta vem
// do CDN do Limitless TCG (mesma coleção MEE, localizada por língua).
// Uso: node tools/importar-energias-basicas.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LANGS = [
  { code: 'pt-BR', tcgdex: 'pt', limitless: 'PT' },
  { code: 'en', tcgdex: 'en', limitless: 'EN' },
  { code: 'es', tcgdex: 'es', limitless: 'ES' },
  { code: 'fr', tcgdex: 'fr', limitless: 'FR' },
  { code: 'de', tcgdex: 'de', limitless: 'DE' },
  { code: 'it', tcgdex: 'it', limitless: 'IT' },
];
// mee-001..008 na ordem oficial da coleção.
export const ENERGIAS_BASICAS = [
  { id: 'mee-001', tipo: 'Grass' },
  { id: 'mee-002', tipo: 'Fire' },
  { id: 'mee-003', tipo: 'Water' },
  { id: 'mee-004', tipo: 'Lightning' },
  { id: 'mee-005', tipo: 'Psychic' },
  { id: 'mee-006', tipo: 'Fighting' },
  { id: 'mee-007', tipo: 'Darkness' },
  { id: 'mee-008', tipo: 'Metal' },
];

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'jogo', 'data');

for (const lang of LANGS) {
  const caminho = join(OUT, `cartas.${lang.code}.json`);
  const catalogo = JSON.parse(readFileSync(caminho, 'utf8'));
  for (const { id, tipo } of ENERGIAS_BASICAS) {
    const r = await fetch(`https://api.tcgdex.net/v2/${lang.tcgdex}/cards/${id}`);
    if (!r.ok) throw new Error(`TCGdex ${lang.tcgdex}/${id}: HTTP ${r.status}`);
    const c = await r.json();
    const numero = id.slice(-3);
    catalogo[id] = {
      id,
      localId: c.localId,
      name: c.name,
      category: c.category,
      rarity: c.rarity,
      // Imagem real da carta (a TCGdex não tem imagem de Energia Básica).
      image: `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEE/MEE_${numero}_R_${lang.limitless}_LG.png`,
      types: [tipo],
      energyType: 'Basic',
      basicEnergy: true,
      legal: c.legal || { standard: true, expanded: true },
      setId: 'mee',
    };
  }
  writeFileSync(caminho, JSON.stringify(catalogo));
  console.log(`${lang.code}: Energias Básicas mee-001..008 mescladas (${Object.keys(catalogo).length} cartas)`);
}
