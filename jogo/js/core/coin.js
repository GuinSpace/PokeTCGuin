// Moeda (v0.4): cara = sprite "Menu Icon" do Pokémon Champions
// (PokéAPI) ou imagem própria adicionada nas Configurações;
// coroa = Poké Bola gravada aprovada (intocada). Barra de vida e
// rotações das condições especiais também moram aqui (funções puras).
//
// Seleção da cara (próxima versão): cada imagem tem checkbox nas
// Configurações. O sorteio é aleatório só entre as marcadas e fica
// fixo durante a partida; NENHUMA marcada = aleatório entre todas.
// A escolha única antiga (pokemonMoeda) migra para seleção de uma.

// Sprites repetidos removidos por imagem idêntica (hash igual):
// variações cujo Menu Icon não muda da forma mantida. Quem tinha a
// removida escolhida cai na mantida, sem perder a escolha.
export const MOEDAS_REMOVIDAS = {
  10116: '658', // Greninja Battle Bond = Greninja
  10143: '778', // Mimikyu Busted = Mimikyu Disguised
  10326: '10314', // Meowstic Female Mega = Meowstic Mega
  10323: '10322', // Tatsugiri Droopy Mega = Tatsugiri Mega
  10324: '10322', // Tatsugiri Stretchy Mega = Tatsugiri Mega
};

export function chaveMoeda(entrada) {
  if (!entrada) return '';
  return String(entrada.chave ?? entrada.id ?? '');
}

// Lista única da grade/sorteio: embutidas + personalizadas, cada
// uma { chave, nome, imagem, personalizada }.
export function listaMoedas(embutidas = [], personalizadas = []) {
  const lista = (Array.isArray(embutidas) ? embutidas : [])
    .filter((p) => p && p.id != null)
    .map((p) => ({
      chave: String(p.id), id: p.id, nome: String(p.nome || p.id),
      imagem: iconeMoedaUrl(p.id), personalizada: false,
    }));
  for (const p of normalizarMoedasPersonalizadas(personalizadas)) {
    lista.push({ ...p, personalizada: true });
  }
  return lista;
}

const IMAGEM_MOEDA_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
// Imagem própria já aparada/centralizada pela tela (canvas 256×256);
// aqui só valida o que entra no save, p/ perfil adulterado/antigo
// não quebrar a grade nem estourar o armazenamento local da web.
export function normalizarMoedasPersonalizadas(brutas) {
  if (!Array.isArray(brutas)) return [];
  const vistas = new Set();
  const saida = [];
  for (const p of brutas) {
    if (!p || typeof p !== 'object') continue;
    const chave = String(p.chave || p.id || '').trim();
    const imagem = String(p.imagem || '');
    if (!chave.startsWith('custom-') || vistas.has(chave)) continue;
    if (!IMAGEM_MOEDA_RE.test(imagem) || imagem.length > 1500000) continue;
    vistas.add(chave);
    saida.push({
      chave,
      nome: String(p.nome || 'Moeda').trim().slice(0, 40) || 'Moeda',
      imagem,
    });
    if (saida.length >= 50) break;
  }
  return saida;
}

// Seleção salva: chaves marcadas, sem repetição, removida antiga
// apontando p/ a mantida. Vazia é válida (= todas no sorteio).
export function normalizarSelecaoMoedas(bruta) {
  if (!Array.isArray(bruta)) return [];
  const vistas = new Set();
  const saida = [];
  for (const item of bruta) {
    let chave = String(item ?? '').trim();
    if (MOEDAS_REMOVIDAS[chave]) chave = MOEDAS_REMOVIDAS[chave];
    if (!chave || vistas.has(chave)) continue;
    vistas.add(chave);
    saida.push(chave);
  }
  return saida;
}

// Migração da configuração: seleção nova vale; senão a escolha
// única antiga vira seleção de uma; 'aleatorio'/inválido = nenhuma
// marcada, que no sorteio é aleatório entre todas (como antes).
export function migrarSelecaoMoedas(cfg = {}) {
  // Seleção vazia com escolha antiga presente é perfil em
  // transição (o padrão novo já traz []): a antiga ainda vale.
  if (Array.isArray(cfg.moedasSelecionadas) &&
      cfg.moedasSelecionadas.length) {
    return normalizarSelecaoMoedas(cfg.moedasSelecionadas);
  }
  const antiga = cfg.pokemonMoeda;
  if (typeof antiga === 'number' && Number.isFinite(antiga) && antiga > 0) {
    return normalizarSelecaoMoedas([String(Math.floor(antiga))]);
  }
  return [];
}

// Pool do sorteio: só as marcadas que existem; nenhuma marcada (ou
// nenhuma das marcadas existe mais) = todas.
export function moedasEfetivas(lista, selecionadas) {
  const todas = Array.isArray(lista) ? lista : [];
  const marcadas = new Set(normalizarSelecaoMoedas(selecionadas));
  if (!marcadas.size) return todas;
  const pool = todas.filter((p) => marcadas.has(chaveMoeda(p)));
  return pool.length ? pool : todas;
}

// Sorteia UMA vez por partida (quem chama guarda a entrada).
export function escolherMoeda(lista, selecionadas, aleatorio = Math.random) {
  const pool = moedasEfetivas(lista, selecionadas);
  if (!pool.length) return null;
  const indice = Math.min(pool.length - 1,
    Math.max(0, Math.floor(aleatorio() * pool.length)));
  return pool[indice];
}

// Adicionar imagem própria: nasce marcada (checkbox padrão
// selecionado). Se nenhuma estava marcada (= todas), materializa
// todas + a nova p/ o pool continuar o mesmo, agora com a nova
// dentro — marcar só ela estreitaria o sorteio sem a pessoa pedir.
export function adicionarMoedaPersonalizada(cfg, lista, nova) {
  const personalizadas = normalizarMoedasPersonalizadas(
    cfg.moedasPersonalizadas);
  const [limpa] = normalizarMoedasPersonalizadas([nova]);
  if (!limpa || personalizadas.some((p) => p.chave === limpa.chave)) {
    return { personalizadas,
      selecionadas: normalizarSelecaoMoedas(cfg.moedasSelecionadas),
      adicionada: null };
  }
  personalizadas.push(limpa);
  let selecionadas = normalizarSelecaoMoedas(cfg.moedasSelecionadas);
  if (!selecionadas.length) {
    selecionadas = (Array.isArray(lista) ? lista : []).map(chaveMoeda);
  }
  if (!selecionadas.includes(limpa.chave)) selecionadas.push(limpa.chave);
  return { personalizadas, selecionadas, adicionada: limpa };
}

// Remover imagem própria: sai da lista e da seleção. Se era a
// única marcada, a seleção esvazia e o sorteio volta p/ todas.
export function removerMoedaPersonalizada(cfg, chave) {
  const alvo = String(chave || '');
  return {
    personalizadas: normalizarMoedasPersonalizadas(cfg.moedasPersonalizadas)
      .filter((p) => p.chave !== alvo),
    selecionadas: normalizarSelecaoMoedas(cfg.moedasSelecionadas)
      .filter((c) => c !== alvo),
  };
}

// Compatibilidade: escolha única antiga sobre a lista embutida.
export function escolherPokemonMoeda(lista, config, aleatorio = Math.random) {
  if (!Array.isArray(lista) || !lista.length) return null;
  const escolhido = lista.find((p) => p.id === Number(config));
  if (escolhido) return escolhido.id;
  const indice = Math.min(lista.length - 1,
    Math.max(0, Math.floor(aleatorio() * lista.length)));
  return lista[indice].id;
}

export function iconeMoedaUrl(id) {
  return `img/moeda-icones/${id}.png`;
}

// Barra de vida estilo jogos: fração restante e faixa de cor
// (verde > 50%, amarela <= 50%, vermelha pulsante <= 25%).
export function estadoBarraVida(hpAtual, hpMax) {
  const max = Math.max(1, Number(hpMax) || 1);
  const atual = Math.max(0, Math.min(max, Number(hpAtual) || 0));
  const fracao = atual / max;
  const faixa = fracao <= 0.25 ? 'vermelha' : fracao <= 0.5 ? 'amarela' : 'verde';
  return { fracao, percentual: Math.round(fracao * 1000) / 10, faixa };
}

// Rotação oficial da carta por condição especial: dormindo para a
// esquerda (-90°), paralisado para a direita (+90°), confuso de
// cabeça para baixo (180°). Veneno/queimadura usam marcador físico,
// sem rotação. Se houver mais de uma, vale a de maior prioridade
// visual (confuso > dormindo > paralisado).
export function rotacaoCondicao(condicoes = {}) {
  if (condicoes.confuso) return 180;
  if (condicoes.adormecido) return -90;
  if (condicoes.paralisado) return 90;
  return 0;
}
