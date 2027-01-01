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
  cardDef, isBasicPokemon, isBasicEnergyId, attackCost,
  attackPartialInfo, trainerSupported, remainingHp, resolvePending, canPayCostInst,
  custoDescartarMaoTreinador, condicaoUsoTreinadorSatisfeita,
  effectDef, searchCandidates, energyTypeOf, useAbility, abilityUsable,
  useAbilityFromHand, useStadium, stadiumUsable, estimarDanoAtaque,
  danoEstimadoContraAlvo,
  attackBlockReason, retreatCost, isMegaEx, habilidadesDef, allPokemon,
  ataquesDisponiveis, ferramentasDe, ataqueDef, limiteBanco, temMarcador,
  beneficioAnexarEnergiaDescarte, autoNocauteValeAPena, hasRuleBox, isEx,
  candidatosAlternativas, treinadorSemAlvoEvolucao, prizeValue,
  treinadorSemAlvoDescarte, treinadorSemAlvoCura, ehPokemonForaDeJogo,
  treinadorSemAlvoGeral, temPassiva, habilidadesSuprimidas, isEvolution,
  melhorOrdemCheckup, unidadesEnergiaAnexadas,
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
// --- Unidades reais de Energia (não cartas) ---
// Uma carta pode valer 2/3 unidades (Team Rocket's/Neo Upper/
// Ignition), pagar qualquer tipo (Prism/Legacy/Luminous/Neo
// Upper em Estágio 2) ou dobrar (Wild Growth: Básica de Grama
// vale 2). Contar `energias.length`/`e.tipo` no planejamento
// fazia a IA não anexar a Prism que destravava o ataque, gastar
// a Básica em vez da Team Rocket's que destravava sozinha e
// empilhar Energia em quem já pagava o custo. O pool abaixo é
// a lista de unidades, cada uma com os tipos que ela pode
// pagar, espelhando canPayCostInst/anexarEnergia do motor
// (quantidade/tipos flexíveis recalculam pela forma do alvo:
// preparar a evolução conta a Energia como ela valerá nela).
// Recuo também é em unidades COM o dobro do Wild Growth (c12):
// quem conta unidades usa unidadesEnergiaAnexadas do motor
// (mesma conta que paga o recuo e o Ancient Bulwark).
function maiorUnidadeEnergia(state, inst) {
  const dobro = tipoDobroEnergia(state, donoDeInst(state, inst));
  return Math.max(0, ...(inst?.energias || []).map((e) =>
    (e.quantidade || 1) * (dobro && isBasicEnergyId(e.id) &&
      e.tipo === dobro ? 2 : 1)));
}
// Como a carta de Energia valeria anexada num Pokémon desta
// forma (mesma regra de anexarEnergia/recalcularEnergiasAnexadas).
function energiaSimulada(state, id, alvoId) {
  const eff = effectDef(state, id)?.energia;
  const estagio = String(cardDef(state, alvoId)?.stage || '')
    .replace(/\s+/g, '');
  const quantidade = eff?.quantidadeSeEstagio2 && estagio === 'Stage2'
    ? eff.quantidadeSeEstagio2
    : eff?.quantidadeSeEvolucao && isEvolution(state, alvoId)
      ? eff.quantidadeSeEvolucao : (eff?.quantidade || 1);
  const flex = eff?.tiposFlexiveisSeEstagio2 && estagio === 'Stage2'
    ? eff.tiposFlexiveisSeEstagio2
    : eff?.tiposFlexiveisSeBasico && isBasicPokemon(state, alvoId)
      ? eff.tiposFlexiveisSeBasico
      : (eff?.tiposFlexiveisSeEstagio2 || eff?.tiposFlexiveisSeBasico)
        ? null : eff?.tiposFlexiveis;
  return { id, tipo: energyTypeOf(state, id), quantidade,
    ...(flex ? { tiposFlexiveis: flex } : {}) };
}
function tipoDobroEnergia(state, i) {
  if (i == null || i < 0) return null;
  for (const x of allPokemon(state.jogadores[i])) {
    if (habilidadesSuprimidas(state, x)) continue;
    const hab = habilidadesDef(state, x.id)
      .find((h) => /^energiaBasicaTipoValeDobro:/.test(h?.passiva || ''));
    if (hab) return hab.passiva.split(':')[1];
  }
  return null;
}
// Pool de unidades pagáveis de inst (forma alvoId), mais extras
// simulados (objetos de energiaSimulada ou tipo de Básica
// virtual, ex.: Energia que uma habilidade anexaria).
function poolEnergia(state, i, inst, { alvoId = inst.id, extras = [] } = {}) {
  const anexadas = (inst.energias || []).map((e) =>
    effectDef(state, e.id)?.energia
      ? energiaSimulada(state, e.id, alvoId) : e);
  const todas = [...anexadas, ...extras.map((x) =>
    typeof x === 'string'
      ? { id: null, tipo: x, quantidade: 1, virtualBasica: true } : x)];
  const dobro = tipoDobroEnergia(state, i);
  const pool = [];
  todas.forEach((e, idx) => {
    let tipos = e.tiposFlexiveis || [e.tipo];
    // Luminous só é flexível sem outra Especial anexada.
    if (e.id && effectDef(state, e.id)?.energia
        ?.tiposFlexiveisSeSemOutraEspecial &&
        todas.some((x, j) => j !== idx && x.id &&
          !isBasicEnergyId(x.id))) {
      tipos = ['Colorless'];
    }
    let q = e.quantidade || 1;
    if (dobro && e.tipo === dobro &&
        (e.virtualBasica || (e.id && isBasicEnergyId(e.id)))) q *= 2;
    for (let k = 0; k < q; k++) pool.push(tipos);
  });
  return pool;
}
// Quantas unidades ainda faltam para pagar o custo (tipo importa:
// unidade de Fogo não paga custo de Grama, só ocupa Incolor;
// unidade flexível paga qualquer específico que ela liste).
function faltamParaCusto(pool, custo) {
  const especificos = (custo || []).filter((c) => c !== 'Colorless');
  // Maior pareamento específico x unidade. Só unidades que pagam
  // algum específico entram, no máximo uma por específico de
  // cada assinatura idêntica (pool grande não explode a busca).
  const relevantes = [];
  const porAssinatura = {};
  for (const tipos of pool) {
    if (!tipos.some((t) => especificos.includes(t))) continue;
    const assinatura = tipos.join('/');
    porAssinatura[assinatura] = (porAssinatura[assinatura] || 0) + 1;
    if (porAssinatura[assinatura] <= especificos.length) {
      relevantes.push(tipos);
    }
  }
  let melhorPareados = 0;
  const memo = new Set();
  const buscar = (k, usadas, pareados) => {
    if (melhorPareados === especificos.length) return;
    if (k === especificos.length) {
      melhorPareados = Math.max(melhorPareados, pareados);
      return;
    }
    const chave = `${k}:${usadas}`;
    if (memo.has(chave)) return;
    memo.add(chave);
    buscar(k + 1, usadas, pareados);
    relevantes.forEach((tipos, idx) => {
      if (!(usadas & (1 << idx)) && tipos.includes(especificos[k])) {
        buscar(k + 1, usadas | (1 << idx), pareados + 1);
      }
    });
  };
  buscar(0, 0, 0);
  const incolores = (custo || []).length - especificos.length;
  return (especificos.length - melhorPareados) +
    Math.max(0, incolores - (pool.length - melhorPareados));
}
function especificasQueFaltam(pool, custo) {
  const livres = [...pool];
  const faltam = [];
  for (const c of custo || []) {
    if (c === 'Colorless') continue;
    // Unidade exata primeiro; depois a flexível mais restrita.
    let idx = livres.findIndex((t) => t.length === 1 && t[0] === c);
    if (idx < 0) {
      idx = livres.map((t, j) => [t, j])
        .filter(([t]) => t.includes(c))
        .sort((a, b) => a[0].length - b[0].length)[0]?.[1] ?? -1;
    }
    if (idx >= 0) livres.splice(idx, 1);
    else faltam.push(c);
  }
  return faltam;
}
function faltamAtaque(state, i, inst, custo, extras = [], alvoId = inst.id) {
  return faltamParaCusto(
    poolEnergia(state, i, inst, { alvoId, extras }), custo);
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
        // Unidades (motor desde 2026-12-31): carta que vale 2/3
        // e Basica dobrada contam pelo que fornecem.
        dano += (unidadesEnergiaAnexadas(state, inst) -
          unidadesEnergiaAnexadas(state, p.ativo)) * acao.n;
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
    if (!canPayCostInst(state, inst, attackCost(state, inst, idx))) return;
    // Ataque parcial (efeito não suportado): só o dano base conta.
    let dano = danoEstimado(state, donoDeInst(state, inst), inst, idx);
    if (alvo) {
      // Prevenção/redução do alvo contam: ameaça prevenida não é
      // letal (ativoCondenado) nem nocaute (auditoria IA 08/1).
      dano = danoEstimadoContraAlvo(state, donoDeInst(state, inst),
        inst, idx, alvo, donoDeInst(state, alvo), dano,
        { comoAtivo: true });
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
        if (!candidatos.length && !dano) return INUTIL;
        if (acao.destino === 'banco' && p.banco.length >= limiteBanco(state, i) && !dano) return INUTIL;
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
        valor += opp.ativo?.energias.length
          ? 15 * maiorUnidadeEnergia(state, opp.ativo) : -5;
        break;
      case 'trocarAtivoOponente': {
        // Troca opcional (M3) sem Banco do oponente: o ataque
        // ainda vale pelo dano; só é inútil sem dano nenhum.
        if (!opp.banco.length) {
          if (!dano) return INUTIL;
          break;
        }
        const ativoPronto = opp.ativo && danoPagavelMaximo(state, opp.ativo, inst) > 0;
        const bancoPronto = opp.banco.some((b) => danoPagavelMaximo(state, b, inst) > 0);
        valor += 25 + unidadesEnergiaAnexadas(state, opp.ativo) * 8 + (ativoPronto ? 25 : 0);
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
        // Moedas por unidade anexada (motor desde 2026-12-31).
        const moedasDefensor = opp.ativo
          ? unidadesEnergiaAnexadas(state, opp.ativo) : 0;
        const chance = acao.tipo ===
            'moedasEnergiaDefensorEscolherCondicao'
          ? (moedasDefensor ? 1 - 0.5 ** moedasDefensor : 0)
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
        // Dano é por carta descartada (motor), mas a perda é em
        // unidades: Básica dobrada pelo Wild Growth vale 2.
        const tipoDescartado = acao.tipos[contagens.indexOf(descartadas)];
        valor -= descartadas * 14 *
          (tipoDobroEnergia(state, i) === tipoDescartado ? 2 : 1);
        break;
      }
      case 'impedirAtaqueDefensor': valor += 55; break;
      case 'impedirRecuoDefensor': valor += 18; break;
      case 'efeitoDefensivoSi':
        valor += acao.efeito === 'previneDanoEfeitos' ? 40 : 28; break;
      case 'descartarEnergiaSi': {
        // Perder carta que vale 2/3 unidades pesa pelas unidades;
        // descartar N cartas, o motor poupa Especial/múltipla,
        // então conta as N mais baratas em unidades.
        const dobroSi = tipoDobroEnergia(state, i);
        const unidadesDe = (e) => (e.quantidade || 1) *
          (dobroSi && isBasicEnergyId(e.id) && e.tipo === dobroSi
            ? 2 : 1);
        // Descartar N Energy e em unidades: as mais baratas que
        // cobrem N (uma dupla sozinha cobre N=2).
        let unidades = 0;
        if (acao.todos) {
          unidades = unidadesEnergiaAnexadas(state, inst);
        } else {
          for (const e of [...inst.energias].sort((a, b) =>
              unidadesDe(a) - unidadesDe(b) ||
              (isBasicEnergyId(b.id) ? 1 : 0) -
                (isBasicEnergyId(a.id) ? 1 : 0))) {
            if (unidades >= (acao.n || 1)) break;
            unidades += unidadesDe(e);
          }
        }
        valor -= unidades * 14; break;
      }
      case 'descartarEnergiaDefensor':
        // O motor mira Especial/múltipla do Defensor: tirar a
        // carta de 2/3 unidades vale pelas unidades tiradas.
        valor += opp.ativo?.energias.length
          ? 30 * maiorUnidadeEnergia(state, opp.ativo) : -5; break;
      case 'trocarBancoOponente': valor += 35; break;
      case 'trocarSiBanco':
        // Idem: sem Banco próprio, ataque com dano continua valendo
        // (troca opcional M3 só não acontece).
        if (!p.banco.length) {
          if (!dano) return INUTIL;
          break;
        }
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
    // Fraqueza/Resistência E prevenção/redução do Defensor: sem
    // isso, atacar imunidade valia score de nocaute e bloqueava
    // recuo/Switch para sempre (auditoria IA 08, achado 1).
    dano = danoEstimadoContraAlvo(state, i, inst, ataqueIndex,
      opp.ativo, 1 - i, dano);
  }
  const custo = attackCost(state, inst, ataqueIndex) || [];
  let score = dano + valor - custo.length * 2;
  const nocaute = opp.ativo && dano >= remainingHp(state, opp.ativo);
  if (nocaute) {
    const defOpp = cardDef(state, opp.ativo.id);
    // Prêmio de verdade (Mega ex 3, ex/V 2): entre dois nocautes,
    // o que rende mais Prêmios — e fecha a partida — vem primeiro.
    score += 1000 + prizeValue(state, opp.ativo) * 120 +
      (p.premios.length <= prizeValue(state, opp.ativo) ? 500 : 0);
  }
  // Autonocaute sem levar o oponente junto não vale.
  const danoSi = acoes.filter((a) => a.tipo === 'danoSiMesmo')
    .reduce((s, a) => s + a.n, 0);
  if (danoSi >= remainingHp(state, inst) && !nocaute) score -= 400;
  return score;
}

function ataquesAvaliados(state, i, inst) {
  const def = cardDef(state, inst.id);
  const dono = donoDeInst(state, inst);
  const pool = poolEnergia(state, dono >= 0 ? dono : i, inst);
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
    // canPayCostInst enxerga Energia que vale dobro (Wild Growth)
    // e tipos flexíveis como o motor; canPayCost puro passava o
    // turno com ataque pagável na mesa.
    const pagavel = canPayCostInst(state, inst, custo);
    out.push({
      idx, score, custo, alvoId: inst.id,
      // Faltam em unidades/tipos reais (pool), não cartas: com
      // Ignition anexada faltava 3 p/ custo 4 na conta antiga.
      // Pseudo fora de campo (evolução/baixar) não tem dono p/ o
      // canPayCostInst enxergar Wild Growth nem a forma nova:
      // aí o pool (que recalcula pela forma) decide o pagável.
      faltam: faltamParaCusto(pool, custo),
      pagavel: dono >= 0 ? pagavel : faltamParaCusto(pool, custo) === 0,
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
  const dono = donoDeInst(state, inst);
  return melhor + remainingHp(state, inst) * 0.4 +
    poolEnergia(state, dono >= 0 ? dono : i, inst).length * 10;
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
    const basica = isBasicEnergyId(id);
    // Uma opção por carta distinta, não por tipo: Básica Psíquica
    // e Team Rocket's (2 flexíveis) são o mesmo tipo na mão, mas
    // só a segunda destrava custo PP; Prism e Legacy são as duas
    // Incolor, mas a Legacy se guarda. O desconto de Especial
    // abaixo continua preferindo a Básica quando ela basta.
    if (!naMao.some((e) => e.id === id)) {
      naMao.push({ idx, tipo, basica, id });
    }
  });
  if (!naMao.length) return null;
  const emCampo = [p.ativo, ...p.banco].filter(Boolean);
  const oppAtivoPlano = state.jogadores[1 - i].ativo;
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
      // Auditoria Energias E9: Team Rocket's Energy só anexa em
      // Team Rocket's (o plano ignorava e attachEnergy recusava,
      // gastando a anexação do turno); Jet Energy no Banco troca
      // o Ativo na hora, então só entra no plano p/ o Ativo.
      const effEnergia = effectDef(state, energia.id)?.energia;
      if (effEnergia?.somenteNomeContem &&
          !(nome || '').includes(effEnergia.somenteNomeContem)) continue;
      if (!ehAtivo && (effEnergia?.aoAnexarMao?.acoes || [])
          .some((a) => a.tipo === 'trocarComAtivoSeBanco')) continue;
      let valor = 0;
      let desbloqueia = false;
      let ataqueScore = 0;
      let planoRecuo = false;
      let recuoDestrava = false;
      let escalaCruza = false;
      let desbloqueiaAlgum = false;
      // Como esta carta valeria neste Pokémon (quantidade/tipos
      // flexíveis pela forma dele; p/ ataque da evolução, pela
      // forma evoluída, que é como ela valerá depois de evoluir).
      const extraAqui = energiaSimulada(state, energia.id, inst.id);
      for (const atk of avaliados) {
        const faltamDepois = faltamAtaque(state, i, inst, atk.custo,
          [energiaSimulada(state, energia.id, atk.alvoId)], atk.alvoId);
        if (faltamDepois >= atk.faltam) continue; // não ajuda este ataque
        // Ganho limitado: o bônus de nocaute (+1000) do attackScore
        // serve p/ escolher o ataque de agora, não p/ a Energia ir
        // preparar no banco um nocaute daqui a 3 turnos em vez de
        // destravar o ataque do Ativo neste turno.
        const ganho = Math.min(atk.score - scoreAtual, 250);
        let v;
        if (faltamDepois === 0) {
          desbloqueiaAlgum = true;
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
          unidadesEnergiaAnexadas(state, inst) < custoRecuo) {
        // Recuo em unidades com dobro de Wild Growth (c12):
        // Ignition anexada já paga recuo 3 sozinha, 1 Grama
        // Básica anexada com Meganium paga recuo 2, e anexar
        // Grama Básica cobre falta de até 2 neste turno.
        const faltaRecuo = custoRecuo -
          unidadesEnergiaAnexadas(state, inst);
        const extraUnidades = extraAqui.quantidade *
          (energia.basica &&
            extraAqui.tipo === tipoDobroEnergia(state, i) ? 2 : 1);
        recuoDestrava = faltaRecuo <= extraUnidades;
        const v = recuoDestrava
          ? 90 + Math.min(bancoPronto.score, 200) * 0.8
          : 70 + Math.min(bancoPronto.score, 200) * 0.6;
        if (v >= valor) planoRecuo = true;
        valor = Math.max(valor, v);
      }

      // Ataque já pagável que escala com Energia: anexar p/ cruzar
      // o nocaute (ou dano relevante) vale, mesmo além do custo.
      if (ehAtivo && oppAtivoPlano && !semAtaqueAgora) {
        for (const atk of avaliados) {
          if (!atk.pagavel) continue;
          let ganhoDano = 0;
          for (const acao of acoesDoAtaque(state, inst, atk.idx)) {
            // Unidades que esta carta soma neste Pokemon (motor
            // conta unidades/flexivel desde 2026-12-31).
            const qExtra = extraAqui.quantidade *
              (energia.basica &&
                extraAqui.tipo === tipoDobroEnergia(state, i) ? 2 : 1);
            let tiposExtraAqui = extraAqui.tiposFlexiveis ||
              [extraAqui.tipo];
            if (effEnergia?.tiposFlexiveisSeSemOutraEspecial &&
                inst.energias.some((e) => !isBasicEnergyId(e.id))) {
              tiposExtraAqui = ['Colorless'];
            }
            if (acao.tipo === 'danoExtraEnergiaExtra') {
              const antes = unidadesEnergiaAnexadas(state, inst);
              const limiar = atk.custo.length + (acao.extra || 0);
              if (antes < limiar && antes + qExtra >= limiar) {
                ganhoDano += acao.n || 0;
              }
            } else if (acao.tipo === 'danoExtraPor') {
              const f = acao.fonte || '';
              const tipoFonte = f.includes(':') ? f.split(':')[1] : null;
              // energiaEspecialSi e "Special Energy CARD"
              // (Cinccino): soma 1 carta, nao unidades.
              const soma = f === 'energiaSi' ||
                  f === 'energiaAtivosAmbos' ? qExtra
                : f === 'energiaBasicaSi'
                  ? (energia.basica ? qExtra : 0)
                : f === 'energiaEspecialSi'
                  ? (energia.basica ? 0 : 1)
                : ((f.startsWith('energiaTipoSi:') ||
                    f.startsWith('energiaTipoTodosSeus:')) &&
                    tiposExtraAqui.includes(tipoFonte)) ? qExtra
                : (f === 'energiaFogoEletricoSeus' &&
                    ['Fire', 'Lightning'].some((t) =>
                      tiposExtraAqui.includes(t))) ? qExtra
                : 0;
              ganhoDano += (acao.n || 0) * soma;
            }
          }
          if (!ganhoDano) continue;
          escalaCruza = true; // bônus vale neste turno
          const danoAgora = danoContraAlvo(state, i, inst, oppAtivoPlano);
          const hp = remainingHp(state, oppAtivoPlano);
          if (danoAgora < hp && danoAgora + ganhoDano >= hp) {
            valor = Math.max(valor, 260);
          } else if (ganhoDano >= 30 && danoAgora < hp) {
            valor = Math.max(valor, 55 + ganhoDano * 0.5);
          }
        }
      }
      if (!energia.basica) valor -= 22; // Especial guardada p/ quando importa
      // Legacy vale o Prêmio que ela poupa: gasta-se depois da
      // Prism/Luminous que destravam o mesmo ataque.
      if (effEnergia?.premioMenosUmaVezJogo) valor -= 15;
      // Ignition descarta no fim do turno: só vale anexar se
      // destrava ataque do Ativo/recuo/nocaute NESTE turno;
      // preparar o Banco (mesmo destravando o ataque dele) ou
      // progredir com ela é jogar a carta fora.
      if (effEnergia?.descartaFimTurno &&
          !(ehAtivo && desbloqueiaAlgum) &&
          !recuoDestrava && !escalaCruza) continue;
      if (valor <= 0) continue;
      // Tipo específico que faltava vale mais; gastar o tipo que outro
      // Pokémon precisa como específico num espaço Incolor vale menos.
      // Flexível conta pelos tipos que ela pode pagar aqui/no outro.
      const tiposExtra = extraAqui.tiposFlexiveis || [extraAqui.tipo];
      const especificaAqui = avaliados.some((a) =>
        especificasQueFaltam(
          poolEnergia(state, i, inst, { alvoId: a.alvoId }), a.custo)
          .some((t) => tiposExtra.includes(t)));
      if (especificaAqui) valor += 6;
      else if (emCampo.some((outro) => {
        if (outro === inst) return false;
        const extraOutro = energiaSimulada(state, energia.id, outro.id);
        const tiposOutro = extraOutro.tiposFlexiveis || [extraOutro.tipo];
        return ataquesAvaliados(state, i, outro).some((a) =>
          especificasQueFaltam(poolEnergia(state, i, outro), a.custo)
            .some((t) => tiposOutro.includes(t)));
      })) {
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
        melhor = { inst, ehAtivo, energiaIdx: energia.idx, tipo: energia.tipo, energiaId: energia.id, basica: energia.basica, valor, desbloqueia, ataqueScore };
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
      // Energia movida vale como valerá em quem entra (motor
      // reanexa: Ignition movida p/ Evolução continua 3, Prism
      // movida p/ Evolução perde o flexível). Mover 1: tenta
      // cada carta; mover todas (Scramble): todas de uma vez.
      const conjuntos = moveEnergias >= p.ativo.energias.length
        ? [p.ativo.energias]
        : p.ativo.energias.map((e) => [e]);
      for (const conjunto of conjuntos) {
        const extras = conjunto.map((e) =>
          energiaSimulada(state, e.id, b.id));
        for (const atk of ataquesAvaliados(state, i, b)) {
          if (faltamAtaque(state, i, b, atk.custo, extras) === 0) {
            score = Math.max(score, atk.score);
          }
        }
      }
    }
    // Fodder: salvar Ativo condenado de 2+ Prêmios trocando por
    // quem entrega menos, mesmo sem ataque pronto.
    if (score === -Infinity && ativoCondenado(state, i) &&
        prizeValue(state, p.ativo) > prizeValue(state, b)) {
      score = -20;
    }
    if (score > -Infinity && (!melhor || score > melhor.score)) {
      melhor = { banco: b, score };
    }
  }
  if (!melhor) return null;
  const paraAtacar = trocaParaAtacarVale(ativoScore, melhor.score);
  const vale = paraAtacar ||
    (ativoCondenado(state, i) &&
      prizeValue(state, p.ativo) > prizeValue(state, melhor.banco)) ||
    (melhor.score > ativoScore &&
      (ativoCondenado(state, i) || remainingHp(state, p.ativo) <= 40));
  return { ...melhor, ativoScore, paraAtacar, vale };
}


// Dano que inst causa neste alvo específico (Fraqueza/Resistência
// e prevenção/redução do alvo, como Ativo): gust e dano extra.
function danoContraAlvo(state, i, inst, alvo) {
  if (!inst || !alvo) return 0;
  let melhor = 0;
  for (const atk of ataquesAvaliados(state, i, inst)) {
    const p = state.jogadores[i];
    // Anexação manual deste turno pode ser Especial múltipla/
    // flexível da mão (Ignition destrava custo 3 de uma vez),
    // não só Básica faltando exatamente 1.
    const energiasMao = p.energiaAnexada ? []
      : [...new Set(p.mao.filter((id) => isBasicEnergyId(id) ||
          cardDef(state, id)?.category === 'Energy'))]
        .filter((id) => {
          const eff = effectDef(state, id)?.energia;
          return !eff?.somenteNomeContem ||
            (cardDef(state, inst.id)?.name || '')
              .includes(eff.somenteNomeContem);
        });
    const pagavel = atk.pagavel || energiasMao.some((id) =>
      faltamAtaque(state, i, inst, atk.custo,
        [energiaSimulada(state, id, inst.id)]) === 0);
    if (!pagavel) continue;
    const dano = danoEstimadoContraAlvo(state, i, inst, atk.idx,
      alvo, 1 - i, danoEstimado(state, i, inst, atk.idx),
      { comoAtivo: true });
    melhor = Math.max(melhor, dano);
  }
  return melhor;
}
// Gust (Boss's Orders e afins): só vale se muda o turno — nocaute
// alcançável no Banco (mirando Prêmio/ameaça, não só menor HP),
// ou prender um Pokémon sem Energia/recuo caro no lugar de um
// Ativo ameaçador. Sem isso, o Apoiador fica na mão: antes era
// "sempre útil" e puxava o menor HP, às vezes trazendo o atacante
// pronto e salvando o Ativo adversário quase nocauteado.
function avaliarGust(state, i) {
  const p = state.jogadores[i];
  const opp = state.jogadores[1 - i];
  if (!p.ativo || !opp.ativo || !opp.banco.length) return null;
  if (isFirstPlayerFirstTurn(state, i) ||
      p.ativo.condicoes?.adormecido || p.ativo.condicoes?.paralisado) {
    return null;
  }
  const danoAtivo = danoContraAlvo(state, i, p.ativo, opp.ativo);
  const koAtivo = danoAtivo >= remainingHp(state, opp.ativo);
  let melhor = null;
  for (const b of opp.banco) {
    // Quem ataca pode ser quem entra do banco (Prime Catcher/
    // Switch/recuo), não só o Ativo atual.
    const dano = Math.max(danoContraAlvo(state, i, p.ativo, b),
      ...p.banco.map((x) => danoContraAlvo(state, i, x, b)));
    const ko = dano >= remainingHp(state, b);
    const premios = prizeValue(state, b);
    const ameaca = danoPagavelMaximo(state, b, p.ativo);
    // Preso: unidades anexadas não pagam o recuo e nenhum
    // ataque já é pagável (1 carta de 3 unidades não está presa
    // em recuo 3; 1 Básica em recuo 3 está).
    const preso = (retreatCost(state, b) ?? 0) >= 2 &&
      unidadesEnergiaAnexadas(state, b) < retreatCost(state, b) &&
      danoPagavelMaximo(state, b, p.ativo) === 0;
    let valor = -Infinity;
    if (ko && (!koAtivo ||
        premios > prizeValue(state, opp.ativo) ||
        p.premios.length <= premios)) {
      valor = 1000 + premios * 300 + ameaca -
        remainingHp(state, b) * 0.2;
    } else if (!koAtivo && preso && dano >= 50 &&
        danoPagavelMaximo(state, opp.ativo, p.ativo) >= 60) {
      valor = 300 + dano + (retreatCost(state, b) || 0) * 40;
    }
    if (valor > -Infinity && (!melhor || valor > melhor.valor)) {
      melhor = { banco: b, valor, ko };
    }
  }
  return melhor;
}
// Refresh de mão (Carmine/Lillie/Lacey): mão grande ou com outro
// Apoiador/evolução aproveitável não se joga fora por cartas novas.
function refreshMaoVale(state, i, id, compra) {
  const p = state.jogadores[i];
  if (p.deck.length <= compra) return false;
  const outras = p.mao.filter((x) => x !== id);
  const temApoiador = outras.some((x) =>
    cardDef(state, x)?.trainerType === 'Supporter');
  const nomesEmCampo = new Set(allPokemon(p)
    .map((x) => cardDef(state, x.id)?.name));
  const temEvolucao = outras.some((x) => {
    const d = cardDef(state, x);
    return d?.category === 'Pokemon' && d.evolveFrom &&
      nomesEmCampo.has(d.evolveFrom);
  });
  if (p.mao.length <= compra) return true;
  if (p.mao.length === compra + 1 && !temApoiador && !temEvolucao) {
    return true;
  }
  return p.mao.length <= 4 && !temEvolucao;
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
    // 2º slot do Rotom (passiva em jogo): o motor aceita.
    const rotomDuas = allPokemon(p)
      .some((x) => temPassiva(state, x, 'rotomDuasFerramentas'));
    const alvos = [p.ativo, ...p.banco].filter((inst) => inst &&
      (!inst.ferramenta || (rotomDuas && !inst.ferramenta2 &&
        (cardDef(state, inst.id)?.name || '').includes('Rotom'))) &&
      (!marcadorFerr || temMarcador(state, inst, marcadorFerr)));
    if (!alvos.length) return { util: false };
    // TM Fluorite: só equipa se houver Tera seu ferido p/ curar.
    const curaMarc = (eff?.ferramenta?.ataque?.acoes || [])
      .find((a) => a.tipo === 'curarCadaSeu' && a.marcador);
    if (curaMarc && !allPokemon(p).some((x) =>
        temMarcador(state, x, curaMarc.marcador) && x.dano >= 50)) {
      return { util: false };
    }
    const ferr = eff?.ferramenta || {};
    const relevantes = alvos.filter((inst) => {
      const d = cardDef(state, inst.id);
      if (ferr.nomePokemon === 'Basic' && d?.stage !== 'Basic') return false;
      if (ferr.nomePokemon && ferr.nomePokemon !== 'Basic' &&
          !(d?.name || '').includes(ferr.nomePokemon)) return false;
      if (ferr.recuoMenos && (retreatCost(state, inst) ?? 0) <= 1) return false;
      return true;
    });
    if (!relevantes.length) return { util: false };
    relevantes.sort((a, b) =>
      (potencial(state, i, b) + (ferr.recuoMenos
        ? (retreatCost(state, b) || 0) * 25 : 0)) -
      (potencial(state, i, a) + (ferr.recuoMenos
        ? (retreatCost(state, a) || 0) * 25 : 0)));
    // Prioridade 45 = limiar do Médio/Nivelado ("usa quase tudo"):
    // com 40, Médio/Nivelado nunca equipavam Ferramenta (auditoria
    // IA 08, achado 6). Fácil (limiar 62) continua sem equipar.
    return { util: true, prioridade: 45, alvo: relevantes[0].uid };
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
    // Não joga Estádio que só prejudica o próprio lado (auditoria
    // IA 08, achado 2): antes qualquer Estádio diferente do atual
    // era "útil", inclusive trocando Area Zero (Banco 8) por outro
    // com 7 no Banco e descartando 2 Pokémon próprios.
    const novoLimite = bancoMarc && allPokemon(p)
        .some((x) => temMarcador(state, x, bancoMarc.marcador))
      ? bancoMarc.max : 5;
    if (p.banco.length > novoLimite) return { util: false };
    const passiva = eff?.treinador?.passiva;
    const meus = allPokemon(p);
    const deles = allPokemon(opp);
    if (passiva === 'ferramentasSemEfeito') {
      const minhasFerr = meus.filter((x) => x.ferramenta).length;
      const delesFerr = deles.filter((x) => x.ferramenta).length;
      if (minhasFerr && !delesFerr) return { util: false };
      if (minhasFerr > delesFerr) return { util: false };
    }
    // Trocar o Jamming Tower atual reativa as Ferramentas do
    // oponente: se só ele tem Ferramenta, o atual está trabalhando.
    const passivaAtual = state.estadio &&
      effectDef(state, state.estadio)?.treinador?.passiva;
    if (passivaAtual === 'ferramentasSemEfeito' &&
        passiva !== 'ferramentasSemEfeito' &&
        deles.some((x) => x.ferramenta) &&
        !meus.some((x) => x.ferramenta)) {
      return { util: false };
    }
    const semHab = (lista, filtro) => lista.filter((x) =>
      filtro(x) && (cardDef(state, x.id)?.abilities || []).length).length;
    if (passiva === 'evolucoesSemHabilidades') {
      const ehEvo = (x) => cardDef(state, x.id)?.stage &&
        cardDef(state, x.id).stage !== 'Basic';
      if (semHab(meus, ehEvo) >= semHab(deles, ehEvo) &&
          semHab(meus, ehEvo) > 0) return { util: false };
      if (!semHab(deles, ehEvo)) return { util: false };
    }
    const mSemHabTipo = /^semHabilidadesTipo:(.+)$/.exec(passiva || '');
    if (mSemHabTipo) {
      const doTipo = (x) =>
        (cardDef(state, x.id)?.types || []).includes(mSemHabTipo[1]);
      if (semHab(meus, doTipo) > 0 &&
          semHab(meus, doTipo) >= semHab(deles, doTipo)) {
        return { util: false };
      }
      if (!semHab(deles, doTipo)) return { util: false };
    }
    if (passiva === 'previneDanoSemCaixaDeExV') {
      // Protege quem não tem Caixa de ex/V: se o Ativo adversário
      // é o protegido e o meu é ex/V, só ajuda o oponente.
      const protege = (inst) => inst && !hasRuleBox(state, inst.id);
      const bateExV = (inst) => inst && (isEx(state, inst.id) ||
        /\bV(MAX|STAR|UNION)?$/.test(cardDef(state, inst.id)?.name || ''));
      if (protege(opp.ativo) && bateExV(p.ativo) &&
          !(protege(p.ativo) && bateExV(opp.ativo))) {
        return { util: false };
      }
    }
    const hpMenos = eff?.treinador?.hpMenosEstagio2Ambos;
    if (hpMenos) {
      const ehEst2 = (x) =>
        String(cardDef(state, x.id)?.stage || '').replace(/\s+/g, '') ===
          'Stage2';
      // Derrubaria Pokémon próprio (HP restante <= redução) ou só
      // encolhe os próprios Estágio 2: não joga.
      if (meus.some((x) => ehEst2(x) && remainingHp(state, x) <= hpMenos)) {
        return { util: false };
      }
      if (meus.some(ehEst2) && !deles.some(ehEst2)) {
        return { util: false };
      }
    }
    const danoNome = eff?.treinador?.danoExtraNomeAmbos;
    if (danoNome &&
        deles.some((x) =>
          (cardDef(state, x.id)?.name || '').includes(danoNome.nome)) &&
        !meus.some((x) =>
          (cardDef(state, x.id)?.name || '').includes(danoNome.nome))) {
      return { util: false };
    }
    const redNome = eff?.treinador?.reducaoNomeAmbos;
    if (redNome &&
        deles.some((x) =>
          (cardDef(state, x.id)?.name || '').includes(redNome.nome)) &&
        !meus.some((x) =>
          (cardDef(state, x.id)?.name || '').includes(redNome.nome))) {
      return { util: false };
    }
    // Idem Ferramenta: 45 alcança o limiar do Médio/Nivelado, sem
    // o Fácil passar a jogar Estádio (auditoria IA 08, achado 6).
    // Os vetos de Estádio prejudicial acima continuam valendo.
    return { util: state.estadio !== id, prioridade: 45 };
  }
  if (!condicaoUsoTreinadorSatisfeita(state, i, p.mao.indexOf(id), eff)) {
    return { util: false };
  }
  // Custo de descarte (Ultra Bola 2, Iris/Canari/Morty 1, Caixa
  // Secreta 3): sem outras cartas suficientes na mão, nem tenta.
  const custoDescartar = custoDescartarMaoTreinador(eff);
  if (custoDescartar && p.mao.length - 1 < custoDescartar) {
    return { util: false };
  }
  // Custo de descarte não pode comer a Energia que destrava o
  // ataque forte/nocaute do Ativo neste turno (auditoria IA 08,
  // achado 4): Treinador roda antes da anexação, então sem carta
  // sobrando p/ pagar o custo além dessa Energia, guarda a busca
  // p/ depois de anexar/atacar. Com sobra, o descarte automático
  // contextual já preserva a Energia essencial.
  if (custoDescartar && !p.energiaAnexada &&
      p.mao.some((x) => isBasicEnergyId(x))) {
    const plano = planoEnergia(state, i);
    if (plano?.ehAtivo && plano.desbloqueia &&
        plano.ataqueScore >= ATACA_BEM &&
        p.mao.length - 2 < custoDescartar) {
      return { util: false };
    }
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
  if (eff?.treinador?.terminaTurno && p.ativo &&
      (melhorPagavel(state, i, p.ativo)?.score ?? 0) > 5) {
    return { util: false }; // não joga fora um ataque pronto (Misty)
  }
  let prioridade = def.trainerType === 'Supporter' ? 50 : 58;
  let alvoBanco;
  let filaEscolhas;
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
  // Sem nenhum efeito possível com informação pública (Switch sem
  // Banco, Boss sem Banco do oponente...): nunca tenta (o motor
  // bloqueia; tentar só gastaria a ação da IA).
  if (treinadorSemAlvoGeral(state, i, eff)) return { util: false };
  const acoesTreinador = eff?.treinador?.acoes || [];
  for (const acao of acoesTreinador) {
    switch (acao.tipo) {
      case 'comprar':
        if (p.deck.length <= 2) return { util: false }; // não acelera o deck vazio
        if (p.deck.length <= 10 && p.mao.length >= 7) {
          return { util: false }; // freio de deck-out: mão já cheia
        }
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
        if (p.deck.length <= 6 && p.mao.length >= 8) {
          return { util: false }; // freio de deck-out
        }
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
        if (p.deck.length <= acao.n + 1) return { util: false };
        if (p.mao.length >= acao.n + 1 && opp.mao.length <= acao.n) {
          return { util: false };
        }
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
        if (gustVale && acoesTreinador[0]?.tipo === 'trocarBancoOponente') {
          // Prime Catcher: as DUAS escolhas pré-semeadas (gust +
          // quem entra do seu banco, o melhor p/ atacar o alvo).
          const gust = avaliarGust(state, i);
          if (!gust) return { util: false };
          const entrada = [...p.banco].sort((a, b) =>
            danoContraAlvo(state, i, b, gust.banco) -
            danoContraAlvo(state, i, a, gust.banco))[0];
          if (!entrada ||
              danoContraAlvo(state, i, entrada, gust.banco) <
                remainingHp(state, gust.banco)) {
            return { util: false };
          }
          prioridade = 96;
          filaEscolhas = [[gust.banco.uid], [entrada.uid]];
          trocaParaAtacar = true;
        } else if (troca?.vale) {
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
      case 'moedaDescartarEnergiaPokemonOponente': {
        if (!allPokemon(opp).some((x) => x.energias.length)) return { util: false };
        // Tirar carta de 2/3 unidades vale mais que Básica.
        const maior = Math.max(...allPokemon(opp)
          .map((x) => maiorUnidadeEnergia(x)));
        prioridade += 10 + (maior - 1) * 5; break;
      }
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
      case 'trocarBancoOponente': {
        const gust = avaliarGust(state, i);
        if (!gust) return { util: false };
        prioridade = gust.ko ? 96 : 72;
        if (acoesTreinador[0] === acao) alvoBanco = gust.banco.uid;
        break;
      }
      case 'efeitoJogadorDanoExtraContraEx':
      case 'efeitoJogadorDanoExtra': {
        // Black Belt/Premium Power: só se o bônus cruza o nocaute
        // neste turno; sem ataque ou já nocauteando, guarda.
        if (!p.ativo || !opp.ativo) return { util: false };
        if (acao.tipo === 'efeitoJogadorDanoExtraContraEx' &&
            !isEx(state, opp.ativo.id)) return { util: false };
        if (acao.tipoPokemon &&
            !(cardDef(state, p.ativo.id)?.types || [])
              .includes(acao.tipoPokemon)) return { util: false };
        const dano = danoContraAlvo(state, i, p.ativo, opp.ativo);
        const hp = remainingHp(state, opp.ativo);
        if (!dano || dano >= hp || dano + (acao.n || 0) < hp) {
          return { util: false };
        }
        prioridade = 97;
        break;
      }
      case 'revelarMaoDescartarItens':
        if (!opp.mao.length) return { util: false };
        prioridade += opp.mao.length >= 5 ? 14 : 4;
        break;
      case 'trocarAtivoNomeAmbos': {
        const meu = p.banco.some((b) =>
          (cardDef(state, b.id)?.name || '').includes(acao.nome));
        const dele = opp.banco.some((b) =>
          (cardDef(state, b.id)?.name || '').includes(acao.nome));
        if (!meu && !dele) return { util: false };
        if (!avaliarGust(state, i) && !melhorTrocaBanco(state, i)?.vale) {
          return { util: false };
        }
        prioridade += 16;
        break;
      }
      case 'descartarMaoComprar':
      case 'embaralharMaoComprarSi':
      case 'embaralharMaoComprarSePremiosOponente': {
        const compra = acao.tipo === 'embaralharMaoComprarSi' &&
            p.premios.length === 6 ? (acao.nPremios6 || acao.n)
          : acao.tipo === 'embaralharMaoComprarSePremiosOponente' &&
              opp.premios.length <= (acao.maxPremios ?? 3)
            ? (acao.n2 || acao.n) : acao.n;
        if (!refreshMaoVale(state, i, id, compra)) {
          return { util: false };
        }
        prioridade += 24;
        break;
      }
      case 'descartarFerramentasEscolhidas':
        if (!allPokemon(opp).some((x) => x.ferramenta)) {
          return { util: false };
        }
        prioridade += 12;
        break;
      case 'descartarEnergiaEspecialUmOponente':
      case 'descartarFerramentaEEnergiaEspecialUmOponente':
        if (!allPokemon(opp).some((x) =>
            x.energias.some((e) => !isBasicEnergyId(e.id)) ||
            (acao.tipo === 'descartarFerramentaEEnergiaEspecialUmOponente' &&
              x.ferramenta))) return { util: false };
        prioridade += 12;
        break;
      case 'descartarFerramentaOuEnergiaEspecialOuEstadio':
        if (!state.estadio && !allPokemon(opp).some((x) =>
            x.ferramenta ||
            x.energias.some((e) => !isBasicEnergyId(e.id)))) {
          return { util: false };
        }
        prioridade += 12;
        break;
      case 'voltarPokemonSeuMao':
        // Scoop/Turo: só salva quem está bem ferido/condenado e
        // tem substituto; não desmonta o campo à toa.
        if (!p.banco.length || !p.ativo ||
            (p.ativo.dano < 80 && !ativoCondenado(state, i) &&
              !Object.keys(p.ativo.condicoes || {}).length)) {
          return { util: false };
        }
        prioridade += 14;
        break;
      case 'buscarEnergiaTiposDiferentesMaoEAnexar': {
        const tiposDeck = new Set(p.deck.filter((x) =>
          isBasicEnergyId(x)).map((x) => energyTypeOf(state, x)));
        const precisa = allPokemon(p).some((x) =>
          ataquesAvaliados(state, i, x).some((a) => a.faltam > 0));
        if (!tiposDeck.size || !precisa) return { util: false };
        prioridade += 16;
        break;
      }
      default: break;
    }
  }
  return { util: true, prioridade, alvoBanco, filaEscolhas, trocaParaAtacar };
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
  if (p.ativo.naoPodeRecuarAte >= state.contagemTurnos) return null;
  if (p.ativo.condicoes?.envenenado && (p.efeitosJogador || [])
      .some((e) => e.tipo === 'envenenadosNaoRecuam' &&
        e.expiraContagem >= state.contagemTurnos)) return null;
  const custo = retreatCost(state, p.ativo);
  // Unidades, não cartas (Energia que vale 2/3 paga recuo
  // sozinha; Básica dobrada pelo Wild Growth vale 2 — c12).
  const unidades = unidadesEnergiaAnexadas(state, p.ativo);
  if (!Number.isFinite(custo) || unidades < custo) return null;
  const ativoPagavel = melhorPagavel(state, i, p.ativo);
  const ativoScore = ativoPagavel?.score ?? -20;
  if (ativoScore >= 1000) return null; // nocaute na mão: ataca, não recua
  const condenado = ativoCondenado(state, i);
  let melhor = null;
  for (const b of p.banco) {
    const bancoPagavel = melhorPagavel(state, i, b) ||
      (condenado && prizeValue(state, p.ativo) > prizeValue(state, b)
        ? { score: -20 } : null);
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
      canPayCostInst(state, p.ativo, attackCost(state, p.ativo, idx)))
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
        const dano = opp.ativo
          ? danoEstimadoContraAlvo(state, i, p.ativo, atk.idx,
              opp.ativo, 1 - i, valor)
          : valor;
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
function energiaMaoReservada(state, i, tipo, copias = null) {
  const p = state.jogadores[i];
  if (!p.ativo || p.energiaAnexada || isFirstPlayerFirstTurn(state, i) ||
      p.ativo.condicoes?.adormecido || p.ativo.condicoes?.paralisado) {
    return false;
  }
  // copias: quantas restariam na mão numa simulação (habilidade
  // que anexa mais de uma por uso); sem isso, conta a mão real.
  const naMao = copias ?? p.mao.filter((id) => isBasicEnergyId(id) &&
    (!tipo || energyTypeOf(state, id) === tipo)).length;
  if (!naMao || naMao > 1) return false;
  // Básica da mão como unidade virtual: com Wild Growth ela
  // vale 2 e pode destravar faltando 2; com Ignition já anexada
  // (3 unidades) falta só 1 p/ custo 4. Contar cartas errava
  // os dois lados e a habilidade comia a Energia reservada.
  const destravaAtivo = ataquesAvaliados(state, i, p.ativo).some((a) =>
    a.faltam > 0 && a.score >= 35 &&
    faltamAtaque(state, i, p.ativo, a.custo,
      [tipo || 'Colorless']) === 0);
  if (destravaAtivo) return true;
  const bancoPronto = melhorBancoPronto(state, i);
  const custo = retreatCost(state, p.ativo);
  // Básica reservada vale 2 no recuo se for do tipo dobrado
  // pelo Wild Growth (c12): falta de 2 também reserva.
  const unidades = unidadesEnergiaAnexadas(state, p.ativo);
  const valorExtra = tipo && tipo === tipoDobroEnergia(state, i)
    ? 2 : 1;
  return Boolean(bancoPronto && !p.recuoUsado &&
    trocaParaAtacarVale(scoreAtivoAtual(state, i), bancoPronto.score) &&
    Number.isFinite(custo) && unidades < custo &&
    unidades + valorExtra >= custo);
}
// Alvo da Energia de habilidade que escolhe onde anexar (Ripening
// Charge do Hydrapple): Ativo que precisa atacar/recuar primeiro,
// depois banco a 1 do ataque, depois cura do Ativo.
function alvoAnexarEnergiaHabilidade(state, i, tipoEnergia = null) {
  const p = state.jogadores[i];
  if (!p.ativo) return p.banco[0]?.uid;
  const bancoPronto = melhorBancoPronto(state, i);
  const custo = retreatCost(state, p.ativo);
  const ativoPrecisa = scoreAtivoAtual(state, i) < ATACA_BEM &&
    (ataquesAvaliados(state, i, p.ativo)
      .some((a) => a.faltam > 0 && a.score >= 35) ||
     (bancoPronto && Number.isFinite(custo) &&
      unidadesEnergiaAnexadas(state, p.ativo) < custo));
  if (ativoPrecisa) return p.ativo.uid;
  let melhorBanco = null;
  for (const b of p.banco) {
    for (const a of ataquesAvaliados(state, i, b)) {
      // Destrava com esta Energia: faltando 2 com Wild Growth
      // (Básica vale 2) também destrava, não só faltando 1.
      const destrava = tipoEnergia
        ? a.faltam > 0 &&
          faltamAtaque(state, i, b, a.custo, [tipoEnergia]) === 0
        : a.faltam === 1;
      if (destrava && a.score >= 35 &&
          (!melhorBanco || a.score > melhorBanco.score)) {
        melhorBanco = { banco: b, score: a.score };
      }
    }
  }
  if (melhorBanco) return melhorBanco.banco.uid;
  return p.ativo.uid;
}

// Habilidade que anexa Energia Básica da mão num alvo escolhido
// (Oricorio ex/Bellibolt/Emboar ilimitadas, Barbaracle, Ho-Oh,
// Infernape/Magmortar): sem semear, o motor usa ops[0] (ou quem já
// tem mais Energias, no Bellibolt) e a habilidade ilimitada empilha
// a mão inteira ali, mesmo com o alvo já pagando o melhor ataque e
// outro Pokémon precisando de 1 Energia p/ atacar (auditoria IA
// 08, achado 5). A IA só usa se houver alvo que ainda precisa
// daquela Energia p/ pagar ataque que vale a pena (ou o recuo do
// Ativo), semeia esse alvo em cada anexação e para quando todos
// os alvos já pagam; a cópia que destrava outro Pokémon na
// anexação manual do turno fica reservada.
const ANEXAR_MAO_ALVO = new Set([
  'anexarEnergiaMao', 'anexarEnergiaMaoNome',
  'anexarEnergiaMaoBancoTipo', 'anexarEnergiaMaoTipo',
  'anexarEnergiaMaoTipoSeus', 'anexarEnergiaMaoTiposOpcionais',
]);
// Quanto anexar uma Energia deste tipo neste Pokémon ajuda agora:
// destrava ataque que vale a pena > aproxima dele (evolução na mão
// conta, com desconto) > paga/progride o recuo do Ativo p/ o
// substituto pronto. null = já paga o que importa; não empilha.
function valorAnexarEnergiaEm(state, i, inst, tipo, virtuais = []) {
  const p = state.jogadores[i];
  let melhor = null;
  const avaliar = (avaliados, desconto) => {
    for (const a of avaliados) {
      if (a.score < 35) continue;
      // Pool real: Prism flexível já cobre o específico, 1
      // Grama com Wild Growth já paga GG — empilhar outra
      // Básica ali não ajuda, mesmo faltando "1 carta".
      const faltam = faltamAtaque(state, i, inst, a.custo,
        virtuais, a.alvoId);
      if (!faltam) continue; // já paga este ataque
      if (faltamAtaque(state, i, inst, a.custo,
          [...virtuais, tipo], a.alvoId) >= faltam) continue;
      const valor = (faltam === 1 ? 1000 : 0) + a.score - desconto -
        faltam * 30 + (inst === p.ativo ? 80 : 0);
      if (melhor === null || valor > melhor) melhor = valor;
    }
  };
  avaliar(ataquesAvaliados(state, i, inst), 0);
  const nome = cardDef(state, inst.id)?.name;
  for (const idMao of p.mao) {
    const defEvo = cardDef(state, idMao);
    if (defEvo?.category === 'Pokemon' && defEvo.evolveFrom === nome) {
      avaliar(ataquesAvaliados(state, i,
        { ...inst, id: idMao, condicoes: {}, naoPodeUsar: null }), 25);
    }
  }
  if (inst === p.ativo && !p.recuoUsado) {
    const custo = retreatCost(state, inst);
    const bancoPronto = melhorBancoPronto(state, i);
    // Virtuais são Básicas do tipo: a do tipo dobrado vale 2 no
    // recuo (c12), como a que está sendo avaliada.
    const dobro = tipoDobroEnergia(state, i);
    const unidades = unidadesEnergiaAnexadas(state, inst) +
      virtuais.reduce((soma, t) => soma + (t === dobro ? 2 : 1), 0);
    if (Number.isFinite(custo) && unidades < custo && bancoPronto &&
        (trocaParaAtacarVale(scoreAtivoAtual(state, i),
          bancoPronto.score) || ativoCondenado(state, i))) {
      const falta = custo - unidades;
      const valor = (falta <= (tipo === dobro ? 2 : 1) ? 950 : 500) +
        Math.min(bancoPronto.score, 200);
      if (melhor === null || valor > melhor) melhor = valor;
    }
  }
  return melhor;
}
// A última cópia deste tipo está reservada p/ a anexação manual
// destravar outro Pokémon (Ativo/recuo via energiaMaoReservada, ou
// quem o plano de Energia destravaria e não é alvo da habilidade)?
function energiaReservadaOutroAlvo(state, i, tipo, alvos, alvo, copias) {
  const p = state.jogadores[i];
  if (copias > 1 || p.energiaAnexada) return false;
  if (alvo !== p.ativo && energiaMaoReservada(state, i, tipo, copias)) {
    return true;
  }
  const plano = planoEnergia(state, i);
  // Só reserva se o plano usa a Básica deste tipo; se destrava
  // com Especial da mão, a Básica está livre p/ a habilidade.
  return Boolean(plano?.desbloqueia && plano.basica &&
    plano.tipo === tipo && !alvos.includes(plano.inst));
}
// Fila de alvos semeada p/ uma utilização da habilidade, simulando
// cada anexação (max/tipos): { fila } ou null se nenhuma anexação
// ajuda agora (aí a IA nem usa a habilidade). Slot opcional sem
// alvo útil/reservado pula ([]); slot obrigatório do motor sem
// alvo útil vai p/ quem tem mais espaço, não p/ o padrão ops[0].
function filaAnexarEnergiaMao(state, i, acao) {
  const p = state.jogadores[i];
  // Ho-Oh ex do Ethan/Bellibolt da Iono (anexarEnergiaMaoNome): o
  // motor pede primeiro quantas cartas da mão (até max) e depois
  // 1 alvo só p/ todas. A fila semeada segue essa ordem —
  // [índices da mão, alvo] — e a quantidade é a que ajuda naquele
  // alvo (a 2ª não vai de enchimento p/ outro Pokémon, nem
  // consome a última cópia reservada p/ a anexação manual).
  // Com 1 carta possível o motor pula o modal da mão, então a
  // fila leva só o alvo.
  if (acao.tipo === 'anexarEnergiaMaoNome') {
    let alvosNome = allPokemon(p).filter((x) => !acao.nomeContem ||
      (cardDef(state, x.id)?.name || '').includes(acao.nomeContem));
    if (acao.banco) alvosNome = alvosNome.filter((x) => p.banco.includes(x));
    const indices = p.mao.map((id, idx) => ({ id, idx }))
      .filter(({ id }) => isBasicEnergyId(id) &&
        energyTypeOf(state, id) === acao.tipoEnergia)
      .map(({ idx }) => idx);
    const maximo = Math.min(acao.max || 1, indices.length);
    if (!alvosNome.length || !maximo) return null;
    let melhor = null;
    for (const alvo of alvosNome) {
      let soma = 0;
      for (let qtd = 1; qtd <= maximo; qtd++) {
        const valor = valorAnexarEnergiaEm(state, i, alvo,
          acao.tipoEnergia, Array(qtd - 1).fill(acao.tipoEnergia));
        if (valor === null) break;
        soma += valor;
        // Consumir a última cópia que destrava outro Pokémon:
        // reduz a quantidade (sobra 1 p/ a manual) ou desiste
        // deste alvo, em vez de comer a reservada.
        if (qtd >= indices.length &&
            energiaReservadaOutroAlvo(state, i, acao.tipoEnergia,
              alvosNome, alvo, 1)) break;
        if (soma > 0 && (!melhor || soma > melhor.soma)) {
          melhor = { alvo, qtd, soma };
        }
      }
    }
    if (!melhor) return null;
    const fila = maximo > 1
      ? [indices.slice(0, melhor.qtd), [melhor.alvo.uid]]
      : [[melhor.alvo.uid]];
    return { fila };
  }
  const doTipo = (x) => !acao.tipoPokemon ||
    (cardDef(state, x.id)?.types || []).includes(acao.tipoPokemon);
  let alvos; let slots; let opcional = false; let paraSemEnergia = true;
  switch (acao.tipo) {
    case 'anexarEnergiaMaoBancoTipo':
      alvos = p.banco.filter(doTipo); slots = [acao.tipoEnergia]; break;
    case 'anexarEnergiaMaoTipo':
      alvos = allPokemon(p).filter(doTipo); slots = [acao.tipoEnergia];
      break;
    case 'anexarEnergiaMaoTipoSeus':
      alvos = allPokemon(p).filter(doTipo);
      slots = Array(acao.max || 1).fill(acao.tipoEnergia || null);
      opcional = !acao.obrigatorio;
      break;
    case 'anexarEnergiaMao':
      alvos = allPokemon(p).filter((x) =>
        (acao.nomes || []).includes(cardDef(state, x.id)?.name));
      slots = acao.tipos || []; paraSemEnergia = false;
      break;
    case 'anexarEnergiaMaoTiposOpcionais':
      alvos = acao.nomesAlvo
        ? allPokemon(p).filter((x) =>
            acao.nomesAlvo.includes(cardDef(state, x.id)?.name))
        : allPokemon(p);
      slots = acao.tipos || []; opcional = true; paraSemEnergia = false;
      break;
    default: return null;
  }
  if (!alvos.length) return null;
  const maoVirtual = [...p.mao];
  const virtuais = new Map(); // uid -> tipos já simulados neste uso
  const fila = [];
  let uteis = 0;
  for (const tipoSlot of slots) {
    const tiposCandidatos = tipoSlot ? [tipoSlot]
      : [...new Set(maoVirtual.filter(isBasicEnergyId)
          .map((id) => energyTypeOf(state, id)))];
    let melhor = null;
    for (const tipo of tiposCandidatos) {
      const copias = maoVirtual.filter((id) => isBasicEnergyId(id) &&
        energyTypeOf(state, id) === tipo).length;
      if (!copias) continue;
      for (const alvo of alvos) {
        const valor = valorAnexarEnergiaEm(state, i, alvo, tipo,
          virtuais.get(alvo.uid) || []);
        if (valor === null) continue;
        if (!melhor || valor > melhor.valor) {
          melhor = { alvo, tipo, valor, copias };
        }
      }
    }
    // Sem Energia deste slot na mão, o motor nem pede escolha:
    // a fila não ganha entrada (senão desloca as próximas).
    const temEnergiaSlot = tiposCandidatos.some((tipo) =>
      maoVirtual.some((id) => isBasicEnergyId(id) &&
        energyTypeOf(state, id) === tipo));
    if (!temEnergiaSlot) {
      if (paraSemEnergia) break;
      continue;
    }
    let bloqueadoReserva = false;
    if (melhor && energiaReservadaOutroAlvo(state, i, melhor.tipo,
        alvos, melhor.alvo, melhor.copias)) {
      melhor = null; // não consome a que destrava outro Pokémon
      bloqueadoReserva = true;
    }
    if (!melhor && bloqueadoReserva && !opcional && !uteis) {
      return null; // usar consumiria a Energia reservada
    }
    if (!melhor && !opcional) {
      // Slot obrigatório sem alvo útil (ex.: 2ª do Ho-Oh, ou um
      // tipo do Magmortar): semeia quem tem mais espaço p/
      // recuo/potencial. Sem nenhuma anexação útil no uso
      // inteiro, o retorno é null e a habilidade não é usada.
      const tipo = tiposCandidatos.find((t) =>
        maoVirtual.some((id) => isBasicEnergyId(id) &&
          energyTypeOf(state, id) === t));
      const alvo = [...alvos].sort((a, b) => {
        const dobro = tipoDobroEnergia(state, i);
        const espaco = (x) => Math.max(0, (retreatCost(state, x) || 0) -
          unidadesEnergiaAnexadas(state, x) -
          (virtuais.get(x.uid) || [])
            .reduce((soma, t) => soma + (t === dobro ? 2 : 1), 0)) * 20 +
          potencial(state, i, x) * 0.1 -
          unidadesEnergiaAnexadas(state, x) * 5 +
          (x === p.ativo ? 50 : 0);
        return espaco(b) - espaco(a);
      })[0];
      melhor = { alvo, tipo, valor: -1 };
    }
    if (!melhor) {
      if (!opcional) break; // 1º slot sem uso: nem usa a habilidade
      fila.push([]); // opcional: pula este tipo
      continue;
    }
    if (melhor.valor >= 0) uteis++;
    fila.push([melhor.alvo.uid]);
    virtuais.set(melhor.alvo.uid,
      [...(virtuais.get(melhor.alvo.uid) || []), melhor.tipo]);
    maoVirtual.splice(maoVirtual.findIndex((id) =>
      isBasicEnergyId(id) && energyTypeOf(state, id) === melhor.tipo), 1);
  }
  return uteis ? { fila } : null;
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
      case 'comprar':
        // Freio de mão grande/deck-out (auditoria IA 08, achado
        // 7): com mão de 31 cartas continuava comprando e
        // acelerando o próprio deck-out. Mesmo freio do Treinador
        // de compra (deck <= 10 e mão >= 7) + teto de mão enorme;
        // uso normal (mão comum, deck folgado) não muda.
        if (p.mao.length >= 14) return false;
        if (p.deck.length <= 10 && p.mao.length >= 7) return false;
        return p.deck.length > 8 || p.mao.length < 5;
      case 'curarSiMesmo': return inst.dano >= 30;
      case 'curarUmSeu': return allPokemon(p).some((x) => x.dano >= 40);
      case 'anexarEnergiaMao':
      case 'anexarEnergiaMaoNome':
      case 'anexarEnergiaMaoBancoTipo':
      case 'anexarEnergiaMaoTipo':
      case 'anexarEnergiaMaoTipoSeus':
      case 'anexarEnergiaMaoTiposOpcionais':
        // Só usa se alguma anexação ajuda alvo que ainda precisa
        // pagar ataque/recuo, sem consumir a Energia reservada
        // p/ outro Pokémon (achado 5; alvo semeado em
        // aiNextAction via filaAnexarEnergiaMao).
        return Boolean(filaAnexarEnergiaMao(state, i, acao));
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
      case 'anexarEnergiaMaoSiComprar':
        // Teal Dance: anexa em si mesmo e compra; não consome a
        // Energia reservada p/ o Ativo atacar/recuar neste turno.
        return p.mao.some((id) => isBasicEnergyId(id) &&
          energyTypeOf(state, id) === acao.tipoEnergia) &&
          (inst === p.ativo ||
            !energiaMaoReservada(state, i, acao.tipoEnergia));
      case 'contadoresUmOponente': return allPokemon(opp).length > 0;
      case 'comprarAte': return p.mao.length < acao.n && p.deck.length > 6;
      case 'anexarEnergiaBasicaNomeMaoSi':
        return p.mao.some((id) => isBasicEnergyId(id) &&
          energyTypeOf(state, id) === acao.tipoEnergia) &&
          (inst === p.ativo ||
            !energiaMaoReservada(state, i, acao.tipoEnergia));
      case 'olharTopoAnexarEnergias':
        return p.deck.length > 6 && (!acao.tipoPokemonAlvo ||
          allPokemon(p).some((x) =>
            (cardDef(state, x.id)?.types || [])
              .includes(acao.tipoPokemonAlvo)));
      case 'contadoresUmOponenteNocauteiaSi': {
        // Cursed Blast (Dusclops/Dusknoir): só se nocautear rende
        // mais Prêmios do que entrega (ou fecha a partida), com
        // substituto e sem entregar a vitória ao oponente.
        const dano = (acao.n || 0) * 10;
        const alvo = allPokemon(opp)
          .filter((x) => remainingHp(state, x) <= dano)
          .sort((a, b) => prizeValue(state, b) - prizeValue(state, a))[0];
        if (!alvo) return false;
        if (p.premios.length <= prizeValue(state, alvo)) return true;
        return prizeValue(state, alvo) > prizeValue(state, inst) &&
          opp.premios.length > prizeValue(state, inst) &&
          (inst !== p.ativo || p.banco.length > 0);
      }
      case 'trocarAtivoProprioEOponente': {
        const gust = avaliarGust(state, i);
        const troca = melhorTrocaBanco(state, i);
        return Boolean(gust?.ko && troca?.vale);
      }
      case 'oponenteEmbaralharMaoComprar':
        return opp.mao.length > (acao.n || 3) + 2;
      case 'contadoresSiDanoExtraTurno': {
        if (!opp.ativo || inst !== p.ativo) return false;
        if (remainingHp(state, inst) <= (acao.contadores || 0) * 10) {
          return false;
        }
        const dano = danoContraAlvo(state, i, inst, opp.ativo);
        const hp = remainingHp(state, opp.ativo);
        return dano > 0 && dano < hp && dano + (acao.n || 0) >= hp;
      }
      case 'moverContadoresSeuParaOponente':
        return allPokemon(p).some((x) => x.dano > 0) &&
          allPokemon(opp).length > 0;
      case 'condicaoOponente':
        return Boolean(opp.ativo &&
          !opp.ativo.condicoes?.[acao.condicao]);
      case 'cadaJogadorComprar':
        return p.deck.length > 4 && p.mao.length <= opp.mao.length;
      case 'comprarEmbaralharSi':
        return p.banco.length > 0 && p.deck.length > (acao.n || 3) + 2;
      case 'revelarMaoOponenteBaixarBasicos':
      case 'desevoluirOponente':
        return false; // ajuda o oponente / sem ganho claro
      case 'trocarBancoOponente':
      case 'trocarBancoOponenteHpMax':
        return Boolean(avaliarGust(state, i));
      case 'trocarSiAtivoMoverEnergiasOutros': {
        if (!p.banco.includes(inst) || !p.ativo) return false;
        const score = melhorPagavel(state, i, inst)?.score ?? -20;
        return trocaParaAtacarVale(scoreAtivoAtual(state, i), score);
      }
      case 'curarCadaSeu':
      case 'curarAtivo':
      case 'curarAtivoRecuperarCondicao':
        return allPokemon(p).some((x) => x.dano >= 30) ||
          Boolean(p.ativo &&
            Object.keys(p.ativo.condicoes || {}).length);
      case 'curarTudoEvolucoesDescartarEnergias':
      case 'curarTudoAtivoTipoDescartarEnergias':
        return allPokemon(p).some((x) => x.dano >= 80);
      case 'anexarEnergiaMaoSiAte':
      case 'anexarEnergiaMaoAtivoNome':
        return p.mao.some((id) => isBasicEnergyId(id) &&
          (!acao.tipoEnergia ||
            energyTypeOf(state, id) === acao.tipoEnergia)) &&
          !energiaMaoReservada(state, i, acao.tipoEnergia);
      case 'anexarEnergiaBasicaDescarteSi':
      case 'anexarEnergiaDescarteSi':
      case 'anexarEnergiaNomeDescarteSi':
      case 'anexarEnergiaDescarteTipoBanco':
      case 'anexarEnergiaBasicaDescarteUmSeu':
        return p.descarte.some((id) => isBasicEnergyId(id) &&
          (!acao.tipoEnergia ||
            energyTypeOf(state, id) === acao.tipoEnergia));
      case 'anexarEnergiaBasicaTipoDeckSi':
      case 'buscarEnergiaAnexarNome':
      case 'buscarEnergiaDoisTiposAnexar':
      case 'buscarEvolucaoNomeSi':
      case 'buscarFerramentaAnexarSi':
        return p.deck.length > 3;
      case 'descartarTopoOponente':
        return opp.deck.length > 0;
      case 'contadoresMultiOponente':
        return allPokemon(opp).length > 0;
      case 'olharTopoPegarUmFundoOutro':
      case 'buscarCartaTopoDeck':
      case 'olharTopoAnexarEnergiaBasicaTipoFundo':
      case 'olharTopoDescartarOpcional':
        return p.deck.length > 4;
      case 'recuperarNomeDescarte':
        return p.descarte.some((id) =>
          cardDef(state, id)?.name === acao.nome);
      case 'recuperarBasicoHpDescarteBanco':
        return p.banco.length < limiteBanco(state, i) &&
          p.descarte.some((id) => isBasicPokemon(state, id));
      case 'moedaEnergiaDefensorParaMao':
      case 'moedaDescartarAleatoriaMaoOponente':
      case 'moedasEmbaralharAleatoriasMaoOponente':
      case 'moedaTrocarBancoOponenteCondicao':
        return Boolean(opp.ativo?.energias.length || opp.mao.length);
      case 'moedaEscolherCondicaoEntre':
        return Boolean(opp.ativo && (acao.condicoes || [])
          .some((c) => !opp.ativo.condicoes?.[c]));
      case 'embaralharMaoOponenteFundoComprar':
        return opp.mao.length > (acao.n || 4);
      case 'descartarEstadioOpcional':
        return Boolean(state.estadio);
      case 'comprarSeAtivoExtra':
        return p.deck.length > 3;
      case 'evoluirSiDaMao':
        return p.mao.some((id) =>
          cardDef(state, id)?.evolveFrom ===
            cardDef(state, inst.id)?.name);
      case 'trocarSiPorNomeDeck':
        return p.deck.some((id) =>
          cardDef(state, id)?.name === acao.nome);
      case 'embaralharSiNoDeck':
        return p.banco.length > 0 && inst.dano >= 60;
      case 'moedaBuscar':
        return p.deck.length > 3;
      case 'olharTopoAnexarEnergiaTipoSiRestoMao':
        return p.deck.length > 4;
      case 'buscarEnergiaBasicaTipoDescartar':
        return p.deck.some((id) => isBasicEnergyId(id));
      case 'colocarCartaMaoFundoDeck':
      case 'trocarCartaMaoTopoDeck':
      case 'descartarFundoDeckSiTopo':
        return false; // sem plano claro, não queima a habilidade
      default: return false;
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
  //    evolução sem nenhum ataque suportado). Com Doce Raro +
  //    Estágio 2 na mão, o Treinador vem antes: evoluir p/ o
  //    Estágio 1 travaria o Doce Raro neste turno.
  const doceRaroPronto = p.mao.some((id) =>
    (effectDef(state, id)?.treinador?.acoes || [])
      .some((a) => a.tipo === 'evoluirRaro')) &&
    p.mao.some((id) => cardDef(state, id)?.stage === 'Stage2');
  if (!doceRaroPronto) {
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
    if (melhor && melhor.ganho > -15) {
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
        const acaoAnexarMao = (habs[h].acoes || [])
          .find((a) => ANEXAR_MAO_ALVO.has(a.tipo));
        const acaoCurar = (habs[h].acoes || [])
          .find((a) => a.tipo === 'anexarEnergiaMaoTipoCurar');
        if (acaoCurar) {
          choices = { fila: [[alvoAnexarEnergiaHabilidade(
            state, i, acaoCurar.tipoEnergia)]] };
        } else if (acaoAnexarMao) {
          // Alvo útil por anexação (achado 5): sem semear, o
          // motor empilha no ops[0]/mais carregado.
          const planoAnexar = filaAnexarEnergiaMao(state, i, acaoAnexarMao);
          if (planoAnexar) choices = { fila: planoAnexar.fila };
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
          (p.apoiadorUsado || (isFirstPlayerFirstTurn(state, i) &&
            !effectDef(state, id)?.treinador?.liberaPrimeiroTurno))) return;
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
        : cand.filaEscolhas ? { fila: cand.filaEscolhas }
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
  if (pend.tipo === 'ordemCheckup') {
    // C13: o motor já decide sozinho quando o próximo é IA; se o
    // pendente vier de partida retomada, resolve pela vantagem.
    resolvePending(state, melhorOrdemCheckup(state, i));
    return;
  }
  if (pend.tipo === 'gatilhoHabilidade' && pend.aoNocaute) {
    // Sandy Flapping (c11): critério simples — descartar o topo
    // do deck do oponente não tem custo nem desvantagem
    // conhecida, então usa; só pula com o deck dele vazio. (No
    // fluxo normal o motor já resolve a IA na hora com o mesmo
    // critério; aqui é p/ pendente retomado.)
    resolvePending(state, opp.deck.length ? 'usar' : 'pular', {});
    return;
  }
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
          .sort((a, b) => {
            const falta = (x) => Math.min(9,
              ...ataquesAvaliados(state, i, x).map((atk) => atk.faltam));
            return falta(a) - falta(b) ||
              potencial(state, i, b) - potencial(state, i, a);
          })[0];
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
  const ameacaOpp = opp.ativo
    ? danoPagavelMaximo(state, opp.ativo, null) : 0;
  const score = (inst) => {
    let s = potencial(state, i, inst);
    const def = cardDef(state, inst.id);
    if (tipoOpp && def?.weaknesses?.some((w) => canonicalEnergyType(w.type) === tipoOpp)) {
      s -= 30;
    }
    // Quem morre no próximo ataque entrega os Prêmios dele:
    // promover o ex condenado em vez do fodder de 1 Prêmio é
    // alimentar a corrida de Prêmios do oponente.
    const danoRecebido = opp.ativo
      ? danoPagavelMaximo(state, opp.ativo, inst) : 0;
    if (danoRecebido >= remainingHp(state, inst)) {
      s -= prizeValue(state, inst) * 260;
    } else {
      s -= prizeValue(state, inst) * 25;
    }
    if (pend.tipo === 'trocarAtivo') s += remainingHp(state, inst) * 0.3;
    return s;
  };
  opcoes.sort((a, b) => score(b) - score(a));
  resolvePending(state, opcoes[0].uid);
}
