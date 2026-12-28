// Gera jogo/data/efeitos.json: comportamento estruturado de TODAS as
// cartas de Reinado Delta (me06) e Escuridão Absoluta (me05), ligado ao
// ID permanente da carta — nunca ao texto traduzido. Artes alternativas
// da mesma carta (mesmo nome/ataques/habilidades/efeito) recebem a mesma
// definição automaticamente.
//
// Uso: node tools/gerar-efeitos.mjs (depois rodar gerar-efeitos-auto.mjs,
// que preserva me05/me06, regenera o resto e valida o resultado final).
// Ataque "X×" com danoExtraPor leva subtraiBase (senão a base soma de
// novo); Drag Off leva danoNovoAtivo (não há dano impresso).
// Textos conferidos: catálogo en da TCGdex (ataques/habilidades e
// Treinadores me05) + Limitless/Bulbapedia/Pokémon.com para os
// Treinadores/Energias me06 (a TCGdex não traz o texto deles).
import { readFileSync, writeFileSync } from 'node:fs';

const cards = JSON.parse(readFileSync(new URL('../jogo/data/cartas.en.json', import.meta.url)));
const A = (...acoes) => ({ acoes });
const hab = (tipo, acoes, extra = {}) => ({ tipo, acoes, ...extra });
const passiva = (chave) => ({ tipo: 'passiva', passiva: chave, acoes: [] });
const buscar = (max, filtro, destino, extra = {}) =>
  ({ tipo: 'buscarNoDeck', max, filtro, destino, ...extra });

// Definições por carta base (a primeira arte de cada carta única).
const BASE = {
  // ---------------- me06 Reinado Delta ----------------
  'me06-001': { ataques: { 0: A({ tipo: 'comprar', n: 2 }),
    1: A({ tipo: 'danoSiMesmo', n: 30 }) } },
  'me06-002': { ataques: { 0: A(buscar(2, { nomeIgualOrigem: true }, 'banco', { bancoQualquer: true })) } },
  'me06-003': { ataques: {
    0: A({ tipo: 'impedirAtaqueDefensor' }),
    1: A({ tipo: 'revelarFundoDano', cartas: 7, nomeAtaque: 'Bug Out', por: 50 }) } },
  'me06-004': { ataques: { 0: A({ tipo: 'moedaDanoExtra', n: 10 }) } },
  'me06-005': { ataques: {
    0: A({ tipo: 'danoUmOponente', n: 30 }),
    1: A({ tipo: 'danoExtraPor', fonte: 'oponenteComHabilidade', n: 50 }) } },
  'me06-006': { ataques: { 0: A({ tipo: 'voltarParaMao' }),
    1: A({ tipo: 'revelarFundoDano', cartas: 7, nomeAtaque: 'Bug Out', por: 50 }) } },
  'me06-007': { ataques: { 1: A({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: 80 }) } },
  'me06-008': { ataques: { 0: A({ tipo: 'danoBanco', n: 20 }) } },
  'me06-009': { ataques: { 0: A({ tipo: 'comprar', n: 2 }) } },
  'me06-010': { habilidades: [passiva('semRecuoSeExOponente')] },
  'me06-011': { ataques: {
    0: A({ tipo: 'danoExtraSe', condicao: 'ativoOponenteComDano', n: 160 }),
    1: A({ tipo: 'impedirRecuoDefensor' }) } },
  'me06-012': { ataques: { 0: A({ tipo: 'moedaDanoExtra', n: 20 }) } },
  'me06-014': { ataques: { 0: A({ tipo: 'danoBanco', n: 120, comDano: true }) } },
  'me06-017': { ataques: { 0: A({ tipo: 'curarSiMesmo', n: 30 }) },
    habilidades: [hab('ativada', [{ tipo: 'trocarAtivoOponente' }],
      { condicao: 'bancoOponente' })] },
  'me06-018': { ataques: { 0: A({ tipo: 'trocarAtivoOponente' }) } },
  'me06-019': { ataques: {
    0: A({ tipo: 'danoExtraSe', condicao: 'premiosOponenteAte4', n: 90 }),
    1: A({ tipo: 'danoSiMesmo', n: 50 }) } },
  'me06-020': { ataques: { 0: A(buscar(2, { energiaBasica: true }, 'mao')) } },
  // Buddy Boost: "a Basic Fire Energy, a Basic Lightning Energy, or
  // 1 of each" — cada tipo é opcional, igual à arte mep-112 (M6).
  'me06-021': { habilidades: [hab('ativada',
    [{ tipo: 'anexarEnergiaMaoTiposOpcionais', tipos: ['Fire', 'Lightning'],
       nomesAlvo: ['Electivire', 'Magmortar'] }])] },
  'me06-022': { ataques: { 0: A({ tipo: 'condicaoOponente', condicao: 'queimado' }),
    1: A({ tipo: 'naoPodeUsarProximoTurno' }) } },
  'me06-023': { ataques: {
    0: A({ tipo: 'danoPorEnergiaDescarte', tipoEnergia: 'Fire', n: 30 }),
    1: A({ tipo: 'descartarEnergiaSi', n: 2 }) } },
  'me06-024': { ataques: { 0: A({ tipo: 'moedaDescartarEnergiaOponente' }) } },
  'me06-025': { ataques: {
    0: A({ tipo: 'embaralharMaoComprarCada', n: 4 }),
    1: A({ tipo: 'curarSiMesmo', n: 30 }) } },
  'me06-026': { ataques: { 1: A({ tipo: 'danoBancoSeEstadioLendario', n: 50 }) } },
  'me06-028': { habilidades: [hab('ativada',
    [{ tipo: 'comprar', n: 1 }, { tipo: 'colocarCartaMaoFundoDeck' }])] },
  'me06-029': { habilidades: [hab('ativada', [{ tipo: 'curarSiMesmo', n: 50 }],
    { condicao: 'ativo' })] },
  'me06-030': { ataques: { 0: A(buscar(2, { categoria: 'Pokemon', basico: true }, 'banco')) } },
  'me06-031': { ataques: {
    0: A({ tipo: 'moedaCondicao', condicao: 'paralisado' }),
    1: A({ tipo: 'descartarEnergiaSi', escolherQtd: true, danoPor: 60 }) } },
  'me06-032': { ataques: { 1: A({ tipo: 'descartarEnergiaSi', todos: true }) } },
  'me06-033': { ataques: {
    0: A({ tipo: 'liberaPrimeiroTurno' }, buscar(1, { energia: true }, 'anexarSi')),
    1: A({ tipo: 'moedaNaoPodeAtacarProximoTurno' }) } },
  'me06-034': { ataques: { 0: A({ tipo: 'moedaCondicao', condicao: 'paralisado' }) } },
  'me06-035': { ataques: { 0: A({ tipo: 'ignorarEfeitosDefensor' }) },
    habilidades: [passiva('ignorarIncolorIncarnate')] },
  'me06-036': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'energiaOponenteTotal', n: 20, subtraiBase: true }) } },
  'me06-037': { ataques: { 0: A({ tipo: 'moedaDanoExtra', n: 20 }) } },
  'me06-039': { habilidades: [hab('ativada',
    [{ tipo: 'anexarEnergiaDescarte', tipoEnergia: 'Lightning' }])] },
  // Agility: mesma codificação da arte 30th-044 (L2).
  'me06-040': { ataques: { 0: A({ tipo: 'efeitoDefensivoSi', efeito: 'previneDanoEfeitos', seMoeda: true }) } },
  'me06-041': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'evoluiuNesteTurno', n: 90 }) } },
  'me06-042': { ataques: { 1: A({ tipo: 'naoPodeUsarProximoTurno' }) } },
  'me06-044': { ataques: {
    0: A({ tipo: 'danoExtraPor', fonte: 'cartasMaoOponente', n: 20, subtraiBase: true }),
    1: A({ tipo: 'condicaoOponente', condicao: 'adormecido' }) } },
  'me06-045': { ataques: { 0: A({ tipo: 'restricaoUltimoTurno' },
    { tipo: 'efeitoDefensivoSi', efeito: 'previneDano' }) } },
  'me06-047': { ataques: { 0: A({ tipo: 'danoSiMesmo', n: 30 }) },
    habilidades: [passiva('naoAtacaSem10Cartas')] },
  'me06-048': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEx', n: 100 }) },
    habilidades: [passiva('ignorarIncolorIncarnate')] },
  'me06-049': { ataques: { 0: A({ tipo: 'buscarEvoluirSi' }) } },
  'me06-050': { ataques: { 0: A({ tipo: 'descartarTopoOponente', n: 1 }) },
    habilidades: [passiva('contraAtaque3')] },
  'me06-051': { ataques: { 0: A({ tipo: 'efeitoDefensivoSi', efeito: 'reduzDano', n: 30 }) } },
  'me06-052': { ataques: { 0: A({ tipo: 'ignorarResistencia' }) },
    habilidades: [passiva('armaduraDensidade')] },
  'me06-053': { ataques: { 1: A({ tipo: 'danoExtraSe', condicao: 'estadioLendario', n: 170 }) } },
  'me06-054': { ataques: { 0: A({ tipo: 'descartarEstadio' }) },
    habilidades: [passiva('ignorarIncolorIncarnate')] },
  'me06-055': { ataques: { 0: A(buscar(1, { categoria: 'Pokemon' }, 'mao')) } },
  'me06-057': { ataques: { 0: A({ tipo: 'naoPodeAtacarProximoTurno' }) },
    habilidades: [hab('ativada', [{ tipo: 'moedaTrocarBancoOponente' }],
      { condicao: 'bancoOponente' })] },
  'me06-058': { ataques: { 0: A({ tipo: 'condicaoOponente', condicao: 'envenenado' }),
    1: A({ tipo: 'revelarFundoDano', cartas: 7, nomeAtaque: 'Bug Out', por: 50 }) } },
  'me06-059': { ataques: {
    0: A({ tipo: 'condicaoOponente', condicao: 'envenenado', contadoresVeneno: 4 }),
    1: A({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'basico' }) } },
  'me06-060': { ataques: {
    0: A({ tipo: 'revelarTopoOponenteBanco', n: 5 }),
    1: A({ tipo: 'contadoresUmOponente', n: 5 }) } },
  'me06-061': { ataques: { 0: A({ tipo: 'moedaDanoExtra', n: 20 }) } },
  'me06-062': { ataques: { 0: A({ tipo: 'moedaDescartarEnergiaOponente' }) } },
  'me06-063': { ataques: { 0: A(buscar(2,
    { energiaBasicaTipos: ['Darkness'] }, 'anexarSi')) } },
  'me06-065': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'contadoresAtivoOponente', n: 20, subtraiBase: true }) } },
  'me06-067': { ataques: {
    0: A({ tipo: 'danoExtraPor', fonte: 'seusPokemon', n: 20, subtraiBase: true }),
    1: A({ tipo: 'naoPodeUsarProximoTurno' }) } },
  'me06-068': { ataques: { 0: A({ tipo: 'descartarCartaAleatoriaMaoOponente' }) } },
  'me06-069': { ataques: {
    0: A({ tipo: 'danoExtraPor', fonte: 'bancoOponente', n: 70, subtraiBase: true }),
    1: A({ tipo: 'condicaoOponente', condicao: 'confuso' }) } },
  'me06-070': { ataques: { 0: A(buscar(2, { categoria: 'Pokemon', basico: true }, 'banco')) } },
  'me06-071': { ataques: { 1: A({ tipo: 'moedasDanoExtra', moedas: 2, n: 150, ambasCaras: true }) } },
  'me06-072': { ataques: { 0: A({ tipo: 'trocarBancoOponente', danoNovoAtivo: 40 }) } },
  'me06-073': { ataques: { 0: A({ tipo: 'efeitoDefensivoSi', efeito: 'reduzDano', n: 30 }) } },
  'me06-074': { ataques: { 0: A({ tipo: 'moedasDanoExtra', moedas: 2, n: 70, subtraiBase: true }) } },
  // Beat Scales: mesma codificação da arte mep-114 (L2) — topo
  // inteiro no modal, alvo Dragão um a um, sem Dragão não pega nada.
  'me06-075': { habilidades: [hab('ativada',
    [{ tipo: 'olharTopoAnexarEnergias', n: 6,
       tipoPokemonAlvo: 'Dragon' }])] },
  'me06-076': { ataques: { 1: A({ tipo: 'danoBanco', n: 30 }) } },
  'me06-077': { ataques: { 0: A({ tipo: 'danoPorContador', n: 10 }) } },
  'me06-078': { ataques: { 0: A({ tipo: 'curarSiMesmo', n: 20 }) } },
  'me06-079': { habilidades: [hab('ativada',
    [{ tipo: 'olharTopo', n: 6, filtro: { energia: true }, max: 1,
       destino: 'mao', resto: 'fundo' }], { condicao: 'ativo' })] },
  // Azurill: a TCGdex classifica como Habilidade, mas na carta é um
  // ataque de custo Incolor (conferido na imagem oficial da carta).
  'me06-080': { ataques: { 0: A(buscar(1, { energia: true }, 'anexarBancoEscolhido')) } },
  'me06-081': { ataques: { 0: A({ tipo: 'trocarSiBanco' }) } },
  'me06-082': { habilidades: [passiva('semRecuoBasicos')] },
  'me06-083': { ataques: { 0: A({ tipo: 'revelarMaoTiposDano', n: 30 }) } },
  'me06-084': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'energiaFogoEletricoSeus', n: 50, subtraiBase: true }) },
    habilidades: [hab('aoJogarBanco',
      [{ tipo: 'olharTopo', n: 4, filtro: { energiaBasica: true }, max: 1,
         destino: 'anexarSi', resto: 'fundo' }])] },
  'me06-085': { ataques: { 0: A({ tipo: 'comprarAte', n: 6, opcional: true }) },
    habilidades: [passiva('ignorarIncolorIncarnate')] },
  'me06-086': { ataques: { 0: A({ tipo: 'moedaSemEfeito' }) } },
  'me06-087': { ataques: { 0: A({ tipo: 'impedirRecuoDefensor' }) } },
  'me06-088': { ataques: { 0: A(buscar(2, {}, 'mao')) },
    habilidades: [hab('naMao', [], { condicao: 'megaExIncolorEmJogo' })] },
  // Treinadores/Energias me06 (textos: Limitless/Bulbapedia/Pokémon.com)
  'me06-089': { treinador: A(buscar(3,
    { categoria: 'Trainer', trainerTypes: ['Supporter', 'Stadium'] }, 'mao')) },
  'me06-090': { treinador: A(buscar(2,
    { energiaBasicaTipos: ['Fire', 'Lightning'], umDeCada: true }, 'mao')) },
  'me06-091': { ferramenta: { reducaoDano: { n: 60, contraMegaEx: true, seNaoForMegaEx: true } } },
  'me06-092': { treinador: A({ tipo: 'comprar', n: 2 },
    { tipo: 'comprarSePremiosOponenteAte', maxPremios: 3, n: 2 }) },
  'me06-093': { treinador: A({ tipo: 'curarTodos', n: 50 }) },
  'me06-094': { treinador: { acoes: [], metadePar: 'me06-095',
    passiva: 'evolucoesSemHabilidades' } },
  'me06-095': { treinador: { acoes: [], metadePar: 'me06-094',
    passiva: 'evolucoesSemHabilidades' } },
  'me06-096': { treinador: { acoes: [], metadePar: 'me06-097',
    passiva: 'premioMenosIncolor' } },
  'me06-097': { treinador: { acoes: [], metadePar: 'me06-096',
    passiva: 'premioMenosIncolor' } },
  'me06-098': { treinador: { acoes: [], metadePar: 'me06-099',
    passiva: 'curaDobrada' } },
  'me06-099': { treinador: { acoes: [], metadePar: 'me06-098',
    passiva: 'curaDobrada' } },
  'me06-100': { ferramenta: { ataque: A(
    { tipo: 'anexarEnergiaCap', ferramentaId: 'me06-100' }) } },
  'me06-101': { treinador: A({ tipo: 'curarAtivoPorDescarte', n: 30, cartaId: 'me06-101' }) },
  'me06-102': { treinador: { acoes: [{ tipo: 'comprar', n: 2 }],
    voltaParaMaoSeEstadioLendario: true } },
  'me06-103': { treinador: A({ tipo: 'trocarAtivoProprioMoverEnergia' }) },
  'me06-129': { treinador: A({ tipo: 'trocarAtivoOponenteMoeda' }) },
  'me06-132': { energia: { tipo: 'Water', imuneCondicoes: true } },
  'me06-133': { energia: { tipo: 'Grass', hpExtra: 20 } },
  'me06-134': { energia: { tipo: 'Fire', voltaParaMaoAoDescartarNoAtaque: true } },

  // ---------------- me05 Escuridão Absoluta ----------------
  'me05-001': { ataques: { 0: A({ tipo: 'olharTopo', n: 6,
    filtro: { categoria: 'Pokemon' }, destino: 'mao', resto: 'embaralhar' }) } },
  'me05-002': { ataques: { 0: A({ tipo: 'moedaCondicao', condicao: 'paralisado' }) } },
  'me05-003': { ataques: { 0: A({ tipo: 'danoSiMesmo', n: 10 }) } },
  'me05-004': { ataques: {
    0: A({ tipo: 'danoExtraSe', condicao: 'curouNesteTurno', n: 200 }),
    1: A({ tipo: 'efeitoDefensivoSi', efeito: 'reduzDano', n: 50 }) } },
  'me05-005': { ataques: { 0: A({ tipo: 'contadoresAtivoOponente', n: 1 }) },
    habilidades: [passiva('previneEfeitosAtaqueHabilidade')] },
  'me05-006': { ataques: { 0: A({ tipo: 'contadoresTodosOponenteSe',
      condicao: 'hideSneakDescarte6', n: 4 }) },
    habilidades: [passiva('previneEfeitosAtaqueHabilidade')] },
  'me05-007': { ataques: {
    0: A({ tipo: 'condicaoOponente', condicao: 'queimado' }),
    1: A({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'queimado' }) } },
  'me05-008': { ataques: {
    0: A({ tipo: 'olharTopo', n: 9, filtro: { categoria: 'Pokemon' },
           destino: 'banco', bancoQualquer: true, resto: 'embaralhar' }),
    1: A({ tipo: 'condicoesOponente', condicoes: ['queimado', 'confuso'] }) } },
  'me05-009': { ataques: { 0: A({ tipo: 'descartarTopoOponente', n: 1 }),
    1: A({ tipo: 'revelarFundoDano', cartas: 7, nomeAtaque: 'Bug Out', por: 50 }) } },
  'me05-010': { ataques: { 0: A({ tipo: 'descartarTopoOponente', n: 2 }),
    1: A({ tipo: 'danoSiMesmo', n: 30 }) } },
  'me05-011': { ataques: { 0: A({ tipo: 'moedaSemEfeito' }) } },
  'me05-012': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'bancoComEnergiaFogo', n: 40 }) } },
  'me05-014': { ataques: { 0: A({ tipo: 'danoUmOponente', n: 30, porEnergiaTipo: 'energiaTipoSi:Water' }) } },
  'me05-016': { ataques: { 1: A({ tipo: 'condicaoSi', condicao: 'adormecido' }) } },
  'me05-017': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'bancoAntique', n: 30 }) } },
  'me05-020': { ataques: { 0: A({ tipo: 'embaralharSiNoDeck' }) },
    habilidades: [hab('aoEvoluir', [{ tipo: 'curarUmSeu', tudo: true }])] },
  'me05-021': { ataques: { 0: A({ tipo: 'curarSiMesmo', n: 20 }) } },
  'me05-022': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'premiosOponenteExatamente1', n: 200 }) } },
  'me05-023': { ataques: { 0: A({ tipo: 'comprar', n: 1 }) } },
  'me05-024': { ataques: {
    0: A({ tipo: 'efeitoDefensivoSi', efeito: 'previneDano', de: 'evolucao' }),
    1: A({ tipo: 'ignorarEfeitosDefensor' }) } },
  'me05-026': { ataques: {
    0: A({ tipo: 'danoUmOponente', n: 50 }),
    1: A({ tipo: 'semEfeitoSemEnergia', energiaId: 'me05-084' }) } },
  'me05-027': { ataques: {
    // Thunderous Fist: fonte genérica, igual à arte mep-089 (L2).
    0: A({ tipo: 'danoExtraPor', fonte: 'energiaTipoSi:Lightning', n: 60, subtraiBase: true }),
    1: A({ tipo: 'trocarSiBanco' }) } },
  'me05-028': { ataques: { 0: A({ tipo: 'danoSiMesmo', n: 30 }) },
    habilidades: [passiva('cordaFoton')] },
  'me05-029': { ataques: { 0: A({ tipo: 'descartarMaoPropria' }) } },
  'me05-030': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'maoVazia', n: 160 }) } },
  'me05-031': { ataques: { 0: A({ tipo: 'efeitoDefensivoSi', efeito: 'contraDano', n: 120 }) } },
  'me05-032': { ataques: {
    0: A({ tipo: 'descartarDefensorAtrasado' }),
    1: A({ tipo: 'moedaCondicao', condicao: 'paralisado' }) } },
  'me05-033': { habilidades: [passiva('previneEfeitosAtaqueHabilidade')] },
  'me05-034': { ataques: { 0: A(buscar(1, {}, 'mao')) },
    habilidades: [passiva('previneEfeitosAtaqueHabilidade')] },
  'me05-035': { ataques: { 0: A({ tipo: 'quadruplicarContadoresSe',
    condicao: 'hideSneakDescarte13' }) } },
  'me05-037': { ataques: { 0: A(buscar(3, { nomeIgualOrigem: true }, 'banco', { bancoQualquer: true })) } },
  'me05-038': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'recuoAtivoOponente', n: 50 }) },
    habilidades: [passiva('recuoOponenteMais1')] },
  'me05-039': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'hideSneakDescarte4', n: 140 }) } },
  'me05-040': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'recuoAtivoOponente', n: 30, subtraiBase: true }) } },
  'me05-041': { ataques: { 0: A({ tipo: 'contadoresUmOponente', n: 5, banco: true }) },
    habilidades: [passiva('corpoDuravel')] },
  'me05-044': { ataques: { 0: A({ tipo: 'trocarAtivoOponente' }) } },
  'me05-045': { ataques: { 0: A({ tipo: 'danoExtraProximoTurnoSi', n: 150 }) },
    habilidades: [hab('ativada', [{ tipo: 'moedaDescartarEnergiaOponente' }],
      { condicao: 'ativo' })] },
  'me05-046': { ataques: { 0: A(buscar(2, { categoria: 'Pokemon', basico: true }, 'banco')) } },
  'me05-047': { ataques: {
    0: A({ tipo: 'danoExtraSe', condicao: 'ativoOponenteEvolucao', n: 30 }),
    1: A({ tipo: 'descartarEnergiaSi', todos: true }) } },
  'me05-048': { ataques: {
    0: A({ tipo: 'danoExtraSe', condicao: 'bancoComDano', n: 110 }),
    1: A({ tipo: 'nocauteSeCondicao' }) } },
  'me05-050': { ataques: { 0: A({ tipo: 'danoUmOponente', n: 70, comEnergiaEspecial: true }) } },
  'me05-051': { ataques: { 0: A(buscar(1,
    { categoria: 'Trainer', trainerTypes: ['Item'] }, 'mao')) } },
  'me05-052': { ataques: {
    0: A({ tipo: 'condicaoOponente', condicao: 'confuso' }),
    1: A({ tipo: 'semEfeitoSe', condicao: 'ativoOponenteConfusoInvertido' }) } },
  'me05-054': { ataques: { 0: A({ tipo: 'copiarAtaqueOponente' }) } },
  'me05-055': { ataques: {
    0: A({ tipo: 'embaralharMaoComprarSi', n: 6 }),
    1: A({ tipo: 'danoPorContador', n: 40 }) } },
  'me05-056': { ataques: {
    0: A({ tipo: 'danoBancoProprio', n: 30 }),
    1: A({ tipo: 'danoExtraSe', condicao: 'bancoComEnergiaSombriaEspecial', n: 70 }) } },
  'me05-058': { ataques: { 1: A({ tipo: 'danoExtraRecebidoDefensorSi', n: 100 }) } },
  'me05-059': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'doisContadoresOuMais', n: 90 },
    { tipo: 'ignorarFraqueza' }) } },
  'me05-060': { ataques: { 0: A({ tipo: 'descartarEnergiaMaoDano',
    tipoEnergia: 'Metal', max: 2, danoPor: 40 }) } },
  'me05-061': { ataques: { 0: A({ tipo: 'descartarEnergiaDefensor' }) } },
  'me05-062': { habilidades: [passiva('baluarteAntigo')] },
  'me05-063': { ataques: { 0: A({ tipo: 'danoExtraSe', condicao: 'ativoOponenteMetal', n: 30 }) } },
  'me05-064': { ataques: { 1: A({ tipo: 'efeitoDefensivoSi',
    efeito: 'reduzDanoDeEvolucao', n: 100 }) } },
  'me05-065': { ataques: {
    0: A({ tipo: 'descartarTopoOponente', n: 2 }),
    1: A({ tipo: 'danoExtraSe', condicao: 'energiaExtra2', n: 130 }) } },
  'me05-066': { ataques: { 0: A({ tipo: 'moedasDanoExtra', moedas: 2, n: 10, subtraiBase: true }) } },
  'me05-067': { ataques: { 0: A({ tipo: 'moedaSemEfeitoOuDefensivo' }) } },
  'me05-068': { ataques: { 0: A({ tipo: 'danoExtraPor', fonte: 'bancosAmbos', n: 20 }) },
    habilidades: [hab('ativada', [{ tipo: 'comprar', n: 1 }])] },
  'me05-070': { ataques: { 0: A({ tipo: 'descartarEnergiaSi', n: 1 }) },
    habilidades: [hab('ativada',
      [buscar(1, { categoria: 'Trainer', trainerTypes: ['Supporter'] }, 'mao')],
      { condicao: 'maoVazia' })] },
  'me05-071': { ataques: { 0: A({ tipo: 'moedasBuscarBanco' }) } },
  'me05-072': { fossil: true, habilidades: [passiva('armaduraProtetora')] },
  'me05-073': { fossil: true, habilidades: [passiva('contraAtaque3')] },
  'me05-074': { ferramenta: { revirarMoedas: true } },
  'me05-075': { treinador: A({ tipo: 'condicaoAmbosAtivosSeNaoTipo',
    tipoPokemon: 'Darkness', condicao: 'confuso' }) },
  'me05-076': { treinador: { ativavel: true, acoes: [
    // Fossil Quarry: Item "Antique" direto p/ o Banco (fóssil em
    // campo é Básico; fora de jogo é Item — v0.16.2).
    buscar(2, { categoria: 'Trainer', trainerTypes: ['Item'],
      nomeContem: 'Antique' }, 'banco', { bancoQualquer: true })] } },
  'me05-077': { treinador: { condicaoUso: 'ultimaCartaMao', acoes: [
    { tipo: 'efeitoJogador', efeito: 'danoExtraSemCaixaRegras', n: 80 }] } },
  'me05-078': { treinador: A({ tipo: 'descartarMaoComprarPor', max: 2, por: 3 }) },
  'me05-079': { treinador: A({ tipo: 'comprarPorMegaExOponente' }) },
  'me05-080': { treinador: { terminaTurno: true, acoes: [
    buscar(4, { energiaBasicaTipos: ['Water'] }, 'anexarEscolhido')] } },
  'me05-081': { treinador: { condicaoUso: 'koUltimoTurnoOponente',
    acoes: [{ tipo: 'descartarEnergiaPokemonOponente' }] } },
  'me05-082': { ferramenta: { contraDanoSeDanoMinimo: { minimo: 240, contadores: 12 } } },
  'me05-083': { energia: { tipo: 'Darkness', previneDanoNoBanco: true } },
  'me05-084': { energia: { tipo: 'Lightning', danoExtraAtivo: 20 } },
  'me05-104': { ferramenta: { danoExtraContraEx: 30 } },
  'me05-105': { treinador: A({ tipo: 'moedaDescartarEnergiaPokemonOponente' }) },
  'me05-107': { treinador: A({ tipo: 'moverEnergiaBasica' }) },
  'me05-110': { treinador: A({ tipo: 'efeitoJogador', efeito: 'reduzDanoTipo',
    tipoPokemon: 'Metal', n: 30, duracao: 'proximoTurnoOponente' }) },
};

// Artes alternativas: mesma assinatura (nome/ataques/habilidades/efeito)
// = mesma definição. Estádios lendários 094/095 etc. têm definições
// próprias (metadePar cruzado), por isso não entram na duplicação.
const assinatura = (c) => JSON.stringify([c.name, c.attacks || null,
  c.abilities || null, c.effect || null]);
const porAssinatura = new Map();
for (const [id, def] of Object.entries(BASE)) {
  if (cards[id]) porAssinatura.set(assinatura(cards[id]), def);
}
const efeitos = {
  _comentario: 'Comportamento estruturado ligado ao ID permanente da carta (nunca ao texto traduzido). Gerado por tools/gerar-efeitos.mjs — suporte completo me06 (Reinado Delta) e me05 (Escuridão Absoluta). Ataques indexados pela posição na carta. Carta/ataque com texto e sem definição é marcado como não suportado, nunca funciona inventado.',
};
for (const c of Object.values(cards)) {
  if (!['me06', 'me05'].includes(c.setId)) continue;
  const def = BASE[c.id] || porAssinatura.get(assinatura(c));
  if (def) efeitos[c.id] = def;
}
writeFileSync(new URL('../jogo/data/efeitos.json', import.meta.url),
  JSON.stringify(efeitos, null, 1) + '\n');
console.log('efeitos.json gerado:', Object.keys(efeitos).length - 1, 'cartas com definição');
