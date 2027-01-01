# PokéTCGuin — histórico de versões

## O que a v0.17.5 traz

- Ho-Oh ex do Ethan: selecionar 1 ou 2 Energias de Fogo da mão e depois um único alvo do Ethan no Banco.
- me04-082 apagada na mão sem a condição de Prêmios, com regra unificada entre motor, tela e IA.
- Nocaute só por contadores não dispara efeitos de dano de ataque.
- Energia contando unidades reais, incluindo dupla e flexível.
- Levincia perguntando 1 ou 2 e Berry não descartando com prevenção total.

## O que a v0.17.4 traz

- Correção: sair de uma batalha Lendária aleatória volta para
  Batalhar, sem mostrar o seletor de lista competitiva. Só volta
  para Decks Competitivos quem começou a batalha por lá.
- Teste da troca automática dos dois executáveis: o manifesto
  lista `Jogo.exe` e `update.exe`; o atualizador baixa os dois
  para a espera, troca o jogo fechado, deixa o update novo na
  espera e o jogo move ele para a raiz removendo o antigo.

## O que a v0.17.3 traz

- **O `update.exe` passa a se atualizar também — sem nunca
  trocar a si mesmo rodando.** No caminho permanente, o
  manifesto (`atualizacao.json`) lista em `executaveis` o
  `Jogo.exe` e o `update.exe`; o atualizador baixa os dois
  para a pasta de espera `.atualizacao/espera/`, confere
  tamanho + SHA-256 de cada um, troca o `Jogo.exe` com o
  jogo fechado (backup/rollback como antes), deixa o
  `update.exe` novo na espera e abre o jogo — e é o jogo,
  ao abrir, que move `.atualizacao/espera/update.exe` para
  a raiz removendo o antigo e limpa a espera.
- **Bootstrap desta versão:** o `update.exe` da v0.17.2
  rejeita `update.exe` no manifesto, então o manifesto da
  v0.17.3 lista só o `Jogo.exe` (compatível com o update
  atual) e o `update.exe` novo vai **embutido como recurso
  no `Jogo.exe` novo**. Ao abrir o jogo novo, se a espera
  estiver vazia e o `update.exe` da raiz for mais antigo,
  ele grava o recurso na espera e faz a mesma troca.
  Idempotente: update igual ou mais novo na raiz não é
  tocado (não rebaixa nem troca a cada abertura), sem
  `update.exe` ao lado nada é recriado (o sistema continua
  desligado) e qualquer falha mantém o antigo sem impedir
  jogar. `shellVersao` mínima do manifesto é 2.1.0 — quem
  está na v0.17.2 atualiza pelo update atual sem baixar
  nada na mão; instalações mais antigas pedem o zip uma
  vez. A partir da próxima versão o manifesto já pode
  listar os dois executáveis (`shellVersao` mínima 2.2.0).
- **Ícone próprio do `update.exe`:** a mesma Pokébola do
  jogo com selo verde maior no canto inferior direito
  (seta branca para baixo); nos tamanhos de 32 para baixo
  o selo fica fixo no tamanho do 32, proporcionalmente
  maior para continuar legível.
- **Lendário competitivo:** na dificuldade Lendário (e no
  topo do Nivelado) o oponente usa uma lista competitiva
  real sorteada — qualquer arquétipo, inclusive os fracos —
  com o nome real do jogador da lista; recompensa do
  Lendário mantida e Rival preservado.
- Reparos da equipe: Levincia e Academy at Night não
  ativam sem alvo válido no descarte/mão; Heavy Baton usa
  o custo de recuo modificado; TM Fluorite descarta no fim
  do turno seguinte ao da jogada; gerador do manifesto
  recusa nome fora do padrão e versão inválida; shell
  reconfere o jogo aberto antes de trocar e avisa quando a
  restauração do rollback fica incompleta.
- `save/` intocado e `jogo/beta test/` ignorado, como
  antes. Executáveis recompilados com metadados v0.17.3
  (update primeiro, depois o jogo com o update embutido).

## O que a v0.17.2 traz

- **Etapa de teste: o `update.exe` troca o `Jogo.exe`.** O
  manifesto (`atualizacao.json`) passa a listar o `Jogo.exe`
  novo na lista separada `executaveis`, antes de `arquivos`.
  O `update.exe` novo baixa o `Jogo.exe` para a pasta de
  espera `.atualizacao/espera/`, confere tamanho + SHA-256
  em memória e no disco, e só troca com o jogo fechado —
  backup do anterior em `.atualizacao/backup/` e rollback
  de tudo (dados e `Jogo.exe`) em qualquer falha. No fim,
  reabre o jogo. Ele ainda **não troca a si mesmo**:
  `update.exe` novo continua chegando pelo zip da release.
- Compatibilidade: quem está na v0.17.1 atualiza para a
  v0.17.2 pelo `update.exe` atual, sem baixar nada na mão —
  o atualizador antigo ignora a lista `executaveis` e
  aplica só os dados do jogo (`shellVersao` do manifesto
  continua 2.0.0). A troca do `Jogo.exe` passa a acontecer
  para quem já tem o `update.exe` novo (zip da v0.17.2),
  a partir da versão seguinte.
- `save/` intocado e `jogo/beta test/` ignorado, como antes.
  Executáveis recompilados com metadados v0.17.2.

## O que a v0.17.1 traz

- Carta desativada no hover levanta na altura da utilizável mantendo a cor escurecida.
- Auto-deck utilizável no celular deitado: modal rolável e botões sempre alcançáveis.
- Configurações sem notas explicativas e mensagem de erro de verificação ajustada.
- Sistema de atualização só aparece/dispara com `update.exe` ao lado do `Jogo.exe`.

- **Atualizador separado de novo, básico e isolado** (o
  Defender barrou o `update.exe` antigo como ameaça): o
  `Jogo.exe` só verifica se há versão nova — respeitando o
  rádio nunca/perguntar/automática e o botão manual das
  Configurações — e, quando é p/ atualizar, chama o
  `update.exe` ao lado e fecha; ele não baixa nem aplica
  nada. Quem baixa e aplica é só o `update.exe`
  (`shell/Update.cpp`): janela simples de progresso, sem
  launcher completo/informativo por enquanto, verifica de
  novo no GitHub, baixa só os arquivos de dados de `jogo/`
  que mudaram conferindo tamanho + SHA-256 antes de trocar,
  com backup/rollback em `.atualizacao/`, `save/` intocado
  e `jogo/beta test/` ignorado, e no fim abre o `Jogo.exe`
  — clicado direto, faz o mesmo caminho. Ele não se copia
  p/ `%TEMP%` e não substitui executável algum, nem ele
  mesmo: se a versão nova exige executáveis novos
  (`shellVersao` do manifesto maior que a compilada, agora
  2.0.0), o jogo avisa e pede a etapa manual segura —
  baixar o zip da release e extrair por cima, mantendo
  `save/`. Os dois executáveis recompilados com mingw, com
  metadados de versão/empresa/produto, ícone e manifesto
  `asInvoker`, sem packer. Continua sem assinatura digital:
  SmartScreen/Defender ainda podem desconfiar de executável
  novo sem reputação — só assinatura (ex.: Azure Trusted
  Signing) resolve isso de vez. Instalações anteriores
  precisam baixar o zip novo uma vez na mão p/ receber o
  `update.exe` novo; depois disso, volta a ser automático.

## O que a v0.17.0 traz

- **Atualização pelo jogo (executável)**: nas Configurações,
  escolher nunca verificar ao abrir, perguntar antes de
  atualizar ou atualizar automaticamente; botão "Verificar
  agora" em qualquer modo — em automática, ele também aplica
  sem perguntar. Quem troca os arquivos é o `update.exe` ao
  lado do `Jogo.exe`, baixando só o que mudou; o `save/` não
  é tocado.
- **Retomar batalha interrompida**: faixa na tela Batalhar,
  um slot por carreira, salvando a cada ação, sem creditar
  recompensa duas vezes. `Jogo.exe` recompilado.
- **Pacotes por coleção**: cada coleção segue a quantidade e
  as probabilidades do booster dela. Pacote da Coleção de
  30 Anos custa 1.000 moedas.
- **Cristal Cintilante e Boosters** equipam em qualquer
  Pokémon; o efeito só vale no marcador certo.
- **Auditorias da equipe corrigidas**: sistema, cartas,
  IA do adversário, construção de decks, economia/save,
  Ferramentas/Estádios, Energias Especiais, Apoiadores/Itens,
  Habilidades, Condições Especiais/checkup e competitivos.
- **Decks e Rival**: linha evolutiva valorizada, mínimo de
  Básicos no auto-deck, molde e Competitivo com força/
  fidelidade mínimas e posse de competitivos por nome.
- **Regras**: ordem do checkup só pergunta em conflito,
  KO simultâneo vira morte súbita, Telepathic respeita o
  Banco, compra/busca com deck vazio bloqueada e Treinador
  sem efeito apagado na mão.

## O que a v0.16.8 traz

- **Lista de mudanças do Rival removida**: a página do Rival
  não mostra mais "Mudanças recentes no deck". Os dados e a
  reavaliação dos decks dele continuam como estavam.
- **Pop-up de escolha entre efeitos**: carta que manda
  escolher 1 entre tópicos (como o Kiran) abre pop-up central
  estilo escolha de ataque ao ser usada, com o restante do
  texto fora dos botões e cada tópico virando botão com o
  texto inteiro. Vale também para escolha de Condição
  Especial, palpite de HP, número de contadores e tipo de
  Energia, sem Sim/Não genérico.
- **Auditoria das escolhas corrigida**: Celebi Luminescente
  abre o pop-up de condição; Area Zero com Banco excedente
  resolve clicando no Pokémon, sem travar; a IA joga Tomila,
  Barganha do Ten. Surge e Ortega abrindo a sua escolha;
  Kit de Investigação mostra os desfechos reais; Blowtorch
  distingue Ferramenta, Energia Especial e Estádio; "qual
  Energia" pergunta quando as opções são diferentes.
- **Animações da preparação e da última carta**: arrastar
  Pokémon para Ativo/Banco no início anima do ponto da
  soltura; ao pegar a última carta do deck ou dos Prêmios,
  a pilha some no início da animação para a mão.
- **Cartas reveladas aparecem antes da mão**: quando a IA
  pega carta que manda revelar, abre pop-up estilo pilha de
  descarte para você ver e ler as cartas antes de irem para
  a mão dela. Em IA contra IA o pop-up não aparece.
- **Auditoria revelar/mostrar corrigida**: Registro não
  nomeia mais carta secreta (Prêmio ou topo do deck alheio);
  "revele a mão" mostra a mão de verdade; revelar para dano
  mostra as cartas; Prêmio virado para cima aparece de
  frente e a Zona Perdida ganhou pilha visível.
- **Recuo manual uma vez por turno** verificado para jogador
  e IA e travado em teste; troca por efeito de carta não
  consome nem libera segundo recuo.

## O que a v0.16.7 traz

- **Compatibilidade com saves antigos removida**: o jogo só
  lê o formato atual de save (schema v5, o das versões a
  partir da v0.16.5). Importar arquivo de versão antiga dá
  "save inválido", sem migrar. Saíram a migração do save
  único antigo, a varredura de resíduo na abertura, a
  migração da moeda antiga e a limpeza de backups na
  abertura do executável; o limite permanente de 1 backup
  por tipo ao gravar continua. `Jogo.exe` recompilado.
- **Carta em uso clicável para leitura**: durante um efeito
  de busca, ao olhar a mesa dá para clicar na própria carta
  de Treinador em uso (dos dois lados) e ler o texto dela,
  sem perder a escolha pendente nem as seleções feitas.
- **Sombra da home e dos painéis sem corte**: a área da home
  recortava a sombra do cartão nas bordas; agora a sombra
  aparece inteira em todos os lados, também nas telas de
  painel. No celular deitado a sombra encolhe para a home
  continuar cabendo inteira.
- **Cura sem alvo não é mais jogável**: Treinador cuja única
  ação é curar fica apagado na mão e a IA nunca usa quando
  nenhum Pokémon elegível tem HP para recuperar (a Superpoção
  era gasta à toa, até duas vezes no primeiro turno).
  Habilidade e Estádio só de cura também não ativam com
  todos de HP cheio. Carta com outro benefício, como
  remover Condição Especial, continua valendo.
- **Animação do arrasto parte do ponto da soltura**: ao
  soltar uma carta arrastada, ela voa daquele ponto até o
  destino, sem voltar para a origem. Vale para Banco→Ativo,
  Básico da mão para a mesa, Treinador para a zona em uso
  e até para cancelar, que volta voando da soltura.

## O que a v0.16.6 traz

- **Registro da partida não abre sozinho**: vencer não abre mais
  o Registro automaticamente — o botão de abrir continua
  clicável acima do fundo escurecido no fim da partida, para
  ver quando quiser. E toda partida nova ou revanche começa
  com o Registro fechado (antes o estado vazava da partida
  anterior e obrigava a fechar no início de cada uma).
- **Nomes encostados no canto esquerdo, sem deslocar**: nome,
  indicador de turno e Prêmios alinhados pelo mesmo canto
  esquerdo nos dois lados, com respiros iguais e espelhados.
  O indicador aparecer não desloca mais o nome do jogador
  para baixo. E o indicador de vez já aparece na preparação,
  depois que a moeda revela, enquanto coloca Ativo/Banco —
  sem entregar quem começa antes da revelação.
- **Auditoria de vazamentos entre partidas**: a geração da
  partida é única e crescente (loop da partida antiga nunca
  age na nova, inclusive no IA vs IA); a finalização trabalha
  só na partida que terminou, mesmo clicando Revanche rápido
  (sem recompensa ou histórico duplicados); clique duplo em
  Revanche/Sair não gira a moeda de novo; o scroll do Registro
  fica onde você deixou ao rolar para reler. Banner e faixa
  de escolha não empurram mais a mesa, e o botão Pular nasce
  no mesmo lugar e tamanho do Encerrar turno.
- **Troca Banco↔Ativo não deixa a tela desativada**: depois
  da troca animada (promoção após nocaute ou recuo), Encerrar,
  Desistir e a mão podiam ficar com visual de desabilitados no
  turno recém-começado até abrir e fechar a leitura de uma
  carta. Agora, terminada a animação, a tela redesenha sozinha
  e libera botões e mão.

## O que a v0.16.5 traz

- **Correção: Batalhar volta a abrir**: na v0.16.4 a página
  Batalhar não entrava (menu destacava, tela não mudava) por
  `ReferenceError: deck is not defined` em `deckAtualJogavel`
  — faltava declarar o deck selecionado. O mesmo erro também
  travava Histórico e Decks Competitivos. Corrigido na causa,
  com teste de regressão executando a função real, e conferido
  no jogo real com o save do Guinsilva e com carreira nova:
  todas as telas do menu abrem sem exceção no console.
- **Arte do pacote Fulgor Negro (espanhol) trocada**:
  `sv10.5b.es.jpg` era foto de pacotes em leque cortada; agora
  é o pacote único inteiro, padronizado com as demais artes.

## O que a v0.16.4 traz

- **Menu do topo sem Catálogo, Coleção e venda por último**: o
  item Catálogo saiu da barra e Coleção e venda foi para o
  final, depois do Rival (Batalhar, Decks, Loja (x), Decks
  Competitivos, Histórico, Rival, Coleção e venda). A página
  do catálogo NÃO foi deletada: `telaCatalogo` continua no
  código, só ficou inacessível pelos menus do jogo — auditoria
  de atalhos/home não achou outro caminho para o catálogo geral
  (a coleção do rival continua abrindo a mesma tela em modo
  rival, pelo botão na aba do Rival, e destaca o Rival no topo).
- **Configurações sem botão Salvar**: o botão "Salvar
  configurações" saiu — cada campo grava sozinho ao mudar
  (língua recarrega o catálogo e grava o perfil; nome do
  jogador renomeia e grava a carreira ao digitar; nome do
  rival grava o perfil ao digitar; moeda e janela já
  salvavam sozinhas). Os botões abaixo viraram só
  **Exportar carreira** e **Importar carreira**, equivalentes
  nas 6 línguas.
- **Barra de filtros reorganizada e busca sem acento**: nas
  telas com essa barra (construtor, catálogo, coleção do rival
  e Coleção e venda) a ordem dos selects é Categoria, Tipo,
  Coleção, Raridade e Ordenar por último; o select de Estágio
  saiu e a contagem perdeu o "· role a grade para ver mais"
  nas 6 línguas. A busca por nome não exige mais acento nem
  caixa ("determinacao" encontra "Determinação da Lílian"),
  normalizando os dois lados — vale também p/ busca de
  Pokémon da moeda nas Configurações. As opções dos selects
  (Categoria, Tipo, Coleção, Raridade e Ordenar) aparecem na
  língua do usuário e em ordem alfabética nessa língua, com
  Todos/Todas sempre primeiro; o valor interno continua o cru
  do catálogo inglês.
- **Leitura do auto-deck na ordem do editor, com Exportar**: a
  lista do auto-deck (Ver) agora exibe Pokémon por ordem de
  Pokédex com as linhas evolutivas juntas, depois Treinadores,
  Energias Especiais e Básicas — a mesma ordem do painel do
  editor normal, em vez da ordem gravada da montagem (a ordem
  gravada não muda). E ganhou o botão **Exportar** igual ao do
  deck normal: baixa o arquivo JSON da lista
  (`<nome>.json`, com nome, cartas, auto de Energia e capa) com
  o feedback "Arquivo exportado." — importar esse arquivo gera
  deck editável. Copiar texto continua sendo só o exportar dos
  decks competitivos.
- **Novo deck com elementos e Auto-deck no editor**: "Novo deck"
  abre pop-up igual ao do auto-deck (elementos viáveis +
  Padrão/Expandido) — com pelo menos 1 elemento o sistema do
  auto-deck monta a lista e abre o construtor com ela EDITÁVEL
  (sem selo Auto), sem nenhum elemento abre lista vazia, e
  Cancelar não cria nada. Dentro do editor, junto de
  Exportar/Importar/Duplicar, o botão **Auto-deck** reabre a
  escolha e gera substituindo a lista atual, mantendo o nome do
  deck e editável (capa antiga só fica se continuar na lista);
  cancelar mantém a lista. O auto-deck não editável da lista de
  decks continua igual. A fileira Exportar/Importar/Duplicar/
  Auto-deck/Limpar foi igualada (Importar é um label e herdava
  fonte/peso diferentes dos botões).

- **Sem diálogo nativo do navegador**: excluir deck, excluir
  carreira e limpar deck confirmam no modal próprio do jogo
  (Cancelar/Esc/clicar fora não faz nada), e arquivo inválido
  ao importar deck/save avisa no mesmo modal. Auditoria no
  jogo inteiro: nenhum `alert`/`confirm`/`prompt` nativo resta
  (o único `.prompt()` é o da instalação do PWA).
- **Energias do Banco sem misturar**: cartas do Banco um
  pouco mais afastadas (mais no celular, sem exagerar). Até 3
  Energias no total ficam individuais na linha de baixo, mesmo
  iguais; da quarta em diante agrupam por tipo, no máximo 6
  ícones em 2 linhas x 3 colunas alinhados para baixo — com
  mais de 6 tipos, 5 símbolos e um "+" na última coluna da
  segunda linha.
- **Vitória verde**: no pop-up de fim de partida, a faixa do
  topo e a fonte de "Vitória" são verdes; Derrota e
  Desistência mantêm as cores de antes.
- **Auto-deck só com elemento viável e formato**: o pop-up só
  oferece elemento que fecha deck com a coleção atual (sem
  carta Fada, Fada nem aparece) e deixa escolher Padrão ou
  Expandido; Expandido que só usa carta do Padrão age como
  Padrão. Na home, a linha "Deck ativo" saiu.
- **Backup 1 por tipo**: `save/backups/` guarda só
  `backup-1.json` por tipo de arquivo (carreira, perfil, janela,
  decks competitivos); `backup-2/3` das versões antigas são
  limpos na abertura do executável, sem tocar no save principal.
- **Doce Raro só com Estágio 2 no deck**: simulando com o save
  real do Guinsilva, auto-decks de um elemento só vinham com
  2 Doce Raro e nenhum Estágio 2 (carta morta). Agora Doce Raro
  só entra se há linha de Estágio 2 no deck, e entra trocando
  pelo Treinador mais fraco quando a linha abre depois dele na
  montagem.

- **Consistência do montador (Rival e Auto-deck)**: linha
  evolutiva frágil paga na montagem e na avaliação — abrir linha
  nova custa, Estágio 2 custa mais (dois turnos p/ montar),
  linha 1/1/1 custa muito mais (peça única pode estar nos
  Prêmios), com teto de 4 linhas evolutivas e 2 de Estágio 2 na
  montagem principal. Cópia repetida da linha principal, do ex
  ou do Básico forte vale mais que topo único novo; espécie nova
  além do núcleo e Treinador singleton solto rendem menos.
  Busca/compra e Doce Raro ganham valor proporcional às
  evoluções que o deck tenta montar, repetidos valem mais, e o
  teto de Treinadores subiu (18 → 26) p/ não empurrar o resto
  p/ Pokémon singleton e Energia em excesso. A avaliação de
  força desconta a penalidade de consistência (linhas 1/1/1,
  muitas linhas, singleton demais, busca abaixo do necessário,
  Energia acima de 16). O molde Competitivo continua preservado
  (só o substituto prefere repetir busca/linha a espalhar
  singleton). Validado na coleção de Grama do Guinsilva e em
  IA vs IA.
- **Criar auto-deck fica na tela de decks**: montar um
  auto-deck novo não abre mais a leitura dele; ele aparece na
  lista e o Ver abre a leitura quando quiser.
- **Imagem da moeda por checkbox**: sprites repetidos removidos
  por imagem idêntica (386 → 381; Greninja Battle Bond, Mimikyu
  Busted, Mega Meowstic e Mega Tatsugiri repetiam o sprite —
  ficou uma entrada por imagem, "Meowstic Mega"/"Tatsugiri
  Mega"). Nas Configurações cada imagem tem checkbox: o sorteio
  da cara é aleatório só entre as marcadas (duas marcadas, só
  entre as duas), fixo durante a partida; nenhuma marcada volta
  a ser aleatório entre todas. Botões Marcar todas/Desmarcar
  todas e busca na grade. Dá para **adicionar imagem própria**
  do computador/celular (nasce marcada, aparada e centralizada
  sem deformar, guardada no perfil — vale no executável e na
  web/PWA) e remover a imagem adicionada pelo × dela. A escolha
  única antiga migra para seleção de uma, inclusive quem tinha
  um sprite removido escolhido (cai no mantido). Coroa aprovada
  intocada.

- **Ícone do executável**: o `Jogo.exe` agora tem a Pokébola do
  logo como ícone embutido (Explorer, janela e barra de
  tarefas, sem ícone na bandeja), nos tamanhos 16 a 256 com
  transparência. O
  desenho é o mesmo do logo aprovado; o `.ico` fica em
  `shell/Jogo.ico` (gerado por
  `tools/gerar-icone-executavel.py`) e entra no executável pelo
  recurso `shell/Jogo.rc`.
- **Configurações da janela aplicando de verdade** (bug da
  v0.16.3 no Windows): tamanho, maximizada e tela cheia mudam
  a janela própria na hora, pelo shell — antes o checkbox
  alternava e a janela não entrava em tela cheia (o evento do
  WebView2 estava registrado no método errado da tabela COM
  mínima, um lugar deslocado — o registro caía em
  `OpenDevToolsWindow`, e por isso a janela do DevTools do
  Edge abria sozinha a cada abertura do aplicativo), e o
  tamanho não alterava o aplicativo. Com a posição corrigida,
  o DevTools não abre mais: F12/Ctrl+Shift+I e o menu
  Inspecionar ficam desligados no executável.
  Alt+Enter/F11/Esc alternam a tela cheia nativa
  da janela com o checkbox acompanhando. O bloco de janela só
  aparece dentro da janela WebView2 de verdade: abrir o
  endereço local no Edge comum não mostra mais as
  configurações como se fosse o aplicativo.
- **Sem ícone na bandeja**: fechar a janela do executável
  fecha tudo (processo e servidor local). No fallback p/ o
  navegador, a janela do executável fica visível avisando, sem
  shell escondido; fechar ela encerra. Abrir de novo só traz a
  janela existente p/ frente.

## O que a v0.16.3 traz

- **Faixa "Escolha pendente" no topo da batalha.** Ao usar
  "Ver a mesa" numa escolha, a faixa com o contador e o botão
  "Voltar à escolha" aparece no topo da tela (antes ficava
  embaixo, tampando a mão e a mesa). As seleções continuam
  guardadas ao voltar.
- **Banner inicial só com quem começa.** Saiu o texto mandando
  colocar o Pokémon Ativo; o Banco continua bloqueado até lá e
  o lugar do Ativo continua pulsando, sem texto.
- **Copiar deck competitivo**: o botão desaparece depois de
  copiar (sem aviso); sair e voltar para a lista faz ele
  reaparecer.
- **Capa ao copiar deck pronto**: tenta o Pokémon principal/ás
  do deck (deck Mega Venusaur nasce com capa Mega Venusaur ex),
  pelo nome do arquétipo, frequência nas listas dele e cópias;
  vale também p/ deck-base, rival, histórico e importar. Sem
  principal conhecido, fica o comportamento atual.
- **Prêmios e deck acabados**: a carta virada fica invisível
  mantendo o lugar (contador 0 e rótulo continuam), dos dois
  lados.
- **Energias agrupadas no campo** (simulação aprovada): no
  Banco, até 3 Energias no total ficam individuais na linha de
  baixo (mesmo iguais); da 4ª em diante, um símbolo por tipo com
  o número dentro do círculo, no máximo 6 ícones em 2 linhas ×
  3 colunas — com mais de 6 tipos, 5 símbolos e um "+" na última
  coluna da segunda linha. Cartas do Banco mais afastadas (22px
  no computador, 18px no celular). No Ativo, individuais até 6 e
  agrupadas acima disso. Energia Especial só agrupa com a mesma
  carta, sem misturar com a Básica do mesmo tipo. A leitura da
  carta continua mostrando as Energias uma a uma.
- **Troca Banco↔Ativo animada e arrastável**: promoção, recuo
  e efeitos fazem as cartas voarem do lugar real até o destino,
  cruzando ao mesmo tempo (os dois lados, IA e jogador). Segurar
  clique/dedo num Pokémon do Banco e soltar no Ativo troca direto
  só quando a troca já está aberta (promoção/troca obrigatória
  pendente ou depois de apertar no Ativo que quer recuar); clique
  curto continua abrindo o pop-up e soltar fora cancela sem custo.
- **Página de decks** sem o texto "60/60 cartas" (nem
  equivalentes), sem substituto.
- **Página do Rival** sem o tópico "Deck em uso: Favorito"
  (nem equivalentes), sem substituto; o deck atual continua
  visível.
- **Auto-deck**: botão na página de decks; você escolhe o
  formato (Padrão ou Expandido) e os elementos (vários, se
  quiser) e o jogo monta o melhor deck possível só com as
  cartas que você tem naquele formato (+ Energia Básica
  grátis), com o mesmo sistema do Rival e molde de deck
  competitivo real quando ele serve aos elementos. O pop-up só
  mostra elemento que fecha deck com a sua coleção atual no
  formato escolhido (sem carta Fada, Fada nem aparece).
  Expandido que só usa carta do Padrão age como Padrão, sem o
  "E". Auto-deck não é editável: "Ver" mostra a lista
  somente leitura e duplicar cria a cópia editável. "Atualizar
  deck" volta ao pop-up com formato e elementos atuais já
  selecionados (elemento que ficou impossível não prende: ele
  some da seleção e você escolhe outro): dá para trocar a
  combinação/formato e confirmar no
  botão "Atualizar deck" (remonta o mesmo deck com a coleção
  atual) ou fechar sem alterar nada. Pode
  ter vários, excluir quando quiser e usar nas batalhas se
  estiver válido (selo "Auto" na lista).
- **Lugares vazios da batalha só com contorno**: Banco/Ativo
  vazio, descarte vazio e Estádio vazio não mostram mais palavra
  nenhuma dentro ("vazio"/"Ativo"/"Estádio" saíram; o nome do
  Estádio fica só ao passar o mouse). Contadores e rótulos das
  pilhas continuam.
- **Fim de partida em pop-up central** (simulação aprovada):
  só Vitória, Derrota ou Desistência, com Revanche e Sair
  dentro do pop-up e sem parágrafo; Encerrar/Desistir somem.
  O escurecimento cobre só o campo — o Registro fica aberto ao
  lado (no celular, retrátil aberto com Fechar), clicável e
  rolável p/ rever os movimentos antes de sair; recompensa
  continua no Registro. Vitória com faixa do topo e fonte
  verdes; Derrota e Desistência mantêm as cores de antes.
- **Configurações por plataforma**: o bloco "Janela" (tamanho
  da janela, tela cheia e abrir maximizada) só aparece rodando
  pelo executável Windows — na web/PWA nem aparece. Ao
  configurar, o jogo grava `save/janela.json`. E o `Jogo.exe`
  (recompilado nesta versão) agora abre em **janela própria
  WebView2**, usando o runtime do Windows sem embutir Chromium
  (só o loader oficial de 195 KB vai embutido, extraído p/
  `%LOCALAPPDATA%\PokemonTCG`; o save continua só em `save/`),
  já no tamanho/tela cheia/maximizada escolhidos — fechar a
  janela encerra o jogo. Sem runtime WebView2 na máquina, cai
  p/ janela de aplicativo do Edge/Chrome ou navegador padrão,
  como antes. E o box "Jogar como
  aplicativo" só aparece na web onde instalar é possível:
  botão Instalar quando o navegador oferece a instalação, ou a
  instrução curta do Safari no iPhone/iPad; some no executável,
  já instalado e em navegador sem suporte. O checkbox de tela
  cheia é o único controle (sem botão separado): marcar entra
  em tela cheia na hora e salva p/ as próximas sessões,
  desmarcar sai na hora e salva; Alt+Enter alterna (F11 também, na janela
  própria) e o checkbox acompanha, inclusive saindo com Esc.
- **Moeda Energética conferida**: só liga a Energia com as duas
  moedas em cara (motor certo nos 4 resultados, jogador e IA);
  o que estava errado era a apresentação — cada moeda girava
  duplicada e uma supressão velha podia esconder um giro,
  parecendo ligar com uma cara só. Agora cada moeda gira uma
  vez só, na ordem, antes do efeito dela.

## O que a v0.16.2 traz — auditoria: fóssil é Item fora de jogo, moeda inicial sem vazar, feedback ao copiar

- **Fóssil fora de jogo é Item, não Pokémon.** Busca de Pokémon
  (Buddy-Buddy Poffin, Poké Tablet, Night Stretcher, Ajuda da
  Lana, Fan Rotom, Cinzas Sagradas e as outras) não pega mais
  Fóssil Antigo do baralho/descarte — nem para você, nem para a
  IA. Em campo ele continua igual: baixa como Pokémon Básico de
  60 HP, pode ser Ativo/Banco e evoluir (Tyrunt do Fóssil
  Mandíbula etc.). Busca de Item/Treinador continua achando o
  fóssil, e a Pedreira de Fósseis põe os Fósseis Antigos direto
  no Banco, como diz a carta.
- **A moeda inicial revela antes de qualquer ação.** No IA vs IA,
  a primeira ação esperava menos que o giro e entregava quem
  começa; clicar em Começar durante o giro liberava o turno
  antes do resultado; pausar não congelava o giro. Agora:
  moeda gira, revela, só então ação/turno — Começar fica apagado
  durante o giro (posicionar Ativo/Banco continua), Pausar
  congela o giro no quadro atual e o registro não conta quem
  joga primeiro antes da revelação.
- **Lampent e Movimento da Grimsley conforme o texto.** O ataque
  do Lampent (me05-037) busca Lampent para o **Banco** (entregava
  na mão). O Movimento da Grimsley pega qualquer Pokémon
  Sombrio do topo, inclusive Evolução (exigia Básico sem a carta
  pedir).
- **Recuperação obrigatória do descarte não aceita escolher 0**
  quando o texto não diz "até": Audino, Dedenne, Slowpoke,
  Poltchageist, Phione e Night Stretcher. Quem diz "até N"
  continua podendo escolher 0.
- **Scroll da grade da moeda nas Configurações fica onde
  estava** ao Salvar (voltava ao topo).
- **Importar/Exportar decklist no celular deitado**: o modal
  rola, Importar/Copiar/Fechar ficam grudados embaixo sempre
  alcançáveis e com alvo de dedo (44px). Venda, sair do editor
  e duplicar deck ganharam a mesma rolagem.
- **Imagem de carta com reserva entre línguas**: se o scan da
  língua escolhida faltar ou der erro, cai para outra língua da
  mesma carta (inglês primeiro) e, em último caso, para o verso
  da carta — em vez de imagem quebrada.
- **"Deck salvo" inteiro**: o aviso do botão Salvar da coluna
  esquerda nascia embaixo da barra do topo; agora aparece
  embaixo do botão, sem cobrir a barra nem o botão.
- **Copiar deck agora avisa na tela**: copiar deck competitivo,
  do rival ou do histórico, importar decklist/deck, duplicar,
  exportar arquivo e salvar configurações mostram um aviso
  curto embaixo da barra do topo (antes o aviso ficava no topo
  da tela, fora da vista se você estivesse rolado para baixo).
- Save compatível com a v0.16.1 e a v0.16.0: copie a pasta
  `save/` por cima (schema v5, sem mudança). O `Jogo.exe` não
  muda nesta versão. No aplicativo instalado, feche e abra de
  novo para ele pegar a versão nova.

### Arquivos alterados da v0.16.1 para a v0.16.2

Comparado por hash contra o zip da v0.16.1: **10 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vão dois zips só com os alterados, mesma
estrutura — extraíveis por cima mantendo a pasta `save/`: um
contra a v0.16.1 e um cumulativo contra a v0.16.0 (v0.16.1 +
v0.16.2, 12 arquivos) para atualizar direto da v0.16.0.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/data/` `jogo/data/efeitos.json`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/ai.js`, `jogo/js/core/battle.js`,
  `jogo/js/core/packs.js`, `jogo/js/core/strings.js`

Cumulativo desde a v0.16.0: os 10 acima +
`jogo/js/core/apresentacao-moedas.js` e `jogo/js/core/scroll.js`
(adicionados na v0.16.1).

## O que a v0.16.1 traz — scroll fica onde estava, moeda antes do efeito, Mew RGB com imagem

- **A tela não sobe mais ao topo ao clicar nos botões.** Em
  Batalhar, trocar modo/dificuldade/tipo/deck mantém a posição
  de rolagem; o mesmo vale p/ coração/cadeado em todas as telas
  (catálogo, construtor, coleção, loja, troca do rival,
  histórico, lista competitiva aberta, pacote), filtros, busca
  e seleções — incluindo os contêineres internos (grade do
  construtor/catálogo/coleção, painel/gaveta do deck, folha de
  filtros do celular, escolha da batalha). A causa era cada tela
  ser redesenhada inteira e o contêiner que rola nascer de novo
  no topo; agora o redesenho da mesma tela guarda e devolve a
  posição, num lugar só. **Trocar de tela de verdade continua
  abrindo no topo**, abrir a lista de um deck competitivo começa
  no topo dela e voltar p/ a biblioteca devolve a posição em que
  você estava nela.
- **Nomes na batalha encostados no canto esquerdo**, na **mesma
  altura** da v0.16.0 (o seu logo abaixo do "Seu turno", o do
  oponente logo acima do marcador dele), no computador e no
  celular — no celular eles ficam logo à direita da coluna de
  Prêmios, p/ não cobrir a pilha. Nome longo continua cortando
  com reticências.
- **Cada pacote da loja abre no topo do modal.** Antes, o
  segundo pacote abria já rolado p/ baixo, onde o primeiro tinha
  sido fechado. O mesmo conserto vale p/ os outros modais
  reutilizados (leitura de carta, descarte, importar/exportar,
  duplicar deck): abrir é sempre no topo. Favoritar/proteger
  dentro do pacote ou da leitura **não** joga p/ o topo, e
  voltar de ler uma carta p/ o pacote/descarte (ou da mesa p/ a
  escolha) devolve a posição em que você estava.
- **A moeda gira e revela ANTES do efeito dela.** Antes, dano,
  condição, compra, nocaute ou escolha dependente da moeda já
  apareciam na tela junto com o giro. Agora a apresentação é em
  etapas: a tela mostra o estado de antes do efeito, a moeda
  gira e mostra cara/coroa, e só então o efeito acontece. Vale
  p/ os dois lados e p/ tudo que joga moeda: ataques,
  habilidades, Treinadores, Estádio, confuso ao atacar, queimado
  e adormecido no checkup, recuo bloqueado por moeda e o cara ou
  coroa inicial (no IA vs IA, quem começa também só aparece
  depois do giro). **Moedas em sequência giram uma por uma**,
  cada uma antes do efeito dela — nenhuma é pulada da fila. A
  moeda que já girou antes de uma escolha (ex.: Pegador de
  Pokémon) continua não girando de novo, e rejogar as moedas
  (Backtrack Badge) gira as novas de verdade.
- **Mew RGB da 30th com imagem.** O Mew `30th-R` (e o `G` e o
  `B`) aparecia sem foto nas 6 línguas: a fonte de imagens não
  tem o arquivo dessas três cartas. Agora elas usam o scan real
  da carta (em inglês, como a Coleção Clássica). Conferidas as
  414 cartas de 30th/30th-c/promos (svp/mep) e a 30th nas outras
  línguas: só essas três estavam sem imagem.
- **Salvar deck e Testar Deck meio a meio na gaveta do celular.**
  O Testar ocupava a gaveta quase inteira e espremia o Salvar em
  duas linhas; agora os dois dividem a largura igualmente, texto
  numa linha e botão alto p/ o dedo. No computador eles continuam
  empilhados em largura total, como antes.
- **Poké Tablet só pega Pokémon sem Caixa de Regras**, como diz a
  carta. O da 30th deixava pegar qualquer carta do baralho
  (Treinador e Energia inclusive); os outros prints já estavam
  certos. Conferidas todas as cartas que citam Caixa de Regras
  (Clarita, Ajuda da Vitória, Slowking, Shaymin, Zona de
  Neutralização, Espinhos Férreos ex, Bracelete Bravio, Batalha
  Decisiva do Gladio): só ele estava errado. De quebra, Mew
  VMAX, Arceus VSTAR e Greninja BREAK da Coleção Clássica agora
  contam como Caixa de Regras (e LEGEND/SP, que não têm, saíram
  da conta).
- Save compatível com a v0.16.0: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar a
  versão nova.

### Arquivos alterados da v0.16.0 para a v0.16.1

Comparado por hash contra o zip da v0.16.0: **9 alterados e 2
adicionados, nenhum removido** (o `Jogo.exe` é o mesmo). Junto do
zip completo vai um zip só com os alterados/adicionados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/data/` `jogo/data/efeitos.json`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/apresentacao-moedas.js` (novo —
  moeda antes do efeito), `jogo/js/core/battle.js`,
  `jogo/js/core/packs.js`, `jogo/js/core/scroll.js` (novo —
  preservação de scroll), `jogo/js/core/strings.js`


## O que a v0.16.0 traz — nomes de pessoa na IA, construtor e lista de decks enxutos

- **A IA aleatória agora tem nome de pessoa.** Nada de "IA Água"
  entregando o tipo surpresa: cada batalha aleatória/especialista
  (e no nível Nivelado, e no Testar Deck) sorteia um nome da lista
  em **`jogo/nomes-ia.txt`** — esse é o arquivo para editar: um
  nome por linha, linhas com `#` são comentários; o jogo lê ao
  abrir e ao entrar em Batalhar, e se o arquivo faltar ou ficar
  vazio usa a lista embutida (a mesma). Não repete o nome da
  partida anterior. Na batalha, o nome do oponente fica logo
  acima do marcador "Turno do oponente" e o seu logo abaixo do
  "Seu turno". Deck escolhido por você (Livre, IA vs IA, lista
  competitiva) continua com o nome do deck/lista; Rival e Espelho
  mantêm os nomes deles. Revanche mantém o nome da partida.
- **Construtor:** saiu o texto "Deck com 60 cartas."; a barra de
  progresso fica **ao lado do contador 60/60**, na mesma linha; a
  lista de cartas faltantes desceu para **acima do botão Salvar
  deck**; o botão virou só **Testar Deck**; e na gaveta do celular
  o coração/cadeado das linhas não fica mais sobre o título, o
  contador nem os botões de baixo ao rolar.
- **Meus decks:** **Importar** e **Duplicar** saíram de dentro dos
  cards e ficam no topo da tela (Duplicar abre a escolha de qual
  deck duplicar; Importar gera um deck novo). Saiu o botão "Tirar
  de uso": o deck ativo fica com **fundo cinza claro**, com mais
  respiro entre os decks. Qualquer status que impede usar o deck
  vira só **Deck inválido** — deck só Expandido continua só com o
  **E** branco no círculo azul, sem mensagem de inválido por isso,
  e as cartas faltantes continuam listadas.
- **Logo e menu:** no logo, **Poké** azul e **TCGuin** vermelho.
  "Carreira" saiu do menu do topo — **clicar no logo abre a
  Carreira** (funciona com toque e teclado). O menu continua
  deslizando segurando e com a rodinha.
- Save compatível com a v0.15.9: copie a pasta `save/` por cima
  (schema v5; só um campo aditivo com o último nome sorteado). O
  `Jogo.exe` não muda nesta versão. No aplicativo instalado, feche
  e abra de novo para ele pegar a versão nova.

### Arquivos alterados da v0.15.9 para a v0.16.0

Comparado por hash contra o zip da v0.15.9: **8 alterados e 2
adicionados, nenhum removido** (o `Jogo.exe` é o mesmo). Junto do
zip completo vai um zip só com os alterados/adicionados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`, **`jogo/nomes-ia.txt`
  (novo — a lista de nomes editável)**
- `jogo/css/` `jogo/css/app.css`
- `jogo/img/` `jogo/img/logo-poketcguin.svg`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/nomes-ia.js` (novo),
  `jogo/js/core/save.js`, `jogo/js/core/strings.js`

## O que a v0.15.9 traz — Rede Grande de Arrasto sem pergunta, seleção única

- **Rede Grande de Arrasto** (me04-078): acabou o pop-up
  perguntando se quer usar o efeito. Agora abre **direto a
  seleção**, com os Pokémon {W} e as Energias Básicas {W} do
  descarte **ao mesmo tempo**, para escolher **até 3 Pokémon e
  até 3 Energias** — os limites são independentes: encher um
  grupo não bloqueia o outro (só as cartas do grupo cheio ficam
  apagadas). Os contadores no topo mostram cada grupo
  (ex.: Pokémon 2/3 • Energia Básica 1/3), **Confirmar só libera
  com pelo menos 1 carta** selecionada e, se não houver nenhum
  Pokémon {W} nem Energia Básica {W} no descarte, a carta fica
  **apagada na mão** (não dá para usar). Ler a carta sobre o
  pop-up e **Ver a mesa** continuam preservando as seleções, e a
  IA usa a carta do mesmo jeito (sem jogar sem alvo).
- **Mesma correção nas cartas parecidas** (auditoria): Drayton
  (1 Pokémon + 1 Treinador), Dawn, Colress's Tenacity, Hilda,
  Larry's Skill e Caixa Secreta (buscas de grupos diferentes)
  viraram **uma seleção só** com o limite de cada grupo, em vez
  de um pop-up atrás do outro. Max Rod, Dialga, Stoutland e
  Kingdra ex pararam de pedir uma carta por vez com pergunta no
  meio. Glass Trumpet e os anexos opcionais de Energia abrem
  direto a escolha do alvo, com botão **Pular** para recusar.
  Treinadores que recuperam do descarte (Night Stretcher, Energy
  Retrieval/Recycler, Sacred Ash, Tarragon, Lana's Aid, Miracle
  Headset, Max Rod) ficam apagados sem alvo no descarte, em vez
  de serem desperdiçados. Onde o "você pode" é sim/não de verdade
  (comprar, dano extra, olhar o topo/buscar no deck — recusar
  evita olhar/embaralhar), a pergunta continua.
- Save compatível com a v0.15.8: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.8 para a v0.15.9

Comparado por hash contra o zip da v0.15.8: **8 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/ai.js`, `jogo/js/core/battle.js`,
  `jogo/js/core/strings.js`

## O que a v0.15.8 traz — mão em tamanho cheio por muito mais cartas

- **As cartas da sua mão param de encolher cedo** (seu print do
  celular deitado: umas 10 cartas já miúdas no centro, sobrando
  largura dos dois lados). A causa era a altura da carta cair a
  partir de 7 cartas sem olhar a largura da tela. Agora a mão usa
  **toda a parte de baixo do jogo**, de ponta a ponta: primeiro as
  cartas ficam no **mesmo tamanho de quando há poucas**, depois o
  leque vai apertando (uma carta cobrindo mais a outra) ainda
  nesse tamanho, e só quando a faixa visível de cada carta ficaria
  estreita demais para o dedo é que o tamanho começa a diminuir,
  aos poucos e sem salto.
- Números, em telas típicas: tamanho cheio até **30 cartas** em
  760x360, **31** em 844x390, **32** em 915x412, **23** em
  1280x720 e **23** em 1600x900 — antes eram só 6 em qualquer
  tela. No seu print (10 cartas no celular), a carta volta de
  ~42px para os 90px cheios, com ~48px visíveis de cada uma para
  tocar. Mesmo com 59 cartas na mão, todas continuam
  selecionáveis.
- **Deck e Descarte subiram um pouco** (8px) para a faixa de
  baixo ficar inteira da mão, como você sugeriu. Seu nome saiu de
  baixo da mão (ficava coberto quando ela espalha) e foi para logo
  acima dela, à esquerda, com os Prêmios acima do nome. Banco,
  Energias ligadas, Encerrar turno, Desistir e o registro
  continuam sem ficar embaixo da mão, e o resto do layout da
  batalha não mudou.
- Save compatível com a v0.15.7: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.7 para a v0.15.8

Comparado por hash contra o zip da v0.15.7: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.7 traz — construtor no celular + Ativo primeiro

- **Construtor de decks utilizável no celular deitado** (seu
  print): a grade de cartas ocupa a largura inteira, com cartas
  legíveis para o dedo e botões −/+ de 44px; os filtros nascem
  recolhidos e o botão **Filtros** abre uma folha compacta sobre
  a grade, sem empurrar nada; o painel do deck vira uma gaveta
  lateral — o botão com o contador (ex.: **60/60**) no topo abre,
  o × ou tocar fora fecha, nome/contador ficam fixos no topo da
  gaveta e **Salvar deck**/**Testar baralho** fixos embaixo,
  sempre alcançáveis. Os dois scrolls continuam independentes
  (grade e lista do deck), o lápis de nome/capa, o **Auto** das
  Energias Básicas e o **Salvar deck** do topo continuam onde
  estavam. Catálogo, Coleção e venda e a coleção do rival, que
  usam o mesmo layout, ganharam o mesmo tratamento. No
  computador, nada muda: o construtor aprovado continua igual.
- **Preparação: a primeira carta é o Pokémon Ativo.** Antes dava
  para baixar a primeira carta no Banco e, sem outra para o
  Ativo, a batalha nunca começava (só desistindo). Agora, sem
  Ativo escolhido, o Banco fica bloqueado (cadeado nos lugares,
  botão "Baixar no Banco" apagado e título "Escolha seu Pokémon
  Ativo" no topo); escolhendo o Ativo, o Banco libera na hora.
  A IA já seguia essa regra.
- Save compatível com a v0.15.6: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.6 para a v0.15.7

Comparado por hash contra o zip da v0.15.6: **7 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/battle.js`,
  `jogo/js/core/strings.js`

## O que a v0.15.6 traz — home inteira no celular, versão embaixo do logo

- **Home sem corte no celular** (seu print 760x360): a faixa
  azul superior do painel não vem mais cortada escondendo o nome
  da carreira, e os cards de baixo não vêm cortados. A causa era
  o cartão da home esmagando os blocos p/ caber na altura em vez
  de rolar; agora nenhum bloco encolhe — em tela baixa (celular
  deitado) a home compacta por altura p/ caber inteira (faixa
  azul com nome e coleção, **Batalhar**, os 6
  atalhos e **Trocar de carreira**, com as cartas flutuantes ao
  lado), e se algo ainda passar (nome/deck longo, rótulo que
  quebra de linha), o cartão rola por dentro, limpo, sem cortar
  nada. Visual branco/azul/vermelho como aprovado, sem barra
  inferior nova. No computador, a home continua como era.
- **Versão embaixo do logo** (sua simulação): o número da versão
  saiu do lado do logo e foi p/ baixo da parte escrita
  ("Guin"), com fonte um pouco menor (10px), liberando mais área
  p/ o menu superior deslizar. A altura da barra do topo não
  aumenta e o logo não diminui. O resto da barra continua
  exatamente como na v0.15.5/v0.15.0: tudo em uma linha,
  deslizando na horizontal segurando com o dedo/mouse e com a
  rodinha do mouse sobre o menu, sem clique acidental.
- Save compatível com a v0.15.5: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.5 para a v0.15.6

Comparado por hash contra o zip da v0.15.5: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.5 traz — barra como na v0.15.0 + rodinha, banco visível no celular

- **A barra do topo voltou a ser a da v0.15.0**, que você
  elogiou: tudo em uma linha (logo, os 9 menus com ícone,
  moedas, engrenagem), nos tamanhos de antes, com o menu
  **deslizando na horizontal** para selecionar os outros menus
  no celular. Você nunca pediu para compactar o menu nem tirar
  a rolagem — isso foi um erro nosso nas v0.15.1–v0.15.4, e foi
  desfeito: sem compactação por largura, sem quebra de linha,
  sem ícones sumindo.
- **Os dois jeitos de deslizar, juntos**: segurar e deslizar
  continua funcionando como agora (dedo no celular, mouse
  segurando o clique e arrastando no computador) **e** a
  **rodinha do mouse sobre a área do menu** também rola o menu
  na horizontal, sem precisar segurar o clique. Arrastar para
  deslizar não dispara clique no item ao soltar; clique curto
  continua abrindo o menu normalmente. Fora da área do menu, a
  rodinha rola a tela como sempre.
- **Banco visível no celular** (seu print): o banco do jogador
  não fica mais cortado embaixo da mão — as cartas do banco
  inteiras e as **Energias ligadas** nelas (e no Ativo) ficam
  visíveis acima da mão. Para caber, no celular a barra de HP
  do Pokémon do banco sai (como você autorizou); no computador
  ela continua como aprovada, sem nome, só a quantidade e a
  barrinha. O resto da batalha não muda: lados vermelho/azul,
  arena central, bancos em faixa, Prêmios à esquerda,
  deck/descarte à direita, mão cortada embaixo subindo no
  toque, registro retrátil e Encerrar/Desistir menores fora do
  deck/descarte.
- Save compatível com a v0.15.4: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.4 para a v0.15.5

Comparado por hash contra o zip da v0.15.4: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.4 traz — barra do topo em uma linha

- **Por que a barra tinha ficado em 3 linhas**: a correção da
  v0.15.1 tirou a rolagem horizontal do menu trocando-a por
  quebra de linha, mas compactou pouco para 9 menus longos +
  logo + moedas + engrenagem — então a barra quebrava em quase
  qualquer largura (logo+versão / menus em 2 linhas /
  moedas+engrenagem).
- **Uma linha só, como no mockup aprovado**: logo à esquerda,
  os 9 menus no meio (Carreira, Batalhar, Decks, Coleção e
  venda, Loja (x), Decks Competitivos, Histórico de batalhas,
  Rival, Catálogo), moedas e engrenagem à direita. Sem rolagem
  horizontal (a rodinha do mouse não rola o menu), sem item
  cortado e sem quebrar de linha.
- **Compacta conforme a largura**: fonte, espaçamento, ícones,
  logo, moedas e engrenagem encolhem por faixa de largura nas
  6 línguas (inclusive os rótulos mais longos, em francês e
  italiano). Em janela estreita e no celular deitado os ícones
  dos menus somem (como no mockup) para o rótulo continuar
  legível; nenhum menu some, e o alvo de dedo continua de pelo
  menos 44px de altura. Sem barra inferior nova. Um ajuste
  fino mede a barra de verdade e encolhe só o necessário para
  caber na língua e no saldo atuais.
- Save compatível com a v0.15.3: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.3 para a v0.15.4

Comparado por hash contra o zip da v0.15.3: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.3 traz — botões dos pop-ups centrais

- **Pop-up central com botão dentro**: na escolha de cartas,
  **Confirmar** e **Ver a mesa** voltam para dentro do próprio
  pop-up, no rodapé dele, como era antes. **Voltar à escolha**
  fica dentro da faixa de escolha pendente e **Cancelar** dentro
  do aviso de escolher o alvo.
- **Pop-up do topo como na v0.15.2**: na preparação, no fim de
  partida e nas decisões de sim/não e equivalentes, o botão
  continua ocupando o lugar do **Encerrar turno** (e a
  alternativa o do **Desistir**) — **Começar batalha**,
  **Voltar**/**Revanche**, Sim/Não, Revirar/Manter, Usar/Pular.
- **Sem parágrafo continua**: nenhum pop-up da batalha, central
  ou do topo, voltou a ter texto explicativo.
- Save compatível com a v0.15.2: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.2 para a v0.15.3

Comparado por hash contra o zip da v0.15.2: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.2 traz — pop-ups da batalha enxutos

- **Pop-up sem parágrafo**: cara ou coroa, escolha de Ativo/Banco,
  promoção, busca/descarte, alvo, sim/não e fim de partida mostram
  só um título curto e o necessário para decidir (contador e cartas
  da escolha). A explicação removida não foi deslocada para o título.
- **Botão no lugar do Encerrar turno**: quando o pop-up tem um botão
  para usar, ele ocupa o lugar do **Encerrar turno** — **Começar
  batalha** na preparação, **Confirmar** na escolha (com **Ver a
  mesa** no lugar do **Desistir**), **Voltar à escolha**, **Cancelar**
  ao escolher alvo e Sim/Não (e equivalentes). Encerrar/Desistir
  voltam quando o pop-up sai.
- **Encerrar/Desistir menores**: botões menores no computador e no
  celular, sem ficar em cima do seu deck e da sua pilha de descarte.
  No celular o registro fica ao lado dos botões e eles ficam no meio
  do vão entre as pilhas dos dois lados, com alvo de dedo de 44px.
- **Carta de leitura inteira**: no pop-up de informações a carta
  ficou menor e aparece 100%, sem cortar em nenhuma altura de tela
  (computador e celular deitado); a coluna de informações ganhou o
  espaço e rola por dentro se precisar. Vale também na prévia do
  construtor.
- **Carta segurada sem crescer**: arrastar mantém o tamanho da carta
  na mão (e do Banco, na promoção), sem ampliar nem girar.
- **Fim de partida limpo**: o pop-up mostra só **Você venceu** ou
  **Você perdeu**. O botão de Encerrar vira **Voltar** (para
  Batalhar, para as listas ou para o construtor, conforme a origem)
  e o de Desistir vira **Revanche**; onde não há revanche (teste,
  Modo Livre, IA vs IA), fica só o Voltar, sem botão morto. Moedas,
  pacotes, promo/carta do oponente, bônus de primeira vitória e o
  motivo do fim vão para o **Registro** da partida. Os valores e o
  histórico não mudam.
- Save compatível com a v0.15.1: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.1 para a v0.15.2

Comparado por hash contra o zip da v0.15.1: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.15.1 traz — correções dos prints

- **Fundo parado**: o fundo zebrado não se mexe mais e a falha
  de emenda no meio da tela sumiu (o zebrado agora fecha sozinho
  em qualquer largura).
- **Barra do topo sem rolagem**: passar a rodinha do mouse sobre
  a barra não rola mais o menu de lado, e nenhum item fica
  cortado — "Coleção e venda" aparece inteiro. Se a janela for
  estreita, o menu encolhe um pouco e quebra em duas linhas, sem
  esconder nada. Loja e abertura também sem corte no celular.
- **Decks competitivos sem repetir**: ao resetar o jogo e
  atualizar as listas, os 16 decks repetidos não voltam mais. A
  mesma lista agora é reconhecida mesmo se o nome do torneio
  mudar na fonte, e um arquivo de listas já duplicado se limpa
  sozinho ao abrir o jogo.
- **Batalha no celular jogável**: saiu a faixa branca de baixo
  que não tinha sido aprovada. A batalha volta ao layout
  aprovado ocupando a tela inteira deitada — lados vermelho e
  azul, arena no meio, bancos em faixa, Prêmios à esquerda,
  deck/descarte à direita (sem duplicar) e sua mão embaixo. O
  registro abre pelo botão redondo discreto à direita e
  **Encerrar turno**/**Desistir** ficam flutuando à direita, no
  lugar da coluna do registro do computador. Em pé, continua a
  tela **Vire seu celular** com tela cheia girando.
- **Pacote em janela própria**: abrir (ou comprar) um pacote
  mostra as cartas numa janela por cima da loja, com botão
  **Fechar** — nova/repetida, foil/reverse e coração/cadeado
  como já eram. Fechar volta para a loja exatamente onde você
  estava, na mesma posição.
- **Sombra das cartas da abertura**: a sombra das cartas
  flutuantes não aparece mais cortada nas bordas.
- Save compatível com a v0.15.0: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.
  No aplicativo instalado, feche e abra de novo para ele pegar
  a versão nova.

### Arquivos alterados da v0.15.0 para a v0.15.1

Comparado por hash contra o zip da v0.15.0: **7 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/sw.js`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/competitivos.js`,
  `jogo/js/core/strings.js`

## O que a v0.15.0 traz — PokéTCGuin, visual novo e aplicativo

O jogo ganhou nome e cara nova, do jeito aprovado nos mockups:
**PokéTCGuin**, branco, azul e vermelho, tela cheia sem rolagem
de página (só as grades internas rolam) e fundo zebrado bem
lento. Nada do que já funcionava saiu: Rival com os três decks,
Decks Competitivos, Histórico com revanche, Coleção e venda,
Catálogo, troca com o Rival, coração de desejada e cadeado de
protegida, Auto das Energias Básicas, testar baralho, registro
da batalha, desistir e loja de avulsas continuam lá.

- **Barra do jogo**: logo novo, abas com ícone, moedas na pílula
  dourada e a engrenagem de Configurações.
- **Abertura**: seu nome, quantas cartas tem na
  coleção, botão **Batalhar** e atalhos para os menus, com cartas
  da sua coleção flutuando ao lado (mudam a cada abertura).
- **Batalhar**: sem recompensa detalhada na tela; deck de
  Expandido marcado só com um **E** branco em círculo azul.
- **Loja**: cartas avulsas no topo, **Pacotes** logo acima dos
  pacotes inteiros e mais altos, e **um botão por pacote** —
  guardado só **Abrir**, sem guardado só **Comprar**.
- **Construtor**: divisa Pokémon/Treinador/Energia, dois scrolls,
  chave **Auto** embaixo da quantidade de cada Energia Básica
  (com Auto ligado, o +/− daquela Energia some), lápis antes de
  **Editar deck** abrindo o pop-up do nome do baralho e da
  **carta de capa** (escolhida entre as cartas da lista; se ela
  sair da lista, troca sozinha) e botão **Testar baralho**. A capa
  aparece na seleção de decks e em Batalhar.
- **Batalha**: mesmo layout aprovado com as cores novas, sem
  "Prêmios restantes" embaixo dos nomes e mão do oponente sem
  contador. No celular deitado, o registro abre por botão como
  coluna retrátil, do mesmo tamanho e fonte, com cores por
  jogador; no computador fica como sempre.
- **Celular**: deitado e tela cheia. Em pé, aparece **Vire seu
  celular** com o botão que entra em tela cheia girando.
- **Jogar como aplicativo**: em Configurações, título e botão
  **Instalar** — instala no celular/computador como aplicativo,
  abre sem barra do navegador, deitado, e funciona offline. O
  save fica no aparelho, com exportar/importar nas Configurações
  para levar entre celular e computador. No Windows, continua o
  executável portátil com a pasta `save/` ao lado, igual a antes.
- Só informação importante para o jogador nas telas: nada de
  chance de promo, cálculo de recompensa ou regra interna escrita.
- Save compatível com a v0.14.5: copie a pasta `save/` por cima
  (schema v5; a capa do deck é um campo novo que save antigo
  simplesmente não tem). O `Jogo.exe` não muda nesta versão.


### Arquivos alterados da v0.14.5 para a v0.15.0

Comparado por hash contra o zip da v0.14.5: **7 alterados,
7 adicionados, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados/adicionados,
mesma estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`, `jogo/manifest.webmanifest` (novo),
  `jogo/sw.js` (novo)
- `jogo/css/` `jogo/css/app.css`
- `jogo/fonts/` `jogo/fonts/fa-solid-900-subset.woff2`
- `jogo/img/` `jogo/img/logo-poketcguin.svg` (novo),
  `jogo/img/icon-192.png` (novo), `jogo/img/icon-512.png` (novo),
  `jogo/img/icon-maskable-512.png` (novo),
  `jogo/img/apple-touch-icon.png` (novo)
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/deckbuilder.js`,
  `jogo/js/core/strings.js`

## O que a v0.14.5 traz — Busca do Brock e Doce Raro corrigidos

- **Busca do Brock (sv09-146)**: antes ela só embaralhava o
  baralho, sem dar escolha nenhuma — você perdia o Apoiador.
  Causa: o gerador de efeitos gravou a busca como procurar um
  Pokémon com "Basic Pokémon or 1 Evolution" no nome, que não
  existe. Agora abre a escolha no padrão de sempre (contador,
  leitura sobre o pop-up, Ver a mesa sem perder a seleção):
  **até 2 Pokémon Básicos ou 1 Pokémon de Evolução**, sem
  misturar — selecionar uma Evolução bloqueia o resto, e vice-
  versa. A IA usa direito: pega a Evolução se tem o Básico dela
  em campo, senão pega 2 Básicos.
- **Auditoria da mesma família**: foram conferidos todos os
  filtros de busca do catálogo; 40 casavam com zero cartas (a
  busca só embaralhava). Corrigidas, entre outras: Canari,
  Hyper Aroma, Techno Radar, Tera Orb, Aventura do Ethan,
  Celebi, Heatmor, Silcoon/Cascoon, Maushold, Charjabug,
  Genesect ex, Proton da Equipe Rocket, buscas de Item/Estádio/
  Energia/Ferramenta e Ho-Oh/Salamence ex recuperando do
  descarte. No total, 49 cartas tiveram o efeito corrigido.
  Fighting Gong agora só busca Básico (antes Evolução do tipo
  também entrava).
- **Doce Raro (me01-175 e me01-125)**: só pode ser jogado se
  der para evoluir na hora — Básico em campo há tempo
  suficiente (não entrou neste turno, não é seu primeiro turno)
  e Estágio 2 dele na mão. Sem alvo válido, a carta fica
  **apagada na mão** e não é jogável (antes era descartada sem
  fazer nada); a IA também não desperdiça. Com alvo, você
  escolhe o Básico e o Estágio 2 e evolui pulando o Estágio 1,
  com dano mantido e condições especiais removidas, como na
  evolução normal. Salvatore e Strange Timepiece ganharam a
  mesma trava sem alvo.
- Save compatível com a v0.14.4: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.14.4 para a v0.14.5

Comparado por hash contra o zip da v0.14.4: **7 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/data/` `jogo/data/efeitos.json`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/ai.js`,
  `jogo/js/core/battle.js`, `jogo/js/core/strings.js`

## O que a v0.14.4 traz — IA não monta mais atacante sem Energia p/ atacar

## O que a v0.14.4 traz — IA não monta mais atacante sem Energia p/ atacar

- **O caso do print**: um deck Água Médio tinha a linha
  Cosmog/Cosmoem/**Solgaleo** (Metal) sem nenhuma Energia Metal.
  O Solgaleo entrava "pela habilidade", mas a habilidade dele
  busca Energia Metal Básica — que o deck não tinha — e o ataque
  de 220 também pedia Metal. Era peso morto.
- **Regra corrigida na causa** (a aprovada): Pokémon de outro tipo
  — e qualquer topo de linha — só entra com **ataque pagável pelas
  Energias do deck** ou como **apoio de habilidade útil sem
  atacar**, funcionando com os recursos do deck. Habilidade que
  cita Energia de tipo fora do deck, depende de outro Pokémon
  nomeado ou só melhora o próprio ataque não conta como apoio.
  Atacante de verdade (ex/Mega ou dano 100+) nunca entra só pela
  habilidade. A linha evolutiva inteira segue a regra: evolução
  impagável não entra nem arrasta os ancestrais.
- **Vale em todo gerador**: especialista em todas as dificuldades
  e tipos (Dragão: o par de Energias nasce do ataque principal do
  arquétipo), Nivelado e os três decks do rival
  (Favorito/Modular/Competitivo — no Competitivo nem o molde nem o
  substituto escapam; artes do mesmo nome com ataques diferentes
  só entram na arte que funciona).
- **Auditoria**: 1.620 decks gerados (9 tipos × 6 dificuldades ×
  30 sementes) — antes 203 tinham topo de linha sem ataque
  pagável; agora nenhum atacante fica sem bater, e quem entra sem
  ataque pagável é só apoio de habilidade de dano baixo
  (Drakloak, Tatsugiri, Dragonair...).
- Save compatível com a v0.14.3: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.14.3 para a v0.14.4

Comparado por hash contra o zip da v0.14.3: **4 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/core/` `jogo/js/core/especialista.js`,
  `jogo/js/core/rival.js`

## O que a v0.14.3 traz — moeda do Adormecido e auditoria dos status

- **Adormecido joga a moeda no checkup, visível**: entre turnos,
  o Pokémon Adormecido agora joga a moeda **na tela e no
  registro** — cara acorda (a rotação da carta some), coroa
  continua dormindo e o registro diz que ele continua adormecido.
  Antes a moeda até era jogada por dentro, mas sem entrar no
  registro, então nunca girava na tela e na coroa nada aparecia.
  A passiva do Snorlax (se continuar dormindo no checkup, cura
  todo o dano) usa essa mesma moeda; antes ela jogava uma segunda
  moeda escondida.
- **Auditoria de todos os status** (aplicar, bloquear, sair,
  imunidade, visual e registro), conferido em teste:
  Envenenado (dano no checkup, marcador, continua), Queimado
  (2 contadores, moeda visível, cara recupera), Adormecido
  (moeda visível, cara acorda), Paralisado (sai no fim do turno
  do dono), Confuso (moeda ao atacar, coroa = 30 em si e o
  ataque falha). Dormindo/Paralisado não atacam nem recuam;
  Dormindo/Paralisado/Confuso se substituem e Envenenado/Queimado
  coexistem; evoluir e recuar limpam tudo; imunidade não deixa
  entrar e o registro explica; ordem oficial do checkup e
  nocaute por condição com Prêmio e promoção conferidos.
- **Arrastar Apoiador/Item/Estádio precisa subir mais**: a zona
  de validação cobria a metade inteira do jogador, incluindo a
  área da mão — segurar, desistir e soltar perto da mão ativava
  a carta mesmo assim. Agora só valida soltando **acima da mão**;
  abaixo disso cancela sem custo. Vale para Apoiador, Item e
  Estádio (mesma zona); soltar na própria zona do Estádio
  continua como antes.
- Save compatível com a v0.14.2: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.14.2 para a v0.14.3

Comparado por hash contra o zip da v0.14.2: **5 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/battle.js`,
  `jogo/js/core/strings.js`

## O que a v0.14.2 traz — ícones à direita da carta e filtro de tipo

- **Coração e cadeado no lado direito da carta**: os botões de
  desejada (coração) e protegida (cadeado) sobre a carta saíram
  do canto esquerdo e foram para o **lado direito**, em coluna
  vertical com o **cadeado abaixo do coração** — assim não cobrem
  mais a miniatura "evolui de" do canto superior esquerdo. Vale em
  todas as telas onde os ícones aparecem sobre a carta:
  construtor, catálogo, coleção e venda, loja de avulsas,
  competitivas, cartas do rival, troca, pacote aberto e
  histórico. Nas grades com selo de quantidade (ex.: `0/1` no
  canto superior direito), a coluna começa **logo abaixo do
  selo**, sem sobrepor e com o selo legível; nas telas sem selo,
  começa no topo da carta. As regras de sempre continuam: o
  coração some quando você já tem a quantidade máxima da carta e,
  no lado do rival, só aparece o coração.
- **Filtro de tipo força a categoria Pokémon**: no construtor de
  decks e nas páginas do mesmo layout (catálogo, coleção e venda
  e coleção do rival), ao mudar o filtro de tipo de Pokémon para
  qualquer tipo diferente de "Todos", a categoria muda
  automaticamente para **Pokémon**. É o espelho da regra que já
  existia (categoria Treinador/Energia volta o tipo para
  "Todos"). Voltar o tipo para "Todos" não força categoria
  nenhuma.
- Save compatível com a v0.14.1: copie a pasta `save/` por cima
  (schema v5, sem mudança). O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.14.1 para a v0.14.2

Comparado por hash contra o zip da v0.14.1: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/deckbuilder.js`,
  `jogo/js/core/strings.js`

## O que a v0.14.1 traz — loja organizada e rival sem travar

- **Loja sem título geral**: a página abre com o título **Cartas
  avulsas** e as 6 cartas avulsas; depois o título **Pacotes**
  logo acima da lista de pacotes. A linha "Moedas: x" saiu da
  página — as moedas já ficam na barra do topo. Nas 6 línguas.
- **Performance do rival, no desenho aprovado**: comprar/abrir
  pacote, comprar carta avulsa, trocar de deck ativo, editar o
  deck ativo, trocar carta com o rival e baixar listas novas
  **não reavaliam mais os três decks na hora** — a ação só marca
  a reavaliação como pendente no save e responde imediatamente.
  A reavaliação (e a eventual troca Favorito/Modular/Competitivo,
  sem nenhum aviso) só acontece em dois momentos:
  1. ao entrar na **aba do Rival**, com indicador de carregamento
     na parte do deck atual dele enquanto reavalia, mostrando
     depois o deck em uso já atualizado;
  2. ao apertar **Começar batalha** contra o rival, antes de
     montar a partida, para a batalha usar o deck atualizado.
  Se já reavaliou e nada mudou, entrar na aba ou batalhar não
  recalcula à toa.
- **Otimizações internas** da reavaliação, sem mudar a escolha de
  deck: cache de pontuação e das características de cada carta,
  índice de substitutos por categoria/estágio/tipo de Treinador,
  semelhança de substituto reaproveitada entre as listas da
  biblioteca, força avaliada cacheada e os três decks reaproveitados
  quando inventário/deck ativo/biblioteca não mudaram.
  Medição com inventário grande (726 cartas distintas) e a
  biblioteca competitiva completa: a reavaliação levava ~3,0 s
  com 50 listas (~6,0 s com 100 listas) e travava cada ação;
  agora a ação leva menos de 1 ms, a reavaliação quando acontece
  leva ~0,11 s e, sem mudança, ~2 ms.
- Save compatível com a v0.14.0: copie a pasta `save/` por cima
  (schema v5; campos novos aditivos da pendência — save antigo
  sem eles nasce pendente e reavalia na aba do Rival ou na
  primeira batalha contra ele). O `Jogo.exe` não muda nesta
  versão.

### Arquivos alterados da v0.14.0 para a v0.14.1

Comparado por hash contra o zip da v0.14.0: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura — extraível por cima mantendo a pasta `save/`.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/rival.js`,
  `jogo/js/core/strings.js`

## O que a v0.14.0 trouxe — rival com três decks

- O rival agora mantém **três decks**, todos montados só com as
  cartas do inventário dele (+ Energias Básicas grátis), sempre 60
  e válidos, e usa o melhor contra o seu deck ativo:
  - **Favorito**: o de sempre — tipo inicial dele evoluindo com o
    inventário, sem mudar o comportamento.
  - **Modular**: montado do inventário dele para bater nas
    Fraquezas das cartas principais do seu deck ativo (ex/Mega e
    atacantes pesam mais que Básico de apoio), com linhas
    evolutivas completas, Energia coerente (1–2 tipos) e a
    Resistência/Fraqueza das cartas dele contra o seu tipo na
    conta.
  - **Competitivo**: molde das listas da biblioteca competitiva,
    incluindo as baixadas depois (entram na próxima reavaliação).
    Ele mede quanto de cada lista já tem, segue a lista onde tem as
    cartas e completa com parecido em função onde falta. Lista que
    ele mal tem vira molde fraco e perde na avaliação sozinha.
- A escolha compara os três **no confronto** com o seu deck ativo
  (força avaliada + vantagem de Fraqueza/Resistência − desvantagem),
  não só força solta. Empate ou diferença colada mantém o deck
  atual, sem alternar à toa.
- Ele reavalia a cada ação sua com decks/pacotes/compras: comprar
  ou abrir pacote, comprar carta avulsa, trocar o deck ativo,
  editar o deck ativo, trocar carta com ele e baixar listas novas.
  **Nenhum aviso de troca**: só na aba do Rival dá para ver qual
  deck ele está usando (Favorito/Modular/Competitivo + arquétipo).
- Batalha contra o rival usa o deck escolhido, recompensa pela
  faixa avaliada dele como hoje (+25% de moedas, promo +10 p.p.),
  copiar o deck dele copia o atual e as mudanças recentes no deck
  continuam registradas na aba do Rival.
- Simulação de progressão: rival de Fogo contra deck de Grama
  mantém o Favorito (confronto 935 contra 938,6 do Modular —
  colado, histerese segura); quando o deck ativo vira Água forte,
  o Modular assume (1.162,4 contra 791 do Favorito).
- Save compatível com a v0.13.3: copie a pasta `save/` por cima
  (schema v5, campo novo aditivo). O `Jogo.exe` não muda nesta
  versão.

### Arquivos alterados da v0.13.3 para a v0.14.0

Comparado por hash contra o zip da v0.13.3: **5 alterados, nenhum
adicionado, nenhum removido** (o `Jogo.exe` é o mesmo). Junto do
zip completo vai um zip só com os alterados, mesma estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/rival.js`,
  `jogo/js/core/strings.js`

## O que a v0.13.3 trouxe — IA que recua p/ atacar, Estádio e Loja

- Pilotagem da IA corrigida (print do IA vs IA Hydrapple x
  Hydrapple, bancos cheios e Ativos sem atacar): se o Ativo não
  ataca bem e há substituto pronto no banco, a IA recua/troca e
  ataca; Energia do turno paga/progride o recuo em vez de
  preparar mais banco; habilidade não consome a Energia que
  destrava o Ativo ou paga o recuo; Switch só p/ quem entra
  atacando melhor. Fácil recua/usa Switch, mas erra essa decisão
  às vezes, como aprovado. Simulação IA vs IA (62 jogos,
  Hydrapple x Hydrapple + 26 arquétipos): ataques 404 → 480,
  turnos sem ataque tendo opção 154 → 90, duração média
  18,97 → 16,84 turnos, sem travamento.
- Estádio de mesmo nome do que já está em campo não pode ser
  jogado (regra oficial), nem pelo jogador nem pela IA; a carta
  fica apagada na mão.
- Menu do topo: "Abrir Pacotes (x)" virou "Loja (x)" nas 6
  línguas, e as cartas avulsas ficam no topo da página da loja,
  antes dos pacotes.
- Voltar do fim da batalha vai para a tela Batalhar com a
  seleção preservada (dificuldade/modo/tipo/deck), incluindo
  revanche/histórico; competitivo volta para a biblioteca
  competitiva e IA vs IA continua voltando para Batalhar.
- Save compatível com a v0.13.2: copie a pasta `save/` por cima.
  O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.13.2 para a v0.13.3

Comparado por hash contra o zip da v0.13.2: **6 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/ai.js`, `jogo/js/core/battle.js`,
  `jogo/js/core/strings.js`

## O que a v0.13.2 traz — coração/cadeado, ícones e excedente certo

- Coração de desejada também nas cartas novas recentes do rival
  e no deck atual do rival (e no histórico e no pacote aberto).
  Carta já no máximo utilizável (4 cópias, ACE SPEC 1) não mostra
  coração em nenhum lugar.
- "Exibir apenas excedentes" na troca agora é sobra real: carta
  com 1 cópia fora de deck não é excedente; só sobra acima de
  max(máximo utilizável, maior uso num deck).
- Nada de emoji do Windows na interface: ícones Font Awesome
  Free em subset offline (licença em `jogo/fonts/`), sem internet.
  Cadeado de protegida logo abaixo do coração sobre a carta.
- Clicar para ver a carta tem botões de vender, desejar e
  proteger (com a confirmação de venda e as proteções de sempre).
- Em Coleção e venda, botão para proteger de uma vez todas as
  cartas não-excedentes; as excedentes continuam vendáveis e
  trocáveis.
- Save compatível com a v0.13.1: copie a pasta `save/` por cima.
  O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.13.1 para a v0.13.2

Comparado por hash contra o zip da v0.13.1: **8 alterados,
3 adicionados, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/fonts/` `jogo/fonts/fa-solid-900-subset.woff2` (novo),
  `jogo/fonts/fa-regular-400-subset.woff2` (novo),
  `jogo/fonts/LICENSE-fontawesome.txt` (novo)
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/loja.js`, `jogo/js/core/rival.js`,
  `jogo/js/core/save.js`, `jogo/js/core/strings.js`

## O que a v0.13.1 traz — checkbox de excedentes no lugar certo

- Na troca com o rival, o checkbox **Exibir apenas excedentes**
  saiu da parte das cartas do rival (que já só mostra excedentes)
  e foi para a parte das **suas cartas da mesma raridade**,
  filtrando as suas cartas para só as excedentes acima do máximo
  usado nos seus decks.
- Save compatível com a v0.13: copie a pasta `save/` por cima.
  O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.13 para a v0.13.1

Comparado por hash contra o zip da v0.13: **4 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados, mesma
estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/strings.js`

## O que a v0.13 trouxe — principais do arquétipo, avulsas, desejadas ♥ e coleção nova

- **Competitivos com barra de progresso**: a % de posse de cada
  lista e do arquétipo ganhou barra visual que muda de cor
  conforme enche (vermelho → verde). Cada arquétipo tem **Cartas
  principais**: as cartas das listas separadas em **Núcleo** (nas
  listas da maioria) e **Ajuste** (minoria), com frequência nas
  listas, cópias recomendadas, quantas você já tem e quantas
  faltam, a **% só do núcleo** separada da % da lista, e o botão
  **Montar deck-base com o que já tenho** — cria um deck salvo e
  editável só com as principais do núcleo que você já possui
  (incompleto fica marcado como os outros decks incompletos).
- **Loja de cartas avulsas** na tela de pacotes: 6 cartas para
  comprar uma a uma, com o preço na carta. O rival ganha a mesma
  carta que você comprar, sem pagar.
- **Desejadas com coração ♥**: marque/desmarque em catálogo,
  construtor, lista competitiva, coleção, loja e troca com o
  rival. Carta que falta num deck incompleto seu entra como
  desejada automática (coração amarelo; o seu manual é rosa) sem
  apagar a sua marca. Desejada aparece destacada na loja e nos
  excedentes do rival.
- **Protegida com cadeado 🔒**: o antigo favorito virou cadeado
  (impede vender sem querer), mesma proteção de sempre, sem
  quebrar o save.
- **Coleção e venda no layout do catálogo**: grade sem coluna
  direita, busca, filtros e formato (Padrão/Expandido), com
  quantidades/variantes, valor de venda, coração, cadeado,
  vender individual e **Vender todas as excedentes** com as
  proteções de sempre (deck/protegida, ACE SPEC guarda 1).
- **Onix (Ligação) auditado**: moeda cara paralisa e coroa não,
  testado no Onix e nos 63 ataques de moeda → condição especial
  do catálogo. Quando uma imunidade/prevenção impede a condição
  (ex.: Festival Grounds, Bubbly Water Energy), o registro da
  partida agora diz que a carta não foi afetada — antes era
  silêncio e parecia que o efeito não tinha funcionado.
- Save compatível com a v0.12.4: copie a pasta `save/` por cima.
  O `Jogo.exe` não muda nesta versão.

### Arquivos alterados da v0.12.4 para a v0.13

Comparado por hash contra o zip da v0.12.4: **8 alterados,
1 adicionado, nenhum removido** (o `Jogo.exe` é o mesmo).
Junto do zip completo vai um zip só com os alterados +
adicionado, mesma estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/battle.js`,
  `jogo/js/core/competitivos.js`, `jogo/js/core/save.js`,
  `jogo/js/core/strings.js`
- Adicionado: `jogo/js/core/loja.js`

## O que a v0.12.4 trouxe — atualizar listas, % da biblioteca e carta do oponente

- **Atualizar listas corrigido**: a busca agora vai direto do
  navegador à API pública do Limitless (que libera CORS), sem
  depender do shell local; o proxy do `Jogo.exe` virou reserva, com
  diagnóstico por etapa. O erro não é mais o genérico "sem
  internet": a tela distingue shell antigo, rede que não
  completou, fonte com erro e resposta inesperada, com o detalhe
  no fim. Se o `Jogo.exe` em execução for antigo (sem as rotas
  novas — ex.: zip só-alterados extraído com o jogo aberto, quando
  o Windows não substitui o executável em uso), o jogo avisa no
  topo: feche pelo ícone perto do relógio (Sair) e abra pelo
  `Jogo.exe` novo. **Importante ao atualizar pelo zip
  só-alterados: feche o jogo antes de extrair por cima.**
- **Porcentagem na biblioteca competitiva**: cada lista mostra
  "Você tem {n}% das cartas" (cópias possuídas até o necessário;
  Energia Básica grátis conta como possuída), o arquétipo mostra
  a melhor % entre as listas dele, a lista aberta também, e há
  "Ordenar pelo que já tenho" para ver primeiro o que está perto
  de ficar pronto.
- **Competitivo paga carta do deck do oponente**: ao vencer uma
  lista competitiva, em vez de carta promo você pode ganhar 1
  carta aleatória do deck do oponente (ponderada pelas cópias,
  sem Energia Básica), com a mesma chance por faixa da tabela
  (5/15/30/60/100%). Entra direto na coleção, aparece no banner
  de fim e no histórico. Promo continua nas outras batalhas.
- **Okidogi (Adrena-poder) corrigido**: com Energia Sombria
  ligada, além dos +100 de HP o ataque agora causa os +100 de dano
  (Baita Soco 170, não 70) — no dano real e na prévia. Auditoria
  achou e corrigiu o mesmo tipo de metade em Victini (Victory
  Cheer) e Lilligant (Sunny Day), cujo dano extra nunca entrava.
- Save compatível com a v0.12.3: copie a pasta `save/` por cima.

### Arquivos alterados da v0.12.3 para a v0.12.4

Comparado por hash contra o zip da v0.12.3: **12 alterados,
nenhum adicionado, nenhum removido** (o `Jogo.exe` muda — feche o
jogo antes de extrair o zip só-alterados por cima). Junto do zip
completo vai um zip só com os alterados, mesma estrutura.

- (raiz) `Jogo.exe`, `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`, `jogo/js/platform.js`
- `jogo/js/core/` `jogo/js/core/battle.js`,
  `jogo/js/core/competitivos.js`, `jogo/js/core/especialista.js`,
  `jogo/js/core/save.js`, `jogo/js/core/strings.js`
- `jogo/data/` `jogo/data/efeitos.json`

## O que a v0.12.3 traz — artes oficiais de pacote do press

- **Evoluções Prismáticas (sv08.5) e Celebração de 30 Anos (30th)
  em português**: arte oficial de booster wrap do
  press.pokemon.com — antes a loja usava a foto em inglês nessas
  duas. Agora toda coleção com pacote tem arte localizada nas 6
  línguas.
- **Auditoria das artes no press oficial**: 45 artes trocadas no
  total (2 novas pt-BR + 43 substituídas em pt-BR/de/it/en onde a
  foto estava em baixa resolução ou com defeito — blister/bundle
  recortado, vários pacotes, marca d'água de loja). Arte boa não
  foi trocada só por trocar. Padronizadas como as demais: recorte
  sem fundo branco, altura 805 px, sem esticar, sem arte criada.
  Fontes (matéria/produto e arquivo oficial) em
  `jogo/img/pacotes/FONTES.md`. A auditoria es/fr não foi
  concluída nesta versão; as artes es/fr atuais ficam.
- Sorteio da promo de recompensa **não** mudou (decisão pendente).
- Save compatível com a v0.12.2: copie a pasta `save/` por cima.

### Arquivos alterados da v0.12.2 para a v0.12.3

Comparado por hash contra o zip da v0.12.2: **48 alterados,
2 adicionados, nenhum removido** (o `Jogo.exe` não muda). Junto
do zip completo vai um zip só com os alterados/adicionados,
mesma estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/core/` `jogo/js/core/packs.js`, `strings.js`
- `jogo/img/pacotes/` `FONTES.md` + 43 fotos substituídas e
  2 adicionadas (`30th.pt-BR.jpg`, `sv08.5.pt-BR.jpg`)

## O que a v0.12.2 traz — promo como recompensa de batalha

- **Carta promo de recompensa em qualquer batalha da Carreira**:
  ao vencer, chance de ganhar 1 carta promo aleatória entre as 223
  promos legais do catálogo (SVP/MEP), direto na coleção — Fácil
  5%, Médio 15%, Difícil 30%, Experiente 60%, Lendário 100%
  (valores ajustáveis). Nivelado e decks competitivos pagam pela
  faixa avaliada; Batalha Espelho, pela faixa avaliada do seu deck
  (moedas/pacotes dela continuam 400+1/250); contra o Rival a
  chance é um pouco maior: +10 pontos percentuais sobre a faixa
  (15/25/40/70/100%). Derrota e desistência não dão promo; Modo
  Livre, IA vs IA e teste de deck continuam sem recompensa.
- A chance aparece na linha de recompensa da tela Batalhar e da
  tela do Rival; a promo ganha aparece no fim da partida junto da
  recompensa e fica registrada no histórico. Repetida pode vender
  e trocar pelas regras vigentes. O Rival não ganha promo espelhada
  (só os pacotes espelham, como sempre).
- Save compatível com a v0.12.1: copie a pasta `save/` por cima.

### Arquivos alterados da v0.12.1 para a v0.12.2

Comparado por hash contra o zip da v0.12.1: **6 alterados, nenhum
adicionado/removido** (o `Jogo.exe` não muda). Junto do zip
completo vai um zip só com os alterados, mesma estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/especialista.js`, `save.js`,
  `strings.js`

## O que a v0.12.1 traz — auditoria da v0.12 (só correções)

- **Biblioteca competitiva re-resolvida**: 19 das 50 listas tinham
  uma carta trocada por outra de mesmo nome (resolvida antes de as
  coleções especiais entrarem no catálogo) — ex.: as 3 listas Mega
  Excadrill jogavam com o Genesect EX da Coleção Clássica em vez do
  Genesect ex de Raio Preto, e Genesect/Elgyem/Riolu/Seaking/
  Pecharunt de outras coleções. Agora as 50 listas são exatamente
  as listas reais, 50/50 jogáveis. O resolver não substitui mais
  Pokémon pelo nome quando código+número não casam (a linha é
  relatada como não resolvida), e a ferramenta de atualização
  re-resolve as listas existentes com o catálogo atual.
- **Importar/exportar decklist**: código começando com dígito
  (30C/30TH) agora importa — exportar e reimportar fecha nas 50
  listas. A Coleção Clássica exporta com código interno 30THC p/
  não colidir com a Celebração de 30 Anos.
- **Pacote guardado fora da loja** (ex.: Coleção Clássica guardado
  de antes): ganha tile na tela de pacotes só com Abrir — antes
  contava no "Abrir pacotes (x)" mas não tinha como abrir.
- Save compatível com a v0.12/v0.11.7: copie a pasta `save/` por
  cima. (Na v0.12.2 as promos ganharam canal de obtenção:
  recompensa de vitória em batalha.)

### Arquivos alterados da v0.12 para a v0.12.1

Comparado por hash contra o zip da v0.12: **7 alterados, nenhum
adicionado/removido** (o `Jogo.exe` não muda). Junto do zip
completo vai um zip só com os alterados, mesma estrutura.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/competitivos.js`, `packs.js`,
  `strings.js`
- `jogo/data/` `jogo/data/decks-competitivos.json`

## O que a v0.12 traz — decks competitivos reais

- **Biblioteca competitiva em menu próprio**: novo item
  **Decks Competitivos** no topo, logo depois do Histórico, p/
  estudar a tela antes de qualquer união com a tela Batalhar (lá
  continua sem botão competitivo). Ver a biblioteca não exige
  carreira; Enfrentar, Copiar e Importar exigem carreira (e
  Enfrentar, um deck das batalhas jogável) e ficam desabilitados
  com o motivo escrito na tela.
- **Listas reais agrupadas por arquétipo** (Limitless TCG):
  50 listas de 26 arquétipos, cada grupo com nº de listas e melhor
  colocação (a melhor entre as listas do arquétipo na biblioteca),
  grupos e listas ordenados pela melhor colocação. Cada lista
  mostra jogador, torneio, data e colocação. Lista aguardando
  (carta fora do catálogo ou sem suporte, ex.: baixada online)
  aparece marcada, com o motivo e as linhas não resolvidas, e sem
  Enfrentar — nunca some em silêncio.
- **Abrir a lista mostra o deck inteiro** em grade estilo catálogo
  (clicar lê a carta), com as cartas que faltam na sua coleção
  marcadas na própria carta (cópias que faltam e possuídas/no
  deck; Energia Básica nunca falta) — sem botão separado de
  faltantes. **Enfrentar** põe a IA pilotando aquela lista contra
  o seu deck das batalhas, com recompensa pela faixa avaliada do
  deck competitivo (sem os 25% do Rival) e histórico/revanche/
  copiar pelo caminho comum. **Copiar p/ meus decks** cria o deck
  com nome do arquétipo/jogador, sempre ativo mesmo incompleto de
  posse (faltantes viram desejadas, como copiar do histórico).
- **Atualizar listas**: busca listas recentes no Limitless, mescla
  sem duplicar e guarda as baixadas em `save/`; o botão mostra o
  carregamento e o resultado (listas novas, torneios consultados e
  arquétipos que entraram — 0 novas também é resultado). Sem
  internet, mensagem clara e a biblioteca atual continua.
- **Importar/exportar decklist em texto** (formato Pokémon TCG
  Live / Limitless): importar pela biblioteca, em modal próprio,
  relata linhas não resolvidas sem descartar nada em silêncio —
  com linha não resolvida ou sem formar deck válido de 60, nada é
  salvo; válido de regra salva mesmo faltando cartas na coleção.
  Exportar copia o texto da lista aberta (o exportar JSON do
  editor de decks continua como estava).
- **Modo Livre e IA vs IA** também aceitam as listas competitivas
  jogáveis como deck de qualquer lado, pela mesma escolha de
  decks da tela Batalhar.
- **Todas as coleções do Padrão no catálogo**: importadas as
  especiais que faltavam — Fábulas Nebulosas (sv06.5, 99),
  Evoluções Prismáticas (sv08.5, 180), Raio Preto (sv10.5b, 172)
  e Fogo Branco (sv10.5w, 173) — mais as promos legais no Padrão
  de SVP (105, marcas H/I) e MEP (118, marcas I/J), sem as de
  marca G. Catálogo de 2.624 p/ **3.471 cartas/língua**, nas 6
  línguas, suporte de efeitos total (0 cartas sem suporte) e
  marcadores Tera/Ancient/Future das cartas novas. As 4 coleções
  especiais têm pacote na loja a 2.000 moedas, com foto real
  localizada (exceção: Evoluções Prismáticas em pt-BR usa a foto
  em inglês, só existe blister); promos não têm pacote. Com o
  catálogo completo, as **50 listas competitivas estão jogáveis**
  (antes 21, com 29 aguardando). Simulação IA vs IA das 50
  listas sem travamento (o loop do Academy at Night nas listas
  Slowking foi corrigido na pilotagem).
- Save compatível com a v0.11.7: copie a pasta `save/` por cima.

### Arquivos alterados da v0.11.7 para a v0.12

Regra permanente (pedido dele): toda versão informa quais arquivos
mudaram em relação à anterior, para não precisar substituir 500+
arquivos. Junto do zip completo vai um zip só com os arquivos
alterados, mantendo a estrutura de pastas.

Comparado por hash contra o zip da v0.11.7: **22 alterados, 25
adicionados, nenhum removido**.

Alterados:
- (raiz) `Jogo.exe`, `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`, `jogo/js/platform.js`
- `jogo/js/core/` `jogo/js/core/ai.js`, `battle.js`, `effects.js`,
  `packs.js`, `strings.js`, `text.js`
- `jogo/data/` `jogo/data/cartas.pt-BR.json`, `cartas.en.json`,
  `cartas.es.json`, `cartas.fr.json`, `cartas.de.json`,
  `cartas.it.json`, `colecoes.json`, `efeitos.json`,
  `marcadores.json`
- `jogo/img/pacotes/` `jogo/img/pacotes/FONTES.md`

Adicionados:
- `jogo/js/core/` `jogo/js/core/competitivos.js`
- `jogo/data/` `jogo/data/decks-competitivos.json`
- `jogo/img/pacotes/` 23 fotos reais dos pacotes novos:
  `sv06.5.jpg` + `.pt-BR/.es/.fr/.de/.it` (6), `sv08.5.jpg` +
  `.es/.fr/.de/.it` (5, sem pt-BR), `sv10.5b.jpg` +
  `.pt-BR/.es/.fr/.de/.it` (6), `sv10.5w.jpg` +
  `.pt-BR/.es/.fr/.de/.it` (6)

## O que a v0.11.7 traz — textos, Rival +25%, select de deck e filtro

- **Modo Livre**: saiu o parágrafo descritivo; a linha do modo agora
  é "Modo de treino. Sem recompensas no final da partida e permitido
  usar decks com cartas que você ainda não tem." (traduzido nas 6
  línguas).
- **IA vs IA**: saiu o parágrafo descritivo; a linha do modo agora é
  "Partida de exibição com bots nos dois lados do jogo, sem
  recompensa ao final da partida." (idem).
- **Outras Batalhas**: removida a borda que sobrou acima da seção na
  tela Batalhar.
- **Recompensa do Rival +25% nas moedas**: vitória e derrota são
  25% maiores que numa batalha normal contra IA na faixa avaliada do
  deck do rival (derrota continua 50% da vitória já com os 25%;
  desistência 0; pacotes e chance de especial seguem a faixa).
  Valores finais vitória/derrota por faixa: Fácil 375/187, Médio
  500/250, Difícil 625/312, Experiente 813/406 (650 × 1,25 = 812,5,
  arredondado p/ cima) e Lendário 1125/562. O valor exibido na tela
  Batalhar já vem com os 25% e é o mesmo creditado ao fim da
  partida, no histórico e na revanche.
- **Deck das batalhas como select**: logo abaixo do título da tela
  Batalhar, dá para trocar o deck selecionado ali também, sem
  mostrar a quantidade de cartas. Na lista só entram decks válidos
  de regra e jogáveis na Carreira (incompleto de posse fica fora).
  Trocar ali atualiza o deck das batalhas de verdade: persiste como
  deck atual, a dificuldade recomendada e as recompensas recalculam
  e vale para todos os modos da tela.
- **Filtro de formato só Padrão/Expandido**: nas telas estilo
  catálogo (catálogo, construtor de decks e coleção do rival) saiu a
  opção "Todas", porque o Expandido já mostra tudo. No Catálogo, o
  padrão selecionado ao abrir é "Padrão". Estado antigo "Todas" (se
  algum filtro em memória vier de versão anterior) é convertido
  para Expandido, que era o que ele mostrava; os filtros não são
  salvos no save, então ao abrir a v0.11.7 o catálogo nasce em
  Padrão e o construtor continua nascendo em Padrão.
- **Pacote de Celebração sem carta da Clássica**: o pacote 30th
  estava sorteando cartas da Coleção Clássica (30th-c), sem foto e
  com raridade "None". Causa: o pool do pacote era montado por
  prefixo do id e o prefixo `30th-` casava também `30th-c-*`.
  Agora a coleção é conferida pelo `setId` exato da carta, e a
  auditoria de todos os pacotes (simulação de abertura de todas as
  coleções) confirmou que nenhuma outra coleção vazava — inclusive
  as especiais me02.5/30th (me02 e me02.5 não se misturam). As
  cartas clássicas já ganhas continuam na coleção e em decks,
  agora com foto (fallback de imagem, em inglês nas 6 línguas,
  porque a TCGdex não tem imagem delas) e raridade exibida como
  "Clássica" em vez de "None", vendendo como rara (80 moedas;
  reverse/foil 120).
- **Troca com o Rival — "Exibir apenas excedentes"**: checkbox na
  seção de troca; marcado, o seu lado mostra só as cartas com
  cópias além da maior quantidade usada num único deck seu (tem 6
  e o deck que mais usa tem 4: excedente 2, aparece; tem 4 e usa 4:
  não aparece; carta fora de qualquer deck: todas as cópias são
  excedente). Desmarcado, a tela fica como era. Proteção de cartas
  em decks e favoritos não muda, e o estado do checkbox é só da
  tela (não vai para o save).
- **Coleção e venda — "Vender todas as excedentes"**: o botão não é
  mais "acima de 4"; excedente é o que passa do máximo utilizável da
  carta num deck — ACE SPEC guarda só 1 (máx. 1 por deck), carta
  normal guarda 4. Auditoria do catálogo: não há Pokémon Radiante,
  Prism Star nem outra regra de cópias especiais — ACE SPEC é o
  único limite próprio. Energia Básica continua fora da venda, e a
  proteção de cartas em decks/favoritos vale por cima (não vende
  cópia protegida mesmo se excedente). O modal de confirmação mostra
  quantidade e valor total já pela nova lógica.
- Save compatível com a v0.11.6: copie a pasta `save/` por cima.

### Arquivos alterados da v0.11.6 para a v0.11.7

Regra permanente (pedido dele): toda versão informa quais arquivos
mudaram em relação à anterior, para não precisar substituir 500+
arquivos. Junto do zip completo vai um zip só com os arquivos
alterados, mantendo a estrutura de pastas.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/deckbuilder.js`,
  `jogo/js/core/decks.js`, `jogo/js/core/especialista.js`,
  `jogo/js/core/format.js`, `jogo/js/core/packs.js`,
  `jogo/js/core/rival.js`, `jogo/js/core/strings.js`

Nenhum arquivo adicionado ou removido dentro do jogo; `Jogo.exe`,
dados, imagens e fontes iguais aos da v0.11.6.

## O que a v0.11.6 traz — habilidade-botão, prévia de dano e Batalhar como seleção

- **Habilidade como botão**: no pop-up da carta em batalha, a
  descrição da habilidade é o botão, igual ao do ataque — clicar
  nela usa a habilidade quando usável, sem botão amarelo separado
  duplicando. Habilidade não usável ou passiva continua legível,
  apagada e sem ação.
- **Prévia de dano nos ataques**: com seu Pokémon Ativo em campo, no
  seu turno e ataque usável, abaixo da descrição aparece quanto de
  dano ele causará se usar — já com Fraqueza, Resistência e efeitos
  de prevenção/redução do motor, inclusive 0. Dano variável (ex.:
  30+ por Energia) é calculado pelo estado atual. Ataque que acerta
  o Banco mostra também quanto cada Pokémon do Banco pode receber.
  Quando depende de moeda ou de escolha futura, mostra a faixa
  (mín–máx) em vez de um número inventado. Dano no Banco não aplica
  Fraqueza/Resistência, como nas regras.
- **Batalhar na ordem pedida**: Dificuldade, Outras Batalhas, Tipo
  do oponente, recompensa, Começar batalha.
- **Outras Batalhas como seleção**: clicar em Batalha Espelho,
  Batalhar contra o Rival, Modo Livre ou IA vs IA só seleciona o
  modo (desativando a dificuldade; clicar numa dificuldade desativa
  o modo) — nada começa até apertar "Começar batalha". Com um modo
  selecionado, o menu "Tipo do oponente" some e a recompensa
  exibida acompanha o modo.
- **Modo Livre e IA vs IA na mesma página**: selecionar mostra na
  própria tela Batalhar a escolha dos decks dos dois lados, sem
  carregar outra página. Espelho/Rival também só começam pelo
  "Começar batalha".
- **Tooltip "Deck salvo"**: ao salvar no editor de decks, aparece
  um aviso acima do botão Salvar confirmando que salvou e some
  sozinho depois de alguns segundos. Salvar continua permanecendo
  no editor, sem voltar para Meus Decks.
- Save compatível com a v0.11.5: copie a pasta `save/` por cima.

### Arquivos alterados da v0.11.5 para a v0.11.6

Regra permanente (pedido dele): toda versão informa quais arquivos
mudaram em relação à anterior, para não precisar substituir 500+
arquivos. Junto do zip completo vai um zip só com os arquivos
alterados, mantendo a estrutura de pastas.

- (raiz) `README.md`
- `jogo/` `jogo/index.html`
- `jogo/css/` `jogo/css/app.css`
- `jogo/js/` `jogo/js/main.js`
- `jogo/js/core/` `jogo/js/core/battle.js`, `jogo/js/core/strings.js`

Nenhum arquivo adicionado ou removido dentro do jogo; `Jogo.exe`,
dados, imagens e fontes iguais aos da v0.11.5.

## O que a v0.11.5 traz — Batalhar, topo e venda com confirmação

- **Nome antigo fora dos dados**: o campo duplicado com o padrão
  "Jogador" (jogador da carreira e nomeJogador do perfil) é
  removido na migração e o save é regravado limpo na abertura. O
  nome do jogador é só o nome da carreira, num campo único.
  Carreira chamada "Jogador" por escolha mantém o nome.
- **Batalhar**: a tela "Batalha contra a IA" virou "Batalhar" e
  ganhou a seção "Outras Batalhas" logo abaixo de
  Dificuldade/tipo/recompensa, com Batalha Espelho, Batalhar
  contra o Rival, Modo Livre e IA vs IA — que saíram do menu de
  topo. Os fluxos são os mesmos de antes.
- **Topo em tempo real**: o item de pacotes virou
  "Abrir pacotes (x)", com x = pacotes não abertos guardados, e
  as moedas aparecem na barra do topo, atualizando ao ganhar
  recompensa, vender e comprar/abrir pacote. Sem carreira
  carregada, o item fica desabilitado sem contador e nenhuma
  moeda é mostrada.
- **Venda com confirmação**: vender carta (individual ou todas
  as repetidas acima de 4) pede confirmação em modal do próprio
  jogo, mostrando quantidade e valor total em moedas. Cancelar,
  Esc ou clicar fora não vende nada.
- **Filtro Categoria/Tipo**: nas telas estilo construtor
  (construtor, catálogo e coleção do rival), mudar a categoria
  para Treinador ou Energia volta o filtro Tipo para "Todos"
  automaticamente.
- **Salvar deck permanece no editor**: salvar não volta mais
  automaticamente para "Meus Decks"; você continua na edição
  daquele deck. Sair pelos caminhos normais continua perguntando
  se houver alteração não salva.
- **Save compatível com a v0.11.4**: copie a pasta `save/` para
  cá (ou comece do zero, ela vem vazia).

## O que a v0.11.4 traz — menus no topo, nome e catálogo

- **Menu de topo completo**: os mesmos menus de dentro da
  Carreira (Batalha contra a IA, Batalha Espelho, Rival,
  Histórico, Pacotes, Decks, Coleção, Modo Livre, IA vs IA e
  Catálogo) mais Carreira e Configurações. A tela da Carreira
  virou só o resumo, sem repetir os cards.
- **Nome do jogador = nome da carreira**: fonte única de
  verdade. Some o "Jogador: Jogador"; nas Configurações, o
  "Nome do jogador" mostra o nome da carreira atual e trocar
  ali renomeia a carreira em tudo (cabeçalho, lista, batalha).
- **Catálogo no layout do construtor de decks**: mesma grade,
  busca, filtros e leitura ao clicar, sem a coluna da direita
  com a lista do deck.
- **Rival**: botão "Visualizar coleção do rival" abaixo de
  "Cartas novas recentes" abre a mesma tela do catálogo só com
  as cartas dele; "Deck atual do Rival" sem o "(60/60)" e com
  botão "Copiar deck" ao lado (cópia sempre ativa, incompleta
  fica não jogável com faltantes/desejadas).
- **Save compatível com a v0.11.3**: copie a pasta `save/` para
  cá (ou comece do zero, ela vem vazia).

## O que a v0.11.3 traz — construtor, teste e correções de cartas

- **Energia Básica "Auto"** no construtor: switch por Energia
  Básica completa o deck até 60 sozinha (adicionar carta remove
  auto, remover carta adiciona); com duas ou mais, divide igual,
  resto para as primeiras colocadas. Desligar mantém as
  quantidades.
- **Deck inválido** (sem Básico, menos ou mais de 60) pode ser
  salvo e fica marcado, mas não pode ser o deck de "Usar nas
  batalhas" nem aparece no IA vs IA/Modo Livre; deck ativo que
  ficar inválido na edição não salva até corrigir ou tirar de uso.
- **Teste contra IA** com deck de menos de 60: Prêmios
  proporcionais ao tamanho (até 19 cartas = 1, 20–29 = 2,
  30–39 = 3, 40–49 = 4, 50–59 = 5) e oponente com o mesmo
  número de cartas (abaixo de 15, oponente mantém 60). Ao
  terminar, volta para a construção daquele deck, e testar nunca
  muda o deck atual.
- **Cartas**: IA com Magneton liga as Energias do descarte de
  verdade e não se nocauteia sem benefício (nem entregando o
  último Prêmio); "não poderá usar X" bloqueia só o ataque X
  (Martelo do Ogro e outros 35). Filtro de tipos dinâmico: Fada
  só aparece onde há carta Fada (Expandido), nunca como tipo de
  oponente por enquanto.
- **Save compatível com a v0.11.2**: copie a pasta `save/` para
  cá (ou comece do zero, ela vem vazia).

Jogo de Pokémon TCG somente contra IA,
executável portátil para Windows com pasta `save/` ao lado, e o mesmo
núcleo web podendo ser hospedado depois (cada pessoa joga sozinha,
com o save dela no navegador). Plano completo em
`~/workspace/your_files/pokemon-tcg-pessoal/PLANO.md`.

## O que a v0.11.2 traz — correções do teste da v0.11.1

- **Sem tela inicial**: o jogo abre direto na Carreira; a barra do
  topo tem Carreira + Configurações, e o Modo Livre virou modo
  extra dentro da Carreira (deck de cada lado, inclusive decks que
  você ainda não consegue usar na Carreira; sem recompensa/save).
- **Batalha**: arrastar Pokémon para o Banco na preparação
  corrigido; Estádio também pode ser solto na área do Estádio;
  resultado da moeda só aparece no fim do giro; Treinador em uso
  fica numa zona fixa ao lado do Estádio até o efeito completar e
  só então vai ao descarte; divisa dos playmats no meio dos dois
  Ativos; queimado agora se recupera no checkup (cara) e o visual
  das condições limpa ao sair do estado.
- **Cartas na ordem do texto**: Ultra Bola (e custos semelhantes)
  exige descartar antes e não pode ser usada sem poder pagar;
  Espírito de Luta da Iris descarta e compra até 6
  obrigatoriamente; Pegador de Pokémon joga a moeda antes da
  escolha. Menções a Energia no texto viram ícone (Talonflame ex).
- Textos: dificuldade recomendada só com "(Recomendado)", tipo
  Aleatório sem "(Surpresa)", nada escrito no canto superior
  direito. **Save compatível com a v0.11.1**: copie a pasta
  `save/` para cá (ou comece do zero, ela vem vazia).

## O que a v0.11.1 traz — glitter foil aleatório

Correção do brilho: cada glitter nasce em ponto aleatório da carta
e, no Foil/Holo arco-íris, com cor sorteada a cada aparição (antes
repetia os mesmos pontos e cores). Reverse segue branco de cor
única; feixes, carta inteira sem máscara e frequência 10% maior no
Foil/Holo mantidos. **Save compatível com a v0.11**: copie a pasta
`save/` da v0.11 para cá (ou comece do zero, ela vem vazia).

## O que a v0.11 traz — batalha contra IA por dificuldade

- **Seleção de dificuldade e tipo**: Fácil, Médio, Difícil,
  Experiente, Lendário e Nivelado; tipo do oponente selecionável,
  com Aleatório como padrão — e aleatório é surpresa até os dois
  revelarem as cartas. A tela mostra a recompensa e recomenda a
  dificuldade pelo nível do seu deck.
- **Gerador especialista**: pelo menos um deck de cada tipo em cada
  dificuldade, com variação a cada partida (não repete o arquétipo
  da anterior), linhas evolutivas completas, Treinadores coerentes
  e Energias certas. Dragão é deck de tipo duplo (principal Dragão
  + tipos das Energias que ela usa); não há deck Incolor — cartas
  Incolores apoiam qualquer deck. Parte dos decks tem tema de
  coleção, e o pacote normal da recompensa é dessa coleção. O
  oponente acompanha o formato do seu deck (Padrão/Expandido).
- **Nivelado**: a IA avalia o seu deck e monta um do mesmo nível
  com qualquer carta do banco de dados; a recompensa é pela faixa
  avaliada, mostrada no fim da partida. A recompensa do Rival
  também passou a ser pela faixa avaliada do deck dele.
- **Recompensas**: vitória Fácil 300 + 1 pacote, Médio 400 + 1,
  Difícil 500 + 2, Experiente 650 + 2, Lendário 900 + 3; derrota
  paga 50% das moedas sem pacote; desistência zero. Chance de um
  pacote ser de coleção especial: Fácil 0%, Médio 5%, Difícil
  10%, Experiente 15%, Lendário 25%. Pacotes ganhos continuam
  espelhando para o Rival. Bônus único de primeira vitória por
  dificuldade+tipo e V/D por dificuldade na tela de seleção.
- **Revanche e histórico**: revanche no fim da partida e pelo
  histórico (últimas 100), mesmo deck do oponente e mesmas
  recompensas, usando o seu deck atual. Pelo histórico dá para
  ver o deck do oponente e copiar — copiar sempre funciona; deck
  sem todas as cartas fica marcado não jogável na Carreira, com a
  lista do que falta, e as cartas que faltam aparecem como
  desejadas (destacadas na troca com o Rival).
- **Construtor com cartas não possuídas**: desmarcando "Só as que
  possuo", dá para adicionar cópias que você ainda não tem. O
  deck fica não utilizável na Carreira até ter as cartas, mas pode
  ser testado (teste sem recompensa) e usado no IA vs IA.
- **Cartas que travavam a IA**: passiva Incarnate
  (Thundurus/Landorus) corrigida no motor; lista oculta de cartas
  proibidas para a IA existe e está vazia (nenhuma precisou ser
  banida); se a IA falhar numa decisão, passa a vez em vez de
  congelar a partida.
- Coroa da moeda intocada; glitter foil aleatório continua na
  fila futura, sem aplicar.
- Calibragem por simulação IA vs IA no motor real (45 partidas por
  grupo, 315 no total, 0 travamentos): Fácil vence 42% contra os
  decks iniciais (perde a maioria, serve para farmar), Médio 51%,
  Difícil 62%, Experiente 73%; Lendário vence 51% contra um deck
  forte de referência; Nivelado 44% contra deck inicial e 47%
  contra o forte — perto de meio a meio. Testes automatizados:
  266/266. Telas novas conferidas por screenshot em 1366×768 e
  1920×1080 (imagens das cartas são por URL e não carregaram no
  ambiente de teste; no Windows elas carregam).

## O que a v0.10 traz — Rival jogável

**Save novo**: Guinsilva recomeçou do zero nesta versão; o formato
do save mudou (schema v5) sem preocupação de compatibilidade com
versões anteriores. Extraia e abra o `Jogo.exe` — a pasta `save/`
vem vazia.

- **Rival jogável completo**: carreira paralela espelhada (tipo
  forte contra o escolhido, sem dinheiro). Todo pacote que você
  ganha ou compra, ele abre um da mesma coleção com cartas
  diferentes; excedentes acima de 4 cópias ficam para troca. O
  deck dele é reconstruído do inventário dele (Energias grátis,
  linhas evolutivas, ACE SPEC máx. 1) e evolui conforme ganha
  cartas. Batalha contra o Rival com o deck atual dele:
  vitória 600 moedas + 2 pacotes, derrota 250, desistência 0.
- **Tela do Rival**: pacotes abertos, vitórias/derrotas contra
  ele, cartas novas recentes, mudanças no deck, deck atual e
  troca — escolha um excedente dele e ofereça uma carta sua da
  mesma raridade (cartas em decks e favoritos protegidas). Nome
  do rival editável nas Configurações.
- **Decks iniciais refeitos**: cartas de todas as coleções, sem
  nenhuma carta de marca H (só I/J, sobrevivem à rotação de
  2027), só Pokémon Básicos do tipo, 18 Pokémon / 26
  Treinadores / 16 Energias, editáveis.
- **Animação deck→mão corrigida**: a viagem começava antes do
  redesenho da tela, quando a carta entrando ainda não existia no
  lugar final — pousava na borda da mão e a carta aparecia
  depois. Agora começa no quadro seguinte, com a carta já no
  lugar final em opacidade 0, e o destino é recalculado a cada
  quadro.
- **Nome do jogador nas Configurações** vale de verdade: propaga
  para todas as carreiras (lista, tela da Carreira e batalha).
- Removidos o texto "Executável • save na pasta save/" de todas
  as páginas e o termo "Jogo pessoal" do título e do jogo.
- Testes: **244/244**. Coroa da moeda intocada. Não testado no
  Windows.

## O que a v0.9.1 traz — suporte total de verdade (marcadores)

Para usar a v0.9.1, copie a pasta `save/` da v0.9 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **0 cartas com selo "⚠ sem suporte"** em todas as coleções do
  catálogo (2.624 cartas/língua, incluindo as Energias Básicas). As 38 que
  restavam na v0.9 dependiam do marcador Tera/Ancient/Future, que os
  dados da TCGdex não trazem.
- **Fonte dos marcadores**: pokemontcg.io API v2 (campo `subtypes`),
  consultada em 2026-12-22 e cruzada carta por carta por
  coleção+número+nome contra o catálogo local (2.586 cartas casaram
  sem divergência; 30th-c por nome, sem marcador; Energias Básicas
  mee sem marcador). Resultado empacotado em
  `jogo/data/marcadores.json` (126 cartas: 62 Tera, 32 Ancient,
  32 Future) — o jogo continua 100% offline. Marcador é da carta
  específica: ex. Terapagos (me02.5-178) NÃO é Tera, Terapagos ex
  (me02.5-179) é; Pikachu ex me02.5-276 não é, o 277 é.
- **Efeitos implementados** (motor + IA usando as cartas): Gemstone
  Mimicry (copia ataque do Ativo Tera), Prism Charge e Peak
  Acceleration (Energia do deck só nos Tera/Future), Glass Trumpet,
  Nighttime Mine (Tera custa {C} a mais), Destructo-Press (70 por
  carta Future no topo), Supportive Singing, Cobalt Command (+20 dos
  Future, exceto Iron Crown ex, empilha), Land Collapse (+3 com
  Ancient Supporter no turno), Ancient/Future Booster Energy Capsule
  e Sparkling Crystal (só equipam no marcador certo), Awakening
  Drum, Reboot Pod, Initialization (Caixa de Regras sem Habilidades,
  exceto Future), Jewel Seeker, Area Zero Underdepths (Banco até 8
  com Tera; ao perder o Tera/Estádio, descarta o excedente com
  escolha), Briar (+1 Prêmio no KO por Tera), Shining Blaze,
  Sparkling Scales (previne dano e efeitos de Tera), Glistening
  Bubbles (Double-Edge por {P} com Tera em jogo), C.O.D.E. Protect
  (previne dano de ex nos Future; acaba se o Miraidon sair do
  Ativo), Unrelenting Onslaught (+150 se outro Ancient atacou no
  turno passado) e TM Fluorite.
- Sem mudança visual: layout, animações e tempos aprovados intactos,
  coroa da moeda intocada. Testes: **226/226** (23 novos da v0.9.1).

## O que a v0.9 traz — suporte total até sv05, botões e mão

Para usar a v0.9, copie a pasta `save/` da v0.8.3 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Botões Abrir/Comprar sem negrito de verdade**: a regra
  `.botao.destaque` (font-weight 600) vencia a `.loja-acao` (400)
  por especificidade; agora `.botao.loja-acao` fixa 400 com
  `white-space:nowrap`, mantendo a fonte original de 15px (sem
  reduzir para 14). "Comprar (1000)" fica numa linha só.
- **Carta entrando na mão já no lugar final**: no início da
  animação a carta já entra na mão com opacidade 0 (igual ao
  arrastar), reservando o lugar exato; a cópia viajante pousa
  nesse retângulo e a opacidade sai no fim. Vale para os dois
  lados e IA vs IA conforme a visibilidade.
- **Suporte total de efeitos até Forças Temporais (sv05)**: todas
  as coleções do catálogo carta por carta, com blocos genéricos
  novos no motor e a IA usando as cartas (inclusive ataques de
  evoluções anteriores/do Banco e segunda Ferramenta do Rotom
  visível). Completas (0 sem suporte): me01, me02, me03, me04,
  me05, me06, 30th, 30th-c e sv09. Restam 38 cartas com selo
  "⚠ sem suporte", todas dependentes de marcador
  Tera/Ancient/Future que os dados da TCGdex não trazem (sem
  inventar efeito): me02.5 6, sv05 12, sv06 2, sv07 8, sv08 9 e
  sv10 1 (Team Rocket's Mimikyu). Cobertura por coleção:
  me01 188/188, me02 130/130, me02.5 289/295, me03 124/124,
  me04 122/122, me05 120/120, me06 141/141, 30th 161/161,
  30th-c 30/30, sv05 206/218, sv06 224/226, sv07 167/175,
  sv08 243/252, sv09 190/190, sv10 243/244 (cartas sem selo /
  total; Energias Básicas mee 8/8).

## O que a v0.8.3 traz — IA vs IA, derrota no lugar certo, mão 1–59

Para usar a v0.8.3, copie a pasta `save/` da v0.8.2 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **IA vs IA sem sobreposição**: a mão visível do oponente de cima
  ganhou faixa própria no topo; o campo desce e encolhe um pouco
  para ela não ficar sobre o Banco (cartas continuam clicáveis).
- **Derrotado sai de onde estava**: o evento de nocaute agora marca
  origem de campo com a uid do Pokémon, então pilha, Energias e
  Ferramenta partem do lugar exato dele — Ativo ou Banco, dos dois
  lados (antes a viagem parecia sair da mão). Idem fóssil descartado,
  efeito atrasado, recuo, Ferramenta/Energia removida e Estádio.
- **Mão de 1 a 59 cartas**: leque calculado (sobreposição aperta e
  a carta encolhe conforme a quantidade; mão grande usa a largura
  toda), sempre dentro da tela e com faixa clicável/arrastável por
  carta. Varredura extrema nos testes: em 1366×768, 20 cartas com
  faixa de 28 px, 40 com 24 px e 59 com 16 px por carta (1920×1080:
  59 com 25 px), mantendo transition suave e hover.
- **Tela de pacotes**: sem efeito hover na div do pacote, botão
  Comprar com as mesmas cores do Abrir e ambos sem negrito (botão
  apagado sem pacote/sem moedas e borda amarela continuam).

## O que a v0.8.2 traz — animações rápidas e juntas, mão suave

Para usar a v0.8.2, copie a pasta `save/` da v0.8.1 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Animações pela metade do tempo**: comprar virando 0,45 s (IA
  oponente 0,40 s sem revelar), embaralhar 0,55 s, ir ao descarte
  0,375 s, voltar ao deck 0,425 s, Prêmio para a mão 0,50 s e
  respiro de 0,125 s entre grupos.
- **Várias cartas ao mesmo tempo**: quando um movimento move várias
  cartas (comprar 2+, mão inteira para o deck), todas viajam juntas
  com só 0,1 s de delay entre o início de cada uma. Se os dois
  jogadores movem ao mesmo tempo (ambos embaralham/compram), as
  animações dos dois acontecem juntas; etapas diferentes continuam
  em fila, sem atropelar a ordem.
- **Bug da carta gigante corrigido**: Apoiador usado e Pokémon
  derrotado agora partem da posição/tamanho reais de onde estavam
  (mão/campo, capturados antes do redesenho), em vez do contêiner
  inteiro da mão/campo.
- **Mão suave**: cartas entrando/saindo e a mudança de tamanho
  conforme a quantidade agora deslizam com `transition` do CSS
  (movimento, tamanho e opacidade), sem quebrar hover/arrastar.
- **Tela de pacotes**: sem a tag "Especial" e com os botões
  Abrir/Comprar alinhados no rodapé de cada card pelo flex
  (`margin-top:auto`), independente da quebra do título.

## O que a v0.8.1 traz — pacotes padronizados

Para usar a v0.8.1, copie a pasta `save/` da v0.8 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Botão "Abrir (x)"** na tela de pacotes (era "Abrir pacote (x)"),
  equivalentes nas outras línguas; "Comprar (x)" continua igual.
- **Fotos dos pacotes padronizadas**: todas as 84 artes (todas as
  línguas/coleções) recortadas no pacote, sem o fundo branco ao
  redor e sem esticar, exibidas do mesmo tamanho na grade. A foto
  do Caos Ascendente em pt-BR, que estava esticada, e a de Máscaras
  do Crepúsculo em pt-BR, que era blister, foram trocadas por foto
  real do pacote avulso (fontes em `jogo/img/pacotes/FONTES.md`).

## O que a v0.8 traz — animações de cartas, arrastar e pacotes

Para usar a v0.8, copie a pasta `save/` da v0.7 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Animações de cartas em fila** (referências aprovadas, mesmos
  tempos/trajetos): comprar do deck para a mão virando no caminho
  (0,90 s; a da IA oponente vai virada sem revelar, 0,80 s; no
  IA vs IA os dois lados viram), embaralhar abrindo em 3 montes com
  riffle (1,10 s), carta indo ao descarte (0,75 s), voltando ao
  deck virando para o verso (0,85 s, incluindo do descarte) e
  Prêmio para a mão (1,00 s). Tudo numa fila única na ordem dos
  eventos, com 0,25 s de respiro entre passos: uma animação não
  interrompe a outra. Contadores e mão só atualizam quando a carta
  pousa; ler cartas continua liberado durante a fila, ações de
  jogo esperam ela esvaziar e o Pausar do IA vs IA congela a fila.
  Respeita `prefers-reduced-motion`.
- **Arrastar sem duplicar**: ao segurar uma carta da mão (ou do
  Banco na promoção), a original fica com opacidade 0 e só a cópia
  seguindo o mouse aparece. Soltando sem usar, ela volta ao normal;
  usando de fato, some de vez da mão.
- **Tela de pacotes nova**: sem área de abrir pacotes, sem título/
  descrição da loja e sem botão de comprar selecionado. Cada
  pacote tem, logo abaixo da foto, **Abrir pacote (x)** e
  **Comprar (x)** — x = pacotes guardados daquela coleção e custo,
  sem a palavra "moedas". Com pacote guardado, a borda fica amarela;
  sem pacote ou sem moedas, o botão fica apagado. **Comprar já
  abre o pacote direto.**
- **Pacote de vitória conferido**: sai de qualquer coleção do
  formato Padrão com pacote — me06, 30th, me05, me04, me03, me02.5,
  me02, me01, sv10, sv09, sv08, sv07, sv06 e sv05 — inclusive as
  especiais e as sem suporte total de efeitos. Só a 30th-c fica
  fora (pacote removido na v0.7).

## O que a v0.7 traz — Padrão completo, arte na língua e editor seguro

Para usar a v0.7, copie a pasta `save/` da v0.6.1 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Sem pacote da Coleção Clássica de 30 Anos (30th-c)**: saiu da loja
  e dos pacotes ganháveis/compráveis. As cartas dela continuam no
  catálogo e na sua coleção (save e decks com cartas dela não quebram)
  e um pacote dela já guardado continua podendo ser aberto.
- **Foto do pacote na língua do jogo**: foto real do pacote em
  pt-BR/es/fr/de/it para todas as coleções da loja, empacotada
  localmente (offline), fontes em `jogo/img/pacotes/FONTES.md`. Única
  exceção: Celebração de 30 Anos em pt-BR, que só tem foto de blister
  duplo/triplo — na loja ela mostra a foto em inglês.
- **Ícone de Energia no texto das cartas**: menções como "Energia Fire
  Básica" e "Energias Colorless" agora mostram o ícone da Energia na
  mesma cor do texto (branco no pop-up), sem fundo colorido — em
  habilidades, ataques e Treinadores, nas 6 línguas.
- **Construtor de decks**: o selo de quantidade (0/1, 4/4 esgotada)
  não é mais cortado em cima nem na direita, e o scroll horizontal
  desnecessário sumiu.
- **Todas as coleções regulares do formato Padrão**: marcas vigentes
  H/I/J — entraram Forças Temporais (sv05, 218), Máscaras do
  Crepúsculo (sv06, 226), Coroa Estelar (sv07, 175), Fagulhas
  Impetuosas (sv08, 252), Amigos de Jornada (sv09, 190) e Rivais
  Predestinados (sv10, 244), nas 6 línguas. Catálogo: **2.624
  cartas/língua**. Pacote regular 1.000 moedas (especiais me02.5 e
  30th continuam 2.000), mesma composição/probabilidades documentadas
  da era. As especiais da era SV (Fábulas Nebulosas, Evoluções
  Prismáticas, Fogo Branco/Raio Preto) não entraram, pois o pedido
  foi pelas regulares. Regra ACE SPEC ativa: no máximo 1 por deck.
  Suporte de efeitos das novas por padrões automáticos do motor
  (ataques/habilidades/Treinadores): sv05 91/199, 1/37, 3/31;
  sv06 104/215, 3/45, 0/38; sv07 77/139, 2/29, 2/22; sv08 109/235,
  2/39, 1/43; sv09 77/140, 3/37, 0/20; sv10 89/214, 3/50, 6/34 —
  o resto fica com o selo "⚠ sem suporte" e dano base liberado com
  aviso, nunca efeito inventado. Catálogo e construtor limitam a
  grade renderizada (com aviso) para manter a busca leve.
- **Sair do editor sem salvar pergunta antes**: com alteração não
  salva, qualquer caminho de saída (menu, Voltar, Meus decks, trocar
  de tela) abre o modal do jogo com **Continuar editando**,
  **Salvar e sair** (salva de verdade antes de sair) e **Sair sem
  salvar** (descarta só as alterações). Sem alteração, sai direto.

## O que a v0.6.1 corrige — auditoria da v0.6 (IA vs IA)

Para usar a v0.6.1, copie a pasta `save/` da versão anterior para
dentro dela antes de abrir — saves compatíveis, nada é apagado.

- **IA vs IA só oferece deck válido da Carreira**: deck incompleto ou
  sem Pokémon Básico salvo no construtor aparecia na lista e a partida
  abria na tela de preparação sem nunca começar. Agora a lista usa a
  mesma regra do "Selecionar para batalha" (60 cartas, com Básico e
  cópias da coleção); os decks iniciais continuam sempre disponíveis.
- **Deck válido com poucos Básicos não trava mais**: se o limite de
  mulligans não posicionar um Ativo, o início tenta outra semente em
  vez de abrir a preparação travada.
- **Encerrar Disputa durante a pausa entre ações** não gera mais erro
  no console (o loop do espectador tocava na batalha já encerrada).

Sem mudança visual, sem coleção nova e sem mexer em recompensa/save:
o IA vs IA continua sem recompensa e sem tocar no save.

## O que a v0.6 traz — era Mega Evolution completa, loja e IA vs IA

Para usar a v0.6, copie a pasta `save/` da v0.5 para dentro dela antes
de abrir — saves compatíveis, nada é apagado.

- **Construtor de decks**: o pop-up de leitura NÃO abre mais com o mouse
  em cima da carta. Só abre ao clicar (grade ou painel), totalmente
  centralizado na tela, fechando no ×/Fechar/clicar fora/Esc sem perder
  o deck em edição. Os botões −/+ continuam diretos, sem abrir pop-up.
- **Todas as coleções da era Mega Evolution** importadas da TCGdex nas
  6 línguas (catálogo: 1.319 cartas/língua): Megaevolução (me01, 188),
  Fogo Fantasmagórico (me02, 130), Heróis Excelsos (me02.5, 295,
  especial), Equilíbrio Perfeito (me03, 124), Caos Ascendente (me04,
  122), Escuridão Absoluta (me05, 120), Celebração de 30 Anos (30th,
  161, especial), Coleção Clássica de 30 Anos (30th-c, 30, especial) e
  Reinado Delta (me06, 141), além das 8 Energias Básicas.
- **Preços de pacote**: coleções especiais (me02.5, 30th, 30th-c)
  custam **2.000 moedas**; as regulares continuam **1.000**. O pacote
  do jogo segue com 10 cartas e as probabilidades reais da era já
  documentadas, inclusive nas especiais (o pacote físico de 30 anos
  tem 5 cartas e o clássico 3, mas no jogo o formato é o mesmo para
  todas). Pacote ganho em batalha continua de coleção aleatória do
  Padrão, podendo ser especial.
- **Loja de pacotes com foto real**: cada coleção mostra a foto real
  do pacote (fonte pública TCGplayer, empacotada localmente para
  funcionar offline; URLs exatas em `jogo/img/pacotes/FONTES.md`).
  Clique num pacote para selecionar, veja o preço e o saldo, e compre
  pelo botão.
- **Modo IA vs IA**: na tela inicial (e na Carreira), escolha um deck
  para cada IA (decks iniciais e decks da Carreira carregada) e
  assista. Movimentos mais pausados, mãos dos dois lados visíveis e
  clicáveis para ler, botões **Pausar/Continuar** e **Encerrar
  Disputa** no canto inferior direito. Sem recompensa e sem mexer no
  save; a partida termina sozinha com o resultado.
- **Suporte de efeitos das coleções novas** (classificação automática
  por padrões exatos do texto, reutilizando os blocos do motor —
  `tools/gerar-efeitos-auto.mjs`; o que não casou fica com o selo
  "⚠ sem suporte", nunca efeito inventado). Cobertura (ataques com
  efeito / habilidades / Treinadores / Energias Especiais):
  - me01: 84/150 ataques, 6/30 habilidades, 17/36 Treinadores.
  - me02: 56/99, 3/23, 7/19, 0/1 Energia Especial.
  - me02.5: 131/239, 6/68, 12/50, 0/2.
  - me03: 52/99, 1/22, 16/30, 2/3.
  - me04: 38/100, 1/22, 1/22, 3/3.
  - 30th: 73/157, 2/23, 1/3. 30th-c: 3/41, 1/6, 0/2.
  - me05 e me06 continuam com suporte completo (v0.5).
  Ataque sem suporte continua liberando o dano base com aviso.
- Testes automatizados: **156/156** (8 novos da v0.6). Conferência
  visual das telas novas ficou para o teste no Windows (sem navegador
  headless neste ambiente); a lógica está coberta por testes.

## O que a v0.5 trouxe — suporte completo das cartas (me06 + me05)

Para usar a v0.5, copie a pasta `save/` da v0.4.3 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Todas as cartas de Reinado Delta (me06) e Escuridão Absoluta
  (me05) funcionam**: cada carta das duas coleções foi analisada e o
  comportamento dela foi implementado no motor (blocos genéricos de
  efeito em `jogo/data/efeitos.json`, gerado por
  `tools/gerar-efeitos.mjs`). O selo "⚠ sem suporte" some dessas
  cartas.
- **Cobertura** (ataques com texto de efeito / habilidades /
  Treinadores / Energias Especiais):
  - Reinado Delta (me06, 141 cartas): 118 ataques com efeito,
    28 habilidades, 24 Treinadores, 3 Energias Especiais — todos
    funcionando. Antes: ~19 ataques e 5 Treinadores, nenhuma
    habilidade.
  - Escuridão Absoluta (me05, 120 cartas): 104 ataques com efeito,
    21 habilidades, 23 Treinadores, 2 Energias Especiais — todos
    funcionando. Antes: 18 ataques, nenhum Treinador, nenhuma
    habilidade.
  - Não restou carta sem suporte nas duas coleções.
- **Habilidades de verdade**: ativadas pelo pop-up da carta (botão
  "Usar habilidade"), passivas valendo em jogo (prevenção de dano,
  recuo grátis, supressão etc.), ao jogar/evoluir com escolha
  Usar/Pular, e até da mão (Talonflame ex). A IA também usa
  habilidades, Estádio ativável e os Treinadores novos.
- **Estádios**: os três lendários da me06 exigem as duas metades
  diferentes na mão (como no jogo real) e valem para os dois lados;
  Fossil Quarry é ativável 1× por turno pelo pop-up do Estádio.
- **Fósseis** (me05): baixam como Pokémon Básico de 60 HP, evoluem
  para Cranidos/Shieldon, não recuam, são imunes a condições e
  podem ser descartados do jogo no seu turno (botão no pop-up).
- **Energias Especiais com tipo e efeito**: Bubbly Water (cura e
  imuniza de condições), Growing Grass (+20 HP), Nitro Fire (volta
  para a mão), Shadowy Darkness (previne dano no Banco), Voltaic
  Lightning (+20 de dano).
- **Ferramentas com efeito**: Custom Vest, Brave Bangle, Backtrack
  Badge (rejogar as moedas do ataque, com escolha), Tremendous Bomb,
  Mega Rayquaza Cap (concede o ataque Delta Gift), etc.
- **Correções de dados**: o Azurill é ataque (não Habilidade) e os
  ex da me06 evoluem (Mega Golisopod ex de Wimpod, Meowscarada ex de
  Floragato, Mega Golurk ex de Golett, Zoroark ex de Zorua, Mega
  Malamar ex de Inkay, Talonflame ex de Fletchinder) — a TCGdex
  trazia isso errado; conferido nas imagens das cartas. Prêmios de
  ex/Mega ex da me06 corrigidos (2/3). Textos de Treinador que a
  TCGdex não traz foram conferidos em fontes públicas (Limitless,
  Bulbapedia, Pokémon.com), sem inventar efeito.
- **Arrastar sem selecionar texto**: segurar o clique para mover uma
  carta não seleciona mais o texto do HTML (campos de busca/texto
  continuam normais).
- Testes automatizados: **148/148** (23 novos só da v0.5: cobertura
  total, cenários por família de efeito, IA usando habilidade e
  terminando o turno, IA contra IA com cartas das coleções). Smoke
  test servindo o jogo localmente (arquivos 200, sintaxe de todos os
  JS conferida). Não testado no Windows pela equipe — quem testa é
  o Guinsilva. Limitações que continuam: `Jogo.exe` abre no
  navegador, imagens das cartas por URL, brilho foil ainda não
  acompanha a carta na batalha/mão, nomes dos Pokémon da moeda em
  inglês.

## O que a v0.4.3 corrige

Para usar a v0.4.3, copie a pasta `save/` da v0.4.2 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Brilho foil na carta INTEIRA**: o Foil/Holo não fica mais preso
  numa janela da arte — glitter colorido (frequência 10% maior) e
  feixe arco-íris cobrem a carta toda, inclusive full art (ex.:
  Bracelete Bravio). O Reverse Foil continua com feixe branco de luz
  indireta e glitter branco, também na carta toda, sem máscara.
- **Fim de partida sem travar e com recompensa garantida**: corrigido
  o travamento em que a vitória aparecia no registro mas a tela de
  resultado/recompensa demorava demais (ou não vinha). Causas
  encontradas e corrigidas: o servidor local do `Jogo.exe` atendia um
  cliente por vez com espera sem limite (uma conexão ociosa do
  navegador segurava o save por minutos) — agora é uma thread por
  cliente com timeout de 5 s, e o jogo também desiste de esperar
  resposta após 6 s; o banner de resultado dependia de uma
  continuação async redesenhar a tela — agora um watchdog redesenha
  quando a animação final termina (poucos segundos no máximo) e
  garante a finalização mesmo se algo falhar; a recompensa só é
  marcada como aplicada depois de creditada (uma única vez: vitória
  400 moedas + 1 pacote, derrota 250, desistência 0), com nova
  tentativa de gravar o save e aviso na tela se a gravação falhar.
  Também corrigido: ao terminar o turno da IA, os botões
  "Encerrar turno"/"Desistir" podiam ficar desabilitados com o aviso
  "oponente jogando" preso mesmo já sendo a sua vez.
- **Probabilidades dos pacotes conferidas**: simulação de 100.000
  pacotes por coleção (me05 e me06) bateu com os números reais da
  era Mega Evolution (TCGplayer, 5.000+ pacotes) — Rara Dupla
  20,69% medido vs 20,91% real; Ultra Rara 8,38% vs 8,23%;
  Ilustração Rara 10,95% vs 10,89%; Ilustração Especial 0,99% vs
  0,99%; Mega Hiper 0,088% vs ~0,08%. Nada mudou nos rates: a
  sensação de especial frequente é porque ~19,4% dos pacotes têm
  Ultra Rara/Ilustração ou superior (e ~36% têm Rara Dupla ou
  superior), como no pacote real. De quebra, aliases de raridade
  em espanhol/francês/alemão/italiano foram completados.
- Testes automatizados: **125/125**, mais verificação dirigindo o
  jogo (vitória por Prêmios com banner 1,8 s após o ataque final,
  400 moedas + 1 pacote creditados e volta ao menu; desistência sem
  recompensa; derrota com 250 moedas; brilho cobrindo a carta
  inteira nos dois tipos, em sequência de quadros). Não testado no
  Windows pela equipe — quem testa é o Guinsilva.

## O que a v0.4.2 traz (tudo acertado desde a v0.4.1)

Para usar a v0.4.2, copie a pasta `save/` da v0.4.1 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Ataque com efeito ainda não suportado libera a parte possível**:
  em vez de bloquear o ataque inteiro, o dano base funciona (ex.:
  Padrão Pavoroso da Masquerain causa os 30; `10+` causa o mínimo
  garantido 10), com aviso claro no botão do ataque ("efeito ainda
  não suportado — só o dano base funciona") e no registro da partida.
  Dano que depende inteiro do efeito (`50×`, ou ataque só de efeito)
  avisa que sem o efeito não causa dano. A IA também usa esses
  ataques pela parte suportada, sem inventar efeito. O selo "⚠ sem
  suporte" continua avisando antes, no construtor/coleção/pacote.
- **Promoção sem travar a leitura**: quando seu Pokémon é nocauteado,
  durante a escolha do novo Ativo dá para clicar e ver as informações
  de qualquer carta (a do oponente, as do Banco, a mão, descarte),
  sem cancelar a escolha. Para promover: arrastar o Pokémon do Banco
  até o slot do Ativo OU abrir a descrição dele e apertar "Colocar
  como Ativo". A escolha continua obrigatória.
- **Barra de HP do Banco sem o nome**: só a quantidade de HP e a
  barrinha embaixo (o Banco tem menos espaço). Nos Ativos continua
  como aprovado, no lado direito da carta.
- **Sem barrinha de estado vazia**: no pop-up da carta, a faixa de
  estado só aparece quando há dano, Energias, Ferramenta ou condição
  para mostrar.
- **Descarte sem marcação**: removido o selo "Topo do descarte" da
  grade do descarte.
- **Home sem menção ao rival** no botão/card da Carreira.
- **Brilho foil de verdade** (substitui o degradê estático): glitter
  esparso principal (poucas partículas em posições aleatórias que
  nascem, brilham e somem) + feixe diagonal lento que atravessa a
  carta de vez em quando. **Foil/Holo**: feixe com degradê arco-íris
  em transparência baixa sobre a janela da arte e glitter de cores
  alternadas, com frequência 10% maior. **Reverse Foil**: feixe
  totalmente branco, como luz indireta, passando por cima da carta
  toda (sem máscara sobre a arte) e glitter de cor única branca.
  Vale na coleção, no pacote aberto, na leitura da carta e no
  construtor (variante que você possui); animação leve
  (transform/opacity), pausa fora da tela e respeita
  `prefers-reduced-motion`. Na batalha/mão a variante ainda não é
  rastreada, então lá não há brilho por enquanto.
- Testes automatizados: **114/114**, mais verificação dirigindo o
  jogo com screenshots (home, coleção/foil em sequência, construtor,
  Masquerain atacando com aviso, descarte, promoção lendo o oponente
  e promovendo por botão e por arrastar). Não testado no Windows
  pela equipe — quem testa é o Guinsilva.

## O que a v0.4.1 corrige

- **Aviso "sem suporte" antes da batalha**: carta com efeito, ataque ou
  habilidade ainda não suportado (ex.: Confiança da Zínia) tem selo
  vermelho no construtor (grade e painel), na leitura da carta, na
  coleção e na abertura de pacote; o painel do deck e a lista de decks
  mostram quantas cartas assim o deck contém. Não impede colocar no
  deck — só avisa claramente. (teste real + auditoria das referências)

Para usar a v0.4.1, copie a pasta `save/` da v0.4 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Construtor de decks**: a leitura da carta fecha de forma óbvia —
  botão ×, botão Fechar, clicando fora ou com Esc (na grade e no
  painel), sem perder o deck em edição. Clicar de novo na mesma carta
  também fecha, e o hover não reabre a leitura ao fechar.
- **Barra de vida idêntica à referência aprovada**: nome à esquerda,
  "HP atual / HP máximo" à direita e barra larga da largura da carta
  abaixo, com borda preta e marcas a cada 10 de HP. Nos Pokémon
  Ativos (dos dois lados) o HP/barra fica no lado direito da carta;
  no Banco continua acima. Sem sobrepor carta do oponente,
  deck/descarte nem o log (conferido em 1920×1080 e 1366×768).
- **Ordenação padrão do construtor**: Pokémon, depois Treinadores,
  depois Energias Especiais e por último Energias Básicas. Dentro dos
  Pokémon, ordem de Pokédex com as linhas evolutivas juntas (todas as
  Eeveelutions logo após o Eevee, mesmo com número distante). As
  outras ordenações continuam como alternativas no seletor.
- **Cartas não jogáveis apagadas de forma consistente**: depois de
  usar um Apoiador, os demais Apoiadores da mão apagam (igual às
  Energias após anexar); o pop-up também avisa e não oferece jogar.
  Ataques ficam desabilitados dormindo/paralisado.
- **Animação de dano nos dois sentidos**: quando o jogador bate, a
  animação no oponente fica na tela até terminar antes de o turno da
  IA começar (antes o redesenho apagava a animação no mesmo instante).
  Vale também para dano de status/confusão e moedas.
- **Nocaute antes da promoção**: o substituto da IA só entra depois
  que a animação de derrota termina (ele fica no Banco durante o
  fantasma), e a escolha de promoção do jogador e o banner de fim
  também esperam a animação.

## O que a v0.4 traz (planejamento visual aprovado, aplicado)

Para usar a v0.4, copie a pasta `save/` da v0.3.1 para dentro dela
antes de abrir — saves compatíveis, migração automática, nada é apagado.

- **Construtor de decks novo**: grade grande de cartas legíveis (sem
  precisar clicar em "ler" para adicionar), busca, Padrão/Expandido/
  Todas, "só as que possuo", ordenação e filtros de coleção/tipo/
  categoria/raridade/estágio. Cada carta mostra selo usadas/possuídas
  (Energia Básica ∞), estado esgotada/não possuída e botões −/+ diretos.
  Passar o mouse ou clicar (na grade ou numa carta já no painel) abre a
  leitura flutuante com texto completo e −/+, com margens uniformes.
  Painel do deck à direita: nome editável, contador /60 com barra, selo
  de formato, seções Pokémon/Treinadores/Energia com quantidades e −/+,
  salvar, testar contra a IA (com 60 cartas), exportar/importar JSON,
  duplicar e limpar.
- **Barra de vida estilo jogos** junto ao número de HP (verde, amarela
  com até 50%, vermelha pulsante com até 25%, marcas a cada 10 de HP),
  **animação única de dano** (carta treme, pisca vermelho, número sobe,
  barra desce animada) e **animação de nocaute** (escurece, fica cinza,
  inclina, cai e desvanece com carimbo "NOCAUTE!" e o Prêmio ganho).
- **Condições especiais**: efeito visual breve só ao ganhar o status e
  ao tomar dano dele; marcadores físicos permanentes de envenenado
  (token roxo com caveira) e queimado (token laranja com chama);
  dormindo girada para a esquerda, paralisado para a direita e confuso
  de cabeça para baixo, sem quebrar clique nem leitura.
- **Moeda com Pokémon de verdade**: giro vertical tombando de frente;
  a cara usa o sprite "Menu Icon" do Pokémon Champions da PokéAPI
  (386 ícones importados, aparados dos pixels transparentes e
  empacotados em `jogo/img/moeda-icones/` para funcionar offline;
  fonte: https://github.com/PokeAPI/sprites,
  `sprites/pokemon/versions/generation-ix/champions/icons/`), e a
  coroa é o desenho aprovado original (Poké Bola gravada), sem
  alteração. Nas Configurações, "Pokémon da moeda": aleatório ou um
  Pokémon específico (busca/grade com ícones e nomes, prévia das
  faces), podendo voltar para aleatório. Vale para o cara ou coroa
  inicial e para moedas de efeitos.

## O que a v0.3.1 corrige (escolha obrigatória e recuo)

Para usar a v0.3.1, copie a pasta `save/` da v0.3 para dentro dela
antes de abrir — saves compatíveis, nada é apagado.

- **Escolha de busca com limite de verdade** (ex.: Arão, máx. 3):
  contador "3/3 selecionadas", ao atingir o limite as outras cartas
  apagam e não dá para selecionar mais até desselecionar uma. O
  máximo vem do efeito da carta, não é fixo.
- **Ler a carta sobre a escolha**: botão "Ler carta" em cada opção
  abre a leitura completa por cima da tela de escolha, sem fechá-la;
  fechar a leitura volta para a escolha com as seleções intactas.
- **Ver a mesa**: botão minimiza a escolha (faixa "Escolha pendente"
  embaixo), dá para olhar o campo/mão e ler cartas, e "Voltar à
  escolha" restaura tudo sem perder seleções nem travar a partida.
- **Recuo e ações de alvo na mesa**: o pop-up do Ativo tem um botão
  "Recuar" (sem listar o Banco); ele fecha o pop-up, destaca os
  Pokémon do Banco e você clica em quem vai trocar, com "Cancelar"
  sem custo. Mesmo padrão para anexar Energia, evoluir e equipar
  Ferramenta: botão no pop-up, alvo escolhido clicando na mesa.

## O que a v0.3 traz (layout aprovado, pacotes, decks e coleção)

Para usar a v0.3, copie a pasta `save/` da v0.2.2 para dentro dela
antes de abrir — os saves são compatíveis e migram sozinhos (schema
v4: coleção ganha variantes normal/reverse/foil), nada é apagado.

- **Layout de batalha aprovado nos mockups, aplicado de verdade**:
  oponente em vermelho em cima, você em azul embaixo, arena oval
  central com os dois Ativos frente a frente, Estádio à esquerda,
  bancos em faixa horizontal (5 lugares), Prêmios virados à
  esquerda, deck/descarte à direita, mão do oponente como versos na
  borda superior e a sua mão cortada na borda inferior, subindo ao
  passar o mouse. Linha amarela + selo de turno, log estilo chat em
  coluna fixa à direita com o botão **Encerrar turno** embaixo e
  **sem menu de topo durante a partida**. Conferido com screenshots
  reais em 1366×768 e 1920×1080, sem sobreposição nem scroll.
- **Pop-up da carta com texto completo e ações dentro dele**: clicar
  em qualquer carta (mão, Ativo/Banco dos dois lados, Ferramenta,
  Estádio, descarte, catálogo) abre imagem grande + descrição,
  ataques e habilidade legíveis, e as ações possíveis ali mesmo —
  baixar no Banco, anexar/evoluir/equipar escolhendo o Pokémon,
  atacar escolhendo o ataque, recuar, jogar o Treinador — sem
  fechar para depois apertar "jogar". Cartas jogáveis ficam
  destacadas com brilho amarelo; o resto, apagado. Arrastar continua
  valendo como alternativa.
- **Ferramenta equipada visível como carta**: miniatura deslocada
  atrás do Pokémon, clicável para ler; Energias anexadas aparecem
  como ícones sobrepostos na base da carta.
- **Descarte dos dois lados clicável**: clicar na pilha abre a grade
  das cartas descartadas (topo primeiro); clicar numa carta lê ela
  no pop-up, com volta para a grade.
- **Decks iniciais refeitos com coerência**: nada de item de Mega
  Evolução em deck sem Mega, nada de buscar Energia de Fogo/Elétrico
  no deck de Grama (Lanterna de Aventura e Colete Customizado
  saíram). Grama/Fogo/Água só com Básicos do tipo (+ Incolor de
  apoio) e Treinadores de compra/busca úteis; todos os ataques e
  Treinadores dos três decks suportados e testados.
- **IA com plano de Energia**: distribui Energia considerando custo
  dos ataques (tipo certo), prepara atacantes do banco, não empilha
  no Ativo já pronto, corta investimento em Ativo condenado e
  escolhe tipo preservando o que outro Pokémon precisa. Decisões de
  ataque/recuo/Treinador e promoção após nocaute também refinadas,
  com testes de cenário.
- **Pacotes da Carreira (booster americano sem a Energia)**:
  **10 cartas** — 4 comuns, 3 incomuns, 2 reverse foil e 1 rara ou
  superior garantida. (O booster real tem 10 cartas + Energia/código
  à parte; tirando a Energia, mantêm-se as quantidades reais.)
  Probabilidades dos slots especiais são as medidas da era Mega
  Evolution (TCGplayer, "Pokémon TCG: Mega Evolution Pull Rates",
  5.000+ pacotes): Rara Dupla 20,91%, Ultra Rara 8,23%, Ilustração
  Rara 10,89%, Ilustração Especial Rara 0,99% e Mega Hiper Rara
  ~0,08% (≈1 em 1.260 pacotes); composição/slots conferidos em
  "How Pokémon Booster Packs Are Changing in Scarlet & Violet"
  (TCGplayer) e Worth a Pull. Números e alocação por slot estão
  documentados em `jogo/js/core/packs.js` e validados por simulação
  de 20.000 pacotes em teste. Reverse/foil são variantes separadas
  na coleção, com brilho CSS sobre a carta e valor de venda 1,5×.
  Os 5 pacotes iniciais são da coleção mais nova; pacote ganho em
  batalha é de coleção aleatória do Padrão; comprando por 1.000
  moedas, você escolhe a coleção. A tela de abertura marca cartas
  novas/repetidas, variante e valor de venda. O rival abre pacote
  espelhado da mesma coleção (cartas diferentes) sempre que você
  abre um; excedentes dele acima de 4 cópias são descartados como
  vendidos.
- **Construtor de decks da Carreira**: vários decks usando as mesmas
  cartas da coleção sem consumir cópias (respeitando quantas você
  possui), deck inicial editável como um dos decks, Energias Básicas
  grátis e ilimitadas, validação de 60 cartas/limite por nome/
  Básico, selo Válido no Padrão / Expandido / Inválido e escolha do
  deck das batalhas. Rascunho inválido pode ser salvo, mas só deck
  válido entra em batalha.
- **Coleção e venda**: quantidades por variante (normal/reverse/
  foil), busca, favoritar, vender 1 carta por vez pelo valor da
  raridade (foil/reverse vale 1,5×) e botão "Vender repetidas acima
  de 4" — cartas em decks e favoritadas ficam protegidas da venda.
- **Segunda coleção importada**: **Escuridão Absoluta** (`me05`
  Pitch Black, 120 cartas, lançada em 17/07/2026), a penúltima
  coleção regular — a coleção especial de 30 anos foi pulada de
  propósito. Catálogo agora tem 269 cartas por língua (141 da
  Reinado Delta `me06` + 120 da Escuridão Absoluta + 8 Energias
  Básicas), nas 6 línguas; ela entra no catálogo, nos pacotes
  (comprar escolhendo / ganho aleatório) e no construtor de decks.
  Efeitos: 18 ataques da me05 suportados pelos blocos existentes
  (53/139 ataques da coleção); o resto fica marcado como não
  suportado, nunca inventado. Nenhum Treinador da me05 é coberto
  fielmente pelo motor atual, então eles aparecem com o texto real
  no pop-up, mas não podem ser jogados ainda. Limitações conhecidas:
  Energias Especiais da me05 contam como Incolor ao anexar (efeitos
  delas não implementados), fósseis não entram em campo por evolução
  e habilidades ainda não têm suporte no motor.
- Interface nas 6 línguas ocidentais, incluindo todas as telas
  novas. Testes automatizados: **79/79** (`node --test
  tests/*.test.mjs`), incluindo simulação estatística de pacotes,
  coleção/venda, decks compartilhando cópias, IA de Energia e
  importação da me05. Não testado no Windows pela equipe — quem
  testa é o Guinsilva. Limitações que continuam: abre no navegador
  (sem janela própria ainda) e imagens das cartas ainda vêm por URL.

## O que a v0.2.2 trouxe (redesenho da tela de batalha)

O Guinsilva testou a v0.2.1 e o layout da batalha quebrou nos prints
dele (Ativo sobre os botões e a mão, banco desalinhado/invisível).
A tela foi refeita em grade fixa, não remendada:

- **Grade fixa sem sobreposição**: playmat do oponente em cima e o seu
  embaixo (mão virada, Ativo, banco com 5 lugares visíveis,
  Prêmios/deck/descarte), mão embaixo e botões de ação numa área
  própria que nenhuma carta cobre. Conferido com screenshots reais em
  1366×768 e 1920×1080 (preparação, partida, arrasto, ataques,
  leitura de carta e turno da IA): sem scroll da página e nenhum
  slot sobre a barra de ações ou a mão.
- **Destaque de quem é a vez**: o playmat do jogador da vez ganha
  borda e brilho amarelos, com selo "Seu turno"/"Turno do oponente".
- **Oponente passo a passo**: a IA joga uma ação por vez, com pausa
  de ~0,95 s entre ações (~1,25 s no ataque) e destaque verde na
  carta afetada. Se um efeito dela exigir uma escolha sua (ex.: Roar
  do Growlithe), ela para e espera você escolher.
- **Log lateral estilo chat**, sempre visível ao lado dos playmats:
  suas ações à direita, as do oponente à esquerda, avisos no centro,
  rolando sozinho para a última mensagem.
- **Oponente virado na preparação**: Ativo e Banco dele ficam com o
  verso da carta até você clicar em "Começar batalha"; só então os
  dois lados revelam.
- **Energias Básicas reais do banco de dados**: cartas `mee-001` a
  `mee-008` (coleção Mega Evolution Energy da TCGdex) importadas nas
  6 línguas, com nome e imagem da carta de verdade na mão, no campo e
  no catálogo — acabou o desenho genérico. A TCGdex não fornece
  imagem de Energia Básica, então a imagem vem do CDN do Limitless
  TCG, localizada por língua (como as demais imagens, ainda por URL).
  Saves antigos com `energia-basica-*` continuam funcionando: o ID
  antigo resolve para a carta real.
- **Arrastar de verdade** com pointer events (mouse ou toque):
  Energia até o Pokémon, Básico até o Banco/Ativo na preparação,
  evolução sobre o correspondente, Treinador até o campo, com alvo
  destacado e fantasma seguindo o ponteiro. Clique continua valendo.
- **Clicar lê a carta**: clique curto em qualquer carta (mão, Ativo,
  banco dos dois lados) abre a leitura completa; clicar no seu Ativo
  abre o painel de ataques na coluna direita, embaixo do log, sem
  encolher os playmats.

Para usar a v0.2.2, copie a pasta `save/` da versão anterior para
dentro dela antes de abrir — os saves são compatíveis, nada é apagado.

## O que a v0.2.1 trouxe (correções do teste da v0.2)

- **Tela da Carreira enxuta**: só nome da carreira, moedas,
  vitórias/derrotas e os botões de batalha/trocar de carreira.
- **Nome do jogador** das Configurações vale na Carreira e em todo o
  jogo; trocar nas Configurações muda na hora (sem perder nome já
  definido em save antigo).
- **Carta de Energia Básica desenhada** (cor do tipo, símbolo grande
  em preto, nome na língua atual), na mão e nas buscas — nada de texto
  repetido sem imagem.
- **Mão do oponente e Prêmios virados**, com o verso oficial da carta
  empacotado localmente em `jogo/img/verso-carta.jpg` (offline, borda
  redonda).
- **Cara ou coroa no início**: cara = você começa, coroa = computador
  começa, com o resultado mostrado antes de escolher o Ativo.
- **Primeiro turno corrigido**: quem começa compra carta, mas não
  ataca nem joga Apoiador no primeiro turno; ninguém evolui no
  próprio primeiro turno.
- **Batalha em tela única**, sem scroll da página: campo do oponente
  em cima, seu campo no meio, mão visível embaixo, registro lateral
  recolhível. Clicar em qualquer Pokémon em campo lê a carta; clicar
  no seu Ativo mostra os ataques; botão de encerrar o turno ao lado
  do Ativo.
- **Arrastar e soltar** (clique continua valendo): Energia até o
  Pokémon, Básico até o Banco, evolução sobre o Pokémon
  correspondente, Treinador até o campo — com os alvos válidos
  destacados durante o arrasto.
- **Escolha obrigatória impossível de perder**: quando um efeito
  obriga trocar/promover/alvo/busca (ex.: o Roar do Growlithe), a
  escolha fica em faixa fixa no topo (ou janela, na busca), clicando
  direto nas cartas destacadas; clicar em outras cartas não cancela
  nem esconde a escolha.
- **Desistir dá recompensa zero** (sem moedas, sem pacote, sem pacote
  espelhado para o rival), para não dar para farmar entrando e
  desistindo. Derrota jogada até o fim continua pagando 250 moedas.
  No histórico, fica como derrota por desistência sem recompensa.
- Catálogo completado com `evolveFrom` das evoluções da coleção (a
  TCGdex não trazia), para evoluir funcionar de verdade.

Para usar a v0.2.1, copie a pasta `save/` da v0.2 para dentro dela
antes de abrir — os saves são compatíveis, nada é apagado.

## O que a v0.2 trouxe

- **Saves múltiplos de Carreira**: na tela Carreira, "Novo jogo" cria
  uma carreira nova (nome escolhido + deck inicial) sem tocar nas
  existentes, e "Carregar jogo" lista as carreiras salvas (jogador,
  tipo inicial, moedas, vitórias/derrotas, data, arquivo) para carregar
  ou excluir (excluir pede confirmação). Quantas carreiras quiser.
- **Batalha mínima contra a IA**: batalha aleatória (IA especialista
  em um tipo, com deck inicial) e Batalha Espelho (IA com o mesmo deck
  que você), com recompensas salvas na carreira carregada: vitória
  400 moedas + 1 pacote guardado como crédito (a abertura de pacotes
  ainda não existe), derrota 250 moedas, sem punição por perder.
  Os pacotes ganhos também são espelhados como crédito para o rival.
- **Símbolos de Energia com fonte preta**, como nas cartas.

## Onde fica cada coisa no save

```text
save/
├─ perfil.json            GLOBAL: língua do jogo inteiro, nome do jogador,
│                         nome do rival, decks do Modo Livre, cartas e
│                         efeitos personalizados, última carreira usada
├─ carreira/
│  ├─ guinsilva.json      UMA CARREIRA POR ARQUIVO: progresso (moedas,
│  └─ outra.json          pacotes, rival), coleção, decks, histórico
└─ backups/               backups automáticos discretos (ver abaixo)
```

O save único antigo da v0.1/v0.1.1 (`save/save.json`) é migrado
automaticamente na primeira abertura da v0.2: configurações vão para
`perfil.json` e a carreira vira um arquivo em `save/carreira/`.
**Nada é apagado na migração** — o `save.json` antigo e os backups
antigos continuam onde estavam; para usar a v0.2, copie a pasta
`save/` antiga para dentro da nova versão antes de abrir.

### Para que servem os backups?

Proteção contra corrupção: se o computador desligar ou o jogo fechar
bem no meio de uma gravação, o arquivo principal pode ficar pela
metade. Antes de gravar, o jogo guarda a versão anterior em
`save/backups/` (1 arquivo por tipo, um subdiretório por arquivo; backup-2/3 antigos são limpos na abertura).
Você não precisa mexer neles nunca; eles só servem para recuperar
manualmente se algo der errado. Excluir uma carreira apaga só o
arquivo dela — os backups dela ficam guardados, por segurança.

## Estrutura

```text
pokemon-tcg/
├─ Jogo.exe            shell Windows portátil (compilado de shell/Jogo.cpp)
├─ jogo/               núcleo web compartilhado (HTML/CSS/JS vanilla, sem build)
│  ├─ index.html
│  ├─ css/app.css
│  ├─ js/main.js       interface multilíngue (6 línguas ocidentais)
│  ├─ js/platform.js   camada de plataforma: desktop (save/) x navegador
│  ├─ js/core/         regras puras testáveis: save, battle, ai, i18n,
│  │                   strings, text, energy, format, rival, effects,
  │                   packs (pacotes/coleção/venda), decks (validação)
│  ├─ fonts/           fonte de símbolos de Energia (ptcg-font, do Limitless TCG)
│  ├─ img/             verso da carta (mão do oponente e Prêmios virados)
│  └─ data/            catálogo local (TCGdex), decks iniciais, efeitos.json
├─ shell/Jogo.cpp      servidor local 127.0.0.1 + gravação segura dos saves
├─ tools/importar-tcgdex.mjs   importador de coleções (sem chave de API)
└─ tests/              testes com Node (node --test "tests/*.test.mjs")
```

## Como funciona o executável

`Jogo.exe` sobe um servidor local só neste computador (127.0.0.1, porta
livre, com token aleatório), abre o jogo no navegador padrão e grava
os saves na pasta `save/` ao lado do `.exe`, com gravação segura
(temporário + substituição) e backups discretos por arquivo.
Ícone perto do relógio: clique direito para abrir de novo ou sair.

**Limitação temporária:** ainda não é uma janela própria (WebView2);
o jogo abre no navegador. O núcleo é o mesmo que será hospedado
depois, então nada se perde nessa troca.

## Batalha (motor)

Motor puro e testável em `jogo/js/core/battle.js`, sem depender da
interface: preparação (embaralhar com semente, mão de 7, mulligan sem
Básico, 6 Prêmios, ativo e banco), turnos com compra, baixar Básico,
evoluir, 1 Energia por turno, 1 Apoiador por turno, recuo pagando
custo, ataque pagando custo, dano com Fraqueza (×2) e Resistência
(−30), condições especiais (queimado, envenenado, adormecido,
paralisado, confuso), nocaute com Prêmios (ex = 2, Mega ex = 3),
vitória por Prêmios/sem Pokémon/deck vazio e registro de jogadas.
Cara ou coroa decide quem começa (cara = jogador, coroa =
computador). Restrições do primeiro turno: quem começa compra carta,
mas não ataca nem joga Apoiador no primeiro turno; ninguém evolui
no próprio primeiro turno. Desistir encerra sem recompensa.

Efeitos são dados estruturados em `jogo/data/efeitos.json`, ligados
ao ID permanente da carta (nunca ao texto traduzido). Todos os
ataques e Treinadores dos três decks iniciais estão implementados e
cobertos por teste. Carta/ataque com texto de efeito e sem definição
estruturada fica marcado como "efeito ainda não suportado": o ataque
libera só a parte possível (dano base) com aviso, e o efeito nunca
funciona inventado. (A API da TCGdex não traz o
texto dos Treinadores desta coleção; os efeitos deles foram
conferidos fora dela e definidos à mão em `efeitos.json`.)

A IA (`jogo/js/core/ai.js`) baixa Básicos, usa Treinadores, anexa
Energia no melhor atacante, recua quando vale e ataca buscando
nocaute. Simplificações documentadas: cartas extras de mulligan são
compradas automaticamente; a IA escolhe buscas/alvos sozinha.

## Recompilar o Jogo.exe (cross-compile com Zig)

```sh
python3 tools/gerar-icone-executavel.py   # shell/Jogo.ico
zig c++ -target x86_64-windows-gnu -std=c++17 -O2 -municode \
  -Wl,--subsystem,windows -static -s -o Jogo.exe \
  shell/Jogo.cpp shell/Jogo.rc \
  -lws2_32 -lshell32 -luser32 -lgdi32 -ladvapi32 -lwinhttp \
  -lole32 -lbcrypt
# Depois de recompilar/fechar a versão, regenerar o manifesto
# de atualização (só jogo/**, sem executável):
node tools/gerar-manifest-atualizacao.mjs
```

## Importar outra coleção

```sh
node tools/importar-tcgdex.mjs me06   # troca pelo ID da coleção na TCGdex
node tools/importar-energias-basicas.mjs  # mescla as Energias Básicas (mee-001..008)
```

Baixa a coleção nas 6 línguas ocidentais (pt-BR, en, es, fr, de, it),
grava JSON local em `jogo/data/` e regenera os decks iniciais
simplificados. As imagens das cartas ainda vêm por URL da TCGdex;
os dados funcionam offline.

## Decisões técnicas

- HTML/CSS/JS vanilla modular, sem build e sem dependências.
- Save versionado (`versao: 3`): perfil global + um arquivo por
  carreira, com migração automática do formato único v1/v2.
- Legalidade do Padrão calculada pela marca de regulamentação
  (H/I/J na rotação atual), porque o campo `legal.standard` da TCGdex
  vem falso até nas coleções recentes. Atualizar `STANDARD_MARKS`
  em `jogo/js/core/format.js` a cada rotação.
- Língua do jogo inteiro (interface + cartas), só ocidentais, pt-BR
  padrão. Strings da interface em `jogo/js/core/strings.js`, com
  fallback para pt-BR. pt-BR usa os dados `pt` da TCGdex (o `pt-br`
  de lá é só do TCG Pocket). Fallback de carta: escolhida → pt-BR → en.
- Textos da TCGdex são limpos na importação e na exibição
  (`jogo/js/core/text.js`): tags HTML não aparecem, `<em>` é preservado
  e spans de energia viram símbolos.
- Símbolos de Energia com a fonte `ptcg-font-19.ttf` do Limitless TCG
  (limitlesstcg.com/fonts), empacotada em `jogo/fonts/` para uso
  offline, com a fonte em **preto** como nas cartas. Glifos: G Grama,
  R Fogo, W Água, L Elétrico, P Psíquico, F Lutador, D Sombrio,
  M Metal, C Incolor, N Dragão, Y Fada.
- Decks iniciais simplificados a partir de uma coleção só (Reinado
  Delta): 20 Pokémon básicos do tipo (sem ex/Mega), 16 Treinadores da
  coleção e 24 Energias básicas grátis. Listas definitivas depois.
