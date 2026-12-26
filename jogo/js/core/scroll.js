// Preservação de scroll nos redesenhos da mesma tela (v0.16.1,
// relato do Guinsilva em 2026-12-25).
//
// Causa do defeito: cada tela é desenhada trocando o HTML inteiro
// do #app (app.innerHTML), então o contêiner que rola — o .painel
// da tela Batalhar, o painel da lista competitiva aberta, a grade
// do construtor etc. — nasce de novo a cada clique, com
// scrollTop = 0. Trocar dificuldade/modo em Batalhar ou marcar
// coração/cadeado numa carta jogava a tela de volta p/ o topo.
// Só três telas guardavam o scroll da grade na mão (coleção,
// catálogo e construtor); o resto perdia.
//
// Correção na causa, num lugar só (desenharApp no main.js):
// redesenho da MESMA tela captura a posição de todos os
// contêineres com rolagem própria antes de trocar o HTML e
// restaura nos contêineres correspondentes depois. Troca de tela
// de verdade (irPara p/ outra tela) continua abrindo no topo, e
// subtela que substitui o conteúdo (abrir a lista de um deck
// competitivo) força o topo explicitamente — voltar dela restaura
// a posição guardada da biblioteca.
//
// Modal reutilizado (#modal-caixa) é o defeito espelhado: o
// elemento PERSISTE entre aberturas, então o scrollTop dele
// sobrevive — o segundo pacote da loja abria já rolado p/ baixo,
// onde o primeiro tinha sido fechado. Abrir modal de verdade
// zera o scroll (zerarScrolls); redesenhar o MESMO modal
// (coração/cadeado dentro do pacote aberto, vender/desejar na
// leitura da carta) preserva, e voltar de uma leitura p/ o pacote/
// descarte restaura a posição guardada antes de ler.

export const SELETORES_SCROLL = [
  '.painel', // Batalhar, loja, rival, histórico, competitivos...
  '.home', '.home-cartao', // home (celular: a própria home rola)
  '.editor-grade', '.editor-painel', // grade e painel/gaveta do deck
  '.construtor-filtros', // folha de filtros do celular
  '.chat-mensagens', // registro da batalha (o fim força o fundo)
  '.modal-escolha-caixa', // escolha obrigatória da batalha
  '.detalhes', // leitura da carta dentro do pop-up
  '.duplicar-deck-lista', // escolha de qual deck duplicar
  '.moeda-grade', // grade de Pokémon da moeda nas Configurações
  '.caixa-nome-capa', // nome + capa do deck
  '.editor-preview-detalhes', // leitura do construtor
];

// Chave estável do contêiner entre o desenho velho e o novo: o id
// quando existe (colecao-grade, editor-painel, modal-caixa...),
// senão a primeira classe (painel, home-cartao, detalhes... —
// classes de estado depois dela, como filtros-abertos, não podem
// mudar a chave). Repetição da mesma chave ganha sufixo pela
// ordem em que aparece, igual nos dois desenhos.
export function chaveScroll(el, ocorrencia = 0) {
  const base = el?.id
    ? `#${el.id}`
    : `.${String(el?.className || '').trim().split(/\s+/)[0] || 'sem-classe'}`;
  return ocorrencia > 0 ? `${base}[${ocorrencia}]` : base;
}

// Contêineres com rolagem própria dentro da raiz, mais a própria
// raiz (o #modal-caixa rola ele mesmo no pacote/descarte; o #app
// não rola, guardar 0 dele é inofensivo). Sem duplicar elemento
// que casa com mais de um seletor.
export function elementosScroll(raiz, seletores = SELETORES_SCROLL) {
  if (!raiz) return [];
  const vistos = new Set();
  const lista = [];
  const juntar = (el) => {
    if (el && !vistos.has(el)) { vistos.add(el); lista.push(el); }
  };
  juntar(raiz);
  for (const el of raiz.querySelectorAll?.(seletores.join(',')) || []) {
    juntar(el);
  }
  return lista;
}

function comChaves(elementos) {
  const contagem = new Map();
  return elementos.map((el) => {
    const base = chaveScroll(el);
    const ocorrencia = contagem.get(base) || 0;
    contagem.set(base, ocorrencia + 1);
    return { el, chave: chaveScroll(el, ocorrencia) };
  });
}

// Foto das posições atuais: chave -> { top, left }.
export function capturarScrolls(raiz, seletores = SELETORES_SCROLL) {
  const mapa = new Map();
  for (const { el, chave } of comChaves(elementosScroll(raiz, seletores))) {
    mapa.set(chave, {
      top: Number(el.scrollTop) || 0,
      left: Number(el.scrollLeft) || 0,
    });
  }
  return mapa;
}

// Devolve cada contêiner novo p/ a posição guardada do
// correspondente. Contêiner que não existia antes (escolha que
// acabou de abrir, home depois de carregar a carreira) não está
// no mapa e nasce no topo, como deve. Devolve quantos restaurou.
export function restaurarScrolls(raiz, mapa, seletores = SELETORES_SCROLL) {
  if (!raiz || !mapa) return 0;
  let restaurados = 0;
  for (const { el, chave } of comChaves(elementosScroll(raiz, seletores))) {
    const pos = mapa.get(chave);
    if (!pos) continue;
    el.scrollTop = pos.top;
    el.scrollLeft = pos.left;
    restaurados++;
  }
  return restaurados;
}

// Abertura de verdade (modal novo, pacote novo): tudo no topo,
// inclusive a raiz reutilizada que guardava a posição anterior.
export function zerarScrolls(raiz, seletores = SELETORES_SCROLL) {
  let zerados = 0;
  for (const el of elementosScroll(raiz, seletores)) {
    el.scrollTop = 0;
    el.scrollLeft = 0;
    zerados++;
  }
  return zerados;
}

// Decisão do desenho: preservar só no redesenho da mesma tela.
// Forçar o topo (subtela) e restaurar mapa guardado (voltar da
// subtela) vencem a regra geral.
export function devePreservarScroll({
  mesmaTela = false, forcarTopo = false, temRestaurar = false,
} = {}) {
  if (forcarTopo || temRestaurar) return false;
  return Boolean(mesmaTela);
}
