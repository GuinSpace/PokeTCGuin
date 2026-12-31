# PokéTCGuin

Jogo pessoal de Pokémon TCG para jogar **somente contra a IA**, sem cadastro e sem partidas contra outras pessoas. Monte decks com cartas atuais, abra pacotes, avance na Carreira, enfrente um rival que progride junto com você e teste suas listas contra decks competitivos reais.

## Jogar agora

### No navegador

**[▶ Jogar a versão web](https://guinspace.github.io/PokeTCGuin/)**

Funciona direto no navegador, inclusive no celular deitado. Onde o navegador permite, também dá para instalar como aplicativo (PWA) pelas Configurações do jogo. O progresso fica salvo no próprio navegador/aparelho de quem joga.

### No Windows (executável portátil)

**[⬇ Baixar o jogo em zip (v0.17.3)](https://github.com/GuinSpace/PokeTCGuin/releases/latest/download/PokemonTCG-v0.17.3-jogo.zip)**

O zip vem com o necessário para jogar: `Jogo.exe`, `update.exe`, a pasta `jogo/` e a pasta `save/` vazia. Não precisa instalar nada:

1. Extraia o zip numa pasta qualquer.
2. Abra o `Jogo.exe`.
3. Seu progresso fica na pasta `save/`, ao lado do executável. Para atualizar de versão, extraia a nova por cima mantendo a sua pasta `save/`.

O executável usa o WebView2 que já vem no Windows (motor do Edge), sem embutir um navegador inteiro. Se o runtime não estiver presente, ele abre no Edge/Chrome ou no navegador padrão.

**Atualização:** o `Jogo.exe` confere se há versão nova (nas Configurações dá para escolher nunca verificar, perguntar antes ou atualizar automaticamente, e há o botão "Verificar agora") e, quando é para atualizar, chama o `update.exe` que fica ao lado dele e fecha; quem baixa e aplica é o `update.exe`, que no fim reabre o jogo. Clicar direto no `update.exe` também verifica e atualiza. A atualização baixa só o que mudou — arquivos do jogo e, quando há um novo, o próprio `Jogo.exe` (baixado para uma pasta de espera, conferido e trocado com o jogo fechado, com backup para desfazer) — e nunca toca na pasta `save/`. O `update.exe` não troca a si mesmo: quando uma versão precisa de um atualizador novo, o jogo avisa e pede para baixar o zip novo aqui e extrair por cima, mantendo a sua pasta `save/`.

> As imagens das cartas são carregadas por URL, então é preciso internet para ver as artes. Dados do jogo, ícones e fotos dos pacotes já vêm no pacote.

## Como o jogo funciona

### Modo Carreira

O coração do jogo. Você escolhe um deck inicial (Grama, Fogo ou Água, só com Pokémon Básicos), ganha moedas enfrentando a IA e usa o dinheiro para comprar pacotes e cartas avulsas na loja. Cartas repetidas podem ser vendidas, e quanto maior a raridade, mais elas valem. Energias são grátis e ilimitadas no construtor de decks, e os pacotes não vêm com Energia e seguem a quantidade e as probabilidades do booster de cada coleção, próximas às reais.

Perder não pune: você ganha menos moedas, mas nunca perde dinheiro, cartas ou progresso. Desistir de uma partida não paga recompensa.

### Batalhas contra a IA

- **Dificuldades** Fácil, Médio, Difícil, Experiente e Lendário, com recompensas crescentes, e o modo **Nivelado**, em que a IA monta um deck do mesmo nível do seu.
- Você pode escolher o tipo do oponente ou deixar **Aleatório** — nesse caso o tipo é surpresa até as cartas serem reveladas.
- **Batalha Espelho**: a IA usa exatamente o mesmo deck que você.
- **Modo Livre e IA vs IA**: treino e exibição, com tudo liberado e sem recompensas.
- **Decks Competitivos**: listas reais de campeonatos, agrupadas por arquétipo, para enfrentar, copiar e estudar — com atualização das listas online quando você quiser.

### Rival

Um rival com carreira paralela à sua: ele começa com o deck inicial forte contra o seu, ganha os mesmos pacotes que você ganha ou compra (com cartas diferentes) e monta os decks dele só com o inventário dele. Dá para trocar cartas repetidas com ele, sempre da mesma raridade.

### Decks

- Construtor completo, com busca e filtros, nos formatos **Padrão** e **Expandido** na mesma carreira — o jogo mostra se o deck é válido no Padrão ou só no Expandido.
- **Auto-deck**: escolha os elementos e o jogo monta o melhor deck possível com a sua coleção, usando listas competitivas como molde quando elas servem.
- Importar e exportar listas, marcar cartas desejadas e proteger cartas importantes contra venda ou troca acidental.

## Línguas

O jogo inteiro — interface e cartas — pode ser jogado em **6 línguas ocidentais**: português brasileiro (padrão), inglês, espanhol, francês, alemão e italiano. Trocar a língua muda textos e imagens das cartas, mantendo exatamente as mesmas cartas e o mesmo progresso.

## Seu save

- **Executável:** arquivos na pasta `save/`, ao lado do `Jogo.exe`, um arquivo por carreira.
- **Web/PWA:** salvo no navegador daquele aparelho.
- Nas Configurações dá para **exportar e importar a carreira**, levando o progresso entre computador e celular.
- Não há conta, servidor de partidas nem coleta de dados: cada pessoa joga sozinha, com o save dela.

## Para quem quer o código

```bash
git clone https://github.com/GuinSpace/PokeTCGuin.git
```

Quem clona leva o projeto inteiro, incluindo `Jogo.exe` e `update.exe` prontos na raiz. A versão web é só a pasta `jogo/` (arquivos estáticos, sem banco nem servidor): qualquer hospedagem de arquivos serve, e é assim que o GitHub Pages publica o link acima. O código do executável Windows fica em `shell/`, e os testes em `tests/`.

## Histórico de versões

As mudanças de cada versão ficam em **[CHANGELOG.md](CHANGELOG.md)**.

## Aviso

Projeto de fã, feito para uso pessoal e sem fins lucrativos. Não tem afiliação com Nintendo, Game Freak ou The Pokémon Company. Pokémon e os nomes das cartas pertencem aos seus respectivos donos.
O jogo foi produzido com o auxílio do Muse, da Meta.
