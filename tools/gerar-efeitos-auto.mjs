// v0.6: classifica automaticamente, por padrões exatos do texto em inglês,
// os efeitos das coleções novas (me01–me04, me02.5, 30th, 30th-c) usando os
// blocos genéricos do motor. Só marca como suportado quando TODAS as frases
// do efeito casam com um padrão conhecido; senão a carta fica com o selo
// "sem suporte" (nunca efeito inventado). Preserva as definições manuais
// de me05/me06 já presentes em efeitos.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const cartas = JSON.parse(readFileSync(join(raiz, 'jogo/data/cartas.en.json'), 'utf8'));
const efeitos = JSON.parse(readFileSync(join(raiz, 'jogo/data/efeitos.json'), 'utf8'));

const TIPO = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning', P: 'Psychic',
  F: 'Fighting', D: 'Darkness', M: 'Metal', N: 'Dragon', C: 'Colorless' };
const COND = { Poisoned: 'envenenado', Burned: 'queimado', Asleep: 'adormecido',
  Paralyzed: 'paralisado', Confused: 'confuso' };
const num = (s) => (s === 'a' || s === 'an' ? 1 : Number(s));

// Descritor de contagem ("your X in play" / "your Benched X") -> fonte
// estruturada. Nunca gravar o descritor cru como nome de carta: prefixo
// de dono ("Erika's Pokémon"), tipo ("{G} Pokémon"), marcador
// ("Ancient Pokémon"), estágio ("Stage 1 Pokémon") e lado do oponente
// ("opponent's Pokémon ex [and Pokémon V]") têm fonte própria; só nome
// de Pokémon de verdade cai em pokemonNomeSeus/contadoresBancoNome
// (Beedrill, Pikachu, Rattata). O validador no fim do arquivo falha se
// algum descritor novo vazar como nome/frase.
function fontePokemonSeus(desc) {
  let m = desc.match(/^opponent's Pokémon ex and Pokémon V$/);
  if (m) return 'pokemonExVOponente';
  if (desc === "opponent's Pokémon ex") return 'pokemonExOponente';
  m = desc.match(/^(.+?'s) Pokémon$/);
  if (m) return `pokemonPrefixoSeus:${m[1]}`;
  m = desc.match(/^\{([A-Z])\} Pokémon$/);
  if (m) return `pokemonTipoSeus:${TIPO[m[1]]}`;
  m = desc.match(/^(Ancient|Future|Tera) Pokémon$/);
  if (m) return `pokemonMarcadorSeus:${m[1]}`;
  if (desc === 'Basic Pokémon') return 'pokemonEstagioSeus:Basic';
  m = desc.match(/^Stage ([12]) Pokémon$/);
  if (m) return `pokemonEstagioSeus:Stage${m[1]}`;
  // "Pikachu and Pikachu ex": nome base casa os dois (includes).
  m = desc.match(/^(.+?) and \1 ex$/);
  if (m) return `pokemonNomeSeus:${m[1]}`;
  return `pokemonNomeSeus:${desc}`;
}
function fonteContadoresBanco(desc) {
  let m = desc.match(/^(.+?'s) Pokémon$/);
  if (m) return `contadoresBancoPrefixo:${m[1]}`;
  m = desc.match(/^\{([A-Z])\} Pokémon$/);
  if (m) return `contadoresBancoTipo:${TIPO[m[1]]}`;
  return `contadoresBancoNome:${desc}`;
}
// "any {L} Energy" / "any {Lightning} Energy" anexada é tipo, não nome
// de carta; nome de verdade (Team Rocket's Energy) continua por nome.
function condicaoEnergiaAnexada(desc) {
  let m = desc.match(/^\{([A-Z])\}$/);
  if (m) return `siComEnergiaTipo:${TIPO[m[1]]}`;
  m = desc.match(/^\{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\}$/);
  if (m) return `siComEnergiaTipo:${m[1]}`;
  return `siComEnergiaNome:${desc} Energy`;
}

// Classifica um texto de efeito (ataque/habilidade ativada/Treinador).
// Retorna lista de ações ou null se alguma frase não casar.
function classificar(textoBruto) {
  if (!textoBruto) return null;
  let texto = textoBruto.replace(/<\/?em>/g, '').replace(/\s+/g, ' ').trim()
    .replace(/\(Don't apply Weakness and Resistance for Benched Pokémon\.\)/g, '')
    .replace(/\(This includes newly Poisoned Pokémon\.\)/g, '')
    .replace(/Then, shuffle your deck\./g, '')
    .replace(/Shuffle your deck afterward\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const acoes = [];
  // Textos inteiros de Treinadores clássicos (frases múltiplas).
  const inteiros = [
    [/^You can use this card only if you discard (\d+) other cards from your hand\. Search your deck for a Pokémon, reveal it, and put it into your hand\.?$/,
      (m) => [{ tipo: 'descartarMaoBuscar', descartar: +m[1], max: 1, filtro: { categoria: 'Pokemon' } }]],
    [/^Shuffle your hand into your deck\. Then, draw (\d+) cards\. If you have exactly 6 Prize cards remaining, draw (\d+) cards instead\.?$/,
      (m) => [{ tipo: 'embaralharMaoComprarSi', n: +m[1], nPremios6: +m[2] }]],
    [/^Heal (\d+) damage from 1 of your Pokémon, and it recovers from all Special Conditions\.?$/,
      (m) => [{ tipo: 'curarUmTipo', n: +m[1], condicoes: true }]],
    [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\.?$/,
      () => [{ tipo: 'trocarBancoOponente' }]],
    [/^Flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot\.?$/,
      () => [{ tipo: 'trocarAtivoOponenteMoeda' }]],
    [/^Search your deck for a Basic \{([A-Z])\} Energy card or a Basic \{[A-Z]\} Pokémon, reveal it, and put it into your hand\.?$/,
      // v0.14.5: só Básico (antes evolução do tipo também entrava).
      (m) => [{ tipo: 'buscarNoDeck', max: 1, destino: 'mao',
        filtro: { alternativas: [
          { categoria: 'Pokemon', basico: true, tipoPokemon: TIPO[m[1]] },
          { energiaBasicaTipos: [TIPO[m[1]]] },
        ] } }]],
    [/^Search your deck for a Mega Evolution Pokémon ex, reveal it, and put it into your hand\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { megaEx: true } }]],
    [/^Search your deck for a Trainer card, reveal it, and put it into your hand\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Trainer' } }]],
    [/^Search your deck for a Pokémon that doesn't have a Rule Box, reveal it, and put it into your hand\.?\s*(?:\(Pokémon ex, Pokémon V, etc\. have Rule Boxes\.\))?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon', semCaixaRegras: true } }]],
    [/^Search your deck for a Basic Pokémon, a Stage 1 Pokémon, and a Stage 2 Pokémon, reveal them, and put them into your hand\.?$/,
      () => [
        { tipo: 'buscarNoDeck', max: 1, filtro: { basico: true } },
        { tipo: 'buscarNoDeck', max: 1, filtro: { estagio: 'Stage 1' } },
        { tipo: 'buscarNoDeck', max: 1, filtro: { estagio: 'Stage 2' } }]],
    [/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to 1 of your Benched \{[A-Z]\} Pokémon\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDescarteBanco', max: 1, tipoEnergia: TIPO[m[1]], tipoPokemon: TIPO[m[1]] }]],
    [/^Heal (\d+) damage from 1 of your \{([A-Z])\} Pokémon\.?$/,
      (m) => [{ tipo: 'curarUmTipo', n: +m[1], tipoPokemon: TIPO[m[2]] }]],
    [/^Heal (\d+) damage and remove a Special Condition from your Active Pokémon\.?$/,
      // Singular (Lumiose Galette): uma só, à escolha (C1).
      (m) => [{ tipo: 'curarCondicaoAtivo', n: +m[1], uma: true }]],
    [/^Discard the top (\d+) cards of your deck\.?$/,
      (m) => [{ tipo: 'descartarTopoSi', n: +m[1] }]],
    [/^Shuffle up to (\d+) Basic Energy cards from your discard pile into your deck\.?$/,
      (m) => [{ tipo: 'embaralharDescarte', max: +m[1], filtro: { energiaBasica: true } }]],
    [/^Shuffle up to (\d+) Pokémon from your discard pile into your deck\.?$/,
      (m) => [{ tipo: 'embaralharDescarte', max: +m[1], filtro: { categoria: 'Pokemon' } }]],
    [/^During your opponent's next turn, all of your \{([A-Z])\} Pokémon take (\d+) less damage from attacks.*$/,
      (m) => [{ tipo: 'efeitoJogador', efeito: 'reduzDanoTipo', tipoPokemon: TIPO[m[1]], n: +m[2], duracao: 'proximoTurnoOponente' }]],
  ];
  for (const [re, fn] of inteiros) {
    const m = texto.match(re);
    if (m) return fn(m);
  }
  // Frases compostas conhecidas (antes de quebrar por ponto).
  const compostos = [
    // ---- v0.14.5: busca com alternativa/descritor (antes dos
    // genéricos de frase simples, que gravavam o descritor como
    // nome de carta — "Basic Pokémon or 1 Evolution", "{L}",
    // "Stage 1", "Item" — e a busca não achava nada, só
    // embaralhava; caso reportado: Busca do Brock sv09-146) ----
    [/^Search your deck for up to (\d+) Basic Pokémon or (\d+) Evolution Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarAlternativas', destino: 'mao',
        textoEscolha: 'escolhaBrock',
        alternativas: [
          { max: +m[1], filtro: { categoria: 'Pokemon', basico: true } },
          { max: +m[2], filtro: { categoria: 'Pokemon', evolucao: true } },
        ] }]],
    [/^Search your deck for up to (\d+) in any combination of \{([A-Z])\} Pokémon and Stadium cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { alternativas: [
          { categoria: 'Pokemon', tipoPokemon: TIPO[m[2]] },
          { categoria: 'Trainer', trainerTypes: ['Stadium'] },
        ] } }]],
    [/^Search your deck for up to (\d+) in any combination of \{([A-Z])\} Pokémon and Basic \{[A-Z]\} Energy cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { alternativas: [
          { categoria: 'Pokemon', tipoPokemon: TIPO[m[2]] },
          { energiaBasicaTipos: [TIPO[m[2]]] },
        ] } }]],
    [/^Search your deck for up to (\d+) in any combination of (.+?) Pokémon and Basic \{([A-Z])\} Energy cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { alternativas: [
          { categoria: 'Pokemon', nomeContem: m[2] },
          { energiaBasicaTipos: [TIPO[m[3]]] },
        ] } }]],
    [/^Search your deck for up to (\d+) Pokémon that are the same type as any Basic Energy attached to this Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', tipoEnergiaAnexadaOrigem: true } }]],
    [/^Search your deck for up to (\d+) Evolution \{([A-Z])\} Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', evolucao: true,
          tipoPokemon: TIPO[m[2]] } }]],
    [/^Search your deck for up to (\d+) (Stage 1|Stage 2) Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', estagio: m[2] } }]],
    [/^Search your deck for an? (Future|Ancient|Tera) Pokémon, reveal it, and put it into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: 1, destino: 'mao',
        filtro: { categoria: 'Pokemon', marcador: m[1] } }]],
    [/^Search your deck for up to (\d+) (Future|Ancient|Tera) Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', marcador: m[2] } }]],
    [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', basico: true,
          tipoPokemon: TIPO[m[2]] } }]],
    [/^Search your deck for up to (\d+) Basic (.+?) Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', basico: true,
          nomeContem: m[2] } }]],
    [/^Search your deck for up to (\d+) \{([A-Z])\} Pokémon, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Pokemon', tipoPokemon: TIPO[m[2]] } }]],
    [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Pokémon and put them onto your Bench\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'banco',
        filtro: { categoria: 'Pokemon', basico: true,
          tipoPokemon: TIPO[m[2]] } }]],
    [/^Search your deck for an? (Item|Stadium|Pokémon Tool) card, reveal it, and put it into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: 1, destino: 'mao',
        filtro: { categoria: 'Trainer',
          trainerTypes: [m[1] === 'Pokémon Tool' ? 'Tool' : m[1]] } }]],
    [/^Search your deck for up to (\d+) (Item|Stadium|Pokémon Tool) cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { categoria: 'Trainer',
          trainerTypes: [m[2] === 'Pokémon Tool' ? 'Tool' : m[2]] } }]],
    [/^Search your deck for an Energy card, reveal it, and put it into your hand\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, destino: 'mao',
        filtro: { energia: true } }]],
    [/^Search your deck for up to (\d+) Energy cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'mao',
        filtro: { energia: true } }]],
    [/^Search your deck for an? (.+?) or an? (.+?) and put it onto your Bench\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: 1, destino: 'banco',
        bancoQualquer: true,
        filtro: { alternativas: [
          { categoria: 'Pokemon', nome: m[1] },
          { categoria: 'Pokemon', nome: m[2] },
        ] } }]],
    [/^Search your deck for up to (\d+) (?!Basic\b)([A-Z][\w' .-]*?) and put them onto your Bench\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], destino: 'banco',
        bancoQualquer: true,
        filtro: { categoria: 'Pokemon', nome: m[2] } }]],
    [/^Put up to (\d+) Basic Pokémon from your discard pile onto your Bench\.?$/,
      (m) => [{ tipo: 'recuperarNomeDescarte', max: +m[1],
        destino: 'banco',
        filtro: { categoria: 'Pokemon', basico: true } }]],
    [/^Put up to (\d+) \{Dragon\} Pokémon from your discard pile onto your Bench\.?$/,
      (m) => [{ tipo: 'recuperarNomeDescarte', max: +m[1],
        destino: 'banco',
        filtro: { categoria: 'Pokemon', tipoPokemon: 'Dragon' } }]],
    // ---- v0.12: promos SVP/MEP (H/I/J) ----
    [/^Flip a coin\. If heads, draw (\d+) cards\. If tails, draw (\d+) cards\.?$/,
      (m) => [{ tipo: 'moedaComprarCaraCoroa', caras: +m[1], coroas: +m[2] }]],
    [/^Shuffle up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile into your deck\.?$/,
      (m) => [{ tipo: 'embaralharDescarte', max: +m[1],
        filtro: { energiaBasicaTipos: [TIPO[m[2]]] } }]],
    [/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each Energy card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarTopoDanoPorEnergiaBasicaTipo', n: +m[1],
        danoPor: +m[2] }]],
    [/^Flip (\d+) coins\. Attach a number of Basic \{([A-Z])\} Energy cards up to the number of heads from your discard pile to your Benched Pokémon in any way you like\.?$/,
      (m) => [{ tipo: 'moedasAnexarEnergiaDescarteBanco', moedas: +m[1],
        tipoEnergia: TIPO[m[2]] }]],
    [/^Search your deck for a number of cards up to the number of your Benched Pokémon and put them into your hand\.?$/,
      () => [{ tipo: 'buscarCartasPorBanco' }]],
    [/^Heal all damage from 1 of your Benched Pokémon\.?$/,
      () => [{ tipo: 'curarTudoUmSeu', somenteBanco: true }]],
    [/^If this Pokémon's remaining HP is (\d+) or less, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `hpRestanteSiAte:${m[1]}`,
        n: +m[2] }]],
    [/^Discard any amount of \[([A-Z])\] Energy from among your Pokémon, and this attack does (\d+) damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaTipoSeusDano', max: 99,
        tipoEnergia: TIPO[m[1]], porCarta: +m[2] }]],
    [/^If you have no cards in your hand, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: 'maoVazia', n: +m[1] }]],
    [/^If you have (\d+) or more Pokémon that have the (.+?) Ability in your discard pile, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe',
        condicao: `hideSneakDescarte${m[1]}`, n: +m[3] }]],
    [/^If your Benched Pokémon have any Shadowy \{[A-Z]\} Energy attached, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe',
        condicao: 'bancoComEnergiaSombriaEspecial', n: +m[1] }]],
    // Abyss Eye: nocauteSeCondicao, igual às artes me05 (L2) — KO
    // por efeito, não por contadores de dano (prevenção de dano
    // não bloqueia); a IA só avalia este tipo.
    [/^If your opponent's Active Pokémon is affected by a Special Condition, it is Knocked Out\.?$/,
      () => [{ tipo: 'nocauteSeCondicao' }]],
    [/^If a Stadium that has "Legendary" in its name is in play, this attack also does (\d+) damage to each of your opponent's Benched Pokémon\.?$/,
      (m) => [{ tipo: 'danoBancoSeEstadioLendario', n: +m[1] }]],
    [/^Reveal the bottom (\d+) cards of your deck, and this attack does (\d+) damage for each Pokémon you find there that has the (.+?) attack\. Then, shuffle any revealed Pokémon back into your deck\. Discard the other cards\.?$/,
      (m) => [{ tipo: 'revelarFundoDano', cartas: +m[1], por: +m[2],
        nomeAtaque: m[3] }]],
    // ---- v0.12: SFA/PRE/BLK/WHT (texto inteiro antes dos genéricos) ----
    [/^This attack does (\d+) damage for each Pokémon in your discard pile that has the (.+?) attack\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: `pokemonDescarteComAtaqueNome:${m[2]}`, n: +m[1], subtraiBase: true }]],
    [/^Discard a Basic \{([A-Z])\} Energy card from your hand\. If you can't, this attack does nothing\.?$/,
      (m) => [{ tipo: 'descartarEnergiaBasicaMaoExataOuNada', n: 1, tipoEnergia: TIPO[m[1]] }]],
    [/^Put up to (\d+) \{([A-Z])\} Pokémon from your discard pile onto your Bench\.?$/,
      (m) => [{ tipo: 'recuperarTipoDescarteBanco', max: +m[1], tipoEnergia: TIPO[m[2]], qualquerEstagio: true }]],
    [/^Discard this Pokémon and all attached cards\.?$/,
      () => [{ tipo: 'descartarSiMesmo' }]],
    [/^During your opponent's next turn, if they attach an Energy card from their hand to the Defending Pokémon, their turn ends\.?$/,
      () => [{ tipo: 'efeitoDefensorAnexarEnergiaTerminaTurno' }]],
    [/^Put up to (\d+) (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) from your discard pile onto your Bench\.?$/,
      (m) => [{ tipo: 'recuperarNomeDescarte', max: +m[1], nome: m[2], destino: 'banco' }]],
    [/^You may turn 1 of your face-down Prize cards face up\. If you do, this attack does (\d+) more damage\..*$/,
      (m) => [{ tipo: 'virarPremioDanoExtra', n: +m[1] }]],
    [/^Flip a coin\. If heads, choose 1 of your opponent's Benched Pokémon\. Shuffle that Pokémon and all attached cards into their deck\.?$/,
      () => [{ tipo: 'moedaEmbaralharBancoOponenteDeck' }]],
    [/^If your opponent has any (Tera|Ancient|Future) Pokémon in play, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `marcadorOponenteEmJogo:${m[1]}`, n: +m[2] }]],
    [/^Look at the top card of your opponent's deck\. You may have your opponent shuffle their deck\.?$/,
      () => [{ tipo: 'olharTopoOponenteEmbaralharOpcional' }]],
    [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, this attack does (\d+) damage to the new Active Pokémon\. If you didn't play (.+?) from your hand during this turn, this attack does nothing\.?$/,
      (m) => [{ tipo: 'semEfeitoSe', condicao: `naoJogouCartaTurno:${m[2]}` },
        { tipo: 'trocarBancoOponenteOuSemDano', danoNovoAtivo: +m[1] }]],
    [/^Put (\d+) damage counters on each of your opponent's Pokémon that has any damage counters on it\.?$/,
      (m) => [{ tipo: 'contadoresCadaOponenteComDano', n: +m[1] }]],
    [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to this Pokémon\. If you attached Energy to a Pokémon in this way, this Pokémon is now Poisoned\.?$/,
      (m) => [{ tipo: 'buscarEnergiaAnexarSiEnvenena', max: +m[1], tipoEnergia: TIPO[m[2]] }]],
    [/^If this Pokémon is Poisoned, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: 'siEnvenenado', n: +m[1] }]],
    [/^This attack does (\d+) damage for each Prize card your opponent has taken\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: 'premiosOponenteTomados', n: +m[1], subtraiBase: true }]],
    [/^You may do (\d+) more damage\. If you do, during your next turn, this Pokémon can't attack\.?$/,
      (m) => [{ tipo: 'opcionalDanoExtraNaoAtacaProximoTurno', extra: +m[1] }]],
    [/^If your opponent's Active Pokémon has any Special Energy attached, it is Knocked Out\.?$/,
      () => [{ tipo: 'nocauteiaAtivoSeCondicao', condicao: 'ativoOponenteComEnergiaEspecial' }]],
    [/^If your opponent's Active Pokémon is a Basic Pokémon, it is Knocked Out\.?$/,
      () => [{ tipo: 'nocauteiaAtivoSeCondicao', condicao: 'ativoOponenteBasico' }]],
    [/^Search your deck for up to (\d+) Basic Energy cards of different types, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarEnergiaBasicaTiposDiferentesMao', max: +m[1] }]],
    [/^Search your deck for a Basic Energy card and attach it to this Pokémon\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasica: true }, destino: 'anexarSi' }]],
    [/^Search your deck for up to (\d+) cards and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], filtro: {}, destino: 'mao' }]],
    [/^Search your deck for a Stadium card and an Energy card, reveal them, and put them into your hand\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Trainer', trainerTypes: ['Stadium'] }, destino: 'mao' },
        { tipo: 'buscarNoDeck', max: 1, filtro: { energia: true }, destino: 'mao' }]],
    [/^Choose up to (\d+) of your \{([A-Z])\} Pokémon\. For each of those Pokémon, search your deck for a Basic \{[A-Z]\} Energy card and attach it to that Pokémon\. If you attached Energy to your Active Pokémon in this way, it is now Poisoned\.?$/,
      (m) => [{ tipo: 'janineEnergia', max: +m[1], tipoPokemon: TIPO[m[2]], tipoEnergia: TIPO[m[2]] }]],
    [/^Heal (\d+) damage from 1 of your Pokémon\.?$/,
      (m) => [{ tipo: 'curarUmSeu', n: +m[1] }]],
    [/^Your opponent discards cards from their hand until they have (\d+) cards in their hand\.?$/,
      (m) => [{ tipo: 'descartarMaoOponenteAteEscolha', n: +m[1] }]],
    [/^Search your deck for up to (\d+) Basic Energy cards and attach them to 1 of your Pokémon\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasica: true }, destino: 'anexarEscolhido' }]],
    [/^Knock Out 1 of your opponent's Pokémon that has exactly (\d+) damage counters on it\.?$/,
      (m) => [{ tipo: 'nocauteiaSeContadoresExatos', n: +m[1], qualquer: true }]],
    [/^You may discard up to (\d+) Basic Energy from your Benched Pokémon\. This attack does (\d+) more damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaBancoDanoExtra', max: +m[1], porCarta: +m[2], basica: true }]],
    [/^Devolve each of your opponent's evolved Pokémon by shuffling the highest Stage Evolution card on it into your opponent's deck\.?$/,
      () => [{ tipo: 'desevoluirTodosOponente', destino: 'deck' }]],
    [/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each damage counter on this Pokémon\.?$/,
      (m) => [{ tipo: 'danoUmOponente', n: +m[1], porContadorSi: true }]],
    [/^Attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Pokémon\.?$/,
      (m) => [{ tipo: 'anexarEnergiaMaoTipoSeus', max: 1, tipoEnergia: TIPO[m[1]], obrigatorio: true }]],
    [/^Discard up to (\d+) Energy from your Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaTodosSeusDano', max: +m[1], porCarta: +m[2], qualquerEnergia: true }]],
    [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\. This attack's damage isn't affected by Weakness or Resistance, or by any effects on that Pokémon\.?$/,
      (m) => [{ tipo: 'danoUmOponente', n: +m[1], ignorarEfeitos: true, ignorarFraquezaResistencia: true }]],
    [/^Discard all Energy from this Pokémon, and take a Prize card\.?$/,
      () => [{ tipo: 'descartarEnergiasSiPegarPremio' }]],
    [/^You can use this attack only if this Pokémon used (.+?) during your last turn\.?$/,
      (m) => [{ tipo: 'restricaoUsouAtaqueUltimoTurno', nome: m[1] }]],
    [/^Flip a coin until you get tails\. For each heads, discard an Energy from your opponent's Active Pokémon\.?$/,
      () => [{ tipo: 'moedasAteCoroaDescartarEnergiaDefensor' }]],
    [/^If your opponent's Active Pokémon is a (Tera|Ancient|Future) Pokémon, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `ativoOponenteMarcador:${m[1]}`, n: +m[2] }]],
    [/^Draw (\d+) cards\. At the end of this turn, if you have (\d+) or more cards in your hand, discard your hand\.?$/,
      (m) => [{ tipo: 'amarysComprarDescartarFimTurno', comprar: +m[1], minimo: +m[2] }]],
    [/^Discard your hand and search your deck for a Pokémon, a Supporter card, and a Basic Energy card, reveal them, and put them into your hand\.?$/,
      () => [{ tipo: 'descartarMaoComprar', n: 0 },
        { tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon' }, destino: 'mao' },
        { tipo: 'buscarNoDeck', max: 1, filtro: { trainerTypes: ['Supporter'] }, destino: 'mao' },
        { tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasica: true }, destino: 'mao' }]],
    [/^Put up to (\d+) in any combination of Pokémon and Basic Energy cards from your discard pile into your hand\.?$/,
      (m) => [{ tipo: 'embaralharCombinacaoDescarteDeck', max: +m[1], destino: 'mao' }]],
    [/^Choose up to (\d+) of your (Tera|Ancient|Future) Pokémon and attach a Basic Energy card from your discard pile to each of them\. If you attached any Energy in this way, draw (\d+) cards\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDescarteCadaMarcador', marcador: m[2], max: +m[1], comprarSeAnexou: +m[3] }]],
    [/^Put 1 of your Pokémon in play into your hand\. \(Discard all cards attached to that Pokémon\.\)$/,
      () => [{ tipo: 'voltarPokemonSeuMao', descartarAnexos: true }]],
    [/^Look at the top (\d+) cards of your deck\. You may reveal any number of Supporter cards you find there and put them into your hand\. Shuffle the other cards back into your deck\.?$/,
      (m) => [{ tipo: 'olharTopo', n: +m[1], max: +m[1], filtro: { trainerTypes: ['Supporter'] } }]],
    [/^Look at the top (\d+) cards of your deck\. You may reveal a Supporter card you find there and put it into your hand\. Shuffle the other cards back into your deck\.?$/,
      (m) => [{ tipo: 'olharTopo', n: +m[1], max: 1, filtro: { trainerTypes: ['Supporter'] } }]],
    [/^Shuffle your hand into your deck\. Then, draw (\d+) cards\.?$/,
      (m) => [{ tipo: 'embaralharMaoComprarSi', n: +m[1] }]],
    [/^Count the cards in your hand, shuffle those cards into your deck, then draw that many cards plus 1\.?$/,
      () => [{ tipo: 'brassiusEmbaralharComprar' }]],
    [/^Discard a Special Energy from each of your opponent's Pokémon\.?$/,
      () => [{ tipo: 'descartarEnergiaEspecialCadaOponente' }]],
    [/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to 1 of your Pokémon\. If you do, draw cards until you have (\d+) cards in your hand\.?$/,
      (m) => [{ tipo: 'melaAnexarComprarAte', tipoEnergia: TIPO[m[1]], ate: +m[2] }]],
    [/^Your opponent reveals their hand, and you choose a card you find there and put it on the bottom of their deck\. If you put a card on the bottom of your opponent's deck in this way, your opponent may draw a card\.?$/,
      () => [{ tipo: 'escolherCartaMaoOponenteFundo', oponenteCompraSePos: true }]],
    [/^Knock Out your opponent's Active Pokémon\. If your opponent's Active Pokémon is Knocked Out in this way, this Pokémon does (\d+) damage to itself\.?$/,
      (m) => [{ tipo: 'nocauteiaAtivoOponenteDanoSi', si: +m[1] }]],
    [/^Discard any number of Basic Energy cards from your hand\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaBasicaMaoQualquerDano', porCarta: +m[1] }]],
    [/^Flip a coin\. If heads, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused) and (Poisoned|Burned|Asleep|Paralyzed|Confused)\. If tails, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
      (m) => [{ tipo: 'moedaCondicoesOuCondicao', caras: [COND[m[1]], COND[m[2]]], coroas: [COND[m[3]]] }]],
    [/^If you have (\d+) or fewer Benched Pokémon, this attack does nothing\.?$/,
      (m) => [{ tipo: 'semEfeitoSe', condicao: `bancoProprioAte${m[1]}` }]],
    [/^This attack does (\d+) damage for each Item card in your opponent's discard pile\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: 'itensDescarteOponente', n: +m[1], subtraiBase: true }]],
    [/^This attack also does (\d+) damage to each of your opponent's Benched Pokémon for each Prize card your opponent has taken\.?$/,
      (m) => [{ tipo: 'danoBancoOponenteCadaPorPremioOponente', por: +m[1] }]],
    [/^This Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\. Heal (\d+) damage from it\.?$/,
      (m) => [{ tipo: 'condicaoSiCurarSi', condicao: COND[m[1]], curar: +m[2] }]],
    [/^You may search your deck for any number of (.+?) cards, reveal them, and put them into your hand\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: 60, filtro: { nome: m[1] }, destino: 'mao' }]],
    [/^Search your deck for a card that evolves from 1 of your Pokémon and put it onto that Pokémon to evolve it\.?$/,
      () => [{ tipo: 'evoluirUmSeuDoDeck' }]],
    [/^This attack does (\d+) more damage for each of your Evolution Pokémon in play\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: 'evolucoesSeus', n: +m[1] }]],
    [/^Move an Energy from 1 of your opponent's Pokémon to another of their Pokémon\.?$/,
      () => [{ tipo: 'moverEnergiaOponenteParaOutro' }]],
    [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon that has any damage counters on it\.?$/,
      (m) => [{ tipo: 'danoBanco', n: +m[1], comDano: true }]],
    [/^Your opponent discards (a|\d+) cards? from their hand\.?$/,
      (m) => [{ tipo: 'oponenteDescartaMao', n: num(m[1]) }]],
    [/^Flip a coin\. If tails, this attack does nothing\. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon\.?$/,
      () => [{ tipo: 'moedaSemEfeitoOuDefensivo' }]],
    [/^Flip 2 coins\. If both of them are heads, search your deck for a Basic Energy card and attach it to 1 of your Pokémon\.?$/,
      () => [{ tipo: 'moedasAmbas', acoes: [{ tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasica: true }, destino: 'anexarEscolhido' }] }]],
    [/^Move up to (\d+) Energy from your Benched Pokémon to your Active Pokémon\.?$/,
      (m) => [{ tipo: 'moverEnergiaBancoAtivoAte', max: +m[1] }]],
    [/^Heal (\d+) damage from each of your Basic Pokémon\.?$/,
      (m) => [{ tipo: 'curarCadaSeu', n: +m[1], basico: true }]],
    [/^Your opponent reveals their hand\. This attack does (\d+) damage for each Trainer card you find there\.?$/,
      (m) => [{ tipo: 'revelarMaoOponente' },
        { tipo: 'danoExtraPor', fonte: 'treinadoresMaoOponente', n: +m[1], subtraiBase: true }]],
    [/^This attack does (\d+) more damage for each Energy attached to this Pokémon\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: 'energiaSi', n: +m[1] }]],
    [/^If your opponent's Active Pokémon has no damage counters on it before this attack does damage, this attack does nothing\.?$/,
      () => [{ tipo: 'semEfeitoSe', condicao: 'ativoOponenteSemDano' }]],
    [/^Discard a \{([A-Z])\} Energy from your opponent's Active Pokémon\.?$/,
      (m) => [{ tipo: 'descartarEnergiaTipoDefensor', tipoEnergia: TIPO[m[1]] }]],
    [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\. If either of them is heads, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
      (m) => [{ tipo: 'moedasDanoCondicaoSeMinimo', moedas: +m[1], n: +m[2], minimo: 1, condicao: COND[m[3]] }]],
    [/^Put 1 of your Benched Pokémon and all attached cards into your hand\.?$/,
      () => [{ tipo: 'voltarPokemonSeuMao', soBanco: true }]],
    [/^Move all damage counters from 1 of your Benched Pokémon to 1 of your opponent's Pokémon\.?$/,
      () => [{ tipo: 'moverContadoresBancoSeuParaOponente' }]],
    [/^If you have the same number of cards in your hand as your opponent, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: 'maoIgualOponente', n: +m[1] }]],
    [/^If your opponent's Active Pokémon has \{([A-Z])\} Resistance, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `ativoOponenteResistenciaTipo:${TIPO[m[1]]}`, n: +m[2] }]],
    [/^If your opponent's Active Pokémon isn't a Pokémon ex, this attack does nothing\. This attack's damage isn't affected by Weakness or Resistance\.?$/,
      () => [{ tipo: 'semEfeitoSe', condicao: 'ativoOponenteNaoEx' },
        { tipo: 'ignorarFraquezaResistencia' }]],
    [/^Flip a coin for each \{([A-Z])\} Pokémon you have in play\. This attack does (\d+) damage for each heads\.?$/,
      (m) => [{ tipo: 'moedasPorTipoSeuDano', tipoPokemon: TIPO[m[1]], porCarta: +m[2] }]],
    [/^This attack does (\d+) damage for each of your opponent's Benched Pokémon\.?$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: 'bancoOponente', n: +m[1], subtraiBase: true }]],
    [/^During your next turn, this Pokémon's (.+?) attack's base damage is (\d+)\.?$/,
      (m) => [{ tipo: 'danoBaseAtaqueNomeProximoTurno', nome: m[1], n: +m[2] }]],
    [/^Flip (\d+) coins\. Put a number of cards up to the number of heads from your discard pile into your hand\.?$/,
      (m) => [{ tipo: 'moedasRecuperarDescarteMao', moedas: +m[1] }]],
    [/^Attach a Basic Energy card from your hand to this Pokémon\.?$/,
      () => [{ tipo: 'anexarEnergiaMaoSiAte', max: 1 }]],
    [/^Move a Basic Energy from this Pokémon to 1 of your Benched Pokémon\.?$/,
      () => [{ tipo: 'moverEnergiaSiBanco', n: 1, basica: true }]],
    [/^Each player shuffles their hand into their deck\. Then, flip a coin\. If heads, you draw (\d+) cards, and your opponent draws (\d+) cards\. If tails, you draw (\d+) cards, and your opponent draws (\d+) cards\.?$/,
      (m) => [{ tipo: 'harlequinEmbaralharMoedaComprar', caras: +m[1], coroas: +m[2] }]],
    [/^Search your deck for an Evolution Pokémon and an Energy card, reveal them, and put them into your hand\.?$/,
      () => [{ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon', evolucao: true }, destino: 'mao' },
        { tipo: 'buscarNoDeck', max: 1, filtro: { energia: true }, destino: 'mao' }]],
    [/^If you have (\d+) or more Basic \{([A-Z])\} Energy cards in your discard pile, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `energiaBasicaTipoDescarteMinimo:${TIPO[m[2]]}:${m[1]}`, n: +m[3] }]],
    [/^Flip a coin\. If tails, this attack does nothing\.?$/,
      () => [{ tipo: 'moedaSemEfeito' }]],
    [/^Flip a coin\. If heads, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'moedaDanoExtra', n: +m[1] }]],
    [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\.?$/,
      (m) => [{ tipo: 'moedasDanoExtra', moedas: +m[1], n: +m[2], subtraiBase: true }]],
    [/^Flip a coin until you get tails\. This attack does (\d+) more damage for each heads\.?$/,
      (m) => [{ tipo: 'moedasDanoExtra', moedas: 4, n: +m[1] }]], // teto prático
    [/^Flip a coin\. If heads, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
      (m) => [{ tipo: 'moedaCondicao', condicao: COND[m[1]] }]],
    [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon\.?$/,
      () => [{ tipo: 'efeitoDefensivoSi', efeito: 'previneDanoEfeitos', seMoeda: true }]],
    [/^Flip a coin\. If heads, search your deck for a Pokémon, reveal it, and put it into your hand\.?$/,
      () => [{ tipo: 'moedaBuscar', max: 1, filtro: { categoria: 'Pokemon' } }]],
    [/^Flip a coin\. If heads, switch (?:out )?1 of your opponent's Benched Pokémon with their Active Pokémon\.?$/,
      () => [{ tipo: 'trocarAtivoOponenteMoeda' }]],
    [/^Flip a coin\. If heads, discard an Energy from 1 of your opponent's Pokémon\.?$/,
      () => [{ tipo: 'moedaDescartarEnergiaPokemonOponente' }]],
    [/^Discard (a|\d+) cards? from your hand\. If you do, search your deck for a Pokémon, reveal it, and put it into your hand\.?$/,
      (m) => [{ tipo: 'descartarMaoBuscar', descartar: num(m[1]), max: 1, filtro: { categoria: 'Pokemon' } }]],
    [/^Each player shuffles their hand into their deck and draws (\d+) cards\.?$/,
      (m) => [{ tipo: 'embaralharMaoComprarCada', n: +m[1] }]],
    // ---- v0.9: padrões frequentes das outras coleções ----
    [/^Flip a coin until you get tails\. This attack does (\d+) damage for each heads\.?$/,
      (m) => [{ tipo: 'moedasAteCoroa', n: +m[1], subtraiBase: true }]],
    [/^Flip a coin\. If heads, discard an Energy from your opponent's Active Pokémon\.?$/,
      () => [{ tipo: 'moedaDescartarEnergiaOponente' }]],
    [/^If a Stadium is in play, this attack does (\d+) more damage\. Then, discard that Stadium\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: 'estadioEmJogo', n: +m[1] },
        { tipo: 'descartarEstadio' }]],
    [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. This attack does (\d+) damage to the new Active Pokémon\.?$/,
      // Sem dano impresso: o número vive só no texto -> danoNovoAtivo
      // na ação de troca (o motor aplica ao novo Ativo, sem duplicar).
      (m) => [{ tipo: 'trocarBancoOponente', danoNovoAtivo: +m[1] }]],
    [/^You may put a \{([A-Z])\} Energy attached to this Pokémon into your hand and have this attack do (\d+) more damage\.?$/,
      (m) => [{ tipo: 'energiaParaMaoSi', tipoEnergia: TIPO[m[1]],
        opcional: true, danoExtra: +m[2] }]],
    [/^You may discard (\d+) \{([A-Z])\} Energy from this Pokémon and have this attack do (\d+) more damage\.?$/,
      (m) => [{ tipo: 'opcionalDescartarEnergiaDanoExtra', n: +m[1],
        tipoEnergia: TIPO[m[2]], danoExtra: +m[3] }]],
    [/^Flip a coin\. If heads, during your opponent's next turn, prevent all damage done to this Pokémon by attacks\.?$/,
      () => [{ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', seMoeda: true }]],
    [/^Flip a coin for each Energy attached to this Pokémon\. This attack does (\d+) damage for each heads\.?$/,
      (m) => [{ tipo: 'moedasPorEnergiaSi', n: +m[1], subtraiBase: true }]],
    [/^Discard up to (\d+) \{([A-Z])\} Energy from this Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaSi', escolherQtd: true, max: +m[1],
        tipoEnergia: TIPO[m[2]], danoPor: +m[3] }]],
    [/^Discard your hand and draw (\d+) cards\.?$/,
      (m) => [{ tipo: 'descartarMaoComprar', n: +m[1] }]],
    [/^You may attach any number of Basic Energy cards from your hand to your Pokémon in any way you like\.?$/,
      () => [{ tipo: 'anexarEnergiaMaoQualquer' }]],
    [/^Choose a random card from your opponent's hand\. Your opponent reveals that card and shuffles it into their deck\.?$/,
      () => [{ tipo: 'embaralharCartaAleatoriaMaoOponente' }]],
    [/^For each of your opponent's Pokémon, flip a coin\. If heads, this attack does (\d+) damage to that Pokémon\.?$/,
      (m) => [{ tipo: 'moedaCadaOponenteDano', n: +m[1] }]],
    [/^Flip (\d+) coins\. For each heads, discard an Energy from your opponent's Active Pokémon\.?$/,
      (m) => [{ tipo: 'moedasDescartarEnergiaDefensor', moedas: +m[1] }]],
    [/^Your opponent's Active Pokémon is now Poisoned\. During Pokémon Checkup, place (\d+) damage counters on that Pokémon instead of 1\.?$/,
      (m) => [{ tipo: 'condicaoOponente', condicao: 'envenenado', contadoresVeneno: +m[1] }]],
    [/^Choose 1 of your opponent's Pokémon and flip a coin for each of your Pokémon in play that has "(.+?)" in its name\. This attack does (\d+) damage to the chosen Pokémon for each heads\.?$/,
      (m) => [{ tipo: 'moedasPorNomeDanoUmOponente', nome: m[1], n: +m[2] }]],
    [/^Flip (\d+) coins\. If any of them are heads, your opponent reveals their hand\. For each heads, choose a card you find there and shuffle it into your opponent's deck\.?$/,
      (m) => [{ tipo: 'moedasRevelarEmbaralharMaoOponente', moedas: +m[1] }]],
    [/^You may discard up to (\d+) Energy cards from your hand, and this attack does (\d+) more damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaMaoDano', max: +m[1], porCarta: +m[2], mais: true }]],
    [/^Discard up to (\d+) Energy cards from your hand, and this attack does (\d+) damage for each card you discarded in this way\.?$/,
      (m) => [{ tipo: 'descartarEnergiaMaoDano', max: +m[1], porCarta: +m[2] }]],
    [/^Flip a coin\. If heads, discard a random card from your opponent's hand\.?$/,
      () => [{ tipo: 'moedaDescartarAleatoriaMaoOponente' }]],
    [/^Shuffle all Energy attached to this Pokémon into your deck, and this attack does (\d+) damage to 1 of your opponent's Pokémon\.?$/,
      (m) => [{ tipo: 'embaralharEnergiasSiDanoUmOponente', n: +m[1] }]],
    [/^Discard all Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Pokémon\.?$/,
      (m) => [{ tipo: 'descartarEnergiasSiDanoUmOponente', n: +m[1] }]],
    [/^Reveal any number of (.+?) from your hand, and this attack does (\d+) damage for each card you revealed in this way\.?$/,
      (m) => [{ tipo: 'revelarNomesMaoDano',
        nomes: m[1].split(/, and |, /).map((x) => x.trim()), n: +m[2] }]],
    [/^Draw cards until you have (\d+) cards in your hand\. Before drawing cards, you may discard any number of cards from your hand\..*$/,
      (m) => [{ tipo: 'descartarQualquerComprarAte', n: +m[1] }]],
    [/^Flip a coin until you get tails\. For each heads, discard the top card of your opponent's deck\.?$/,
      () => [{ tipo: 'moedasAteCoroaDescartarTopoOponente' }]],
    [/^Flip a coin until you get tails\. Search your deck for an amount of Basic Energy up to the number of heads and attach it to this Pokémon\.?$/,
      () => [{ tipo: 'moedasAteCoroaBuscarEnergiaAnexarSi' }]],
    [/^If you go second, you can't use this attack during your first turn\. This attack does (\d+) damage for each of your Benched Pokémon\.?$/,
      (m) => [{ tipo: 'restricaoSegundoPrimeiroTurno' },
        { tipo: 'danoExtraPor', fonte: 'bancoSeu', n: +m[1], subtraiBase: true }]],
    [/^This attack does (\d+) damage for each of your (.+?) and (.+?) in play\. This attack also does (\d+) damage to each of your \2 and \3\..*$/,
      (m) => [{ tipo: 'danoExtraPor', fonte: `pokemonNomesSeus:${m[2]}|${m[3]}`,
        n: +m[1], subtraiBase: true },
        { tipo: 'danoNomesSeus', nomes: [m[2], m[3]], n: +m[4] }]],
    [/^If your opponent's Active Pokémon is an Evolution Pokémon, this attack does (\d+) more damage, and discard all Energy from this Pokémon\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: +m[1] },
        { tipo: 'condicionalDescartarEnergiasSi', condicao: 'ativoOponenteEvolucao' }]],
    [/^You can use this attack only if you go second, and only during your first turn\. Your opponent can't play any Supporter cards from their hand during their next turn\.?$/,
      () => [{ tipo: 'restricaoSegundoPrimeiroTurno' },
        { tipo: 'efeitoJogadorOponenteNaoJogaApoiador' }]],
    [/^You can use this attack only if you go second, and only during your first turn\. Shuffle 1 of your opponent's Benched Pokémon and all attached cards into their deck\.?$/,
      () => [{ tipo: 'restricaoSegundoPrimeiroTurno' },
        { tipo: 'embaralharBancoOponenteUm' }]],
    [/^Switch this Pokémon with 1 of your Benched Pokémon\. If you do, switch out your opponent's Active Pokémon to the Bench\..*$/,
      () => [{ tipo: 'trocarSiBanco' },
        { tipo: 'trocarAtivoOponenteBancoDanoPrincipal' }]],
    [/^Your opponent's Active Pokémon is now Confused\. You may move any number of damage counters from your opponent's Pokémon to their other Pokémon in any way you like\.?$/,
      () => [{ tipo: 'condicaoOponente', condicao: 'confuso' },
        { tipo: 'moverContadoresOponenteQualquer' }]],
    [/^If you have (\d+) or more Energy in play, this attack does (\d+) more damage\. This attack's damage isn't affected by Weakness\.?$/,
      (m) => [{ tipo: 'danoExtraSe', condicao: `energiaEmJogoMinimo${m[1]}`, n: +m[2] },
        { tipo: 'ignorarFraqueza' }]],
    [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, switch your Active Pokémon with 1 of your Benched Pokémon\.?$/,
      // Prime Catcher: a 2ª troca é condicional ("If you do") —
      // seTrocou, senão sem Banco do oponente trocava só o seu.
      // (Tipos seguem os mesmos: a IA pré-semeia as duas escolhas
      // por trocarBancoOponente + trocarAtivoProprio.)
      () => [{ tipo: 'trocarBancoOponente' },
        { tipo: 'trocarAtivoProprio', seTrocou: true }]],
    [/^Search your deck for up to (\d+) Item cards, reveal them, and put them into your hand\..*Your turn ends\.?$/,
      (m) => [{ tipo: 'buscarNoDeck', max: +m[1],
        filtro: { categoria: 'Trainer', trainerTypes: ['Item'] }, destino: 'mao' },
        { tipo: 'terminaTurno' }]],
    [/^Your opponent's Active Pokémon is now Burned, Confused, and Poisoned\.?$/,
      () => [{ tipo: 'condicoesOponente',
        condicoes: ['queimado', 'confuso', 'envenenado'] }]],
    [/^If your opponent's Active Pokémon isn't Burned, this attack does nothing\.?$/,
      () => [{ tipo: 'semEfeitoSe', condicao: 'ativoOponenteNaoQueimado' }]],
    [/^If you go first, you can use this attack during your first turn\. Discard your hand and draw (\d+) cards\.?$/,
      (m) => [{ tipo: 'liberaPrimeiroTurno' },
        { tipo: 'descartarMaoComprar', n: +m[1] }]],
    // ---- v0.9.1: marcadores Tera/Ancient/Future (data/marcadores.json) ----
    [/^Choose 1 of your opponent's Active (Tera|Ancient|Future) Pokémon's attacks and use it as this attack\.?$/,
      (m) => [{ tipo: 'copiarAtaqueAtivoOponente',
        marcadorAtivoOponente: m[1] }]],
    [/^Search your deck for up to (\d+) Basic Energy cards of different types and attach them to your (Tera|Ancient|Future) Pokémon in any way you like\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDeckSeus', max: +m[1],
        marcadorAlvo: m[2], tiposDiferentes: true }]],
    [/^Search your deck for up to (\d+) Basic Energy cards and attach them to your (Tera|Ancient|Future) Pokémon in any way you like\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDeckSeus', max: +m[1],
        marcadorAlvo: m[2] }]],
    [/^Choose up to (\d+) of your Benched \{([A-Z])\} Pokémon and attach a Basic Energy card from your discard pile to each of them\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDescarteBanco', max: +m[1],
        tipoPokemon: TIPO[m[2]], distintos: true }]],
    [/^Reveal the top (\d+) cards of your deck\. This attack does (\d+) damage for each (Tera|Ancient|Future) card you find there\. Then, discard those \3 cards and shuffle the other cards back into your deck\.?$/,
      (m) => [{ tipo: 'revelarTopoDanoDescartarMarcador', n: +m[1],
        porCarta: +m[2], marcador: m[3] }]],
    [/^Heal (\d+) damage from 1 of your Benched (Tera|Ancient|Future) Pokémon\.?$/,
      (m) => [{ tipo: 'curarBanco', n: +m[1], marcadorBanco: m[2] }]],
    [/^Discard the top card of your opponent's deck\. If you played an (Tera|Ancient|Future) Supporter card from your hand during this turn, discard (\d+) more cards in this way\.?$/,
      (m) => [{ tipo: 'descartarTopoOponente', n: 1 },
        { tipo: 'acaoSeJogouMarcador', marcador: m[1],
          trainerType: 'Supporter',
          acoes: [{ tipo: 'descartarTopoOponente', n: +m[2] }] }]],
    [/^Draw a card for each of your (Tera|Ancient|Future) Pokémon in play\.?$/,
      (m) => [{ tipo: 'comprarPorMarcadorSeu', marcador: m[1] }]],
    [/^Attach a Basic Energy card from your discard pile to each of your (Tera|Ancient|Future) Pokémon\.?$/,
      (m) => [{ tipo: 'anexarEnergiaDescarteCadaMarcador', marcador: m[1] }]],
    [/^During this turn, if your opponent's Active Pokémon is Knocked Out by damage from an attack used by your (Tera|Ancient|Future) Pokémon, take (\d+) more Prize cards?\.?$/,
      (m) => [{ tipo: 'efeitoJogadorPremioExtraKoAtivoNome',
        marcador: m[1], n: +m[2] }]],
    [/^If you have any (Tera|Ancient|Future) Pokémon on your Bench, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe',
        condicao: `marcadorBancoSeu:${m[1]}`, n: +m[2] }]],
    [/^If 1 of your other (Tera|Ancient|Future) Pokémon used an attack during your last turn, this attack does (\d+) more damage\.?$/,
      (m) => [{ tipo: 'danoExtraSe',
        condicao: `outroMarcadorAtacouUltimoTurno:${m[1]}`, n: +m[2] }]],
    [/^During your opponent's next turn, prevent all damage done to each of your (Tera|Ancient|Future) Pokémon by attacks from Pokémon ex\. If this Pokémon is no longer your Active Pokémon, this effect ends\.?$/,
      (m) => [{ tipo: 'previneDanoMarcadorDeEx', marcador: m[1] }]],
    [/^Discard all Energy from this Pokémon, and heal all damage from each of your (Tera|Ancient|Future) Pokémon\.?$/,
      (m) => [{ tipo: 'descartarEnergiaSi', todos: true },
        { tipo: 'curarCadaSeu', n: 9999, marcador: m[1] }]],
  ];
  for (const [re, fn] of compostos) {
    const m = texto.match(re);
    if (m) return fn(m);
  }
  // Padrões de frase simples (também tentados no texto inteiro, para
  // textos de duas frases que formam um efeito só).
  const simples = [
      [/^This Pokémon (?:also )?does (\d+) damage to itself\.?$/,
        (m) => ({ tipo: 'danoSiMesmo', n: +m[1] })],
      [/^Discard (an|\d+) Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSi', n: num(m[1]) })],
      [/^Discard all Energy from this Pokémon\.?$/,
        () => ({ tipo: 'descartarEnergiaSi', todos: true })],
      [/^Heal (\d+) damage from this Pokémon\.?$/,
        (m) => ({ tipo: 'curarSiMesmo', n: +m[1] })],
      [/^Heal (\d+) damage from 1 of your Pokémon\.?$/,
        (m) => ({ tipo: 'curarUmSeu', n: +m[1] })],
      [/^Draw (\d+|a) cards?\.?$/,
        (m) => ({ tipo: 'comprar', n: num(m[1]) })],
      // "Draw cards until you have X" sem "you may" é obrigatório
      // (Iris, Jirachi ex, Pikachu, Delphox — v0.11.2); só com
      // "you may" o comprarAte é opcional (Thievul, Tornadus...).
      [/^(You may )?draw cards until you have (\d+) cards in your hand\.?$/i,
        (m) => ({ tipo: 'comprarAte', n: +m[2],
          ...(m[1] ? { opcional: true } : {}) })],
      [/^Your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)(?: and (Poisoned|Burned|Asleep|Paralyzed|Confused))?\.?$/,
        (m) => m[2]
          ? { tipo: 'condicoesOponente', condicoes: [COND[m[1]], COND[m[2]]] }
          : { tipo: 'condicaoOponente', condicao: COND[m[1]] }],
      [/^This Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'condicaoSi', condicao: COND[m[1]] })],
      [/^During your opponent's next turn, this Pokémon takes (\d+) less damage from attacks.*$/,
        (m) => ({ tipo: 'efeitoDefensivoSi', efeito: 'reduzDano', n: +m[1] })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic non-\{C\} Pokémon\.?$/,
        () => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'basicoNaoIncolor' })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Basic Pokémon\.?$/,
        () => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'basico' })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Pokémon that have an Ability\.?$/,
        () => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'comHabilidade' })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Ancient Pokémon\.?$/,
        () => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'antigo' })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks if that damage is (\d+) or less\.?$/,
        (m) => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'danoAte', teto: +m[1] })],
      [/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks\.?$/,
        () => ({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano' })],
      [/^During your opponent's next turn, the Defending Pokémon can't retreat\.?$/,
        () => ({ tipo: 'impedirRecuoDefensor' })],
      [/^During your opponent's next turn, the Defending Pokémon can't attack\.?$/,
        () => ({ tipo: 'impedirAtaqueDefensor' })],
      [/^During your next turn, this Pokémon can't attack\.?$/,
        () => ({ tipo: 'naoPodeAtacarProximoTurno' })],
      [/^During your next turn, this Pokémon can't use attacks\.?$/,
        () => ({ tipo: 'naoPodeAtacarProximoTurno' })],
      [/^Search your deck for up to (\d+) Basic Pokémon and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { basico: true }, destino: 'banco' })],
      [/^Search your deck for a Basic Pokémon and put it onto your Bench\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { basico: true }, destino: 'banco' })],
      [/^Search your deck for a Pokémon, reveal it, and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon' } })],
      [/^Search your deck for up to (\d+) Basic Energy cards, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasica: true } })],
      [/^Search your deck for a Basic Energy card, reveal it, and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasica: true } })],
      [/^Search your deck for a Basic \{([A-Z])\} Energy card and attach it to this Pokémon\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasicaTipos: [TIPO[m[1]]] }, destino: 'anexarSi' })],
      [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBanco', n: +m[1] })],
      [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoUmOponente', n: +m[1] })],
      [/^This attack also does (\d+) damage to each of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoTodosOponente', n: +m[1] })],
      [/^This attack does (\d+) damage to each of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoTodosOponente', n: +m[1] })],
      // "You may switch" é opcional (M3); "Switch" puro é obrigatório.
      [/^(You may switch|Switch) this Pokémon with 1 of your Benched(?: \{[A-Z]\})? Pokémon\.?$/,
        (m) => ({ tipo: 'trocarSiBanco',
          ...(m[1] === 'You may switch' ? { opcional: true } : {}) })],
      [/^Switch out your opponent's Active Pokémon to the Bench\.?$/,
        () => ({ tipo: 'trocarAtivoOponente' })],
      [/^Switch 1 of your opponent's Benched Pokémon with their Active Pokémon\.?$/,
        () => ({ tipo: 'trocarBancoOponente' })],
      [/^Discard an Energy from your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'descartarEnergiaDefensor' })],
      [/^Discard a Pokémon Tool from your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'descartarFerramentaDefensor' })],
      [/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'descartarFerramentaDefensor' })],
      [/^If this Pokémon has any damage counters on it, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'siComDano', n: +m[1] })],
      [/^If your opponent's Active Pokémon already has any damage counters on it, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'defensorComDano', n: +m[1] })],
      [/^This attack does (\d+) more damage for each Energy attached to your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaOponenteAtivo', n: +m[1] })],
      [/^This attack does (\d+) more damage for each \{([A-Z])\} Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoSi:${TIPO[m[2]]}`, n: +m[1] })],
      [/^This attack does (\d+) damage for each damage counter on this Pokémon\.?$/,
        (m) => ({ tipo: 'danoPorContador', n: +m[1], subtraiBase: true })],
      [/^Put (\d+) damage counters? on 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresUmOponente', n: +m[1] })],
      [/^Put (\d+) damage counters? on your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresAtivoOponente', n: +m[1] })],
      [/^Move an Energy from this Pokémon to 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'moverEnergiaSiBanco' })],
      [/^Switch your Active Pokémon with 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'trocarAtivoProprio' })],
      [/^Heal all Special Conditions from your Active Pokémon\.?$/,
        () => ({ tipo: 'curarCondicaoAtivo' })],
      [/^Heal (\d+) damage and all Special Conditions from your Active Pokémon\.?$/,
        (m) => ({ tipo: 'curarCondicaoAtivo', n: +m[1] })],
      [/^Put a Pokémon or a Basic Energy card from your discard pile into your hand\.?$/,
        // Texto obrigatório (sem "up to"/"you may"): min 1 (v0.16.2).
        () => ({ tipo: 'recuperarDescarte', max: 1, min: 1,
          filtro: { pokemonOuEnergiaBasica: true } })],
      [/^Put up to (\d+) Pokémon from your discard pile into your hand\.?$/,
        (m) => ({ tipo: 'recuperarDescarte', max: +m[1], filtro: { categoria: 'Pokemon' } })],
      [/^Put up to (\d+) Basic Energy cards from your discard pile into your hand\.?$/,
        (m) => ({ tipo: 'recuperarDescarte', max: +m[1], filtro: { energiaBasica: true } })],
      [/^Search your deck for up to (\d+) Basic Pokémon with (\d+) HP or less, reveal them, and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { basico: true, hpMax: +m[2] }, destino: 'banco' })],
      [/^During this turn, attacks used by your \{([A-Z])\} Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/,
        (m) => ({ tipo: 'efeitoJogadorDanoExtra', tipoPokemon: TIPO[m[1]], n: +m[2] })],
      [/^Move a Basic Energy from 1 of your Pokémon to another of your Pokémon\.?$/,
        () => ({ tipo: 'moverEnergiaBasica' })],
      [/^Choose 1 of your Basic Pokémon in play\. If you have a Stage 2 card in your hand that evolves from that Pokémon, put that card onto the Basic Pokémon to evolve it, skipping the Stage 1\. You can't use this card during your first turn or on a Basic Pokémon that was put into play this turn\.?$/,
        () => ({ tipo: 'evoluirRaro' })],
      [/^\(Your opponent chooses the new Active Pokémon\.\)$/,
        () => ({ tipo: 'trocarAtivoOponente' })],
      [/^Search your deck for up to (\d+) Pokémon, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { categoria: 'Pokemon' } })],
      [/^Search your deck for a Supporter card, reveal it, and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { trainerTypes: ['Supporter'] } })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasicaTipos: [TIPO[m[2]]] } })],
      [/^This attack does (\d+) damage for each damage counter on your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'contadoresAtivoOponente', n: +m[1], subtraiBase: true })],
      // Knock Off: tipo sem "2", igual às artes me06 (L2); a IA
      // só avalia o tipo base.
      [/^Discard a random card from your opponent's hand\.?$/,
        () => ({ tipo: 'descartarCartaAleatoriaMaoOponente' })],
      [/^If your opponent has (\d+) or fewer Prize cards remaining, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `premiosOponenteAte${m[1]}`, n: +m[2] })],
      // v0.11.3: "can't use <nome do ataque>" bloqueia SÓ aquele
      // ataque (Ogerpon/Martelo do Ogro e afins), não todos. Os
      // genéricos "can't attack"/"can't use attacks" já casaram
      // acima e continuam naoPodeAtacarProximoTurno.
      [/^During your next turn, this Pokémon can't use .+\.?$/,
        () => ({ tipo: 'naoPodeUsarProximoTurno' })],
      [/^This attack's damage isn't affected by (Weakness or Resistance, or by )?any effects on your opponent's Active Pokémon\.?$/,
        (m) => m[1]
          ? [{ tipo: 'ignorarEfeitosDefensor' },
             { tipo: 'ignorarFraquezaResistencia' }]
          : { tipo: 'ignorarEfeitosDefensor' }],
      [/^This attack's damage isn't affected by Weakness\.?$/,
        () => ({ tipo: 'ignorarFraqueza' })],
      [/^This attack's damage isn't affected by Resistance\.?$/,
        () => ({ tipo: 'ignorarResistencia' })],
      // ---- v0.9 ----
      [/^Heal (\d+) damage from each of your Pokémon\.?$/,
        (m) => ({ tipo: 'curarCadaSeu', n: +m[1] })],
      [/^Heal (\d+) damage from each Pokémon \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'curarTodos', n: +m[1] })],
      [/^Heal (\d+) damage from each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'curarCadaBancoSeu', n: +m[1] })],
      [/^This attack does (\d+) more damage for each damage counter on this Pokémon\.?$/,
        (m) => ({ tipo: 'danoPorContador', n: +m[1] })],
      [/^This attack does (\d+) damage for each Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaSi', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) damage for each \{([A-Z])\} Energy attached to all of your Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoTodosSeus:${TIPO[m[2]]}`, n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) more damage for each \{([A-Z])\} Energy attached to all of your Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoTodosSeus:${TIPO[m[2]]}`, n: +m[1] })],
      [/^This attack does (\d+) damage for each Energy attached to all Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaTodos', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) damage for each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoSeu', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) more damage for each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoSeu', n: +m[1] })],
      [/^This attack does (\d+) damage for each of your Pokémon in play\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'seusPokemon', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) damage for each Prize card you have taken\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'premiosTomados', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) damage for each Pokémon Tool attached to all of your Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'ferramentasSeus', n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) more damage for each damage counter on all of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'contadoresTodosOponente', n: +m[1] })],
      [/^This attack does (\d+) more damage for each of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoOponente', n: +m[1] })],
      [/^This attack does (\d+) more damage for each Benched Pokémon \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancosAmbos', n: +m[1] })],
      [/^This attack does (\d+) damage for each card in your opponent's hand\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'cartasMaoOponente', n: +m[1], subtraiBase: true })],
      [/^If your opponent's Active Pokémon is a Pokémon ex, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEx', n: +m[1] })],
      [/^If your opponent's Active Pokémon is a Pokémon ex or Pokémon V, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteExOuV', n: +m[1] })],
      [/^If your opponent's Active Pokémon is an evolved Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: +m[1] })],
      [/^If your opponent's Active Pokémon is a Basic Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteBasico', n: +m[1] })],
      [/^If your opponent's Active Pokémon is a Stage 2 Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEstagio2', n: +m[1] })],
      [/^If any of your Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'koUltimoTurnoOponente', n: +m[1] })],
      [/^If this Pokémon has no damage counters on it, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'siSemDano', n: +m[1] })],
      [/^If your opponent's Active Pokémon is (Poisoned|Burned|Asleep|Paralyzed|Confused), this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `ativoOponenteCondicao:${COND[m[1]]}`, n: +m[2] })],
      [/^If this Pokémon has a Pokémon Tool attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'siComFerramenta', n: +m[1] })],
      [/^If this Pokémon has any Special Energy attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'siComEnergiaEspecial', n: +m[1] })],
      [/^Discard the top (\d+) cards of your opponent's deck\.?$/,
        (m) => ({ tipo: 'descartarTopoOponente', n: +m[1] })],
      [/^Discard the top card of your opponent's deck\.?$/,
        () => ({ tipo: 'descartarTopoOponente', n: 1 })],
      [/^Discard a Stadium in play\.?$/,
        () => ({ tipo: 'descartarEstadio' })],
      [/^Put this Pokémon and all attached cards into your hand\.?$/,
        () => ({ tipo: 'voltarParaMao' })],
      [/^Put an Energy attached to this Pokémon into your hand\.?$/,
        () => ({ tipo: 'energiaParaMaoSi' })],
      [/^Your opponent reveals their hand\.?$/,
        () => ({ tipo: 'revelarMaoOponente' })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to this Pokémon\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasicaTipos: [TIPO[m[2]]] }, destino: 'anexarSi' })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to your Benched Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasicaTipos: [TIPO[m[2]]] }, destino: 'anexarBancoEscolhido' })],
      [/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile to this Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteSi', max: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile to your Benched Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteBanco', max: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile to 1 of your \{[A-Z]\} Pokémon\.?$/,
        // Philippe: "1 of your {M} Pokémon" inclui o Ativo
        // (incluirAtivo); só Banco é "Benched" (Glass Trumpet).
        (m) => ({ tipo: 'anexarEnergiaDescarteBanco', max: +m[1], tipoEnergia: TIPO[m[2]], tipoPokemon: TIPO[m[2]], incluirAtivo: true })],
      [/^Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it\.?$/,
        () => ({ tipo: 'buscarEvoluirSi' })],
      [/^Discard a \{([A-Z])\} Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSiTipo', n: 1, tipoEnergia: TIPO[m[1]] })],
      [/^Discard (\d+) \{([A-Z])\} Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSiTipo', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^During your opponent's next turn, attacks used by the Defending Pokémon do (\d+) less damage.*$/,
        (m) => ({ tipo: 'defensorAtaquesMenos', n: +m[1] })],
      [/^This attack does (\d+) less damage for each damage counter on this Pokémon\.?$/,
        (m) => ({ tipo: 'danoPorContador', n: -Number(m[1]) })],
      [/^This attack also does (\d+) damage to each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoProprioTodos', n: +m[1] })],
      [/^This attack also does (\d+) damage to (\d+) of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoDoisOponente', n: +m[1], quantidade: +m[2] })],
      [/^This attack does (\d+) damage to (\d+) of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoDoisOponente', n: +m[1], quantidade: +m[2] })],
      [/^Put (\d+) damage counters on your opponent's Benched Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'contadoresBancoOponenteDistribuir', n: +m[1] })],
      [/^You may move an Energy from your opponent's Active Pokémon to 1 of their Benched Pokémon\.?$/,
        () => ({ tipo: 'moverEnergiaOponenteAtivoBanco', opcional: true })],
      [/^Search your deck for up to (\d+) Basic Pokémon with (\d+) HP or less and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { basico: true, hpMax: +m[2] }, destino: 'banco' })],
      [/^If your opponent's Active Pokémon is affected by a Special Condition, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteCondicao', n: +m[1] })],
      [/^This attack does (\d+) more damage for each damage counter on your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'contadoresAtivoOponente', n: +m[1] })],
      [/^If you don't have exactly (\d+) cards in your hand, this attack does nothing\.?$/,
        (m) => ({ tipo: 'semEfeitoSe', condicao: `maoDiferenteDe${m[1]}` })],
      [/^During your opponent's next turn, if this Pokémon is damaged by an attack \(even if it is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon\.?$/,
        (m) => ({ tipo: 'contraDanoProximoTurno', n: +m[1] })],
      [/^Search your deck for a Basic \{([A-Z])\} Energy card and attach it to 1 of your Pokémon\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1, filtro: { energiaBasicaTipos: [TIPO[m[1]]] }, destino: 'anexarEscolhido' })],
      [/^Place (\d+) damage counters on 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresUmOponente', n: +m[1] })],
      [/^Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon\.?$/,
        () => ({ tipo: 'descartarFerramentasEnergiasEspeciaisOponente' })],
      [/^Switch your Active Pokémon with 1 of your Benched Pokémon\. If you moved a Pokémon ex to your Bench in this way, heal (\d+) damage from that Pokémon\.?$/,
        (m) => ({ tipo: 'trocarAtivoProprioCurarEx', n: +m[1] })],
      [/^During your opponent's next turn, their Poisoned Pokémon can't retreat\.?$/,
        () => ({ tipo: 'efeitoJogadorOponente', efeito: 'envenenadosNaoRecuam' })],
      [/^During your opponent's next turn, they can't play any Item cards from their hand\.?$/,
        () => ({ tipo: 'efeitoJogadorOponente', efeito: 'naoJogaItem' })],
      [/^This attack does (\d+) damage for each of your (.+?) in play\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: fontePokemonSeus(m[2]), n: +m[1], subtraiBase: true })],
      [/^This attack does (\d+) more damage for each of your Benched Pokémon that has any damage counters on it\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoSeuComDano', n: +m[1] })],
      [/^If your opponent's Active Pokémon is an evolved Pokémon, devolve it by putting the highest Stage Evolution card on it into your opponent's hand\.?$/,
        () => ({ tipo: 'devolveAtivoOponente' })],
      [/^Search your deck for a card\. Shuffle your deck, then put that card on top of it\.?$/,
        () => ({ tipo: 'buscarCartaTopoDeck' })],
      [/^Move all damage counters from 1 of your Benched Pokémon to your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'moverContadoresBancoParaAtivoOponente' })],
      [/^Put up to (\d+) Basic Pokémon from your discard pile onto your Bench\.?$/,
        (m) => ({ tipo: 'recuperarBasicosDescarteBanco', max: +m[1] })],
      [/^Your opponent reveals their hand, and you draw a card for each Pokémon you find there\.?$/,
        () => ({ tipo: 'revelarMaoComprarPorPokemon' })],
      [/^Your opponent shuffles their hand and puts it on the bottom of their deck\. If they put any cards on the bottom of their deck in this way, they draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'embaralharMaoOponenteFundoComprar', n: +m[1] })],
      [/^If your opponent's Active Pokémon has no Retreat Cost, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteSemRecuo', n: +m[1] })],
      [/^During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips (\d+) coins\. If either of them is tails, that attack doesn't happen\.?$/,
        (m) => ({ tipo: 'defensorMoedasAtacar', moedas: +m[1] })],
      [/^During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips a coin\. If tails, that attack doesn't happen\.?$/,
        () => ({ tipo: 'defensorMoedasAtacar', moedas: 1 })],
      [/^Each player may attach up to (\d+) Basic Energy cards from their hand to their Pokémon in any way they like\. Your opponent does this first\.?$/,
        (m) => ({ tipo: 'cadaJogadorAnexarEnergiaMao', max: +m[1] })],
      [/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each Basic \{([A-Z])\} Energy card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarTopoDanoPorEnergiaBasicaTipo', n: +m[1], danoPor: +m[2], tipoEnergia: TIPO[m[3]] })],
      [/^If your opponent's Pokémon is Knocked Out by damage from this attack, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon\.?$/,
        () => ({ tipo: 'previneSeNocaute' })],
      [/^If this Pokémon has at least (\d+) extra Energy attached \(in addition to this attack's cost\), this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoSeEnergiaExtra', extra: +m[1], n: +m[2] })],
      [/^If you played a Supporter card that has "(.+?)" in its name from your hand during this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `jogouApoiadorNomeContem:${m[1]}`, n: +m[2] })],
      [/^If you played a (Ancient|Future|Tera) Supporter card from your hand during this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `jogouApoiadorMarcador:${m[1]}`, n: +m[2] })],
      [/^If you played (.+?) from your hand during this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `jogouCartaTurno:${m[1]}`, n: +m[2] })],
      [/^During your opponent's next turn, Energy can't be attached from your opponent's hand to the Defending Pokémon\.?$/,
        () => ({ tipo: 'semAnexarEnergiaDefensor' })],
      [/^Search your deck for up to (\d+) (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) cards, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { nome: m[2] }, destino: 'mao' })],
      [/^During your next turn, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/,
        (m) => ({ tipo: 'danoExtraProximoTurnoSi', n: +m[1] })],
      [/^Discard the top card of your deck\.?$/,
        () => ({ tipo: 'descartarTopoSi', n: 1 })],
      [/^Heal (\d+) damage from your Active Pokémon that has (\d+) or more Energy attached\.?$/,
        (m) => ({ tipo: 'curarAtivoSeEnergiaMinima', n: +m[1], minimo: +m[2] })],
      [/^Choose up to (\d+) Pokémon Tools attached to Pokémon \(yours or your opponent's\) and discard them\.?$/,
        (m) => ({ tipo: 'descartarFerramentasEscolhidas', max: +m[1] })],
      [/^Attach up to (\d+) Basic Energy cards from your discard pile to 1 of your Stage 2 Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteEstagio', max: +m[1], estagio: 'Stage2' })],
      [/^Search your deck for up to (\d+) cards and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: {}, destino: 'mao' })],
      [/^During your opponent's next turn, the Defending Pokémon can't use attacks\.?$/,
        () => ({ tipo: 'impedirAtaqueDefensor' })],
      [/^Choose Basic \{([A-Z])\} Energy cards from your discard pile up to the amount of Energy attached to all of your opponent's Pokémon and attach them to your \{[A-Z]\} Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'anexarDescarteAteEnergiaOponente', tipoEnergia: TIPO[m[1]], tipoPokemon: TIPO[m[1]] })],
      [/^Knock Out each of your opponent's Pokémon that has (\d+) HP or less remaining\.?$/,
        (m) => ({ tipo: 'nocauteiaHpRestanteAte', n: +m[1] })],
      [/^This attack does (\d+) damage for each damage counter on all of your Benched ([^.]+?)\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: fonteContadoresBanco(m[2]), n: +m[1], subtraiBase: true })],
      [/^Search your deck for a Pokémon that doesn't have a Rule Box, reveal it, and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon', semCaixaRegras: true }, destino: 'mao' })],
      [/^Put up to (\d+) in any combination of \{([A-Z])\} Pokémon and Basic \{[A-Z]\} Energy cards from your discard pile into your hand\.?$/,
        (m) => ({ tipo: 'recuperarDescarte', max: +m[1],
          filtro: { tipoPokemon: TIPO[m[2]], ouEnergiaBasicaTipo: TIPO[m[2]] } })],
      [/^During your opponent's next turn, that Pokémon can't retreat\.?$/,
        () => ({ tipo: 'impedirRecuoDefensor' })],
      [/^Search your deck for an Energy card and attach it to 1 of your Benched \{([A-Z])\} Pokémon\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1, filtro: { energia: true }, destino: 'anexarBancoTipo', tipoPokemon: TIPO[m[1]] })],
      [/^If (.+?) is in your discard pile, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `cartaNoDescarte:${m[1]}`, n: +m[2] })],
      [/^If a Stadium is in play, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'estadioEmJogo', n: +m[1] })],
      [/^This attack does (\d+) damage for each \{([A-Z])\} Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoSi:${TIPO[m[2]]}`, n: +m[1], subtraiBase: true })],
      [/^Flip a coin for each \{([A-Z])\} Energy attached to this Pokémon\. This attack does (\d+) damage for each heads\.?$/,
        (m) => ({ tipo: 'moedasPorEnergiaTipoSi', tipoEnergia: TIPO[m[1]], n: +m[2] })],
      [/^If you played (.+?) from your hand during this turn, discard the top (\d+) cards of your opponent's deck\.?$/,
        (m) => ({ tipo: 'acaoSeJogouCarta', nome: m[1],
          acoes: [{ tipo: 'descartarTopoOponente', n: +m[2] }] })],
      [/^If your Benched Pokémon have any damage counters on them, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'bancoComDano', n: +m[1] })],
      [/^Place (\d+) damage counters on your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresAtivoOponente', n: +m[1] })],
      [/^Choose 1 of your opponent's Active Pokémon's attacks\. During your opponent's next turn, that Pokémon can't use that attack\.?$/,
        () => ({ tipo: 'defensorNaoUsaAtaqueEscolhido' })],
      [/^Search your deck for up to (\d+) Pokémon with \{([A-Z])\} Resistance, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { categoria: 'Pokemon', resistenciaTipo: TIPO[m[2]] }, destino: 'mao' })],
      [/^Discard random cards from your opponent's hand until they have (\d+) cards in their hand\.?$/,
        (m) => ({ tipo: 'descartarAleatoriasMaoOponenteAte', n: +m[1] })],
      [/^Your opponent reveals their hand, and you choose an Energy card you find there and put it on the bottom of their deck\.?$/,
        () => ({ tipo: 'escolherCartaMaoOponenteFundo', filtro: { categoria: 'Energy' } })],
      [/^Discard any amount of \{([A-Z])\} Energy from among your Pokémon, and this attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaTodosSeusDano', tipoEnergia: TIPO[m[1]], porCarta: +m[2] })],
      [/^Discard any amount of Basic Energy from your Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaTodosSeusDano', tipoEnergia: null, porCarta: +m[1] })],
      [/^If this Pokémon moved from your Bench to the Active Spot this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'moveuBancoAtivoEsteTurno', n: +m[1] })],
      [/^If this Pokémon was damaged by an attack during your opponent's last turn, this attack does that much more damage\.?$/,
        () => ({ tipo: 'danoExtraDanoRecebidoUltimoTurno' })],
      [/^This attack does (\d+) damage for each of your Pokémon in play that has the (.+?) attack\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `pokemonComAtaqueNome:${m[2]}`, n: +m[1], subtraiBase: true })],
      [/^Discard (\d+) Energy from this Pokémon, and this attack does (\d+) damage to each of (\d+) of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSiDanoDoisOponente', descartar: +m[1], n: +m[2], quantidade: +m[3] })],
      [/^Discard a Pokémon Tool or Special Energy card from 1 of your opponent's Pokémon, or discard a Stadium in play\.?$/,
        () => ({ tipo: 'descartarFerramentaOuEnergiaEspecialOuEstadio' })],
      [/^Look at the top (\d+) cards of your deck and put a \{([A-Z])\} Pokémon you find there onto your Bench\. Shuffle the other cards and put them on the bottom of your deck\.?$/,
        (m) => ({ tipo: 'olharTopoBancoTipoFundo', n: +m[1], tipoPokemon: TIPO[m[2]] })],
      [/^This attack also does (\d+) damage to each Benched Pokémon \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'danoBancoAmbosTodos', n: +m[1] })],
      [/^If this Pokémon was healed during this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'curouNesteTurno', n: +m[1] })],
      [/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each \{([A-Z])\} Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoUmOponentePorEnergiaTipoSi', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Shuffle this Pokémon and all attached cards into your deck\.?$/,
        () => ({ tipo: 'embaralharSiNoDeck' })],
      [/^Discard (\d+) Basic \{([A-Z])\} Energy cards from your hand\. If you can't discard \d+ cards in this way, this attack does nothing\.?$/,
        (m) => ({ tipo: 'descartarEnergiaBasicaMaoExataOuNada', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^You may have this Pokémon also do (\d+) damage to itself and make your opponent's Active Pokémon (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'opcionalDanoSiCondicao', n: +m[1], condicao: COND[m[2]] })],
      [/^Heal (\d+) damage from 1 of your Benched \{([A-Z])\} Pokémon\.?$/,
        (m) => ({ tipo: 'curarBancoTipo', n: +m[1], tipoPokemon: TIPO[m[2]] })],
      [/^Discard up to (\d+) Energy cards from this Pokémon, and this attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSi', escolherQtd: true, max: +m[1], qualquerEnergia: true, danoPor: +m[2] })],
      [/^Place (\d+) damage counters? on 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresUmOponente', n: +m[1] })],
      [/^Make your opponent's Active Pokémon (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'condicaoOponente', condicao: COND[m[1]] })],
      [/^This attack does (\d+) damage for each of your Pokémon that has "(.+?)" in its name that has any damage counters on it\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `pokemonNomeComDano:${m[2]}`, n: +m[1], subtraiBase: true })],
      [/^Discard (\d+) Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSiDanoUmOponente', descartar: +m[1], n: +m[2] })],
      [/^If you have any Stage 2 \{([A-Z])\} Pokémon on your Bench, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `estagio2TipoBanco:${TIPO[m[1]]}`, n: +m[2] })],
      [/^Flip a coin\. If tails, during your next turn, this Pokémon can't use attacks\.?$/,
        () => ({ tipo: 'moedaNaoPodeAtacarProximoTurno' })],
      [/^This attack does (\d+) damage for each Pokémon Tool attached to all Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'ferramentasTodos', n: +m[1], subtraiBase: true })],
      [/^Choose a random card from your opponent's hand, and your opponent reveals that card and shuffles it into their deck\.?$/,
        () => ({ tipo: 'embaralharCartaAleatoriaMaoOponente' })],
      [/^Flip (\d+) coins\. Attach an amount of Basic Energy up to the number of heads from your discard pile to your Benched Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'moedasAnexarEnergiaDescarteBanco', moedas: +m[1] })],
      [/^This attack does (\d+) damage to each of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoOponenteTodos', n: +m[1] })],
      [/^During this turn, attacks used by your Pokémon do (\d+) more damage to your opponent's Active Pokémon ex.*$/,
        (m) => ({ tipo: 'efeitoJogadorDanoExtraContraEx', n: +m[1] })],
      [/^Discard a Pokémon Tool and a Special Energy from 1 of your opponent's Pokémon\.?$/,
        () => ({ tipo: 'descartarFerramentaEEnergiaEspecialUmOponente' })],
      [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\. If at least (\d+) of them are heads, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'moedasDanoCondicaoSeMinimo', moedas: +m[1], n: +m[2],
          minimo: +m[3], condicao: COND[m[4]] })],
      [/^Heal from this Pokémon the same amount of damage you did to your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'curarIgualDanoCausado' })],
      [/^Flip (\d+) coins\. This attack does (\d+) more damage for each heads\.?$/,
        (m) => ({ tipo: 'moedasDanoExtra', moedas: +m[1], n: +m[2] })],
      [/^Flip a coin\. If heads, this attack does (\d+) more damage, and heal (\d+) damage from this Pokémon\.?$/,
        (m) => ({ tipo: 'moedaDanoExtraCurar', n: +m[1], curar: +m[2] })],
      [/^This attack does (\d+) more damage for each Stage 2 Pokémon on your Bench\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'estagio2Banco', n: +m[1] })],
      [/^This attack does (\d+) damage for each Basic Energy card in your opponent's discard pile\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaBasicaDescarteOponente', n: +m[1], subtraiBase: true })],
      [/^Discard all Energy from this Pokémon, and this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiasDanoBancoOponente', n: +m[1] })],
      [/^You may put an Energy attached to your opponent's Active Pokémon into their hand\.?$/,
        () => ({ tipo: 'energiaDefensorParaMao' })],
      [/^You may discard your hand\. If you discarded any cards in this way, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'opcionalDescartarMaoDanoExtra', n: +m[1] })],
      [/^This attack does (\d+) more damage for each \{([A-Z])\} Energy attached to all of your (.+?) Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor',
          fonte: `energiaTipoNomeSeus:${TIPO[m[2]]}:${m[3]}`, n: +m[1] })],
      [/^This Pokémon does (\d+) damage to itself\. Flip a coin\. If heads, your opponent's Active Pokémon is Knocked Out\.?$/,
        (m) => ({ tipo: 'danoSiMoedaNocauteiaDefensor', si: +m[1] })],
      [/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon\. If you discarded a Pokémon Tool in this way, your opponent's Active Pokémon is now Paralyzed\.?$/,
        () => ({ tipo: 'descartarFerramentasDefensorSeParalisa' })],
      [/^Shuffle your hand into your deck\. Then, draw a card for each card in your opponent's hand\.?$/,
        () => ({ tipo: 'embaralharMaoComprarPorMaoOponente' })],
      [/^Your opponent chooses (\d+) cards from their hand and shuffles those cards into their deck\.?$/,
        (m) => ({ tipo: 'oponenteEmbaralhaCartasMao', n: +m[1] })],
      [/^If (.+?) and (.+?) are on your Bench, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `nomesBanco:${m[1]}+${m[2]}`, n: +m[3] })],
      [/^If you use this attack when you have exactly (\d+) Prize card remaining, you win this game\.?$/,
        (m) => ({ tipo: 'vencerSePremiosExatamente', n: +m[1] })],
      [/^You may search your deck for any number of Basic (.+?) Pokémon and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarBasicoNomeBancoQualquer', nome: m[1] })],
      [/^Choose (\d+) of your opponent's Pokémon and put (\d+) damage counters on each of them\.?$/,
        (m) => ({ tipo: 'contadoresMultiOponente', alvos: +m[1], contadores: +m[2] })],
      [/^This attack does (\d+) damage for each \{C\} in your opponent's Active Pokémon's Retreat Cost\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'recuoAtivoOponenteImpresso', n: +m[1], subtraiBase: true })],
      [/^Look at the top card of your deck\. You may discard that card\.?$/,
        () => ({ tipo: 'olharTopoDescartarOpcional' })],
      [/^If this Pokémon used (.+?) during your last turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `usouAtaqueUltimoTurno:${m[1]}`, n: +m[2] })],
      [/^Your opponent reveals their hand, and you choose a card you find there and put it on the bottom of their deck\.?$/,
        () => ({ tipo: 'revelarEscolherCartaMaoOponenteFundo' })],
      [/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to 1 of your \{([A-Z])\} Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteTipoParaTipo',
          tipoEnergia: TIPO[m[1]], tipoPokemon: TIPO[m[2]] })],
      [/^Discard a card from your hand\. If you do, draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'descartarMaoNComprar', descartar: 1, comprar: +m[1] })],
      [/^Put a Supporter card from your discard pile into your hand\.?$/,
        () => ({ tipo: 'recuperarDescarte', max: 1, min: 1, filtro: { trainerTypes: ['Supporter'] } })],
      [/^Both Active Pokémon are now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'ambosAtivosCondicao', condicao: COND[m[1]] })],
      [/^If your opponent doesn't have exactly (\d+) or (\d+) Prize cards remaining, this attack does nothing\.?$/,
        (m) => ({ tipo: 'semEfeitoSe', condicao: `premiosOponenteNaoEntre:${m[1]}:${m[2]}` })],
      [/^Flip a coin\. If heads, during your opponent's next turn, the Defending Pokémon can't attack\.?$/,
        () => ({ tipo: 'moedaImpedirAtaqueDefensor' })],
      [/^Draw (\d+) cards\. Then, if you have (\d+) or more cards in your hand, draw (\d+) more cards\.?$/,
        (m) => ({ tipo: 'comprarSeMaoMinimo', n: +m[1], minimo: +m[2], extra: +m[3] })],
      [/^Attach a Basic Energy card from your discard pile to 1 of your Benched (.+?) Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaBasicaDescarteBancoNome', nome: m[1] })],
      [/^Count your Prize cards, shuffle them, and put them on the bottom of your deck\. Then, take that many cards from the top of your deck and put them face down as your Prize cards\.?$/,
        () => ({ tipo: 'trocarPremiosTopoDeck' })],
      [/^Heal (\d+) damage from 1 of your Pokémon\. If you healed any damage in this way, discard an Energy from that Pokémon\.?$/,
        (m) => ({ tipo: 'curarUmSeuDescartarEnergia', n: +m[1] })],
      // Genéricos de busca por nome (v0.14.5): a trava impede o
      // descritor ("Basic ... or ...", "{L}", "Stage 1", "Item")
      // de virar nome de carta; descritor conhecido tem padrão
      // próprio nos compostos, desconhecido fica sem suporte.
      [/^Search your deck for an? (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) card, reveal it, and put it into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1, filtro: { nome: m[1] }, destino: 'mao' })],
      [/^Search your deck for an? (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) Pokémon, reveal it, and put it into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1,
          filtro: { nomeContem: m[1], categoria: 'Pokemon' }, destino: 'mao' })],
      [/^This attack does (\d+) damage to 1 of your opponent's Benched Pokémon for each damage counter on that Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoPorContadoresAlvo', n: +m[1] })],
      [/^You may discard up to (\d+) Energy from your Benched Pokémon\. This attack does (\d+) more damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaBancoDanoExtra', max: +m[1], porCarta: +m[2] })],
      [/^Move (\d+) Energy from this Pokémon to 1 of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'moverEnergiaSiBanco', n: +m[1] })],
      [/^Discard a (.+?) Energy from this Pokémon\. If you do, discard your opponent's Active Pokémon and all attached cards\.?$/,
        (m) => ({ tipo: 'descartarEnergiaNomeSiDescartarAtivoOponente', nomeEnergia: `${m[1]} Energy` })],
      [/^Your opponent's Active Pokémon is now Poisoned\. During Pokémon Checkup, put (\d+) damage counters on that Pokémon instead of 1\.?$/,
        (m) => ({ tipo: 'condicaoOponente', condicao: 'envenenado', contadoresVeneno: +m[1] })],
      [/^Draw cards until you have (\d+) cards in your hand\. If all of your Pokémon in play are (.+?) Pokémon, draw cards until you have (\d+) cards in your hand instead\.?$/,
        (m) => ({ tipo: 'comprarAteSeTodosNome', n: +m[1], nome: m[2], n2: +m[3] })],
      [/^Switch your Active (.+?) Pokémon with 1 of your Benched \1 Pokémon\. If you do, switch in 1 of your opponent's Benched Pokémon to the Active Spot\.?$/,
        (m) => ({ tipo: 'trocarAtivoNomeAmbos', nome: m[1] })],
      [/^Discard (\d+) Basic \{([A-Z])\} Energy cards from your hand, and Knock Out your opponent's Active Pokémon\. If you can't discard \d+ cards in this way, this attack does nothing\.?$/,
        (m) => ({ tipo: 'descartarEnergiaBasicaMaoExataNocauteia', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Choose 1 of your opponent's Pokémon (\d+) times\. \(You can choose the same Pokémon more than once\.\) For each time you chose a Pokémon, do (\d+) damage to it\..*$/,
        (m) => ({ tipo: 'escolherOponenteVezesDano', vezes: +m[1], n: +m[2] })],
      [/^This Pokémon recovers from all Special Conditions\.?$/,
        () => ({ tipo: 'recuperaCondicoesSi' })],
      [/^This attack does (\d+) more damage for each (.+?) card in your discard pile\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `cartasNomeDescarte:${m[2]}`, n: +m[1] })],
      [/^Search your deck for up to (\d+) (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) Pokémon, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { nomeContem: m[2], categoria: 'Pokemon' }, destino: 'mao' })],
      [/^If this Pokémon has any (.+?) Energy attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: condicaoEnergiaAnexada(m[1]), n: +m[2] })],
      [/^You may discard a Stadium in play\. If you do, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'opcionalDescartarEstadioDanoExtra', n: +m[1] })],
      [/^You may do (\d+) more damage\. If you do, this Pokémon also does (\d+) damage to itself\.?$/,
        (m) => ({ tipo: 'opcionalDanoExtraDanoSi', extra: +m[1], si: +m[2] })],
      [/^This attack does (\d+) damage for each Pokémon in play that has "(.+?)" or "(.+?)" in its name \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `pokemonNomeAmbos:${m[2]}|${m[3]}`, n: +m[1], subtraiBase: true })],
      [/^During your opponent's next turn, if this Pokémon is damaged by an attack \(even if this Pokémon is Knocked Out\), put damage counters on the Attacking Pokémon equal to the damage done to this Pokémon\.?$/,
        () => ({ tipo: 'contraDanoIgualProximoTurno' })],
      [/^Flip 2 coins\. If both of them are tails, this Pokémon also does (\d+) damage to itself\.?$/,
        (m) => ({ tipo: 'moedasAmbasCoroaDanoSi', n: +m[1] })],
      [/^Reveal the top (\d+) cards of your opponent's deck\. You may choose an attack from a Pokémon you find there and use it as this attack\. Shuffle the revealed cards into your opponent's deck\.?$/,
        (m) => ({ tipo: 'copiarAtaqueTopoDeckOponente', n: +m[1] })],
      [/^This attack does (\d+) damage for each Supporter card that has "(.+?)" in its name in your discard pile\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `apoiadorNomeDescarte:${m[2]}`, n: +m[1], subtraiBase: true })],
      [/^Draw (\d+) cards\. If your opponent has (\d+) or fewer Prize cards remaining, draw (\d+) more cards\.?$/,
        (m) => ({ tipo: 'comprarSePremiosOponente', n: +m[1], limite: +m[2], extra: +m[3] })],
      [/^Each player shuffles their hand into their deck\. Then, you draw (\d+) cards, and your opponent draws (\d+) cards\.?$/,
        (m) => ({ tipo: 'embaralharMaoCadaComprar', eu: +m[1], opp: +m[2] })],
      [/^Search your deck for up to (\d+) Basic (.+?) Pokémon, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { basico: true, nomeContem: m[2], categoria: 'Pokemon' }, destino: 'mao' })],
      [/^If any of your (.+?) Pokémon were Knocked Out by damage from an attack during your opponent's last turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `koNomeUltimoTurno:${m[1]}`, n: +m[2] })],
      [/^Look at 1 of your opponent's face-down Prize cards\.?$/,
        () => ({ tipo: 'olharPremioOponente' })],
      [/^Draw (\d+) cards from the bottom of your deck\.?$/,
        (m) => ({ tipo: 'comprarFundoDeck', n: +m[1] })],
      [/^If your opponent's Active Pokémon is a \{([A-Z])\} Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `ativoOponenteTipo:${TIPO[m[1]]}`, n: +m[2] })],
      [/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each (.+?) Pokémon that you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarTopoDanoPorNome', n: +m[1], porCarta: +m[2], nomeContem: m[3] })],
      [/^This attack does (\d+) damage for each \{([A-Z])\} Energy attached to this Pokémon\. Before doing damage, you may attach any number of Basic \{[A-Z]\} Energy cards from your hand to this Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaMaoQualquerSiDanoPor', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^If this Pokémon has (\d+) or more \{([A-Z])\} Energy attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `siEnergiaTipoMinimo:${TIPO[m[2]]}:${m[1]}`, n: +m[3] })],
      [/^Search your deck for an Item card, reveal it, and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { trainerTypes: ['Item'] }, destino: 'mao' })],
      // Overhead Throw e afins: danoBancoProprio, igual à arte
      // me05-056 (L2); a IA avalia este tipo e escolhe o Banco
      // com menos HP restante ao usar.
      [/^This attack also does (\d+) damage to 1 of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBancoProprio', n: +m[1] })],
      [/^Discard all Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Benched Pokémon ex\.?$/,
        (m) => ({ tipo: 'descartarEnergiasDanoBancoExOponente', n: +m[1] })],
      [/^Your opponent flips a coin for each of their Benched Pokémon\. This attack does (\d+) damage to your opponent's Active Pokémon for each tails(\. This attack's damage isn't affected by Weakness or Resistance)?\.?$/,
        (m) => m[2]
          ? [{ tipo: 'moedasBancoOponenteDanoAtivo', n: +m[1] },
             { tipo: 'ignorarFraquezaResistencia' }]
          : { tipo: 'moedasBancoOponenteDanoAtivo', n: +m[1] }],
      [/^Move all damage counters from 1 of your Benched (.+?) Pokémon to your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'moverContadoresBancoNomeParaAtivoOponente', nome: m[1] })],
      [/^Search your deck for up to (\d+) Basic (.+?) Pokémon and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { basico: true, nomeContem: m[2], categoria: 'Pokemon' }, destino: 'banco' })],
      [/^Look at the top (\d+) cards of your opponent's deck and put them back in any order\.?$/,
        (m) => ({ tipo: 'olharTopoOponenteReordenar', n: +m[1] })],
      [/^Flip a coin\. If heads, choose 1 of your opponent's Active Pokémon's attacks and use it as this attack\.?$/,
        () => ({ tipo: 'moedaCopiarAtaqueAtivoOponente' })],
      [/^If this Pokémon and your opponent's Active Pokémon have the same amount of Energy attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'mesmaEnergiaAtivos', n: +m[1] })],
      [/^This attack also does (\d+) damage to each Benched Pokémon that has any damage counters on it \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'danoBancoComDanoAmbos', n: +m[1] })],
      [/^Choose up to (\d+) of your \{([A-Z])\} Pokémon\. For each of those Pokémon, search your deck for a card that evolves from that Pokémon and put it onto that Pokémon to evolve it\.?$/,
        (m) => ({ tipo: 'evoluirEscolhidosTipo', max: +m[1], tipoPokemon: TIPO[m[2]] })],
      [/^If a Pokémon that has "(.+?)" in its name is on your Bench, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `nomeBanco:${m[1]}`, n: +m[2] })],
      [/^At the end of your opponent's next turn, discard the Defending Pokémon and all attached cards\.?$/,
        () => ({ tipo: 'defensorDescartarAtrasado' })],
      [/^This attack does (\d+) damage for each Special Condition affecting your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'condicoesAtivoOponente', n: +m[1], subtraiBase: true })],
      [/^You may move any amount of \{([A-Z])\} Energy from your Pokémon to your other Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'moverEnergiaTipoQualquer', tipoEnergia: TIPO[m[1]] })],
      [/^Heal (\d+) damage from this Pokémon\. During your next turn, this Pokémon can't retreat\.?$/,
        (m) => ({ tipo: 'curarSiNaoRecuaProximoTurno', n: +m[1] })],
      [/^If your opponent's Active Pokémon is an Evolution Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: +m[1] })],
      [/^Discard a card from your hand\. If you do, your opponent discards a card from their hand\.?$/,
        () => ({ tipo: 'descartarMaoOponenteDescarta' })],
      [/^You may switch out your opponent's Active Pokémon to the Bench\..*$/,
        () => ({ tipo: 'trocarAtivoOponente', opcional: true })],
      [/^Heal (\d+) damage from your Active Pokémon\. If that Pokémon is an? (.+?) Pokémon, heal (\d+) damage from it instead\.?$/,
        (m) => ({ tipo: 'curarAtivoSeNome', n: +m[1], nome: m[2], n2: +m[3] })],
      [/^Turn 1 of your opponent's face-down Prize cards face up and choose a random card from your opponent's hand\. Your opponent reveals that card\. You may have your opponent switch those cards\..*$/,
        () => ({ tipo: 'premioVirarTrocarMao' })],
      [/^Flip a coin\. If heads, search your deck for an Evolution (.+?) Pokémon, reveal it, and put it into your hand\. If tails, search your deck for a Basic \1 Pokémon, reveal it, and put it into your hand\.?$/,
        (m) => ({ tipo: 'moedaBuscarEvolucaoOuBasicoNome', nome: m[1] })],
      [/^Search your deck for a Supporter card that has "(.+?)" in its name, reveal it, and put it into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1,
          filtro: { trainerTypes: ['Supporter'], nomeContem: m[1] }, destino: 'mao' })],
      [/^Flip a coin\. If heads, put (\d+) damage counters on 1 of your opponent's Pokémon\. If tails, put \d+ damage counters on your Active Pokémon\.?$/,
        (m) => ({ tipo: 'moedaContadoresUmOuAtivoSi', n: +m[1] })],
      [/^Search your deck for up to (\d+) Pokémon Tool cards that have "(.+?)" in their name, reveal them, and put them into your hand\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { trainerTypes: ['Tool'], nomeContem: m[2] }, destino: 'mao' })],
      [/^Choose 1 of your Benched (.+?) Pokémon's attacks and use it as this attack\.?$/,
        (m) => ({ tipo: 'copiarAtaqueBancoNome', nome: m[1] })],
      [/^This attack's damage isn't affected by Weakness or Resistance\.?$/,
        () => ({ tipo: 'ignorarFraquezaResistencia' })],
      [/^For each of your Benched Pokémon, search your deck for a Basic \{([A-Z])\} Energy card and attach it to that Pokémon\.?$/,
        (m) => ({ tipo: 'buscarEnergiaCadaBanco', tipoEnergia: TIPO[m[1]] })],
      [/^If your opponent's Active Pokémon has exactly (\d+) damage counters on it, that Pokémon is Knocked Out\.?$/,
        (m) => ({ tipo: 'nocauteiaSeContadoresExatos', n: +m[1] })],
      [/^Your opponent reveals their hand, and you discard a card you find there\.?$/,
        () => ({ tipo: 'revelarDescartarCartaMaoOponente' })],
      [/^Choose 1 of your Pokémon in play\. During your opponent's next turn, prevent all damage from and effects of attacks done to that Pokémon by your opponent's Pokémon ex\.?$/,
        () => ({ tipo: 'previneDeExUmSeu' })],
      [/^Ask your opponent if each player may take a Prize card\. If yes, each player takes a Prize card\. If no, you draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'perguntarPremioOuComprar', n: +m[1] })],
      [/^Heal all damage from 1 of your Mega Evolution Pokémon ex\. If you healed any damage in this way, put all Energy attached to that Pokémon into your hand\.?$/,
        () => ({ tipo: 'curarTudoMegaExEnergiaMao' })],
      [/^Search your deck for a (?!(?:Basic|Evolution|Stage \d|Future|Ancient|Tera|Item|Stadium|Energy|Pokémon Tool|in any combination)\b)(?![^,]*\{)(?![^,]*\bor\b)(.+?) and put it onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: 1, filtro: { nome: m[1] }, destino: 'banco', bancoQualquer: true })],
      [/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each Basic \{([A-Z])\} Energy card that you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarTopoDanoPorEnergiaBasicaTipo', n: +m[1], danoPor: +m[2], tipoEnergia: TIPO[m[3]] })],
      [/^Choose a Pokémon in play \(yours or your opponent's\) that has the least HP remaining, except for this Pokémon, and it is Knocked Out\.?$/,
        () => ({ tipo: 'nocauteiaMenorHpRestante' })],
      [/^You may discard all Energy from this Pokémon and have this attack do (\d+) more damage\.?$/,
        (m) => ({ tipo: 'opcionalDescartarEnergiasDanoExtra', n: +m[1] })],
      [/^You may shuffle all Energy attached to this Pokémon into your deck and have this attack do (\d+) more damage\.?$/,
        (m) => ({ tipo: 'opcionalDescartarEnergiasDanoExtra', n: +m[1], embaralhar: true })],
      [/^Flip a coin until you get tails\. For each heads, choose a random card from your opponent's hand\. Your opponent reveals those cards and shuffles them into their deck\.?$/,
        () => ({ tipo: 'moedasAteCoroaEmbaralharAleatoriasMaoOponente' })],
      [/^If you have exactly (\d+) Prize cards remaining, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `premiosPropriosExatamente${m[1]}`, n: +m[2] })],
      [/^If your opponent's Active Pokémon already has any damage counters on it, this attack's base damage is (\d+)\.?$/,
        (m) => ({ tipo: 'danoBaseSeContadoresDefensor', n: +m[1] })],
      [/^If you go first, you can use this attack during your first turn\.?$/,
        () => ({ tipo: 'liberaPrimeiroTurno' })],
      [/^Search your deck for a card and put it into your hand\.?$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao' })],
      [/^Flip a coin\. If heads, choose 1 of your opponent's Pokémon\. Shuffle that Pokémon and all attached cards into their deck\.?$/,
        () => ({ tipo: 'moedaEmbaralharPokemonOponenteDeck' })],
      [/^If you have a Stadium in play, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'estadioSeu', n: +m[1] })],
      [/^Discard the top card of your deck, and if that card is a Supporter card, use the effect of that card as the effect of this attack\.?$/,
        () => ({ tipo: 'descartarTopoSeApoiadorUsarEfeito' })],
      [/^Put (\d+) \{([A-Z])\} Energy attached to this Pokémon into your hand\.?$/,
        (m) => ({ tipo: 'energiaTipoParaMaoSi', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Search your deck for up to (\d+) Basic Energy cards and attach them to your Benched Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasica: true }, destino: 'anexarBancoEscolhido' })],
      [/^If your opponent has a Stadium in play, discard it\. If you do, your opponent can't play any Stadium cards from their hand during their next turn\.?$/,
        () => ({ tipo: 'descartarEstadioOponenteBloquear' })],
      [/^This attack does (\d+) damage for each Basic \{([A-Z])\} Energy card in your discard pile\. Then, shuffle those cards into your deck\.?$/,
        (m) => ({ tipo: 'danoPorEnergiaBasicaTipoDescarteEmbaralhar', n: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^If this Pokémon evolved from (.+?) during this turn, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `evoluiuDeNomeEsteTurno:${m[1]}`, n: +m[2] })],
      [/^During your opponent's next turn, whenever they attach an Energy card from their hand to the Defending Pokémon, place (\d+) damage counters on that Pokémon\.?$/,
        (m) => ({ tipo: 'defensorAnexarEnergiaContadores', n: +m[1] })],
      [/^Place (\d+) damage counters on your opponent's Active Pokémon for each card in your hand\.?$/,
        (m) => ({ tipo: 'contadoresAtivoOponentePorCartaMao', n: +m[1] })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Pokémon and put them onto your Bench\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1],
          filtro: { basico: true, tipoPokemon: TIPO[m[2]] }, destino: 'banco' })],
      [/^If you don't have (.+?) on your Bench, this attack does nothing\.?$/,
        (m) => ({ tipo: 'semEfeitoSe', condicao: `nomeNaoBanco:${m[1]}` })],
      [/^Flip a coin\. If heads, choose a Special Condition\. Your opponent's Active Pokémon is now affected by that Special Condition\.?$/,
        () => ({ tipo: 'moedaEscolherCondicao' })],
      [/^This attack does (\d+) less damage for each Energy attached to your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaAtivoOponente', n: -Number(m[1]) })],
      [/^Flip a coin until you get tails\. Search your deck for a number of cards up to the number of heads and put them into your hand\.?$/,
        () => ({ tipo: 'moedasAteCoroaBuscarCartas' })],
      [/^Flip 2 coins\. If both of them are heads, heal all damage from 1 of your Pokémon\.?$/,
        () => ({ tipo: 'moedasAmbas', acoes: [{ tipo: 'curarTudoUmSeu' }] })],
      [/^Flip 2 coins\. If both of them are heads, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'moedasAmbas', acoes: [{ tipo: 'danoExtraFixo', n: +m[1] }] })],
      [/^Devolve 1 of your evolved \{([A-Z])\} Pokémon by putting any number of Evolution cards on it into your hand\..*$/,
        (m) => ({ tipo: 'devolveProprioTipo', tipoPokemon: TIPO[m[1]] })],
      // "Choose 1 or both" (Rede Grande de Arrasto): grupos com
      // limites independentes numa seleção única no motor
      // (v0.15.9 — sem "quer usar?" por opção, mínimo 1 no total,
      // sem alvo no descarte a carta não é jogável).
      [/^Choose 1 or both: • Shuffle up to (\d+) \{([A-Z])\} Pokémon from your discard pile into your deck\. • Shuffle up to (\d+) Basic \{[A-Z]\} Energy cards from your discard pile into your deck\.?$/,
        (m) => ({ tipo: 'embaralharDescarteEscolha', opcoes: [
          { max: +m[1], filtro: { categoria: 'Pokemon', tipoPokemon: TIPO[m[2]] } },
          { max: +m[3], filtro: { energiaBasicaTipos: [TIPO[m[2]]] } }] })],
      [/^You must play 2 (.+?) cards at once\. \(This effect works one time for 2 cards\.\) Choose a Basic Pokémon in your discard pile and switch it with 1 of your Basic Pokémon in play\..*$/,
        (m) => ({ tipo: 'trocarBasicoDescarte', nomeCarta: m[1] })],
      [/^You may put this Pokémon into your hand\. \(Discard all cards attached to this Pokémon\.\)$/,
        () => ({ tipo: 'voltarParaMao' })],
      [/^This attack does (\d+) damage to 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBanco', n: +m[1] })],
      [/^This attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoBanco', n: +m[1] })],
      [/^This attack does (\d+) more damage for each Energy attached to both Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaAtivosAmbos', n: +m[1] })],
      [/^If this Pokémon has at least (\d+) extra Energy attached \(in addition to this attack's cost\), this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraEnergiaExtra', extra: +m[1], n: +m[2] })],
      [/^If you have at least (\d+) \{([A-Z])\} Energy in play, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `energiaTipoEmJogo${m[1]}:${TIPO[m[2]]}`, n: +m[3] })],
      [/^Flip a coin\. If heads, Knock Out your opponent's Active Basic Pokémon\. If tails, Knock Out 1 of your opponent's Benched Basic Pokémon\.?$/,
        () => ({ tipo: 'moedaNocauteiaBasicoAtivoOuBanco' })],
      [/^This attack does (\d+) more damage for each Prize card your opponent has taken\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'premiosOponenteTomados', n: +m[1] })],
      [/^During your opponent's next turn, this Pokémon has no Weakness\.?$/,
        () => ({ tipo: 'semFraquezaProximoTurnoSi' })],
      [/^Heal (\d+) damage from each of your \{([A-Z])\} Pokémon\.?$/,
        (m) => ({ tipo: 'curarCadaSeu', n: +m[1], tipoPokemon: TIPO[m[2]] })],
      [/^Look at the top (\d+) cards of your deck\. You may reveal a Pokémon and a Trainer card you find there and put them into your hand\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopoPokemonETreinador', n: +m[1] })],
      [/^During your opponent's next turn, all of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon.*$/,
        (m) => ({ tipo: 'efeitoJogadorReduzDanoTodos', n: +m[1] })],
      [/^Switch in 1 of your opponent's Benched Basic Pokémon to the Active Spot\. If you do, the new Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'trocarBancoBasicoOponenteCondicao', condicao: COND[m[1]] })],
      [/^For each of your Benched Pokémon, search your deck for a card that evolves from that Pokémon and put it onto that Pokémon to evolve it\..*$/,
        () => ({ tipo: 'evoluirBancoDoDeckCada' })],
      [/^Move all Energy from this Pokémon to 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'moverEnergiasSiParaBanco' })],
      [/^Move all Energy from this Pokémon to your Benched Pokémon in any way you like\.?$/,
        () => ({ tipo: 'moverEnergiasSiParaBanco', distribuir: true })],
      [/^Attach up to (\d+) Basic Energy cards from your discard pile to 1 of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteBanco', max: +m[1] })],
      [/^Discard all Special Energy from all of your opponent's Pokémon\.?$/,
        () => ({ tipo: 'descartarEnergiasEspeciaisOponenteTodos' })],
      [/^If your opponent's Active Pokémon is a \{([A-Z])\} Pokémon, it is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'condicaoOponenteSeTipo', tipoPokemon: TIPO[m[1]], condicao: COND[m[2]] })],
      [/^Flip a coin\. If heads, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused), and discard an Energy from that Pokémon\.?$/,
        (m) => ({ tipo: 'moedaCondicaoDescartarEnergiaDefensor', condicao: COND[m[1]] })],
      [/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to your Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'anexarEnergiaMaoTipoSeus', max: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Put damage counters on each of your opponent's Benched Pokémon until its remaining HP is (\d+)\.?$/,
        (m) => ({ tipo: 'contadoresBancoOponenteAteHp', hp: +m[1] })],
      [/^During your next turn, the Defending Pokémon takes (\d+) more damage from attacks.*$/,
        (m) => ({ tipo: 'defensorTomaMaisDanoProximoTurno', n: +m[1] })],
      [/^This attack does (\d+) damage to each of your opponent's Pokémon ex and Pokémon V\..*$/,
        (m) => ({ tipo: 'danoCadaOponenteExV', n: +m[1] })],
      [/^Look at the top (\d+) cards of your deck\. You may put any number of Pokémon you find there onto your Bench\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopoBaixarPokemonQualquer', n: +m[1] })],
      [/^You may draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'opcionalComprar', n: +m[1] })],
      [/^Search your deck for up to (\d+) Pokémon ex, reveal them, and put them into your hand\..*$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { categoria: 'Pokemon', ex: true }, destino: 'mao' })],
      [/^Shuffle your hand into your deck\. Then, flip a coin\. If heads, draw (\d+) cards\. If tails, draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'embaralharMaoMoedaComprar', caras: +m[1], coroas: +m[2] })],
      [/^Switch your Active Pokémon with 1 of your Benched Pokémon\. If you do, draw cards until you have (\d+) cards in your hand\.?$/,
        (m) => ({ tipo: 'trocarAtivoComprarAte', n: +m[1] })],
      [/^Flip a coin for each Energy attached to both Active Pokémon\. This attack does (\d+) damage for each heads\.?$/,
        (m) => ({ tipo: 'moedasEnergiaAmbosAtivosDano', n: +m[1] })],
      [/^You may put all Energy attached to this Pokémon into your hand to have this attack do (\d+) more damage\.?$/,
        (m) => ({ tipo: 'opcionalEnergiasSiParaMaoDanoExtra', n: +m[1] })],
      [/^If there are (\d+) or fewer cards in your deck, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `deckAte${m[1]}`, n: +m[2] })],
      [/^If there are (\d+) or fewer cards in your deck, this attack also does (\d+) damage to 2 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'danoBancoOponenteDoisSe', condicao: `deckAte${m[1]}`, n: +m[2] })],
      [/^If your opponent's Active Pokémon is a Stage 1 Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEstagio1', n: +m[1] })],
      [/^Discard all \{([A-Z])\} Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'descartarEnergiaTipoSiDanoBanco', tipoEnergia: TIPO[m[1]], n: +m[2] })],
      [/^You may put (\d+) Energy attached to your opponent's Active Stage 2 Pokémon into their hand\.?$/,
        (m) => ({ tipo: 'energiasDefensorEstagioParaMao', n: +m[1], estagio: 'Stage2' })],
      [/^During your opponent's next turn, Pokémon that have (\d+) or less Energy attached can't attack\..*$/,
        (m) => ({ tipo: 'efeitoJogadorOponenteEnergiaMaximaNaoAtaca', max: +m[1] })],
      [/^This attack does (\d+) less damage for each \{C\} in your opponent's Active Pokémon's Retreat Cost\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'recuoAtivoOponenteImpresso', n: -Number(m[1]) })],
      [/^Once during your turn, you may attach up to (\d+) Basic Energy cards from your discard pile to your \{([A-Z])\} Pokémon in any way you like\. If you use this Ability, this Pokémon is Knocked Out\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteTipoSeus', max: +m[1], tipoPokemon: TIPO[m[2]], nocauteiaSi: true })],
      [/^Your opponent reveals their hand\. Discard all Item cards and Pokémon Tool cards you find there\.?$/,
        () => ({ tipo: 'revelarMaoDescartarItensFerramentas' })],
      [/^This attack does (\d+) damage for each Energy attached to your opponent's Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaAtivoOponente', n: +m[1], subtraiBase: true })],
      [/^If you have more Prize cards remaining than your opponent, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'maisPremiosQueOponente', n: +m[1] })],
      [/^Switch this Pokémon with 1 of your Benched Pokémon\. If you do, attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to this Pokémon\.?$/,
        (m) => ({ tipo: 'trocarSiBancoAnexarEnergiaMaoTipo', max: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to 1 of your Benched Pokémon\..*$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { energiaBasicaTipos: [TIPO[m[2]]] }, destino: 'anexarBancoEscolhido' })],
      [/^Put (\d+) damage counters on each of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresTodosOponente', n: +m[1] })],
      [/^Choose 2 of your opponent's Benched Pokémon\. Shuffle those Pokémon and all attached cards into your opponent's deck\..*$/,
        () => ({ tipo: 'embaralharBancoOponenteDois' })],
      [/^Put a Trainer card from your discard pile into your hand\.?$/,
        () => ({ tipo: 'recuperarDescarte', max: 1, min: 1, filtro: { categoria: 'Trainer' } })],
      [/^Devolve 1 of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand\.?$/,
        () => ({ tipo: 'desevoluirOponente' })],
      [/^Both Active Pokémon are Knocked Out\.?$/,
        () => ({ tipo: 'ambosAtivosNocauteados' })],
      [/^If the Defending Pokémon is a Basic Pokémon, it can't attack during your opponent's next turn\.?$/,
        () => ({ tipo: 'impedirAtaqueSeBasicoDefensor' })],
      [/^If you have any \{([A-Z])\} Pokémon on your Bench, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `tipoBancoSeu:${TIPO[m[1]]}`, n: +m[2] })],
      [/^Attach an Energy card from your discard pile to this Pokémon\.?$/,
        () => ({ tipo: 'anexarEnergiaQualquerDescarteSi' })],
      [/^Your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\. During your opponent's next turn, Energy cards can't be attached from your opponent's hand to that Pokémon\.?$/,
        (m) => ({ tipo: 'condicaoDefensorSemAnexarEnergiaMao', condicao: COND[m[1]] })],
      [/^Attach up to (\d+) Energy cards from your opponent's discard pile to their Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteOponenteParaEle', max: +m[1] })],
      [/^This attack does (\d+) damage for each Energy attached to all of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaTodosOponente', n: +m[1], subtraiBase: true })],
      [/^You may shuffle this Pokémon and all attached cards into your deck\.?$/,
        () => ({ tipo: 'embaralharSiDeckOpcional' })],
      [/^If your opponent has (\d+) or more Benched Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `bancoOponenteMinimo${m[1]}`, n: +m[2] })],
      [/^Search your deck for up to (\d+) Basic Energy cards and attach them to your Pokémon in any way you like\..*$/,
        (m) => ({ tipo: 'anexarEnergiaDeckSeus', max: +m[1] })],
      [/^Search your deck for (\d+) cards, shuffle your deck, then put those cards on top of it in any order\.?$/,
        (m) => ({ tipo: 'buscarCartasTopoOrdenar', n: +m[1] })],
      [/^This attack does (\d+) damage for each Basic Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaBasicaSi', n: +m[1], subtraiBase: true })],
      [/^Discard an Energy from your opponent's Active Pokémon ex\.?$/,
        () => ({ tipo: 'descartarEnergiaDefensorEx' })],
      [/^Discard a Stadium in play\. If you can't, this attack does nothing\.?$/,
        () => ({ tipo: 'descartarEstadioSeNaoNada' })],
      [/^Flip (\d+) coins\. If 1 of them is heads, this attack does (\d+) more damage\. If 2 of them are heads, this attack does (\d+) more damage\. If all of them are heads, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'moedasDanoExtraEscala', moedas: +m[1], valores: [+m[2], +m[3], +m[4]] })],
      [/^During your opponent's next turn, if this Pokémon is damaged by an attack \(even if this Pokémon is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon\.?$/,
        (m) => ({ tipo: 'contraContadoresProximoTurnoSi', contadores: +m[1] })],
      [/^Until the end of your next turn, the Defending Pokémon's Weakness is now \{([A-Z])\}\..*$/,
        (m) => ({ tipo: 'fraquezaDefensorAteFimProximoTurno', tipoFraqueza: TIPO[m[1]] })],
      [/^Search your deck for up to (\d+) in any combination of (.+?) and (.+?) and put them onto your Bench\..*$/,
        // Maushold/Maushold ex são Evolução indo direto p/ o Banco:
        // sem basico (casava com zero) e com bancoQualquer.
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { categoria: 'Pokemon', nomeContemQualquer: [m[2], m[3]] }, destino: 'banco', bancoQualquer: true })],
      [/^Search your deck for up to (\d+) cards and discard them\..*$/,
        (m) => ({ tipo: 'buscarDescartarDoDeck', max: +m[1] })],
      [/^Search your deck for a Supporter card, reveal it, and put it into your hand\..*$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Trainer', trainerTypes: ['Supporter'] }, destino: 'mao' })],
      [/^Put an Energy attached to 1 of your opponent's Pokémon into their hand\.?$/,
        () => ({ tipo: 'energiaOponenteParaMao' })],
      [/^Look at the top (\d+) cards of your deck and put them back in any order, or shuffle them and put them on the bottom of your deck\.?$/,
        (m) => ({ tipo: 'olharTopoReordenarOuFundo', n: +m[1] })],
      [/^Heal (\d+) damage from your Active \{([A-Z])\} Pokémon\.?$/,
        // Dragon Elixir: "your Active {N} Pokémon" — somenteAtivo,
        // senão curava Banco do tipo (Jacinthe é "1 of your").
        (m) => ({ tipo: 'curarUmTipo', n: +m[1], tipoPokemon: TIPO[m[2]], somenteAtivo: true })],
      [/^Look at the bottom (\d+) cards of your deck\. You may reveal a Pokémon you find there and put it into your hand\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharFundoRevelarPokemonMao', n: +m[1] })],
      [/^Search your deck for any number of Basic Energy cards of different types, reveal them, and put them into your hand\..*$/,
        () => ({ tipo: 'buscarEnergiaBasicaTiposDiferentesMao' })],
      [/^Your opponent counts the cards in their hand, shuffles those cards, and puts them on the bottom of their deck\. If they do, they draw that many cards\.?$/,
        () => ({ tipo: 'oponenteMaoFundoComprarMesmo' })],
      [/^Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon, and discard a Stadium in play\.?$/,
        () => ({ tipo: 'descartarFerramentasEnergiasEspeciaisOponenteEstadio' })],
      [/^Put up to (\d+) Supporter cards from your discard pile into your hand\.?$/,
        (m) => ({ tipo: 'recuperarDescarte', max: +m[1], filtro: { categoria: 'Trainer', trainerTypes: ['Supporter'] } })],
      [/^Search your deck for any number of Basic Pokémon and put them onto your Bench\..*$/,
        () => ({ tipo: 'buscarBasicoQualquerBancoQualquer' })],
      [/^Switch your Active Pokémon with 1 of your Benched Pokémon\. If you do, you may move any amount of Energy from the Pokémon you moved to your Bench to the new Active Pokémon\.?$/,
        () => ({ tipo: 'trocarAtivoMoverEnergiaNovoAtivo' })],
      [/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may heal all damage from each of your Evolution Pokémon\. If you healed any damage in this way, discard all Energy from those Pokémon\.?$/,
        () => ({ tipo: 'curarTudoEvolucoesDescartarEnergias' })],
      [/^If you go second, you can't use this attack during your first turn\. This attack does (\d+) damage for each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoSeu', n: +m[1], subtraiBase: true })],
      [/^Shuffle your hand into your deck\. Then, draw (\d+) cards\. If your opponent has (\d+) or fewer Prize cards remaining, draw (\d+) cards instead\.?$/,
        (m) => ({ tipo: 'embaralharMaoComprarSePremiosOponente', n: +m[1], maxPremios: +m[2], n2: +m[3] })],
      [/^Look at the top (\d+) cards of your deck and attach any number of Energy cards you find there to your Pokémon in any way you like\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopoAnexarEnergiasQualquer', n: +m[1] })],
      [/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to your Pokémon in any way you like\..*$/,
        (m) => ({ tipo: 'buscarEnergiaDoisTiposAnexarSeus', tipos: [TIPO[m[2]], TIPO[m[4]]], maxCada: +m[1] })],
      [/^Put damage counters on your opponent's Active Pokémon until its remaining HP is (\d+)\.?$/,
        (m) => ({ tipo: 'contadoresAtivoOponenteAteHp', hp: +m[1] })],
      [/^You may discard a Stadium in play\.?$/,
        () => ({ tipo: 'descartarEstadioOpcional' })],
      [/^Search your deck for up to (\d+) Basic Energy cards of different types, reveal them, and put 1 of them into your hand\. Attach the other to 1 of your Pokémon\..*$/,
        (m) => ({ tipo: 'buscarEnergiaTiposDiferentesMaoEAnexar', max: +m[1] })],
      [/^Put (\d+) cards from your hand on the bottom of your deck in any order\. If you put \d+ cards on the bottom of your deck in this way, draw (\d+) cards\..*$/,
        (m) => ({ tipo: 'colocarCartasMaoFundoComprar', n: +m[1], comprar: +m[2] })],
      [/^Before doing damage, discard all Pokémon Tools and Special Energy from your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'descartarFerramentasEnergiasEspeciaisAtivoOponente' })],
      [/^Put this Pokémon and all attached cards into your deck\. If you do, search your deck for up to (\d+) cards and put them into your hand\..*$/,
        (m) => ({ tipo: 'embaralharSiDeckBuscarCartas', max: +m[1] })],
      [/^Your opponent discards a card from their hand\. If this Pokémon evolved from (.+?) during this turn, your opponent discards (\d+) more cards\.?$/,
        (m) => ({ tipo: 'oponenteDescartaMao', n: 1, extra: +m[2], extraSeEvoluiuDeNome: m[1] })],
      [/^Discard up to (\d+) Basic \{([A-Z])\} Energy cards from your hand\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaBasicaTipoMaoDano', max: +m[1], tipoEnergia: TIPO[m[2]], porCarta: +m[3] })],
      [/^During your next turn, your Pokémon can't attack\..*$/,
        () => ({ tipo: 'efeitoJogadorOponenteNaoAtaca' })],
      [/^Your opponent's Active Pokémon is now Confused\. Put (\d+) damage counters instead of 3 on that Pokémon for this Special Condition\.?$/,
        (m) => ({ tipo: 'condicaoOponente', condicao: 'confuso', contadoresConfuso: +m[1] })],
      [/^Search your deck for up to (\d+) (.+?) and put them onto your Bench\..*$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { categoria: 'Pokemon', basico: true, nomeContem: m[2] }, destino: 'banco' })],
      [/^If you have exactly (\d+) Prize card remaining, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'condicaoOponenteSe', condicaoUso: `premiosPropriosExatamente${m[1]}`, condicao: COND[m[2]] })],
      [/^Put a Pokémon from your discard pile into your hand\.?$/,
        () => ({ tipo: 'recuperarDescarte', max: 1, min: 1, filtro: { categoria: 'Pokemon' } })],
      [/^Discard the top card of your deck, and if that card is a Pokémon that doesn't have a Rule Box, choose 1 of its attacks and use it as this attack\..*$/,
        () => ({ tipo: 'copiarAtaqueTopoDeckSiSemCaixa' })],
      [/^Each player draws (\d+) cards\.?$/,
        (m) => ({ tipo: 'cadaJogadorComprar', n: +m[1] })],
      [/^If you don't have the same number of cards in your hand as your opponent, this attack does nothing\.?$/,
        () => ({ tipo: 'semEfeitoSe', condicao: 'maoDiferenteOponente' })],
      [/^If any of your Benched (.+?) have any damage counters on them, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `bancoNomeComDano:${m[1]}`, n: +m[2] })],
      [/^If your opponent has (\d+) or fewer cards in their hand, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `maoOponenteAte${m[1]}`, n: +m[2] })],
      [/^This attack does (\d+) damage for each Special Energy attached to all of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaEspecialTodosOponente', n: +m[1], subtraiBase: true })],
      [/^If this Pokémon has more Energy attached than your opponent's Active Pokémon, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'maisEnergiaQueAtivoOponente', n: +m[1] })],
      [/^Switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses the new Active Pokémon\.\) If you do, this attack does (\d+) damage to the new Active Pokémon\.?$/,
        (m) => ({ tipo: 'trocarAtivoOponenteBancoDanoPrincipal', danoNovoAtivo: +m[1] })],
      [/^Switch out your opponent's Active Pokémon to the Bench\..*$/,
        () => ({ tipo: 'trocarAtivoOponenteBancoDanoPrincipal' })],
      [/^Attach a Basic Energy card from your discard pile to 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'anexarEnergiaDescarteBanco', max: 1 })],
      [/^Before doing damage, discard all Pokémon Tools from this Pokémon\. If you can't discard any, this attack does nothing\.?$/,
        () => ({ tipo: 'descartarFerramentasSiSeNaoNada' })],
      [/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each Energy attached to this Pokémon\..*$/,
        (m) => ({ tipo: 'danoUmOponentePorEnergiaSi', n: +m[1] })],
      [/^If there is no Stadium in play, this attack does nothing\.?$/,
        () => ({ tipo: 'semEfeitoSe', condicao: 'semEstadio' })],
      [/^If the Retreat Cost of your opponent's Active Pokémon is \{C\}\{C\} or more, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'recuoAtivoOponenteMinimo2', n: +m[1] })],
      [/^Put (\d+) damage counters on 1 of your opponent's Pokémon for each Basic \{([A-Z])\} Energy card in your discard pile\. Then, shuffle those Energy cards into your deck\.?$/,
        (m) => ({ tipo: 'contadoresUmOponentePorEnergiaDescarte', contadores: +m[1], tipoEnergia: TIPO[m[2]] })],
      [/^If your opponent's Active Pokémon is an Evolution Pokémon, this attack does (\d+) more damage, and discard all Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: +m[1] })],
      [/^You may shuffle (\d+) Energy attached to this Pokémon into your deck\. If you do, this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'opcionalEmbaralharEnergiasSiDanoBanco', n: +m[1], dano: +m[2] })],
      [/^You may search your deck for a card and put it into your hand\..*$/,
        () => ({ tipo: 'opcionalBuscarCarta' })],
      [/^Choose 1:\s*• Switch your Active Pokémon with 1 of your Benched Pokémon\.\s*• During this turn, attacks used by your Pokémon do (\d+) more damage to your opponent's Active Pokémon ex and Active Pokémon V.*$/,
        (m) => ({ tipo: 'escolhaTrocarOuDanoExtraExV', n: +m[1] })],
      [/^Put up to (\d+) in any combination of Pokémon that don't have a Rule Box and Basic Energy cards from your discard pile into your hand\..*$/,
        (m) => ({ tipo: 'recuperarDescarte', max: +m[1], filtro: { combinacaoSemCaixaEnergiaBasica: true } })],
      [/^Reveal up to (\d+) Pokémon in your hand and put them into your deck\. If you do, search your deck for up to that many Pokémon, reveal them, and put them into your hand\..*$/,
        (m) => ({ tipo: 'revelarPokemonMaoDeckBuscar', max: +m[1] })],
      [/^Discard all Energy from this Pokémon\. At the end of your opponent's next turn, the Defending Pokémon will be Knocked Out\.?$/,
        () => ({ tipo: 'descartarEnergiasSiDefensorNocauteAtrasado' })],
      [/^This attack does (\d+) damage for each \{([A-Z])\} Energy attached to all of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoTodosOponente:${TIPO[m[2]]}`, n: +m[1], subtraiBase: true })],
      [/^Discard the top card of each player's deck\. This attack does (\d+) more damage for each Energy card discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarTopoCadaDanoExtraPorEnergia', n: +m[1] })],
      [/^Your opponent reveals their hand\. Discard a card you find there\.?$/,
        () => ({ tipo: 'revelarDescartarCartaMaoOponente' })],
      [/^Shuffle 1 of your Benched Pokémon and all attached cards into your deck\.?$/,
        () => ({ tipo: 'embaralharBancoProprioDeck' })],
      [/^If any of your Pokémon in play are the same type as any of your opponent's Pokémon in play, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'mesmoTipoEmJogo', n: +m[1] })],
      [/^You can use this attack only if you go second, and only during your first turn\. Your opponent can't play any Supporter cards from their hand during their next turn\.?$/,
        () => ({ tipo: 'efeitoJogadorOponenteNaoJogaApoiador' })],
      [/^If your opponent's Active Pokémon has a Pokémon Tool attached, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteFerramenta', n: +m[1] })],
      [/^Attach a Basic Energy card from your hand to 1 of your Pokémon\.?$/,
        () => ({ tipo: 'anexarEnergiaMaoTipoSeus', max: 1 })],
      [/^Draw (\d+) cards\. If you drew any cards in this way and if (.+?) is in play, shuffle this .+? into your deck instead of discarding it\.?$/,
        (m) => ({ tipo: 'comprar', n: +m[1] })],
      [/^Discard a Special Energy from 1 of your opponent's Pokémon\.?$/,
        () => ({ tipo: 'descartarEnergiaEspecialUmOponente' })],
      [/^Look at the top (\d+) cards of your deck and put up to (\d+) of them into your hand\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopo', n: +m[1], max: +m[2], filtro: {} })],
      [/^Each player shuffles their hand and puts it on the bottom of their deck\. If either player put any cards on the bottom of their deck in this way, each player flips a coin\. If heads, that player draws (\d+) cards\. If tails, they draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'cadaMaoFundoMoedaComprar', caras: +m[1], coroas: +m[2] })],
      [/^This attack does (\d+) more damage for each \{C\} in your opponent's Active Pokémon's Retreat Cost\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'recuoAtivoOponenteImpresso', n: +m[1] })],
      [/^If (.+?) is on your Bench, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `nomeBanco:${m[1]}`, n: +m[2] })],
      [/^You can use this attack only if you go second, and only during your first turn\. Shuffle 1 of your opponent's Benched Pokémon and all attached cards into their deck\.?$/,
        () => ({ tipo: 'embaralharBancoOponenteUm' })],
      [/^Attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Benched Pokémon\. If you do, heal all damage from that Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaMaoBancoCurarTudo', tipoEnergia: TIPO[m[1]] })],
      [/^During your opponent's next turn, attacks used by the Defending Pokémon cost \{C\} more, and its Retreat Cost is \{C\} more\.?$/,
        () => ({ tipo: 'defensorCustoRecuoMais' })],
      [/^Put a Basic \{([A-Z])\} Energy card from your discard pile into your hand\.?$/,
        (m) => ({ tipo: 'recuperarDescarte', max: 1, min: 1, filtro: { energiaBasicaTipos: [TIPO[m[1]]] } })],
      [/^Put (\d+) damage counters on your opponent's Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'contadoresOponenteDistribuir', total: +m[1] })],
      [/^Discard up to (\d+) \{([A-Z])\} Energy cards from your Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaTipoSeusDano', max: +m[1], tipoEnergia: TIPO[m[2]], porCarta: +m[3] })],
      [/^You may do (\d+) more damage\. If you do, shuffle this Pokémon and all attached cards into your deck\.?$/,
        (m) => ({ tipo: 'opcionalDanoExtraEmbaralharSi', n: +m[1] })],
      [/^Search your deck for a Basic Pokémon and put it onto your Bench\..*move an Energy from this Pokémon to the new Benched Pokémon\.?$/,
        () => ({ tipo: 'buscarBasicoBancoMoverEnergia' })],
      [/^Flip (\d+) coins\. For each heads, discard the top card of your opponent's deck\.?$/,
        (m) => ({ tipo: 'moedasDescartarTopoOponente', moedas: +m[1] })],
      [/^At the end of your opponent's next turn, put (\d+) damage counters on the Defending Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresAtrasadoDefensor', n: +m[1] })],
      [/^Switch this Pokémon with 1 of your Benched Pokémon\. If you do, switch out your opponent's Active Pokémon to the Bench\..*$/,
        () => ({ tipo: 'trocarSiBanco' })],
      [/^Put up to (\d+) damage counters on this Pokémon\. This attack does (\d+) damage for each damage counter you placed in this way\.?$/,
        (m) => ({ tipo: 'opcionalContadoresSiDano', max: +m[1], porCarta: +m[2] })],
      [/^Attach up to (\d+) Basic Energy cards from your discard pile to your Pokémon in any way you like\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteTipoSeus', max: +m[1] })],
      [/^Choose 1 of your opponent's Active Pokémon's attacks and use it as this attack\.?$/,
        () => ({ tipo: 'copiarAtaqueAtivoOponente' })],
      [/^Your opponent's Active Pokémon is now Confused\. You may move any number of damage counters from your opponent's Pokémon to their other Pokémon in any way you like\.?$/,
        () => ({ tipo: 'condicaoOponente', condicao: 'confuso' })],
      [/^Flip a coin\. If tails, during your next turn, this Pokémon can't attack\.?$/,
        () => ({ tipo: 'moedaNaoPodeAtacarProximoTurno' })],
      [/^Flip a coin\. If heads, your opponent's Active Pokémon is now Paralyzed and Poisoned\.?$/,
        () => ({ tipo: 'moedaCondicoesOponente', condicoes: ['paralisado', 'envenenado'] })],
      [/^If a Stadium is in play, this attack also does (\d+) damage to each of your Benched Pokémon, and discard that Stadium\..*$/,
        (m) => ({ tipo: 'danoBancoProprioTodosSeEstadioDescartar', n: +m[1] })],
      [/^This attack does (\d+) damage for each of your Pokémon that has any damage counters on it\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'seusComDano', n: +m[1], subtraiBase: true })],
      [/^Discard all \{([A-Z])\} Energy from this Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaSiTipoDanoPor', tipoEnergia: TIPO[m[1]], porCarta: +m[2] })],
      [/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to this Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteSi', max: 1, tipoEnergia: TIPO[m[1]] })],
      [/^Discard a Special Energy from your opponent's Active Pokémon\.?$/,
        () => ({ tipo: 'descartarEnergiaEspecialUmOponente' })],
      [/^Attach an Energy card from your hand to this Pokémon\. If you do, heal (\d+) damage from this Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaMaoSiCurar', curar: +m[1] })],
      [/^Reveal the top (\d+) cards of your opponent's deck\. You may choose any number of Basic Pokémon you find there and put those Pokémon onto their Bench\. Your opponent shuffles the other cards back into their deck\.?$/,
        (m) => ({ tipo: 'revelarTopoOponenteBanco', n: +m[1] })],
      [/^Look at the top (\d+) cards of your deck\. You may reveal up to (\d+) in any combination of \{([A-Z])\} Pokémon and Basic \{[A-Z]\} Energy cards you find there and put them into your hand\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopo', n: +m[1], max: +m[2], filtro: { combinacaoTipoEnergiaBasicaTipo: TIPO[m[3]] } })],
      [/^Heal (\d+) damage from your Active Pokémon\.?$/,
        (m) => ({ tipo: 'curarAtivo', n: +m[1] })],
      [/^Search your deck for a Pokémon with the same name as 1 of your opponent's Pokémon in play, reveal it, and put it into your hand\..*$/,
        () => ({ tipo: 'buscarMesmoNomeOponenteMao' })],
      [/^Choose a Pokémon ex in your discard pile that has "(.+?)" in its name, and switch it with 1 of your Pokémon ex in play that has "\1" in its name\..*$/,
        (m) => ({ tipo: 'trocarNomeDescarteComEmJogo', nome: m[1] })],
      [/^Look at the top (\d+) cards of your deck and discard any number of them\. Put the other cards back in any order\.?$/,
        (m) => ({ tipo: 'olharTopoDescartarQualquerReordenar', n: +m[1] })],
      [/^Put 1 of your Pokémon and all attached cards into your hand\.?$/,
        () => ({ tipo: 'voltarPokemonSeuMao' })],
      [/^Each player shuffles their hand into their deck\. Then, you draw (\d+) cards, and your opponent draws (\d+) cards\.?$/,
        (m) => ({ tipo: 'cadaEmbaralharMaoComprarDiferente', n: +m[1], oppN: +m[2] })],
      [/^The Defending Pokémon's Weakness is now \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} until the end of your next turn\..*$/,
        (m) => ({ tipo: 'fraquezaDefensorAteFimProximoTurno', tipoFraqueza: m[1] })],
      [/^Discard (\d+) Energy cards attached to .+? in order to use this attack\.?$/,
        (m) => ({ tipo: 'descartarEnergiasSi', n: +m[1] })],
      [/^Does (\d+) damage times the amount of Energy attached to all of your Active Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaSi', n: +m[1], subtraiBase: true })],
      [/^You may discard as many Energy cards as you like attached to your Pokémon in play\. If you do, this attack does \d+ damage plus (\d+) more damage for each Energy card you discarded\.?$/,
        (m) => ({ tipo: 'opcionalDescartarEnergiasSeusDanoExtra', porCarta: +m[1] })],
      [/^Does (\d+) damage to 1 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'danoBanco', n: +m[1] })],
      [/^If this turn's attack does damage to the Defending Pokémon.*attacking Pokémon has (.+?) in its name, the attack does (\d+) more damage to the Defending Pokémon\.?$/,
        (m) => ({ tipo: 'efeitoJogadorDanoExtraNomeTurno', nome: m[1], n: +m[2] })],
      [/^Does \d+ damage plus (\d+) more damage for each Energy attached to .+?\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaSi', n: +m[1] })],
      [/^Does (\d+) damage to each of your opponent's Pokémon\..*$/,
        (m) => ({ tipo: 'danoCadaOponente', n: +m[1] })],
      [/^If the Defending Pokémon is Pokémon-ex, this attack does \d+ damage plus (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEx', n: +m[1] })],
      [/^Flip (\d+) coins\. This attack does (\d+) damage times the number of heads\.?$/,
        (m) => ({ tipo: 'moedasDanoPorCara', moedas: +m[1], porCarta: +m[2] })],
      [/^Flip a coin for each of your Pokémon in play \(including this one\)\. This attack does (\d+) damage times the number of heads\.?$/,
        (m) => ({ tipo: 'moedasPorPokemonEmJogoDano', porCarta: +m[1] })],
      [/^Search your deck for up to (\d+) \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy cards and attach them to 1 of your Pokémon\..*$/,
        (m) => ({ tipo: 'buscarEnergiaTipoAnexarUmSeu', max: +m[1], tipoEnergia: m[2] })],
      [/^If this Pokémon has at least (\d+) extra \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy attached to it.*this attack does (\d+) damage to 1 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'danoBancoSeEnergiaTipoExtra', minimoExtra: +m[1], tipoEnergia: m[2], n: +m[3] })],
      [/^You may put .+? and all cards attached to it on the bottom of your deck in any order\.?$/,
        () => ({ tipo: 'porSiFundoDeck' })],
      [/^The Defending Pokémon is now Poisoned\. Put (\d+) damage counters instead of 1 on the Defending Pokémon between turns\.?$/,
        (m) => ({ tipo: 'condicaoOponenteContadoresVeneno', n: +m[1] })],
      [/^This Pokémon can't attack during your next turn\.?$/,
        () => ({ tipo: 'naoPodeAtacarProximoTurnoSi' })],
      [/^This attack does (\d+) damage for each of your remaining Prize cards\..*$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'premiosRestantesSeus', n: +m[1], subtraiBase: true })],
      [/^Flip a coin\. If tails, .+? does (\d+) damage to itself\.?$/,
        (m) => ({ tipo: 'moedaCoroaDanoSi', n: +m[1] })],
      [/^You and your opponent remove 1 damage counter from each of your Pokémon with damage counters on them\.?$/,
        () => ({ tipo: 'cadaRemoverContadorCadaComDano' })],
      [/^If the Defending Pokémon has no damage counters on it, this attack does (\d+) damage\. If it has any damage counters on it, this attack does (\d+) damage\.?$/,
        (m) => ({ tipo: 'danoSeDefensorSemDano', sem: +m[1], com: +m[2] })],
      [/^Discard the top (\d+) cards of your deck\. If any of those cards are Energy cards, attach them to this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarTopoAnexarEnergiasSi', n: +m[1] })],
      [/^Discard all basic \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy or all basic \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy attached to this Pokémon\. This attack does (\d+) damage times the number of Energy cards you discarded\.?$/,
        (m) => ({ tipo: 'descartarBasicasTipoOuTipoDano', tipos: [m[1], m[2]], porCarta: +m[3] })],
      [/^Search your deck for up to (\d+) Energy cards and attach them to your Pokémon in any way you like\..*$/,
        (m) => ({ tipo: 'buscarEnergiaDeckAnexarSeus', max: +m[1] })],
      [/^Look at your opponent's hand and choose a number of Pokémon you find there up to the number of \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy attached to .+?\. Put the Pokémon you chose in the Lost Zone\.?$/,
        (m) => ({ tipo: 'olharMaoOponentePokemonZonaPerdida', tipoEnergia: m[1] })],
      [/^Choose (\d+) Energy attached to .+? and put them into the Lost Zone\. If any of your opponent's Pokémon would be Knocked Out by damage from this attack, put that Pokémon and all cards attached to it in the Lost Zone instead of discarding it\.?$/,
        (m) => ({ tipo: 'energiasSiZonaPerdidaKoZonaPerdida', n: +m[1] })],
      [/^Move as many damage counters on your opponent's Pokémon as you like to any of your opponent's other Pokémon in any way you like\.?$/,
        () => ({ tipo: 'moverContadoresOponenteQualquer' })],
      [/^Each player shuffles his or her hand into his or her deck\. Then, each player draws a card for each of his or her remaining Prize cards\.?$/,
        () => ({ tipo: 'cadaEmbaralharMaoComprarPremios' })],
      [/^You may move all Energy cards attached to .+? to your Benched Pokémon in any way you like\..*$/,
        () => ({ tipo: 'moverTodasEnergiasSiBanco' })],
      [/^This attack does (\d+) damage times the amount of \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless|Fairy)\} Energy attached to all of your Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoTodosSeus:${m[2]}`, n: +m[1], subtraiBase: true })],
      [/^Remove a number of damage counters from 1 of your Benched Pokémon equal to the number of \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy cards attached to .+?\..*$/,
        (m) => ({ tipo: 'curarBancoPorEnergiaTipoSi', tipoEnergia: m[1] })],
      [/^Flip a number of coins equal to the number of Energy attached to the Defending Pokémon\. If you get 1 or more heads, the Defending Pokémon is now Asleep, Confused, or Poisoned \(your choice\)\.?$/,
        () => ({ tipo: 'moedasEnergiaDefensorEscolherCondicao' })],
      [/^During your opponent's next turn, any damage done to .+? by attacks is reduced by (\d+).*$/,
        (m) => ({ tipo: 'reduzDanoProximoTurnoSi', n: +m[1] })],
      [/^If the Defending Pokémon is an Evolved Pokémon, this attack does \d+ damage plus (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: +m[1] })],
      [/^Search your deck for up to (\d+) basic Energy cards and attach them to your Pokémon V in any way you like\..*$/,
        (m) => ({ tipo: 'buscarEnergiaBasicaAnexarV', max: +m[1] })],
      [/^This attack does (\d+) damage times the number of Energy cards attached to the Defending Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaDefensor', n: +m[1], subtraiBase: true })],
      [/^Discard an Energy card attached to .+?\.?$/,
        () => ({ tipo: 'descartarEnergiasSi', n: 1 })],
      [/^This attack does (\d+) damage to each of your opponent's Pokémon ex(\. This attack's damage isn't affected by Weakness or Resistance)?\.?$/,
        (m) => m[2]
          ? [{ tipo: 'danoCadaExOponente', n: +m[1] },
             { tipo: 'ignorarFraquezaResistencia' }]
          : { tipo: 'danoCadaExOponente', n: +m[1] }],
      [/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each damage counter on that Pokémon\..*$/,
        (m) => ({ tipo: 'danoUmOponentePorContadorNele', porContador: +m[1] })],
      [/^Discard the top (\d+) cards of your deck and put 1 of them into your hand\.?$/,
        (m) => ({ tipo: 'descartarTopoPegarUm', n: +m[1] })],
      [/^Discard (\d+) \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiaTipoSi', n: +m[1], tipoEnergia: m[2] })],
      [/^This attack does (\d+) damage for each type of Basic Energy attached to all of your Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'tiposEnergiaBasicaTodosSeus', n: +m[1], subtraiBase: true })],
      [/^Your opponent shuffles their hand into their deck and draws (\d+) cards\.?$/,
        (m) => ({ tipo: 'oponenteEmbaralharMaoComprar', n: +m[1] })],
      [/^This attack does (\d+) damage for each card in your hand\.?$/,
        (m) => ({ tipo: 'danoPorCartasMao', porCarta: +m[1] })],
      [/^If you have exactly (\d+) cards in your hand, take (\d+) Prize cards\. If you do, shuffle your hand into your deck\.?$/,
        (m) => ({ tipo: 'premiosSeMaoExataEmbaralhar', mao: +m[1], premios: +m[2] })],
      [/^Put up to (\d+) \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Pokémon from your discard pile onto your Bench\.?$/,
        (m) => ({ tipo: 'recuperarTipoDescarteBanco', max: +m[1], tipoEnergia: m[2] })],
      [/^Flip a coin for each (.+?) you have in play\. For each heads, discard the top (\d+) cards of your opponent's deck\.?$/,
        (m) => ({ tipo: 'moedasNomeDescartarTopoOponente', nome: m[1], n: +m[2] })],
      [/^Discard all Energy from this Pokémon\. Heal all damage from 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'descartarTodasEnergiasSiCurarBanco' })],
      [/^This attack does (\d+) more damage for each \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `energiaTipoSi:${m[2]}`, n: +m[1] })],
      [/^Flip a coin until you get tails\. Search your deck for an amount of Basic \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy up to the number of heads and attach it to this Pokémon\..*$/,
        (m) => ({ tipo: 'moedasAteCoroaBuscarEnergiaBasicaTipoSi', tipoEnergia: m[1] })],
      [/^Discard all \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Pokémon\..*$/,
        (m) => ({ tipo: 'descartarEnergiaTipoSiDanoUmOponente', tipoEnergia: m[1], n: +m[2] })],
      [/^Attach up to (\d+) Basic Energy cards from your discard pile to 1 of your Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaBasicaDescarteUmSeu', max: +m[1] })],
      [/^Devolve each of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand\.?$/,
        () => ({ tipo: 'desevoluirTodosOponente' })],
      [/^If your opponent's Pokémon is Knocked Out by damage from this attack, take (\d+) more Prize card\.?$/,
        (m) => ({ tipo: 'premioExtraSeKoEsteAtaque', n: +m[1] })],
      [/^Heal (\d+) damage from 1 of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'curarBanco', n: +m[1] })],
      [/^Flip a coin\. If heads, search your deck for a card and put it into your hand\..*$/,
        () => ({ tipo: 'moedaBuscarCartaMao' })],
      [/^During your opponent's next turn, whenever they try to use a Trainer card from their hand, they flip a coin\. If tails, your opponent discards that Trainer card instead of using it\.?$/,
        () => ({ tipo: 'efeitoJogadorOponenteMoedaTreinador' })],
      [/^Flip a coin\. If heads, during your opponent's next turn, the Defending Pokémon can't retreat\.?$/,
        () => ({ tipo: 'moedaDefensorNaoRecua' })],
      [/^Shuffle up to (\d+) in any combination of Pokémon and Basic Energy cards from your discard pile into your deck\.?$/,
        (m) => ({ tipo: 'embaralharCombinacaoDescarteDeck', max: +m[1] })],
      [/^Flip a coin\. If heads, search your deck for a Pokémon and switch it with this Pokémon\..*$/,
        () => ({ tipo: 'moedaTrocarSiPokemonDeck' })],
      [/^Your opponent reveals their hand, and you put an Item card you find there on the bottom of your opponent's deck\.?$/,
        () => ({ tipo: 'revelarMaoItemFundoDeckOponente' })],
      [/^This attack does (\d+) damage for each of your Benched Pokémon that has a maximum HP of 30\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'bancoHpMax30', n: +m[1], subtraiBase: true })],
      [/^Discard a \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy, a \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy, and a \{(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\} Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'descartarEnergiasTiposSi', tipos: [m[1], m[2], m[3]] })],
      [/^Place damage counters on your opponent's Active Pokémon until its remaining HP is (\d+)\.?$/,
        (m) => ({ tipo: 'contadoresDefensorAteHpRestante', hp: +m[1] })],
      [/^Search your deck for a Pokémon that doesn.t have a Rule Box, reveal it, and put it into your hand\..*$/,
        () => ({ tipo: 'buscarNoDeck', max: 1, filtro: { categoria: 'Pokemon', semCaixaRegras: true }, destino: 'mao' })],
      [/^This attack does (\d+) damage to each of (\d+) of your opponent's Pokémon\..*$/,
        (m) => ({ tipo: 'danoDoisOponente', n: +m[1], alvos: +m[2] })],
      [/^You may discard (\d+) \{([A-Z])\} Energy from this Pokémon and make your opponent's Active Pokémon (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'opcionalDescartarEnergiaTipoSiCondicao', n: +m[1], tipoEnergia: TIPO[m[2]], condicao: COND[m[3]] })],
      [/^Your opponent reveals their hand, and this attack does (\d+) damage for each Energy card you find there\.?$/,
        (m) => ({ tipo: 'revelarMaoDanoPorEnergia', porCarta: +m[1] })],
      [/^If this Pokémon is Burned or Poisoned, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'siQueimadoOuEnvenenado', n: +m[1] })],
      [/^Discard (\d+) Energy from this Pokémon, and this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\..*$/,
        (m) => ({ tipo: 'descartarEnergiasSiDanoBanco', descartar: +m[1], n: +m[2] })],
      [/^Flip (\d+) coins\. For each heads, search your deck for up to (\d+) Basic Energy cards and attach them to your Pokémon in any way you like\..*$/,
        (m) => ({ tipo: 'moedasBuscarEnergiaBasicaAnexarSeus', moedas: +m[1], maxPorCara: +m[2] })],
      [/^Discard (\d+) Energy from this Pokémon, and your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'descartarEnergiasSiCondicao', n: +m[1], condicao: COND[m[2]] })],
      [/^Double the number of damage counters on each of your opponent's Pokémon\.?$/,
        () => ({ tipo: 'dobrarContadoresOponente' })],
      [/^Move a \{([A-Z])\} Energy from this Pokémon to 1 of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'moverEnergiaTipoSiBanco', tipoEnergia: TIPO[m[1]] })],
      [/^Flip (\d+) coins\. If all of them are heads, Knock Out 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'moedasTodasCarasNocauteiaUmOponente', moedas: +m[1] })],
      [/^If your opponent's Active Pokémon is affected by a Special Condition, place (\d+) damage counters on 1 of your opponent's Benched Pokémon\.?$/,
        (m) => ({ tipo: 'contadoresBancoOponenteSeCondicaoAtivo', n: +m[1] })],
      [/^You may search your deck for any number of Pokémon that have "(.+?)" in their name and put them onto your Bench\..*$/,
        (m) => ({ tipo: 'buscarNomeContemBanco', nome: m[1] })],
      [/^Discard all Energy from this Pokémon and place (\d+) damage counters on 1 of your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'descartarTodasEnergiasSiContadoresUmOponente', n: +m[1] })],
      [/^This attack does (\d+) damage to 1 of your opponent's Pokémon\. If you don't have (\d+) or more Basic \{([A-Z])\} Energy cards in your discard pile, this attack does nothing\..*$/,
        (m) => ({ tipo: 'danoUmOponenteSeEnergiaDescarteMinimo', n: +m[1], minimo: +m[2], tipoEnergia: TIPO[m[3]] })],
      [/^This attack does (\d+) more damage for each Prize card your opponent took during their last turn\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'premiosTomadosUltimoTurno', n: +m[1] })],
      [/^You may discard any number of Supporter cards that have "(.+?)" in their name from your hand, and this attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarApoiadorNomeMaoDano', nome: m[1], porCarta: +m[2] })],
      [/^During this turn, if your opponent's Active Pokémon is Knocked Out by damage from an attack used by your (.+?) Pokémon, take (\d+) more Prize cards\.?$/,
        (m) => ({ tipo: 'efeitoJogadorPremioExtraKoAtivoNome', nome: m[1], n: +m[2] })],
      [/^Look at the top (\d+) cards of your deck and attach a Basic Energy card you find there to 1 of your Pokémon\. Shuffle the other cards back into your deck\.?$/,
        (m) => ({ tipo: 'olharTopoAnexarEnergiaBasicaSeus', n: +m[1] })],
      [/^This Pokémon can't use (.+?) again until it leaves the Active Spot\.?$/,
        (m) => ({ tipo: 'naoPodeUsarAteSairAtivo', nome: m[1] })],
      [/^This attack does (\d+) damage to (\d+) of your opponent's Pokémon\. This attack's damage isn't affected by Weakness or Resistance, or by any effects on those Pokémon\.?$/,
        (m) => ({ tipo: 'danoDoisOponenteIgnora', n: +m[1], alvos: +m[2] })],
      [/^You may discard any amount of Basic Energy from your Pokémon\. This attack does (\d+) damage for each card you discarded in this way\.?$/,
        (m) => ({ tipo: 'descartarEnergiaBasicaSeusDano', porCarta: +m[1] })],
      [/^Heal all damage from 1 of your Pokémon that has (\d+) HP or less remaining\.?$/,
        (m) => ({ tipo: 'curarTudoUmSeuHpMax', hp: +m[1] })],
      [/^Your opponent reveals their hand, and you discard up to (\d+) Item cards you find there\.?$/,
        (m) => ({ tipo: 'revelarMaoDescartarItens', max: +m[1] })],
      [/^Draw a card for each of your opponent's Benched Pokémon\.?$/,
        () => ({ tipo: 'comprarPorBancoOponente' })],
      [/^Search your deck for a card that has no Abilities and evolves from 1 of your Pokémon, and put it onto that Pokémon to evolve it\..*$/,
        () => ({ tipo: 'buscarEvolucaoSemHabilidadeEvoluir' })],
      [/^Choose (\d+) of your opponent's Benched Pokémon\. If you do, shuffle all of your opponent's Benched Pokémon that you didn't choose, and all cards attached to those Pokémon, into their deck\.?$/,
        (m) => ({ tipo: 'escolherBancoOponenteEmbaralharResto', n: +m[1] })],
      [/^Discard up to (\d+) Energy cards from your hand\. This attack does (\d+) damage to 1 of your opponent's Pokémon for each Energy card you discarded in this way\..*$/,
        (m) => ({ tipo: 'descartarEnergiaMaoDanoUmOponente', max: +m[1], porCarta: +m[2] })],
      [/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to each of your Benched Pokémon\.?$/,
        (m) => ({ tipo: 'anexarEnergiaDescarteTipoCadaBanco', tipoEnergia: TIPO[m[1]] })],
      [/^During your next turn, this Pokémon's (.+?) attack does (\d+) more damage.*$/,
        (m) => ({ tipo: 'danoExtraAtaqueNomeProximoTurno', nome: m[1], n: +m[2] })],
      [/^Your opponent reveals their hand\. Put up to (\d+) Basic Pokémon you find there onto your opponent's Bench\.?$/,
        (m) => ({ tipo: 'revelarMaoOponenteBaixarBasicos', max: +m[1] })],
      [/^Discard up to (\d+) Pokémon Tools from your opponent's Pokémon\.?$/,
        (m) => ({ tipo: 'descartarFerramentasOponenteMax', max: +m[1] })],
      [/^This attack does (\d+) damage for each Special Energy card attached to this Pokémon\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: 'energiaEspecialSi', n: +m[1], subtraiBase: true })],
      [/^If all of your Benched Pokémon have at least 1 damage counter on them, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: 'todosBancoComDano', n: +m[1] })],
      [/^Look at the top (\d+) cards of your deck and put (\d+) of them into your hand\. Discard the other cards\.?$/,
        (m) => ({ tipo: 'olharTopoPegarDescartarResto', n: +m[1], max: +m[2] })],
      [/^This attack does (\d+) damage to 1 of your opponent's Benched Pokémon ex or Benched Pokémon V\..*$/,
        (m) => ({ tipo: 'danoBancoExV', n: +m[1] })],
      [/^Shuffle your hand into your deck\. Then, draw (\d+) cards\.?$/,
        (m) => ({ tipo: 'embaralharMaoComprar', n: +m[1] })],
      [/^Flip (\d+) coins\. For each tails, discard an Energy from this Pokémon\.?$/,
        (m) => ({ tipo: 'moedasCoroaDescartarEnergiaSi', moedas: +m[1] })],
      [/^Flip (\d+) coins\. For each heads, discard a random card from your opponent's hand\.?$/,
        (m) => ({ tipo: 'moedasDescartarAleatoriaMaoOponente', moedas: +m[1] })],
      [/^This Pokémon also does (\d+) damage to itself for each damage counter on it\.?$/,
        (m) => ({ tipo: 'danoSiPorContadorSi', n: +m[1] })],
      [/^This attack does (\d+) damage to each Pokémon that has any damage counters on it \(both yours and your opponent's\), except for this Pokémon\..*$/,
        (m) => ({ tipo: 'danoCadaComDanoExcetoSi', n: +m[1] })],
      [/^If your opponent has any \{([A-Z])\} Pokémon in play, this attack does (\d+) more damage\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `oponenteTipoEmJogo:${TIPO[m[1]]}`, n: +m[2] })],
      [/^This attack does (\d+) more damage for each of your Benched (.+?)\.?$/,
        (m) => ({ tipo: 'danoExtraPor', fonte: `bancoNome:${m[2]}`, n: +m[1] })],
      [/^Your opponent reveals their hand\. You may use the effect of a Supporter card you find there as the effect of this attack\.?$/,
        () => ({ tipo: 'usarApoiadorMaoOponente' })],
      [/^During your opponent's next turn, they can't play any Pokémon from their hand to evolve their Pokémon\.?$/,
        () => ({ tipo: 'efeitoJogadorOponenteNaoEvolui' })],
      [/^During your next turn, if the Defending Pokémon is Knocked Out, take (\d+) more Prize cards\.?$/,
        (m) => ({ tipo: 'premioExtraSeDefensorNocauteProximoTurno', n: +m[1] })],
      [/^Look at the top (\d+) cards of your deck and put them back in any order\.?$/,
        (m) => ({ tipo: 'olharTopoReordenar', n: +m[1] })],
      [/^If you have (\d+) or more Energy in play, this attack does (\d+) more damage\. This attack's damage isn't affected by Weakness\.?$/,
        (m) => ({ tipo: 'danoExtraSe', condicao: `energiaEmJogoMinimo${m[1]}`, n: +m[2] })],
      [/^Flip a coin\. If heads, your opponent's Active Pokémon is now Confused and Poisoned\.?$/,
        () => ({ tipo: 'moedaCondicoesOponente', condicoes: ['confuso', 'envenenado'] })],
      [/^You may move any number of damage counters from your opponent's Benched Pokémon to their Active Pokémon\.?$/,
        () => ({ tipo: 'moverContadoresBancoOponenteAtivo' })],
      [/^You may search your deck for up to (\d+) cards and put them into your hand\..*$/,
        (m) => ({ tipo: 'opcionalBuscarCartas', max: +m[1] })],
      [/^You may move any amount of Energy from your Pokémon to your other Pokémon in any way you like\.?$/,
        () => ({ tipo: 'moverEnergiasSeusQualquer' })],
      [/^You may put (\d+) Energy attached to your opponent's Active Pokémon into their hand\.?$/,
        (m) => ({ tipo: 'energiaDefensorParaMao', n: +m[1] })],
      [/^Search your deck for up to (\d+) Item cards, reveal them, and put them into your hand\..*Your turn ends\.?$/,
        (m) => ({ tipo: 'buscarNoDeck', max: +m[1], filtro: { categoria: 'Trainer', trainerTypes: ['Item'] }, destino: 'mao' })],
      [/^Each player discards cards from their hand until they have (\d+) cards in their hand\..*$/,
        (m) => ({ tipo: 'cadaDescartarMaoAte', n: +m[1] })],
      [/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, switch your Active Pokémon with 1 of your Benched Pokémon\.?$/,
        () => ({ tipo: 'trocarBancoOponente' })],
      [/^Flip (\d+) coins\. This attack does (\d+) damage for each heads\. If both of them are tails, your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/,
        (m) => ({ tipo: 'moedasDanoSeAmbasCoroaCondicao', moedas: +m[1], n: +m[2], condicao: COND[m[3]] })],
      [/^If this Pokémon is affected by a Special Condition, ignore all Energy in this attack's cost\.?$/,
        () => ({ tipo: 'custoZeroSeCondicaoEspecial' })],
      [/^If a Stadium is in play, this attack also does (\d+) damage to each of your opponent's Benched Pokémon, and discard that Stadium\..*$/,
        (m) => ({ tipo: 'danoBancoOponenteTodosSeEstadioDescartar', n: +m[1] })],
      [/^Put (\d+) damage counters on each Pokémon that has an Ability \(both yours and your opponent's\)\.?$/,
        (m) => ({ tipo: 'contadoresComHabilidadeAmbos', n: +m[1] })],
      [/^Tell your opponent the name of a Pokémon in your hand and put that Pokémon face down in front of you\. Your opponent guesses that Pokémon's HP, and then you reveal it\. If your opponent guessed right, they draw (\d+) cards\. If they guessed wrong, you draw \d+ cards\. Then, return the Pokémon to your hand\.?$/,
        (m) => ({ tipo: 'adivinharHpPokemonMao', n: +m[1] })],
    ];
  for (const [re, fn] of simples) {
    const m = texto.match(re);
    if (m) { const r = fn(m); return Array.isArray(r) ? r : [r]; }
  }
  // Quebra em frases e classifica uma a uma.
  const frases = texto.split(/(?<=\.)\s+/).map((f) => f.trim()).filter(Boolean);
  for (const frase of frases) {
    let achou = null;
    for (const [re, fn] of simples) {
      const m = frase.match(re);
      if (m) { achou = fn(m); break; }
    }
    if (!achou) return null;
    if (Array.isArray(achou)) acoes.push(...achou);
    else acoes.push(achou);
  }
  return acoes.length ? acoes : null;
}

// Habilidade em que o "you may" governa o próprio efeito e foi
// removido pelo padrão do gatilho/custo (ex.: Quaquaval "you may draw
// cards until you have 5", Kilowattrel idem): o comprarAte continua
// opcional. Quando o "you may" é só do custo/uso da habilidade
// (Delphox: "you may discard... Draw cards until you have 7"), NÃO
// marcar — comprar é obrigatório (v0.11.2).
function marcarComprarAteOpcional(acoes) {
  for (const acao of acoes || []) {
    if (acao.tipo === 'comprarAte') acao.opcional = true;
  }
  return acoes;
}

// Habilidades: ativada / ao jogar no Banco / ao evoluir, com efeito
// classificável pelos mesmos padrões. Passivas simples conhecidas.
function classificarHabilidade(textoBruto) {
  if (!textoBruto) return null;
  let texto = textoBruto.replace(/<\/?em>/g, '').replace(/\s+/g, ' ').trim()
    .replace(/You can't use more than 1 [^.]+ Ability each turn\./g, '')
    .replace(/The effect of [^.]+ doesn't stack\./g, '')
    .replace(/You can't use more than 1 Ability that has "[^"]+" in its name each turn\./g, '')
    .replace(/You can't use more than 1 [A-Za-z ]+ Ability each turn\./g, '')
    .trim();

  // ---- v0.12: habilidades das promos SVP/MEP ----
  let mp = texto.match(/^As long as this Pokémon is in the Active Spot, put (\d+) more damage counters on your opponent's Poisoned Pokémon during Pokémon Checkup\.?$/);
  if (mp) return { tipo: 'passiva', acoes: [],
    passiva: `checkupVenenoExtraAtivo${mp[1]}` };
  if (/^Pokémon in play \(both yours and your opponent's\) lose all Abilities that require those Pokémon to be Knocked Out\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [],
      passiva: 'perdeHabilidadesQueExigemNocaute' };
  }
  mp = texto.match(/^Once during your turn, you may discard a Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy card from your hand in order to use this Ability\. Draw cards until you have (\d+) cards in your hand\.?$/);
  if (mp) return { tipo: 'ativada',
    custoDescartarEnergiaBasicaTipo: mp[1],
    acoes: [{ tipo: 'comprarAte', n: +mp[2] }] };
  mp = texto.match(/^If this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon, move up to (\d+) Basic \{([A-Z])\} Energy cards from this Pokémon to 1 of your Benched Pokémon\.?$/);
  if (mp) return { tipo: 'passiva', acoes: [], passiva: 'cordaFoton' };
  if (/^As long as this Pokémon is on your Bench, prevent all damage done to each of your Pokémon by attacks from your opponent's Pokémon that have 2 or less Energy attached\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'baluarteAntigo' };
  }
  if (/^This Pokémon can't be Confused\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'naoPodeConfundir' };
  }
  mp = texto.match(/^If this Pokémon has (\d+) or more \{([A-Z])\} Energy attached, it gets \+(\d+) HP\.?$/);
  if (mp) return { tipo: 'passiva', acoes: [],
    passiva: `hpExtraSeEnergiaTipoMinimo:${TIPO[mp[2]]}:${mp[1]}:${mp[3]}` };
  mp = texto.match(/^Once during your turn, if you have (.+?) and (.+?) in play, you may use this Ability\. Attach a Basic \{([A-Z])\} Energy card from your hand to this Pokémon\.?$/);
  if (mp) return { tipo: 'ativada',
    condicaoNomesEmJogo: [mp[1], mp[2]],
    acoes: [{ tipo: 'anexarEnergiaBasicaNomeMaoSi',
      tipoEnergia: TIPO[mp[3]] }] };
  mp = texto.match(/^Once during your turn, you may use this Ability\. Attach a Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy card, a Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy card, or 1 of each from your hand to your (.+?) and (.+?) in any way you like\.?$/);
  if (mp) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoTiposOpcionais', tipos: [mp[1], mp[2]],
    nomesAlvo: [mp[3], mp[4]] }] };
  if (/^If you have Tornadus, Thundurus, Landorus, and Enamorus in play, ignore all Colorless Energy in the costs of attacks used by this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [],
      passiva: 'ignorarIncolorIncarnate' };
  }
  mp = texto.match(/^Once during your turn, you may use this Ability\. Look at the top (\d+) cards of your deck and attach any number of Basic Energy cards you find there to your (\w+) Pokémon in any way you like\. Shuffle the other cards back into your deck\.?$/);
  if (mp) return { tipo: 'ativada', acoes: [{
    tipo: 'olharTopoAnexarEnergias', n: +mp[1],
    tipoPokemonAlvo: mp[2] }] };
  // ---- v0.12: habilidades SFA/PRE/BLK/WHT ----
  let m = texto.match(/^Attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon that has an Ability.*$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `danoExtraContraComHabilidade${m[1]}` };
  m = texto.match(/^Once during your turn, you may put (\d+) damage counters on 1 of your opponent's Pokémon\. If you use this Ability, this Pokémon is Knocked Out\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{ tipo: 'contadoresUmOponenteNocauteiaSi', n: +m[1] }] };
  m = texto.match(/^When you play this Pokémon from your hand onto your Bench during your turn, you may attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to this Pokémon\.?$/);
  if (m) return { tipo: 'aoJogarBanco', acoes: [{ tipo: 'anexarEnergiaMaoSiAte', max: +m[1], tipoEnergia: TIPO[m[2]] }] };
  m = texto.match(/^Once during your turn, if you played (.+?) from your hand this turn, you may draw cards until you have (\d+) cards in your hand\.?$/);
  if (m) return { tipo: 'ativada', condicaoJogouCartaTurno: m[1], acoes: [{ tipo: 'comprarAte', n: +m[2], opcional: true }] };
  m = texto.match(/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, and if you have any (.+?) in play, your opponent takes 1 fewer Prize card\.?$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `premioMenosSeNomeEmJogo:${m[1]}` };
  m = texto.match(/^Once during your turn, you may switch 1 of your Benched \{([A-Z])\} Pokémon, except any (.+?), with your Active Pokémon\. If you do, the new Active Pokémon is now Poisoned\.?$/);
  if (m) return { tipo: 'ativada', umaVezNome: 'Subjugating Chains', acoes: [{ tipo: 'trocarBancoTipoEnvenena', tipoPokemon: TIPO[m[1]], excetoNome: m[2] }] };
  if (/^If this Pokémon has a Pokémon Tool attached, your opponent can't play any ACE SPEC cards from their hand\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'bloqueiaAceSpecSeFerramenta' };
  }
  if (/^As long as this Pokémon is in the Active Spot, your opponent can't play any Stadium cards from their hand\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'ativoBloqueiaEstadioOponente' };
  }
  m = texto.match(/^If your opponent has any cards in their discard pile that have "(.+?)" in the name, this Pokémon can use the (.+?) attack for \{([A-Z])\}\.?$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `custoAlternativoSeDescarteOponenteNomeContem:${m[2]}:${m[1]}:${TIPO[m[3]]}` };
  m = texto.match(/^All of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `reduzDanoTodosSeus${m[1]}` };
  if (/^This Pokémon can evolve into any Pokémon ex that evolves from Eevee if you play it from your hand onto this Pokémon\..*$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'evoluiParaExDeEevee' };
  }
  if (/^This Pokémon can't be Asleep\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'naoPodeAdormecer' };
  }
  m = texto.match(/^Once during your turn, if your opponent has (\d+) or fewer Prize cards remaining, you may attach a Basic \{([A-Z])\} Energy card from your discard pile to this Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicaoPremiosOponenteAte: +m[1], acoes: [{ tipo: 'anexarEnergiaDescarteSi', max: 1, tipoEnergia: TIPO[m[2]] }] };
  m = texto.match(/^Once during your turn, when this Pokémon moves from your Bench to the Active Spot, you may put (\d+) damage counters on 1 of your opponent's Pokémon\.?$/);
  if (m) return { tipo: 'aoMoverAtivo', acoes: [{ tipo: 'contadoresUmOponente', n: +m[1] }] };
  if (/^Once during your turn, you may draw a card\. If this Pokémon is in the Active Spot, draw 1 more card\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'comprarSeAtivoExtra', n: 1, extraAtivo: 1 }] };
  }
  m = texto.match(/^Attacks used by your Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `danoExtraSeusTodos${m[1]}` };
  m = texto.match(/^If you have (.+?) in play, this Pokémon can evolve during your first turn or the turn you play it\.?$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `evoluirCedoSeNomeEmJogo:${m[1]}` };
  if (/^Prevent all damage from and effects of attacks done to this Pokémon by your opponent's Pokémon that have any Special Energy attached\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'previneDanoEfeitosDeComEnergiaEspecial' };
  }
  m = texto.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may put a Basic Pokémon with (\d+) HP or less from your discard pile onto your Bench\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo', acoes: [{ tipo: 'recuperarBasicoHpDescarteBanco', hpMax: +m[1] }] };
  if (/^If you go first, this Pokémon can use attacks during your first turn\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'primeiroTurnoAtaca' };
  }
  m = texto.match(/^This Pokémon gets \+(\d+) HP for each \{([A-Z])\} Energy attached to it\.?$/);
  if (m) return { tipo: 'passiva', acoes: [], passiva: `hpExtraPorEnergiaTipo:${TIPO[m[2]]}:${m[1]}` };
  m = texto.match(/^As often as you like during your turn, you may attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true, acoes: [{ tipo: 'anexarEnergiaMaoTipoSeus', max: 1, tipoEnergia: TIPO[m[1]], obrigatorio: true }] };
  if (/^Once during your turn, you may switch your Active Pokémon with 1 of your Benched Pokémon\. If you do, switch out your opponent's Active Pokémon to the Bench\..*$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'trocarAtivoProprioEOponente' }] };
  }
  m = texto.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may have your opponent shuffle their hand into their deck and draw (\d+) cards\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo', acoes: [{ tipo: 'oponenteEmbaralharMaoComprar', n: +m[1] }] };
  if (/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards or Pokémon Tool cards from their hand\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'ativoBloqueiaItemFerramentaOponente' };
  }
  if (/^Once during your turn, if this Pokémon is in the Active Spot, you may devolve 1 of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand\.?$/.test(texto)) {
    return { tipo: 'ativada', condicao: 'ativo', acoes: [{ tipo: 'desevoluirOponente' }] };
  }
  m = texto.match(/^Once during your turn, you may use this Ability\. Your opponent reveals their hand, and you put a Basic Pokémon with (\d+) HP or less that you find there onto your opponent's Bench\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{ tipo: 'revelarMaoOponenteBaixarBasicos', max: 1, hpMax: +m[1] }] };
  if (/^If your opponent's Basic Pokémon is Knocked Out by damage from an attack used by this Pokémon, take 1 more Prize card\.?$/.test(texto)) {
    return { tipo: 'passiva', acoes: [], passiva: 'premioExtraSeKoBasicoAtaque' };
  }
  // ---- v0.9.1: habilidades com marcador Tera/Ancient/Future ----
  m = texto.match(/^Attacks used by your (Tera|Ancient|Future) Pokémon, except any (.+?), do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraMarcadorSeus:${m[1]}:${m[3]}` };
  m = texto.match(/^As long as this Pokémon is in the Active Spot, Pokémon with a Rule Box in play \(both yours and your opponent's\) have no Abilities, except for (Tera|Ancient|Future) Pokémon\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `ativoSemHabilidadesCaixaRegrasExcetoMarcador:${m[1]}` };
  m = texto.match(/^Once during your turn, when you play this Pokémon from your hand to evolve 1 of your Pokémon, if you have any (Tera|Ancient|Future) Pokémon in play, you may search your deck for up to (\d+) Trainer cards, reveal them, and put them into your hand\..*$/);
  if (m) return { tipo: 'aoEvoluir', condicaoUso: `marcadorEmJogo:${m[1]}`,
    acoes: [{ tipo: 'buscarNoDeck', max: +m[2],
      filtro: { categoria: 'Trainer' }, destino: 'mao' }] };
  m = texto.match(/^Prevent all damage from and effects of attacks from your opponent's (Tera|Ancient|Future) Pokémon done to this Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `previneDanoEfeitosDeMarcador:${m[1]}` };
  m = texto.match(/^If you have any (Tera|Ancient|Future) Pokémon in play, this Pokémon can use the (.+?) attack for \{([A-Z])\}\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `custoAlternativoSeMarcador:${m[1]}:${TIPO[m[3]]}:${m[2]}` };
  m = texto.match(/^This Pokémon takes (\d+) less damage from attacks.*$/);
  if (m) return { tipo: 'passiva', passiva: `reduzDano${m[1]}`, acoes: [] };
  if (/^Prevent all effects of attacks from your opponent's Pokémon done to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitos', acoes: [] };
  }
  if (/^This Pokémon has no Retreat Cost\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'semRecuoSi', acoes: [] };
  }
  if (/^If this Pokémon has full HP and would be Knocked Out by damage from an attack, it is not Knocked Out, and its remaining HP becomes 10\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'sobreviveHpCheio', acoes: [] };
  }
  if (/^If any damage is done to this Pokémon by attacks, flip a coin\. If heads, prevent that damage\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoMoeda', acoes: [] };
  }
  if (/^If this Pokémon has no Energy attached, it has no Retreat Cost\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'semRecuoSemEnergia', acoes: [] };
  }
  if (/^Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon\.? \(Damage is not an effect\.\)$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitos', acoes: [] };
  }
  if (/^As long as this Pokémon is on your Bench, prevent all damage from and effects of attacks from your opponent's Pokémon done to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoEfeitosBanco', acoes: [] };
  }
  if (/^As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks from your opponent's Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoBanco', acoes: [] };
  }
  m = texto.match(/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), (?:place|put) (\d+) damage counters on the Attacking Pokémon\.?$/);
  if (m) return { tipo: 'passiva', passiva: `contraAtaque${m[1]}`, acoes: [] };
  m = texto.match(/^If you have the same number of cards in your hand as your opponent, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', passiva: `danoExtraMaoIgual${m[1]}`, acoes: [] };
  m = texto.match(/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), place (\d+) damage counters on the Attacking Pokémon for each \{([A-Z])\} Energy attached to this Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contraAtaquePorEnergia:${TIPO[m[2]]}:${m[1]}` };
  m = texto.match(/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), the Attacking Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/);
  if (m) return { tipo: 'passiva', passiva: `contraCondicao:${COND[m[1]]}`, acoes: [] };
  if (/^Attacks used by your opponent's Active Pokémon that has a Pokémon Tool attached do 20 less damage.*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ataquesOponenteComFerramentaMenos20', acoes: [] };
  }
  if (/^Damage counters on each Pokémon \(both yours and your opponent's\) can't be moved to other Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'contadoresNaoMoviveis', acoes: [] };
  }
  if (/^When your opponent's Active Pokémon retreats, your opponent flips a coin\. If tails, Energy for its Retreat Cost is not discarded, and they don't switch Pokémon\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'recuoMoedaOponente', acoes: [] };
  }
  if (/^Prevent all effects of your opponent's Pokémon's Abilities done to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitosHabilidades', acoes: [] };
  }
  // Hide 'n' Sneak: ataques E Habilidades (≠ só-ataque, C2).
  if (/^Prevent all effects of your opponent's Pokémon's attacks and Abilities done to this Pokémon\. \(Damage is not an effect\.\)$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitosAtaqueHabilidade', acoes: [] };
  }
  m = texto.match(/^If your opponent has exactly (\d+) cards in their hand, ignore all \{C\} Energy in the costs of attacks used by this Pokémon\.?$/);
  if (m) return { tipo: 'passiva', passiva: `ignorarIncolorMaoOponente${m[1]}`, acoes: [] };
  m = texto.match(/^All of your Pokémon that have any \{([A-Z])\} Energy attached take (\d+) less damage from attacks from your opponent's Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `paredeEnergiaTipo:${TIPO[m[1]]}:${m[2]}` };
  if (/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), discard an Energy from the Attacking Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'contraDescartarEnergiaAtacante', acoes: [] };
  }
  m = texto.match(/^As often as you like during your turn, you may use this Ability\. Move a \{([A-Z])\} Energy from 1 of your Benched Pokémon to your Active Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true, acoes: [{
    tipo: 'moverEnergiaBancoAtivoTipo', tipoEnergia: TIPO[m[1]] }] };
  if (/^If your opponent's Active Pokémon is a Pokémon ex, this Pokémon can evolve during your first turn or the turn you play it\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'evoluirCedoSeAtivoOponenteEx', acoes: [] };
  }
  m = texto.match(/^Once during your turn, you may use this Ability\. Attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your \{[A-Z]\} Pokémon\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoTipo', tipoEnergia: TIPO[m[1]], tipoPokemon: TIPO[m[1]] }] };
  m = texto.match(/^If this Pokémon has any Special Energy attached, it gets \+(\d+) HP\.?$/);
  if (m) return { tipo: 'passiva', passiva: `hpExtraSeEnergiaEspecial${m[1]}`, acoes: [] };
  if (/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, put it into your hand instead of the discard pile\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'voltaParaMaoAoNocaute', acoes: [] };
  }
  m = texto.match(/^As long as this Pokémon is in the Active Spot, attacks used by your opponent's Active Pokémon do (\d+) less damage.*$/);
  if (m) return { tipo: 'passiva', passiva: `ativoAtaquesOponenteMenos${m[1]}`, acoes: [] };
  if (/^Whenever your opponent plays a Supporter card from their hand, prevent all effects of that card done to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitosApoiador', acoes: [] };
  }
  if (/^Each of your Pokémon that has "Rotom" in its name may have up to 2 Pokémon Tool cards attached\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'rotomDuasFerramentas', acoes: [] };
  }
  m = texto.match(/^Once during your turn, if you have any \{([A-Z])\} Mega Evolution Pokémon ex in play, you may use this Ability\. (.+)$/);
  if (m) {
    const acoes = classificar(m[2].trim());
    if (acoes) return { tipo: 'ativada', condicaoMegaTipo: TIPO[m[1]], acoes };
    return null;
  }
  m = texto.match(/^As often as you like during your turn, if you have any \{([A-Z])\} Mega Evolution Pokémon ex in play, you may use this Ability\. Attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Benched \{[A-Z]\} Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true, condicaoMegaTipo: TIPO[m[1]],
    acoes: [{ tipo: 'anexarEnergiaMaoBancoTipo', tipoEnergia: TIPO[m[2]],
      tipoPokemon: TIPO[m[2]] }] };
  if (/^As long as this Pokémon is in the Active Spot, whenever your opponent's Active Pokémon moves to the Bench during their turn, their new Active Pokémon is now Confused\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'confundeNovoAtivoOponente', acoes: [] };
  }
  m = texto.match(/^Once during your turn, when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may use this Ability\. You may also use this Ability if this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon\. (.+)$/);
  if (m) {
    const acoes = classificar(m[1].trim());
    if (acoes) return { tipo: 'aoEvoluirOuNocaute', acoes };
    return null;
  }
  m = texto.match(/^Once during your turn, you may use this Ability\. Search your deck for a Basic \{([A-Z])\} Energy card and attach it to 1 of your Benched \{[A-Z]\} Pokémon\..*If you attached Energy to a Pokémon in this way, place (\d+) damage counters on that Pokémon\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{ tipo: 'buscarNoDeck', max: 1,
    filtro: { energiaBasicaTipos: [TIPO[m[1]]] }, destino: 'anexarBancoTipo',
    tipoPokemon: TIPO[m[1]], contadoresNoAlvo: +m[2] }] };
  if (/^Once during your turn, if this Pokémon is on your Bench, and if you have any Mega Evolution Pokémon ex in play, you may use this Ability\. Switch this Pokémon with your Active Pokémon\.?$/.test(texto)) {
    return { tipo: 'ativada', condicao: 'bancoEMegaEx',
      acoes: [{ tipo: 'trocarSiAtivo' }] };
  }
  m = texto.match(/^If you have any \{([A-Z])\} Mega Evolution Pokémon ex in play, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraSeMegaExTipo:${TIPO[m[1]]}:${m[2]}` };
  m = texto.match(/^If 1 of your \{([A-Z])\} Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon ex, that player takes 1 fewer Prize card\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `premioMenosTipoPorEx:${TIPO[m[1]]}` };
  m = texto.match(/^Once during your turn, if this Pokémon has any \{([A-Z])\} Energy attached, you may use this Ability\. (.+)$/);
  if (m) {
    const acoes = classificar(m[2].trim());
    if (acoes) return { tipo: 'ativada', condicaoSiEnergiaTipo: TIPO[m[1]], acoes };
    return null;
  }
  m = texto.match(/^Once during your turn, when this Pokémon moves from the Active Spot to your Bench, you may use this Ability\. Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to this Pokémon\.?$/);
  if (m) return { tipo: 'aoMoverBanco', acoes: [{
    tipo: 'anexarEnergiaMaoSiAte', max: +m[1], tipoEnergia: TIPO[m[2]] }] };
  if (/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon ex, your opponent can't take any Prize cards for it\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'semPremioSeNocauteadoPorEx', acoes: [] };
  }
  m = texto.match(/^Attacks used by your \{([A-Z])\} Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraTipoSeus:${TIPO[m[1]]}:${m[2]}` };
  m = texto.match(/^If your Active \{([A-Z])\} Pokémon is damaged by an attack from your opponent's Pokémon \(even if your Active \{[A-Z]\} Pokémon is Knocked Out\), place (\d+) damage counters? on the Attacking Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contraSeAtivoTipo:${TIPO[m[1]]}:${m[2]}` };
  if (/^Once during your turn, you may use this Ability\. Switch a card from your hand with the top card of your deck\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'trocarCartaMaoTopoDeck' }] };
  }
  m = texto.match(/^Each Basic \{([A-Z])\} Energy attached to all of your Pokémon provides \{[A-Z]\}\{[A-Z]\} Energy\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `energiaBasicaTipoValeDobro:${TIPO[m[1]]}` };
  if (/^If this Pokémon is in your hand when you are setting up to play, you may put it face down in the Active Spot\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'setupAtivo', acoes: [] };
  }
  m = texto.match(/^Once during your turn, when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may use this Ability\. Look at the top (\d+) cards of your deck and attach any number of Basic Energy cards you find there to your Pokémon in any way you like\. Shuffle the other cards back into your deck\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'olharTopoAnexarEnergias', n: +m[1] }] };
  m = texto.match(/^Once during your turn, if you have (.+?) in play, you may discard a Basic \{([A-Z])\} Energy card from your hand in order to use this Ability\. (.+)$/);
  if (m) {
    const acoes = classificar(m[3].trim());
    if (acoes) return { tipo: 'ativada', condicaoNomeEmJogo: m[1],
      custoDescartarEnergiaBasicaTipo: TIPO[m[2]], acoes };
    return null;
  }
  m = texto.match(/^If this Pokémon has any damage counters on it, this attack can be used for \{([A-Z])\}\.?$/);
  if (m) return { tipo: 'passiva', passiva: `custoSeDano:${TIPO[m[1]]}`, acoes: [] };
  m = texto.match(/^Once during your turn, when your (.+?) moves from your Bench to the Active Spot, you may use this Ability\. Move any amount of Energy from your Benched Pokémon to your Active Pokémon\.?$/);
  if (m) return { tipo: 'aoMoverAtivo', nomeCondicao: m[1],
    acoes: [{ tipo: 'moverEnergiaBancoAtivoQualquer' }] };
  m = texto.match(/^This Pokémon can't attack unless you have (\d+) or more (.+?) Pokémon in play\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `naoAtacaSemNomeEmJogo:${m[2]}:${m[1]}` };
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may choose (\d+) of your opponent's Pokémon and put (\d+) damage counters on each of them\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'contadoresMultiOponente', alvos: +m[1], contadores: +m[2] }] };
  m = texto.match(/^Once during your turn, when this Pokémon moves from your Bench to the Active Spot, you may search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to this Pokémon\..*$/);
  if (m) return { tipo: 'aoMoverAtivo', acoes: [{ tipo: 'buscarNoDeck',
    max: +m[1], filtro: { energiaBasicaTipos: [TIPO[m[2]]] }, destino: 'anexarSi' }] };
  // Tipo/evolução antes do nome genérico: "Evolution {R}" e
  // "{G} Pokémon and {R}" não são nome de Pokémon — como
  // danoExtraNomeSeus nunca casavam (Victini/Lilligant, v0.12.4).
  m = texto.match(/^Attacks used by your Evolution \{([A-Z])\} Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraEvolucaoTipoSeus:${TIPO[m[1]]}:${m[2]}` };
  m = texto.match(/^Attacks used by your \{([A-Z])\} Pokémon and \{([A-Z])\} Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraTiposSeus:${TIPO[m[1]]},${TIPO[m[2]]}:${m[3]}` };
  m = texto.match(/^Attacks used by your (.+?) Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraNomeSeus:${m[1]}:${m[2]}` };
  if (/^Prevent all damage done to your Benched Pokémon that don't have a Rule Box by attacks from your opponent's Pokémon\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoBancoSemCaixaRegras', acoes: [] };
  }
  if (/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoDeEx', acoes: [] };
  }
  if (/^Once during your turn, you may attach a Basic Energy card from your discard pile to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'anexarEnergiaBasicaDescarteSi' }] };
  }
  m = texto.match(/^Once during your turn, if this Pokémon is on your Bench, you may discard the bottom card of your deck\. If you do, discard all cards from this Pokémon and put this Pokémon on top of your deck\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'banco',
    acoes: [{ tipo: 'descartarFundoDeckSiTopo' }] };
  if (/^Whenever your opponent plays an Item or Supporter card from their hand, prevent all effects of that card done to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneEfeitosItemApoiador', acoes: [] };
  }
  m = texto.match(/^As often as you like during your turn, you may move 1 damage counter from 1 of your (.+?) Pokémon to another of your Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true,
    acoes: [{ tipo: 'moverContadorNomeOutro', nome: m[1] }] };
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may put up to (\d+) (.+?) cards from your discard pile into your hand\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'recuperarNomeDescarte', max: +m[1], nome: m[2] }] };
  m = texto.match(/^Prevent all effects of attacks used by your opponent's Pokémon done to your Basic (.+?) Pokémon\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `previneEfeitosBasicoNome:${m[1]}` };
  m = texto.match(/^When 1 of your \{([A-Z])\} Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, you may put all Basic \{[A-Z]\} Energy attached to that Pokémon into your hand instead of the discard pile\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `energiaTipoVoltaMaoAoNocaute:${TIPO[m[1]]}` };
  m = texto.match(/^Whenever your opponent plays a Pokémon from their hand to evolve 1 of their Pokémon, put (\d+) damage counters on that Pokémon\..*$/);
  if (m) return { tipo: 'passiva', passiva: `aoEvoluirOponenteContadores${m[1]}`, acoes: [] };
  m = texto.match(/^As long as this Pokémon is on your Bench, all of your (.+?) Pokémon take (\d+) less damage from attacks from your opponent's Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `reducaoNomeBanco:${m[1]}:${m[2]}` };
  m = texto.match(/^If this Pokémon has (\d+) or more damage counters on it, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraSeContadoresSiMinimo:${m[1]}:${m[2]}` };
  m = texto.match(/^During Pokémon Checkup, if this Pokémon is in the Active Spot, put (\d+) damage counters on each of your opponent's Basic Pokémon\.?$/);
  if (m) return { tipo: 'passiva',
    passiva: `checkupContadoresBasicosOponente${m[1]}`, acoes: [] };
  m = texto.match(/^As long as this Pokémon is in the Active Spot, your opponent can't play any Pokémon that has an Ability from their hand, except for (.+?) Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `ativoBloqueiaHabilidadeMaoExcetoNome:${m[1]}` };
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may put (\d+) damage counters on 1 of your opponent's Pokémon\.?$/);
  if (m) return { tipo: 'aoEvoluir',
    acoes: [{ tipo: 'contadoresUmOponente', n: +m[1] }] };
  m = texto.match(/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), search your deck for up to (\d+) Pokémon that have "(.+?)" in their name and put them onto your Bench\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contraBuscarNomeBanco:${m[2]}:${m[1]}` };
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to your (.+?) Pokémon in any way you like\..*$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'buscarEnergiaAnexarNome', max: +m[1],
    tipoEnergia: TIPO[m[2]], nomeContem: m[3] }] };
  m = texto.match(/^Once during your turn, you may search your deck for a Basic \{([A-Z])\} Energy card, a Basic \{([A-Z])\} Energy card, or 1 of each and attach them to your \{[A-Z]\} Pokémon and \{[A-Z]\} Pokémon in any way you like\..*$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'buscarEnergiaDoisTiposAnexar', tipos: [TIPO[m[1]], TIPO[m[2]]] }] };
  m = texto.match(/^You must discard (\d+) cards from your hand in order to use this Ability\. Once during your turn, you may (.+)$/i);
  if (m) {
    let resto = m[2].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = marcarComprarAteOpcional(classificar(resto));
    if (acoes) return { tipo: 'ativada', custoDescartarMao: +m[1], acoes };
    return null;
  }
  m = texto.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may make your opponent's Active Pokémon (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo',
    acoes: [{ tipo: 'condicaoOponente', condicao: COND[m[1]] }] };
  m = texto.match(/^The Weakness of each of your opponent's \{([A-Z])\} Pokémon in play is now \{([A-Z])\}\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `fraquezaOponenteTipo:${TIPO[m[1]]}:${TIPO[m[2]]}` };
  m = texto.match(/^If this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon, put (\d+) damage counters on the Attacking Pokémon\.?$/);
  if (m) return { tipo: 'passiva', passiva: `contraAoNocauteAtivo${m[1]}`, acoes: [] };
  m = texto.match(/^You must discard a Basic \{([A-Z])\} Energy from this Pokémon in order to use this Ability\. Once during your turn, you may (.+)$/i);
  if (m) {
    let resto = m[2].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = marcarComprarAteOpcional(classificar(resto));
    if (acoes) return { tipo: 'ativada',
      custoDescartarEnergiaBasicaTipoSi: TIPO[m[1]], acoes };
    return null;
  }
  if (/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may have your opponent reveal their hand and you put any number of Basic Pokémon you find there onto their Bench\.?$/.test(texto)) {
    return { tipo: 'aoEvoluir', acoes: [{ tipo: 'revelarMaoOponenteBaixarBasicos' }] };
  }
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may attach up to (\d+) (.+?) Energy cards from your discard pile to this Pokémon\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'anexarEnergiaNomeDescarteSi', max: +m[1], nome: `${m[2]} Energy` }] };
  if (/^Once during your turn, if this Pokémon is on your Bench, you may switch it with your Active Pokémon\.?$/.test(texto)) {
    return { tipo: 'ativada', condicao: 'banco', acoes: [{ tipo: 'trocarSiAtivo' }] };
  }
  m = texto.match(/^During Pokémon Checkup, put (\d+) more damage counters on your opponent's Burned Pokémon\.?$/);
  if (m) return { tipo: 'passiva', passiva: `checkupQueimadoExtra${m[1]}`, acoes: [] };
  if (/^Once during your turn, you may attach a Basic Energy card from your discard pile to 1 of your Pokémon\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'anexarEnergiaBasicaDescarteUmSeu' }] };
  }
  m = texto.match(/^All of your Pokémon in play get \+(\d+) HP\..*$/);
  if (m) return { tipo: 'passiva', passiva: `hpExtraTodosSeus${m[1]}`, acoes: [] };
  m = texto.match(/^If this Pokémon has any Energy attached, it takes (\d+) less damage from attacks.*$/);
  if (m) return { tipo: 'passiva', passiva: `reduzDanoSeEnergia${m[1]}`, acoes: [] };
  m = texto.match(/^As long as this Pokémon is on your Bench, your Active Pokémon's Retreat Cost is (\{[A-Z]\})+ less\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `recuoAtivoMenosBanco${(texto.match(/\{[A-Z]\}/g) || []).length}` };
  if (/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards from their hand\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ativoBloqueiaItemOponente', acoes: [] };
  }
  m = texto.match(/^As long as this Pokémon is in the Active Spot, whenever you attach an Energy card from your hand to 1 of your Pokémon, heal (\d+) damage from that Pokémon\.?$/);
  if (m) return { tipo: 'passiva', passiva: `curarAoAnexarEnergiaMao${m[1]}`, acoes: [] };
  if (/^If you have the same number of cards in your hand as your opponent, ignore all Energy in the cost of .+ used by this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'custoZeroSeMaoIgual', acoes: [] };
  }
  if (/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may switch in 1 of your opponent's Benched Pokémon to the Active Spot\.?$/.test(texto)) {
    return { tipo: 'aoEvoluir', acoes: [{ tipo: 'trocarBancoOponente' }] };
  }
  m = texto.match(/^As often as you like during your turn \(before your attack\), you may turn all Energy attached to .+? into (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy for the rest of the turn\..*$/);
  // Energy Burn: "This power can't be used if Charizard is Asleep,
  // Confused, or Paralyzed" (auditoria Habilidades H2).
  if (m) return { tipo: 'ativada', semLimite: true,
    bloqueiaSeCondicao: ['adormecido', 'confuso', 'paralisado'],
    acoes: [{ tipo: 'transformarEnergiasSiTipo', tipoEnergia: m[1] }] };
  m = texto.match(/^When you attach a (.+?) from your hand to this Pokémon, you may switch 1 of your opponent's Benched Pokémon with his or her Active Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `aoAnexarNomeEnergiaTrocarBanco:${m[1]}` };
  m = texto.match(/^Once during your turn \(before your attack\)\s*, if this Pokémon is your Active Pokémon, you may discard a (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy card from your hand\. If you do, put (\d+) damage counters on 1 of your opp+onent's Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo',
    custoDescartarEnergiaBasicaTipo: m[1],
    acoes: [{ tipo: 'contadoresUmOponente', n: +m[2] }] };
  m = texto.match(/^During your turn, you may search your deck for up to (\d+) cards and put them into your hand\..*VSTAR Power.*$/);
  if (m) return { tipo: 'ativada', umaVezJogoNome: 'VSTAR Power',
    acoes: [{ tipo: 'buscarNoDeck', max: +m[1], filtro: {}, destino: 'mao' }] };
  m = texto.match(/^Once during your turn, you may look at the top (\d+) cards of your deck and attach any number of (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy cards you find there to this Pokémon\. Put the other cards into your hand\. If you use this Ability, your turn ends\.?$/);
  if (m) return { tipo: 'ativada', terminaTurno: true,
    acoes: [{ tipo: 'olharTopoAnexarEnergiaTipoSiRestoMao', n: +m[1], tipoEnergia: m[2] }] };
  if (/^This Pokémon can use the attacks of any of your Benched Pokémon\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'usaAtaquesBanco', acoes: [] };
  }
  m = texto.match(/^If this Pokémon has (\d+) or more (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy attached, it gets \+(\d+) HP\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `hpExtraSeEnergiaTipoMinimo:${m[2]}:${m[1]}:${m[3]}` };
  m = texto.match(/^Once during your turn, if you have (.+?) and (.+?) in play, you may use this Ability\. Attach a Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy card from your hand to this Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicaoNomesEmJogo: [m[1], m[2]],
    acoes: [{ tipo: 'anexarEnergiaBasicaNomeMaoSi', tipoEnergia: m[3] }] };
  if (/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, flip a coin\. If heads, the Attacking Pokémon is Knocked Out\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'moedaNocauteiaAtacanteAoNocaute', acoes: [] };
  }
  m = texto.match(/^If you have (.+?) in play, apply Weakness for both Active Pokémon as ×3\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `fraquezaX3SeNomeEmJogo:${m[1]}` };
  m = texto.match(/^If your (.+?) or (.+?) is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if your Pokémon is Knocked Out\), place (\d+) damage counters on the Attacking Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contraSeAtivoNome:${m[1]}|${m[2]}:${m[3]}` };
  m = texto.match(/^As long as this Pokémon is on your Bench, your Active Pokémon's Retreat Cost is (Colorless)+ less\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `recuoAtivoMenosSeBanco${(texto.match(/Colorless/g) || []).length}` };
  if (/^Your opponent's Active Pokémon can't be healed\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ativoOponenteNaoCura', acoes: [] };
  }
  m = texto.match(/^Once during your turn, if this Pokémon is on your Bench, you may use this Ability\. Search your deck for up to (\d+) Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless) Energy cards and attach them to this Pokémon\..*$/);
  if (m) return { tipo: 'ativada', condicao: 'banco',
    acoes: [{ tipo: 'anexarEnergiaBasicaTipoDeckSi', max: +m[1], tipoEnergia: m[2] }] };
  if (/^If this Pokémon remains Asleep during Pokémon Checkup, heal all damage from this Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'dormindoCheckupCuraTudo', acoes: [] };
  }
  if (/^Pokémon in play \(both yours and your opponent's\) lose any Ability that requires the Pokémon using it to Knock Out itself\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'perdeHabilidadeKOsi', acoes: [] };
  }
  if (/^If this Pokémon would be Knocked Out by damage from an attack, flip a coin\. If heads, this Pokémon is not Knocked Out, and its remaining HP becomes 10\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'corpoDuravel', acoes: [] };
  }
  if (/^Once during your turn, you may use this Ability\. Flip a coin\. If heads, put an Energy attached to your opponent's Active Pokémon into their hand\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'moedaEnergiaDefensorParaMao' }] };
  }
  m = texto.match(/^Once during your turn, if you played (.+?) from your hand this turn, you may use this Ability\. Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to this Pokémon\..*$/);
  if (m) return { tipo: 'ativada', condicaoJogouCartaTurno: m[1],
    acoes: [{ tipo: 'anexarEnergiaBasicaTipoDeckSi', max: +m[2], tipoEnergia: TIPO[m[3]] }] };
  m = texto.match(/^Whenever your opponent's Active Pokémon moves to the Bench during their turn, place (\d+) damage counters on that Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contadoresAoAtivoOponenteMoverBanco${m[1]}` };
  m = texto.match(/^Once during your turn, if any of your Pokémon were Knocked Out during your opponent's last turn, you may draw (\d+) cards\.?$/);
  if (m) return { tipo: 'ativada', condicaoKoUltimoTurno: true,
    umaVezNome: 'Flip the Script', acoes: [{ tipo: 'comprar', n: +m[1] }] };
  if (/^Once during your turn, if this Pokémon is in the Active Spot, you may use this Ability\. Each player draws a card\.?$/.test(texto)) {
    return { tipo: 'ativada', condicao: 'ativo',
      acoes: [{ tipo: 'cadaJogadorComprar', n: 1 }] };
  }
  m = texto.match(/^Once during your turn, you may attach a Basic \{([A-Z])\} Energy card from your discard pile to 1 of your Benched Pokémon\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaDescarteTipoBanco', tipoEnergia: TIPO[m[1]] }] };
  if (/^As often as you like during your turn, you may use this Ability\. Move an Energy from 1 of your other Pokémon to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'ativada', semLimite: true,
      acoes: [{ tipo: 'moverEnergiaOutroSi' }] };
  }
  if (/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, search your deck for a card and put it into your hand\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'buscarAoNocauteDanoAtaque', acoes: [] };
  }
  m = texto.match(/^Attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon for each Prize card your opponent has taken.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraPorPremioTomado${m[1]}` };
  if (/^Once during your turn, if this Pokémon has any Energy attached, you may use this Ability\. Search your deck for an Evolution Pokémon, reveal it, and put it into your hand\..*$/.test(texto)) {
    return { tipo: 'ativada', condicaoSiEnergiaQualquer: true,
      acoes: [{ tipo: 'buscarNoDeck', max: 1,
        filtro: { evolucao: true }, destino: 'mao' }] };
  }
  m = texto.match(/^Once during your turn, if this Pokémon is on your Bench, you may use this Ability\. Attach an Energy card from your hand to your Active (.+?) Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'banco',
    acoes: [{ tipo: 'anexarEnergiaMaoAtivoNome', nome: m[1] }] };
  if (/^When you play this Pokémon from your hand onto your Bench during your turn, you may switch it with your Active Pokémon\. If you do, you may move any amount of Energy from your other Pokémon to this Pokémon\.?$/.test(texto)) {
    return { tipo: 'aoJogarBanco', acoes: [{ tipo: 'trocarSiAtivoMoverEnergiasOutros' }] };
  }
  if (/^Damage from attacks used by this Pokémon isn't affected by any effects on your opponent's Active Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'danoIgnoraEfeitosAtivoOponente', acoes: [] };
  }
  if (/^Attacks used by this Pokémon cost \{C\} less for each of your opponent's Benched Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'custoMenosPorBancoOponente', acoes: [] };
  }
  if (/^Each of your evolved Pokémon can use any attack from its previous Evolutions\..*$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'usaAtaquesEvolucoesAnteriores', acoes: [] };
  }
  m = texto.match(/^Whenever your opponent attaches an Energy card from their hand to 1 of their Pokémon, put (\d+) damage counters? on that Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contadoresAoOponenteAnexarEnergiaMao${m[1]}` };
  if (/^Prevent all damage done to this Pokémon by attacks from your opponent's Basic Pokémon ex\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoBasicoEx', acoes: [] };
  }
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may heal all damage from your Active \{([A-Z])\} Pokémon\. If you healed any damage in this way, discard all Energy from that Pokémon\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'curarTudoAtivoTipoDescartarEnergias', tipoEnergia: TIPO[m[1]] }] };
  m = texto.match(/^This Pokémon gets \+(\d+) HP for each Prize card your opponent has taken\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `hpExtraPorPremioTomado${m[1]}` };
  if (/^Prevent all damage from and effects of attacks from your opponent's Pokémon done to your Benched Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoEfeitosBancoSeus', acoes: [] };
  }
  if (/^Whenever your opponent's Active Pokémon moves to the Bench during their turn, their new Active Pokémon is now Burned\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'novoAtivoOponenteQueimadoAoMoverBanco', acoes: [] };
  }
  m = texto.match(/^Once during your turn, you may put (\d+) damage counters on this Pokémon\. If you do, during this turn, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'contadoresSiDanoExtraTurno', contadores: +m[1], n: +m[2] }] };
  m = texto.match(/^As long as this Pokémon is in the Active Spot, your opponent's Active Pokémon has no Abilities, except for (.+?)\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `ativoOponenteSemHabilidadesExceto:${m[1]}` };
  m = texto.match(/^When you play this Pokémon from your hand onto your Bench during your turn, you may search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and discard them\..*$/);
  if (m) return { tipo: 'aoJogarBanco', acoes: [{
    tipo: 'buscarEnergiaBasicaTipoDescartar', max: +m[1], tipoEnergia: TIPO[m[2]] }] };
  m = texto.match(/^Once during your turn, you may look at the top (\d+) cards of your deck and attach any number of Basic \{([A-Z])\} Energy cards you find there to your Pokémon in any way you like\. Shuffle the other cards and put them on the bottom of your deck\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'olharTopoAnexarEnergiaBasicaTipoFundo', n: +m[1], tipoEnergia: TIPO[m[2]] }] };
  m = texto.match(/^As long as this Pokémon has a (.+?) attached, it is \{([A-Z])\} and \{([A-Z])\} type\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `tiposDuplosSeFerramenta:${m[1]}:${TIPO[m[2]]}:${TIPO[m[3]]}` };
  m = texto.match(/^Once during your turn, you may draw (\d+) cards\. If you drew any cards in this way, shuffle this Pokémon and all attached cards into your deck\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'comprarEmbaralharSi', n: +m[1] }] };
  m = texto.match(/^Once during your turn, if this Pokémon's remaining HP is (\d+) or less, you may search your deck for an? (.+?) or (.+?) and put it onto this .+? to evolve it\..*$/);
  if (m) return { tipo: 'ativada', condicaoHpRestanteMax: +m[1],
    acoes: [{ tipo: 'buscarEvolucaoNomeSi', nomes: [m[2], m[3]] }] };
  m = texto.match(/^If (.+?) is in play, this Pokémon may use an attack it has twice\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `ataqueDuasVezesSeEstadio:${m[1]}` };
  m = texto.match(/^(.+?) used by this Pokémon costs \{C\} less for each Prize card your opponent has taken\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `custoMenosAtaquePorPremioTomado:${m[1]}` };
  if (/^Prevent all damage from attacks done to this Pokémon by your opponent's Pokémon that have an Ability\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'previneDanoDeComHabilidade', acoes: [] };
  }
  m = texto.match(/^Once during your turn, you may attach a Basic \{([A-Z])\} Energy card, a Basic \{([A-Z])\} Energy card, or 1 of each from your hand to your Pokémon in any way you like\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoTiposOpcionais', tipos: [TIPO[m[1]], TIPO[m[2]]] }] };
  m = texto.match(/^During Pokémon Checkup, put (\d+) damage counter on each Pokémon that has an Ability \(both yours and your opponent's\), except any (.+?)\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `checkupContadoresHabilidadeExceto:${m[2]}:${m[1]}` };
  m = texto.match(/^Put this Pokémon into play only with the effect of .+? Ability\.?$/);
  if (m) return { tipo: 'passiva', passiva: 'soEntraPorHabilidade', acoes: [] };
  m = texto.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may look at the top (\d+) cards of your deck, reveal a Supporter card you find there, and put it into your hand\. Shuffle the other cards back into your deck\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo', acoes: [{
    tipo: 'olharTopo', n: +m[1], max: 1,
    filtro: { categoria: 'Trainer', trainerTypes: ['Supporter'] } }] };
  if (/^Your opponent's Active Evolution Pokémon's Retreat Cost is \{C\} more\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'recuoEvolucaoOponenteMais1', acoes: [] };
  }
  m = texto.match(/^Once during your turn, if your Active Pokémon has the (.+?) Ability, you may search your deck for a card and put it into your hand\..*$/);
  if (m) return { tipo: 'ativada', condicaoAtivoHabilidadeNome: m[1],
    acoes: [{ tipo: 'buscarNoDeck', max: 1, filtro: {}, destino: 'mao' }] };
  if (/^Once during your turn, you may have each player draw a card\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{ tipo: 'cadaJogadorComprar', n: 1 }] };
  }
  if (/^Your opponent's Pokémon in play and all attached cards can't be put into your opponent's hand\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'oponenteNaoVoltaMao', acoes: [] };
  }
  m = texto.match(/^Once during your turn, when this Pokémon moves from the Active Spot to the Bench, you may search your deck for a (.+?) and switch it with this Pokémon\..*$/);
  if (m) return { tipo: 'aoMoverBanco', acoes: [{
    tipo: 'trocarSiPorNomeDeck', nome: m[1] }] };
  if (/^Once during your turn, if this Pokémon is in the Active Spot, you may shuffle it and all attached cards into your deck\.?$/.test(texto)) {
    return { tipo: 'ativada', condicao: 'ativo',
      acoes: [{ tipo: 'embaralharSiNoDeck' }] };
  }
  if (/^Once during your turn, you may flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot, and the new Active Pokémon is now Confused\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{
      tipo: 'moedaTrocarBancoOponenteCondicao', condicao: 'confuso' }] };
  }
  m = texto.match(/^Once during your turn, if this Pokémon has any \{([A-Z])\} Energy attached, you may move up to (\d+) damage counters from 1 of your Pokémon to 1 of your opponent's Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicaoSiEnergiaTipo: TIPO[m[1]],
    acoes: [{ tipo: 'moverContadoresSeuParaOponente', max: +m[2] }] };
  m = texto.match(/^If this Pokémon has any \{([A-Z])\} Energy attached and is damaged by an attack, flip a coin\. If heads, prevent that damage\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `previneDanoMoedaSeEnergiaTipo:${TIPO[m[1]]}` };
  if (/^If this Pokémon is affected by a Special Condition, ignore all Energy in this attack's cost\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'custoZeroSeCondicaoEspecial', acoes: [] };
  }
  m = texto.match(/^If this Pokémon has any \{([A-Z])\} Energy attached, it gets \+(\d+) HP, and the attacks it uses do (\d+) more damage to your opponent's Active Pokémon.*$/);
  // HP E dano na mesma passiva (4º campo = dano extra): antes só o
  // HP entrava e o +100 de dano do Okidogi sumia (v0.12.4).
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `hpExtraSeEnergiaTipo:${TIPO[m[1]]}:${m[2]}:${m[3]}` };
  m = texto.match(/^Once during your turn, you may look at the top (\d+) cards of your deck and put 1 of them into your hand\. Put the other card on the bottom of your deck\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'olharTopoPegarUmFundoOutro', n: +m[1] }] };
  if (/^When you play this Pokémon from your hand onto your Bench during your turn, you may search your deck for a Pokémon Tool card and attach it to this Pokémon\..*$/.test(texto)) {
    return { tipo: 'aoJogarBanco', acoes: [{ tipo: 'buscarFerramentaAnexarSi' }] };
  }
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may flip (\d+) coins\. For each heads, choose a random card from your opponent's hand\. Your opponent reveals those cards and shuffles them into their deck\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'moedasEmbaralharAleatoriasMaoOponente', moedas: +m[1] }] };
  if (/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may heal all damage from each of your Evolution Pokémon\. If you healed any damage in this way, discard all Energy from those Pokémon\.?$/.test(texto)) {
    return { tipo: 'aoEvoluir', acoes: [{ tipo: 'curarTudoEvolucoesDescartarEnergias' }] };
  }
  if (/^As long as this Pokémon is in the Active Spot, whenever your opponent plays a Supporter card from their hand, prevent all effects of that card done to all of your Pokémon\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ativoPrevineEfeitosApoiadorTodos', acoes: [] };
  }
  m = texto.match(/^Once during your turn, you may attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Pokémon\. If you attached Energy to a Pokémon in this way, heal (\d+) damage from that Pokémon\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoTipoCurar', tipoEnergia: TIPO[m[1]], curar: +m[2] }] };
  m = texto.match(/^Attacks used by this Pokémon cost \{C\} less for each (.+?) card in your discard pile\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `custoMenosPorCartaDescarte:${m[1]}` };
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may switch in 1 of your opponent's Benched Pokémon that has (\d+) HP or less remaining to the Active Spot\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'trocarBancoOponenteHpMax', hp: +m[1] }] };
  m = texto.match(/^All of your Pokémon that have \{([A-Z])\} Energy attached have no Retreat Cost\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `semRecuoSeEnergiaTipo:${TIPO[m[1]]}` };
  m = texto.match(/^If this Pokémon is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon for each \{([A-Z])\} Energy attached to this Pokémon\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `contraAtaquePorEnergiaQualquerPosicao:${TIPO[m[2]]}:${m[1]}` };
  m = texto.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may heal (\d+) damage from 1 of your Pokémon\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'ativo',
    acoes: [{ tipo: 'curarUmSeu', n: +m[1] }] };
  if (/^Once during your turn, you may flip a coin\. If heads, choose Burned, Confused, or Poisoned\. Your opponent's Active Pokémon is now affected by that Special Condition\.?$/.test(texto)) {
    return { tipo: 'ativada', acoes: [{
      tipo: 'moedaEscolherCondicaoEntre',
      condicoes: ['queimado', 'confuso', 'envenenado'] }] };
  }
  m = texto.match(/^Attacks used by your Pokémon do (\d+) more damage to your opponent's Active Evolution Pokémon.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `danoExtraContraEvolucao${m[1]}` };
  m = texto.match(/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon if that damage is (\d+) or more\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `previneDanoSeMinimo${m[1]}` };
  if (/^This Pokémon can't be affected by any Special Conditions\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'imuneCondicoes', acoes: [] };
  }
  if (/^Once during your turn, if this Pokémon is in your hand and your opponent has any Stage 2 Pokémon in play, you may put this Pokémon onto your Bench\.?$/.test(texto)) {
    return { tipo: 'naMao', condicao: 'oponenteEstagio2EmJogo', acoes: [] };
  }
  m = texto.match(/^Once during your first turn, you may search your deck for up to (\d+) \{([A-Z])\} Pokémon with (\d+) HP or less, reveal them, and put them into your hand\..*$/);
  if (m) return { tipo: 'ativada', condicao: 'primeiroTurnoProprio', acoes: [{
    tipo: 'buscarNoDeck', max: +m[1],
    filtro: { categoria: 'Pokemon', tipoPokemon: TIPO[m[2]], hpMax: +m[3] },
    destino: 'mao' }] };
  m = texto.match(/^As long as you have at least 1 other (.+?) in play, all of your Basic \{([A-Z])\} Pokémon take (\d+) less damage from attacks.*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `reduzDanoBasicoTipoSeOutroNome:${m[1]}:${TIPO[m[2]]}:${m[3]}` };
  if (/^As long as this Pokémon is in the Active Spot, attacks used by your opponent's Basic Pokémon cost \{C\} more\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ativoCustoBasicoOponenteMais1', acoes: [] };
  }
  if (/^When you play this Pokémon from your hand onto your Bench during your turn, you may discard the top card of your opponent's deck\.?$/.test(texto)) {
    return { tipo: 'aoJogarBanco', acoes: [{ tipo: 'descartarTopoOponente', n: 1 }] };
  }
  if (/^Your Basic Pokémon in play have no Retreat Cost\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'semRecuoBasicos', acoes: [] };
  }
  m = texto.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may attach up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile to your \{([A-Z])\} Pokémon in any way you like\.?$/);
  if (m) return { tipo: 'aoEvoluir', acoes: [{
    tipo: 'anexarEnergiaDescarteTipoSeus', max: +m[1],
    tipoEnergia: TIPO[m[2]], tipoPokemon: TIPO[m[3]] }] };
  m = texto.match(/^As long as this Pokémon is in play, it is \{([A-Z])\} and \{([A-Z])\} type\.?$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: `tiposDuplos:${TIPO[m[1]]}:${TIPO[m[2]]}` };
  if (/^If your opponent has no Pokémon ex or Pokémon V in play, this Pokémon can't attack\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'naoAtacaSemExVOponente', acoes: [] };
  }
  m = texto.match(/^You must put a card from your hand on the bottom of your deck in order to use this Ability\. Once during your turn, you may (.+)$/i);
  if (m) {
    let resto = m[1].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = marcarComprarAteOpcional(classificar(resto));
    if (acoes) return { tipo: 'ativada', custoCartaFundoDeck: true, acoes };
    return null;
  }
  if (/^When you play this Pokémon from your hand onto your Bench during your turn, you may discard a Stadium in play\.?$/.test(texto)) {
    return { tipo: 'aoJogarBanco', acoes: [{ tipo: 'descartarEstadioOpcional' }] };
  }
  m = texto.match(/^Once during your turn, you may attach up to (\d+) Basic Energy cards from your discard pile to your \{([A-Z])\} Pokémon in any way you like\. If you use this Ability, this Pokémon is Knocked Out\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaDescarteTipoSeus', max: +m[1],
    tipoPokemon: TIPO[m[2]], nocauteiaSi: true }] };
  m = texto.match(/^When your opponent's Active Pokémon is Knocked Out, flip a coin\. If heads, take 1 more Prize card\..*$/);
  if (m) return { tipo: 'passiva', acoes: [],
    passiva: 'premioExtraMoedaAoNocauteAtivoOponente' };
  m = texto.match(/^You must discard a (.+?) card from your hand in order to use this Ability\. Once during your turn, you may (.+)$/i);
  if (m) {
    let resto = m[2].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = marcarComprarAteOpcional(classificar(resto));
    const mBasica = m[1].match(/^Basic \{([A-Z])\} Energy$/);
    if (acoes && mBasica) return { tipo: 'ativada',
      custoDescartarEnergiaBasicaTipo: TIPO[mBasica[1]], acoes };
    if (acoes) return { tipo: 'ativada', custoDescartarCartaNome: m[1], acoes };
    return null;
  }
  m = texto.match(/^When you play this Pokémon from your hand onto your Bench during your turn, you may heal (\d+) damage from your Active Pokémon and have it recover from a Special Condition\.?$/);
  if (m) return { tipo: 'aoJogarBanco', acoes: [{
    tipo: 'curarAtivoRecuperarCondicao', n: +m[1] }] };
  if (/^As long as this Pokémon is on your Bench, Benched Stage 2 Pokémon \(both yours and your opponent's\) have no Abilities\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'bancoEstagio2SemHabilidades', acoes: [] };
  }
  if (/^As long as this Pokémon is in the Active Spot, it can evolve during your first turn or the turn you play it\.?$/.test(texto)) {
    return { tipo: 'passiva', passiva: 'ativoEvoluiCedo', acoes: [] };
  }
  m = texto.match(/^During your opponent's turn, if this Pokémon is discarded from your deck by an effect of an attack or Ability from your opponent's Pokémon, or by an effect of your opponent's Item or Supporter cards, discard the top (\d+) cards of your opponent's deck\.?$/);
  if (m) return { tipo: 'passiva', passiva: `descartadoDoDeck${m[1]}`, acoes: [] };
  // ---- v0.9: habilidades com custo / anexar da mão ----
  m = texto.match(/^You must discard a card from your hand in order to use this Ability\. Once during your turn, you may (.+)$/i);
  if (m) {
    let resto = m[1].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = marcarComprarAteOpcional(classificar(resto));
    if (acoes) return { tipo: 'ativada', custoDescartarMao: 1, acoes };
    return null;
  }
  m = texto.match(/^Once during your turn, (?:if this Pokémon is in the Active Spot, )?you may discard a Basic \{([A-Z])\} Energy card from your hand in order to use this Ability\. (.+)$/);
  if (m) {
    const acoes = classificar(m[2].trim());
    if (acoes) return { tipo: 'ativada',
      ...(texto.includes('Active Spot') ? { condicao: 'ativo' } : {}),
      custoDescartarEnergiaBasicaTipo: TIPO[m[1]], acoes };
    return null;
  }
  m = texto.match(/^Once during your turn, when this Pokémon moves from your Bench to the Active Spot, you may use this Ability\. Move any amount of \{([A-Z])\} Energy from your other Pokémon to this Pokémon\.?$/);
  if (m) return { tipo: 'aoMoverAtivo', acoes: [{
    tipo: 'moverEnergiaTipoParaSi', tipoEnergia: TIPO[m[1]] }] };
  m = texto.match(/^Once during your turn, you may use this Ability\. Choose a card in your hand that evolves from this Pokémon and put it onto this Pokémon to evolve it\. If you do, place (\d+) damage counters on the Pokémon you evolved in this way\. You can't use this Ability during your first turn\.?$/);
  if (m) return { tipo: 'ativada', condicao: 'naoPrimeiroTurno', acoes: [{
    tipo: 'evoluirSiDaMao', contadores: +m[1] }] };
  m = texto.match(/^As often as you like during your turn, you may attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your (.+?) Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true, acoes: [{
    tipo: 'anexarEnergiaMaoNome', tipoEnergia: TIPO[m[1]],
    nomeContem: m[2].replace(/'s$/, "'s") }] };
  m = texto.match(/^Once during your turn, you may attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to 1 of your Benched (.+?) Pokémon\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoNome', max: +m[1], tipoEnergia: TIPO[m[2]],
    nomeContem: m[3], banco: true }] };
  m = texto.match(/^Once during your turn, you may attach a Basic \{([A-Z])\} Energy card from your hand to this Pokémon\. If you attached Energy to a Pokémon in this way, draw a card\.?$/);
  if (m) return { tipo: 'ativada', acoes: [{
    tipo: 'anexarEnergiaMaoSiComprar', tipoEnergia: TIPO[m[1]], comprar: 1 }] };
  m = texto.match(/^As often as you like during your turn, you may use this Ability\. Move a Basic \{([A-Z])\} Energy from 1 of your Pokémon to another of your Pokémon\.?$/);
  if (m) return { tipo: 'ativada', semLimite: true, acoes: [{
    tipo: 'moverEnergiaBasica', tipoEnergia: TIPO[m[1]] }] };
  const gatilhos = [
    [/^Once during your turn, when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may use this Ability\. (.+)$/, 'aoEvoluir'],
    [/^Once during your turn, when you play this Pokémon from your hand onto your Bench, you may use this Ability\. (.+)$/, 'aoJogarBanco'],
    [/^Once during your turn(?: \(before your attack\))?, you may use this Ability\. (.+)$/, 'ativada'],
    [/^Once during your turn(?: \(before your attack\))?, if this Pokémon is in the Active Spot, you may use this Ability\. (.+)$/, 'ativadaAtivo'],
    [/^As often as you like during your turn, you may use this Ability\. (.+)$/, 'ativada'],
    // Último: "you may" governa o efeito (não é "use this Ability").
    [/^Once during your turn(?: \(before your attack\))?, you may (.+)$/i, 'ativada', true],
  ];
  for (const [re, tipo, mayNoEfeito] of gatilhos) {
    m = texto.match(re);
    if (!m) continue;
    let resto = m[1].trim();
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    const acoes = mayNoEfeito
      ? marcarComprarAteOpcional(classificar(resto)) : classificar(resto);
    if (!acoes) return null;
    if (tipo === 'ativadaAtivo') return { tipo: 'ativada', condicao: 'ativo', acoes };
    return { tipo, acoes };
  }
  return null;
}

// Ferramentas passivas simples conhecidas pelo texto.
function classificarFerramenta(texto) {
  if (!texto) return null;
  const t = texto.replace(/\s+/g, ' ').trim();
  let m;
  m = t.match(/^The Retreat Cost of the Pokémon this card is attached to is (\d+) less\.?$/);
  if (m) return { recuoMenos: +m[1] };
  m = t.match(/^The Retreat Cost of the Pokémon this card is attached to is (\{[A-Z]\})+ less\.?$/);
  if (m) return { recuoMenos: (t.match(/\{[A-Z]\}/g) || []).length };
  if (/^The Pokémon this card is attached to has no Retreat Cost\.?$/.test(t)) {
    return { recuoZero: true };
  }
  // Maximum Belt: +N só contra Ativo ex. Antes da genérica abaixo,
  // que engolia o "ex" no .* e virava danoExtra contra qualquer um
  // (auditoria Ferramentas/Estádios 2026-12-28, F1). Sem exigência
  // de portador sem Caixa de Regras (isso é o Brave Bangle).
  m = t.match(/^Attacks used by the Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon ex.*$/);
  if (m) return { danoExtra: +m[1], contraEx: true };
  m = t.match(/^Attacks used by the Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon(?! ex).*$/);
  if (m) return { danoExtra: +m[1] };
  m = t.match(/^The Pokémon this card is attached to gets \+(\d+) HP\.?$/);
  if (m) return { hpExtra: +m[1] };
  m = t.match(/^Attacks used by the (.+?) Pokémon this card is attached to cost \{C\} less and do (\d+) more damage.*$/);
  if (m) return { custoMenos: 1, danoExtra: +m[2], nomePokemon: m[1] };
  m = t.match(/^If the (.+?) Pokémon this card is attached to is Knocked Out by damage from an attack from your opponent's Pokémon, that player takes 1 fewer Prize card\.?$/);
  if (m) return { premioMenosNome: m[1] };
  m = t.match(/^The (.+?) Pokémon this card is attached to gets \+(\d+) HP\.?$/);
  if (m) return { hpExtra: +m[2], nomePokemon: m[1] };
  m = t.match(/^If the Pokémon this card is attached to has Weakness to your opponent's Active Pokémon's type, is in the Active Spot, and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), draw (\d+) cards\.?$/);
  if (m) return { comprarSeFraquezaAoAtacante: +m[1] };
  m = t.match(/^If the \{([A-Z])\} Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), place (\d+) damage counters on the Attacking Pokémon\.?$/);
  if (m) return { contraAtaque: +m[2], tipoPokemon: TIPO[m[1]] };
  m = t.match(/^The Pokémon this card is attached to takes (\d+) less damage from attacks from your opponent's Pokémon that have an Ability.*$/);
  if (m) return { reducaoDano: { n: +m[1], deComHabilidade: true } };
  m = t.match(/^Attacks used by the (.+?) this card is attached to do (\d+) more damage to your opponent's Active Pokémon ex.*$/);
  if (m) return { danoExtraNomeContraEx: { nome: m[1], n: +m[2] } };
  m = t.match(/^If the (.+?) Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this .+? Pokémon is Knocked Out\), the Attacking Pokémon is now (Poisoned|Burned|Asleep|Paralyzed|Confused)\.?$/);
  if (m) return { contraCondicaoSeNome: { nome: m[1], condicao: COND[m[2]] } };
  m = t.match(/^The \{([A-Z])\} Pokémon this card is attached to takes (\d+) less damage from attacks from your opponent's \{([A-Z])\}, \{([A-Z])\}, \{([A-Z])\}, or \{([A-Z])\} Pokémon.*$/);
  if (m) return { reducaoTipoContraTipos: { tipo: TIPO[m[1]], n: +m[2],
    tipos: [TIPO[m[3]], TIPO[m[4]], TIPO[m[5]], TIPO[m[6]]] } };
  m = t.match(/^If the Pokémon this card is attached to has a Retreat Cost of exactly (\d+), is in the Active Spot, and is Knocked Out by damage from an attack from your opponent's Pokémon, move up to (\d+) Basic Energy cards from that Pokémon to your Benched Pokémon in any way you like\.?$/);
  if (m) return { moverEnergiaBasicaBancoAoNocauteSeRecuo: +m[1],
    maxEnergias: +m[2] };
  if (/^If the Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), move an Energy from the Attacking Pokémon to 1 of your opponent's Benched Pokémon\.?$/.test(t)) {
    return { contraMoverEnergiaAtacanteBanco: true };
  }
  m = t.match(/^If the Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), draw (\d+) cards\.?$/);
  if (m) return { contraComprar: +m[1] };
  if (/^If the Pokémon this card is attached to has full HP and would be Knocked Out by damage from an attack from your opponent's Pokémon, it is not Knocked Out, and its remaining HP becomes 10\. Then, discard this card\.?$/.test(t)) {
    return { sobreviveHpCheio: true };
  }
  m = t.match(/^The Retreat Cost of the Pokémon this card is attached to is \{C\} less\. If that Pokémon's remaining HP is (\d+) or less, it has no Retreat Cost\.?$/);
  if (m) return { recuoMenos: 1, recuoZeroSeHpMax: +m[1] };
  m = t.match(/^If the Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon\. If you placed any damage counters in this way, discard this card\.?$/);
  if (m) return { contraAtaque: +m[1], contraDescartar: true };
  if (/^As long as the Pokémon this card is attached to is in the Active Spot, the Retreat Cost of both Active Pokémon is \{C\} more\.?$/.test(t)) {
    return { recuoAtivosMais: 1 };
  }
  if (/^If you have more Prize cards remaining than your opponent, attacks used by the Pokémon this card is attached to cost \{C\} less\.?$/.test(t)) {
    return { custoMenosSeMaisPremios: 1 };
  }
  m = t.match(/^If the Pokémon this card is attached to is Knocked Out by damage from an attack from your opponent's Pokémon, search your deck for up to (\d+) cards and put them into your hand\..*$/);
  if (m) return { buscarAoNocaute: +m[1] };
  m = t.match(/^If the Pokémon this card is attached to is damaged by an attack from your opponent's \{([A-Z])\} Pokémon, it takes (\d+) less damage \(after applying Weakness and Resistance\), and discard this card\.?$/);
  if (m) return { reducaoDano: { n: +m[2], deTipo: TIPO[m[1]], descartar: true } };

  // ---- v0.12: Ferramentas SFA/PRE/WHT ----
  m = t.match(/^Attacks used by the Poisoned Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { danoExtraSeEnvenenado: +m[1] };
  if (/^At the end of your turn \(after your attack\), if the Pokémon this card is attached to is in the Active Spot, you may attach a Basic Energy card from your discard pile to it\.?$/.test(t)) {
    return { powerglass: true };
  }
  m = t.match(/^If the Pokémon this card is attached to doesn't have a Rule Box, the attacks it uses do (\d+) more damage to your opponent's Active Pokémon ex.*$/);
  if (m) return { danoExtraContraEx: +m[1] };
  // ---- v0.9.1: Ferramentas de marcador ----
  m = t.match(/^The (Tera|Ancient|Future) Pokémon this card is attached to gets \+(\d+) HP, recovers from all Special Conditions, and can't be affected by any Special Conditions\.?$/);
  if (m) return { marcadorPokemon: m[1], hpExtra: +m[2],
    imuneCondicoes: true };
  m = t.match(/^The (Tera|Ancient|Future) Pokémon this card is attached to has no Retreat Cost, and the attacks it uses do (\d+) more damage to your opponent's Active Pokémon.*$/);
  if (m) return { marcadorPokemon: m[1], recuoZero: true,
    danoExtra: +m[2] };
  m = t.match(/^When the (Tera|Ancient|Future) Pokémon this card is attached to uses an attack, that attack costs (\d+) Energy less\..*$/);
  if (m) return { marcadorPokemon: m[1], custoMenos: +m[2],
    custoMenosQualquerTipo: true };
  return null;
}

function classificarEstadio(texto) {
  if (!texto) return null;
  const t = texto.replace(/\s+/g, ' ').trim();
  let m = t.match(/^Once during each player's turn, that player may search their deck for a Basic Pokémon and put it onto their Bench\. Then, that player shuffles their deck\. If a player searches their deck in this way, their turn ends\.?$/);
  if (m) return { ativavel: true, terminaTurno: true, acoes: [{
    tipo: 'buscarNoDeck', max: 1, filtro: { basico: true }, destino: 'banco' }] };
  m = t.match(/^Once during each player's turn, that player may discard (\d+) cards from their hand in order to draw a card\.?$/);
  if (m) return { ativavel: true, acoes: [{ tipo: 'descartarMaoNComprar', descartar: +m[1], comprar: 1 }] };
  m = t.match(/^Once during each player's turn, that player may switch their Active \{([A-Z])\} Pokémon with 1 of their Benched \{[A-Z]\} Pokémon\.?$/);
  if (m) return { ativavel: true, acoes: [{ tipo: 'trocarAtivoProprio', tipoPokemon: TIPO[m[1]] }] };
  m = t.match(/^You can put this card into play only if you discard a (.+?) in play, and you can put this card into play during the same turn you play \1\. Each (.+?) in play \(both yours and your opponent's\) gets \+(\d+) HP\.?$/);
  if (m) return { requerEstadioNome: m[1], hpExtraNome: { nome: m[2], n: +m[3] } };
  m = t.match(/^Each player's \{([A-Z])\} Pokémon can evolve into \{[A-Z]\} Pokémon during the turn they play those Pokémon, except during their first turn\.?$/);
  if (m) return { evoluirMesmoTurnoTipo: TIPO[m[1]] };
  if (/^Prevent all damage counters from being placed on Benched Pokémon \(both yours and your opponent's\) by effects of attacks and Abilities from the opponent's Pokémon\..*$/.test(t)) {
    return { passiva: 'previneContadoresBanco' };
  }
  m = t.match(/^Whenever any player puts a Basic non-\{([A-Z])\} Pokémon onto their Bench during their turn, place (\d+) damage counters on that Pokémon\.?$/);
  if (m) return { contadoresAoBaixarBasicoNaoTipo: { tipo: TIPO[m[1]], n: +m[2] } };
  m = t.match(/^(.+?) Pokémon \(both yours and your opponent's\) take (\d+) less damage from attacks from the opponent's Pokémon.*$/);
  if (m) {
    const mTipo = m[1].match(/^\{([A-Z])\}$/);
    if (mTipo) return { passiva: `reducaoTipoAmbos:${TIPO[mTipo[1]]}`, n: +m[2] };
    return { reducaoNomeAmbos: { nome: m[1], n: +m[2] } };
  }
  m = t.match(/^Once during each player's turn, that player may search their deck for a (.+?) Pokémon, reveal it, and put it into their hand\..*$/);
  if (m) return { ativavel: true, acoes: [{ tipo: 'buscarNoDeck', max: 1,
    filtro: { nomeContem: m[1], categoria: 'Pokemon' }, destino: 'mao' }] };
  m = t.match(/^During Pokémon Checkup, put (\d+) more damage counters on each Poisoned non-\{([A-Z])\} Pokémon \(both yours and your opponent's\)\.?$/);
  if (m) return { passiva: `checkupVenenoExtraNaoTipo:${TIPO[m[2]]}:${m[1]}` };
  m = t.match(/^Once during each player's turn, if they played a Supporter card that has "(.+?)" in its name from their hand this turn, they may draw (\d+) cards\.?$/);
  if (m) return { ativavel: true, ativavelCondicaoApoiadorNome: m[1],
    acoes: [{ tipo: 'comprar', n: +m[2] }] };
  m = t.match(/^\{([A-Z])\} Pokémon in play \(both yours and your opponent's\) have no Abilities\.?$/);
  if (m) return { passiva: `semHabilidadesTipo:${TIPO[m[1]]}` };
  if (/^Pokémon Tools attached to each Pokémon \(both yours and your opponent's\) have no effect\.?$/.test(t)) {
    return { passiva: 'ferramentasSemEfeito' };
  }
  m = t.match(/^Once during each player's turn, that player may put up to (\d+) Basic \{([A-Z])\} Energy cards from their discard pile into their hand\.?$/);
  if (m) return { ativavel: true, acoes: [{
    tipo: 'recuperarEnergiaBasicaTipoDescarteMao', max: +m[1],
    tipoEnergia: TIPO[m[2]] }] };
  m = t.match(/^(.+?) Pokémon in play \(both yours and your opponent's\) have no Retreat Cost\.?$/);
  if (m) return { semRecuoNome: m[1] };
  m = t.match(/^Attacks used by (.+?) Pokémon \(both yours and your opponent's\) do (\d+) more damage.*$/);
  if (m) return { danoExtraNomeAmbos: { nome: m[1], n: +m[2] } };
  if (/^Confused Pokémon \(both yours and your opponent's\) don't recover from that Special Condition when they evolve or devolve\.?$/.test(t)) {
    return { passiva: 'confusoNaoRecuperaEvoluir' };
  }
  m = t.match(/^Once during each player's turn, if they played a Supporter card from their hand this turn, they may heal (\d+) damage from each of their Pokémon\.?$/);
  if (m) return { ativavel: true, ativavelCondicaoJogouApoiador: true,
    acoes: [{ tipo: 'curarCadaSeu', n: +m[1] }] };
  if (/^Each Pokémon that has any Energy attached \(both yours and your opponent's\) recovers from all Special Conditions and can't be affected by any Special Conditions\.?$/.test(t)) {
    return { passiva: 'energiaImuneCondicoes' };
  }
  if (/^Once during each player's turn, that player may search their deck for a Stage 1 Pokémon that evolves from 1 of their Basic Pokémon and put it onto that Pokémon to evolve it\..*$/.test(t)) {
    return { ativavel: true, acoes: [{ tipo: 'evoluirEstadioDoisPassos' }] };
  }
  m = t.match(/^Each Stage 2 Pokémon in play \(both yours and your opponent's\) gets -(\d+) HP\.?$/);
  if (m) return { hpMenosEstagio2Ambos: +m[1] };
  m = t.match(/^Each Basic Pokémon in play \(both yours and your opponent's\) gets \+(\d+) HP\.?$/);
  if (m) return { hpExtraBasicoAmbos: +m[1] };
  m = t.match(/^Once during each player's turn, that player may discard an Energy card from their hand in order to draw cards until they have as many cards in their hand as they have \{([A-Z])\} Pokémon in play\.?$/);
  if (m) return { ativavel: true, acoes: [{ tipo: 'descartarEnergiaMaoComprarAteTipo', tipoPokemon: TIPO[m[1]] }] };

  // ---- v0.12: Estádios das promos SVP/MEP ----
  m = t.match(/^The Retreat Cost of each (.+?) in play \(both yours and your opponent's\) is \{C\} less\.?$/);
  if (m) return { recuoMenosNome: { nome: m[1], n: 1 }, acoes: [] };
  m = t.match(/^Once during each player's turn, that player may heal (\d+) damage from each of their Pokémon\. If a player healed any damage in this way, their turn ends\.?$/);
  if (m) return { ativavel: true, acoes: [{
    tipo: 'curarCadaSeuTerminaTurnoSeCurou', n: +m[1] }] };
  // ---- v0.12: Estádios SFA ----
  if (/^Once during each player's turn, that player may put a card from their hand on top of their deck\.?$/.test(t)) {
    return { ativavel: true, acoes: [{ tipo: 'colocarCartaMaoTopoDeck' }] };
  }
  if (/^Prevent all damage done to Pokémon that don't have a Rule Box \(both yours and your opponent's\) by attacks from the opponent's Pokémon ex and Pokémon V\..*This card can't be put into your hand or deck from the discard pile\.?$/.test(t)) {
    return { passiva: 'previneDanoSemCaixaDeExV', naoRecuperaDescarte: true, acoes: [] };
  }
  // ---- v0.9.1: Estádios de marcador ----
  m = t.match(/^Attacks used by each (Tera|Ancient|Future) Pokémon in play \(both yours and your opponent's\) cost \{C\} more\.?$/);
  if (m) return { acoes: [], custoMaisMarcador: { marcador: m[1], n: 1 } };
  m = t.match(/^Each player who has any (Tera|Ancient|Future) Pokémon in play can have up to (\d+) Pokémon on their Bench\..*$/);
  if (m) return { acoes: [],
    bancoMaximoMarcador: { marcador: m[1], max: +m[2] } };
  return null;
}

const NOVAS = new Set(['me01', 'me02', 'me02.5', 'me03', 'me04', '30th', '30th-c',
  'sv05', 'sv06', 'sv06.5', 'sv07', 'sv08', 'sv08.5', 'sv09', 'sv10',
  'sv10.5b', 'sv10.5w', 'svp', 'mep']);
const relatorio = {};
for (const carta of Object.values(cartas)) {
  if (!NOVAS.has(carta.setId)) continue;
  const r = relatorio[carta.setId] ||= {
    cartas: 0, ataques: 0, ataquesOk: 0, habilidades: 0, habilidadesOk: 0,
    treinadores: 0, treinadoresOk: 0, energias: 0, energiasOk: 0,
  };
  r.cartas++;
  const def = {};
  (carta.attacks || []).forEach((atk, i) => {
    if (!atk.effect) return;
    r.ataques++;
    const acoes = classificar(atk.effect);
    const mCusto = atk.effect.match(/^If this Pokémon has any damage counters on it, this attack can be used for \{([A-Z])\}\.?$/);
    if (mCusto) {
      def.custoSeDano = TIPO[mCusto[1]];
      def.ataques = def.ataques || {};
      def.ataques[String(i)] = { acoes: [] };
      r.ataquesOk++;
    } else if (acoes) {
      def.ataques = def.ataques || {};
      // M1 (Angelite): "If 1 of your Pokémon used X during your last
      // turn, this attack can't be used" vira trava no objeto do
      // ataque; o motor lê naoSeUsouTurnoAnterior.
      const mTrava = atk.effect.match(
        /If 1 of your Pokémon used (.+?) during your last turn, this attack can't be used\.?/);
      def.ataques[String(i)] = { acoes,
        ...(mTrava ? { naoSeUsouTurnoAnterior: mTrava[1] } : {}) };
      r.ataquesOk++;
    }
  });
  (carta.abilities || []).forEach((hab, i) => {
    r.habilidades++;
    const h = classificarHabilidade(hab.effect);
    if (h) {
      // M4: "You can't use more than 1 <nome> Ability each/during
      // your turn" (ou Ability com "X" no nome) é trava por nome
      // entre cópias — classificarHabilidade só remove a frase.
      // Quem já tem umaVezNome/umaVezJogoNome (Flip the Script,
      // Subjugating Chains, VSTAR) fica como está.
      if (!h.umaVezNome && !h.umaVezJogoNome) {
        const textoHab = hab.effect || '';
        const mContem = textoHab.match(
          /You can't use more than 1 Ability that has "([^"]+)" in its name each turn/);
        const mNome = textoHab.match(
          /You can't use more than 1 (.+?) Ability (?:each turn|during your turn)/);
        if (mContem) {
          // Chave compartilhada: nome completo da habilidade quando
          // ele contém o trecho (Last-Ditch Catch nas 3 artes).
          h.umaVezNome = hab.name?.includes(mContem[1])
            ? hab.name : mContem[1];
        } else if (mNome) h.umaVezNome = mNome[1];
      }
      def.habilidades = def.habilidades ||
        Array((carta.abilities || []).length).fill(null);
      def.habilidades[i] = h;
      r.habilidadesOk++;
    }
  });
  if (carta.category === 'Trainer') {
    r.treinadores++;
    if (/^Antique .* Fossil$/.test(carta.name) &&
        /Play this card as if it were a 60-HP Basic/.test(carta.effect || '')) {
      def.fossil = { hp: 60 };
      r.treinadoresOk++;
    } else if (carta.trainerType === 'Tool') {
      const f = classificarFerramenta(carta.effect);
      if (f) { def.ferramenta = f; r.treinadoresOk++; }
      else if ((carta.attacks || []).length) {
        const atk = carta.attacks[0];
        const acoes = atk.effect ? classificar(atk.effect) : [];
        const mm = (carta.effect || '').match(/^The (.+?) this card is attached to can use the attack on this card\./);
        const descartaFim = /discard it at the end of your turn/.test(carta.effect || '');
        if (acoes) {
          def.ferramenta = { ataque: { acoes },
            ...(mm && mm[1] !== 'Pokémon' ? { nomePokemon: mm[1] } : {}),
            ...(descartaFim ? { descartaFimTurno: true } : {}) };
          r.treinadoresOk++;
        }
      }
    } else if (carta.trainerType === 'Stadium') {
      const est = classificarEstadio(carta.effect);
      if (est) { def.treinador = est; r.treinadoresOk++; }
    } else {
      let texto = carta.effect || '';
      if (!texto && carta.name === 'Ultra Ball') {
        texto = 'You can use this card only if you discard 2 other cards from your hand.\nSearch your deck for a Pokémon, reveal it, and put it into your hand. Then, shuffle your deck.';
      }
      let condicaoUso = null;
      let naoRecuperaDescarte = false;
      if (/This card can't be put into your hand or deck from the discard pile\.?/.test(texto)) {
        naoRecuperaDescarte = true;
        texto = texto.replace(/\s*This card can't be put into your hand or deck from the discard pile\.?/, '').trim();
      }
      let mm0 = texto.match(/^You can use this card only when it is the last card in your hand\.\s*/);
      if (mm0) { condicaoUso = 'ultimaCartaMao'; texto = texto.slice(mm0[0].length); }
      mm0 = texto.match(/^You can use this card only if your opponent's Active Pokémon is Poisoned\.\s*/);
      if (mm0) { condicaoUso = 'ativoOponenteEnvenenado'; texto = texto.slice(mm0[0].length); }
      let mm = texto.match(/^You can use this card only if your opponent has (\d+) or fewer Prize cards remaining\.\s*/);
      if (mm) { condicaoUso = `premiosOponenteAte${mm[1]}`; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you have more Prize cards remaining than your opponent\.\s*/);
      if (mm) { condicaoUso = 'maisPremiosQueOponente'; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if any of your (.+?) Pokémon were Knocked Out during your opponent's last turn\.\s*/);
      if (mm) { condicaoUso = `nomeNocauteadoUltimoTurno:${mm[1]}`; texto = texto.slice(mm[0].length); }
      let liberaPrimeiroTurno = false;
      mm = texto.match(/^If you go first, you may use this card during your first turn\.\s*/);
      if (mm) { liberaPrimeiroTurno = true; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you discard a Basic \{([A-Z])\} Energy card from your hand\.\s*/);
      if (mm) { condicaoUso = `descartarEnergiaBasicaTipoMao:${TIPO[mm[1]]}`; texto = texto.slice(mm[0].length); }
      if (/You can't use this card during your first turn\.?$/.test(texto.trim())) {
        condicaoUso = 'naoPrimeiroTurno';
        texto = texto.replace(/You can't use this card during your first turn\.?$/, '').trim();
      }
      mm = texto.match(/^Discard (\d+) of the other cards in your hand in order to play this card\.\s*/);
      if (mm) { condicaoUso = `descartarOutras${mm[1]}`; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you have any (Tera|Ancient|Future) Pokémon in play\.\s*/);
      if (mm) { condicaoUso = `marcadorEmJogo:${mm[1]}`; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you have (.+?) in play\.\s*/);
      if (mm) {
        const nomes = mm[1].replace(/, and /g, ', ').split(', ')
          .map((x) => x.trim()).filter(Boolean);
        condicaoUso = `nomesEmJogo:${nomes.join('|')}`;
        texto = texto.slice(mm[0].length);
      }
      mm = texto.match(/^You can use this card only if any of your Pokémon were Knocked Out during your opponent's last turn\.\s*/);
      if (mm) { condicaoUso = 'koUltimoTurnoOponente'; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you discard (\d+) other cards from your hand\.\s*/);
      if (mm) { condicaoUso = `descartarOutras${mm[1]}`; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if your opponent has exactly (\d+) Prize cards remaining\.\s*/);
      if (mm) { condicaoUso = `premiosOponenteExatamente${mm[1]}`; texto = texto.slice(mm[0].length); }
      if (/^Put 2 cards from your hand on the bottom of your deck/.test(texto)) {
        condicaoUso = 'maoMinima3';
      }
      mm = texto.match(/^You can use this card only if you go second, and only during your first turn\.\s*/);
      if (mm) { condicaoUso = 'segundoPrimeiroTurno'; texto = texto.slice(mm[0].length); }
      mm = texto.match(/^You can use this card only if you discard another card from your hand\.\s*/);
      if (mm) { condicaoUso = 'descartarOutraCarta'; texto = texto.slice(mm[0].length); }
      let acoes = classificar(texto);
      const mDescOutras = /^descartarOutras(\d+)$/.exec(condicaoUso || '');
      // Caixa Secreta (Secret Box): o custo de descartar outras 3
      // cartas vai na própria ação (descartarMaoBuscarTiposTreinador
      // .descartar), sem condicaoUso duplicada — é o que
      // custoDescartarMaoTreinador lê p/ bloquear/apagar a carta sem
      // poder pagar (v0.11.2). Regenerar não pode perder o custo.
      if (mDescOutras && /Search your deck for an Item card, a Pokémon Tool card, a Supporter card, and a Stadium card/.test(texto)) {
        acoes = [{ tipo: 'descartarMaoBuscarTiposTreinador',
          descartar: +mDescOutras[1] }];
        condicaoUso = null;
      }
      if (acoes) {
        const mVoltaDeck = (carta.effect || '').match(/if (.+?) is in play, shuffle this .+? into your deck instead of discarding it/);
        def.treinador = { acoes, ...(condicaoUso ? { condicaoUso } : {}),
          ...(naoRecuperaDescarte ? { naoRecuperaDescarte: true } : {}),
          ...(liberaPrimeiroTurno ? { liberaPrimeiroTurno: true } : {}),
          ...(mVoltaDeck ? { voltaParaDeckSeEstadioNome: mVoltaDeck[1] } : {}) };
        r.treinadoresOk++;
      }
    }
  }
  if (carta.category === 'Energy') {
    r.energias++;
    const porNome = {
      'Growing Grass Energy': { tipo: 'Grass', hpExtra: 20 },
      'Bubbly Water Energy': { tipo: 'Water', imuneCondicoes: true },
      'Nitro Fire Energy': { tipo: 'Fire', voltaParaMaoAoDescartarNoAtaque: true },
      'Magnetic Metal Energy': { tipo: 'Metal', recuoZero: true },
      'Rocky Fighting Energy': { tipo: 'Fighting', previneEfeitos: true },
      // Era Scarlet & Violet (v0.7): só as que o motor já sabe fazer.
      'Mist Energy': { tipo: 'Colorless', previneEfeitos: true, semRestricaoTipo: true },
    };
    if (carta.name === 'Spiky Energy') {
      def.energia = { tipo: 'Colorless', contraAtaque: 2 };
      r.energiasOk++;
    }
    if (carta.name === "Team Rocket's Energy") {
      def.energia = { tipo: 'Psychic', quantidade: 2,
        tiposFlexiveis: ['Psychic', 'Darkness'],
        somenteNomeContem: "Team Rocket's" };
      r.energiasOk++;
    }
    if (carta.name === 'Ignition Energy') {
      def.energia = { tipo: 'Colorless', quantidadeSeEvolucao: 3, descartaFimTurno: true };
      r.energiasOk++;
    }
    const mEnergia = (carta.effect || '').replace(/\s+/g, ' ')
      .match(/^As long as this card is attached to a Pokémon, it provides \{([A-Z])\} Energy\. When you attach this card from your hand to a \{[A-Z]\} Pokémon, search your deck for up to (\d+) Basic \{[A-Z]\} Pokémon and put them onto your Bench\./);
    if (mEnergia) {
      def.energia = { tipo: TIPO[mEnergia[1]], aoAnexarMao: { acoes: [{
        tipo: 'buscarNoDeck', max: +mEnergia[2],
        filtro: { basico: true, tipoPokemon: TIPO[mEnergia[1]] }, destino: 'banco' }] } };
      r.energiasOk++;
    }
    const mEnergiaComprar = (carta.effect || '').replace(/\s+/g, ' ')
      .match(/^As long as this card is attached to a Pokémon, it provides \{([A-Z])\} Energy\. When you attach this card from your hand to a Pokémon, draw (\d+) cards\.?$/);
    if (mEnergiaComprar) {
      def.energia = { tipo: TIPO[mEnergiaComprar[1]],
        aoAnexarSemRestricaoTipo: true,
        aoAnexarMao: { acoes: [{ tipo: 'comprar', n: +mEnergiaComprar[2] }] } };
      r.energiasOk++;
    }
    const mEnergiaTrocar = (carta.effect || '').replace(/\s+/g, ' ')
      .match(/^As long as this card is attached to a Pokémon, it provides \{([A-Z])\} Energy\. When you attach this card from your hand to 1 of your Benched Pokémon, switch that Pokémon with your Active Pokémon\.?$/);
    if (mEnergiaTrocar) {
      def.energia = { tipo: TIPO[mEnergiaTrocar[1]],
        aoAnexarSemRestricaoTipo: true,
        aoAnexarMao: { acoes: [{ tipo: 'trocarComAtivoSeBanco' }] } };
      r.energiasOk++;
    }
    if (/If this card is attached to a Basic Pokémon, this card provides every type of Energy but provides only 1 Energy at a time/.test(carta.effect || '')) {
      def.energia = { tipo: 'Colorless', quantidade: 1,
        tiposFlexiveisSeBasico: Object.values(TIPO) };
      r.energiasOk++;
    }
    if (/provides every type of Energy but provides only 2 Energy at a time/.test(carta.effect || '')) {
      def.energia = { tipo: 'Colorless', quantidade: 1,
        quantidadeSeEstagio2: 2,
        tiposFlexiveisSeEstagio2: Object.values(TIPO) };
      r.energiasOk++;
    }
    if (carta.name === 'Boomerang Energy') {
      def.energia = { tipo: 'Colorless', voltaAnexarAposAtaque: true };
      r.energiasOk++;
    }
    if (carta.name === 'Legacy Energy') {
      def.energia = { tipo: 'Colorless', quantidade: 1,
        tiposFlexiveis: Object.values(TIPO),
        premioMenosUmaVezJogo: true };
      r.energiasOk++;
    }
    if (carta.name === 'Luminous Energy') {
      def.energia = { tipo: 'Colorless', quantidade: 1,
        tiposFlexiveis: Object.values(TIPO),
        tiposFlexiveisSeSemOutraEspecial: true };
      r.energiasOk++;
    }
    if (porNome[carta.name]) { def.energia = porNome[carta.name]; r.energiasOk++; }
    const mBasica = carta.name.match(/^Basic (\w+) Energy$/);
    if (mBasica && !carta.effect) {
      def.energia = { tipo: mBasica[1], basica: true };
      r.energiasOk++;
    }
  }
  if (Object.keys(def).length) efeitos[carta.id] = def;
  else delete efeitos[carta.id];
}
// ---- Normalização L2 (auditoria 2026-12-28): mesmo texto de
// reprint = mesma codificação. Roda sobre o resultado inteiro
// (manual me05/me06 preservado + automático) antes do validador,
// p/ arte nova não nascer divergente por padrão/manual antigo:
// buscarNoDeck sempre com destino explícito (ausente era "mao" no
// motor) e filtro.basico sempre com categoria Pokemon; tipos
// equivalentes aposentados viram o canônico que a IA avalia.
function normalizarEfeitos(efeitos) {
  const andar = (no) => {
    if (Array.isArray(no)) { no.forEach(andar); return; }
    if (!no || typeof no !== 'object') return;
    if (no.tipo === 'buscarNoDeck') {
      if (no.destino === undefined) no.destino = 'mao';
    }
    if (no.filtro?.basico && !no.filtro.categoria) {
      // categoria logo após basico, como nas definições manuais.
      const filtro = {};
      for (const [k, v] of Object.entries(no.filtro)) {
        filtro[k] = v;
        if (k === 'basico') filtro.categoria = 'Pokemon';
      }
      no.filtro = filtro;
    }
    if (no.tipo === 'descartarCartaAleatoriaMaoOponente2') {
      no.tipo = 'descartarCartaAleatoriaMaoOponente';
    }
    if (no.tipo === 'danoBancoProprioUm') no.tipo = 'danoBancoProprio';
    if (no.tipo === 'moedaEfeitoDefensivoSi') {
      no.tipo = 'efeitoDefensivoSi';
      no.seMoeda = true;
    }
    if (no.tipo === 'nocauteiaAtivoSeCondicao' &&
        no.condicao === 'ativoOponenteCondicao') {
      no.tipo = 'nocauteSeCondicao';
      delete no.condicao;
    }
    if (no.tipo === 'olharTopo' && no.destino === 'anexarDragao') {
      no.tipo = 'olharTopoAnexarEnergias';
      no.tipoPokemonAlvo = 'Dragon';
      delete no.filtro;
      delete no.destino;
      delete no.resto;
    }
    if (no.fonte === 'energiaEletricaSi') {
      no.fonte = 'energiaTipoSi:Lightning';
    }
    if (no.fonte === 'energiaAguaSi') no.fonte = 'energiaTipoSi:Water';
    if (no.porEnergiaTipo === 'energiaEletricaSi') {
      no.porEnergiaTipo = 'energiaTipoSi:Lightning';
    }
    if (no.porEnergiaTipo === 'energiaAguaSi') {
      no.porEnergiaTipo = 'energiaTipoSi:Water';
    }
    Object.values(no).forEach(andar);
  };
  for (const [id, def] of Object.entries(efeitos)) {
    if (!id.startsWith('_')) andar(def);
  }
}
normalizarEfeitos(efeitos);

// ---- Validador final (graves G1/G2/G6 + médios M1/M3/M4/M6,
// auditoria 2026-12-28) ----
// Roda sobre o efeitos.json inteiro (manual me05/me06 + automático)
// ANTES de gravar: qualquer erro aborta a geração. A lista canônica de
// tipos/passivas conhecidos é o próprio motor (battle.js): tipo de ação
// ou base de passiva que não aparece no fonte do motor é órfão (efeito
// morto com selo de suportado). Passiva com parâmetro/número no fim
// (contraAtaque3, semHabilidadesTipo:Colorless) casa pela base, que é
// como o motor a referencia (regex/startsWith). effects.js não pode
// importar battle.js (battle.js importa effects.js), por isso a lista
// canônica fica aqui e no teste tests/graves-cartas-dados.test.mjs; o
// selo em effects.js reconhece parâmetro vazado pela forma e órfão
// quando recebe o conjunto de conhecidos.
const PENDENTES_MOTOR = new Set([
  // Nenhum órfão tolerado: danoExtraFixo, oponenteNaoVoltaMao e
  // reducaoTipoAmbos já têm suporte no motor (graves G2/G6).
]);
function validarEfeitos(efeitos, cartas) {
  // Sem battle.js ao lado (harness que copia só gerador+dados p/ tmp,
  // tests/v0112-ui integração 4), a checagem de órfãos é pulada; as
  // demais validações continuam. No repo o arquivo sempre existe.
  let battleSrc = null;
  try {
    battleSrc = readFileSync(join(raiz, 'jogo/js/core/battle.js'), 'utf8');
  } catch { /* harness sem o motor */ }
  const nomesCartas = new Set(Object.values(cartas).map((c) => c.name));
  const erros = [];
  const tiposEnergia = new Set(Object.values(TIPO));
  // Schemas cujo parâmetro é nome exato de carta no catálogo.
  const nomeExato = [
    /^pokemonNomeSeus:(.+)$/, /^contadoresBancoNome:(.+)$/,
    /^siComEnergiaNome:(.+)$/, /^jogouCartaTurno:(.+)$/,
    /^naoJogouCartaTurno:(.+)$/,
  ];
  const conferirParametro = (id, chave, valor) => {
    if (typeof valor !== 'string') return;
    const param = valor.includes(':')
      ? valor.slice(valor.indexOf(':') + 1) : valor;
    // Frase vazada: "{G}", "opponent's...", descritor "... Pokémon",
    // segunda frase ". This attack...". Nome legítimo com ponto
    // (Mr. Mime, Lt. Surge's Bargain, Pokégear 3.0) é nome de carta
    // do catálogo e passa pela exceção abaixo.
    if (/[{}]/.test(valor) || /opponent/.test(valor) ||
        / Pokémon(\s|$)/.test(valor) ||
        (/\. [A-Z]/.test(valor) && !nomesCartas.has(param))) {
      erros.push(`${id}: parâmetro vazado em ${chave}: ${valor}`);
    }
    for (const re of nomeExato) {
      const m = valor.match(re);
      // Nome exato ou base de nome existente: pokemonNomeSeus casa por
      // includes, então "Beedrill" (só há Beedrill ex no catálogo) e
      // "Pikachu" são legítimos; descritor/frase não é base de nome.
      if (m && !nomesCartas.has(m[1]) &&
          ![...nomesCartas].some((n) => n.startsWith(m[1] + ' '))) {
        erros.push(`${id}: ${chave} não é nome de carta: ${valor}`);
      }
    }
    const mTipo = valor.match(
      /^(?:pokemonTipoSeus|contadoresBancoTipo|siComEnergiaTipo):(.+)$/);
    if (mTipo && !tiposEnergia.has(mTipo[1])) {
      erros.push(`${id}: tipo inválido em ${chave}: ${valor}`);
    }
    const mEstagio = valor.match(/^pokemonEstagioSeus:(.+)$/);
    if (mEstagio && !['Basic', 'Stage1', 'Stage2'].includes(mEstagio[1])) {
      erros.push(`${id}: estágio inválido em ${chave}: ${valor}`);
    }
    const mMarcador = valor.match(
      /^(?:pokemonMarcadorSeus|jogouApoiadorMarcador):(.+)$/);
    if (mMarcador &&
        !['Ancient', 'Future', 'Tera'].includes(mMarcador[1])) {
      erros.push(`${id}: marcador inválido em ${chave}: ${valor}`);
    }
  };
  const andar = (id, no) => {
    if (Array.isArray(no)) { no.forEach((v) => andar(id, v)); return; }
    if (!no || typeof no !== 'object') return;
    if (typeof no.passiva === 'string') {
      const base = no.passiva.split(':')[0].replace(/\d+$/, '');
      if (battleSrc && !battleSrc.includes(base) &&
          !PENDENTES_MOTOR.has(base)) {
        erros.push(`${id}: passiva desconhecida do motor: ${no.passiva}`);
      }
      const mRed = no.passiva.match(/^reducaoTipoAmbos:(.+)$/);
      if (mRed && (!tiposEnergia.has(mRed[1]) || !(no.n > 0))) {
        erros.push(`${id}: reducaoTipoAmbos inválida: ${no.passiva} n=${no.n}`);
      }
    }
    for (const chave of ['fonte', 'condicao', 'custoDescartarCartaNome']) {
      if (chave in no) conferirParametro(id, chave, no[chave]);
    }
    if (no.custoDescartarCartaNome &&
        !nomesCartas.has(no.custoDescartarCartaNome)) {
      erros.push(`${id}: custoDescartarCartaNome não é nome de carta: ` +
        no.custoDescartarCartaNome);
    }
    if (no.custoDescartarEnergiaBasicaTipo &&
        !tiposEnergia.has(no.custoDescartarEnergiaBasicaTipo)) {
      erros.push(`${id}: custoDescartarEnergiaBasicaTipo inválido: ` +
        no.custoDescartarEnergiaBasicaTipo);
    }
    if (no.reducaoNomeAmbos) {
      conferirParametro(id, 'reducaoNomeAmbos.nome',
        no.reducaoNomeAmbos.nome);
    }
    if (no.efeito === 'previneDano' && no.de !== undefined &&
        !['basico', 'basicoNaoIncolor', 'comHabilidade', 'antigo',
          'danoAte', 'evolucao', 'queimado'].includes(no.de)) {
      erros.push(`${id}: previneDano de desconhecido: ${no.de}`);
    }
    if (no.de === 'danoAte' && !(no.teto > 0)) {
      erros.push(`${id}: previneDano danoAte sem teto positivo`);
    }
    for (const acao of no.acoes || []) {
      if (acao?.tipo && battleSrc && !battleSrc.includes(acao.tipo) &&
          !PENDENTES_MOTOR.has(acao.tipo)) {
        erros.push(`${id}: tipo de ação desconhecido do motor: ${acao.tipo}`);
      }
    }
    // L2: formas não canônicas aposentadas (normalizarEfeitos já
    // converte; se alguma voltar por edição manual do JSON, falha).
    if (['descartarCartaAleatoriaMaoOponente2', 'danoBancoProprioUm',
      'moedaEfeitoDefensivoSi'].includes(no.tipo)) {
      erros.push(`${id}: tipo não canônico aposentado (L2): ${no.tipo}`);
    }
    if (no.tipo === 'buscarNoDeck' && no.destino === undefined) {
      erros.push(`${id}: buscarNoDeck sem destino explícito (L2)`);
    }
    if (no.filtro?.basico && !no.filtro.categoria) {
      erros.push(`${id}: filtro.basico sem categoria Pokemon (L2)`);
    }
    if (no.tipo === 'olharTopo' && no.destino === 'anexarDragao') {
      erros.push(`${id}: olharTopo/anexarDragao aposentado (L2); ` +
        'use olharTopoAnexarEnergias');
    }
    if (['energiaEletricaSi', 'energiaAguaSi'].includes(no.fonte) ||
        ['energiaEletricaSi', 'energiaAguaSi'].includes(no.porEnergiaTipo)) {
      erros.push(`${id}: fonte energia*Si aposentada (L2); ` +
        'use energiaTipoSi:<tipo>');
    }
    Object.values(no).forEach((v) => andar(id, v));
  };
  for (const [id, def] of Object.entries(efeitos)) {
    if (id.startsWith('_')) continue;
    andar(id, def);
    // H2: habilidade que o texto proíbe Adormecido/Confuso/
    // Paralisado precisa de bloqueiaSeCondicao codificado.
    (cartas[id]?.abilities || []).forEach((ab, idx) => {
      if (/can't be used if .*Asleep, Confused, or Paralyzed/.test(ab.effect || '') &&
          !def.habilidades?.[idx]?.bloqueiaSeCondicao) {
        erros.push(`${id}: falta bloqueiaSeCondicao (Energy Burn)`);
      }
    });
    // Ferramentas/Estádios (auditoria 2026-12-28): chave de topo de
    // ferramenta/treinador que o motor não lê é efeito morto com
    // selo de suportado — acoes/passiva já eram validados, estas
    // chaves não. E danoExtra genérico não pode engolir o "ex" do
    // texto (Maximum Belt, F1): "Active Pokémon ex" exige contraEx
    // ou uma das formas danoExtra*ContraEx.
    if (battleSrc) {
      for (const bloco of ['ferramenta', 'treinador']) {
        for (const chave of Object.keys(def[bloco] || {})) {
          if (!battleSrc.includes(chave)) {
            erros.push(`${id}: chave órfã de ferramenta/estádio ` +
              `${bloco}.${chave}`);
          }
        }
      }
    }
    const textoCarta = cartas[id]?.effect || '';
    // Apoiadores/Itens (auditoria 2026-12-28): ação de Treinador
    // sem case no motor é efeito morto mesmo se o nome aparece em
    // outro lugar do fonte (Boxed Order: terminaTurno existia como
    // chave treinador.terminaTurno da Misty, mas não como ação —
    // a carta falhava com efeitoNaoSuportado). E cláusula de alvo
    // do texto tem que estar codificada (Dragon Elixir/Philippe/
    // Prime Catcher).
    if (battleSrc && def.treinador?.acoes) {
      const coletarTreinador = (no) => {
        if (Array.isArray(no)) { no.forEach(coletarTreinador); return; }
        if (!no || typeof no !== 'object') return;
        if (no.tipo && !battleSrc.includes(`case '${no.tipo}':`)) {
          erros.push(`${id}: ação de treinador sem case no motor: ` +
            no.tipo);
        }
        Object.values(no).forEach(coletarTreinador);
      };
      coletarTreinador(def.treinador.acoes);
    }
    if (/^Heal \d+ damage from your Active \{[A-Z]\} Pokémon\.?$/
          .test(textoCarta) &&
        !(def.treinador?.acoes || []).some((a) =>
          a.tipo === 'curarUmTipo' && a.somenteAtivo)) {
      erros.push(`${id}: cura do Ativo sem somenteAtivo (Dragon Elixir)`);
    }
    if (/^Attach up to \d+ Basic \{[A-Z]\} Energy cards from your discard pile to 1 of your \{[A-Z]\} Pokémon\.?$/
          .test(textoCarta) &&
        !(def.treinador?.acoes || []).some((a) =>
          a.tipo === 'anexarEnergiaDescarteBanco' && a.incluirAtivo)) {
      erros.push(`${id}: anexar em "1 of your" sem incluirAtivo ` +
        '(Philippe)');
    }
    if (/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, switch your Active Pokémon/
          .test(textoCarta) &&
        !(def.treinador?.acoes || []).some((a) =>
          a.tipo === 'trocarAtivoProprio' && a.seTrocou)) {
      erros.push(`${id}: Prime Catcher sem seTrocou ` +
        '(2ª troca condicional)');
    }
    if (def.ferramenta?.danoExtra &&
        /more damage to your opponent's Active Pokémon ex/
          .test(textoCarta) &&
        !def.ferramenta.contraEx &&
        !def.ferramenta.danoExtraContraEx &&
        !def.ferramenta.danoExtraNomeContraEx) {
      erros.push(`${id}: danoExtra sem contraEx p/ texto ` +
        '"Active Pokémon ex" (Maximum Belt)');
    }
    // Ataque "X×": ação genérica que soma dano por contagem/moeda tem
    // que subtrair a base impressa, senão ela soma de novo (G1).
    // Exceções justificadas: tipos moedas* dedicados (moedasPorTipoSeuDano,
    // moedasBancoOponenteDanoAtivo etc.) calculam o total no motor e
    // n<0 é "menos dano por..." — nenhum dos dois entra na lista.
    const carta = cartas[id];
    for (const [idx, atk] of Object.entries(def.ataques || {})) {
      const dano = String(carta?.attacks?.[idx]?.damage || '');
      const acoes = [];
      const coletar = (no) => {
        if (Array.isArray(no)) { no.forEach(coletar); return; }
        if (!no || typeof no !== 'object') return;
        if (no.tipo) acoes.push(no);
        Object.values(no).forEach(coletar);
      };
      coletar(atk);
      for (const acao of acoes) {
        if (dano.endsWith('×') && acao.n > 0 && !acao.subtraiBase &&
            ['danoExtraPor', 'danoPorContador', 'moedasDanoExtra',
             'moedasAteCoroa', 'moedasPorEnergiaSi'].includes(acao.tipo)) {
          erros.push(`${id}: ataque ${dano} com ${acao.tipo} sem subtraiBase`);
        }
        if (acao.danoNovoAtivo !== undefined && dano) {
          erros.push(`${id}: danoNovoAtivo com dano impresso ${dano} ` +
            '(duplicaria o dano)');
        }
      }
    }
    // Médios M1/M3/M4/M6 (auditoria 2026-12-28): cláusula do texto
    // EN tem que estar codificada, senão a geração falha.
    for (const [idx, atkCarta] of (carta?.attacks || []).entries()) {
      const textoAtk = atkCarta.effect || '';
      const atkDef = def.ataques?.[String(idx)];
      if (!atkDef) continue;
      const mTrava = textoAtk.match(
        /If 1 of your Pokémon used (.+?) during your last turn, this attack can't be used/);
      // Giratina me06-045 usa restricaoUltimoTurno (manual me06).
      if (mTrava && atkDef.naoSeUsouTurnoAnterior !== mTrava[1] &&
          !(atkDef.acoes || []).some(
            (a) => a.tipo === 'restricaoUltimoTurno')) {
        erros.push(`${id}: ataque sem naoSeUsouTurnoAnterior=` +
          mTrava[1]);
      }
      const trocaOpcional = [
        [/^You may switch this Pokémon with 1 of your Benched/,
          'trocarSiBanco'],
        [/^You may switch out your opponent's Active Pokémon/,
          'trocarAtivoOponente'],
      ];
      for (const [re, tipo] of trocaOpcional) {
        if (re.test(textoAtk) && !(atkDef.acoes || []).some(
            (a) => a.tipo === tipo && a.opcional === true)) {
          erros.push(`${id}: "You may switch" sem ${tipo} opcional`);
        }
      }
    }
    for (const [idx, habCarta] of (carta?.abilities || []).entries()) {
      const textoHab = habCarta.effect || '';
      const habDef = def.habilidades?.[idx];
      if (!habDef) continue;
      if (/You can't use more than 1 (?:.+? Ability (?:each turn|during your turn)|Ability that has "[^"]+" in its name each turn)/
            .test(textoHab) &&
          !habDef.umaVezNome && !habDef.umaVezJogoNome) {
        erros.push(`${id}: habilidade sem umaVezNome (${habCarta.name})`);
      }
      // Buddy Boost: "or 1 of each from your hand to your X and Y"
      // é opcional por tipo, com nomesAlvo (M6).
      if (/or 1 of each from your hand to your .+? and .+? in any way you like/
            .test(textoHab) &&
          !(habDef.acoes || []).some((a) =>
            a.tipo === 'anexarEnergiaMaoTiposOpcionais' &&
            Array.isArray(a.nomesAlvo) && a.nomesAlvo.length === 2)) {
        erros.push(`${id}: Buddy Boost sem ` +
          'anexarEnergiaMaoTiposOpcionais/nomesAlvo');
      }
    }
  }
  if (erros.length) {
    throw new Error('Validação de efeitos falhou:\n' + erros.join('\n'));
  }
  return Boolean(battleSrc);
}
// Lista gerada p/ o selo "sem suporte" reconhecer órfão sem importar
// battle.js (ciclo) nem duplicar lista manual: só os tipos/bases que
// efeitos.json usa e que acabaram de passar na validação contra o
// motor. Tipo novo sem suporte falha na validação antes de gravar,
// então a lista antiga continua marcando a carta como sem suporte.
function gravarTiposConhecidos(efeitos) {
  const conhecidos = new Set();
  const andar = (no) => {
    if (Array.isArray(no)) { no.forEach(andar); return; }
    if (!no || typeof no !== 'object') return;
    if (typeof no.passiva === 'string') {
      conhecidos.add(no.passiva.split(':')[0].replace(/\d+$/, ''));
    }
    for (const acao of no.acoes || []) {
      if (acao?.tipo) conhecidos.add(acao.tipo);
    }
    Object.values(no).forEach(andar);
  };
  Object.entries(efeitos).forEach(([id, def]) => {
    if (!id.startsWith('_')) andar(def);
  });
  const lista = [...conhecidos].sort()
    .map((nome) => `  '${nome}',`).join('\n');
  writeFileSync(join(raiz, 'jogo/js/core/tipos-conhecidos.js'),
    '// Gerado por tools/gerar-efeitos-auto.mjs — não editar à mão.\n' +
    '// Tipos de ação e bases de passiva de efeitos.json validados\n' +
    '// contra battle.js; effects.js usa p/ selo de sem suporte.\n' +
    'export const TIPOS_CONHECIDOS_MOTOR = new Set([\n' +
    lista + '\n]);\n');
}
if (validarEfeitos(efeitos, cartas)) gravarTiposConhecidos(efeitos);
writeFileSync(join(raiz, 'jogo/data/efeitos.json'),
  JSON.stringify(efeitos, null, 1) + '\n');
console.log(JSON.stringify(relatorio, null, 1));
