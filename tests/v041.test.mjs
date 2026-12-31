// v0.4.1: correções do teste real do Guinsilva, após auditoria contra
// as referências aprovadas: fechar o pop-up do construtor, barra de
// vida idêntica à referência sem sobreposição, Apoiador apagado após
// uso, animação de dano nos dois sentidos e promoção só depois do
// nocaute.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../jogo/js/core/strings.js';
import { filtrarCartasEditor } from '../jogo/js/core/deckbuilder.js';

const cardsEn = JSON.parse(readFileSync(
  new URL('../jogo/data/cartas.en.json', import.meta.url), 'utf8'));

const mainJs = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../jogo/css/app.css', import.meta.url), 'utf8');

test('construtor: pop-up fecha por ×/Fechar, clique fora e Esc', () => {
  assert.match(mainJs, /editor-preview-fechar/);
  assert.match(mainJs, /data-preview-fechar/);
  assert.match(mainJs, /previewEditorFora/);
  assert.match(mainJs, /previewEditorEsc/);
  assert.match(mainJs, /e\.key === 'Escape'\) fecharPreviewEditor/);
  // Clicar de novo na mesma carta (grade ou painel) também fecha.
  assert.match(mainJs, /previewEditorFixado && previewEditorId === el\.dataset\.editorCarta/);
  assert.ok(css.includes('.editor-preview-fechar {'));
});

test('barra de vida: formato da referência aprovada', () => {
  // Nome à esquerda, "HP atual / HP máximo" à direita, barra abaixo.
  assert.match(mainJs, /barra-vida-topo/);
  assert.match(mainJs, /barra-vida-nome/);
  assert.match(mainJs, /\$\{hp\} \/ \$\{hpMax\} <span class="barra-vida-sufixo">/);
  // Largura da carta, borda preta, cores planas da referência.
  assert.match(css, /\.barra-vida \{ position:absolute; left:0; right:0;/);
  assert.match(css, /\.barra-vida-trilho \{[^}]*border:2px solid #000;/);
  assert.ok(css.includes('.barra-vida-preenchimento.verde { background:#2fd35c; }'));
  assert.ok(css.includes('.barra-vida-preenchimento.amarela { background:#ffd21f; }'));
  assert.match(css, /\.barra-vida-preenchimento\.vermelha \{ background:#f03a2c;/);
  // Espaço reservado: barra não sobrepõe a carta vizinha.
  assert.match(css, /\.poke-ativo \.barra-vida \{[^}]*left:calc\(100% \+ 14px\);/);
  assert.match(css, /\.banco \{[^}]*padding:42px 10px 6px;/);
});

test('Apoiador usado apaga os demais Apoiadores da mão', () => {
  assert.match(mainJs,
    /def\.trainerType === 'Supporter' &&\s*\(eu\.apoiadorUsado \|\| isFirstPlayerFirstTurn\(state, 0\)\)/);
  assert.match(mainJs, /apoiadorJaUsadoTurno/);
});

test('animação: partida espera dano/nocaute/moeda antes de seguir', () => {
  assert.match(mainJs, /function prepararAnimacao\(\)/);
  assert.match(mainJs, /function aguardandoAnimacao\(\)/);
  assert.match(mainJs, /mascaraPromocaoUid/);
  // Promoção do jogador só depois da animação.
  assert.match(mainJs,
    /state\.pendente && state\.pendente\.jogador === 0 && !aguardandoAnimacao\(\)/);
  // Após a ação do jogador, espera antes do turno da IA.
  assert.match(mainJs, /if \(restoAnimacao\(\)\) await dormir\(restoAnimacao\(\)\);/);
  // Turno da IA espera a animação de cada ação.
  assert.match(mainJs, /Math\.max\(acao\?\.tipo === 'ataque' \? 1300 : 950,\s*restoAnimacao\(\)\)/);
  // Animação sobrevive a redesenho (reaplicada pelo pokemonHtml).
  assert.match(mainJs, /animacoesAtivas/);
});

test('ataques desabilitados dormindo/paralisado e coroa intocada', () => {
  assert.match(mainJs, /semAtacarCondicao/);
  assert.match(mainJs, /!primeiro && !impedido && !bloqueado/);
  assert.ok(mainJs.includes("src=\"img/moeda-coroa.png\""),
    'coroa aprovada continua a mesma imagem');
});

test('ordenação padrão: categoria, Pokédex e linhas evolutivas juntas', () => {
  const todas = Object.entries(cardsEn).map(([id, card]) =>
    ({ id, card, nome: card.name, possuidas: 4, noDeck: 0 }));
  // Sem filtros.ordem, o padrão já é categoria/Pokédex.
  const out = filtrarCartasEditor(todas, { formato: 'expandido' });
  const grupos = out.map(({ id, card }) => card.category === 'Pokemon' ? 0
    : card.category === 'Trainer' ? 1
    : id.startsWith('mee-') ? 3 : 2);
  assert.deepEqual(grupos, [...grupos].sort((a, b) => a - b),
    'Pokémon → Treinadores → Energia Especial → Energia Básica');
  const nomes = out.map((c) => c.nome);
  // Eevee seguido das Eeveelutions (v0.12: PRE trouxe a linha toda;
  // Jolteon fica no bloco logo após os Eevee, não mais colado).
  assert.ok(nomes.indexOf('Jolteon') > nomes.lastIndexOf('Eevee'));
  assert.ok(nomes.indexOf('Jolteon') < nomes.lastIndexOf('Eevee') + 40);
  // Linha distante na Pokédex continua junta: Annihilape (979) logo
  // após Primeape, antes do Growlithe (58).
  assert.equal(nomes.indexOf('Annihilape'), nomes.lastIndexOf('Primeape') + 1);
  assert.ok(nomes.indexOf('Annihilape') < nomes.indexOf('Growlithe'));
  // dexId presente em todo Pokémon do catálogo.
  for (const { card } of todas) {
    if (card.category === 'Pokemon') assert.ok(card.dexId > 0, card.name);
  }
  // Eeveelutions sintéticas distantes também ficam após o Eevee.
  const fake = [
    { id: 'x1', nome: 'Sylveon', possuidas: 1, noDeck: 0,
      card: { name: 'Sylveon', category: 'Pokemon', stage: 'Stage1',
        evolveFrom: 'Eevee', dexId: 700 } },
    { id: 'x2', nome: 'Spinarak', possuidas: 1, noDeck: 0,
      card: { name: 'Spinarak', category: 'Pokemon', stage: 'Basic', dexId: 167 } },
    { id: 'x3', nome: 'Eevee', possuidas: 1, noDeck: 0,
      card: { name: 'Eevee', category: 'Pokemon', stage: 'Basic', dexId: 133 } },
    { id: 'x4', nome: 'Umbreon', possuidas: 1, noDeck: 0,
      card: { name: 'Umbreon', category: 'Pokemon', stage: 'Stage1',
        evolveFrom: 'Eevee', dexId: 197 } },
  ];
  assert.deepEqual(
    filtrarCartasEditor(fake, { formato: 'expandido' }).map((c) => c.nome),
    ['Eevee', 'Umbreon', 'Sylveon', 'Spinarak']);
});

test('strings nas 6 línguas, mesmo número de chaves', () => {
  const linguas = Object.entries(STRINGS);
  assert.equal(linguas.length, 6);
  const total = Object.keys(linguas[0][1]).length;
  for (const [lingua, strings] of linguas) {
    assert.equal(Object.keys(strings).length, total, lingua);
    assert.equal(strings.version, 'v0.17.3', lingua);
    assert.ok(strings.apoiadorJaUsadoTurno && strings.semAtacarCondicao, lingua);
  }
});

import { cartaSemSuporte, contarSemSuporte } from '../jogo/js/core/effects.js';
test('aviso sem suporte antes da batalha (v0.5: Zínia suportada)', () => {
  const en = JSON.parse(readFileSync(new URL('../jogo/data/cartas.en.json', import.meta.url)));
  const efeitos = JSON.parse(readFileSync(new URL('../jogo/data/efeitos.json', import.meta.url)));
  assert.equal(cartaSemSuporte(en['me06-103'], efeitos), false); // v0.5
  assert.equal(cartaSemSuporte(en['me06-089'], efeitos), false);
  // arte alternativa do mesmo Treinador suportado também é suportada
  assert.equal(cartaSemSuporte(en['me06-125'], efeitos), false);
  assert.equal(cartaSemSuporte(en['mee-001'], efeitos), false);
  const comHabilidade = Object.values(en).find((c) => (c.abilities || []).length);
  assert.equal(cartaSemSuporte(comHabilidade, efeitos), false); // v0.5 habilidades suportadas
  assert.equal(contarSemSuporte(
    [{ id: 'me06-103', quantidade: 2 }, { id: 'mee-001', quantidade: 10 }],
    en, efeitos), 0); // v0.5: nada sem suporte nas duas coleções
  const main = readFileSync(new URL('../jogo/js/main.js', import.meta.url), 'utf8');
  // selo na grade, no painel, no tile (coleção/pacote), leitura e contador
  assert.ok((main.match(/seloSemSuporteHtml/g) || []).length >= 4);
  assert.match(main, /deckSemSuporte/);
  assert.match(main, /const naoSuportado = semSuporte\(id\);/);
});
