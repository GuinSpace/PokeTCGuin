// IA oponente: baixa Básicos, evolui, usa Treinadores só quando úteis,
// distribui a Energia do turno com um plano (custo e tipo de cada ataque,
// Ativo pronto não recebe mais, banco é preparado, Ativo condenado não
// recebe investimento), recua quando vale e ataca buscando nocaute e
// Fraqueza. Usa só a API pública do motor de batalha.
//
// aiNextAction executa UMA ação por vez e descreve o que fez, para a
// interface mostrar o turno do oponente passo a passo, com pausa entre
// as ações. aiTakeTurn é o atalho que joga o turno inteiro de uma vez
// (testes e IA contra IA). aiResolvePending promove o melhor substituto.
import {
  playBasic, attachEnergy, playTrainer, retreat, attack, endTurn, evolve,
  canEvolveOnto, isFirstPlayerFirstTurn,
  cardDef, isBasicPokemon, isBasicEnergyId, canPayCost, attackCost,
  attackPartialInfo, trainerSupported, remainingHp, resolvePending,
  custoDescartarMaoTreinador,
  effectDef, searchCandidates, energyTypeOf, useAbility, abilityUsable,
  useAbilityFromHand, useStadium, stadiumUsable, estimarDanoAtaque,
  attackBlockReason, retreatCost, isMegaEx, habilidadesDef, allPokemon,
  ataquesDisponiveis, ferramentasDe, ataqueDef, limiteBanco, temMarcador,
  beneficioAnexarEnergiaDescarte, autoNocauteValeAPena, hasRuleBox, isEx,
  candidatosAlternativas, treinadorSemAlvoEvolucao,
  treinadorSemAlvoDescarte, treinadorSemAlvoCura, ehPokemonForaDeJogo,
} from './battle.js';
import { canonicalEnergyType } from './energy.js';

const INUTIL = -999;

// Pilotagem por dificuldade (v0.11): o deck muda por faixa e a
// pilotagem acompanha. Fácil joga simples (só Treinador óbvio, às
// vezes escolhe o ataque mais fraco, não recua por cálculo fino);
// Médio usa quase tudo; Difícil/Experiente/Lendário pilotam cheio
// (plano de Energia, mira nocaute/Fraqueza, guarda recurso pelo
// limiar de utilidade já existente). Nivelado pilota como Médio.
// v0.13.3: recuar/trocar p/ atacar vale em toda dificuldade — o
// Fácil só erra essa decisão às vezes (erroRecuo, 1 sorteio/turno),
// como já errava a escolha do ataque; recuo fino (Ativo condenado
// etc.) continua fora do Fácil (recuo: false).
export const PILOTAGEM = {
  facil: { treinadorMin: 62, erroAtaque: 0.35, erroRecuo: 0.35, recuo: false, habilidade: false },
  medio: { treinadorMin: 45, erroAtaque: 0.12, erroRecuo: 0, recuo: true, habilidade: true },
  dificil: { treinadorMin: 0, erroAtaque: 0, erroRecuo: 0, recuo: true, habilidade: true },
  experiente: { treinadorMin: 0, erroAtaque: 0, erroRecuo: 0, recuo: true, habilidade: true },
  lendario: { treinadorMin: 0, erroAtaque: 0, erroRecuo: 0, recuo: true, habilidade: true },
  nivelado: { treinadorMin: 45, erroAtaque: 0.12, erroRecuo: 0, recuo: true, habilidade: true },
};
const pilotagemDe = (opcoes) =>
  PILOTAGEM[opcoes?.dificuldade] || PILOTAGEM.dificil;

function donoDeInst(state, inst) {
  return state.jogadores.findIndex((p) => allPokemon(p).includes(inst));
}
function tipoDoPokemon(def) {
  return canonicalEnergyType((def?.types || [])[0]);
}
function parseDamage(damage) {
  if (typeof damage === 'number') return damage;
  const m = String(damage ?? '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function acoesDoAtaque(state, inst, idx) {
  if (idx === -1) {
    const fid = ferramentasDe(inst).find((f) =>
      effectDef(state, f)?.ferramenta?.ataque);
    return fid ? effectDef(state, fid)?.ferramenta?.ataque?.acoes || [] : [];
  }
  const disponivel = ataquesDisponiveis(state, inst)
    .find((a) => a.atkIdx === idx);
  if (!disponivel) return [];
  return effectDef(state, disponivel.cartaId)
    ?.ataques?.[String(disponivel.indiceCarta)]?.acoes || [];
}
// Quantas Energias ainda faltam para pagar o custo (tipo importa: uma
// Energia de Fogo não paga custo de Grama, só ocupa espaço Incolor).
function faltamParaCusto(tiposAnexados, custo) {
  const pool = [...tiposAnexados];
  let faltamEspecificas = 0;
  for (const c of custo) {
    if (c === 'Colorless') continue;
    const idx = pool.indexOf(c);
    if (idx >= 0) pool.splice(idx, 1);
    else faltamEspecificas++;
  }
  const incolores = custo.filter((c) => c === 'Colorless').length;
  return faltamEspecificas + Math.max(0, incolores - pool.length);
}
function especificasQueFaltam(tiposAnexados, custo) {
  const pool = [...tiposAnexados];
  const faltam = [];
  for (const c of custo) {
    if (c === 'Colorless') continue;
    const idx = pool.indexOf(c);
    if (idx >= 0) pool.splice(idx, 1);
    else faltam.push(c);
  }
  return faltam;
}
// Dano estimado corrigido p/ Pokémon no Banco: ataque que escala
// com a Energia dos dois Ativos (Myriad Leaf Shower do Ogerpon) é
// estimado pelo motor com a Energia do Ativo atual; se quem ataca
// é o do Banco (depois do recuo), a Energia que conta é a dele.
// Sem isso o substituto pronto valia bem menos do que bate de
// verdade e a IA não recuava p/ ele (v0.13.3).
function danoEstimado(state, i, inst, idx) {
  let dano = estimarDanoAtaque(state, i, inst, idx);
  const p = state.jogadores[i];
  if (p?.ativo && inst !== p.ativo) {
    for (const acao of acoesDoAtaque(state, inst, idx)) {
      if (acao.tipo === 'danoExtraPor' &&
          acao.fonte === 'energiaAtivosAmbos') {
        dano += (inst.energias.length - p.ativo.energias.length) * acao.n;
      }
    }
  }
  return dano;
}
// Maior dano pagável agora (estimativa simples, sem recursão): ameaça
// que um Pokémon representa para o Ativo adversário no próximo turno.
function danoPagavelMaximo(state, inst, alvo) {
  const def = cardDef(state, inst.id);
  let melhor = 0;
  (def?.attacks || []).forEach((atk, idx) => {
    if (!canPayCost(inst.energias, attackCost(state, inst, idx))) return;
    // Ataque parcial (efeito não suportado): só o dano base conta.
    let dano = danoEstimado(state, donoDeInst(state, inst), inst, idx);
    const tipo = tipoDoPokemon(def);
    const defAlvo = alvo ? cardDef(state, alvo.id) : null;
    if (defAlvo?.weaknesses?.some((w) => canonicalEnergyType(w.type) === tipo)) dano *= 2;
    if (defAlvo?.resistances?.some((w) => canonicalEnergyType(w.type) === tipo)) {
      dano = Math.max(0, dano - 30);
    }
    melhor = Math.max(melhor, dano);
  });
  return melhor;
}

// Valor aproximado do melhor ataque de uma carta (p/ ataque que copia
// o ataque da carta do topo do deck): dano base mais o valor dos
// efeitos de dano no Banco/contadores, sem inventar efeito nenhum.
function melhorDanoCarta(state, id) {
  const def = cardDef(state, id);
  if (!def?.attacks?.length) return 0;
  let melhor = 0;
  def.attacks.forEach((atk, idx) => {
    let valor = parseDamage(atk.damage);
    for (const acao of effectDef(state, id)?.ataques?.[String(idx)]
        ?.acoes || []) {
      if (acao.tipo === 'danoBanco' || acao.tipo === 'danoUmOponente' ||
          acao.tipo === 'danoDoisOponente') {
        valor += acao.n * 0.6 * Math.min(acao.quantidade || 1, 2);
      } else if (acao.tipo === 'contadoresUmOponente') {
        valor += acao.n * 6;
      } else if (acao.tipo === 'descartarEnergiasDanoBancoExOponente') {
        valor += acao.n * 0.4;
      } else if (acao.tipo === 'danoSiMesmo') {
        valor -= acao.n * 0.5;
      } else if (acao.tipo === 'condicoesOponente') {
        valor += 30;
      }
    }
    melhor = Math.max(melhor, valor);
  });
  return melhor;
}
// Dano esperado de copiar o ataque do topo do próprio deck: se a IA
// acabou de colocar uma carta conhecida no topo neste turno (Estádio
// mão→topo), vale aquela carta; senão, a média pela composição do
// deck restante (carta sem Caixa de Regras com ataque vale o melhor
// ataque dela, o resto vale 0 — é o que o efeito de fato faz).
function danoCopiadoTopoEsperado(state, i, inst) {
  const p = state.jogadores[i];
  const conhecido = state._aiTopoConhecido;
  if (conhecido?.jogador === i &&
      conhecido.contagem === state.contagemTurnos &&
      p.ativo === inst && p.deck[0] === conhecido.carta) {
    return melhorDanoCarta(state, conhecido.carta);
  }
  const soma = p.deck.reduce((s, id) => {
    const def = cardDef(state, id);
    const vale = def?.category === 'Pokemon' && !hasRuleBox(state, id) &&
      def.attacks?.length;
    return s + (vale ? melhorDanoCarta(state, id) : 0);
  }, 0);
  let esperado = p.deck.length ? soma / p.deck.length : 0;
  // Com Estádio mão→topo em jogo e ainda não usado neste turno, o
  // alvo pode vir da mão (é o combo Academy + Seek Inspiration):
  // sem isso o ataque valia zero quando o deck não tinha alvo e a
  // IA nem anexava Energia p/ destravá-lo.
  const effEstadio = state.estadio &&
    effectDef(state, state.estadio)?.treinador;
  if (state.jogadorAtual === i &&
      p.estadioUsadoContagem !== state.contagemTurnos &&
      (effEstadio?.acoes || [])
        .some((a) => a.tipo === 'colocarCartaMaoTopoDeck')) {
    const candidato = Math.max(0, ...p.mao.map((id) => {
      const def = cardDef(state, id);
      return def?.category === 'Pokemon' && !hasRuleBox(state, id)
        ? melhorDanoCarta(state, id) : 0;
    }));
    esperado = Math.max(esperado, candidato * 0.85);
  }
  return esperado;
}

// Valor de um ataque neste momento: dano esperado (Fraqueza/Resistência,
// moeda pela metade, contadores), bônus de nocaute e valor dos efeitos.
// Ataque de efeito sem alvo (busca vazia, cura com HP cheio, troca sem
// banco...) vale INUTIL: a IA não usa.
function attackScore(state, i, inst, ataqueIndex) {
  const def = cardDef(state, inst.id);
  const atk = ataqueDef(state, inst, ataqueIndex);
  if (!atk) return INUTIL;
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  const acoes = acoesDoAtaque(state, inst, ataqueIndex);
  // Ataque parcial (efeito não suportado): vale só o dano base; se nem
  // dano tem, não vale gastar o turno (a IA não usa, sem inventar efeito).
  const parcial = attackPartialInfo(state, inst, ataqueIndex);
  if (parcial && !parcial.danoBase) return INUTIL;
  let dano = danoEstimado(state, i, inst, ataqueIndex);
  let valor = 0;
  for (const acao of acoes) {
    switch (acao.tipo) {
      case 'moedaDanoExtra': dano += acao.n / 2; break;
      case 'danoPorContador': dano += Math.floor(inst.dano / 10) * acao.n; break;
      case 'danoBanco':
        if (opp.banco.length) {
          valor += acao.n * 0.8;
          if (opp.banco.some((b) => remainingHp(state, b) <= acao.n)) valor += 150;
        }
        break;
      case 'danoBancoSeEstadioLendario':
        if (state.estadio && /legendary|lenda/i.test(cardDef(state, state.estadio)?.name || '')) {
          valor += acao.n * opp.banco.length * 0.8;
        }
        break;
      case 'revelarFundoDano': {
        // Esperado: cópias com o ataque ainda no deck, revelando o fundo.
        const copias = p.deck.filter((id) =>
          cardDef(state, id)?.attacks?.some((a) => a.name === acao.nomeAtaque)).length;
        dano = p.deck.length
          ? acao.por * Math.min(acao.cartas, p.deck.length) * copias / p.deck.length
          : 0;
        valor -= 15; // descarta o resto do fundo do deck
        if (p.deck.length <= acao.cartas + 2) valor -= 90; // risco de deck vazio
        break;
      }
      case 'comprar':
      case 'comprarSePremiosOponenteAte': {
        const vale = acao.tipo === 'comprar' || opp.premios.length <= acao.maxPremios;
        if (vale) valor += p.deck.length > acao.n ? acao.n * 14 : acao.n * 4;
        break;
      }
      case 'buscarNoDeck':
      case 'buscarAlternativas': {
        // Alternativas (Brock): vale pelo maior grupo alcançável.
        const candidatos = acao.tipo === 'buscarAlternativas'
          ? candidatosAlternativas(state, i, acao, inst.id).uniao
          : searchCandidates(state, i, acao.filtro || {}, inst.id, inst);
        if (!candidatos.length) return INUTIL;
        if (acao.destino === 'banco' && p.banco.length >= limiteBanco(state, i)) return INUTIL;
        const porCarta = acao.destino === 'banco' ? 20 : 13;
        const maximo = acao.tipo === 'buscarAlternativas'
          ? Math.max(...acao.alternativas.map((a) => a.max)) : acao.max;
        valor += Math.min(maximo, candidatos.length) * porCarta;
        break;
      }
      case 'curarSiMesmo': {
        const cura = Math.min(acao.n, inst.dano);
        if (!cura && !dano) return INUTIL; // Nap com HP cheio
        valor += cura * 0.7;
        break;
      }
      case 'danoSiMesmo': valor -= acao.n * 0.5; break;
      case 'condicaoOponente': {
        if (opp.ativo?.condicoes?.[acao.condicao]) { valor -= 10; break; }
        valor += { queimado: 18, envenenado: 12, paralisado: 35, adormecido: 30, confuso: 20 }[acao.condicao] ?? 10;
        break;
      }
      case 'moedaDescartarEnergiaOponente':
        valor += opp.ativo?.energias.length ? 16 : -5;
        break;
      case 'trocarAtivoOponente': {
        if (!opp.banco.length) return INUTIL;
        const ativoPronto = opp.ativo && danoPagavelMaximo(state, opp.ativo, inst) > 0;
        const bancoPronto = opp.banco.some((b) => danoPagavelMaximo(state, b, inst) > 0);
        valor += 25 + (opp.ativo?.energias.length || 0) * 8 + (ativoPronto ? 25 : 0);
        // Não traga um atacante pronto do banco no lugar de um Ativo parado,
        // nem salve um Ativo adversário prestes a ser nocauteado.
        if (bancoPronto && !ativoPronto) valor -= 55;
        if (opp.ativo && remainingHp(state, opp.ativo) <= 40) valor -= 35;
        break;
      }
      case 'voltarParaMao':
        if (!p.banco.length) return INUTIL; // sem substituto, perde a partida
        valor += inst.dano >= 40 ? 35 : 5;
        break;
      case 'embaralharMaoComprarCada':
        valor += (acao.n - p.mao.length) * 16 - Math.max(0, opp.mao.length - acao.n) * 6;
        break;
      case 'naoPodeUsarProximoTurno': valor -= 12; break;
      case 'danoExtraSe': case 'danoExtraPor': case 'moedasDanoExtra':
        break; // já entra na estimativa de dano
      case 'danoUmOponente': {
        const alvos = allPokemon(opp);
        if (!alvos.length) return INUTIL;
        valor += acao.n * 0.9;
        if (alvos.some((b) => remainingHp(state, b) <= acao.n)) valor += 200;
        break;
      }
      case 'contadoresUmOponente': case 'contadoresAtivoOponente':
        valor += acao.n * 9; break;
      case 'contadoresTodosOponenteSe':
        valor += acao.n * 9 * allPokemon(opp).length; break;
      case 'quadruplicarContadoresSe':
        valor += allPokemon(opp).some((b) => b.dano >= 30) ? 120 : 0; break;
      case 'condicoesOponente': valor += 45; break;
      case 'moedaCondicao': valor += 16; break;
      case 'moedaEscolherCondicao':
      case 'moedaEscolherCondicaoEntre':
      case 'moedasEnergiaDefensorEscolherCondicao': {
        // A IA escolhe a Condição que o Defensor ainda não tem
        // (motor): vale pela melhor disponível, não pela fixa.
        const lista = acao.tipo === 'moedaEscolherCondicaoEntre'
          ? acao.condicoes
          : acao.tipo === 'moedasEnergiaDefensorEscolherCondicao'
            ? ['adormecido', 'confuso', 'envenenado']
            : ['envenenado', 'queimado', 'adormecido', 'paralisado',
              'confuso'];
        const valores = { paralisado: 35, confuso: 20, adormecido: 30,
          queimado: 18, envenenado: 12 };
        const melhor = Math.max(0, ...lista
          .filter((c) => !opp.ativo?.condicoes?.[c])
          .map((c) => valores[c] ?? 10));
        const chance = acao.tipo ===
            'moedasEnergiaDefensorEscolherCondicao'
          ? (opp.ativo?.energias.length
            ? 1 - 0.5 ** opp.ativo.energias.length : 0)
          : 0.5;
        valor += melhor * chance;
        break;
      }
      case 'opcionalContadoresSiDano': {
        // Onda Ando: dano pelo que a IA de fato coloca (teto sem
        // se nocautear, só o necessário p/ KO), custo em HP próprio.
        const seguro = Math.max(0,
          Math.floor((remainingHp(state, inst) - 1) / 10));
        const necessario = opp.ativo && acao.porCarta
          ? Math.ceil(remainingHp(state, opp.ativo) / acao.porCarta)
          : acao.max;
        const colocados = Math.min(acao.max, seguro,
          necessario <= seguro ? necessario : seguro);
        if (!colocados) return INUTIL;
        dano = colocados * acao.porCarta;
        valor -= colocados * 10 * 0.5;
        break;
      }
      case 'descartarBasicasTipoOuTipoDano': {
        const contagens = acao.tipos.map((t) => inst.energias
          .filter((e) => isBasicEnergyId(e.id) && e.tipo === t).length);
        const descartadas = Math.max(0, ...contagens);
        if (!descartadas) return INUTIL;
        dano = descartadas * acao.porCarta;
        valor -= descartadas * 14;
        break;
      }
      case 'impedirAtaqueDefensor': valor += 55; break;
      case 'impedirRecuoDefensor': valor += 18; break;
      case 'efeitoDefensivoSi': case 'moedaEfeitoDefensivoSi':
        valor += acao.efeito === 'previneDanoEfeitos' ? 40 : 28; break;
      case 'descartarEnergiaSi':
        valor -= (acao.todos ? inst.energias.length : acao.n || 1) * 14; break;
      case 'descartarEnergiaDefensor':
        valor += opp.ativo?.energias.length ? 30 : -5; break;
      case 'trocarBancoOponente': valor += 35; break;
      case 'trocarSiBanco':
        if (!p.banco.length) return INUTIL;
        valor += inst.dano >= 50 ? 30 : 4; break;
      case 'embaralharSiNoDeck':
        if (!p.banco.length) return INUTIL;
        valor += inst.dano >= 60 ? 35 : 2; break;
      case 'olharTopo': valor += 30; break;
      case 'descartarTopoOponente': valor += acao.n * 7; break;
      case 'descartarCartaAleatoriaMaoOponente':
        valor += opp.mao.length ? 16 : 0; break;
      case 'naoPodeAtacarProximoTurno': valor -= 25; break;
      case 'naoPodeAtacarProximoTurnoSi': valor -= 25; break;
      case 'anexarEnergiaDescarteTipoSeus': {
        // Morpeko e afins (v0.11.3): vale pelas Energias que de fato
        // destravam ataque; auto-nocaute sem benefício não vale.
        if (acao.nocauteiaSi &&
            !autoNocauteValeAPena(state, i, inst, acao)) return INUTIL;
        const beneficio = beneficioAnexarEnergiaDescarte(state, i, inst, acao);
        if (!beneficio.uteis && !dano) return INUTIL;
        valor += beneficio.uteis * 26 - (acao.nocauteiaSi ? 120 : 0);
        break;
      }
      case 'moedaNaoPodeAtacarProximoTurno': valor -= 12; break;
      case 'moedaSemEfeito': case 'moedaSemEfeitoOuDefensivo':
        dano /= 2; valor += 12; break;
      case 'semEfeitoSe':
        if (acao.condicao === 'ativoOponenteConfusoInvertido' &&
            !opp.ativo?.condicoes?.confuso) return INUTIL;
        break;
      case 'semEfeitoSemEnergia':
        if (!inst.energias.some((e) => e.id === acao.energiaId)) return INUTIL;
        break;
      case 'copiarAtaqueOponente':
        if (p.mao.length) return INUTIL;
        valor += 70; break;
      case 'copiarAtaqueAtivoOponente': {
        // Gemstone Mimicry: só vale contra Ativo com o marcador.
        if (acao.marcadorAtivoOponente &&
            !temMarcador(state, opp.ativo, acao.marcadorAtivoOponente)) {
          return INUTIL;
        }
        const melhorCopia = Math.max(0, ...(cardDef(state, opp.ativo?.id)
          ?.attacks || []).map((a) => parseDamage(a.damage)));
        valor += 40 + melhorCopia * 0.8;
        break;
      }
      case 'anexarEnergiaDeckSeus': {
        const alvosMarc = acao.marcadorAlvo
          ? allPokemon(p).filter((x) => temMarcador(state, x, acao.marcadorAlvo))
          : allPokemon(p);
        const energiasDeck = p.deck.filter((id) => isBasicEnergyId(id)).length;
        if (!alvosMarc.length || !energiasDeck) {
          if (!dano) return INUTIL;
          break;
        }
        valor += Math.min(acao.max || 1, energiasDeck) * 26;
        break;
      }
      case 'revelarTopoDanoDescartarMarcador': {
        const noDeck = p.deck.filter((id) =>
          temMarcador(state, id, acao.marcador)).length;
        dano = p.deck.length
          ? acao.porCarta * Math.min(acao.n, p.deck.length) *
            noDeck / p.deck.length
          : 0;
        if (p.deck.length <= acao.n + 2) valor -= 60;
        break;
      }
      case 'curarBanco': {
        const feridos = p.banco.filter((b) => b.dano > 0 &&
          (!acao.marcadorBanco || temMarcador(state, b, acao.marcadorBanco)));
        if (!feridos.length && !dano) return INUTIL;
        valor += Math.min(acao.n,
          Math.max(0, ...feridos.map((b) => b.dano))) * 0.7;
        break;
      }
      case 'curarCadaSeu': {
        const curaTotal = allPokemon(p)
          .filter((x) => !acao.marcador || temMarcador(state, x, acao.marcador))
          .reduce((soma, x) => soma + Math.min(acao.n, x.dano), 0);
        valor += curaTotal * 0.6;
        break;
      }
      case 'previneDanoMarcadorDeEx':
        valor += allPokemon(p)
          .some((x) => temMarcador(state, x, acao.marcador)) ? 35 : 0;
        break;
      case 'acaoSeJogouMarcador':
        if ((p.cartasJogadasTurnoIds || []).some((id) =>
            temMarcador(state, id, acao.marcador))) valor += 21;
        break;
      case 'nocauteSeCondicao':
        valor += opp.ativo && Object.keys(opp.ativo.condicoes || {}).length
          ? 900 : 0; break;
      case 'descartarDefensorAtrasado': valor += 160; break;
      case 'danoBancoProprio': valor -= acao.n * 0.4; break;
      case 'descartarMaoPropria': valor += p.mao.length ? 6 : 0; break;
      case 'embaralharMaoComprarSi':
        valor += (acao.n - p.mao.length) * 13; break;
      case 'revelarMaoTiposDano': break;
      case 'buscarEvoluirSi': valor += 45; break;
      case 'copiarAtaqueTopoDeckSiSemCaixa': {
        // Seek Inspiration e afins: sem dano base, o valor é o ataque
        // copiado esperado (topo conhecido ou média do deck). Sem
        // nenhum alvo copiável no deck, não vale gastar o turno.
        const esperado = danoCopiadoTopoEsperado(state, i, inst);
        if (!esperado) return INUTIL;
        dano = Math.max(dano, esperado);
        if (p.deck.length <= 2) valor -= 60; // descarta o topo
        break;
      }
      default: break;
    }
  }
  if (dano > 0 && opp.ativo) {
    const defOpp = cardDef(state, opp.ativo.id);
    const tipo = tipoDoPokemon(def);
    if (defOpp?.weaknesses?.some((w) => canonicalEnergyType(w.type) === tipo)) dano *= 2;
    if (defOpp?.resistances?.some((w) => canonicalEnergyType(w.type) === tipo)) {
      dano = Math.max(0, dano - 30);
    }
  }
  const custo = attackCost(state, inst, ataqueIndex) || [];
  let score = dano + valor - custo.length * 2;
  const nocaute = opp.ativo && dano >= remainingHp(state, opp.ativo);
  if (nocaute) {
    const defOpp = cardDef(state, opp.ativo.id);
    score += 1000 + (defOpp?.suffix === 'ex' ? 100 : 0);
  }
  // Autonocaute sem levar o oponente junto não vale.
  const danoSi = acoes.filter((a) => a.tipo === 'danoSiMesmo')
    .reduce((s, a) => s + a.n, 0);
  if (danoSi >= remainingHp(state, inst) && !nocaute) score -= 400;
  return score;
}

function ataquesAvaliados(state, i, inst) {
  const def = cardDef(state, inst.id);
  const tipos = inst.energias.map((e) => e.tipo);
  const out = [];
  const indices = ataquesDisponiveis(state, inst).map((a) => a.atkIdx);
  if (ferramentasDe(inst).some((fid) =>
      effectDef(state, fid)?.ferramenta?.ataque)) {
    indices.push(-1); // ataque concedido (Mega Rayquaza Cap)
  }
  indices.forEach((idx) => {
    if (attackBlockReason(state, i, inst, idx)) return;
    const custo = attackCost(state, inst, idx) || [];
    const score = attackScore(state, i, inst, idx);
    if (score <= INUTIL / 2) return;
    out.push({
      idx, score, custo,
      faltam: faltamParaCusto(tipos, custo),
      pagavel: canPayCost(inst.energias, custo),
    });
  });
  return out;
}
function melhorPagavel(state, i, inst) {
  const pagaveis = ataquesAvaliados(state, i, inst).filter((a) => a.pagavel);
  return pagaveis.sort((a, b) => b.score - a.score)[0] || null;
}
// Ativo "ataca bem" a partir deste score; abaixo disso, um
// substituto pronto claramente melhor justifica recuar/trocar só
// p/ atacar neste turno (v0.13.3: antes qualquer ataque pagável,
// mesmo de 20, segurava o Ativo e o banco pronto ficava olhando).
const ATACA_BEM = 60;
function scoreAtivoAtual(state, i) {
  const p = state.jogadores[i];
  return p.ativo ? (melhorPagavel(state, i, p.ativo)?.score ?? -20) : -20;
}
// Melhor substituto do banco já pronto p/ atacar (score pagável).
function melhorBancoPronto(state, i) {
  const p = state.jogadores[i];
  let melhor = null;
  for (const b of p.banco) {
    const pagavel = melhorPagavel(state, i, b);
    if (pagavel && (!melhor || pagavel.score > melhor.score)) {
      melhor = { banco: b, score: pagavel.score };
    }
  }
  return melhor;
}
// Trocar o Ativo pelo substituto só p/ atacar vale? Ativo fraco/
// sem ataque + banco pronto melhor, ou banco muito melhor mesmo
// com Ativo atacando bem (senão é recuar à toa).
function trocaParaAtacarVale(ativoScore, bancoScore) {
  if (bancoScore <= 5) return false;
  return ativoScore < ATACA_BEM
    ? bancoScore > ativoScore + 15
    : bancoScore >= ativoScore + 40;
}
// Potencial de um Pokémon (para baixar do banco/promover): melhor ataque
// descontando as Energias que ainda faltam, mais HP restante.
function potencial(state, i, inst) {
  const avaliados = ataquesAvaliados(state, i, inst);
  const melhor = avaliados.length
    ? Math.max(...avaliados.map((a) => a.score - a.faltam * 22))
    : 0;
  return melhor + remainingHp(state, inst) * 0.4 + inst.energias.length * 10;
}

// O Ativo cai no próximo turno do oponente? (ataque já pagável dele,
// considerando Fraqueza; quem começa não ataca no primeiro turno)
function ativoCondenado(state, i) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (!p.ativo || !opp.ativo || !p.banco.length) return false;
  if (opp.ativo.condicoes?.adormecido || opp.ativo.condicoes?.paralisado) return false;
  if (1 - i === state.primeiroJogador && opp.turnosJogados === 0) return false;
  const ameaca = danoPagavelMaximo(state, opp.ativo, p.ativo);
  return ameaca > 0 && ameaca >= remainingHp(state, p.ativo);
}

// Plano de Energia do turno: para cada Pokémon em campo e cada tipo de
// Energia da mão, quanto anexar ali destrava. Não anexa além do custo do
// melhor ataque (salvo recuo ou evolução na mão), prepara o banco quando
// o Ativo já está pronto e não investe em Ativo condenado.
// v0.13.3: com substituto pronto esperando e Ativo que não ataca bem,
// a Energia vai p/ pagar/progredir o recuo (atacar neste turno ou no
// próximo) antes de preparar mais banco; preparar outro do banco com
// um já pronto é descontado. Antes o banco ganhava a Energia turno
// após turno (destravar banco valia mais que o recuo) e o Ativo
// ficava apanhando sem responder, com o banco cheio de Energia.
function planoEnergia(state, i) {
  const p = state.jogadores[i];
  const naMao = [];
  p.mao.forEach((id, idx) => {
    if (!isBasicEnergyId(id) && cardDef(state, id)?.category !== 'Energy') return;
    const tipo = energyTypeOf(state, id);
    if (!naMao.some((e) => e.tipo === tipo)) naMao.push({ idx, tipo });
  });
  if (!naMao.length) return null;
  const emCampo = [p.ativo, ...p.banco].filter(Boolean);
  const condenado = ativoCondenado(state, i);
  const semAtaqueAgora = isFirstPlayerFirstTurn(state, i) ||
    p.ativo?.condicoes?.adormecido || p.ativo?.condicoes?.paralisado;
  const ativoScore = scoreAtivoAtual(state, i);
  const bancoPronto = melhorBancoPronto(state, i);
  // Já há quem ataque esperando no banco e o Ativo não ataca bem:
  // a prioridade é pôr o substituto em campo, não preparar outro.
  const substitutoEsperando = !semAtaqueAgora && bancoPronto &&
    trocaParaAtacarVale(ativoScore, bancoPronto.score);
  let melhor = null;

  for (const inst of emCampo) {
    const ehAtivo = inst === p.ativo;
    const tipos = inst.energias.map((e) => e.tipo);
    const avaliados = ataquesAvaliados(state, i, inst);
    // Evolução na mão: preparar a Energia do custo dela também conta.
    const nome = cardDef(state, inst.id)?.name;
    for (const idMao of p.mao) {
      const defEvo = cardDef(state, idMao);
      if (defEvo?.category === 'Pokemon' && defEvo.evolveFrom === nome) {
        const pseudo = { ...inst, id: idMao, condicoes: {}, naoPodeUsar: null };
        for (const a of ataquesAvaliados(state, i, pseudo)) {
          avaliados.push({ ...a, score: a.score * 0.9 - 8, evolucao: true });
        }
      }
    }
    const scoreAtual = melhorPagavel(state, i, inst)?.score ?? 0;
    const custoRecuo = retreatCost(state, inst);

    for (const energia of naMao) {
      let valor = 0;
      let desbloqueia = false;
      let ataqueScore = 0;
      let planoRecuo = false;
      for (const atk of avaliados) {
        const faltamDepois = faltamParaCusto([...tipos, energia.tipo], atk.custo);
        if (faltamDepois >= atk.faltam) continue; // não ajuda este ataque
        // Ganho limitado: o bônus de nocaute (+1000) do attackScore
        // serve p/ escolher o ataque de agora, não p/ a Energia ir
        // preparar no banco um nocaute daqui a 3 turnos em vez de
        // destravar o ataque do Ativo neste turno.
        const ganho = Math.min(atk.score - scoreAtual, 250);
        let v;
        if (faltamDepois === 0) {
          // Destrava o ataque: no Ativo ataca já neste turno; no banco
          // vira substituto pronto.
          v = ehAtivo ? 120 + ganho : 80 + ganho * 0.8;
          if (v > valor) { desbloqueia = true; ataqueScore = atk.score; }
        } else if (faltamDepois === 1) {
          // Pronto no próximo turno: o Ativo (que ataca de onde está)
          // vale mais que o banco (que ainda precisa entrar).
          v = (ehAtivo ? 75 : 62) + ganho * 0.45;
        } else {
          v = (ehAtivo ? 45 + ganho * 0.3 : 22 + ganho * 0.2);
        }
        // Preparar mais banco com substituto já pronto esperando:
        // a Energia rende mais pagando o recuo (abaixo). Preparar o
        // próprio substituto (ataque mais forte dele) não desconta.
        if (!ehAtivo && substitutoEsperando &&
            inst !== bancoPronto.banco) v *= 0.5;
        valor = Math.max(valor, v);
      }
      // Anexar p/ pagar o recuo p/ o substituto pronto atacar neste
      // turno — ou progredir p/ o recuo quando faltam 2+ Energias
      // (antes só contava faltando exatamente 1, e valendo menos que
      // preparar o banco: o Ativo de recuo 3 nunca saía do lugar).
      if (ehAtivo && bancoPronto && !semAtaqueAgora &&
          (substitutoEsperando || condenado) && !p.recuoUsado &&
          // Ativo condenado + substituto só com ataque fraco: a
          // Energia rende mais destravando o ataque forte do
          // substituto p/ o próximo turno que pagando o recuo p/
          // bater fraco agora (comportamento aprovado na v0.3).
          (!condenado || bancoPronto.score >= ATACA_BEM) &&
          Number.isFinite(custoRecuo) &&
          inst.energias.length < custoRecuo) {
        const faltaRecuo = custoRecuo - inst.energias.length;
        const v = faltaRecuo === 1
          ? 90 + Math.min(bancoPronto.score, 200) * 0.8
          : 70 + Math.min(bancoPronto.score, 200) * 0.6;
        if (v >= valor) planoRecuo = true;
        valor = Math.max(valor, v);
      }
      if (valor <= 0) continue;
      // Tipo específico que faltava vale mais; gastar o tipo que outro
      // Pokémon precisa como específico num espaço Incolor vale menos.
      const especificaAqui = avaliados.some((a) =>
        especificasQueFaltam(tipos, a.custo).includes(energia.tipo));
      if (especificaAqui) valor += 6;
      else if (emCampo.some((outro) => outro !== inst &&
          ataquesAvaliados(state, i, outro).some((a) =>
            especificasQueFaltam(outro.energias.map((e) => e.tipo), a.custo)
              .includes(energia.tipo)))) {
        valor -= 18;
      }
      const desbloqueiaNocaute = desbloqueia && ataqueScore >= 1000;
      // Energia p/ pagar o recuo não é investimento no Ativo
      // condenado: é a saída dele. Sem a exceção, o desconto
      // derrubava o plano abaixo do limiar e ele ficava p/ cair.
      if (ehAtivo && condenado && !desbloqueiaNocaute && !planoRecuo) valor *= 0.25;
      else if (ehAtivo && remainingHp(state, inst) <= 40 && p.banco.length &&
               !desbloqueiaNocaute && !planoRecuo) valor *= 0.6;
      if (ehAtivo && semAtaqueAgora && desbloqueia) valor *= 0.75;
      if (!ehAtivo && remainingHp(state, inst) <= 30) valor *= 0.8;
      if (!melhor || valor > melhor.valor) {
        melhor = { inst, ehAtivo, energiaIdx: energia.idx, tipo: energia.tipo, valor, desbloqueia, ataqueScore };
      }
    }
  }
  // Limiar baixo: anexar p/ progredir (ataque/recuo em 2 turnos)
  // vale mais que guardar a Energia na mão e passar sem atacar.
  return melhor && melhor.valor >= 12 ? melhor : null;
}

// Troca do Ativo por um do banco (Switch e afins, habilidade de
// troca): quem entra, com que score, e se a troca vale — p/ atacar
// neste turno, salvar Ativo condenado ou quase nocauteado.
// moveEnergias: Energias do Ativo que a carta move p/ quem entra
// (Zinnia 1, Scramble Switch todas), destravando o ataque dele.
function melhorTrocaBanco(state, i, moveEnergias = 0, filtroBanco = null) {
  const p = state.jogadores[i];
  if (!p.ativo || !p.banco.length) return null;
  const ativoScore = scoreAtivoAtual(state, i);
  let melhor = null;
  for (const b of p.banco) {
    if (filtroBanco && !filtroBanco(b)) continue;
    let score = melhorPagavel(state, i, b)?.score ?? -Infinity;
    if (moveEnergias > 0 && p.ativo.energias.length) {
      const tipos = [...b.energias.map((e) => e.tipo),
        ...p.ativo.energias.slice(0, moveEnergias).map((e) => e.tipo)];
      for (const atk of ataquesAvaliados(state, i, b)) {
        if (faltamParaCusto(tipos, atk.custo) === 0) {
          score = Math.max(score, atk.score);
        }
      }
    }
    if (score > -Infinity && (!melhor || score > melhor.score)) {
      melhor = { banco: b, score };
    }
  }
  if (!melhor) return null;
  const paraAtacar = trocaParaAtacarVale(ativoScore, melhor.score);
  const vale = paraAtacar ||
    (melhor.score > ativoScore &&
      (ativoCondenado(state, i) || remainingHp(state, p.ativo) <= 40));
  return { ...melhor, ativoScore, paraAtacar, vale };
}

// Treinador só se fizer algo útil agora; prioridade ordena a mão
// (busca/compra antes de Apoiador que só busca Apoiador, por exemplo).
function avaliarTreinador(state, i, id) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  const def = cardDef(state, id);
  const eff = effectDef(state, id);
  if (def.trainerType === 'Tool' || eff?.ferramenta) {
    const red = eff?.ferramenta?.reducaoDano;
    if (red?.contraMegaEx) {
      const oppTemMegaEx = [opp.ativo, ...opp.banco].filter(Boolean).some((inst) => {
        const d = cardDef(state, inst.id);
        return d?.suffix === 'ex' && /^Mega /.test(d.name);
      });
      if (!oppTemMegaEx) return { util: false };
    }
    const marcadorFerr = eff?.ferramenta?.marcadorPokemon;
    const alvos = [p.ativo, ...p.banco].filter((inst) => inst &&
      !inst.ferramenta &&
      (!marcadorFerr || temMarcador(state, inst, marcadorFerr)));
    if (!alvos.length) return { util: false };
    // TM Fluorite: só equipa se houver Tera seu ferido p/ curar.
    const curaMarc = (eff?.ferramenta?.ataque?.acoes || [])
      .find((a) => a.tipo === 'curarCadaSeu' && a.marcador);
    if (curaMarc && !allPokemon(p).some((x) =>
        temMarcador(state, x, curaMarc.marcador) && x.dano >= 50)) {
      return { util: false };
    }
    alvos.sort((a, b) => potencial(state, i, b) - potencial(state, i, a));
    return { util: true, prioridade: 40, alvo: alvos[0].uid };
  }
  if (def.trainerType === 'Stadium') {
    // Estádio lendário só com as duas metades na mão.
    const par = eff?.treinador?.metadePar;
    if (par && !p.mao.includes(par)) return { util: false };
    const custoMarc = eff?.treinador?.custoMaisMarcador;
    if (custoMarc) {
      const meus = allPokemon(p)
        .filter((x) => temMarcador(state, x, custoMarc.marcador)).length;
      const deles = allPokemon(opp)
        .filter((x) => temMarcador(state, x, custoMarc.marcador)).length;
      if (meus > deles) return { util: false };
    }
    const bancoMarc = eff?.treinador?.bancoMaximoMarcador;
    if (bancoMarc && !allPokemon(p)
        .some((x) => temMarcador(state, x, bancoMarc.marcador))) {
      return { util: false };
    }
    return { util: state.estadio !== id, prioridade: 30 };
  }
  if (eff?.treinador?.condicaoUso === 'ultimaCartaMao' && p.mao.length !== 1) {
    return { util: false };
  }
  // Custo de descarte (Ultra Bola 2, Iris/Canari/Morty 1, Caixa
  // Secreta 3): sem outras cartas suficientes na mão, nem tenta.
  const custoDescartar = custoDescartarMaoTreinador(eff);
  if (custoDescartar && p.mao.length - 1 < custoDescartar) {
    return { util: false };
  }
  // Tomo de Transformação exige a outra cópia na mão.
  const acaoTomo = (eff?.treinador?.acoes || [])
    .find((a) => a.tipo === 'trocarBasicoDescarte');
  if (acaoTomo && p.mao.filter((x) =>
      cardDef(state, x)?.name === acaoTomo.nomeCarta).length < 2) {
    return { util: false };
  }
  // Naveen sem deck não compra nada: não pode usar.
  if ((eff?.treinador?.acoes || [])
      .some((a) => a.tipo === 'descartarQualquerComprarAte') &&
      !p.deck.length) {
    return { util: false };
  }
  if (eff?.treinador?.condicaoUso === 'koUltimoTurnoOponente' &&
      !p.koNoUltimoTurnoOponente) return { util: false };
  const mCondMarc = /^marcadorEmJogo:(.+)$/
    .exec(eff?.treinador?.condicaoUso || '');
  if (mCondMarc && !allPokemon(p)
      .some((x) => temMarcador(state, x, mCondMarc[1]))) {
    return { util: false };
  }
  const mCondPremios = /^premiosOponenteExatamente(\d+)$/
    .exec(eff?.treinador?.condicaoUso || '');
  if (mCondPremios && opp.premios.length !== Number(mCondPremios[1])) {
    return { util: false };
  }
  if (eff?.treinador?.terminaTurno && p.ativo &&
      (melhorPagavel(state, i, p.ativo)?.score ?? 0) > 5) {
    return { util: false }; // não joga fora um ataque pronto (Misty)
  }
  let prioridade = def.trainerType === 'Supporter' ? 50 : 58;
  let alvoBanco;
  let trocaParaAtacar = false;
  // Doce Raro/Salvatore/Strange Timepiece sem alvo: nunca joga
  // (v0.14.5; o motor também bloqueia).
  if (treinadorSemAlvoEvolucao(state, i, eff)) return { util: false };
  // Recuperação do descarte sem alvo (Rede Grande de Arrasto sem
  // Pokémon/Energia do tipo no descarte, Max Rod etc.): nunca joga
  // (v0.15.9; o motor também bloqueia).
  if (treinadorSemAlvoDescarte(state, i, eff)) return { util: false };
  // Cura sem alvo ferido/elegível (Superpoção e afins): nunca joga.
  if (treinadorSemAlvoCura(state, i, eff)) return { util: false };
  const acoesTreinador = eff?.treinador?.acoes || [];
  for (const acao of acoesTreinador) {
    switch (acao.tipo) {
      case 'comprar':
        if (p.deck.length <= 2) return { util: false }; // não acelera o deck vazio
        prioridade += 25;
        if (p.mao.length >= 9) prioridade -= 20;
        break;
      case 'comprarSePremiosOponenteAte':
        prioridade += opp.premios.length <= acao.maxPremios ? 25 : 12;
        break;
      case 'evoluirRaro':
        prioridade += 25; // evoluir pulando estágio é jogada forte
        break;
      case 'buscarEvolucaoSemHabilidadeEvoluir':
        prioridade += 15;
        break;
      case 'buscarAlternativas': {
        // Brock: útil se há Básico ou Evolução no deck; a escolha
        // (evolução c/ Básico em campo, senão Básicos) é do motor.
        const { uniao } = candidatosAlternativas(state, i, acao, null);
        if (!uniao.length) return { util: false }; // busca sem alvo
        prioridade += 15;
        break;
      }
      case 'buscarNoDeck': {
        const candidatos = searchCandidates(state, i, acao.filtro || {}, null);
        if (!candidatos.length) return { util: false }; // busca sem alvo
        if (acao.destino === 'banco' && p.banco.length >= limiteBanco(state, i)) return { util: false };
        // Buscar só cópias de si mesmo (Arão buscando Arão) não adianta.
        if (candidatos.every((idx) => p.deck[idx] === id)) return { util: false };
        prioridade += acao.filtro?.trainerTypes ? -30
          : acao.filtro?.energiaBasica || acao.filtro?.energiaBasicaTipos ? 5 : 15;
        break;
      }
      case 'curarSiMesmo':
        if (!p.ativo || p.ativo.dano < 20) return { util: false };
        prioridade += 10;
        break;
      case 'trocarAtivoOponente':
        if (!opp.banco.length) return { util: false };
        break;
      case 'danoBanco':
        if (!opp.banco.length) return { util: false };
        break;
      case 'condicaoOponente':
        if (opp.ativo?.condicoes?.[acao.condicao]) return { util: false };
        break;
      case 'embaralharMaoComprarCada':
        if (p.mao.length >= acao.n + 1) return { util: false };
        prioridade += 10;
        break;
      case 'voltarParaMao':
        if (!p.banco.length) return { util: false };
        break;
      case 'curarTodos':
        if (!allPokemon(p).some((x) => x.dano >= 30)) return { util: false };
        prioridade += 12; break;
      case 'curarAtivoPorDescarte':
        if (!p.ativo || p.ativo.dano < 30) return { util: false };
        prioridade += 10; break;
      case 'trocarAtivoProprio':
      case 'trocarAtivoProprioCurarEx':
      case 'trocarAtivoProprioMoverEnergia':
      case 'trocarAtivoMoverEnergiaNovoAtivo':
      case 'trocarAtivoComprarAte': {
        // Switch e afins (v0.13.3): só troca se quem entra ataca
        // melhor que o Ativo atual (ou salva Ativo condenado/quase
        // nocauteado; AZ também pela cura). Antes o Switch era
        // "sempre útil" e trocava p/ o banco[0] mesmo com o Ativo
        // atacando bem — e o Fácil nunca o jogava (prioridade 58
        // abaixo do limiar 62), mesmo com o Ativo parado.
        const move = acao.tipo === 'trocarAtivoProprioMoverEnergia' ? 1
          : acao.tipo === 'trocarAtivoMoverEnergiaNovoAtivo' ? 99 : 0;
        const troca = melhorTrocaBanco(state, i, move);
        const curaVale = acao.tipo === 'trocarAtivoProprioCurarEx' &&
          p.ativo && p.ativo.dano >= (acao.n || 80) && p.banco.length;
        const compraVale = acao.tipo === 'trocarAtivoComprarAte' &&
          p.mao.length <= 2;
        // Prime Catcher também puxa o banco adversário: o gust
        // justifica a carta mesmo sem a própria troca valer.
        const gustVale = acoesTreinador.some((a) =>
          a.tipo === 'trocarBancoOponente' || a.tipo === 'trocarAtivoOponente') &&
          opp.banco.length > 0;
        if (!troca?.vale && !curaVale && !compraVale && !gustVale) {
          return { util: false };
        }
        if (troca?.vale) {
          prioridade = Math.max(prioridade, 90);
          trocaParaAtacar = troca.paraAtacar;
          // Alvo escolhido só quando a troca é a 1ª escolha da
          // carta (Prime Catcher escolhe o banco adversário antes;
          // passar o uid ali consumiria a escolha errada).
          if (acoesTreinador[0] === acao) alvoBanco = troca.banco.uid;
        } else if (compraVale && p.banco.length) {
          // Surfer p/ comprar: entra o de maior potencial, p/ a
          // troca obrigatória machucar o mínimo.
          const menosPior = [...p.banco].sort((a, b) =>
            potencial(state, i, b) - potencial(state, i, a))[0];
          alvoBanco = menosPior.uid;
          prioridade += 15;
        } else if (curaVale) {
          prioridade += 20;
        }
        break;
      }
      case 'condicaoAmbosAtivosSeNaoTipo':
        if (p.ativo && !p.ativo.condicoes?.confuso) prioridade -= 18;
        break;
      case 'comprarPorMegaExOponente':
        if (!allPokemon(opp).some((x) => isMegaEx(state, x.id))) {
          return { util: false };
        }
        prioridade += 18; break;
      case 'descartarMaoComprarPor':
        if (!p.mao.some((x) => ehPokemonForaDeJogo(state, x))) {
          return { util: false };
        }
        prioridade += 14; break;
      case 'embaralharDescarteEscolha':
      case 'embaralharDescarte':
      case 'embaralharCombinacaoDescarteDeck':
      case 'recuperarDescarte':
        // Com alvo no descarte (sem alvo já saiu acima): recuperar
        // Pokémon/Energia vale jogar, inclusive no Fácil.
        prioridade += 10;
        break;
      case 'efeitoJogador': prioridade += 16; break;
      case 'escolhaTrocarOuDanoExtraExV': {
        // Kiran: +dano só vale contra ex/V; trocar só se quem entra
        // ataca melhor/salva o Ativo. Sem nenhum dos dois (e sem
        // Banco p/ trocar), não gasta o Apoiador.
        const oppExV = opp.ativo && (isEx(state, opp.ativo.id) ||
          /\bV(MAX|STAR|UNION)?$/.test(
            cardDef(state, opp.ativo.id)?.name || ''));
        const troca = melhorTrocaBanco(state, i);
        if (!oppExV && !troca?.vale) return { util: false };
        prioridade += oppExV ? 18 : 22;
        if (troca?.vale && !oppExV) trocaParaAtacar = troca.paraAtacar;
        break;
      }
      case 'descartarEnergiaPokemonOponente':
      case 'moedaDescartarEnergiaPokemonOponente':
        if (!allPokemon(opp).some((x) => x.energias.length)) return { util: false };
        prioridade += 10; break;
      case 'moverEnergiaBasica':
        if (allPokemon(p).length < 2) return { util: false };
        break;
      case 'trocarAtivoOponenteMoeda':
        if (!opp.banco.length) return { util: false };
        break;
      case 'comprarPorMarcadorSeu': {
        const nMarc = allPokemon(p)
          .filter((x) => temMarcador(state, x, acao.marcador)).length;
        if (!nMarc || p.deck.length <= 2) return { util: false };
        prioridade += 10 + nMarc * 8;
        break;
      }
      case 'anexarEnergiaDescarteCadaMarcador': {
        const alvosReboot = allPokemon(p)
          .filter((x) => temMarcador(state, x, acao.marcador));
        const energiasDesc = p.descarte
          .filter((id) => isBasicEnergyId(id)).length;
        if (!alvosReboot.length || !energiasDesc) return { util: false };
        prioridade += 12 + Math.min(alvosReboot.length, energiasDesc) * 8;
        break;
      }
      case 'anexarEnergiaDescarteBanco': {
        const alvosBanco = p.banco.filter((x) =>
          !acao.tipoPokemon ||
          (cardDef(state, x.id)?.types || []).includes(acao.tipoPokemon));
        if (!alvosBanco.length ||
            !p.descarte.some((id) => isBasicEnergyId(id))) {
          return { util: false };
        }
        prioridade += 14;
        break;
      }
      case 'efeitoJogadorPremioExtraKoAtivoNome':
        // Briar: só com Pokémon do marcador em jogo p/ nocautear.
        if (acao.marcador && !allPokemon(p)
            .some((x) => temMarcador(state, x, acao.marcador))) {
          return { util: false };
        }
        prioridade += 22;
        break;
      default: break;
    }
  }
  return { util: true, prioridade, alvoBanco, trocaParaAtacar };
}

// Recuar vale? Substituto pronto melhor que o Ativo, Ativo sem ataque,
// condenado ou quase nocauteado — descontando as Energias descartadas.
// v0.13.3: Ativo que não ataca bem (score < ATACA_BEM, incl. ataque
// fraco pagável) recua p/ o substituto pronto atacar neste turno,
// desde que o ganho pague o custo do recuo; antes exigia ganho >= 55
// com qualquer ataque pagável e a penalidade custo*18+25 vetava o
// recuo 3 mesmo com banco pronto — os dois mal se batiam.
function avaliarRecuo(state, i) {
  const p = state.jogadores[i];
  if (!p.ativo || !p.banco.length || p.recuoUsado) return null;
  if (p.ativo.condicoes?.adormecido || p.ativo.condicoes?.paralisado) return null;
  const custo = retreatCost(state, p.ativo);
  if (!Number.isFinite(custo) || p.ativo.energias.length < custo) return null;
  const ativoPagavel = melhorPagavel(state, i, p.ativo);
  const ativoScore = ativoPagavel?.score ?? -20;
  if (ativoScore >= 1000) return null; // nocaute na mão: ataca, não recua
  const condenado = ativoCondenado(state, i);
  let melhor = null;
  for (const b of p.banco) {
    const bancoPagavel = melhorPagavel(state, i, b);
    if (!bancoPagavel) continue;
    const ganho = bancoPagavel.score - ativoScore;
    const paraAtacar = trocaParaAtacarVale(ativoScore, bancoPagavel.score) &&
      ganho >= custo * 15 + (ativoPagavel ? 5 : 0);
    const motivo = paraAtacar || bancoPagavel.score >= 1000 ||
      (condenado && ganho > 0) ||
      (remainingHp(state, p.ativo) <= 40 && ganho > 0);
    if (!motivo) continue;
    const valor = ganho + (condenado ? 60 : 0) + (!ativoPagavel ? 40 : 0) -
      custo * 12 - 15;
    if ((valor > 0 || paraAtacar) && (!melhor || valor > melhor.valor)) {
      melhor = { banco: b, valor, bancoScore: bancoPagavel.score, paraAtacar };
    }
  }
  return melhor;
}

// Estádio que põe uma carta da mão no topo do deck (Academy at
// Night): só vale se um ataque pagável do Ativo consome o topo NESTE
// turno (copia o ataque do topo / revela o topo e descarta a carta
// do marcador) e a mão tem a carta certa p/ isso, escolhida pela IA.
// Fora disso, a carta colocada é só a compra do turno seguinte: os
// dois lados repetindo isso congelam a partida para sempre (deck
// nunca anda, ninguém compra carta nova — foi o travamento das
// listas Slowking na simulação IA vs IA da v0.12). Também não usa se
// vai recuar ou se outro ataque pagável é melhor que o do topo:
// nesses casos a carta voltaria p/ a mão no turno seguinte igual.
function planoEstadioTopo(state, i) {
  const eff = state.estadio && effectDef(state, state.estadio)?.treinador;
  if (!(eff?.acoes || []).some((a) => a.tipo === 'colocarCartaMaoTopoDeck')) {
    return null;
  }
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (!p.ativo || !p.mao.length || isFirstPlayerFirstTurn(state, i) ||
      p.ativo.condicoes?.adormecido || p.ativo.condicoes?.paralisado) {
    return null;
  }
  if (avaliarRecuo(state, i)) return null; // vai trocar o Ativo
  const pagaveis = ataquesAvaliados(state, i, p.ativo)
    .filter((a) => a.pagavel);
  const consomeTopo = (a) => acoesDoAtaque(state, p.ativo, a.idx)
    .some((acao) => acao.tipo === 'copiarAtaqueTopoDeckSiSemCaixa' ||
      acao.tipo === 'revelarTopoDanoDescartarMarcador');
  const melhorOutro = Math.max(0,
    ...pagaveis.filter((a) => !consomeTopo(a)).map((a) => a.score));
  // Ataques que consomem o topo direto dos disponíveis: o
  // attackScore pode tê-los filtrado (ex.: nenhum alvo copiável
  // ainda no deck — o alvo é justamente a carta da mão).
  const topoPagaveis = ataquesDisponiveis(state, p.ativo)
    .map((a) => a.atkIdx)
    .filter((idx) => !attackBlockReason(state, i, p.ativo, idx) &&
      canPayCost(p.ativo.energias, attackCost(state, p.ativo, idx)))
    .map((idx) => ({ idx, custo: attackCost(state, p.ativo, idx) }))
    .filter(consomeTopo);
  let melhor = null;
  for (const atk of topoPagaveis) {
    for (const acao of acoesDoAtaque(state, p.ativo, atk.idx)) {
      p.mao.forEach((id, idx) => {
        let valor = 0;
        if (acao.tipo === 'copiarAtaqueTopoDeckSiSemCaixa') {
          const def = cardDef(state, id);
          if (def?.category === 'Pokemon' && !hasRuleBox(state, id)) {
            valor = melhorDanoCarta(state, id);
          }
        } else if (acao.tipo === 'revelarTopoDanoDescartarMarcador' &&
            temMarcador(state, id, acao.marcador)) {
          valor = acao.porCarta || 0;
        }
        if (valor < 50) return; // não garante ataque que preste
        // Fraqueza/Resistência como no attackScore, p/ comparar com
        // o melhor ataque que não lê o topo.
        let dano = valor;
        const tipo = tipoDoPokemon(cardDef(state, p.ativo.id));
        const defOpp = opp.ativo ? cardDef(state, opp.ativo.id) : null;
        if (defOpp?.weaknesses?.some((w) =>
            canonicalEnergyType(w.type) === tipo)) dano *= 2;
        if (defOpp?.resistances?.some((w) =>
            canonicalEnergyType(w.type) === tipo)) {
          dano = Math.max(0, dano - 30);
        }
        const score = dano - (atk.custo?.length || 0) * 2;
        if (score > 5 && score >= melhorOutro &&
            (!melhor || score > melhor.score)) {
          melhor = { idx, carta: id, score };
        }
      });
    }
  }
  return melhor;
}

// A Energia da mão está reservada p/ a anexação manual deste turno?
// (v0.13.3) Habilidade que anexa da mão no banco (Teal Dance do
// Ogerpon e afins) roda antes do recuo/anexação manual e consumia a
// única Energia que destravaria o ataque do Ativo ou pagaria o
// recuo p/ o substituto pronto — o banco acumulava além do custo e
// o Ativo passava o turno sem atacar. Com Energia sobrando na mão,
// a habilidade usa normalmente (a compra do Teal Dance vale).
function energiaMaoReservada(state, i, tipo) {
  const p = state.jogadores[i];
  if (!p.ativo || p.energiaAnexada || isFirstPlayerFirstTurn(state, i) ||
      p.ativo.condicoes?.adormecido || p.ativo.condicoes?.paralisado) {
    return false;
  }
  const naMao = p.mao.filter((id) => isBasicEnergyId(id) &&
    (!tipo || energyTypeOf(state, id) === tipo)).length;
  if (!naMao || naMao > 1) return false;
  const tiposAtivo = p.ativo.energias.map((e) => e.tipo);
  const destravaAtivo = ataquesAvaliados(state, i, p.ativo).some((a) =>
    a.faltam === 1 && a.score >= 35 &&
    faltamParaCusto([...tiposAtivo, tipo || 'Colorless'], a.custo) === 0);
  if (destravaAtivo) return true;
  const bancoPronto = melhorBancoPronto(state, i);
  const custo = retreatCost(state, p.ativo);
  return Boolean(bancoPronto && !p.recuoUsado &&
    trocaParaAtacarVale(scoreAtivoAtual(state, i), bancoPronto.score) &&
    Number.isFinite(custo) && custo === p.ativo.energias.length + 1);
}
// Alvo da Energia de habilidade que escolhe onde anexar (Ripening
// Charge do Hydrapple): Ativo que precisa atacar/recuar primeiro,
// depois banco a 1 do ataque, depois cura do Ativo.
function alvoAnexarEnergiaHabilidade(state, i) {
  const p = state.jogadores[i];
  if (!p.ativo) return p.banco[0]?.uid;
  const bancoPronto = melhorBancoPronto(state, i);
  const custo = retreatCost(state, p.ativo);
  const ativoPrecisa = scoreAtivoAtual(state, i) < ATACA_BEM &&
    (ataquesAvaliados(state, i, p.ativo)
      .some((a) => a.faltam > 0 && a.score >= 35) ||
     (bancoPronto && Number.isFinite(custo) &&
      p.ativo.energias.length < custo));
  if (ativoPrecisa) return p.ativo.uid;
  let melhorBanco = null;
  for (const b of p.banco) {
    for (const a of ataquesAvaliados(state, i, b)) {
      if (a.faltam === 1 && a.score >= 35 &&
          (!melhorBanco || a.score > melhorBanco.score)) {
        melhorBanco = { banco: b, score: a.score };
      }
    }
  }
  if (melhorBanco) return melhorBanco.banco.uid;
  return p.ativo.uid;
}

function habilidadeUtil(state, i, inst, hab) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  for (const acao of hab.acoes || []) {
    // Qualquer auto-nocaute (v0.11.3): sem benefício/sem substituto/
    // entregando o último Prêmio, a IA não usa a habilidade.
    if (acao.nocauteiaSi && !autoNocauteValeAPena(state, i, inst, acao)) {
      return false;
    }
    switch (acao.tipo) {
      case 'comprar': return p.deck.length > 3;
      case 'curarSiMesmo': return inst.dano >= 30;
      case 'curarUmSeu': return allPokemon(p).some((x) => x.dano >= 40);
      case 'anexarEnergiaMao':
        return acao.tipos.some((t) => p.mao.some((id) =>
          energyTypeOf(state, id) === t && isBasicEnergyId(id)) &&
          (inst === p.ativo || !energiaMaoReservada(state, i, t)));
      case 'anexarEnergiaMaoTipoCurar':
        // Ripening Charge (Hydrapple): sem Energia na mão não faz
        // nada (antes caía no default e "usava" a habilidade vazia
        // todo turno); com Energia, o alvo é escolhido em
        // aiNextAction (alvoAnexarEnergiaHabilidade).
        return p.mao.some((id) => isBasicEnergyId(id) &&
          energyTypeOf(state, id) === acao.tipoEnergia);
      case 'trocarSiAtivo': {
        // Meowscarada/Linoone no banco: só entra se ataca melhor
        // que o Ativo atual (antes entrava sempre, mesmo pior).
        if (!p.banco.includes(inst) || !p.ativo) return false;
        const score = melhorPagavel(state, i, inst)?.score ?? -20;
        return trocaParaAtacarVale(scoreAtivoAtual(state, i), score) ||
          (score > scoreAtivoAtual(state, i) && ativoCondenado(state, i));
      }
      case 'trocarAtivoProprio': {
        // Mega Dragonite ex: troca o Ativo por um do banco; só se
        // quem entra ataca melhor (alvo escolhido em aiNextAction).
        return Boolean(melhorTrocaBanco(state, i)?.vale);
      }
      case 'trocarBancoTipoEnvenena': {
        // Subjugating Chains (Pecharunt ex): idem, restrito ao tipo
        // (antes trocava sempre p/ o 1º do banco, mesmo tirando um
        // Ativo pronto p/ pôr um sem Energia).
        return Boolean(melhorTrocaBanco(state, i, 0, (b) =>
          (cardDef(state, b.id)?.types || []).includes(acao.tipoPokemon) &&
          cardDef(state, b.id)?.name !== acao.excetoNome)?.vale);
      }
      case 'anexarEnergiaDescarte':
        return p.descarte.some((id) => energyTypeOf(state, id) === acao.tipoEnergia &&
          isBasicEnergyId(id));
      case 'anexarEnergiaDescarteTipoSeus':
        // Magneton (v0.11.3): auto-nocaute só com benefício real e
        // sem entregar o último Prêmio; sem nocaute, só se alguma
        // Energia do descarte destrava/aproxima ataque de alvo útil.
        return acao.nocauteiaSi
          ? autoNocauteValeAPena(state, i, inst, acao)
          : beneficioAnexarEnergiaDescarte(state, i, inst, acao).uteis > 0;
      case 'trocarAtivoOponente': return opp.banco.length > 0;
      case 'moedaTrocarBancoOponente': return opp.banco.length > 0;
      case 'moedaDescartarEnergiaOponente':
        return Boolean(opp.ativo?.energias.length);
      case 'olharTopo': return p.deck.length > 4;
      case 'buscarNoDeck':
        return searchCandidates(state, i, acao.filtro || {}, inst.id, inst).length > 0;
      case 'buscarAlternativas':
        return candidatosAlternativas(state, i, acao, inst.id).uniao.length > 0;
      case 'moverEnergiaBasica': return false; // sem limite: IA não usa (loop)
      case 'moverEnergiaBancoAtivoTipo': return false; // idem (Dewgong Wash Out)
      case 'moverEnergiaOutroSi': return false;
      case 'transformarEnergiasSiTipo': return false;
      case 'moverContadorNomeOutro': return false;
      case 'anexarEnergiaMaoNome':
      case 'anexarEnergiaMaoSiComprar':
      case 'anexarEnergiaMaoBancoTipo':
      case 'anexarEnergiaMaoTipo':
      case 'anexarEnergiaMaoTipoSeus':
        // Anexa da mão (no banco/si mesmo): não consome a Energia
        // reservada p/ o Ativo atacar/recuar neste turno.
        return p.mao.some((id) => isBasicEnergyId(id) &&
          (!acao.tipoEnergia ||
            energyTypeOf(state, id) === acao.tipoEnergia)) &&
          ((inst === p.ativo &&
            acao.tipo === 'anexarEnergiaMaoSiComprar') ||
            !energiaMaoReservada(state, i, acao.tipoEnergia));
      case 'contadoresUmOponente': return allPokemon(opp).length > 0;
      case 'comprarAte': return p.mao.length < acao.n;
      case 'anexarEnergiaBasicaNomeMaoSi':
        return p.mao.some((id) => isBasicEnergyId(id) &&
          energyTypeOf(state, id) === acao.tipoEnergia) &&
          (inst === p.ativo ||
            !energiaMaoReservada(state, i, acao.tipoEnergia));
      case 'anexarEnergiaMaoTiposOpcionais':
        return acao.tipos.some((t) => p.mao.some((id) =>
          isBasicEnergyId(id) && energyTypeOf(state, id) === t) &&
          (inst === p.ativo || !energiaMaoReservada(state, i, t)));
      case 'olharTopoAnexarEnergias':
        return p.deck.length > 6 && (!acao.tipoPokemonAlvo ||
          allPokemon(p).some((x) =>
            (cardDef(state, x.id)?.types || [])
              .includes(acao.tipoPokemonAlvo)));
      default: return true;
    }
  }
  return true;
}

// Erro de pilotagem do Fácil na decisão de recuar/trocar p/ atacar:
// um sorteio por turno (memoizado no estado), senão cada passo do
// turno sortearia de novo e o erro quase nunca aconteceria.
function erroRecuoNesteTurno(state, i, piloto, rng) {
  if (!piloto.erroRecuo) return false;
  const memo = state._aiErroRecuo;
  if (memo && memo.jogador === i &&
      memo.contagem === state.contagemTurnos) return memo.errou;
  const errou = rng() < piloto.erroRecuo;
  state._aiErroRecuo = { jogador: i, contagem: state.contagemTurnos, errou };
  return errou;
}
// Recuo permitido p/ esta dificuldade: recuo fino só com
// piloto.recuo; recuo p/ atacar em todas, com o erro do Fácil.
function recuoPermitido(state, i, piloto, rng) {
  const recuo = avaliarRecuo(state, i);
  if (!recuo) return null;
  if (!piloto.recuo && !recuo.paraAtacar) return null;
  if (recuo.paraAtacar && erroRecuoNesteTurno(state, i, piloto, rng)) {
    return null;
  }
  return recuo;
}

// Executa a próxima ação da IA (jogador i). Retorna { tipo, uid?, carta? }
// descrevendo a ação (uid = Pokémon afetado, para destacar na tela), ou
// null quando não é a vez dela / a partida espera escolha do humano / acabou.
export function aiNextAction(state, i, opcoes = {}) {
  // Defesa em profundidade (auditoria seção 2): nunca joga o turno
  // de quem não é IA, mesmo se um chamador passar o índice errado.
  if (!state?.jogadores?.[i]?.ia) return null;
  try {
    return aiNextActionInterna(state, i, opcoes);
  } catch (e) {
    // Proteção (v0.11): carta/efeito que quebre a decisão da IA não
    // congela a partida — ela passa a vez. O erro fica no console
    // para diagnóstico; a carta pode entrar na lista oculta do
    // gerador se não houver correção.
    console.error('IA falhou numa decisão; passando a vez', e);
    try {
      if (state.fase === 'jogando' && state.jogadorAtual === i &&
          !state.pendente) endTurn(state, i);
    } catch { /* nem passar a vez deu: a interface tem watchdog */ }
    return { tipo: 'fimTurno', erro: true };
  }
}
// Ação da IA que pede escolha ao oponente humano (auditoria 1.3:
// Tomila, Barganha, Ortega, ataques/habilidades idem): o motor
// desfaz a ação e devolve precisaEscolha do humano. Em vez de
// descartar (carta morta na mão da IA), aiNextAction devolve
// { tipo: 'precisaEscolha', precisaEscolha, retomar } e a interface
// abre a escolha; retomar(fila, extra) refaz a MESMA ação com as
// respostas coletadas (fila na ordem pedida) e devolve de novo
// precisaEscolha se houver outra, ou { ok: true, tipo, uid, carta }.
// Junta a fila pré-semeada da IA (alvo escolhido) com as respostas
// do humano nas posições (escolhaIdx) em que foram pedidas.
function mesclarFila(base, humana) {
  const fila = [...(base || [])];
  (humana || []).forEach((v, idx) => { if (v !== undefined) fila[idx] = v; });
  return fila;
}
function acaoComEscolhaHumano(info, chamar) {
  const { aoFalhar, ...publico } = info;
  const executar = (fila = [], extra = {}) => {
    const r = chamar(fila, extra);
    if (r.ok) {
      return { ok: true, tipo: publico.tipoAcao, uid: publico.uid,
        carta: publico.carta };
    }
    if (r.precisaEscolha) {
      return { ok: false, tipo: 'precisaEscolha',
        precisaEscolha: r.precisaEscolha, retomar: executar, ...publico };
    }
    aoFalhar?.();
    return { ok: false, tipo: publico.tipoAcao, uid: publico.uid,
      carta: publico.carta };
  };
  return executar;
}
function aiNextActionInterna(state, i, opcoes = {}) {
  const piloto = pilotagemDe(opcoes);
  const rng = opcoes.rng || Math.random;
  if (state.fase !== 'jogando' || state.jogadorAtual !== i || state.pendente) return null;
  const p = state.jogadores[i];

  // 1) Baixar o melhor Básico da mão (potencial de ataque + HP).
  if (p.banco.length < limiteBanco(state, i)) {
    let melhorIdx = -1;
    let melhorValor = -Infinity;
    p.mao.forEach((id, idx) => {
      if (!isBasicPokemon(state, id)) return;
      const pseudo = {
        uid: 'novo', id, dano: 0, energias: [], ferramenta: null,
        condicoes: {}, naoPodeUsar: null,
      };
      const valor = potencial(state, i, pseudo);
      if (valor > melhorValor) { melhorValor = valor; melhorIdx = idx; }
    });
    if (melhorIdx >= 0) {
      const cartaBaixar = p.mao[melhorIdx];
      const r = acaoComEscolhaHumano(
        { tipoAcao: 'baixou', carta: cartaBaixar },
        (fila, extra) => playBasic(state, i, melhorIdx,
          { ...extra, fila }))();
      if (r.precisaEscolha) return r;
      if (r.ok) {
        const novo = p.banco[p.banco.length - 1];
        return { tipo: 'baixou', uid: novo.uid, carta: novo.id };
      }
    }
  }
  // 2) Evoluir quem puder, no alvo que mais ganha (nunca para uma
  //    evolução sem nenhum ataque suportado).
  {
    let melhor = null;
    p.mao.forEach((id, k) => {
      for (const alvo of [p.ativo, ...p.banco].filter(Boolean)) {
        if (!canEvolveOnto(state, i, id, alvo)) continue;
        const pseudo = { ...alvo, id, condicoes: {}, naoPodeUsar: null };
        if (!ataquesAvaliados(state, i, pseudo).length) continue;
        const ganho = potencial(state, i, pseudo) - potencial(state, i, alvo) +
          (alvo === p.ativo ? 15 : 0);
        if (!melhor || ganho > melhor.ganho) melhor = { k, alvo, ganho };
      }
    });
    if (melhor) {
      const r = acaoComEscolhaHumano(
        { tipoAcao: 'evoluiu', uid: melhor.alvo.uid, carta: p.mao[melhor.k] },
        (fila, extra) => evolve(state, i, melhor.k, melhor.alvo.uid,
          { ...extra, fila }))();
      if (r.precisaEscolha) return r;
      if (r.ok) {
        return { tipo: 'evoluiu', uid: melhor.alvo.uid, carta: melhor.alvo.id };
      }
    }
  }
  // 2b) Habilidades ativadas úteis, habilidade na mão e Estádio ativável.
  if (piloto.habilidade) {
    for (const inst of allPokemon(p)) {
      const habs = habilidadesDef(state, inst.id);
      for (let h = 0; h < habs.length; h++) {
        if (!abilityUsable(state, i, inst, h)) continue;
        if (!habilidadeUtil(state, i, inst, habs[h])) continue;
        // Alvo escolhido quando a habilidade anexa Energia onde a
        // IA quer (Ripening Charge) ou troca o Ativo pelo melhor
        // substituto (Mega Dragonite ex) — sem isso o motor usa o
        // Ativo/banco[0] por padrão.
        let choices = {};
        if ((habs[h].acoes || [])
            .some((a) => a.tipo === 'anexarEnergiaMaoTipoCurar')) {
          choices = { fila: [[alvoAnexarEnergiaHabilidade(state, i)]] };
        } else if ((habs[h].acoes || [])
            .some((a) => a.tipo === 'trocarAtivoProprio')) {
          const troca = melhorTrocaBanco(state, i);
          if (troca) choices = { fila: [[troca.banco.uid]] };
        } else {
          const acaoTroca = (habs[h].acoes || [])
            .find((a) => a.tipo === 'trocarBancoTipoEnvenena');
          if (acaoTroca) {
            const troca = melhorTrocaBanco(state, i, 0, (b) =>
              (cardDef(state, b.id)?.types || [])
                .includes(acaoTroca.tipoPokemon) &&
              cardDef(state, b.id)?.name !== acaoTroca.excetoNome);
            if (troca) choices = { fila: [[troca.banco.uid]] };
          }
        }
        const rHab = acaoComEscolhaHumano(
          { tipoAcao: 'habilidade', uid: inst.uid, carta: inst.id },
          (fila, extra) => useAbility(state, i, inst.uid, h,
            { ...choices, ...extra, fila: mesclarFila(choices.fila, fila) }))();
        if (rHab.precisaEscolha) return rHab;
        if (rHab.ok) {
          return { tipo: 'habilidade', uid: inst.uid, carta: inst.id };
        }
      }
    }
    const idxMao = p.mao.findIndex((id) =>
      habilidadesDef(state, id).some((h) => h.tipo === 'naMao'));
    if (idxMao >= 0 && p.banco.length < limiteBanco(state, i)) {
      const rMao = acaoComEscolhaHumano(
        { tipoAcao: 'baixou', carta: p.mao[idxMao] },
        (fila, extra) => useAbilityFromHand(state, i, idxMao,
          { ...extra, fila }))();
      if (rMao.precisaEscolha) return rMao;
      if (rMao.ok) {
        const novo = p.banco[p.banco.length - 1];
        return { tipo: 'baixou', uid: novo.uid, carta: novo.id };
      }
    }
    const effEstadio = state.estadio &&
      effectDef(state, state.estadio)?.treinador;
    // Estádio que encerra o turno ao usar (Lumiose City: buscar
    // Básico e o turno acaba) não entra aqui: a decisão fica p/
    // depois do recuo/Energia, só se não houver ataque (passo 6c).
    // Antes a IA o ativava como 1ª ação todo turno e passava sem
    // anexar, recuar nem atacar, com o banco pronto esperando.
    const estadioEncerraTurno = effEstadio?.terminaTurno ||
      (effEstadio?.acoes || [])
        .some((a) => a.tipo === 'curarCadaSeuTerminaTurnoSeCurou');
    // Estádio mão→topo não entra aqui: a decisão fica p/ logo antes
    // do ataque (passo 6b), quando Ativo/Energia/recuo já fecharam.
    const estadioTopo = (effEstadio?.acoes || [])
      .some((a) => a.tipo === 'colocarCartaMaoTopoDeck');
    // Estádio de troca (Surfing Beach): só se quem entra ataca
    // melhor, e entrando o melhor substituto (não o banco[0]).
    const estadioTroca = (effEstadio?.acoes || [])
      .some((a) => a.tipo === 'trocarAtivoProprio');
    const trocaEstadio = estadioTroca ? melhorTrocaBanco(state, i) : null;
    if (!estadioEncerraTurno && !estadioTopo &&
        (!estadioTroca || trocaEstadio?.vale) &&
        stadiumUsable(state, i)) {
      const baseEstadio = trocaEstadio
        ? { fila: [[trocaEstadio.banco.uid]] } : {};
      const rEst = acaoComEscolhaHumano(
        { tipoAcao: 'estadio', uid: p.ativo?.uid, carta: state.estadio },
        (fila, extra) => useStadium(state, i,
          { ...baseEstadio, ...extra,
            fila: mesclarFila(baseEstadio.fila, fila) }))();
      if (rEst.precisaEscolha) return rEst;
      if (rEst.ok) {
        return { tipo: 'estadio', uid: p.ativo?.uid, carta: state.estadio };
      }
    }
  }
  // 3) Um Treinador útil, na ordem de prioridade.
  {
    const candidatos = [];
    p.mao.forEach((id, k) => {
      const def = cardDef(state, id);
      if (!def || def.category !== 'Trainer' || !trainerSupported(state, id)) return;
      if (def.trainerType === 'Supporter' &&
          (p.apoiadorUsado || isFirstPlayerFirstTurn(state, i))) return;
      if (state._aiTreinadorFalho?.has(`${state.turno}:${id}`)) return;
      const avaliacao = avaliarTreinador(state, i, id);
      if (avaliacao.util && avaliacao.prioridade >= piloto.treinadorMin) candidatos.push({ k, id, ...avaliacao });
    });
    candidatos.sort((a, b) => b.prioridade - a.prioridade);
    for (const cand of candidatos) {
      // Fácil às vezes não vê a troca p/ atacar (Switch e afins),
      // como já errava o ataque; o sorteio é o mesmo do recuo.
      if (cand.trocaParaAtacar &&
          erroRecuoNesteTurno(state, i, piloto, rng)) continue;
      const choices = cand.alvo ? { alvo: cand.alvo }
        : cand.alvoBanco ? { fila: [[cand.alvoBanco]] } : {};
      const rTreinador = acaoComEscolhaHumano(
        { tipoAcao: 'treinador', uid: cand.alvo || p.ativo?.uid,
          carta: cand.id, treinadorIdx: cand.k,
          // Falha de verdade (inclusive ao retomar depois da
          // escolha do humano) não tenta de novo neste turno.
          aoFalhar: () => {
            state._aiTreinadorFalho = state._aiTreinadorFalho || new Set();
            state._aiTreinadorFalho.add(`${state.turno}:${cand.id}`);
          } },
        (fila, extra) => playTrainer(state, i, cand.k,
          { ...choices, ...extra,
            fila: mesclarFila(choices.fila, fila) }))();
      // Escolha do humano em aberto: NÃO é falha do Treinador —
      // propaga p/ a interface abrir e retomar (auditoria 1.3).
      if (rTreinador.precisaEscolha) return rTreinador;
      if (rTreinador.ok) {
        return { tipo: 'treinador', uid: cand.alvo || p.ativo?.uid, carta: cand.id };
      }
      // Treinador que falhou não é tentado de novo neste turno.
      state._aiTreinadorFalho = state._aiTreinadorFalho || new Set();
      state._aiTreinadorFalho.add(`${state.turno}:${cand.id}`);
    }
  }
  // 4) Recuar antes de anexar (a Energia vai para quem fica), salvo se
  //    anexar destrava no Ativo um ataque tão bom quanto o do substituto.
  const plano = !p.energiaAnexada ? planoEnergia(state, i) : null;
  const recuo = recuoPermitido(state, i, piloto, rng);
  if (recuo && !(plano?.ehAtivo && plano.desbloqueia &&
                 plano.ataqueScore >= recuo.bancoScore)) {
    if (retreat(state, i, recuo.banco.uid).ok) {
      return { tipo: 'recuo', uid: p.ativo.uid, carta: p.ativo.id };
    }
  }
  // 5) Anexar a Energia do plano (pode ser nenhuma: Ativo e banco já
  //    prontos não recebem Energia à toa).
  if (plano) {
    const rEnergia = acaoComEscolhaHumano(
      { tipoAcao: 'energia', uid: plano.inst.uid, carta: plano.inst.id },
      (fila, extra) => attachEnergy(state, i, plano.energiaIdx,
        plano.inst.uid, { ...extra, fila }))();
    if (rEnergia.precisaEscolha) return rEnergia;
    if (rEnergia.ok) {
      return { tipo: 'energia', uid: plano.inst.uid, carta: plano.inst.id };
    }
  }
  // 6) Recuar se a Energia anexada destravou o recuo.
  const recuo2 = recuoPermitido(state, i, piloto, rng);
  if (recuo2 && retreat(state, i, recuo2.banco.uid).ok) {
    return { tipo: 'recuo', uid: p.ativo.uid, carta: p.ativo.id };
  }
  // 6b) Estádio mão→topo só p/ preparar o ataque deste turno (ver
  // planoEstadioTopo); a carta escolhida fica registrada como topo
  // conhecido p/ o attackScore valorar o ataque que a copia.
  if (piloto.habilidade && stadiumUsable(state, i)) {
    const planoTopo = planoEstadioTopo(state, i);
    if (planoTopo) {
      const rTopo = acaoComEscolhaHumano(
        { tipoAcao: 'estadio', uid: p.ativo?.uid, carta: state.estadio },
        (fila, extra) => useStadium(state, i,
          { ...extra, fila: mesclarFila([[planoTopo.idx]], fila) }))();
      if (rTopo.precisaEscolha) return rTopo;
      if (rTopo.ok) {
        state._aiTopoConhecido = {
          jogador: i, carta: planoTopo.carta, contagem: state.contagemTurnos,
        };
        return { tipo: 'estadio', uid: p.ativo?.uid, carta: state.estadio };
      }
    }
  }
  // 6c) Estádio que encerra o turno (Lumiose City): só agora, se
  // não há ataque que valha a pena e a busca tem alvo/lugar.
  if (piloto.habilidade && stadiumUsable(state, i)) {
    const effEstadio = effectDef(state, state.estadio)?.treinador;
    const ataqueVale = p.ativo &&
      (melhorPagavel(state, i, p.ativo)?.score ?? 0) > 5 &&
      !isFirstPlayerFirstTurn(state, i) &&
      !p.ativo.condicoes?.adormecido && !p.ativo.condicoes?.paralisado;
    if (effEstadio?.terminaTurno && !ataqueVale &&
        p.banco.length < limiteBanco(state, i) &&
        (effEstadio.acoes || []).some((a) => a.tipo === 'buscarNoDeck' &&
          searchCandidates(state, i, a.filtro || {}, null).length)) {
      const rFim = acaoComEscolhaHumano(
        { tipoAcao: 'estadio', uid: p.ativo?.uid, carta: state.estadio },
        (fila, extra) => useStadium(state, i, { ...extra, fila }))();
      if (rFim.precisaEscolha) return rFim;
      if (rFim.ok) {
        return { tipo: 'estadio', uid: p.ativo?.uid, carta: state.estadio };
      }
    }
  }
  // 7) Atacar com o melhor ataque pagável que valha a pena, senão passar.
  let melhor = p.ativo ? melhorPagavel(state, i, p.ativo) : null;
  if (melhor && piloto.erroAtaque > 0 && rng() < piloto.erroAtaque) {
    // Fácil/Médio às vezes escolhem um ataque pagável mais fraco
    // (nunca um inútil): erro de pilotagem, não de regra.
    const pagaveis = ataquesAvaliados(state, i, p.ativo)
      .filter((a) => a.pagavel && a.score > 5)
      .sort((a, b) => a.score - b.score);
    if (pagaveis.length > 1) melhor = pagaveis[0];
  }
  if (melhor && melhor.score > 5 && !isFirstPlayerFirstTurn(state, i) &&
      !p.ativo.condicoes?.adormecido && !p.ativo.condicoes?.paralisado) {
    const atacanteUid = p.ativo.uid;
    const atacanteId = p.ativo.id;
    const r = acaoComEscolhaHumano(
      { tipoAcao: 'ataque', uid: atacanteUid, carta: atacanteId },
      (fila, extra) => attack(state, i, melhor.idx,
        { ...extra, fila }))();
    // Ataque que pede escolha ao humano não vira fim de turno:
    // propaga e retoma com a resposta (auditoria 1.3).
    if (r.precisaEscolha) return r;
    if (r.ok || state.pendente || state.fase !== 'jogando') {
      return { tipo: 'ataque', uid: atacanteUid, carta: atacanteId };
    }
  }
  endTurn(state, i);
  return { tipo: 'fimTurno' };
}

// Joga o turno inteiro da IA (jogador i) de uma vez. Retorna quando o
// turno passa ou a partida termina/espera escolha do humano.
export function aiTakeTurn(state, i, opcoes = {}) {
  let guard = 0;
  while (state.fase === 'jogando' && state.jogadorAtual === i &&
         !state.pendente && guard++ < 60) {
    const acao = aiNextAction(state, i, opcoes);
    if (!acao) break;
    // Escolha do humano em aberto: para aqui e devolve a ação
    // (precisaEscolha + retomar) p/ quem chamou abrir a escolha.
    if (acao.tipo === 'precisaEscolha') return acao;
  }
  return null;
}

// Promove/troca para o melhor substituto do banco: ataque pronto (com
// Fraqueza contra o Ativo adversário), HP restante e Energia investida,
// evitando quem é fraco ao tipo do Ativo adversário.
export function aiResolvePending(state) {
  const pend = state.pendente;
  if (!pend || !state.jogadores[pend.jogador].ia) return;
  const i = pend.jogador;
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (pend.tipo === 'gatilhoHabilidade') {
    // Avalia custo/benefício como habilidade ativada, em vez de
    // sempre usar; sem inst/hab identificável, pular é o seguro.
    const inst = allPokemon(p).find((x) => x.uid === pend.uid);
    const hab = inst && habilidadesDef(state, inst.id)[pend.habIndex];
    resolvePending(state,
      inst && hab && habilidadeUtil(state, i, inst, hab)
        ? 'usar' : 'pular', {});
    return;
  }
  // Pendentes de KO/Powerglass (auditoria 1.9): a IA normalmente
  // resolve no motor, mas nunca cai no bloco de promoção abaixo.
  if (['moverEnergiaKO', 'buscarAoNocaute', 'powerglass',
    'powerglassEnergia'].includes(pend.tipo)) {
    for (let k = 0; k < 12; k++) {
      const atual = state.pendente;
      if (!atual || atual.jogador !== i ||
          !['moverEnergiaKO', 'buscarAoNocaute', 'powerglass',
            'powerglassEnergia'].includes(atual.tipo)) break;
      if (atual.tipo === 'moverEnergiaKO') {
        const alvo = [...p.banco]
          .filter((b) => !atual.opcoes || atual.opcoes.includes(b.uid))
          .sort((a, b) => b.energias.length - a.energias.length)[0];
        resolvePending(state, alvo ? alvo.uid : 'pular');
      } else if (atual.tipo === 'buscarAoNocaute') {
        resolvePending(state,
          (atual.opcoes || []).slice(0, atual.max || 1).map((o) => o.indice));
      } else if (atual.tipo === 'powerglass') {
        resolvePending(state, 'usar');
      } else {
        resolvePending(state,
          atual.opcoes?.length ? [atual.opcoes[0].indice] : []);
      }
    }
    return;
  }
  if (pend.tipo === 'descartarBancoExcedente') {
    const pior = [...p.banco].sort((a, b) =>
      potencial(state, i, a) - potencial(state, i, b))[0];
    if (pior) resolvePending(state, pior.uid);
    return;
  }
  // Tipo desconhecido não cai no bloco de promoção: resolver com
  // uid do Banco um pendente que espera outra coisa travaria/
  // corromperia a partida. Só promover/trocarAtivo chegam aqui.
  if (!['promover', 'trocarAtivo'].includes(pend.tipo)) return;
  const opcoes = p.banco.filter((b) => !pend.opcoes || pend.opcoes.includes(b.uid));
  if (!opcoes.length) return;
  const tipoOpp = opp.ativo ? tipoDoPokemon(cardDef(state, opp.ativo.id)) : null;
  const score = (inst) => {
    let s = potencial(state, i, inst);
    const def = cardDef(state, inst.id);
    if (tipoOpp && def?.weaknesses?.some((w) => canonicalEnergyType(w.type) === tipoOpp)) {
      s -= 30;
    }
    if (pend.tipo === 'trocarAtivo') s += remainingHp(state, inst) * 0.3;
    return s;
  };
  opcoes.sort((a, b) => score(b) - score(a));
  resolvePending(state, opcoes[0].uid);
}
